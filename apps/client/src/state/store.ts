import { create } from 'zustand'
import type {
  ClayId,
  ClayMix,
  ClayResult,
  DecorationResult,
  FiringResult,
  FormId,
  FormResult,
  GlazeId,
  KilnId,
  Player,
  Quality,
  ShellPoint,
  Theme,
  StageId,
} from '../game/types.ts'

interface ProfileData {
  seen: Record<string, boolean>
  guides: Record<string, boolean>
  sCount: number
}

const guestName = 'guest'
const profileKey = (name: string) => `yaohuo.profile.${name || guestName}`
const qualityKey = 'yaohuo.quality'
const themeKey = 'yaohuo.theme'

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(themeKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore */
  }
  return 'dark'
}
const guidesKey = 'yaohuo.guides'

function readGuides(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(guidesKey) || '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}
function writeGuides(g: Record<string, boolean>) {
  try {
    localStorage.setItem(guidesKey, JSON.stringify(g))
  } catch {
    /* ignore */
  }
}

function readProfile(name: string): ProfileData {
  try {
    const raw = localStorage.getItem(profileKey(name))
    if (raw) {
      const p = JSON.parse(raw) as Partial<ProfileData>
      return { seen: p.seen ?? {}, guides: p.guides ?? {}, sCount: p.sCount ?? 0 }
    }
  } catch {
    /* ignore */
  }
  return { seen: {}, guides: {}, sCount: 0 }
}

function writeProfile(name: string, data: ProfileData) {
  try {
    localStorage.setItem(profileKey(name), JSON.stringify(data))
  } catch {
    /* ignore */
  }
}

function defaultQuality(): Quality {
  try {
    const saved = localStorage.getItem(qualityKey)
    if (saved === 'high' || saved === 'balanced' || saved === 'performance') return saved
  } catch {
    /* ignore */
  }
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const q: Quality = cores >= 8 || dpr >= 2 ? 'high' : 'balanced'
  try {
    localStorage.setItem(qualityKey, q)
  } catch {
    /* ignore */
  }
  return q
}

export const storedName = (typeof localStorage !== 'undefined' && localStorage.getItem('yaohuo.nickname')) || ''
const initialProfile = readProfile(storedName)
const initialGuides = readGuides()
const initialTheme = readTheme()
// 主题与进阶内容都由 S 级解锁；未解锁时固定使用基础暗色外观。
// 保留用户之前选过的主题偏好，等达到 S 级后再恢复。
const initialVisibleTheme: Theme = initialProfile.sCount > 0 ? initialTheme : 'dark'
if (typeof document !== 'undefined') document.documentElement.dataset.theme = initialVisibleTheme

interface RunState {
  stage: StageId
  player: Player | null
  nickname: string
  clay: ClayResult | null
  clayMix: ClayMix
  dug: Record<ClayId, number>
  formId: FormId
  vessel: { points: ShellPoint[]; height: number } | null
  formResult: FormResult | null
  glazeId: GlazeId | null
  decoration: DecorationResult | null
  firing: FiringResult | null
  final: { score: number; grade: string; workId?: string } | null
  codexOpen: boolean
  introSeen: Record<string, boolean>
  guidesSeen: Record<string, boolean>
  sCount: number
  quality: Quality
  theme: Theme
  kilnId: KilnId
  muted: boolean
}

interface RunActions {
  go: (stage: StageId) => void
  setNickname: (n: string) => void
  setPlayer: (p: Player | null) => void
  dig: (id: ClayId) => void
  setMix: (mix: ClayMix) => void
  setClay: (c: ClayResult) => void
  setForm: (f: FormId) => void
  setVessel: (points: ShellPoint[], height: number) => void
  setFormResult: (r: FormResult) => void
  setGlaze: (g: GlazeId) => void
  setDecoration: (d: DecorationResult) => void
  setFiring: (f: FiringResult) => void
  setFinal: (f: { score: number; grade: string }) => void
  openCodex: (v: boolean) => void
  markIntro: (k: string) => void
  markGuide: (k: string) => void
  setQuality: (q: Quality) => void
  setTheme: (t: Theme) => void
  setKilnId: (k: KilnId) => void
  toggleMute: () => void
  resetRun: () => void
}

const initialRun: RunState = {
  stage: 'title',
  player: null,
  nickname: storedName,
  clay: null,
  clayMix: { stone: 65, kaolin: 30, glaze: 5, zijin: 0 },
  dug: { stone: 0, kaolin: 0, glaze: 0, zijin: 0 },
  formId: 'meiping',
  vessel: null,
  formResult: null,
  glazeId: null,
  decoration: null,
  firing: null,
  final: null,
  codexOpen: false,
  introSeen: initialProfile.seen,
  guidesSeen: initialGuides,
  sCount: initialProfile.sCount,
  quality: defaultQuality(),
  theme: initialTheme,
  kilnId: 'wood',
  muted: false,
}

export const useGame = create<RunState & RunActions>((set, get) => {
  const persist = () => {
    const s = get()
    writeProfile(s.nickname, { seen: s.introSeen, guides: s.guidesSeen, sCount: s.sCount })
  }
  const visibleTheme = (theme: Theme, sCount: number): Theme => (sCount > 0 ? theme : 'dark')
  const applyVisibleTheme = (next: Theme) => {
    if (typeof document === 'undefined') return
    const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
    if (current === next) return
    document.documentElement.dataset.theme = next
    try {
      window.dispatchEvent(new CustomEvent('yaohuo:theme', { detail: next }))
    } catch {
      /* ignore */
    }
  }
  return {
    ...initialRun,
    go: (stage) => set({ stage }),
    setNickname: (nickname) => {
      localStorage.setItem('yaohuo.nickname', nickname)
      const p = readProfile(nickname)
      set({ nickname, introSeen: p.seen, sCount: p.sCount })
      applyVisibleTheme(visibleTheme(get().theme, p.sCount))
    },
    setPlayer: (player) => set({ player }),
    dig: (id) =>
      set((s) => {
        if (s.dug[id] >= 3) return s
        return { dug: { ...s.dug, [id]: s.dug[id] + 1 } }
      }),
    setMix: (clayMix) => set({ clayMix }),
    setClay: (clay) => set({ clay }),
    setForm: (formId) => set({ formId }),
    setVessel: (points, height) => set({ vessel: { points, height } }),
    setFormResult: (formResult) => set({ formResult }),
    setGlaze: (glazeId) => set({ glazeId }),
    setDecoration: (decoration) => set({ decoration }),
    setFiring: (firing) => set({ firing }),
    setFinal: (final) => {
      const s = get()
      let sCount = s.sCount
      const hasS = final.grade === 'S' || final.grade === 'S+'
      const hadS = s.final?.grade === 'S' || s.final?.grade === 'S+'
      if (hasS && !hadS) {
        sCount += 1
      }
      if (sCount !== s.sCount) {
        writeProfile(s.nickname, { seen: s.introSeen, guides: s.guidesSeen, sCount })
      }
      set({ final, sCount })
      if (sCount !== s.sCount) {
        applyVisibleTheme(visibleTheme(get().theme, sCount))
      }
    },
    openCodex: (codexOpen) => set({ codexOpen }),
    markIntro: (k) => {
      set((s) => ({ introSeen: { ...s.introSeen, [k]: true } }))
      persist()
    },
    markGuide: (k) => {
      set((s) => ({ guidesSeen: { ...s.guidesSeen, [k]: true } }))
      writeGuides(get().guidesSeen)
      persist()
    },
    setQuality: (quality) => {
      try {
        localStorage.setItem(qualityKey, quality)
      } catch {
        /* ignore */
      }
      set({ quality })
      try {
        window.dispatchEvent(new CustomEvent('yaohuo:quality', { detail: quality }))
      } catch {
        /* ignore */
      }
    },
    setTheme: (theme) => {
      // 两套主题都要在达到 S 级后才能切换；未解锁时保留基础暗色。
      if (get().sCount <= 0) return
      try {
        localStorage.setItem(themeKey, theme)
      } catch {
        /* ignore */
      }
      set({ theme })
      applyVisibleTheme(theme)
    },
    setKilnId: (kilnId) => set({ kilnId }),
    toggleMute: () => set((s) => ({ muted: !s.muted })),
    resetRun: () =>
      set((s) => ({
        ...initialRun,
        nickname: s.nickname,
        player: s.player,
        introSeen: s.introSeen,
        guidesSeen: s.guidesSeen,
        sCount: s.sCount,
        quality: s.quality,
        theme: s.theme,
        kilnId: s.kilnId,
        stage: 'clay',
        dug: { stone: 0, kaolin: 0, glaze: 0, zijin: 0 },
        clayMix: { stone: 65, kaolin: 30, glaze: 5, zijin: 0 },
      }) as RunState),
  }
})
