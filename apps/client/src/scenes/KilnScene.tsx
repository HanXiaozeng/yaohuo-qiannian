import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField } from '../three/stage.ts'
import { brickTexture, earthTexture, glowTexture, textSprite, woodTexture } from '../three/textures.ts'
import { onThemeChange } from '../three/theme.ts'

interface Props {
  temp: number
  lit: boolean
  air: number
  finished: boolean
}

export default function KilnScene({ temp, lit, air, finished }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useRef({ temp, lit, air, finished })
  state.current = { temp, lit, air, finished }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stage = createStage(el, {
      fov: 36,
      cameraPos: [0, 2.0, 8.0],
      lookAt: [0, 1.15, 0],
      background: '#0a0807',
      fog: ['#0a0807', 7, 18],
      exposure: 1.0,
      zoomable: true,
    })
    const { scene, camera } = stage

    const groundMap = earthTexture()
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ map: groundMap, color: '#4c4230', roughness: 1 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    // 窑棚木柱
    const wood = new THREE.MeshStandardMaterial({ map: woodTexture(19), color: '#5a4230', roughness: 0.9 })
    for (const [x, z] of [
      [-2.2, 1.4],
      [2.2, 1.4],
      [-2.2, -1.6],
      [2.2, -1.6],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 0.16), wood)
      post.position.set(x, 1.6, z)
      post.castShadow = true
      scene.add(post)
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.18, 0.2), wood)
    beam.position.set(0, 3.05, 1.4)
    scene.add(beam)
    const beam2 = beam.clone()
    beam2.position.z = -1.6
    scene.add(beam2)
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.08, 4.6),
      new THREE.MeshStandardMaterial({ color: '#221a14', roughness: 0.95 }),
    )
    roof.position.set(0, 3.3, -0.1)
    roof.rotation.x = 0.06
    scene.add(roof)

    // 镇窑：蛋形窑
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.98, 0),
      new THREE.Vector2(1.04, 0.25),
      new THREE.Vector2(1.08, 0.85),
      new THREE.Vector2(1.02, 1.35),
      new THREE.Vector2(0.86, 1.75),
      new THREE.Vector2(0.6, 1.98),
      new THREE.Vector2(0.44, 2.06),
      new THREE.Vector2(0.38, 2.35),
      new THREE.Vector2(0.32, 2.8),
      new THREE.Vector2(0.28, 3.0),
      new THREE.Vector2(0, 3.0),
    ]
    const kilnGeo = new THREE.LatheGeometry(profile, 48)
    const brick = brickTexture()
    brick.repeat.set(8, 6)
    const kilnMat = new THREE.MeshStandardMaterial({
      map: brick,
      color: '#8a7466',
      roughness: 0.95,
      emissive: '#3a1305',
      emissiveIntensity: 0,
    })
    const kiln = new THREE.Mesh(kilnGeo, kilnMat)
    kiln.castShadow = true
    kiln.receiveShadow = true
    kiln.scale.set(1, 1, 0.92)
    scene.add(kiln)

    // 窑门（券顶）
    const door = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 32, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#120c09', roughness: 1 }),
    )
    door.rotation.z = 0
    door.position.set(0, 0.42, 1.0)
    scene.add(door)
    const doorBase = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.42),
      new THREE.MeshStandardMaterial({ color: '#120c09', roughness: 1 }),
    )
    doorBase.position.set(0, 0.21, 1.0)
    scene.add(doorBase)

    // 券顶石框
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.055, 8, 28, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.95 }),
    )
    arch.position.set(0, 0.42, 1.02)
    scene.add(arch)
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.46, 0.1),
        new THREE.MeshStandardMaterial({ color: '#453527', roughness: 0.95 }),
      )
      jamb.position.set(s * 0.4, 0.23, 1.02)
      scene.add(jamb)
    }

    // 窑棚里的一盏灯
    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.14, 0.1),
      new THREE.MeshStandardMaterial({ color: '#ffbc6a', emissive: '#ff9a40', emissiveIntensity: 1.1 }),
    )
    lantern.position.set(-2.05, 1.7, 1.7)
    scene.add(lantern)
    const lanternLight = new THREE.PointLight('#ff9b52', 4, 6, 1.7)
    lanternLight.position.set(-2.05, 1.65, 1.7)
    scene.add(lanternLight)

    // 火口的光晕
    const fireGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,170,80,1)', 'rgba(255,80,20,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.2,
      }),
    )
    fireGlow.position.set(0, 0.42, 1.05)
    fireGlow.scale.set(1.1, 1.1, 1)
    scene.add(fireGlow)

    const fireLight = new THREE.PointLight('#ff7a2a', 0, 9, 1.4)
    fireLight.position.set(0, 0.55, 1.35)
    scene.add(fireLight)

    const mouthGlow = new THREE.PointLight('#ffb060', 0, 2.2, 1.6)
    mouthGlow.position.set(0, 0.4, 1.1)
    scene.add(mouthGlow)

    // 烟囱顶的烟
    const smokeCount = 36
    const smokeGeo = new THREE.BufferGeometry()
    const sPos = new Float32Array(smokeCount * 3)
    const sSeed = new Float32Array(smokeCount)
    for (let i = 0; i < smokeCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 0.25
      sPos[i * 3 + 1] = 3.0 + Math.random() * 1.4
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 0.25
      sSeed[i] = Math.random()
    }
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
    const smoke = new THREE.Points(
      smokeGeo,
      new THREE.PointsMaterial({
        map: glowTexture('rgba(140,130,120,0.32)', 'rgba(100,95,90,0)'),
        size: 0.9,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    )
    scene.add(smoke)

    // 火星
    const SPARKS = 90
    const sparkGeo = new THREE.BufferGeometry()
    const spPos = new Float32Array(SPARKS * 3)
    const spVel = new Float32Array(SPARKS * 3)
    const spLife = new Float32Array(SPARKS)
    for (let i = 0; i < SPARKS; i++) {
      spPos[i * 3 + 1] = -10
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3))
    const sparks = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        map: glowTexture(),
        color: '#ffb15a',
        size: 0.03,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    sparks.frustumCulled = false
    scene.add(sparks)
    let sparkCursor = 0

    // 环境光与月光
    const hemi = new THREE.HemisphereLight('#3a4a66', '#241a12', 0.55)
    scene.add(hemi)
    const moon = new THREE.DirectionalLight('#7f9cc9', 1.1)
    moon.position.set(-4, 6, 2)
    moon.castShadow = true
    moon.shadow.mapSize.set(stage.shadowSize, stage.shadowSize)
    moon.shadow.camera.left = -4
    moon.shadow.camera.right = 4
    moon.shadow.camera.top = 4
    moon.shadow.camera.bottom = -4
    scene.add(moon)

    const dust = dustField(40, 2.5, 2, '#ffd9a6', 0.008)
    scene.add(dust.points)

    // ---------- 明暗主题：窑棚 ----------
    const disposeTheme = onThemeChange((theme) => {
      const light = theme === 'light'
      ;(scene.background as THREE.Color | null)?.set(light ? '#cfe5f1' : '#0a0807')
      if (scene.fog) {
        scene.fog.color.set(light ? '#dfe4df' : '#0a0807')
        const fog = scene.fog as THREE.Fog
        fog.near = light ? 9 : 7
        fog.far = light ? 24 : 18
      }
      ;(ground.material as THREE.MeshStandardMaterial).color.set(light ? '#cdb892' : '#4c4230')
      ;(ground.material as THREE.MeshStandardMaterial).map = light ? null : groundMap
      ;(ground.material as THREE.MeshStandardMaterial).needsUpdate = true
      wood.color.set(light ? '#b78f66' : '#5a4230')
      ;(roof.material as THREE.MeshStandardMaterial).color.set(light ? '#8a7965' : '#221a14')
      kilnMat.color.set(light ? '#dcc1a2' : '#8a7466')
      hemi.color.set(light ? '#fff5e6' : '#3a4a66')
      hemi.groundColor.set(light ? '#b09570' : '#241a12')
      hemi.intensity = light ? 1.1 : 0.55
      moon.color.set(light ? '#fff0d2' : '#7f9cc9')
      moon.intensity = light ? 1.9 : 1.1
      ;(dust.points.material as THREE.PointsMaterial).color.set(light ? '#fff7e6' : '#ffd9a6')
      ;(dust.points.material as THREE.PointsMaterial).opacity = light ? 0.32 : 0.5
      ;(smoke.material as THREE.PointsMaterial).opacity = light ? 0.24 : 0.35
      stage.renderer.toneMappingExposure = light ? 0.95 : 1.0
    })

    const sign = textSprite('镇窑 · 蛋形窑', { bg: 'rgba(12,9,7,0.75)', color: '#d9c49a', fontSize: 58 })
    sign.position.set(0, 2.25, 1.2)
    sign.scale.multiplyScalar(0.4)
    scene.add(sign)

    stage.addUpdate((dt, time) => {
      const s = state.current
      const heat = THREE.MathUtils.clamp((s.temp - 20) / 1280, 0, 1)
      const intensity = s.lit ? 0.35 + heat * 1.15 : 0.06
      const flicker = 0.92 + Math.sin(time * 7.3) * 0.05 + Math.sin(time * 13.7) * 0.03

      fireGlow.material.opacity = intensity * flicker
      fireGlow.scale.setScalar(0.8 + heat * 0.7 + Math.sin(time * 5) * 0.02)
      fireLight.intensity = (s.lit ? 8 + heat * 50 : 0) * flicker
      mouthGlow.intensity = (s.lit ? 3 + heat * 8 : 0) * flicker
      kilnMat.emissiveIntensity = (s.lit ? 0.02 + heat * 0.22 : 0) * (0.9 + Math.sin(time * 2.2) * 0.1)

      // 冒火星
      if (s.lit && heat > 0.2) {
        const rate = Math.floor(heat * 3)
        for (let k = 0; k < rate; k++) {
          const i = sparkCursor % SPARKS
          sparkCursor++
          spPos[i * 3] = (Math.random() - 0.5) * 0.5
          spPos[i * 3 + 1] = 0.5 + Math.random() * 0.3
          spPos[i * 3 + 2] = 1.0
          spVel[i * 3] = (Math.random() - 0.5) * (0.2 + s.air * 0.4)
          spVel[i * 3 + 1] = 0.6 + Math.random() * 0.7 + s.air * 0.5
          spVel[i * 3 + 2] = 0.1 + Math.random() * 0.2
          spLife[i] = 1
        }
      }
      const spa = sparkGeo.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < SPARKS; i++) {
        if (spLife[i] > 0) {
          spLife[i] -= dt * 0.7
          spa.setX(i, spa.getX(i) + spVel[i * 3] * dt)
          spa.setY(i, spa.getY(i) + spVel[i * 3 + 1] * dt)
          spa.setZ(i, spa.getZ(i) + spVel[i * 3 + 2] * dt)
          spVel[i * 3 + 1] -= 0.25 * dt
          if (spLife[i] <= 0) spa.setY(i, -10)
        }
      }
      spa.needsUpdate = true

      // 烟
      const sm = smoke.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < smokeCount; i++) {
        let y = sm.getY(i) + dt * (0.1 + s.air * 0.12)
        if (y > 4.9) y = 3.0
        sm.setY(i, y)
        sm.setX(i, sm.getX(i) + Math.sin(time * 0.4 + i) * 0.0015)
      }
      sm.needsUpdate = true
      smoke.material.opacity = s.lit ? 0.35 : 0.12

      dust.points.rotation.y = time * 0.015
      camera.position.x = Math.sin(time * 0.12) * 0.2
      camera.lookAt(0, 1.15, 0)
      void s.finished
    })

    return () => stage.dispose()
  }, [])

  return <div ref={ref} className="stage-canvas kiln-canvas" />
}
