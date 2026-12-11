#!/usr/bin/env node
/** OneBot 引用回复、合并转发递归展开、文件/语音段解析、QQ管家过滤与群聊克制引用冒烟。 */
import assert from 'node:assert/strict'
import { SnowlumaBridge } from '../core/snowluma.js'
import { enrichOneBotMessage, shouldQuoteGroupReply } from '../core/onebot-quote.js'

const results = []
const check = (name, ok, detail = '') => results.push({ name, ok, detail })

const SELF_ID = '100000001'

// 1. QQ 管家系统号被过滤
const qqHelper = SnowlumaBridge.normalize(
  {
    post_type: 'message',
    message_type: 'group',
    group_id: 123456,
    user_id: 2854196310,
    sender: { nickname: 'Q群管家' },
    message: [{ type: 'text', data: { text: '欢迎新人' } }],
    message_id: 1,
  },
  SELF_ID,
)
check('QQ 管家系统号被过滤', qqHelper === null, String(qqHelper))

// 2. normalize 保留 replyId、forwardIds、files、records
const rich = SnowlumaBridge.normalize(
  {
    post_type: 'message',
    message_type: 'group',
    group_id: 123456,
    user_id: 20001,
    sender: { nickname: '阿明' },
    message: [
      { type: 'reply', data: { id: '500' } },
      { type: 'text', data: { text: '你觉得呢' } },
      { type: 'file', data: { name: '计划书.pdf' } },
      { type: 'record', data: { file: 'voice_1.amr', url: 'https://multimedia.nt.qq.com/voice' } },
    ],
    message_id: 501,
  },
  SELF_ID,
)
check(
  'normalize 提取 replyId/file/record',
  rich?.replyId === '500' &&
    rich.files?.length === 1 &&
    rich.files[0].name === '计划书.pdf' &&
    rich.records?.length === 1 &&
    rich.text.includes('计划书.pdf') &&
    rich.text.includes('[语音]'),
  JSON.stringify({ replyId: rich?.replyId, files: rich?.files, records: rich?.records, text: rich?.text }),
)

// 3. 引用比宝自己的消息 -> 自动识别为 atMe 且带入引用原文与图片
const fakeBridge = {
  async call(action, params) {
    if (action === 'get_msg' && String(params.message_id) === '500') {
      return {
        data: {
          message_id: 500,
          user_id: Number(SELF_ID),
          sender: { nickname: '比宝' },
          message: [
            { type: 'text', data: { text: '今晚不想出门' } },
            { type: 'image', data: { url: 'https://gchat.qpic.cn/quoted-cat.jpg', sub_type: 0 } },
          ],
        },
      }
    }
    if (action === 'get_forward_msg') {
      if (params.id === 'fwd-1') {
        return {
          data: {
            messages: [
              { sender: { nickname: '小王' }, content: [{ type: 'text', data: { text: '周末去吃火锅吧' } }] },
              { sender: { nickname: '小李' }, content: [{ type: 'forward', data: { id: 'fwd-2' } }] },
            ],
          },
        }
      }
      if (params.id === 'fwd-2') {
        return {
          data: {
            messages: [
              { sender: { nickname: '小李' }, content: [{ type: 'text', data: { text: '好啊周六晚上七点' } }] },
              // 故意循环引用 fwd-1 验证不死循环
              { sender: { nickname: '小李' }, content: [{ type: 'forward', data: { id: 'fwd-1' } }] },
            ],
          },
        }
      }
    }
    throw new Error('unexpected action ' + action)
  },
}

const enrichedReply = await enrichOneBotMessage(rich, { bridge: fakeBridge, selfId: SELF_ID })
check(
  '引用比宝自己消息触发 atMe 并提取引用文本与图片',
  enrichedReply.atMe === true &&
    enrichedReply.quote?.senderId === SELF_ID &&
    enrichedReply.text.includes('今晚不想出门') &&
    enrichedReply.quotedImages?.length === 1 &&
    enrichedReply.quotedImages[0].url === 'https://gchat.qpic.cn/quoted-cat.jpg',
  JSON.stringify({ atMe: enrichedReply.atMe, text: enrichedReply.text, quotedImages: enrichedReply.quotedImages }),
)

// 4. 合并转发递归展开 + 防循环
const fwdMsg = SnowlumaBridge.normalize(
  {
    post_type: 'message',
    message_type: 'group',
    group_id: 123456,
    user_id: 20002,
    sender: { nickname: '小红' },
    message: [{ type: 'forward', data: { id: 'fwd-1' } }],
    message_id: 502,
  },
  SELF_ID,
)
assert.ok(fwdMsg && fwdMsg.forwardIds.includes('fwd-1'))
const enrichedFwd = await enrichOneBotMessage(fwdMsg, { bridge: fakeBridge, selfId: SELF_ID })
check(
  '合并转发递归展开且防循环',
  enrichedFwd.text.includes('周末去吃火锅吧') && enrichedFwd.text.includes('周六晚上七点'),
  enrichedFwd.text,
)

// 5. 拉取失败时静默降级不抛异常
const brokenBridge = {
  async call() {
    throw new Error('network down')
  },
}
const fallback = await enrichOneBotMessage(rich, { bridge: brokenBridge, selfId: SELF_ID })
check('get_msg 失败时静默降级保留原消息', fallback.text === rich.text && fallback.atMe === false, fallback.text)

// 6. 群聊克制引用规则：有其他人插话才引用；私聊或最新一条不引用
const quoteWhenInterrupted = shouldQuoteGroupReply({
  kind: 'group',
  messageId: 501,
  senderId: '20001',
  recentBuffer: [
    { senderId: '20001', messageId: 501 },
    { senderId: '20009', messageId: 502 },
  ],
})
const noQuoteWhenLatest = shouldQuoteGroupReply({
  kind: 'group',
  messageId: 501,
  senderId: '20001',
  recentBuffer: [{ senderId: '20001', messageId: 501 }],
})
const noQuoteInPrivate = shouldQuoteGroupReply({
  kind: 'private',
  messageId: 501,
  senderId: '20001',
  recentBuffer: [{ senderId: '20009', messageId: 502 }],
})
check(
  '群聊仅在被他人插话时克制引用，私聊与无插话不引用',
  quoteWhenInterrupted === true && noQuoteWhenLatest === false && noQuoteInPrivate === false,
  `interrupted=${quoteWhenInterrupted} latest=${noQuoteWhenLatest} private=${noQuoteInPrivate}`,
)

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  —  ${item.detail}`)
const failed = results.filter((item) => !item.ok).length
console.log(`\n${results.length - failed}/${results.length} 通过`)
process.exitCode = failed ? 1 : 0
