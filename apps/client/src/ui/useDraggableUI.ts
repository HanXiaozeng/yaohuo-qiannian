import { useEffect } from 'react'

const LEGACY_STORAGE = 'yaohuo.drag.v1'

/** 本次会话内的窗口位置；不写入 localStorage，刷新 / 重启即还原 */
const dragMap: Record<string, { x: number; y: number }> = {}

export function resetDraggedUI() {
  for (const key of Object.keys(dragMap)) delete dragMap[key]
  document.querySelectorAll<HTMLElement>('[data-drag-layer]').forEach((el) => {
    el.style.translate = ''
  })
}
// iPhone 触屏上这些是“大窗口 / 大面板”，固定不动；工具条、标题等小控件仍可拖动。
const TOUCH_FIXED_SELECTOR = [
  '.panel',
  '.modal-card',
  '.settings-modal',
  '.codex',
  '.gallery-window',
  '.guide-card',
  '.dialogue',
  '.glaze-head',
  '.clay-dock',
  '.reveal-grade',
  '.reveal-photo',
].join(',')

const SELECTOR = [
  '.panel:not(.no-drag)',
  '.modal-card',
  '.codex',
  '.gallery-window:not(.is-fullscreen)',
  '.dialogue',
  '.clay-dock',
  '.stage-actions',
  '.tool-rail',
  '.reveal-actions',
  '.reveal-photo',
  '.reveal-grade',
  '.clay-note',
  '.reveal-view-row',
  '.guide-card',
  '.glaze-head',
  '.stage-heading',
].join(',')

function layerKey(el: HTMLElement): string {
  const classes = Array.from(el.classList)
    .filter((c) => c !== 'is-closing' && c !== 'is-active')
    .sort()
    .join('.')
  let key = classes || el.tagName.toLowerCase()
  const same = Array.from(document.querySelectorAll(`[data-drag-key="${key}"]`))
  if (!el.dataset.dragKey && same.length) key = `${key}#${same.length}`
  return key
}

function prepare(el: HTMLElement, map: Record<string, { x: number; y: number }>) {
  if (el.dataset.dragLayer) return
  const key = layerKey(el)
  el.dataset.dragLayer = '1'
  el.dataset.dragKey = key
  const pos = map[key]
  if (pos && (pos.x || pos.y)) el.style.translate = `${pos.x}px ${pos.y}px`
  if (el.querySelector(':scope > .drag-grip')) return
  const grip = document.createElement('span')
  grip.className = 'drag-grip'
  grip.dataset.dragHandle = '1'
  grip.setAttribute('aria-hidden', 'true')
  grip.innerHTML =
    '<svg viewBox="0 0 14 12" width="14" height="12" focusable="false"><g fill="currentColor"><circle cx="3.5" cy="3" r="1"/><circle cx="7" cy="3" r="1"/><circle cx="10.5" cy="3" r="1"/><circle cx="3.5" cy="9" r="1"/><circle cx="7" cy="9" r="1"/><circle cx="10.5" cy="9" r="1"/></g></svg>'
  el.appendChild(grip)
}

export function useDraggableUI() {
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE)
    } catch {
      /* ignore */
    }
    let frame = 0
    const scan = () => {
      frame = 0
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => prepare(el, dragMap))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(scan)
    }
    scan()
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true })
    const timer = window.setInterval(scan, 1200)

    interface Bounds {
      xMin: number
      xMax: number
      yMin: number
      yMax: number
    }
    interface SettleState {
      layer: HTMLElement
      key: string
      sx: number
      sy: number
      tx: number
      ty: number
      vx: number
      vy: number
      started: number
      raf: number
    }

    const settles = new Map<HTMLElement, SettleState>()
    const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // Apple 的边界回弹：越往屏幕外拖，跟手越少。
    const rubberband = (overshoot: number, dimension: number) => {
      const c = 0.55
      return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot))
    }

    const stopSettle = (layer: HTMLElement) => {
      const state = settles.get(layer)
      if (!state) return
      cancelAnimationFrame(state.raf)
      settles.delete(layer)
    }

    // 用临界阻尼弹簧把越界窗口送回边界；从当前呈现值开始，可被下一次抓取打断。
    const startSettle = (layer: HTMLElement, key: string, tx: number, ty: number, vx: number, vy: number) => {
      stopSettle(layer)
      const pos = dragMap[key] ?? { x: 0, y: 0 }
      let initialVX = vx
      let initialVY = vy
      if (pos.x > tx && initialVX > 0) initialVX = 0
      if (pos.x < tx && initialVX < 0) initialVX = 0
      if (pos.y > ty && initialVY > 0) initialVY = 0
      if (pos.y < ty && initialVY < 0) initialVY = 0
      if (
        Math.abs(pos.x - tx) < 0.3 &&
        Math.abs(pos.y - ty) < 0.3 &&
        Math.abs(initialVX) + Math.abs(initialVY) < 1
      ) {
        dragMap[key] = { x: tx, y: ty }
        layer.style.translate = `${tx}px ${ty}px`
        return
      }
      if (reducedMotion()) {
        dragMap[key] = { x: tx, y: ty }
        layer.style.translate = `${tx}px ${ty}px`
        return
      }

      const state: SettleState = {
        layer,
        key,
        sx: pos.x,
        sy: pos.y,
        tx,
        ty,
        vx: initialVX,
        vy: initialVY,
        started: performance.now(),
        raf: 0,
      }
      settles.set(layer, state)
      const omega = 16
      const step = (now: number) => {
        const current = settles.get(layer)
        if (!current) return
        if (!layer.isConnected) {
          settles.delete(layer)
          return
        }
        const t = (now - current.started) / 1000
        const decay = Math.exp(-omega * t)
        const dx = current.sx - current.tx
        const dy = current.sy - current.ty
        const x = current.tx + (dx + (current.vx + omega * dx) * t) * decay
        const y = current.ty + (dy + (current.vy + omega * dy) * t) * decay
        dragMap[current.key] = { x, y }
        layer.style.translate = `${x}px ${y}px`
        if (
          t >= 0.75 ||
          (t > 0.2 && Math.abs(x - current.tx) < 0.2 && Math.abs(y - current.ty) < 0.2)
        ) {
          dragMap[current.key] = { x: current.tx, y: current.ty }
          layer.style.translate = `${current.tx}px ${current.ty}px`
          settles.delete(layer)
          return
        }
        current.raf = requestAnimationFrame(step)
      }
      state.raf = requestAnimationFrame(step)
    }

    const boundsFor = (layer: HTMLElement, pos: { x: number; y: number }): Bounds => {
      const rect = layer.getBoundingClientRect()
      const baseLeft = rect.left - pos.x
      const baseTop = rect.top - pos.y
      const width = rect.width
      const height = rect.height
      const keepX = Math.min(width, Math.min(96, Math.max(40, width * 0.25)))
      const keepY = Math.min(height, Math.min(80, Math.max(32, height * 0.2)))
      const vw = window.innerWidth
      const vh = window.innerHeight
      return {
        xMin: keepX - width - baseLeft,
        xMax: vw - keepX - baseLeft,
        yMin: keepY - height - baseTop,
        yMax: vh - keepY - baseTop,
      }
    }

    let drag: {
      layer: HTMLElement
      key: string
      startX: number
      startY: number
      baseX: number
      baseY: number
      prevZ: string
      pointerId: number
      vx: number
      vy: number
      lastX: number
      lastY: number
      lastT: number
      bounds: Bounds
    } | null = null
    let moved = false
    let suppressClick = false

    const interactive = (t: Element) =>
      !!t.closest('button,input,textarea,select,a,label,[role="button"],.no-drag')

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return
      const target = e.target as Element
      const layer = target.closest<HTMLElement>('[data-drag-layer]')
      if (!layer) return
      if (layer.classList.contains('is-fullscreen')) return
      // 正在回弹时被再次按住：先停在当前呈现位置，不等待动画结束。
      stopSettle(layer)
      if (interactive(target)) return
      const touch =
        e.pointerType === 'touch' ||
        e.pointerType === 'pen' ||
        window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 600px)').matches
      if (touch && (layer.matches(TOUCH_FIXED_SELECTOR) || layer.scrollHeight > layer.clientHeight + 2)) return
      // 允许在画布之外拖动浮层；dialogue 由整张卡或握把拖动
      const key = layer.dataset.dragKey
      if (!key) return
      const pos = dragMap[key] ?? { x: 0, y: 0 }
      drag = {
        layer,
        key,
        startX: e.clientX,
        startY: e.clientY,
        baseX: pos.x,
        baseY: pos.y,
        prevZ: layer.style.zIndex,
        pointerId: e.pointerId,
        vx: 0,
        vy: 0,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
        bounds: boundsFor(layer, pos),
      }
      moved = false
      layer.style.transition = 'none'
      layer.style.zIndex = '140'
      layer.classList.add('is-dragging')
      try {
        layer.setPointerCapture(e.pointerId)
      } catch {
        /* pointer capture can be unavailable on older WebViews */
      }
      e.preventDefault()
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return
      const rawX = drag.baseX + e.clientX - drag.startX
      const rawY = drag.baseY + e.clientY - drag.startY
      const b = drag.bounds
      let x = rawX
      let y = rawY
      if (x < b.xMin) x = b.xMin - rubberband(b.xMin - x, window.innerWidth)
      else if (x > b.xMax) x = b.xMax + rubberband(x - b.xMax, window.innerWidth)
      if (y < b.yMin) y = b.yMin - rubberband(b.yMin - y, window.innerHeight)
      else if (y > b.yMax) y = b.yMax + rubberband(y - b.yMax, window.innerHeight)
      if (Math.abs(rawX - drag.baseX) + Math.abs(rawY - drag.baseY) > 3) moved = true
      dragMap[drag.key] = { x, y }
      drag.layer.style.translate = `${x}px ${y}px`

      const now = performance.now()
      const dt = (now - drag.lastT) / 1000
      if (dt > 0.12) {
        drag.vx = 0
        drag.vy = 0
      } else if (dt > 0.001) {
        const instantX = (e.clientX - drag.lastX) / dt
        const instantY = (e.clientY - drag.lastY) / dt
        drag.vx = drag.vx * 0.55 + instantX * 0.45
        drag.vy = drag.vy * 0.55 + instantY * 0.45
      }
      drag.lastX = e.clientX
      drag.lastY = e.clientY
      drag.lastT = now
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return
      const current = drag
      drag = null
      current.layer.classList.remove('is-dragging')
      current.layer.style.zIndex = current.prevZ
      current.layer.style.transition = ''
      try {
        if (current.layer.hasPointerCapture(current.pointerId)) current.layer.releasePointerCapture(current.pointerId)
      } catch {
        /* ignore */
      }
      const pos = dragMap[current.key] ?? { x: current.baseX, y: current.baseY }
      const b = current.bounds
      const tx = Math.min(Math.max(pos.x, b.xMin), b.xMax)
      const ty = Math.min(Math.max(pos.y, b.yMin), b.yMax)
      if (Math.abs(tx - pos.x) > 0.35 || Math.abs(ty - pos.y) > 0.35) {
        startSettle(current.layer, current.key, tx, ty, current.vx, current.vy)
      }
      if (moved) {
        suppressClick = true
        window.setTimeout(() => {
          suppressClick = false
        }, 80)
      }
    }
    const onClickCapture = (e: MouseEvent) => {
      const t = e.target as Element
      if (t.closest('.drag-grip')) {
        e.stopPropagation()
        e.preventDefault()
        return
      }
      if (suppressClick) {
        suppressClick = false
        e.stopPropagation()
        e.preventDefault()
      }
    }
    const onDouble = (e: MouseEvent) => {
      const t = e.target as Element
      const layer = t.closest<HTMLElement>('[data-drag-layer]')
      if (!layer) return
      if (layer.classList.contains('is-fullscreen')) return
      if (interactive(t)) return
      const rect = layer.getBoundingClientRect()
      const inWindowHeader =
        e.clientY >= rect.top && e.clientY <= rect.top + Math.min(76, Math.max(44, rect.height * 0.28))
      if (!keyReset(t) && !inWindowHeader) return
      const key = layer.dataset.dragKey
      if (!key) return
      stopSettle(layer)
      startSettle(layer, key, 0, 0, 0, 0)
    }
    const keyReset = (t: Element) => !!t.closest('.drag-grip') || !!t.closest('.brand') || t.hasAttribute('data-drag-handle')

    document.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    document.addEventListener('dblclick', onDouble)
    document.addEventListener('click', onClickCapture, true)

    return () => {
      observer.disconnect()
      window.clearInterval(timer)
      if (frame) cancelAnimationFrame(frame)
      for (const state of settles.values()) cancelAnimationFrame(state.raf)
      settles.clear()
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('dblclick', onDouble)
      document.removeEventListener('click', onClickCapture, true)
    }
  }, [])
}
