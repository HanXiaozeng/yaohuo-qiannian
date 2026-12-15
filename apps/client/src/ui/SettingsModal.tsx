import Modal from './Modal.tsx'
import { useGame } from '../state/store.ts'
import { resetDraggedUI } from './useDraggableUI.ts'
import type { Quality } from '../game/types.ts'

interface Props {
  onClose: () => void
  closing?: boolean
}

const options: Array<{ id: Quality; name: string; sub: string; desc: string }> = [
  {
    id: 'high',
    name: '高清',
    sub: '2.5× 像素比 · 4× MSAA · 2K 阴影',
    desc: '高分辨率、抗锯齿、HDR 泛光与色彩分级全部开启，适合独显或高性能设备。',
  },
  {
    id: 'balanced',
    name: '均衡',
    sub: '1.75× 像素比 · 2× MSAA · 1K 阴影',
    desc: '保留泛光与调色，降低像素比与阴影精度，适合多数轻薄本。',
  },
  {
    id: 'performance',
    name: '性能',
    sub: '1× 像素比 · 512 阴影 · 关闭后处理',
    desc: '关闭泛光与调色，关闭多重采样，优先保证交互流畅。',
  },
]

export default function SettingsModal({ onClose, closing = false }: Props) {
  const quality = useGame((s) => s.quality)
  const setQuality = useGame((s) => s.setQuality)

  return (
    <Modal onClose={onClose} closing={closing} className="settings-modal">
      <div className="modal-kicker">设置</div>
      <h3 className="modal-title">画质与窗口</h3>
      <p className="mix-desc">画质会立即应用到当前场景。窗口位置只在本次会话保留，刷新或重启后会回到原位。</p>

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
          <span>拖动面板右上角握把即可移动；双击握把复位。顶部工序栏固定，不可拖动。</span>
        </div>
        <button className="ghost-btn" onClick={() => resetDraggedUI()}>
          复位全部窗口
        </button>
      </div>

      <div className="modal-foot">
        <button className="primary-btn" onClick={onClose}>
          完成
        </button>
      </div>
    </Modal>
  )
}
