import { useEffect, useMemo, useState } from 'react'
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

export default function GalleryScreen() {
  const go = useGame((s) => s.go)
  const resetRun = useGame((s) => s.resetRun)
  const nickname = useGame((s) => s.nickname)
  const [works, setWorks] = useState<WorkRecord[]>([])
  const [board, setBoard] = useState<BoardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [filter, setFilter] = useState<'all' | 'mine'>('all')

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
    <div className="gallery-screen">
      <header className="gallery-head">
        <div>
          <span className="kicker">窯口展館 · GALLERY</span>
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
          <button className="primary-btn" onClick={resetRun}>
            再入一窑
          </button>
        </div>
      </header>

      {offline && (
        <div className="offline-banner">
          未连接到展馆服务，当前显示本机作品。运行 <code>npm run dev:server</code> 后，作品会同步到展馆。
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
              <button className="primary-btn" onClick={resetRun}>
                开始第一窑 →
              </button>
            </div>
          ) : (
            <div className="work-grid">
              {merged.map((w) => (
                <article className="work-card" key={w.id}>
                  <div className="work-thumb">
                    {w.thumb ? <img src={w.thumb} alt={w.title} /> : <div className="work-placeholder">{w.title.slice(0, 1)}</div>}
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

        <aside className="board panel">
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
            作品会保存在展馆服务端（SQLite），所有窑工都能看到。
          </div>
        </aside>
      </div>

      <footer className="gallery-foot">
        <button className="link-btn" onClick={() => go('title')}>
          回到封面
        </button>
        <span>·</span>
        <span>景德镇 · 窑火千年</span>
      </footer>
    </div>
  )
}
