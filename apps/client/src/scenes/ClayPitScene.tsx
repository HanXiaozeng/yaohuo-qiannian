import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField } from '../three/stage.ts'
import { clayTexture, earthTexture, glowTexture, textSprite, woodTexture } from '../three/textures.ts'
import { clayMeta } from '../game/data.ts'
import { onThemeChange } from '../three/theme.ts'
import type { ClayId } from '../game/types.ts'

interface Props {
  dug: Record<ClayId, number>
  onDig: (id: ClayId) => void
  advanced?: boolean
}

interface Site {
  id: ClayId
  group: THREE.Group
  mound: THREE.Mesh
  ring: THREE.Mesh
  burst: THREE.Points
  burstVel: Float32Array
  burstLife: number
  baseScale: number
}

const SITE_POS_BASE: Record<ClayId, [number, number, number]> = {
  kaolin: [-0.82, 0.02, 0.2],
  stone: [0.02, 0.02, -0.55],
  glaze: [0.86, 0.02, 0.2],
  zijin: [0.02, 0.02, 0.62],
}
const SITE_POS_ADV: Record<ClayId, [number, number, number]> = {
  kaolin: [-0.95, 0.02, 0.08],
  stone: [0.95, 0.02, 0.08],
  glaze: [0.0, 0.02, -0.72],
  zijin: [0.0, 0.02, 0.66],
}

export default function ClayPitScene({ dug, onDig, advanced = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const digRef = useRef(onDig)
  digRef.current = onDig
  const dugRef = useRef(dug)
  dugRef.current = dug

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stage = createStage(el, {
      fov: 39,
      cameraPos: [0, 0.82, 3.05],
      lookAt: [0, 0.38, 0],
      background: undefined,
      fog: ['#2c2117', 3.6, 10],
      exposure: 0.98,
      alpha: true,
      zoomable: true,
    })
    const { scene, camera, renderer } = stage

    // ---------- 地形 ----------
    const groundMap = earthTexture()
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16, 1, 1),
      new THREE.MeshStandardMaterial({ map: groundMap, color: '#78653f', roughness: 1 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    const hillMat = new THREE.MeshStandardMaterial({ color: '#2c271e', roughness: 1, flatShading: true })
    const hills: Array<[number, number, number, number]> = [
      [-3.4, -5.6, 2.6, 1.25],
      [-1.2, -6.4, 3.1, 1.5],
      [1.6, -6.0, 2.4, 1.1],
      [3.6, -5.2, 2.2, 0.9],
    ]
    for (const [x, z, r, h] of hills) {
      const hill = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), hillMat)
      hill.position.set(x, -r * 0.45, z)
      hill.scale.set(1, h * 0.6, 0.7)
      hill.castShadow = true
      hill.receiveShadow = true
      scene.add(hill)
    }

    // 高岭：远处白色矿脉
    const cliff = new THREE.Group()
    const cliffMat = new THREE.MeshStandardMaterial({ color: '#8a7f6c', roughness: 1, flatShading: true })
    const cliffRocks: Array<[number, number, number, number, number]> = [
      [-3.4, 0.35, -4.9, 0.85, 0.7],
      [-2.7, 0.2, -5.3, 1.0, 0.8],
      [-4.3, 0.1, -5.5, 0.75, 0.55],
    ]
    for (const [x, y, z, s, h] of cliffRocks) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), cliffMat)
      rock.position.set(x, y, z)
      rock.scale.set(1.1, h, 0.9)
      rock.rotation.set(Math.random(), Math.random(), Math.random())
      rock.castShadow = true
      cliff.add(rock)
    }
    scene.add(cliff)

    // ---------- 三处矿土 ----------
    const sites: Site[] = []
    const SITE_POS = advanced ? SITE_POS_ADV : SITE_POS_BASE
    const allIds = Object.keys(SITE_POS) as ClayId[]
    ;(advanced ? allIds : allIds.filter((id) => id !== 'zijin')).forEach((id) => {
      const meta = clayMeta[id]
      const group = new THREE.Group()
      const pos = SITE_POS[id]
      group.position.set(...pos)
      group.scale.setScalar(1.22)
      scene.add(group)

      const count = dugRef.current[id] ?? 0
      const baseScale = 1 - count * 0.13

      // 土坑
      const pit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 0.05, 32),
        new THREE.MeshStandardMaterial({ color: '#3a2c1d', roughness: 1 }),
      )
      pit.position.y = 0.015
      pit.receiveShadow = true
      group.add(pit)

      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({
          color: meta.color,
          roughness: 0.95,
          metalness: 0,
          emissive: new THREE.Color(meta.color),
          emissiveIntensity: 0,
        }),
      )
      mound.position.y = 0.035
      mound.scale.set(1, 0.62 * baseScale, 0.92)
      mound.castShadow = true
      mound.receiveShadow = true
      group.add(mound)

      // 松散的土块
      for (let i = 0; i < 5; i++) {
        const chunk = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.045 + Math.random() * 0.03, 0),
          new THREE.MeshStandardMaterial({ color: meta.color, roughness: 1, flatShading: true }),
        )
        const a = Math.random() * Math.PI * 2
        const r = 0.26 + Math.random() * 0.12
        chunk.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r * 0.8)
        chunk.castShadow = true
        group.add(chunk)
      }

      const label = textSprite(meta.name, { bg: 'rgba(14,11,8,0.8)' })
      label.position.set(0, 0.4, 0)
      label.scale.multiplyScalar(0.42)
      group.add(label)

      const sub = textSprite(meta.sub, { bg: 'rgba(14,11,8,0.55)', color: '#c9b48b', fontSize: 60 })
      sub.position.set(0, 0.3, 0)
      sub.scale.multiplyScalar(0.32)
      group.add(sub)

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.315, 48),
        new THREE.MeshBasicMaterial({
          color: '#e8c67a',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.045
      group.add(ring)

      const bGeo = new THREE.BufferGeometry()
      const bPos = new Float32Array(18 * 3)
      const bVel = new Float32Array(18 * 3)
      bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3))
      const burst = new THREE.Points(
        bGeo,
        new THREE.PointsMaterial({
          map: glowTexture(),
          color: meta.color,
          size: 0.05,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      )
      burst.frustumCulled = false
      burst.position.y = 0.1
      group.add(burst)

      const site: Site = { id, group, mound, ring, burst, burstVel: bVel, burstLife: 0, baseScale }
      sites.push(site)
    })

    // ---------- 道具 ----------
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTexture(8), color: '#7a5c42', roughness: 0.85 })

    // 独轮车
    const cart = new THREE.Group()
    cart.position.set(1.95, 0, 0.95)
    cart.rotation.y = -0.55
    const cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.34), woodMat)
    cartBody.position.y = 0.26
    cartBody.castShadow = true
    cart.add(cartBody)
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.04), woodMat)
      side.position.set(0, 0.38, s * 0.18)
      cart.add(side)
    }
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 20), woodMat)
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(0.02, 0.19, 0)
    wheel.castShadow = true
    cart.add(wheel)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), woodMat)
    handle.rotation.z = Math.PI / 2.4
    handle.position.set(-0.42, 0.32, 0)
    cart.add(handle)
    scene.add(cart)

    // 竹筐
    const basketMat = new THREE.MeshStandardMaterial({ color: '#a8874f', roughness: 0.9 })
    for (const [x, z] of [
      [-1.85, 0.85],
      [-1.6, 1.05],
    ]) {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.22, 16, 1, true), basketMat)
      basket.position.set(x, 0.11, z)
      basket.material.side = THREE.DoubleSide
      basket.castShadow = true
      scene.add(basket)
    }

    // 远处窑口与炊烟
    const kiln = new THREE.Group()
    kiln.position.set(-3.3, 0, -4.9)
    kiln.scale.setScalar(0.8)
    const kilnBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 0.9, 20),
      new THREE.MeshStandardMaterial({ color: '#3a2d24', roughness: 0.95 }),
    )
    kilnBody.position.y = 0.45
    const kilnDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#332720', roughness: 0.95 }),
    )
    kilnDome.position.y = 0.9
    const chimney = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.85, 12),
      new THREE.MeshStandardMaterial({ color: '#2a211b', roughness: 1 }),
    )
    chimney.position.set(0.16, 1.45, 0)
    kiln.add(kilnBody, kilnDome, chimney)
    scene.add(kiln)

    const smokeCount = 40
    const smokeGeo = new THREE.BufferGeometry()
    const smokePos = new Float32Array(smokeCount * 3)
    for (let i = 0; i < smokeCount; i++) {
      smokePos[i * 3] = (Math.random() - 0.5) * 0.3
      smokePos[i * 3 + 1] = 1.6 + Math.random() * 1.2
      smokePos[i * 3 + 2] = (Math.random() - 0.5) * 0.3
    }
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3))
    const smoke = new THREE.Points(
      smokeGeo,
      new THREE.PointsMaterial({
        map: glowTexture('rgba(150,140,130,0.35)', 'rgba(120,110,100,0)'),
        size: 0.6,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    )
    smoke.position.copy(kiln.position)
    scene.add(smoke)

    // ---------- 光 ----------
    const hemi = new THREE.HemisphereLight('#8fa4c8', '#4b3a24', 0.42)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight('#ffb173', 1.15)
    sun.position.set(-3.5, 3.2, 2.4)
    sun.castShadow = true
    sun.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    sun.shadow.camera.left = -3
    sun.shadow.camera.right = 3
    sun.shadow.camera.top = 3
    sun.shadow.camera.bottom = -3
    sun.shadow.bias = -0.0006
    scene.add(sun)
    const back = new THREE.DirectionalLight('#5b6f9a', 0.55)
    back.position.set(2, 2, -3)
    scene.add(back)

    const dust = dustField(60, 2.2, 1.4, '#ffd9a6', 0.009)
    scene.add(dust.points)

    // ---------- 明暗主题：取土场 ----------
    const disposeTheme = onThemeChange((theme) => {
      const light = theme === 'light'
      if (scene.fog) {
        scene.fog.color.set(light ? '#e4dcc9' : '#2c2117')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 4.2 : 3.6
        fog.far = light ? 12.5 : 10
      }
      hemi.color.set(light ? '#fff4e3' : '#8fa4c8')
      hemi.groundColor.set(light ? '#bfa67f' : '#4b3a24')
      hemi.intensity = light ? 1.12 : 0.42
      sun.color.set(light ? '#fff1d6' : '#ffb173')
      sun.intensity = light ? 1.7 : 1.15
      back.color.set(light ? '#c3ddff' : '#5b6f9a')
      back.intensity = light ? 0.65 : 0.55
      ;(ground.material as THREE.MeshStandardMaterial).color.set(light ? '#cdb68d' : '#78653f')
      ;(ground.material as THREE.MeshStandardMaterial).map = light ? null : groundMap
      ;(ground.material as THREE.MeshStandardMaterial).needsUpdate = true
      hillMat.color.set(light ? '#8c8d75' : '#2c271e')
      cliffMat.color.set(light ? '#d3c4a8' : '#8a7f6c')
      woodMat.color.set(light ? '#b89168' : '#7a5c42')
      basketMat.color.set(light ? '#c8a66a' : '#a8874f')
      ;(kilnBody.material as THREE.MeshStandardMaterial).color.set(light ? '#b18b70' : '#3a2d24')
      ;(kilnDome.material as THREE.MeshStandardMaterial).color.set(light ? '#a57f64' : '#332720')
      ;(chimney.material as THREE.MeshStandardMaterial).color.set(light ? '#92735a' : '#2a211b')
      ;(dust.points.material as THREE.PointsMaterial).color.set(light ? '#ffffff' : '#ffd9a6')
      ;(smoke.material as THREE.PointsMaterial).opacity = light ? 0.35 : 0.5
      stage.renderer.toneMappingExposure = light ? 0.93 : 0.98
    })

    // ---------- 交互 ----------
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let hovered: Site | null = null
    let pointerDown = false
    let pendingSite: Site | null = null

    const setNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
    }

    const pick = () => {
      ray.setFromCamera(ndc, camera)
      const meshes = sites.map((s) => s.mound)
      const hits = ray.intersectObjects(meshes, false)
      if (!hits.length) return null
      return sites.find((s) => s.mound === hits[0].object) ?? null
    }

    const burstAt = (site: Site) => {
      const p = site.burst.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < 18; i++) {
        p.setXYZ(i, (Math.random() - 0.5) * 0.18, Math.random() * 0.06, (Math.random() - 0.5) * 0.18)
        site.burstVel[i * 3] = (Math.random() - 0.5) * 0.6
        site.burstVel[i * 3 + 1] = 0.55 + Math.random() * 0.8
        site.burstVel[i * 3 + 2] = (Math.random() - 0.5) * 0.6
      }
      const bm = site.burst.material as THREE.PointsMaterial
      bm.opacity = 1
      site.burstLife = 1
      p.needsUpdate = true
    }

    const onPointerMove = (e: PointerEvent) => {
      setNdc(e)
      const hit = pick()
      if (hit !== hovered) {
        if (hovered) {
          ;(hovered.mound.material as THREE.MeshStandardMaterial).emissiveIntensity = 0
          ;(hovered.ring.material as THREE.MeshBasicMaterial).opacity = 0
        }
        hovered = hit
        if (hit) {
          ;(hit.mound.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.18
          ;(hit.ring.material as THREE.MeshBasicMaterial).opacity = 0.55
          renderer.domElement.style.cursor = 'pointer'
        } else {
          renderer.domElement.style.cursor = 'grab'
        }
      }
      // 轻微视差
      camera.position.x = Math.sin(ndc.x * 0.35) * 0.09
      camera.position.y = 0.82 + Math.sin(ndc.y * 0.25) * 0.05
      camera.lookAt(0, 0.38, 0)
    }

    const digSite = (hit: Site) => {
      const id = hit.id
      if ((dugRef.current[id] ?? 0) >= 3) {
        burstAt(hit)
        return
      }
      burstAt(hit)
      digRef.current(id)
      const count = (dugRef.current[id] ?? 0) + 1
      hit.mound.scale.y = 0.62 * (1 - count * 0.13)
      ;(hit.ring.material as THREE.MeshBasicMaterial).opacity = 0
      hovered = null
    }

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = true
      setNdc(e)
      const hit = pick()
      // 触屏：等手指抬起再挖，给双指捏合留出判断时间；第二根手指落下会取消。
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        if (!e.isPrimary) {
          pendingSite = null
          pointerDown = false
          return
        }
        pendingSite = hit
        return
      }
      if (hit) digSite(hit)
    }
    const onPointerUp = () => {
      pointerDown = false
      if (pendingSite) {
        const hit = pendingSite
        pendingSite = null
        digSite(hit)
      }
    }
    const onPointerCancel = () => {
      pointerDown = false
      pendingSite = null
    }

    const cvs = renderer.domElement
    cvs.addEventListener('pointermove', onPointerMove)
    cvs.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
    cvs.style.cursor = 'grab'

    // iPhone 竖屏：名称由底部土筐给出，隐藏 3D 名称牌并把四个土坑一起收进画面
    const applyPhoneCamera = () => {
      const narrow = window.innerWidth <= 600
      const aspect = window.innerWidth / Math.max(1, window.innerHeight)
      camera.zoom = narrow ? Math.max(0.34, aspect / 1.35) : 1
      camera.updateProjectionMatrix()
      for (const site of sites) {
        site.group.traverse((obj) => {
          if (obj instanceof THREE.Sprite) obj.visible = !narrow
        })
      }
    }
    applyPhoneCamera()
    window.addEventListener('resize', applyPhoneCamera)

    stage.addUpdate((dt, time) => {
      for (const site of sites) {
        if (site.burstLife > 0) {
          site.burstLife = Math.max(0, site.burstLife - dt * 1.1)
          const p = site.burst.geometry.getAttribute('position') as THREE.BufferAttribute
          for (let i = 0; i < 18; i++) {
            p.setX(i, p.getX(i) + site.burstVel[i * 3] * dt)
            p.setY(i, p.getY(i) + site.burstVel[i * 3 + 1] * dt)
            p.setZ(i, p.getZ(i) + site.burstVel[i * 3 + 2] * dt)
            site.burstVel[i * 3 + 1] -= 2.2 * dt
          }
          p.needsUpdate = true
          ;(site.burst.material as THREE.PointsMaterial).opacity = site.burstLife
        } else if ((site.burst.material as THREE.PointsMaterial).opacity > 0) {
          ;(site.burst.material as THREE.PointsMaterial).opacity = 0
        }
        site.ring.rotation.z = time * 0.4
      }

      const sp = smoke.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < smokeCount; i++) {
        let y = sp.getY(i) + dt * 0.09
        if (y > 3.2) y = 1.55
        sp.setY(i, y)
        sp.setX(i, sp.getX(i) + Math.sin(time * 0.3 + i) * 0.0009)
      }
      sp.needsUpdate = true

      dust.points.rotation.y = time * 0.02
      void pointerDown
      void hovered
    })

    return () => {
      window.removeEventListener('resize', applyPhoneCamera)
      disposeTheme()
      cvs.removeEventListener('pointermove', onPointerMove)
      cvs.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      stage.dispose()
    }
  }, [])

  return <div ref={ref} className="stage-canvas clay-canvas" />
}
