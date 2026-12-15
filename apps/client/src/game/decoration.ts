import type { DecoBreakdown, Glaze } from './types.ts'

/** 绘瓷画面的可量化特征；由 DecorateScene 在导出时计算 */
export interface DecoAnalysis {
  /** 外壁可绘区域的着色覆盖率 0..1 */
  coverage: number
  /** 有效笔画当量（印章/纹样折算） */
  strokes: number
  stampCount: number
  /** 使用过的笔法种类 */
  kinds: string[]
  seal: boolean
  /** 浮雕覆盖（相对外壁面积）0..1 */
  relief: number
  /** 画面上下四段的疏密均衡 0..1 */
  balance: number
  /** 主色相数量（分桶） */
  hues: number
  /** 已着色像素的平均饱和度 0..1 */
  saturation: number
  /** 与釉色的平均色差 0..1 */
  contrast: number
}

export interface DecoEvaluation {
  score: number
  breakdown: DecoBreakdown
  notes: string[]
}

export function evaluateDecoration(a: DecoAnalysis, glaze: Glaze): DecoEvaluation {
  const notes: string[] = []
  const coverScore = a.coverage < 0.005 ? 0 : 100 - Math.abs(a.coverage - 0.18) * 240
  const stampScore = Math.min(100, a.stampCount * 18 + a.strokes * 2.2)
  let composition = coverScore * 0.58 + a.balance * 100 * 0.27 + stampScore * 0.15

  // 配色：主色不过三；有金彩/印章作点睛更好
  let harmony = 78
  if (a.hues <= 1) harmony = 80
  else if (a.hues === 2) harmony = 96
  else if (a.hues === 3) harmony = 88
  else harmony = 70
  if (glaze.id === 'langyao' || glaze.id === 'jilan' || glaze.id === 'tianbai') harmony += 4
  harmony = Math.min(100, harmony)
  const satScore = a.saturation < 0.08 ? 50 : Math.min(100, 60 + a.saturation * 160)
  const contrastScore = a.contrast < 0.06 ? 40 : Math.min(100, 55 + a.contrast * 170)
  const color = harmony * 0.42 + satScore * 0.26 + contrastScore * 0.32

  const kindScore = Math.min(100, a.kinds.length * 22)
  const reliefScore = Math.min(100, a.relief * 520)
  const brushwork = Math.min(100, a.strokes * 3 + kindScore * 0.35 + reliefScore * 0.25 + a.stampCount * 6)
  const balance = a.balance * 100

  let score = composition * 0.28 + color * 0.27 + brushwork * 0.25 + balance * 0.2
  if (a.seal) score += 4
  if (a.coverage < 0.03) score = Math.min(score, 48)
  if (a.strokes < 4) score = Math.min(score, 66)
  if (a.coverage > 0.52) score = Math.min(score, 78)
  if (a.kinds.length > 3) score += 2
  score = Math.max(0, Math.min(96, score))

  if (a.coverage < 0.04) notes.push('画面几乎留白，纹样没有立住。')
  else if (a.coverage > 0.45) notes.push('满工满绘，稍显拥挤，留一点白会更透气。')
  else if (a.balance < 0.45) notes.push('纹样挤在一处，器身上下轻重失衡。')
  else notes.push('疏密有致，留白得宜。')

  if (a.hues > 3) notes.push('颜色偏杂，青花讲究一色之中见浓淡。')
  else if (a.saturation < 0.1) notes.push('颜色太淡，钴料没有吃进坯里。')
  else notes.push('配色克制，色相与釉面相处得宜。')

  if (a.strokes < 6) notes.push('笔意略少，可以再补几笔。')
  else if (a.kinds.length >= 3) notes.push('勾线、分水、点染并用，笔法有层次。')
  else notes.push('笔法尚单一，可试试分水或点染。')

  if (a.relief > 0.004) notes.push('表面有堆刻起伏，光下见刀痕。')
  if (a.seal) notes.push('器底落款，是属于自己的印记。')

  const breakdown: DecoBreakdown = {
    composition: Math.round(composition),
    color: Math.round(color),
    brushwork: Math.round(brushwork),
    balance: Math.round(balance),
  }

  return { score: Math.round(score), breakdown, notes }
}
