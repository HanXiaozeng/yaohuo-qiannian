/*
 * 窑火千年 · 桌面壳
 * 复用同一个 Node 服务与 Web 客户端：桌面版只是把浏览器换成 Electron。
 * 使用前：npm run build && npm --prefix apps/desktop install
 * 启动：   npm run desktop
 */
const { app, BrowserWindow, dialog } = require('electron')
const { spawn } = require('node:child_process')
const path = require('node:path')
const http = require('node:http')

const ROOT = path.resolve(__dirname, '..', '..')
const PORT = Number(process.env.PORT || 8787)
let server = null

function waitForServer(timeoutMs = 15000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get({ host: '127.0.0.1', port: PORT, path: '/api/health', timeout: 800 }, (res) => {
        res.resume()
        resolve(true)
      })
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error('server timeout'))
        else setTimeout(tick, 250)
      })
      req.on('timeout', () => req.destroy())
    }
    tick()
  })
}

function startServer() {
  server = spawn('node', [path.join(ROOT, 'apps', 'server', 'src', 'index.ts')], {
    cwd: path.join(ROOT, 'apps', 'server'),
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'inherit',
    windowsHide: true,
  })
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#080605',
    title: '窑火千年 · 景德镇陶瓷技艺',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  })
  await win.loadURL(`http://127.0.0.1:${PORT}/`)
}

app.whenReady().then(async () => {
  try {
    startServer()
    await waitForServer()
    await createWindow()
  } catch (err) {
    dialog.showErrorBox('启动失败', `无法启动本地服务：${err.message}\n请先执行 npm run build。`)
    app.quit()
  }
})

app.on('window-all-closed', () => {
  if (server) server.kill()
  app.quit()
})

app.on('before-quit', () => {
  if (server) server.kill()
})
