import { useEffect } from 'react'

/** 滚动条默认透明；滚动时短暂出现，停止滚动约 0.8 秒后自动淡出。 */
export function useAutoHideScrollbars() {
  useEffect(() => {
    const timers = new Map<Element, number>()
    const onScroll = (e: Event) => {
      const target = e.target
      const el = target instanceof Element ? target : document.documentElement
      if (!el) return
      el.classList.add('is-scrolling')
      const previous = timers.get(el)
      if (previous) window.clearTimeout(previous)
      timers.set(
        el,
        window.setTimeout(() => {
          el.classList.remove('is-scrolling')
          timers.delete(el)
        }, 800),
      )
    }
    document.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('scroll', onScroll, true)
      for (const timer of timers.values()) window.clearTimeout(timer)
      timers.clear()
    }
  }, [])
}
