/** 是否为手机竖屏宽度（iPhone 直板机 / 标准 375–430pt 档） */
export function isPhoneViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 600px)').matches
}

/**
 * 让 .app 紧跟 iOS Safari 的动态可视区（底部地址栏 / 标签栏、键盘）。
 * 仅靠 100dvh 在 Safari 里不可靠；同时 position: fixed 的子层也要以 .app
 * 为包含块（见 global.css 的 .app { transform: translateZ(0) }）。
 */
export function installAppViewport(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}
  const root = document.documentElement
  const vv = window.visualViewport
  let frame = 0

  const apply = () => {
    frame = 0
    const height = vv?.height ?? window.innerHeight
    const top = vv?.offsetTop ?? 0
    root.style.setProperty('--app-height', `${Math.max(1, Math.round(height))}px`)
    root.style.setProperty('--app-top', `${Math.round(top)}px`)
  }
  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(apply)
  }

  apply()
  vv?.addEventListener('resize', schedule)
  vv?.addEventListener('scroll', schedule)
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)

  return () => {
    if (frame) window.cancelAnimationFrame(frame)
    vv?.removeEventListener('resize', schedule)
    vv?.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    window.removeEventListener('orientationchange', schedule)
  }
}
