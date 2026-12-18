import { useEffect, useMemo, useRef, useState } from 'react'
import RevealScene, { type RevealApi } from '../scenes/RevealScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import FirstGuide from '../ui/FirstGuide.tsx'
import { useMobileSheet } from '../ui/useMobileSheet.ts'
import { glazes, formSpecs, kilnDefs, stageStory } from '../game/data.ts'
import { finalGrade, finalScore } from '../game/vessel.ts'
import { useGame } from '../state/store.ts'
import { localWorks, publishWork, saveLocalWork } from '../net/api.ts'
import type { WorkRecord } from '../game/types.ts'

const defectClass: Record<string, string> = {
  crackle: 'good',
  crack: 'bad',
  yellow: 'warn',
  black: 'bad',
  sag: 'bad',
  explode: 'bad',
  cold: 'warn',
  rough: 'warn',
}

export default function RevealScreen() {
  const vessel = useGame((s) => s.vessel)
  const formId = useGame((s) => s.formId)
  const glazeId = useGame((s) => s.glazeId)
  const firing = useGame((s) => s.firing)
  const decoration = useGame((s) => s.decoration)
  const formResult = useGame((s) => s.formResult)
  const clay = useGame((s) => s.clay)
  const player = useGame((s) => s.player)
  const nickname = useGame((s) => s.nickname)
  const setFinal = useGame((s) => s.setFinal)
  const resetRun = useGame((s) => s.resetRun)
  const go = useGame((s) => s.go)
  const openGallery = useGame((s) => s.openGallery)
  const sCount = useGame((s) => s.sCount)

  const [photo, setPhoto] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(false)
  const [showGrade, setShowGrade] = useState(false)
  const sheet = useMobileSheet()
  const [bottomView, setBottomView] = useState(false)
  const apiRef = useRef<RevealApi | null>(null)
  const captureRef = useRef<string | null>(null)
  const cutoutRef = useRef<string | null>(null)

  const spec = formSpecs[formId]
  const glaze = glazeId ? glazes[glazeId] : glazes.qinghua

  const overall = useMemo(() => {
    if (!formResult || !firing || !decoration || !clay) return 0
    return finalScore(formResult, clay.score, firing, decoration)
  }, [formResult, firing, decoration, clay])

  const grade = formResult && firing && decoration && clay ? finalGrade(overall) : 'C'

  useEffect(() => {
    if (!formResult || !firing || !decoration || !clay) return
    setFinal({ score: overall, grade })
    const t1 = window.setTimeout(() => setShowGrade(true), 1100)
    const t2 = window.setTimeout(() => {
      const shot = apiRef.current?.capture('photo')
      if (shot) {
        captureRef.current = shot
        setPhoto(shot)
      }
      const cutout = apiRef.current?.captureCutout()
      if (cutout) cutoutRef.current = cutout
    }, 4200)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overall, grade])

  if (!vessel || !firing || !decoration || !formResult || !clay) {
    return (
      <div className="stage-screen empty-screen">
        <h2>这一窑还没有烧成</h2>
        <p>先完成取土、拉坯、绘瓷、烧窑，再来开窑。</p>
        <button className="primary-btn" onClick={() => go('clay')}>
          从头入窑 →
        </button>
      </div>
    )
  }

  const title = `${glaze.name}·${spec.name}`

  const publish = async () => {
    if (publishing || published) return
    setPublishing(true)
    const cutout = cutoutRef.current || apiRef.current?.captureCutout() || ''
    const thumb = cutout || captureRef.current || apiRef.current?.capture('thumb') || ''
    const work: WorkRecord = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title,
      author: nickname || '无名窑工',
      glaze: glaze.id,
      form: spec.id,
      score: overall,
      grade,
      thumb,
      createdAt: Date.now(),
    }
    let ok = false
    if (player?.token) {
      try {
        await publishWork(player.token, {
          title,
          author: work.author,
          glaze: glaze.id,
          form: spec.id,
          score: overall,
          grade,
          thumb,
          profile: vessel.points,
        })
        ok = true
      } catch {
        ok = false
      }
    }
    if (!ok) saveLocalWork(work)
    setPublishing(false)
    setPublished(true)
    const existing = localWorks()
    void existing
  }

  const download = () => {
    const shot = apiRef.current?.capture('high')
    if (!shot) return
    const a = document.createElement('a')
    a.href = shot
    a.download = `${title}.jpg`
    a.click()
  }

  const defects = firing.defects ?? []

  return (
    <div className="stage-screen reveal-screen">
      <RevealScene
        points={vessel.points}
        height={vessel.height}
        glazeId={glaze.id}
        firing={firing}
        decoration={decoration}
        onApi={(api) => {
          apiRef.current = api
        }}
      />

      <div className="reveal-head">
        <span className="kicker">第五道工序 · 开窑</span>
        <h2>开窑</h2>
        <p>窑门打开，一束光落在釉面上——那是火留下的颜色。</p>
      </div>

      <div className={`reveal-grade ${showGrade ? 'is-in' : ''}`}>
        <div className="reveal-seal">
          <span className={grade === 'S+' ? 'is-plus' : undefined}>{grade}</span>
        </div>
        <div className="reveal-score">
          <b>{overall}</b>
          <em>综合评分</em>
        </div>
        <p className="reveal-outcome">{firing.outcome}</p>
        <div className="defect-row">
          {defects.map((d, i) => (
            <span key={i} className={`defect-chip ${defectClass[d.type] ?? 'warn'}`}>
              {d.label}
            </span>
          ))}
        </div>
      </div>

      {sheet.open && (
        <div className={`mobile-sheet-scrim ${sheet.closing ? 'is-closing' : ''}`} onClick={sheet.hide} aria-hidden="true" />
      )}

      <aside className={`panel reveal-info ${sheet.open ? 'is-mobile-open' : ''} ${sheet.closing ? 'is-closing' : ''}`}>
        <div className="mobile-sheet-head">
          <span>评分详情</span>
          <button className="mobile-sheet-close" onClick={sheet.hide}>完成</button>
        </div>
        <h3>{title}</h3>
        <em className="reveal-author">窑工 · {nickname || '无名窑工'}</em>
        <p className="reveal-info-outcome">{firing.outcome}</p>
        {defects.length > 0 && (
          <div className="defect-row reveal-info-defects">
            {defects.map((d, i) => (
              <span key={i} className={`defect-chip ${defectClass[d.type] ?? 'warn'}`}>
                {d.label}
              </span>
            ))}
          </div>
        )}
        <div className="reveal-scores">
          {[
            ['泥料', clay.score, '取土 · 配方'],
            ['器型', formResult.score, '拉坯 · 器型谱'],
            ['绘瓷', decoration.score, '构图 · 配色 · 笔意'],
            ['烧成', firing.score, '窑炉 · 火路'],
          ].map(([label, value, sub]) => (
            <div className="reveal-row" key={label as string}>
              <span>{label}</span>
              <div className="reveal-bar">
                <i style={{ width: `${value}%` }} />
              </div>
              <b>{value}</b>
              <em>{sub}</em>
            </div>
          ))}
        </div>
        {decoration.breakdown && (
          <div className="reveal-deco-break">
            <span>构图 {decoration.breakdown.composition}</span>
            <span>配色 {decoration.breakdown.color}</span>
            <span>笔意 {decoration.breakdown.brushwork}</span>
            <span>均衡 {decoration.breakdown.balance}</span>
          </div>
        )}
        <div className="reveal-meta">
          <span>釉色 <b>{glaze.name}</b></span>
          <span>窑炉 <b>{kilnDefs[firing.kiln ?? 'wood']?.name ?? '柴窑'}</b></span>
          <span>峰值 <b>{firing.peak}°C</b></span>
        </div>
        <p className="reveal-unlock">
          {sCount > 0
            ? '进阶泥料、釉色、器型与窑炉已解锁'
            : '炼出 S 级及以上后，解锁紫金土、釉里红、天青、甜白、天球瓶、葫芦瓶、赏瓶、气窑、电窑'}
        </p>
      </aside>

      {photo && (
        <figure className="reveal-photo">
          <img src={photo} alt={`${title} 瓷照`} />
          <figcaption>开窑瓷照 · {title}</figcaption>
        </figure>
      )}

      <div className="reveal-view-row">
        <span>左键拖动 · 全角度预览</span>
        <button
          className={`mini-btn ${bottomView ? 'is-active' : ''}`}
          onClick={() => {
            const next = !bottomView
            setBottomView(next)
            apiRef.current?.view(next ? 'bottom' : 'front')
          }}
        >
          {bottomView ? '回到正面' : '看底款'}
        </button>
        <button className="mini-btn mobile-only" onClick={sheet.show} aria-expanded={sheet.open}>
          详情
        </button>
      </div>

      <div className="reveal-actions">
        <button className="ghost-btn" onClick={() => openGallery()}>
          展馆
        </button>
        <button className="ghost-btn" onClick={download}>
          存高清瓷照
        </button>
        <button className="ghost-btn" onClick={resetRun}>
          再烧一窑
        </button>
        {published ? (
          <button className="primary-btn" onClick={() => openGallery()}>
            已入藏 · 去展馆 →
          </button>
        ) : (
          <button className="primary-btn" onClick={publish} disabled={publishing}>
            {publishing ? '入藏中…' : '入藏展馆'}
          </button>
        )}
      </div>

      <div className="reveal-epilogue">
        <span className="hint-seal">记</span>
        万历年间，景德镇的瓷器沿昌江而下，经鄱阳湖入长江，随商船驶向南海。「工匠来八方，器成天下走」——你烧的这件瓷器，也将踏上自己的路。
      </div>

      <StageIntro id="reveal" lines={stageStory.reveal}>
        <span />
      </StageIntro>
      <FirstGuide
        id="reveal"
        title="开窑 · 鼠键引导"
        subtitle="转动它，看看火留下的每一道痕迹，再决定要不要入藏。"
        steps={[
          { keys: ['左键拖动'], text: '全角度旋转查看瓷器；滚轮缩放，双击回正。' },
          { keys: ['看底款'], text: '翻到器底，看看自己落的那方印。' },
          { keys: ['存高清瓷照'], text: '导出 1600×1200 的高清照片；入藏展馆会使用更清晰的瓷照。' },
          { keys: ['入藏展馆'], text: 'S 级及以上作品会永久解锁进阶泥料、釉色、器型、气窑、电窑。' },
        ]}
        touch={{
          title: '开窑 · 触控引导',
          subtitle: '转动它，看看火留下的每一道痕迹，再决定要不要入藏。',
          steps: [
            { keys: ['单指拖动'], text: '全角度旋转查看瓷器；双指捏合缩放；点按上方「看底款」翻到底面。' },
            { keys: ['详情'], text: '点按上方「详情」，查看四项评分与构图、配色、笔意、均衡分。' },
            { keys: ['存高清瓷照'], text: '导出 1600×1200 的高清照片；入藏展馆会使用更清晰的瓷照。' },
            { keys: ['入藏展馆'], text: 'S 级及以上作品会永久解锁进阶泥料、釉色、器型、气窑、电窑。' },
          ],
        }}
      />
    </div>
  )
}
