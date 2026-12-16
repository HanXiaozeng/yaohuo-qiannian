import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture, woodTexture } from '../three/textures.ts'
import { createSealDecal } from '../three/seal.ts'
import { glazes } from '../game/data.ts'
import { onThemeChange } from '../three/theme.ts'
import type { GlazeId, ShellPoint } from '../game/types.ts'

export type BrushKind = 'line' | 'wash' | 'dot' | 'gold' | 'relief'
export type StampKind = 'lotus' | 'wave' | 'cloud'
export interface BrushState {
  kind: BrushKind
  size: number
}
export interface DecorExport {
  dataUrl: string
  strokes: number
  coverage: number
  reliefDataUrl: string
  seal: string
  analysis: {
    coverage: number
    strokes: number
    stampCount: number
    kinds: string[]
    seal: boolean
    relief: number
    balance: number
    hues: number
    saturation: number
    contrast: number
  }
}
export interface DecorApi {
  undo: () => void
  clear: () => void
  stamp: (kind: StampKind, v: number, scale: number, relief: boolean) => void
  seal: (text: string) => void
  view: (mode: 'front' | 'bottom') => void
  capture: (width: number, height: number) => string
  export: () => DecorExport
}

interface Props {
  points: ShellPoint[]
  height: number
  glazeId: GlazeId
  brush: BrushState
  turning: boolean
  initialSeal?: string
  onApi: (api: DecorApi) => void
  onStrokeCount: (n: number) => void
}

type Cmd =
  | { kind: 'stroke'; brush: BrushState; pts: Array<[number, number]> }
  | { kind: 'stamp'; stamp: StampKind; v: number; color: string; scale: number; relief: boolean }

const SIZE = 1024

function hsl(r: number, g: number, b: number) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return { h, s, l }
}

export default function DecorateScene({ points, height, glazeId, brush, turning, initialSeal, onApi, onStrokeCount }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const brushRef = useRef(brush)
  brushRef.current = brush
  const turningRef = useRef(turning)
  turningRef.current = turning
  const apiRef = useRef(onApi)
  apiRef.current = onApi
  const strokeCb = useRef(onStrokeCount)
  strokeCb.current = onStrokeCount
  const initialSealRef = useRef(initialSeal ?? '')
  initialSealRef.current = initialSeal ?? ''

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
      exposure: 0.88,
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

    const screenDarkMat = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 1 })
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), screenDarkMat)
    screen.position.set(0, 0.5, -1.15)
    scene.add(screen)

    // 浅色主题的绘瓷背景：一张不受灯光影响的天光米色幕布，避免白瓷被照得失去轮廓
    const backdropCanvas = document.createElement('canvas')
    backdropCanvas.width = 512
    backdropCanvas.height = 512
    const bctx = backdropCanvas.getContext('2d')!
    const bgGrad = bctx.createRadialGradient(256, 190, 40, 256, 256, 430)
    bgGrad.addColorStop(0, '#efe0c5')
    bgGrad.addColorStop(0.55, '#dbcbb0')
    bgGrad.addColorStop(1, '#bfae93')
    bctx.fillStyle = bgGrad
    bctx.fillRect(0, 0, 512, 512)
    const backdropTex = new THREE.CanvasTexture(backdropCanvas)
    backdropTex.colorSpace = THREE.SRGBColorSpace
    const lightScreenMat = new THREE.MeshBasicMaterial({ map: backdropTex })

    /* ---------------- 旋转台 ---------------- */
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.024, 40),
      new THREE.MeshStandardMaterial({ color: '#20150f', roughness: 0.6 }),
    )
    base.position.y = 0.012
    scene.add(base)

    const centerY = 0.024 + height * 0.005
    const pivot = new THREE.Group()
    pivot.position.y = centerY
    scene.add(pivot)

    /* ---------------- 瓶身 ---------------- */
    const geo = vesselGeometry(points, height, 96)
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d', { alpha: false })!
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    // 绘瓷时每帧都会上传贴图：关闭 mipmap 可以省掉一次 1024² 的 mipmap 生成
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.anisotropy = 1

    const reliefCanvas = document.createElement('canvas')
    reliefCanvas.width = SIZE
    reliefCanvas.height = SIZE
    const rctx = reliefCanvas.getContext('2d', { alpha: false })!
    rctx.fillStyle = '#000'
    rctx.fillRect(0, 0, SIZE, SIZE)
    const reliefTex = new THREE.CanvasTexture(reliefCanvas)
    reliefTex.generateMipmaps = false
    reliefTex.minFilter = THREE.LinearFilter
    reliefTex.anisotropy = 1

    const mat = new THREE.MeshPhysicalMaterial({
      map: texture,
      bumpMap: reliefTex,
      bumpScale: 0.032,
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
    vessel.position.y = -height * 0.005
    pivot.add(vessel)

    // 低面数拾取代理：笔触只对 32 段旋转体做射线检测，避免每帧对 9 千+三角形求交
    const proxyGeo = vesselGeometry(points, height, 32)
    const proxy = new THREE.Mesh(
      proxyGeo,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    )
    proxy.position.y = -height * 0.005
    pivot.add(proxy)

    // 底部印章
    let sealText = ''
    let sealMesh: THREE.Mesh | null = null
    const setSeal = (text: string) => {
      sealText = text.trim().slice(0, 4)
      if (sealMesh) {
        pivot.remove(sealMesh)
        sealMesh.geometry.dispose()
        ;(sealMesh.material as THREE.MeshBasicMaterial).map?.dispose()
        ;(sealMesh.material as THREE.MeshBasicMaterial).dispose()
        sealMesh = null
      }
      if (!sealText) return
      const foot = Math.max(0.025, points[0].ro * 0.01 * 0.62)
      sealMesh = createSealDecal(sealText, foot)
      sealMesh.position.y = -height * 0.005 - 0.0012
      pivot.add(sealMesh)
    }
    if (initialSealRef.current) setSeal(initialSealRef.current)

    const commands: Cmd[] = []
    let strokeCount = 0
    let colorDirty = true
    let reliefDirty = true

    /* ---------------- 画布 ---------------- */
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
      if (glazeId === 'qingci' || glazeId === 'yingqing' || glazeId === 'tianqing') {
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
      rctx.fillStyle = '#000'
      rctx.fillRect(0, 0, SIZE, SIZE)
    }

    const strokeStyle = (kind: BrushKind) => {
      if (kind === 'gold') return { color: '#d8b264', alpha: 0.95, scale: 0.7 }
      if (kind === 'wash') return { color: glaze.pigment, alpha: 0.18, scale: 3.4 }
      if (kind === 'dot') return { color: glaze.pigment, alpha: 0.7, scale: 1.5 }
      if (kind === 'relief') return { color: '#aeb9c6', alpha: 0.28, scale: 1.3 }
      return { color: glaze.pigment, alpha: 0.96, scale: 1 }
    }

    const drawStroke = (cmd: Extract<Cmd, { kind: 'stroke' }>) => {
      if (!cmd.pts.length) return
      const isRelief = cmd.brush.kind === 'relief'
      const s = strokeStyle(cmd.brush.kind)
      const target = isRelief ? rctx : ctx
      target.save()
      target.strokeStyle = isRelief ? '#ffffff' : s.color
      target.fillStyle = isRelief ? '#ffffff' : s.color
      target.globalAlpha = isRelief ? 0.95 : s.alpha
      target.lineWidth = Math.max(1, cmd.brush.size * s.scale)
      target.lineCap = 'round'
      target.lineJoin = 'round'
      if (cmd.pts.length === 1) {
        const [x, y] = cmd.pts[0]
        target.beginPath()
        target.arc(x, y, target.lineWidth * 0.6, 0, Math.PI * 2)
        target.fill()
      } else {
        target.beginPath()
        target.moveTo(cmd.pts[0][0], cmd.pts[0][1])
        for (let i = 1; i < cmd.pts.length; i++) target.lineTo(cmd.pts[i][0], cmd.pts[i][1])
        target.stroke()
      }
      target.restore()
      if (isRelief) {
        ctx.save()
        ctx.strokeStyle = s.color
        ctx.fillStyle = s.color
        ctx.globalAlpha = s.alpha
        ctx.lineWidth = Math.max(1, cmd.brush.size * s.scale)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (cmd.pts.length === 1) {
          ctx.beginPath()
          ctx.arc(cmd.pts[0][0], cmd.pts[0][1], ctx.lineWidth * 0.6, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.moveTo(cmd.pts[0][0], cmd.pts[0][1])
          for (let i = 1; i < cmd.pts.length; i++) ctx.lineTo(cmd.pts[i][0], cmd.pts[i][1])
          ctx.stroke()
        }
        ctx.restore()
      }
    }

    const drawStampInto = (target: CanvasRenderingContext2D, kind: StampKind, v: number, color: string, scale: number) => {
      const y = (1 - v) * SIZE
      target.save()
      target.translate(0, y)
      target.scale(scale, scale)
      target.strokeStyle = color
      target.fillStyle = color
      target.lineWidth = 4
      const band = 92
      target.globalAlpha = 0.9
      target.beginPath()
      target.moveTo(0, -band / 2 - 16)
      target.lineTo(SIZE, -band / 2 - 16)
      target.moveTo(0, band / 2 + 16)
      target.lineTo(SIZE, band / 2 + 16)
      target.lineWidth = 3
      target.stroke()
      if (kind === 'lotus') {
        for (let i = 0; i < 8; i++) {
          const cx = i * (SIZE / 8) + SIZE / 16
          target.lineWidth = 4
          for (let p = 0; p < 7; p++) {
            const a = (p / 7) * Math.PI * 2
            target.beginPath()
            target.ellipse(cx + Math.cos(a) * 20, Math.sin(a) * 20, 22, 9, a, 0, Math.PI * 2)
            target.stroke()
          }
          target.beginPath()
          target.arc(cx, 0, 7, 0, Math.PI * 2)
          target.fill()
          target.beginPath()
          target.lineWidth = 3
          target.moveTo(cx, 30)
          target.bezierCurveTo(cx + 26, 58, cx + 46, -8, cx + 64, 26)
          target.stroke()
        }
      } else if (kind === 'wave') {
        for (let row = 0; row < 3; row++) {
          const yy = -26 + row * 26
          for (let i = 0; i < 26; i++) {
            const cx = i * (SIZE / 26) + (row % 2 ? 20 : 0)
            target.beginPath()
            target.lineWidth = 3.4
            target.arc(cx, yy, 18, Math.PI, 0)
            target.stroke()
          }
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const cx = i * (SIZE / 6) + 40
          target.lineWidth = 4
          target.beginPath()
          target.moveTo(cx - 58, 14)
          target.bezierCurveTo(cx - 40, -26, cx - 6, -26, cx, 0)
          target.bezierCurveTo(cx + 6, -26, cx + 40, -26, cx + 58, 14)
          target.stroke()
          target.beginPath()
          target.arc(cx, 2, 11, 0, Math.PI * 2)
          target.stroke()
          target.beginPath()
          target.arc(cx + 34, 22, 5, 0, Math.PI * 2)
          target.fill()
          target.beginPath()
          target.arc(cx - 34, 22, 5, 0, Math.PI * 2)
          target.fill()
        }
      }
      target.restore()
    }

    const redrawAll = () => {
      paintBase()
      for (const cmd of commands) {
        if (cmd.kind === 'stroke') drawStroke(cmd)
        else {
          drawStampInto(ctx, cmd.stamp, cmd.v, cmd.color, cmd.scale)
          if (cmd.relief) drawStampInto(rctx, cmd.stamp, cmd.v, '#ffffff', cmd.scale)
        }
      }
      colorDirty = true
      reliefDirty = true
    }

    paintBase()
    texture.needsUpdate = true
    reliefTex.needsUpdate = true

    // 未落笔时的底图快照：评分时以它为基准判断哪一笔是新画的，
    // 避免把圈足露胎、胎色噪点误算成颜色。
    const baseSampleCanvas = document.createElement('canvas')
    baseSampleCanvas.width = 256
    baseSampleCanvas.height = 256
    const baseSampleCtx = baseSampleCanvas.getContext('2d')!
    baseSampleCtx.drawImage(canvas, 0, 0, 256, 256)
    const baseData = baseSampleCtx.getImageData(0, 0, 256, 256).data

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
    const ambient = new THREE.AmbientLight('#5b4a3a', 0.3)
    scene.add(ambient)
    const key = new THREE.SpotLight('#ffe0b8', 22, 4, 0.6, 0.9, 1.35)
    key.position.set(0.6, 1.2, 0.75)
    key.target.position.set(0, 0.16, 0)
    key.castShadow = true
    key.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    key.shadow.bias = -0.0008
    scene.add(key, key.target)
    const rim = new THREE.PointLight('#ff8f4a', 2.6, 2, 1.7)
    rim.position.set(-0.5, 0.35, -0.45)
    scene.add(rim)
    const fill = new THREE.PointLight('#93b4d6', 1.2, 2, 1.8)
    fill.position.set(0.7, 0.25, 0.55)
    scene.add(fill)
    const dust = dustField(40, 0.6, 0.8, '#f4dcb2', 0.005)
    scene.add(dust.points)

    // ---------- 明暗主题：绘瓷工作台 ----------
    let rimBase = 2.6
    const disposeTheme = onThemeChange((theme) => {
      const light = theme === 'light'
      ;(scene.background as THREE.Color | null)?.set(light ? '#bfae92' : '#0c0908')
      if (scene.fog) {
        scene.fog.color.set(light ? '#bfae92' : '#0c0908')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 2.0 : 1.4
        fog.far = light ? 5.5 : 4
      }
      screenDarkMat.color.set('#1b1511')
      ;(screen as THREE.Mesh).material = light ? lightScreenMat : screenDarkMat
      ;(table.material as THREE.MeshStandardMaterial).color.set(light ? '#9d794e' : '#6f5138')
      ;(base.material as THREE.MeshStandardMaterial).color.set(light ? '#917b5f' : '#20150f')
      ;(brushPot.material as THREE.MeshStandardMaterial).color.set(light ? '#82968c' : '#2f4a48')
      ;(dish.material as THREE.MeshStandardMaterial).color.set(light ? '#fffaf0' : '#d9d2c2')
      ;(water.material as THREE.MeshStandardMaterial).color.set(light ? '#7e9a98' : '#3f5050')
      ambient.color.set(light ? '#fff2dd' : '#5b4a3a')
      ambient.intensity = light ? 0.38 : 0.3
      key.color.set(light ? '#fff4e2' : '#ffe0b8')
      key.intensity = light ? 16 : 22
      rim.color.set(light ? '#ffb077' : '#ff8f4a')
      rimBase = light ? 1.2 : 2.6
      fill.color.set(light ? '#cfe4ff' : '#93b4d6')
      fill.intensity = light ? 1.5 : 1.2
      ;(dust.points.material as THREE.PointsMaterial).color.set(light ? '#ffffff' : '#f4dcb2')
      ;(dust.points.material as THREE.PointsMaterial).opacity = light ? 0.32 : 0.5
      mat.color.set(light ? '#e8e1d5' : '#ffffff')
      stage.renderer.toneMappingExposure = light ? 0.85 : 0.88
    })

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
    let orbiting = false
    let orbitStartX = 0
    let orbitStartY = 0
    let orbitOriginX = 0
    let orbitOriginY = 0
    let targetRotX = 0
    let targetRotY = 0

    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
    }

    const hitVessel = () => {
      ray.setFromCamera(ndc, camera)
      const hits = ray.intersectObject(proxy, false)
      return hits[0] ?? null
    }

    const pushPoint = (uv: THREE.Vector2) => {
      if (!activeStroke) return
      const [x, y] = toCanvas(uv)
      const pts = activeStroke.pts
      const prev = pts[pts.length - 1]
      if (prev && Math.hypot(prev[0] - x, prev[1] - y) < 1.5) return
      pts.push([x, y])
      const isRelief = activeStroke.brush.kind === 'relief'
      const s = strokeStyle(activeStroke.brush.kind)
      const target = isRelief ? rctx : ctx
      target.save()
      target.strokeStyle = isRelief ? '#ffffff' : s.color
      target.fillStyle = isRelief ? '#ffffff' : s.color
      target.globalAlpha = isRelief ? 0.95 : s.alpha
      target.lineWidth = Math.max(1, activeStroke.brush.size * s.scale)
      target.lineCap = 'round'
      target.lineJoin = 'round'
      if (prev && Math.abs(prev[0] - x) < 300) {
        target.beginPath()
        target.moveTo(prev[0], prev[1])
        target.lineTo(x, y)
        target.stroke()
      } else {
        target.beginPath()
        target.arc(x, y, Math.max(1.5, activeStroke.brush.size * s.scale), 0, Math.PI * 2)
        target.fill()
      }
      target.restore()
      if (isRelief) {
        ctx.save()
        ctx.strokeStyle = s.color
        ctx.fillStyle = s.color
        ctx.globalAlpha = s.alpha
        ctx.lineWidth = Math.max(1, activeStroke.brush.size * s.scale)
        ctx.lineCap = 'round'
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
      }
      if (isRelief) reliefDirty = true
      colorDirty = true
    }

    const toCanvas = (uv: THREE.Vector2) => [uv.x * SIZE, (1 - uv.y) * SIZE] as [number, number]

    const onPointerDown = (e: PointerEvent) => {
      // 第二根手指落下：这是捏合缩放，不是落笔 / 转瓶。
      if (!e.isPrimary) {
        orbiting = false
        if (painting) {
          painting = false
          if (activeStroke) {
            const idx = commands.lastIndexOf(activeStroke)
            if (idx >= 0) commands.splice(idx, 1)
            activeStroke = null
            strokeCount = commands.reduce((n, c) => n + (c.kind === 'stroke' ? 1 : 3), 0)
            strokeCb.current(strokeCount)
            redrawAll()
          }
        }
        return
      }
      setNdc(e)
      if (e.button === 2 || turningRef.current) {
        orbiting = true
        orbitStartX = e.clientX
        orbitStartY = e.clientY
        orbitOriginX = targetRotY
        orbitOriginY = targetRotX
        renderer.domElement.setPointerCapture(e.pointerId)
        return
      }
      if (e.button !== 0) return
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

    let pendingMove: PointerEvent | null = null
    let moveFrame = 0
    const hitNormal = new THREE.Vector3()
    const zAxis = new THREE.Vector3(0, 0, 1)

    const processMove = (e: PointerEvent) => {
      setNdc(e)
      const hit = hitVessel()
      if (hit && hit.uv) {
        cursor.visible = true
        cursorDot.visible = true
        if (hit.face?.normal) hitNormal.copy(hit.face.normal).transformDirection(proxy.matrixWorld)
        else hitNormal.set(0, 0, 1)
        cursor.position.copy(hit.point).addScaledVector(hitNormal, 0.0025)
        cursorDot.position.copy(hit.point).addScaledVector(hitNormal, 0.003)
        cursor.quaternion.setFromUnitVectors(zAxis, hitNormal)
        const size = brushRef.current.size
        cursor.scale.setScalar(THREE.MathUtils.clamp(0.6 + size * 0.09, 0.7, 2.2))
        const c = brushRef.current.kind === 'gold' ? '#e6c37a' : brushRef.current.kind === 'relief' ? '#b7c8e8' : glaze.pigment
        ;(cursor.material as THREE.MeshBasicMaterial).color.set(c)
        ;(cursorDot.material as THREE.MeshBasicMaterial).color.set(c)
        if (painting) pushPoint(hit.uv)
      } else {
        cursor.visible = false
        cursorDot.visible = false
      }
    }

    // 每帧最多处理一次指针移动：拾取用 32 段代理，笔迹只在同一帧内合并上传
    const onPointerMove = (e: PointerEvent) => {
      if (orbiting) {
        targetRotY = orbitOriginX + (e.clientX - orbitStartX) * 0.012
        targetRotX = THREE.MathUtils.clamp(orbitOriginY + (e.clientY - orbitStartY) * 0.01, -Math.PI + 0.06, Math.PI - 0.06)
        return
      }
      pendingMove = e
      if (!moveFrame) {
        moveFrame = requestAnimationFrame(() => {
          moveFrame = 0
          const ev = pendingMove
          pendingMove = null
          if (ev) processMove(ev)
        })
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (moveFrame) {
        cancelAnimationFrame(moveFrame)
        moveFrame = 0
        if (pendingMove) {
          const ev = pendingMove
          pendingMove = null
          processMove(ev)
        }
      }
      painting = false
      orbiting = false
      activeStroke = null
      if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId)
    }

    const onContext = (e: Event) => e.preventDefault()
    const onResetView = () => {
      targetRotX = 0
      targetRotY = 0
    }

    const recomputeStrokes = () => {
      strokeCount = commands.reduce((n, c) => n + (c.kind === 'stroke' ? 1 : 3), 0)
      strokeCb.current(strokeCount)
    }

    const api: DecorApi = {
      undo: () => {
        if (!commands.length) return
        commands.pop()
        recomputeStrokes()
        redrawAll()
      },
      clear: () => {
        commands.length = 0
        strokeCount = 0
        strokeCb.current(0)
        redrawAll()
      },
      stamp: (kind, v, scale, relief) => {
        const vv = THREE.MathUtils.clamp(v, 0.06, 0.44)
        const sc = THREE.MathUtils.clamp(scale, 0.55, 1.7)
        // 移除与当前纹样高度带重叠的旧纹样，避免叠成一团
        for (let i = commands.length - 1; i >= 0; i--) {
          const c = commands[i]
          if (c.kind === 'stamp' && Math.abs(c.v - vv) < 0.11 * Math.max(sc, c.scale) + 0.012) {
            commands.splice(i, 1)
          }
        }
        commands.push({
          kind: 'stamp',
          stamp: kind,
          v: vv,
          color: glaze.underglaze ? glaze.pigment : '#d8b264',
          scale: sc,
          relief,
        })
        recomputeStrokes()
        redrawAll()
      },
      seal: (text) => setSeal(text),
      view: (mode) => {
        if (mode === 'front') {
          targetRotX = 0
          targetRotY = 0
        } else {
          // 把器底转向镜头（约 -90°），而不是整只倒扣，否则看不到底款
          targetRotX = -1.35
          targetRotY = 0
        }
      },
      capture: (cw, ch) => {
        const cVis = cursor.visible
        const dVis = cursorDot.visible
        cursor.visible = false
        cursorDot.visible = false
        if (colorDirty) {
          texture.needsUpdate = true
          colorDirty = false
        }
        if (reliefDirty) {
          reliefTex.needsUpdate = true
          reliefDirty = false
        }
        const url = stage.capture(cw, ch, 0.94)
        cursor.visible = cVis
        cursorDot.visible = dVis
        return url
      },
      export: () => {
        // 分析外壁（画布下半区）的着色与配色
        const tmp = document.createElement('canvas')
        tmp.width = 256
        tmp.height = 256
        const tctx = tmp.getContext('2d')!
        tctx.drawImage(canvas, 0, 0, 256, 256)
        const data = tctx.getImageData(0, 0, 256, 256).data
        const rtmp = document.createElement('canvas')
        rtmp.width = 256
        rtmp.height = 256
        const rtctx = rtmp.getContext('2d')!
        rtctx.drawImage(reliefCanvas, 0, 0, 256, 256)
        const rdata = rtctx.getImageData(0, 0, 256, 256).data
        let painted = 0
        let total = 0
        let satSum = 0
        let contrastSum = 0
        let reliefCount = 0
        const hueSet = new Set<number>()
        const bands = [0, 0, 0, 0]
        const leftBands = [0, 0, 0, 0]
        const rightBands = [0, 0, 0, 0]
        for (let y = 128; y < 256; y++) {
          let bandHits = 0
          const bandIndex = Math.floor((y - 128) / 32)
          for (let x = 0; x < 256; x++) {
            const i = (y * 256 + x) * 4
            const d =
              Math.abs(data[i] - baseData[i]) +
              Math.abs(data[i + 1] - baseData[i + 1]) +
              Math.abs(data[i + 2] - baseData[i + 2])
            const rel = rdata[i]
            if (rel > 64) reliefCount++
            if (d > 56) {
              painted++
              const r = data[i] / 255
              const g = data[i + 1] / 255
              const b = data[i + 2] / 255
              const c = hsl(r, g, b)
              satSum += c.s
              contrastSum += Math.min(1, d / 420)
              if (c.s > 0.12) hueSet.add(Math.floor(c.h * 12) % 12)
              bandHits++
              if (x < 128) leftBands[bandIndex]++
              else rightBands[bandIndex]++
            }
          }
          total += 256
          bands[bandIndex] += bandHits
        }
        const coverage = Math.min(1, painted / total)
        const relief = Math.min(1, reliefCount / total)
        const meanBand = (bands[0] + bands[1] + bands[2] + bands[3]) / 4
        const bandVar = bands.reduce((a, b) => a + (b - meanBand) ** 2, 0) / 4
        const vertical = meanBand < 1 ? 0 : Math.max(0, Math.min(1, 1 - Math.sqrt(bandVar) / (meanBand + 12)))
        let horizontal = 0
        let hBands = 0
        for (let b = 0; b < 4; b++) {
          const l = leftBands[b]
          const r = rightBands[b]
          if (l + r > 0) {
            horizontal += 1 - Math.abs(l - r) / (l + r)
            hBands++
          }
        }
        horizontal = hBands ? horizontal / hBands : 0
        // 均衡 = 左右对称 + 上下疏密；一条通体缠枝莲也能得到合理的均衡分
        const balance = painted ? Math.max(0, Math.min(1, horizontal * 0.65 + vertical * 0.35)) : 0
        const stampCount = commands.filter((c) => c.kind === 'stamp').length
        const kinds = Array.from(new Set(commands.filter((c) => c.kind === 'stroke').map((c) => c.brush.kind)))
        return {
          dataUrl: canvas.toDataURL('image/jpeg', 0.92),
          reliefDataUrl: reliefCanvas.toDataURL('image/jpeg', 0.86),
          strokes: strokeCount,
          coverage,
          seal: sealText,
          analysis: {
            coverage,
            strokes: strokeCount,
            stampCount,
            kinds,
            seal: !!sealText,
            relief,
            balance,
            hues: hueSet.size,
            saturation: painted ? satSum / painted : 0,
            contrast: painted ? contrastSum / painted : 0,
          },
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
    cvs.addEventListener('dblclick', onResetView)

    // 绘瓷台本身是静止的：只有转瓶时才重新渲染阴影贴图
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true

    stage.addUpdate((dt, time) => {
      if (colorDirty) {
        texture.needsUpdate = true
        colorDirty = false
      }
      if (reliefDirty) {
        reliefTex.needsUpdate = true
        reliefDirty = false
      }
      if (turningRef.current && !orbiting && !painting) targetRotY += dt * 0.22
      const rotDelta =
        Math.abs(targetRotX - pivot.rotation.x) + Math.abs(targetRotY - pivot.rotation.y)
      pivot.rotation.x += (targetRotX - pivot.rotation.x) * Math.min(1, dt * 12)
      pivot.rotation.y += (targetRotY - pivot.rotation.y) * Math.min(1, dt * 12)
      if (rotDelta > 0.002 || turningRef.current) renderer.shadowMap.needsUpdate = true
      base.visible = Math.abs(pivot.rotation.x) < 0.9
      dust.points.rotation.y = time * 0.012
      rim.intensity = rimBase * (0.92 + Math.sin(time * 1.4) * 0.05)
      camera.position.y = 0.33 + Math.sin(time * 0.3) * 0.004
      void dt
    })

    return () => {
      if (moveFrame) cancelAnimationFrame(moveFrame)
      disposeTheme()
      if ((screen as THREE.Mesh).material !== lightScreenMat) {
        lightScreenMat.dispose()
        backdropTex.dispose()
      }
      cvs.removeEventListener('pointerdown', onPointerDown)
      cvs.removeEventListener('pointermove', onPointerMove)
      cvs.removeEventListener('pointerup', onPointerUp)
      cvs.removeEventListener('pointercancel', onPointerUp)
      cvs.removeEventListener('contextmenu', onContext)
      cvs.removeEventListener('dblclick', onResetView)
      stage.dispose()
      texture.dispose()
      reliefTex.dispose()
    }
  }, [glazeId, points, height])

  return <div ref={ref} className="stage-canvas" />
}
