# 比宝 · 拟人认知内核

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

一个按计算神经科学四条定律运行的「活人脑」，接在 DSH（DeepSeek Harness）里，长着一张 QQ 的嘴。

```
bibao-brain/             dsh 插件（Host + Client）
  core/                  认知内核：激素、工作空间、记忆、再巩固、睡眠、造梦
  bin/                   验脑 / 冒烟 / 渲染测试
  index.js               Host：大脑实例、HTTP 路由、snowluma 传输、持久化
  client.js              Client：设置页（class 组件，避开 DSH 的 React 双副本）
interactive_visual_im_*.html   最初的六模块认知环路可视化初稿
```

## 它是什么

不是「收到消息 → RAG → 调模型 → 回复」的客服机器人，而是一套确定性神经状态机：

| 定律 | 落点 |
| --- | --- |
| 自由能 / 主动推理 | `core/appraisal.js`：PE > 0.5 或踩到核心信念时，二选一——让步，或改变外部 |
| 全局工作空间与点火 | `core/workspace.js`：5 槽（皮质醇 > 0.75 锁 2 槽），静默时阈值塌陷，走神与内耗自发点火 |
| 互补学习系统 | `core/memory.js`：海马体快写，新皮层只在凌晨 03:00 睡眠回放时慢改 |
| 艾宾浩斯 + 再巩固 | `core/memory.js`：`R = exp(−Δt/S)`，三态分层，心境会永久涂抹旧记忆 |

LLM 只是布洛卡区：外部原话先被重编码成第一人称内部感知帧，模型只能返回被限幅的双轨 JSON；
`appraisal` / `broca` / `reflection` 三条认知逻辑与 `distill` 蒸馏任务可以分别配置模型；蒸馏也可直接使用 DSH 已保存的模型，不必重复保存密钥。

## 快速开始

```bash
node bibao-brain/bin/sandbox.mjs      # 6 大认知沙盒，应输出 6/6
node bibao-brain/bin/growth-smoke.mjs # 97 项：人格 / 语用识别 / 路由权限 / 回复时限与熔断 / 隐私边界 / 复盘 / 生活流 / 模糊记忆 / 线程 / 主动分享
node bibao-brain/bin/bci-hub-smoke.mjs # 多脑机接口策略，12 项
node bibao-brain/bin/host-smoke.mjs   # Host 路由 / 持久化 / 好友面板 / 用量 / 知识库 / 主人面板 / 视觉独立配置，43 项
node bibao-brain/bin/group-smoke.mjs  # 固定白名单不会被自动降级，6 项
node bibao-brain/bin/bubble-smoke.mjs # 气泡长尾 / 情绪耦合 / 句子完整性，15 项
node bibao-brain/bin/knowledge-smoke.mjs # 知识库分块 / 检索 / 导入 / BCI 开关，7 项
node bibao-brain/bin/openai-smoke.mjs # 直连 baseURL 与完整 URL，3 项
node bibao-brain/bin/usage-smoke.mjs  # Token 计量：精确/估算/分组/缓存/会话/持久化，9 项
node bibao-brain/bin/render-smoke.mjs # 设置页各标签的渲染冒烟
node bibao-brain/bin/sticker-import-smoke.mjs # 表情包导入 + 分类，7 项
node bibao-brain/bin/sticker-smoke.mjs # 表情包分类/自动归档，12 项
node bibao-brain/bin/neuro-smoke.mjs # 神经递质昼夜节律，4 项
node bibao-brain/bin/life-smoke.mjs # 生活流每日变化 / 周末 / 主题，4 项
node bibao-brain/bin/vision-smoke.mjs # 视觉完整 URL / 拼接 JSON / SSE / 纯文本，3 项
node bibao-brain/bin/ws-reverse-smoke.mjs # 反向 WS，6 项
node bibao-brain/bin/distill-smoke.mjs # 蒸馏工作台、人物应用与 ZCode 模型目录的 HTTP 回归
node bibao-brain/bin/distill-background-smoke.mjs # 后台任务、阶段落盘与思考设置
node bibao-brain/bin/distill-restart-smoke.mjs # 两个独立进程间的阶段恢复
node bibao-brain/bin/model-catalog-smoke.mjs # 已注册/可配置模型来源兼容，9 项
node bibao-brain/bin/eval-qq.mjs      # 20 个 QQ 场景的盲评样本
```

安装到 DSH：

```bash
dsh plugin add huajikano/bibao
```

或者用 Release 里的预构建包（免构建授权）：

```bash
dsh plugin add https://github.com/huajikano/bibao/releases/latest/download/bibao.tgz
```

装好后重启 DSH，在 **设置 → 比宝** 打开；另有一个只监听回环的独立控制台
（`http://127.0.0.1:3110/?token=…`，地址见 `~/.dsh/bibao/boot-report.json` 的 `consoleUrl`）。

详细文档见 [bibao-brain/README.md](bibao-brain/README.md)。

## 版本

| Tag | 内容 |
| --- | --- |
| [`v1.0.0`](https://github.com/huajikano/bibao/releases/tag/v1.0.0) | 感官、嘴、手、工业级外设工程与设置/供应商页重构（仅 snowluma、零外部依赖）：QQ 引用/合并转发递归感知、反向 WS 分片重组、私聊/引用图单次视觉协同、会话串行锁与群聊克制引用、统一凭证脱敏与日志轮转、视觉流式校验/SSRF 防护/401 冷却、手部回环鉴权与截图沙盒、BciHub 动作超时回滚、BM25+向量混合翻书检索；修复多处供应商分配、视觉切源与全链路审计安全缺陷，新增供应商连通测试与「设置 → 比宝」分组紧凑界面；54 套回归 + 21 项拟人检查全部通过 |
| [`v0.19.4`](https://github.com/huajikano/bibao/releases/tag/v0.19.4) | 全面审计修复：视觉输入大小与格式校验、设置原子校验、控制台 Cookie 鉴权、敏感配置不进 URL、BCI 诊断间隔实时同步；48 套回归保持通过 |
| [`v0.19.3`](https://github.com/huajikano/bibao/releases/tag/v0.19.3) | 思考强度按模型声明能力发送（修 UNSUPPORTED_REASONING_EFFORT 降级）；供应商页按逻辑分配 + 来源搜索；修「读取模型」白屏 |
| [`v0.19.0`](https://github.com/huajikano/bibao/releases/tag/v0.19.0) | 视觉模型可直接用 DSH 已登录模型（图片经附件交给 llm.stream），一个下拉切换；独立供应商页；模型解析容错与上游错误透传 |
| [`v0.16.2`](https://github.com/huajikano/bibao/releases/tag/v0.16.2) | 修复对话页「我自己」好感度写死 42（改为读取真实社交记忆）；修复群聊页只显示 12 个群、缺最近消息与长列表被截断 |
| [`v0.16.1`](https://github.com/huajikano/bibao/releases/tag/v0.16.1) | 模型配置改为一键选：从 DSH 已配好的来源与模型里下拉选择，支持一键套用到全部认知逻辑，无需再复制 baseURL / API Key；旧的直连配置继续可用 |
| [`v0.15.0`](https://github.com/huajikano/bibao/releases/tag/v0.15.0) | BCI 感知回灌、自动本体感觉/内感受/屏幕视觉；QQ 表情包真实收藏与确认发送；界面加载、输入法与线程滚动修复 |
| [`v0.14.1`](https://github.com/huajikano/bibao/releases/tag/v0.14.1) | 蒸馏可读取自定义供应商已保存的模型，失败时显示上游错误码与 HTTP 状态 |
| [`v0.14.0`](https://github.com/huajikano/bibao/releases/tag/v0.14.0) | 蒸馏人生工作台：长材料分片导入、人物证据与表达分析、后台任务及跨进程恢复、思考设置与流式响应兼容；修复 ZCode 等无设置命名空间来源的模型列表空白，保留 0.13.0 既有修复 |
| [`v0.13.0`](https://github.com/huajikano/bibao/releases/tag/v0.13.0) | 拟人表达重做：8 类语用动作识别 + 动作路由权限收归状态机；回复时限自适应与熔断、模型跑题换本地、隐私边界（不主动讲自己的生活、不拿难堪换亲近）、日期时间直接照生物钟答、上下文窗口扩到 2 小时；成长冒烟 97 项 |
| [`v0.12.3`](https://github.com/huajikano/bibao/releases/tag/v0.12.3) | 视觉测试图改为 64px（兼容最小分辨率限制），未启用时给明确提示；视觉独立端点/Key 已可用 |
| [`v0.12.2`](https://github.com/huajikano/bibao/releases/tag/v0.12.2) | 视觉模型支持独立 baseURL / key / 无斜杠模型名；兼容完整 URL、拼接 JSON、SSE 与纯文本响应 |
| [`v0.12.1`](https://github.com/huajikano/bibao/releases/tag/v0.12.1) | 知识库翻书、导入限制与自动启用；生活流按天/周末/主题变化；主人面板（QQ + 长期要求）；短问候走本地快路径，减少慢模型等待 |
| [`v0.12.0`](https://github.com/huajikano/bibao/releases/tag/v0.12.0) | 知识库改成“翻书”并说明导入限制、导入后自动启用；生活流按天/周末/主题变化且不等聊天才翻页；新增主人面板（QQ + 长期要求） |
| [`v0.11.0`](https://github.com/huajikano/bibao/releases/tag/v0.11.0) | 直连模型可填完整 `/chat/completions` URL 与无斜杠模型名；白名单改为固定焦点；长句在完整分句处收尾；新增知识库 BCI |
| [`v0.10.0`](https://github.com/huajikano/bibao/releases/tag/v0.10.0) | 表情包分「常用/默认/吃灰」并可手动归类；好感/神经递质加入昼夜节律与实时趋势；认知环路图静息态也会流动 |
| [`v0.9.1`](https://github.com/huajikano/bibao/releases/tag/v0.9.1) | 新插件图标；越界问题会降好感并累积、正常关心仍能回升；好友/对话列表好感实时刷新并显示一位小数 |
| [`v0.9.0`](https://github.com/huajikano/bibao/releases/tag/v0.9.0) | 默认灵动小女孩节奏：长尾气泡、玩心/疲惫/生气耦合、提示词默认一句、最终条数不被标点切碎 |
| [`v0.8.8`](https://github.com/huajikano/bibao/releases/tag/v0.8.8) | 群聊层级修正：余光/免打扰只看不回，被 @ 或被戳一戳也不回；只有焦点群会说话 |
| [`v0.8.7`](https://github.com/huajikano/bibao/releases/tag/v0.8.7) | 用量面板参考 CC Switch：本次会话、缓存读/写、命中率、平均延迟、按模块/模型/最近调用 |
| [`v0.8.6`](https://github.com/huajikano/bibao/releases/tag/v0.8.6) | 设置页后面新增「用量」：按输入/输出、认知模块、模型、最近 14 天统计 Token |
| [`v0.8.5`](https://github.com/huajikano/bibao/releases/tag/v0.8.5) | 戳一戳二选一：回戳一下或发一张表情包，不再发文字；表情包按情绪/上下文选并加冷却 |
| [`v0.8.4`](https://github.com/huajikano/bibao/releases/tag/v0.8.4) | snowluma 目录不再要求固定路径：环境变量/设置字段/常见目录/盘符浅扫自动找；找不到时给出可操作提示 |
| [`v0.8.3`](https://github.com/huajikano/bibao/releases/tag/v0.8.3) | 清理补丁/测试里的本机路径、QQ 号、群号；snowluma 配置目录改为自动探测 |
| [`v0.8.2`](https://github.com/huajikano/bibao/releases/tag/v0.8.2) | 戳一戳回戳（只一下）、好友面板改为互动 10 条自动进入并由她管理、显示 QQ 账号小字 |
| [`v0.8.1`](https://github.com/huajikano/bibao/releases/tag/v0.8.1) | 反向 WS 服务端（snowluma wsClient 直连 8080/ws）、任意群戳一戳回复、表情包描述可编辑 |
| [`v0.8.0`](https://github.com/huajikano/bibao/releases/tag/v0.8.0) | 对话线程、默认关闭的主动分享、QQ 盲评样本；修表情包导入、戳一戳回复、WS 配置保存与重连 |
| [`v0.7.0`](https://github.com/huajikano/bibao/releases/tag/v0.7.0) | 人格一致提示词、自我复盘/元认知、她自己的生活流、模糊记忆、多脑机接口适配层；修 QQ 表情包发送崩溃 |
| [`v0.0.3`](https://github.com/huajikano/bibao/releases/tag/v0.0.3) | SQLite 持久层、夜间事实归纳、词法向量检索、时间校准（附 `bibao.tgz`） |
| [`v0.0.2`](https://github.com/huajikano/bibao/releases/tag/v0.0.2) | 行为滑杆（记忆力 / 说话频率）、群聊三层状态、感官接口 |
| [`v0.0.1`](https://github.com/huajikano/bibao/releases/tag/v0.0.1) | 首个可运行版本 |

## 状态

- 拟人表达优化：本地语用动作识别（求确认/求陪伴/邀约/夸奖/感谢/告别/倾诉/抱怨）、否定线索处理与低置信 appraisal 回退；模型负责措辞，状态机负责动作路由；跨通道转述只发给可信好友。
- 回复时限与熔断：语言区/潜台词/造梦共用 `llm.timeoutMs`（默认 20 秒，随近期延迟放宽，上限 45 秒）；连续三次超时冷静 3 分钟。高置信动作为模型提供"话到嘴边"的锚点，模型跑题时换回本地回应（`meta.speechActFallbackUsed` / `meta.modelBubbles` 可复盘）。蒸馏任务单独使用阶段时限，不占用聊天的短时等待预算。
- 蒸馏人生：导入小说或 QQ/微信等聊天文本，提取有出处的经历、性格、说话与回复习惯，审核后选择保留旧聊天应用、只补经历或备份后重建。支持后台阶段存档、重启后手动恢复和 DSH 已保存模型；详见[工作台说明](bibao-brain/README.md#蒸馏人生工作台)。
- 隐私与体面：不主动汇报自己的生活、不拿难堪细节换亲近、不说"你要听吗"；感知帧只留一句生活底色并按亲密度放行，输出端 `pruneSelfDisclosure()` 兜底（`meta.selfDisclosureTrimmed` 可复盘）。

- Phase 1（纯认知沙盒）：6/6 通过
- Phase 2（snowluma 感知与运动皮层）：已接通 OneBot HTTP/WS + **反向 WS**（snowluma `wsClients` 直连 `8080/ws`），
  群白名单 + 防抖 + 三层漏斗；真实群消息已验证能触发回复
- 成长层：人格一致的动态提示词、自我复盘（证据 → 经验 → 六维说话倾向）、生活流、模糊记忆
- 关系层：对话线程（没聊完的事会留一条线、两天后放下）、默认关闭的主动私聊分享
- 记忆：SQLite 情景层 + 软删除归档 + 语义事实层（带出处、会过期、会被新说法推翻）
- 多脑机接口：`core/bci-hub.js` 统一适配器、只读/动作策略、限频与审计；本体感觉、内感受和屏幕视觉已接自动采样，屏幕截屏默认关闭，真实 EEG/听觉/嗅觉仍待设备或采集器
- 主人面板：设置主人 QQ 与长期要求；要求会作为“答应过的事”进入提示词，不是每句话的命令
- 生活流：按天、周末、每日主题和空档变化，打开面板/跨天也会生成新一天，不再等聊天才翻页
- 模型：直连支持完整 `/chat/completions` URL 和无 `provider/` 前缀的模型名（如 `spark-x2.6`）
- 说话：长句优先在完整分句处收尾，不再把一句话砍掉半截
- QQ 修复：表情包导入与描述编辑；被戳后按情绪/上下文二选一（回戳一下或表情包，不发文字）；反向 WS 连接、WS 配置重启不丢
- 隐私：补丁/测试只含占位符，不写本机 snowluma 路径、QQ 号或群号；真实配置只留在本机
- 群聊层级：白名单是**固定白名单**，不会被自动退出焦点；只有「焦点」群会回复，「余光」和「免打扰」只看不回，被 @ 或被戳一戳也不会回
- 界面：设置页十标签（脑内 / 对话 / 记忆 / 群聊 / 验脑 / 人物 / 感官 / 好友 / 设置 / 用量）+ 独立控制台

路线图见 [docs/ROADMAP.md](docs/ROADMAP.md)，多接口说明见 [docs/BCI.md](docs/BCI.md)。

## 许可

代码仅供学习与个人使用。snowluma 是第三方运行时，不随本仓库分发。
