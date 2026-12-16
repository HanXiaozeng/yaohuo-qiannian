/**
 * 纯逻辑自检：器型/烧成评分。运行：node scripts/test-vessel.ts
 */
import {
  blankVessel,
  evaluateFiring,
  evaluateForm,
  finalGrade,
  gradeOf,
  openVessel,
  raiseVessel,
  sampleProfile,
  shapeVessel,
  vesselStats,
} from '../apps/client/src/game/vessel.ts'
import { formSpecs } from '../apps/client/src/game/data.ts'
import type { FiringSample } from '../apps/client/src/game/types.ts'

let failures = 0
const check = (name: string, ok: boolean, extra = '') => {
  if (!ok) failures++
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`)
}

// 1. 素坯 + 开口
let pts = blankVessel()
let st = vesselStats(pts, 10)
check('素坯未开口', !st.hollow)
pts = openVessel(pts, 2.6)
st = vesselStats(pts, 10)
check('开口后成为空心坯', st.hollow, `壁厚 ${st.wallMin.toFixed(2)}cm`)

// 2. 提拉到 32cm
const raised = raiseVessel(pts, 3.2)
st = vesselStats(raised, 32)
check('提拉后壁厚仍 > 0.2cm', st.wallMin > 0.2, `${st.wallMin.toFixed(2)}cm`)
check('提拉后器身变窄', st.belly < vesselStats(pts, 10).belly, `腹径 ${st.belly.toFixed(1)}cm`)

// 3. 塑形：肩部外推
let shaped = raised
for (let i = 0; i < 3; i++) shaped = shapeVessel(shaped, 0.68, 3.2)
st = vesselStats(shaped, 32)
check('塑形后腹部更饱满', st.belly > vesselStats(raised, 32).belly, `腹径 ${st.belly.toFixed(1)}cm`)

const form = evaluateForm(shaped, 32, formSpecs.meiping)
let rmse = 0
let count = 0
const bellyR = Math.max(...shaped.map((p) => p.ro))
for (let i = 2; i < shaped.length - 2; i++) {
  const want = sampleProfile(formSpecs.meiping.profile, shaped[i].t)
  const got = shaped[i].ro / bellyR
  rmse += (want - got) ** 2
  count++
}
rmse = Math.sqrt(rmse / count)
console.log('  RMSE:', rmse.toFixed(3), 'shape:', Math.round(100 - rmse * 320))
check('器型评分在合理区间', form.score > 0 && form.score <= 100, `${form.score} 分 ${form.grade} 级`)
check('S 90 / S+ 95 评级阈值', gradeOf(90) === 'S' && gradeOf(94) === 'S' && gradeOf(95) === 'S+' && finalGrade(95) === 'S+', `90=${gradeOf(90)} 94=${gradeOf(94)} 95=${gradeOf(95)} 89=${gradeOf(89)}`)
console.log(
  '  剖面统计：',
  `高 ${form.stats.height} 腹 ${form.stats.belly.toFixed(1)} 口径比 ${form.stats.mouthRatio.toFixed(2)} 壁 ${form.stats.wallMin.toFixed(2)} 起伏 ${form.stats.smoothness.toFixed(2)}`,
)
console.log('  评语：', form.notes.slice(0, 3).join(' / '))

// 4. 烧成：沿火路曲线 + 微偏差
const makeSamples = (peak: number, airLow: number): FiringSample[] => {
  const out: FiringSample[] = []
  for (let m = 0; m <= 240; m += 1) {
    let t: number
    if (m <= 210) t = 20 + (m / 210) * (Math.min(peak, 1300) - 20)
    else t = Math.max(900, peak - ((m - 210) / 30) * (peak - 900))
    out.push({ m, temp: t, fuel: 0.8, air: m > 120 && m < 210 ? airLow : 0.4 })
  }
  return out
}
const good = evaluateFiring(makeSamples(1300, 0.1), 'qinghua', 240)
check('稳定升温可及格', good.score >= 70, `${good.score} 分 · ${good.outcome}`)
const over = evaluateFiring(makeSamples(1390, 0.6), 'qinghua', 240)
check('过火/氧化被识别', over.score < good.score && over.notes.length > 0, `${over.score} 分 · ${over.outcome}`)
console.log('  过火评语：', over.notes.slice(0, 3).join(' / '))

if (failures) {
  console.error(`\n${failures} 项检查未通过`)
  process.exit(1)
}
console.log('\n全部通过。')
