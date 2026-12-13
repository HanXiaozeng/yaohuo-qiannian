import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { ShellPoint } from '../game/types.ts'

export interface StageHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  container: HTMLElement
  width: number
  height: number
  addUpdate: (fn: (dt: number, time: number) => void) => void
  dispose: () => void
}

export interface StageOptions {
  fov?: number
  cameraPos?: [number, number, number]
  lookAt?: [number, number, number]
  background?: string
  fog?: [string, number, number]
  exposure?: number
  toneMapping?: THREE.ToneMapping
  zoomable?: boolean
  near?: number
  far?: number
  alpha?: boolean
}

export function createStage(container: HTMLElement, opts: StageOptions = {}): StageHandle {
  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: opts.alpha ?? false,
    stencil: false,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = opts.toneMapping ?? THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = opts.exposure ?? 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  renderer.domElement.style.touchAction = 'none'
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  if (!opts.alpha || opts.background) scene.background = new THREE.Color(opts.background ?? '#0b0908')
  if (opts.fog) scene.fog = new THREE.Fog(opts.fog[0], opts.fog[1], opts.fog[2])

  const camera = new THREE.PerspectiveCamera(opts.fov ?? 38, width / height, opts.near ?? 0.02, opts.far ?? 60)
  camera.position.set(...(opts.cameraPos ?? [0, 0.35, 1.1]))
  camera.lookAt(new THREE.Vector3(...(opts.lookAt ?? [0, 0.2, 0])))

  // 室内环境反射，让瓷釉有东西可映
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomScene = new RoomEnvironment()
  const envRT = pmrem.fromScene(roomScene, 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.55
  roomScene.dispose()
  pmrem.dispose()

  const updates: Array<(dt: number, time: number) => void> = []
  const clock = new THREE.Clock()
  let raf = 0
  let alive = true
  const time0 = performance.now()

  const baseFov = camera.fov
  let targetFov = baseFov
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    targetFov = THREE.MathUtils.clamp(targetFov * (e.deltaY > 0 ? 1.05 : 0.95), baseFov * 0.62, baseFov * 1.55)
  }
  const onDoubleClick = () => {
    targetFov = baseFov
  }
  if (opts.zoomable) {
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false })
    renderer.domElement.addEventListener('dblclick', onDoubleClick)
  }

  const loop = () => {
    if (!alive) return
    const dt = Math.min(0.05, clock.getDelta())
    const time = (performance.now() - time0) / 1000
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 9)
      camera.updateProjectionMatrix()
    }
    for (const fn of updates) fn(dt, time)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  const ro = new ResizeObserver(() => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })
  ro.observe(container)

  const handle: StageHandle = {
    scene,
    camera,
    renderer,
    container,
    width,
    height,
    addUpdate(fn) {
      updates.push(fn)
    },
    dispose() {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('wheel', onWheel)
      renderer.domElement.removeEventListener('dblclick', onDoubleClick)
      disposeScene(scene)
      envRT.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement)
    },
  }
  return handle
}

export function disposeScene(scene: THREE.Scene) {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const mat = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material
    if (!mat) return
    const mats = Array.isArray(mat) ? mat : [mat]
    for (const m of mats) {
      const anyMat = m as THREE.MeshStandardMaterial
      for (const key of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'emissiveMap', 'alphaMap'] as const) {
        const tex = anyMat[key]
        if (tex && (tex as THREE.Texture).isTexture) (tex as THREE.Texture).dispose()
      }
      m.dispose()
    }
  })
  scene.clear()
}

/** 由剖面生成世界坐标（米）的旋转体几何。1 厘米 = 0.01 米 */
export function vesselGeometry(points: ShellPoint[], heightCm: number, segments = 96): THREE.LatheGeometry {
  const s = 0.01
  const path: THREE.Vector2[] = [new THREE.Vector2(0, 0)]
  const outerCount = points.length
  for (const p of points) path.push(new THREE.Vector2(p.ro * s, p.t * heightCm * s))
  const hollow = points.some((p) => p.ri > 0.02)
  if (hollow) {
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i]
      if (p.ri > 0.02) path.push(new THREE.Vector2(p.ri * s, p.t * heightCm * s))
    }
    const last = path[path.length - 1]
    path.push(new THREE.Vector2(0, last.y))
  } else {
    path.push(new THREE.Vector2(0, heightCm * s))
  }
  const geo = new THREE.LatheGeometry(path, segments)
  geo.computeVertexNormals()
  // 记录外壁占用的 UV 高度比例，供绘瓷时定位
  geo.userData.outerRows = outerCount
  geo.userData.pathRows = path.length
  return geo
}

/** 生成一条从底部到口沿的外壁轮廓线（用于 HUD 剪影） */
export function silhouette(points: ShellPoint[], heightCm: number, width: number, height: number) {
  const maxR = Math.max(...points.map((p) => p.ro))
  const pts = points.map((p) => {
    const x = width / 2 + (p.ro / maxR) * (width * 0.42)
    const y = height - 8 - p.t * (height - 18)
    return [x, y] as const
  })
  return { pts, maxR, scaleCm: maxR }
}

/** 尘埃粒子 */
export function dustField(count: number, radius: number, height: number, color: string, size = 0.012) {
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(count * 3)
  const phase = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = Math.sqrt(Math.random()) * radius
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = Math.random() * height
    pos[i * 3 + 2] = Math.sin(a) * r
    phase[i] = Math.random() * Math.PI * 2
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false
  return { points: pts, positions: pos, phase }
}
