#!/usr/bin/env node
/** 视觉端点兼容：完整 URL、拼接 JSON、SSE、纯文本都能读。 */
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createVision } from '../core/vision.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
let authHits = 0
const server = createServer((req, res) => {
  if (req.url?.startsWith('/auth-fail')) {
    authHits += 1
    res.writeHead(401, { 'content-type': 'application/json' })
    res.end('{"error":"invalid Bearer sk-secret1234567890abcdef"}')
    return
  }
  res.writeHead(200, { 'content-type': req.url?.startsWith('/sse') ? 'text/event-stream' : 'application/json' })
  if (req.url?.startsWith('/sse')) {
    res.end('data: {"choices":[{"delta":{"content":"红色"}}]}\n\ndata: [DONE]\n\n')
    return
  }
  if (req.url?.startsWith('/text')) {
    res.end('一只猫坐在窗边')
    return
  }
  // 模拟中转站把两个 JSON 对象拼在一起（用户遇到的 non-whitespace 报错）
  res.end('{"choices":[{"message":{"content":"红色"}}]}\n{"extra":true}')
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const shared = { model: 'spark-x2.6', apiKey: 'test-key' }

const concatenated = createVision({ ...shared, baseURL: `http://127.0.0.1:${port}/v1/chat/completions` })
const first = await concatenated.describe(png, { prompt: '只说颜色', maxTokens: 20 })
check('完整 URL + 拼接 JSON', first.text === '红色', first.text)

const sse = createVision({ ...shared, baseURL: `http://127.0.0.1:${port}/sse` })
const second = await sse.describe(png, { prompt: '只说颜色', maxTokens: 20 })
check('SSE 响应', second.text === '红色', second.text)

const plain = createVision({ ...shared, baseURL: `http://127.0.0.1:${port}/text` })
const third = await plain.describe(png, { prompt: '描述一下', maxTokens: 20 })
check('纯文本响应', third.text.includes('一只猫'), third.text)

await assert.rejects(
  () => concatenated.describe('data:image/png;base64,' + 'A'.repeat(11_200_000)),
  /图片太大/,
)
check('超限 data URL 在发请求前被拒绝', true)
await assert.rejects(() => concatenated.describe('data:text/plain;base64,SGVsbG8='), /data URL 无效/)
check('非图片 data URL 被拒绝', true)

// 远程 SSRF 拦截（回环与内网）
await assert.rejects(() => concatenated.describe('http://127.0.0.1:8080/a.png'), /拒绝内网|地址不允许|不允许/)
await assert.rejects(() => concatenated.describe('http://192.168.1.10/a.png'), /拒绝内网|地址不允许|不允许/)
check('视觉远程图拒绝回环与内网 SSRF 地址', true)

// 远程假图魔数校验 + 流式超 8MB 拦截
const origFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = String(typeof input === 'string' || input instanceof URL ? input : input.url)
  if (url === 'https://img.example.test/fake.png') {
    return new Response(Buffer.from('<html>not an image</html>'), { headers: { 'content-type': 'image/png' } })
  }
  if (url === 'https://img.example.test/huge.png') {
    const chunk = Buffer.alloc(1024 * 1024, 0x41)
    let sent = 0
    const stream = new ReadableStream({
      pull(controller) {
        if (sent >= 9) { controller.close(); return }
        sent += 1
        controller.enqueue(chunk)
      },
    })
    return new Response(stream, { headers: { 'content-type': 'image/png' } })
  }
  return origFetch(input, init)
}
try {
  await assert.rejects(() => concatenated.describe('https://img.example.test/fake.png'), /格式不受支持|不是有效图片/)
  check('伪造 Content-Type 的假图被魔数校验拒绝', true)
  await assert.rejects(() => concatenated.describe('https://img.example.test/huge.png'), /图片太大/)
  check('超 8 MB 流式图片在读完前被中断拒绝', true)
} finally {
  globalThis.fetch = origFetch
}

// 401 鉴权失败冷却退避 + 错误脱敏
const authBad = createVision({ ...shared, baseURL: `http://127.0.0.1:${port}/auth-fail`, authCooldownMs: 60_000 })
let firstAuthErr = ''
try {
  await authBad.describe(png, { prompt: '测冷却1' })
} catch (err) {
  firstAuthErr = String(err?.message ?? '')
}
let secondAuthErr = ''
try {
  await authBad.describe(png, { prompt: '测冷却2' })
} catch (err) {
  secondAuthErr = String(err?.message ?? '')
}
check(
  '401 错误脱敏并进入冷却退避不再重复请求上游',
  authHits === 1 && !firstAuthErr.includes('sk-secret1234567890') && /冷却/.test(secondAuthErr),
  `hits=${authHits} err1=${firstAuthErr} err2=${secondAuthErr}`,
)

server.closeAllConnections?.()
await new Promise((resolve) => server.close(resolve))
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
