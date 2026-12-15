import type { DecorationResult, Defect, FormResult, FormSpec, FiringResult, FiringSample, GlazeId, Grade, KilnId, ShellPoint } from './types.ts'
import { clamp } from './data.ts'

/* ------------------------------------------------------------------ */
/*  器型：剖面编辑                                                       */
/* ------------------------------------------------------------------ */

export const LEVELS = 48

export function blankVessel(): ShellPoint[] {
  const pts: ShellPoint[] = []
  for (let i = 0; i < LEVELS; i++) {
    const t = i / (LEVELS - 1)
    // 一坨泥：底部略宽，顶部收圆
    const ro = 5.2 - 1.5 * Math.pow(t, 1.9) + 0.22 * Math.sin(t * Math.PI)
    pts.push({ t, ro, ri: 0 })
  }
  return pts
}

export function profileHeightScale(pts: ShellPoint[]): number {
  return pts[pts.length - 1]?.ro ?? 0
}

/** 提拉：整体长高，器壁变薄；半径只作温和收缩（真实拉坯中泥料会重新分布） */
export function raiseVessel(pts: ShellPoint[], k: number): ShellPoint[] {
  const f = Math.pow(k, 0.28)
  const wallScale = Math.sqrt(k)
  const opened = pts.some((p) => p.ri > 0.05)
  return pts.map((p) => {
    const ro = p.ro / f
    const wall = (p.ro - p.ri) / wallScale
    return { t: p.t, ro, ri: opened ? Math.max(0, ro - Math.max(0.14, wall)) : 0 }
  })
}

/** 在某个高度塑形：delta>0 外推，delta<0 内收 */
export function shapeVessel(pts: ShellPoint[], t: number, delta: number): ShellPoint[] {
  const sigma = 0.085
  return pts.map((p) => {
    const d = p.t - t
    const w = Math.exp(-(d * d) / (2 * sigma * sigma))
    const k = delta * w
    const maxR = 9.5
    const ro = clamp(p.ro + k, 0.55, maxR)
    const wallNow = p.ri > 0.02 ? p.ro - p.ri : 0
    let ri = p.ri > 0.02 ? clamp(ro - Math.max(0.2, wallNow), 0, ro - 0.2) : 0
    return { t: p.t, ro, ri }
  })
}

/** 开口：从顶部向下掏出内腔，并把口沿收到 mouthR */
export function openVessel(pts: ShellPoint[], mouthR: number): ShellPoint[] {
  const top = pts[pts.length - 1].ro
  const target = clamp(mouthR, 0.9, top * 0.96)
  const wall = 1.15
  return pts.map((p) => {
    const w = smoothstep(0.72, 1, p.t)
    const ro = p.ro * (1 - w) + target * w
    const inner = p.t > 0.045 ? Math.max(0, ro - wall) : 0
    return { t: p.t, ro, ri: inner }
  })
}

/** 修整：局部平滑，去掉手抖的棱 */
export function smoothVessel(pts: ShellPoint[], around = 0.5, strength = 1): ShellPoint[] {
  let cur = pts.map((p) => ({ ...p }))
  for (let pass = 0; pass < 3; pass++) {
    const next = cur.map((p) => ({ ...p }))
    for (let i = 1; i < cur.length - 1; i++) {
      const d = Math.abs(cur[i].t - around)
      const w = Math.exp(-(d * d) / (2 * 0.2 * 0.2)) * 0.55 * strength
      next[i].ro = cur[i].ro * (1 - w) + (cur[i - 1].ro + cur[i + 1].ro) * 0.5 * w
      if (cur[i].ri > 0.02) {
        next[i].ri = cur[i].ri * (1 - w) + (cur[i - 1].ri + cur[i + 1].ri) * 0.5 * w
      }
    }
    cur = next
  }
  return cur
}

export function vesselStats(pts: ShellPoint[], height: number) {
  const belly = Math.max(...pts.map((p) => p.ro * 2))
  const hollowPts = pts.filter((p) => p.ri > 0.02)
  const walls = hollowPts.map((p) => p.ro - p.ri)
  const wallMin = walls.length ? Math.min(...walls) : 99
  const wallAvg = walls.length ? walls.reduce((a, b) => a + b, 0) / walls.length : 99
  const bellyR = belly / 2
  const mouthRatio = pts[pts.length - 1].ro / bellyR
  let curve = 0
  for (let i = 1; i < pts.length - 1; i++) {
    curve += Math.abs(pts[i - 1].ro - 2 * pts[i].ro + pts[i + 1].ro)
  }
  return {
    height,
    belly,
    mouthRatio,
    wallMin,
    wallAvg,
    smoothness: curve,
    hollow: hollowPts.length > 4,
  }
}

/* ------------------------------------------------------------------ */
/*  器型评分                                                             */
/* ------------------------------------------------------------------ */

export function evaluateForm(pts: ShellPoint[], height: number, spec: FormSpec): FormResult {
  const notes: string[] = []
  const stats = vesselStats(pts, height)
  const bellyR = Math.max(0.001, stats.belly / 2)
  const topR = pts[pts.length - 1].ro

  // 形状匹配
  let rmse = 0
  let n = 0
  for (let i = 2; i < pts.length - 2; i++) {
    const t = pts[i].t
    const want = sampleProfile(spec.profile, t)
    const got = pts[i].ro / bellyR
    const d = want - got
    rmse += d * d
    n++
  }
  rmse = Math.sqrt(rmse / Math.max(1, n))
  const shapeScore = clamp(100 - rmse * 220, 0, 100)
  if (rmse > 0.09) notes.push('轮廓与器型谱相去较远，肩腹的转折还不够利落。')
  else if (rmse < 0.04) notes.push('轮廓合度，线条与器型谱几乎重合。')

  // 高度
  const [hMin, hMax] = spec.height
  let heightScore = 100
  if (height < hMin) heightScore = clamp(100 - (hMin - height) * 14, 0, 100)
  if (height > hMax) heightScore = clamp(100 - (height - hMax) * 14, 0, 100)
  if (height < hMin) notes.push(`器身偏矮，${spec.name}通常高 ${hMin}–${hMax} 厘米。`)
  if (height > hMax) notes.push(`器身偏高，${spec.name}讲究亭匀，过高则失稳重。`)

  // 口沿比例
  const wantMouth = sampleProfile(spec.profile, 1)
  const mouthDiff = Math.abs(stats.mouthRatio - wantMouth)
  const mouthScore = clamp(100 - mouthDiff * 260, 0, 100)
  if (mouthDiff > 0.08) notes.push(`口沿比例偏差，应有约 ${Math.round(wantMouth * 100)}% 的腹径。`)

  // 壁厚
  let wallScore = 100
  if (!stats.hollow) {
    wallScore = 10
    notes.push('还没有开口，坯体仍是实心的。')
  } else if (stats.wallMin < 0.28) {
    wallScore = clamp(stats.wallMin * 90, 0, 60)
    notes.push('坯壁过薄，手指几乎透光，入窑极易塌陷。')
  } else if (stats.wallMin > 3.2) {
    wallScore = 70
    notes.push('胎体厚重，手感沉滞，失了瓷器的轻盈。')
  } else if (stats.wallMin >= 0.45 && stats.wallMin <= 1.9) {
    notes.push('壁厚均匀，是能入窑的好坯。')
  }

  // 顺滑
  const smoothScore = clamp(100 - Math.max(0, stats.smoothness - 2.2) * 5, 0, 100)
  if (smoothScore < 65) notes.push('坯面起伏不匀，转轮上再修一修。')

  const score = clamp(
    shapeScore * 0.42 + heightScore * 0.16 + mouthScore * 0.12 + wallScore * 0.16 + smoothScore * 0.14,
    0,
    100,
  )

  return { score: Math.round(score), grade: gradeOf(score), stats, notes }
}

/** 全流程综合评分。烧成失败与严重缺陷会压住整件器物的品级。 */
export function finalScore(form: FormResult, clayScore: number, firing: FiringResult, decoration: DecorationResult) {
  const deco = decoration.score
  let score = form.score * 0.32 + clayScore * 0.07 + firing.score * 0.35 + deco * 0.26
  if (firing.score < 55) score = Math.min(score, 55)
  if (firing.score < 40) score = Math.min(score, 45)
  if (form.score < 45) score = Math.min(score, 60)
  if (deco < 40) score = Math.min(score, 65)
  const defects = firing.defects ?? []
  const worst = Math.max(0, ...defects.map((d) => d.severity))
  if (worst >= 0.6) score = Math.min(score, 62)
  if (defects.some((d) => d.type === 'explode' || d.type === 'sag')) score = Math.min(score, 50)
  return Math.round(clamp(score, 0, 100))
}

/** 系统化定级：S 需要全流程都优秀，且没有明显缺陷 */
export function finalGrade(form: FormResult, clayScore: number, firing: FiringResult, decoration: DecorationResult, score: number): Grade {
  let g = gradeOf(score)
  const worst = Math.max(0, ...(firing.defects ?? []).map((d) => d.severity))
  if (g === 'S') {
    const ok = form.score >= 84 && firing.score >= 84 && decoration.score >= 82 && clayScore >= 58 && worst < 0.32
    if (!ok) g = 'A'
  }
  if (g === 'A' && worst >= 0.6) g = 'B'
  return g
}

export function gradeOf(score: number): Grade {
  if (score >= 93) return 'S'
  if (score >= 83) return 'A'
  if (score >= 66) return 'B'
  return 'C'
}

export function sampleProfile(profile: Array<[number, number]>, t: number): number {
  if (t <= profile[0][0]) return profile[0][1]
  for (let i = 1; i < profile.length; i++) {
    if (t <= profile[i][0]) {
      const [t0, r0] = profile[i - 1]
      const [t1, r1] = profile[i]
      const k = (t - t0) / Math.max(1e-5, t1 - t0)
      return r0 + (r1 - r0) * k
    }
  }
  return profile[profile.length - 1][1]
}

/* ------------------------------------------------------------------ */
/*  烧成                                                                */
/* ------------------------------------------------------------------ */

export const IDEAL_CURVE: Array<[number, number]> = [
  [0, 20],
  [15, 90],
  [45, 320],
  [80, 600],
  [110, 780],
  [140, 960],
  [170, 1150],
  [195, 1270],
  [210, 1300],
  [225, 1300],
  [240, 900],
]

export function idealTempAt(minute: number): number {
  return sampleProfile(IDEAL_CURVE.map(([m, t]) => [m, t] as [number, number]), minute)
}

export function evaluateFiring(
  samples: FiringSample[],
  glaze: GlazeId,
  duration: number,
  kiln?: KilnId,
): FiringResult {
  const notes: string[] = []
  let peak = 0
  let peakMinute = 0
  let maxRamp = 0
  let prev: FiringSample | null = null
  let devSum = 0
  let devN = 0
  let reduceSum = 0
  let reduceN = 0
  const sealed = samples.some((s) => (s.sealed ?? 0) > 0.5)

  for (const s of samples) {
    if (s.temp > peak) {
      peak = s.temp
      peakMinute = s.m
    }
    if (prev) {
      const dt = Math.max(0.01, s.m - prev.m)
      const rate = (s.temp - prev.temp) / dt
      if (s.temp < 620 && rate > maxRamp) maxRamp = rate
    }
    if (s.m > 10 && s.m < 235) {
      devSum += Math.abs(s.temp - idealTempAt(s.m))
      devN++
    }
    if (s.temp > 980 && s.temp < 1320) {
      reduceSum += 1 - s.air
      reduceN++
    }
    prev = s
  }

  const meanDev = devN ? devSum / devN : 999
  const curveScore = clamp(100 - meanDev * 0.6, 0, 100)
  let reduction = reduceN ? reduceSum / reduceN : 0
  if (kiln === 'electric') reduction = Math.min(reduction, 0.32)

  let peakScore = 100
  if (peak < 1200) peakScore = 20
  else if (peak < 1260) peakScore = 70
  else if (peak > 1380) peakScore = 15
  else if (peak > 1340) peakScore = 55
  else if (peak > 1315) peakScore = 82

  let rampScore = 100
  if (maxRamp > 7.5) {
    rampScore = clamp(100 - (maxRamp - 7.5) * 18, 0, 100)
    notes.push('低温段升温过急，胎体中的结晶水来不及排出。')
  }

  let idealReduction: [number, number] = [0.3, 0.8]
  if (glaze === 'langyao' || glaze === 'youlihong') idealReduction = [0.62, 0.96]
  if (glaze === 'jilan') idealReduction = [0.4, 0.9]
  if (glaze === 'qingci' || glaze === 'yingqing' || glaze === 'tianqing') idealReduction = [0.28, 0.78]
  if (glaze === 'tianbai') idealReduction = [0.22, 0.7]

  let atmosphereScore = 100
  if (reduction < idealReduction[0]) {
    atmosphereScore = clamp(100 - (idealReduction[0] - reduction) * 220, 0, 100)
    notes.push('还原气氛不足，釉色偏氧化，发色容易灰暗发黄。')
  } else if (reduction > idealReduction[1]) {
    atmosphereScore = clamp(100 - (reduction - idealReduction[1]) * 180, 0, 100)
    notes.push('还原过重，釉面容易吸烟发黑。')
  }

  if (peak < 1200) notes.push('窑温不足，胎体没有烧结，敲之声哑——这是「生烧」。')
  if (peak > 1360) notes.push('过火，釉面开始流淌，器身随时会炸裂。')
  if (peak >= 1270 && peak <= 1330) notes.push('火候正好，釉面熔融莹润。')
  if (!sealed && samples.length && samples[samples.length - 1].temp > 1050) {
    notes.push('没有封窑退火，降温太快，釉面容易惊裂。')
  }

  let score = clamp(
    curveScore * 0.45 + peakScore * 0.25 + rampScore * 0.1 + atmosphereScore * 0.2,
    0,
    100,
  )
  if (peak > 1360 || peak < 1150) score = Math.min(score, 45)
  else if (peak < 1200) score = Math.min(score, 62)
  if (reduction < 0.12) score = Math.min(score, 55)

  /* ------------------------- 缺陷判定 ------------------------- */
  const defects: Defect[] = []
  if (peak < 1160) {
    defects.push({ type: 'sag', label: '生烧 · 胎体发软塌陷', severity: clamp((1240 - peak) / 110, 0.55, 1) })
  } else if (peak < 1235) {
    defects.push({ type: 'sag', label: '欠火 · 器身发软', severity: clamp((1245 - peak) / 120, 0.2, 0.6) })
  }
  if (peak > 1360) {
    defects.push({ type: 'explode', label: '过火 · 窑内炸裂', severity: clamp((peak - 1340) / 70, 0.55, 1) })
  } else if (peak > 1330) {
    defects.push({ type: 'crack', label: '过火 · 釉面惊裂', severity: clamp((peak - 1330) / 50, 0.15, 0.85) })
  }
  if (reduction < idealReduction[0] - 0.04) {
    defects.push({ type: 'yellow', label: '还原不足 · 釉色泛黄发灰', severity: clamp((idealReduction[0] - reduction) * 1.7, 0.12, 0.9) })
  }
  if (reduction > idealReduction[1] + 0.06) {
    defects.push({ type: 'black', label: '还原过重 · 釉面吸烟发黑', severity: clamp((reduction - idealReduction[1] - 0.06) * 2.2, 0.12, 0.9) })
  }
  if (maxRamp > 8.0) {
    defects.push({ type: 'crack', label: '升温过急 · 胎体惊裂', severity: clamp((maxRamp - 7.5) * 0.12, 0.2, 0.7) })
  }
  if (!sealed && samples.length && samples[samples.length - 1].temp > 1060) {
    defects.push({ type: 'crackle', label: '冷却过急 · 釉面冰裂', severity: 0.36 })
  } else if (peak >= 1290 && peak <= 1340 && reduction >= 0.35 && peak < 1360) {
    defects.push({ type: 'crackle', label: '冰裂 · 釉面开片细密', severity: 0.2 })
  }
  if (peak > 1360 && peakMinute > 225) notes.push('高温拖得太久，釉面与胎体已经分离。')

  const { tint, roughness, outcome } = finishOf(glaze, peak, reduction, curveScore, defects)

  return {
    score: Math.round(score),
    grade: gradeOf(score),
    peak: Math.round(peak),
    reduction,
    duration,
    notes,
    tint,
    roughness,
    outcome,
    defects,
    kiln,
  }
}

function finishOf(
  glaze: GlazeId,
  peak: number,
  reduction: number,
  curve: number,
  defects: Defect[],
) {
  const has = (t: string) => defects.some((d) => d.type === t)
  if (has('explode')) return { tint: '#efe4cf', roughness: 0.6, outcome: '窑火过猛，器身炸裂，只剩一地碎片。' }
  if (has('sag')) return { tint: '#cdc7b8', roughness: 0.55, outcome: '火候不到，胎体发软，出窑时器身已经塌了。' }
  if (has('yellow')) return { tint: '#c7b58e', roughness: 0.25, outcome: '氧化气氛过重，釉色泛黄发灰，少了那股明艳。' }
  if (has('black')) return { tint: '#6f6558', roughness: 0.32, outcome: '还原过重，釉面吸烟发黑，像蒙了一层烟灰。' }
  if (has('crack')) return { tint: '#efe7d4', roughness: 0.45, outcome: '升温过急、火候过猛，釉面惊裂，器身微塌。' }
  const good = peak >= 1265 && peak <= 1330 && curve > 45
  const glazeName: Record<string, string> = {
    qinghua: '青花发色明艳，釉面莹润如玉。',
    qingci: '釉色如雨过天青，温润内敛。',
    yingqing: '青白相映，光照见影。',
    jilan: '蓝釉沉静如海，金彩熠熠。',
    langyao: '铜红如初凝之血，釉面开片细密。',
    youlihong: '釉里红发色纯正，红如宝石。',
    tianqing: '天青釉色清雅，温润如玉。',
    tianbai: '甜白釉面莹洁，白中泛甜。',
  }
  if (glaze === 'langyao' && !(peak >= 1270 && reduction >= 0.55)) {
    if (reduction < 0.35) return { tint: '#8a9a7d', roughness: 0.35, outcome: '还原不足，红色褪成了灰绿。' }
    return { tint: '#d8c9b8', roughness: 0.3, outcome: '火候未到，釉色沉闷。' }
  }
  if (glaze === 'youlihong' && reduction < 0.5) {
    return { tint: '#a9978a', roughness: 0.3, outcome: '还原不足，铜红发暗发褐。' }
  }
  if (good) {
    return {
      tint: '#ffffff',
      roughness: 0.08,
      outcome: has('crackle') ? `${glazeName[glaze]} 釉面开片细密，是火留下的冰裂纹。` : glazeName[glaze] ?? '釉色莹润，火候正好。',
    }
  }
  return { tint: '#e3dccc', roughness: 0.22, outcome: '釉色尚可，只是火气略重，少了点温润。' }
}

/* ------------------------------------------------------------------ */

export function smoothstep(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
