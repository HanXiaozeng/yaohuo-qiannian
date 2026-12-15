import { useEffect } from 'react'
import { useGame } from '../state/store.ts'
import { prologue } from '../game/data.ts'
import Dialogue from '../ui/Dialogue.tsx'

export default function StoryScreen() {
  const go = useGame((s) => s.go)
  const seen = useGame((s) => s.introSeen.story)
  const markIntro = useGame((s) => s.markIntro)

  useEffect(() => {
    if (seen) go('clay')
  }, [seen, go])

  const finish = () => {
    markIntro('story')
    go('clay')
  }

  return (
    <div className="story-screen">
      <div className="story-ink" aria-hidden />
      <div className="story-mark" aria-hidden>瓷</div>
      <div className="story-embers" aria-hidden>
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${i * 0.7}s`, animationDuration: `${6 + (i % 5)}s` }} />
        ))}
      </div>

      <header className="story-head">
        <div className="story-chapter">序</div>
        <div>
          <h2>昌江窑火</h2>
          <p>万历四十五年 · 景德镇御窑厂</p>
        </div>
      </header>

      <div className="story-quote">
        <p>「工匠来八方，器成天下走。」</p>
        <span>—— 景德镇民谚</span>
      </div>

      <button className="skip-btn" onClick={finish}>
        跳过序章 →
      </button>

      <Dialogue lines={prologue} cta="取土" onDone={finish} />
    </div>
  )
}
