/**
 * 比宝 · 侧边栏面板（Client 半）
 *
 * 左侧栏一个图标 → 打开主面板。面板只负责"呈现神经状态 + 发起交互"，
 * 所有计算都在 Host 的认知内核里，浏览器不持有第二份真相。
 */

window.__ModuleLoader__.load({
  id: 'bibao-brain',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const PANEL_ID = 'bibao'
    const API = '/api/bibao'
    const NS = 'bibao'
    // 主面板是否真的挂载过：只用来决定"要不要用悬浮抽屉兜底"，不参与业务
    let mainMountedAt = 0

    /** 把客户端发生的事回传给 Host：用来在没有 DevTools 的情况下定位白屏。 */
    function beacon(kind, extra) {
      try {
        fetch(`${API}/client-log`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind,
            href: typeof location !== 'undefined' ? location.href : '',
            ua: typeof navigator !== 'undefined' ? String(navigator.userAgent).slice(0, 120) : '',
            ...(extra ?? {}),
          }),
          keepalive: true,
        }).catch(() => {})
      } catch {
        /* 连日志都发不出去就算了 */
      }
    }

    beacon('module-loaded')

    /* ------------------------------------------------------------------ */
    /* 文案                                                                */
    /* ------------------------------------------------------------------ */

    const DICT = {
      zh: {
        nav: '比宝',
        title: '比宝',
        subtitle: '一个真的会烦、会记仇、会走神、会心口不一的脑子',
        phase1: 'Phase 1 · 纯认知沙盒',
        clock: '脑内时间',
        silence: '静默',
        minutes: '分钟',
        capacity: '工作空间',
        hijacked: '杏仁核劫持：槽位锁死 2',
        normal: '常态：5 槽',
        mood: '心境',
        energy: '精力',
        arousal: '唤醒度',
        threshold: '点火阈值 Θ',
        thresholdHint: '静默越久越低，皮质醇越高越低',
        hormones: '神经递质',
        schema: '核心信念',
        schemaHint: '白天只读，睡眠期才允许慢速改写',
        relations: '社会关系',
        relationsHint: '亲密度 / 信任 / 权力恐惧',
        workspace: '全局工作空间',
        workspaceHint: '被挤掉且未落库的念头会永久丢失',
        lost: '最近遗忘',
        pending: '预期悬置',
        none: '暂无',
        inner: '内心独白',
        innerHint: '绝不外显的那一层',
        source: '来源',
        external: '外源',
        endogenous: '内源',
        dream: '梦',
        recallWord: '回忆',
        tabBrain: '脑内',
        tabTalk: '对话',
        tabMemory: '记忆',
        tabGroups: '群聊',
        tabGate: '验脑',
        tickHour: '快进 1 小时',
        sleepNow: '强制睡眠归纳',
        reset: '重置这一生',
        talkTitle: '和比宝说话',
        talkHint: '她的回复由激素、关系与预算决定，不由提示词决定',
        asWho: '以谁的身份',
        placeholder: '说点什么…（Enter 发送，Shift+Enter 换行）',
        send: '发送',
        thinking: '比宝正在输入…',
        showInner: '显示内心独白',
        route: '路由',
        pe: '预测误差',
        salience: '显著性',
        budget: '预算',
        chars: '字',
        noIgnite: '这条没进意识',
        memoryTitle: '情景记忆',
        memoryHint: 'R = exp(−Δt / S)：R 低于 0.35 就只剩情绪，不再有情节',
        all: '全部',
        conscious: '显意识',
        subconscious: '潜意识',
        pruning: '修剪层',
        stability: '稳定性 S',
        extractability: '可提取度 R',
        recall: '回忆起这条',
        recalled: '已回忆',
        submerged: '已经沉下去了，只剩下情绪',
        noNarrative: '叙事不可提取（只剩情绪偏置）',
        dreams: '梦',
        semantics: '语义沉淀',
        groupsTitle: '三层注意力漏斗',
        groupsHint: 'Phase 2 预演：本地模拟感官流，未接入 snowluma / QQ',
        groupsLocked: 'Phase 2 被锁死',
        groupsLockedHint: '6 大认知沙盒尚未全部通过。先验脑，再接感官。',
        goGate: '去验脑',
        group: '群',
        sender: '发送者',
        atMe: '@我',
        feed: '投喂一条群消息',
        resetGroups: '重置群状态',
        foveal: '焦点注视',
        peripheral: '余光监听',
        muted: '折叠免打扰',
        unread: '未读',
        decisions: '漏斗裁决日志',
        noLlm: '本地规则扫过，未调用 LLM',
        escalated: '提拔为焦点',
        debounce: '防抖合并',
        transfer: '跨通道吐槽',
        gateTitle: '6 大认知沙盒',
        gateHint: 'Phase 1 的放行准入标准：全部通过，Phase 2 才允许挂载',
        runAll: '运行全部 6 项',
        running: '推演中…',
        passed: '通过',
        failed: '未通过',
        gateUnlocked: 'Phase 2 已解锁',
        gateLocked: 'Phase 2 仍锁死',
        metrics: '指标',
        steps: '推演轨迹',
        hypothesis: '验收假设',
        age: '岁',
        oneLine: '人设',
        wound: '核心创伤',
        coping: '防御风格',
        llmOn: '语言区：真实 LLM',
        llmOff: '语言区：本地布洛卡',
        stage1: '丘脑门控',
        stage2: '全局点火',
        stage3: '情感评估',
        stage4: '双系统记忆',
        stage5: '语言区',
        stage6: '运动皮层',
        justNow: '刚刚',
        minAgo: '分钟前',
        hourAgo: '小时前',
        dayAgo: '天前',
        failedLoad: '读取大脑状态失败',
        ok: '完成',
        ticked: '生物钟已推进',
        slept: '睡眠归纳完成',
        resetDone: '已重新出生',
        gateDone: '验脑完成',
        samples: '示例',
        recalledMsg: '比宝撤回了一条消息',
        waking: '正在唤醒比宝…',
        retry: '重试',
        crash: '面板渲染失败',
        openPanel: '打开脑内',
        snowTitle: 'Phase 2 · snowluma 感官与嘴',
        tabSettings: '设置',
        settingsLlmTitle: '语言区模型',
        settingsLlmHint: '留空则用 DSH 当前默认模型',
        settingsModelSource: '当前生效',
        settingsKeyHint: 'apiKey 只写进本机 ~/.dsh/bibao/settings.json，不进日志、不回显',
        settingsLogicTitle: '每个逻辑各用一套模型',
        settingsLogicHint: '三种逻辑可以指向不同厂商 / 不同 key；关掉「独立配置」就继承上面的默认',
        settingsUseOwn: '独立配置',
        settingsInheritBase: '继承默认 baseURL',
        settingsInheritModel: '继承默认 model',
        settingsInheritKey: '继承默认 apiKey',
        settingsSnowHint: '只在这个群里测试',
        settingsAllowGroups: '固定白名单群号（逗号分隔，不会被自动退出焦点）',
        settingsAllowSend: '允许真的发到 QQ',
        settingsAllowPrivate: '允许私聊',
        settingsSnowNote: '白名单为空 = 谁都不理；发送关闭时只观察、不发消息',
        save: '保存',
        saved: '已保存',
        close: '关闭',
        snowConnected: '已连接 QQ',
        snowOffline: '未连接',
        snowSending: '允许发送',
        snowReadOnly: '只读观察',
        snowEnable: '连接',
        snowDisable: '断开',
        snowAllow: '允许发送',
        snowMute: '停止发送',
        snowSelf: '登录账号',
        snowWhy: '状态说明',
      },
      en: {
        nav: 'Bibao',
        title: 'Bibao',
        subtitle: 'A mind that gets annoyed, holds grudges, zones out, and says one thing while feeling another',
        phase1: 'Phase 1 · Cognitive Sandbox',
        clock: 'Brain clock',
        silence: 'silence',
        minutes: 'min',
        capacity: 'Workspace',
        hijacked: 'Amygdala hijack: slots locked to 2',
        normal: 'Nominal: 5 slots',
        mood: 'Mood',
        energy: 'Energy',
        arousal: 'Arousal',
        threshold: 'Ignition threshold Θ',
        thresholdHint: 'Falls with silence and with cortisol',
        hormones: 'Neuromodulators',
        schema: 'Core schema',
        schemaHint: 'Read-only by day; rewritten only during sleep',
        relations: 'Social memory',
        relationsHint: 'intimacy / trust / power fear',
        workspace: 'Global workspace',
        workspaceHint: 'Evicted and unwritten thoughts are gone for good',
        lost: 'Recently lost',
        pending: 'Pending expectations',
        none: 'none',
        inner: 'Inner monologue',
        innerHint: 'the layer that never leaves the skull',
        source: 'source',
        external: 'external',
        endogenous: 'endogenous',
        dream: 'dream',
        recallWord: 'recall',
        tabBrain: 'Mind',
        tabTalk: 'Talk',
        tabMemory: 'Memory',
        tabGroups: 'Groups',
        tabGate: 'Bench',
        tickHour: 'Skip 1 hour',
        sleepNow: 'Force sleep consolidation',
        reset: 'Rebirth',
        talkTitle: 'Talk to Bibao',
        talkHint: 'Replies come from hormones, relationships and budget — not from a prompt',
        asWho: 'Speak as',
        placeholder: 'Say something… (Enter to send, Shift+Enter for newline)',
        send: 'Send',
        thinking: 'Bibao is typing…',
        showInner: 'Show inner monologue',
        route: 'route',
        pe: 'PE',
        salience: 'salience',
        budget: 'budget',
        chars: 'chars',
        noIgnite: 'This signal never reached consciousness',
        memoryTitle: 'Episodic memory',
        memoryHint: 'R = exp(−Δt / S): below 0.35 only the feeling survives',
        all: 'All',
        conscious: 'Conscious',
        subconscious: 'Subconscious',
        pruning: 'Pruning',
        stability: 'Stability S',
        extractability: 'Extractability R',
        recall: 'Recall this',
        recalled: 'Recalled',
        submerged: 'It sank — only the feeling is left',
        noNarrative: 'Narrative not extractable (bias only)',
        dreams: 'Dreams',
        semantics: 'Semantic residue',
        groupsTitle: 'Three-layer attention funnel',
        groupsHint: 'Phase 2 preview: simulated sensory stream, no snowluma/QQ yet',
        groupsLocked: 'Phase 2 is locked',
        groupsLockedHint: 'The six sandbox benchmarks have not all passed. Build the brain before the senses.',
        goGate: 'Run the bench',
        group: 'Group',
        sender: 'Sender',
        atMe: '@me',
        feed: 'Feed a group message',
        resetGroups: 'Reset groups',
        foveal: 'Foveal focus',
        peripheral: 'Peripheral',
        muted: 'Muted',
        unread: 'unread',
        decisions: 'Funnel decisions',
        noLlm: 'local rule scan, no LLM call',
        escalated: 'promoted to foveal',
        debounce: 'debounced',
        transfer: 'cross-channel gossip',
        gateTitle: 'Six cognitive benchmarks',
        gateHint: 'Phase 1 exit criteria: all six must pass before Phase 2 mounts',
        runAll: 'Run all six',
        running: 'Simulating…',
        passed: 'PASS',
        failed: 'FAIL',
        gateUnlocked: 'Phase 2 unlocked',
        gateLocked: 'Phase 2 locked',
        metrics: 'Metrics',
        steps: 'Trace',
        hypothesis: 'Hypothesis',
        age: 'y',
        oneLine: 'Persona',
        wound: 'Core wound',
        coping: 'Coping style',
        llmOn: 'Language area: live LLM',
        llmOff: 'Language area: local Broca',
        stage1: 'Thalamic gate',
        stage2: 'Global ignition',
        stage3: 'Appraisal',
        stage4: 'Dual memory',
        stage5: 'Language',
        stage6: 'Motor',
        justNow: 'just now',
        minAgo: 'min ago',
        hourAgo: 'h ago',
        dayAgo: 'd ago',
        failedLoad: 'Could not read brain state',
        ok: 'done',
        ticked: 'Bio clock advanced',
        slept: 'Sleep consolidation done',
        resetDone: 'Reborn',
        gateDone: 'Bench finished',
        samples: 'Samples',
        recalledMsg: 'Bibao recalled a message',
        waking: 'Waking Bibao up…',
        retry: 'Retry',
        crash: 'Panel render failed',
        openPanel: 'Open mind',
        snowTitle: 'Phase 2 · snowluma senses & mouth',
        tabSettings: 'Settings',
        settingsLlmTitle: 'Language model',
        settingsLlmHint: 'Empty = use the DSH default model',
        settingsModelSource: 'Active',
        settingsKeyHint: 'The key is stored only in ~/.dsh/bibao/settings.json; never logged or echoed',
        settingsLogicTitle: 'One model per cognitive logic',
        settingsLogicHint: 'Each logic can point at a different vendor or key; turn off "own config" to inherit',
        settingsUseOwn: 'Own config',
        settingsInheritBase: 'inherit baseURL',
        settingsInheritModel: 'inherit model',
        settingsInheritKey: 'inherit apiKey',
        settingsSnowHint: 'Test in this group only',
        settingsAllowGroups: 'Pinned whitelist group ids (comma separated; never auto-demoted)',
        settingsAllowSend: 'Actually send to QQ',
        settingsAllowPrivate: 'Allow private chats',
        settingsSnowNote: 'Empty whitelist = ignore everyone; sending off = observe only',
        save: 'Save',
        saved: 'Saved',
        close: 'Close',
        snowConnected: 'QQ connected',
        snowOffline: 'Disconnected',
        snowSending: 'Sending enabled',
        snowReadOnly: 'Read-only',
        snowEnable: 'Connect',
        snowDisable: 'Disconnect',
        snowAllow: 'Allow sending',
        snowMute: 'Stop sending',
        snowSelf: 'Account',
        snowWhy: 'Status',
      },
    }

    /* ------------------------------------------------------------------ */
    /* 基础工具                                                            */
    /* ------------------------------------------------------------------ */

    /**
     * 浏览器端把图片缩到 320px 再上传：贴纸/表情包动辄几 MB，
     * 原图直接塞进 body 会被网关或 DSH 代理截断。
     */
    function shrinkImage(file, maxSide = 320) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('读取图片失败'))
        reader.onload = () => {
          if (file.type === 'image/gif') {
            if (file.size > 1400000) return reject(new Error('动图超过 1.4 MB，请压缩后导入'))
            return resolve(String(reader.result ?? ''))
          }
          const img = new Image()
          img.onerror = () => reject(new Error('不是浏览器能识别的图片'))
          img.onload = () => {
            try {
              const scale = Math.min(1, maxSide / Math.max(1, img.width, img.height))
              const canvas = document.createElement('canvas')
              canvas.width = Math.max(1, Math.round(img.width * scale))
              canvas.height = Math.max(1, Math.round(img.height * scale))
              const ctx = canvas.getContext('2d')
              if (!ctx) return reject(new Error('浏览器不支持 canvas'))
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
              // 有透明通道的贴纸保留 PNG；照片用 JPEG 压体积
              const alpha = /png|webp|gif|svg/i.test(String(file.type ?? ''))
              resolve(canvas.toDataURL(alpha ? 'image/png' : 'image/jpeg', 0.88))
            } catch (error) {
              reject(error)
            }
          }
          img.src = String(reader.result ?? '')
        }
        reader.readAsDataURL(file)
      })
    }

    async function request(pathname, options = {}) {
      // 某些链路会把 POST 的 body 丢掉，所以同一份 JSON 再塞进查询串，Host 两边都认；敏感接口绝不进 URL
      let url = `${API}${pathname}`
      const queryPayloadAllowed = options.method === 'POST' && typeof options.body === 'string' && options.body.length <= 1500 && !/^\/(?:settings|vendors|suppliers|llm|vision|biography|snowluma)/.test(pathname)
      if (queryPayloadAllowed) {
        url += `${url.includes('?') ? '&' : '?'}payload=${encodeURIComponent(options.body)}`
      }
      const response = await fetch(new URL(url, window.location.origin), {
        headers: { 'content-type': 'application/json' },
        ...options,
      })
      const raw = await response.text()
      let data = null
      try {
        data = raw ? JSON.parse(raw) : null
      } catch {
        data = null
      }
      if (!response.ok) {
        const error = new Error(data?.error || `HTTP ${response.status}`)
        error.status = response.status
        error.payload = data
        throw error
      }
      return data
    }

    const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0))
    const pct = (value) => Math.round(clamp01(value) * 100)
    const fixed = (value, digits = 2) =>
      Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : '—'
    const signed = (value) => `${Number(value) > 0 ? '+' : ''}${fixed(value, 2)}`

    function ago(ms, t) {
      if (!ms) return ''
      const diff = Date.now() - ms
      if (diff < 60_000) return t('justNow')
      if (diff < 3_600_000) return `${Math.round(diff / 60_000)} ${t('minAgo')}`
      if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)} ${t('hourAgo')}`
      return `${Math.round(diff / 86_400_000)} ${t('dayAgo')}`
    }

    function clockOf(ms) {
      if (!ms) return '--:--'
      const d = new Date(ms)
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    }

    const TIER_CLASS = { conscious: 'good', subconscious: 'warn', pruning: 'idle' }

    /* ------------------------------------------------------------------ */
    /* 原子组件                                                            */
    /* ------------------------------------------------------------------ */

    function Bar({ value, max = 1, tone = 'brand' }) {
      const width = Math.max(0, Math.min(100, (Number(value) || 0) / max * 100))
      return h(
        'div',
        { className: 'bb-bar', role: 'presentation' },
        h('span', { className: `bb-barFill bb-tone-${tone}`, style: { width: `${width}%` } }),
      )
    }

    function Chip({ children, tone = '' }) {
      return h('span', { className: `bb-chip${tone ? ` ${tone}` : ''}` }, children)
    }

    function Card({ title, hint, children, className = '' }) {
      return h(
        'section',
        { className: `bb-card ${className}` },
        h(
          'header',
          { className: 'bb-cardHead' },
          h('span', { className: 'bb-cardTitle' }, title),
          hint ? h('span', { className: 'bb-cardHint' }, hint) : null,
        ),
        children,
      )
    }

    function Stat({ label, value, tone = '' }) {
      return h(
        'div',
        { className: 'bb-row' },
        h('span', { className: 'bb-rowLabel' }, label),
        h('span', { className: `bb-rowValue${tone ? ` ${tone}` : ''}` }, value),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 侧边栏图标                                                          */
    /* ------------------------------------------------------------------ */

    function BibaoIcon({ size = 18, active = false }) {
      const s = Number(size) || 18
      return h(
        'svg',
        {
          width: s,
          height: s,
          viewBox: '0 0 24 24',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
          'aria-hidden': 'true',
          style: { display: 'block', opacity: active ? 1 : 0.92 },
        },
        h('path', {
          d: 'M9.2 4.6c1.5 0 2.4.9 2.8 1.9.4-1 1.3-1.9 2.8-1.9 2 0 3.4 1.5 3.4 3.4 0 .8-.2 1.5-.6 2.1.9.5 1.5 1.5 1.5 2.6 0 1.7-1.4 3.1-3.1 3.1h-.4v1.6c0 1.2-1 2.2-2.2 2.2H9.5c-1.2 0-2.2-1-2.2-2.2v-1.4c-1.4-.4-2.4-1.7-2.4-3.2 0-1.2.7-2.3 1.7-2.8-.3-.5-.5-1.1-.5-1.8 0-1.9 1.5-3.4 3.1-3.4Z',
          stroke: 'currentColor',
          strokeWidth: '1.35',
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M12 8.4v6.2M9.4 10.1c.9.2 1.5.9 1.6 1.8M14.6 10.1c-.9.2-1.5.9-1.6 1.8M9.6 13.9c.7.7 1.5 1 2.4 1 .9 0 1.7-.3 2.4-1',
          stroke: 'currentColor',
          strokeWidth: '1.2',
          strokeLinecap: 'round',
        }),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 认知环路图                                                          */
    /* ------------------------------------------------------------------ */

    const RING = [
      { key: 'funnel', labelKey: 'stage1', x: 170, y: 40 },
      { key: 'workspace', labelKey: 'stage2', x: 276, y: 85 },
      { key: 'appraisal', labelKey: 'stage3', x: 276, y: 175 },
      { key: 'memory', labelKey: 'stage4', x: 170, y: 220 },
      { key: 'prefrontal', labelKey: 'stage5', x: 64, y: 175 },
      { key: 'motor', labelKey: 'stage6', x: 64, y: 85 },
    ]

    const ACTIVE_STATUS = new Set(['pass', 'ignited', 'defense', 'write', 'think', 'send', 'appraise'])

    /**
     * 没有新的感知帧时（例如刚重启），用当前脑状态反推六节点的灯，
     * 否则环路上一个模块都不亮，看起来像死机。
     */
    function stagesFor(snap) {
      const pipeline = snap?.pipeline
      if (Array.isArray(pipeline?.stages) && pipeline.stages.length) return pipeline.stages
      const slots = snap?.workspace?.slots ?? []
      const written = slots.filter((slot) => slot.written)
      const inner = snap?.inner ?? []
      const lastExternal = [...inner].reverse().find((item) => item.kind === 'external')
      const pending = (snap?.pending ?? []).length
      return [
        { key: 'funnel', status: slots.length ? 'pass' : 'blocked', detail: `${slots.length} 槽有内容` },
        { key: 'workspace', status: slots.length ? 'ignited' : 'idle', detail: `${slots.length}/${snap?.workspace?.capacity ?? 5}` },
        { key: 'appraisal', status: written.length ? 'appraise' : 'idle', detail: written.length ? '已评估' : '暂无新刺激' },
        { key: 'memory', status: written.length ? 'write' : 'skip', detail: written.length ? '有情景落库' : '未达写入阈值' },
        { key: 'prefrontal', status: lastExternal ? 'think' : 'idle', detail: lastExternal?.source ?? '待命' },
        { key: 'motor', status: lastExternal?.bubbles?.length ? 'send' : 'hold', detail: lastExternal?.bubbles?.length ? '已发出' : '压住不发' },
        { key: 'feedback', status: pending ? 'waiting' : 'idle', detail: pending ? `${pending} 个在等` : '没有悬置' },
      ]
    }

    // 必须用 class 组件（禁止 hooks），避免 DSH 双 React 副本下默认「脑内」页崩溃
    class LoopMap extends React.Component {
      constructor(props) {
        super(props)
        this.state = { phase: 0 }
        this.timer = null
      }

      _anyActive(stages) {
        const map = {}
        for (const stage of stages ?? []) map[stage.key] = stage
        return RING.some((node) => ACTIVE_STATUS.has(map[node.key]?.status))
      }

      _syncTimer() {
        const active = this._anyActive(this.props.stages)
        if (active) {
          if (this.timer) {
            clearInterval(this.timer)
            this.timer = null
          }
          return
        }
        if (!this.timer) {
          // 静息态也保持一条缓慢的默认网络扫描，不是一张死图
          this.timer = setInterval(() => {
            if (this.alive) this.setState((prev) => ({ phase: (prev.phase + 1) % RING.length }))
          }, 1400)
          if (typeof this.timer.unref === 'function') this.timer.unref()
        }
      }

      componentDidMount() {
        this.alive = true
        this._syncTimer()
      }

      componentDidUpdate() {
        this._syncTimer()
      }

      componentWillUnmount() {
        this.alive = false
        if (this.timer) {
          clearInterval(this.timer)
          this.timer = null
        }
      }

      render() {
        const { stages, t, snap } = this.props
        const { phase } = this.state
        const map = {}
        for (const stage of stages ?? []) map[stage.key] = stage
        const anyActive = RING.some((node) => ACTIVE_STATUS.has(map[node.key]?.status))
        const nodes = RING.map((node, index) => ({
          ...node,
          index,
          stage: map[node.key] ?? null,
          active: ACTIVE_STATUS.has(map[node.key]?.status),
          scanning: !anyActive && index === phase,
        }))
        const path = nodes.map((node, index) => `${index ? 'L' : 'M'} ${node.x} ${node.y}`).join(' ') + ' Z'
        const speed = Math.max(2.8, 5.8 - Number(snap?.neuro?.arousal ?? 0.2) * 3)
        return h(
          'div',
          { className: 'bb-loopWrap' },
          h(
            'svg',
            {
              viewBox: '0 0 340 260',
              className: 'bb-loop',
              role: 'img',
              'aria-label': '认知环路',
            },
            h('path', { id: 'bb-loop-path', d: path, fill: 'none', stroke: 'none' }),
            h(
              'circle',
              { r: 2.8, className: 'bb-loopPulse' },
              h('animateMotion', { dur: `${speed.toFixed(1)}s`, repeatCount: 'indefinite' }, h('mpath', { href: '#bb-loop-path' })),
            ),
            nodes.map((node, index) => {
              const next = nodes[(index + 1) % nodes.length]
              return h('line', {
                key: `edge-${node.key}`,
                x1: node.x,
                y1: node.y,
                x2: next.x,
                y2: next.y,
                className: `bb-edge${node.active || next.active ? ' is-active' : ''}${node.scanning || next.scanning ? ' is-scanning' : ''}`,
              })
            }),
            nodes.map((node) =>
              h(
                'g',
                { key: node.key, className: `bb-node${node.active ? ' is-active' : ''}${node.scanning ? ' is-scanning' : ''}` },
                h('rect', {
                  x: node.x - 46,
                  y: node.y - 19,
                  width: 92,
                  height: 38,
                  rx: 12,
                  className: 'bb-nodeShape',
                }),
                h(
                  'text',
                  { x: node.x, y: node.y + 4, className: 'bb-nodeText', textAnchor: 'middle' },
                  t(node.labelKey),
                ),
                node.stage?.status === 'blocked' || node.stage?.status === 'skip'
                  ? h('circle', { cx: node.x + 34, cy: node.y - 10, r: 2.6, className: 'bb-nodeDot is-off' })
                  : null,
              ),
            ),
          ),
          h(
            'div',
            { className: 'bb-muted' },
            anyActive ? `当前环路：${stages.filter((stage) => ACTIVE_STATUS.has(stage.status)).map((stage) => t(`stage${RING.findIndex((node) => node.key === stage.key) + 1}`)).filter(Boolean).join(' → ') || '运行中'}` : '静息态：默认网络扫描（未点火）',
          ),
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* 脑内面板                                                            */
    /* ------------------------------------------------------------------ */

    function NeuroCard({ snap, t }) {
      const neuro = snap.neuro
      return h(
        Card,
        { title: t('hormones'), hint: t('thresholdHint') },
        h(
          'div',
          { className: 'bb-mood' },
          h('span', { className: 'bb-moodLabel' }, t('mood')),
          h('strong', { className: 'bb-moodValue' }, neuro.moodLabel),
          h('span', { className: 'bb-muted' }, `${signed(neuro.mood)} · ${t('arousal')} ${fixed(neuro.arousal)}`),
        ),
        neuro.hormones.map((item) => {
          const target = Number(item.target ?? item.baseline ?? item.value)
          const drift = target - Number(item.value)
          const arrow = Math.abs(drift) < 0.0005 ? '·' : drift > 0 ? '↑' : '↓'
          const shown = Number(item.momentary ?? item.value)
          return h(
            'div',
            { key: item.key, className: 'bb-hormone' },
            h(
              'div',
              { className: 'bb-hormoneHead' },
              h('span', { className: 'bb-hormoneName' }, item.label),
              h('span', { className: 'bb-hormoneValue' }, `${fixed(shown * 100, 1)}%`),
              h('span', { className: `bb-hormoneTrend${drift > 0 ? ' is-up' : drift < 0 ? ' is-down' : ''}` }, arrow),
              h('span', { className: 'bb-muted' }, `t½ ${item.halfLifeMin}m · 实时`),
            ),
            h(Bar, { value: shown, tone: item.key }),
          )
        }),
        h(
          'div',
          { className: 'bb-hormone' },
          h(
            'div',
            { className: 'bb-hormoneHead' },
            h('span', { className: 'bb-hormoneName' }, t('energy')),
            h('span', { className: 'bb-hormoneValue' }, Math.round(neuro.energy)),
            neuro.exhausted ? Chip({ children: 'exhausted', tone: 'bad' }) : null,
          ),
          h(Bar, { value: neuro.energy, max: 100, tone: 'energy' }),
        ),
      )
    }

    function ThresholdCard({ snap, t }) {
      const th = snap.threshold
      return h(
        Card,
        { title: t('threshold'), hint: t('thresholdHint') },
        h(
          'div',
          { className: 'bb-theta' },
          h('strong', { className: 'bb-thetaValue' }, fixed(th.value, 3)),
          h(
            'div',
            { className: 'bb-thetaParts' },
            h(Stat, { label: 'Θ_base', value: fixed(th.base, 2) }),
            h(Stat, { label: '− 0.25·Cortisol', value: `−${fixed(th.cortisolTerm, 2)}` }),
            h(Stat, { label: '− 0.5·tanh(Δt/τ)', value: `−${fixed(th.silenceTerm, 2)}` }),
            h(Stat, { label: t('silence'), value: `${snap.clock.silenceMin} ${t('minutes')}` }),
          ),
        ),
        h(
          'div',
          { className: 'bb-inline' },
          Chip({ children: t('capacity'), tone: 'on' }),
          h('span', { className: 'bb-muted' }, `${snap.workspace.slots.length}/${snap.workspace.capacity}`),
          snap.workspace.hijacked
            ? Chip({ children: t('hijacked'), tone: 'bad' })
            : Chip({ children: t('normal'), tone: '' }),
        ),
      )
    }

    function WorkspaceCard({ snap, t }) {
      const slots = snap.workspace.slots
      const capacity = snap.workspace.capacity
      const items = []
      for (let i = 0; i < Math.max(capacity, slots.length); i += 1) {
        const slot = slots[i]
        items.push(
          slot
            ? h(
                'div',
                { key: slot.id, className: 'bb-slot filled' },
                h('div', { className: 'bb-slotTitle' }, slot.title || slot.content.slice(0, 18)),
                h(
                  'div',
                  { className: 'bb-slotMeta' },
                  `${slot.kind === 'endogenous' ? t('endogenous') : t('external')} · sal ${fixed(slot.salience)} · act ${fixed(slot.activation)}`,
                ),
                h(Bar, { value: slot.activation, tone: slot.written ? 'brand' : 'warn' }),
                slot.written ? null : h('div', { className: 'bb-slotMeta' }, '未落库：被挤掉即永久丢失'),
              )
            : h(
                'div',
                { key: `empty-${i}`, className: 'bb-slot' },
                h('div', { className: 'bb-slotMeta' }, capacity <= 2 ? '被劫持锁死' : '空闲槽位'),
              ),
        )
      }
      return h(
        Card,
        { title: t('workspace'), hint: t('workspaceHint') },
        h('div', { className: 'bb-slots' }, items),
        (snap.workspace.lost ?? []).length
          ? h(
              'div',
              { className: 'bb-lost' },
              h('span', { className: 'bb-muted' }, `${t('lost')}：`),
              snap.workspace.lost.map((item) =>
                h(Chip, { key: item.title + item.at, children: item.title.slice(0, 14) }),
              ),
            )
          : null,
      )
    }

    function SchemaCard({ snap, t }) {
      return h(
        Card,
        { title: t('schema'), hint: t('schemaHint') },
        snap.schema.map((item) =>
          h(
            'div',
            { key: item.key, className: 'bb-schema' },
            h(
              'div',
              { className: 'bb-hormoneHead' },
              h('span', { className: 'bb-hormoneName' }, item.label),
              h('span', { className: 'bb-muted' }, `${signed(item.value)} · w ${fixed(item.weight)}`),
              item.protected ? Chip({ children: '固执', tone: 'warn' }) : null,
            ),
            h(Bar, {
              value: (item.value + 1) / 2,
              tone: item.value < -0.1 ? 'warn' : 'brand',
            }),
          ),
        ),
      )
    }

    function SocialCard({ snap, t }) {
      const people = snap.social ?? []
      return h(
        Card,
        { title: t('relations'), hint: `${t('relationsHint')} · 共 ${people.length} 人` },
        h(
          'div',
          { className: 'bb-social' },
          people.map((item) =>
            h(
              'div',
              { key: item.id, className: 'bb-relation' },
              h('span', { className: 'bb-relationName' }, item.name),
              h(
                'span',
                { className: 'bb-muted' },
                `亲 ${Math.round(item.intimacy)} · 信 ${Math.round(item.trust)} · 惧 ${fixed(item.powerFear)} · ${item.interactions ?? 0} 次`,
              ),
              item.tags?.length ? h(Chip, { children: item.tags[0] }) : null,
              item.recent?.length
                ? h('div', { className: 'bb-muted bb-relationSay' }, `${item.recent.at(-1).role === 'self' ? '她说' : '对方'}：${item.recent.at(-1).text}`)
                : null,
            ),
          ),
        ),
      )
    }


    /** 语义层：夜间归纳出来的事实（只读，不参与决策） */
    function FactsCard({ snap, t }) {
      const facts = snap?.facts ?? []
      const archived = snap?.archive?.archivedEpisodes ?? 0
      return h(
        Card,
        { title: '长期记住的事', hint: `语义层 · 已归档 ${archived} 条情景` },
        facts.length
          ? facts.map((fact) =>
              h(
                'div',
                { key: fact.id, className: 'bb-a9' },
                h(Chip, { children: `${Math.round((fact.confidence ?? 0.5) * 100)}%` }),
                h('span', {}, fact.text),
                h('span', { className: 'bb-muted' }, `${fact.sourceIds?.length ?? 0} 处出处`),
              ),
            )
          : h('div', { className: 'bb-muted' }, '还没有归纳出事实——每晚 03:00 由记忆模型把当天情景压成几条'),
      )
    }

    function RecentTalkCard({ snap, t }) {
      const people = (snap.social ?? []).filter((item) => item.recent?.length)
      return h(
        Card,
        { title: '最近聊过', hint: '短时缓冲：进提示词，但不进海马体' },
        people.length
          ? people
              .slice()
              .sort((a, b) => (b.recent.at(-1)?.at ?? 0) - (a.recent.at(-1)?.at ?? 0))
              .slice(0, 6)
              .map((item) =>
                h(
                  'div',
                  { key: item.id, className: 'bb-innerItem' },
                  h('div', { className: 'bb-innerMeta' }, h('span', {}, item.name), h(Chip, { children: `亲 ${Number(item.intimacy ?? 0).toFixed(1)}` })),
                  item.recent
                    .slice(-3)
                    .map((line, index) =>
                      h('div', { key: index, className: 'bb-muted' }, `${line.role === 'self' ? '她说' : '对方'}：${line.text}`),
                    ),
                ),
              )
          : h('div', { className: 'bb-muted' }, t('none')),
      )
    }

    function InnerCard({ snap, t }) {
      const items = [...(snap.inner ?? [])].reverse().slice(0, 8)
      return h(
        Card,
        { title: t('inner'), hint: t('innerHint') },
        h(
          'div',
          { className: 'bb-inner' },
          items.length
            ? items.map((item, index) =>
                h(
                  'div',
                  { key: `${item.at}-${index}`, className: 'bb-innerItem' },
                  h(
                    'div',
                    { className: 'bb-innerMeta' },
                    h('span', {}, clockOf(item.at)),
                    h(Chip, {
                      children:
                        item.kind === 'dream'
                          ? t('dream')
                          : item.kind === 'recall'
                            ? t('recallWord')
                            : item.kind === 'endogenous'
                              ? t('endogenous')
                              : t('external'),
                      tone: item.ignited ? 'on' : '',
                    }),
                    item.source ? h('span', {}, item.source) : null,
                  ),
                  h('div', {}, item.thought),
                ),
              )
            : h('div', { className: 'bb-muted' }, t('none')),
        ),
      )
    }

    function LifeSelfCard({ snap, t, act, busy }) {
      const life = snap.life ?? {}
      const self = snap.self ?? {}
      const today = (life.today ?? []).slice(-5)
      const lessons = (self.lessons ?? []).slice(0, 4)
      return h(
        'div',
        { className: 'bb-grid' },
        h(
          Card,
          {
            title: '她今天',
            hint: [life.dayKey, life.theme?.label, life.theme?.weekend ? '周末' : ''].filter(Boolean).join(' · ') || '生活流',
          },
          today.length
            ? today.map((item) =>
                h(
                  'div',
                  { key: `${item.at}`, className: 'bb-innerItem' },
                  h(
                    'div',
                    { className: 'bb-innerMeta' },
                    h('span', {}, item.label),
                    item.written ? h('span', {}, '已归档') : null,
                  ),
                  h('div', {}, item.text),
                ),
              )
            : h('div', { className: 'bb-muted' }, '今天还没发生什么'),
          life.current ? h('div', { className: 'bb-muted' }, `刚才：${life.current.label} ${life.current.text}`) : null,
        ),
        h(
          Card,
          { title: '自我复盘', hint: `${self.reviews ?? 0} 次 · 只改说话方式` },
          self.styleLine ? h('div', { className: 'bb-quote' }, self.styleLine) : null,
          self.narrative ? h('div', { className: 'bb-muted' }, self.narrative) : null,
          lessons.length
            ? lessons.map((lesson) =>
                h(
                  'div',
                  { key: lesson.text, className: 'bb-innerItem' },
                  h('div', { className: 'bb-innerMeta' }, h('span', {}, '学到'), h('span', {}, `${Math.round((lesson.weight ?? 0) * 100)}%`)),
                  h('div', {}, lesson.text),
                ),
              )
            : h('div', { className: 'bb-muted' }, '还没从对话里学到新东西'),
          h(
            'button',
            { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy, onClick: () => act('/self/review', { force: true }) },
            '现在复盘一次',
          ),
        ),
      )
    }

    function PendingCard({ snap, t }) {
      const list = snap.pending ?? []
      return h(
        Card,
        { title: t('pending'), hint: '已读不回会拉高皮质醇' },
        list.length
          ? list.map((item) =>
              h(
                'div',
                { key: item.id, className: 'bb-pending' },
                h('span', {}, `${item.entityName} · ${item.kind}`),
                h(Chip, { children: `${item.remainingSec}s`, tone: 'warn' }),
                h('div', { className: 'bb-muted' }, item.preview),
              ),
            )
          : h('div', { className: 'bb-muted' }, t('none')),
      )
    }

    function BrainTab({ snap, t, act, busy }) {
      const identity = snap.identity
      const snow = snap.snow ?? {}
      const snowStats = snow.stats ?? {}
      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: `${identity.name} · ${identity.age} ${t('age')}`, hint: t('phase1') },
          h('p', { className: 'bb-quote' }, identity.oneLine),
          h(Stat, { label: t('wound'), value: identity.coreWound }),
          h(Stat, { label: t('coping'), value: identity.copingStyle }),
          h(
            'div',
            { className: 'bb-inline' },
            h(Chip, {
              children: snap.llm.enabled ? t('llmOn') : t('llmOff'),
              tone: snap.llm.enabled ? 'good' : '',
            }),
            h(Chip, { children: `${t('clock')} ${snap.clock.label}` }),
            h(Chip, { children: `${snap.stats.turns} 轮 · ${snap.stats.endogenous} 次内源点火` }),
          ),
        ),
        h(
          'div',
          { className: 'bb-actions' },
          h(
            'button',
            { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/tick', { seconds: 3600 }) },
            t('tickHour'),
          ),
          h(
            'button',
            { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/sleep', {}) },
            t('sleepNow'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'bb-btn',
              disabled: busy,
              onClick: () => act('/settings', { useLlm: !snap.llm.enabled }),
            },
            snap.llm.enabled ? t('llmOn') : t('llmOff'),
          ),
          h(
            'button',
            { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/reset', {}) },
            t('reset'),
          ),
        ),
        h(
          Card,
          { title: '时间校准', hint: '脑内时间 vs 系统时间' },
          h(Stat, { label: '脑内', value: `${snap.clock.day} ${snap.clock.label}` }),
          h(Stat, { label: '系统', value: snap.clock.realLabel ?? '—' }),
          h(Stat, {
            label: '漂移',
            value: `${snap.clock.driftSec ?? 0} 秒`,
            tone: Math.abs(snap.clock.driftSec ?? 0) > 60 ? 'warn' : '',
          }),
          h(
            'div',
            { className: 'bb-actions' },
            h(
              'button',
              { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/forget', {}) },
              '让她翻篇（清掉悬置与心事）',
            ),
            h(
              'button',
              { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/clock', { mode: 'shift' }) },
              '平移对齐（保留记忆年龄）',
            ),
            h(
              'button',
              { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => act('/clock', { mode: 'reset' }) },
              '只对齐时钟',
            ),
          ),
        ),
        h(
          Card,
          { title: t('snowTitle'), hint: `${snow.mode === 'reverse' ? '反向 WS' : '正向 WS'} ${snow.wsUrl || snow.httpBase || 'snowluma'}` },
          h(
            'div',
            { className: 'bb-inline bb-inline--wrap' },
            h(Chip, {
              children: snow.connected ? t('snowConnected') : t('snowOffline'),
              tone: snow.connected ? 'good' : 'bad',
            }),
            h(Chip, {
              children: snow.mode === 'reverse' ? 'wsClient → 本机监听' : '连 snowluma 3001',
              tone: snow.mode === 'reverse' ? 'on' : '',
            }),
            h(Chip, {
              children: snow.sendEnabled ? t('snowSending') : t('snowReadOnly'),
              tone: snow.sendEnabled ? 'warn' : 'on',
            }),
            snow.selfName ? h(Chip, { children: `${snow.selfName} · ${snow.selfId}` }) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'bb-btn bb-btn--tiny',
                disabled: busy,
                onClick: () => act('/snowluma/toggle', { enabled: !snow.enabled }),
              },
              snow.enabled ? t('snowDisable') : t('snowEnable'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'bb-btn bb-btn--tiny',
                disabled: busy || !snow.enabled,
                onClick: () => act('/snowluma/toggle', { sendEnabled: !snow.sendEnabled }),
              },
              snow.sendEnabled ? t('snowMute') : t('snowAllow'),
            ),
          ),
          h(Stat, { label: t('snowSelf'), value: `${snow.selfName || '—'} · ${snow.selfId || '—'}` }),
          h(Stat, {
            label: 'events / sent',
            value: `${snowStats.events ?? 0} / ${snowStats.sent ?? 0}`,
          }),
          snow.reason ? h('div', { className: 'bb-muted' }, `${t('snowWhy')}：${snow.reason}`) : null,
          snow.lastEvent
            ? h(
                'div',
                { className: 'bb-innerItem' },
                h(
                  'div',
                  { className: 'bb-innerMeta' },
                  h('span', {}, snow.lastEvent.kind),
                  h('span', {}, snow.lastEvent.senderName),
                  h('span', {}, clockOf(snow.lastEvent.at)),
                ),
                h('div', {}, snow.lastEvent.text),
              )
            : null,
        ),
        h(LifeSelfCard, { snap, t, act, busy }),
        h('div', { className: 'bb-grid' }, h(LoopMap, { stages: stagesFor(snap), t, snap })),
        h('div', { className: 'bb-grid' }, h(NeuroCard, { snap, t }), h(ThresholdCard, { snap, t })),
        h('div', { className: 'bb-grid' }, h(WorkspaceCard, { snap, t }), h(InnerCard, { snap, t })),
        h('div', { className: 'bb-grid' }, h(SchemaCard, { snap, t }), h(SocialCard, { snap, t })),
        h('div', { className: 'bb-grid' }, h(PendingCard, { snap, t })),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 对话面板                                                            */
    /* ------------------------------------------------------------------ */

    function TalkTab({ snap, t }) {
      const [messages, setMessages] = useState([])
      const [draft, setDraft] = useState('')
      const [typing, setTyping] = useState(false)
      const [showInner, setShowInner] = useState(true)
      const [error, setError] = useState('')
      const timers = useRef([])
      const threadRef = useRef(null)

      const selfRelation = (snap?.social ?? []).find((item) => item.id === 'owner')
      const options = [
        {
          id: 'owner',
          name: '我自己',
          hint: selfRelation ? `亲 ${Number(selfRelation.intimacy ?? 0).toFixed(1)} / 惧 ${fixed(selfRelation.powerFear)}` : '亲密度 —',
        },
      ].concat(
        (snap?.social ?? [])
          .filter((item) => item.id !== 'owner')
          .map((item) => ({ id: item.id, name: item.name, hint: `亲 ${Number(item.intimacy ?? 0).toFixed(1)} / 惧 ${fixed(item.powerFear)}` })),
      )
      const [asId, setAsId] = useState('owner')
      const target = options.find((item) => item.id === asId) ?? options[0]

      useEffect(
        () => () => {
          for (const timer of timers.current) clearTimeout(timer)
        },
        [],
      )

      useEffect(() => {
        const el = threadRef.current
        if (el) el.scrollTop = el.scrollHeight
      }, [messages, typing])

      const send = async () => {
        const text = draft.trim()
        if (!text || typing) return
        setDraft('')
        setError('')
        const id = `m${Date.now()}`
        setMessages((list) => [...list, { id: `${id}-me`, role: 'me', bubbles: [text] }])
        setTyping(true)
        try {
          const data = await request('/talk', {
            method: 'POST',
            body: JSON.stringify({ text, entityId: target.id, entityName: target.name }),
          })
          const result = data.result
          if (!result.ignited) {
            setTyping(false)
            setMessages((list) => [
              ...list,
              {
                id,
                role: 'bibao',
                bubbles: [],
                note: `${t('noIgnite')}：${result.reason}（salience ${fixed(result.salience)} < Θ ${fixed(result.theta)}）`,
              },
            ])
            return
          }
          const reply = {
            id,
            role: 'bibao',
            bubbles: [],
            inner: result.dual?.inner_monologue,
            route: result.dual?.action_route,
            pe: result.pe,
            salience: result.salience,
            style: result.style,
            budget: result.budget,
            source: result.dual?.meta?.source,
            transfer: result.dual?.transfer_target_name,
            regret: Boolean(result.dual?.trigger_regret_recall),
          }
          setMessages((list) => [...list, reply])
          const motor = result.motor ?? []
          if (!motor.length) {
            setTyping(false)
            setMessages((list) =>
              list.map((item) =>
                item.id === id ? { ...item, note: `（${result.dual?.action_route}：压住不发）` } : item,
              ),
            )
          }
          motor.forEach((step, index) => {
            const timer = setTimeout(() => {
              setMessages((list) =>
                list.map((item) =>
                  item.id === id ? { ...item, bubbles: [...item.bubbles, step.text] } : item,
                ),
              )
              if (index === motor.length - 1) {
                setTyping(false)
                // 冲动撤回：高皮质醇下发出去的狠话，3~6 秒后自己删掉
                if (reply.regret) {
                  const recallTimer = setTimeout(() => {
                    setMessages((list) =>
                      list.map((item) => (item.id === id ? { ...item, recalled: true } : item)),
                    )
                  }, 3800)
                  timers.current.push(recallTimer)
                }
              }
            }, 420 + step.delayMs)
            timers.current.push(timer)
          })
        } catch (err) {
          setTyping(false)
          setError(err.message)
        }
      }

      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: t('talkTitle'), hint: t('talkHint') },
          h(
            'div',
            { className: 'bb-inline bb-inline--wrap' },
            h('span', { className: 'bb-muted' }, t('asWho')),
            h(
              'select',
              {
                className: 'bb-select',
                value: asId,
                onChange: (event) => setAsId(event.target.value),
              },
              options.map((item) =>
                h('option', { key: item.id, value: item.id }, `${item.name} · ${item.hint}`),
              ),
            ),
            h(
              'label',
              { className: 'bb-check' },
              h('input', {
                type: 'checkbox',
                checked: showInner,
                onChange: (event) => setShowInner(event.target.checked),
              }),
              t('showInner'),
            ),
          ),
          h(
            'div',
            { className: 'bb-thread', ref: threadRef },
            messages.length
              ? messages.map((message) =>
                  h(
                    'div',
                    { key: message.id, className: `bb-msg${message.role === 'me' ? ' me' : ''}` },
                    h('div', { className: 'bb-avatar' }, message.role === 'me' ? '我' : '比'),
                    h(
                      'div',
                      { className: 'bb-bubbles' },
                      message.bubbles.map((text, index) =>
                        h(
                          'div',
                          {
                            key: `${message.id}-b${index}`,
                            className: `bb-bubble${message.recalled ? ' is-recalled' : ''}`,
                          },
                          message.recalled ? t('recalledMsg') : text,
                        ),
                      ),
                      message.note ? h('div', { className: 'bb-replyMeta' }, message.note) : null,
                      message.role === 'bibao' && showInner && message.inner
                        ? h('div', { className: 'bb-innerBubble' }, message.inner)
                        : null,
                      message.role === 'bibao' && message.route
                        ? h(
                            'div',
                            { className: 'bb-replyMeta' },
                            `${t('route')} ${message.route} · ${t('pe')} ${fixed(message.pe)} · ${t('salience')} ${fixed(message.salience)} · ${t('budget')} ${message.budget?.maxChars ?? '—'} ${t('chars')} · ${message.source ?? 'local'}`,
                          )
                        : null,
                    ),
                  ),
                )
              : h('div', { className: 'bb-muted' }, t('talkHint')),
            typing ? h('div', { className: 'bb-typing' }, t('thinking')) : null,
          ),
          h(
            'div',
            { className: 'bb-compose' },
            h('textarea', {
              className: 'bb-textarea',
              rows: 2,
              value: draft,
              placeholder: t('placeholder'),
              onChange: (event) => setDraft(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void send()
                }
              },
            }),
            h(
              'button',
              { type: 'button', className: 'bb-btn primary', disabled: typing || !draft.trim(), onClick: send },
              t('send'),
            ),
          ),
          error ? h('div', { className: 'bb-error' }, error) : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 记忆面板                                                            */
    /* ------------------------------------------------------------------ */

    function MemoryTab({ snap, t, refresh }) {
      const [tier, setTier] = useState('all')
      const [data, setData] = useState(null)
      const [recall, setRecall] = useState(null)
      const [busy, setBusy] = useState(false)

      const load = useCallback(
        async (nextTier = tier) => {
          try {
            const payload = await request(`/memory?tier=${nextTier}&limit=60`)
            setData(payload)
          } catch (error) {
            setData({ items: [], error: error.message })
          }
        },
        [tier],
      )

      useEffect(() => {
        void load(tier)
      }, [tier, load])

      const doRecall = async (id) => {
        setBusy(true)
        try {
          const payload = await request('/recall', { method: 'POST', body: JSON.stringify({ memoryId: id }) })
          setRecall(payload.result)
          await load(tier)
          refresh?.()
        } catch (error) {
          setRecall({ ok: false, message: error.message })
        } finally {
          setBusy(false)
        }
      }

      const items = data?.items ?? []
      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: t('memoryTitle'), hint: t('memoryHint') },
          h(
            'div',
            { className: 'bb-inline' },
            ['all', 'conscious', 'subconscious', 'pruning'].map((key) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  className: `bb-tab${tier === key ? ' is-active' : ''}`,
                  onClick: () => setTier(key),
                },
                t(key),
              ),
            ),
            data?.stats
              ? h(Chip, { children: `共 ${data.stats.total} · 显 ${data.stats.conscious} · 潜 ${data.stats.subconscious} · 归档 ${data.stats.archived}` })
              : null,
          ),
          recall
            ? h(
                'div',
                { className: `bb-banner${recall.ok ? ' is-good' : ' is-warn'}` },
                recall.ok
                  ? `${t('recalled')}：${recall.narrativeBefore} → ${recall.narrativeAfter}`
                  : `${t('submerged')}：${recall.message ?? ''}`,
              )
            : null,
          h(
            'div',
            { className: 'bb-memList' },
            items.length
              ? items.map((item) =>
                  h(
                    'div',
                    { key: item.id, className: 'bb-memRow' },
                    h(
                      'div',
                      { className: 'bb-memHead' },
                      h('span', { className: 'bb-memTitle' }, item.title),
                      h(Chip, { children: t(item.tier), tone: TIER_CLASS[item.tier] }),
                      h('span', { className: 'bb-muted' }, ago(item.at, t)),
                    ),
                    h('div', { className: 'bb-memNarrative' }, item.narrative ?? t('noNarrative')),
                    h(
                      'div',
                      { className: 'bb-memMeta' },
                      h('span', {}, `R ${fixed(item.r, 3)}`),
                      h('span', {}, `S ${fixed(item.sDays, 1)}d`),
                      h('span', {}, `V ${signed(item.valence)}`),
                      h('span', {}, `A ${fixed(item.arousal)}`),
                      item.recalls ? h('span', {}, `${t('recalled')} ×${item.recalls}`) : null,
                      item.distortions ? h(Chip, { children: `涂抹 ×${item.distortions}`, tone: 'warn' }) : null,
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'bb-btn bb-btn--tiny',
                          disabled: busy || item.tier !== 'conscious',
                          onClick: () => doRecall(item.id),
                        },
                        t('recall'),
                      ),
                    ),
                    h(Bar, { value: item.r, tone: item.tier === 'conscious' ? 'brand' : 'warn' }),
                  ),
                )
              : h('div', { className: 'bb-muted' }, t('none')),
          ),
        ),
        h(
          'div',
          { className: 'bb-grid' },
          h(
            Card,
            { title: t('dreams'), hint: '睡眠交叉回放的副产品' },
            (data?.dreams ?? snap?.memory?.dreams ?? []).length
              ? (data?.dreams ?? snap.memory.dreams)
                  .slice()
                  .reverse()
                  .map((dream) =>
                    h(
                      'div',
                      { key: dream.id, className: 'bb-innerItem' },
                      h('div', { className: 'bb-innerMeta' }, h('span', {}, clockOf(dream.at)), h(Chip, { children: t('dream') })),
                      h('div', {}, dream.narrative),
                    ),
                  )
              : h('div', { className: 'bb-muted' }, t('none')),
          ),
          h(
            Card,
            { title: t('semantics'), hint: '重复出现的模式才配进新皮层' },
            (data?.semantics ?? snap?.memory?.semantics ?? []).length
              ? (data?.semantics ?? snap.memory.semantics)
                  .slice()
                  .reverse()
                  .map((item) =>
                    h(
                      'div',
                      { key: item.id, className: 'bb-a9' },
                      h(Chip, { children: item.tag }),
                      h('span', { className: 'bb-muted' }, `×${item.count} · ${item.text}`),
                    ),
                  )
              : h('div', { className: 'bb-muted' }, t('none')),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 群聊漏斗（Phase 2 预演）                                             */
    /* ------------------------------------------------------------------ */

    function GroupsTab({ snap, t, onGoGate }) {
      const [state, setState] = useState(null)
      const [groupId, setGroupId] = useState('g_class')
      const [senderId, setSenderId] = useState('100000002')
      const [text, setText] = useState('')
      const [atMe, setAtMe] = useState(false)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      const load = useCallback(async () => {
        try {
          const payload = await request('/group/state')
          setState(payload)
        } catch (err) {
          setError(err.message)
        }
      }, [])

      useEffect(() => {
        void load()
        const timer = setInterval(load, 3500)
        return () => clearInterval(timer)
      }, [load])

      const unlocked = state?.unlocked ?? snap?.phase2?.unlocked ?? false
      if (!unlocked) {
        return h(
          Card,
          { title: t('groupsLocked'), hint: t('groupsHint') },
          h('p', { className: 'bb-quote' }, t('groupsLockedHint')),
          h(
            'div',
            { className: 'bb-inline' },
            h(Chip, { children: `${snap?.gate?.passed ?? 0}/${snap?.gate?.total ?? 6}`, tone: 'bad' }),
            h('button', { type: 'button', className: 'bb-btn primary', onClick: onGoGate }, t('goGate')),
          ),
        )
      }

      const groups = state?.group?.groups ?? []
      const roster = state?.roster ?? []
      const samples = ['笑死 你们听说了吗', '@我 在吗 出来冒个泡', '有人一起打游戏吗', '这瓜真的绝了']

      const feed = async () => {
        const payload = text.trim()
        if (!payload || busy) return
        setBusy(true)
        setError('')
        try {
          await request('/group/feed', {
            method: 'POST',
            body: JSON.stringify({ groupId, senderId, text: payload, atMe }),
          })
          setText('')
          await load()
          setTimeout(load, 3600)
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }

      const reset = async () => {
        try {
          const payload = await request('/group/reset', { method: 'POST', body: '{}' })
          setState((prev) => ({ ...prev, group: payload.group }))
        } catch (err) {
          setError(err.message)
        }
      }

      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: t('groupsTitle'), hint: t('groupsHint') },
          h(
            'div',
            { className: 'bb-inline' },
            h(Chip, { children: `收到 ${state?.group?.stats?.received ?? 0}` }),
            h(Chip, { children: `进脑 ${state?.group?.stats?.escalated ?? 0}`, tone: 'on' }),
            h(Chip, { children: `本地丢弃 ${state?.group?.stats?.mutedIgnored ?? 0}` }),
            h(Chip, { children: `${t('debounce')} ${state?.group?.stats?.debounced ?? 0}` }),
            h(Chip, { children: `${t('transfer')} ${state?.group?.stats?.transfers ?? 0}`, tone: 'warn' }),
            h('span', { className: 'bb-muted' }, `精力 ${state?.energy ?? '—'} · 皮质醇 ${state?.cortisol ?? '—'}`),
            h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: reset }, t('resetGroups')),
          ),
          h(
            'div',
            { className: 'bb-groups' },
            groups.map((group) =>
              h(
                'div',
                {
                  key: group.id,
                  className: `bb-group is-${group.layer}${group.id === groupId ? ' is-picked' : ''}`,
                  onClick: () => setGroupId(group.id),
                  role: 'button',
                  tabIndex: 0,
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') setGroupId(group.id)
                  },
                },
                h(
                  'div',
                  { className: 'bb-groupHead' },
                  h('span', { className: 'bb-groupName' }, group.name),
                  h(Chip, {
                    children: t(group.layer),
                    tone: group.layer === 'foveal' ? 'good' : group.layer === 'peripheral' ? 'on' : '',
                  }),
                ),
                h(
                  'div',
                  { className: 'bb-slotMeta' },
                  `${group.memberCount} 人 · ${group.unread} ${t('unread')}`,
                ),
                group.buffer.length
                  ? h('div', { className: 'bb-groupPreview' }, `${group.buffer.at(-1).senderName}：${group.buffer.at(-1).text}`)
                  : null,
              ),
            ),
          ),
          h(
            'div',
            { className: 'bb-feed' },
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap' },
              h(
                'select',
                { className: 'bb-select', value: groupId, onChange: (event) => setGroupId(event.target.value) },
                groups.map((group) =>
                  h('option', { key: group.id, value: group.id }, `${group.name}（${t(group.layer)}）`),
                ),
              ),
              h(
                'select',
                { className: 'bb-select', value: senderId, onChange: (event) => setSenderId(event.target.value) },
                roster.map((member) =>
                  h('option', { key: member.id, value: member.id }, `${member.name}${member.tags.length ? ` · ${member.tags[0]}` : ''}`),
                ),
              ),
              h(
                'label',
                { className: 'bb-check' },
                h('input', {
                  type: 'checkbox',
                  checked: atMe,
                  onChange: (event) => setAtMe(event.target.checked),
                }),
                t('atMe'),
              ),
            ),
            h(
              'div',
              { className: 'bb-compose' },
              h('input', {
                className: 'bb-input',
                value: text,
                placeholder: t('feed'),
                onChange: (event) => setText(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') void feed()
                },
              }),
              h('button', { type: 'button', className: 'bb-btn primary', disabled: busy, onClick: feed }, t('send')),
            ),
            h(
              'div',
              { className: 'bb-inline' },
              h('span', { className: 'bb-muted' }, `${t('samples')}：`),
              samples.map((sample) =>
                h(
                  'button',
                  { key: sample, type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => setText(sample) },
                  sample,
                ),
              ),
            ),
            error ? h('div', { className: 'bb-error' }, error) : null,
          ),
        ),
        h(
          Card,
          { title: t('decisions'), hint: t('noLlm') },
          h(
            'div',
            { className: 'bb-log' },
            (state?.group?.log ?? [])
              .slice()
              .reverse()
              .map((entry, index) =>
                h(
                  'div',
                  { key: `${entry.at}-${index}`, className: 'bb-logRow' },
                  h(
                    'div',
                    { className: 'bb-innerMeta' },
                    h('span', {}, clockOf(entry.at)),
                    h(Chip, { children: entry.kind, tone: entry.kind === 'transfer' ? 'warn' : entry.kind === 'brain' ? 'on' : '' }),
                    entry.group ? h('span', {}, entry.group) : null,
                  ),
                  entry.text ? h('div', { className: 'bb-logText' }, entry.text) : null,
                  entry.reason ? h('div', { className: 'bb-muted' }, entry.reason) : null,
                  entry.anchors?.length ? h('div', { className: 'bb-muted' }, `锚点：${entry.anchors.join('、')}`) : null,
                  entry.route ? h('div', { className: 'bb-muted' }, `路由 ${entry.route} · 内心：${entry.inner}`) : null,
                  entry.bubbles?.length ? h('div', { className: 'bb-logText' }, `外显：${entry.bubbles.join(' / ')}`) : null,
                ),
              ),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 设置：每个认知逻辑各用一套模型                                        */
    /* ------------------------------------------------------------------ */

    /** 记忆半衰期文案：S 基准 60 天，滑到 0 时压缩到 ~8 分钟。 */
    function memoryLabel(v) {
      if (v >= 0.995) return '拉满：按当前设定衰减（近几年的强记忆还认得出来）'
      const days = 60 * Math.pow(10, (v - 1) * 4)
      if (days < 1 / 24) return `半衰期约 ${Math.max(1, Math.round(days * 24 * 60))} 分钟`
      if (days < 1) return `半衰期约 ${Math.round(days * 24)} 小时`
      return `半衰期约 ${days.toFixed(1)} 天`
    }

    function talkLabel(v) {
      if (v >= 0.995) return '拉满：想接就接（现在的样子）'
      return `两次回复至少隔 ${Math.round((1 - v) * 10)} 秒，点火阈值 +${((1 - v) * 0.15).toFixed(2)}`
    }

    // 六个认知模块各占一个配置槽；只有 wired: true 的那几个真的会调用模型
    const LOGIC_META = [
      { name: 'funnel', label: '注意力漏斗', hint: '群消息该不该进脑子：@我 / 叫名字 / 死党 / 兴趣词（规则扫描，暂不调模型）', wired: false },
      { name: 'ignition', label: '全局点火', hint: '显著性 vs 阈值 Θ 的比较（纯数学，不调模型）', wired: false },
      { name: 'appraisal', label: '情感评估', hint: '每次收到消息前，判断对方真实意图（可用便宜模型）', wired: true },
      { name: 'memory', label: '双系统记忆', hint: '凌晨 03:00 造梦、把碎片写成叙事', wired: true },
      { name: 'broca', label: '语言区', hint: '把神经状态翻译成气泡与内心独白（双轨 JSON）', wired: true },
      { name: 'feedback', label: '预期悬置', hint: '已读不回时的内耗独白（超时那一刻生成）', wired: true },
      { name: 'distill', label: '蒸馏人生', hint: '长材料的经历、人格及表达深度提取；未独立配置时继承语言区', wired: true },
    ]

    function SettingsTab({ snap, t, act, busy }) {
      const cfg = snap.llmConfig ?? { profiles: [] }
      const snow = snap.snow ?? {}
      const [form, setForm] = useState({
        baseURL: cfg.baseURL ?? '',
        model: cfg.model ?? '',
        apiKey: '',
        profiles: Object.fromEntries(
          (cfg.profiles ?? []).map((item) => [
            item.name,
            { enabled: item.enabled !== false, baseURL: item.baseURL ?? '', model: item.model ?? '', apiKey: '' },
          ]),
        ),
        allowGroups: (snow.allowGroups ?? []).join(','),
        allowPrivate: Boolean(snow.allowPrivate),
        sendEnabled: Boolean(snow.sendEnabled),
      })
      const [saved, setSaved] = useState('')

      const set = (patch) => setForm((prev) => ({ ...prev, ...patch }))
      const setProfile = (name, patch) =>
        setForm((prev) => ({
          ...prev,
          profiles: { ...prev.profiles, [name]: { ...(prev.profiles[name] ?? {}), ...patch } },
        }))

      const save = async () => {
        setSaved('')
        const llm = {
          baseURL: form.baseURL,
          model: form.model,
          profiles: {},
        }
        if (form.apiKey) llm.apiKey = form.apiKey
        for (const meta of LOGIC_META) {
          const row = form.profiles[meta.name] ?? {}
          llm.profiles[meta.name] = {
            enabled: row.enabled !== false,
            baseURL: row.baseURL ?? '',
            model: row.model ?? '',
          }
          if (row.apiKey) llm.profiles[meta.name].apiKey = row.apiKey
        }
        await act('/settings', {
          llm,
          snowluma: {
            sendEnabled: form.sendEnabled,
          recallEnabled: form.recallEnabled === true,
          pokeReact: form.pokeReact !== false,
          pokeReply: form.pokeReply !== false,
          pokeBack: form.pokeBack === true,
            allowGroups: form.allowGroups
              .split(/[\s,，]+/)
              .map((item) => item.trim())
              .filter(Boolean),
            allowPrivate: form.allowPrivate,
          },
        })
        setForm((prev) => ({ ...prev, apiKey: '', profiles: Object.fromEntries(Object.entries(prev.profiles).map(([k, v]) => [k, { ...v, apiKey: '' }])) }))
        setSaved(t('saved'))
        setTimeout(() => setSaved(''), 2600)
      }

      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: t('settingsLlmTitle'), hint: t('settingsLlmHint') },
          h(Stat, { label: t('settingsModelSource'), value: `${snap.llmConfig?.useLlm ? t('llmOn') : t('llmOff')} · ${snap.llm?.provider || '—'}` }),
          h(
            'div',
            { className: 'bb-field' },
            h('label', {}, 'baseURL'),
            h('input', {
              className: 'bb-input',
              value: form.baseURL,
              placeholder: 'https://api.deepseek.com',
              onChange: (event) => set({ baseURL: event.target.value }),
            }),
          ),
          h(
            'div',
            { className: 'bb-field' },
            h('label', {}, 'model'),
            h('input', {
              className: 'bb-input',
              value: form.model,
              placeholder: 'deepseek-chat',
              onChange: (event) => set({ model: event.target.value }),
            }),
          ),
          h(
            'div',
            { className: 'bb-field' },
            h('label', {}, 'apiKey'),
            h('input', {
              className: 'bb-input',
              type: 'password',
              value: form.apiKey,
              placeholder: cfg.hasKey ? cfg.keyMask : 'sk-…（只存本机 settings.json）',
              onChange: (event) => set({ apiKey: event.target.value }),
            }),
          ),
          h('div', { className: 'bb-muted' }, t('settingsKeyHint')),
        ),
        h(
          Card,
          { title: t('settingsLogicTitle'), hint: t('settingsLogicHint') },
          LOGIC_META.map((meta) => {
            const row = form.profiles[meta.name] ?? {}
            const status = (cfg.profiles ?? []).find((item) => item.name === meta.name) ?? {}
            return h(
              'div',
              { key: meta.name, className: 'bb-logicRow' },
              h(
                'div',
                { className: 'bb-inline' },
                h('strong', { className: 'bb-logicName' }, meta.label),
                h(Chip, {
                  children: status.active ? status.source : 'local',
                  tone: status.active ? 'good' : '',
                }),
                status.resolvedModel ? h('span', { className: 'bb-muted' }, status.resolvedModel) : null,
              ),
              h('div', { className: 'bb-muted' }, meta.hint),
              h(
                'label',
                { className: 'bb-check' },
                h('input', {
                  type: 'checkbox',
                  checked: row.enabled !== false,
                  onChange: (event) => setProfile(meta.name, { enabled: event.target.checked }),
                }),
                t('settingsUseOwn'),
              ),
              row.enabled !== false
                ? h(
                    'div',
                    { className: 'bb-logicGrid' },
                    h('input', {
                      className: 'bb-input',
                      value: row.baseURL ?? '',
                      placeholder: t('settingsInheritBase'),
                      onChange: (event) => setProfile(meta.name, { baseURL: event.target.value }),
                    }),
                    h('input', {
                      className: 'bb-input',
                      value: row.model ?? '',
                      placeholder: t('settingsInheritModel'),
                      onChange: (event) => setProfile(meta.name, { model: event.target.value }),
                    }),
                    h('input', {
                      className: 'bb-input',
                      type: 'password',
                      value: row.apiKey ?? '',
                      placeholder: status.hasKey ? status.keyMask : t('settingsInheritKey'),
                      onChange: (event) => setProfile(meta.name, { apiKey: event.target.value }),
                    }),
                  )
                : null,
            )
          }),
        ),
        h(
          Card,
          { title: 'snowluma', hint: t('settingsSnowHint') },
          h(
            'div',
            { className: 'bb-field' },
            h('label', {}, t('settingsAllowGroups')),
            h('input', {
              className: 'bb-input',
              value: form.allowGroups,
              placeholder: '123456789',
              onChange: (event) => set({ allowGroups: event.target.value }),
            }),
          ),
          h(
            'div',
            { className: 'bb-inline bb-inline--wrap' },
            h(
              'label',
              { className: 'bb-check' },
              h('input', {
                type: 'checkbox',
                checked: form.sendEnabled,
                onChange: (event) => set({ sendEnabled: event.target.checked }),
              }),
              t('settingsAllowSend'),
            ),
            h(
              'label',
              { className: 'bb-check' },
              h('input', {
                type: 'checkbox',
                checked: form.allowPrivate,
                onChange: (event) => set({ allowPrivate: event.target.checked }),
              }),
              t('settingsAllowPrivate'),
            ),
          ),
          h('div', { className: 'bb-muted' }, t('settingsSnowNote')),
        ),
        h(
          'div',
          { className: 'bb-actions' },
          h('button', { type: 'button', className: 'bb-btn primary', disabled: busy, onClick: save }, t('save')),
          saved ? h('span', { className: 'bb-chip good' }, saved) : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 验脑面板                                                            */
    /* ------------------------------------------------------------------ */

    function GateTab({ snap, t, onRefresh }) {
      const [gate, setGate] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      const run = async () => {
        setBusy(true)
        setError('')
        try {
          const payload = await request('/sandbox/run', { method: 'POST', body: '{}' })
          setGate(payload.gate)
          onRefresh?.()
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }

      const report = gate
      const passed = report?.passed ?? snap?.gate?.passed ?? 0
      const total = report?.total ?? snap?.gate?.total ?? 6
      const unlocked = report?.phase2Unlocked ?? snap?.phase2?.unlocked ?? false

      return h(
        'div',
        { className: 'bb-stack' },
        h(
          Card,
          { title: t('gateTitle'), hint: t('gateHint') },
          h(
            'div',
            { className: 'bb-inline' },
            h(Chip, { children: `${passed}/${total}`, tone: unlocked ? 'good' : 'bad' }),
            h(Chip, { children: unlocked ? t('gateUnlocked') : t('gateLocked'), tone: unlocked ? 'good' : 'warn' }),
            report ? h('span', { className: 'bb-muted' }, `${report.durationMs}ms`) : null,
            h(
              'button',
              { type: 'button', className: 'bb-btn primary', disabled: busy, onClick: run },
              busy ? t('running') : t('runAll'),
            ),
          ),
          error ? h('div', { className: 'bb-error' }, error) : null,
          h('p', { className: 'bb-muted' }, t('gateHint')),
        ),
        (report?.results ?? []).map((item) =>
          h(
            'section',
            { key: item.id, className: `bb-gateCard${item.passed ? ' is-pass' : ' is-fail'}` },
            h(
              'header',
              { className: 'bb-groupHead' },
              h('span', { className: 'bb-cardTitle' }, `${item.id} · ${item.name}`),
              h(Chip, { children: item.passed ? t('passed') : t('failed'), tone: item.passed ? 'good' : 'bad' }),
              h('span', { className: 'bb-muted' }, item.law),
            ),
            h('p', { className: 'bb-muted' }, item.hypothesis),
            item.error ? h('pre', { className: 'bb-pre' }, item.error) : null,
            h(
              'div',
              { className: 'bb-metrics' },
              Object.entries(item.metrics ?? {}).map(([key, value]) =>
                h(
                  'div',
                  { key, className: 'bb-metric' },
                  h('span', { className: 'bb-metricKey' }, key),
                  h('span', { className: 'bb-metricValue' }, Array.isArray(value) ? value.join(' / ') : String(value)),
                ),
              ),
            ),
            h(
              'details',
              { className: 'bb-details' },
              h('summary', {}, t('steps')),
              h('ol', { className: 'bb-steps' }, (item.steps ?? []).map((step, index) => h('li', { key: index }, step))),
            ),
          ),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 输入框下方的常驻状态条（也是主面板打不开时的备用入口）                 */
    /* ------------------------------------------------------------------ */

    function BibaoStrip(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      const [snap, setSnap] = useState(null)
      const [failed, setFailed] = useState('')

      useEffect(() => {
        let alive = true
        const load = async () => {
          try {
            const payload = await request('/state')
            if (alive) {
              setSnap(payload)
              setFailed('')
            }
          } catch (error) {
            if (alive) setFailed(error.message)
          }
        }
        void load()
        const timer = setInterval(load, 15_000)
        return () => {
          alive = false
          clearInterval(timer)
        }
      }, [])

      const cortisol = snap?.neuro?.hormones?.find((item) => item.key === 'cortisol')?.value
      return h(
        'div',
        { className: 'bb-strip' },
        h('span', { className: 'bb-stripMark' }, h(BibaoIcon, { size: 16 })),
        h('span', { className: 'bb-stripName' }, t('nav')),
        failed
          ? h('span', { className: 'bb-stripMeta' }, `${t('failedLoad')}：${failed}`)
          : h(
              'span',
              { className: 'bb-stripMeta' },
              snap
                ? `${snap.neuro.moodLabel} · 皮质醇 ${pct(cortisol ?? 0)} · ${t('clock')} ${snap.clock.label}`
                : t('waking'),
            ),
        h(
          'button',
          {
            type: 'button',
            className: 'bb-stripBtn',
            onClick: () => props.open?.(),
          },
          t('openPanel'),
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 主面板                                                              */
    /* ------------------------------------------------------------------ */

    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error) {
          return h(
            'div',
            { className: 'bb-card' },
            h('div', { className: 'bb-error' }, `${this.props.label ?? ''} ${this.props.crashLabel ?? 'render failed'}`),
            h('pre', { className: 'bb-pre' }, String(this.state.error?.stack ?? this.state.error)),
          )
        }
        return this.props.children
      }
    }

    function BibaoPanel(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      // initialSnapshot / initialTab 只服务于离线渲染冒烟与设计预览，正常挂载时不传
      const [snap, setSnap] = useState(props.initialSnapshot ?? null)
      const [tab, setTab] = useState(props.initialTab ?? 'brain')
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)
      const [toast, setToast] = useState('')
      const alive = useRef(true)

      const refresh = useCallback(async () => {
        try {
          const payload = await request('/state')
          if (alive.current) {
            setSnap(payload)
            setError('')
          }
        } catch (err) {
          if (alive.current) setError(`${t('failedLoad')}：${err.message}`)
        }
      }, [t])

      useEffect(() => {
        alive.current = true
        if (props.surface === 'main') {
          mainMountedAt = Date.now()
          beacon('panel-mounted')
          const beat = setInterval(() => {
            mainMountedAt = Date.now()
          }, 1500)
          return () => {
            alive.current = false
            clearInterval(beat)
          }
        }
        return () => {
          alive.current = false
        }
      }, [props.surface])

      useEffect(() => {
        alive.current = true
        void refresh()
        const timer = setInterval(refresh, 3500)
        return () => {
          alive.current = false
          clearInterval(timer)
        }
      }, [refresh])

      const flash = (message) => {
        setToast(message)
        setTimeout(() => setToast(''), 2600)
      }

      const act = async (path, body) => {
        setBusy(true)
        try {
          await request(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
          await refresh()
          flash(
            path === '/tick' ? t('ticked') : path === '/sleep' ? t('slept') : path === '/reset' ? t('resetDone') : t('ok'),
          )
        } catch (err) {
          setError(err.message)
        } finally {
          setBusy(false)
        }
      }

      if (!snap) {
        return h(
          'div',
          { className: 'bb-panel' },
          h(
            'div',
            { className: 'bb-empty' },
            h('div', { className: 'bb-emptyMark' }, h(BibaoIcon, { size: 34 })),
            h('p', { className: 'bb-emptyTitle' }, error ? t('failedLoad') : t('waking')),
            error ? h('pre', { className: 'bb-pre' }, error) : null,
            h('p', { className: 'bb-muted' }, `API ${API} · ${window.location.origin}`),
            h(
              'button',
              { type: 'button', className: 'bb-btn', onClick: () => void refresh() },
              t('retry'),
            ),
          ),
        )
      }

      const tabs = [
        ['brain', t('tabBrain')],
        ['talk', t('tabTalk')],
        ['memory', t('tabMemory')],
        ['groups', t('tabGroups')],
        ['gate', t('tabGate')],
        ['settings', t('tabSettings')],
        ['owner', '主人'],
        ['usage', '用量'],
      ]

      return h(
        'div',
        { className: 'bb-panel' },
        h(
          Boundary,
          { label: t('crash'), crashLabel: t('crash') },
          h(
            'header',
            { className: 'bb-head' },
            h('div', { className: 'bb-mark' }, h(BibaoIcon, { size: 30 })),
            h(
              'div',
              { className: 'bb-heroText' },
              h('h1', { className: 'bb-title' }, snap.identity.name),
              h('p', { className: 'bb-sub' }, snap.identity.oneLine || t('subtitle')),
            ),
            h(
              'div',
              { className: 'bb-chips' },
              h(Chip, { children: t('phase1'), tone: 'on' }),
              h(Chip, { children: `${t('clock')} ${snap.clock.label}` }),
              h(Chip, {
                children: `${snap.neuro.moodLabel} · 皮质醇 ${pct(snap.neuro.hormones.find((item) => item.key === 'cortisol')?.value ?? 0)}`,
                tone: snap.workspace.hijacked ? 'bad' : '',
              }),
              h(Chip, {
                children: snap.llm.enabled ? t('llmOn') : t('llmOff'),
                tone: snap.llm.enabled ? 'good' : '',
              }),
            ),
          ),
          error ? h('div', { className: 'bb-error' }, error) : null,
          h(
            'nav',
            { className: 'bb-tabs', role: 'tablist' },
            tabs.map(([key, label]) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  role: 'tab',
                  'aria-selected': tab === key,
                  className: `bb-tab${tab === key ? ' is-active' : ''}`,
                  onClick: () => setTab(key),
                },
                label,
              ),
            ),
          ),
          h(
            Boundary,
            { key: tab, label: t('crash'), crashLabel: t('crash') },
            tab === 'brain' ? h(BrainTab, { snap, t, act, busy }) : null,
            tab === 'talk' ? h(TalkTab, { snap, t }) : null,
            tab === 'memory' ? h(MemoryTab, { snap, t, refresh }) : null,
            tab === 'groups' ? h(GroupsTab, { snap, t, onGoGate: () => setTab('gate') }) : null,
            tab === 'gate' ? h(GateTab, { snap, t, onRefresh: refresh }) : null,
            tab === 'settings' ? h(SettingsTab, { snap, t, act, busy }) : null,
            tab === 'owner' ? h(OwnerPanel, { snap }) : null,
            tab === 'usage' ? h(UsagePanel, { t }) : null,
          ),
          toast ? h('div', { className: 'bb-toast', role: 'status' }, toast) : null,
        ),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 设置页（class 组件，刻意不用 hooks：DSH 里 React 是双副本）             */
    /* ------------------------------------------------------------------ */

    const BIO_IMPACT_KEYS = ['self_worth', 'world_trust', 'attachment_anxiety', 'conflict_avoidance', 'autonomy_need', 'fairness']

    function Field({ label, children }) {
      return h('label', { className: 'bb-field' }, h('span', {}, label), children)
    }

    class BibaoSettingsPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = {
          snap: null,
          error: '',
          note: '',
          section: 'model',
          loading: true,
          bio: null,
          bioDirty: false,
          form: {
            baseURL: '',
            model: '',
            apiKey: '',
            profiles: {},
            httpBase: '',
            configDir: '',
            httpToken: '',
            wsUrl: '',
            wsToken: '',
            allowGroups: '',
            allowPrivate: false,
            sendEnabled: false,
            tuning: { memoryStrength: 1, talkativeness: 1 },
          },
          personaSeed: { name: '', ageNow: 22, brief: '' },
          personaDraft: null,
          personaDraftId: '',
          personaBusy: false,
          personaNote: '',
        }
        this.load = this.load.bind(this)
        this.loadBio = this.loadBio.bind(this)
        this.save = this.save.bind(this)
        this.set = this.set.bind(this)
        this.setProfile = this.setProfile.bind(this)
        this.syncForm = this.syncForm.bind(this)
        this.updateEvent = this.updateEvent.bind(this)
        this.saveBio = this.saveBio.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.load()
        this.timer = setInterval(this.load, 6000)
      }

      componentWillUnmount() {
        this.alive = false
        clearInterval(this.timer)
      }

      syncForm(snap) {
        const cfg = snap.llmConfig ?? {}
        const snow = snap.snow ?? {}
        const profiles = {}
        for (const item of cfg.profiles ?? []) {
          profiles[item.name] = {
            enabled: item.enabled !== false,
            baseURL: item.baseURL ?? '',
            model: item.model ?? '',
            apiKey: '',
          }
        }
        this.setState((prev) => ({
          form: {
            ...prev.form,
            baseURL: cfg.baseURL ?? '',
            model: cfg.model ?? '',
            profiles,
            httpBase: snow.httpBase || prev.form.httpBase,
            configDir: snow.configDir || prev.form.configDir || '',
            wsUrl: snow.wsUrl || prev.form.wsUrl,
            allowGroups: (snow.allowGroups ?? []).join(','),
            allowPrivate: Boolean(snow.allowPrivate),
            sendEnabled: Boolean(snow.sendEnabled),
            recallEnabled: Boolean(snow.recallEnabled),
            stickers: snow.stickers !== false,
            pokeReact: snow.pokeReact !== false,
            pokeReply: snow.pokeReply !== false,
            pokeBack: snow.pokeBack === true,
            outreachEnabled: snap.outreach?.enabled === true,
            tuning: { ...(snap.tuning ?? { memoryStrength: 1, talkativeness: 1 }) },
          },
        }))
      }

      async load() {
        try {
          const snap = await request('/state')
          if (!this.alive) return
          const first = !this.state.snap
          this.setState({ snap, error: '', loading: false })
          if (first) this.syncForm(snap)
        } catch (error) {
          if (this.alive) this.setState({ error: `读取失败：${error.message}`, loading: false })
        }
      }

      async loadBio() {
        try {
          const bio = await request('/biography')
          if (this.alive) this.setState({ bio, bioDirty: false })
        } catch (error) {
          if (this.alive) this.setState({ error: `读取传记失败：${error.message}` })
        }
      }

      set(patch) {
        this.setState((prev) => ({ form: { ...prev.form, ...patch } }))
      }

      setProfile(name, patch) {
        this.setState((prev) => ({
          form: {
            ...prev.form,
            profiles: { ...prev.form.profiles, [name]: { ...(prev.form.profiles[name] ?? {}), ...patch } },
          },
        }))
      }

      async save() {
        const { form } = this.state
        this.setState({ saving: '保存中…', note: '' })
        const llm = {
          baseURL: form.baseURL,
          model: form.model,
          profiles: {},
        }
        if (form.apiKey) llm.apiKey = form.apiKey
        for (const meta of LOGIC_META) {
          const row = form.profiles[meta.name] ?? {}
          llm.profiles[meta.name] = {
            enabled: row.enabled !== false,
            baseURL: row.baseURL ?? '',
            model: row.model ?? '',
          }
          if (row.apiKey) llm.profiles[meta.name].apiKey = row.apiKey
        }
        const snowluma = {
          sendEnabled: form.sendEnabled,
          allowPrivate: form.allowPrivate,
          allowGroups: form.allowGroups.split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean),
          pokeReact: form.pokeReact !== false,
          pokeReply: form.pokeReply !== false,
          pokeBack: form.pokeBack === true,
          recallEnabled: form.recallEnabled === true,
          stickers: form.stickers !== false,
          httpBase: form.httpBase,
          configDir: form.configDir,
          wsUrl: form.wsUrl,
        }
        if (form.httpToken) snowluma.httpToken = form.httpToken
        if (form.wsToken) snowluma.wsToken = form.wsToken
        try {
          const data = await request('/settings', {
            method: 'POST',
            body: JSON.stringify({
              llm,
              snowluma,
              tuning: form.tuning,
              outreach: { enabled: form.outreachEnabled === true },
            }),
          })
          this.setState({ snap: data.snapshot, saving: '', note: '已保存', apiKey: '' })
          this.syncForm(data.snapshot)
          setTimeout(() => this.alive && this.setState({ note: '' }), 2400)
        } catch (error) {
          this.setState({ saving: '', error: `保存失败：${error.message}` })
        }
      }

      updateEvent(index, patch) {
        this.setState((prev) => {
          const events = prev.bio.events.map((event, i) => (i === index ? { ...event, ...patch } : event))
          return { bio: { ...prev.bio, events }, bioDirty: true }
        })
      }

      async saveBio() {
        const { bio } = this.state
        if (!bio) return
        this.setState({ note: '重建中…' })
        try {
          const data = await request('/biography', {
            method: 'POST',
            body: JSON.stringify({
              name: bio.name,
              fullName: bio.fullName,
              ageNow: bio.ageNow,
              oneLine: bio.oneLine,
              coreWound: bio.coreWound,
              copingStyle: bio.copingStyle,
              events: bio.events,
              relations: bio.relations,
            }),
          })
          this.setState({ snap: data.snapshot, bioDirty: false, note: '已按新的人生重建' })
          setTimeout(() => this.alive && this.setState({ note: '' }), 2600)
        } catch (error) {
          this.setState({ note: '' , error: `保存传记失败：${error.message}` })
        }
      }

      render() {
        const { snap, error, note, section, form, bio, loading, saving } = this.state
        const t = typeof this.props.t === 'function' ? this.props.t : (key) => key
        const tabs = [
          ['model', '模型与 Key'],
          ['snow', 'snowluma'],
          ['bio', '过去的经历'],
        ]
        const snow = snap?.snow ?? {}
        return h(
          'div',
          { className: 'bb-settings' },
          h(
            'header',
            { className: 'bb-setHead' },
            h('div', { className: 'bb-mark' }, h(BibaoIcon, { size: 26 })),
            h(
              'div',
              { className: 'bb-heroText' },
              h('h1', { className: 'bb-title' }, '比宝'),
              h('p', { className: 'bb-sub' }, snap ? snap.identity.oneLine : loading ? '正在唤醒…' : '未连接'),
            ),
            h(
              'div',
              { className: 'bb-chips' },
              snap ? h(Chip, { children: `${snap.identity.age} 岁 · ${snap.clock.label}` }) : null,
              snow.connected
                ? h(Chip, { children: `QQ 在线 · ${snow.selfName || snow.selfId}`, tone: 'good' })
                : h(Chip, { children: 'QQ 离线', tone: 'bad' }),
              snow.sendEnabled ? h(Chip, { children: '允许发送', tone: 'warn' }) : h(Chip, { children: '只读' }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'bb-btn bb-btn--tiny',
                  onClick: () => {
                    const url = snap?.console?.url
                    if (url) window.open(url, '_blank', 'noopener')
                  },
                },
                '打开控制台',
              ),
            ),
          ),
          h(
            'nav',
            { className: 'bb-setTabs' },
            tabs.map(([key, label]) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  className: `bb-tab${section === key ? ' is-active' : ''}`,
                  onClick: () => {
                    this.setState({ section: key })
                    if (key === 'bio' && !this.state.bio) this.loadBio()
                  },
                },
                label,
              ),
            ),
          ),
          error ? h('div', { className: 'bb-error' }, error) : null,
          note ? h('div', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,

          section === 'model'
            ? h(
                'section',
                { className: 'bb-card' },
                h('div', { className: 'bb-cardTitle' }, '默认模型'),
                h(Field, { label: 'baseURL / 完整 URL' }, h('input', { className: 'bb-input', value: form.baseURL, placeholder: 'https://…/v2/chat/completions', onChange: (e) => this.set({ baseURL: e.target.value }) })),
                h(Field, { label: 'model' }, h('input', { className: 'bb-input', value: form.model, placeholder: 'spark-x2.6 / deepseek-chat', onChange: (e) => this.set({ model: e.target.value }) })),
                h(Field, { label: 'apiKey' }, h('input', { className: 'bb-input', type: 'password', value: form.apiKey, placeholder: snap?.llmConfig?.hasKey ? `${snap.llmConfig.keyMask}（留空不变）` : '留空 = 用 DSH 默认模型', onChange: (e) => this.set({ apiKey: e.target.value }) })),
                h('div', { className: 'bb-muted' }, '每个逻辑可以各用一套；留空就继承上面的默认'),
                LOGIC_META.map((meta) => {
                  const row = form.profiles[meta.name] ?? {}
                  const status = (snap?.llmConfig?.profiles ?? []).find((item) => item.name === meta.name) ?? {}
                  return h(
                    'div',
                    { key: meta.name, className: 'bb-logicRow' },
                    h('div', { className: 'bb-inline' },
                      h('strong', { className: 'bb-logicName' }, meta.label),
                      h(Chip, { children: status.active ? status.source : 'local', tone: status.active ? 'good' : '' }),
                      h('label', { className: 'bb-check' },
                        h('input', { type: 'checkbox', checked: row.enabled !== false, onChange: (e) => this.setProfile(meta.name, { enabled: e.target.checked }) }),
                        '独立配置',
                      ),
                    ),
                    h('div', { className: 'bb-muted' }, meta.hint),
                    row.enabled !== false
                      ? h('div', { className: 'bb-logicGrid' },
                          h('input', { className: 'bb-input', value: row.baseURL ?? '', placeholder: '继承 baseURL', onChange: (e) => this.setProfile(meta.name, { baseURL: e.target.value }) }),
                          h('input', { className: 'bb-input', value: row.model ?? '', placeholder: '继承 model', onChange: (e) => this.setProfile(meta.name, { model: e.target.value }) }),
                          h('input', { className: 'bb-input', type: 'password', value: row.apiKey ?? '', placeholder: status.hasKey ? `${status.keyMask}（留空不变）` : '继承 apiKey', onChange: (e) => this.setProfile(meta.name, { apiKey: e.target.value }) }),
                        )
                      : null,
                  )
                }),
                h('button', { type: 'button', className: 'bb-btn primary', disabled: Boolean(saving), onClick: this.save }, '保存'),
              )
            : null,

          section === 'snow'
            ? h(
                'section',
                { className: 'bb-card' },
                h('div', { className: 'bb-cardTitle' }, 'snowluma OneBot 连接'),
                h(Field, { label: 'snowluma 目录' }, h('input', { className: 'bb-input', value: form.configDir, placeholder: '留空 = 自动探测；也可填安装根目录/config', onChange: (e) => this.set({ configDir: e.target.value }) })),
            h(Field, { label: 'HTTP' }, h('input', { className: 'bb-input', value: form.httpBase, placeholder: 'http://127.0.0.1:3000', onChange: (e) => this.set({ httpBase: e.target.value }) })),
                h(Field, { label: 'HTTP token' }, h('input', { className: 'bb-input', type: 'password', value: form.httpToken, placeholder: snow.hasHttpToken ? '已有 token（留空不变）' : 'HTTP accessToken', onChange: (e) => this.set({ httpToken: e.target.value }) })),
                h(Field, { label: 'WS' }, h('input', { className: 'bb-input', value: form.wsUrl, placeholder: 'ws://127.0.0.1:3001/', onChange: (e) => this.set({ wsUrl: e.target.value }) })),
                h(Field, { label: 'WS token' }, h('input', { className: 'bb-input', type: 'password', value: form.wsToken, placeholder: snow.hasWsToken ? '已有 token（留空不变）' : 'WS accessToken', onChange: (e) => this.set({ wsToken: e.target.value }) })),
                h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.recallEnabled === true, onChange: (event) => this.setField({ recallEnabled: event.target.checked }) }), '允许冲动撤回（她偶尔会撤回刚发的那句）'),
            h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeReact !== false, onChange: (event) => this.setField({ pokeReact: event.target.checked }) }), '被戳一戳时会有感觉（触觉通道）'),
            h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeReply !== false, onChange: (event) => this.setField({ pokeReply: event.target.checked }) }), '被戳后用表情包回应（仅焦点群；和“戳回去”二选一）'),
            h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.outreachEnabled === true, onChange: (event) => this.setField({ outreachEnabled: event.target.checked }) }), '允许她偶尔主动私聊你（默认关，每天最多一条）'),
            h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeBack === true, onChange: (event) => this.setField({ pokeBack: event.target.checked }) }), '被戳后戳回去一下（仅焦点群；只戳一下，20 秒内不重复）'),
            h(Field, { label: '固定白名单群' }, h('input', { className: 'bb-input', value: form.allowGroups, placeholder: '123456789,987654321', onChange: (e) => this.set({ allowGroups: e.target.value }) })),
                h('div', { className: 'bb-inline bb-inline--wrap' },
                  h('label', { className: 'bb-check' },
                    h('input', { type: 'checkbox', checked: form.sendEnabled, onChange: (e) => this.set({ sendEnabled: e.target.checked }) }),
                    '允许真的发到 QQ',
                  ),
                  h('label', { className: 'bb-check' },
                    h('input', { type: 'checkbox', checked: form.allowPrivate, onChange: (e) => this.set({ allowPrivate: e.target.checked }) }),
                    '允许私聊',
                  ),
                ),
                h('div', { className: 'bb-muted' }, snow.reason || '白名单为空 = 谁都不理'),
                h('button', { type: 'button', className: 'bb-btn primary', disabled: Boolean(saving), onClick: this.save }, '保存并重连'),
              )
            : null,

          section === 'bio'
            ? h(
                'section',
                { className: 'bb-card' },
                h('div', { className: 'bb-cardTitle' }, '过去的经历'),
                h('div', { className: 'bb-muted' }, '改完保存会按新的人生重新出生（当前情绪与近期记忆会重置）'),
                !bio
                  ? h('button', { type: 'button', className: 'bb-btn', onClick: this.loadBio }, '载入传记')
                  : h(
                      'div',
                      { className: 'bb-bio' },
                      h(Field, { label: '名字' }, h('input', { className: 'bb-input', value: bio.name ?? '', onChange: (e) => this.setState({ bio: { ...bio, name: e.target.value }, bioDirty: true }) })),
                      h(Field, { label: '一句话' }, h('input', { className: 'bb-input', value: bio.oneLine ?? '', onChange: (e) => this.setState({ bio: { ...bio, oneLine: e.target.value }, bioDirty: true }) })),
                      h(Field, { label: '核心创伤' }, h('input', { className: 'bb-input', value: bio.coreWound ?? '', onChange: (e) => this.setState({ bio: { ...bio, coreWound: e.target.value }, bioDirty: true }) })),
                      (bio.events ?? []).map((event, index) =>
                        h(
                          'div',
                          { key: index, className: 'bb-bioRow' },
                          h('div', { className: 'bb-inline' },
                            h('input', { className: 'bb-input bb-bioAge', type: 'number', step: '0.1', value: event.age, onChange: (e) => this.updateEvent(index, { age: Number(e.target.value) }) }),
                            h('input', { className: 'bb-input', value: event.title ?? '', placeholder: '标题', onChange: (e) => this.updateEvent(index, { title: e.target.value }) }),
                            h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.setState({ bio: { ...bio, events: bio.events.filter((_, i) => i !== index) }, bioDirty: true }) }, '删'),
                          ),
                          h('textarea', { className: 'bb-textarea', rows: 2, value: event.narrative ?? '', onChange: (e) => this.updateEvent(index, { narrative: e.target.value }) }),
                          h('div', { className: 'bb-inline bb-inline--wrap' },
                            h('span', { className: 'bb-muted' }, '效价'),
                            h('input', { className: 'bb-input bb-bioNum', type: 'number', step: '0.1', min: '-1', max: '1', value: event.valence, onChange: (e) => this.updateEvent(index, { valence: Number(e.target.value) }) }),
                            h('span', { className: 'bb-muted' }, '唤醒'),
                            h('input', { className: 'bb-input bb-bioNum', type: 'number', step: '0.1', min: '0', max: '1', value: event.arousal, onChange: (e) => this.updateEvent(index, { arousal: Number(e.target.value) }) }),
                            h('span', { className: 'bb-muted' }, '影响'),
                            BIO_IMPACT_KEYS.map((key) =>
                              h('input', {
                                key,
                                className: 'bb-input bb-bioNum',
                                type: 'number',
                                step: '0.01',
                                title: key,
                                value: event.impact?.[key] ?? 0,
                                onChange: (e) =>
                                  this.updateEvent(index, {
                                    impact: { ...(event.impact ?? {}), [key]: Number(e.target.value) },
                                  }),
                              }),
                            ),
                          ),
                        ),
                      ),
                      h('div', { className: 'bb-actions' },
                        h('button', {
                          type: 'button',
                          className: 'bb-btn',
                          onClick: () =>
                            this.setState({
                              bio: {
                                ...bio,
                                events: [
                                  ...(bio.events ?? []),
                                  { age: (bio.events?.at(-1)?.age ?? 0) + 1, title: '新的事件', narrative: '', valence: 0, arousal: 0.4, impact: {}, tags: [] },
                                ],
                              },
                              bioDirty: true,
                            }),
                        }, '加一个事件'),
                        h('button', { type: 'button', className: 'bb-btn primary', disabled: !this.state.bioDirty, onClick: this.saveBio }, '保存并重建'),
                      ),
                    ),
              )
            : null,
        )
      }
    }

    /**
     * 兜底抽屉：点侧边栏图标后，如果主面板 1.8 秒内没有任何心跳，
     * 就用悬浮层把同一套面板画出来——主面板正常时它什么都不做。
     */
    function BibaoOverlay(props) {
      const usePanelInfo = props.usePanelInfo
      const active =
        typeof usePanelInfo === 'function' ? usePanelInfo((info) => info.activePanelId === PANEL_ID) : false
      const [show, setShow] = useState(false)

      useEffect(() => {
        if (!active) {
          setShow(false)
          return undefined
        }
        const timer = setTimeout(() => {
          setShow(Date.now() - mainMountedAt > 2500)
        }, 1800)
        return () => clearTimeout(timer)
      }, [active])

      if (!active || !show) return null
      const t = typeof props.t === 'function' ? props.t : (key) => key
      return h(
        'div',
        { className: 'bb-drawer' },
        h(
          'div',
          { className: 'bb-drawerBar' },
          h('span', { className: 'bb-drawerTitle' }, h(BibaoIcon, { size: 16 }), t('nav')),
          h(
            'button',
            { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => props.close?.() },
            t('close'),
          ),
        ),
        h('div', { className: 'bb-drawerBody' }, h(BibaoPanel, { t, initialTab: 'brain', surface: 'drawer' })),
      )
    }

    /* ------------------------------------------------------------------ */
    /* 样式                                                                */
    /* ------------------------------------------------------------------ */

    /* ------------------------------------------------------------------ */
    /* 主面板（class 组件：DSH 里 hooks 不可用，只能用 setState）             */
    /* ------------------------------------------------------------------ */

    class BibaoMindPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = {
          snap: null,
          tab: 'brain',
          error: '',
          busy: false,
          toast: '',
          draft: '',
          messages: [],
          typing: false,
          showInner: true,
          asId: 'owner',
          memTier: 'all',
          memData: null,
          memError: '',
          memLoading: false,
          loadError: '',
          recall: null,
          group: null,
          groupDraft: '',
          groupId: 'g_class',
          groupSender: '100000002',
          groupAtMe: false,
          gate: null,
          gateBusy: false,
          bio: null,
          bioDirty: false,
          note: '',
          saving: '',
          form: null,
          // DSH 模型目录：直接列出已配好的来源与模型，省去手抄 provider/model
          catalog: null,
          catalogError: '',
          catalogLoading: false,
          pickProvider: '',
          pickModel: '',
          pickBusy: '',
          pickNote: '',
          // 供应商账本（像 cc-switch：先集中填好，各处只挑供应商）
          vendorForm: { id: '', name: '', baseURL: '', apiKey: '', models: '', makeDefault: false },
          vendorFormOpen: false,
          vendorBusy: '',
          vendorNote: '',
          // 供应商页：按来源缓存的模型列表与选中的模型
          supplierModels: {},
          supplierPick: {},
          supplierBusy: '',
          supplierNote: '',
          supplierQuery: '',
          supplierShowInactive: false,
          supplierTesting: '',
          supplierTestNote: {},
          visionTestBusy: false,
          visionTestNote: '',
          settingsDirty: false,
          assign: {},
        }
        this.timers = []
        this.followThread = true
        this.load = this.load.bind(this)
        this.act = this.act.bind(this)
        this.flash = this.flash.bind(this)
        this.renderBrain = this.renderBrain.bind(this)
        this.renderTalk = this.renderTalk.bind(this)
        this.renderMemory = this.renderMemory.bind(this)
        this.renderGroups = this.renderGroups.bind(this)
        this.renderGate = this.renderGate.bind(this)
        this.renderSettings = this.renderSettings.bind(this)
        this.sendTalk = this.sendTalk.bind(this)
        this.loadMemory = this.loadMemory.bind(this)
        this.loadGroups = this.loadGroups.bind(this)
        this.feedGroup = this.feedGroup.bind(this)
        this.setGroupLayer = this.setGroupLayer.bind(this)
        this.runGate = this.runGate.bind(this)
        this.loadBio = this.loadBio.bind(this)
        this.saveBio = this.saveBio.bind(this)
        this.saveSettings = this.saveSettings.bind(this)
        this.syncForm = this.syncForm.bind(this)
        this.setField = this.setField.bind(this)
        this.setProfile = this.setProfile.bind(this)
        this.loadCatalog = this.loadCatalog.bind(this)
        this.useDshModel = this.useDshModel.bind(this)
        this.saveVendor = this.saveVendor.bind(this)
        this.deleteVendor = this.deleteVendor.bind(this)
        this.useVendor = this.useVendor.bind(this)
        this.editVendor = this.editVendor.bind(this)
        this.renderSuppliers = this.renderSuppliers.bind(this)
        this.loadSupplierModels = this.loadSupplierModels.bind(this)
        this.assignSupplier = this.assignSupplier.bind(this)
        this.testSupplier = this.testSupplier.bind(this)
        this.testVisionQuick = this.testVisionQuick.bind(this)
        this.applyAllAssign = this.applyAllAssign.bind(this)
        this.preloadAssignedModels = this.preloadAssignedModels.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.load()
        void this.loadCatalog()
        this.timer = setInterval(() => {
          if (!this.stateRequest && !document.hidden) void this.load()
        }, 4000)
      }

      componentWillUnmount() {
        this.alive = false
        clearInterval(this.timer)
        clearTimeout(this.toastTimer)
        this.stateRequest?.abort()
        this.memoryRequest?.abort()
        for (const timer of this.timers) clearTimeout(timer)
      }

      componentDidUpdate(_props, previous) {
        if (this.thread && this.followThread && (previous.tab !== this.state.tab || previous.messages !== this.state.messages || previous.typing !== this.state.typing)) {
          this.thread.scrollTop = this.thread.scrollHeight
        }
      }

      t() {
        return typeof this.props.t === 'function' ? this.props.t : (key) => key
      }

      async load() {
        this.stateRequest?.abort()
        const controller = new AbortController()
        this.stateRequest = controller
        try {
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
          const snap = await request('/state', { signal })
          if (!this.alive || controller.signal.aborted) return
          if (!snap?.identity || !snap.clock || !Array.isArray(snap.neuro?.hormones) || !snap.workspace || !snap.memory) throw new Error('脑状态响应不完整')
          const first = !this.state.snap
          this.setState({ snap, loadError: '' })
          if (first) this.syncForm(snap)
          if (first && this.state.tab === 'groups') this.loadGroups()
        } catch (error) {
          if (this.alive && !controller.signal.aborted) this.setState({ loadError: error.message })
        } finally {
          if (this.stateRequest === controller) this.stateRequest = null
        }
      }

      async act(path, body) {
        this.setState({ busy: true, error: '' })
        try {
          await request(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
          if (!this.alive) return
          await this.load()
          if (this.alive) this.flash(path === '/tick' ? '生物钟已推进' : path === '/sleep' ? '睡眠归纳完成' : '完成')
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        } finally {
          if (this.alive) this.setState({ busy: false })
        }
      }

      flash(message) {
        clearTimeout(this.toastTimer)
        this.setState({ toast: message })
        this.toastTimer = setTimeout(() => this.alive && this.setState({ toast: '' }), 2400)
      }

      syncForm(snap) {
        const cfg = snap.llmConfig ?? {}
        const snow = snap.snow ?? {}
        const profiles = {}
        for (const item of cfg.profiles ?? []) {
          profiles[item.name] = {
            enabled: item.enabled !== false,
            baseURL: item.baseURL ?? '',
            model: item.model ?? '',
            provider: item.provider ?? '',
            vendor: item.vendor ?? '',
            dsh: item.dsh === true,
            apiKey: '',
          }
        }
        this.setState({
          settingsDirty: false,
          form: {
            baseURL: cfg.baseURL ?? '',
            model: cfg.model ?? '',
            apiKey: '',
            profiles,
            httpBase: snow.savedHttpBase ?? '',
            configDir: snow.configDir || '',
            httpToken: '',
            wsUrl: snow.savedWsUrl ?? '',
            wsToken: '',
            allowGroups: (snow.allowGroups ?? []).join(','),
            allowPrivate: Boolean(snow.allowPrivate),
            sendEnabled: Boolean(snow.sendEnabled),
            recallEnabled: Boolean(snow.recallEnabled),
            stickers: snow.stickers !== false,
            pokeReact: snow.pokeReact !== false,
            pokeReply: snow.pokeReply !== false,
            pokeBack: snow.pokeBack === true,
            outreachEnabled: Boolean(snap.outreach?.enabled),
            tuning: {
              memoryStrength: Number(snap.tuning?.memoryStrength ?? 1),
              talkativeness: Number(snap.tuning?.talkativeness ?? 1),
            },
          },
        })
      }

      setField(patch, dirty = true) {
        this.setState((prev) => ({
          settingsDirty: dirty ? true : prev.settingsDirty,
          note: dirty ? '' : prev.note,
          form: { ...prev.form, ...patch },
        }))
      }

      setProfile(name, patch) {
        this.setState((prev) => ({
          form: {
            ...prev.form,
            profiles: { ...prev.form.profiles, [name]: { ...(prev.form.profiles[name] ?? {}), ...patch } },
          },
        }))
      }

      async loadCatalog() {
        if (this.state.catalogLoading) return
        this.setState({ catalogLoading: true })
        try {
          const data = await request('/llm/catalog')
          if (!this.alive) return
          const active = data.active ?? {}
          const providers = data.providers ?? []
          const current = providers.find((row) => row.provider === active.provider)
          const provider = this.state.pickProvider || (current ? current.provider : (providers[0]?.provider ?? ''))
          this.setState({ catalog: data, catalogError: '', catalogLoading: false, pickProvider: provider })
        } catch (error) {
          if (this.alive) this.setState({ catalogError: `读取 DSH 模型目录失败：${error.message}`, catalogLoading: false })
        }
      }

      /** 拉取某个来源的模型列表；prefer 用来保持已选模型不被覆盖。 */
      async loadModelsFor(provider, prefer = '') {
        if (!provider) return
        try {
          const data = await request(`/llm/catalog?provider=${encodeURIComponent(provider)}`)
          if (!this.alive) return
          const models = data.models ?? []
          const modelsByProvider = { ...(this.state.catalog?.modelsByProvider ?? {}), [provider]: models }
          const wanted = prefer || this.state.pickModel
          const keep = models.some((row) => row.id === wanted) ? wanted : (models[0]?.id ?? '')
          this.setState({ catalog: { ...(this.state.catalog ?? {}), modelsByProvider }, pickModel: keep })
        } catch (error) {
          if (this.alive) this.setState({ catalogError: `读取该来源的模型失败：${error.message}` })
        }
      }

      /** 把选中的 DSH 模型一次性用起来；scope=all 时铺给全部认知逻辑。 */
      async useDshModel(scope) {
        const provider = this.state.pickProvider
        const model = this.state.pickModel
        if (!provider || !model) {
          this.setState({ pickNote: '先选来源和模型' })
          return
        }
        this.setState({ pickBusy: scope, pickNote: '' })
        try {
          const data = await request('/llm/use-dsh', {
            method: 'POST',
            body: JSON.stringify({ provider, model, scope }),
          })
          if (!this.alive) return
          this.setState({
            snap: data.snapshot,
            pickBusy: '',
            pickNote: scope === 'all' ? '已套用到全部认知逻辑' : '已设为默认模型',
          })
          this.syncForm(data.snapshot)
        } catch (error) {
          if (this.alive) this.setState({ pickBusy: '', pickNote: `应用失败：${error.message}` })
        }
      }

      /* ---- 供应商账本 -------------------------------------------------- */

      editVendor(row) {
        this.setState({
          vendorNote: '',
          vendorFormOpen: Boolean(row),
          vendorForm: {
            id: row?.id ?? '',
            name: row?.name ?? '',
            baseURL: row?.baseURL ?? '',
            apiKey: '',
            models: (row?.models ?? []).join(', '),
            makeDefault: (row?.id ?? '') === (this.state.snap?.llmConfig?.vendor ?? ''),
          },
        })
      }

      async saveVendor() {
        const form = this.state.vendorForm
        if (!form.name.trim()) {
          this.setState({ vendorNote: '先填个名字' })
          return
        }
        if (!form.baseURL.trim()) {
          this.setState({ vendorNote: '先填 baseURL（以 http:// 或 https:// 开头）' })
          return
        }
        this.setState({ vendorBusy: 'save', vendorNote: '' })
        try {
          const data = await request('/vendors', {
            method: 'POST',
            body: JSON.stringify({
              id: form.id || undefined,
              name: form.name.trim(),
              baseURL: form.baseURL.trim(),
              apiKey: form.apiKey,
              models: form.models,
              makeDefault: form.makeDefault === true,
            }),
          })
          if (!this.alive) return
          const savedId = data.vendor?.id || ''
          const needFetch = savedId && !(data.vendor?.models?.length)
          this.setState({
            snap: data.snapshot,
            vendorBusy: '',
            vendorFormOpen: false,
            vendorNote: needFetch ? '已保存，正在自动拉取模型…' : form.makeDefault ? '已保存并设为默认供应商' : '已保存',
            vendorForm: { id: '', name: '', baseURL: '', apiKey: '', models: '', makeDefault: false },
          })
          if (needFetch) void this.loadSupplierModels('custom', savedId)
        } catch (error) {
          if (this.alive) this.setState({ vendorBusy: '', vendorNote: `保存失败：${error.message}` })
        }
      }

      async deleteVendor(id) {
        this.setState({ vendorBusy: id, vendorNote: '' })
        try {
          const data = await request('/vendors', { method: 'DELETE', body: JSON.stringify({ id }) })
          if (!this.alive) return
          this.setState((prev) => {
            const nextAssign = {}
            for (const [scope, pick] of Object.entries(prev.assign ?? {})) {
              if (!(pick?.source === 'custom' && pick?.id === id)) nextAssign[scope] = pick
            }
            return {
              snap: data.snapshot,
              assign: nextAssign,
              vendorBusy: '',
              vendorFormOpen: false,
              vendorNote: '已删除',
              vendorForm: { id: '', name: '', baseURL: '', apiKey: '', models: '', makeDefault: false },
            }
          })
        } catch (error) {
          if (this.alive) this.setState({ vendorBusy: '', vendorNote: `删除失败：${error.message}` })
        }
      }

      async useVendor(id, scope) {
        this.setState({ vendorBusy: `${id}:${scope}`, vendorNote: '' })
        try {
          const data = await request('/llm/use-vendor', { method: 'POST', body: JSON.stringify({ vendor: id, scope }) })
          if (!this.alive) return
          this.setState({
            snap: data.snapshot,
            vendorBusy: '',
            vendorNote: scope === 'all' ? '已套用到全部认知逻辑' : '已设为默认供应商',
            assign: {},
          })
          this.syncForm(data.snapshot)
        } catch (error) {
          if (this.alive) this.setState({ vendorBusy: '', vendorNote: `应用失败：${error.message}` })
        }
      }

      /* ---- 供应商页 ---------------------------------------------------- */

      preloadAssignedModels(snap = this.state.snap, { force = false } = {}) {
        if (!snap) return
        const ids = new Set()
        if (snap.llmConfig?.provider) ids.add(snap.llmConfig.provider)
        if (snap.vision?.provider) ids.add(snap.vision.provider)
        for (const row of snap.llmConfig?.profiles ?? []) {
          if (row.dsh && row.provider) ids.add(row.provider)
        }
        for (const id of ids) {
          if (force) void this.loadSupplierModels('dsh', id)
          else void this.ensureModels('dsh', id)
        }
      }

      async loadSupplierModels(source, id) {
        const key = `${source}:${id}`
        this.setState((prev) => ({ supplierModels: { ...prev.supplierModels, [key]: { loading: true, models: [], note: '' } } }))
        try {
          const data = await request('/suppliers/models', { method: 'POST', body: JSON.stringify({ source, id }) })
          if (!this.alive) return
          const ids = (data.models ?? [])
            .map((m) => (typeof m === 'string' ? m : (m?.id ?? '')))
            .filter((v) => typeof v === 'string' && v.trim())
          const firstId = ids[0] ?? ''
          this.setState((prev) => {
            const currentModel = source === 'dsh' && prev.snap?.llmConfig?.provider === id
              ? (prev.snap?.llmConfig?.dshModel || '')
              : source === 'custom' && prev.snap?.llmConfig?.vendor === id
                ? (prev.snap?.llmConfig?.model || '')
                : ''
            const preferred = prev.supplierPick?.[key] || (currentModel && ids.includes(currentModel) ? currentModel : firstId)
            return {
              supplierModels: { ...prev.supplierModels, [key]: { loading: false, models: data.models ?? [], note: data.note ?? '' } },
              supplierPick: { ...prev.supplierPick, [key]: preferred },
              snap: data.vendors ? { ...prev.snap, llmConfig: { ...(prev.snap?.llmConfig ?? {}), vendors: data.vendors } } : prev.snap,
            }
          })
        } catch (error) {
          if (this.alive) {
            this.setState((prev) => ({
              supplierModels: { ...prev.supplierModels, [key]: { loading: false, models: [], note: `获取失败：${error.message}` } },
            }))
          }
        }
      }

      async testSupplier(source, id) {
        const key = `${source}:${id}`
        this.setState({ supplierTesting: key })
        try {
          const data = await request('/suppliers/test', { method: 'POST', body: JSON.stringify({ source, id }) })
          if (!this.alive) return
          this.setState((prev) => ({
            supplierTesting: '',
            supplierTestNote: { ...prev.supplierTestNote, [key]: { ok: true, text: data.note || `连通（${data.latencyMs ?? 0}ms）` } },
          }))
        } catch (error) {
          if (this.alive) {
            this.setState((prev) => ({
              supplierTesting: '',
              supplierTestNote: { ...prev.supplierTestNote, [key]: { ok: false, text: error.message } },
            }))
          }
        }
      }

      async testVisionQuick() {
        this.setState({ visionTestBusy: true, visionTestNote: '' })
        try {
          const data = await request('/vision/test', { method: 'POST', body: '{}' })
          if (!this.alive) return
          this.setState({ visionTestBusy: false, visionTestNote: `看图正常：${String(data.text ?? '').slice(0, 40)}` })
        } catch (error) {
          if (this.alive) this.setState({ visionTestBusy: false, visionTestNote: `看图失败：${error.message}` })
        }
      }

      async assignSupplier(source, id, scope, explicitModel = '') {
        const key = `${source}:${id}`
        const models = this.modelsOf(source, id)
        const snap = this.state.snap
        const currentDefaultModel =
          source === 'custom' && snap?.llmConfig?.vendor === id
            ? (snap.llmConfig?.model || '')
            : source === 'dsh' && snap?.llmConfig?.provider === id
              ? (snap.llmConfig?.dshModel || '')
              : ''
        const model = explicitModel || this.state.supplierPick?.[key] || currentDefaultModel || models[0] || ''
        if (source === 'custom' && !model) {
          this.setState({ supplierNote: '应用失败：这个自定义供应商还没有模型，请先「获取/刷新模型」或在编辑里填写' })
          return
        }
        this.setState({ supplierBusy: `${key}:${scope}`, supplierNote: '' })
        try {
          const data = await request('/suppliers/assign', { method: 'POST', body: JSON.stringify({ source, id, model, scope }) })
          if (!this.alive) return
          this.setState({
            snap: data.snapshot,
            supplierBusy: '',
            assign: {},
            supplierNote: scope === 'all' ? '已套用到全部认知逻辑' : scope === 'vision' ? '已设为视觉模型' : '已设为默认',
          })
        } catch (error) {
          if (this.alive) this.setState({ supplierBusy: '', supplierNote: `应用失败：${error.message}` })
        }
      }

      /* 按逻辑分配：每行选来源 + 模型，点应用单独生效 */
      assignOf(scope, snap) {
        const saved = this.state.assign?.[scope]
        if (saved) return saved
        const profiles = snap.llmConfig?.profiles ?? []
        const vendors = snap.llmConfig?.vendors ?? []
        if (scope === 'default') {
          const vendor = snap.llmConfig?.vendor
          const provider = snap.llmConfig?.provider
          const vRow = vendor ? vendors.find((row) => row.id === vendor) : null
          return {
            source: vendor ? 'custom' : provider ? 'dsh' : '',
            id: vendor || provider || '',
            model: vendor ? (snap.llmConfig?.model || vRow?.models?.[0] || '') : (snap.llmConfig?.dshModel || ''),
          }
        }
        if (scope === 'vision') {
          const v = snap.vision ?? {}
          return {
            source: v.vendor ? 'custom' : v.provider ? 'dsh' : '',
            id: v.vendor || v.provider || '',
            model: v.effectiveModel || v.model || '',
          }
        }
        const row = profiles.find((item) => item.name === scope) ?? {}
        if (row.dsh && row.provider) return { source: 'dsh', id: row.provider, model: row.model || row.resolvedModel || '' }
        if (row.vendor) return { source: 'custom', id: row.vendor, model: row.model || row.resolvedModel || '' }
        return { source: '', id: '', model: '' }
      }

      currentAssignedLabel(scope, snap) {
        const vendors = snap.llmConfig?.vendors ?? []
        const vendorName = (id) => vendors.find((row) => row.id === id)?.name ?? id
        const dshName = (id) => (this.state.catalog?.providers ?? []).find((row) => row.provider === id)?.displayName || id
        if (scope === 'default') {
          if (snap.llmConfig?.vendor) return `${vendorName(snap.llmConfig.vendor)} · ${snap.llmConfig.model || vendors.find((v) => v.id === snap.llmConfig.vendor)?.models?.[0] || '默认'}`
          if (snap.llmConfig?.provider) return `${dshName(snap.llmConfig.provider)} · ${snap.llmConfig.dshModel || '默认'}`
          return '未设置（走本地布洛卡）'
        }
        if (scope === 'vision') {
          const v = snap.vision ?? {}
          if (v.vendor) return `${vendorName(v.vendor)} · ${v.effectiveModel || v.model || '默认'}`
          if (v.provider) return `${dshName(v.provider)} · ${v.effectiveModel || v.model || '默认'}`
          return v.effectiveModel ? `直连 · ${v.effectiveModel}` : '未配置'
        }
        const row = (snap.llmConfig?.profiles ?? []).find((item) => item.name === scope) ?? {}
        if (row.dsh && row.provider) return `${dshName(row.provider)} · ${row.model || row.resolvedModel}`
        if (row.vendor) return `${vendorName(row.vendor)} · ${row.model || row.resolvedModel}`
        return row.resolvedModel ? `继承默认（${row.resolvedModel}）` : '继承默认'
      }

      setAssign(scope, patch) {
        this.setState((prev) => {
          const snap = prev.snap
          const base = prev.assign?.[scope] ?? this.assignOf(scope, snap)
          return { assign: { ...(prev.assign ?? {}), [scope]: { ...base, ...patch } } }
        })
      }

      modelsOf(source, id) {
        if (!source || !id) return []
        let raw = []
        if (source === 'custom') {
          const vendor = (this.state.snap?.llmConfig?.vendors ?? []).find((row) => row.id === id)
          raw = vendor?.models ?? []
        } else {
          raw = this.state.supplierModels?.['dsh:' + id]?.models ?? []
        }
        // 归一化成字符串：DSH 返回 {id,name} 对象，直接塞进 <option> 会整页崩
        return Array.from(
          new Set(
            raw
              .map((row) => (typeof row === 'string' ? row : (row?.id ?? '')))
              .filter((value) => typeof value === 'string' && value.trim()),
          ),
        )
      }

      async ensureModels(source, id) {
        if (!source || !id) return
        if (source === 'custom') return
        const key = 'dsh:' + id
        if (this.state.supplierModels?.[key]) return
        await this.loadSupplierModels('dsh', id)
      }

      async applyAssign(scope, { silent = false } = {}) {
        const pick = this.assignOf(scope, this.state.snap)
        const clearing = !pick.source || !pick.id
        if (clearing && scope === 'default') {
          const msg = '应用失败：默认来源不能为空，请先选一个来源'
          if (!silent) this.setState({ supplierNote: msg })
          return { ok: false, error: msg }
        }
        let model = ''
        if (!clearing) {
          model = pick.model || (this.modelsOf(pick.source, pick.id)[0] ?? '')
          if (!model && pick.source === 'custom') {
            const msg = '应用失败：这个自定义供应商还没有模型，请先「获取/刷新模型」或在编辑里填写'
            if (!silent) this.setState({ supplierNote: msg })
            return { ok: false, error: msg }
          }
        }
        this.setState({ supplierBusy: scope, ...(silent ? {} : { supplierNote: '' }) })
        try {
          const data = await request('/suppliers/assign', {
            method: 'POST',
            body: JSON.stringify(clearing ? { clear: true, source: '', id: '', model: '', scope } : { source: pick.source, id: pick.id, model, scope }),
          })
          if (!this.alive) return { ok: false, error: 'unmounted' }
          const label = scope === 'default' ? '默认' : scope === 'vision' ? '视觉' : (LOGIC_META.find((m) => m.name === scope)?.label ?? scope)
          this.setState((prev) => {
            const nextAssign = { ...(prev.assign ?? {}) }
            delete nextAssign[scope]
            return {
              snap: data.snapshot,
              assign: nextAssign,
              supplierBusy: '',
              ...(silent ? {} : { supplierNote: clearing ? `${label}已恢复${scope === 'vision' ? '未配置' : '继承默认'}` : `已应用到 ${label}` }),
            }
          })
          return { ok: true, label }
        } catch (error) {
          const msg = '应用失败：' + error.message
          if (this.alive) this.setState({ supplierBusy: '', ...(silent ? {} : { supplierNote: msg }) })
          return { ok: false, error: msg }
        }
      }

      async applyAllAssign() {
        const scopes = Object.keys(this.state.assign ?? {})
        if (!scopes.length) return
        let okCount = 0
        const errors = []
        for (const scope of scopes) {
          const res = await this.applyAssign(scope, { silent: true })
          if (res?.ok) okCount += 1
          else if (res?.error && res.error !== 'unmounted') errors.push(`${scope}: ${res.error.replace(/^应用失败：/, '')}`)
        }
        if (!this.alive) return
        this.setState({
          supplierNote: errors.length
            ? `应用失败（成功 ${okCount}/${scopes.length}）：${errors.join('；')}`
            : `已全部应用（共 ${okCount} 项）`,
        })
      }

      renderAssignRow(scope, label, hint, snap, options) {
        const pick = this.assignOf(scope, snap)
        const dirty = Boolean(this.state.assign?.[scope])
        const fetched = this.modelsOf(pick.source, pick.id)
        const models = pick.model && !fetched.includes(pick.model) ? [pick.model, ...fetched] : fetched
        const entry = pick.source === 'dsh' && pick.id ? this.state.supplierModels?.['dsh:' + pick.id] : null
        const loadingModels = Boolean(entry?.loading)
        const busy = this.state.supplierBusy === scope
        const activeDsh = options.dsh.filter((row) => row.active !== false || (pick.source === 'dsh' && pick.id === row.provider))
        const inactiveDsh = this.state.supplierShowInactive ? options.dsh.filter((row) => row.active === false && !(pick.source === 'dsh' && pick.id === row.provider)) : []
        const missingPickedDsh = pick.source === 'dsh' && pick.id && !activeDsh.some((row) => row.provider === pick.id) && !inactiveDsh.some((row) => row.provider === pick.id)
        return h(
          'div',
          { key: scope, className: `bb-assignRow${dirty ? ' is-dirty' : ''}` },
          h(
            'div',
            { className: 'bb-assignName' },
            h('div', { className: 'bb-inline' }, h('strong', {}, label), dirty ? h(Chip, { children: '待应用', tone: 'warn' }) : null),
            h('span', { className: 'bb-muted' }, this.currentAssignedLabel(scope, snap)),
            hint ? h('span', { className: 'bb-assignHint' }, hint) : null,
          ),
          h(
            'div',
            { className: 'bb-assignControls' },
            h(
              'select',
              {
                className: 'bb-select',
                value: pick.source && pick.id ? pick.source + ':' + pick.id : '',
                onChange: (event) => {
                  const value = event.target.value
                  if (!value) {
                    this.setAssign(scope, { source: '', id: '', model: '' })
                    return
                  }
                  const [source, ...rest] = value.split(':')
                  const id = rest.join(':')
                  const known = this.modelsOf(source, id)
                  this.setAssign(scope, { source, id, model: known[0] ?? '' })
                  void this.ensureModels(source, id)
                },
              },
              h('option', { value: '' }, scope === 'default' || scope === 'vision' ? '未设置' : '继承默认'),
              missingPickedDsh
                ? h('option', { key: 'dsh-fallback:' + pick.id, value: 'dsh:' + pick.id }, `DSH · ${pick.id}`)
                : null,
              activeDsh.length
                ? h('optgroup', { label: 'DSH 已登录' }, activeDsh.map((row) => h('option', { key: 'dsh:' + row.provider, value: 'dsh:' + row.provider }, row.displayName || row.provider)))
                : null,
              inactiveDsh.length
                ? h('optgroup', { label: 'DSH 未启用' }, inactiveDsh.map((row) => h('option', { key: 'dsh:' + row.provider, value: 'dsh:' + row.provider }, `${row.displayName || row.provider}（未启用）`)))
                : null,
              options.vendors.length
                ? h('optgroup', { label: '自定义供应商' }, options.vendors.map((row) => h('option', { key: 'custom:' + row.id, value: 'custom:' + row.id }, row.name)))
                : null,
            ),
            h(
              'select',
              {
                className: 'bb-select',
                value: pick.model || '',
                disabled: !pick.source || !pick.id || loadingModels,
                onChange: (event) => this.setAssign(scope, { model: event.target.value }),
              },
              loadingModels
                ? h('option', { value: '' }, '读取模型中…')
                : models.length
                  ? [h('option', { key: '', value: '' }, '默认（第一个）'), ...models.map((id) => h('option', { key: id, value: id }, id))]
                  : h('option', { value: '' }, pick.source === 'dsh' ? '点「读取模型」' : '无模型'),
            ),
            pick.source === 'dsh' && pick.id
              ? h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: loadingModels, onClick: () => this.loadSupplierModels('dsh', pick.id) }, loadingModels ? '读取中…' : '刷新模型')
              : null,
            scope === 'vision'
              ? h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: this.state.visionTestBusy, onClick: this.testVisionQuick }, this.state.visionTestBusy ? '测试中…' : '测看图')
              : null,
            h('button', { type: 'button', className: `bb-btn${dirty ? ' primary' : ''} bb-btn--tiny`, disabled: busy, onClick: () => this.applyAssign(scope) }, busy ? '应用中…' : '应用'),
          ),
        )
      }

      renderSuppliers(t, snap) {
        const vendors = snap.llmConfig?.vendors ?? []
        const allDsh = (this.state.catalog?.providers ?? [])
          .slice()
          .sort((a, b) => Number(b.active !== false) - Number(a.active !== false))
        const activeCount = allDsh.filter((row) => row.active !== false).length
        const baseDsh = this.state.supplierShowInactive ? allDsh : allDsh.filter((row) => row.active !== false)
        const query = (this.state.supplierQuery ?? '').trim().toLowerCase()
        const shown = query
          ? baseDsh.filter((row) => String(row.provider).toLowerCase().includes(query) || String(row.displayName ?? '').toLowerCase().includes(query))
          : baseDsh
        const options = { dsh: allDsh, vendors }
        const form = this.state.vendorForm
        const setVendor = (patch) => this.setState((prev) => ({ vendorForm: { ...prev.vendorForm, ...patch } }))
        const wired = LOGIC_META.filter((meta) => meta.wired !== false)
        const dirtyCount = Object.keys(this.state.assign ?? {}).length

        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: '按逻辑分配', hint: '每条认知逻辑与视觉均可独立选 DSH 或自定义供应商；不选则继承默认' },
            this.state.supplierNote ? h('div', { className: `bb-banner ${/失败|不能|没有|未|错误/.test(this.state.supplierNote) ? 'is-warn' : 'is-good'}` }, this.state.supplierNote) : null,
            this.state.visionTestNote ? h('div', { className: `bb-banner ${this.state.visionTestNote.startsWith('看图正常') ? 'is-good' : 'is-warn'}` }, this.state.visionTestNote) : null,
            this.renderAssignRow('default', '默认', '未单独指定的逻辑统一用它', snap, options),
            wired.map((meta) => this.renderAssignRow(meta.name, meta.label, meta.hint, snap, options)),
            this.renderAssignRow('vision', '视觉', '看图模型（支持 DSH 看图模型或自定义端点）', snap, options),
            h('div', { className: 'bb-actions', style: { marginBlockStart: '10px' } },
              dirtyCount ? h('button', { type: 'button', className: 'bb-btn primary bb-btn--tiny', disabled: Boolean(this.state.supplierBusy), onClick: this.applyAllAssign }, `应用全部改动（${dirtyCount}）`) : null,
              dirtyCount ? h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.setState({ assign: {} }) }, '撤销未保存选择') : null,
              h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: async () => { await this.loadCatalog(); this.preloadAssignedModels(this.state.snap, { force: true }) } }, '刷新供应商与模型'),
              h('label', { className: 'bb-check', style: { marginInlineStart: 'auto' } },
                h('input', { type: 'checkbox', checked: this.state.supplierShowInactive === true, onChange: (e) => this.setState({ supplierShowInactive: e.target.checked }) }),
                `显示未启用来源（${allDsh.length - activeCount}）`,
              ),
            ),
          ),
          h(
            Card,
            { title: 'DSH 供应商', hint: `已登录 ${activeCount} 个 / 共 ${allDsh.length} 个 · 选模型后可一键分配` },
            this.state.catalogError
              ? h('div', { className: 'bb-banner is-warn' }, this.state.catalogError)
              : null,
            h('div', { className: 'bb-inline bb-inline--wrap', style: { marginBlockEnd: '8px' } },
              h('input', {
                className: 'bb-input',
                value: this.state.supplierQuery ?? '',
                placeholder: '搜索来源名（例如 buzzidoo / zcode / 讯飞）',
                onChange: (event) => this.setState({ supplierQuery: event.target.value }),
              }),
              h('span', { className: 'bb-muted' }, this.state.catalogLoading ? '读取中…' : `当前显示 ${shown.length} 个`),
            ),
            h('div', { className: 'bb-supplierScroll' },
              this.state.catalogLoading && !allDsh.length
                ? h('div', { className: 'bb-muted' }, '正在读取 DSH 供应商列表…')
                : shown.length
                ? shown.map((row) => {
                    const key = 'dsh:' + row.provider
                    const entry = this.state.supplierModels?.[key]
                    const models = this.modelsOf('dsh', row.provider)
                    const pickedModel = this.state.supplierPick?.[key] || models[0] || ''
                    const testInfo = this.state.supplierTestNote?.[key]
                    const testing = this.state.supplierTesting === key
                    return h(
                      'div',
                      { key, className: `bb-supplierCompact${row.provider === snap.llmConfig?.provider ? ' is-current' : ''}` },
                      h('div', { className: 'bb-supplierHead' },
                        h('strong', {}, row.displayName || row.provider),
                        row.displayName && row.displayName !== row.provider ? h('span', { className: 'bb-muted' }, row.provider) : null,
                        h(Chip, { children: row.active === false ? '未启用' : '已登录', tone: row.active === false ? '' : 'good' }),
                        row.provider === snap.llmConfig?.provider ? h(Chip, { children: '当前默认', tone: 'on' }) : null,
                        row.provider === snap.vision?.provider ? h(Chip, { children: '当前视觉', tone: 'on' }) : null,
                        testInfo ? h(Chip, { children: testInfo.text, tone: testInfo.ok ? 'good' : 'bad' }) : null,
                      ),
                      entry && !entry.loading
                        ? h('div', { className: 'bb-muted', style: { marginBlock: '4px' } }, entry.models.length ? entry.models.map((m) => (typeof m === 'string' ? m : m?.id)).filter(Boolean).join(' / ') : (entry.note || '没有模型'))
                        : null,
                      h('div', { className: 'bb-inline bb-inline--wrap', style: { marginBlockStart: '6px' } },
                        models.length
                          ? h('select', {
                              className: 'bb-select',
                              value: pickedModel,
                              onChange: (e) => this.setState((prev) => ({ supplierPick: { ...prev.supplierPick, [key]: e.target.value } })),
                            }, models.map((id) => h('option', { key: id, value: id }, id)))
                          : null,
                        h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: Boolean(entry?.loading), onClick: () => this.loadSupplierModels('dsh', row.provider) }, entry?.loading ? '读取中…' : entry ? '刷新模型' : '读取模型'),
                        h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: testing, onClick: () => this.testSupplier('dsh', row.provider) }, testing ? '测试中…' : '测试'),
                        h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: Boolean(this.state.supplierBusy), onClick: () => this.assignSupplier('dsh', row.provider, 'default') }, '设为默认'),
                        h('button', { type: 'button', className: 'bb-btn primary bb-btn--tiny', disabled: Boolean(this.state.supplierBusy), onClick: () => this.assignSupplier('dsh', row.provider, 'all') }, '全部逻辑用这个'),
                      ),
                    )
                  })
                : h('div', { className: 'bb-muted' }, '没有匹配的供应商。'),
            ),
          ),
          h(
            Card,
            { title: '自定义供应商', hint: 'OpenAI 兼容端点：填一次地址和 Key，保存后自动获取模型' },
            this.state.vendorNote ? h('div', { className: `bb-banner ${/失败|先填|不能|错误/.test(this.state.vendorNote) ? 'is-warn' : 'is-good'}` }, this.state.vendorNote) : null,
            vendors.length
              ? vendors.map((v) => {
                  const key = 'custom:' + v.id
                  const vModels = this.modelsOf('custom', v.id)
                  const vPick = this.state.supplierPick?.[key] || (v.id === snap.llmConfig?.vendor ? snap.llmConfig?.model : '') || vModels[0] || ''
                  const vLoading = Boolean(this.state.supplierModels?.[key]?.loading)
                  const testInfo = this.state.supplierTestNote?.[key]
                  const testing = this.state.supplierTesting === key
                  return h('div', { key: v.id, className: `bb-supplierCompact${v.id === (snap.llmConfig?.vendor ?? '') ? ' is-current' : ''}` },
                    h('div', { className: 'bb-supplierHead' },
                      h('strong', {}, v.name),
                      v.id === (snap.llmConfig?.vendor ?? '') ? h(Chip, { children: '默认', tone: 'good' }) : null,
                      v.id === (snap.vision?.vendor ?? '') ? h(Chip, { children: '视觉', tone: 'on' }) : null,
                      testInfo ? h(Chip, { children: testInfo.text, tone: testInfo.ok ? 'good' : 'bad' }) : null,
                    ),
                    h('div', { className: 'bb-muted' }, `${v.baseURL} · ${v.hasKey ? v.keyMask : '无 Key'} · ${vModels.length} 个模型${vModels.length ? '（' + vModels.slice(0, 4).join(', ') + (vModels.length > 4 ? '…' : '') + '）' : ''}`),
                    h('div', { className: 'bb-inline bb-inline--wrap', style: { marginBlockStart: '6px' } },
                      vModels.length > 1
                        ? h('select', {
                            className: 'bb-select',
                            value: vPick,
                            onChange: (e) => this.setState((prev) => ({ supplierPick: { ...prev.supplierPick, [key]: e.target.value } })),
                          }, vModels.map((id) => h('option', { key: id, value: id }, id)))
                        : null,
                      h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: testing, onClick: () => this.testSupplier('custom', v.id) }, testing ? '测试中…' : '测试连接'),
                      h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: vLoading, onClick: () => this.loadSupplierModels('custom', v.id) }, vLoading ? '获取中…' : '获取/刷新模型'),
                      h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: Boolean(this.state.supplierBusy), onClick: () => this.assignSupplier('custom', v.id, 'default', vPick) }, '设为默认'),
                      h('button', { type: 'button', className: 'bb-btn primary bb-btn--tiny', disabled: Boolean(this.state.supplierBusy), onClick: () => this.assignSupplier('custom', v.id, 'all', vPick) }, '全部逻辑用'),
                      h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.editVendor(v) }, '编辑'),
                      h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.deleteVendor(v.id) }, '删除'),
                    ),
                  )
                })
              : h('div', { className: 'bb-muted' }, '还没有自定义供应商；如果 DSH 里已有登录来源，直接用上面的即可。'),
            h('div', { className: 'bb-actions', style: { marginBlockStart: '8px' } },
              h('button', {
                type: 'button',
                className: 'bb-btn bb-btn--tiny',
                onClick: () => this.setState((prev) => ({
                  vendorFormOpen: !prev.vendorFormOpen,
                  vendorForm: prev.vendorFormOpen ? { id: '', name: '', baseURL: '', apiKey: '', models: '', makeDefault: false } : prev.vendorForm,
                })),
              }, this.state.vendorFormOpen ? '收起表单' : form.id ? `编辑：${form.name || form.id}` : '+ 添加自定义供应商'),
            ),
            this.state.vendorFormOpen
              ? h('div', { className: 'bb-vendorEditor' },
                  h('div', { className: 'bb-vendorForm' },
                    h(Field, { label: '名称' }, h('input', { className: 'bb-input', value: form.name, placeholder: 'DeepSeek 官方 / 中转站', onChange: (e) => setVendor({ name: e.target.value }) })),
                    h(Field, { label: 'baseURL' }, h('input', { className: 'bb-input', value: form.baseURL, placeholder: 'https://api.deepseek.com/v1', onChange: (e) => setVendor({ baseURL: e.target.value }) })),
                    h(Field, { label: 'apiKey' }, h('input', { className: 'bb-input', type: 'password', value: form.apiKey, placeholder: form.id ? '留空 = 保持原有 Key' : 'sk-…（只存本机）', onChange: (e) => setVendor({ apiKey: e.target.value }) })),
                    h(Field, { label: '模型列表' }, h('input', { className: 'bb-input', value: form.models, placeholder: '逗号分隔；留空保存后自动拉取 /models', onChange: (e) => setVendor({ models: e.target.value }) })),
                  ),
                  h('div', { className: 'bb-inline bb-inline--wrap', style: { marginBlockStart: '8px' } },
                    h('label', { className: 'bb-check' },
                      h('input', { type: 'checkbox', checked: form.makeDefault === true, onChange: (e) => setVendor({ makeDefault: e.target.checked }) }),
                      '保存后设为默认供应商',
                    ),
                    h('button', { type: 'button', className: 'bb-btn primary bb-btn--tiny', disabled: Boolean(this.state.vendorBusy), onClick: this.saveVendor }, form.id ? '保存修改' : '保存供应商'),
                    h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.editVendor(null) }, '取消'),
                  ),
                )
              : null,
          ),
        )
      }


      async sendTalk() {
        const text = this.state.draft.trim()
        if (!text || this.state.typing) return
        const t = this.t()
        const asId = this.state.asId
        const owner = (this.state.snap?.social ?? []).find((item) => item.id === asId)
        const id = `m${Date.now()}`
        this.followThread = true
        this.setState((prev) => ({
          draft: '',
          typing: true,
          messages: [...prev.messages, { id: `${id}-me`, role: 'me', bubbles: [text] }],
        }))
        try {
          const data = await request('/talk', {
            method: 'POST',
            body: JSON.stringify({ text, entityId: asId, entityName: owner?.name ?? '你' }),
          })
          if (!this.alive) return
          const result = data.result
          if (!result.ignited) {
            this.setState((prev) => ({
              typing: false,
              snap: data.snapshot,
              messages: [
                ...prev.messages,
                { id, role: 'bibao', bubbles: [], note: `${t('noIgnite')}：${result.reason}` },
              ],
            }))
            return
          }
          const reply = {
            id,
            role: 'bibao',
            bubbles: [],
            inner: result.dual?.inner_monologue,
            route: result.dual?.action_route,
            pe: result.pe,
            salience: result.salience,
            budget: result.budget,
            source: result.dual?.meta?.source,
            regret: Boolean(result.dual?.trigger_regret_recall),
          }
          this.setState((prev) => ({ messages: [...prev.messages, reply], snap: data.snapshot }))
          const motor = result.motor ?? []
          if (!motor.length) {
            this.setState((prev) => ({
              typing: false,
              messages: prev.messages.map((item) => (item.id === id ? { ...item, note: `（${reply.route}：压住不发）` } : item)),
            }))
          }
          motor.forEach((step, index) => {
            const timer = setTimeout(() => {
              if (!this.alive) return
              this.setState((prev) => ({
                typing: index === motor.length - 1 ? false : prev.typing,
                messages: prev.messages.map((item) =>
                  item.id === id ? { ...item, bubbles: [...item.bubbles, step.text] } : item,
                ),
              }))
              if (reply.regret && index === motor.length - 1) {
                const recallTimer = setTimeout(() => {
                  if (!this.alive) return
                  this.setState((prev) => ({
                    messages: prev.messages.map((item) => (item.id === id ? { ...item, recalled: true } : item)),
                  }))
                }, 3600)
                this.timers.push(recallTimer)
              }
            }, 360 + step.delayMs)
            this.timers.push(timer)
          })
        } catch (error) {
          if (this.alive) this.setState((previous) => ({ typing: false, error: error.message, draft: previous.draft || text }))
        }
      }

      async loadMemory(tier = this.state.memTier) {
        this.memoryRequest?.abort()
        const controller = new AbortController()
        this.memoryRequest = controller
        this.setState({ memTier: tier, memData: null, memLoading: true, memError: '' })
        try {
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
          const data = await request(`/memory?tier=${tier}&limit=60`, { signal })
          if (!Array.isArray(data?.items)) throw new Error('记忆响应不完整')
          if (this.alive && !controller.signal.aborted) this.setState({ memData: data, memLoading: false })
        } catch (error) {
          if (this.alive && !controller.signal.aborted) this.setState({ memError: error.message, memLoading: false })
        } finally {
          if (this.memoryRequest === controller) this.memoryRequest = null
        }
      }

      async loadGroups() {
        try {
          const data = await request('/group/state')
          if (!this.alive) return
          const list = data?.group?.groups ?? []
          const keep = list.some((row) => String(row.id) === String(this.state.groupId))
          this.setState({ group: data, ...(keep || !list.length ? {} : { groupId: String(list[0].id) }) })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async setGroupLayer(groupId, layer) {
        try {
          const data = await request('/group/layer', {
            method: 'POST',
            body: JSON.stringify({ groupId, layer }),
          })
          if (this.alive) this.setState((prev) => ({ group: { ...prev.group, group: data.group } }))
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async feedGroup() {
        const text = this.state.groupDraft.trim()
        if (!text) return
        try {
          await request('/group/feed', {
            method: 'POST',
            body: JSON.stringify({
              groupId: this.state.groupId,
              senderId: this.state.groupSender,
              text,
              atMe: this.state.groupAtMe,
            }),
          })
          if (!this.alive) return
          this.setState({ groupDraft: '' })
          await this.loadGroups()
          const timer = setTimeout(() => this.alive && this.loadGroups(), 3600)
          this.timers.push(timer)
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async runGate() {
        this.setState({ gateBusy: true })
        try {
          const data = await request('/sandbox/run', { method: 'POST', body: '{}' })
          if (this.alive) {
            this.setState({ gate: data.gate })
            void this.load()
          }
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        } finally {
          if (this.alive) this.setState({ gateBusy: false })
        }
      }

      async loadBio() {
        try {
          const bio = await request('/biography')
          if (this.alive) this.setState({ bio, bioDirty: false })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async saveBio() {
        const bio = this.state.bio
        if (!bio) return
        this.setState({ note: '重建中…' })
        try {
          const data = await request('/biography', {
            method: 'POST',
            body: JSON.stringify({
              name: bio.name,
              fullName: bio.fullName,
              ageNow: bio.ageNow,
              oneLine: bio.oneLine,
              coreWound: bio.coreWound,
              copingStyle: bio.copingStyle,
              events: bio.events,
              relations: bio.relations,
            }),
          })
          if (this.alive) this.setState({ snap: data.snapshot, bioDirty: false, note: '已按新的人生重建' })
        } catch (error) {
          if (this.alive) this.setState({ note: '', error: `保存传记失败：${error.message}` })
        }
      }

      async testWs() {
        const { form } = this.state
        this.setState({ note: '正在试连 WS…' })
        try {
          const data = await request('/snowluma/test-ws', {
            method: 'POST',
            body: JSON.stringify({ wsUrl: form.wsUrl, wsToken: form.wsToken }),
          })
          if (this.alive) this.setState({ note: data.ok ? `WS 通了：${data.wsUrl}` : `WS 失败：${data.error}（${data.wsUrl}）` })
        } catch (error) {
          if (this.alive) this.setState({ note: `测试失败：${error.message}` })
        }
      }

      /** 拖完滑块 350ms 自动保存，避免每一格都打一次接口。 */
      queueTuningSave(tuning) {
        if (this.tuningTimer) clearTimeout(this.tuningTimer)
        this.tuningTimer = setTimeout(async () => {
          try {
            const data = await request('/tuning', { method: 'POST', body: JSON.stringify({ tuning }) })
            if (this.alive) {
              this.setState((prev) => ({
                snap: prev.snap ? { ...prev.snap, tuning: data?.tuning ?? tuning } : prev.snap,
              }))
              this.flash('参数已自动保存')
            }
          } catch (error) {
            if (this.alive) this.setState({ error: error.message })
          }
        }, 350)
      }

      async genPersona() {
        const seedForm = this.state.personaSeed ?? { name: '', ageNow: 22, brief: '' }
        const brief = String(seedForm.brief ?? '').trim()
        const seed = {
          name: seedForm.name || undefined,
          ageNow: seedForm.ageNow || undefined,
          city: seedForm.city || undefined,
          occupation: seedForm.occupation || undefined,
          tone: seedForm.tone || undefined,
          wound: seedForm.wound || undefined,
          userName: seedForm.userName || undefined,
          userRelation: seedForm.userRelation || undefined,
          oneLine: brief && brief.length <= 60 ? brief : undefined,
          // 长文本当成"原著设定"交给模型；短句补进性格描述
          canon: brief.length > 60 ? brief.slice(0, 2400) : undefined,
        }
        if (brief && brief.length <= 60) seed.tone = [seed.tone, brief].filter(Boolean).join('，')
        this.setState({ personaBusy: true, personaNote: '生成中…（可能要十几秒）' })
        try {
          const data = await request('/biography/generate', {
            method: 'POST',
            body: JSON.stringify({ seed }),
          })
          this.setState({
            personaDraft: data.persona,
            personaDraftId: data.draftId ?? '',
            personaBusy: false,
            personaNote:
              (data.source === 'ai' ? 'AI 生成' : '模板生成') +
              (data.warnings?.length ? `·${data.warnings[0]}` : ''),
          })
        } catch (error) {
          this.setState({ personaBusy: false, personaNote: `失败：${error.message}` })
        }
      }

      async applyPersona(mode) {
        if (!this.state.personaDraft) return
        this.setState({ personaBusy: true, personaNote: '应用中…' })
        try {
          const data = await request('/biography/apply', {
            method: 'POST',
            body: JSON.stringify({ draftId: this.state.personaDraftId, mode }),
          })
          this.setState((prev) => ({
            personaBusy: false,
            personaDraft: null,
            snap: data.snapshot,
            note: `已应用（${data.result.mode === 'rebuild' ? '重建' : `新增 ${data.result.added ?? 0} 条经历`}）`,
          }))
          if (this.alive) this.load()
        } catch (error) {
          this.setState({ personaBusy: false, personaNote: `应用失败：${error.message}` })
        }
      }

      async saveSettings() {
        const { form } = this.state
        if (this.tuningTimer) {
          clearTimeout(this.tuningTimer)
          this.tuningTimer = null
        }
        this.setState({ saving: '保存中…' })
        // 模型与供应商已统一归「供应商」页管理，这里只保存 snowluma / tuning / outreach，绝不回传旧 llm 字段
        const snowluma = {
          sendEnabled: form.sendEnabled,
          allowPrivate: form.allowPrivate,
          allowGroups: form.allowGroups.split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean),
          pokeReact: form.pokeReact !== false,
          pokeReply: form.pokeReply !== false,
          pokeBack: form.pokeBack === true,
          recallEnabled: form.recallEnabled === true,
          stickers: form.stickers !== false,
          httpBase: form.httpBase,
          configDir: form.configDir,
          wsUrl: form.wsUrl,
        }
        if (form.httpToken) snowluma.httpToken = form.httpToken
        if (form.wsToken) snowluma.wsToken = form.wsToken
        try {
          const payload = {
            snowluma,
            tuning: form.tuning,
            outreach: { enabled: form.outreachEnabled === true },
          }
          const data = await request('/settings', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
          // 滑杆单独走小接口：即使大 body 被链路吞掉，这两个值也能落库
          let tuningSnapshot = null
          try {
            const tuned = await request('/tuning', {
              method: 'POST',
              body: JSON.stringify({ tuning: form.tuning ?? {} }),
            })
            tuningSnapshot = tuned
          } catch {
            tuningSnapshot = null
          }
          if (!this.alive) return
          const sent = form.tuning ?? {}
          const got = tuningSnapshot?.tuning ?? data.snapshot?.tuning ?? {}
          const mismatch =
            Math.abs((sent.memoryStrength ?? 1) - (got.memoryStrength ?? 1)) > 0.001 ||
            Math.abs((sent.talkativeness ?? 1) - (got.talkativeness ?? 1)) > 0.001
          this.setState({
            snap: data.snapshot,
            saving: '',
            settingsDirty: false,
            note: mismatch ? `保存未生效：服务器仍是 记忆 ${got.memoryStrength} / 频率 ${got.talkativeness}` : '已保存',
          })
          this.syncForm(data.snapshot)
          if (tuningSnapshot?.tuning) {
            this.setState((prev) => ({
              form: { ...prev.form, tuning: { ...prev.form.tuning, ...tuningSnapshot.tuning } },
            }))
          }
        } catch (error) {
          if (this.alive) this.setState({ saving: '', error: `保存失败：${error.message}` })
        }
      }

      renderBrain(t, snap) {
        return h(BrainTab, { snap, t, act: this.act, busy: this.state.busy })
      }

      renderTalk(t, snap) {
        const { messages, draft, typing, showInner, asId } = this.state
        // 我自己的好感来自社交记忆，不能写死：之前这里固定成 42，怎么聊都不动
        const self = (snap.social ?? []).find((item) => item.id === 'owner')
        const options = [
          {
            id: 'owner',
            name: '我自己',
            hint: self ? `亲 ${Number(self.intimacy ?? 0).toFixed(1)} / 惧 ${Number(self.powerFear ?? 0).toFixed(2)}` : '亲密度 —',
          },
        ].concat(
          (snap.social ?? []).filter((item) => item.id !== 'owner').map((item) => ({
            id: item.id,
            name: item.name,
            hint: `亲 ${Number(item.intimacy ?? 0).toFixed(1)} / 惧 ${Number(item.powerFear ?? 0).toFixed(2)}`,
          })),
        )
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: t('talkTitle'), hint: t('talkHint') },
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap' },
              h('span', { className: 'bb-muted' }, t('asWho')),
              h(
                'select',
                { className: 'bb-select', value: asId, onChange: (event) => this.setState({ asId: event.target.value }) },
                options.map((item) => h('option', { key: item.id, value: item.id }, `${item.name} · ${item.hint}`)),
              ),
              h(
                'label',
                { className: 'bb-check' },
                h('input', {
                  type: 'checkbox',
                  checked: showInner,
                  onChange: (event) => this.setState({ showInner: event.target.checked }),
                }),
                t('showInner'),
              ),
            ),
            h(
              'div',
              {
                className: 'bb-thread',
                role: 'log',
                'aria-label': t('talkTitle'),
                ref: (node) => { this.thread = node },
                onScroll: ({ currentTarget: node }) => {
                  this.followThread = node.scrollHeight - node.clientHeight - node.scrollTop < 40
                },
              },
              messages.length
                ? messages.map((message) =>
                    h(
                      'div',
                      { key: message.id, className: `bb-msg${message.role === 'me' ? ' me' : ''}` },
                      h('div', { className: 'bb-avatar' }, message.role === 'me' ? '我' : '比'),
                      h(
                        'div',
                        { className: 'bb-bubbles' },
                        message.bubbles.map((text, index) =>
                          h(
                            'div',
                            { key: `${message.id}-b${index}`, className: `bb-bubble${message.recalled ? ' is-recalled' : ''}` },
                            message.recalled ? t('recalledMsg') : text,
                          ),
                        ),
                        message.note ? h('div', { className: 'bb-replyMeta' }, message.note) : null,
                        message.role === 'bibao' && showInner && message.inner
                          ? h('div', { className: 'bb-innerBubble' }, message.inner)
                          : null,
                        message.role === 'bibao' && message.route
                          ? h(
                              'div',
                              { className: 'bb-replyMeta' },
                              `${t('route')} ${message.route} · ${t('pe')} ${Number(message.pe).toFixed(2)} · ${t('salience')} ${Number(message.salience).toFixed(2)} · ${t('budget')} ${message.budget?.maxChars ?? '—'} ${t('chars')} · ${message.source ?? 'local'}`,
                            )
                          : null,
                      ),
                    ),
                  )
                : h('div', { className: 'bb-muted' }, t('talkHint')),
              typing ? h('div', { className: 'bb-typing' }, t('thinking')) : null,
            ),
            h(
              'div',
              { className: 'bb-compose' },
              h('textarea', {
                className: 'bb-textarea',
                rows: 2,
                value: draft,
                placeholder: t('placeholder'),
                onChange: (event) => this.setState({ draft: event.target.value }),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing && event.keyCode !== 229) {
                    event.preventDefault()
                    this.sendTalk()
                  }
                },
              }),
              h(
                'button',
                { type: 'button', className: 'bb-btn primary', disabled: typing || !draft.trim(), onClick: this.sendTalk },
                t('send'),
              ),
            ),
          ),
        )
      }

      renderMemory(t) {
        const { memData, memTier, memError, memLoading, recall, busy } = this.state
        const items = memData?.items ?? []
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: t('memoryTitle'), hint: t('memoryHint') },
            h(
              'div',
              { className: 'bb-inline' },
              ['all', 'conscious', 'subconscious', 'pruning'].map((key) =>
                h(
                  'button',
                  { key, type: 'button', className: `bb-tab${memTier === key ? ' is-active' : ''}`, onClick: () => this.loadMemory(key) },
                  t(key),
                ),
              ),
              memData?.stats
                ? h(Chip, { children: `共 ${memData.stats.total} · 显 ${memData.stats.conscious} · 潜 ${memData.stats.subconscious} · 归档 ${memData.stats.archived}` })
                : null,
            ),
            recall
              ? h(
                  'div',
                  { className: `bb-banner${recall.ok ? ' is-good' : ' is-warn'}` },
                  recall.ok
                    ? `${t('recalled')}：${recall.narrativeBefore} → ${recall.narrativeAfter}`
                    : `${t('submerged')}：${recall.message ?? ''}`,
                )
              : null,
            h(
              'div',
              { className: 'bb-memList', 'aria-busy': memLoading },
              memLoading ? h('p', { className: 'bb-muted', role: 'status' }, t('waking'))
                : memError ? h('div', { className: 'bb-inline' }, h('span', { role: 'alert', className: 'bb-error' }, memError), h('button', { type: 'button', className: 'bb-btn', onClick: () => this.loadMemory() }, t('retry')))
                : items.length
                ? items.map((item) =>
                    h(
                      'div',
                      { key: item.id, className: 'bb-memRow' },
                      h(
                        'div',
                        { className: 'bb-memHead' },
                        h('span', { className: 'bb-memTitle' }, item.title),
                        h(Chip, { children: t(item.tier), tone: TIER_CLASS[item.tier] }),
                        h('span', { className: 'bb-muted' }, ago(item.at, t)),
                      ),
                      h('div', { className: 'bb-memNarrative' }, item.narrative ?? t('noNarrative')),
                      h(
                        'div',
                        { className: 'bb-memMeta' },
                        h('span', {}, `R ${Number(item.r).toFixed(3)}`),
                        h('span', {}, `S ${Number(item.sDays).toFixed(1)}d`),
                        h('span', {}, `V ${Number(item.valence) >= 0 ? '+' : ''}${Number(item.valence).toFixed(2)}`),
                        item.recalls ? h('span', {}, `${t('recalled')} ×${item.recalls}`) : null,
                        item.distortions ? h(Chip, { children: `涂抹 ×${item.distortions}`, tone: 'warn' }) : null,
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'bb-btn bb-btn--tiny',
                            disabled: busy || item.tier !== 'conscious',
                            onClick: async () => {
                              if (this.state.busy) return
                              this.setState({ busy: true })
                              try {
                                const data = await request('/recall', {
                                  method: 'POST',
                                  body: JSON.stringify({ memoryId: item.id }),
                                })
                                if (this.alive) {
                                  this.setState({ recall: data.result, snap: data.snapshot, busy: false })
                                  this.loadMemory()
                                }
                              } catch (error) {
                                if (this.alive) this.setState({ recall: { ok: false, message: error.message }, busy: false })
                              }
                            },
                          },
                          t('recall'),
                        ),
                      ),
                      h(Bar, { value: item.r, tone: item.tier === 'conscious' ? 'brand' : 'warn' }),
                    ),
                  )
                : h('div', { className: 'bb-muted' }, t('none')),
            ),
          ),
          h(
            'div',
            { className: 'bb-grid' },
            h(
              Card,
              { title: t('dreams'), hint: '睡眠交叉回放的副产品' },
              (memData?.dreams ?? this.state.snap?.memory?.dreams ?? []).length
                ? (memData?.dreams ?? this.state.snap.memory.dreams)
                    .slice()
                    .reverse()
                    .map((dream) =>
                      h(
                        'div',
                        { key: dream.id, className: 'bb-innerItem' },
                        h('div', { className: 'bb-innerMeta' }, h('span', {}, clockOf(dream.at)), h(Chip, { children: t('dream') })),
                        h('div', {}, dream.narrative),
                      ),
                    )
                : h('div', { className: 'bb-muted' }, t('none')),
            ),
            h(
              Card,
              { title: t('semantics'), hint: '重复出现的模式才配进新皮层' },
              (memData?.semantics ?? this.state.snap?.memory?.semantics ?? []).length
                ? (memData?.semantics ?? this.state.snap.memory.semantics)
                    .slice()
                    .reverse()
                    .map((item) =>
                      h('div', { key: item.id, className: 'bb-a9' }, h(Chip, { children: item.tag }), h('span', { className: 'bb-muted' }, `×${item.count} · ${item.text}`)),
                    )
                : h('div', { className: 'bb-muted' }, t('none')),
            ),
          ),
          h('div', { className: 'bb-grid' }, h(RecentTalkCard, { snap: this.state.snap, t }), h(FactsCard, { snap: this.state.snap, t })),
        )
      }

      renderGroups(t, snap) {
        const state = this.state.group
        const unlocked = state?.unlocked ?? snap.phase2?.unlocked
        if (!unlocked) {
          return h(
            Card,
            { title: t('groupsLocked'), hint: t('groupsHint') },
            h('p', { className: 'bb-quote' }, t('groupsLockedHint')),
            h('div', { className: 'bb-inline' }, h(Chip, { children: `${snap?.gate?.passed ?? 0}/${snap?.gate?.total ?? 6}`, tone: 'bad' }), h('button', { type: 'button', className: 'bb-btn primary', onClick: () => this.setState({ tab: 'gate' }) }, t('goGate'))),
          )
        }
        const groups = state?.group?.groups ?? []
        const roster = state?.roster ?? []
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: t('groupsTitle'), hint: t('groupsHint') },
            h(
              'div',
              { className: 'bb-inline' },
              h(Chip, { children: `收到 ${state?.group?.stats?.received ?? 0}` }),
              h(Chip, { children: `进脑 ${state?.group?.stats?.escalated ?? 0}`, tone: 'on' }),
              h(Chip, { children: `只看不回 ${state?.group?.stats?.mutedIgnored ?? 0}` }),
              h(Chip, { children: `${t('transfer')} ${state?.group?.stats?.transfers ?? 0}`, tone: 'warn' }),
              h('span', { className: 'bb-muted' }, `精力 ${state?.energy ?? '—'} · 皮质醇 ${state?.cortisol ?? '—'}`),
            ),
            h(
              'div',
              { className: 'bb-groups' },
              groups.map((group) => {
                const last = (group.buffer ?? []).at(-1)
                return h(
                  'div',
                  { key: group.id, className: `bb-group is-${group.layer}${group.id === this.state.groupId ? ' is-picked' : ''}`, onClick: () => this.setState({ groupId: group.id }) },
                  h(
                    'div',
                    { className: 'bb-groupHead' },
                    h('span', { className: 'bb-groupName' }, group.name),
                    h(Chip, { children: t(group.layer), tone: group.layer === 'foveal' ? 'good' : group.layer === 'peripheral' ? 'on' : '' }),
                    group.pinned ? h(Chip, { children: '固定白名单', tone: 'warn' }) : null,
                  ),
                  h('div', { className: 'bb-slotMeta' }, `${group.memberCount} 人 · ${group.unread} ${t('unread')} · 缓存 ${(group.buffer ?? []).length} 条`),
                  h(
                    'div',
                    { className: `bb-groupMsg${last ? '' : ' is-empty'}` },
                    last ? `${last.senderName || last.senderId || '有人'}：${last.text ?? ''}` : '还没有消息',
                  ),
                  h(
                    'div',
                    { className: 'bb-layerBtns' },
                    ['foveal', 'peripheral', 'muted'].map((layer) =>
                      h(
                        'button',
                        {
                          key: layer,
                          type: 'button',
                          disabled: group.pinned === true,
                          title: group.pinned ? '固定白名单群不能自动/手动降级' : '',
                          className: `bb-layerBtn${group.layer === layer ? ' is-active' : ''}`,
                          onClick: (event) => {
                            event.stopPropagation()
                            this.setGroupLayer(group.id, layer)
                          },
                        },
                        layer === 'foveal' ? '焦点' : layer === 'peripheral' ? '余光' : '免打扰',
                      ),
                    ),
                  ),
                )
              }),
            ),
            h(
              'p',
              { className: 'bb-muted' },
              '只有「焦点」群会回复；「余光」和「免打扰」只看不回，被 @ 或被戳一戳也不会回。',
            ),
            h(
              'div',
              { className: 'bb-feed' },
              h(
                'div',
                { className: 'bb-inline bb-inline--wrap' },
                h('select', { className: 'bb-select', value: this.state.groupId, onChange: (e) => this.setState({ groupId: e.target.value }) }, groups.map((g) => h('option', { key: g.id, value: g.id }, `${g.name}（${t(g.layer)}）`))),
                h('select', { className: 'bb-select', value: this.state.groupSender, onChange: (e) => this.setState({ groupSender: e.target.value }) }, roster.map((m) => h('option', { key: m.id, value: m.id }, `${m.name}${m.tags.length ? ` · ${m.tags[0]}` : ''}`))),
                h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: this.state.groupAtMe, onChange: (e) => this.setState({ groupAtMe: e.target.checked }) }), t('atMe')),
              ),
              h(
                'div',
                { className: 'bb-compose' },
                h('input', { className: 'bb-input', value: this.state.groupDraft, placeholder: t('feed'), onChange: (e) => this.setState({ groupDraft: e.target.value }), onKeyDown: (e) => e.key === 'Enter' && !e.nativeEvent?.isComposing && e.keyCode !== 229 && this.feedGroup() }),
                h('button', { type: 'button', className: 'bb-btn primary', onClick: this.feedGroup }, t('send')),
              ),
            ),
          ),
          h(
            Card,
            { title: t('decisions'), hint: t('noLlm') },
            h(
              'div',
              { className: 'bb-log' },
              (state?.group?.log ?? []).slice().reverse().map((entry, index) =>
                h(
                  'div',
                  { key: `${entry.at}-${index}`, className: 'bb-logRow' },
                  h('div', { className: 'bb-innerMeta' }, h('span', {}, clockOf(entry.at)), h(Chip, { children: entry.kind, tone: entry.kind === 'transfer' ? 'warn' : entry.kind === 'brain' ? 'on' : '' }), entry.group ? h('span', {}, entry.group) : null),
                  entry.text ? h('div', { className: 'bb-logText' }, entry.text) : null,
                  entry.reason ? h('div', { className: 'bb-muted' }, entry.reason) : null,
                  entry.route ? h('div', { className: 'bb-muted' }, `路由 ${entry.route} · 内心：${entry.inner}`) : null,
                  entry.bubbles?.length ? h('div', { className: 'bb-logText' }, `外显：${entry.bubbles.join(' / ')}`) : null,
                ),
              ),
            ),
          ),
        )
      }

      renderGate(t, snap) {
        const report = this.state.gate
        const passed = report?.passed ?? snap?.gate?.passed ?? 0
        const total = report?.total ?? snap?.gate?.total ?? 6
        const unlocked = report?.phase2Unlocked ?? snap?.phase2?.unlocked ?? false
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: t('gateTitle'), hint: t('gateHint') },
            h(
              'div',
              { className: 'bb-inline' },
              h(Chip, { children: `${passed}/${total}`, tone: unlocked ? 'good' : 'bad' }),
              h(Chip, { children: unlocked ? t('gateUnlocked') : t('gateLocked'), tone: unlocked ? 'good' : 'warn' }),
              h('button', { type: 'button', className: 'bb-btn primary', disabled: this.state.gateBusy, onClick: this.runGate }, this.state.gateBusy ? t('running') : t('runAll')),
            ),
          ),
          (report?.results ?? []).map((item) =>
            h(
              'section',
              { key: item.id, className: `bb-gateCard${item.passed ? ' is-pass' : ' is-fail'}` },
              h('header', { className: 'bb-groupHead' }, h('span', { className: 'bb-cardTitle' }, `${item.id} · ${item.name}`), h(Chip, { children: item.passed ? t('passed') : t('failed'), tone: item.passed ? 'good' : 'bad' }), h('span', { className: 'bb-muted' }, item.law)),
              h('p', { className: 'bb-muted' }, item.hypothesis),
              item.error ? h('div', { className: 'bb-error' }, item.error) : null,
              h('div', { className: 'bb-metrics' }, Object.entries(item.metrics ?? {}).map(([key, value]) => h('div', { key, className: 'bb-metric' }, h('span', { className: 'bb-metricKey' }, key), h('span', { className: 'bb-metricValue' }, Array.isArray(value) ? value.join(' / ') : String(value))))),
              h('details', { className: 'bb-details' }, h('summary', {}, t('steps')), h('ol', { className: 'bb-steps' }, (item.steps ?? []).map((step, index) => h('li', { key: index }, step)))),
            ),
          ),
        )
      }

      renderSettings(t, snap) {
        const { form, bio, bioDirty, saving, note, settingsDirty } = this.state
        if (!form) return h('div', { className: 'bb-muted' }, '正在读取设置…')
        const snow = snap.snow ?? {}
        const vendors = snap.llmConfig?.vendors ?? []
        const vendorName = (id) => vendors.find((row) => row.id === id)?.name ?? id
        const dshName = (id) => (this.state.catalog?.providers ?? []).find((row) => row.provider === id)?.displayName || id
        const defaultLabel = snap.llmConfig?.vendor
          ? `${vendorName(snap.llmConfig.vendor)} · ${snap.llmConfig.model || vendors.find((v) => v.id === snap.llmConfig.vendor)?.models?.[0] || '默认'}`
          : snap.llmConfig?.provider
            ? `${dshName(snap.llmConfig.provider)} · ${snap.llmConfig.dshModel || '默认'}`
            : '未设置'
        const visionOk = Boolean(snap.vision?.enabled && snap.vision?.hasKey && snap.vision?.effectiveModel)
        const visionLabel = snap.vision?.vendor
          ? `${vendorName(snap.vision.vendor)} · ${snap.vision.effectiveModel || snap.vision.model || '默认'}`
          : snap.vision?.provider
            ? `${dshName(snap.vision.provider)} · ${snap.vision.effectiveModel || snap.vision.model || '默认'}`
            : snap.vision?.effectiveModel || '未配置'
        const wiredMeta = LOGIC_META.filter((meta) => meta.wired !== false)
        const profiles = snap.llmConfig?.profiles ?? []
        const wiredActive = wiredMeta.filter((meta) => profiles.find((row) => row.name === meta.name)?.active).length
        const openSuppliers = () => {
          this.setState({ tab: 'suppliers' })
          this.preloadAssignedModels(snap)
        }

        return h(
          'div',
          { className: 'bb-stack' },
          h(
            'div',
            { className: 'bb-saveBar' },
            h(
              'span',
              { className: 'bb-muted' },
              settingsDirty ? '有未保存的设置改动' : '改动表单后点右侧保存；滑杆会自动落盘',
            ),
            settingsDirty ? h(Chip, { children: '未保存', tone: 'warn' }) : null,
            note ? h(Chip, { children: note, tone: /失败|未生效|错误/.test(note) ? 'bad' : 'good' }) : null,
            h(
              'div',
              { className: 'bb-actions', style: { marginInlineStart: 'auto' } },
              snap.console?.url
                ? h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => window.open(snap.console.url, '_blank', 'noopener') }, '打开独立控制台')
                : null,
              h(
                'button',
                { type: 'button', className: 'bb-btn primary', disabled: Boolean(saving), onClick: this.saveSettings },
                saving || '保存设置',
              ),
            ),
          ),
          h(
            Card,
            { title: '模型与供应商', hint: '在「供应商」页集中管理 DSH 来源、自定义端点与视觉看图模型' },
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap', style: { marginBlockEnd: '10px' } },
              h(Chip, {
                children: `默认：${defaultLabel}`,
                tone: snap.llmConfig?.vendor || snap.llmConfig?.provider ? 'good' : '',
              }),
              h(Chip, {
                children: `视觉：${visionLabel}${snap.vision?.enabled === false ? '（已关闭）' : ''}`,
                tone: visionOk ? 'good' : snap.vision?.enabled ? 'warn' : '',
              }),
              h(Chip, { children: `核心逻辑 ${wiredActive}/${wiredMeta.length}`, tone: wiredActive ? 'on' : '' }),
            ),
            h(
              'div',
              { className: 'bb-logicSummary' },
              wiredMeta.map((meta) => {
                const row = profiles.find((item) => item.name === meta.name) ?? {}
                const sourceText = row.dsh && row.provider
                  ? dshName(row.provider)
                  : row.vendor
                    ? vendorName(row.vendor)
                    : row.source === 'local'
                      ? '本地布洛卡'
                      : '继承默认'
                return h(
                  'div',
                  { key: meta.name, className: 'bb-logicPill' },
                  h('strong', {}, meta.label),
                  h('span', { className: 'bb-muted' }, `${sourceText}${row.resolvedModel ? ' · ' + row.resolvedModel : ''}`),
                )
              }),
            ),
            h(
              'div',
              { className: 'bb-actions', style: { marginBlockStart: '10px' } },
              h('button', { type: 'button', className: 'bb-btn primary', onClick: openSuppliers }, '去供应商页配置'),
              h(
                'button',
                { type: 'button', className: 'bb-btn', disabled: this.state.busy, onClick: () => this.act('/settings', { useLlm: !snap.llm?.enabled }) },
                snap.llm?.enabled ? '切回本地布洛卡' : '启用真实 LLM',
              ),
            ),
          ),
          h(
            Card,
            { title: 'snowluma（QQ 感官与嘴）', hint: snow.mode === 'reverse' ? '反向 WS 监听模式 · 仅 snowluma' : 'OneBot HTTP + WS · 仅 snowluma' },
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap', style: { marginBlockEnd: '10px' } },
              snow.connected
                ? h(Chip, { children: `已连接 · ${snow.selfName || snow.selfId || 'QQ'}`, tone: 'good' })
                : h(Chip, { children: '未连接', tone: 'bad' }),
              h(Chip, { children: snow.mode === 'reverse' ? '反向 WS（wsClient 直连）' : '正向 WS', tone: 'on' }),
              h(Chip, { children: form.sendEnabled ? '允许发言' : '只读观察', tone: form.sendEnabled ? 'warn' : '' }),
              h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', style: { marginInlineStart: 'auto' }, onClick: () => this.testWs() }, '测试 WS 连接'),
            ),
            h(
              'div',
              { className: 'bb-formGrid' },
              h(
                'label',
                { className: 'bb-personaField' },
                h('span', { className: 'bb-muted' }, '固定白名单群（逗号分隔，不会自动退出焦点）'),
                h('input', { className: 'bb-input', value: form.allowGroups, placeholder: '123456789,987654321', onChange: (e) => this.setField({ allowGroups: e.target.value }) }),
              ),
              h(
                'label',
                { className: 'bb-personaField' },
                h('span', { className: 'bb-muted' }, 'snowluma 目录（留空 = 自动探测）'),
                h('input', { className: 'bb-input', value: form.configDir, placeholder: '留空自动找；也可填安装根目录/config', onChange: (e) => this.setField({ configDir: e.target.value }) }),
              ),
            ),
            h(
              'div',
              { className: 'bb-switchGrid' },
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.sendEnabled, onChange: (e) => this.setField({ sendEnabled: e.target.checked }) }), '允许真的发到 QQ'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.allowPrivate, onChange: (e) => this.setField({ allowPrivate: e.target.checked }) }), '允许私聊'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.stickers, onChange: (e) => this.setField({ stickers: e.target.checked }) }), '自动收藏和使用表情包'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeReact, onChange: (e) => this.setField({ pokeReact: e.target.checked }) }), '感知戳一戳'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeBack, onChange: (e) => this.setField({ pokeBack: e.target.checked }) }), '被戳回戳一下'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.pokeReply, onChange: (e) => this.setField({ pokeReply: e.target.checked }) }), '被戳可回表情包'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.recallEnabled, onChange: (e) => this.setField({ recallEnabled: e.target.checked }) }), '允许冲动撤回'),
              h('label', { className: 'bb-check' }, h('input', { type: 'checkbox', checked: form.outreachEnabled === true, onChange: (e) => this.setField({ outreachEnabled: e.target.checked }) }), '允许主动私聊分享（默认关）'),
            ),
            h('div', { className: 'bb-muted', style: { marginBlockStart: '6px' } }, snow.reason || '白名单为空 = 谁都不理；关闭「允许发到 QQ」时仅观察不发言'),
            h(
              'details',
              { className: 'bb-advanced' },
              h('summary', {}, '高级连接设置（正向 HTTP / WS 地址与 Token，反向 WS 通常无需填写）'),
              h(
                'div',
                { className: 'bb-formGrid', style: { marginBlockStart: '8px' } },
                h('label', { className: 'bb-personaField' }, h('span', { className: 'bb-muted' }, 'HTTP 地址'), h('input', { className: 'bb-input', value: form.httpBase ?? '', placeholder: snow.httpBase || 'http://127.0.0.1:3000（留空自动探测）', onChange: (e) => this.setField({ httpBase: e.target.value }) })),
                h('label', { className: 'bb-personaField' }, h('span', { className: 'bb-muted' }, 'HTTP token'), h('input', { className: 'bb-input', type: 'password', value: form.httpToken ?? '', placeholder: '留空 = 沿用已保存的', onChange: (e) => this.setField({ httpToken: e.target.value }) })),
                h('label', { className: 'bb-personaField' }, h('span', { className: 'bb-muted' }, 'WS 地址'), h('input', { className: 'bb-input', value: form.wsUrl ?? '', placeholder: snow.wsUrl || 'ws://127.0.0.1:3001/（留空自动探测）', onChange: (e) => this.setField({ wsUrl: e.target.value }) })),
                h('label', { className: 'bb-personaField' }, h('span', { className: 'bb-muted' }, 'WS token'), h('input', { className: 'bb-input', type: 'password', value: form.wsToken ?? '', placeholder: '留空 = 沿用已保存的', onChange: (e) => this.setField({ wsToken: e.target.value }) })),
              ),
            ),
          ),
          h(
            Card,
            { title: '行为调节', hint: '两个旋钮，拉满就是现在的样子；拖动后自动保存' },
            h(
              'div',
              { className: 'bb-tuneGrid' },
              h(
                'div',
                { className: 'bb-tune' },
                h(
                  'div',
                  { className: 'bb-tuneHead' },
                  h('strong', {}, '记忆力'),
                  h('span', { className: 'bb-muted' }, memoryLabel(form.tuning?.memoryStrength ?? 1)),
                ),
                h('input', {
                  type: 'range',
                  className: 'bb-slider',
                  min: '0',
                  max: '1',
                  step: '0.05',
                  value: form.tuning?.memoryStrength ?? 1,
                  onChange: (event) => {
                    const tuning = { ...(form.tuning ?? {}), memoryStrength: Number(event.target.value) }
                    this.setField({ tuning }, false)
                    this.queueTuningSave(tuning)
                  },
                }),
              ),
              h(
                'div',
                { className: 'bb-tune' },
                h(
                  'div',
                  { className: 'bb-tuneHead' },
                  h('strong', {}, '说话频率'),
                  h('span', { className: 'bb-muted' }, talkLabel(form.tuning?.talkativeness ?? 1)),
                ),
                h('input', {
                  type: 'range',
                  className: 'bb-slider',
                  min: '0',
                  max: '1',
                  step: '0.05',
                  value: form.tuning?.talkativeness ?? 1,
                  onChange: (event) => {
                    const tuning = { ...(form.tuning ?? {}), talkativeness: Number(event.target.value) }
                    this.setField({ tuning }, false)
                    this.queueTuningSave(tuning)
                  },
                }),
              ),
            ),
            h('div', { className: 'bb-muted', style: { marginBlockStart: '8px' } }, '记忆拉低＝只有刚才十几分钟清晰；频率拉低＝更容易装死。都不改四定律，只改这个人的参数。'),
          ),
          h(
            Card,
            { title: '过去的经历（传记）', hint: '需要彻底重建她的人生时再展开编辑' },
            h(
              'details',
              {
                className: 'bb-advanced',
                onToggle: (e) => { if (e.currentTarget?.open && !this.state.bio) this.loadBio() },
              },
              h('summary', {}, bio ? `展开编辑传记（${(bio.events ?? []).length} 个事件${bioDirty ? ' · 未保存' : ''}）` : '展开并载入传记编辑器'),
              !bio
                ? h('div', { style: { marginBlockStart: '8px' } }, h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: this.loadBio }, '载入传记'))
                : h(
                    'div',
                    { className: 'bb-bio' },
                    h(Field, { label: '名字' }, h('input', { className: 'bb-input', value: bio.name ?? '', onChange: (e) => this.setState({ bio: { ...bio, name: e.target.value }, bioDirty: true }) })),
                    h(Field, { label: '一句话' }, h('input', { className: 'bb-input', value: bio.oneLine ?? '', onChange: (e) => this.setState({ bio: { ...bio, oneLine: e.target.value }, bioDirty: true }) })),
                    h(Field, { label: '核心创伤' }, h('input', { className: 'bb-input', value: bio.coreWound ?? '', onChange: (e) => this.setState({ bio: { ...bio, coreWound: e.target.value }, bioDirty: true }) })),
                    (bio.events ?? []).map((event, index) =>
                      h(
                        'div',
                        { key: index, className: 'bb-bioRow' },
                        h('div', { className: 'bb-inline' },
                          h('input', { className: 'bb-input bb-bioAge', type: 'number', step: '0.1', value: event.age ?? 0, onChange: (e) => this.updateEvent(index, { age: Number(e.target.value) }) }),
                          h('input', { className: 'bb-input', value: event.title ?? '', placeholder: '标题', onChange: (e) => this.updateEvent(index, { title: e.target.value }) }),
                          h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.setState({ bio: { ...bio, events: bio.events.filter((_, i) => i !== index) }, bioDirty: true }) }, '删'),
                        ),
                        h('textarea', { className: 'bb-textarea', rows: 2, value: event.narrative ?? '', onChange: (e) => this.updateEvent(index, { narrative: e.target.value }) }),
                        h('div', { className: 'bb-inline bb-inline--wrap' },
                          h('span', { className: 'bb-muted' }, '效价'),
                          h('input', { className: 'bb-input bb-bioNum', type: 'number', step: '0.1', min: '-1', max: '1', value: event.valence ?? 0, onChange: (e) => this.updateEvent(index, { valence: Number(e.target.value) }) }),
                          h('span', { className: 'bb-muted' }, '唤醒'),
                          h('input', { className: 'bb-input bb-bioNum', type: 'number', step: '0.1', min: '0', max: '1', value: event.arousal ?? 0, onChange: (e) => this.updateEvent(index, { arousal: Number(e.target.value) }) }),
                          h('span', { className: 'bb-muted' }, '影响'),
                          BIO_IMPACT_KEYS.map((key) => h('input', { key, className: 'bb-input bb-bioNum', type: 'number', step: '0.01', title: key, value: event.impact?.[key] ?? 0, onChange: (e) => this.updateEvent(index, { impact: { ...(event.impact ?? {}), [key]: Number(e.target.value) } }) })),
                        ),
                      ),
                    ),
                    h('div', { className: 'bb-actions' },
                      h('button', { type: 'button', className: 'bb-btn', onClick: () => this.setState({ bio: { ...bio, events: [...(bio.events ?? []), { age: (bio.events?.at(-1)?.age ?? 0) + 1, title: '新的事件', narrative: '', valence: 0, arousal: 0.4, impact: {}, tags: [] }] }, bioDirty: true }) }, '加一个事件'),
                      h('button', { type: 'button', className: 'bb-btn primary', disabled: !bioDirty, onClick: this.saveBio }, '保存并重建'),
                    ),
                  ),
            ),
          ),
        )
      }

      updateEvent(index, patch) {
        this.setState((prev) => ({
          bio: { ...prev.bio, events: prev.bio.events.map((event, i) => (i === index ? { ...event, ...patch } : event)) },
          bioDirty: true,
        }))
      }

      render() {
        const t = this.t()
        const { snap, tab, error, loadError, toast } = this.state
        if (!snap) {
          return h(
            'div',
            { className: 'bb-panel bb-mind' },
            h(
              'div',
              { className: 'bb-empty' },
              h('div', { className: 'bb-emptyMark' }, h(BibaoIcon, { size: 34 })),
              h('p', { className: 'bb-emptyTitle' }, loadError ? t('failedLoad') : t('waking')),
              loadError ? h('pre', { className: 'bb-pre', role: 'alert' }, loadError) : null,
              h('button', { type: 'button', className: 'bb-btn', onClick: this.load }, t('retry')),
            ),
          )
        }
        const tabGroups = [
          [
            ['brain', t('tabBrain')],
            ['talk', t('tabTalk')],
            ['memory', t('tabMemory')],
            ['groups', t('tabGroups')],
            ['gate', t('tabGate')],
          ],
          [
            ['persona', '人物'],
            ['friends', '好友'],
            ['owner', '主人'],
          ],
          [
            ['senses', '感官'],
            ['suppliers', '供应商'],
            ['settings', t('tabSettings')],
            ['usage', '用量'],
          ],
        ]
        const snow = snap.snow ?? {}
        return h(
          'div',
          { className: 'bb-panel bb-mind' },
          h(
            'header',
            { className: 'bb-head' },
            h('div', { className: 'bb-mark' }, h(BibaoIcon, { size: 30 })),
            h(
              'div',
              { className: 'bb-heroText' },
              h('div', { className: 'bb-inline' }, h('h1', { className: 'bb-title' }, snap.identity.name), h(Chip, { children: 'v1.0.0', tone: 'on' })),
              h('p', { className: 'bb-sub' }, snap.identity.oneLine || t('subtitle')),
            ),
            h(
              'div',
              { className: 'bb-chips' },
              snow.connected
                ? h(Chip, { children: `QQ 在线 · ${snow.mode === 'reverse' ? '反向 WS' : '正向 WS'}`, tone: 'good' })
                : h(Chip, { children: snap.gate?.allPassed ? 'Phase 2 就绪' : t('phase1'), tone: 'on' }),
              h(Chip, { children: `${t('clock')} ${snap.clock.label}` }),
              h(Chip, {
                children: `${snap.neuro.moodLabel} · 皮质醇 ${pct(snap.neuro.hormones.find((item) => item.key === 'cortisol')?.value ?? 0)}`,
                tone: snap.workspace.hijacked ? 'bad' : '',
              }),
              h(Chip, { children: snap.llm?.enabled ? t('llmOn') : t('llmOff'), tone: snap.llm?.enabled ? 'good' : '' }),
              snap.llm?.lastError
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'bb-chip bad bb-chipBtn',
                      title: snap.llm.lastError,
                      onClick: () => {
                        this.setState({ tab: 'suppliers' })
                        this.preloadAssignedModels(snap)
                      },
                    },
                    '语言区降级：' + snap.llm.lastError.slice(0, 24) + '（点此排查）',
                  )
                : null,
            ),
          ),
          loadError ? h('div', { className: 'bb-inline' }, h('div', { className: 'bb-error', role: 'alert' }, t('failedLoad') + ' · ' + loadError), h('button', { type: 'button', className: 'bb-btn', onClick: this.load }, t('retry'))) : null,
          error ? h('div', { className: 'bb-inline' }, h('div', { className: 'bb-error', role: 'alert' }, error), h('button', { type: 'button', className: 'bb-btn', onClick: () => this.setState({ error: '' }) }, t('close'))) : null,
          h(
            'nav',
            { className: 'bb-tabs', role: 'tablist' },
            tabGroups.flatMap((group, gi) => [
              ...(gi > 0 ? [h('span', { key: `sep-${gi}`, className: 'bb-tabSep', 'aria-hidden': 'true' })] : []),
              ...group.map(([key, label]) =>
                h(
                  'button',
                  {
                    key,
                    type: 'button',
                    role: 'tab',
                    'aria-selected': tab === key,
                    className: `bb-tab${tab === key ? ' is-active' : ''}`,
                    onClick: () => {
                      this.setState({ tab: key })
                      if (key === 'memory' && !this.state.memData && !this.state.memLoading) this.loadMemory()
                      if (key === 'groups') this.loadGroups()
                      if (key === 'suppliers') this.preloadAssignedModels(snap)
                    },
                  },
                  label,
                ),
              ),
            ]),
          ),
          h(
            Boundary,
            { key: `b-${tab}`, label: tab },
            tab === 'brain' ? this.renderBrain(t, snap) : null,
            tab === 'talk' ? this.renderTalk(t, snap) : null,
            tab === 'memory' ? this.renderMemory(t) : null,
            tab === 'groups' ? this.renderGroups(t, snap) : null,
            tab === 'gate' ? this.renderGate(t, snap) : null,
            tab === 'settings' ? this.renderSettings(t, snap) : null,
            tab === 'owner' ? h(OwnerPanel, { snap }) : null,
            tab === 'usage' ? h(UsagePanel, { t }) : null,
            tab === 'senses' ? h(SensesPanel, { t, snap, onGoSuppliers: () => { this.setState({ tab: 'suppliers' }); this.preloadAssignedModels(snap) } }) : null,
            tab === 'suppliers' ? this.renderSuppliers(t, snap) : null,
            tab === 'persona' ? h(PersonaPanel, { t, snap, onApplied: (nextSnap) => this.setState({ bio: null, bioDirty: false, ...(nextSnap ? { snap: nextSnap } : {}) }) }) : null,
            tab === 'friends' ? h(FriendsPanel, { t, snap }) : null,
          ),
          toast ? h('div', { className: 'bb-toast', role: 'status' }, toast) : null,
        )
      }
    }



    /* ------------------------------------------------------------------ */
    /* 表情包收藏夹                                                        */
    /* ------------------------------------------------------------------ */

    const STICKER_CATEGORY_LABELS = { common: '常用', default: '默认', dusty: '吃灰' }

    class StickersPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = {
          items: [],
          stats: { count: 0, used: 0, byCategory: { common: 0, default: 0, dusty: 0 } },
          filter: 'all',
          note: '',
          busy: false,
          editingId: '',
          draftGist: '',
          draftMood: '日常',
          activity: null,
        }
        this.load = this.load.bind(this)
        this.remove = this.remove.bind(this)
        this.send = this.send.bind(this)
        this.setCategory = this.setCategory.bind(this)
      }

      startEdit(item) {
        this.setState({ editingId: item.id, draftGist: item.gist ?? '', draftMood: item.mood || '日常' })
      }

      async saveEdit(item) {
        this.setState({ busy: true })
        try {
          await request('/stickers', {
            method: 'POST',
            body: JSON.stringify({ update: { id: item.id, gist: this.state.draftGist, mood: this.state.draftMood } }),
          })
          if (!this.alive) return
          this.setState({ busy: false, editingId: '', note: '描述已更新' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '更新失败：' + error.message })
        }
      }

      componentDidMount() {
        this.alive = true
        this.load()
        this.timer = setInterval(this.load, 10000)
      }

      componentWillUnmount() {
        this.alive = false
        if (this.timer) clearInterval(this.timer)
      }

      async load() {
        try {
          const data = await request('/stickers')
          if (this.alive) {
            this.setState({
              items: data.items ?? [],
              activity: data.activity ?? null,
              stats: data.stats ?? { count: 0, used: 0, byCategory: { common: 0, default: 0, dusty: 0 } },
            })
          }
        } catch (error) {
          if (this.alive) this.setState({ note: '读取失败：' + error.message })
        }
      }

      async setCategory(item, category) {
        this.setState({ busy: true })
        try {
          await request('/stickers', {
            method: 'POST',
            body: JSON.stringify({ update: { id: item.id, category } }),
          })
          if (!this.alive) return
          this.setState({ busy: false, note: `已移到「${STICKER_CATEGORY_LABELS[category]}」` })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '分类失败：' + error.message })
        }
      }

      async remove(item) {
        this.setState({ busy: true })
        try {
          await request('/stickers', { method: 'POST', body: JSON.stringify({ remove: item.id }) })
          if (!this.alive) return
          this.setState({ busy: false, note: '删掉了一张' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '删除失败：' + error.message })
        }
      }

      async send(item) {
        this.setState({ busy: true })
        try {
          await request('/stickers', { method: 'POST', body: JSON.stringify({ send: item.id }) })
          if (!this.alive) return
          this.setState({ busy: false, note: '发出去了' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '发送失败：' + error.message })
        }
      }

      async importFiles(event) {
        const files = Array.from(event.target.files ?? []).slice(0, 10)
        event.target.value = ''
        if (!files.length) return
        this.setState({ busy: true, note: `导入 0/${files.length}…` })
        let done = 0
        let failed = 0
        let lastError = ''
        for (const file of files) {
          try {
            const dataUrl = await shrinkImage(file, 320)
            const res = await request('/stickers/import', { method: 'POST', body: JSON.stringify({ dataUrl, name: file.name }) })
            if (res?.item) done += 1
            else {
              failed += 1
              lastError = '服务器没有返回收藏项'
            }
          } catch (error) {
            failed += 1
            lastError = error?.message ?? String(error)
          }
          if (this.alive) this.setState({ note: `导入 ${done + failed}/${files.length}…` })
        }
        if (!this.alive) return
        this.setState({
          busy: false,
          note: `导入完成：成功 ${done} 张${failed ? `，失败 ${failed} 张${lastError ? `（${lastError}）` : ''}` : ''}`,
        })
        await this.load()
      }

      render() {
        const { items, stats, filter, note, busy, editingId, draftGist, draftMood, activity } = this.state
        const counts = stats.byCategory ?? { common: 0, default: 0, dusty: 0 }
        const visible = filter === 'all' ? items : items.filter((item) => (item.category ?? 'default') === filter)
        return h(
          Card,
          {
            title: '表情包收藏',
            hint: `共 ${stats.count} 张 · 常用 ${counts.common ?? 0} · 默认 ${counts.default ?? 0} · 吃灰 ${counts.dusty ?? 0}`,
          },
          activity ? h('div', { className: 'bb-muted', role: 'status' },
            h('div', {}, activity.connected
              ? activity.enabled ? '自动收藏已开启' : '自动收藏已关闭'
              : 'QQ 未连接，请在「设置」检查 SnowLuma'),
            h('div', {}, '本次运行收到 ' + activity.received + ' 张候选，收藏 ' + activity.saved + ' 张，发送 ' + activity.sent + ' 张'),
            activity.enabled && !activity.sources ? h('div', {}, '添加白名单群或启用私聊后可收藏') : null,
            !activity.sendEnabled ? h('div', {}, '当前是只读观察，可收藏表情包。') : null,
            activity.lastCollectError ? h('div', { className: 'bb-error' }, activity.lastCollectError) : null,
            activity.lastSendError ? h('div', { className: 'bb-error' }, activity.lastSendError) : null,
          ) : null,
          note ? h('div', { className: 'bb-muted', role: 'status' }, note) : null,
          h(
            'div',
            { className: 'bb-inline bb-inline--wrap' },
            ['all', 'common', 'default', 'dusty'].map((key) =>
              h(
                'button',
                {
                  key,
                  type: 'button',
                  className: `bb-btn bb-btn--tiny${filter === key ? ' primary' : ''}`,
                  onClick: () => this.setState({ filter: key }),
                },
                key === 'all' ? `全部 ${stats.count}` : `${STICKER_CATEGORY_LABELS[key]} ${counts[key] ?? 0}`,
              ),
            ),
            h('span', { className: 'bb-muted' }, '常用/吃灰会随使用自动调整；手动移动后不再自动改'),
          ),
          h(
            'div',
            { className: 'bb-actions' },
            h(
              'label',
              { className: 'bb-btn primary bb-btn--tiny', style: { cursor: 'pointer' } },
              '导入表情包',
              h('input', {
                type: 'file',
                accept: 'image/*',
                multiple: true,
                style: { display: 'none' },
                disabled: busy,
                onChange: (event) => this.importFiles(event),
              }),
            ),
            h('span', { className: 'bb-muted' }, activity?.vision ? '一次最多 10 张，视觉可补充描述' : '一次最多 10 张，导入后可补充描述和情绪'),
          ),
          visible.length
            ? h(
                'div',
                { className: 'bb-stickers' },
                visible
                  .slice()
                  .reverse()
                  .map((item) =>
                    h(
                      'div',
                      { key: item.id, className: 'bb-sticker' },
                      h('img', { className: 'bb-stickerImg', src: `/api/bibao/stickers/file?id=${item.id}`, alt: item.gist, loading: 'lazy' }),
                      editingId === item.id
                        ? h('input', {
                            className: 'bb-input',
                            value: draftGist,
                            maxLength: 30,
                            onChange: (event) => this.setState({ draftGist: event.target.value }),
                            onKeyDown: (event) => {
                              if (event.key === 'Enter' && !event.nativeEvent?.isComposing && event.keyCode !== 229) this.saveEdit(item)
                              if (event.key === 'Escape') this.setState({ editingId: '', draftGist: '' })
                            },
                          })
                        : h('div', { className: 'bb-stickerGist' }, item.gist || '（没有描述）'),
                      editingId === item.id ? h('select', {
                        className: 'bb-select', 'aria-label': '表情情绪', value: draftMood,
                        onChange: (event) => this.setState({ draftMood: event.target.value }),
                      }, ['日常', '笑', '无语', '安慰', '生气', '可爱'].map(mood => h('option', { key: mood, value: mood }, mood))) : null,
                      item.privateOnly ? h('div', { className: 'bb-muted' }, '仅原私聊') : null,
                      h(
                        'div',
                        { className: 'bb-inline' },
                        h(Chip, { children: item.mood || '日常' }),
                        h(Chip, {
                          children: STICKER_CATEGORY_LABELS[item.category ?? 'default'],
                          tone: item.category === 'common' ? 'good' : item.category === 'dusty' ? 'idle' : '',
                        }),
                        h('span', { className: 'bb-muted' }, `用 ${item.uses ?? 0} 次`),
                      ),
                      h(
                        'div',
                        { className: 'bb-inline' },
                        h('span', { className: 'bb-muted' }, '归类'),
                        ['common', 'default', 'dusty'].map((category) =>
                          h(
                            'button',
                            {
                              key: category,
                              type: 'button',
                              className: `bb-btn bb-btn--tiny${(item.category ?? 'default') === category ? ' primary' : ''}`,
                              disabled: busy,
                              onClick: () => this.setCategory(item, category),
                            },
                            STICKER_CATEGORY_LABELS[category],
                          ),
                        ),
                      ),
                      h(
                        'div',
                        { className: 'bb-inline' },
                        editingId === item.id
                          ? [
                              h('button', { key: 'save', type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy, onClick: () => this.saveEdit(item) }, '保存'),
                              h('button', { key: 'cancel', type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy, onClick: () => this.setState({ editingId: '', draftGist: '' }) }, '取消'),
                            ]
                          : h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy, onClick: () => this.startEdit(item) }, '改描述'),
                        h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy || item.privateOnly || (activity && !activity.manualAvailable), title: '发送到首个白名单焦点群', onClick: () => this.send(item) }, '发到群里'),
                        h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', disabled: busy, onClick: () => this.remove(item) }, '删掉'),
                      ),
                    ),
                  ),
              )
            : h('div', { className: 'bb-muted' }, items.length ? '这个分类下还没有表情包。' : '收藏夹为空。QQ 接通后可从白名单焦点群收集，也可以先导入。'),
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* 人物：配置 → 生成 → 审核 → 应用                                      */
    /* ------------------------------------------------------------------ */

    class PersonaPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = {
          seed: { name: '', ageNow: 22, city: '', occupation: '', tone: '', wound: '', userName: '', userRelation: '', brief: '' },
          draft: null,
          draftId: '',
          busy: false,
          note: '',
        }
        this.edit = this.edit.bind(this)
        this.generate = this.generate.bind(this)
        this.apply = this.apply.bind(this)
      }

      componentDidMount() {
        this.alive = true
      }

      componentWillUnmount() {
        this.alive = false
      }

      edit(field, value) {
        this.setState((prev) => ({ seed: { ...prev.seed, [field]: value } }))
      }

      async generate() {
        const seed = this.state.seed
        const brief = String(seed.brief || '').trim()
        const payload = {
          name: seed.name || undefined,
          ageNow: seed.ageNow || undefined,
          city: seed.city || undefined,
          occupation: seed.occupation || undefined,
          tone: seed.tone || undefined,
          wound: seed.wound || undefined,
          userName: seed.userName || undefined,
          userRelation: seed.userRelation || undefined,
          oneLine: brief && brief.length <= 60 ? brief : undefined,
          canon: brief.length > 60 ? brief.slice(0, 2400) : undefined,
        }
        if (brief && brief.length <= 60) payload.tone = [payload.tone, brief].filter(Boolean).join('，')
        this.setState({ busy: true, note: '生成中…（十几秒）' })
        try {
          const data = await request('/biography/generate', { method: 'POST', body: JSON.stringify({ seed: payload }) })
          if (!this.alive) return
          const warn = data.warnings && data.warnings.length ? ' · ' + data.warnings[0] : ''
          this.setState({
            draft: data.persona,
            draftId: data.draftId || '',
            busy: false,
            note: (data.source === 'ai' ? 'AI 生成' : '模板生成') + warn,
          })
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '失败：' + error.message })
        }
      }

      async apply(mode) {
        if (!this.state.draft) return
        this.setState({ busy: true, note: '应用中…' })
        try {
          const data = await request('/biography/apply', {
            method: 'POST',
            body: JSON.stringify({ draftId: this.state.draftId, mode: mode }),
          })
          if (!this.alive) return
          const added = data.result ? data.result.added || 0 : 0
          this.setState({
            busy: false,
            draft: null,
            note: data.result && data.result.mode === 'rebuild' ? '已按新人生重建' : '已补进 ' + added + ' 条经历',
          })
          this.props.onApplied?.(data.snapshot ?? null)
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: '应用失败：' + error.message })
        }
      }

      render() {
        const { seed, draft, busy, note } = this.state
        const fields = [
          ['name', '名字（必填）'],
          ['ageNow', '现在年龄（必填）'],
          ['city', '城市（可选）'],
          ['occupation', '职业（可选）'],
          ['tone', '性格气质（可选）'],
          ['wound', '核心伤口（可选）'],
          ['userName', '你怎么称呼（可选）'],
          ['userRelation', '你和她的关系（可选）'],
        ]
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: '人物经历（AI 生成）', hint: '填好配置 → 生成 → 审核 → 应用' },
            h('div', { className: 'bb-inline' },
              h('button', { type: 'button', className: 'bb-btn primary', disabled: !this.props.snap?.console?.url, onClick: () => { const url = this.props.snap?.console?.url; if (!url) return; const page = new URL(url); page.searchParams.set('view', 'distill'); window.open(page.toString(), '_blank', 'noopener') } }, '打开蒸馏工作台'),
              h('span', { className: 'bb-muted' }, '材料、后台任务、审核结果独立分区；可关闭工作台等待'),
            ),
            h('details', { className: 'bb-details' },
              h('summary', {}, '在当前页展开蒸馏工作台'),
              h('p', { className: 'bb-muted' }, '提炼人生经历、性格、说话方式与回复习惯。先预览素材，再调用已配置模型，审核后应用。'),
              h('iframe', { src: API + '/biography/distill/ui', title: '蒸馏人生导入与审核', loading: 'lazy', className: 'bb-workspaceFrame' }),
            ),
            h(
              'div',
              { className: 'bb-personaGrid' },
              fields.map((item) =>
                h(
                  'label',
                  { key: item[0], className: 'bb-personaField' },
                  h('span', { className: 'bb-muted' }, item[1]),
                  h('input', {
                    className: 'bb-input',
                    type: item[0] === 'ageNow' ? 'number' : 'text',
                    value: seed[item[0]],
                    onChange: (event) => this.edit(item[0], item[0] === 'ageNow' ? Number(event.target.value) : event.target.value),
                  }),
                ),
              ),
            ),
            h('textarea', {
              className: 'bb-textarea',
              rows: 4,
              placeholder: '补充：一句话设定，或直接粘贴小说片段 / 人物小传（超过 60 字按原著设定生成）',
              value: seed.brief,
              onChange: (event) => this.edit('brief', event.target.value),
            }),
            h(
              'div',
              { className: 'bb-actions' },
              h('button', { type: 'button', className: 'bb-btn primary', disabled: busy, onClick: this.generate }, busy ? '处理中…' : '生成一版'),
              draft ? h('button', { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => this.apply('merge') }, '应用（只补新经历）') : null,
              draft ? h('button', { type: 'button', className: 'bb-btn', disabled: busy, onClick: () => this.apply('rebuild') }, '应用并重建') : null,
              note ? h('span', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,
            ),
          ),
          draft
            ? h(
                Card,
                { title: '审核这一版', hint: draft.events.length + ' 条经历 · ' + draft.relations.length + ' 段关系' },
                h('div', { className: 'bb-muted' }, draft.oneLine || ''),
                h(
                  'div',
                  { className: 'bb-personaList' },
                  draft.events.map((event, index) =>
                    h(
                      'div',
                      { key: index, className: 'bb-a9' },
                      h(Chip, { children: event.age + ' 岁' }),
                      h('span', {}, event.title + '｜' + String(event.narrative).slice(0, 30) + '…'),
                      h('span', { className: 'bb-muted' }, event.valence >= 0 ? '好感' : '难受'),
                    ),
                  ),
                ),
                h(
                  'div',
                  { className: 'bb-personaList', style: { marginBlockStart: '8px' } },
                  draft.relations.map((row) =>
                    h(
                      'div',
                      { key: row.name, className: 'bb-a9' },
                      h(Chip, { children: row.name }),
                      h('span', { className: 'bb-muted' }, '好感 ' + row.intimacy + ' · 信任 ' + row.trust + ' · 敬畏 ' + row.powerFear),
                      h('span', { className: 'bb-muted' }, row.impression),
                    ),
                  ),
                ),
              )
            : null,
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* 好友管理：只有真的加过好友的人才会出现在这里                          */
    /* ------------------------------------------------------------------ */

        /* ------------------------------------------------------------------ */
    /* 游戏：手部服务状态 + 自动下棋开关 + 实时日志                          */
    /* ------------------------------------------------------------------ */

    class GamePanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = { auto: null, shop: null, note: '', busy: false }
        this.refresh = this.refresh.bind(this)
        this.toggle = this.toggle.bind(this)
        this.shopNow = this.shopNow.bind(this)
        this.park = this.park.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.refresh()
        this.timer = setInterval(() => this.refresh(), 5000)
      }

      componentWillUnmount() {
        this.alive = false
        if (this.timer) clearInterval(this.timer)
      }

      async refresh() {
        try {
          const auto = await request('/game/auto')
          if (this.alive) this.setState((prev) => ({ auto, auto_prev: prev.auto }))
        } catch (error) {
          if (this.alive) this.setState({ note: '自动循环读取失败：' + error.message })
        }
      }

      async toggle() {
        const running = this.state.auto?.running
        this.setState({ busy: true })
        try {
          const data = await request('/game/auto', { method: 'POST', body: JSON.stringify(running ? { stop: true } : {}) })
          this.setState({ busy: false, note: data.running ? '已开始自动下棋' : '已停止' })
          await this.refresh()
        } catch (error) {
          this.setState({ busy: false, note: '失败：' + error.message })
        }
      }

      async shopNow() {
        this.setState({ busy: true, note: '正在看商店…' })
        try {
          const data = await request('/game/shop', { method: 'POST', body: '{}' })
          this.setState({ busy: false, shop: data, note: data.cards?.length ? `看到 ${data.cards.length} 张卡，金币 ${data.gold}` : '没看到商店（可能不是备战期）' })
        } catch (error) {
          this.setState({ busy: false, note: '失败：' + error.message + '（手部服务启动了吗？）' })
        }
      }

      async park() {
        this.setState({ busy: true, note: '把鼠标停到第一张卡…' })
        try {
          const shop = this.state.shop ?? (await request('/game/shop', { method: 'POST', body: '{}' }))
          const first = shop.cards?.[0]
          if (!first) throw new Error('没读到商店卡')
          await request('/game/act', { method: 'POST', body: JSON.stringify({ actions: [{ type: 'move', x: first.x, y: first.y }] }) })
          this.setState({ busy: false, note: `已停在 (${first.x}, ${first.y})，你看一眼准不准` })
        } catch (error) {
          this.setState({ busy: false, note: '失败：' + error.message })
        }
      }

      render() {
        const { auto, shop, note, busy } = this.state
        const running = Boolean(auto?.running)
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: '自动下棋', hint: '跑在插件里，你不看着也会继续' },
            h(
              'div',
              { className: 'bb-inline' },
              h(Chip, { children: running ? '运行中' : '已停止', tone: running ? 'good' : '' }),
              h(Chip, { children: `第 ${auto?.step ?? 0} 步` }),
              h(Chip, { children: `买过 ${auto?.bought ?? 0} 张` }),
              auto?.lastError ? h(Chip, { children: '错误', tone: 'bad' }) : null,
            ),
            h(
              'div',
              { className: 'bb-actions' },
              h('button', { type: 'button', className: 'btn bb-btn primary', disabled: busy, onClick: this.toggle }, running ? '停止' : '开始自动下棋'),
              h('button', { type: 'button', className: 'bb-btn', disabled: busy, onClick: this.shopNow }, '看一眼商店'),
              h('button', { type: 'button', className: 'bb-btn', disabled: busy, onClick: this.park }, '校准：停到第一张卡'),
            ),
            note ? h('div', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,
            auto?.lastError ? h('div', { className: 'bb-error' }, auto.lastError) : null,
          ),
          shop
            ? h(
                Card,
                { title: '刚才看到的商店', hint: shop.file ? '截图已存盘' : '' },
                h('div', { className: 'bb-inline' }, h(Chip, { children: `金币 ${shop.gold ?? '?'}` })),
                (shop.cards ?? []).map((card) =>
                  h('div', { key: card.slot, className: 'bb-a9' },
                    h(Chip, { children: `#${card.slot + 1}` }),
                    h('span', {}, card.name || '（没读出名字）'),
                    h('span', { className: 'bb-muted' }, `${card.x},${card.y}`),
                  ),
                ),
              )
            : null,
          h(
            Card,
            { title: '手部服务', hint: '需要你先启动一次' },
            h('p', { className: 'bb-quote' }, '插件会自动启动手部服务（每 30 秒探活一次），你不用手动开。它跑在 127.0.0.1:8788，负责截图和鼠标键盘；如果一直起不来，点下面的按钮重试。'),
            h('div', { className: 'bb-actions' },
              h('button', { type: 'button', className: 'bb-btn', onClick: async () => {
                try {
                  const data = await request('/game/hands', { method: 'POST', body: '{}' })
                  this.setState({ note: data.alive ? '手部服务已就绪' : '还是没起来，看看 bin/hands-server.ps1 是不是被杀软拦了' })
                } catch (error) {
                  this.setState({ note: '启动失败：' + error.message })
                }
              } }, '启动 / 重启手部服务'),
            ),
            auto?.log?.length
              ? h('div', { className: 'bb-list' },
                  auto.log.slice(-8).reverse().map((entry, index) =>
                    h('div', { key: index, className: 'bb-a9' },
                      h('span', { className: 'bb-muted' }, `第 ${entry.step} 步`),
                      h('span', {}, entry.error ? `错误：${entry.error}` : `${entry.scene ?? '?'} · 金币 ${entry.gold ?? '?'} · 卡 ${entry.cards ?? 0}`),
                    ),
                  ),
                )
              : h('div', { className: 'bb-muted' }, '还没有运行记录'),
          ),
        )
      }
    }

class FriendsPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = { friends: [], draft: {}, note: '', busy: false, error: '' }
        this.dirtyIds = new Set()
        this.load = this.load.bind(this)
        this.edit = this.edit.bind(this)
        this.save = this.save.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.load()
        this.timer = setInterval(this.load, 5000)
      }

      componentWillUnmount() {
        this.alive = false
        if (this.timer) clearInterval(this.timer)
      }

      async load(force = false) {
        // 手动编辑/保存期间不要覆盖正在编辑的好友
        if (!force && (this.dirtyIds.size > 0 || this.state.busy)) return
        try {
          const data = await request('/friends')
          if (!this.alive) return
          const friends = data.friends ?? []
          this.setState((prev) => {
            const draft = {}
            for (const row of friends) {
              if (this.dirtyIds.has(row.id) && prev.draft[row.id]) {
                draft[row.id] = prev.draft[row.id]
              } else {
                const rawPf = Number(row.powerFear ?? 0)
                draft[row.id] = {
                  intimacy: row.intimacy,
                  trust: row.trust,
                  powerFear: rawPf <= 1 ? Math.round(rawPf * 100) : Math.round(rawPf),
                  impression: row.impression,
                }
              }
            }
            return { friends, draft, error: '' }
          })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      edit(id, patch) {
        this.dirtyIds.add(id)
        this.setState((prev) => ({ draft: { ...prev.draft, [id]: { ...(prev.draft[id] ?? {}), ...patch } } }))
      }

      async save(row) {
        const draft = this.state.draft[row.id] ?? {}
        this.setState({ busy: true, note: '', error: '' })
        try {
          const pfPct = Number(draft.powerFear ?? 0)
          await request('/friends', {
            method: 'POST',
            body: JSON.stringify({
              id: row.id,
              intimacy: Number(draft.intimacy),
              trust: Number(draft.trust),
              // 认知引擎使用 [0, 1] 量纲，滑杆用 0–100 百分比
              powerFear: Math.max(0, Math.min(1, pfPct / 100)),
              impression: String(draft.impression ?? ''),
            }),
          })
          if (!this.alive) return
          this.dirtyIds.delete(row.id)
          this.setState({ busy: false, note: `已更新 ${row.name}` })
          await this.load(true)
        } catch (error) {
          if (this.alive) this.setState({ busy: false, error: error.message })
        }
      }

      render() {
        const { friends, draft, note, busy, error } = this.state
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: '好友管理', hint: `共 ${friends.length} 人 · 聊过 10 条以上自动进入；数值平时由她自己长，这里只做校准` },
            note ? h('div', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,
            error ? h('div', { className: 'bb-error' }, error) : null,
            friends.length
              ? friends.map((row) => {
                  const value = draft[row.id] ?? {}
                  return h(
                    'div',
                    { key: row.id, className: 'bb-friend' },
                    h(
                      'div',
                      { className: 'bb-inline bb-inline--wrap' },
                      h('strong', {}, row.name),
                      h('span', { className: 'bb-friendId' }, row.account ?? row.id),
                      h('span', { className: 'bb-muted' }, `聊过 ${row.interactions} 次`),
                      row.friendSource === 'self' ? h(Chip, { children: '她自己记的' }) : null,
                      row.boundaryHits > 0 ? h(Chip, { children: `越界 ${row.boundaryHits} 次`, tone: 'bad' }) : null,
                      row.tags?.length ? h(Chip, { children: row.tags[0] }) : null,
                    ),
                    h(
                      'label',
                      { className: 'bb-friendRow' },
                      h('span', { className: 'bb-muted' }, `好感 ${Number(value.intimacy ?? 0).toFixed(1)}`),
                      h('input', {
                        type: 'range',
                        className: 'bb-slider',
                        min: '-50',
                        max: '100',
                        step: '1',
                        value: value.intimacy ?? 0,
                        onChange: (event) => this.edit(row.id, { intimacy: Number(event.target.value) }),
                      }),
                    ),
                    h(
                      'label',
                      { className: 'bb-friendRow' },
                      h('span', { className: 'bb-muted' }, `信任 ${Math.round(value.trust ?? 0)}`),
                      h('input', {
                        type: 'range',
                        className: 'bb-slider',
                        min: '0',
                        max: '100',
                        step: '1',
                        value: value.trust ?? 0,
                        onChange: (event) => this.edit(row.id, { trust: Number(event.target.value) }),
                      }),
                    ),
                    h(
                      'label',
                      { className: 'bb-friendRow' },
                      h('span', { className: 'bb-muted' }, `敬畏 ${Math.round(value.powerFear ?? 0)}`),
                      h('input', {
                        type: 'range',
                        className: 'bb-slider',
                        min: '0',
                        max: '100',
                        step: '1',
                        value: value.powerFear ?? 0,
                        onChange: (event) => this.edit(row.id, { powerFear: Number(event.target.value) }),
                      }),
                    ),
                    h('input', {
                      className: 'bb-input',
                      placeholder: '她对这个人的印象（一句话）',
                      value: value.impression ?? '',
                      onChange: (event) => this.edit(row.id, { impression: event.target.value }),
                    }),
                    h(
                      'div',
                      { className: 'bb-actions' },
                      h(
                        'button',
                        { type: 'button', className: 'bb-btn primary', disabled: busy, onClick: () => this.save(row) },
                        '保存这个人',
                      ),
                    ),
                  )
                })
              : h('div', { className: 'bb-muted' }, '还没有她自己记住的人。等和谁聊过 10 条以上，就会自动出现在这里。'),
          ),
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* 主人面板                                                            */
    /* ------------------------------------------------------------------ */

    class OwnerPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = { qq: '', requirements: '', note: '', busy: false }
        this.save = this.save.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.sync(this.props.snap)
      }

      componentWillUnmount() {
        this.alive = false
      }

      componentDidUpdate(previous) {
        if (previous.snap !== this.props.snap && !this.dirty && !this.state.busy) this.sync(this.props.snap)
      }

      sync(snap) {
        const owner = snap?.owner ?? {}
        this.setState({ qq: owner.qq ?? '', requirements: owner.requirements ?? '' })
      }

      async save() {
        this.setState({ busy: true, note: '' })
        try {
          const data = await request('/settings', {
            method: 'POST',
            body: JSON.stringify({ owner: { qq: this.state.qq, requirements: this.state.requirements } }),
          })
          if (!this.alive) return
          this.dirty = false
          this.setState({ busy: false, note: '主人设置已保存', ...(data.snapshot?.owner ?? {}) })
        } catch (error) {
          if (this.alive) this.setState({ busy: false, note: `保存失败：${error.message}` })
        }
      }

      render() {
        const note = this.state.note
        return h(
          Card,
          { title: '主人', hint: 'QQ 身份与长期要求' },
          h(
            'div',
            { className: 'bb-personaGrid' },
            h(
              'label',
              { className: 'bb-personaField' },
              h('span', { className: 'bb-muted' }, '主人 QQ（只填数字）'),
              h('input', {
                className: 'bb-input',
                inputMode: 'numeric',
                value: this.state.qq,
                placeholder: '例如 123456789',
                onChange: (event) => {
                  this.dirty = true
                  this.setState({ qq: event.target.value })
                },
              }),
            ),
          ),
          h(
            'label',
            { className: 'bb-personaField' },
            h('span', { className: 'bb-muted' }, '主人给的要求（会作为长期约定进入她的提示词，不是每句话的命令）'),
            h('textarea', {
              className: 'bb-textarea',
              rows: 8,
              value: this.state.requirements,
              placeholder: '例如：晚上十一点后少聊工作；她可以主动分享，但不要刷屏；被冒犯时可以直接说。',
              onChange: (event) => {
                this.dirty = true
                this.setState({ requirements: event.target.value })
              },
            }),
          ),
          h(
            'div',
            { className: 'bb-actions' },
            h('button', { type: 'button', className: 'bb-btn primary', disabled: this.state.busy, onClick: this.save }, '保存主人设置'),
            h('span', { className: 'bb-muted' }, '至少 5 位数字；留空 = 不绑定主人'),
          ),
          note ? h('div', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* Token 用量                                                          */
    /* ------------------------------------------------------------------ */

    const LOGIC_LABEL = {
      funnel: '注意力漏斗',
      ignition: '点火',
      appraisal: '情感评估',
      memory: '记忆 / 造梦',
      broca: '语言区',
      feedback: '预期悬置',
      vision: '视觉',
      unknown: '未分类',
    }

    class UsagePanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = { data: null, error: '', loading: true }
        this.load = this.load.bind(this)
        this.reset = this.reset.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.load()
        this.timer = setInterval(this.load, 5000)
        if (typeof this.timer.unref === 'function') this.timer.unref()
      }

      componentWillUnmount() {
        this.alive = false
        if (this.timer) clearInterval(this.timer)
      }

      async load() {
        try {
          const data = await request('/usage')
          if (this.alive) this.setState({ data, error: '', loading: false })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message, loading: false })
        }
      }

      async reset() {
        try {
          await request('/usage/reset', { method: 'POST', body: '{}' })
          if (this.alive) await this.load()
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      render() {
        const { data, error, loading } = this.state
        if (!data) {
          return h(
            Card,
            { title: 'Token 用量', hint: '统计中' },
            error ? h('div', { className: 'bb-error' }, error) : h('div', { className: 'bb-muted' }, loading ? '正在读取…' : '暂无数据'),
          )
        }
        const total = data.total ?? {}
        const today = data.today ?? {}
        const session = data.session ?? {}
        const byLogic = Object.entries(data.byLogic ?? {}).sort((a, b) => (b[1].calls ?? 0) - (a[1].calls ?? 0))
        const byModel = Object.entries(data.byModel ?? {}).sort((a, b) => (b[1].calls ?? 0) - (a[1].calls ?? 0))
        const days = data.days ?? []
        const tokensOf = (row) =>
          (row?.input ?? 0) + (row?.output ?? 0) + (row?.cacheRead ?? 0) + (row?.cacheCreation ?? 0)
        const fmt = (value) => Number(value || 0).toLocaleString('zh-CN')
        const uptime = (seconds) => {
          const totalSeconds = Math.max(0, Number(seconds) || 0)
          const hours = Math.floor(totalSeconds / 3600)
          const minutes = Math.floor((totalSeconds % 3600) / 60)
          return hours ? `${hours}h ${minutes}m` : `${minutes}m`
        }
        const maxDay = Math.max(1, ...days.map(tokensOf))
        const recent = data.recent ?? []
        return h(
          'div',
          { className: 'bb-stack' },
          h(
            Card,
            { title: '本次会话', hint: `从 ${clockOf(session.startedAt)} 开始 · ${uptime(session.uptimeSec)}` },
            h(
              'div',
              { className: 'bb-grid' },
              h(Stat, { label: '调用', value: fmt(session.calls) }),
              h(Stat, { label: 'Tokens', value: fmt(session.tokens), tone: 'good' }),
              h(Stat, { label: '平均延迟', value: session.calls ? `${Math.round((session.latencyMs ?? 0) / session.calls)}ms` : '—' }),
              h(Stat, { label: '缓存读取', value: fmt(session.cacheRead) }),
            ),
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap' },
              h(Chip, { children: `输入 ${fmt(session.input)}` }),
              h(Chip, { children: `输出 ${fmt(session.output)}` }),
              h(Chip, { children: `缓存写 ${fmt(session.cacheCreation)}` }),
              h(Chip, {
                children: `缓存命中 ${Math.round(
                  ((session.input ?? 0) + (session.cacheRead ?? 0)
                    ? (session.cacheRead ?? 0) / ((session.input ?? 0) + (session.cacheRead ?? 0))
                    : 0) * 100,
                )}%`,
              }),
            ),
          ),
          h(
            Card,
            { title: '累计', hint: `${fmt(total.calls)} 次调用 · ${data.estimated ? '含估算' : '精确'}` },
            h(
              'div',
              { className: 'bb-grid' },
              h(Stat, { label: '输入', value: fmt(total.input) }),
              h(Stat, { label: '输出', value: fmt(total.output) }),
              h(Stat, { label: '缓存读', value: fmt(total.cacheRead) }),
              h(Stat, { label: '合计', value: fmt(total.tokens ?? tokensOf(total)), tone: 'good' }),
            ),
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap' },
              h(Chip, { children: `今天 ${fmt(today.calls)} 次 · ${fmt(today.tokens ?? tokensOf(today))} tokens` }),
              h(Chip, { children: `${days.length} 天有记录` }),
              h(Chip, { children: `缓存命中 ${Math.round((data.cacheHitRate ?? 0) * 100)}%` }),
              h(Chip, { children: `平均 ${data.avgLatencyMs ?? 0}ms` }),
              data.estimated ? h(Chip, { children: `估算 ${fmt(total.estimatedCalls)} 次` }) : h(Chip, { children: '全部精确' }),
              h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: this.reset }, '清零'),
            ),
            error ? h('div', { className: 'bb-error' }, error) : null,
          ),
          h(
            Card,
            { title: '按认知模块', hint: '每条逻辑单独计数' },
            byLogic.length
              ? byLogic.map(([key, row]) =>
                  h(
                    'div',
                    { key, className: 'bb-innerItem' },
                    h(
                      'div',
                      { className: 'bb-innerMeta' },
                      h('span', {}, LOGIC_LABEL[key] ?? key),
                      h('span', {}, `${fmt(row.calls)} 次 · ${fmt(row.tokens ?? tokensOf(row))} tokens`),
                    ),
                    h(Bar, { value: row.tokens ?? tokensOf(row), max: Math.max(1, total.tokens ?? tokensOf(total)) }),
                  ),
                )
              : h('div', { className: 'bb-muted' }, '还没有调用'),
          ),
          h(
            Card,
            { title: '按模型', hint: 'provider / model' },
            byModel.length
              ? byModel.map(([key, row]) =>
                  h(
                    'div',
                    { key, className: 'bb-innerItem' },
                    h(
                      'div',
                      { className: 'bb-innerMeta' },
                      h('span', {}, key),
                      h('span', {}, `${fmt(row.calls)} 次 · ${fmt(row.tokens ?? tokensOf(row))} tokens`),
                    ),
                  ),
                )
              : h('div', { className: 'bb-muted' }, '还没有模型调用'),
          ),
          h(
            Card,
            { title: '最近 14 天', hint: '输入 + 输出' },
            days.length
              ? days.map((row) =>
                  h(
                    'div',
                    { key: row.day, className: 'bb-innerItem' },
                    h(
                      'div',
                      { className: 'bb-innerMeta' },
                      h('span', {}, row.day),
                      h('span', {}, `${fmt(tokensOf(row))} tokens · ${fmt(row.calls)} 次`),
                    ),
                    h(Bar, { value: tokensOf(row), max: maxDay }),
                  ),
                )
              : h('div', { className: 'bb-muted' }, '还没有记录'),
          ),
          h(
            Card,
            { title: '最近调用', hint: '最近 20 条' },
            recent.length
              ? recent.map((row, index) =>
                  h(
                    'div',
                    { key: `${row.at}-${index}`, className: 'bb-innerItem' },
                    h(
                      'div',
                      { className: 'bb-innerMeta' },
                      h('span', {}, `${clockOf(row.at)} · ${LOGIC_LABEL[row.logic] ?? row.logic} · ${row.model || 'local'}`),
                      h(
                        'span',
                        {},
                        `${fmt(row.input)} in / ${fmt(row.output)} out${row.cacheRead ? ` / ${fmt(row.cacheRead)} cache` : ''}${row.latencyMs ? ` · ${row.latencyMs}ms` : ''}${row.estimated ? ' · 估算' : ''}`,
                      ),
                    ),
                  ),
                )
              : h('div', { className: 'bb-muted' }, '还没有调用'),
          ),
        )
      }
    }

    /* ------------------------------------------------------------------ */
    /* 脑机接口（实验性）：六个感官通道                                      */
    /* ------------------------------------------------------------------ */

    class SensesPanel extends React.Component {
      constructor(props) {
        super(props)
        this.state = {
          channels: [],
          recent: [],
          drafts: {},
          levels: {},
          error: '',
          note: '',
          vision: null,
          visionDraft: null,
          knowledge: null,
          knowledgeDir: '',
          knowledgeQuery: '',
          knowledgeResult: null,
          bciAutomation: null,
          screenCaptureBusy: false,
          screenNote: '',
          // 视觉模型直接下拉切换
          visionOptions: [],
          visionPick: '',
          visionBusy: false,
        }
        this.load = this.load.bind(this)
        this.feed = this.feed.bind(this)
        this.toggle = this.toggle.bind(this)
        this.toggleKnowledge = this.toggleKnowledge.bind(this)
        this.saveKnowledgeDir = this.saveKnowledgeDir.bind(this)
        this.importKnowledge = this.importKnowledge.bind(this)
        this.searchKnowledge = this.searchKnowledge.bind(this)
        this.loadVisionOptions = this.loadVisionOptions.bind(this)
        this.applyVisionPick = this.applyVisionPick.bind(this)
      }

      componentDidMount() {
        this.alive = true
        this.load()
        this.loadVisionOptions()
      }

      async loadVisionOptions() {
        try {
          const data = await request('/vision/models')
          if (!this.alive) return
          const options = data.options ?? []
          const current = data.current ?? {}
          const found = options.find(
            (row) =>
              row.model === current.model &&
              ((current.source === 'custom' && row.source === 'custom' && row.vendor === current.vendor) ||
                (current.source === 'dsh' && row.source === 'dsh' && row.provider === current.provider)),
          )
          this.setState({
            visionOptions: options,
            visionPick: found ? found.key : '',
          })
        } catch {
          /* 视觉下拉失败不影响其它感官 */
        }
      }

      async applyVisionPick() {
        const option = this.state.visionOptions.find((row) => row.key === this.state.visionPick)
        if (!option) {
          this.setState({ screenNote: '先选一个模型' })
          return
        }
        this.setState({ visionBusy: true })
        try {
          const data = await request('/vision/use', {
            method: 'POST',
            body: JSON.stringify({ source: option.source, vendor: option.vendor, provider: option.provider, model: option.model }),
          })
          if (!this.alive) return
          const nextVision = data.snapshot?.vision ?? this.state.vision
          this.setState({
            visionBusy: false,
            screenNote: `视觉已切到 ${option.label}`,
            vision: nextVision,
            visionDraft: nextVision
              ? {
                  enabled: nextVision.enabled,
                  vendor: nextVision.vendor ?? '',
                  provider: nextVision.provider ?? '',
                  baseURL: nextVision.baseURL ?? '',
                  apiKey: '',
                  model: nextVision.model ?? '',
                  maxPerHour: nextVision.maxPerHour ?? 20,
                  screenCaptureEnabled: this.state.visionDraft?.screenCaptureEnabled === true,
                }
              : null,
          })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ visionBusy: false, screenNote: `切换失败：${error.message}` })
        }
      }

      componentWillUnmount() {
        this.alive = false
      }

      async load() {
        try {
          const data = await request('/senses')
          const [state, knowledge, bci] = await Promise.all([
            request('/state'),
            request('/knowledge').catch(() => null),
            request('/bci').catch(() => null),
          ])
          if (!this.alive) return
          const vision = state.vision ?? null
          this.setState({
            channels: data.channels ?? [],
            recent: data.recent ?? [],
            vision,
            visionDraft:
              this.state.visionDraft ??
              (vision
                ? {
                  enabled: vision.enabled,
                  vendor: vision.vendor ?? '',
                  provider: vision.provider ?? '',
                  baseURL: vision.baseURL ?? '',
                  apiKey: '',
                  model: vision.model ?? '',
                  maxPerHour: vision.maxPerHour ?? 20,
                  screenCaptureEnabled: state.bciAutomation?.screenCaptureEnabled === true,
                }
              : null),
            knowledge,
            bciAutomation: { screenCaptureEnabled: state.bciAutomation?.screenCaptureEnabled === true, ...(bci ?? {}) },
            knowledgeDir: this.state.knowledgeDir || knowledge?.settings?.dir || knowledge?.status?.dir || '',
            error: '',
          })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async toggle(channel) {
        try {
          const data = await request('/senses', {
            method: 'POST',
            body: JSON.stringify({ toggle: true, channel: channel.key, enabled: !channel.enabled }),
          })
          if (this.alive) this.setState({ channels: data.channels ?? [] })
        } catch (error) {
          if (this.alive) this.setState({ error: error.message })
        }
      }

      async feed(channel) {
        const text = (this.state.drafts[channel.key] ?? '').trim()
        if (!text) return
        this.setState({ note: '投喂中…' })
        try {
          const data = await request('/senses', {
            method: 'POST',
            body: JSON.stringify({
              channel: channel.key,
              text,
              intensity: Number(this.state.levels[channel.key] ?? 0.6),
            }),
          })
          if (!this.alive) return
          const result = data.result
          this.setState((prev) => ({ drafts: { ...prev.drafts, [channel.key]: '' } }))
          this.setState({
            note: result.ignited
              ? `${channel.label}进了工作空间（显著性 ${result.salience}）`
              : `${channel.label}没进意识（显著性 ${result.salience}）`,
          })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ note: `失败：${error.message}` })
        }
      }

      async sampleAdapter(channel) {
        const adapters = { system: 'system', interoception: 'interoception', vision: 'screen' }
        const adapter = adapters[channel.key]
        if (!adapter || this.state.screenCaptureBusy) return
        if (channel.key === 'vision' && !this.state.visionDraft?.screenCaptureEnabled) {
          this.setState({ screenNote: '请先明确开启自动截屏权限。' })
          return
        }
        this.setState({ screenCaptureBusy: true, screenNote: channel.key === 'vision' ? '正在截屏并发送给视觉模型…' : '正在读取本机状态…' })
        try {
          const result = await request('/bci/sense', {
            method: 'POST',
            body: JSON.stringify({ adapter, source: 'auto', timeoutMs: channel.key === 'vision' ? 45000 : 12000, payload: { automatic: true } }),
          })
          if (!this.alive) return
          this.setState({ screenNote: result.ok
            ? result.perception?.ok ? `${channel.label}已进入意识与记忆` : result.perception?.reason === 'duplicate-suppressed' ? '相同信号近期已记录，本次略过' : result.data?.notable === false ? '状态平稳，没有强制写入感知' : '采样完成'
            : result.error || '采样失败' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ screenNote: `采样失败：${error.message}` })
        } finally {
          if (this.alive) this.setState({ screenCaptureBusy: false })
        }
      }

      async saveVision() {
        const draft = this.state.visionDraft
        if (!draft) return
        this.setState({ screenNote: '保存视觉配置…' })
        const { screenCaptureEnabled, ...vision } = draft
        try {
          await request('/settings', { method: 'POST', body: JSON.stringify({ vision, autoSense: { screenCaptureEnabled: screenCaptureEnabled === true } }) })
          const data = await request('/state')
          if (!this.alive) return
          this.setState({
            screenNote: '视觉配置已保存；自动桌面采集' + (screenCaptureEnabled ? '已启用' : '已关闭'),
            vision: data.vision ?? this.state.vision,
          })
        } catch (error) {
          if (this.alive) this.setState({ screenNote: `保存失败：${error.message}` })
        }
      }

      async captureScreenOnce() {
        if (this.state.screenCaptureBusy) return
        this.setState({ screenCaptureBusy: true, screenNote: '截图并分析中…' })
        try {
          const result = await request('/bci/sense', {
            method: 'POST',
            body: JSON.stringify({ adapter: 'screen', source: 'auto', timeoutMs: 45000, payload: { automatic: true } }),
          })
          this.setState({ screenNote: result.ok
            ? result.perception?.ok ? '屏幕感知已进入意识与记忆' : result.perception?.reason === 'channel-disabled' ? '请先打开上方「视觉」通道' : result.perception?.reason === 'duplicate-suppressed' ? '刚采过相同画面，已抑制重复记录' : '已完成采样'
            : result.error || '屏幕采样失败' })
          await this.load()
        } catch (error) {
          this.setState({ screenNote: '截图失败：' + error.message })
        } finally {
          if (this.alive) this.setState({ screenCaptureBusy: false })
        }
      }

      async toggleScreenCapture(enabled) {
        const current = this.state.visionDraft
        if (!current) return
        const next = { ...current, screenCaptureEnabled: enabled }
        this.setState({ visionDraft: next, screenNote: '保存屏幕隐私设置…' })
        try {
          await request('/settings', { method: 'POST', body: JSON.stringify({ autoSense: { screenCaptureEnabled: enabled } }) })
          if (!this.alive) return
          this.setState({ screenNote: enabled ? '已允许每 10 分钟本地截屏一次；关闭后立即停止' : '自动截屏已关闭' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ visionDraft: current, screenNote: '保存失败：' + error.message })
        }
      }

      async testVision() {
        this.setState({ screenNote: '测试看图中…' })
        try {
          const data = await request('/vision/test', { method: 'POST', body: '{}' })
          if (this.alive) this.setState({ screenNote: `模型可用：${data.text}（${data.ms}ms）` })
        } catch (error) {
          if (this.alive) this.setState({ screenNote: `测试失败：${String(error.message ?? error).replace(/^失败：/, '')}` })
        }
      }

      async toggleKnowledge() {
        const enabled = !(this.state.knowledge?.enabled === true)
        try {
          await request('/settings', { method: 'POST', body: JSON.stringify({ knowledge: { enabled } }) })
          if (!this.alive) return
          this.setState({ note: enabled ? '知识库接口已打开' : '知识库接口已关闭' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ note: `切换失败：${error.message}` })
        }
      }

      async saveKnowledgeDir() {
        try {
          await request('/settings', {
            method: 'POST',
            body: JSON.stringify({ knowledge: { dir: this.state.knowledgeDir } }),
          })
          if (!this.alive) return
          this.setState({ note: '知识库目录已更新' })
          await this.load()
        } catch (error) {
          if (this.alive) this.setState({ note: `目录保存失败：${error.message}` })
        }
      }

      async importKnowledge(event) {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        if (!files.length) return
        this.setState({ note: `导入 ${files.length} 个知识文件…` })
        let ok = 0
        let failed = 0
        for (const file of files) {
          if (file.size > 2 * 1024 * 1024) {
            failed += 1
            continue
          }
          try {
            const text = await file.text()
            await request('/knowledge', {
              method: 'POST',
              body: JSON.stringify({ import: { name: file.name, text } }),
            })
            ok += 1
          } catch {
            failed += 1
          }
        }
        if (ok > 0 && this.state.knowledge?.enabled !== true) {
          await request('/settings', { method: 'POST', body: JSON.stringify({ knowledge: { enabled: true } }) }).catch(() => {})
        }
        this.setState({ note: `知识导入：成功 ${ok} 个${failed ? `，失败 ${failed} 个` : ''}${ok ? '，已自动打开知识库' : ''}` })
        await this.load()
      }

      async searchKnowledge() {
        const query = this.state.knowledgeQuery.trim()
        if (!query) return
        this.setState({ note: '检索中…' })
        try {
          const result = await request('/knowledge', {
            method: 'POST',
            body: JSON.stringify({ search: { query } }),
          })
          this.setState({ knowledgeResult: result, note: `检索到 ${result.results?.length ?? 0} 块知识` })
        } catch (error) {
          this.setState({ note: `检索失败：${error.message}` })
        }
      }

      render() {
        const t = typeof this.props.t === 'function' ? this.props.t : (key) => key
        const { channels, recent, drafts, levels, error, note, knowledge, knowledgeDir, knowledgeQuery, knowledgeResult, bciAutomation, screenCaptureBusy } = this.state
        return h(
          'div',
          { className: 'bb-stack' },
          h(StickersPanel, { t }),
          h(
            Card,
            { title: '视觉模型', hint: '看图用的是哪个模型（和对话模型分开配）' },
            this.state.visionDraft
              ? h(
                  'div',
                  { className: 'bb-personaGrid' },
                  h(
                    'div',
                    { className: 'bb-personaField', style: { gridColumn: '1 / -1' } },
                    h('span', { className: 'bb-muted' }, '视觉用哪个模型（选中后点应用，立刻生效）'),
                    this.state.visionOptions.length
                      ? h(
                          'div',
                          { className: 'bb-inline bb-inline--wrap' },
                          h(
                            'select',
                            {
                              className: 'bb-select',
                              style: { flex: '1 1 240px', minInlineSize: '0' },
                              value: this.state.visionPick,
                              onChange: (event) => this.setState({ visionPick: event.target.value }),
                            },
                            h('option', { value: '' }, '选择模型…'),
                            this.state.visionOptions.map((row) => h('option', { key: row.key, value: row.key }, row.label)),
                          ),
                          h('button', { type: 'button', className: 'bb-btn primary', disabled: this.state.visionBusy, onClick: this.applyVisionPick }, this.state.visionBusy ? '切换中…' : '应用'),
                          h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.testVision() }, '测试'),
                        )
                      : h(
                          'div',
                          { className: 'bb-inline bb-inline--wrap' },
                          h('span', { className: 'bb-muted' }, '还没有可用模型：去「供应商」页添加供应商并获取模型'),
                          h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.props.onGoSuppliers?.() }, '去供应商页'),
                        ),
                    h(
                      'span',
                      { className: 'bb-muted' },
                      `当前：${this.state.vision?.vendor ? ((this.state.vision.vendors ?? []).find((v) => v.id === this.state.vision.vendor)?.name ?? this.state.vision.vendor) : this.state.vision?.provider ? `DSH · ${this.state.vision.provider}` : '未绑定供应商'} · ${this.state.vision?.effectiveModel || '未设置模型'}`,
                    ),
                  ),
                  h(
                    'label',
                    { className: 'bb-personaField' },
                    h('span', { className: 'bb-muted' }, '模型（手动覆盖，留空 = 跟随供应商）'),
                    h('input', {
                      className: 'bb-input',
                      value: this.state.visionDraft.model ?? '',
                      placeholder: '留空用供应商的模型；直连可填 spark-x2.6',
                      onChange: (event) => this.setState({ visionDraft: { ...this.state.visionDraft, model: event.target.value } }),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'bb-personaField' },
                    h('span', { className: 'bb-muted' }, '视觉 baseURL（手动覆盖，留空 = 用供应商或对话模型端点）'),
                    h('input', {
                      className: 'bb-input',
                      value: this.state.visionDraft.baseURL ?? '',
                      placeholder: 'https://…/v2/chat/completions',
                      onChange: (event) => this.setState({ visionDraft: { ...this.state.visionDraft, baseURL: event.target.value } }),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'bb-personaField' },
                    h('span', { className: 'bb-muted' }, '视觉 apiKey（留空 = 用供应商或对话模型 key）'),
                    h('input', {
                      className: 'bb-input',
                      type: 'password',
                      value: this.state.visionDraft.apiKey ?? '',
                      placeholder: this.state.vision?.hasKey ? `已有 ${this.state.vision.keyMask}（留空不变）` : '可单独填',
                      onChange: (event) => this.setState({ visionDraft: { ...this.state.visionDraft, apiKey: event.target.value } }),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'bb-personaField' },
                    h('span', { className: 'bb-muted' }, '每小时上限'),
                    h('input', {
                      className: 'bb-input',
                      type: 'number',
                      value: this.state.visionDraft.maxPerHour ?? 20,
                      onChange: (event) => this.setState({ visionDraft: { ...this.state.visionDraft, maxPerHour: Number(event.target.value) } }),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'bb-check' },
                    h('input', {
                      type: 'checkbox',
                      checked: this.state.visionDraft.enabled === true,
                      onChange: (event) => this.setState({ visionDraft: { ...this.state.visionDraft, enabled: event.target.checked } }),
                    }),
                    '允许她自动看群里的图',
                  ),
                  h(
                    'label',
                    { className: 'bb-check' },
                    h('input', {
                      type: 'checkbox',
                      checked: this.state.visionDraft.screenCaptureEnabled === true,
                      onChange: (event) => this.toggleScreenCapture(event.target.checked),
                    }),
                    '允许自动截屏（会发送给视觉模型，默认关闭）',
                  ),
                  this.state.screenNote
                    ? h('div', { className: `bb-banner ${/失败|不能|错误|未/.test(this.state.screenNote) ? 'is-warn' : 'is-good'}`, style: { gridColumn: '1 / -1', marginBlockEnd: 0 }, role: 'status' }, this.state.screenNote)
                    : null,
                )
              : h('div', { className: 'bb-muted' }, '读取中…'),
            h(
              'div',
              { className: 'bb-actions', style: { marginBlockStart: '8px' } },
              h('button', { type: 'button', className: 'bb-btn primary', onClick: () => this.saveVision() }, '保存'),
              h('button', { type: 'button', className: 'bb-btn', onClick: () => this.testVision() }, '测试一下'),
              h('span', { className: 'bb-muted' }, '对话模型可在「供应商」页统一分配'),
            ),
          ),
          h(
            Card,
            { title: '知识库接口（BCI）', hint: '只读 · 像回忆一样进入语言区' },
            h(
              'div',
              { className: 'bb-inline bb-inline--wrap' },
              h(
                'label',
                { className: 'bb-check' },
                h('input', {
                  type: 'checkbox',
                  checked: knowledge?.enabled === true,
                  onChange: () => this.toggleKnowledge(),
                }),
                knowledge?.enabled ? '接口已开启' : '接口已关闭',
              ),
              h(Chip, { children: `${knowledge?.status?.books ?? 0} 本书` }),
              h(Chip, { children: `${knowledge?.status?.chunks ?? 0} 块书页` }),
              h('span', { className: 'bb-muted' }, '开启后，聊天会先翻最相关的 2 块书页'),
            ),
            h(
              'div',
              { className: 'bb-personaGrid' },
              h(
                'label',
                { className: 'bb-personaField' },
                h('span', { className: 'bb-muted' }, '知识目录（.md / .txt / .json）'),
                h('input', {
                  className: 'bb-input',
                  value: knowledgeDir,
                  placeholder: '留空 = ~/.dsh/bibao/knowledge',
                  onChange: (event) => this.setState({ knowledgeDir: event.target.value }),
                }),
              ),
              h(
                'div',
                { className: 'bb-actions' },
                h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: this.saveKnowledgeDir }, '保存目录'),
                h(
                  'label',
                  { className: 'bb-btn primary bb-btn--tiny', style: { cursor: 'pointer' } },
                  '导入知识',
                  h('input', {
                    type: 'file',
                    accept: '.md,.txt,.json,text/plain,application/json',
                    multiple: true,
                    style: { display: 'none' },
                    onChange: (event) => this.importKnowledge(event),
                  }),
                ),
              ),
            ),
            h(
              'div',
              { className: 'bb-muted' },
              '限制：UTF-8 的 .md / .txt / .json；单本 ≤2MB；最多 3000 块；每次最多翻 2 块；不支持 PDF / DOCX / 图片。',
            ),
            h(
              'div',
              { className: 'bb-inline' },
              h('input', {
                className: 'bb-input',
                value: knowledgeQuery,
                placeholder: '测试检索：她学过什么？',
                onChange: (event) => this.setState({ knowledgeQuery: event.target.value }),
                onKeyDown: (event) => event.key === 'Enter' && this.searchKnowledge(),
              }),
              h('button', { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: this.searchKnowledge }, '检索'),
            ),
            knowledgeResult?.prompt
              ? h('pre', { className: 'bb-pre bb-knowledgePreview' }, knowledgeResult.prompt)
              : knowledgeResult
                ? h('div', { className: 'bb-muted' }, '没有检索到相关知识')
                : null,
            knowledge?.status?.error ? h('div', { className: 'bb-error' }, knowledge.status.error) : null,
          ),
          h(
            Card,
            { title: '脑机接口 · 实验性', hint: '感官皮层' },
            h(
              'p',
              { className: 'bb-quote' },
              '七个感官通道各有接入开关。手动投喂、QQ 群图和戳一戳都会进入丘脑、写记忆并影响激素。本体感觉、内感受和屏幕视觉已接入自动采样：前两者只在异常时进入意识，屏幕截图默认关闭且需要单独授权；听觉、嗅觉、数字视觉和真实 EEG 仍待设备或采集器。',
            ),
            h(
              'div',
              { className: 'bb-senseStrip' },
              channels.map((channel) =>
                h(
                  'div',
                  { key: channel.key, className: `bb-senseChip${channel.enabled ? ' is-on' : ''}` },
                  h('span', { className: 'bb-senseGlyph' }, channel.glyph),
                  h('span', {}, channel.label),
                  h('span', { className: 'bb-muted' }, channel.samples ? `${channel.samples} 次` : '未接'),
                ),
              ),
            ),
            note ? h('div', { className: `bb-chip ${/失败|错误/.test(note) ? 'bad' : 'good'}` }, note) : null,
            error ? h('div', { className: 'bb-error' }, error) : null,
          ),
          h(
            'div',
            { className: 'bb-senseGrid' },
            channels.map((channel) =>
              h(
                'section',
                { key: channel.key, className: `bb-card bb-senseCard${channel.enabled ? ' is-on' : ''}` },
                h(
                  'header',
                  { className: 'bb-senseHead' },
                  h('span', { className: 'bb-senseGlyph bb-senseGlyph--big' }, channel.glyph),
                  h(
                    'div',
                    { className: 'bb-senseMeta' },
                    h('strong', {}, channel.label),
                    h('span', { className: 'bb-muted' }, `${channel.modality} · ${channel.hint}`),
                  ),
                  h(
                    'button',
                    { type: 'button', className: 'bb-btn bb-btn--tiny', onClick: () => this.toggle(channel) },
                    channel.enabled ? '已启用' : '接入',
                  ),
                ),
                channel.lastText
                  ? h('div', { className: 'bb-senseLast' }, h('span', { className: 'bb-muted' }, '最近：'), channel.lastText)
                  : h('div', { className: 'bb-muted' }, '还没有信号'),
                ['system', 'interoception', 'vision'].includes(channel.key)
                  ? h('div', { className: 'bb-inline bb-inline--wrap' },
                    h('span', { className: 'bb-muted' }, channel.enabled ? (bciAutomation?.adapters?.find(adapter => adapter.meta?.channel === channel.key)?.automatic || channel.key !== 'vision' ? '自动采样已接入' : '自动截屏已关闭') : '通道关闭'),
                    h('button', {
                      type: 'button', className: 'bb-btn bb-btn--tiny',
                      disabled: !channel.enabled || screenCaptureBusy || (channel.key === 'vision' && !this.state.visionDraft?.screenCaptureEnabled),
                      onClick: () => this.sampleAdapter(channel),
                    }, channel.key === 'vision' ? '截屏并感知' : '现在采样'),
                  ) : null,
                h(
                  'div',
                  { className: 'bb-senseFeed' },
                  h('textarea', {
                    className: 'bb-textarea',
                    rows: 2,
                    placeholder: `模拟一次「${channel.modality}」…`,
                    value: drafts[channel.key] ?? '',
                    onChange: (event) =>
                      this.setState((prev) => ({ drafts: { ...prev.drafts, [channel.key]: event.target.value } })),
                  }),
                  h(
                    'div',
                    { className: 'bb-inline' },
                    h('span', { className: 'bb-muted' }, '强度'),
                    h('input', {
                      className: 'bb-slider',
                      type: 'range',
                      min: '0',
                      max: '1',
                      step: '0.05',
                      value: levels[channel.key] ?? 0.6,
                      onChange: (event) =>
                        this.setState((prev) => ({ levels: { ...prev.levels, [channel.key]: event.target.value } })),
                    }),
                    h('button', { type: 'button', className: 'bb-btn primary bb-btn--tiny', onClick: () => this.feed(channel) }, '投喂'),
                  ),
                ),
              ),
            ),
          ),
          h(
            Card,
            { title: '感知流', hint: '最近进入意识的感官事件' },
            recent.length
              ? recent
                  .slice()
                  .reverse()
                  .map((item, index) =>
                    h(
                      'div',
                      { key: `${item.at}-${index}`, className: 'bb-innerItem' },
                      h('div', { className: 'bb-innerMeta' }, h('span', {}, clockOf(item.at)), h(Chip, { children: item.source.replace('sense:', '') })),
                      h('div', {}, item.thought),
                    ),
                  )
              : h('div', { className: 'bb-muted' }, '还没有任何感官事件'),
          ),
        )
      }
    }

    const CSS = `
.bb-strip {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 5px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1); font-size: 11.5px; color: var(--dsw-alias-label-secondary);
}
.bb-stripMark {
  display: grid; place-items: center; inline-size: 22px; block-size: 22px; border-radius: 7px;
  color: #6C5CE7; background: color-mix(in oklab, #6C5CE7 14%, var(--dsw-alias-bg-layer-1));
}
.bb-stripName { font-weight: 600; color: var(--dsw-alias-label-primary); }
.bb-stripMeta { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-stripBtn {
  margin-inline-start: auto; font: inherit; font-size: 11px; height: 24px; padding: 0 9px;
  border-radius: 8px; cursor: pointer; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
}
.bb-settings {
  display: flex; flex-direction: column; gap: 12px; padding: 4px 2px 24px;
  color: var(--dsw-alias-label-primary); font-size: 13px;
}
.bb-setHead { display: flex; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.bb-setTabs { display: flex; gap: 6px; flex-wrap: wrap; }
.bb-bio { display: flex; flex-direction: column; gap: 8px; margin-block-start: 8px; }
.bb-bioRow { border-block-start: 1px dashed var(--dsw-alias-border-l1); padding-block-start: 8px; display: flex; flex-direction: column; gap: 6px; }
.bb-bioAge { max-inline-size: 84px; }
.bb-bioNum { max-inline-size: 76px; }
.bb-layerBtns { display: flex; gap: 4px; margin-block-start: 6px; }
.bb-layerBtn {
  font: inherit; font-size: 10.5px; line-height: 1; padding: 3px 7px; border-radius: 7px; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-secondary);
}
.bb-layerBtn:hover { color: var(--dsw-alias-label-primary); }
.bb-layerBtn.is-active {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 45%, transparent);
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 14%, transparent);
}
.bb-saveBar {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 9px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.bb-persona { display: flex; flex-direction: column; gap: 8px; }
.bb-friend { display: flex; flex-direction: column; gap: 6px; padding-block: 10px; border-block-end: 1px solid var(--dsw-alias-border-l1); }
.bb-friendRow { display: grid; grid-template-columns: 76px 1fr; align-items: center; gap: 8px; font-size: 11.5px; }
.bb-friendId { font-size: 10.5px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.bb-personaGrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 8px; }
.bb-personaField { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; }
.bb-personaRow { display: grid; grid-template-columns: 1fr 90px; gap: 8px; }
.bb-personaList { display: flex; flex-direction: column; gap: 4px; max-block-size: 280px; overflow: auto; }
.bb-tune { display: flex; flex-direction: column; gap: 6px; }
.bb-tuneHead { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 12.5px; }
.bb-stickers { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 112px), 1fr)); gap: 10px; }
.bb-sticker {
  display: flex; flex-direction: column; gap: 4px; padding: 6px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.bb-stickerImg { inline-size: 100%; block-size: 96px; object-fit: contain; border-radius: 6px; background: var(--dsw-alias-bg-base); }
.bb-stickerGist { font-size: 11px; line-height: 1.3; color: var(--dsw-alias-label-secondary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.bb-senseStrip { display: flex; gap: 8px; flex-wrap: wrap; margin-block: 8px; }
.bb-senseChip {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1); font-size: 11.5px; color: var(--dsw-alias-label-secondary);
}
.bb-senseChip.is-on { border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 45%, transparent); color: var(--dsw-alias-label-primary); }
.bb-senseGlyph {
  display: inline-grid; place-items: center; inline-size: 20px; block-size: 20px; border-radius: 7px;
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-brand-primary); font-size: 11px;
}
.bb-senseGlyph--big { inline-size: 30px; block-size: 30px; border-radius: 10px; font-size: 13px; }
.bb-senseGrid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); }
.bb-senseCard { display: flex; flex-direction: column; gap: 8px; }
.bb-senseCard.is-on { box-shadow: inset 3px 0 0 var(--dsw-alias-brand-primary); }
.bb-senseHead { display: flex; align-items: center; gap: 8px; }
.bb-senseMeta { display: flex; flex-direction: column; min-inline-size: 0; flex: 1 1 auto; font-size: 12px; }
.bb-senseLast { font-size: 11.5px; }
.bb-senseFeed { display: flex; flex-direction: column; gap: 6px; }
.bb-slider { flex: 1 1 auto; min-inline-size: 60px; accent-color: var(--dsw-alias-brand-primary); }
.bb-badge {
  position: fixed; inset-block-end: 18px; inset-inline-end: 18px; z-index: 58;
  display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px;
  border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12px; cursor: pointer; pointer-events: auto;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
}
.bb-badge:hover { background: var(--dsw-alias-bg-layer-2); }
.bb-drawer {  position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 60;
  inline-size: min(820px, 94vw); display: flex; flex-direction: column;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  border-inline-start: 1px solid var(--dsw-alias-border-l2);
  box-shadow: -18px 0 48px rgb(0 0 0 / 0.18);
  pointer-events: auto;
}
.bb-drawerBar {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 14px; border-block-end: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.bb-drawerTitle { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }
.bb-drawerBar .bb-btn { margin-inline-start: auto; }
.bb-drawerBody { flex: 1 1 auto; min-block-size: 0; overflow: auto; }
.bb-drawerBody .bb-panel { block-size: auto; min-block-size: 0; padding-block-end: 32px; }
.bb-panel {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 14px;
  block-size: 100%;
  min-block-size: 360px;
  min-inline-size: 0;
  overflow: auto;
  padding: 22px clamp(16px, 3vw, 38px) 72px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.55;
}
.bb-panel > :not(.bb-toast) { inline-size: 100%; max-inline-size: 1120px; margin-inline: auto; }
.bb-head {
  display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap;
  padding: 16px 18px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px;
  background: linear-gradient(135deg,
    color-mix(in oklab, var(--dsw-alias-brand-primary) 9%, var(--dsw-alias-bg-layer-1)),
    var(--dsw-alias-bg-layer-1) 62%);
}
.bb-mark {
  display: grid; place-items: center; flex: 0 0 auto;
  inline-size: 46px; block-size: 46px; border-radius: 14px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-1));
  border: 1px solid color-mix(in oklab, var(--dsw-alias-brand-primary) 30%, transparent);
}
.bb-heroText { min-inline-size: 0; flex: 1 1 300px; }
.bb-title { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.bb-sub { margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.bb-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; margin-inline-start: auto; }
.bb-chip {
  display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px;
  font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap;
}
.bb-chip.on {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 42%, transparent);
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 10%, transparent);
}
.bb-chip.good {
  color: var(--dsw-alias-state-success-primary);
  border-color: color-mix(in oklab, var(--dsw-alias-state-success-primary) 40%, transparent);
}
.bb-chip.warn {
  color: var(--dsw-alias-state-warn-primary);
  border-color: color-mix(in oklab, var(--dsw-alias-state-warn-primary) 40%, transparent);
}
.bb-chip.bad {
  color: var(--dsw-alias-state-error-primary);
  border-color: color-mix(in oklab, var(--dsw-alias-state-error-primary) 40%, transparent);
}
.bb-tabs {
  display: flex; gap: 6px; flex-wrap: wrap; position: sticky; inset-block-start: 0; z-index: 3;
  padding: 6px 0; background: var(--dsw-alias-bg-base);
}
.bb-tab {
  font: inherit; font-size: 12.5px; height: 30px; padding: 0 13px; cursor: pointer;
  border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary);
}
.bb-tab:hover { color: var(--dsw-alias-label-primary); }
.bb-tab.is-active {
  background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base);
  border-color: transparent;
}
.bb-stack { display: flex; flex-direction: column; gap: 14px; }
.bb-grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr)); }
.bb-grid > .bb-card:only-child { grid-column: 1 / -1; }
.bb-card {
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1); padding: 14px 16px; min-inline-size: 0;
}
.bb-cardHead { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-block-end: 10px; }
.bb-cardTitle { font-size: 13px; font-weight: 600; }
.bb-cardHint { font-size: 11px; color: var(--dsw-alias-label-secondary); text-align: end; }
.bb-row { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; padding: 2px 0; }
.bb-rowLabel { color: var(--dsw-alias-label-secondary); flex: 0 0 auto; }
.bb-rowValue { text-align: end; }
.bb-muted { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.bb-quote { margin: 0 0 8px; font-size: 13px; }
.bb-inline { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
.bb-inline--wrap { flex-wrap: wrap; }
.bb-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.bb-btn {
  font: inherit; font-size: 12px; height: 30px; padding: 0 12px; cursor: pointer;
  border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
}
.bb-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.bb-btn.primary { background: var(--dsw-alias-brand-primary); border-color: transparent; color: #fff; }
.bb-btn--tiny { height: 24px; padding: 0 8px; font-size: 11px; }
.bb-btn:disabled { opacity: .45; cursor: default; }
.bb-bar { block-size: 6px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); overflow: hidden; margin-block-start: 4px; }
.bb-barFill { display: block; block-size: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary); transition: inline-size .45s ease; }
.bb-tone-cortisol { background: var(--dsw-alias-state-error-primary); }
.bb-tone-dopamine { background: var(--dsw-alias-state-warn-primary); }
.bb-tone-oxytocin { background: var(--dsw-alias-state-success-primary); }
.bb-tone-serotonin { background: var(--dsw-alias-brand-primary); }
.bb-tone-energy { background: var(--dsw-alias-label-secondary); }
.bb-tone-warn { background: var(--dsw-alias-state-warn-primary); }
.bb-mood { display: flex; align-items: baseline; gap: 8px; margin-block-end: 10px; }
.bb-moodLabel { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.bb-moodValue { font-size: 15px; }
.bb-hormone { margin-block-end: 9px; }
.bb-hormoneHead { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }
.bb-hormoneName { inline-size: 54px; flex: 0 0 auto; }
.bb-hormoneValue { font-variant-numeric: tabular-nums; }
.bb-hormoneTrend { font-size: 11px; color: var(--dsw-alias-label-secondary); inline-size: 12px; text-align: center; }
.bb-hormoneTrend.is-up { color: var(--dsw-alias-state-success-primary); }
.bb-hormoneTrend.is-down { color: var(--dsw-alias-state-warn-primary); }
.bb-schema { margin-block-end: 9px; }
.bb-theta { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-block-end: 10px; }
.bb-thetaValue { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.bb-thetaParts { flex: 1 1 160px; min-inline-size: 140px; }
.bb-slots { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 126px), 1fr)); }
.bb-slot {
  border: 1px dashed var(--dsw-alias-border-l1); border-radius: 12px;
  padding: 8px 9px; min-block-size: 64px; font-size: 11.5px;
}
.bb-slot.filled { border-style: solid; background: var(--dsw-alias-bg-layer-2); }
.bb-slotTitle {
  font-weight: 600; font-size: 12px; overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.bb-slotMeta { color: var(--dsw-alias-label-secondary); font-size: 10.5px; }
.bb-lost { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-block-start: 10px; padding-block-start: 8px; border-block-start: 1px dashed var(--dsw-alias-border-l1); }
.bb-inner { max-block-size: 236px; overflow: auto; display: flex; flex-direction: column; gap: 9px; }
.bb-innerItem { border-inline-start: 2px solid var(--dsw-alias-border-l2); padding-inline-start: 9px; font-size: 12px; }
.bb-innerMeta { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--dsw-alias-label-secondary); margin-block-end: 2px; }
.bb-relation { display: flex; align-items: center; gap: 8px; font-size: 12px; padding: 3px 0; flex-wrap: wrap; }
.bb-relationName { font-weight: 600; inline-size: 64px; }
.bb-social { max-block-size: 340px; overflow: auto; }
.bb-relationSay { inline-size: 100%; margin-block-start: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-pending { padding: 6px 0; border-block-end: 1px dashed var(--dsw-alias-border-l1); font-size: 12px; }
.bb-pending:last-child { border-block-end: none; }
.bb-talk { display: flex; flex-direction: column; gap: 10px; }
.bb-thread {
  display: flex; flex-direction: column; gap: 10px; min-block-size: 260px;
  max-block-size: 50vh; overflow: auto; padding: 6px; border-radius: 12px;
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2) 45%, transparent);
}
.bb-msg { display: flex; gap: 8px; max-inline-size: 88%; align-items: flex-start; }
.bb-msg.me { align-self: flex-end; flex-direction: row-reverse; }
.bb-avatar {
  display: grid; place-items: center; flex: 0 0 auto; inline-size: 26px; block-size: 26px;
  border-radius: 9px; font-size: 11px; color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1);
}
.bb-msg:not(.me) .bb-avatar {
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-layer-1));
}
.bb-bubbles { display: flex; flex-direction: column; gap: 5px; align-items: flex-start; min-inline-size: 0; }
.bb-msg.me .bb-bubbles { align-items: flex-end; }
.bb-bubble {
  background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 13px; padding: 6px 11px; font-size: 12.5px; line-height: 1.5;
  animation: bb-in .18s ease;
}
.bb-msg.me .bb-bubble {
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 16%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 30%, transparent);
}
.bb-replyMeta { font-size: 10.5px; color: var(--dsw-alias-label-secondary); margin-block-start: 2px; }
.bb-bubble.is-recalled {
  color: var(--dsw-alias-label-secondary); font-style: italic;
  background: transparent; border-style: dashed;
}
.bb-innerBubble {
  border-inline-start: 2px solid color-mix(in oklab, var(--dsw-alias-brand-primary) 50%, transparent);
  padding: 3px 8px; font-size: 11.5px; color: var(--dsw-alias-label-secondary);
  background: color-mix(in oklab, var(--dsw-alias-bg-layer-2) 60%, transparent); border-radius: 0 8px 8px 0;
}
.bb-typing { font-size: 11.5px; color: var(--dsw-alias-label-secondary); padding-inline-start: 6px; }
.bb-compose { display: flex; gap: 8px; align-items: flex-end; margin-block-start: 8px; }
.bb-input, .bb-select, .bb-textarea {
  font: inherit; font-size: 12.5px; color: inherit; min-inline-size: 0;
  background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px; padding: 7px 10px;
}
.bb-input { flex: 1 1 auto; }
.bb-textarea { flex: 1 1 auto; resize: vertical; min-block-size: 44px; max-block-size: 140px; }
.bb-select { max-inline-size: 260px; }
.bb-check { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.bb-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; }
.bb-banner { border-radius: 10px; padding: 8px 10px; font-size: 12px; margin-block-end: 10px; border: 1px solid var(--dsw-alias-border-l1); }
.bb-banner.is-good { border-color: color-mix(in oklab, var(--dsw-alias-state-success-primary) 35%, transparent); background: color-mix(in oklab, var(--dsw-alias-state-success-primary) 8%, transparent); }
.bb-banner.is-warn { border-color: color-mix(in oklab, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in oklab, var(--dsw-alias-state-warn-primary) 8%, transparent); }
.bb-memList { display: flex; flex-direction: column; gap: 10px; margin-block-start: 8px; }
.bb-memRow { border-block-end: 1px dashed var(--dsw-alias-border-l1); padding-block-end: 9px; }
.bb-memRow:last-child { border-block-end: none; }
.bb-memHead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.bb-memTitle { font-weight: 600; font-size: 12.5px; }
.bb-memNarrative { font-size: 12px; margin-block: 3px; color: var(--dsw-alias-label-primary); }
.bb-memMeta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 10.5px; color: var(--dsw-alias-label-secondary); }
.bb-a9 { display: flex; align-items: baseline; gap: 8px; font-size: 12px; padding: 3px 0; flex-wrap: wrap; }
.bb-loopWrap { display: flex; flex-direction: column; gap: 4px; }
.bb-loop { inline-size: 100%; block-size: auto; max-block-size: 300px; display: block; }
.bb-edge { stroke: var(--dsw-alias-border-l2); stroke-width: 1.2; stroke-dasharray: 3 4; }
.bb-edge.is-active { stroke: var(--dsw-alias-brand-primary); stroke-dasharray: 5 5; opacity: .85; animation: bb-loop-flow 1.1s linear infinite; }
.bb-edge.is-scanning { stroke: var(--dsw-alias-brand-primary); stroke-dasharray: 2 7; opacity: .5; animation: bb-loop-flow 1.8s linear infinite; }
.bb-loopPulse { fill: var(--dsw-alias-brand-primary); filter: drop-shadow(0 0 4px color-mix(in oklab, var(--dsw-alias-brand-primary) 55%, transparent)); }
.bb-node.is-scanning .bb-nodeShape { stroke: var(--dsw-alias-brand-primary); stroke-width: 1.5; }
@keyframes bb-loop-flow { to { stroke-dashoffset: -20; } }
@media (prefers-reduced-motion: reduce) {
  .bb-edge.is-active, .bb-edge.is-scanning { animation: none; }
}
.bb-nodeShape { fill: var(--dsw-alias-bg-layer-2); stroke: var(--dsw-alias-border-l1); stroke-width: 1; }
.bb-node.is-active .bb-nodeShape {
  fill: color-mix(in oklab, var(--dsw-alias-brand-primary) 16%, var(--dsw-alias-bg-layer-1));
  stroke: var(--dsw-alias-brand-primary); stroke-width: 1.4;
}
.bb-nodeText { fill: var(--dsw-alias-label-secondary); font-size: 11px; font-family: inherit; }
.bb-node.is-active .bb-nodeText { fill: var(--dsw-alias-label-primary); }
.bb-nodeDot { fill: var(--dsw-alias-state-warn-primary); }
.bb-nodeDot.is-off { fill: var(--dsw-alias-state-idle-primary); }
.bb-groups { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); margin-block-end: 12px; max-block-size: min(46vh, 420px); overflow: auto; padding-inline-end: 2px; }
.bb-group {
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 8px 10px;
  cursor: pointer; background: var(--dsw-alias-bg-layer-2); font-size: 11.5px;
  min-inline-size: 0;
}
.bb-group.is-picked { border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 55%, transparent); }
.bb-group.is-foveal { box-shadow: inset 3px 0 0 var(--dsw-alias-brand-primary); }
.bb-group.is-peripheral { box-shadow: inset 3px 0 0 var(--dsw-alias-state-warn-primary); }
.bb-group.is-muted { opacity: .72; }
.bb-groupHead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.bb-groupName { font-weight: 600; font-size: 12px; overflow-wrap: anywhere; }
.bb-groupMsg {
  margin-block-start: 4px; font-size: 11px; line-height: 1.35; color: var(--dsw-alias-label-secondary);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere;
}
.bb-groupMsg.is-empty { opacity: .6; }
.bb-groupPreview { margin-block-start: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); }
.bb-vendorList { display: flex; flex-direction: column; gap: 8px; margin-block-end: 10px; }
.bb-vendorRow {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 9px 11px;
  background: var(--dsw-alias-bg-layer-2);
}
.bb-vendorRow.is-current { border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 55%, transparent); }
.bb-vendorMain { min-inline-size: 0; flex: 1 1 200px; }
.bb-vendorMain > strong { margin-inline-end: 6px; }
.bb-vendorForm { display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }
.bb-supplier {
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 10px 12px; margin-block-end: 8px;
  background: var(--dsw-alias-bg-layer-2); display: flex; flex-direction: column; gap: 6px;
}
.bb-supplierHead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.bb-supplierHead strong { font-size: 12.5px; }
.bb-supplierForm { margin-block-start: 6px; }
.bb-supplierForm > summary { cursor: pointer; font-size: 12px; color: var(--dsw-alias-label-secondary); padding-block: 4px; }
.bb-assignRow {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 9px 6px; border-block-end: 1px dashed var(--dsw-alias-border-l1); border-radius: 8px;
}
.bb-assignRow.is-dirty {
  background: color-mix(in oklab, var(--dsw-alias-state-warn-primary) 7%, transparent);
}
.bb-assignRow:last-of-type { border-block-end: none; }
.bb-assignName { display: flex; flex-direction: column; gap: 2px; min-inline-size: 160px; flex: 0 1 230px; }
.bb-assignName strong { font-size: 12.5px; }
.bb-assignName .bb-muted { font-size: 11px; }
.bb-assignHint { font-size: 10.5px; color: var(--dsw-alias-label-secondary); opacity: .78; }
.bb-assignControls { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex: 1 1 320px; }
.bb-assignControls .bb-select { flex: 1 1 140px; min-inline-size: 0; }
.bb-supplierScroll { max-block-size: 380px; overflow: auto; display: flex; flex-direction: column; gap: 6px; padding-inline-end: 2px; }
.bb-supplierCompact {
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-2);
}
.bb-supplierCompact.is-current {
  border-color: color-mix(in oklab, var(--dsw-alias-brand-primary) 52%, transparent);
  box-shadow: inset 3px 0 0 var(--dsw-alias-brand-primary);
}
.bb-vendorEditor {
  margin-block-start: 10px; padding: 12px; border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2);
}
.bb-tabSep {
  display: inline-block; inline-size: 1px; block-size: 18px; align-self: center;
  margin-inline: 2px; background: var(--dsw-alias-border-l2); opacity: .7;
}
.bb-chipBtn { cursor: pointer; background: transparent; font: inherit; font-size: 11.5px; }
.bb-chipBtn:hover { background: color-mix(in oklab, var(--dsw-alias-state-error-primary) 10%, transparent); }
.bb-logicSummary {
  display: grid; gap: 8px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
}
.bb-logicPill {
  display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); font-size: 12px;
}
.bb-formGrid {
  display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  margin-block-end: 10px;
}
.bb-switchGrid {
  display: grid; gap: 8px 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr));
  padding: 10px 12px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.bb-tuneGrid {
  display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
}
.bb-advanced {
  margin-block-start: 10px; padding-block-start: 8px;
  border-block-start: 1px dashed var(--dsw-alias-border-l1);
}
.bb-advanced > summary {
  cursor: pointer; font-size: 12px; color: var(--dsw-alias-label-secondary); user-select: none;
}
.bb-advanced > summary:hover { color: var(--dsw-alias-label-primary); }
.bb-feed { display: flex; flex-direction: column; gap: 8px; }
.bb-log { display: flex; flex-direction: column; max-block-size: 320px; overflow: auto; }
.bb-logRow { padding: 7px 0; border-block-end: 1px dashed var(--dsw-alias-border-l1); font-size: 11.5px; }
.bb-logRow:last-child { border-block-end: none; }
.bb-logText { margin-block-start: 2px; }
.bb-gateCard { border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; padding: 13px 16px; background: var(--dsw-alias-bg-layer-1); }
.bb-gateCard.is-pass { box-shadow: inset 3px 0 0 var(--dsw-alias-state-success-primary); }
.bb-gateCard.is-fail { box-shadow: inset 3px 0 0 var(--dsw-alias-state-error-primary); }
.bb-metrics { display: grid; gap: 4px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); margin-block: 8px; }
.bb-metric { display: flex; gap: 8px; justify-content: space-between; font-size: 11.5px; border-block-end: 1px dotted var(--dsw-alias-border-l1); padding-block-end: 2px; }
.bb-metricKey { color: var(--dsw-alias-label-secondary); }
.bb-metricValue { text-align: end; }
.bb-details { margin-block-start: 6px; }
.bb-details summary { cursor: pointer; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.bb-steps { margin: 6px 0 0; padding-inline-start: 18px; font-size: 11.5px; }
.bb-pre { white-space: pre-wrap; font-size: 10.5px; overflow: auto; }
.bb-field { display: flex; align-items: center; gap: 8px; margin-block: 6px; }
.bb-field > span { flex: 0 0 72px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.bb-field > .bb-input { flex: 1 1 auto; }
.bb-logicRow { padding-block: 8px; border-block-end: 1px dashed var(--dsw-alias-border-l1); }
.bb-logicRow:last-child { border-block-end: none; }
.bb-logicName { font-size: 12.5px; }
.bb-logicGrid { display: grid; gap: 6px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); margin-block-start: 6px; }
.bb-empty { display: grid; place-items: center; gap: 10px; padding: 48px 12px; color: var(--dsw-alias-label-secondary); text-align: center; }
.bb-emptyMark {
  display: grid; place-items: center; inline-size: 58px; block-size: 58px; border-radius: 18px;
  color: #6C5CE7;
  background: color-mix(in oklab, #6C5CE7 15%, var(--dsw-alias-bg-layer-1));
  border: 1px solid color-mix(in oklab, #6C5CE7 38%, transparent);
}
.bb-emptyTitle { margin: 0; font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.bb-toast {
  position: sticky; inset-block-end: 8px; align-self: center; z-index: 5;
  padding: 6px 14px; border-radius: 999px; font-size: 12px;
  color: var(--dsw-alias-bg-base); background: var(--dsw-alias-label-primary);
}
@keyframes bb-in { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
.bb-mind { container: bibao / inline-size; min-block-size: 0; overflow-wrap: anywhere; }
.bb-mind > * { flex-shrink: 0; }
.bb-mind :where(*, *::before, *::after) { box-sizing: border-box; }
.bb-mind :where(.bb-inline, .bb-cardHead, .bb-layerBtns, .bb-innerMeta, .bb-tuneHead) { flex-wrap: wrap; }
.bb-mind :where(.bb-select, .bb-textarea, .bb-input, .bb-chips, .bb-chip) { max-inline-size: 100%; }
.bb-mind .bb-chip { height: auto; min-height: 22px; white-space: normal; }
.bb-mind .bb-heroText { flex-basis: min(100%, 220px); }
.bb-mind .bb-chips { justify-content: flex-start; }
.bb-mind .bb-bubble { white-space: pre-wrap; }
.bb-mind .bb-thread { min-block-size: min(260px, 36vh); }
.bb-mind .bb-btn.primary {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in oklab, var(--dsw-alias-brand-primary) 18%, var(--dsw-alias-bg-layer-1));
  border-color: var(--dsw-alias-brand-primary);
}
.bb-mind :where(button, summary, input, select, textarea):focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.bb-workspaceFrame { display: block; inline-size: 100%; block-size: clamp(24rem, 75dvh, 50rem); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; }
@container bibao (max-width: 460px) {
  .bb-mind .bb-card, .bb-mind .bb-head { padding: 11px; }
  .bb-mind .bb-chips { margin-inline-start: 0; }
  .bb-mind .bb-tab { padding-inline: 8px; }
  .bb-mind .bb-field { flex-wrap: wrap; }
  .bb-mind .bb-field > span { flex-basis: 100%; }
  .bb-mind .bb-cardHint { text-align: start; }
}
@media (max-width: 720px) {
  .bb-panel { padding: 14px 12px 64px; }
  .bb-head { padding: 12px; }
  .bb-title { font-size: 18px; }
}
`

    function injectStyles() {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'bibao-brain'
      tag.textContent = CSS
      document.head.appendChild(tag)
      return () => {
        tag.remove()
      }
    }

    /* ------------------------------------------------------------------ */
    /* 注册                                                                */
    /* ------------------------------------------------------------------ */

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en }), 'bibao: dictionaries')
      ctx.effect(() => injectStyles(), 'bibao: stylesheet')

      const t = ctx.locale.bind(NS)

      // 侧边栏入口和主面板按用户要求移除；设置页保留（class 组件，不用 hooks）。
      ctx.effect(
        () =>
          ctx.slots.inject('settings.section', () =>
            ctx.slots.register(
              { name: 'settings.section', id: 'bibao', order: 36, label: () => t('nav'), locale: NS },
              BibaoMindPanel,
            ),
          ),
        'bibao: settings section',
      )

      ctx.effect(() => {
        const onError = (event) =>
          beacon('error', {
            message: String(event?.message ?? ''),
            stack: String(event?.error?.stack ?? '').slice(0, 900),
          })
        const onRejection = (event) =>
          beacon('unhandledrejection', {
            message: String(event?.reason?.message ?? event?.reason ?? '').slice(0, 400),
          })
        window.addEventListener('error', onError)
        window.addEventListener('unhandledrejection', onRejection)
        return () => {
          window.removeEventListener('error', onError)
          window.removeEventListener('unhandledrejection', onRejection)
        }
      }, 'bibao: client error beacon')
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply,
    }
  },
})
