import type {
  ClayId,
  ClayMix,
  ClayResult,
  CodexEntry,
  FormId,
  FormSpec,
  Glaze,
  GlazeId,
  KilnId,
} from './types.ts'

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
      [0, 0.52], [0.05, 0.55], [0.12, 0.6], [0.22, 0.68], [0.35, 0.78], [0.5, 0.89],
      [0.62, 0.97], [0.72, 1], [0.8, 0.97], [0.86, 0.89], [0.91, 0.72], [0.95, 0.52],
      [0.975, 0.36], [1, 0.26],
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
      [0, 0.5], [0.06, 0.54], [0.14, 0.63], [0.24, 0.76], [0.34, 0.9], [0.4, 0.99],
      [0.46, 1], [0.55, 0.94], [0.65, 0.82], [0.75, 0.67], [0.84, 0.54], [0.91, 0.47],
      [0.96, 0.46], [1, 0.5],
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
      [0, 0.6], [0.08, 0.64], [0.2, 0.74], [0.35, 0.85], [0.5, 0.94], [0.64, 1],
      [0.74, 0.98], [0.82, 0.9], [0.9, 0.76], [0.96, 0.62], [1, 0.56],
    ],
    brief: '鼓腹而口阔，肩部饱满，是民间窑口最常见的日用器。',
    hint: '罐身要饱满，口沿略微内收，圈足稳重。',
  },
  tianqiu: {
    id: 'tianqiu',
    name: '天球瓶',
    alias: '圆腹如球，直颈小口',
    height: [34, 40],
    profile: [
      [0, 0.5], [0.05, 0.55], [0.14, 0.68], [0.26, 0.84], [0.38, 0.96], [0.48, 1],
      [0.56, 0.99], [0.64, 0.93], [0.72, 0.8], [0.8, 0.56], [0.86, 0.36], [0.92, 0.3],
      [0.97, 0.3], [1, 0.34],
    ],
    brief: '腹若天球，颈直口小。永乐年间受西亚器形影响而创烧，是赏瓶中的重器。',
    hint: '腹部要圆而饱满，重心偏下；颈部直而短，口沿小而规整。',
    advanced: true,
  },
  hulu: {
    id: 'hulu',
    name: '葫芦瓶',
    alias: '束腰双腹，福禄连绵',
    height: [26, 34],
    profile: [
      [0, 0.44], [0.06, 0.5], [0.16, 0.72], [0.26, 0.94], [0.34, 1], [0.42, 0.94],
      [0.5, 0.7], [0.56, 0.64], [0.64, 0.76], [0.72, 0.72], [0.8, 0.52], [0.88, 0.34],
      [0.94, 0.3], [1, 0.34],
    ],
    brief: '上下双腹，中束细腰，取「福禄」谐音，是明清常见的吉祥器形。',
    hint: '先做出下腹，再在腰间收窄，上腹略小，口部轻撇。',
    advanced: true,
  },
  shangping: {
    id: 'shangping',
    name: '赏瓶',
    alias: '撇口长颈，肩丰腹圆',
    height: [30, 38],
    profile: [
      [0, 0.48], [0.06, 0.52], [0.16, 0.64], [0.28, 0.8], [0.38, 0.94], [0.46, 1],
      [0.55, 0.98], [0.66, 0.87], [0.76, 0.72], [0.85, 0.56], [0.93, 0.46], [0.98, 0.44],
      [1, 0.47],
    ],
    brief: '撇口、长颈、丰肩、圆腹，清宫赏赐臣工之物，故称赏瓶。',
    hint: '肩部饱满，向下渐收；颈长而匀，口沿外撇。',
    advanced: true,
  },
}

export const formList: FormSpec[] = [
  formSpecs.meiping,
  formSpecs.yuhuchun,
  formSpecs.guan,
  formSpecs.tianqiu,
  formSpecs.hulu,
  formSpecs.shangping,
]
export const baseForms: FormSpec[] = formList.filter((f) => !f.advanced)

/* ------------------------------------------------------------------ */
/*  釉色                                                               */
/* ------------------------------------------------------------------ */

export const glazes: Record<GlazeId, Glaze> = {
  qinghua: {
    id: 'qinghua', name: '青花', pigment: '#12315c', base: '#f6f1e4',
    note: '钴料绘于素坯，罩透明釉，一次高温烧成。发色全看火候与气氛。', underglaze: true,
  },
  qingci: {
    id: 'qingci', name: '青瓷', pigment: '#587a61', base: '#dde8da',
    note: '以铁为呈色剂，还原焰中烧成，釉色如雨过天青。', underglaze: true,
  },
  langyao: {
    id: 'langyao', name: '郎窑红', pigment: '#d8ae52', base: '#9e2a1c',
    note: '铜红釉，须在强还原气氛中烧成，十窑九不成。', underglaze: false,
  },
  yingqing: {
    id: 'yingqing', name: '影青', pigment: '#6f9a94', base: '#e9f1ee',
    note: '青白瓷，釉薄处泛白，积釉处见青，光照见影。', underglaze: true,
  },
  jilan: {
    id: 'jilan', name: '祭蓝', pigment: '#d9b25f', base: '#1b2f52',
    note: '高温钴蓝釉，色沉如海，多用于祭器，常以金彩描饰。', underglaze: false,
  },
  youlihong: {
    id: 'youlihong', name: '釉里红', pigment: '#8f2418', base: '#f4efe3',
    note: '以铜为呈色剂绘于釉下，还原焰中烧成，红如宝石，十窑九不成。', underglaze: true,
    advanced: true,
  },
  tianqing: {
    id: 'tianqing', name: '天青', pigment: '#4d6f6c', base: '#c9d9d4',
    note: '雨过天青云破处，釉色青中带蓝，温润如玉。', underglaze: true, advanced: true,
  },
  tianbai: {
    id: 'tianbai', name: '甜白', pigment: '#a98a4e', base: '#f8f5ed',
    note: '胎薄釉润，白中泛甜，宜以金彩或刻花为饰。', underglaze: false, advanced: true,
  },
}

export const glazeList: Glaze[] = Object.values(glazes)
export const baseGlazes: Glaze[] = glazeList.filter((g) => !g.advanced)

/* ------------------------------------------------------------------ */
/*  泥土                                                               */
/* ------------------------------------------------------------------ */

export const clayMeta: Record<ClayId, { name: string; sub: string; color: string; role: string }> = {
  stone: { name: '瓷石', sub: '瑶里 · 釉石', color: '#9c6c3f', role: '骨架，耐高温，决定瓷胎的硬度' },
  kaolin: { name: '高岭土', sub: '高岭村 · 麻仓土', color: '#ded7c5', role: '筋骨，提高烧结温度与白度' },
  glaze: { name: '釉果', sub: '釉里 · 釉灰', color: '#93a184', role: '釉料，使器表光润莹洁' },
  zijin: { name: '紫金土', sub: '铁质 · 紫金', color: '#5e3a2e', role: '增铁，胎色深沉，易出「紫口铁足」' },
}

export const baseClayIds: ClayId[] = ['stone', 'kaolin', 'glaze']
export const advancedClayIds: ClayId[] = ['stone', 'kaolin', 'glaze', 'zijin']

export const IDEAL_MIX: ClayMix = { stone: 65, kaolin: 30, glaze: 5, zijin: 0 }
export const ADVANCED_IDEAL_MIX: ClayMix = { stone: 60, kaolin: 25, glaze: 5, zijin: 10 }

/** 根据配比给出泥料评价 */
export function evaluateClay(mix: ClayMix, digCounts: Record<ClayId, number>): ClayResult {
  const notes: string[] = []
  const advanced = mix.zijin > 0
  const ideal = advanced ? ADVANCED_IDEAL_MIX : IDEAL_MIX
  const totalError =
    Math.abs(mix.stone - ideal.stone) +
    Math.abs(mix.kaolin - ideal.kaolin) +
    Math.abs(mix.glaze - ideal.glaze) +
    (advanced ? Math.abs(mix.zijin - ideal.zijin) : 0)
  let purity = 0.45 + Math.max(0, 0.5 - totalError * 0.012)

  if (mix.stone - ideal.stone > 12) notes.push('瓷石过多，胎体易变形，高温下会软塌。')
  if (mix.kaolin - ideal.kaolin > 12) notes.push('高岭土过多，泥料发散，拉坯时不易收口。')
  if (mix.glaze - ideal.glaze > 8) notes.push('釉果过量，釉层过厚，烧成后易出现缩釉。')
  if (advanced && mix.zijin > ideal.zijin + 10) notes.push('紫金土过多，铁分过重，烧成后胎色发黑。')
  if (totalError <= 6) notes.push(advanced ? '二元配方加紫金土，胎骨沉稳，隐隐有铁色。' : '二元配方恰到好处：瓷石为骨，高岭土为筋。')

  const dug = Object.values(digCounts).reduce((a, b) => a + b, 0)
  const need = advanced ? 12 : 9
  if (dug < need) {
    purity *= 0.75
    notes.push('泥料淘洗不足，胎中夹砂，烧成后可能出现鼓包。')
  }

  const plasticity = clamp(0.5 + (mix.kaolin / 100) * 0.9 - (mix.glaze / 100) * 1.4 - mix.zijin * 0.005 + purity * 0.18, 0.3, 1)
  const whiteness = clamp(0.55 + (mix.kaolin / 100) * 0.7 - (mix.stone / 100) * 0.12 - mix.zijin * 0.01, 0.3, 1)
  const iron = clamp(0.2 + (mix.stone / 100) * 0.5 - (mix.kaolin / 100) * 0.2 + mix.zijin * 0.035, 0.05, 0.9)
  const score = Math.round(clamp(55 + purity * 45 - (dug < need ? 8 : 0), 20, 100))

  return { mix, purity, plasticity, whiteness, iron, digCount: dug, score, notes }
}

/* ------------------------------------------------------------------ */
/*  窑炉                                                               */
/* ------------------------------------------------------------------ */

export const kilnDefs: Record<
  KilnId,
  { name: string; sub: string; note: string; advanced?: boolean; heat: number; loss: number; decay: number; crackLimit: number; reduceCap?: number }
> = {
  wood: {
    name: '柴窑', sub: '松柴 · 镇窑', note: '古法柴窑。火候全靠把桩，气氛变化最丰富，也最难控制。',
    heat: 1, loss: 1, decay: 1, crackLimit: 8.2,
  },
  gas: {
    name: '气窑', sub: '液化气 · 梭式窑', note: '升温平稳、易于还原，火候更容易贴住火路。', advanced: true,
    heat: 1.12, loss: 0.88, decay: 0.6, crackLimit: 9.2,
  },
  electric: {
    name: '电窑', sub: '电阻丝 · 控温精确', note: '温度最稳、不易炸裂，但没有还原气氛，青花会发灰。', advanced: true,
    heat: 1.22, loss: 0.72, decay: 0.5, crackLimit: 9.8, reduceCap: 0.32,
  },
}
export const kilnList: KilnId[] = ['wood', 'gas', 'electric']

/* ------------------------------------------------------------------ */
/*  故事（全部为旁白）                                                  */
/* ------------------------------------------------------------------ */

export interface StoryLine {
  speaker: string
  text: string
}

export const prologue: StoryLine[] = [
  { speaker: '旁白', text: '万历四十五年，昌江之畔。御窑厂的窑火，已烧了三百余年。' },
  { speaker: '旁白', text: '「工匠来八方，器成天下走。」一座小镇，把一捧泥土烧成了天下的颜色。' },
  { speaker: '旁白', text: '督陶官要一件进京的贡瓷。采土、拉坯、绘瓷、烧窑——七十二道工序，一道也省不得。' },
  { speaker: '旁白', text: '这一窑，从一捧高岭土开始。' },
]

export const stageStory: Record<string, StoryLine[]> = {
  clay: [
    { speaker: '旁白', text: '高岭的土白而糯，瓷石的性子硬。单用一样，都成不了器。' },
    { speaker: '旁白', text: '瓷石六成半，高岭土三成，再掺半成釉果。这叫二元配方，是景德的根。' },
    { speaker: '旁白', text: '矿脉就在眼前，各取三筐，淘洗干净。土里若有砂，窑里就要炸。' },
  ],
  wheel: [
    { speaker: '旁白', text: '拉坯要心静手稳。轮子转得匀，泥便在掌心长高。' },
    { speaker: '旁白', text: '坯薄一分，器雅一分；薄过一分，便是一场空。' },
    { speaker: '旁白', text: '先提拉，再塑形，最后开口。器型谱就在一旁，随时比照。' },
  ],
  decorate: [
    { speaker: '旁白', text: '青花分水，一笔浓淡，都是要在火里还的。' },
    { speaker: '旁白', text: '钴料画在素坯上，罩一层釉，火里才见真章。' },
    { speaker: '旁白', text: '留白也是瓷的语言。画完，再在器底落一方自己的款。' },
  ],
  kiln: [
    { speaker: '旁白', text: '入窑一色，出窑万彩。火候差一分，前功尽弃。' },
    { speaker: '旁白', text: '小火养温，中火催釉，大火成瓷；鼓风要看时候，气太足，青花就烧灰了。' },
    { speaker: '旁白', text: '到温之后封窑退火，等火冷下来，再开窑。' },
  ],
  reveal: [
    { speaker: '旁白', text: '开窑。' },
    { speaker: '旁白', text: '窑门打开，一束光落在釉面上——那是火留下的颜色。' },
  ],
}

/* ------------------------------------------------------------------ */
/*  图鉴                                                               */
/* ------------------------------------------------------------------ */

export const codexEntries: CodexEntry[] = [
  {
    id: 'kaolin', title: '高岭土', seal: '土',
    body: '高岭土因景德镇高岭村而得名，是世界通用的陶瓷术语 kaolin 的来源。它耐火度高、可塑性强，与瓷石配合，使瓷胎在高温下不易变形。',
    fact: '南宋至元代，景德镇工匠发明「二元配方」，把瓷石的熔点与高岭土的骨架结合起来，才烧出了大型器物。',
  },
  {
    id: 'throwing', title: '拉坯', seal: '坯',
    body: '拉坯是轮制技艺的核心。工匠把泥团置于转动的辘轳上，以双手的提、拉、收、放，让泥在旋转中长成器形。一只梅瓶的肩、腹、颈、口，全在指尖的几分力道之间。',
    fact: '拉坯而成的坯体还要经过修坯、施釉等数十道工序，景德镇传统制瓷有「七十二道工序」之说。',
  },
  {
    id: 'qinghua', title: '青花', seal: '青',
    body: '青花以钴料在素坯上绘画，罩透明釉后高温一次烧成。钴料在还原焰中呈色明艳，在氧化焰中则发灰发黑，所以「画得好」还要「烧得好」。',
    fact: '元代景德镇湖田窑烧出成熟青花，此后经海上丝绸之路远销西亚、东非与欧洲。',
  },
  {
    id: 'kiln', title: '镇窑', seal: '火',
    body: '镇窑又称蛋形窑、柴窑，是景德镇特有的窑炉形制。窑身如蛋，前高后低，以松柴为燃料，一次可烧成数千件瓷器。窑工凭火照子（试火瓷片）判断温度与气氛。',
    fact: '2009 年，景德镇传统瓷窑作坊营造技艺被列入联合国教科文组织人类非物质文化遗产代表作名录相关项目。',
  },
  {
    id: 'route', title: '海上瓷路', seal: '海',
    body: '从昌江出发，经鄱阳湖入长江，再到广州、泉州，瓷器随商船驶向南海与印度洋。一件瓷器的旅程，往往比一个人的一生还要长。',
    fact: '「工匠来八方，器成天下走」——这句民谚说的正是景德镇与世界的连接。',
  },
  {
    id: 'wood', title: '把桩师傅', seal: '窑',
    body: '柴窑烧成中，负责看火、决定加柴与歇火的师傅称为「把桩师傅」，是一窑瓷器成败的关键。他们不靠仪器，只凭火焰的颜色、窑内的声音与经验判断温度。',
    fact: '把桩师傅看一眼火色，便知窑温在 1300 摄氏度上下差了几十度，这种经验被称为「看火色」。',
  },
]

/* ------------------------------------------------------------------ */

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function totalMix(mix: ClayMix) {
  return mix.kaolin + mix.stone + mix.glaze + mix.zijin
}
