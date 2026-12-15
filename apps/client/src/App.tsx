import { useGame } from './state/store.ts'
import TopBar from './ui/TopBar.tsx'
import Codex from './ui/Codex.tsx'
import TitleScreen from './screens/TitleScreen.tsx'
import StoryScreen from './screens/StoryScreen.tsx'
import ClayScreen from './screens/ClayScreen.tsx'
import WheelScreen from './screens/WheelScreen.tsx'
import DecorateScreen from './screens/DecorateScreen.tsx'
import KilnScreen from './screens/KilnScreen.tsx'
import RevealScreen from './screens/RevealScreen.tsx'
import GalleryScreen from './screens/GalleryScreen.tsx'
import { useDraggableUI } from './ui/useDraggableUI.ts'

export default function App() {
  const stage = useGame((s) => s.stage)
  const codexOpen = useGame((s) => s.codexOpen)
  const quality = useGame((s) => s.quality)
  useDraggableUI()

  return (
    <div className="app">
      {stage !== 'title' && stage !== 'story' && <TopBar />}

      <main key={`${stage}-${quality}`} className="screen-wrap">
        {stage === 'title' && <TitleScreen />}
        {stage === 'story' && <StoryScreen />}
        {stage === 'clay' && <ClayScreen />}
        {stage === 'wheel' && <WheelScreen />}
        {stage === 'decorate' && <DecorateScreen />}
        {stage === 'kiln' && <KilnScreen />}
        {stage === 'reveal' && <RevealScreen />}
        {stage === 'gallery' && <GalleryScreen />}
      </main>

      {codexOpen && <Codex />}
      <div className="vignette" aria-hidden />
      <div className="grain" aria-hidden />
    </div>
  )
}
