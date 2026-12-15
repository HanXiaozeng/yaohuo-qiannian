import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture, woodTexture } from '../three/textures.ts'
import { titleVaseTexture } from '../three/titleTexture.ts'
import { formSpecs } from '../game/data.ts'
import type { ShellPoint, Theme } from '../game/types.ts'

function meipingProfile(): { points: ShellPoint[]; height: number } {
  const spec = formSpecs.meiping
  const height = 44
  const bellyR = 9.2
  const points: ShellPoint[] = []
  const n = 60
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const idx = t * (spec.profile.length - 1)
    const i0 = Math.floor(idx)
    const i1 = Math.min(spec.profile.length - 1, i0 + 1)
    const k = idx - i0
    const norm = spec.profile[i0][1] + (spec.profile[i1][1] - spec.profile[i0][1]) * k
    const ro = norm * bellyR
    const ri = t > 0.1 ? Math.max(0, ro - 0.55) : 0
    points.push({ t, ro, ri })
  }
  return { points, height }
}


/** 浅色主题用的天空背景：米白地平线 + 天蓝 + 方块云 */
function makeSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#79b8e6')
  g.addColorStop(0.42, '#a9d2ec')
  g.addColorStop(0.68, '#dfe8e4')
  g.addColorStop(0.86, '#f3ead8')
  g.addColorStop(1, '#e8dcc4')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1024, 512)
  // 方块云：上亮下暗，带一点 MC 的像素云感觉
  let seed = 7
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  for (let i = 0; i < 26; i++) {
    const x = rand() * 1150 - 80
    const y = 70 + rand() * 230
    const w = 70 + rand() * 190
    const h = 16 + rand() * 30
    const r = 10 + rand() * 8
    ctx.fillStyle = `rgba(255,255,255,${0.22 + rand() * 0.2})`
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
    ctx.fillStyle = 'rgba(157,185,207,0.14)'
    ctx.beginPath()
    ctx.roundRect(x + 12, y + h - 5, w - 24, 7, 4)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function TitleScene() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stage = createStage(el, {
      fov: 32,
      cameraPos: [-0.3, 0.36, 1.22],
      lookAt: [0, 0.23, 0],
      background: '#0a0807',
      fog: ['#0a0807', 1.4, 4],
      exposure: 1.0,
      zoomable: true,
    })
    const { scene, camera } = stage

    // ---- 环境 ----
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 4.5),
      new THREE.MeshStandardMaterial({ color: '#171210', roughness: 0.95, metalness: 0 }),
    )
    wall.position.set(0, 0.6, -1.5)
    scene.add(wall)

    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.08, 0.06, 64),
      new THREE.MeshStandardMaterial({ map: woodTexture(4), color: '#8a6b52', roughness: 0.72 }),
    )
    table.position.y = -0.035
    table.receiveShadow = true
    scene.add(table)

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.012, 8, 80),
      new THREE.MeshStandardMaterial({ color: '#2a1c13', roughness: 0.6 }),
    )
    rim.rotation.x = Math.PI / 2
    rim.position.y = -0.004
    scene.add(rim)

    // ---- 梅瓶 ----
    const { points, height } = meipingProfile()
    const geo = vesselGeometry(points, height, 128)
    const paint = titleVaseTexture()
    const mat = new THREE.MeshPhysicalMaterial({
      map: paint,
      roughness: 0.16,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
      envMapIntensity: 0.9,
    })
    const vase = new THREE.Mesh(geo, mat)
    vase.castShadow = true
    vase.receiveShadow = true
    scene.add(vase)

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.1, 0.022, 48),
      new THREE.MeshStandardMaterial({ color: '#22160f', roughness: 0.5 }),
    )
    stand.position.y = 0.011
    scene.add(stand)
    vase.position.y = 0.022

    // ---- 灯光 ----
    const ambient = new THREE.AmbientLight('#5a4a3a', 0.55)
    scene.add(ambient)

    const key = new THREE.SpotLight('#ffd9a6', 46, 5, 0.52, 0.85, 1.35)
    key.position.set(0.95, 1.5, 0.95)
    key.target.position.set(0, 0.25, 0)
    key.castShadow = true
    key.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    key.shadow.bias = -0.0008
    scene.add(key, key.target)

    const rimLight = new THREE.PointLight('#ff7430', 9, 2.6, 1.6)
    rimLight.position.set(-0.55, 0.42, -0.42)
    scene.add(rimLight)

    const fill = new THREE.PointLight('#7d9bc4', 2.2, 2.2, 1.8)
    fill.position.set(0.6, 0.3, 0.9)
    scene.add(fill)

    // 墙上的暖色光斑
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,150,80,0.5)', 'rgba(255,120,50,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    halo.scale.set(1.8, 1.8, 1)
    halo.position.set(-0.2, 0.5, -1.45)
    scene.add(halo)

    // ---- 尘埃与火星 ----
    const dust = dustField(90, 0.75, 1.1, '#ffd9a6', 0.006)
    scene.add(dust.points)

    const emberGeo = new THREE.BufferGeometry()
    const emberCount = 46
    const ePos = new Float32Array(emberCount * 3)
    const eSeed = new Float32Array(emberCount)
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 1.2
      ePos[i * 3 + 1] = Math.random() * 0.8
      ePos[i * 3 + 2] = -0.3 + Math.random() * 0.7
      eSeed[i] = Math.random()
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3))
    const embers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        map: glowTexture(),
        color: '#ff9d4d',
        size: 0.014,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    scene.add(embers)

    // ---- 明暗主题 ----
    let skyTexture: THREE.CanvasTexture | null = null
    const applyTheme = (theme: Theme) => {
      const light = theme === 'light'
      if (light) {
        if (!skyTexture) skyTexture = makeSkyTexture()
        scene.background = skyTexture
      } else {
        scene.background = new THREE.Color('#0a0807')
      }
      if (scene.fog) {
        scene.fog.color.set(light ? '#dfe4df' : '#0a0807')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 2.4 : 1.4
        fog.far = light ? 8 : 4
      }
      wall.visible = !light
      ;(table.material as THREE.MeshStandardMaterial).color.set(light ? '#d6b386' : '#8a6b52')
      ;(rim.material as THREE.MeshStandardMaterial).color.set(light ? '#c3a065' : '#2a1c13')
      ;(stand.material as THREE.MeshStandardMaterial).color.set(light ? '#e7d9c0' : '#22160f')
      ambient.color.set(light ? '#fff3df' : '#5a4a3a')
      ambient.intensity = light ? 0.9 : 0.55
      key.color.set(light ? '#fff5e4' : '#ffd9a6')
      key.intensity = light ? 26 : 46
      rimLight.color.set(light ? '#ffcf9f' : '#ff7430')
      rimLight.intensity = light ? 2.2 : 9
      fill.color.set(light ? '#d6eaff' : '#7d9bc4')
      fill.intensity = light ? 3 : 2.2
      halo.visible = !light
      embers.visible = !light
      const dustMat = dust.points.material as THREE.PointsMaterial
      dustMat.color.set(light ? '#ffffff' : '#ffd9a6')
      dustMat.opacity = light ? 0.35 : 0.5
      ;(mat as THREE.MeshPhysicalMaterial).envMapIntensity = light ? 1.0 : 0.9
      stage.renderer.toneMappingExposure = light ? 0.9 : 1.0
    }
    applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
    const onThemeEvent = (e: Event) => {
      const next = (e as CustomEvent<Theme>).detail
      if (next === 'light' || next === 'dark') applyTheme(next)
    }
    window.addEventListener('yaohuo:theme', onThemeEvent)

    const baseCam = camera.position.clone()
    stage.addUpdate((dt, time) => {
      vase.rotation.y += dt * 0.12
      camera.position.x = baseCam.x + Math.sin(time * 0.16) * 0.022
      camera.position.y = baseCam.y + Math.sin(time * 0.23) * 0.012
      camera.lookAt(0, 0.235, 0)

      const p = emberGeo.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < emberCount; i++) {
        let y = p.getY(i) + dt * (0.03 + eSeed[i] * 0.06)
        if (y > 1.05) y = -0.05
        p.setY(i, y)
        p.setX(i, p.getX(i) + Math.sin(time * 0.7 + i) * 0.00025)
      }
      p.needsUpdate = true

      const dp = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < dp.count; i++) {
        dp.setY(i, dp.getY(i) + dt * 0.008)
      }
      dp.needsUpdate = true
      dust.points.rotation.y = time * 0.01
    })

    return () => {
      window.removeEventListener('yaohuo:theme', onThemeEvent)
      skyTexture?.dispose()
      stage.dispose()
    }
  }, [])

  return <div ref={ref} className="stage-canvas" />
}
