import * as THREE from 'three'

/**
 * 封面梅瓶的青花纹样。
 * 注意：LatheGeometry 的 v 从器底走到器口，外壁大约只占画布的下半幅（y 512–1024），
 * 所以主纹样都画在这个区间里，才能落在瓶身上。
 */
export function titleVaseTexture(): THREE.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')!
  const rand = (() => {
    let s = 20240101
    return () => {
      s = (s * 1103515245 + 12345) % 2147483648
      return s / 2147483648
    }
  })()

  ctx.fillStyle = '#f3eee0'
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(214,204,182,${0.03 + rand() * 0.05})`
    ctx.beginPath()
    ctx.arc(rand() * S, rand() * S, 2 + rand() * 10, 0, Math.PI * 2)
    ctx.fill()
  }

  const blue = '#193a6d'
  const soft = 'rgba(25,58,109,0.55)'
  ctx.strokeStyle = blue
  ctx.fillStyle = blue
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const hline = (y: number, w: number) => {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(S, y)
    ctx.stroke()
  }

  // 口沿双弦纹
  hline(530, 11)
  hline(552, 3.5)

  // 肩部如意云头
  for (let i = 0; i < 8; i++) {
    const cx = i * (S / 8) + S / 16
    const cy = 610
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(cx - 52, cy + 18)
    ctx.bezierCurveTo(cx - 56, cy - 26, cx - 12, cy - 40, cx, cy - 8)
    ctx.bezierCurveTo(cx + 12, cy - 40, cx + 56, cy - 26, cx + 52, cy + 18)
    ctx.stroke()
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx - 24, cy + 20, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + 24, cy + 20, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy - 4)
    ctx.lineTo(cx, cy + 26)
    ctx.stroke()
  }

  // 腹部缠枝莲
  const flower = (cx: number, cy: number, r: number) => {
    ctx.strokeStyle = blue
    ctx.lineWidth = 7
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58, r * 0.52, r * 0.24, a, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.98, 0, Math.PI * 2)
    ctx.stroke()
    // 花心点
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2 + 0.3
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * r * 0.34, cy + Math.sin(a) * r * 0.34, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const leaf = (x: number, y: number, rot: number, s: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(s * 0.7, -s * 0.62, s * 1.5, -s * 0.34, s * 1.9, 0)
    ctx.bezierCurveTo(s * 1.4, s * 0.44, s * 0.6, s * 0.4, 0, 0)
    ctx.fill()
    ctx.strokeStyle = 'rgba(243,238,224,0.75)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(s * 0.15, 0)
    ctx.lineTo(s * 1.7, 0)
    ctx.stroke()
    ctx.restore()
  }

  // 主藤
  ctx.strokeStyle = blue
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(0, 820)
  for (let i = 0; i <= 8; i++) {
    const x = i * (S / 8)
    ctx.quadraticCurveTo(x + 30, 700 + (i % 2) * 90, x + 64, 770 + (i % 2) * 30)
  }
  ctx.stroke()

  for (let i = 0; i < 4; i++) {
    const cx = i * (S / 4) + S / 8
    flower(cx, 770 + (i % 2 === 0 ? 0 : 24), 74)
    leaf(cx - 70, 806, -0.45, 34)
    leaf(cx + 64, 726, 2.5, 30)
  }

  // 下腹双弦纹
  hline(884, 11)
  hline(902, 3.5)

  // 近足莲瓣
  ctx.strokeStyle = blue
  ctx.lineWidth = 6
  for (let i = 0; i < 20; i++) {
    const x = i * (S / 20)
    ctx.beginPath()
    ctx.moveTo(x + 6, 1006)
    ctx.quadraticCurveTo(x + 26, 918, x + 46, 1006)
    ctx.stroke()
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + 26, 996)
    ctx.lineTo(x + 26, 952)
    ctx.stroke()
    ctx.lineWidth = 6
  }

  // 淡淡的釉色晕染
  const wash = ctx.createLinearGradient(0, 512, 0, 1024)
  wash.addColorStop(0, 'rgba(40,70,120,0.05)')
  wash.addColorStop(0.55, 'rgba(255,255,255,0)')
  wash.addColorStop(1, 'rgba(40,70,120,0.08)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 512, S, 512)

  // 极细的开片
  ctx.strokeStyle = 'rgba(120,110,90,0.10)'
  ctx.lineWidth = 1
  for (let i = 0; i < 20; i++) {
    ctx.beginPath()
    let x = rand() * S
    let y = 520 + rand() * 490
    ctx.moveTo(x, y)
    for (let k = 0; k < 4; k++) {
      x += (rand() - 0.5) * 50
      y += (rand() - 0.5) * 50
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  void soft

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}
