import Fastify from 'fastify'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import websocket from '@fastify/websocket'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {
  createPlayer,
  getPlayer,
  insertWork,
  issueToken,
  listLeaderboard,
  listWorks,
  loadState,
  saveState,
  verifyToken,
  type WorkRow,
} from './db.ts'

const PORT = Number(process.env.PORT || 8787)
const HOST = process.env.HOST || '0.0.0.0'

const app = Fastify({
  logger: { level: 'info', transport: undefined },
  bodyLimit: 3 * 1024 * 1024,
})

await app.register(cors, { origin: true })
await app.register(websocket)

const clients = new Set<{ send: (data: string) => void }>()

function broadcast(payload: unknown) {
  const text = JSON.stringify(payload)
  for (const c of clients) {
    try {
      c.send(text)
    } catch {
      clients.delete(c)
    }
  }
}

/* ----------------------------- 会话 ----------------------------- */

app.post<{ Body: { nickname?: string } }>('/api/session', async (req, reply) => {
  const nickname = String(req.body?.nickname || '').trim().slice(0, 12) || '无名窑工'
  const player = createPlayer(nickname)
  return { player, token: issueToken(player.id) }
})

/* ----------------------------- 作品 ----------------------------- */

interface WorkBody {
  title?: string
  author?: string
  glaze?: string
  form?: string
  score?: number
  grade?: string
  thumb?: string
  profile?: unknown
}

const glazeIds = new Set(['qinghua', 'qingci', 'langyao', 'yingqing', 'jilan', 'youlihong', 'tianqing', 'tianbai'])
const formIds = new Set(['meiping', 'yuhuchun', 'guan', 'tianqiu', 'hulu', 'shangping'])
const grades = new Set(['S+', 'S', 'A', 'B', 'C'])

app.post<{ Body: WorkBody }>('/api/works', async (req, reply) => {
  const playerId = verifyToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''))
  if (!playerId) return reply.code(401).send({ error: 'unauthorized' })
  const player = getPlayer(playerId)
  if (!player) return reply.code(401).send({ error: 'unknown player' })

  const b = req.body ?? {}
  const title = String(b.title || '').trim().slice(0, 40) || '无题'
  const author = player.nickname
  const glaze = String(b.glaze || '')
  const form = String(b.form || '')
  const grade = String(b.grade || 'C')
  const score = Math.round(Number(b.score))
  const thumb = String(b.thumb || '')

  if (!glazeIds.has(glaze) || !formIds.has(form) || !grades.has(grade)) {
    return reply.code(400).send({ error: 'bad glaze/form/grade' })
  }
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return reply.code(400).send({ error: 'bad score' })
  }
  if (!thumb.startsWith('data:image/') || thumb.length > 1_600_000) {
    return reply.code(400).send({ error: 'bad thumbnail' })
  }

  const row: WorkRow = {
    id: crypto.randomUUID(),
    player_id: playerId,
    author,
    title,
    glaze,
    form,
    score,
    grade,
    thumb,
    profile: b.profile ? JSON.stringify(b.profile).slice(0, 200_000) : null,
    created_at: Date.now(),
  }
  insertWork(row)
  const work = {
    id: row.id,
    title: row.title,
    author: row.author,
    glaze: row.glaze,
    form: row.form,
    score: row.score,
    grade: row.grade,
    thumb: row.thumb,
    createdAt: row.created_at,
  }
  broadcast({ type: 'work:new', work })
  return { work }
})

app.get<{ Querystring: { limit?: string } }>('/api/works', async (req) => {
  const limit = Number(req.query.limit || 30)
  return {
    works: listWorks(Number.isFinite(limit) ? limit : 30).map((w) => ({
      id: w.id,
      title: w.title,
      author: w.author,
      glaze: w.glaze,
      form: w.form,
      score: w.score,
      grade: w.grade,
      thumb: w.thumb,
      createdAt: w.created_at,
    })),
  }
})

app.get('/api/leaderboard', async () => {
  return { board: listLeaderboard(10) }
})

/* ----------------------------- 存档 ----------------------------- */

app.post<{ Body: { state?: unknown } }>('/api/save', async (req, reply) => {
  const playerId = verifyToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''))
  if (!playerId) return reply.code(401).send({ error: 'unauthorized' })
  const data = JSON.stringify(req.body?.state ?? {})
  if (data.length > 1_000_000) return reply.code(413).send({ error: 'save too large' })
  saveState(playerId, data)
  return { ok: true }
})

app.get('/api/save', async (req, reply) => {
  const playerId = verifyToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''))
  if (!playerId) return reply.code(401).send({ error: 'unauthorized' })
  const row = loadState(playerId)
  return row ? { state: JSON.parse(row.data), updatedAt: row.updated_at } : { state: null }
})

app.get('/api/health', async () => ({ ok: true, name: '窑火千年', online: clients.size, time: Date.now() }))

/* ----------------------------- WebSocket ----------------------------- */

app.register(async (instance) => {
  instance.get('/ws', { websocket: true }, (socket) => {
    const client = { send: (data: string) => socket.send(data) }
    clients.add(client)
    socket.send(JSON.stringify({ type: 'hello', online: clients.size }))
    broadcast({ type: 'presence', online: clients.size })
    socket.on('close', () => {
      clients.delete(client)
      broadcast({ type: 'presence', online: clients.size })
    })
  })
})

/* ----------------------------- 静态站点 ----------------------------- */

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url))
if (existsSync(clientDist)) {
  await app.register(fastifyStatic, {
    root: clientDist,
    prefix: '/',
    wildcard: false,
  })
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith('/api') || req.raw.url?.startsWith('/ws')) {
      return reply.code(404).send({ error: 'not found' })
    }
    return reply.sendFile('index.html')
  })
} else {
  app.get('/', async () => ({
    ok: true,
    hint: '开发模式：请访问 Vite 客户端 http://127.0.0.1:5173 ，或先执行 npm run build。',
  }))
}

mkdirSync(path.join(clientDist, '..'), { recursive: true })

try {
  await app.listen({ port: PORT, host: HOST })
  app.log.info(`窑火千年 · server on http://127.0.0.1:${PORT}`)
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
