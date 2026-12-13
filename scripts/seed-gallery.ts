/**
 * 为展馆生成两件示范作品（陈师傅 / 阿棠），便于展演。
 * 用法：先启动服务端，再 node scripts/seed-gallery.mjs
 */
const BASE = process.env.SERVER || 'http://127.0.0.1:8787'

const svg = (title: string, opts: { base: string; pigment: string; bg: string; glaze: string }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="675" viewBox="0 0 900 675">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="72%">
      <stop offset="0" stop-color="${opts.bg}"/><stop offset="1" stop-color="#070605"/>
    </radialGradient>
    <linearGradient id="body" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${opts.base}" stop-opacity="0.75"/>
      <stop offset="0.45" stop-color="#fdfaf1"/>
      <stop offset="1" stop-color="${opts.base}" stop-opacity="0.8"/>
    </linearGradient>
    <radialGradient id="light" cx="50%" cy="0%" r="80%">
      <stop offset="0" stop-color="#ffd9a0" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="900" height="675" fill="url(#bg)"/>
  <rect width="900" height="675" fill="url(#light)"/>
  <ellipse cx="450" cy="600" rx="210" ry="26" fill="#000" opacity="0.55"/>
  <path d="M450 92 C486 92 502 116 504 152 C508 214 590 300 590 420 C590 530 530 590 450 590 C370 590 310 530 310 420 C310 300 392 214 396 152 C398 116 414 92 450 92Z" fill="url(#body)"/>
  <path d="M330 430 Q450 486 570 430" stroke="${opts.pigment}" stroke-width="8" fill="none"/>
  <path d="M334 465 Q450 520 566 465" stroke="${opts.pigment}" stroke-width="4" fill="none"/>
  <g stroke="${opts.pigment}" stroke-width="6" fill="none">
    <circle cx="450" cy="352" r="62"/>
    <ellipse cx="450" cy="352" rx="26" ry="62"/>
    <ellipse cx="450" cy="352" rx="62" ry="26"/>
  </g>
  <g fill="${opts.pigment}">
    <circle cx="450" cy="352" r="10"/>
    <circle cx="360" cy="300" r="6"/><circle cx="540" cy="396" r="6"/>
  </g>
  <text x="450" y="648" fill="#c9a227" font-family="'Noto Serif SC','Songti SC',serif" font-size="26" text-anchor="middle" letter-spacing="8">${title}</text>
</svg>`

const works = [
  {
    author: '陈师傅',
    title: '青花·梅瓶',
    glaze: 'qinghua',
    form: 'meiping',
    score: 92,
    grade: 'S',
    svg: svg('青花 · 梅瓶', { base: '#c9d6e6', pigment: '#1d3f78', bg: '#241d16', glaze: 'qinghua' }),
  },
  {
    author: '阿棠',
    title: '青瓷·玉壶春',
    glaze: 'qingci',
    form: 'yuhuchun',
    score: 84,
    grade: 'A',
    svg: svg('青瓷 · 玉壶春', { base: '#cfdccb', pigment: '#5d7f63', bg: '#1a201a', glaze: 'qingci' }),
  },
]

async function main() {
  const existing = await (await fetch(`${BASE}/api/works`)).json()
  if (existing.works.some((w: { author: string }) => w.author === '陈师傅' || w.author === '阿棠')) {
    console.log('示范作品已存在，跳过。')
    return
  }
  for (const w of works) {
    const session = await (await fetch(`${BASE}/api/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: w.author }),
    })).json()
    const body = {
      title: w.title,
      glaze: w.glaze,
      form: w.form,
      score: w.score,
      grade: w.grade,
      thumb: 'data:image/svg+xml;base64,' + Buffer.from(w.svg, 'utf8').toString('base64'),
      profile: [],
    }
    const res = await fetch(`${BASE}/api/works`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(await res.text())
    const created = await res.json()
    console.log('已入藏：', created.work.title, created.work.grade, created.work.score)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
