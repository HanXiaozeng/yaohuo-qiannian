/**
 * 演示直达：?dev=clay|wheel|decorate|kiln|reveal
 * 仅用于展演与联调，不写入任何 UI，普通访问不会触发。
 */
import { useGame } from '../state/store.ts'
import { evaluateForm, sampleProfile } from '../game/vessel.ts'
import { evaluateClay, formSpecs } from '../game/data.ts'
import type { FiringResult, FormResult, ShellPoint } from '../game/types.ts'

function demoDecoration(): string {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 1024
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f5f2e8'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.strokeStyle = '#1d3f78'
  ctx.fillStyle = 'rgba(29,63,120,0.16)'
  ctx.lineCap = 'round'
  const band = (y: number, w: number) => {
    ctx.strokeStyle = '#1d3f78'
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(1024, y)
    ctx.stroke()
  }
  band(566, 9)
  band(586, 3)
  band(1004, 9)
  band(984, 3)
  for (let i = 0; i < 5; i++) {
    const cx = i * 205 + 102
    const cy = 770 + (i % 2) * 22
    ctx.strokeStyle = '#1d3f78'
    ctx.lineWidth = 6
    for (let p = 0; p < 7; p++) {
      const a = (p / 7) * Math.PI * 2
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26, 25, 11, a, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(cx, cy, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.lineWidth = 4
    ctx.moveTo(cx - 58, cy + 44)
    ctx.quadraticCurveTo(cx, cy + 74, cx + 58, cy + 44)
    ctx.stroke()
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 51
    ctx.strokeStyle = '#1d3f78'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + 6, 1008)
    ctx.quadraticCurveTo(x + 25, 930, x + 44, 1008)
    ctx.stroke()
  }
  return c.toDataURL('image/jpeg', 0.9)
}

export function applyDevSeed() {
  const dev = new URLSearchParams(location.search).get('dev')
  if (!dev) return

  const height = 32
  const spec = formSpecs.meiping
  const bellyR = 8.6
  const points: ShellPoint[] = []
  for (let i = 0; i < 48; i++) {
    const t = i / 47
    const norm = sampleProfile(spec.profile, t)
    const ro = norm * bellyR
    const ri = t > 0.055 ? Math.max(0, ro - 0.62) : 0
    points.push({ t, ro, ri })
  }
  const formResult: FormResult = evaluateForm(points, height, spec)
  const clay = evaluateClay({ stone: 65, kaolin: 30, glaze: 5 }, { stone: 3, kaolin: 3, glaze: 3 })
  const decoration = {
    dataUrl: demoDecoration(),
    strokes: 18,
    coverage: 0.32,
    score: 86,
  }
  const firing: FiringResult = {
    score: 88,
    grade: 'A',
    peak: 1302,
    reduction: 0.58,
    duration: 240,
    notes: ['火候正好，釉面熔融莹润。', '还原气氛恰当，发色明艳。'],
    tint: '#ffffff',
    roughness: 0.07,
    outcome: '青花发色明艳，釉面莹润如玉。',
  }

  const introSeen = { clay: true, wheel: true, decorate: true, kiln: true, reveal: true }
  const base = {
    clay,
    introSeen,
    nickname: useGame.getState().nickname || '试窑人',
  }

  if (dev === 'clay') {
    useGame.setState({ ...base, stage: 'clay' })
  } else if (dev === 'wheel') {
    useGame.setState({ ...base, stage: 'wheel', vessel: { points, height }, formId: 'meiping' })
  } else if (dev === 'decorate') {
    useGame.setState({
      ...base,
      stage: 'decorate',
      vessel: { points, height },
      formResult,
      formId: 'meiping',
      glazeId: 'qinghua',
      decoration: null,
    })
  } else if (dev === 'kiln') {
    useGame.setState({
      ...base,
      stage: 'kiln',
      vessel: { points, height },
      formResult,
      formId: 'meiping',
      glazeId: 'qinghua',
      decoration,
    })
  } else if (dev === 'reveal') {
    useGame.setState({
      ...base,
      stage: 'reveal',
      vessel: { points, height },
      formResult,
      formId: 'meiping',
      glazeId: 'qinghua',
      decoration,
      firing,
    })
  } else if (dev === 'gallery') {
    useGame.setState({ ...base, stage: 'gallery' })
  }
}
