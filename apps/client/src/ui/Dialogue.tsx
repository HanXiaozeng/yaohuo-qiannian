import { useEffect, useRef, useState } from 'react'
import type { StoryLine } from '../game/data.ts'

interface Props {
  lines: StoryLine[]
  onDone: () => void
  cta?: string
  title?: string
}

export default function Dialogue({ lines, onDone, cta = '继续', title }: Props) {
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState('')
  const [typing, setTyping] = useState(true)
  const timer = useRef<number | null>(null)
  const line = lines[Math.min(index, lines.length - 1)]

  useEffect(() => {
    setShown('')
    setTyping(true)
    let i = 0
    if (timer.current) window.clearInterval(timer.current)
    timer.current = window.setInterval(() => {
      i++
      setShown(line.text.slice(0, i))
      if (i >= line.text.length) {
        if (timer.current) window.clearInterval(timer.current)
        setTyping(false)
      }
    }, 26)
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [index, line.text])

  const next = () => {
    if (typing) {
      if (timer.current) window.clearInterval(timer.current)
      setShown(line.text)
      setTyping(false)
      return
    }
    if (index < lines.length - 1) setIndex(index + 1)
    else onDone()
  }

  return (
    <div className="dialogue" onClick={next} role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && next()}>
      {title && <div className="dialogue-title">{title}</div>}
      <div className="dialogue-speaker">
        <span className={`speaker-name ${line.speaker === '旁白' ? 'narrator' : ''}`}>{line.speaker}</span>
        {line.speaker !== '旁白' && <span className="speaker-line" />}
      </div>
      <p className="dialogue-text">
        {shown}
        {typing && <span className="caret" />}
      </p>
      <div className="dialogue-foot">
        <span className="dialogue-progress">
          {index + 1} / {lines.length}
        </span>
        <button
          className="text-btn"
          onClick={(e) => {
            e.stopPropagation()
            next()
          }}
        >
          {index === lines.length - 1 ? cta : typing ? '展开' : '下一句'}
          <span className="arrow">→</span>
        </button>
      </div>
    </div>
  )
}
