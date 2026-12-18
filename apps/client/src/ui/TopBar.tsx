import { useState } from 'react'
import SettingsModal from './SettingsModal.tsx'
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
  const openCodex = useGame((s) => s.openCodex)
  const openGallery = useGame((s) => s.openGallery)
  const nickname = useGame((s) => s.nickname)
  const alive = useGame((s) => s.final)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsClosing, setSettingsClosing] = useState(false)

  const activeIndex = steps.findIndex((s) => s.id === stage)

  const closeSettings = () => {
    if (settingsClosing) return
    setSettingsClosing(true)
    window.setTimeout(() => {
      setSettingsOpen(false)
      setSettingsClosing(false)
    }, 340)
  }

  return (
    <>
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
                <span className="step-dot">{done && !active ? '' : s.seal}</span>
                <span className="step-label">{s.label}</span>
                {i < steps.length - 1 && <span className="step-line" />}
              </div>
            )
          })}
        </nav>

        <div className="topbar-actions">
          <button className="ghost-btn" onClick={() => setSettingsOpen(true)} title="画质与窗口设置">
            设置
          </button>
          <button className="ghost-btn" onClick={() => openCodex(true)}>
            图鉴
          </button>
          <button className="ghost-btn" onClick={() => openGallery()}>
            展馆
          </button>
          <span className="player-chip" title="窑工名">
            {nickname || '无名窑工'}
          </span>
        </div>
      </header>

      {settingsOpen && <SettingsModal onClose={closeSettings} closing={settingsClosing} />}
    </>
  )
}
