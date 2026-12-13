import { DatabaseSync } from 'node:sqlite'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dataDir = fileURLToPath(new URL('../data', import.meta.url))
mkdirSync(dataDir, { recursive: true })

export const db = new DatabaseSync(path.join(dataDir, 'yaohuo.db'))

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    nickname TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS saves (
    player_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS works (
    id TEXT PRIMARY KEY,
    player_id TEXT,
    author TEXT NOT NULL,
    title TEXT NOT NULL,
    glaze TEXT NOT NULL,
    form TEXT NOT NULL,
    score INTEGER NOT NULL,
    grade TEXT NOT NULL,
    thumb TEXT NOT NULL,
    profile TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_works_created ON works(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_works_score ON works(score DESC);
`)

function meta(key: string, fallback: () => string): string {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined
  if (row) return row.value
  const value = fallback()
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run(key, value)
  return value
}

const secret = meta('secret', () => randomUUID() + randomUUID())

function sign(id: string) {
  return createHmac('sha256', secret).update(id).digest('base64url')
}

export function issueToken(id: string) {
  return `${id}.${sign(id)}`
}

export function verifyToken(token: string | undefined): string | null {
  if (!token) return null
  const idx = token.lastIndexOf('.')
  if (idx <= 0) return null
  const id = token.slice(0, idx)
  const sig = token.slice(idx + 1)
  const expect = sign(id)
  const a = Buffer.from(sig)
  const b = Buffer.from(expect)
  if (a.length !== b.length) return null
  return timingSafeEqual(a, b) ? id : null
}

export interface WorkRow {
  id: string
  player_id: string | null
  author: string
  title: string
  glaze: string
  form: string
  score: number
  grade: string
  thumb: string
  profile: string | null
  created_at: number
}

export function createPlayer(nickname: string) {
  const id = randomUUID()
  const now = Date.now()
  db.prepare('INSERT INTO players (id, nickname, created_at) VALUES (?, ?, ?)').run(id, nickname, now)
  return { id, nickname }
}

export function getPlayer(id: string) {
  return db.prepare('SELECT id, nickname FROM players WHERE id = ?').get(id) as
    | { id: string; nickname: string }
    | undefined
}

export function listWorks(limit = 30): WorkRow[] {
  return db
    .prepare(
      'SELECT id, player_id, author, title, glaze, form, score, grade, thumb, profile, created_at FROM works ORDER BY created_at DESC LIMIT ?',
    )
    .all(Math.min(60, Math.max(1, limit))) as unknown as WorkRow[]
}

export function listLeaderboard(limit = 10) {
  return db
    .prepare(
      'SELECT author, title, score, grade, created_at FROM works ORDER BY score DESC, created_at DESC LIMIT ?',
    )
    .all(Math.min(50, Math.max(1, limit))) as unknown as Array<{
    author: string
    title: string
    score: number
    grade: string
    created_at: number
  }>
}

export function insertWork(row: WorkRow) {
  db.prepare(
    `INSERT INTO works (id, player_id, author, title, glaze, form, score, grade, thumb, profile, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    row.id,
    row.player_id,
    row.author,
    row.title,
    row.glaze,
    row.form,
    row.score,
    row.grade,
    row.thumb,
    row.profile,
    row.created_at,
  )
}

export function saveState(playerId: string, data: string) {
  db.prepare(
    `INSERT INTO saves (player_id, data, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(playerId, data, Date.now())
}

export function loadState(playerId: string) {
  return db.prepare('SELECT data, updated_at FROM saves WHERE player_id = ?').get(playerId) as
    | { data: string; updated_at: number }
    | undefined
}
