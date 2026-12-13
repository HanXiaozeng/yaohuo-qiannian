import type { FormId, GlazeId, Grade, WorkRecord } from '../game/types.ts'

const API = ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    signal: init?.signal ?? AbortSignal.timeout(6000),
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return (await res.json()) as T
}

export interface SessionResponse {
  player: { id: string; nickname: string }
  token: string
}

export async function createSession(nickname: string) {
  return request<SessionResponse>('/api/session', {
    method: 'POST',
    body: JSON.stringify({ nickname }),
  })
}

export async function saveProgress(token: string, state: unknown) {
  return request<{ ok: boolean }>('/api/save', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ state }),
  })
}

export interface PublishPayload {
  title: string
  author: string
  glaze: GlazeId
  form: FormId
  score: number
  grade: Grade
  thumb: string
  profile?: unknown
}

export async function publishWork(token: string | null, payload: PublishPayload) {
  return request<{ work: WorkRecord }>('/api/works', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(payload),
  })
}

export async function fetchWorks(): Promise<WorkRecord[]> {
  const r = await request<{ works: WorkRecord[] }>('/api/works?limit=30')
  return r.works
}

export async function fetchLeaderboard(): Promise<Array<{ author: string; score: number; grade: string; title: string }>> {
  const r = await request<{ board: Array<{ author: string; score: number; grade: string; title: string }> }>(
    '/api/leaderboard',
  )
  return r.board
}

/* --------------------------- 离线兜底 --------------------------- */

const LOCAL_KEY = 'yaohuo.works'

export function localWorks(): WorkRecord[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') as WorkRecord[]
  } catch {
    return []
  }
}

export function saveLocalWork(work: WorkRecord) {
  const all = localWorks()
  all.unshift(work)
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all.slice(0, 30)))
}
