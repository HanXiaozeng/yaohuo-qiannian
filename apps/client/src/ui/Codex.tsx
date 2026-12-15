import { useEffect, useRef, useState } from 'react'
import { codexEntries } from '../game/data.ts'
import { useGame } from '../state/store.ts'

export default function Codex() {
  const openCodex = useGame((s) => s.openCodex)
  const [closing, setClosing] = useState(false)
  const timer = useRef<number | null>(null)

  const close = () => {
    if (closing) return
    setClosing(true)
    timer.current = window.setTimeout(() => openCodex(false), 380)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (timer.current) window.clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={`codex-layer ${closing ? 'is-closing' : ''}`}>
      <div className="codex-scrim" onClick={close} />
      <div className="codex">
        <header className="codex-head">
          <div>
            <span className="kicker">景德镇 · 非遗档案</span>
            <h2>瓷艺图鉴</h2>
            <p>土、坯、青、火、海——一件瓷器的五重身世。</p>
          </div>
          <button className="close-btn" onClick={close} aria-label="关闭">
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
