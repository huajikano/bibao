/**
 * 视觉：把一张图交给"看得见"的模型，拿回一句话。
 *
 * 刻意不内置任何本地模型——只用你在 DSH 里已经配好的 OpenAI 兼容端点。
 * 图片只在本次调用里存在，不落盘；同一张图按内容哈希缓存，不重复花钱。
 */

import { createHash } from 'node:crypto'
import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { estimateTokens, safeReasoningOptions } from './usage.js'
import { stickerImageType } from './sticker-media.js'
import { redactText } from './redact.js'

const MAX_BYTES = 8 * 1024 * 1024
const MAX_TEXT_RESPONSE_BYTES = 2 * 1024 * 1024
const DEFAULT_AUTH_COOLDOWN_MS = 5 * 60_000
const AUTH_ERROR_CODES = new Set([401, 402, 403])

function isPrivateIpv4(a, b) {
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a >= 224) return true
  return false
}

export function isPrivateHost(hostname = '') {
  const host = String(hostname).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '')
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true
  if (host.includes(':')) {
    if (host === '::' || host === '::1' || /^0(?::0){1,7}$/.test(host) || /^0(?::0){6}:0*1$/.test(host)) {
      return true
    }
    // IPv4-mapped IPv6: ::ffff:127.0.0.1 或 WHATWG URL 规范化后的 ::ffff:7f00:1
    const mappedV4 = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
    if (mappedV4) return isPrivateIpv4(Number(mappedV4[1]), Number(mappedV4[2]))
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host)
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16)
      return isPrivateIpv4((hi >> 8) & 0xff, hi & 0xff)
    }
    if (/^fe[89ab][0-9a-f]:/.test(host)) return true
    if (/^f[cd][0-9a-f]{2}:/.test(host)) return true
    return false
  }
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (m) return isPrivateIpv4(Number(m[1]), Number(m[2]))
  return false
}

async function assertPublicHost(url) {
  if (isPrivateHost(url.hostname)) {
    throw new Error('拒绝内网或回环图片地址')
  }
  const bare = url.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '')
  if (!bare || isIP(bare)) return
  let records = []
  try {
    records = await dnsLookup(bare, { all: true })
  } catch {
    return
  }
  if (records.some((rec) => isPrivateHost(rec?.address))) {
    throw new Error('拒绝解析到内网或回环的图片地址')
  }
}

function parseRemoteImageUrl(input) {
  let url
  try {
    url = new URL(String(input))
  } catch {
    throw new Error('图片地址无效')
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('图片地址不允许')
  }
  if (isPrivateHost(url.hostname)) {
    throw new Error('拒绝内网或回环图片地址')
  }
  return url
}

function decodeDataImage(url) {
  const match = /^data:(image\/(?:png|jpeg|jpg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/i.exec(String(url))
  if (!match || match[2].length % 4 === 1) throw new Error('图片 data URL 无效')
  const pad = match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0
  const approxBytes = Math.floor((match[2].length * 3) / 4) - pad
  if (approxBytes > MAX_BYTES) throw new Error('图片太大')
  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length > MAX_BYTES) throw new Error('图片太大')
  const detected = stickerImageType(buffer)
  if (!detected) throw new Error('不是有效图片，格式不受支持')
  return { dataUrl: `data:${detected};base64,${buffer.toString('base64')}`, buffer, type: detected }
}

async function downloadRemoteImage(rawUrl, signal) {
  if (signal?.aborted) throw signal.reason ?? new Error('视觉请求已取消')
  let url = parseRemoteImageUrl(rawUrl)
  for (let hop = 0; hop <= 2; hop += 1) {
    await assertPublicHost(url)
    const reqSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000)
    const res = await fetch(url, { redirect: 'manual', signal: reqSignal })
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      await res.body?.cancel()
      const loc = res.headers.get('location')
      if (!loc) throw new Error('图片跳转地址缺失')
      url = parseRemoteImageUrl(new URL(loc, url))
      continue
    }
    if (!res.ok) {
      await res.body?.cancel()
      throw new Error(`图片下载失败 ${res.status}`)
    }
    const declaredLen = Number(res.headers.get('content-length'))
    if (Number.isFinite(declaredLen) && declaredLen > MAX_BYTES) {
      await res.body?.cancel()
      throw new Error('图片太大')
    }
    let buffer
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader()
      const chunks = []
      let total = 0
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          total += value.byteLength
          if (total > MAX_BYTES) {
            await reader.cancel().catch(() => {})
            throw new Error('图片太大')
          }
          chunks.push(value)
        }
      } finally {
        reader.releaseLock()
      }
      buffer = Buffer.concat(chunks, total)
    } else if (res.body) {
      const chunks = []
      let total = 0
      for await (const part of res.body) {
        total += part.byteLength
        if (total > MAX_BYTES) throw new Error('图片太大')
        chunks.push(part)
      }
      buffer = Buffer.concat(chunks, total)
    } else {
      buffer = Buffer.from(await res.arrayBuffer())
      if (buffer.length > MAX_BYTES) throw new Error('图片太大')
    }
    const detected = stickerImageType(buffer)
    if (!detected) throw new Error('不是有效图片，格式不受支持')
    return { dataUrl: `data:${detected};base64,${buffer.toString('base64')}`, buffer, type: detected }
  }
  throw new Error('图片跳转次数过多')
}

async function loadImageInput(url, signal) {
  if (signal?.aborted) throw signal.reason ?? new Error('视觉请求已取消')
  if (/^data:/i.test(String(url))) return decodeDataImage(url)
  return downloadRemoteImage(url, signal)
}

export function createVision({
  baseURL,
  apiKey,
  model,
  timeoutMs = 60000,
  authCooldownMs = DEFAULT_AUTH_COOLDOWN_MS,
  onUsage = null,
} = {}) {
  const cache = new Map()
  const stats = { calls: 0, cached: 0, failed: 0, last: null, authBlockedUntil: 0 }
  let authBlockedUntil = 0
  let lastAuthStatus = 0

  const endpoint = () => {
    const value = String(baseURL ?? '').trim().replace(/\/+$/, '')
    return /\/chat\/completions$/i.test(value) ? value : `${value}/chat/completions`
  }

  function parseModelResponse(raw) {
    const text = String(raw ?? '').trim()
    try {
      return JSON.parse(text)
    } catch {
      /* 继续尝试宽松解析 */
    }
    const dataLines = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter((line) => line && line !== '[DONE]')
    if (dataLines.length) {
      const pieces = []
      for (const line of dataLines) {
        try {
          const chunk = JSON.parse(line)
          const delta = chunk?.choices?.[0]?.delta?.content ?? chunk?.choices?.[0]?.message?.content
          if (delta) pieces.push(String(delta))
        } catch {
          /* 跳过坏的 SSE 行 */
        }
      }
      if (pieces.length) return { choices: [{ message: { content: pieces.join('') } }] }
    }
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
    const candidate = fenced?.[1] ?? text
    const objects = []
    for (let start = candidate.indexOf('{'); start >= 0; start = candidate.indexOf('{', start + 1)) {
      let depth = 0
      let quoted = false
      let escaped = false
      for (let index = start; index < candidate.length; index += 1) {
        const char = candidate[index]
        if (quoted) {
          if (escaped) escaped = false
          else if (char === '\\') escaped = true
          else if (char === '"') quoted = false
          continue
        }
        if (char === '"') quoted = true
        else if (char === '{') depth += 1
        else if (char === '}') {
          depth -= 1
          if (depth === 0) {
            try {
              const parsed = JSON.parse(candidate.slice(start, index + 1))
              if (parsed && typeof parsed === 'object') objects.push(parsed)
            } catch {
              /* 跳过坏对象 */
            }
            break
          }
        }
      }
      if (objects.length) break
    }
    if (objects.length) return objects[0]
    if (text && !text.startsWith('{') && !text.startsWith('[')) {
      return { choices: [{ message: { content: text } }] }
    }
    const stripKey = (s) => (apiKey ? String(s ?? '').split(String(apiKey)).join('[REDACTED]') : String(s ?? ''))
    throw new Error(`视觉返回不是合法 JSON：${redactText(stripKey(text)).slice(0, 120)}`)
  }

  return {
    stats,
    get enabled() {
      return Boolean(baseURL && apiKey && model)
    },
    async describe(
      url,
      {
        prompt = '用第一人称记下你看到的画面：谁、在哪、在做什么、有什么显眼的东西。60 字以内，只描述看到的，不要评价。',
        maxTokens = 200,
        reasoningEffort = 'low',
        signal,
      } = {},
    ) {
      if (!this.enabled) throw new Error('视觉模型没配置')
      if (Date.now() < authBlockedUntil) {
        stats.failed += 1
        throw new Error(`视觉鉴权/计费冷却中（HTTP ${lastAuthStatus}），请检查视觉模型 Key 或稍后再试`)
      }
      const fetched = await loadImageInput(url, signal)
      const dataUrl = fetched.dataUrl
      const hash = createHash('sha1').update(prompt + '|' + dataUrl).digest('hex').slice(0, 16)
      if (cache.has(hash)) {
        stats.cached += 1
        return { text: cache.get(hash), cached: true, buffer: fetched.buffer, type: fetched.type }
      }
      stats.calls += 1
      const startedAt = Date.now()
      try {
        const res = await fetch(endpoint(), {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
            stream: false,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  { type: 'image_url', image_url: { url: dataUrl } },
                ],
              },
            ],
          }),
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
        })
        const raw = (await res.text()).slice(0, MAX_TEXT_RESPONSE_BYTES)
        const stripKey = (s) => (apiKey ? String(s ?? '').split(String(apiKey)).join('[REDACTED]') : String(s ?? ''))
        if (!res.ok) {
          if (AUTH_ERROR_CODES.has(res.status)) {
            const cooldown = Number.isFinite(Number(authCooldownMs)) ? Math.max(0, Number(authCooldownMs)) : DEFAULT_AUTH_COOLDOWN_MS
            if (cooldown > 0) {
              authBlockedUntil = Date.now() + cooldown
              lastAuthStatus = res.status
              stats.authBlockedUntil = authBlockedUntil
            }
          }
          const safeRaw = redactText(stripKey(raw)).slice(0, 160)
          throw new Error(`视觉 HTTP ${res.status}: ${safeRaw}`)
        }
        const data = parseModelResponse(raw)
        const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text
        const text = (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part?.text ?? '').join('') : '').trim()
        if (!text) throw new Error(redactText(stripKey(data?.error?.message ?? '模型没有返回内容')))
        const clean = text.replace(/\s+/g, ' ').slice(0, 1600)
        const usage = data?.usage ?? null
        const cacheRead =
          Number(
            usage?.cache_read_input_tokens ??
              usage?.cache_read_tokens ??
              usage?.prompt_tokens_details?.cached_tokens ??
              usage?.input_tokens_details?.cached_tokens,
          ) || 0
        const cacheCreation = Number(usage?.cache_creation_input_tokens ?? usage?.cache_creation_tokens) || 0
        let input = Number(usage?.prompt_tokens ?? usage?.input_tokens) || estimateTokens(prompt)
        if (usage?.prompt_tokens != null && cacheRead) input = Math.max(0, input - cacheRead)
        try {
          onUsage?.({
            model,
            input,
            output: Number(usage?.completion_tokens ?? usage?.output_tokens) || estimateTokens(clean),
            cacheRead,
            cacheCreation,
            latencyMs: Date.now() - startedAt,
            estimated: !usage,
            raw: usage,
          })
        } catch {
          /* 统计失败不影响视觉 */
        }
        cache.set(hash, clean)
        if (cache.size > 200) cache.delete(cache.keys().next().value)
        stats.last = { text: clean, at: Date.now(), hash }
        return { text: clean, cached: false, buffer: fetched.buffer, type: fetched.type }
      } catch (error) {
        stats.failed += 1
        throw error
      }
    },
  }
}

/**
 * 视觉走 DSH：把图片存成附件，再用 llm.stream 让 DSH 里已登录的模型看图。
 * 不需要另填 baseURL / apiKey。
 */
export function createDshVision({ llm, attachments, provider, model, timeoutMs = 60000, onUsage = null } = {}) {
  const cache = new Map()
  const stats = { calls: 0, cached: 0, failed: 0, last: null }

  async function toAttachment(mediaType, buffer, name = 'screenshot') {
    if (!attachments?.saveImage) throw new Error('当前 DSH 没有提供附件服务，无法把图片交给视觉模型')
    return attachments.saveImage({ data: new Uint8Array(buffer), mediaType, name })
  }

  return {
    stats,
    get enabled() {
      return Boolean(llm && provider && model && attachments)
    },
    async describe(
      url,
      {
        prompt = '用第一人称记下你看到的画面：谁、在哪、在做什么、有什么显眼的东西。60 字以内，只描述看到的，不要评价。',
        maxTokens = 200,
        signal,
      } = {},
    ) {
      if (!this.enabled) throw new Error('视觉模型没配置')
      const { buffer, type } = await loadImageInput(url, signal)
      const hash = createHash('sha1').update(prompt + '|' + provider + '|' + model + '|').update(buffer).digest('hex').slice(0, 16)
      if (cache.has(hash)) {
        stats.cached += 1
        return { text: cache.get(hash), cached: true, buffer, type }
      }
      stats.calls += 1
      const startedAt = Date.now()
      try {
        const attachment = await toAttachment(type, buffer)
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        if (typeof timer.unref === 'function') timer.unref()
        const abort = () => controller.abort()
        if (signal?.aborted) {
          controller.abort()
        } else {
          signal?.addEventListener?.('abort', abort, { once: true })
        }
        const pieces = []
        const blockPieces = []
        try {
          const reasoning = await safeReasoningOptions(llm, { provider, model }, 'low')
          for await (const chunk of llm.stream({
            provider,
            model,
            stream: true,
            maxTokens,
            ...reasoning,
            signal: controller.signal,
            messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image', attachment }] }],
          })) {
            if (chunk?.type === 'text-delta' && chunk.text) pieces.push(String(chunk.text))
            if (chunk?.type === 'block-end' && chunk.block?.type === 'text' && chunk.block.text) blockPieces.push(String(chunk.block.text))
            if (chunk?.type === 'finish' && chunk.reason?.kind === 'error') {
              const reason = chunk.reason.failure
              throw new Error(`${reason?.code ?? 'llm-error'}: ${redactText(reason?.message ?? '').slice(0, 160)}`)
            }
          }
        } finally {
          clearTimeout(timer)
          signal?.removeEventListener?.('abort', abort)
        }
        const text = (pieces.join('') || blockPieces.join('')).trim()
        if (!text) throw new Error('模型没有返回内容')
        const clean = text.replace(/\s+/g, ' ').slice(0, 1600)
        try {
          onUsage?.({
            model: `${provider}/${model}`,
            input: estimateTokens(prompt),
            output: estimateTokens(clean),
            cacheRead: 0,
            cacheCreation: 0,
            latencyMs: Date.now() - startedAt,
            estimated: true,
          })
        } catch {
          /* 统计失败不影响视觉 */
        }
        cache.set(hash, clean)
        if (cache.size > 200) cache.delete(cache.keys().next().value)
        stats.last = { text: clean, at: Date.now(), hash }
        return { text: clean, cached: false, buffer, type }
      } catch (error) {
        stats.failed += 1
        throw error
      }
    },
  }
}
