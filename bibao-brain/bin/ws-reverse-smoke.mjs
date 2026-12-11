#!/usr/bin/env node
/**
 * 反向 WS 冒烟：模拟 snowluma 的 wsClient 连上插件，
 * 推送一条事件，并响应插件发出的 get_login_info / send_group_msg 动作。
 */
import { createConnection } from 'node:net'
import { randomBytes } from 'node:crypto'
import { OneBotWsServer } from '../core/onebot-ws-server.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })
const events = []
const statuses = []
const server = new OneBotWsServer({
  host: '127.0.0.1',
  port: 0,
  path: '/ws',
  token: 'test-token',
  onEvent: (event) => events.push(event),
  onStatus: (status) => statuses.push(status),
  logger: () => {},
})
await server.listen()
const url = `ws://127.0.0.1:${server.port}/ws?access_token=test-token`

const client = new WebSocket(url)
const clientActions = []
let messageId = 9001
client.addEventListener('message', (event) => {
  const payload = JSON.parse(String(event.data))
  if (!payload.action) return
  clientActions.push(payload.action)
  let data = {}
  if (payload.action === 'get_login_info') data = { user_id: 100000001, nickname: '泠' }
  if (payload.action === 'get_group_list') data = [{ group_id: 123456789, group_name: '测试群', member_count: 3 }]
  if (payload.action === 'send_group_msg') data = { message_id: messageId++ }
  client.send(JSON.stringify({ status: 'ok', retcode: 0, data, echo: payload.echo }))
})
await new Promise((resolve) => client.addEventListener('open', resolve, { once: true }))
await server.waitForPeer(3000)
check('wsClient 能连上并握手', server.peer !== null && statuses.some((item) => item.connected === true), url)

client.send(
  JSON.stringify({
    post_type: 'message',
    message_type: 'group',
    group_id: 123456789,
    user_id: 100000003,
    self_id: 100000001,
    message: [{ type: 'text', data: { text: '在吗' } }],
    time: Math.floor(Date.now() / 1000),
  }),
)
await new Promise((resolve) => setTimeout(resolve, 200))
check('事件能从 WS 客户端进来', events.length === 1 && events[0].post_type === 'message', `events=${events.length}`)
check('self_id 能从事件里认出来', server.selfId === '100000001', server.selfId)

const login = await server.loginInfo()
check('动作走同一条 WS', login?.user_id === 100000001 && clientActions.includes('get_login_info'), JSON.stringify(login))
const groups = await server.groupList()
check('群列表能通过 WS 取回', groups.length === 1 && groups[0].group_id === 123456789, `groups=${groups.length}`)
const sent = await server.sendGroup(123456789, '测试')
check('发消息动作能通过 WS 执行', sent === 9001 && clientActions.includes('send_group_msg'), `messageId=${sent}`)

let lastSentParams = null
client.addEventListener('message', (event) => {
  const payload = JSON.parse(String(event.data))
  if (payload.action === 'send_group_msg') lastSentParams = payload.params
})
const quotedSent = await server.sendGroup(123456789, '回你这句', '', { replyTo: 777, atUserId: 100000003 })
check(
  'sendGroup 支持可选 replyTo 与 atUserId 消息段',
  quotedSent === 9002 &&
    lastSentParams?.message?.[0]?.type === 'reply' &&
    String(lastSentParams?.message?.[0]?.data?.id) === '777' &&
    lastSentParams?.message?.[1]?.type === 'at' &&
    lastSentParams?.message?.[2]?.type === 'text',
  JSON.stringify(lastSentParams?.message),
)

const blankSent = await server.sendGroup(123456789, '   ')
check('纯空白气泡被拦截不发送', blankSent === null, String(blankSent))

const recSent = await server.sendRecord(123456789, 'base64://U0lMSw==', { group: true })
check(
  'sendRecord 发送标准 OneBot record 消息段',
  recSent === 9003 && lastSentParams?.message?.[0]?.type === 'record',
  JSON.stringify(lastSentParams?.message),
)

client.close()
await new Promise((resolve) => setTimeout(resolve, 150))

// 验证 RFC 6455 分片文本帧 + 控制帧插播（ping/pong）
function maskedClientFrame(opcode, fin, payloadBuf) {
  const mask = randomBytes(4)
  const len = payloadBuf.length
  const head = [((fin ? 0x80 : 0) | (opcode & 0x0f)), 0x80 | len]
  const masked = Buffer.allocUnsafe(len)
  for (let i = 0; i < len; i += 1) masked[i] = payloadBuf[i] ^ mask[i % 4]
  return Buffer.concat([Buffer.from(head), mask, masked])
}

const rawSocket = createConnection({ host: '127.0.0.1', port: server.port })
await new Promise((resolve) => rawSocket.once('connect', resolve))
const key = randomBytes(16).toString('base64')
rawSocket.write(
  `GET /ws?access_token=test-token HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
)
const receivedRaw = []
rawSocket.on('data', (chunk) => receivedRaw.push(chunk))
await new Promise((resolve) => setTimeout(resolve, 100))

const fragmentedJson = JSON.stringify({
  post_type: 'message',
  message_type: 'group',
  group_id: 123456789,
  user_id: 100000009,
  self_id: 100000001,
  message: [{ type: 'text', data: { text: '分片重组成一条' } }],
  time: Math.floor(Date.now() / 1000),
})
const buf = Buffer.from(fragmentedJson, 'utf8')
const mid = Math.floor(buf.length / 2)
rawSocket.write(maskedClientFrame(0x1, false, buf.subarray(0, mid)))
rawSocket.write(maskedClientFrame(0x9, true, Buffer.from('hi')))
rawSocket.write(maskedClientFrame(0x0, true, buf.subarray(mid)))
await new Promise((resolve) => setTimeout(resolve, 150))
const allResp = Buffer.concat(receivedRaw)
const gotPong = allResp.includes(Buffer.from([0x8a, 0x02, 0x68, 0x69]))
check(
  'RFC 6455 分片帧重组与控制帧 ping/pong 插播',
  events.some((ev) => ev.user_id === 100000009 && ev.message?.[0]?.data?.text === '分片重组成一条') && gotPong,
  `events=${events.length} pong=${gotPong}`,
)
rawSocket.destroy()
await new Promise((resolve) => setTimeout(resolve, 100))
server.close()
await new Promise((resolve) => setTimeout(resolve, 150))

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exit(failed ? 1 : 0)
