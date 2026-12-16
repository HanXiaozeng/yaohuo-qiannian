import { useCallback, useEffect, useRef, useState } from 'react'
import WheelScene, { type WheelSnapshot, type WheelTool } from '../scenes/WheelScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import Modal from '../ui/Modal.tsx'
import FirstGuide from '../ui/FirstGuide.tsx'
import FormCompare from '../ui/FormCompare.tsx'
import FormMini from '../ui/FormMini.tsx'
import { useMobileSheet } from '../ui/useMobileSheet.ts'
import { formList, formSpecs, stageStory } from '../game/data.ts'
import { evaluateForm } from '../game/vessel.ts'
import { useGame } from '../state/store.ts'
import type { FormResult } from '../game/types.ts'

const tools: Array<{ id: WheelTool; name: string; key: string; hint: string }> = [
  { id: 'raise', name: '提拉', key: '1', hint: '按住左键向上拖动：泥坯在旋转中长高，壁随之变薄。' },
  { id: 'shape', name: '塑形', key: '2', hint: '在坯体的某个高度左右拖动：向外推是丰肩，向内收是束腰。' },
  { id: 'open', name: '开口', key: '3', hint: '在坯体上左右拖动：开出内腔，并决定口沿的大小。' },
  { id: 'smooth', name: '修整', key: '4', hint: '按住并小幅移动：抹平起伏与手抖的棱。' },
]

export default function WheelScreen() {
  const formId = useGame((s) => s.formId)
  const setForm = useGame((s) => s.setForm)
  const clay = useGame((s) => s.clay)
  const vessel = useGame((s) => s.vessel)
  const setVessel = useGame((s) => s.setVessel)
  const setFormResult = useGame((s) => s.setFormResult)
  const go = useGame((s) => s.go)
  const sCount = useGame((s) => s.sCount)
  const unlocked = sCount > 0
  const specimen = formSpecs[formId]

  const [tool, setTool] = useState<WheelTool>('raise')
  const [snap, setSnap] = useState<WheelSnapshot | null>(null)
  const [result, setResult] = useState<FormResult | null>(null)
  const [zoom, setZoom] = useState(1)
  const sheet = useMobileSheet()
  const [closing, setClosing] = useState(false)
  const apiRef = useRef<{ reset: () => void } | null>(null)
  const snapRef = useRef<WheelSnapshot | null>(null)

  const setZoomSafe = (z: number) => setZoom(Math.min(2.4, Math.max(0.75, z)))

  const onSnapshot = useCallback((s: WheelSnapshot) => {
    snapRef.current = s
    setSnap(s)
  }, [])

  const onApi = useCallback((api: { reset: () => void }) => {
    apiRef.current = api
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = tools.find((x) => x.key === e.key)
      if (t) setTool(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const finish = () => {
    const s = snapRef.current
    if (!s) return
    const r = evaluateForm(s.points, s.height, specimen)
    setResult(r)
    setFormResult(r)
    setVessel(s.points, s.height)
  }

  const confirm = () => {
    if (!result) return
    go('decorate')
  }

  const closeResult = () => {
    if (closing) return
    setClosing(true)
    window.setTimeout(() => {
      setResult(null)
      setClosing(false)
    }, 360)
  }

  const stats = snap?.stats
  const thin = stats ? stats.wallMin < 0.32 && stats.hollow : false
  const noHollow = stats ? !stats.hollow : true
  const activeTool = tools.find((t) => t.id === tool)!

  return (
    <div className="stage-screen wheel-screen">
      <WheelScene
        tool={tool}
        quality={clay?.plasticity ?? 0.65}
        zoom={zoom}
        initial={vessel}
        onZoom={setZoomSafe}
        onSnapshot={onSnapshot}
        onApi={onApi}
      />

      <div className="stage-heading">
        <span className="kicker">第二道工序 · 拉坯</span>
        <h2>拉坯</h2>
        <p>轮转泥生。提、拉、收、放，一只器物的骨相，都在指尖。</p>
      </div>

      <button
        className="wheel-form-preview mobile-only"
        onClick={sheet.show}
        aria-expanded={sheet.open}
        aria-label="查看器型与细节"
      >
        <span className="wheel-preview-title">器型与细节</span>
        <FormMini spec={specimen} points={snap?.points ?? null} />
        <span className="wheel-preview-foot">
          {specimen.name}
          {snap ? ` · ${snap.height.toFixed(1)} cm` : ''}
        </span>
      </button>

      <div className="tool-rail">
        {tools.map((t) => (
          <button
            key={t.id}
            className={`tool-btn ${tool === t.id ? 'is-active' : ''}`}
            onClick={() => setTool(t.id)}
            title={t.hint}
          >
            <span className="tool-key">{t.key}</span>
            <span className="tool-name">{t.name}</span>
          </button>
        ))}
        <button className="tool-btn tool-reset" onClick={() => apiRef.current?.reset()}>
          <span className="tool-key">↺</span>
          <span className="tool-name">重来</span>
        </button>
      </div>

      {sheet.open && (
        <div className={`mobile-sheet-scrim ${sheet.closing ? 'is-closing' : ''}`} onClick={sheet.hide} aria-hidden="true" />
      )}

      <aside className={`panel wheel-side ${sheet.open ? 'is-mobile-open' : ''} ${sheet.closing ? 'is-closing' : ''}`}>
        <div className="mobile-sheet-head">
          <span>器型与细节</span>
          <button className="mobile-sheet-close" onClick={sheet.hide}>完成</button>
        </div>
        <div className="form-tabs">
          {formList.map((f) => {
            const locked = !!f.advanced && !unlocked
            return (
              <button
                key={f.id}
                className={`form-tab ${f.id === formId ? 'is-active' : ''} ${locked ? 'is-locked' : ''} ${f.advanced ? 'is-advanced' : ''}`}
                disabled={locked}
                onClick={() => setForm(f.id)}
                title={locked ? '炼制出 S 级及以上瓷器后解锁' : f.brief}
              >
                {f.name}
                {locked && <i>S</i>}
              </button>
            )
          })}
        </div>
        <div className="spec-brief">
          <strong>{specimen.name}</strong>
          <span>{specimen.alias}</span>
          <p>{specimen.brief}</p>
        </div>

        <FormCompare spec={specimen} points={snap?.points ?? null} height={snap?.height ?? 0} />

        <div className="measure-grid">
          <div>
            <span>器高</span>
            <b>{(snap?.height ?? 0).toFixed(1)}<i>cm</i></b>
          </div>
          <div>
            <span>腹径</span>
            <b>{(stats?.belly ?? 0).toFixed(1)}<i>cm</i></b>
          </div>
          <div>
            <span>口 / 腹</span>
            <b>{Math.round((stats?.mouthRatio ?? 0) * 100)}<i>%</i></b>
          </div>
          <div className={thin ? 'is-bad' : ''}>
            <span>最薄壁</span>
            <b>{stats?.hollow ? (stats.wallMin).toFixed(2) : '—'}<i>cm</i></b>
          </div>
        </div>

        {thin && <div className="warn-line">壁薄如纸，再薄就要塌了。</div>}
        {noHollow && <div className="warn-line quiet">还没有开口，先选「开口」掏出内腔。</div>}
        {!thin && stats?.hollow && stats.wallMin >= 0.45 && stats.wallMin <= 1.9 && (
          <div className="good-line">壁厚正好，可以入窑了。</div>
        )}

        <div className="zoom-control">
          <button className="zoom-btn" onClick={() => setZoomSafe(zoom - 0.15)} aria-label="缩小">
            −
          </button>
          <button className="zoom-value" onClick={() => setZoomSafe(1)} title="点击回到 100%">
            {Math.round(zoom * 100)}%
          </button>
          <button className="zoom-btn" onClick={() => setZoomSafe(zoom + 0.15)} aria-label="放大">
            +
          </button>
        </div>
      </aside>

      <div className="stage-actions">
        <div className="tool-hint">
          <span className="hint-seal">法</span>
          {activeTool.hint} 滚轮缩放，右键拖动平移，双击回正。
        </div>
        <button className="mobile-action-btn" onClick={sheet.show} aria-expanded={sheet.open}>
          器型
        </button>
        <button className="primary-btn" onClick={finish}>
          定形 · 看坯
        </button>
      </div>

      {result && (
        <Modal onClose={closeResult} closing={closing}>
          <div className="modal-kicker">坯体已成</div>
          <div className="result-head">
            <h3 className="modal-title">{specimen.name}</h3>
            <div className={`grade grade-${result.grade}`}>{result.grade}</div>
          </div>
          <div className="score-row">
            <div className="score-big">{result.score}</div>
            <div className="score-meta">
              <span>器型评分</span>
              <em>器高 {result.stats.height.toFixed(1)} cm · 腹径 {result.stats.belly.toFixed(1)} cm</em>
            </div>
          </div>
          <div className="notes">
            {result.notes.length ? result.notes.map((n, i) => <p key={i}>{n}</p>) : <p>形制端正，可入窑。</p>}
          </div>
          <div className="modal-foot">
            <button className="ghost-btn" onClick={closeResult}>
              再修一修
            </button>
            <button className="primary-btn" onClick={confirm}>
              去绘瓷 →
            </button>
          </div>
        </Modal>
      )}

      <StageIntro id="wheel" lines={stageStory.wheel}>
        <span />
      </StageIntro>
      <FirstGuide
        id="wheel"
        title="拉坯 · 鼠键引导"
        subtitle="轮子转着，泥在手里长高。先看一遍，再上手。"
        steps={[
          { keys: ['1', '2', '3', '4'], text: '切换工具：提拉 / 塑形 / 开口 / 修整。也可以用左侧按钮。' },
          { keys: ['左键拖动'], text: '提拉：按住上下拖；塑形、开口：在某高度左右拖；修整：按住抹平。' },
          { keys: ['滚轮'], text: '缩放视角；面板底部有 − / 百分比 / + 按钮，点击百分比回到 100%。' },
          { keys: ['右键拖动'], text: '平移画面；双击画布回正。' },
          { keys: ['定形 · 看坯'], text: '先开口、修好器型，再定形。器型谱会显示红金虚线与你的坯的差距。' },
        ]}
        touch={{
          title: '拉坯 · 触控引导',
          subtitle: '轮子转着，泥在手里长高。先看一遍，再上手。',
          steps: [
            { keys: ['1', '2', '3', '4'], text: '点按底部按钮切换：提拉 / 塑形 / 开口 / 修整。' },
            { keys: ['单指拖动'], text: '提拉：上下拖；塑形、开口：在某高度左右拖；修整：小幅移动抹平。' },
            { keys: ['器型'], text: '点按底部「器型」或右上预览，查看器型谱、壁厚；− / + 或双指捏合缩放视角。' },
            { keys: ['定形 · 看坯'], text: '先开口、修好器型，再定形。器型谱会显示红金虚线与你的坯的差距。' },
          ],
        }}
      />
    </div>
  )
}
