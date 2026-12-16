import { useMemo, useRef, useState } from 'react'
import DecorateScene, { type BrushKind, type BrushState, type DecorApi, type StampKind } from '../scenes/DecorateScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import FirstGuide from '../ui/FirstGuide.tsx'
import Modal from '../ui/Modal.tsx'
import { useMobileSheet } from '../ui/useMobileSheet.ts'
import { clamp, glazeList, glazes, stageStory } from '../game/data.ts'
import { evaluateDecoration } from '../game/decoration.ts'
import { useGame } from '../state/store.ts'
import { sealPreviewDataUrl } from '../three/seal.ts'
import type { DecorationResult, GlazeId } from '../game/types.ts'

const brushes: Array<{ id: BrushKind; name: string; desc: string }> = [
  { id: 'line', name: '勾线', desc: '细笔勾轮廓' },
  { id: 'wash', name: '分水', desc: '淡彩染面' },
  { id: 'dot', name: '点染', desc: '点苔与花心' },
  { id: 'gold', name: '描金', desc: '金彩点睛' },
  { id: 'relief', name: '堆刻', desc: '在釉下堆出凹凸' },
]

const stamps: Array<{ id: StampKind; name: string }> = [
  { id: 'lotus', name: '缠枝莲' },
  { id: 'wave', name: '海水纹' },
  { id: 'cloud', name: '如意云' },
]

function SealPreview({ text }: { text: string }) {
  const src = useMemo(() => sealPreviewDataUrl(text), [text])
  return (
    <div className="seal-preview">
      <img src={src} alt={`底款印章预览：${text}`} draggable={false} />
    </div>
  )
}

export default function DecorateScreen() {
  const glazeId = useGame((s) => s.glazeId)
  const setGlaze = useGame((s) => s.setGlaze)
  const vessel = useGame((s) => s.vessel)
  const formId = useGame((s) => s.formId)
  const setDecoration = useGame((s) => s.setDecoration)
  const go = useGame((s) => s.go)
  const sCount = useGame((s) => s.sCount)
  const nickname = useGame((s) => s.nickname)
  const unlocked = sCount > 0

  const [brush, setBrush] = useState<BrushState>({ kind: 'line', size: 6 })
  const sheet = useMobileSheet()
  const [turning, setTurning] = useState(false)
  const [strokes, setStrokes] = useState(0)
  const [result, setResult] = useState<DecorationResult | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [patternHeight, setPatternHeight] = useState(62)
  const [patternScale, setPatternScale] = useState(100)
  const [patternRelief, setPatternRelief] = useState(false)
  const [sealOpen, setSealOpen] = useState(false)
  const [sealClosing, setSealClosing] = useState(false)
  const [sealText, setSealText] = useState('')
  const [bottomView, setBottomView] = useState(false)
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
          {glazeList.map((g) => {
            const locked = !!g.advanced && !unlocked
            return (
              <button
                key={g.id}
                className={`glaze-card ${locked ? 'is-locked' : ''}`}
                disabled={locked}
                onClick={() => setGlaze(g.id)}
                title={locked ? '炼制出 S 级及以上瓷器后解锁' : g.note}
              >
                <span className="glaze-swatch" style={{ background: g.base }}>
                  <i style={{ background: g.pigment }} />
                  {locked && <b className="lock-badge">S 解锁</b>}
                </span>
                <strong>{g.name}</strong>
                <em>{g.underglaze ? '釉下彩' : '高温颜色釉'}{g.advanced ? ' · 进阶' : ''}</em>
                <p>{g.note}</p>
              </button>
            )
          })}
        </div>
        {sCount === 0 && <div className="glaze-warning quiet">初次炼制：先以基础釉色烧出一件 S 级及以上瓷器，即可解锁釉里红、天青、甜白与更多器型。</div>}
        {!vessel && (
          <div className="glaze-warning">
            还没有坯体。<button className="link-btn" onClick={() => go('wheel')}>先去拉坯 →</button>
          </div>
        )}
        <StageIntro id="decorate" lines={stageStory.decorate}>
          <span />
        </StageIntro>
        <FirstGuide
          id="decorate"
          title="绘瓷 · 鼠键引导"
          subtitle="左键落笔，右键转瓶。先在素坯上画，再到器底落款。"
          steps={[
            { keys: ['左键拖动'], text: '在瓶身上直接落笔。勾线、分水、点染、描金、堆刻可在左侧切换，笔锋粗细可调。' },
            { keys: ['纹样'], text: '先选纹样，再调「高度」与「大小」，点击纹样名放置；同一高度带的旧纹样会被替换，不会叠在一起。' },
            { keys: ['堆刻'], text: '选「堆刻」落笔，或开启纹样「凹凸」，在釉下堆出摸得到的起伏；器底可盖自己的底款。' },
            { keys: ['右键拖动'], text: '全角度转瓶，滚轮缩放，双击回正；也可以点「看底款」翻到底面。' },
          ]}
          touch={{
            title: '绘瓷 · 触控引导',
            subtitle: '单指落笔，底部工具栏转瓶。先在素坯上画，再到器底落款。',
            steps: [
              { keys: ['单指拖动'], text: '在瓶身上直接拖动落笔；勾线、分水、点染、描金、堆刻在底部「画笔」面板里切换。' },
              { keys: ['画笔'], text: '点按「画笔」可调笔锋、纹样高度与大小、凹凸，并可撤销、落款、洗去。' },
              { keys: ['转瓶'], text: '点按底部「转瓶」后再拖动可全角度旋转；双指捏合缩放；点按「看底」翻到底面。' },
              { keys: ['绘成 · 入窑'], text: '画完后点按底部按钮入窑。' },
            ],
          }}
        />
      </div>
    )
  }

  const glaze = glazes[glazeId]
  const patternV = 0.06 + (patternHeight / 100) * 0.38

  const previewClose = () => {
    if (closing) return
    setClosing(true)
    window.setTimeout(() => {
      setResult(null)
      setClosing(false)
    }, 360)
  }

  const finish = () => {
    const exp = apiRef.current?.export()
    if (!exp) return
    const evaluation = evaluateDecoration(exp.analysis, glaze)
    const deco: DecorationResult = {
      dataUrl: exp.dataUrl,
      reliefDataUrl: exp.reliefDataUrl,
      seal: exp.seal,
      strokes: exp.strokes,
      coverage: exp.coverage,
      score: evaluation.score,
      breakdown: evaluation.breakdown,
      notes: evaluation.notes,
    }
    const shot = apiRef.current?.capture(1000, 750) ?? null
    setPreview(shot)
    setDecoration(deco)
    setResult(deco)
  }

  const closeSeal = () => {
    if (sealClosing) return
    setSealClosing(true)
    window.setTimeout(() => {
      setSealOpen(false)
      setSealClosing(false)
    }, 340)
  }

  const applySeal = () => {
    const text = sealText.trim().slice(0, 4)
    setSealClosing(true)
    window.setTimeout(() => {
      apiRef.current?.seal(text)
      setSealOpen(false)
      setSealClosing(false)
      setBottomView(!!text)
      if (text) apiRef.current?.view('bottom')
    }, 320)
  }

  return (
    <div className="stage-screen decorate-screen">
      <DecorateScene
        key={`${glazeId}-${vessel.height}`}
        points={vessel.points}
        height={vessel.height}
        glazeId={glazeId}
        brush={brush}
        turning={turning}
        initialSeal={result?.seal ?? undefined}
        onApi={(api) => {
          apiRef.current = api
        }}
        onStrokeCount={setStrokes}
      />

      <div className="stage-heading">
        <span className="kicker">第三道工序 · 绘瓷</span>
        <h2>绘瓷</h2>
        <p>{glaze.name} · {glaze.underglaze ? '钴料绘于素坯，罩釉入窑' : '釉色已定，金彩描饰'}</p>
      </div>

      {sheet.open && (
        <div className={`mobile-sheet-scrim ${sheet.closing ? 'is-closing' : ''}`} onClick={sheet.hide} aria-hidden="true" />
      )}

      <aside className={`panel brush-panel ${sheet.open ? 'is-mobile-open' : ''} ${sheet.closing ? 'is-closing' : ''}`}>
        <div className="mobile-sheet-head">
          <span>画笔与纹样</span>
          <button className="mobile-sheet-close" onClick={sheet.hide}>完成</button>
        </div>
        <div className="panel-head">
          <h3>笔</h3>
          <span className="panel-count">{strokes} 笔</span>
        </div>
        <div className="brush-grid five">
          {brushes.map((b) => (
            <button
              key={b.id}
              className={`brush-btn ${brush.kind === b.id ? 'is-active' : ''}`}
              onClick={() => setBrush({ ...brush, kind: b.id })}
              title={b.desc}
            >
              <span className={`brush-dot ${b.id}`} />
              {b.name}
            </button>
          ))}
        </div>
        <label className="size-row">
          <span>笔锋</span>
          <input type="range" min={2} max={26} value={brush.size} onChange={(e) => setBrush({ ...brush, size: Number(e.target.value) })} />
          <b>{brush.size}</b>
        </label>

        <div className="panel-sub">纹样 · 高度与大小</div>
        <div className="stamp-row">
          {stamps.map((s) => (
            <button key={s.id} className="stamp-btn" onClick={() => apiRef.current?.stamp(s.id, patternV, patternScale / 100, patternRelief)}>
              {s.name}
            </button>
          ))}
        </div>
        <label className="size-row compact">
          <span>高度</span>
          <input type="range" min={0} max={100} value={patternHeight} onChange={(e) => setPatternHeight(Number(e.target.value))} />
          <b>{patternHeight}%</b>
        </label>
        <label className="size-row compact">
          <span>大小</span>
          <input type="range" min={60} max={160} value={patternScale} onChange={(e) => setPatternScale(Number(e.target.value))} />
          <b>{patternScale}%</b>
        </label>
        <button className={`relief-toggle ${patternRelief ? 'is-active' : ''}`} onClick={() => setPatternRelief(!patternRelief)}>
          <span className="check" />纹样凹凸
        </button>

        <div className="deco-actions">
          <button className="mini-btn" onClick={() => apiRef.current?.undo()}>撤销</button>
          <button className="mini-btn" onClick={() => { setSealOpen(true); setSealText(sealText || nickname.slice(0, 2) || '御窑') }}>落款</button>
          <button className="mini-btn" onClick={() => apiRef.current?.clear()}>洗去</button>
        </div>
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
          <div><span>落笔</span><b>{strokes}</b></div>
          <div><span>器型</span><b>{formId === 'meiping' ? '梅瓶' : formId === 'yuhuchun' ? '玉壶春' : formId === 'guan' ? '盖罐' : formId === 'tianqiu' ? '天球瓶' : formId === 'hulu' ? '葫芦瓶' : '赏瓶'}</b></div>
        </div>
        <button className={`mini-btn wide ${turning ? 'is-active' : ''}`} onClick={() => setTurning(!turning)}>
          {turning ? '全角度转瓶 · 开' : '全角度转瓶 · 关'}
        </button>
        <div className="deco-view-row">
          <button className={`mini-btn ${bottomView ? 'is-active' : ''}`} onClick={() => {
            const next = !bottomView
            setBottomView(next)
            apiRef.current?.view(next ? 'bottom' : 'front')
          }}>{bottomView ? '回到正面' : '看底款'}</button>
          <button className="mini-btn" onClick={() => { setSealOpen(true); setSealText(sealText || nickname.slice(0, 2) || '御窑') }}>底款印章</button>
        </div>
        <p className="panel-tip">左键在瓶身落笔；右键拖动全角度转瓶。</p>
      </aside>

      <div className="mobile-deco-tools" role="toolbar" aria-label="绘瓷工具">
        <button className="mobile-deco-tool" onClick={sheet.show} aria-expanded={sheet.open}>
          画笔
        </button>
        <button className="mobile-deco-tool" onClick={() => apiRef.current?.undo()}>
          撤销
        </button>
        <button
          className={`mobile-deco-tool ${turning ? 'is-active' : ''}`}
          onClick={() => setTurning(!turning)}
          aria-pressed={turning}
        >
          转瓶
        </button>
        <button
          className={`mobile-deco-tool ${bottomView ? 'is-active' : ''}`}
          onClick={() => {
            const next = !bottomView
            setBottomView(next)
            apiRef.current?.view(next ? 'bottom' : 'front')
          }}
          aria-pressed={bottomView}
        >
          {bottomView ? '正面' : '看底'}
        </button>
        <button
          className="mobile-deco-tool"
          onClick={() => {
            setSealOpen(true)
            setSealText(sealText || nickname.slice(0, 2) || '御窑')
          }}
        >
          落款
        </button>
      </div>

      <div className="stage-actions">
        <div className="tool-hint">
          <span className="hint-seal">法</span>
          青花分水，一笔浓淡皆是火里要还的。画完可全角度检查，再入窑。
        </div>
        <button className="primary-btn" onClick={finish} disabled={strokes === 0}>
          绘成 · 入窑
        </button>
      </div>

      {sealOpen && (
        <Modal onClose={closeSeal} closing={sealClosing}>
          <div className="modal-kicker">器底落款</div>
          <h3 className="modal-title">盖一方自己的章</h3>
          <p className="mix-desc">底款会出现在器底，也可随时翻看。最多四个字，如「御窑」「昌南」「某记」。</p>
          <div className="seal-edit-row">
            <input
              className="seal-input"
              value={sealText}
              maxLength={4}
              placeholder="最多四字"
              onChange={(e) => setSealText(e.target.value)}
              autoFocus
            />
            <SealPreview text={sealText.trim().slice(0, 4) || '印'} />
          </div>
          <div className="modal-foot">
            <button className="ghost-btn" onClick={closeSeal}>取消</button>
            <button className="primary-btn" onClick={applySeal}>落款</button>
          </div>
        </Modal>
      )}

      {result && (
        <Modal onClose={previewClose} closing={closing}>
          <div className="modal-kicker">绘瓷已成</div>
          <div className="deco-preview">
            <img src={preview ?? result.dataUrl} alt="瓷面纹样" />
            <div className="deco-preview-info">
              <h3 className="modal-title">{glaze.name} · {formId === 'meiping' ? '梅瓶' : formId === 'yuhuchun' ? '玉壶春瓶' : formId === 'guan' ? '盖罐' : formId === 'tianqiu' ? '天球瓶' : formId === 'hulu' ? '葫芦瓶' : '赏瓶'}</h3>
              <div className="score-row compact">
                <div className="score-big">{result.score}</div>
                <div className="score-meta">
                  <span>绘瓷评分</span>
                  <em>{result.strokes} 笔 · 覆盖 {Math.round(result.coverage * 100)}%</em>
                </div>
              </div>
              <div className="deco-breakdown">
                {result.breakdown &&
                  ([
                    ['构图', result.breakdown.composition],
                    ['配色', result.breakdown.color],
                    ['笔意', result.breakdown.brushwork],
                    ['均衡', result.breakdown.balance],
                  ] as Array<[string, number]>).map(([label, v]) => (
                    <div className="deco-brow" key={label}>
                      <span>{label}</span>
                      <i><b style={{ width: `${v}%` }} /></i>
                      <em>{v}</em>
                    </div>
                  ))}
              </div>
            </div>
          </div>
          <div className="notes">
            {(result.notes ?? []).slice(0, 4).map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
          <div className="modal-foot">
            <button className="ghost-btn" onClick={previewClose}>再添几笔</button>
            <button className="primary-btn" onClick={() => go('kiln')}>入窑烧制 →</button>
          </div>
        </Modal>
      )}

      {!result && (
        <StageIntro id="decorate" lines={stageStory.decorate}>
          <span />
        </StageIntro>
      )}
      <FirstGuide
        id="decorate"
        title="绘瓷 · 鼠键引导"
        subtitle="左键落笔，右键转瓶。先在素坯上画，再到器底落款。"
        steps={[
          { keys: ['左键拖动'], text: '在瓶身上直接落笔。勾线、分水、点染、描金、堆刻可在左侧切换，笔锋粗细可调。' },
          { keys: ['纹样'], text: '先选纹样，再调「高度」与「大小」，点击纹样名放置；同一高度带的旧纹样会被替换，不会叠在一起。' },
          { keys: ['堆刻'], text: '选「堆刻」落笔，或开启纹样「凹凸」，在釉下堆出摸得到的起伏；器底可盖自己的底款。' },
          { keys: ['右键拖动'], text: '全角度转瓶，滚轮缩放，双击回正；也可以点「看底款」翻到底面。' },
        ]}
        touch={{
          title: '绘瓷 · 触控引导',
          subtitle: '单指落笔，底部工具栏转瓶。先在素坯上画，再到器底落款。',
          steps: [
            { keys: ['单指拖动'], text: '在瓶身上直接拖动落笔；勾线、分水、点染、描金、堆刻在底部「画笔」面板里切换。' },
            { keys: ['画笔'], text: '点按「画笔」可调笔锋、纹样高度与大小、凹凸，并可撤销、落款、洗去。' },
            { keys: ['转瓶'], text: '点按底部「转瓶」后再拖动可全角度旋转；双指捏合缩放；点按「看底」翻到底面。' },
            { keys: ['绘成 · 入窑'], text: '画完后点按底部按钮入窑。' },
          ],
        }}
      />
    </div>
  )
}
