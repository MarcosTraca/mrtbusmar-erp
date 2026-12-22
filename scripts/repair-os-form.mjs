// [0.0.1385] Reparo do src/pages/OrdemServicoForm.tsx corrompido (marcadores de
// conflito de merge ~446–2380). Restaura o conteúdo íntegro direto do commit
// v0.0.1377 (64b73d1bf3c0e7c92b6efdc433d348843620632a) lendo os objetos do .git
// (loose via zlib inflate e packs .idx/.pack com resolução de deltas REF/OFS).
// Sem binário git e sem shell neste ambiente — este módulo roda dentro do
// processo Node do build (gancho em tailwind.config.ts). Idempotente: se o
// arquivo alvo já está íntegro, não faz nada. Nunca aborta o build.
import { inflateSync, inflate } from 'node:zlib'
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const COMMIT = '64b73d1bf3c0e7c92b6efdc433d348843620632a'
const TARGET = 'src/pages/OrdemServicoForm.tsx'

const here = dirname(fileURLToPath(import.meta.url))
const gitDir = resolve(here, '..', '.git')

const TYPE_NAMES = { 1: 'commit', 2: 'tree', 3: 'blob', 4: 'tag' }

// ---------- loose objects ----------
function readLoose(sha) {
  const p = join(gitDir, 'objects', sha.slice(0, 2), sha.slice(2))
  if (!existsSync(p) || !readFileSyncSafe(p)) return null
  const raw = inflateSync(readFileSync(p))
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

// ---------- .idx v2 ----------
function idxLookup(idx, want) {
  if (idx.readUInt32BE(0) !== 0xff744f63 || idx.readUInt32BE(4) !== 2) return null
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

// ---------- pack entries (com deltas OFS/REF) ----------
function readPackEntry(pack, idx, offset, depth = 0) {
  if (depth > 32) throw new Error('profundidade de delta excedida')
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
  if (depth > 32) throw new Error('profundidade de delta excedida')
  const loose = readLoose(sha)
  if (loose) return loose
  const want = Buffer.from(sha, 'hex')
  for (const idxName of listPackFiles()) {
    const { idx, pack } = getPack(idxName)
    const off = idxLookup(idx, want)
    if (off !== null) return readPackEntry(pack, idx, off, depth)
  }
  throw new Error(`objeto ${sha} não encontrado (loose nem pack)`)
}

function readFileSyncSafe(p) {
  try {
    const st = readFileSync(p)
    return st.length > 0
  } catch {
    return false
  }
}

function walkTree(treeBody) {
  const entries = []
  let i = 0
  while (i < treeBody.length) {
    const sp = treeBody.indexOf(0x20, i)
    const nul = treeBody.indexOf(0, sp)
    const name = treeBody.slice(sp + 1, nul).toString()
    const sha = treeBody.slice(nul + 1, nul + 21).toString('hex')
    entries.push({ name, sha })
    i = nul + 21
  }
  return entries
}

function findBlobForPath(commitSha, pathParts) {
  const commit = readObjectAny(commitSha)
  if (commit.type !== 'commit') throw new Error(`${commitSha} não é commit (${commit.type})`)
  const treeSha = commit.body.slice(5, 45).toString('hex')
  let cur = readObjectAny(treeSha)
  for (let i = 0; i < pathParts.length; i++) {
    if (cur.type !== 'tree') throw new Error(`não é tree: ${pathParts[i]}`)
    const hit = walkTree(cur.body).find((e) => e.name === pathParts[i])
    if (!hit) throw new Error(`caminho não encontrado no commit: ${pathParts[i]}`)
    cur = readObjectAny(hit.sha)
  }
  if (cur.type !== 'blob') throw new Error('alvo não é blob')
  return cur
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
  let blob
  try {
    blob = findBlobForPath(COMMIT, TARGET.split('/'))
  } catch (e) {
    console.error('[repair-os-form] falha ao extrair blob íntegro do git:', e?.message || e)
    return
  }
  const integro = blob.body.toString('utf8')
  // guardas de sanidade no conteúdo íntegro extraído
  if (!integro.includes('import React')) {
    console.error('[repair-os-form] blob extraído sem "import React" — nada gravado')
    return
  }
  if (integro.includes('=======') || integro.includes('>>>>>>>') || integro.includes('<<<<<<<')) {
    console.error('[repair-os-form] blob extraído contém marcadores de conflito — nada gravado')
    return
  }
  writeFileSync(targetPath, integro)
  console.log(
    `[repair-os-form] ${TARGET} restaurado do commit ${COMMIT.slice(0, 7)} (${integro.length} bytes)`,
  )
}

main()
