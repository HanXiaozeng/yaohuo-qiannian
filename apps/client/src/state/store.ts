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
const devModeKey = 'yaohuo.dev'

function readDevMode(): boolean {
  try {
    return localStorage.getItem(devModeKey) === '1'
  } catch {
    /* ignore */
  }
  return false
}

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
if (typeof document !== 'undefined') document.documentElement.dataset.theme = initialTheme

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
  galleryOpen: boolean
  galleryFull: boolean
  introSeen: Record<string, boolean>
  guidesSeen: Record<string, boolean>
  sCount: number
  quality: Quality
  theme: Theme
  kilnId: KilnId
  muted: boolean
  devMode: boolean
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
  openGallery: (full?: boolean) => void
  closeGallery: () => void
  setGalleryFull: (v: boolean) => void
  markIntro: (k: string) => void
  markGuide: (k: string) => void
  setQuality: (q: Quality) => void
  setTheme: (t: Theme) => void
  setKilnId: (k: KilnId) => void
  toggleMute: () => void
  resetRun: () => void
  unlockAll: () => void
  setDevMode: (v: boolean) => void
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
  galleryOpen: false,
  galleryFull: false,
  introSeen: initialProfile.seen,
  guidesSeen: initialGuides,
  sCount: initialProfile.sCount,
  quality: defaultQuality(),
  theme: initialTheme,
  kilnId: 'wood',
  muted: false,
  devMode: readDevMode(),
}

export const useGame = create<RunState & RunActions>((set, get) => {
  const persist = () => {
    const s = get()
    writeProfile(s.nickname, { seen: s.introSeen, guides: s.guidesSeen, sCount: s.sCount })
  }
  return {
    ...initialRun,
    go: (stage) => set({ stage, codexOpen: false, galleryOpen: false, galleryFull: false }),
    setNickname: (nickname) => {
      localStorage.setItem('yaohuo.nickname', nickname)
      const p = readProfile(nickname)
      set({ nickname, introSeen: p.seen, sCount: p.sCount })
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
    },
    openCodex: (codexOpen) =>
      set((s) => ({
        codexOpen,
        galleryOpen: codexOpen ? false : s.galleryOpen,
        galleryFull: codexOpen ? false : s.galleryFull,
      })),
    openGallery: (full = false) => set({ galleryOpen: true, galleryFull: full, codexOpen: false }),
    closeGallery: () => set({ galleryOpen: false, galleryFull: false }),
    setGalleryFull: (galleryFull) => set({ galleryFull }),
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
      try {
        localStorage.setItem(themeKey, theme)
      } catch {
        /* ignore */
      }
      document.documentElement.dataset.theme = theme
      try {
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f2e9d5' : '#0b0908')
      } catch {
        /* ignore */
      }
      set({ theme })
      try {
        window.dispatchEvent(new CustomEvent('yaohuo:theme', { detail: theme }))
      } catch {
        /* ignore */
      }
    },
    setKilnId: (kilnId) => set({ kilnId }),
    toggleMute: () => set((s) => ({ muted: !s.muted })),
    unlockAll: () => {
      const s = get()
      if (s.sCount >= 1) return
      writeProfile(s.nickname, { seen: s.introSeen, guides: s.guidesSeen, sCount: 1 })
      set({ sCount: 1 })
    },
    setDevMode: (v) => {
      try {
        localStorage.setItem(devModeKey, v ? '1' : '0')
      } catch {
        /* ignore */
      }
      set({ devMode: v })
      if (v) get().unlockAll()
    },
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
        devMode: s.devMode,
        stage: 'clay',
        dug: { stone: 0, kaolin: 0, glaze: 0, zijin: 0 },
        clayMix: { stone: 65, kaolin: 30, glaze: 5, zijin: 0 },
      }) as RunState),
  }
})
