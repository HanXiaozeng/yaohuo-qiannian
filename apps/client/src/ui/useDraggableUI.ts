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
  '.guide-card',
  '.dialogue',
  '.glaze-head',
  '.clay-dock',
  '.reveal-grade',
  '.reveal-photo',
].join(',')

const SELECTOR = [
  '.panel',
  '.modal-card',
  '.codex',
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
  grip.title = '拖动；双击复位'
  grip.textContent = '⠿'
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

    let drag: {
      layer: HTMLElement
      startX: number
      startY: number
      baseX: number
      baseY: number
      prevZ: string
    } | null = null
    let moved = false
    let suppressClick = false

    const interactive = (t: Element) =>
      !!t.closest('button,input,textarea,select,a,label,[role="button"],.no-drag')

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const target = e.target as Element
      const layer = target.closest<HTMLElement>('[data-drag-layer]')
      if (!layer) return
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
      drag = { layer, startX: e.clientX, startY: e.clientY, baseX: pos.x, baseY: pos.y, prevZ: layer.style.zIndex }
      moved = false
      layer.style.transition = 'none'
      layer.style.zIndex = '140'
      layer.classList.add('is-dragging')
      e.preventDefault()
    }
    const onMove = (e: PointerEvent) => {
      if (!drag) return
      const x = drag.baseX + e.clientX - drag.startX
      const y = drag.baseY + e.clientY - drag.startY
      if (Math.abs(x - drag.baseX) + Math.abs(y - drag.baseY) > 3) moved = true
      const key = drag.layer.dataset.dragKey
      if (!key) return
      dragMap[key] = { x, y }
      drag.layer.style.translate = `${x}px ${y}px`
    }
    const onUp = () => {
      if (!drag) return
      drag.layer.classList.remove('is-dragging')
      drag.layer.style.zIndex = drag.prevZ
      drag.layer.style.transition = ''
      drag = null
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
      if (!layer || !keyReset(t)) return
      const key = layer.dataset.dragKey
      if (!key) return
      delete dragMap[key]
      layer.style.translate = '0px 0px'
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
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('dblclick', onDouble)
      document.removeEventListener('click', onClickCapture, true)
    }
  }, [])
}
