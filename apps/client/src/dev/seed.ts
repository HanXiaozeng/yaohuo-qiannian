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
  const params = new URLSearchParams(location.search)
  const dev = params.get('dev')
  if (!dev) return
  if (params.get('unlock')) {
    useGame.setState({ sCount: 1 })
    // 让 dev 预览也遵守主题解锁后的显示逻辑
    useGame.getState().setTheme(useGame.getState().theme)
  }
  const currentName = useGame.getState().nickname || '试窑人'
  if (useGame.getState().nickname !== currentName) useGame.getState().setNickname(currentName)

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
  const clay = evaluateClay({ stone: 65, kaolin: 30, glaze: 5, zijin: 0 }, { stone: 3, kaolin: 3, glaze: 3, zijin: 0 })
  const decoration = {
    dataUrl: demoDecoration(),
    strokes: 18,
    coverage: 0.32,
    score: 86,
    seal: '试窑',
    breakdown: { composition: 84, color: 88, brushwork: 82, balance: 90 },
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
    defects: [{ type: 'crackle', label: '冰裂 · 釉面开片细密', severity: 0.2 }],
    kiln: 'wood',
  }

  const defect = params.get('defect')
  const firingFinal: FiringResult =
    defect === 'explode'
      ? { ...firing, score: 35, grade: 'C', peak: 1385, outcome: '窑火过猛，器身炸裂，只剩一地碎片。', tint: '#efe4cf', roughness: 0.6, defects: [{ type: 'explode', label: '过火 · 窑内炸裂', severity: 0.9 }] }
      : defect === 'sag'
        ? { ...firing, score: 40, grade: 'C', peak: 1110, outcome: '火候不到，胎体发软，出窑时器身已经塌了。', tint: '#cdc7b8', roughness: 0.55, defects: [{ type: 'sag', label: '生烧 · 胎体发软塌陷', severity: 0.9 }] }
        : defect === 'yellow'
          ? { ...firing, score: 62, grade: 'C', reduction: 0.08, outcome: '氧化气氛过重，釉色泛黄发灰，少了那股明艳。', tint: '#c7b58e', roughness: 0.25, defects: [{ type: 'yellow', label: '还原不足 · 釉色泛黄发灰', severity: 0.7 }, { type: 'crackle', label: '冰裂 · 釉面开片细密', severity: 0.2 }] }
          : defect === 'black'
            ? { ...firing, score: 58, grade: 'C', reduction: 0.98, outcome: '还原过重，釉面吸烟发黑，像蒙了一层烟灰。', tint: '#6f6558', roughness: 0.32, defects: [{ type: 'black', label: '还原过重 · 釉面吸烟发黑', severity: 0.8 }] }
            : defect === 'crack'
              ? { ...firing, score: 50, grade: 'C', peak: 1348, outcome: '升温过急、火候过猛，釉面惊裂，器身微塌。', tint: '#efe7d4', roughness: 0.45, defects: [{ type: 'crack', label: '过火 · 釉面惊裂', severity: 0.75 }, { type: 'crackle', label: '冰裂 · 釉面开片细密', severity: 0.35 }] }
              : firing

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
      firing: firingFinal,
    })
  } else if (dev === 'gallery') {
    useGame.setState({ ...base, stage: 'gallery' })
  }
}
