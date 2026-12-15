import type { Theme } from '../game/types.ts'

/** 当前界面主题（从 <html data-theme> 读取，和 CSS / 首屏内联脚本保持一致） */
export function getTheme(): Theme {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

/** 订阅主题切换：立即回调一次当前主题，返回取消订阅函数 */
export function onThemeChange(fn: (theme: Theme) => void): () => void {
  fn(getTheme())
  const handler = (e: Event) => {
    const next = (e as CustomEvent<Theme>).detail
    if (next === 'light' || next === 'dark') fn(next)
  }
  window.addEventListener('yaohuo:theme', handler)
  return () => window.removeEventListener('yaohuo:theme', handler)
}
