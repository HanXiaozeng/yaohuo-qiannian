import { useRef, useState } from 'react'
import DecorateScene, { type BrushKind, type BrushState, type DecorApi, type StampKind } from '../scenes/DecorateScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import Modal from '../ui/Modal.tsx'
import { clamp, glazeList, glazes, stageStory } from '../game/data.ts'
import { useGame } from '../state/store.ts'
import type { DecorationResult, GlazeId } from '../game/types.ts'

const brushes: Array<{ id: BrushKind; name: string; desc: string }> = [
  { id: 'line', name: '勾线', desc: '细笔勾轮廓' },
  { id: 'wash', name: '分水', desc: '淡彩染面' },
  { id: 'dot', name: '点染', desc: '点苔与花心' },
  { id: 'gold', name: '描金', desc: '金彩点睛' },
]

const stamps: Array<{ id: StampKind; name: string }> = [
  { id: 'lotus', name: '缠枝莲' },
  { id: 'wave', name: '海水纹' },
  { id: 'cloud', name: '如意云' },
]

export default function DecorateScreen() {
  const glazeId = useGame((s) => s.glazeId)
  const setGlaze = useGame((s) => s.setGlaze)
  const vessel = useGame((s) => s.vessel)
  const formId = useGame((s) => s.formId)
  const setDecoration = useGame((s) => s.setDecoration)
  const go = useGame((s) => s.go)

  const [brush, setBrush] = useState<BrushState>({ kind: 'line', size: 6 })
  const [turning, setTurning] = useState(false)
  const [strokes, setStrokes] = useState(0)
  const [result, setResult] = useState<DecorationResult | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const apiRef = useRef<DecorApi | null>(null)

  if (!glazeId || !vessel) {
    return (
      <div className="stage-screen glaze-screen">
        <div className="glaze-head">
          <span className="kicker">第三道工序 · 绘瓷</span>
          <h2>择釉</h2>
          <p>釉是瓷的衣裳，也是火的颜色。选一种釉，再落笔。</p>
        </div>
        <div className="glaze-grid">
          {glazeList.map((g) => (
            <button key={g.id} className="glaze-card" onClick={() => setGlaze(g.id)}>
              <span className="glaze-swatch" style={{ background: g.base }}>
                <i style={{ background: g.pigment }} />
              </span>
              <strong>{g.name}</strong>
              <em>{g.underglaze ? '釉下彩' : '高温颜色釉'}</em>
              <p>{g.note}</p>
            </button>
          ))}
        </div>
        {!vessel && (
          <div className="glaze-warning">
            还没有坯体。<button className="link-btn" onClick={() => go('wheel')}>先去拉坯 →</button>
          </div>
        )}
        <StageIntro id="decorate" lines={stageStory.decorate}>
          <span />
        </StageIntro>
      </div>
    )
  }

  const glaze = glazes[glazeId]

  const finish = () => {
    const exp = apiRef.current?.export()
    if (!exp) return
    const score = Math.round(clamp(18 + Math.min(exp.strokes, 24) * 2.2 + Math.min(exp.coverage, 0.6) * 70, 0, 100))
    const deco: DecorationResult = { ...exp, score }
    const shot = apiRef.current?.capture() ?? null
    setPreview(shot)
    setDecoration(deco)
    setResult(deco)
  }

  const notes: string[] = []
  if (result) {
    if (result.strokes < 3) notes.push('笔意未完，纹样太疏，入窑后恐显空。')
    else if (result.strokes > 12) notes.push('笔墨繁而不乱，画面有了层次。')
    else notes.push('疏密有致，留白得宜。')
    if (result.coverage < 0.04) notes.push('画面留白过多，青花的气势还没有出来。')
    if (result.coverage > 0.35) notes.push('满工满绘，是费工夫的路子。')
  }
  const glazeName = glazeId ? glazes[glazeId as GlazeId].name : ''

  return (
    <div className="stage-screen decorate-screen">
      <DecorateScene
        points={vessel.points}
        height={vessel.height}
        glazeId={glazeId}
        brush={brush}
        turning={turning}
        onApi={(api) => {
          apiRef.current = api
        }}
        onStrokeCount={setStrokes}
      />

      <div className="stage-heading">
        <span className="kicker">第三道工序 · 绘瓷</span>
        <h2>绘瓷</h2>
        <p>{glazeName} · {glaze.underglaze ? '钴料绘于素坯，罩釉入窑' : '釉色已定，金彩描饰'}</p>
      </div>

      <aside className="panel brush-panel">
        <div className="panel-head">
          <h3>笔</h3>
          <span className="panel-count">{strokes} 笔</span>
        </div>
        <div className="brush-grid">
          {brushes.map((b) => (
            <button
              key={b.id}
              className={`brush-btn ${brush.kind === b.id ? 'is-active' : ''}`}
              onClick={() => setBrush({ ...brush, kind: b.id })}
              title={b.desc}
            >
              <span className={`brush-ico ${b.id}`} />
              {b.name}
            </button>
          ))}
        </div>
        <label className="size-row">
          <span>笔锋</span>
          <input
            type="range"
            min={2}
            max={26}
            value={brush.size}
            onChange={(e) => setBrush({ ...brush, size: Number(e.target.value) })}
          />
          <b>{brush.size}</b>
        </label>

        <div className="panel-sub">纹样</div>
        <div className="stamp-row">
          {stamps.map((s) => (
            <button key={s.id} className="stamp-btn" onClick={() => apiRef.current?.stamp(s.id)}>
              {s.name}
            </button>
          ))}
        </div>

        <div className="deco-actions">
          <button className="mini-btn" onClick={() => apiRef.current?.undo()}>
            撤销
          </button>
          <button className="mini-btn" onClick={() => apiRef.current?.seal()}>
            落款
          </button>
          <button className="mini-btn" onClick={() => apiRef.current?.clear()}>
            洗去
          </button>
        </div>
        <p className="panel-tip">在坯体上按住拖动即可落笔；纹样会盖在最近落笔的高度。</p>
      </aside>

      <aside className="panel glaze-info">
        <div className="glaze-mini">
          <span className="glaze-swatch small" style={{ background: glaze.base }}>
            <i style={{ background: glaze.pigment }} />
          </span>
          <div>
            <strong>{glaze.name}</strong>
            <em>{glaze.underglaze ? '釉下彩 · 一次烧成' : '高温色釉 · 金彩描饰'}</em>
          </div>
        </div>
        <p className="glaze-note">{glaze.note}</p>
        <div className="deco-stats">
          <div>
            <span>落笔</span>
            <b>{strokes}</b>
          </div>
          <div>
            <span>器型</span>
            <b>{formId === 'meiping' ? '梅瓶' : formId === 'yuhuchun' ? '玉壶春' : '盖罐'}</b>
          </div>
        </div>
        <button className={`mini-btn wide ${turning ? 'is-active' : ''}`} onClick={() => setTurning(!turning)}>
          {turning ? '转瓶 · 开' : '转瓶 · 关'}
        </button>
      </aside>

      <div className="stage-actions">
        <div className="tool-hint">
          <span className="hint-seal">法</span>
          青花分水，一笔浓淡皆是火里要还的。不必画满，留白也是瓷的语言。
        </div>
        <button className="primary-btn" onClick={finish} disabled={strokes === 0}>
          绘成 · 入窑
        </button>
      </div>

      {result && (
        <Modal onClose={() => setResult(null)}>
          <div className="modal-kicker">绘瓷已成</div>
          <div className="deco-preview">
            <img src={preview ?? result.dataUrl} alt="瓷面纹样" />
            <div className="deco-preview-info">
              <h3 className="modal-title">{glaze.name} · {formId === 'meiping' ? '梅瓶' : formId === 'yuhuchun' ? '玉壶春瓶' : '盖罐'}</h3>
              <div className="score-row compact">
                <div className="score-big">{result.score}</div>
                <div className="score-meta">
                  <span>绘瓷评分</span>
                  <em>{result.strokes} 笔 · 覆盖 {Math.round(result.coverage * 100)}%</em>
                </div>
              </div>
              <div className="notes">
                {notes.map((n, i) => (
                  <p key={i}>{n}</p>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-foot">
            <button className="ghost-btn" onClick={() => setResult(null)}>
              再添几笔
            </button>
            <button className="primary-btn" onClick={() => go('kiln')}>
              入窑烧制 →
            </button>
          </div>
        </Modal>
      )}

      {!result && (
        <StageIntro id="decorate" lines={stageStory.decorate}>
          <span />
        </StageIntro>
      )}
    </div>
  )
}
