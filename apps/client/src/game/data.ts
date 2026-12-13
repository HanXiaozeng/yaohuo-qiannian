import type { ClayId, ClayMix, ClayResult, CodexEntry, FormId, FormSpec, Glaze, GlazeId } from './types.ts'

/* ------------------------------------------------------------------ */
/*  器型                                                               */
/* ------------------------------------------------------------------ */

export const formSpecs: Record<FormId, FormSpec> = {
  meiping: {
    id: 'meiping',
    name: '梅瓶',
    alias: '小口丰肩，亭亭如立',
    height: [28, 36],
    profile: [
      [0, 0.52],
      [0.05, 0.55],
      [0.12, 0.6],
      [0.22, 0.68],
      [0.35, 0.78],
      [0.5, 0.89],
      [0.62, 0.97],
      [0.72, 1],
      [0.8, 0.97],
      [0.86, 0.89],
      [0.91, 0.72],
      [0.95, 0.52],
      [0.975, 0.36],
      [1, 0.26],
    ],
    brief: '肩丰而腹收，口小而足稳。明代梅瓶多作陈设或盛酒之用。',
    hint: '先把泥拉高，再在肩部向外推出弧度，最后收口。',
  },
  yuhuchun: {
    id: 'yuhuchun',
    name: '玉壶春瓶',
    alias: '撇口细颈，垂腹如胆',
    height: [24, 30],
    profile: [
      [0, 0.5],
      [0.06, 0.54],
      [0.14, 0.63],
      [0.24, 0.76],
      [0.34, 0.9],
      [0.4, 0.99],
      [0.46, 1],
      [0.55, 0.94],
      [0.65, 0.82],
      [0.75, 0.67],
      [0.84, 0.54],
      [0.91, 0.47],
      [0.96, 0.46],
      [1, 0.5],
    ],
    brief: '颈细腹垂，线条柔婉，是宋以来最见手上功夫的器型之一。',
    hint: '腹部要在下三分之一处最宽，颈子细而匀，口沿微微外撇。',
  },
  guan: {
    id: 'guan',
    name: '盖罐',
    alias: '丰肩鼓腹，稳重端庄',
    height: [16, 22],
    profile: [
      [0, 0.6],
      [0.08, 0.64],
      [0.2, 0.74],
      [0.35, 0.85],
      [0.5, 0.94],
      [0.64, 1],
      [0.74, 0.98],
      [0.82, 0.9],
      [0.9, 0.76],
      [0.96, 0.62],
      [1, 0.56],
    ],
    brief: '鼓腹而口阔，肩部饱满，是民间窑口最常见的日用器。',
    hint: '罐身要饱满，口沿略微内收，圈足稳重。',
  },
}

export const formList: FormSpec[] = [formSpecs.meiping, formSpecs.yuhuchun, formSpecs.guan]

/* ------------------------------------------------------------------ */
/*  釉色                                                               */
/* ------------------------------------------------------------------ */

export const glazes: Record<GlazeId, Glaze> = {
  qinghua: {
    id: 'qinghua',
    name: '青花',
    pigment: '#12315c',
    base: '#f6f1e4',
    note: '钴料绘于素坯，罩透明釉，一次高温烧成。发色全看火候与气氛。',
    underglaze: true,
  },
  qingci: {
    id: 'qingci',
    name: '青瓷',
    pigment: '#587a61',
    base: '#dde8da',
    note: '以铁为呈色剂，还原焰中烧成，釉色如雨过天青。',
    underglaze: true,
  },
  langyao: {
    id: 'langyao',
    name: '郎窑红',
    pigment: '#d8ae52',
    base: '#9e2a1c',
    note: '铜红釉，须在强还原气氛中烧成，十窑九不成。',
    underglaze: false,
  },
  yingqing: {
    id: 'yingqing',
    name: '影青',
    pigment: '#6f9a94',
    base: '#e9f1ee',
    note: '青白瓷，釉薄处泛白，积釉处见青，光照见影。',
    underglaze: true,
  },
  jilan: {
    id: 'jilan',
    name: '祭蓝',
    pigment: '#d9b25f',
    base: '#1b2f52',
    note: '高温钴蓝釉，色沉如海，多用于祭器，常以金彩描饰。',
    underglaze: false,
  },
}

export const glazeList: Glaze[] = Object.values(glazes)

/* ------------------------------------------------------------------ */
/*  泥土                                                               */
/* ------------------------------------------------------------------ */

export const clayMeta: Record<ClayId, { name: string; sub: string; color: string; role: string }> = {
  stone: {
    name: '瓷石',
    sub: '瑶里 · 釉石',
    color: '#9c6c3f',
    role: '骨架，耐高温，决定瓷胎的硬度',
  },
  kaolin: {
    name: '高岭土',
    sub: '高岭村 · 麻仓土',
    color: '#ded7c5',
    role: '筋骨，提高烧结温度与白度',
  },
  glaze: {
    name: '釉果',
    sub: '釉里 · 釉灰',
    color: '#93a184',
    role: '釉料，使器表光润莹洁',
  },
}

export const IDEAL_MIX: ClayMix = { stone: 65, kaolin: 30, glaze: 5 }

/** 根据配比给出泥料评价 */
export function evaluateClay(mix: ClayMix, digCounts: Record<ClayId, number>): ClayResult {
  const notes: string[] = []
  let purity = 0.45
  const errors: Record<ClayId, number> = {
    stone: Math.abs(mix.stone - IDEAL_MIX.stone),
    kaolin: Math.abs(mix.kaolin - IDEAL_MIX.kaolin),
    glaze: Math.abs(mix.glaze - IDEAL_MIX.glaze),
  }
  const totalError = errors.stone + errors.kaolin + errors.glaze
  purity += Math.max(0, 0.5 - totalError * 0.012)

  if (errors.stone > 12) notes.push('瓷石过多，胎体易变形，高温下会软塌。')
  if (errors.kaolin > 12) notes.push('高岭土过多，泥料发散，拉坯时不易收口。')
  if (errors.glaze > 8) notes.push('釉果过量，釉层过厚，烧成后易出现缩釉。')
  if (totalError <= 6) notes.push('二元配方恰到好处：瓷石为骨，高岭土为筋。')

  const dug = Object.values(digCounts).reduce((a, b) => a + b, 0)
  if (dug < 9) {
    purity *= 0.75
    notes.push('泥料淘洗不足，胎中夹砂，烧成后可能出现鼓包。')
  }

  const plasticity = clamp(0.5 + (mix.kaolin / 100) * 0.9 - (mix.glaze / 100) * 1.4 + purity * 0.18, 0.35, 1)
  const whiteness = clamp(0.55 + (mix.kaolin / 100) * 0.7 - (mix.stone / 100) * 0.12, 0.4, 1)
  const iron = clamp(0.2 + (mix.stone / 100) * 0.5 - (mix.kaolin / 100) * 0.2, 0.05, 0.7)
  const score = Math.round(clamp(55 + purity * 45 - (dug < 9 ? 8 : 0), 20, 100))

  return { mix, purity, plasticity, whiteness, iron, digCount: dug, score, notes }
}

/* ------------------------------------------------------------------ */
/*  故事                                                               */
/* ------------------------------------------------------------------ */

export interface StoryLine {
  speaker: string
  text: string
}

export const prologue: StoryLine[] = [
  { speaker: '旁白', text: '万历四十五年，昌江之畔。御窑厂的窑火，已烧了三百余年。' },
  { speaker: '旁白', text: '「工匠来八方，器成天下走。」这座小镇，把一捧泥土烧成了天下的颜色。' },
  { speaker: '陈师傅', text: '新来的？明日随我上高岭取土。记住，瓷器之成，始于土。' },
  { speaker: '你', text: '是。师父。' },
  { speaker: '陈师傅', text: '督陶官要一件进京的贡瓷。采土、拉坯、绘瓷、烧窑——七十二道工序，一道也省不得。' },
  { speaker: '陈师傅', text: '这窑里烧的，不只是瓷，是几百年的手艺，是人的心。' },
]

export const stageStory: Record<string, StoryLine[]> = {
  clay: [
    { speaker: '陈师傅', text: '高岭的土白而糯，瓷石的性子硬。单用一样，都成不了器。' },
    { speaker: '陈师傅', text: '瓷石六成半，高岭土三成，再掺一点釉果。这叫二元配方，是景德的根。' },
    { speaker: '陈师傅', text: '挖够三筐，淘洗干净。土里若有砂，窑里就要炸。' },
  ],
  wheel: [
    { speaker: '陈师傅', text: '拉坯要心静手稳。轮子转着，泥在你手里长高。' },
    { speaker: '陈师傅', text: '坯薄一分，器雅一分；薄过一分，便是一场空。' },
    { speaker: '陈师傅', text: '先提拉，再塑形，最后开口。看看样子，像不像那件贡瓷。' },
  ],
  decorate: [
    { speaker: '陈师傅', text: '青花分水，一笔浓淡，都是要在火里还的。' },
    { speaker: '陈师傅', text: '钴料画在素坯上，罩一层釉，火里才见真章。落笔要稳，气要长。' },
    { speaker: '阿棠', text: '师兄，我替你调好了料。画坏了也不打紧，坯还有的是。' },
  ],
  kiln: [
    { speaker: '陈师傅', text: '入窑一色，出窑万彩。火候差一分，前功尽弃。' },
    { speaker: '陈师傅', text: '小火养温，中火催釉，大火成瓷。鼓风要看时候——青花要还原，气太足就烧灰了。' },
    { speaker: '陈师傅', text: '窑门关上，就交给火了。' },
  ],
  reveal: [
    { speaker: '陈师傅', text: '开窑——' },
    { speaker: '阿棠', text: '师兄，你快看！' },
  ],
}

/* ------------------------------------------------------------------ */
/*  图鉴                                                               */
/* ------------------------------------------------------------------ */

export const codexEntries: CodexEntry[] = [
  {
    id: 'kaolin',
    title: '高岭土',
    seal: '土',
    body: '高岭土因景德镇高岭村而得名，是世界通用的陶瓷术语 kaolin 的来源。它耐火度高、可塑性强，与瓷石配合，使瓷胎在高温下不易变形。',
    fact: '南宋至元代，景德镇工匠发明「二元配方」，把瓷石的熔点与高岭土的骨架结合起来，才烧出了大型器物。',
  },
  {
    id: 'throwing',
    title: '拉坯',
    seal: '坯',
    body: '拉坯是轮制技艺的核心。工匠把泥团置于转动的辘轳上，以双手的提、拉、收、放，让泥在旋转中长成器形。一只梅瓶的肩、腹、颈、口，全在指尖的几分力道之间。',
    fact: '拉坯而成的坯体还要经过修坯、施釉等数十道工序，景德镇传统制瓷有「七十二道工序」之说。',
  },
  {
    id: 'qinghua',
    title: '青花',
    seal: '青',
    body: '青花以钴料在素坯上绘画，罩透明釉后高温一次烧成。钴料在还原焰中呈色明艳，在氧化焰中则发灰发黑，所以「画得好」还要「烧得好」。',
    fact: '元代景德镇湖田窑烧出成熟青花，此后经海上丝绸之路远销西亚、东非与欧洲。',
  },
  {
    id: 'kiln',
    title: '镇窑',
    seal: '火',
    body: '镇窑又称蛋形窑、柴窑，是景德镇特有的窑炉形制。窑身如蛋，前高后低，以松柴为燃料，一次可烧成数千件瓷器。窑工凭火照子（试火瓷片）判断温度与气氛。',
    fact: '2009 年，景德镇传统瓷窑作坊营造技艺被列入联合国教科文组织人类非物质文化遗产代表作名录相关项目。',
  },
  {
    id: 'route',
    title: '海上瓷路',
    seal: '海',
    body: '从昌江出发，经鄱阳湖入长江，再到广州、泉州，瓷器随商船驶向南海与印度洋。一件瓷器的旅程，往往比一个人的一生还要长。',
    fact: '「工匠来八方，器成天下走」——这句民谚说的正是景德镇与世界的连接。',
  },
  {
    id: 'wood',
    title: '把桩师傅',
    seal: '窑',
    body: '柴窑烧成中，负责看火、决定加柴与歇火的师傅称为「把桩师傅」，是一窑瓷器成败的关键。他们不靠仪器，只凭火焰的颜色、窑内的声音与经验判断温度。',
    fact: '把桩师傅看一眼火色，便知窑温在 1300 摄氏度上下差了几十度，这种经验被称为「看火色」。',
  },
]

/* ------------------------------------------------------------------ */

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function totalMix(mix: ClayMix) {
  return mix.kaolin + mix.stone + mix.glaze
}
