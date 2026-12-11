import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SERVER = path.join(HERE, '..', 'bin', 'hands-server.ps1')
const PORT = 8788

const DEFAULT_DATA_DIR = () => path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'bibao')
let startingPromise = null

export async function ensureHandsToken(dataDir = DEFAULT_DATA_DIR()) {
  const fromEnv = String(process.env.BIBAO_HANDS_TOKEN ?? '').trim()
  if (fromEnv) return fromEnv
  const dir = dataDir || DEFAULT_DATA_DIR()
  const tokenFile = path.join(dir, 'hands-token')
  try {
    const existing = (await readFile(tokenFile, 'utf8')).trim()
    if (existing.length >= 16) return existing
  } catch {
    /* 尚未生成 */
  }
  const token = randomBytes(24).toString('hex')
  try {
    await mkdir(dir, { recursive: true })
    await writeFile(tokenFile, `${token}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    return token
  } catch (error) {
    if (error?.code === 'EEXIST') {
      try {
        const existing = (await readFile(tokenFile, 'utf8')).trim()
        if (existing.length >= 16) return existing
      } catch {
        /* 退回内存 token */
      }
    }
    return token
  }
}

export async function handsAlive(timeoutMs = 1200) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/health`, { signal: AbortSignal.timeout(timeoutMs) })
    if (!res.ok) return false
    const data = await res.json()
    return Boolean(data?.ok)
  } catch {
    return false
  }
}

/**
 * 启动"手"。之前这里用 spawn('pwsh') 直接把 DSH 带崩过一次：
 * 这台机器没有 pwsh，子进程 error 事件没人接，异常冒到主进程。
 * 现在：用绝对路径的 wscript.exe、detached + ignore stdio、error 事件全接住，
 * 并通过环境变量注入回环鉴权 Token 与截图沙盒目录。
 */
export function startHands({ log = () => {}, token = '', screensDir = '' } = {}) {
  return new Promise((resolve) => {
    let child
    let bootTimer = null
    try {
      const vbs = path.join(HERE, '..', 'bin', 'hands-hidden.vbs')
      const env = {
        ...process.env,
        ...(token ? { BIBAO_HANDS_TOKEN: String(token) } : {}),
        ...(screensDir ? { BIBAO_HANDS_SCREENS_DIR: String(screensDir) } : {}),
      }
      child = spawn('wscript.exe', [vbs, SERVER], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env,
      })
    } catch (error) {
      log(`spawn failed: ${error.message}`)
      resolve(false)
      return
    }
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      if (bootTimer) clearTimeout(bootTimer)
      bootTimer = null
      resolve(ok)
    }
    child.on('error', (error) => {
      log(`spawn error: ${error.message}`)
      finish(false)
    })
    child.unref()
    bootTimer = setTimeout(async () => {
      const ok = await handsAlive(3000)
      log(ok ? 'hands started' : 'hands did not answer')
      finish(ok)
    }, 6000)
    if (typeof bootTimer.unref === 'function') bootTimer.unref()
  })
}

/** 没起就起，起过就什么都不做；并发启动自动去重。 */
export async function ensureHands({ log = () => {}, dataDir = '', token = '', screensDir = '' } = {}) {
  if (await handsAlive()) return true
  if (startingPromise) return startingPromise
  const dir = dataDir || DEFAULT_DATA_DIR()
  startingPromise = (async () => {
    const resolvedToken = token || (await ensureHandsToken(dir))
    const resolvedScreens = screensDir || path.join(dir, 'screens')
    return startHands({ log, token: resolvedToken, screensDir: resolvedScreens })
  })().finally(() => {
    startingPromise = null
  })
  return startingPromise
}

export { PORT }
