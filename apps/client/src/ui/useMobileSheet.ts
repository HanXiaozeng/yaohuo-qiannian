import { useEffect, useRef, useState } from 'react'

const CLOSE_MS = 250

/**
 * 手机底部面板的开关状态。
 * 关闭时先保留 DOM 播放退出动画，结束后再卸载，避免窗口瞬间消失。
 */
export function useMobileSheet() {
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  const show = () => {
    if (timer.current) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    setClosing(false)
    setOpen(true)
  }

  const hide = () => {
    if (!open || closing) return
    setClosing(true)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setClosing(false)
      setOpen(false)
    }, CLOSE_MS)
  }

  return { open, closing, show, hide }
}
