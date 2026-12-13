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
  Player,
  ShellPoint,
  StageId,
} from '../game/types.ts'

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
  toggleMute: () => void
  resetRun: () => void
}

const storedName = (typeof localStorage !== 'undefined' && localStorage.getItem('yaohuo.nickname')) || ''

const initialRun: RunState = {
  stage: 'title',
  player: null,
  nickname: storedName,
  clay: null,
  clayMix: { stone: 65, kaolin: 30, glaze: 5 },
  dug: { stone: 0, kaolin: 0, glaze: 0 },
  formId: 'meiping',
  vessel: null,
  formResult: null,
  glazeId: null,
  decoration: null,
  firing: null,
  final: null,
  codexOpen: false,
  introSeen: {},
  muted: false,
}

export const useGame = create<RunState & RunActions>((set) => ({
  ...initialRun,
  go: (stage) => set({ stage }),
  setNickname: (nickname) => {
    localStorage.setItem('yaohuo.nickname', nickname)
    set({ nickname })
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
  setFinal: (final) => set({ final }),
  openCodex: (codexOpen) => set({ codexOpen }),
  markIntro: (k) => set((s) => ({ introSeen: { ...s.introSeen, [k]: true } })),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  resetRun: () =>
    set({
      ...initialRun,
      nickname: storedName,
      stage: 'clay',
      introSeen: {},
      dug: { stone: 0, kaolin: 0, glaze: 0 },
      clayMix: { stone: 65, kaolin: 30, glaze: 5 },
      player: useGame.getState().player,
    }),
}))
