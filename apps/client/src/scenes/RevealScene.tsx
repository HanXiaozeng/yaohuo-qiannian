import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createStage, dustField, vesselGeometry } from '../three/stage.ts'
import { glowTexture, textSprite } from '../three/textures.ts'
import { glazes } from '../game/data.ts'
import type { FiringResult, GlazeId, ShellPoint } from '../game/types.ts'

export interface RevealApi {
  capture: () => string
}

interface Props {
  points: ShellPoint[]
  height: number
  glazeId: GlazeId
  firing: FiringResult
  decoration: string
  onApi: (api: RevealApi) => void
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
      cameraPos: [0, 0.34, 1.5],
      lookAt: [0, 0.2, 0],
      background: '#070605',
      fog: ['#070605', 2, 7],
      exposure: 1.1,
    })
    const { scene, camera, renderer } = stage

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

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.0022, 8, 64),
      new THREE.MeshStandardMaterial({ color: '#9c7a2c', roughness: 0.5, metalness: 0.55, transparent: true, opacity: 0.6 }),
    )
    rim.rotation.x = Math.PI / 2
    rim.position.y = 0.001
    scene.add(rim)

    const group = new THREE.Group()
    scene.add(group)

    const geo = vesselGeometry(points, height, 160)
    const mat = new THREE.MeshPhysicalMaterial({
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
    vessel.position.y = 0.012
    vessel.castShadow = true
    vessel.receiveShadow = true
    group.add(vessel)

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 0.018, 40),
      new THREE.MeshStandardMaterial({ color: '#231810', roughness: 0.55 }),
    )
    stand.position.y = 0.003
    group.add(stand)

    const tex = new THREE.TextureLoader().load(decoration, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      mat.map = t
      mat.needsUpdate = true
    })
    tex.colorSpace = THREE.SRGBColorSpace

    /* ---------------- 光 ---------------- */
    scene.add(new THREE.AmbientLight('#4a3f34', 0.35))
    const spot = new THREE.SpotLight('#ffe2b4', 0, 6, 0.36, 0.85, 1.3)
    spot.position.set(0.15, 1.9, 1.1)
    spot.target.position.set(0, 0.16, 0)
    spot.castShadow = true
    spot.shadow.mapSize.set(1024, 1024)
    spot.shadow.bias = -0.0006
    scene.add(spot, spot.target)

    const kick = new THREE.PointLight('#7f9ccf', 5, 3, 1.8)
    kick.position.set(-0.75, 0.45, -0.45)
    scene.add(kick)
    const warm = new THREE.PointLight('#ffb060', 4, 3, 1.8)
    warm.position.set(0.7, 0.2, 0.6)
    scene.add(warm)

    // 光束里悬浮的尘埃
    const dust = dustField(90, 0.45, 1.0, '#ffe0b0', 0.0045)
    scene.add(dust.points)

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,210,150,0.18)', 'rgba(255,180,90,0)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    halo.position.set(0, 0.22, -0.1)
    halo.scale.set(1.4, 1.4, 1)
    scene.add(halo)

    const plaque = textSprite(glaze.name, { bg: 'rgba(10,8,6,0.7)', color: '#e4d3b0', fontSize: 58 })
    plaque.position.set(0.4, 0.02, 0.02)
    plaque.scale.multiplyScalar(0.32)
    scene.add(plaque)

    /* ---------------- 开窑动画 ---------------- */
    let t = 0
    let capturedCanvas: HTMLCanvasElement | null = null
    const startCam = new THREE.Vector3(0, 0.38, 1.55)
    const endCam = new THREE.Vector3(0, 0.28, 0.98)

    stage.addUpdate((dt, time) => {
      t = Math.min(1, t + dt / 3.2)
      const ease = 1 - Math.pow(1 - t, 3)
      mat.opacity = Math.min(1, t * 1.6)
      spot.intensity = 55 * ease
      group.rotation.y = time * 0.14 + (1 - ease) * -0.5
      group.position.y = (1 - ease) * -0.02
      camera.position.lerpVectors(startCam, endCam, ease)
      camera.lookAt(0, 0.2, 0)
      camera.position.x = Math.sin(time * 0.2) * 0.014

      dust.points.rotation.y = time * 0.02
      const dp = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < dp.count; i++) dp.setY(i, dp.getY(i) + dt * 0.006)
      dp.needsUpdate = true
    })

    const api: RevealApi = {
      capture: () => {
        renderer.render(scene, camera)
        const src = renderer.domElement
        const out = document.createElement('canvas')
        const tw = 720
        const th = 540
        out.width = tw
        out.height = th
        const ctx = out.getContext('2d')!
        const sw = src.width
        const sh = src.height
        const targetAspect = tw / th
        const srcAspect = sw / sh
        let sx = 0
        let sy = 0
        let cw = sw
        let ch = sh
        if (srcAspect > targetAspect) {
          cw = sh * targetAspect
          sx = (sw - cw) / 2
        } else {
          ch = sw / targetAspect
          sy = (sh - ch) / 2
        }
        ctx.drawImage(src, sx, sy, cw, ch, 0, 0, tw, th)
        capturedCanvas = out
        return out.toDataURL('image/jpeg', 0.86)
      },
    }
    apiRef.current(api)

    return () => {
      void capturedCanvas
      stage.dispose()
      tex.dispose()
    }
  }, [points, height, glazeId, firing, decoration])

  return <div ref={ref} className="stage-canvas" />
}
