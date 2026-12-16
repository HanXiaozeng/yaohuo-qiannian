import * as THREE from 'three'

/** 印章统一使用的字库：预览与器底贴图必须是同一套，避免浏览器回退到不同字体 */
const SEAL_FONT = '"Noto Serif SC", "Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif'

/** 画一面完整的底款印章（512×512，透明外框） */
export function drawSealCanvas(text: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 512, 512)
  const chars = Array.from(text.trim()).slice(0, 4)
  const x = 88
  const y = 88
  const s = 336
  const r = 46
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + s, y, x + s, y + s, r)
  ctx.arcTo(x + s, y + s, x, y + s, r)
  ctx.arcTo(x, y + s, x, y, r)
  ctx.arcTo(x, y, x + s, y, r)
  ctx.closePath()
  ctx.fillStyle = 'rgba(164, 38, 24, 0.94)'
  ctx.fill()
  ctx.lineWidth = 12
  ctx.strokeStyle = 'rgba(245, 228, 200, 0.92)'
  ctx.stroke()
  ctx.fillStyle = 'rgba(247, 235, 214, 0.96)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (chars.length <= 2) {
    ctx.font = `${chars.length <= 1 ? 190 : 150}px ${SEAL_FONT}`
    chars.forEach((ch, i) => {
      ctx.fillText(ch, 256, chars.length === 1 ? 258 : 190 + i * 150)
    })
  } else {
    ctx.font = `104px ${SEAL_FONT}`
    const positions: Array<[number, number]> = [
      [180, 180],
      [332, 180],
      [180, 332],
      [332, 332],
    ]
    chars.forEach((ch, i) => ctx.fillText(ch, positions[i][0], positions[i][1]))
  }
  return c
}

/** 生成底款印章贴图：朱红印面 + 阴刻文字（最多 4 字） */
export function makeSealTexture(text: string): THREE.CanvasTexture {
  const c = drawSealCanvas(text)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** 设置面板里的印章预览：直接复刻同一张画布，保证字体、字数排版都与器底一致 */
export function sealPreviewDataUrl(text: string): string {
  const full = drawSealCanvas(text)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  // 裁到印章边框附近，预览只留一点透明边，看的仍是同一套字形与排布
  ctx.drawImage(full, 80, 80, 352, 352, 0, 0, 512, 512)
  return c.toDataURL('image/png')
}

/** 底部印章贴片（贴在器底，法线朝下） */
export function createSealDecal(text: string, size: number) {
  const tex = makeSealTexture(text)
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat)
  mesh.rotation.x = Math.PI / 2
  mesh.userData.sealTexture = tex
  return mesh
}
