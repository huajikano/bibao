/**
 * 她自己的知识库。
 *
 * 不是 RAG 式的"贴一段资料给模型"，而是把文件切成有标题、有出处的小块，
 * 检索后只把最相关的几块交给她，像"以前确实学过/读过"一样自然带出来。
 * 支持 .md / .txt / .json；零外部依赖，使用轻量 BM25 + 词法向量 RRF 融合排序。
 */

import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { embed, cosine } from './embed.js'

const MAX_FILE_BYTES = 2 * 1024 * 1024
const MAX_CHUNK_CHARS = 720
const MAX_CHUNKS = 3000
const BM25_K1 = 1.2
const BM25_B = 0.75
const RRF_K = 20

const STOPWORDS = new Set([
  '我们', '你们', '他们', '她们', '它们', '这个', '那个', '这些', '那些', '今天', '明天', '昨天',
  '现在', '时候', '什么', '怎么', '怎样', '如何', '为什么', '因为', '所以', '但是', '不过', '虽然',
  '如果', '就是', '都是', '也是', '不是', '没有', '可以', '应该', '已经', '其实', '觉得', '感觉',
  '一下', '一点', '一个', '一些', '一样', '这样', '那样', '比较', '非常', '特别', '或者', '以及',
  '还是', '而且', '然后', '接着', '之后', '之前', '关于', '对于', '自己', '这里', '那里', '大家',
  '的', '了', '是', '在', '我', '你', '他', '她', '它', '们', '这', '那', '有', '和', '与', '就',
  '都', '而', '及', '也', '很', '把', '被', '让', '给', '到', '说', '要', '去', '会', '能', '吗', '呢', '吧', '啊',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'were', 'not',
])

function clean(text = '') {
  return String(text).replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim()
}

function tokenize(text, { dropStopwords = true } = {}) {
  const value = clean(text).toLowerCase()
  const tokens = []
  for (const seg of value.match(/[\u3400-\u9fff]+/g) ?? []) {
    if (seg.length === 1) {
      if (!dropStopwords || !STOPWORDS.has(seg)) tokens.push(seg)
      continue
    }
    for (let index = 0; index < seg.length - 1; index += 1) {
      const gram = seg[index] + seg[index + 1]
      if (!dropStopwords || !STOPWORDS.has(gram)) tokens.push(gram)
    }
  }
  for (const word of value.match(/[a-z0-9_]{2,}/g) ?? []) {
    if (!dropStopwords || !STOPWORDS.has(word)) tokens.push(word)
  }
  return tokens
}

function termFreqMap(tokens) {
  const tf = new Map()
  for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1)
  return tf
}

function chunkText(text, { source, title, book = '' }) {
  const body = clean(text)
  if (!body) return []
  const paragraphs = body.split(/\n\s*\n+/).map(clean).filter(Boolean)
  const chunks = []
  let current = ''
  let heading = title
  const push = () => {
    const trimmed = current.trim()
    if (!trimmed) return
    current = ''
    const maxLen = MAX_CHUNK_CHARS * 2
    for (let pos = 0; pos < trimmed.length; pos += maxLen) {
      const slice = trimmed.slice(pos, pos + maxLen).trim()
      if (!slice) continue
      const tokens = tokenize(slice)
      chunks.push({
        book: book || title,
        chapter: heading || title,
        title: heading || title,
        source,
        text: slice,
        tf: termFreqMap(tokens),
        len: Math.max(1, tokens.length),
        vec: embed(`${heading || title} ${slice}`),
      })
    }
  }
  for (const paragraph of paragraphs) {
    const lines = paragraph.split('\n')
    const headingMatch = lines[0].match(/^#{1,6}\s+(.+)/)
    if (headingMatch) {
      push()
      heading = clean(headingMatch[1]).slice(0, 60)
      const rest = clean(lines.slice(1).join('\n'))
      if (!rest) continue
      if (current && current.length + rest.length > MAX_CHUNK_CHARS) push()
      current += `${current ? '\n' : ''}${rest}`
      if (current.length >= MAX_CHUNK_CHARS) push()
      continue
    }
    if (current && current.length + paragraph.length > MAX_CHUNK_CHARS) push()
    current += `${current ? '\n' : ''}${paragraph}`
    if (current.length >= MAX_CHUNK_CHARS) push()
  }
  push()
  return chunks
}

function flattenJson(value, depth = 0) {
  if (depth > 4 || value == null) return []
  if (typeof value === 'string') return clean(value) ? [clean(value)] : []
  if (typeof value === 'number' || typeof value === 'boolean') return [String(value)]
  if (Array.isArray(value)) return value.flatMap((item) => flattenJson(item, depth + 1))
  if (typeof value === 'object') {
    const preferred = ['title', 'name', 'question', 'q', 'content', 'text', 'body', 'answer', 'a', 'description']
    const preferredSet = new Set(preferred)
    const parts = []
    for (const key of preferred) if (typeof value[key] === 'string' && clean(value[key])) parts.push(clean(value[key]))
    const out = parts.length ? [clean(parts.join('：'))] : []
    for (const [key, item] of Object.entries(value)) {
      if (preferredSet.has(key) && typeof item === 'string') continue
      if (item != null && typeof item === 'object') out.push(...flattenJson(item, depth + 1))
      else if (!parts.length && item != null) out.push(...flattenJson(item, depth + 1))
    }
    return out
  }
  return []
}

async function walkFiles(dir, prefix = '', depth = 0) {
  if (depth > 2) return []
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) out.push(...(await walkFiles(full, rel, depth + 1)))
    else if (/\.(md|txt|json)$/i.test(entry.name)) out.push({ full, rel })
  }
  return out
}

export class KnowledgeBase {
  constructor({ dir = '', maxSnippets = 2, maxChars = 700 } = {}) {
    this.dir = String(dir || '')
    this.maxSnippets = Math.max(1, Math.min(5, Number(maxSnippets) || 3))
    this.maxChars = Math.max(200, Math.min(3000, Number(maxChars) || 900))
    this.files = []
    this.chunks = []
    this.df = new Map()
    this.avgLen = 1
    this.loadedAt = 0
    this.error = ''
    this.enabled = false
  }

  _buildIndex(chunks) {
    const df = new Map()
    let totalLen = 0
    for (const chunk of chunks) {
      totalLen += chunk.len
      for (const term of chunk.tf.keys()) {
        df.set(term, (df.get(term) ?? 0) + 1)
      }
    }
    return { df, avgLen: chunks.length ? totalLen / chunks.length : 1 }
  }

  async load() {
    if (this._loading) return this._loading
    this._loading = (async () => {
      const nextFiles = []
      const nextChunks = []
      let loadError = ''
      if (!this.dir) {
        this.files = []
        this.chunks = []
        this.df = new Map()
        this.avgLen = 1
        this.error = ''
        this.loadedAt = Date.now()
        return this
      }
      try {
        await mkdir(this.dir, { recursive: true })
        for (const file of await walkFiles(this.dir)) {
          try {
            const info = await stat(file.full)
            if (!info.isFile() || info.size > MAX_FILE_BYTES) continue
            const raw = await readFile(file.full, 'utf8')
            let pieces = []
            if (/\.json$/i.test(file.rel)) pieces = flattenJson(JSON.parse(raw))
            else pieces = [raw]
            const title = path.basename(file.rel, path.extname(file.rel))
            const h1 = String(raw).match(/^#\s+(.+)$/m)?.[1]
            const book = h1 ? clean(h1).slice(0, 60) : title
            for (const piece of pieces) {
              for (const chunk of chunkText(piece, { source: file.rel, title, book })) {
                if (nextChunks.length >= MAX_CHUNKS) break
                nextChunks.push({ ...chunk, id: createHash('sha1').update(`${file.rel}:${nextChunks.length}`).digest('hex').slice(0, 12) })
              }
            }
            nextFiles.push({ source: file.rel, bytes: info.size })
          } catch {
            /* 单个坏文件不拖垮整个知识库 */
          }
        }
        const { df, avgLen } = this._buildIndex(nextChunks)
        this.files = nextFiles
        this.chunks = nextChunks
        this.df = df
        this.avgLen = avgLen
        this.error = ''
        this.loadedAt = Date.now()
      } catch (error) {
        loadError = String(error?.message ?? error).slice(0, 120)
        this.error = loadError
      }
      return this
    })().finally(() => {
      this._loading = null
    })
    return this._loading
  }

  status() {
    return {
      dir: this.dir,
      files: this.files.length,
      books: new Set(this.files.map((item) => item.source)).size,
      chunks: this.chunks.length,
      loadedAt: this.loadedAt,
      error: this.error,
      enabled: this.enabled !== false,
    }
  }

  search(query, { limit = this.maxSnippets, minScore = 0.08 } = {}) {
    const filtered = tokenize(query, { dropStopwords: true })
    const rawTerms = filtered.length ? filtered : tokenize(query, { dropStopwords: false })
    const terms = [...new Set(rawTerms)]
    if (!terms.length || !this.chunks.length) return []

    const n = this.chunks.length
    const avgLen = this.avgLen || 1
    const phrase = clean(query).toLowerCase()
    const queryVec = embed(terms.join(' ') || phrase)

    const rows = this.chunks.map((chunk, index) => {
      let bm25 = 0
      let matched = 0
      for (const term of terms) {
        const tf = chunk.tf.get(term) ?? 0
        if (!tf) continue
        matched += 1
        const df = this.df.get(term) ?? 0
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
        bm25 += idf * ((tf * (BM25_K1 + 1)) / (tf + BM25_K1 * (1 - BM25_B + BM25_B * (chunk.len / avgLen))))
      }
      const lowerText = chunk.text.toLowerCase()
      const lowerTitle = chunk.title.toLowerCase()
      const phraseBoost = phrase.length >= 2 && lowerText.includes(phrase) ? 1.5 : 0
      const titleHits = terms.filter((term) => lowerTitle.includes(term)).length
      const titleBoost = titleHits * 0.45
      const sparse = bm25 + phraseBoost + titleBoost
      const dense = Math.max(0, cosine(queryVec, chunk.vec))
      return { index, chunk, matched, sparse, dense, phraseBoost, titleHits }
    })

    const relevant = rows.filter((row) => row.matched > 0 || row.phraseBoost > 0 || row.titleHits > 0 || row.dense >= 0.25)
    if (!relevant.length) return []

    const bySparse = [...relevant].sort((a, b) => b.sparse - a.sparse)
    const byDense = [...relevant].sort((a, b) => b.dense - a.dense)
    const sparseRank = new Map(bySparse.map((row, idx) => [row.index, idx + 1]))
    const denseRank = new Map(byDense.map((row, idx) => [row.index, idx + 1]))
    const maxSparse = Math.max(1.0, bySparse[0]?.sparse ?? 1.0)

    const fused = relevant.map((row) => {
      const rrf =
        (row.sparse > 0 ? 1 / (RRF_K + sparseRank.get(row.index)) : 0) +
        (row.dense > 0 ? 0.55 / (RRF_K + denseRank.get(row.index)) : 0)
      const normSparse = row.sparse > 0 ? row.sparse / maxSparse : 0
      const score = normSparse * 0.55 + row.dense * 0.25 + rrf * 6.5
      return { chunk: row.chunk, score }
    })
    fused.sort((a, b) => b.score - a.score)

    return fused
      .filter((item) => item.score >= minScore)
      .slice(0, Math.max(1, Math.min(5, Number(limit) || this.maxSnippets)))
      .map(({ chunk: { tf: _tf, len: _len, vec: _vec, ...item }, score }) => ({
        ...item,
        score: Number(score.toFixed(3)),
      }))
  }

  /** 给提示词的形态：像回忆，不像资料粘贴。 */
  format(items = [], { maxChars = this.maxChars } = {}) {
    const picked = items.slice(0, 5)
    if (!picked.length) return ''
    let used = 0
    const lines = []
    for (const item of picked) {
      const snippet = item.text.replace(/\s+/g, ' ').slice(0, Math.max(80, Math.min(360, Math.floor(maxChars / picked.length))))
      if (used + snippet.length > maxChars && lines.length) break
      lines.push(
        `- 《${item.book || item.title}》${item.chapter && item.chapter !== item.book ? `· ${item.chapter}` : ''}：${snippet}`,
      )
      used += snippet.length
    }
    return lines.length
      ? `你脑子里有这几本书，刚刚像是翻了一下：\n${lines.join('\n')}\n用的时候像自己的知识一样自然带出来，不要逐字背，也不要假装比书里知道得更多。`
      : ''
  }

  async importText({ name = '', text = '' } = {}) {
    const body = String(text ?? '')
    if (!body.trim()) throw new Error('知识内容为空')
    if (Buffer.byteLength(body, 'utf8') > MAX_FILE_BYTES) throw new Error('知识文件太大')
    await mkdir(this.dir, { recursive: true })
    const rawBase = path.basename(String(name || 'knowledge.txt')).replace(/[^\w.\-\u4e00-\u9fa5]/g, '_').replace(/^\.+/, '').slice(0, 80)
    const base = rawBase || 'knowledge.txt'
    const filename = /\.(md|txt|json)$/i.test(base) ? base : `${base}.md`
    const target = path.join(this.dir, filename)
    await writeFile(target, body, 'utf8')
    await this.load()
    return { file: filename, ...this.status() }
  }
}
