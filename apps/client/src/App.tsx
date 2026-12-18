import { useEffect } from 'react'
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
import { installAppViewport } from './ui/viewport.ts'
import { useAutoHideScrollbars } from './ui/useAutoHideScrollbars.ts'
import DevLabels from './ui/DevLabels.tsx'

export default function App() {
  const stage = useGame((s) => s.stage)
  const codexOpen = useGame((s) => s.codexOpen)
  const galleryOpen = useGame((s) => s.galleryOpen)
  const devMode = useGame((s) => s.devMode)
  useDraggableUI()
  useAutoHideScrollbars()

  // iOS Safari：地址栏 / 标签栏 / 键盘变化时，把当前可视高度同步给 CSS。
  useEffect(() => installAppViewport(), [])

  // 防止误触：禁用右键菜单、文字选择与复制；输入框仍可键入。
  // 右键拖动仍用于拉坯平移 / 绘瓷转瓶（只拦截浏览器菜单，不拦截 pointer 事件）。
  useEffect(() => {
    const editable = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest('input, textarea, [contenteditable="true"]')
    const prevent = (e: Event) => e.preventDefault()
    const onSelectStart = (e: Event) => {
      if (!editable(e.target)) e.preventDefault()
    }
    const onDragStart = (e: Event) => {
      if (!editable(e.target)) e.preventDefault()
    }
    document.addEventListener('contextmenu', prevent)
    document.addEventListener('copy', prevent)
    document.addEventListener('cut', prevent)
    document.addEventListener('selectstart', onSelectStart)
    document.addEventListener('dragstart', onDragStart)
    return () => {
      document.removeEventListener('contextmenu', prevent)
      document.removeEventListener('copy', prevent)
      document.removeEventListener('cut', prevent)
      document.removeEventListener('selectstart', onSelectStart)
      document.removeEventListener('dragstart', onDragStart)
    }
  }, [])

  return (
    <>
      <div className="app">
      {stage !== 'title' && stage !== 'story' && <TopBar />}

      <main key={stage} className="screen-wrap">
        {stage === 'title' && <TitleScreen />}
        {stage === 'story' && <StoryScreen />}
        {stage === 'clay' && <ClayScreen />}
        {stage === 'wheel' && <WheelScreen />}
        {stage === 'decorate' && <DecorateScreen />}
        {stage === 'kiln' && <KilnScreen />}
        {stage === 'reveal' && <RevealScreen />}
      </main>

        {codexOpen && <Codex />}
        {galleryOpen && <GalleryScreen />}
        <div className="vignette" aria-hidden />
        <div className="grain" aria-hidden />
      </div>
      {devMode && <DevLabels />}
    </>
  )
}
