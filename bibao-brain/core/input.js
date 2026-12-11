/**
 * 手：和"手部代理"通信的客户端。
 *
 * 刻意不在插件进程里 spawn 任何子进程——上次那样做直接把 DSH 主进程带崩了。
 * 现在改成：你自己启动一个独立的小服务（bin/start-hands.bat），插件通过
 * 127.0.0.1 的 HTTP 跟它说话，并携带本机回环鉴权 Token。
 */

import { safeErrorMessage } from './redact.js'

const DEFAULT_BASE = 'http://127.0.0.1:8788'

export class InputAgent {
  constructor({ baseURL = DEFAULT_BASE, token = '', log = () => {} } = {}) {
    this.baseURL = String(baseURL).replace(/\/+$/, '')
    this.token = String(token || process.env.BIBAO_HANDS_TOKEN || '').trim()
    this.log = log
    this.lastError = ''
  }

  setToken(token = '') {
    this.token = String(token ?? '').trim()
  }

  _headers(extra = {}) {
    return {
      ...extra,
      ...(this.token
        ? {
            'x-bibao-hands-token': this.token,
            authorization: `Bearer ${this.token}`,
          }
        : {}),
    }
  }

  async request(pathname, options = {}, timeoutMs = 5000) {
    const timeoutSig = AbortSignal.timeout(timeoutMs)
    const signal = options.signal ? AbortSignal.any([options.signal, timeoutSig]) : timeoutSig
    const res = await fetch(`${this.baseURL}${pathname}`, {
      ...options,
      headers: this._headers(options.headers ?? {}),
      signal,
    })
    const text = await res.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (!res.ok || !data || data.ok === false) {
      throw new Error(safeErrorMessage(data?.error ?? `手部代理返回 ${res.status}`, 160))
    }
    return data
  }

  async ping() {
    try {
      const data = await this.request('/health', {}, 2000)
      return Boolean(data?.ok)
    } catch (error) {
      this.lastError = safeErrorMessage(error, 160)
      return false
    }
  }

  /**
   * 找到游戏窗口。换分辨率/切无边框全屏后标题可能变，所以：
   * 先按标题找；如果它比"屏幕里最大的窗口"小很多，就用最大的那个。
   */
  async rect(match = 'TFT') {
    const data = await this.request('/windows')
    const list = (Array.isArray(data.list) ? data.list : []).filter((item) => item.visible && item.w > 200 && item.hgt > 150)
    if (!list.length) return null
    const area = (item) => item.w * item.hgt
    list.sort((a, b) => area(b) - area(a))
    const biggest = list[0]
    const titled = list.find((item) => String(item.title).includes(match)) ?? null
    const win = titled && area(titled) >= area(biggest) * 0.6 ? titled : biggest
    return { x: win.x, y: win.y, w: win.w, h: win.hgt, title: win.title }
  }

  async focus(match) {
    return this.request('/focus', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ match }),
    })
  }

  async pos() {
    const data = await this.request('/pos')
    return { x: data.x, y: data.y }
  }

  async size() {
    const data = await this.request('/size')
    return { width: data.width, height: data.height, x: data.x, y: data.y }
  }

  act(cmd, args = {}, timeoutMs = 12000) {
    return this.request(
      '/act',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ cmd, args }),
      },
      timeoutMs,
    )
  }

  move(x, y) {
    return this.act('move', { x: Math.round(x), y: Math.round(y) })
  }

  click(x, y, button = 'l') {
    return this.act('click', { x: Math.round(x), y: Math.round(y), button })
  }

  drag(x1, y1, x2, y2, ms = 300) {
    return this.act('drag', { x1, y1, x2, y2, ms }, 20000)
  }

  key(combo) {
    return this.act('key', { combo })
  }

  type(text) {
    return this.act('type', { text })
  }

  shot(file, { maxWidth = 0, format = 'png', rect = null } = {}) {
    return this.act('shot', { path: file, maxWidth, format, rect }, 20000)
  }
}
