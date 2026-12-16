import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { clayTexture, glowTexture, wheelTexture, woodTexture } from '../three/textures.ts'
import { blankVessel, openVessel, raiseVessel, shapeVessel, smoothVessel, vesselStats } from '../game/vessel.ts'
import type { FormStats, ShellPoint } from '../game/types.ts'
import { onThemeChange } from '../three/theme.ts'

export type WheelTool = 'raise' | 'shape' | 'open' | 'smooth'

export interface WheelSnapshot {
  points: ShellPoint[]
  height: number
  stats: FormStats
}

interface Props {
  tool: WheelTool
  quality: number
  zoom: number
  initial?: { points: ShellPoint[]; height: number } | null
  onZoom: (zoom: number) => void
  onSnapshot: (s: WheelSnapshot) => void
  onApi: (api: { reset: () => void }) => void
}

export default function WheelScene({ tool, quality, zoom, initial, onZoom, onSnapshot, onApi }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const toolRef = useRef(tool)
  toolRef.current = tool
  const zoomRef = useRef(zoom)
  const sentZoomRef = useRef(zoom)
  const zoomCb = useRef(onZoom)
  zoomCb.current = onZoom
  const snapRef = useRef(onSnapshot)
  snapRef.current = onSnapshot
  const qualityRef = useRef(quality)
  qualityRef.current = quality
  const apiRef = useRef(onApi)
  apiRef.current = onApi

  // 只接受“外部”（缩放按钮 / 重置）传入的缩放；
  // 滚轮产生的父级回传值不会反向覆盖正在进行的滚轮缩放，避免来回抖动。
  useEffect(() => {
    if (Math.abs(zoom - sentZoomRef.current) > 0.0005) {
      zoomRef.current = zoom
      sentZoomRef.current = zoom
    }
  }, [zoom])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stage = createStage(el, {
      fov: 40,
      cameraPos: [0.12, 0.36, 0.9],
      lookAt: [0, 0.12, 0],
      background: '#0d0a08',
      fog: ['#0d0a08', 1.3, 3.6],
      exposure: 0.98,
    })
    const { scene, camera, renderer } = stage

    /* ---------------- 工坊 ---------------- */
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.08, 1.2),
      new THREE.MeshStandardMaterial({ map: woodTexture(12), color: '#7b5a40', roughness: 0.85 }),
    )
    table.position.y = -0.64
    table.receiveShadow = true
    scene.add(table)

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 3),
      new THREE.MeshStandardMaterial({ color: '#191310', roughness: 1 }),
    )
    wall.position.set(0, 0.7, -1.25)
    scene.add(wall)

    // 窗：暖光纸窗
    // 工坊深处的一点暖光
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,170,90,0.35)', 'rgba(255,120,40,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.5,
      }),
    )
    glow.position.set(0.55, 0.52, -1.15)
    glow.scale.set(1.3, 1.3, 1)
    scene.add(glow)
    const lamp = new THREE.PointLight('#ff9b52', 2.6, 3, 1.7)
    lamp.position.set(0.5, 0.45, -0.7)
    scene.add(lamp)

    /* ---------------- 辘轳 ---------------- */
    const woodSide = new THREE.MeshStandardMaterial({ map: woodTexture(14), color: '#6d4c33', roughness: 0.8 })
    const wheelTop = new THREE.MeshStandardMaterial({ map: wheelTexture(), color: '#8a6749', roughness: 0.82 })
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.05, 64), [
      woodSide,
      wheelTop,
      woodSide,
    ])
    wheel.position.y = -0.025
    wheel.receiveShadow = true
    wheel.castShadow = true
    scene.add(wheel)

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.12, 0.54, 24),
      new THREE.MeshStandardMaterial({ color: '#231812', roughness: 0.8 }),
    )
    pedestal.position.y = -0.32
    pedestal.castShadow = true
    scene.add(pedestal)

    // 水盆、海绵、工具
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.08, 0.055, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: '#3d4a48', roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }),
    )
    bowl.position.set(-0.42, -0.575, 0.16)
    bowl.castShadow = true
    scene.add(bowl)
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 32),
      new THREE.MeshStandardMaterial({ color: '#4b6663', roughness: 0.08, metalness: 0.25 }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.set(-0.42, -0.566, 0.16)
    scene.add(water)

    const sponge = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#b9a173', roughness: 1 }),
    )
    sponge.scale.set(1.3, 0.7, 1)
    sponge.position.set(0.38, -0.585, 0.18)
    scene.add(sponge)

    const toolHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.28, 8),
      new THREE.MeshStandardMaterial({ map: woodTexture(22), color: '#8a6a4a', roughness: 0.9 }),
    )
    toolHandle.rotation.z = Math.PI / 2.1
    toolHandle.position.set(0.34, -0.61, -0.02)
    scene.add(toolHandle)

    /* ---------------- 泥坯 ---------------- */
    let points = initial?.points ? initial.points.map((p) => ({ ...p })) : blankVessel()
    let height = initial?.height ?? 10
    const clayMat = new THREE.MeshPhysicalMaterial({
      map: clayTexture(6),
      color: '#c99a72',
      roughness: 0.58,
      clearcoat: 0.35,
      clearcoatRoughness: 0.6,
      metalness: 0,
      side: THREE.DoubleSide,
      envMapIntensity: 0.6,
    })
    // 放大时最容易闪的是旋转的辘轳木纹与泥料颗粒：提高各向异性过滤
    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy())
    for (const tex of [clayMat.map, wheelTop.map]) {
      if (tex) {
        tex.anisotropy = maxAniso
        tex.needsUpdate = true
      }
    }
    let geo = vesselGeometry(points, height, 96)
    const clay = new THREE.Mesh(geo, clayMat)
    clay.castShadow = true
    clay.receiveShadow = true
    clay.position.y = 0.002
    scene.add(clay)

    // 泥点飞溅
    const N = 48
    const pGeo = new THREE.BufferGeometry()
    const pPos = new Float32Array(N * 3)
    const pVel = new Float32Array(N * 3)
    const pLife = new Float32Array(N)
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    const splashes = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        map: glowTexture('rgba(190,150,110,0.9)', 'rgba(190,150,110,0)'),
        color: '#b98b60',
        size: 0.016,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    )
    splashes.frustumCulled = false
    scene.add(splashes)
    let splashCursor = 0

    const spawnSplash = (x: number, y: number) => {
      for (let k = 0; k < 3; k++) {
        const i = splashCursor % N
        splashCursor++
        pPos[i * 3] = x + (Math.random() - 0.5) * 0.03
        pPos[i * 3 + 1] = y + Math.random() * 0.02
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 0.06
        pVel[i * 3] = (Math.random() - 0.5) * 0.25
        pVel[i * 3 + 1] = 0.15 + Math.random() * 0.3
        pVel[i * 3 + 2] = (Math.random() - 0.5) * 0.2
        pLife[i] = 1
      }
    }

    // 高亮环
    const cursor = new THREE.Mesh(
      new THREE.RingGeometry(0.028, 0.036, 48),
      new THREE.MeshBasicMaterial({
        color: '#ffd9a0',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    cursor.rotation.x = -Math.PI / 2
    cursor.visible = false
    scene.add(cursor)

    const cursorDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.006, 16),
      new THREE.MeshBasicMaterial({ color: '#ffe2b0', transparent: true, opacity: 0.9, depthWrite: false }),
    )
    cursorDot.rotation.x = -Math.PI / 2
    cursorDot.visible = false
    scene.add(cursorDot)

    /* ---------------- 光 ---------------- */
    const ambient = new THREE.AmbientLight('#5c4a3a', 0.5)
    scene.add(ambient)
    const key = new THREE.SpotLight('#ffd3a0', 26, 4, 0.58, 0.9, 1.4)
    key.position.set(0.55, 1.25, 0.65)
    key.target.position.set(0, 0.15, 0)
    key.castShadow = true
    key.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    key.shadow.bias = -0.0008
    scene.add(key, key.target)

    const rim = new THREE.PointLight('#8fb3d9', 4.5, 2.4, 1.8)
    rim.position.set(-0.55, 0.35, -0.35)
    scene.add(rim)

    const lampGlow = new THREE.PointLight('#ff9b52', 3, 1.6, 1.6)
    lampGlow.position.set(-0.5, 0.35, -0.5)
    scene.add(lampGlow)

    const dust = dustField(50, 0.7, 0.9, '#ffd9a6', 0.005)
    scene.add(dust.points)

    // ---------- 明暗主题：拉坯工坊 ----------
    const disposeTheme = onThemeChange((theme) => {
      const light = theme === 'light'
      ;(scene.background as THREE.Color | null)?.set(light ? '#c9b99f' : '#0d0a08')
      if (scene.fog) {
        scene.fog.color.set(light ? '#c9b99f' : '#0d0a08')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 2.2 : 1.3
        fog.far = light ? 6 : 3.6
      }
      ;(table.material as THREE.MeshStandardMaterial).color.set(light ? '#c39c6f' : '#7b5a40')
      ;(wall.material as THREE.MeshStandardMaterial).color.set(light ? '#cdbda3' : '#191310')
      woodSide.color.set(light ? '#a98258' : '#6d4c33')
      wheelTop.color.set(light ? '#c5a476' : '#8a6749')
      ;(pedestal.material as THREE.MeshStandardMaterial).color.set(light ? '#ad9679' : '#231812')
      ;(bowl.material as THREE.MeshStandardMaterial).color.set(light ? '#7f918a' : '#3d4a48')
      ;(water.material as THREE.MeshStandardMaterial).color.set(light ? '#7fa6a0' : '#4b6663')
      ;(sponge.material as THREE.MeshStandardMaterial).color.set(light ? '#c9b38a' : '#b9a173')
      ;(toolHandle.material as THREE.MeshStandardMaterial).color.set(light ? '#b28c61' : '#8a6a4a')
      ;(glow.material as THREE.SpriteMaterial).opacity = light ? 0.14 : 0.5
      lamp.intensity = light ? 1.2 : 2.6
      ambient.color.set(light ? '#fff2dd' : '#5c4a3a')
      ambient.intensity = light ? 0.62 : 0.5
      key.color.set(light ? '#fff4e2' : '#ffd3a0')
      key.intensity = light ? 15 : 26
      rim.color.set(light ? '#c3ddff' : '#8fb3d9')
      rim.intensity = light ? 1.8 : 4.5
      lampGlow.color.set(light ? '#ffc58a' : '#ff9b52')
      lampGlow.intensity = light ? 0.7 : 3
      ;(dust.points.material as THREE.PointsMaterial).color.set(light ? '#ffffff' : '#ffd9a6')
      ;(dust.points.material as THREE.PointsMaterial).opacity = light ? 0.32 : 0.5
      stage.renderer.toneMappingExposure = light ? 0.9 : 0.98
    })

    /* ---------------- 交互 ---------------- */
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const hitPoint = new THREE.Vector3()
    let dragging = false
    let panning = false
    let panX = 0
    let panY = 0
    let panOriginX = 0
    let panOriginY = 0
    let panPointerX = 0
    let panPointerY = 0
    let pointerInside = false
    let dirty = true
    let zoomTimer: number | null = null
    const touchPoints = new Map<number, { x: number; y: number }>()
    let pinching = false
    let pinchStartDist = 1
    let pinchStartZoom = 1
    let touchStartPoints: ShellPoint[] = []
    let touchStartHeight = height
    let startPoints: ShellPoint[] = []
    let startHeight = height
    let startY = 0
    let startX = 0
    let startT = 0.5
    let lastSnapshot = 0
    let flexible = false

    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
    }

    const project = () => {
      ray.setFromCamera(ndc, camera)
      return ray.ray.intersectPlane(plane, hitPoint) ? hitPoint : null
    }

    const updateStats = () => vesselStats(points, height)

    const rebuild = () => {
      const next = vesselGeometry(points, height, 96)
      clay.geometry.dispose()
      clay.geometry = next
      geo = next
      dirty = false
    }

    const sync = () => {
      rebuild()
      const st = updateStats()
      snapRef.current({ points: points.map((p) => ({ ...p })), height, stats: st })
    }

    const reset = () => {
      points = blankVessel()
      height = 10
      startPoints = []
      dirty = true
      sync()
    }
    apiRef.current({ reset })

    const notifyZoomSoon = () => {
      if (zoomTimer) return
      zoomTimer = window.setTimeout(() => {
        zoomTimer = null
        sentZoomRef.current = zoomRef.current
        zoomCb.current(zoomRef.current)
      }, 80)
    }

    const beginPinch = () => {
      const pts = Array.from(touchPoints.values())
      if (pts.length < 2) return
      pinchStartDist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
      pinchStartZoom = zoomRef.current
      pinching = true
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY })
        renderer.domElement.setPointerCapture(e.pointerId)
        if (touchPoints.size === 2) beginPinch()
        if (!e.isPrimary) {
          // 第二根手指落下即进入捏合缩放，撤销第一根手指已经开始的塑形动作。
          if (dragging) {
            points = touchStartPoints.map((q) => ({ ...q }))
            height = touchStartHeight
            dirty = true
          }
          dragging = false
          return
        }
        touchStartPoints = points.map((q) => ({ ...q }))
        touchStartHeight = height
      }
      if (e.button === 2) {
        panning = true
        panOriginX = panX
        panOriginY = panY
        panPointerX = e.clientX
        panPointerY = e.clientY
        renderer.domElement.setPointerCapture(e.pointerId)
        return
      }
      if (e.button !== 0) return
      setNdc(e)
      const p = project()
      if (!p) return
      dragging = true
      startPoints = points.map((q) => ({ ...q }))
      startHeight = height
      startY = p.y
      startX = p.x
      startT = THREE.MathUtils.clamp(p.y / (height * 0.01), 0.02, 0.98)
      renderer.domElement.setPointerCapture(e.pointerId)

      const t = toolRef.current
      if (t === 'smooth') {
        points = smoothVessel(points, startT, 1)
        dirty = true
      }
      if (t === 'open' && !points.some((q) => q.ri > 0.05)) {
        points = openVessel(points, 2.2)
        dirty = true
        startPoints = points.map((q) => ({ ...q }))
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (touchPoints.has(e.pointerId)) {
        touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (!pinching && touchPoints.size >= 2) beginPinch()
        if (pinching && touchPoints.size >= 2) {
          const pts = Array.from(touchPoints.values())
          const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
          zoomRef.current = THREE.MathUtils.clamp(pinchStartZoom * (dist / pinchStartDist), 0.75, 2.4)
          notifyZoomSoon()
          return
        }
      }
      if (panning) {
        panX = THREE.MathUtils.clamp(panOriginX - (e.clientX - panPointerX) * 0.00045, -0.16, 0.16)
        panY = THREE.MathUtils.clamp(panOriginY + (e.clientY - panPointerY) * 0.00045, -0.1, 0.1)
        return
      }
      setNdc(e)
      const p = project()
      pointerInside = !!p
      if (p) {
        cursor.visible = true
        cursorDot.visible = true
        const y = THREE.MathUtils.clamp(p.y, 0, height * 0.01)
        cursor.position.set(p.x, y + 0.004, 0.004)
        cursorDot.position.set(p.x, y + 0.005, 0.004)
        cursor.scale.setScalar(toolRef.current === 'open' ? 1.2 : 1)
        const color =
          toolRef.current === 'raise'
            ? '#ffd9a0'
            : toolRef.current === 'shape'
              ? '#a8d8c0'
              : toolRef.current === 'open'
                ? '#f0b46a'
                : '#b7c8e8'
        ;(cursor.material as THREE.MeshBasicMaterial).color.set(color)
        ;(cursorDot.material as THREE.MeshBasicMaterial).color.set(color)
      } else {
        cursor.visible = false
        cursorDot.visible = false
      }

      if (!dragging || !p) return
      const t = toolRef.current
      if (t === 'raise') {
        const k = Math.max(0.6, Math.min(5.2, Math.exp(-(p.y - startY) * 4.4)))
        let target = THREE.MathUtils.clamp(startHeight * k, 6, 40)
        const allow = 0.2 + (1 - qualityRef.current) * 0.12
        const st = vesselStats(startPoints, height)
        if (st.wallMin < allow) {
          target = Math.min(target, height)
          flexible = true
        } else {
          flexible = false
        }
        points = raiseVessel(startPoints, target / startHeight)
        height = target
        dirty = true
        spawnSplash(p.x, Math.max(0, p.y))
      } else if (t === 'shape') {
        const delta = THREE.MathUtils.clamp((p.x - startX) * 90, -4.5, 4.5)
        points = shapeVessel(startPoints, startT, delta)
        dirty = true
        spawnSplash(p.x, Math.max(0, p.y))
      } else if (t === 'open') {
        const r = THREE.MathUtils.clamp(Math.abs(p.x) * 100, 1, 6.5)
        points = openVessel(startPoints, r)
        dirty = true
        spawnSplash(p.x * 0.5, height * 0.01 * 0.95)
      } else if (t === 'smooth') {
        points = smoothVessel(points, startT, 0.35)
        dirty = true
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (touchPoints.delete(e.pointerId) && touchPoints.size < 2) pinching = false
      dragging = false
      panning = false
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId)
      }
    }

    const onContext = (e: Event) => e.preventDefault()
    const onResetView = () => {
      panX = 0
      panY = 0
      if (zoomTimer) {
        window.clearTimeout(zoomTimer)
        zoomTimer = null
      }
      zoomRef.current = 1
      sentZoomRef.current = 1
      zoomCb.current(1)
    }

    const cvs = renderer.domElement
    cvs.addEventListener('pointerdown', onPointerDown)
    cvs.addEventListener('pointermove', onPointerMove)
    cvs.addEventListener('pointerup', onPointerUp)
    cvs.addEventListener('pointercancel', onPointerUp)
    cvs.addEventListener('pointerleave', () => {
      pointerInside = false
      cursor.visible = false
      cursorDot.visible = false
    })
    cvs.addEventListener('contextmenu', onContext)
    cvs.addEventListener('dblclick', onResetView)

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const next = THREE.MathUtils.clamp(zoomRef.current * (e.deltaY > 0 ? 0.92 : 1.08), 0.75, 2.4)
      zoomRef.current = next
      notifyZoomSoon()
    }
    cvs.addEventListener('wheel', onWheel, { passive: false })

    /* ---------------- 帧循环 ---------------- */
    const baseCam = camera.position.clone()
    stage.addUpdate((dt, time) => {
      wheel.rotation.y += dt * 5.2
      if (dirty) rebuild()
      if (time - lastSnapshot > 0.12) {
        lastSnapshot = time
        const st = updateStats()
        snapRef.current({ points: points.map((p) => ({ ...p })), height, stats: st })
      }
      // 泥点
      const pa = pGeo.getAttribute('position') as THREE.BufferAttribute
      let any = false
      for (let i = 0; i < N; i++) {
        if (pLife[i] > 0) {
          any = true
          pLife[i] -= dt * 0.8
          pa.setX(i, pa.getX(i) + pVel[i * 3] * dt)
          pa.setY(i, pa.getY(i) + pVel[i * 3 + 1] * dt)
          pa.setZ(i, pa.getZ(i) + pVel[i * 3 + 2] * dt)
          pVel[i * 3 + 1] -= 1.4 * dt
          if (pLife[i] <= 0) pa.setY(i, -10)
        }
      }
      if (any) pa.needsUpdate = true

      camera.position.x = 0.12 + panX
      camera.position.y = 0.36 + panY
      camera.lookAt(panX, 0.12 + panY, 0)
      const targetFov = 40 / zoomRef.current
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14)
        camera.updateProjectionMatrix()
      }
      dust.points.rotation.y = time * 0.015
      void pointerInside
      void flexible
    })

    // 初次上报
    sync()

    return () => {
      disposeTheme()
      cvs.removeEventListener('pointerdown', onPointerDown)
      cvs.removeEventListener('pointermove', onPointerMove)
      cvs.removeEventListener('pointerup', onPointerUp)
      cvs.removeEventListener('pointercancel', onPointerUp)
      cvs.removeEventListener('contextmenu', onContext)
      cvs.removeEventListener('dblclick', onResetView)
      cvs.removeEventListener('wheel', onWheel)
      if (zoomTimer) window.clearTimeout(zoomTimer)
      stage.dispose()
    }
  }, [])

  return <div ref={ref} className="stage-canvas" />
}
