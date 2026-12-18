import { useEffect, useRef } from 'react'

type Spec = [selector: string, id: string]

/** 开发者模式：主要组件的稳定 ID。未列出的拖拽层会用 data-drag-key 兜底。 */
const SPECS: Spec[] = [
  ['.topbar', 'topbar'],
  ['.title-overlay', 'title-card'],
  ['.story-head', 'story-head'],
  ['.story-quote', 'story-quote'],
  ['.story-screen .skip-btn', 'story-skip'],
  ['.story-screen .dialogue', 'story-dialogue'],
  ['.intro-layer .dialogue', 'stage-intro-dialogue'],
  ['.clay-screen .stage-heading', 'clay-heading'],
  ['.clay-dock', 'clay-dock'],
  ['.clay-note', 'clay-note'],
  ['.wheel-screen .stage-heading', 'wheel-heading'],
  ['.wheel-screen .tool-rail', 'wheel-tool-rail'],
  ['.wheel-form-preview', 'wheel-form-preview'],
  ['.wheel-screen .wheel-side', 'wheel-form-panel'],
  ['.wheel-screen .stage-actions', 'wheel-actions'],
  ['.decorate-screen .stage-heading', 'decorate-heading'],
  ['.mobile-deco-tools', 'decorate-toolbar'],
  ['.decorate-screen .brush-panel', 'decorate-brush-panel'],
  ['.decorate-screen .stage-actions', 'decorate-actions'],
  ['.glaze-screen .glaze-head', 'glaze-heading'],
  ['.glaze-grid', 'glaze-grid'],
  ['.glaze-card', 'glaze-card'],
  ['.kiln-screen .stage-heading', 'kiln-heading'],
  ['.kiln-screen .kiln-gauge', 'kiln-gauge'],
  ['.kiln-chart-toggle', 'kiln-fire-preview'],
  ['.kiln-screen .kiln-controls', 'kiln-controls'],
  ['.kiln-screen .kiln-chart', 'kiln-fire-chart'],
  ['.reveal-head', 'reveal-heading'],
  ['.reveal-grade', 'reveal-grade'],
  ['.reveal-view-row', 'reveal-view-row'],
  ['.reveal-actions', 'reveal-actions'],
  ['.reveal-info', 'reveal-info'],
  ['.reveal-photo', 'reveal-photo'],
  ['.gallery-window', 'gallery-window'],
  ['.gallery-scroll', 'gallery-scroll'],
  ['.gallery-window-controls', 'gallery-window-controls'],
  ['.gallery-head', 'gallery-head'],
  ['.gallery-actions', 'gallery-actions'],
  ['.gallery-body .work-grid', 'gallery-grid'],
  ['.gallery-screen .board', 'gallery-board'],
  ['.gallery-foot', 'gallery-foot'],
  ['.work-preview-card', 'work-preview'],
  ['.work-preview-close', 'work-preview-close'],
  ['.work-card', 'work-card'],
  ['.settings-modal', 'settings-modal'],
  ['.settings-head', 'settings-head'],
  ['.settings-window-row', 'settings-window-row'],
  ['.theme-toggle', 'settings-theme'],
  ['.settings-grid', 'settings-quality'],
  ['.settings-dev-row', 'settings-dev-row'],
  ['.settings-safari-note', 'settings-safari-note'],
  ['.modal-card:not(.settings-modal)', 'modal-card'],
  ['.codex', 'codex'],
  ['.codex-card', 'codex-card'],
  ['.guide-card', 'first-guide'],
]

export default function DevLabels() {
  const layerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    const labels = new Map<HTMLElement, HTMLElement>()
    let raf = 0
    let last = 0

    const scan = () => {
      const assigned = new Map<HTMLElement, string>()
      for (const [selector, id] of SPECS) {
        const els = Array.from(document.querySelectorAll<HTMLElement>(selector))
        els.forEach((el, i) => {
          if (assigned.has(el)) return
          assigned.set(el, els.length > 1 ? `${id}#${i + 1}` : id)
        })
      }
      for (const el of document.querySelectorAll<HTMLElement>('[data-drag-layer]')) {
        if (assigned.has(el)) continue
        const key = el.dataset.dragKey || el.className || 'component'
        assigned.set(el, key)
      }

      const counts = new Map<string, number>()
      const ids = new Map<HTMLElement, string>()
      for (const [el, raw] of assigned) {
        const n = counts.get(raw) ?? 0
        counts.set(raw, n + 1)
        ids.set(el, n === 0 ? raw : `${raw}#${n + 1}`)
      }

      for (const [el, label] of labels) {
        if (!assigned.has(el)) {
          label.remove()
          labels.delete(el)
        }
      }

      for (const [el, id] of ids) {
        let label = labels.get(el)
        if (!label) {
          label = document.createElement('span')
          label.className = 'dev-label'
          layer.appendChild(label)
          labels.set(el, label)
        }
        if (label.textContent !== id) label.textContent = id
        if (el.dataset.componentId !== id) el.dataset.componentId = id

        const rect = el.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > window.innerHeight) {
          label.style.display = 'none'
          continue
        }
        label.style.display = 'block'
        const x = Math.max(4, Math.min(rect.left, window.innerWidth - 170))
        const above = rect.top - 21
        const y = above >= 4 ? above : Math.max(4, rect.top + 4)
        label.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`
      }
    }

    const loop = (time: number) => {
      if (time - last > 80) {
        last = time
        scan()
      }
      raf = requestAnimationFrame(loop)
    }
    scan()
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      for (const label of labels.values()) label.remove()
      labels.clear()
    }
  }, [])

  return <div ref={layerRef} className="dev-label-layer" aria-hidden="true" />
}
