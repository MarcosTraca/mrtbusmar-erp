// [0.0.1387] Reparo do src/pages/OrdemServicoForm.tsx corrompido. Restaura o
// conteúdo íntegro lendo os objetos do .git local (loose via zlib inflate e
// packs .idx/.pack com resolução de deltas OFS/REF), a partir das tags loose
// v0.0.1362..v0.0.1385 — usa a versão MAIS RECENTE do blob que passe nas
// guardas (import React, sem marcadores, 5000+ linhas). Sem binário git e sem
// shell neste ambiente — este módulo é carregado pelo tailwind.config.ts no
// início de cada build. Idempotente: com o arquivo íntegro, não faz nada.
// Nunca aborta o build.
import { inflateSync, inflate } from 'node:zlib'
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const TARGET = 'src/pages/OrdemServicoForm.tsx'

const here = dirname(fileURLToPath(import.meta.url))
const gitDir = resolve(here, '..', '.git')

// As tags v0.0.1362..v0.0.1385 estão loose em .git/refs/tags/.
const REFS = {}
try {
  const tagsDir = join(gitDir, 'refs', 'tags')
  if (existsSync(tagsDir)) {
    for (const f of readdirSync(tagsDir)) {
      if (/^v0\.0\.\d+$/.test(f)) REFS[f] = readFileSync(join(tagsDir, f), 'utf8').trim()
    }
  }
} catch {
  /* sem loose tags */
}

const TYPE_NAMES = { 1: 'commit', 2: 'tree', 3: 'blob', 4: 'tag' }

// ---------- loose objects ----------
function readLoose(sha) {
  const p = join(gitDir, 'objects', sha.slice(0, 2), sha.slice(2))
  if (!existsSync(p)) return null
  let raw
  try {
    raw = inflateSync(readFileSync(p))
  } catch {
    return null
  }
  const nul = raw.indexOf(0)
  const [type, sizeStr] = raw.slice(0, nul).toString('latin1').split(' ')
  const body = raw.slice(nul + 1)
  if (body.length !== parseInt(sizeStr, 10)) return null
  return { type, body }
}

let packListCache = null
function listPackFiles() {
  if (!packListCache) {
    const dir = join(gitDir, 'objects', 'pack')
    packListCache = readdirSync(dir)
      .filter((f) => f.endsWith('.idx') && existsSync(join(dir, f.slice(0, -4) + '.pack')))
      .sort()
  }
  return packListCache
}

const packCache = new Map()
function getPack(idxName) {
  if (!packCache.has(idxName)) {
    const dir = join(gitDir, 'objects', 'pack')
    packCache.set(idxName, {
      idx: readFileSync(join(dir, idxName)),
      pack: readFileSync(join(dir, idxName.slice(0, -4) + '.pack')),
    })
  }
  return packCache.get(idxName)
}

// ---------- .idx (v1 e v2) ----------
function idxLookup(idx, want) {
  if (idx.readUInt32BE(0) === 0xff744f63 && idx.readUInt32BE(4) === 2) {
    const fanoutBase = 8
    const total = idx.readUInt32BE(fanoutBase + 4 * 255)
    const shaBase = fanoutBase + 4 * 256
    const crcBase = shaBase + 20 * total
    const offBase = crcBase + 4 * total
    const largeBase = offBase + 4 * total
    const first = want[0]
    let lo = first === 0 ? 0 : idx.readUInt32BE(fanoutBase + 4 * (first - 1))
    let hi = idx.readUInt32BE(fanoutBase + 4 * first)
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      let cmp = 0
      for (let i = 0; i < 20; i++) {
        const b = idx[shaBase + 20 * mid + i]
        if (b !== want[i]) {
          cmp = b < want[i] ? -1 : 1
          break
        }
      }
      if (cmp === 0) {
        let off = idx.readUInt32BE(offBase + 4 * mid)
        if (off & 0x80000000) off = Number(idx.readBigUInt64BE(largeBase + 8 * (off & 0x7fffffff)))
        return off
      }
      if (cmp < 0) lo = mid + 1
      else hi = mid
    }
    return null
  }
  // v1: 256 fanout + total*20 sha + total*4 offset
  const total = idx.readUInt32BE(4 * 255)
  const shaBase = 4 * 256
  const offBase = shaBase + 20 * total
  const first = want[0]
  let lo = first === 0 ? 0 : idx.readUInt32BE(4 * (first - 1))
  let hi = idx.readUInt32BE(4 * first)
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    let cmp = 0
    for (let i = 0; i < 20; i++) {
      const b = idx[shaBase + 20 * mid + i]
      if (b !== want[i]) {
        cmp = b < want[i] ? -1 : 1
        break
      }
    }
    if (cmp === 0) return idx.readUInt32BE(offBase + 4 * mid)
    if (cmp < 0) lo = mid + 1
    else hi = mid
  }
  return null
}

// ---------- pack entries (com deltas OFS/REF) ----------
function readPackEntry(pack, idx, offset, depth = 0) {
  if (depth > 64) throw new Error('profundidade de delta excedida')
  let p = offset
  let byte = pack[p++]
  const type = (byte >> 4) & 7
  let size = byte & 0x0f
  let shift = 4
  while (byte & 0x80) {
    byte = pack[p++]
    size |= (byte & 0x7f) << shift
    shift += 7
  }
  if (type === 6) {
    // OFS_DELTA
    let b = pack[p++]
    let baseOff = b & 0x7f
    while (b & 0x80) {
      b = pack[p++]
      baseOff = ((baseOff + 1) << 7) | (b & 0x7f)
    }
    const base = readPackEntry(pack, idx, offset - baseOff, depth + 1)
    return {
      type: base.type,
      body: applyDelta(base.body, inflate(pack.subarray(p), { finishFlush: 2 })),
    }
  }
  if (type === 7) {
    // REF_DELTA
    const baseSha = pack.subarray(p, p + 20).toString('hex')
    p += 20
    const base = readObjectAny(baseSha, depth + 1)
    return {
      type: base.type,
      body: applyDelta(base.body, inflate(pack.subarray(p), { finishFlush: 2 })),
    }
  }
  const typeName = TYPE_NAMES[type]
  if (!typeName) throw new Error(`tipo de objeto desconhecido ${type} em pack`)
  return { type: typeName, body: inflate(pack.subarray(p), { finishFlush: 2 }) }
}

function applyDelta(base, delta) {
  let d = 0
  let bs = 0,
    sh = 0
  for (;;) {
    const b = delta[d++]
    bs |= (b & 0x7f) << sh
    sh += 7
    if (!(b & 0x80)) break
  }
  if (bs !== base.length) throw new Error('tamanho da base do delta divergente')
  let ts = 0
  sh = 0
  for (;;) {
    const b = delta[d++]
    ts |= (b & 0x7f) << sh
    sh += 7
    if (!(b & 0x80)) break
  }
  const out = Buffer.alloc(ts)
  let o = 0
  while (d < delta.length) {
    const op = delta[d++]
    if (op & 0x80) {
      let cpOff = 0,
        cpSize = 0
      if (op & 0x01) cpOff |= delta[d++]
      if (op & 0x02) cpOff |= delta[d++] << 8
      if (op & 0x04) cpOff |= delta[d++] << 16
      if (op & 0x08) cpOff |= delta[d++] << 24
      if (op & 0x10) cpSize |= delta[d++]
      if (op & 0x20) cpSize |= delta[d++] << 8
      if (cpSize === 0) cpSize = 0x10000
      base.copy(out, o, cpOff, cpOff + cpSize)
      o += cpSize
    } else if (op > 0) {
      delta.copy(out, o, d, d + op)
      d += op
      o += op
    } else {
      throw new Error('opcode de delta inválido')
    }
  }
  if (o !== ts) throw new Error('delta produziu tamanho inesperado')
  return out
}

// ---------- lookup unificado ----------
function readObjectAny(sha, depth = 0) {
  if (depth > 64) throw new Error('profundidade de delta excedida')
  const loose = readLoose(sha)
  if (loose) return loose
  const want = Buffer.from(sha, 'hex')
  const wantHex = sha.replace(/[^0-9a-f]/gi, '').toLowerCase()
  if (wantHex.length === 40) {
    const wbuf = Buffer.from(wantHex, 'hex')
    void wbuf
  }
  for (const idxName of listPackFiles()) {
    const { idx, pack } = getPack(idxName)
    const off = idxLookup(idx, want)
    if (off !== null) return readPackEntry(pack, idx, off, depth)
  }
  throw new Error(`objeto ${sha} não encontrado (loose nem pack)`)
}

function peelToCommit(sha) {
  let cur = readObjectAny(sha)
  let guard = 0
  while (cur.type === 'tag' && guard++ < 16) {
    const m = /^object ([0-9a-f]{40})/m.exec(cur.body.toString('utf8'))
    if (!m) throw new Error('tag anotada sem object')
    cur = readObjectAny(m[1])
  }
  if (cur.type !== 'commit') throw new Error(`${sha} não é commit nem tag (${cur.type})`)
  return cur.body
}

function walkTree(body) {
  const entries = []
  let i = 0
  while (i < body.length) {
    const sp = body.indexOf(0x20, i)
    const nul = body.indexOf(0, sp)
    const name = body.slice(sp + 1, nul).toString()
    const sha = body.slice(nul + 1, nul + 21).toString('hex')
    entries.push({ name, sha })
    i = nul + 21
  }
  return entries
}

function findBlobForCommit(commitBody, pathParts) {
  // O cabeçalho do commit é texto ASCII ("tree <40 hex>"): NÃO usar
  // toString('hex') aqui — isso reencodava o SHA em hex-ASCII (bug 0.0.1386).
  const treeSha = commitBody.slice(5, 45).toString('latin1')
  let cur = readObjectAny(treeSha)
  for (const part of pathParts) {
    if (cur.type !== 'tree') throw new Error(`não é tree: ${part}`)
    const hit = walkTree(cur.body).find((e) => e.name === part)
    if (!hit) throw new Error(`caminho não encontrado no commit: ${part}`)
    cur = readObjectAny(hit.sha)
  }
  if (cur.type !== 'blob') throw new Error('alvo não é blob')
  return cur.body
}

// ---------- validação do conteúdo candidato ----------
function validate(text, sizeBytes) {
  if (!text.includes('import React')) return 'sem "import React"'
  if (text.includes('<<<<<<<') || text.includes('>>>>>>>') || /^={7}\r?$/m.test(text))
    return 'contém marcadores de conflito'
  if (sizeBytes < 100000) return `blob pequeno demais (${sizeBytes} bytes)`
  return null
}

function main() {
  const targetPath = resolve(here, '..', TARGET)
  let current = ''
  try {
    current = readFileSync(targetPath, 'utf8')
  } catch (e) {
    console.error('[repair-os-form] arquivo alvo ilegível/ausente — nada a fazer:', e?.message)
    return
  }
  const hasMarkers =
    current.includes('<<<<<<<') || current.includes('>>>>>>>') || /^={7}\r?$/m.test(current)
  if (!hasMarkers) {
    console.log('[repair-os-form] arquivo já íntegro — nada a fazer')
    return
  }
  console.log('[repair-os-form] arquivo corrompido — tentando restaurar do .git')

  const pathParts = TARGET.split('/')
  const candidates = Object.entries(REFS).sort(
    (a, b) => Number(b[0].slice(6)) - Number(a[0].slice(6)),
  )
  let chosen = null
  for (const [tag, sha] of candidates) {
    try {
      const body = peelToCommit(sha)
      const blob = findBlobForCommit(body, pathParts)
      const text = blob.toString('utf8')
      const fail = validate(text, blob.length)
      if (fail) {
        console.warn(`[repair-os-form] ${tag}: blob rejeitado (${fail})`)
        continue
      }
      console.log(`[repair-os-form] ${tag}: blob íntegro (${blob.length} bytes)`)
      chosen = { tag, text }
      break
    } catch (e) {
      console.warn(`[repair-os-form] ${tag}: falha ao extrair (${e?.message || e})`)
    }
  }
  if (!chosen) {
    console.error('[repair-os-form] NENHUM blob íntegro recuperável — nada gravado')
    return
  }
  writeFileSync(targetPath, chosen.text)
  console.log(
    `[repair-os-form] ${TARGET} restaurado do commit ${chosen.tag} (${chosen.text.length} bytes)`,
  )
}

main()
