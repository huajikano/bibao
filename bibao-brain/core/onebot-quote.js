/**
 * OneBot 11 引用回复与合并转发上下文展开（仅 snowluma）。
 *
 * 目标：让比宝在群友引用旧消息、引用她自己刚才的话、或发来合并转发时，
 * 真正"看见"被引用的内容和图片；拉取失败时静默降级，绝不阻塞或炸掉主链路。
 */

import { SnowlumaBridge, messageSegments } from './snowluma.js'

const MAX_QUOTE_CHARS = 180
const MAX_FORWARD_CHARS = 420
const MAX_FORWARD_LINES = 8
const MAX_QUOTED_IMAGES = 2

function senderNameOf(payload = {}) {
  return String(
    payload?.sender?.card ||
      payload?.sender?.nickname ||
      payload?.sender?.name ||
      payload?.nickname ||
      payload?.user_id ||
      '某人',
  ).trim()
}

function forwardIdsOf(segments = []) {
  const ids = []
  for (const segment of segments) {
    if (segment?.type !== 'forward') continue
    const id = String(segment?.data?.id ?? segment?.data?.resid ?? '').trim()
    if (id && !ids.includes(id)) ids.push(id)
  }
  return ids
}

function dedupeImages(list = [], limit = MAX_QUOTED_IMAGES) {
  const seen = new Set()
  const out = []
  for (const image of list) {
    const key = String(image?.fileId || image?.url || '')
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(image)
    if (out.length >= limit) break
  }
  return out
}

async function safeCall(bridge, action, params, timeoutMs) {
  try {
    const res = await bridge.call(action, params, timeoutMs)
    return res?.data ?? res ?? null
  } catch {
    return null
  }
}

async function expandForwards(bridge, initialIds, { maxHops = 3, timeoutMs = 3000 } = {}) {
  const queue = [...new Set((initialIds ?? []).map((item) => String(item ?? '').trim()).filter(Boolean))]
  const seen = new Set()
  const lines = []
  const images = []
  let hops = 0
  let usedChars = 0

  while (queue.length && hops < maxHops && lines.length < MAX_FORWARD_LINES && usedChars < MAX_FORWARD_CHARS) {
    const id = queue.shift()
    if (!id || seen.has(id)) continue
    seen.add(id)
    hops += 1

    const payload = await safeCall(bridge, 'get_forward_msg', { id, message_id: id }, timeoutMs)
    const nodes = Array.isArray(payload?.messages)
      ? payload.messages
      : Array.isArray(payload?.message)
        ? payload.message
        : []
    const walkNodes = (list, depth = 0) => {
      if (depth > 3 || !Array.isArray(list)) return
      for (const node of list) {
        if (lines.length >= MAX_FORWARD_LINES || usedChars >= MAX_FORWARD_CHARS) break
        const content = node?.data?.content ?? node?.content ?? node?.message
        const segments = messageSegments(content)
        const inlineNodes = segments.filter((seg) => seg?.type === 'node')
        if (inlineNodes.length) {
          walkNodes(inlineNodes, depth + 1)
          continue
        }
        for (const nested of forwardIdsOf(segments)) {
          if (!seen.has(nested)) queue.push(nested)
        }
        images.push(...SnowlumaBridge.imagesOf(segments))
        const body = SnowlumaBridge.textOf(segments).replace(/\s+/g, ' ').trim()
        if (!body) continue
        const who = senderNameOf(node?.data ?? node)
        const line = `${who}：${body.slice(0, 90)}`
        if (usedChars + line.length > MAX_FORWARD_CHARS && lines.length) break
        lines.push(line)
        usedChars += line.length
      }
    }
    walkNodes(nodes, 0)
  }

  return { lines, images: dedupeImages(images) }
}

/**
 * 展开一条已归一化的 OneBot 消息里的引用与合并转发。
 * 绝不抛出异常：任意网络/接口失败均保留原消息降级返回。
 */
export async function enrichOneBotMessage(message, { bridge, selfId = '', maxHops = 3, timeoutMs = 3000 } = {}) {
  if (!message || !bridge || typeof bridge.call !== 'function') return message
  const replyId = String(message.replyId ?? '').trim()
  const initialForwards = Array.isArray(message.forwardIds) ? message.forwardIds.slice() : []
  if (!replyId && !initialForwards.length) return message

  let quote = null
  let atMe = Boolean(message.atMe)
  const quotedImages = []
  const forwardQueue = [...initialForwards]

  if (replyId) {
    const parsedId = /^-?\d+$/.test(replyId) ? Number(replyId) : NaN
    const messageIdParam = Number.isSafeInteger(parsedId) ? parsedId : replyId
    const raw = await safeCall(
      bridge,
      'get_msg',
      { message_id: messageIdParam },
      timeoutMs,
    )
    if (raw && typeof raw === 'object') {
      const segments = messageSegments(raw.message)
      const senderId = String(raw.user_id ?? raw.sender?.user_id ?? '').trim()
      const senderName = senderNameOf(raw)
      const quoteText = SnowlumaBridge.textOf(segments).replace(/\s+/g, ' ').trim().slice(0, MAX_QUOTE_CHARS)
      const imgs = SnowlumaBridge.imagesOf(segments)
      quotedImages.push(...imgs)
      forwardQueue.push(...forwardIdsOf(segments))
      if (selfId && senderId && senderId === String(selfId)) {
        atMe = true
      }
      if (quoteText || imgs.length || senderId) {
        quote = {
          messageId: replyId,
          senderId,
          senderName,
          isSelf: Boolean(selfId && senderId && senderId === String(selfId)),
          text: quoteText,
        }
      }
    }
  }

  const expanded = forwardQueue.length
    ? await expandForwards(bridge, forwardQueue, { maxHops, timeoutMs })
    : { lines: [], images: [] }
  quotedImages.push(...expanded.images)

  const prefixes = []
  if (quote?.text) {
    const label = quote.isSelf ? '我刚才的话' : quote.senderName || '上一条'
    prefixes.push(`[引用 ${label}：${quote.text}]`)
  }
  const rawBase = String(message.text ?? '').trim()
  const baseText = expanded.lines.length && rawBase === '[转发消息]' ? '' : rawBase
  const suffixes = []
  if (expanded.lines.length) {
    suffixes.push(`[转发记录：${expanded.lines.join(' / ')}]`)
  }

  const parts = [...prefixes, baseText, ...suffixes].filter(Boolean)
  const text = parts.join(' ').trim() || baseText

  return {
    ...message,
    text,
    atMe,
    quote,
    quotedImages: dedupeImages(quotedImages),
    forwardSummary: expanded.lines,
  }
}

/**
 * 群聊克制引用规则：
 * 只有群聊且在等待/防抖期间有其他人插话、原消息不再是最后一条时，才给第一条气泡挂引用；
 * 私聊或无人插话时绝不机械引用。
 */
export function shouldQuoteGroupReply({ kind = 'group', messageId = null, senderId = '', recentBuffer = [] } = {}) {
  if (kind !== 'group' || messageId == null || messageId === '') return false
  if (!Array.isArray(recentBuffer) || recentBuffer.length < 2) return false
  const targetId = String(messageId)
  const sender = String(senderId ?? '')
  const index = recentBuffer.findIndex((item) => item?.messageId != null && String(item.messageId) === targetId)
  if (index >= 0) {
    return recentBuffer.slice(index + 1).some((item) => String(item?.senderId ?? '') !== sender)
  }
  // messageId 已被后续多条新消息挤出缓冲，说明中间一定插了话
  return recentBuffer.some((item) => String(item?.senderId ?? '') !== sender) || recentBuffer.length >= 6
}
