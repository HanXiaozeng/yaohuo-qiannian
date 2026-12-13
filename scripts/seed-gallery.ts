/**
 * 为展馆生成两件示范作品（陈师傅 / 阿棠）。
 * 缩略图为游戏内真实渲染截取，存于 scripts/assets。
 * 用法：先启动服务端，再 node scripts/seed-gallery.ts
 */
import { readFileSync, existsSync } from 'node:fs'

const BASE = process.env.SERVER || 'http://127.0.0.1:8787'

const asset = (name: string) => {
  const url = new URL(`./assets/${name}`, import.meta.url)
  if (!existsSync(url)) return null
  return 'data:image/jpeg;base64,' + readFileSync(url).toString('base64')
}

const fallbackSvg =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="675"><rect width="900" height="675" fill="#12100c"/><ellipse cx="450" cy="600" rx="180" ry="24" fill="#000" opacity="0.5"/><path d="M405 110 L495 110 C500 150 560 220 600 320 C640 430 600 580 560 590 L340 590 C300 580 260 430 300 320 C340 220 400 150 405 110Z" fill="#f4efe2"/><path d="M330 470 Q450 520 570 470" stroke="#12315c" stroke-width="8" fill="none"/><circle cx="450" cy="390" r="46" stroke="#12315c" stroke-width="6" fill="none"/></svg>',
    'utf8',
  ).toString('base64')

const works = [
  {
    author: '陈师傅',
    title: '青花·梅瓶',
    glaze: 'qinghua',
    form: 'meiping',
    score: 92,
    grade: 'S',
    thumb: asset('meiping.jpg') ?? fallbackSvg,
  },
  {
    author: '阿棠',
    title: '影青·小罐（习作）',
    glaze: 'yingqing',
    form: 'guan',
    score: 61,
    grade: 'C',
    thumb: asset('yingqing.jpg') ?? fallbackSvg,
  },
]

async function main() {
  const existing = await (await fetch(`${BASE}/api/works`)).json()
  if (existing.works.some((w: { author: string }) => w.author === '陈师傅' || w.author === '阿棠')) {
    console.log('示范作品已存在，跳过。')
    return
  }
  for (const w of works) {
    const session = await (
      await fetch(`${BASE}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: w.author }),
      })
    ).json()
    const body = {
      title: w.title,
      glaze: w.glaze,
      form: w.form,
      score: w.score,
      grade: w.grade,
      thumb: w.thumb,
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
