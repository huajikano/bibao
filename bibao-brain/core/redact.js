/**
 * 统一凭证与敏感信息脱敏 + 日志单份轮转。
 *
 * 零外部依赖，供 snowluma 日志、LLM/视觉报错透传、BCI 审计共用，
 * 避免 API Key、Bearer Token 或 Query access_token 写入磁盘或暴露给前端。
 */

import { rename, stat } from 'node:fs/promises'

const SECRET_KEYS = '(?:api_?key|access_?token|auth_?token|refresh_?token|ws_?token|http_?token|hands_?token|session_?id|x-bibao-hands-token|x-access-token|x-api-key|secret|password|token|authorization)'
const SECRET_KEY_EXACT = /^(?:api_?key|apikey|access_?token|accesstoken|auth_?token|authtoken|refresh_?token|refreshtoken|ws_?token|wstoken|http_?token|httptoken|hands_?token|handstoken|session_?id|sessionid|x-bibao-hands-token|x-access-token|x-api-key|cookie|token|secret|password|authorization)$/i

const JSON_FIELD_DQ_RE = new RegExp(`("${SECRET_KEYS}"\\s*:\\s*")([^"\\\\]*(?:\\\\.[^"\\\\]*)*)(")`, 'gi')
const JSON_FIELD_SQ_RE = new RegExp(`('${SECRET_KEYS}'\\s*:\\s*')([^'\\\\]*(?:\\\\.[^'\\\\]*)*)(')`, 'gi')
const QUERY_PARAM_RE = new RegExp(`([?&]${SECRET_KEYS}=)([^&\\s'"<>]+)`, 'gi')
const KV_FIELD_RE = new RegExp(`(\\b(?:api_?key|access_?token|auth_?token|ws_?token|http_?token|hands_?token|secret|password)\\s*=\\s*)([^&\\s'",;]+)`, 'gi')
const AUTH_HEADER_RE = /(\b(?:authorization\s*:\s*(?:bearer|basic|token)|x-bibao-hands-token\s*:|x-api-key\s*:|x-access-token\s*:)\s*)[A-Za-z0-9._~+/-]+=*/gi
const BEARER_RE = /(\bbearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi
const RAW_TOKEN_RE = /\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g

export function redactText(input = '') {
  const raw = String(input ?? '')
  if (!raw) return ''
  return raw
    .replace(JSON_FIELD_DQ_RE, '$1[REDACTED]$3')
    .replace(JSON_FIELD_SQ_RE, '$1[REDACTED]$3')
    .replace(QUERY_PARAM_RE, '$1[REDACTED]')
    .replace(KV_FIELD_RE, '$1[REDACTED]')
    .replace(AUTH_HEADER_RE, '$1[REDACTED]')
    .replace(BEARER_RE, '$1[REDACTED]')
    .replace(RAW_TOKEN_RE, '[REDACTED]')
}

export function redactDeep(value, depth = 0, seen = new WeakSet()) {
  if (value == null) return value
  if (typeof value === 'string') return redactText(value)
  if (typeof value !== 'object') return value
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  if (value instanceof URL) return redactText(value.toString())
  if (value instanceof RegExp) return String(value)
  if (Buffer.isBuffer(value) || ArrayBuffer.isView(value)) return `[Binary ${value.byteLength} bytes]`
  if (value instanceof Error) return { name: value.name, message: redactText(value.message) }
  if (seen.has(value)) return '[Circular]'
  if (depth > 6) return '[Truncated]'
  seen.add(value)
  try {
    if (Array.isArray(value)) return value.map((item) => redactDeep(item, depth + 1, seen))
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      if (SECRET_KEY_EXACT.test(key) && typeof item === 'string' && item.trim()) {
        out[key] = '[REDACTED]'
      } else {
        out[key] = redactDeep(item, depth + 1, seen)
      }
    }
    return out
  } finally {
    seen.delete(value)
  }
}

export function safeErrorMessage(error, maxLen = 160) {
  const raw = error instanceof Error ? error.message : String(error ?? '')
  const cleaned = redactText(raw.replace(/\s+/g, ' ').trim())
  return cleaned.slice(0, Math.max(16, Number(maxLen) || 160))
}

/** 日志文件超过阈值时轮转为 .prev，只留一份历史，避免长期挂机撑爆磁盘。 */
export async function rotateFileIfLarge(filePath, maxBytes = 5 * 1024 * 1024) {
  try {
    const info = await stat(filePath)
    if (!info.isFile() || info.size < maxBytes) return false
    await rename(filePath, `${filePath}.prev`)
    return true
  } catch {
    return false
  }
}
