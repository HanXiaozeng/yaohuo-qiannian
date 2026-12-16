import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import type { Quality, ShellPoint } from '../game/types.ts'

export function getQuality(): Quality {
  try {
    const q = localStorage.getItem('yaohuo.quality')
    if (q === 'high' || q === 'balanced' || q === 'performance') return q
  } catch {
    /* ignore */
  }
  return 'balanced'
}

const QUALITY = {
  high: { ratio: 2.5, shadows: 2048, bloom: 0.12, msaa: 4 },
  balanced: { ratio: 1.75, shadows: 1024, bloom: 0.08, msaa: 2 },
  performance: { ratio: 1, shadows: 512, bloom: 0, msaa: 0 },
} as const

export interface StageHandle {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  container: HTMLElement
  width: number
  height: number
  quality: Quality
  shadowSize: number
  composer: EffectComposer | null
  addUpdate: (fn: (dt: number, time: number) => void) => void
  /** 以任意分辨率渲染一张 JPEG（用于清晰的花瓶照片） */
  capture: (width: number, height: number, quality?: number) => string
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
  quality?: Quality
  post?: boolean
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    contrast: { value: 1.06 },
    saturation: { value: 1.07 },
    vignette: { value: 0.22 },
    texelSize: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    sharpness: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float contrast;
    uniform float saturation;
    uniform float vignette;
    uniform vec2 texelSize;
    uniform float sharpness;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // 参考 Photon 的 CAS 思路：只锐化局部对比不强的边缘，避免明显白边
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texelSize.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texelSize.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.0)).rgb;
      vec3 blur = (n + s + e + w) * 0.25;
      float local = max(max(abs(c.r - blur.r), abs(c.g - blur.g)), abs(c.b - blur.b));
      vec3 col = c.rgb + (c.rgb - blur) * sharpness * (1.0 - smoothstep(0.28, 0.85, local));
      col = (col - 0.5) * contrast + 0.5;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      float d = length(vUv - 0.5);
      col *= mix(1.0, smoothstep(0.85, 0.28, d), vignette);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }
  `,
}

export function createStage(container: HTMLElement, opts: StageOptions = {}): StageHandle {
  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)
  let currentQuality: Quality = opts.quality ?? getQuality()
  const q = QUALITY[currentQuality]

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: opts.alpha ?? false,
    stencil: false,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.ratio))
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
  scene.environmentIntensity = currentQuality === 'high' ? 0.7 : 0.55
  roomScene.dispose()
  pmrem.dispose()

  /* ---------------- 后期：泛光 / 色彩（可运行时切画质） ---------------- */
  let composer: EffectComposer | null = null
  let gradePass: ShaderPass | null = null

  const makeComposer = () => {
    if (opts.post === false || opts.alpha || currentQuality === 'performance') return null
    const qq = QUALITY[currentQuality]
    const pr = renderer.getPixelRatio()
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    const rt = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr), {
      type: THREE.HalfFloatType,
      samples: qq.msaa,
    })
    const c = new EffectComposer(renderer, rt)
    c.setPixelRatio(pr)
    c.addPass(new RenderPass(scene, camera))
    if (qq.bloom > 0) {
      c.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), qq.bloom, 0.45, 1.04))
    }
    c.addPass(new OutputPass())
    gradePass = new ShaderPass(GradeShader)
    gradePass.uniforms.texelSize.value.set(1 / (w * pr), 1 / (h * pr))
    c.addPass(gradePass)
    c.setSize(w, h)
    return c
  }
  composer = makeComposer()

  const updates: Array<(dt: number, time: number) => void> = []
  const clock = new THREE.Clock()
  let raf = 0
  let alive = true
  const time0 = performance.now()

  const baseFov = camera.fov
  const baseAspect = width / height
  let targetFov = baseFov
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    targetFov = THREE.MathUtils.clamp(targetFov * (e.deltaY > 0 ? 1.05 : 0.95), baseFov * 0.62, baseFov * 1.55)
  }
  const onDoubleClick = () => {
    targetFov = baseFov
  }
  // 触屏双指捏合缩放。Pointer Events 会同时收到两根手指，
  // 这里只负责相机 FOV；具体场景在第二根手指落下时结束自身的一指手势。
  const pinchPoints = new Map<number, { x: number; y: number }>()
  let pinchDistance = 0
  let pinchFov = targetFov
  let pinching = false
  const startPinch = () => {
    const pts = [...pinchPoints.values()]
    if (pts.length < 2) return
    pinchDistance = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
    pinchFov = targetFov
    pinching = true
  }
  const onPinchDown = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return
    pinchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY })
    renderer.domElement.setPointerCapture(e.pointerId)
    if (pinchPoints.size === 2) startPinch()
  }
  const onPinchMove = (e: PointerEvent) => {
    if (!pinchPoints.has(e.pointerId)) return
    pinchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!pinching || pinchPoints.size < 2) return
    const pts = [...pinchPoints.values()]
    const distance = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y))
    targetFov = THREE.MathUtils.clamp(pinchFov / (distance / pinchDistance), baseFov * 0.62, baseFov * 1.55)
  }
  const onPinchUp = (e: PointerEvent) => {
    pinchPoints.delete(e.pointerId)
    if (pinchPoints.size < 2) pinching = false
  }
  if (opts.zoomable) {
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false })
    renderer.domElement.addEventListener('dblclick', onDoubleClick)
    renderer.domElement.addEventListener('pointerdown', onPinchDown)
    window.addEventListener('pointermove', onPinchMove)
    window.addEventListener('pointerup', onPinchUp)
    window.addEventListener('pointercancel', onPinchUp)
  }

  const renderNow = () => {
    if (composer) composer.render()
    else renderer.render(scene, camera)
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
    renderNow()
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  const ro = new ResizeObserver(() => {
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    renderer.setSize(w, h)
    if (composer) {
      const pr = renderer.getPixelRatio()
      composer.setPixelRatio(pr)
      composer.setSize(w, h)
      if (gradePass) gradePass.uniforms.texelSize.value.set(1 / (w * pr), 1 / (h * pr))
    }
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })
  ro.observe(container)

  const capture = (outW: number, outH: number, jpegQuality = 0.94) => {
    const prevRatio = renderer.getPixelRatio()
    const prevSize = renderer.getSize(new THREE.Vector2())
    const prevAspect = camera.aspect
    const prevTexel = gradePass ? gradePass.uniforms.texelSize.value.clone() : null
    try {
      renderer.setPixelRatio(1)
      renderer.setSize(outW, outH, false)
      if (composer) {
        composer.setPixelRatio(1)
        composer.setSize(outW, outH)
      }
      if (gradePass) gradePass.uniforms.texelSize.value.set(1 / outW, 1 / outH)
      camera.aspect = outW / outH
      camera.updateProjectionMatrix()
      renderNow()
      const out = document.createElement('canvas')
      out.width = outW
      out.height = outH
      const ctx = out.getContext('2d')!
      ctx.drawImage(renderer.domElement, 0, 0, outW, outH)
      return out.toDataURL('image/jpeg', jpegQuality)
    } finally {
      renderer.setPixelRatio(prevRatio)
      renderer.setSize(prevSize.x, prevSize.y, false)
      if (composer) {
        composer.setPixelRatio(prevRatio)
        composer.setSize(prevSize.x, prevSize.y)
      }
      camera.aspect = prevAspect || baseAspect
      camera.updateProjectionMatrix()
      if (gradePass && prevTexel) gradePass.uniforms.texelSize.value.copy(prevTexel)
    }
  }

  const handle: StageHandle = {
    scene,
    camera,
    renderer,
    container,
    width,
    height,
    quality: currentQuality,
    shadowSize: q.shadows,
    composer,
    addUpdate(fn) {
      updates.push(fn)
    },
    capture,
    dispose() {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('wheel', onWheel)
      renderer.domElement.removeEventListener('dblclick', onDoubleClick)
      renderer.domElement.removeEventListener('pointerdown', onPinchDown)
      window.removeEventListener('pointermove', onPinchMove)
      window.removeEventListener('pointerup', onPinchUp)
      window.removeEventListener('pointercancel', onPinchUp)
      window.removeEventListener('yaohuo:quality', onQualityEvent)
      disposeScene(scene)
      composer?.dispose?.()
      envRT.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement)
    },
  }
  const applyShadowSize = (size: number) => {
    scene.traverse((obj) => {
      const light = obj as unknown as { isLight?: boolean; shadow?: THREE.LightShadow }
      if (!light.isLight || !light.shadow) return
      const sh = light.shadow
      if (sh.mapSize.x !== size) {
        sh.mapSize.set(size, size)
        if (sh.map) {
          sh.map.dispose()
          sh.map = null
        }
      }
    })
  }

  const applyQuality = (next: Quality) => {
    if (next === currentQuality) return
    currentQuality = next
    const nq = QUALITY[next]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nq.ratio))
    scene.environmentIntensity = next === 'high' ? 0.7 : 0.55
    applyShadowSize(nq.shadows)
    renderer.shadowMap.needsUpdate = true
    if (opts.post === false || opts.alpha || next === 'performance') {
      composer?.dispose?.()
      composer = null
      gradePass = null
    } else {
      composer?.dispose?.()
      composer = makeComposer()
    }
    handle.quality = next
    handle.shadowSize = nq.shadows
    handle.composer = composer
  }

  const onQualityEvent = (e: Event) => {
    const next = (e as CustomEvent<Quality>).detail
    if (next === 'high' || next === 'balanced' || next === 'performance') applyQuality(next)
  }
  window.addEventListener('yaohuo:quality', onQualityEvent)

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
