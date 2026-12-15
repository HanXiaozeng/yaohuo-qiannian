import { useState } from 'react'
import TitleScene from '../scenes/TitleScene.tsx'
import SettingsModal from '../ui/SettingsModal.tsx'
import { useGame } from '../state/store.ts'
import { createSession } from '../net/api.ts'

export default function TitleScreen() {
  const st = useGame()
  const [name, setName] = useState(st.nickname)
  const [starting, setStarting] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsClosing, setSettingsClosing] = useState(false)

  const start = () => {
    if (starting) return
    setStarting(true)
    const n = name.trim().slice(0, 8) || '无名窑工'
    st.setNickname(n)
    createSession(n)
      .then((r) => st.setPlayer({ ...r.player, token: r.token }))
      .catch(() => st.setPlayer(null))
    setTimeout(() => st.go('story'), 240)
  }

  const closeSettings = () => {
    if (settingsClosing) return
    setSettingsClosing(true)
    window.setTimeout(() => {
      setSettingsOpen(false)
      setSettingsClosing(false)
    }, 340)
  }

  return (
    <div className="title-screen">
      <TitleScene />
      <div className="title-overlay">
        <div className="title-kicker">
          <span className="line" />
          人类非物质文化遗产 · 景德镇传统制瓷技艺
        </div>

        <h1 className="title-main" aria-label="窑火千年">
          <span>窑</span>
          <span>火</span>
          <span>千</span>
          <span>年</span>
          <i className="title-seal">御窑</i>
        </h1>
        <div className="title-en">KILN FIRE · A THOUSAND YEARS</div>

        <p className="title-sub">
          一捧高岭土，七十二道工。
          <br />
          你将以学徒之身，走过取土、拉坯、绘瓷、烧窑、开窑，
          <br />
          在昌江畔的窑火里，烧出一件属于自己的瓷器。
        </p>

        <div className="title-start">
          <label className="name-field">
            <span>窑工名</span>
            <input
              value={name}
              maxLength={8}
              placeholder="无名窑工"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && start()}
            />
          </label>
          <button className="primary-btn" onClick={start}>
            入窑
            <span className="btn-arrow">→</span>
          </button>
        </div>

        <div className="title-links">
          <button className="link-btn" onClick={() => st.openCodex(true)}>
            瓷艺图鉴
          </button>
          <span className="dot">·</span>
          <button className="link-btn" onClick={() => st.go('gallery')}>
            窑口展馆
          </button>
          <span className="dot">·</span>
          <button className="link-btn" onClick={() => setSettingsOpen(true)}>
            设置
          </button>
        </div>

        <div className="quality-row" aria-label="画质">
          <span>画质</span>
          {(['high', 'balanced', 'performance'] as const).map((q) => (
            <button
              key={q}
              className={`quality-pill ${st.quality === q ? 'is-active' : ''}`}
              onClick={() => st.setQuality(q)}
              title={q === 'high' ? '更高分辨率、更多光影' : q === 'performance' ? '低配设备更流畅' : '默认'}
            >
              {q === 'high' ? '高清' : q === 'balanced' ? '均衡' : '性能'}
            </button>
          ))}
          <span className="quality-tip">高清：高分辨率 + 泛光 + 高精度阴影</span>
        </div>
      </div>

      <div className="title-vertical">工匠来八方 · 器成天下走</div>

      {settingsOpen && <SettingsModal onClose={closeSettings} closing={settingsClosing} />}
    </div>
  )
}
