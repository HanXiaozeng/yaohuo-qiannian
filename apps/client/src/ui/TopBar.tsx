import { useGame } from '../state/store.ts'
import type { StageId } from '../game/types.ts'

const steps: Array<{ id: StageId; label: string; seal: string }> = [
  { id: 'clay', label: '取土', seal: '土' },
  { id: 'wheel', label: '拉坯', seal: '坯' },
  { id: 'decorate', label: '绘瓷', seal: '绘' },
  { id: 'kiln', label: '烧窑', seal: '火' },
  { id: 'reveal', label: '开窑', seal: '窑' },
]

export default function TopBar() {
  const stage = useGame((s) => s.stage)
  const go = useGame((s) => s.go)
  const openCodex = useGame((s) => s.openCodex)
  const nickname = useGame((s) => s.nickname)
  const alive = useGame((s) => s.final)
  const sCount = useGame((s) => s.sCount)

  const activeIndex = steps.findIndex((s) => s.id === stage)

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-seal">御</span>
        <div className="brand-text">
          <strong>窑火千年</strong>
          <em>景德镇 · 御窑厂</em>
        </div>
      </div>

      <nav className="steps" aria-label="工序">
        {steps.map((s, i) => {
          const done = activeIndex > i || stage === 'gallery' || alive != null
          const active = s.id === stage
          return (
            <div key={s.id} className={`step ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
              <span className="step-dot">{done && !active ? '✓' : s.seal}</span>
              <span className="step-label">{s.label}</span>
              {i < steps.length - 1 && <span className="step-line" />}
            </div>
          )
        })}
      </nav>

      <div className="topbar-actions">
        <button className="ghost-btn" onClick={() => openCodex(true)}>
          图鉴
        </button>
        <button className="ghost-btn" onClick={() => go('gallery')}>
          展馆
        </button>
        <span className="s-chip" title="S 级作品：解锁进阶泥料、釉色、器型与窑炉">
          S × {sCount}
        </span>
        <span className="player-chip" title="窑工名">
          {nickname || '无名窑工'}
        </span>
      </div>
    </header>
  )
}
