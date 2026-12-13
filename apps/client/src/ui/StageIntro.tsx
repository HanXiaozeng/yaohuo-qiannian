import { useState } from 'react'
import Dialogue from './Dialogue.tsx'
import type { StoryLine } from '../game/data.ts'
import { useGame } from '../state/store.ts'

interface Props {
  id: string
  lines: StoryLine[]
  children: React.ReactNode
}

export default function StageIntro({ id, lines, children }: Props) {
  const seen = useGame((s) => s.introSeen[id])
  const markIntro = useGame((s) => s.markIntro)
  const [done, setDone] = useState(!!seen)
  const [closing, setClosing] = useState(false)

  const finish = () => {
    markIntro(id)
    setClosing(true)
    window.setTimeout(() => setDone(true), 320)
  }

  return (
    <>
      {children}
      {!done && (
        <div className={`intro-layer ${closing ? 'is-closing' : ''}`}>
          <div className="intro-scrim" />
          <div className="intro-dialogue">
            <Dialogue lines={lines} onDone={finish} cta="开始" />
          </div>
        </div>
      )}
    </>
  )
}
