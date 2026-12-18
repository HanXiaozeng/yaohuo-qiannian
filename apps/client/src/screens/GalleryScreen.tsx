import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchLeaderboard, fetchWorks, localWorks } from '../net/api.ts'
import { useGame } from '../state/store.ts'
import { glazes, formSpecs } from '../game/data.ts'
import type { WorkRecord } from '../game/types.ts'

interface BoardRow {
  author: string
  score: number
  grade: string
  title: string
}

function FullscreenGlyph({ collapse }: { collapse: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d={
          collapse
            ? 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5'
            : 'M9 4H4v5M15 4h5v5M9 20H4v-5M20 15v5h-5'
        }
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function WorkPreview({ work, onClose }: { work: WorkRecord; onClose: () => void }) {
  const glaze = glazes[work.glaze]?.name ?? work.glaze
  const form = formSpecs[work.form]?.name ?? work.form
  const date = new Date(work.createdAt).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  return (
    <div className="work-preview-layer" onClick={onClose}>
      <div className="work-preview-scrim" />
      <section
        className="work-preview-card"
        role="dialog"
        aria-modal="true"
        aria-label={`${work.title} 预览`}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close-btn work-preview-close" onClick={onClose} aria-label="关闭作品预览">
          ✕
        </button>
        <div className="work-preview-stage">
          {work.thumb ? (
            <img src={work.thumb} alt={work.title} />
          ) : (
            <div className="work-placeholder">{work.title.slice(0, 1)}</div>
          )}
        </div>
        <div className="work-preview-caption">
          <span className="kicker">窑口展馆 · 藏品</span>
          <h3>{work.title}</h3>
          <div className="work-preview-facts">
            <span>窑工 · {work.author}</span>
            <span className={`work-preview-grade grade-${work.grade}`}>{work.grade}</span>
            <b>{work.score} 分</b>
          </div>
          <p>
            {glaze} · {form} · {date}
          </p>
        </div>
      </section>
    </div>
  )
}

export default function GalleryScreen() {
  const stage = useGame((s) => s.stage)
  const closeGallery = useGame((s) => s.closeGallery)
  const galleryFull = useGame((s) => s.galleryFull)
  const setGalleryFull = useGame((s) => s.setGalleryFull)
  const resetRun = useGame((s) => s.resetRun)
  const nickname = useGame((s) => s.nickname)

  const [works, setWorks] = useState<WorkRecord[]>([])
  const [board, setBoard] = useState<BoardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [filter, setFilter] = useState<'all' | 'mine'>('all')
  const [preview, setPreview] = useState<WorkRecord | null>(null)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const canExpand = stage === 'title' || stage === 'reveal'
  const full = canExpand && galleryFull

  useEffect(() => {
    let alive = true
    Promise.all([fetchWorks(), fetchLeaderboard()])
      .then(([w, b]) => {
        if (!alive) return
        setWorks(w)
        setBoard(b)
        setOffline(false)
      })
      .catch(() => {
        if (!alive) return
        setOffline(true)
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!canExpand && galleryFull) setGalleryFull(false)
  }, [canExpand, galleryFull, setGalleryFull])

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
    }
  }, [])

  const close = () => {
    if (closing) return
    setClosing(true)
    closeTimer.current = window.setTimeout(() => {
      closeGallery()
    }, 380)
  }

  const closeThen = (action: () => void) => {
    if (closing) return
    setClosing(true)
    closeTimer.current = window.setTimeout(() => {
      closeGallery()
      action()
    }, 380)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (preview) {
        setPreview(null)
        return
      }
      if (closing) return
      setClosing(true)
      closeTimer.current = window.setTimeout(() => {
        closeGallery()
      }, 380)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview, closing, closeGallery])

  const merged = useMemo(() => {
    const local = localWorks()
    const all = [...works]
    for (const w of local) if (!all.some((x) => x.id === w.id)) all.push(w)
    all.sort((a, b) => b.createdAt - a.createdAt)
    return filter === 'mine' ? all.filter((w) => w.author === (nickname || '无名窑工')) : all
  }, [works, filter, nickname])

  const localBoard = useMemo<BoardRow[]>(() => {
    return localWorks().map((w) => ({ author: w.author, score: w.score, grade: w.grade, title: w.title }))
  }, [])

  const mergedBoard = useMemo(() => {
    const all = [...board, ...localBoard]
    const map = new Map<string, BoardRow>()
    for (const row of all) {
      const key = `${row.author}-${row.title}-${row.score}`
      if (!map.has(key)) map.set(key, row)
    }
    return [...map.values()].sort((a, b) => b.score - a.score).slice(0, 8)
  }, [board, localBoard])

  return (
    <div className={`gallery-layer ${closing ? 'is-closing' : ''} ${full ? 'is-fullscreen' : ''}`}>
      <div className="gallery-scrim" onClick={close} aria-hidden="true" />
      <section
        className={`gallery-window ${full ? 'is-fullscreen' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="窑口展馆"
      >
        <div className="gallery-window-controls">
          {canExpand && (
            <button
              className="window-icon-btn"
              onClick={() => setGalleryFull(!full)}
              aria-label={full ? '退出全屏' : '放大展馆'}
              title={full ? '退出全屏' : '放大展馆'}
            >
              <FullscreenGlyph collapse={full} />
            </button>
          )}
          <button className="close-btn" onClick={close} aria-label="关闭展馆" title="关闭展馆">
            ✕
          </button>
        </div>

        <div className="gallery-scroll">
          <div className="gallery-screen">
            <header className="gallery-head">
              <div>
                <h2>窑火留痕</h2>
                <p>每一件瓷器，都是土、火与人的一次合谋。</p>
              </div>
              <div className="gallery-actions">
                <button className={`chip ${filter === 'all' ? 'is-active' : ''}`} onClick={() => setFilter('all')}>
                  全部展品
                </button>
                <button className={`chip ${filter === 'mine' ? 'is-active' : ''}`} onClick={() => setFilter('mine')}>
                  我的窑
                </button>
                <button className="primary-btn" onClick={() => closeThen(resetRun)}>
                  再入一窑
                </button>
              </div>
            </header>

            {offline && (
              <div className="offline-banner">
                展馆暂未连通，先看看本机的窑藏。稍后重试，作品会自动同步到展馆。
              </div>
            )}

            <div className="gallery-body">
              <section className="works">
                {loading && !merged.length ? (
                  <div className="empty-state">正在打开展馆…</div>
                ) : merged.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-seal">窑</span>
                    <h3>展馆里还没有你的瓷器</h3>
                    <p>走完取土、拉坯、绘瓷、烧窑，开窑之后便能入藏。</p>
                    <button className="primary-btn" onClick={() => closeThen(resetRun)}>
                      开始第一窑 →
                    </button>
                  </div>
                ) : (
                  <div className="work-grid">
                    {merged.map((w) => (
                      <article
                        className="work-card"
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`预览 ${w.title}`}
                        onClick={() => setPreview(w)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setPreview(w)
                          }
                        }}
                      >
                        <div className="work-thumb">
                          {w.thumb ? (
                            <img src={w.thumb} alt={w.title} />
                          ) : (
                            <div className="work-placeholder">{w.title.slice(0, 1)}</div>
                          )}
                          <span className={`work-grade grade-${w.grade}`}>{w.grade}</span>
                        </div>
                        <div className="work-meta">
                          <h3>{w.title}</h3>
                          <div>
                            <span>{w.author}</span>
                            <span className="work-score">{w.score} 分</span>
                          </div>
                          <p>
                            {glazes[w.glaze]?.name ?? w.glaze} · {formSpecs[w.form]?.name ?? w.form}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <aside className="board panel no-drag">
                <div className="panel-head">
                  <h3>窑榜</h3>
                  <span className="panel-count">TOP 8</span>
                </div>
                {mergedBoard.length === 0 ? (
                  <p className="panel-tip">烧成一件瓷器，便可上榜。</p>
                ) : (
                  <ol className="board-list">
                    {mergedBoard.map((row, i) => (
                      <li key={`${row.author}-${i}`}>
                        <span className={`rank r${i + 1}`}>{i + 1}</span>
                        <div>
                          <strong>{row.title}</strong>
                          <em>{row.author}</em>
                        </div>
                        <b>{row.score}</b>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="board-note">
                  <span className="hint-seal">展</span>
                  入藏之后，所有窑工都能在这里看见你的瓷器。
                </div>
              </aside>
            </div>

            <footer className="gallery-foot">
              <button className="link-btn" onClick={close}>
                返回
              </button>
              <span>·</span>
              <span>景德镇 · 窑火千年</span>
            </footer>
          </div>
        </div>
      </section>

      {preview && <WorkPreview work={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
