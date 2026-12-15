import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture } from '../three/textures.ts'
import { createSealDecal } from '../three/seal.ts'
import { glazes } from '../game/data.ts'
import type { DecorationResult, Defect, FiringResult, GlazeId, ShellPoint } from '../game/types.ts'

export interface RevealApi {
  capture: (kind?: 'photo' | 'thumb' | 'high') => string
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

/** 在瓷面贴图上叠加窑火留下的痕迹：冰裂、惊裂、发黄、吸烟 */
function paintDefects(ctx: CanvasRenderingContext2D, defects: Defect[]) {
  const S = 1024
  const rand = seedRand(9917)
  const has = (t: Defect['type']) => defects.find((d) => d.type === t)
  const crackle = has('crackle')
  const crack = has('crack')
  const yellow = has('yellow')
  const black = has('black')

  if (yellow) {
    const sev = yellow.severity
    const g = ctx.createLinearGradient(0, S * 0.45, 0, S)
    g.addColorStop(0, `rgba(206, 170, 86, ${0.1 + sev * 0.22})`)
    g.addColorStop(1, `rgba(168, 128, 52, ${0.16 + sev * 0.28})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
  }
  if (black) {
    const sev = black.severity
    const r = seedRand(733)
    for (let i = 0; i < 34; i++) {
      const x = r() * S
      const y = S * 0.5 + r() * S * 0.5
      const rad = 30 + r() * 110
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
      g.addColorStop(0, `rgba(28, 20, 12, ${0.22 + sev * 0.5})`)
      g.addColorStop(1, 'rgba(28, 20, 12, 0)')
      ctx.fillStyle = g
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
  }
  const line = (alpha: number, width: number, count: number, jag: number, yMin: number) => {
    ctx.lineCap = 'round'
    for (let i = 0; i < count; i++) {
      let x = rand() * S
      let y = yMin + rand() * (S - yMin)
      ctx.beginPath()
      ctx.moveTo(x, y)
      const steps = 4 + Math.floor(rand() * 6)
      for (let k = 0; k < steps; k++) {
        x += (rand() - 0.5) * jag
        y += (rand() - 0.5) * jag
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = `rgba(34, 26, 18, ${alpha})`
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  if (crackle) {
    const sev = crackle.severity
    line(0.18 + sev * 0.28, 1, 70, 42, S * 0.46)
    line(0.1 + sev * 0.18, 0.8, 60, 30, S * 0.46)
    // 细密冰裂的浅色边缘
    line(0.12, 1.2, 30, 60, S * 0.5)
  }
  if (crack) {
    const sev = crack.severity
    line(0.35 + sev * 0.4, 2.2, 22, 130, S * 0.46)
    // 裂纹从口沿向下
    for (let i = 0; i < 4; i++) {
      let x = 100 + rand() * (S - 200)
      let y = S * 0.5
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 9; k++) {
        x += (rand() - 0.5) * 70
        y += 40 + rand() * 30
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = `rgba(20, 14, 10, ${0.4 + sev * 0.4})`
      ctx.lineWidth = 2.4
      ctx.stroke()
    }
  }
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
    const { scene, camera } = stage

    /* ---------------- 展厅 ---------------- */
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 64),
      new THREE.MeshStandardMaterial({ color: '#14100d', roughness: 0.55, metalness: 0.1 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 3.4),
      new THREE.MeshStandardMaterial({ color: '#120e0b', roughness: 1 }),
    )
    wall.position.set(0, 1.2, -1.7)
    scene.add(wall)

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.5, 48),
      new THREE.MeshStandardMaterial({ color: '#1c1712', roughness: 0.72 }),
    )
    pedestal.position.y = -0.25
    pedestal.receiveShadow = true
    pedestal.castShadow = true
    scene.add(pedestal)

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 0.018, 40),
      new THREE.MeshStandardMaterial({ color: '#231810', roughness: 0.55 }),
    )
    stand.position.y = 0.003
    scene.add(stand)

    const centerY = 0.012 + height * 0.005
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
    pivot.position.y = 0.012 + shapeHeight * 0.005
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
      paintDefects(finalCtx, defects)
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
      stand.visible = false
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
    scene.add(new THREE.AmbientLight('#4a3f34', 0.3))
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

    /* ---------------- 全角度预览 ---------------- */
    let targetRotX = 0
    let targetRotY = 0
    let dragging = false
    let lastX = 0
    let lastY = 0
    const cvs = stage.renderer.domElement
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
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
      spot.intensity = 44 * ease
      if (!dragging) targetRotY += dt * 0.12
      pivot.rotation.x += (targetRotX - pivot.rotation.x) * Math.min(1, dt * 9)
      pivot.rotation.y += (targetRotY - pivot.rotation.y) * Math.min(1, dt * 9)
      stand.visible = !explode && Math.abs(pivot.rotation.x) < 0.9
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
      mat.opacity = 1
      camera.fov = 34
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
      camera.updateProjectionMatrix()
      return url
    }

    const api: RevealApi = {
      capture,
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
