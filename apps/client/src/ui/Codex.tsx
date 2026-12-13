import { useEffect } from 'react'
import { codexEntries } from '../game/data.ts'
import { useGame } from '../state/store.ts'

export default function Codex() {
  const openCodex = useGame((s) => s.openCodex)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openCodex(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openCodex])

  return (
    <div className="codex-layer">
      <div className="codex-scrim" onClick={() => openCodex(false)} />
      <div className="codex">
        <header className="codex-head">
          <div>
            <span className="kicker">景德镇 · 非遗档案</span>
            <h2>瓷艺图鉴</h2>
            <p>土、坯、青、火、海——一件瓷器的五重身世。</p>
          </div>
          <button className="close-btn" onClick={() => openCodex(false)} aria-label="关闭">
            ✕
          </button>
        </header>
        <div className="codex-grid">
          {codexEntries.map((e) => (
            <article className="codex-card" key={e.id}>
              <span className="codex-seal">{e.seal}</span>
              <h3>{e.title}</h3>
              <p>{e.body}</p>
              <div className="codex-fact">
                <span>考</span>
                {e.fact}
              </div>
            </article>
          ))}
        </div>
        <footer className="codex-foot">
          <span>景德镇传统制瓷技艺 · 七十二道工序</span>
          <span>2006 年列入第一批国家级非物质文化遗产名录</span>
        </footer>
      </div>
    </div>
  )
}
