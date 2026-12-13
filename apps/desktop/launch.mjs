/**
 * 一键启动桌面版：
 * 1. 若尚未构建客户端，先构建
 * 2. 确保 Electron 已安装（apps/desktop）
 * 3. 启动 Electron 壳，壳内会拉起 Node 服务
 */
import { spawnSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)), '..')
const desktop = path.join(root, 'apps', 'desktop')
const dist = path.join(root, 'apps', 'client', 'dist', 'index.html')

if (!existsSync(dist)) {
  console.log('· 正在构建客户端…')
  const r = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: true })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

if (!existsSync(path.join(desktop, 'node_modules', 'electron'))) {
  console.log('· 首次运行，正在安装 Electron（约 100 MB）…')
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: desktop, stdio: 'inherit', shell: true })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

const child = spawn('npx', ['electron', '.'], { cwd: desktop, stdio: 'inherit', shell: true, env: { ...process.env } })
child.on('exit', (code) => process.exit(code ?? 0))
