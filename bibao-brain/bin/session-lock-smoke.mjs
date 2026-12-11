#!/usr/bin/env node
/** 会话级串行锁冒烟：同会话有序不交叉、跨会话并发、超时保护、空闲自动回收。 */
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { SessionLockManager } from '../core/session-lock.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })

const locks = new SessionLockManager({ timeoutMs: 200 })

// 1. 同会话严格串行
const trace = []
const first = locks.run('group:100', async () => {
  trace.push('a-start')
  await delay(60)
  trace.push('a-end')
  return 'A'
})
const second = locks.run('group:100', async () => {
  trace.push('b-start')
  await delay(10)
  trace.push('b-end')
  return 'B'
})
const [r1, r2] = await Promise.all([first, second])
check('同会话串行不交叉', r1 === 'A' && r2 === 'B' && trace.join(',') === 'a-start,a-end,b-start,b-end', trace.join(','))

// 2. 跨会话并发互不阻塞
const parallelTrace = []
await Promise.all([
  locks.run('group:1', async () => {
    parallelTrace.push('g1-start')
    await delay(60)
    parallelTrace.push('g1-end')
  }),
  locks.run('private:2', async () => {
    parallelTrace.push('p2-start')
    await delay(10)
    parallelTrace.push('p2-end')
  }),
])
check(
  '跨会话并发不互相阻塞',
  parallelTrace.indexOf('p2-end') < parallelTrace.indexOf('g1-end'),
  parallelTrace.join(','),
)

// 3. 超时保护，且不阻塞后续任务
const holder = locks.run('group:slow', async () => {
  await delay(180)
  return 'slow'
})
await delay(10)
let timedOut = false
try {
  await locks.run('group:slow', async () => 'never', { timeoutMs: 40 })
} catch (error) {
  timedOut = error?.code === 'SESSION_LOCK_TIMEOUT'
}
assert.equal(await holder, 'slow')
const afterTimeout = await locks.run('group:slow', async () => 'recovered')
check('等待锁超时报错且不污染后续排队', timedOut && afterTimeout === 'recovered', `timedOut=${timedOut} after=${afterTimeout}`)

// 4. 空闲释放，不泄漏 Map
check('全部释放后无残留锁条目', locks.size === 0, `size=${locks.size}`)

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
