#!/usr/bin/env node
/**
 * 手部代理安全冒烟：启动真实 hands-server.ps1（随机端口 + 临时沙盒目录），
 * 验证回环鉴权、/health 不泄露窗口、截图路径沙盒防越界、输入长度与坐标校验。
 * 全程不移动真实鼠标、不发送真实键盘事件。
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { InputAgent } from '../core/input.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT = path.join(HERE, 'hands-server.ps1')
const POWERSHELL = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer()
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port
      s.close(() => resolve(port))
    })
    s.on('error', reject)
  })
}

const port = await freePort()
const token = 'hands_test_tok_' + Math.random().toString(36).slice(2)
const dir = await mkdtemp(path.join(os.tmpdir(), 'bibao-hands-sec-'))
const screensDir = path.join(dir, 'screens')
const baseURL = `http://127.0.0.1:${port}`

const child = spawn(
  POWERSHELL,
  ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Port', String(port)],
  {
    env: {
      ...process.env,
      BIBAO_HANDS_TOKEN: token,
      BIBAO_HANDS_SCREENS_DIR: screensDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  },
)

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })

async function waitReady(timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseURL}/health`, { signal: AbortSignal.timeout(800) })
      if (res.ok) return await res.json()
    } catch {
      /* waiting */
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('hands-server did not start in time')
}

try {
  const health = await waitReady()
  check('GET /health 免鉴权可用且不含窗口列表', health?.ok === true && !health.list && health.authRequired === true, JSON.stringify(health))

  const unauthWindows = await fetch(`${baseURL}/windows`)
  const unauthAct = await fetch(`${baseURL}/act`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cmd: 'move', args: { x: 10, y: 10 } }),
  })
  check('无 Token 访问 /windows 与 /act 返回 401', unauthWindows.status === 401 && unauthAct.status === 401, `${unauthWindows.status}/${unauthAct.status}`)

  const agent = new InputAgent({ baseURL, token })
  const size = await agent.size()
  check('InputAgent 携带 Token 正常查询屏幕尺寸', Number(size.width) > 0 && Number(size.height) > 0, JSON.stringify(size))

  // 路径逃逸拦截：沙盒外目录 + .. 遍历 + 非图片扩展名
  await assert.rejects(() => agent.shot(path.join(dir, 'outside.png')), /沙盒|目录|不允许|path/i)
  await assert.rejects(() => agent.shot(path.join(screensDir, '..', 'escape.png')), /沙盒|目录|不允许|path/i)
  await assert.rejects(() => agent.shot(path.join(screensDir, 'evil.exe')), /扩展名|格式|不允许/i)
  check('shot 拒绝沙盒外路径、.. 越界和非图片扩展名', true, screensDir)

  // 超长输入与非法坐标拦截（不实际触发鼠标键盘）
  await assert.rejects(() => agent.type('a'.repeat(600)), /长度|超限|过长/i)
  await assert.rejects(() => agent.act('move', { x: 'not-a-number', y: 10 }), /坐标|无效/i)
  check('type 超长文本与非法坐标被拒绝', true, '')

  // 正常沙盒内截图通过路径校验（在锁屏/无交互桌面环境下允许仅报 CopyFromScreen 句柄异常，绝不报路径/鉴权拒绝）
  let shotPassedSandbox = false
  let shotDetail = ''
  try {
    const okShot = await agent.shot(path.join(screensDir, 'ok-test.jpg'), { maxWidth: 160, format: 'jpeg' })
    shotPassedSandbox = okShot?.ok === true && okShot.width > 0
    shotDetail = JSON.stringify(okShot)
  } catch (err) {
    const msg = String(err?.message ?? err)
    shotPassedSandbox = /CopyFromScreen|句柄无效|handle is invalid/i.test(msg)
    shotDetail = `sandbox-passed (headless GDI): ${msg}`
  }
  check('沙盒内合法截图路径放行', shotPassedSandbox, shotDetail)

  // 鉴权退出
  const quitRes = await agent.request('/quit', { method: 'POST' })
  check('携带 Token 可正常 /quit 关闭服务', quitRes?.ok === true, JSON.stringify(quitRes))
} finally {
  try { child.kill() } catch { /* ignore */ }
  await new Promise((r) => setTimeout(r, 200))
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
