#!/usr/bin/env node
/**
 * 深度审计回归测试：锁定本次全面排错修复的高危/严重 Bug，防止回退。
 * node bin/audit-regression-smoke.mjs
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'
import { isPrivateHost } from '../core/vision.js'
import { redactDeep, redactText } from '../core/redact.js'
import { SessionLockManager } from '../core/session-lock.js'
import { GroupAttentionFunnel, DEBOUNCE } from '../core/group.js'
import { KnowledgeBase } from '../core/knowledge.js'
import { BciHub, handsAdapter } from '../core/bci-hub.js'
import { enrichOneBotMessage, shouldQuoteGroupReply } from '../core/onebot-quote.js'
import { SocialMemory } from '../core/social.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail })

// 1. SSRF isPrivateHost 校验：拦截 IPv4-mapped IPv6 / :: / trailing dot / fe80::/10，且不误杀 fcdn/fc2
{
  const blocked = [
    new URL('http://[::ffff:127.0.0.1]/a.png').hostname,
    new URL('http://[::ffff:169.254.169.254]/a.png').hostname,
    new URL('http://[::]/a.png').hostname,
    new URL('http://localhost./a.png').hostname,
    'fe90::1',
    'fd12:3456::1',
  ]
  const allowed = ['fcdn.qpic.cn', 'fc2.com', 'fd.example.com', 'multimedia.nt.qq.com.cn']
  const allBlocked = blocked.every((h) => isPrivateHost(h))
  const allAllowed = allowed.every((h) => !isPrivateHost(h))
  check('vision isPrivateHost 拦截 IPv6 变体且不误杀 fc/fd 公网域名', allBlocked && allAllowed, `blocked=${allBlocked} allowed=${allAllowed}`)
}

// 2. redactDeep 循环引用不炸 + 深层截断不泄密 + 扩展脱敏头与含单引号 JSON
{
  const cyc = { token: 'secret-1', nested: { a: { b: { c: { d: { e: { f: { g: { apiKey: 'sk-deepsecret1234567890' } } } } } } } } }
  cyc.self = cyc
  const safe = redactDeep(cyc)
  const serialized = JSON.stringify(safe)
  const textOut = redactText('Authorization: Basic dXNlcjpwYXNz X-Bibao-Hands-Token: tok123 {"password":"my\'secret"}')
  check(
    'redactDeep 防循环引用且深层不泄密，redactText 覆盖 Basic/Hands-Token/单引号密码',
    safe.self === '[Circular]' &&
      !serialized.includes('secret-1') &&
      !serialized.includes('sk-deepsecret') &&
      !textOut.includes('dXNlcjpwYXNz') &&
      !textOut.includes('tok123') &&
      !textOut.includes("my'secret"),
    textOut,
  )
}

// 3. SessionLockManager 可重入不死锁 & key=0 不与 default 冲突
{
  const lock = new SessionLockManager({ timeoutMs: 200 })
  const reentrant = await lock.run(0, async () => lock.run(0, async () => 'ok-reentrant'))
  check('SessionLockManager 同会话可重入不死锁且保留 key=0', reentrant === 'ok-reentrant' && lock.size === 0, reentrant)
}

// 4. GroupAttentionFunnel 8s 上限不丢触发消息 & 合并多字段
{
  const social = new SocialMemory()
  const funnel = new GroupAttentionFunnel({ social, userName: '' })
  funnel.addGroup({ id: 'g1', name: '测试群', layer: 'foveal', pinned: true })
  const anchorsEmptyName = funnel.anchorsOf({ text: '普通聊天', senderId: 'u1', atMe: false })
  funnel.stage({ groupId: 'g1', senderId: 'u1', text: '第一句', messageId: 1, files: [{ name: 'a.pdf' }] }, 1000)
  const forced = funnel.stage({ groupId: 'g1', senderId: 'u1', text: '超时这句', messageId: 2, records: [{ file: 'v.amr' }] }, 1000 + DEBOUNCE.capMs + 50)
  const frame = funnel.take('g1:u1')
  check(
    '群防抖 8s 上限保留触发消息且空 userName 不误命中锚点',
    forced.force === true &&
      frame?.message?.text.includes('第一句') &&
      frame?.message?.text.includes('超时这句') &&
      frame?.message?.records?.length === 1 &&
      anchorsEmptyName.length === 0,
    frame?.message?.text ?? '',
  )
}

// 5. KnowledgeBase Markdown 标题紧接正文不丢失 & JSON 嵌套 items 不丢失
{
  const kdir = await mkdtemp(path.join(os.tmpdir(), 'bibao-kb-audit-'))
  try {
    await writeFile(path.join(kdir, 'notes.md'), '# 规则\n第一行紧贴标题的正文一定要保留。\n', 'utf8')
    await writeFile(path.join(kdir, 'faq.JSON'), JSON.stringify({ title: '常见问题', items: [{ q: '咖啡', a: '加冰美式更提神' }] }), 'utf8')
    const kb = new KnowledgeBase({ dir: kdir })
    await kb.load()
    const r1 = kb.search('紧贴标题 正文')
    const r2 = kb.search('加冰美式')
    check('KnowledgeBase 保留紧贴标题的 Markdown 正文与大小写 .JSON 嵌套条目', r1.length > 0 && r2.length > 0, `md=${r1.length} json=${r2.length}`)
  } finally {
    await rm(kdir, { recursive: true, force: true }).catch(() => {})
  }
}

// 6. BciHub pre-aborted signal 不执行动作 + handsAdapter 拒绝原型属性
{
  const hub = new BciHub({ policy: { actuation: true, requireConfirmation: false } })
  let called = 0
  hub.register(handsAdapter({ click: () => { called += 1; return { clicked: true } } }))
  const ac = new AbortController()
  ac.abort()
  const aborted = await hub.act('hands', { type: 'pointer.click' }, { confirmed: true, signal: ac.signal })
  const proto = await hub.act('hands', { type: 'pointer.toString' }, { confirmed: true })
  check(
    'BciHub 预取消 signal 不触发真实动作且拒绝原型属性调用',
    aborted.reason === 'act-aborted' && called === 0 && proto.ok === false,
    `called=${called} aborted=${aborted.reason} proto=${proto.reason}`,
  )
}

// 7. OneBot quote 负 int32 message_id + 内联 node + 缓冲挤出判定
{
  let seenId = null
  const bridge = {
    async call(action, params) {
      if (action === 'get_msg') {
        seenId = params.message_id
        return { data: { user_id: 999, sender: { nickname: '我' }, message: [{ type: 'text', text: '旧话' }] } }
      }
      if (action === 'get_forward_msg') {
        return {
          data: {
            messages: [
              {
                data: {
                  nickname: '群友',
                  content: [{ type: 'node', data: { nickname: '内层人', content: [{ type: 'text', data: { text: '内联节点内容' } }] } }],
                },
              },
            ],
          },
        }
      }
      return null
    },
  }
  const enriched = await enrichOneBotMessage(
    { kind: 'group', text: '看下', replyId: '-1428571923', forwardIds: ['fw1'], atMe: false },
    { bridge, selfId: '999' },
  )
  const evictedQuote = shouldQuoteGroupReply({
    kind: 'group',
    messageId: 100,
    senderId: 'u1',
    recentBuffer: [
      { messageId: 101, senderId: 'u2' },
      { messageId: 102, senderId: 'u1' },
    ],
  })
  check(
    'onebot-quote 支持负 int32 ID、内联 node 与缓冲挤出引用',
    seenId === -1428571923 && enriched.atMe === true && enriched.text.includes('内联节点内容') && evictedQuote === true,
    `seenId=${seenId} evicted=${evictedQuote}`,
  )
}

// 8. SocialMemory setRelation powerFear 量纲统一 [0, 1]
{
  const social = new SocialMemory()
  social.setRelation('u1', { powerFear: 0.45 })
  const a = social.get('u1').powerFear
  social.setRelation('u1', { powerFear: 35 })
  const b = social.get('u1').powerFear
  check('SocialMemory powerFear 统一归一化在 [0, 1]', Math.abs(a - 0.45) < 1e-6 && Math.abs(b - 0.35) < 1e-6, `a=${a} b=${b}`)
}

// 9. Host 集成回归：/snowluma/toggle 不丢供应商/configDir、useLlm=false 切回本地布洛卡、makeDefault 清理旧 DSH、DSH 视觉保存不 400、DELETE 清理孤儿 model
{
  const dir = await mkdtemp(path.join(os.tmpdir(), 'bibao-host-audit-'))
  const routes = new Map()
  const cleanups = []
  const ctx = {
    get(name) {
      if (name === 'llm') {
        return {
          listProviders: () => [{ id: 'zcode', name: 'ZCode' }],
          listModels: async () => [{ id: 'GLM-5.3-Flash', name: 'GLM-5.3-Flash', inputModalities: ['text', 'image'] }],
          stream: async function* () { yield { type: 'text-delta', text: 'ok' } },
        }
      }
      if (name === 'attachments') return { saveImage: async () => ({ id: 'att-1' }) }
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: '', model: '' }) }
      return undefined
    },
    effect(factory) { const d = factory(); cleanups.push(d); return () => {} },
    connection: { fetch: { register(route) { routes.set(`${route.methods.join(',')} ${route.path}`, route); return async () => {} } } },
  }
  apply(ctx, { userName: '我', userId: 'owner', useLlm: false, stateFile: path.join(dir, 'brain-state.json') })
  const call = async (method, suffix, body) => {
    const route = [...routes.values()].find((i) => i.path === `/api/bibao${suffix.split('?')[0]}` && i.methods.includes(method))
    const req = new Request(`http://localhost/api/bibao${suffix}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : method === 'POST' ? '{}' : undefined,
    })
    const res = await route.fetch(req)
    return { status: res.status, data: await res.json() }
  }
  try {
    // 立即调用 /vendors（boot 前）也安全
    await call('POST', '/suppliers/assign', { source: 'dsh', id: 'zcode', model: 'GLM-5.3-Flash', scope: 'default' })
    const vAdded = await call('POST', '/vendors', {
      name: '中转A',
      baseURL: 'https://relay.invalid/v1',
      apiKey: 'sk-relay-aaaa1111bbbb2222',
      models: 'm-1, m-2',
      makeDefault: true,
    })
    const vId = vAdded.data.vendor.id
    check(
      'POST /vendors makeDefault 清理旧 DSH provider 并激活默认自定义供应商',
      vAdded.status === 200 &&
        vAdded.data.snapshot?.llmConfig?.vendor === vId &&
        vAdded.data.snapshot?.llmConfig?.provider === '' &&
        vAdded.data.snapshot?.llmConfig?.model === 'm-1',
      JSON.stringify({ vendor: vAdded.data.snapshot?.llmConfig?.vendor, provider: vAdded.data.snapshot?.llmConfig?.provider }),
    )

    // 切回本地布洛卡必须让自定义供应商也全部切回 local
    const toLocal = await call('POST', '/settings', { useLlm: false })
    const brocaLocal = (toLocal.data.snapshot?.llmConfig?.profiles ?? []).find((p) => p.name === 'broca')
    check('切回本地布洛卡对自定义供应商生效', toLocal.status === 200 && brocaLocal?.source === 'local', brocaLocal?.source)
    await call('POST', '/settings', { useLlm: true })

    // 保存 configDir + toggle snowluma 不能丢自定义供应商与 configDir
    await call('POST', '/settings', { snowluma: { configDir: 'D:/fake/snowluma' } })
    await call('POST', '/snowluma/toggle', { enabled: false, sendEnabled: false })
    const persisted = JSON.parse(await readFile(path.join(dir, 'settings.json'), 'utf8'))
    check(
      'POST /snowluma/toggle 落盘保留 providers/vendor/configDir',
      Array.isArray(persisted.providers) &&
        persisted.providers.length === 1 &&
        persisted.vendor === vId &&
        persisted.snowluma?.configDir === 'D:/fake/snowluma',
      JSON.stringify({ providers: persisted.providers?.length, vendor: persisted.vendor, configDir: persisted.snowluma?.configDir }),
    )

    // DSH 视觉在 /settings 保存（不带斜杠 model）不再报 400
    await call('POST', '/suppliers/assign', { source: 'dsh', id: 'zcode', model: 'GLM-5.3-Flash', scope: 'vision' })
    const visSave = await call('POST', '/settings', { vision: { enabled: true, model: 'GLM-5.3-Flash', maxPerHour: 15 } })
    check('DSH 视觉经 /settings 保存不报 400 且保留 DSH 模式', visSave.status === 200 && visSave.data.snapshot?.vision?.provider === 'zcode', `status=${visSave.status}`)

    // 删除供应商清理孤儿 profile.model
    await call('POST', '/suppliers/assign', { source: 'custom', id: vId, model: 'm-2', scope: 'broca' })
    const vDel = await call('DELETE', '/vendors', { id: vId })
    const brocaAfterDel = (vDel.data.snapshot?.llmConfig?.profiles ?? []).find((p) => p.name === 'broca')
    check('DELETE /vendors 同步清理逻辑级孤儿 model', vDel.status === 200 && brocaAfterDel?.vendor === '' && brocaAfterDel?.model === '', JSON.stringify(brocaAfterDel))
  } finally {
    for (const fn of cleanups) { try { await fn?.() } catch { /* ignore */ } }
    for (let i = 0; i < 5; i += 1) { try { await rm(dir, { recursive: true, force: true }); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
  }
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}${item.detail ? '  —  ' + item.detail : ''}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
