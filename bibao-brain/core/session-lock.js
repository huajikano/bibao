/**
 * 会话级异步串行锁。
 *
 * 按 group:<id> 或 private:<userId> 串行化感知与气泡投递，
 * 避免同一会话的并发消息、防抖结算和主动分享交叉乱序发出；
 * 不同会话之间互不阻塞，空闲后自动回收 Map 条目。
 */

import { AsyncLocalStorage } from 'node:async_hooks'

export class SessionLockManager {
  constructor({ timeoutMs = 60_000 } = {}) {
    this.timeoutMs = Math.max(50, Number(timeoutMs) || 60_000)
    this.chains = new Map()
    this.held = new AsyncLocalStorage()
  }

  get size() {
    return this.chains.size
  }

  async run(key, fn, { timeoutMs = this.timeoutMs } = {}) {
    const sessionKey = key === undefined || key === null || key === '' ? 'default' : String(key)
    const active = this.held.getStore()
    if (active?.has(sessionKey)) {
      return await fn()
    }
    const entry = this.chains.get(sessionKey) ?? { tail: Promise.resolve(), count: 0 }
    entry.count += 1
    this.chains.set(sessionKey, entry)

    const prev = entry.tail
    let release
    const slot = new Promise((resolve) => {
      release = resolve
    })
    entry.tail = prev.then(
      () => slot,
      () => slot,
    )

    let released = false
    const cleanup = () => {
      if (released) return
      released = true
      release()
      entry.count -= 1
      if (entry.count <= 0 && this.chains.get(sessionKey) === entry) {
        this.chains.delete(sessionKey)
      }
    }

    const parsedLimit = Number(timeoutMs)
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, parsedLimit) : this.timeoutMs
    let timer = null
    let timedOut = false
    try {
      await Promise.race([
        prev,
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true
            const error = new Error(`会话锁等待超时：${sessionKey}`)
            error.code = 'SESSION_LOCK_TIMEOUT'
            reject(error)
          }, limit)
          if (typeof timer.unref === 'function') timer.unref()
        }),
      ])
    } catch (error) {
      cleanup()
      throw error
    } finally {
      if (timer) clearTimeout(timer)
    }

    if (timedOut) {
      cleanup()
      const error = new Error(`会话锁等待超时：${sessionKey}`)
      error.code = 'SESSION_LOCK_TIMEOUT'
      throw error
    }

    const nextHeld = new Set(active ?? [])
    nextHeld.add(sessionKey)
    try {
      return await this.held.run(nextHeld, () => fn())
    } finally {
      cleanup()
    }
  }
}
