#!/usr/bin/env node
/**
 * 感官 / 嘴 / 外设工程端到端冒烟（仅 snowluma 反向 WS 本地夹具）：
 * 1. 引用比宝自己的消息 -> 自动识别为 atMe，拉取 get_msg 原文进感知；
 * 2. 群聊防抖期间被他人插话 -> 仅第一条气泡克制挂 reply，第二条不挂；
 * 3. 私聊多条并发消息 -> 会话锁串行投递不交叉乱序，且私聊不挂 reply；
 * 4. 私聊图片在视觉启用时看图并把画面描述带进当轮感知；
 * 5. snowluma-log.jsonl 自动脱敏敏感 token。
 */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'
import { BibaoBrain } from '../core/brain.js'

const dir = await mkdtemp(path.join(os.tmpdir(), 'bibao-periph-e2e-'))
const selfId = 100000001
const userA = 100000011
const userB = 100000012
const focusGroup = 223456781
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

const originalPerceive = BibaoBrain.prototype.perceive
const originalFetch = globalThis.fetch
const routes = new Map()
const cleanups = []
const actions = []
const perceived = []
let visionCalls = 0
let peer = null
let msgSeq = 500
let failures = false
let checked = 0
const check = (name) => {
  checked += 1
  console.log('PASS  ' + name)
}

async function until(fn, label, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const val = await fn()
    if (val) return val
    await delay(30)
  }
  assert.fail('等待超时：' + label)
}

async function call(endpoint, body) {
  const method = body === undefined ? 'GET' : 'POST'
  const route = routes.get('/api/bibao' + endpoint.split('?')[0])
  assert.ok(route?.methods.includes(method), endpoint)
  return route.fetch(
    new Request('http://127.0.0.1/api/bibao' + endpoint, {
      method,
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    }),
  )
}

function sendEvent(payload) {
  peer.send(JSON.stringify(payload))
}

try {
  const reserve = createServer()
  reserve.listen(0, '127.0.0.1')
  await once(reserve, 'listening')
  const port = reserve.address().port
  await new Promise((resolve) => reserve.close(resolve))
  const wsUrl = `ws://127.0.0.1:${port}/ws`
  await writeFile(path.join(dir, `onebot_${selfId}.json`), JSON.stringify({ networks: { wsClients: [{ url: wsUrl, enabled: true }] } }))

  globalThis.fetch = async (input, options) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    if (url.hostname === 'gchat.qpic.cn') {
      return new Response(png, { headers: { 'content-type': 'image/png' } })
    }
    if (url.hostname === 'vision.periph.test') {
      visionCalls += 1
      return Response.json({ choices: [{ message: { content: '窗台上趴着一只橘猫' } }] })
    }
    if (url.hostname === '127.0.0.1') return originalFetch(input, options)
    assert.fail('unexpected fetch ' + url.href)
  }

  BibaoBrain.prototype.perceive = async function (frame) {
    perceived.push(frame)
    if (frame.channel === 'group' && frame.entityId === String(userA)) {
      return {
        ignited: true,
        dual: { action_route: 'REPLY_CURRENT', bubbles: ['嗯嗯我记得', '那时候确实很困'] },
        motor: [
          { text: '嗯嗯我记得', delayMs: 0 },
          { text: '那时候确实很困', delayMs: 20 },
        ],
      }
    }
    if (frame.channel === 'group') {
      return { ignited: false, reason: 'skip-interrupter' }
    }
    if (frame.channel === 'private') {
      const tag = frame.text.includes('第一轮') ? 'A' : frame.text.includes('第二轮') ? 'B' : 'P'
      if (tag === 'A') {
        await delay(90)
        return {
          ignited: true,
          dual: { action_route: 'REPLY_CURRENT', bubbles: ['A1', 'A2'] },
          motor: [
            { text: 'A1', delayMs: 0 },
            { text: 'A2', delayMs: 40 },
          ],
        }
      }
      if (tag === 'B') {
        return {
          ignited: true,
          dual: { action_route: 'REPLY_CURRENT', bubbles: ['B1', 'B2'] },
          motor: [
            { text: 'B1', delayMs: 0 },
            { text: 'B2', delayMs: 10 },
          ],
        }
      }
      return {
        ignited: true,
        dual: { action_route: 'REPLY_CURRENT', bubbles: ['好可爱的猫'] },
        motor: [{ text: '好可爱的猫', delayMs: 0 }],
      }
    }
    return originalPerceive.call(this, frame)
  }

  apply(
    {
      get: () => undefined,
      effect(factory) {
        const dispose = factory()
        if (typeof dispose === 'function') cleanups.push(dispose)
        return () => {}
      },
      connection: {
        fetch: {
          register(route) {
            routes.set(route.path, route)
            return () => {}
          },
        },
      },
    },
    {
      stateFile: path.join(dir, 'brain-state.json'),
      gatePhase2: false,
      useLlm: false,
      vision: { enabled: true, baseURL: 'https://vision.periph.test/v1', model: 'fixture/vision', apiKey: 'sk-fixture-secret-1234567890' },
      snowluma: {
        enabled: true,
        configDir: dir,
        allowGroups: [String(focusGroup)],
        allowPrivate: true,
        sendEnabled: true,
        stickers: false,
        wsMode: 'reverse',
        selfId: String(selfId),
        wsServer: { enabled: true, host: '127.0.0.1', port, path: '/ws', token: 'secret-ws-token-999' },
      },
    },
  )

  await until(async () => (await (await call('/snowluma/state')).json()).snow.mode === 'reverse', '反向 WS 监听')
  peer = new WebSocket(`${wsUrl}?access_token=secret-ws-token-999`)
  peer.addEventListener('message', (event) => {
    const req = JSON.parse(event.data)
    actions.push(req)
    let data = { message_id: ++msgSeq }
    if (req.action === 'get_login_info') data = { user_id: selfId, nickname: '比宝' }
    if (req.action === 'get_group_list') data = [{ group_id: focusGroup, group_name: '焦点群', member_count: 5 }]
    if (req.action === 'get_msg' && Number(req.params.message_id) === 400) {
      data = {
        message_id: 400,
        user_id: selfId,
        sender: { nickname: '比宝' },
        message: [{ type: 'text', data: { text: '昨晚两点才睡' } }],
      }
    }
    peer.send(JSON.stringify({ status: 'ok', retcode: 0, data, echo: req.echo }))
  })

  await until(async () => {
    const state = await (await call('/snowluma/state')).json()
    return state.snow.connected && state.group.groups.some((g) => g.id === String(focusGroup) && g.layer === 'foveal')
  }, '焦点群连接就绪')

  // 1 & 2. 群聊引用比宝自己的旧消息 + 防抖期间有人插话
  sendEvent({
    post_type: 'message',
    message_type: 'group',
    group_id: focusGroup,
    user_id: userA,
    self_id: selfId,
    sender: { nickname: '阿明' },
    message_id: 401,
    time: Math.floor(Date.now() / 1000),
    message: [
      { type: 'reply', data: { id: '400' } },
      { type: 'text', data: { text: '难怪你今天没精神' } },
    ],
  })
  await delay(120)
  sendEvent({
    post_type: 'message',
    message_type: 'group',
    group_id: focusGroup,
    user_id: userB,
    self_id: selfId,
    sender: { nickname: '路人乙' },
    message_id: 402,
    time: Math.floor(Date.now() / 1000),
    message: [{ type: 'text', data: { text: '午饭吃啥' } }],
  })

  const groupSends = await until(() => {
    const list = actions.filter((a) => a.action === 'send_group_msg')
    return list.length >= 2 ? list : null
  }, '群聊两条回复气泡')

  const groupFrame = perceived.find((f) => f.channel === 'group' && f.entityId === String(userA))
  assert.ok(groupFrame?.atMe === true, '引用比宝应触发 atMe')
  assert.ok(groupFrame?.text.includes('昨晚两点才睡'), '感知应包含引用原文: ' + groupFrame?.text)
  check('引用比宝消息自动触发 atMe 并展开引用原文进大脑')

  assert.equal(groupSends[0].params.message[0].type, 'reply')
  assert.equal(String(groupSends[0].params.message[0].data.id), '401')
  assert.ok(!groupSends[1].params.message.some((s) => s.type === 'reply'), '第二条气泡不能重复挂 reply')
  check('群聊被插话时仅第一条气泡克制挂 reply，第二条不挂')

  // 3. 私聊并发两条消息：会话锁保证 A1,A2 完整发完再发 B1,B2，且私聊不挂 reply
  sendEvent({
    post_type: 'message',
    message_type: 'private',
    user_id: userA,
    self_id: selfId,
    sender: { nickname: '阿明' },
    message_id: 410,
    time: Math.floor(Date.now() / 1000),
    message: [{ type: 'text', data: { text: '第一轮消息' } }],
  })
  await delay(15)
  sendEvent({
    post_type: 'message',
    message_type: 'private',
    user_id: userA,
    self_id: selfId,
    sender: { nickname: '阿明' },
    message_id: 411,
    time: Math.floor(Date.now() / 1000),
    message: [{ type: 'text', data: { text: '第二轮消息' } }],
  })

  const privSends = await until(() => {
    const list = actions.filter((a) => a.action === 'send_private_msg')
    return list.length >= 4 ? list : null
  }, '私聊四条串行气泡')
  const seq = privSends.map((item) => item.params.message.find((s) => s.type === 'text')?.data?.text)
  assert.deepEqual(seq, ['A1', 'A2', 'B1', 'B2'])
  assert.ok(privSends.every((item) => !item.params.message.some((s) => s.type === 'reply')))
  check('私聊并发会话锁保证气泡严格串行不乱序且不机械挂 reply')

  // 4. 私聊照片即时看图进入当轮对话
  sendEvent({
    post_type: 'message',
    message_type: 'private',
    user_id: userB,
    self_id: selfId,
    sender: { nickname: '小红' },
    message_id: 420,
    time: Math.floor(Date.now() / 1000),
    message: [
      { type: 'image', data: { url: 'https://gchat.qpic.cn/orange-cat.png', sub_type: 0 } },
      { type: 'text', data: { text: '你看我家猫' } },
    ],
  })
  const photoFrame = await until(
    () => perceived.find((f) => f.channel === 'private' && f.entityId === String(userB)),
    '私聊图片感知',
  )
  assert.ok(photoFrame.text.includes('橘猫'), '私聊图片描述应进入当轮感知: ' + photoFrame.text)
  assert.equal(visionCalls, 1)
  check('私聊图片单次调用视觉并将画面描述带入当轮对话')

  // 5. 日志文件不含原始 secret
  const snowLog = await readFile(path.join(dir, 'snowluma-log.jsonl'), 'utf8')
  assert.ok(!snowLog.includes('secret-ws-token-999') && !snowLog.includes('sk-fixture-secret'))
  check('snowluma-log.jsonl 不泄露任何 token 或密钥')
} catch (error) {
  failures = true
  console.error(error)
} finally {
  peer?.close()
  for (const dispose of cleanups.reverse()) await dispose()
  BibaoBrain.prototype.perceive = originalPerceive
  globalThis.fetch = originalFetch
  await delay(150)
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}

console.log(`\n${checked} 项外设端到端检查通过`)
process.exitCode = failures ? 1 : 0
