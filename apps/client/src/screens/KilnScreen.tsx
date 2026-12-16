import { useEffect, useMemo, useRef, useState } from 'react'
import KilnScene from '../scenes/KilnScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import Modal from '../ui/Modal.tsx'
import { useMobileSheet } from '../ui/useMobileSheet.ts'
import FirstGuide from '../ui/FirstGuide.tsx'
import { glazes, kilnDefs, kilnList, stageStory } from '../game/data.ts'
import { IDEAL_CURVE, evaluateFiring, idealTempAt } from '../game/vessel.ts'
import { useGame } from '../state/store.ts'
import type { FiringResult, FiringSample, KilnId } from '../game/types.ts'

type Phase = 'idle' | 'firing' | 'done'

interface Sim {
  phase: Phase
  temp: number
  minute: number
  fuel: number
  air: number
  stoking: boolean
  samples: FiringSample[]
  lastSample: number
  msg: string
  cracks: number
  shake: number
  sealed: boolean
}

const TOTAL = 240
const START: Sim = {
  phase: 'idle',
  temp: 20,
  minute: 0,
  fuel: 0,
  air: 0.35,
  stoking: false,
  samples: [],
  lastSample: 0,
  msg: '点火前，先把窑门封好。',
  cracks: 0,
  shake: 0,
  sealed: false,
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function advice(temp: number, minute: number) {
  const target = idealTempAt(minute)
  const d = temp - target
  if (minute < 8) return '小火养温，让窑体慢慢热起来。'
  if (minute >= 205 && minute < 225) return '到温了。点「封窑退火」，让火自己慢下来。'
  if (d < -110) return '火弱了，快添柴、鼓风。'
  if (d < -45) return '略低于火路，再加一把柴。'
  if (d > 140) return '火太急！收风，压一压。'
  if (d > 55) return '温度偏高，稳住，别再猛添。'
  if (minute >= 225) return '该封窑降温了，别让窑冷得太快。'
  return '火色正好，稳住这一段。'
}

export default function KilnScreen() {
  const glazeId = useGame((s) => s.glazeId)
  const setFiring = useGame((s) => s.setFiring)
  const go = useGame((s) => s.go)
  const sCount = useGame((s) => s.sCount)
  const kilnId = useGame((s) => s.kilnId)
  const setKilnId = useGame((s) => s.setKilnId)
  const [sim, setSim] = useState<Sim>(START)
  const sheet = useMobileSheet()
  const [result, setResult] = useState<FiringResult | null>(null)
  const simRef = useRef(sim)
  simRef.current = sim
  const glaze = glazeId ? glazes[glazeId] : glazes.qinghua
  const cfg = kilnDefs[kilnId]
  const unlocked = sCount > 0

  /* ------------------------- 火候模拟 ------------------------- */
  useEffect(() => {
    if (sim.phase !== 'firing') return
    const timer = window.setInterval(() => {
      setSim((prev) => {
        if (prev.phase !== 'firing') return prev
        const dtReal = 0.1
        const dm = dtReal * 2.35
        const minute = Math.min(TOTAL, prev.minute + dm)
        const burn = Math.min(1.32, prev.fuel * (0.3 + prev.air * 0.95) * cfg.heat)
        const loss = (prev.temp - 20) * 0.0040 * cfg.loss
        const rate = burn * 11.9 - loss
        let temp = Math.max(20, prev.temp + rate * dm)
        let fuel = clamp(prev.fuel + (prev.stoking ? 0.8 : 0) * dtReal - 0.016 * dm * cfg.decay, 0, 1)

        // 封窑退火：到温后自动贴合火路缓冷，不再考验手速
        if (prev.sealed && minute > 205) {
          const target = idealTempAt(minute)
          temp = temp + (target - temp) * Math.min(1, dm * 0.55)
          fuel = Math.max(0, fuel - dm * 0.08)
        } else if (prev.sealed) {
          fuel = Math.max(0, fuel - dm * 0.12)
        }

        const samples = prev.samples
        let nextSamples = samples
        let lastSample = prev.lastSample
        if (minute - lastSample >= 0.5) {
          lastSample = minute
          nextSamples = [...samples, { m: minute, temp, fuel, air: prev.air, sealed: prev.sealed ? 1 : 0 }]
        }

        let cracks = prev.cracks
        let shake = Math.max(0, prev.shake - dtReal)
        let msg = prev.sealed ? '窑门已封，余火退温。' : advice(temp, minute)
        if (temp < 640 && rate > cfg.crackLimit && cracks === 0) {
          cracks++
          shake = 0.6
          msg = '窑里「啪」的一声——升温太急，胎体惊裂了。'
        }
        if (temp > 1370) msg = '过火了！釉面在流，快压火。'
        if (minute >= TOTAL) {
          return { ...prev, temp, minute: TOTAL, fuel, samples: nextSamples, lastSample, phase: 'done', stoking: false, cracks, shake, msg: prev.sealed ? '退火完成，窑火已冷。' : '窑门已闭，火候已定。等窑冷下来。' }
        }
        return { ...prev, temp, minute, fuel, samples: nextSamples, lastSample, cracks, shake, msg }
      })
    }, 100)
    return () => window.clearInterval(timer)
  }, [sim.phase, kilnId])


  const stoke = () =>
    setSim((s) => {
      if (s.phase !== 'firing' || s.sealed) return s
      const next = !s.stoking
      return { ...s, stoking: next, fuel: clamp(s.fuel + (next ? 0.12 : 0), 0, 1) }
    })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        stoke()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const start = () =>
    setSim({ ...START, phase: 'firing', fuel: 0.55, air: 0.35, msg: '火点起来了。先小火，慢慢养。' })

  const sealKiln = () =>
    setSim((s) => {
      if (s.phase !== 'firing' || s.sealed) return s
      if (s.minute < 205) return s
      return { ...s, sealed: true, fuel: 0, air: 0.1, stoking: false, msg: '窑门已封，余火退温。' }
    })

  const finish = () => {
    const samples = simRef.current.samples
    const r = evaluateFiring(samples, glazeId ?? 'qinghua', 240, kilnId)
    setFiring(r)
    setResult(r)
  }

  const percent = Math.round((sim.minute / TOTAL) * 100)
  const heat = clamp(sim.temp / 1400, 0, 1)
  const targetNow = Math.round(idealTempAt(sim.minute))

  const chart = useMemo(() => {
    const W = 460
    const H = 170
    const x = (m: number) => 18 + (m / TOTAL) * (W - 30)
    const y = (t: number) => H - 16 - (t / 1500) * (H - 30)
    const ideal = IDEAL_CURVE.map(([m, t], i) => `${i === 0 ? 'M' : 'L'}${x(m).toFixed(1)},${y(t).toFixed(1)}`).join(' ')
    const samples = sim.samples
    let actual = ''
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i]
      actual += `${i === 0 ? 'M' : 'L'}${x(s.m).toFixed(1)},${y(s.temp).toFixed(1)} `
    }
    if (samples.length) {
      const last = samples[samples.length - 1]
      actual += `L${x(last.m).toFixed(1)},${y(last.temp).toFixed(1)}`
    }
    return { W, H, x, y, ideal, actual, samples }
  }, [sim.samples])

  const reductionNow = sim.temp > 980 ? 1 - sim.air : -1

  return (
    <div className={`stage-screen kiln-screen ${sim.shake > 0 ? 'is-shaking' : ''}`}>
      <KilnScene temp={sim.temp} lit={sim.phase !== 'idle'} air={sim.air} finished={sim.phase === 'done'} />

      <div className="stage-heading">
        <span className="kicker">第四道工序 · 烧窑</span>
        <h2>烧窑</h2>
        <p>入窑一色，出窑万彩。火候差一分，前功尽弃。</p>
      </div>

      <aside className="panel kiln-gauge">
        <div className="gauge-ring">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(201,162,39,0.16)" strokeWidth="6" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke={sim.temp > 1320 ? '#e0662a' : '#c9a227'}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 52 * heat} ${2 * Math.PI * 52}`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div className="gauge-value">
            <b>{Math.round(sim.temp)}</b>
            <span>°C</span>
          </div>
        </div>
        <div className="gauge-target">
          火路 {targetNow}°C
          <em className={sim.temp > targetNow + 55 ? 'hot' : sim.temp < targetNow - 55 ? 'cold' : ''}>
            {sim.temp > targetNow ? '+' : ''}
            {Math.round(sim.temp - targetNow)}
          </em>
        </div>
        <div className="kiln-facts">
          <div>
            <span>窑时</span>
            <b>{Math.floor(sim.minute)}<i>/240 分</i></b>
          </div>
          <div>
            <span>柴</span>
            <b>{Math.round(sim.fuel * 100)}<i>%</i></b>
          </div>
          <div>
            <span>气氛</span>
            <b className={reductionNow > 0.45 ? 'good' : 'dim'}>
              {reductionNow < 0 ? '升温中' : reductionNow > 0.45 ? '还原' : '氧化'}
            </b>
          </div>
        </div>
        <button
          className="mini-btn mobile-only kiln-chart-toggle"
          onClick={sheet.show}
          aria-expanded={sheet.open}
          aria-label="打开火路图预览"
        >
          <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="kiln-mini-chart" aria-hidden="true">
            <path d={chart.ideal} className="mini-ideal" />
            {chart.actual && <path d={chart.actual} className="mini-actual" />}
            {chart.samples.length > 0 && (
              <circle
                cx={chart.x(chart.samples[chart.samples.length - 1].m)}
                cy={chart.y(chart.samples[chart.samples.length - 1].temp)}
                r="6"
                className="mini-dot"
              />
            )}
          </svg>
          <span>火路图</span>
        </button>
      </aside>

      {sheet.open && (
        <div className={`mobile-sheet-scrim ${sheet.closing ? 'is-closing' : ''}`} onClick={sheet.hide} aria-hidden="true" />
      )}

      <aside className={`panel kiln-chart ${sheet.open ? 'is-mobile-open' : ''} ${sheet.closing ? 'is-closing' : ''}`}>
        <div className="mobile-sheet-head">
          <span>火路图</span>
          <button className="mobile-sheet-close" onClick={sheet.hide}>完成</button>
        </div>
        <div className="panel-head">
          <h3>火路图</h3>
          <span className="panel-count">{percent}%</span>
        </div>
        <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="chart">
          <rect x={18} y={chart.y(600)} width={chart.W - 30} height={chart.y(20) - chart.y(600)} fill="rgba(120,120,140,0.06)" />
          <rect x={18} y={chart.y(1000)} width={chart.W - 30} height={chart.y(600) - chart.y(1000)} fill="rgba(230,150,60,0.05)" />
          <rect x={18} y={chart.y(1500)} width={chart.W - 30} height={chart.y(1000) - chart.y(1500)} fill="rgba(230,90,30,0.07)" />
          {[20, 600, 1000, 1300].map((t) => (
            <g key={t}>
              <line x1={18} y1={chart.y(t)} x2={chart.W - 12} y2={chart.y(t)} stroke="rgba(201,162,39,0.14)" strokeDasharray="2 4" />
              <text x={20} y={chart.y(t) - 4} fill="rgba(214,197,166,0.5)" fontSize="9">{t}</text>
            </g>
          ))}
          <path d={chart.ideal} fill="none" stroke="rgba(201,162,39,0.55)" strokeWidth="1.6" strokeDasharray="5 4" />
          <path d={chart.actual} fill="none" stroke="#e0662a" strokeWidth="2" />
          {chart.samples.length > 0 && (
            <circle cx={chart.x(chart.samples[chart.samples.length - 1].m)} cy={chart.y(chart.samples[chart.samples.length - 1].temp)} r="3.5" fill="#ffb15a" />
          )}
        </svg>
        <div className="chart-legend">
          <span><i className="swatch ideal" />火路</span>
          <span><i className="swatch actual" />窑温</span>
          <span className="muted">目标：1300°C 保温，再缓冷</span>
        </div>
      </aside>

      <aside className="panel kiln-controls">
        <div className="kiln-msg">
          <span className="hint-seal">火</span>
          {sim.msg}
        </div>
        {sim.phase === 'idle' && (
          <>
            <div className="kiln-types">
              {kilnList.map((id) => {
                const def = kilnDefs[id]
                const locked = !!def.advanced && !unlocked
                return (
                  <button
                    key={id}
                    className={`kiln-type ${kilnId === id ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                    disabled={locked}
                    onClick={() => setKilnId(id)}
                    title={locked ? '炼制出 S 级及以上瓷器后解锁' : def.note}
                  >
                    <strong>{def.name}</strong>
                    <span>{def.sub}</span>
                    {locked && <i>S 解锁</i>}
                  </button>
                )
              })}
            </div>
            <p className="kiln-type-note">{cfg.note}</p>
            <button className="primary-btn wide" onClick={start}>
              点火
            </button>
          </>
        )}
        {sim.phase !== 'idle' && (
          <>
            <button
              className={`stoke-btn ${sim.stoking ? 'is-holding' : ''}`}
              onClick={stoke}
              disabled={sim.phase === 'done' || sim.sealed}
            >
              {sim.stoking ? '添 柴 中' : '加 柴'}
              <span>{sim.stoking ? '再点一次收火' : '点按加柴 / 空格'}</span>
            </button>
            <label className="air-row">
              <span>鼓风</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={sim.air}
                onChange={(e) => setSim({ ...sim, air: Number(e.target.value) })}
                disabled={sim.phase === 'done' || sim.sealed}
              />
              <b>{Math.round(sim.air * 100)}%</b>
            </label>
            <div className="kiln-btns">
              <button
                className={`seal-btn ${sim.minute >= 205 && !sim.sealed ? 'is-ready' : ''}`}
                onClick={sealKiln}
                disabled={sim.sealed || sim.minute < 205 || sim.phase === 'done'}
              >
                {sim.sealed ? '已封窑退火' : sim.minute < 205 ? '到温后封窑退火' : '封窑退火'}
              </button>
              <button className="mini-btn" onClick={() => setSim((s) => ({ ...s, air: 0.75 }))} disabled={sim.phase === 'done' || sim.sealed}>
                催火
              </button>
            </div>
            {sim.phase === 'done' && (
              <button className="primary-btn wide" onClick={finish}>
                开窑
              </button>
            )}
          </>
        )}
        <p className="panel-tip">{kilnId === 'electric' ? '电窑没有还原气氛：青花、釉里红容易发灰，但温度最稳。' : '青花要还原：高温段别把风鼓得太足，否则钴蓝发灰。'}</p>
      </aside>

      <div className="kiln-progress">
        <i style={{ width: `${percent}%` }} />
      </div>

      {result && (
        <Modal>
          <div className="modal-kicker">窑火已冷</div>
          <div className="result-head">
            <h3 className="modal-title">开窑</h3>
            <div className={`grade grade-${result.grade}`}>{result.grade}</div>
          </div>
          <div className="score-row">
            <div className="score-big">{result.score}</div>
            <div className="score-meta">
              <span>烧成评分</span>
              <em>
                最高 {result.peak}°C · 还原度 {Math.round(result.reduction * 100)}%
              </em>
            </div>
          </div>
          <p className={`kiln-outcome ${result.score > 78 ? 'good' : 'dim'}`}>{result.outcome}</p>
          <div className="defect-row modal-defects">
            {(result.defects ?? []).map((d, i) => (
              <span key={i} className={`defect-chip ${d.type === 'crackle' ? 'good' : d.type === 'crack' || d.type === 'black' || d.type === 'explode' || d.type === 'sag' ? 'bad' : 'warn'}`}>{d.label}</span>
            ))}
          </div>
          <div className="notes">
            {result.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
          <div className="modal-foot">
            <span className="score-inline">冷却 1 日 · 待开窑</span>
            <button className="primary-btn" onClick={() => go('reveal')}>
              开窑见瓷 →
            </button>
          </div>
        </Modal>
      )}

      <StageIntro id="kiln" lines={stageStory.kiln}>
        <span />
      </StageIntro>
      <FirstGuide
        id="kiln"
        title="烧窑 · 鼠键引导"
        subtitle="看火路、添柴、鼓风；到温后封窑退火，火候就不会跑偏。"
        steps={[
          { keys: ['点火'], text: '先选窑炉（达到 S 级及以上后可解锁气窑、电窑），再点火。' },
          { keys: ['点按加柴', '空格'], text: '点击「加柴」或按空格切换添柴；柴多火旺。' },
          { keys: ['鼓风'], text: '拖动滑杆控制风量。高温段风太大，青花就会烧灰；太小，火又上不去。' },
          { keys: ['封窑退火'], text: '烧到 205 分钟后点「封窑退火」，余火会自动沿火路缓冷。最后点「开窑」。' },
          { keys: ['滚轮'], text: '缩放窑景；双击回正。' },
        ]}
        touch={{
          title: '烧窑 · 触控引导',
          subtitle: '看火路、添柴、鼓风；到温后封窑退火，火候就不会跑偏。',
          steps: [
            { keys: ['点火'], text: '先选窑炉（达到 S 级及以上后可解锁气窑、电窑），再点按「点火」。' },
            { keys: ['加柴'], text: '点按「加柴」切换添柴；柴多火旺。' },
            { keys: ['鼓风'], text: '拖动滑杆控制风量。高温段风太大，青花就会烧灰；太小，火又上不去。' },
            { keys: ['火路图'], text: '点按仪表上的小火路预览，可以查看完整的升降温曲线；双指捏合缩放窑景。' },
            { keys: ['封窑退火'], text: '烧到 205 分钟后点按「封窑退火」，余火会自动沿火路缓冷。最后点「开窑」。' },
          ],
        }}
      />
    </div>
  )
}
