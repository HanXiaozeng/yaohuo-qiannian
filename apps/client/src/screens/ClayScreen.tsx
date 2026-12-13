import { useEffect, useState } from 'react'
import ClayPitScene from '../scenes/ClayPitScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import Modal from '../ui/Modal.tsx'
import { clayMeta, evaluateClay, stageStory, totalMix } from '../game/data.ts'
import { useGame } from '../state/store.ts'
import type { ClayId, ClayMix } from '../game/types.ts'

const ids: ClayId[] = ['stone', 'kaolin', 'glaze']

export default function ClayScreen() {
  const dug = useGame((s) => s.dug)
  const mix = useGame((s) => s.clayMix)
  const setMix = useGame((s) => s.setMix)
  const dig = useGame((s) => s.dig)
  const setClay = useGame((s) => s.setClay)
  const go = useGame((s) => s.go)
  const [open, setOpen] = useState(false)
  const [washing, setWashing] = useState(false)
  const [result, setResult] = useState<ReturnType<typeof evaluateClay> | null>(null)

  const total = ids.reduce((a, id) => a + dug[id], 0)

  useEffect(() => setMix({ stone: 65, kaolin: 30, glaze: 5 }), [setMix])

  const setPart = (id: ClayId, value: number) => {
    const v = Math.max(0, Math.min(100, Math.round(value)))
    const others = ids.filter((x) => x !== id)
    const sumOthers = others.reduce((a, x) => a + mix[x], 0)
    const rest = 100 - v
    const next: ClayMix = { ...mix, [id]: v }
    if (sumOthers <= 0) {
      next[others[0]] = Math.round(rest / 2)
      next[others[1]] = rest - next[others[0]]
    } else {
      next[others[0]] = Math.round((mix[others[0]] / sumOthers) * rest)
      next[others[1]] = rest - next[others[0]]
    }
    setMix(next)
  }

  const wash = () => {
    if (total < 3 || washing) return
    setWashing(true)
    window.setTimeout(() => {
      const r = evaluateClay(mix, dug)
      setResult(r)
      setClay(r)
      setWashing(false)
    }, 1500)
  }

  return (
    <div className="stage-screen clay-screen">
      <ClayPitScene dug={dug} onDig={dig} />

      <div className="stage-heading">
        <span className="kicker">第一道工序 · 取土</span>
        <h2>取土</h2>
        <p>高岭取土，昌江淘洗。三筐土，定一件瓷的骨与肉。</p>
      </div>

      <div className="clay-dock">
        <div className="dock-items">
          {ids.map((id) => {
            const meta = clayMeta[id]
            return (
              <div className={`dock-item ${dug[id] >= 3 ? 'is-full' : ''}`} key={id}>
                <span className="clay-swatch" style={{ background: meta.color }} />
                <div className="dock-info">
                  <strong>{meta.name}</strong>
                  <em>{meta.sub}</em>
                  <div className="dig-dots">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className={dug[id] > i ? 'on' : ''} />
                    ))}
                  </div>
                </div>
                <button className="dock-plus" disabled={dug[id] >= 3} onClick={() => dig(id)} title={`挖取${meta.name}`}>
                  {dug[id] >= 3 ? '✓' : '+'}
                </button>
              </div>
            )
          })}
        </div>
        <div className="dock-action">
          <span className="dock-total">
            <b>{total}</b> / 9 筐
          </span>
          <button
            className="primary-btn"
            disabled={total < 3}
            onClick={() => {
              setResult(null)
              setOpen(true)
            }}
          >
            配比 · 淘洗
          </button>
        </div>
      </div>

      <div className="clay-note">
        <span className="hint-seal">记</span>
        高岭土因高岭村得名，是国际陶瓷术语 kaolin 的来源；瓷石与高岭土的「二元配方」，让景德镇烧出了大型器物。
      </div>

      {open && (
        <Modal onClose={() => !washing && setOpen(false)}>
          {!result ? (
            <>
              <div className="modal-kicker">淘洗 · 二元配方</div>
              <h3 className="modal-title">配泥</h3>
              <p className="mix-desc">瓷石定骨，高岭土定筋，釉果养釉。三样相合，才成一件瓷的胎。</p>
              {ids.map((id) => (
                <label className="mix-row" key={id}>
                  <span className="mix-name">
                    {clayMeta[id].name}
                    <b>{mix[id]}%</b>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={mix[id]}
                    onChange={(e) => setPart(id, Number(e.target.value))}
                  />
                  <span className="mix-ideal">{id === 'stone' ? '65' : id === 'kaolin' ? '30' : '5'}%</span>
                </label>
              ))}
              <div className="mix-note">
                <span>骨</span>
                <p>老窑工说：六成半瓷石，三成高岭，半成釉果。土若淘洗不净，入了窑便是祸。</p>
              </div>
              <div className="modal-foot">
                <span className="score-inline">已取 {total} 筐</span>
                <button className="primary-btn" onClick={wash} disabled={washing || total < 3}>
                  {washing ? '淘洗中…' : '淘洗成泥'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="modal-kicker">淘洗完成</div>
              <h3 className="modal-title">一捧好泥</h3>
              <div className="quality-row">
                {[
                  ['泥料纯度', result.purity],
                  ['可塑性', result.plasticity],
                  ['白度', result.whiteness],
                ].map(([label, v]) => (
                  <div className="quality" key={label as string}>
                    <div className="quality-num">{Math.round((v as number) * 100)}</div>
                    <div className="quality-label">{label as string}</div>
                    <div className="quality-bar">
                      <i style={{ width: `${Math.round((v as number) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="notes">
                {result.notes.map((n, i) => (
                  <p key={i}>{n}</p>
                ))}
              </div>
              <div className="modal-foot">
                <span className="score-inline">
                  泥料评分 <b>{result.score}</b>
                </span>
                <button className="primary-btn" onClick={() => go('wheel')}>
                  去拉坯 →
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

      <StageIntro id="clay" lines={stageStory.clay}>
        <span />
      </StageIntro>
    </div>
  )
}
