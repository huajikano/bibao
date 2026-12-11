#!/usr/bin/env node
/** 统一凭证脱敏与日志轮转冒烟。 */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { redactText, redactDeep, safeErrorMessage, rotateFileIfLarge } from '../core/redact.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })

const rawBearer = 'HTTP 401 Authorization: Bearer sk-1234567890abcdefghij failed'
const redBearer = redactText(rawBearer)
check('Bearer 与 sk- 密钥被清洗', !redBearer.includes('sk-1234567890') && redBearer.includes('[REDACTED]'), redBearer)

const rawQuery = 'ws://127.0.0.1:8080/ws?access_token=secret123&foo=1&api_key=abc999'
const redQuery = redactText(rawQuery)
check('URL Query 敏感参数被清洗且保留普通参数', !redQuery.includes('secret123') && !redQuery.includes('abc999') && redQuery.includes('foo=1'), redQuery)

const rawJson = '{"apiKey":"my-secret-val","token":"tok123","gh":"ghp_0123456789abcdef0123456789abcdef0123","ok":true}'
const redJson = redactText(rawJson)
check('JSON 字段与 GitHub PAT 被清洗', !redJson.includes('my-secret-val') && !redJson.includes('tok123') && !redJson.includes('ghp_0123456789'), redJson)

const deep = redactDeep({
  url: 'ws://127.0.0.1:3001/?access_token=helloSecret',
  apiKey: 'plain-key-value',
  nested: [{ authorization: 'Bearer topsecret999', note: 'hello world' }],
})
check(
  '深度对象脱敏保留结构并隐藏敏感值',
  deep.apiKey === '[REDACTED]' &&
    !deep.url.includes('helloSecret') &&
    deep.nested[0].authorization === '[REDACTED]' &&
    deep.nested[0].note === 'hello world',
  JSON.stringify(deep),
)

const errMsg = safeErrorMessage(new Error('upstream failed: Bearer mytoken1234567890 https://x.test?token=zzz'), 80)
check('safeErrorMessage 脱敏并截断', !errMsg.includes('mytoken') && !errMsg.includes('zzz') && errMsg.length <= 80, errMsg)

const dir = await mkdtemp(path.join(os.tmpdir(), 'bibao-redact-'))
try {
  const logFile = path.join(dir, 'snowluma-log.jsonl')
  await writeFile(logFile, 'x'.repeat(2048), 'utf8')
  const rotated = await rotateFileIfLarge(logFile, 1024)
  const prev = await stat(logFile + '.prev').catch(() => null)
  const curr = await stat(logFile).catch(() => null)
  check('超限日志自动轮转为 .prev', rotated === true && Boolean(prev?.isFile()) && curr === null, `rotated=${rotated}`)
  const prevBody = await readFile(logFile + '.prev', 'utf8')
  assert.equal(prevBody.length, 2048)
} finally {
  await rm(dir, { recursive: true, force: true })
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
