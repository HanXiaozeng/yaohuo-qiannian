import { useState } from 'react'
import { useGame } from '../state/store.ts'

export interface GuideStep {
  keys: string[]
  text: string
}

interface Props {
  id: string
  title: string
  subtitle: string
  steps: GuideStep[]
}

/** 首次进入某道工序时的鼠键引导；每位窑工只看一次 */
export default function FirstGuide({ id, title, subtitle, steps }: Props) {
  const introSeen = useGame((s) => s.introSeen[id])
  const guideSeen = useGame((s) => s.guidesSeen[id])
  const markGuide = useGame((s) => s.markGuide)
  const [closed, setClosed] = useState(false)
  const [closing, setClosing] = useState(false)
  if (!introSeen || guideSeen || closed) return null

  const close = () => {
    if (closing) return
    setClosing(true)
    window.setTimeout(() => {
      markGuide(id)
      setClosed(true)
    }, 360)
  }

  return (
    <div className={`guide-layer ${closing ? 'is-closing' : ''}`}>
      <div className="guide-scrim" onClick={close} />
      <div className="guide-card">
        <span className="guide-cap">操作引导</span>
        <h3>{title}</h3>
        <p className="guide-sub">{subtitle}</p>
        <ul className="guide-steps">
          {steps.map((s, i) => (
            <li key={i}>
              <span className="guide-keys">
                {s.keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </span>
              <span className="guide-text">{s.text}</span>
            </li>
          ))}
        </ul>
        <button className="primary-btn guide-ok" onClick={close}>
          开始上手
        </button>
        <span className="guide-hint">之后不再提示；右上角握把可拖动面板，位置只在本次会话保留</span>
      </div>
    </div>
  )
}
