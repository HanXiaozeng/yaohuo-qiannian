import { useEffect } from 'react'

const STORAGE = 'yaohuo.drag.v1'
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
  '.topbar',
].join(',')

function readMap(): Record<string, { x: number; y: number }> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE) || '{}')
  } catch {
    return {}
  }
}
function writeMap(map: Record<string, { x: number; y: number }>) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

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
  if (el.classList.contains('topbar')) return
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
    const map = readMap()
    let frame = 0
    const scan = () => {
      frame = 0
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => prepare(el, map))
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
      // 允许在画布之外拖动浮层；dialogue 由整张卡或握把拖动
      const key = layer.dataset.dragKey
      if (!key) return
      const pos = map[key] ?? { x: 0, y: 0 }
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
      map[key] = { x, y }
      drag.layer.style.translate = `${x}px ${y}px`
    }
    const onUp = () => {
      if (!drag) return
      drag.layer.classList.remove('is-dragging')
      drag.layer.style.zIndex = drag.prevZ
      drag.layer.style.transition = ''
      writeMap(map)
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
      delete map[key]
      layer.style.translate = '0px 0px'
      writeMap(map)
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
