/** 全流程共用的类型定义 */

export type StageId =
  | 'title'
  | 'story'
  | 'clay'
  | 'wheel'
  | 'decorate'
  | 'kiln'
  | 'reveal'
  | 'gallery'
  | 'codex'

export type FormId = 'meiping' | 'yuhuchun' | 'guan'
export type GlazeId = 'qinghua' | 'qingci' | 'langyao' | 'yingqing' | 'jilan'
export type ClayId = 'kaolin' | 'stone' | 'glaze'
export type Grade = 'S' | 'A' | 'B' | 'C'

/** 旋转体剖面：t ∈ [0,1] 为归一化高度，ro/ri 为外/内半径（厘米） */
export interface ShellPoint {
  t: number
  ro: number
  ri: number
}

export interface FormSpec {
  id: FormId
  name: string
  alias: string
  height: [number, number]
  profile: Array<[number, number]>
  brief: string
  hint: string
}

export interface Glaze {
  id: GlazeId
  name: string
  pigment: string
  base: string
  note: string
  /** 是否以钴料在釉下绘画 */
  underglaze: boolean
}

export interface ClayMix {
  kaolin: number
  stone: number
  glaze: number
}

export interface ClayResult {
  mix: ClayMix
  purity: number
  plasticity: number
  whiteness: number
  iron: number
  digCount: number
  score: number
  notes: string[]
}

export interface FormStats {
  height: number
  belly: number
  mouthRatio: number
  wallMin: number
  wallAvg: number
  smoothness: number
  hollow: boolean
}

export interface FormResult {
  score: number
  grade: Grade
  stats: FormStats
  notes: string[]
}

export interface FiringSample {
  m: number
  temp: number
  fuel: number
  air: number
}

export interface FiringResult {
  score: number
  grade: Grade
  peak: number
  reduction: number
  duration: number
  notes: string[]
  tint: string
  roughness: number
  outcome: string
}

export interface DecorationResult {
  dataUrl: string
  strokes: number
  coverage: number
  score: number
}

export interface WorkRecord {
  id: string
  title: string
  author: string
  glaze: GlazeId
  form: FormId
  score: number
  grade: Grade
  thumb: string
  createdAt: number
}

export interface Player {
  id: string
  nickname: string
  token: string
}

export interface CodexEntry {
  id: string
  title: string
  seal: string
  body: string
  fact: string
}
