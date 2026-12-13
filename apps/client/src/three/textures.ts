import * as THREE from 'three'

/* ------------------------------------------------------------------ */
/*  程序化贴图：不依赖任何外部资源，首屏即可离线运行                        */
/* ------------------------------------------------------------------ */

function mulberry32(a: number) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas2d(size: number) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  return { c, ctx }
}

function finish(c: HTMLCanvasElement, repeat = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = 4
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** 老陶土 */
export function clayTexture(seed = 1): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(512)
  const rand = mulberry32(seed)
  ctx.fillStyle = '#b3865f'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 0.6 + rand() * 2.6
    const l = 0.5 + rand() * 0.5
    ctx.fillStyle = `rgba(${Math.round(120 * l + 40)},${Math.round(86 * l + 28)},${Math.round(58 * l + 18)},0.5)`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // 拉坯留下的细密旋纹
  for (let i = 0; i < 90; i++) {
    const y = rand() * 512
    ctx.strokeStyle = `rgba(90,60,40,${0.04 + rand() * 0.09})`
    ctx.lineWidth = 0.6 + rand() * 1.6
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 2)
    ctx.stroke()
  }
  return finish(c, 2)
}

/** 深色木料 */
export function woodTexture(seed = 3): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(512)
  const rand = mulberry32(seed)
  ctx.fillStyle = '#3c261a'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 140; i++) {
    const y = rand() * 512
    ctx.strokeStyle = `rgba(${30 + rand() * 30},${18 + rand() * 18},${10 + rand() * 10},${0.25 + rand() * 0.5})`
    ctx.lineWidth = 0.8 + rand() * 4
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= 512; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.012 + i * 1.3) * 6)
    ctx.stroke()
  }
  for (let i = 0; i < 5; i++) {
    const y = rand() * 512
    ctx.strokeStyle = 'rgba(15,9,6,0.5)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(512, y)
    ctx.stroke()
  }
  return finish(c)
}

/** 轮盘顶面：同心圆 + 辐射刻线 */
export function wheelTexture(): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(512)
  ctx.fillStyle = '#5a3a26'
  ctx.fillRect(0, 0, 512, 512)
  const rand = mulberry32(9)
  for (let i = 0; i < 1600; i++) {
    const a = rand() * Math.PI * 2
    const r = rand() * 256
    ctx.fillStyle = `rgba(${20 + rand() * 40},${12 + rand() * 24},8,0.35)`
    ctx.fillRect(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 2, 2)
  }
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = `rgba(32,20,12,${0.2 + rand() * 0.3})`
    ctx.lineWidth = 1 + rand() * 2
    ctx.beginPath()
    ctx.arc(256, 256, 20 + i * 17, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    ctx.strokeStyle = 'rgba(25,15,9,0.22)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(256 + Math.cos(a) * 30, 256 + Math.sin(a) * 30)
    ctx.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250)
    ctx.stroke()
  }
  return finish(c)
}

/** 泥土 / 地面 */
export function earthTexture(seed = 5): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(512)
  const rand = mulberry32(seed)
  ctx.fillStyle = '#5b5138'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 1 + rand() * 5
    const g = 60 + rand() * 50
    ctx.fillStyle = `rgba(${g * 0.8},${g * 0.72},${g * 0.5},0.45)`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = 'rgba(30,26,16,0.25)'
    ctx.lineWidth = 1
    ctx.beginPath()
    const x = rand() * 512
    const y = rand() * 512
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rand() - 0.5) * 30, y + (rand() - 0.5) * 30)
    ctx.stroke()
  }
  return finish(c, 6)
}

/** 窑砖 */
export function brickTexture(seed = 7): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(512)
  const rand = mulberry32(seed)
  ctx.fillStyle = '#2b2422'
  ctx.fillRect(0, 0, 512, 512)
  const bh = 32
  const bw = 84
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 ? bw / 2 : 0
    for (let col = -1; col < 8; col++) {
      const x = col * bw + offset
      const y = row * bh
      const l = 40 + rand() * 26
      ctx.fillStyle = `rgb(${l + 18},${l + 6},${l})`
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4)
      ctx.fillStyle = `rgba(255,180,120,${rand() * 0.05})`
      ctx.fillRect(x + 4, y + 4, bw - 8, bh - 8)
    }
  }
  return finish(c)
}

/** 素坯（未上釉）的细腻质地 */
export function bisqueTexture(seed = 11): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(256)
  const rand = mulberry32(seed)
  ctx.fillStyle = '#e8ddc9'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const l = 190 + rand() * 55
    ctx.fillStyle = `rgba(${l},${l - 8},${l - 22},0.25)`
    ctx.beginPath()
    ctx.arc(rand() * 256, rand() * 256, 0.5 + rand() * 1.4, 0, Math.PI * 2)
    ctx.fill()
  }
  return finish(c, 2)
}

/** 柔光点，用于尘埃 / 火星 / 光晕 */
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)'): THREE.CanvasTexture {
  const { c, ctx } = canvas2d(128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, inner)
  g.addColorStop(0.35, inner)
  g.addColorStop(1, outer)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/* ------------------------------------------------------------------ */
/*  青花：标题场景的梅瓶                                                 */
/* ------------------------------------------------------------------ */

export function blueWhiteTexture(): THREE.CanvasTexture {
  const size = 1024
  const { c, ctx } = canvas2d(size)
  const rand = mulberry32(21)
  ctx.fillStyle = '#f1ecdd'
  ctx.fillRect(0, 0, size, size)

  // 釉面的细微不匀
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(210,200,175,${0.04 + rand() * 0.05})`
    const x = rand() * size
    const y = rand() * size
    ctx.beginPath()
    ctx.arc(x, y, 2 + rand() * 8, 0, Math.PI * 2)
    ctx.fill()
  }

  const blue = '#1b3d73'
  ctx.strokeStyle = blue
  ctx.fillStyle = blue

  // 上下弦纹
  const band = (y: number, w: number) => {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
    ctx.stroke()
  }
  band(96, 8)
  band(116, 3)
  band(920, 8)
  band(900, 3)

  // 回纹带
  ctx.lineWidth = 5
  for (let i = 0; i < 24; i++) {
    const x = i * 42.6
    const y = 40
    ctx.beginPath()
    ctx.moveTo(x, y + 26)
    ctx.lineTo(x, y)
    ctx.lineTo(x + 28, y)
    ctx.lineTo(x + 28, y + 18)
    ctx.lineTo(x + 10, y + 18)
    ctx.lineTo(x + 10, y + 8)
    ctx.stroke()
  }

  // 缠枝莲主纹
  const drawFlower = (cx: number, cy: number, r: number) => {
    ctx.lineWidth = 4
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.5, r * 0.24, a, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2)
    ctx.stroke()
  }
  const drawLeaf = (x: number, y: number, rot: number, s: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(s * 0.7, -s * 0.5, s * 1.4, -s * 0.1, s * 1.7, 0)
    ctx.bezierCurveTo(s * 1.3, s * 0.35, s * 0.6, s * 0.35, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < 6; i++) {
    const cx = 85 + i * 170
    const cy = 500 + Math.sin(i * 1.7) * 40
    // 藤蔓
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(cx - 85, cy + 90)
    ctx.bezierCurveTo(cx - 20, cy + 40, cx + 40, cy + 130, cx + 90, cy + 60)
    ctx.stroke()
    drawFlower(cx, cy, 52)
    drawLeaf(cx - 46, cy + 78, -0.5, 26)
    drawLeaf(cx + 42, cy - 48, 2.4, 22)
  }

  // 近足处的莲瓣
  ctx.lineWidth = 4
  for (let i = 0; i < 18; i++) {
    const x = i * 57
    ctx.beginPath()
    ctx.moveTo(x, 880)
    ctx.quadraticCurveTo(x + 28, 800, x + 56, 880)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x + 28, 812)
    ctx.lineTo(x + 28, 840)
    ctx.stroke()
  }

  return finish(c)
}

/** 宣纸底纹（用于 UI 面板的 subtle texture，不必进 GPU） */
export function paperDataUrl(): string {
  const { c, ctx } = canvas2d(256)
  const rand = mulberry32(33)
  ctx.fillStyle = '#efe6d3'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = `rgba(150,130,100,${rand() * 0.08})`
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1)
  }
  return c.toDataURL()
}

/* ------------------------------------------------------------------ */
/*  文字标牌                                                            */
/* ------------------------------------------------------------------ */

export function textSprite(text: string, opts: { color?: string; bg?: string; fontSize?: number } = {}) {
  const color = opts.color ?? '#f3e9d2'
  const bg = opts.bg ?? 'rgba(12,10,8,0.72)'
  const fontSize = opts.fontSize ?? 76
  const pad = 34
  const c = document.createElement('canvas')
  const ctx0 = c.getContext('2d')!
  const font = `${fontSize}px "Noto Serif SC","Songti SC",serif`
  ctx0.font = font
  const w = Math.ceil(ctx0.measureText(text).width) + pad * 2
  c.width = w
  c.height = fontSize + pad * 2
  const ctx = c.getContext('2d')!
  ctx.font = font
  ctx.fillStyle = bg
  roundRect(ctx, 2, 2, c.width - 4, c.height - 4, 18)
  ctx.fill()
  ctx.strokeStyle = 'rgba(201,162,39,0.45)'
  ctx.lineWidth = 2
  roundRect(ctx, 2, 2, c.width - 4, c.height - 4, 18)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, c.width / 2, c.height / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(c.width / 620, c.height / 620, 1)
  return sprite
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
