import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture } from '../three/textures.ts'
import { createSealDecal } from '../three/seal.ts'
import { onThemeChange } from '../three/theme.ts'
import { glazes } from '../game/data.ts'
import type { DecorationResult, Defect, FiringResult, GlazeId, ShellPoint } from '../game/types.ts'

export interface RevealApi {
  capture: (kind?: 'photo' | 'thumb' | 'high') => string
  /** 透明底瓷器抠图，供展馆作品卡与预览使用。 */
  captureCutout: () => string
  view: (mode: 'front' | 'bottom') => void
}

interface Props {
  points: ShellPoint[]
  height: number
  glazeId: GlazeId
  firing: FiringResult
  decoration: DecorationResult
  onApi: (api: RevealApi) => void
}

function seedRand(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Vec2 = [number, number]

/** 按一条直线（nx*x + ny*y <= c）裁剪凸多边形 */
function clipHalfPlane(poly: Vec2[], nx: number, ny: number, c: number): Vec2[] {
  const out: Vec2[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const da = nx * a[0] + ny * a[1] - c
    const db = nx * b[0] + ny * b[1] - c
    const ina = da <= 1e-7
    const inb = db <= 1e-7
    if (ina) out.push(a)
    if (ina !== inb) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

function joinPolyline(ctx: CanvasRenderingContext2D, pts: Vec2[]) {
  if (!pts.length) return
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.stroke()
}

/** 在瓷面贴图上叠加窑火留下的痕迹：冰裂、惊裂、发黄、吸烟。
 *  纹样只画在器外壁（画布 y 512–1002），内壁和未施釉的圈足保持干净；
 *  冰裂用周期 Voronoi 多边形网络生成，避免随机折线的“涂鸦感”。 */
function paintDefects(ctx: CanvasRenderingContext2D, defects: Defect[], glaze: { base: string }) {
  const S = 1024
  const TOP = 512
  const BOTTOM = 1002
  const height = BOTTOM - TOP
  const has = (t: Defect['type']) => defects.find((d) => d.type === t)
  const crackle = has('crackle')
  const crack = has('crack')
  const yellow = has('yellow')
  const black = has('black')

  // 深色釉上用浅色裂纹，浅色釉上用深色裂纹
  const baseHex = parseInt(glaze.base.replace('#', ''), 16)
  const lr = ((baseHex >> 16) & 255) / 255
  const lg = ((baseHex >> 8) & 255) / 255
  const lb = (baseHex & 255) / 255
  const darkGlaze = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb < 0.4
  const crackRGB = darkGlaze ? '236,227,212' : '35,24,16'

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, TOP, S, height)
  ctx.clip()

  if (yellow) {
    const sev = yellow.severity
    const g = ctx.createLinearGradient(0, TOP, 0, BOTTOM)
    g.addColorStop(0, `rgba(206, 170, 86, ${0.08 + sev * 0.2})`)
    g.addColorStop(0.55, `rgba(196, 158, 72, ${0.11 + sev * 0.24})`)
    g.addColorStop(1, `rgba(154, 114, 45, ${0.15 + sev * 0.26})`)
    ctx.fillStyle = g
    ctx.fillRect(0, TOP, S, height)
  }
  if (black) {
    const sev = black.severity
    const r = seedRand(733)
    for (let i = 0; i < 30; i++) {
      const x = r() * S
      const y = TOP + 20 + r() * (height - 40)
      const rad = 26 + r() * 95
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
      g.addColorStop(0, `rgba(28, 20, 12, ${0.2 + sev * 0.46})`)
      g.addColorStop(0.6, `rgba(28, 20, 12, ${0.08 + sev * 0.2})`)
      g.addColorStop(1, 'rgba(28, 20, 12, 0)')
      ctx.fillStyle = g
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
  }

  if (crackle) {
    const sev = crackle.severity
    const rand = seedRand(9917)
    const count = Math.round(80 + sev * 80)
    const seeds: Vec2[] = []
    for (let i = 0; i < count; i++) {
      seeds.push([rand() * S, TOP + 12 + rand() * (height - 24)])
    }
    const lines: Array<[Vec2, Vec2]> = []
    const seen = new Set<string>()
    const addEdge = (a: Vec2, b: Vec2) => {
      // 上下边界是裁剪出来的矩形边，不是真正的裂纹
      if (Math.abs(a[1] - b[1]) < 0.2 && (Math.abs(a[1] - TOP) < 0.8 || Math.abs(a[1] - BOTTOM) < 0.8)) return
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      const p1 = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? a : b
      const p2 = p1 === a ? b : a
      for (const shift of [-S, 0, S]) {
        const x1 = p1[0] + shift
        const x2 = p2[0] + shift
        if (Math.max(x1, x2) < -2 || Math.min(x1, x2) > S + 2) continue
        const key = `${Math.round(x1 * 2)},${Math.round(p1[1] * 2)}|${Math.round(x2 * 2)},${Math.round(p2[1] * 2)}`
        if (seen.has(key)) continue
        seen.add(key)
        lines.push([[x1, p1[1]], [x2, p2[1]]])
      }
    }
    for (let i = 0; i < seeds.length; i++) {
      const a = seeds[i]
      let poly: Vec2[] = [
        [-2 * S, TOP],
        [3 * S, TOP],
        [3 * S, BOTTOM],
        [-2 * S, BOTTOM],
      ]
      for (let j = 0; j < seeds.length && poly.length; j++) {
        if (i === j) continue
        const b = seeds[j]
        for (const dx of [-S, 0, S]) {
          const bx = b[0] + dx
          // 到 a 比到 b 的（镜像）更近：2x(bx-ax)+2y(by-ay) <= bx²+by²-ax²-ay²
          const nx = 2 * (bx - a[0])
          const ny = 2 * (b[1] - a[1])
          const c = bx * bx + b[1] * b[1] - a[0] * a[0] - a[1] * a[1]
          poly = clipHalfPlane(poly, nx, ny, c)
          if (!poly.length) break
        }
      }
      for (let k = 0; k < poly.length; k++) addEdge(poly[k], poly[(k + 1) % poly.length])
    }
    // 先画一层很淡的折射晕，再画细裂纹，模拟釉面开片的厚度感
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const mainWidth = 0.75 + sev * 0.9
    const mainAlpha = darkGlaze ? 0.18 + sev * 0.3 : 0.2 + sev * 0.34
    ctx.strokeStyle = `rgba(${crackRGB}, ${mainAlpha * 0.22})`
    ctx.lineWidth = mainWidth * 3
    for (const [a, b] of lines) joinPolyline(ctx, [a, b])
    ctx.strokeStyle = `rgba(${crackRGB}, ${mainAlpha})`
    ctx.lineWidth = mainWidth
    for (const [a, b] of lines) joinPolyline(ctx, [a, b])
    // 极细的浅色高光，开片在光下会有一条细亮边
    if (!darkGlaze) {
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.08)'
      ctx.lineWidth = Math.max(0.45, mainWidth * 0.45)
      for (const [a, b] of lines) joinPolyline(ctx, [[a[0] + 0.6, a[1] + 0.5], [b[0] + 0.6, b[1] + 0.5]])
    }
  }

  if (crack) {
    const sev = crack.severity
    const rand = seedRand(1427)
    const count = 2 + Math.round(sev * 3)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const drawFissure = (pts: Vec2[], width: number, alpha: number) => {
      ctx.strokeStyle = `rgba(${crackRGB}, ${alpha})`
      ctx.lineWidth = width
      joinPolyline(ctx, pts)
    }
    for (let i = 0; i < count; i++) {
      let x = 90 + rand() * (S - 180)
      let y = TOP + rand() * 18
      let angle = Math.PI / 2 + (rand() - 0.5) * 0.4
      const travel = height * (0.32 + rand() * 0.32 + sev * 0.12)
      let travelled = 0
      const pts: Vec2[] = [[x, y]]
      while (travelled < travel && y < BOTTOM - 12) {
        const step = 14 + rand() * 26
        angle += (rand() - 0.5) * 0.36
        x += Math.cos(angle) * step
        y += Math.abs(Math.sin(angle)) * step
        pts.push([x, y])
        travelled += step
      }
      drawFissure(pts, 1.5 + sev * 2.1, 0.42 + sev * 0.3)
      // 主裂上带一两条短分支
      for (let b = 0; b < 1 + Math.round(sev); b++) {
        const at = pts[Math.min(pts.length - 1, 1 + Math.floor(rand() * (pts.length - 2))) ]
        if (!at) continue
        let bx = at[0]
        let by = at[1]
        let ba = Math.PI / 2 + (rand() < 0.5 ? -0.75 : 0.75) + (rand() - 0.5) * 0.2
        const bp: Vec2[] = [[bx, by]]
        for (let k = 0; k < 4 + Math.floor(rand() * 3); k++) {
          const step = 10 + rand() * 18
          ba += (rand() - 0.5) * 0.3
          bx += Math.cos(ba) * step
          by += Math.abs(Math.sin(ba)) * step
          bp.push([bx, by])
        }
        drawFissure(bp, 0.7 + sev * 0.9, 0.3 + sev * 0.2)
      }
    }
  }

  ctx.restore()
}

export default function RevealScene({ points, height, glazeId, firing, decoration, onApi }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const apiRef = useRef(onApi)
  apiRef.current = onApi

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const glaze = glazes[glazeId]
    const stage = createStage(el, {
      fov: 34,
      cameraPos: [0, 0.32, 1.16],
      lookAt: [0, 0.19, 0],
      background: '#070605',
      fog: ['#070605', 2, 7],
      exposure: 0.95,
      zoomable: true,
    })
    const { scene, camera, renderer } = stage

    // iPhone 竖屏下把镜头中心稍微压低，让器物上移，给底部的小分数条让位。
    const applyPhoneFraming = () => {
      const phone = window.innerWidth <= 600
      camera.lookAt(0, phone ? 0.15 : 0.19, 0)
      // 矮屏（Safari 地址栏、小尺寸 iPhone）自动退远一点，给底部评分条留出完整器身。
      const safeBottom =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) || 0
      const usableHeight = Math.max(1, el.clientHeight - (phone ? safeBottom : 0))
      camera.zoom = phone ? THREE.MathUtils.clamp(usableHeight / 840, 0.76, 1) : 1
      camera.updateProjectionMatrix()
    }
    applyPhoneFraming()
    window.addEventListener('resize', applyPhoneFraming)
    const frameObserver = new ResizeObserver(applyPhoneFraming)
    frameObserver.observe(el)

    /* ---------------- 展厅 ---------------- */
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 64),
      new THREE.MeshStandardMaterial({ color: '#0f0c09', roughness: 0.84, metalness: 0.02 }),
    )
    floor.position.y = -0.002
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 3.4),
      new THREE.MeshStandardMaterial({ color: '#120e0b', roughness: 1 }),
    )
    wall.position.set(0, 1.2, -1.7)
    scene.add(wall)

    // 不再使用展示台与底座：器物直接安放在暗色地面上，避免抢走瓷器的视线。
    const centerY = height * 0.005
    const pivot = new THREE.Group()
    pivot.position.y = centerY
    scene.add(pivot)

    const defects = firing.defects ?? []
    const explode = defects.some((d) => d.type === 'explode')
    const sag = Math.max(0, ...defects.filter((d) => d.type === 'sag').map((d) => d.severity))

    /* ---------------- 窑变后的器形 ---------------- */
    let shape = points.map((p) => ({ ...p }))
    let shapeHeight = height
    if (sag > 0.01) {
      shapeHeight = height * (1 - 0.26 * sag)
      shape = points.map((p) => {
        const bulge = 1 + 0.18 * sag * Math.sin(Math.PI * p.t) + 0.08 * sag * (1 - p.t)
        return { t: p.t, ro: p.ro * bulge, ri: p.ri > 0 ? p.ri * bulge : 0 }
      })
    }
    pivot.position.y = shapeHeight * 0.005
    const geo = vesselGeometry(shape, shapeHeight, 160)

    const finalCanvas = document.createElement('canvas')
    finalCanvas.width = 1024
    finalCanvas.height = 1024
    const finalCtx = finalCanvas.getContext('2d')!
    const finalTex = new THREE.CanvasTexture(finalCanvas)
    finalTex.colorSpace = THREE.SRGBColorSpace
    finalTex.anisotropy = 8
    let texReady = false

    const mat = new THREE.MeshPhysicalMaterial({
      map: finalTex,
      color: firing.tint,
      roughness: firing.roughness,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
      envMapIntensity: 0.8,
      transparent: true,
      opacity: 0,
    })
    const vessel = new THREE.Mesh(geo, mat)
    vessel.position.y = -shapeHeight * 0.005
    vessel.castShadow = true
    vessel.receiveShadow = true
    pivot.add(vessel)

    // 底部印章
    let sealMesh: THREE.Mesh | null = null
    if (decoration.seal) {
      const foot = Math.max(0.025, points[0].ro * 0.01 * 0.62)
      sealMesh = createSealDecal(decoration.seal, foot)
      sealMesh.position.y = -shapeHeight * 0.005 - 0.0012
      pivot.add(sealMesh)
    }

    // 窑变贴图：在用户画的瓷面上叠加缺陷
    const img = new Image()
    img.onload = () => {
      finalCtx.drawImage(img, 0, 0, 1024, 1024)
      paintDefects(finalCtx, defects, glaze)
      finalTex.needsUpdate = true
      texReady = true
    }
    img.src = decoration.dataUrl

    // 釉下浮雕
    if (decoration.reliefDataUrl) {
      new THREE.TextureLoader().load(decoration.reliefDataUrl, (t) => {
        t.anisotropy = 4
        mat.bumpMap = t
        mat.bumpScale = 0.03
        mat.needsUpdate = true
      })
    }

    /* ---------------- 炸裂：碎瓷片 ---------------- */
    if (explode) {
      vessel.visible = false
      if (sealMesh) sealMesh.visible = false
      const rand = seedRand(4242)
      const shardMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(glaze.base).lerp(new THREE.Color('#d8cbb5'), 0.35),
        roughness: 0.55,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
      for (let i = 0; i < 22; i++) {
        const radius = 0.02 + rand() * 0.05
        const h = 0.03 + rand() * 0.09
        const g = new THREE.ConeGeometry(radius, h, 4 + Math.floor(rand() * 3), 1, true, rand() * 6, 1.2 + rand())
        const shard = new THREE.Mesh(g, shardMat)
        const a = rand() * Math.PI * 2
        const r = 0.04 + rand() * 0.18
        shard.position.set(Math.cos(a) * r, 0.02 + rand() * 0.05, Math.sin(a) * r)
        shard.rotation.set(rand() * 3, rand() * 3, rand() * 3)
        shard.castShadow = true
        scene.add(shard)
      }
      // 一点碎屑
      const dust = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          'position',
          new THREE.BufferAttribute(
            new Float32Array(Array.from({ length: 180 }, (_, i) => (Math.random() - 0.5) * 0.5)).map((v, i) =>
              i % 3 === 1 ? 0.012 + Math.random() * 0.02 : v,
            ),
            3,
          ),
        ),
        new THREE.PointsMaterial({ color: '#e6dcc8', size: 0.008, transparent: true, opacity: 0.8 }),
      )
      scene.add(dust)
    }

    /* ---------------- 光 ---------------- */
    const ambient = new THREE.AmbientLight('#4a3f34', 0.3)
    scene.add(ambient)
    const spot = new THREE.SpotLight('#ffe2b4', 0, 6, 0.36, 0.85, 1.3)
    spot.position.set(0.15, 1.9, 1.1)
    spot.target.position.set(0, 0.16, 0)
    spot.castShadow = true
    spot.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    spot.shadow.bias = -0.0006
    scene.add(spot, spot.target)
    const kick = new THREE.PointLight('#7f9ccf', 4, 3, 1.8)
    kick.position.set(-0.75, 0.45, -0.45)
    scene.add(kick)
    const warm = new THREE.PointLight('#ffb060', 3, 3, 1.8)
    warm.position.set(0.7, 0.2, 0.6)
    scene.add(warm)
    const dust = dustField(80, 0.45, 1.0, '#ffe0b0', 0.0045)
    scene.add(dust.points)

    // ---------- 明暗主题：开窑展厅 ----------
    let spotBase = 44
    const disposeTheme = onThemeChange((theme) => {
      const light = theme === 'light'
      ;(scene.background as THREE.Color | null)?.set(light ? '#cbbca4' : '#070605')
      if (scene.fog) {
        scene.fog.color.set(light ? '#cbbca4' : '#070605')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 4 : 2
        fog.far = light ? 13 : 7
      }
      ;(floor.material as THREE.MeshStandardMaterial).color.set(light ? '#b29e84' : '#0f0c09')
      ;(wall.material as THREE.MeshStandardMaterial).color.set(light ? '#d6c8b1' : '#120e0b')
      ambient.color.set(light ? '#fff1dc' : '#4a3f34')
      ambient.intensity = light ? 0.45 : 0.3
      spot.color.set(light ? '#fff6e8' : '#ffe2b4')
      spotBase = light ? 40 : 44
      kick.color.set(light ? '#d5e9ff' : '#7f9ccf')
      kick.intensity = light ? 2.2 : 4
      warm.color.set(light ? '#ffe0b0' : '#ffb060')
      warm.intensity = light ? 2 : 3
      ;(dust.points.material as THREE.PointsMaterial).color.set(light ? '#ffffff' : '#ffe0b0')
      ;(dust.points.material as THREE.PointsMaterial).opacity = light ? 0.35 : 0.5
      stage.renderer.toneMappingExposure = light ? 0.92 : 0.95
    })

    /* ---------------- 全角度预览 ---------------- */
    let targetRotX = 0
    let targetRotY = 0
    let dragging = false
    let lastX = 0
    let lastY = 0
    const cvs = stage.renderer.domElement
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (!e.isPrimary) {
        dragging = false
        return
      }
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
      cvs.setPointerCapture(e.pointerId)
      cvs.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      targetRotY += (e.clientX - lastX) * 0.012
      targetRotX = THREE.MathUtils.clamp(targetRotX + (e.clientY - lastY) * 0.01, -Math.PI + 0.06, Math.PI - 0.06)
      lastX = e.clientX
      lastY = e.clientY
    }
    const onUp = (e: PointerEvent) => {
      dragging = false
      cvs.style.cursor = 'grab'
      if (cvs.hasPointerCapture(e.pointerId)) cvs.releasePointerCapture(e.pointerId)
    }
    const onDbl = () => {
      targetRotX = 0
      targetRotY = 0
    }
    cvs.addEventListener('pointerdown', onDown)
    cvs.addEventListener('pointermove', onMove)
    cvs.addEventListener('pointerup', onUp)
    cvs.addEventListener('pointercancel', onUp)
    cvs.addEventListener('dblclick', onDbl)
    cvs.style.cursor = 'grab'

    /* ---------------- 开窑动画 ---------------- */
    let t = 0
    const baseFov = camera.fov
    stage.addUpdate((dt, time) => {
      t = Math.min(1, t + dt / 2.6)
      const ease = 1 - Math.pow(1 - t, 3)
      mat.opacity = Math.min(1, t * 1.8)
      spot.intensity = spotBase * ease
      if (!dragging) targetRotY += dt * 0.12
      pivot.rotation.x += (targetRotX - pivot.rotation.x) * Math.min(1, dt * 9)
      pivot.rotation.y += (targetRotY - pivot.rotation.y) * Math.min(1, dt * 9)
      if (sag > 0.01) pivot.rotation.z = 0.09 * sag
      camera.position.y = 0.32 + Math.sin(time * 0.2) * 0.004
      dust.points.rotation.y = time * 0.02
      const dp = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < dp.count; i++) dp.setY(i, dp.getY(i) + dt * 0.006)
      dp.needsUpdate = true
      void baseFov
    })

    const capture = (kind: 'photo' | 'thumb' | 'high' = 'photo') => {
      const prevOpacity = mat.opacity
      const prevFov = camera.fov
      const prevZoom = camera.zoom
      mat.opacity = 1
      camera.fov = 34
      camera.zoom = 1
      camera.updateProjectionMatrix()
      const sizes: Record<string, [number, number]> = {
        photo: [1100, 825],
        thumb: [900, 675],
        high: [1600, 1200],
      }
      const [w, h] = sizes[kind]
      const url = stage.capture(w, h, kind === 'high' ? 0.96 : 0.93)
      mat.opacity = prevOpacity
      camera.fov = prevFov
      camera.zoom = prevZoom
      camera.updateProjectionMatrix()
      return url
    }

    const captureCutout = () => {
      const prevOpacity = mat.opacity
      const prevFov = camera.fov
      const prevZoom = camera.zoom
      const prevAspect = camera.aspect
      const prevPos = camera.position.clone()
      const prevQuat = camera.quaternion.clone()
      const prevBackground = scene.background
      const prevFog = scene.fog
      const prevFloor = floor.visible
      const prevWall = wall.visible
      const prevDust = dust.points.visible
      const prevRot = pivot.rotation.clone()
      const prevTarget = renderer.getRenderTarget()
      const prevClear = renderer.getClearColor(new THREE.Color())
      const prevClearAlpha = renderer.getClearAlpha()
      const S = 900
      let out = ''

      try {
        mat.opacity = 1
        floor.visible = false
        wall.visible = false
        dust.points.visible = false
        scene.background = null
        scene.fog = null
        pivot.rotation.set(0, 0, 0)
        camera.position.copy(prevPos)
        camera.fov = 34
        camera.zoom = 1
        camera.aspect = 1
        camera.lookAt(0, 0.19, 0)
        camera.updateProjectionMatrix()

        const rt = new THREE.WebGLRenderTarget(S, S, {
          format: THREE.RGBAFormat,
          type: THREE.UnsignedByteType,
          depthBuffer: true,
          stencilBuffer: false,
        })
        renderer.setRenderTarget(rt)
        renderer.setClearColor(0x000000, 0)
        renderer.clear()
        renderer.render(scene, camera)

        const pixels = new Uint8Array(S * S * 4)
        renderer.readRenderTargetPixels(rt, 0, 0, S, S, pixels)
        let minX = S
        let minY = S
        let maxX = -1
        let maxY = -1
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            if (pixels[(y * S + x) * 4 + 3] > 8) {
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
            }
          }
        }

        if (maxX >= minX && maxY >= minY) {
          const source = document.createElement('canvas')
          source.width = S
          source.height = S
          const sourceCtx = source.getContext('2d')!
          const image = sourceCtx.createImageData(S, S)
          for (let y = 0; y < S; y++) {
            const src = (S - 1 - y) * S * 4
            image.data.set(pixels.subarray(src, src + S * 4), y * S * 4)
          }
          sourceCtx.putImageData(image, 0, 0)

          const bw = maxX - minX + 1
          const bh = maxY - minY + 1
          const target = 720
          const pad = Math.round(target * 0.06)
          const scale = Math.min((target - pad * 2) / bw, (target - pad * 2) / bh)
          const dw = Math.max(1, Math.round(bw * scale))
          const dh = Math.max(1, Math.round(bh * scale))
          const outCanvas = document.createElement('canvas')
          outCanvas.width = target
          outCanvas.height = target
          const outCtx = outCanvas.getContext('2d')!
          outCtx.imageSmoothingEnabled = true
          outCtx.imageSmoothingQuality = 'high'
          // readRenderTargetPixels 是 bottom-up；翻转后的裁剪起点也要翻转 Y。
          const cropTop = S - 1 - maxY
          outCtx.drawImage(source, minX, cropTop, bw, bh, Math.round((target - dw) / 2), Math.round((target - dh) / 2), dw, dh)
          out = outCanvas.toDataURL('image/webp', 0.92)
        }
        rt.dispose()
      } finally {
        renderer.setRenderTarget(prevTarget ?? null)
        renderer.setClearColor(prevClear, prevClearAlpha)
        floor.visible = prevFloor
        wall.visible = prevWall
        dust.points.visible = prevDust
        scene.background = prevBackground
        scene.fog = prevFog
        mat.opacity = prevOpacity
        pivot.rotation.copy(prevRot)
        camera.position.copy(prevPos)
        camera.fov = prevFov
        camera.zoom = prevZoom
        camera.aspect = prevAspect
        camera.quaternion.copy(prevQuat)
        camera.updateProjectionMatrix()
      }
      return out
    }

    const api: RevealApi = {
      capture,
      captureCutout,
      view: (mode) => {
        if (mode === 'bottom') {
          targetRotX = -1.35
          targetRotY = 0
        } else {
          targetRotX = 0
          targetRotY = 0
        }
      },
    }
    apiRef.current(api)

    return () => {
      window.removeEventListener('resize', applyPhoneFraming)
      frameObserver.disconnect()
      disposeTheme()
      cvs.removeEventListener('pointerdown', onDown)
      cvs.removeEventListener('pointermove', onMove)
      cvs.removeEventListener('pointerup', onUp)
      cvs.removeEventListener('pointercancel', onUp)
      cvs.removeEventListener('dblclick', onDbl)
      stage.dispose()
      finalTex.dispose()
      void texReady
    }
  }, [glazeId, firing, decoration, points, height])

  return <div ref={ref} className="stage-canvas" />
}
