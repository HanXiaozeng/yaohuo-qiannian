import { useEffect, useMemo, useRef, useState } from 'react'
import KilnScene from '../scenes/KilnScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import Modal from '../ui/Modal.tsx'
import { glazes, stageStory } from '../game/data.ts'
import { IDEAL_CURVE, evaluateFiring, idealTempAt } from '../game/vessel.ts'
import { useGame } from '../state/store.ts'
import type { FiringResult, FiringSample } from '../game/types.ts'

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
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function advice(temp: number, minute: number) {
  const target = idealTempAt(minute)
  const d = temp - target
  if (minute < 8) return '小火养温，让窑体慢慢热起来。'
  if (d < -110) return '火弱了，快添柴、鼓风。'
  if (d < -45) return '略低于火路，再加一把柴。'
  if (d > 140) return '火太急！收风，压一压。'
  if (d > 55) return '温度偏高，稳住，别再猛添。'
  if (minute > 195 && minute < 225) return '到温了，保温。让釉慢慢熔开。'
  if (minute >= 225) return '该封窑降温了，别让窑冷得太快。'
  return '火色正好，稳住这一段。'
}

export default function KilnScreen() {
  const glazeId = useGame((s) => s.glazeId)
  const setFiring = useGame((s) => s.setFiring)
  const go = useGame((s) => s.go)
  const [sim, setSim] = useState<Sim>(START)
  const [result, setResult] = useState<FiringResult | null>(null)
  const simRef = useRef(sim)
  simRef.current = sim
  const glaze = glazeId ? glazes[glazeId] : glazes.qinghua

  /* ------------------------- 火候模拟 ------------------------- */
  useEffect(() => {
    if (sim.phase !== 'firing') return
    const timer = window.setInterval(() => {
      setSim((prev) => {
        if (prev.phase !== 'firing') return prev
        const dtReal = 0.1
        const dm = dtReal * 2.6
        const minute = Math.min(TOTAL, prev.minute + dm)
        const burn = Math.min(1.25, prev.fuel * (0.3 + prev.air * 0.95))
        const loss = (prev.temp - 20) * 0.0043
        const rate = burn * 11.5 - loss
        const temp = Math.max(20, prev.temp + rate * dm)
        const fuel = clamp(prev.fuel + (prev.stoking ? 0.8 : 0) * dtReal - 0.018 * dm, 0, 1)

        const samples = prev.samples
        let lastSample = prev.lastSample
        if (minute - lastSample >= 0.5) {
          lastSample = minute
          samples.push({ m: minute, temp, fuel, air: prev.air })
        }

        let cracks = prev.cracks
        let shake = Math.max(0, prev.shake - dtReal)
        let msg = advice(temp, minute)
        if (temp < 640 && rate > 8.2) {
          const bucket = Math.floor(minute / 30)
          if (!prev.samples.some((s) => s.m > bucket * 30 && s.m < bucket * 30 + 1 && s.air < -1)) {
            cracks++
            shake = 0.6
            msg = '窑里「啪」的一声——升温太急，胎体惊裂了。'
          }
        }
        if (temp > 1370) msg = '过火了！釉面在流，快压火。'
        if (minute >= TOTAL) {
          return { ...prev, temp, minute: TOTAL, fuel, samples, lastSample, phase: 'done', stoking: false, cracks, shake, msg: '窑门已闭，火候已定。等窑冷下来。' }
        }
        return { ...prev, temp, minute, fuel, samples, lastSample, cracks, shake, msg }
      })
    }, 100)
    return () => window.clearInterval(timer)
  }, [sim.phase])

  const stoke = () =>
    setSim((s) => {
      if (s.phase !== 'firing') return s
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

  const finish = () => {
    const samples = simRef.current.samples
    const r = evaluateFiring(samples, glazeId ?? 'qinghua', 240)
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
    const y = (t: number) => H - 16 - (t / 1400) * (H - 30)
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
      </aside>

      <aside className="panel kiln-chart">
        <div className="panel-head">
          <h3>火路图</h3>
          <span className="panel-count">{percent}%</span>
        </div>
        <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="chart">
          <rect x={18} y={chart.y(600)} width={chart.W - 30} height={chart.y(20) - chart.y(600)} fill="rgba(120,120,140,0.06)" />
          <rect x={18} y={chart.y(1000)} width={chart.W - 30} height={chart.y(600) - chart.y(1000)} fill="rgba(230,150,60,0.05)" />
          <rect x={18} y={chart.y(1400)} width={chart.W - 30} height={chart.y(1000) - chart.y(1400)} fill="rgba(230,90,30,0.07)" />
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
          <button className="primary-btn wide" onClick={start}>
            点火
          </button>
        )}
        {sim.phase !== 'idle' && (
          <>
            <button
              className={`stoke-btn ${sim.stoking ? 'is-holding' : ''}`}
              onClick={stoke}
              disabled={sim.phase === 'done'}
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
                disabled={sim.phase === 'done'}
              />
              <b>{Math.round(sim.air * 100)}%</b>
            </label>
            <div className="kiln-btns">
              <button
                className="mini-btn"
                onClick={() => setSim((s) => ({ ...s, fuel: 0, air: 0.1 }))}
                disabled={sim.phase === 'done'}
              >
                封窑
              </button>
              <button className="mini-btn" onClick={() => setSim((s) => ({ ...s, air: 0.75 }))} disabled={sim.phase === 'done'}>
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
        <p className="panel-tip">青花要还原：高温段别把风鼓得太足，否则钴蓝发灰。</p>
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
    </div>
  )
}
