import { useEffect, useRef } from 'react'
import Modal from './Modal.tsx'
import { useGame } from '../state/store.ts'
import { resetDraggedUI } from './useDraggableUI.ts'
import type { Quality, Theme } from '../game/types.ts'
import { isPhoneViewport } from './viewport.ts'

interface Props {
  onClose: () => void
  closing?: boolean
}

const options: Array<{ id: Quality; name: string; sub: string; desc: string }> = [
  {
    id: 'high',
    name: '高清',
    sub: '2.5× 像素比 · 4× MSAA · 2K 阴影',
    desc: '高分辨率、抗锯齿、HDR 泛光与色彩分级全部开启，适合旗舰手机或高性能电脑。',
  },
  {
    id: 'balanced',
    name: '均衡',
    sub: '1.75× 像素比 · 2× MSAA · 1K 阴影',
    desc: '保留泛光与调色，降低像素比与阴影精度，适合多数手机与轻薄本。',
  },
  {
    id: 'performance',
    name: '性能',
    sub: '1× 像素比 · 512 阴影 · 关闭后处理',
    desc: '关闭泛光与调色，关闭多重采样，优先保证交互流畅，适合较旧设备。',
  },
]

const themes: Array<{ id: Theme; name: string; sub: string }> = [
  { id: 'dark', name: '窑火暗色', sub: '当前的深色配色' },
  { id: 'light', name: '天光浅色', sub: '米色纸感 · 天空蓝' },
]

export default function SettingsModal({ onClose, closing = false }: Props) {
  const quality = useGame((s) => s.quality)
  const setQuality = useGame((s) => s.setQuality)
  const theme = useGame((s) => s.theme)
  const setTheme = useGame((s) => s.setTheme)
  const devMode = useGame((s) => s.devMode)
  const setDevMode = useGame((s) => s.setDevMode)
  const unlockAll = useGame((s) => s.unlockAll)
  const phone = isPhoneViewport()
  const standalone =
    (typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' && (navigator as Navigator & { standalone?: boolean }).standalone === true)

  const resetTaps = useRef(0)
  const resetTimer = useRef<number | null>(null)
  useEffect(() => {
    return () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current)
    }
  }, [])

  const onResetWindows = () => {
    resetDraggedUI()
    resetTaps.current += 1
    if (resetTimer.current) window.clearTimeout(resetTimer.current)
    if (resetTaps.current >= 3) {
      resetTaps.current = 0
      resetTimer.current = null
      setDevMode(true)
      return
    }
    resetTimer.current = window.setTimeout(() => {
      resetTaps.current = 0
      resetTimer.current = null
    }, 1500)
  }

  return (
    <Modal onClose={onClose} closing={closing} className="settings-modal">
      <div className="settings-head">
        <div>
          <div className="modal-kicker">设置</div>
          <h3 className="modal-title">外观与画质</h3>
          <p className="mix-desc">{phone ? '主题与画质会立即应用；手机端使用底部面板操作。' : '主题与画质会立即应用；窗口位置只在本次会话保留，刷新或重启后会回到原位。'}</p>
        </div>
        <button className="close-btn settings-close" onClick={onClose} aria-label="关闭设置">
          ✕
        </button>
      </div>

      <div className="settings-section-label">界面主题</div>
      <div className="theme-toggle" role="group" aria-label="界面主题">
        {themes.map((t) => (
          <button
            key={t.id}
            className={`theme-option ${theme === t.id ? 'is-active' : ''}`}
            onClick={() => setTheme(t.id)}
            aria-pressed={theme === t.id}
          >
            <span className={`theme-swatch ${t.id}`}>
              <i />
              <i />
              <i />
            </span>
            <span className="theme-option-text">
              <strong>{t.name}</strong>
              <em>{t.sub}</em>
            </span>
          </button>
        ))}
      </div>

      <div className="settings-section-label">画质</div>
      <div className="settings-grid">
        {options.map((o) => (
          <button
            key={o.id}
            className={`settings-option ${quality === o.id ? 'is-active' : ''}`}
            onClick={() => setQuality(o.id)}
            aria-pressed={quality === o.id}
          >
            <strong>{o.name}</strong>
            <em>{o.sub}</em>
            <p>{o.desc}</p>
          </button>
        ))}
      </div>

      <div className="settings-window-row">
        <div>
          <strong>窗口位置</strong>
          <span>
            {phone
              ? '顶部工序栏固定；拉坯工具轨、取土栏等小控件仍可拖动。'
              : '拖动面板右上角握把即可移动；双击握把复位。顶部工序栏固定，不可拖动。'}
          </span>
        </div>
        <button className="ghost-btn" onClick={onResetWindows} title="复位窗口">
          复位全部窗口
        </button>
      </div>

      {devMode && (
        <div className="settings-dev-row">
          <div>
            <strong>开发者模式</strong>
            <span>所有组件的 ID 已显示在组件上方；进阶内容已解锁。</span>
          </div>
          <div className="settings-dev-actions">
            <button className="ghost-btn" onClick={unlockAll}>
              解锁全部
            </button>
            <button className="ghost-btn" onClick={() => setDevMode(false)}>
              退出开发者模式
            </button>
          </div>
        </div>
      )}

      {phone && !standalone && (
        <div className="settings-safari-note">
          <strong>去掉 Safari 底栏</strong>
          <span>
            Safari 的地址栏 / 底栏属于浏览器界面，网页无法隐藏。请在 Safari 点「分享 → 添加到主屏幕」，之后从主屏幕打开「窑火千年」，会以独立 App 形式全屏启动。
          </span>
        </div>
      )}

      <div className="modal-foot">
        <button className="primary-btn" onClick={onClose}>
          完成
        </button>
      </div>
    </Modal>
  )
}
