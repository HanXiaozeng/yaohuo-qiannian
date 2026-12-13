import { useEffect, useMemo, useRef, useState } from 'react'
import RevealScene, { type RevealApi } from '../scenes/RevealScene.tsx'
import StageIntro from '../ui/StageIntro.tsx'
import { glazes, formSpecs, stageStory } from '../game/data.ts'
import { finalScore, gradeOf } from '../game/vessel.ts'
import { useGame } from '../state/store.ts'
import { localWorks, publishWork, saveLocalWork } from '../net/api.ts'
import type { WorkRecord } from '../game/types.ts'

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

  const [photo, setPhoto] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(false)
  const [showGrade, setShowGrade] = useState(false)
  const apiRef = useRef<RevealApi | null>(null)
  const captureRef = useRef<string | null>(null)

  const spec = formSpecs[formId]
  const glaze = glazeId ? glazes[glazeId] : glazes.qinghua

  const overall = useMemo(() => {
    if (!formResult || !firing || !decoration || !clay) return 0
    return finalScore(formResult, clay.score, firing, decoration)
  }, [formResult, firing, decoration, clay])

  const grade = gradeOf(overall)

  useEffect(() => {
    if (!formResult || !firing || !decoration || !clay) return
    setFinal({ score: overall, grade })
    const t1 = window.setTimeout(() => setShowGrade(true), 1200)
    const t2 = window.setTimeout(() => {
      const shot = apiRef.current?.capture()
      if (shot) {
        captureRef.current = shot
        setPhoto(shot)
      }
    }, 4200)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [overall, grade, formResult, firing, decoration, clay, setFinal])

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
    const thumb = captureRef.current ?? apiRef.current?.capture() ?? ''
    const work: WorkRecord = {
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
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
    const shot = captureRef.current ?? apiRef.current?.capture()
    if (!shot) return
    const a = document.createElement('a')
    a.href = shot
    a.download = `${title}.jpg`
    a.click()
  }

  return (
    <div className="stage-screen reveal-screen">
      <RevealScene
        points={vessel.points}
        height={vessel.height}
        glazeId={glaze.id}
        firing={firing}
        decoration={decoration.dataUrl}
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
          <span>{grade}</span>
        </div>
        <div className="reveal-score">
          <b>{overall}</b>
          <em>综合评分</em>
        </div>
        <p className="reveal-outcome">{firing.outcome}</p>
      </div>

      <aside className="panel reveal-info">
        <h3>{title}</h3>
        <em className="reveal-author">窑工 · {nickname || '无名窑工'}</em>
        <div className="reveal-scores">
          {[
            ['泥料', clay.score, '取土 · 二元配方'],
            ['器型', formResult.score, '拉坯 · 器型谱'],
            ['绘瓷', decoration.score, '绘瓷 · 纹样'],
            ['烧成', firing.score, '烧窑 · 火路'],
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
        <div className="reveal-meta">
          <span>釉色 <b>{glaze.name}</b></span>
          <span>峰值 <b>{firing.peak}°C</b></span>
          <span>还原 <b>{Math.round(firing.reduction * 100)}%</b></span>
        </div>
      </aside>

      {photo && (
        <figure className="reveal-photo">
          <img src={photo} alt={`${title} 瓷照`} />
          <figcaption>开窑瓷照 · {title}</figcaption>
        </figure>
      )}

      <div className="reveal-actions">
        <button className="ghost-btn" onClick={() => go('gallery')}>
          展馆
        </button>
        <button className="ghost-btn" onClick={download}>
          存瓷照
        </button>
        <button className="ghost-btn" onClick={resetRun}>
          再烧一窑
        </button>
        {published ? (
          <button className="primary-btn" onClick={() => go('gallery')}>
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
        万历年间，景德镇的瓷器沿昌江而下，经鄱阳湖入长江，随商船驶向南海。
        「工匠来八方，器成天下走」——你烧的这件瓷器，也将踏上自己的路。
      </div>

      <StageIntro id="reveal" lines={stageStory.reveal}>
        <span />
      </StageIntro>
    </div>
  )
}
