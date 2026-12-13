import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture, textSprite, woodTexture } from '../three/textures.ts'
import { glazes } from '../game/data.ts'
import type { GlazeId, ShellPoint } from '../game/types.ts'

export type BrushKind = 'line' | 'wash' | 'dot' | 'gold'
export type StampKind = 'lotus' | 'wave' | 'cloud'
export interface BrushState {
  kind: BrushKind
  size: number
}
export interface DecorApi {
  undo: () => void
  clear: () => void
  stamp: (kind: StampKind) => void
  seal: () => void
  capture: () => string
  export: () => { dataUrl: string; strokes: number; coverage: number }
}

interface Props {
  points: ShellPoint[]
  height: number
  glazeId: GlazeId
  brush: BrushState
  turning: boolean
  onApi: (api: DecorApi) => void
  onStrokeCount: (n: number) => void
}

type Cmd =
  | { kind: 'stroke'; brush: BrushState; pts: Array<[number, number]> }
  | { kind: 'stamp'; stamp: StampKind; v: number; color: string }
  | { kind: 'seal'; x: number; y: number }

const SIZE = 1024

export default function DecorateScene({ points, height, glazeId, brush, turning, onApi, onStrokeCount }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const brushRef = useRef(brush)
  brushRef.current = brush
  const turningRef = useRef(turning)
  turningRef.current = turning
  const apiRef = useRef(onApi)
  apiRef.current = onApi
  const strokeCb = useRef(onStrokeCount)
  strokeCb.current = onStrokeCount

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const glaze = glazes[glazeId]
    const stage = createStage(el, {
      fov: 38,
      cameraPos: [0, 0.33, 0.95],
      lookAt: [0, 0.2, 0],
      background: '#0c0908',
      fog: ['#0c0908', 1.4, 4],
      exposure: 1.0,
      toneMapping: THREE.NeutralToneMapping,
      zoomable: true,
    })
    const { scene, camera, renderer } = stage

    /* ---------------- 环境 ---------------- */
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.08, 1.0),
      new THREE.MeshStandardMaterial({ map: woodTexture(17), color: '#6f5138', roughness: 0.85 }),
    )
    table.position.y = -0.62
    table.receiveShadow = true
    scene.add(table)

    // 背后的暗墙
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.8),
      new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 1 }),
    )
    screen.position.set(0, 0.5, -1.15)
    scene.add(screen)

    /* ---------------- 瓶身 ---------------- */
    const group = new THREE.Group()
    group.position.y = -0.005
    scene.add(group)

    const geo = vesselGeometry(points, height, 128)
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8

    const mat = new THREE.MeshPhysicalMaterial({
      map: texture,
      roughness: 0.42,
      clearcoat: 0.18,
      clearcoatRoughness: 0.72,
      metalness: 0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.4,
    })
    const vessel = new THREE.Mesh(geo, mat)
    vessel.castShadow = true
    vessel.receiveShadow = true
    group.add(vessel)

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.024, 40),
      new THREE.MeshStandardMaterial({ color: '#20150f', roughness: 0.6 }),
    )
    base.position.y = 0.012
    group.add(base)
    vessel.position.y = 0.024

    const commands: Cmd[] = []
    let strokeCount = 0

    /* ---------------- 画布 ---------------- */
    const parseColor = (hex: string) => {
      const n = parseInt(hex.replace('#', ''), 16)
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as [number, number, number]
    }

    const paintBase = () => {
      ctx.clearRect(0, 0, SIZE, SIZE)
      ctx.fillStyle = glaze.base
      ctx.fillRect(0, 0, SIZE, SIZE)

      const rand = (() => {
        let s = 12345
        return () => {
          s = (s * 1103515245 + 12345) % 2147483648
          return s / 2147483648
        }
      })()
      for (let i = 0; i < 900; i++) {
        const a = 0.02 + rand() * 0.05
        ctx.fillStyle = `rgba(${255 - rand() * 40},${250 - rand() * 40},${235 - rand() * 40},${a})`
        ctx.beginPath()
        ctx.arc(rand() * SIZE, rand() * SIZE, 3 + rand() * 26, 0, Math.PI * 2)
        ctx.fill()
      }
      if (glazeId === 'qingci' || glazeId === 'yingqing') {
        ctx.strokeStyle = 'rgba(90,110,100,0.10)'
        ctx.lineWidth = 1
        for (let i = 0; i < 26; i++) {
          ctx.beginPath()
          let x = rand() * SIZE
          let y = rand() * SIZE
          ctx.moveTo(x, y)
          for (let k = 0; k < 5; k++) {
            x += (rand() - 0.5) * 90
            y += (rand() - 0.3) * 70
            ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      }
      if (glazeId === 'langyao' || glazeId === 'jilan') {
        const g = ctx.createLinearGradient(0, 0, 0, SIZE)
        g.addColorStop(0, 'rgba(255,255,255,0.10)')
        g.addColorStop(0.5, 'rgba(0,0,0,0)')
        g.addColorStop(1, 'rgba(0,0,0,0.24)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, SIZE, SIZE)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(0, 6)
      ctx.lineTo(SIZE, 6)
      ctx.stroke()
    }

    const strokeStyle = (kind: BrushKind) => {
      if (kind === 'gold') return { color: '#d8b264', alpha: 0.95, scale: 0.7 }
      if (kind === 'wash') return { color: glaze.pigment, alpha: 0.18, scale: 3.4 }
      if (kind === 'dot') return { color: glaze.pigment, alpha: 0.7, scale: 1.5 }
      return { color: glaze.pigment, alpha: 0.96, scale: 1 }
    }

    const drawStroke = (cmd: Extract<Cmd, { kind: 'stroke' }>) => {
      if (!cmd.pts.length) return
      const s = strokeStyle(cmd.brush.kind)
      ctx.save()
      ctx.strokeStyle = s.color
      ctx.fillStyle = s.color
      ctx.globalAlpha = s.alpha
      ctx.lineWidth = Math.max(1, cmd.brush.size * s.scale)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (cmd.pts.length === 1) {
        const [x, y] = cmd.pts[0]
        ctx.beginPath()
        ctx.arc(x, y, ctx.lineWidth * 0.6, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(cmd.pts[0][0], cmd.pts[0][1])
        for (let i = 1; i < cmd.pts.length; i++) ctx.lineTo(cmd.pts[i][0], cmd.pts[i][1])
        ctx.stroke()
      }
      ctx.restore()
    }

    const drawStamp = (kind: StampKind, v: number, color: string) => {
      const y = (1 - v) * SIZE
      ctx.save()
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineWidth = 4
      const band = 92
      ctx.globalAlpha = 0.9
      ctx.beginPath()
      ctx.moveTo(0, y - band / 2 - 16)
      ctx.lineTo(SIZE, y - band / 2 - 16)
      ctx.moveTo(0, y + band / 2 + 16)
      ctx.lineTo(SIZE, y + band / 2 + 16)
      ctx.lineWidth = 3
      ctx.stroke()

      if (kind === 'lotus') {
        for (let i = 0; i < 8; i++) {
          const cx = i * (SIZE / 8) + SIZE / 16
          const cy = y
          ctx.lineWidth = 4
          for (let p = 0; p < 7; p++) {
            const a = (p / 7) * Math.PI * 2
            ctx.beginPath()
            ctx.ellipse(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 22, 9, a, 0, Math.PI * 2)
            ctx.stroke()
          }
          ctx.beginPath()
          ctx.arc(cx, cy, 7, 0, Math.PI * 2)
          ctx.fill()
          ctx.beginPath()
          ctx.lineWidth = 3
          ctx.moveTo(cx, cy + 30)
          ctx.bezierCurveTo(cx + 26, cy + 58, cx + 46, cy - 8, cx + 64, cy + 26)
          ctx.stroke()
        }
      } else if (kind === 'wave') {
        for (let row = 0; row < 3; row++) {
          const yy = y - 26 + row * 26
          for (let i = 0; i < 26; i++) {
            const cx = i * (SIZE / 26) + (row % 2 ? 20 : 0)
            ctx.beginPath()
            ctx.lineWidth = 3.4
            ctx.arc(cx, yy, 18, Math.PI, 0)
            ctx.stroke()
          }
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const cx = i * (SIZE / 6) + 40
          const cy = y
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.moveTo(cx - 58, cy + 14)
          ctx.bezierCurveTo(cx - 40, cy - 26, cx - 6, cy - 26, cx, cy)
          ctx.bezierCurveTo(cx + 6, cy - 26, cx + 40, cy - 26, cx + 58, cy + 14)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(cx, cy + 2, 11, 0, Math.PI * 2)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(cx + 34, cy + 22, 5, 0, Math.PI * 2)
          ctx.fill()
          ctx.beginPath()
          ctx.arc(cx - 34, cy + 22, 5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
    }

    const drawSeal = (x: number, y: number) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-0.06)
      ctx.fillStyle = 'rgba(168,38,26,0.92)'
      ctx.fillRect(-46, -46, 92, 92)
      ctx.strokeStyle = 'rgba(245,230,205,0.95)'
      ctx.lineWidth = 3
      ctx.strokeRect(-38, -38, 76, 76)
      ctx.fillStyle = 'rgba(245,230,205,0.95)'
      ctx.font = '46px "Noto Serif SC","Songti SC",serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('御窑', 0, 2)
      ctx.restore()
    }

    const redrawAll = () => {
      paintBase()
      for (const cmd of commands) {
        if (cmd.kind === 'stroke') drawStroke(cmd)
        else if (cmd.kind === 'stamp') drawStamp(cmd.stamp, cmd.v, cmd.color)
        else drawSeal(cmd.x, cmd.y)
      }
      texture.needsUpdate = true
    }

    paintBase()
    texture.needsUpdate = true

    /* ---------------- 案头 ---------------- */
    const brushPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: '#2f4a48', roughness: 0.5 }),
    )
    brushPot.position.set(-0.36, -0.57, 0.18)
    brushPot.castShadow = true
    scene.add(brushPot)
    for (let i = 0; i < 5; i++) {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.005, 0.26 + i * 0.012, 6),
        new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.8 }),
      )
      stick.position.set(-0.36 + (i - 2) * 0.018, -0.47, 0.18 + (i % 2) * 0.01)
      stick.rotation.z = (i - 2) * 0.09
      scene.add(stick)
    }
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.06, 0.018, 32),
      new THREE.MeshStandardMaterial({ color: '#d9d2c2', roughness: 0.4 }),
    )
    dish.position.set(0.32, -0.585, 0.16)
    scene.add(dish)
    const pigmentDish = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 24),
      new THREE.MeshStandardMaterial({ color: glaze.underglaze ? glaze.pigment : '#25406e', roughness: 0.35 }),
    )
    pigmentDish.rotation.x = -Math.PI / 2
    pigmentDish.position.set(0.32, -0.574, 0.16)
    scene.add(pigmentDish)

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.075, 0.06, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: '#3f5050', roughness: 0.4, side: THREE.DoubleSide }),
    )
    water.position.set(0.54, -0.57, 0.02)
    scene.add(water)

    /* ---------------- 光 ---------------- */
    scene.add(new THREE.AmbientLight('#5b4a3a', 0.4))
    const key = new THREE.SpotLight('#ffe0b8', 30, 4, 0.6, 0.9, 1.35)
    key.position.set(0.6, 1.2, 0.75)
    key.target.position.set(0, 0.16, 0)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.bias = -0.0008
    scene.add(key, key.target)

    const rim = new THREE.PointLight('#ff8f4a', 2.6, 2, 1.7)
    rim.position.set(-0.5, 0.35, -0.45)
    scene.add(rim)
    const fill = new THREE.PointLight('#93b4d6', 1.8, 2, 1.8)
    fill.position.set(0.7, 0.25, 0.55)
    scene.add(fill)

    const dust = dustField(40, 0.6, 0.8, '#f4dcb2', 0.005)
    scene.add(dust.points)

    /* ---------------- 绘制 ---------------- */
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const cursor = new THREE.Mesh(
      new THREE.RingGeometry(0.009, 0.0115, 40),
      new THREE.MeshBasicMaterial({ color: '#f2e5c8', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    )
    cursor.visible = false
    scene.add(cursor)
    const cursorDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0022, 12),
      new THREE.MeshBasicMaterial({ color: '#f2e5c8', transparent: true, opacity: 0.95 }),
    )
    cursorDot.visible = false
    scene.add(cursorDot)

    let painting = false
    let activeStroke: Extract<Cmd, { kind: 'stroke' }> | null = null
    let turningDrag = false
    let turnStartX = 0
    let turnStartRot = 0
    let lastV = 0.3

    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
    }

    const hitVessel = () => {
      ray.setFromCamera(ndc, camera)
      const hits = ray.intersectObject(vessel, false)
      return hits[0] ?? null
    }

    const toCanvas = (uv: THREE.Vector2) => [uv.x * SIZE, (1 - uv.y) * SIZE] as [number, number]

    const pushPoint = (uv: THREE.Vector2) => {
      if (!activeStroke) return
      const [x, y] = toCanvas(uv)
      const pts = activeStroke.pts
      const prev = pts[pts.length - 1]
      if (prev && Math.hypot(prev[0] - x, prev[1] - y) < 2) return
      pts.push([x, y])
      lastV = uv.y
      const s = strokeStyle(activeStroke.brush.kind)
      ctx.save()
      ctx.strokeStyle = s.color
      ctx.fillStyle = s.color
      ctx.globalAlpha = s.alpha
      ctx.lineWidth = Math.max(1, activeStroke.brush.size * s.scale)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (prev && Math.abs(prev[0] - x) < 300) {
        ctx.beginPath()
        ctx.moveTo(prev[0], prev[1])
        ctx.lineTo(x, y)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.arc(x, y, Math.max(1.5, activeStroke.brush.size * s.scale), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      texture.needsUpdate = true
    }

    const onPointerDown = (e: PointerEvent) => {
      setNdc(e)
      if (e.button === 2 || turningRef.current) {
        turningDrag = true
        turnStartX = e.clientX
        turnStartRot = group.rotation.y
        renderer.domElement.setPointerCapture(e.pointerId)
        return
      }
      const hit = hitVessel()
      if (!hit || !hit.uv) return
      painting = true
      activeStroke = { kind: 'stroke', brush: { ...brushRef.current }, pts: [] }
      commands.push(activeStroke)
      strokeCount++
      strokeCb.current(strokeCount)
      pushPoint(hit.uv)
      renderer.domElement.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      setNdc(e)
      if (turningDrag) {
        group.rotation.y = turnStartRot + (e.clientX - turnStartX) * 0.012
        return
      }
      const hit = hitVessel()
      if (hit && hit.uv) {
        cursor.visible = true
        cursorDot.visible = true
        const n = hit.face?.normal
          ? hit.face.normal.clone().transformDirection(vessel.matrixWorld)
          : new THREE.Vector3(0, 0, 1)
        cursor.position.copy(hit.point).addScaledVector(n, 0.0025)
        cursorDot.position.copy(hit.point).addScaledVector(n, 0.003)
        cursor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
        const size = brushRef.current.size
        cursor.scale.setScalar(THREE.MathUtils.clamp(0.6 + size * 0.09, 0.7, 2.2))
        const c = brushRef.current.kind === 'gold' ? '#e6c37a' : glaze.pigment
        ;(cursor.material as THREE.MeshBasicMaterial).color.set(c)
        ;(cursorDot.material as THREE.MeshBasicMaterial).color.set(c)
        if (painting) pushPoint(hit.uv)
      } else {
        cursor.visible = false
        cursorDot.visible = false
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      painting = false
      turningDrag = false
      activeStroke = null
      if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId)
    }

    const onContext = (e: Event) => e.preventDefault()

    const api: DecorApi = {
      undo: () => {
        if (!commands.length) return
        commands.pop()
        strokeCount = commands.reduce(
          (n, c) => n + (c.kind === 'stroke' ? 1 : c.kind === 'stamp' ? 3 : 1),
          0,
        )
        strokeCb.current(strokeCount)
        redrawAll()
      },
      clear: () => {
        commands.length = 0
        strokeCount = 0
        strokeCb.current(0)
        redrawAll()
      },
      stamp: (kind) => {
        commands.push({ kind: 'stamp', stamp: kind, v: lastV || 0.3, color: glaze.underglaze ? glaze.pigment : '#d8b264' })
        strokeCount += 3
        strokeCb.current(strokeCount)
        redrawAll()
      },
      seal: () => {
        commands.push({ kind: 'seal', x: 120, y: Math.max(80, (1 - (lastV || 0.3)) * SIZE + 80) })
        strokeCount += 1
        strokeCb.current(strokeCount)
        redrawAll()
      },
      capture: () => {
        const wasVisible = cursor.visible
        cursor.visible = false
        cursorDot.visible = false
        renderer.render(scene, camera)
        const src = renderer.domElement
        const out = document.createElement('canvas')
        out.width = 720
        out.height = 540
        const octx = out.getContext('2d')!
        const sw = src.width
        const sh = src.height
        const target = 720 / 540
        const sa = sw / sh
        let sx = 0
        let sy = 0
        let cw = sw
        let ch = sh
        if (sa > target) {
          cw = sh * target
          sx = (sw - cw) / 2
        } else {
          ch = sw / target
          sy = (sh - ch) / 2
        }
        octx.drawImage(src, sx, sy, cw, ch, 0, 0, 720, 540)
        cursor.visible = wasVisible
        return out.toDataURL('image/jpeg', 0.9)
      },
      export: () => {
        const tmp = document.createElement('canvas')
        tmp.width = 256
        tmp.height = 256
        const tctx = tmp.getContext('2d')!
        tctx.drawImage(canvas, 0, 0, 256, 256)
        const data = tctx.getImageData(0, 0, 256, 256).data
        const [br, bg, bb] = parseColor(glaze.base)
        let painted = 0
        for (let i = 0; i < data.length; i += 4) {
          const d = Math.abs(data[i] - br) + Math.abs(data[i + 1] - bg) + Math.abs(data[i + 2] - bb)
          if (d > 60) painted++
        }
        const coverage = Math.min(1, painted / (256 * 256 * 0.45))
        return {
          dataUrl: canvas.toDataURL('image/jpeg', 0.9),
          strokes: strokeCount,
          coverage,
        }
      },
    }
    apiRef.current(api)

    const cvs = renderer.domElement
    cvs.addEventListener('pointerdown', onPointerDown)
    cvs.addEventListener('pointermove', onPointerMove)
    cvs.addEventListener('pointerup', onPointerUp)
    cvs.addEventListener('pointercancel', onPointerUp)
    cvs.addEventListener('contextmenu', onContext)

    stage.addUpdate((dt, time) => {
      dust.points.rotation.y = time * 0.012
      rim.intensity = 3.2 * (0.92 + Math.sin(time * 1.4) * 0.05)
      camera.position.y = 0.33 + Math.sin(time * 0.3) * 0.004
      void dt
    })

    return () => {
      cvs.removeEventListener('pointerdown', onPointerDown)
      cvs.removeEventListener('pointermove', onPointerMove)
      cvs.removeEventListener('pointerup', onPointerUp)
      cvs.removeEventListener('pointercancel', onPointerUp)
      cvs.removeEventListener('contextmenu', onContext)
      stage.dispose()
      texture.dispose()
    }
  }, [glazeId, points, height])

  return <div ref={ref} className="stage-canvas" />
}
