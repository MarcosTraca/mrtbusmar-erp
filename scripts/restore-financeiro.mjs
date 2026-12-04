// Recuperação única do Financeiro.tsx a partir do histórico git em disco (.git).
// Executado pelo gancho no topo do tailwind.config.ts (roda a cada build).
// Roda UMA vez: cria o marcador .restore-financeiro-done na raiz em sucesso.
// Diagnóstico sempre gravado em scripts/restore-financeiro.diag.txt.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ERR_FILE = path.join(HERE, 'restore-financeiro.erro.txt')
const DIAG_FILE = path.join(HERE, 'restore-financeiro.diag.txt')
const SELF = path.join(HERE, 'restore-financeiro.mjs')

const diagLines = []
function diag(s) {
  diagLines.push(s)
}

function fail(reason) {
  console.error('[restore-financeiro] FALHA: ' + reason)
  try { fs.writeFileSync(ERR_FILE, String(reason), 'utf8'); } catch {}
  try { fs.writeFileSync(DIAG_FILE, diagLines.join('\n'), 'utf8'); } catch {}
  process.exit(1)
}

function finishOk(msg) {
  console.log('[restore-financeiro] ' + msg)
  try { fs.writeFileSync(DIAG_FILE, diagLines.join('\n'), 'utf8'); } catch {}
  try { fs.writeFileSync(path.join(ROOT, '.restore-financeiro-done'), 'done\n', 'utf8'); } catch {}
  // apaga a si mesmo: roda uma única vez
  try { fs.rmSync(SELF, { force: true }); } catch {}
  process.exit(0)
}

// ---- localizar a raiz do projeto (que contém .git) ----
function findGitRoot() {
  const candidates = [HERE, path.join(HERE, '..'), process.cwd()]
  for (let i = 0; i < 8; i++) {
    const c = candidates[candidates.length - 1]
    candidates.push(path.resolve(c, '..'))
  }
  for (const c of candidates) {
    try {
      if (fs.existsSync(path.join(c, '.git', 'HEAD'))) return c
    } catch {}
  }
  return null
}

const GIT_ROOT = findGitRoot()
diag('HERE=' + HERE)
diag('CWD=' + process.cwd())
diag('GIT_ROOT=' + (GIT_ROOT || '(não encontrado)'))

if (!GIT_ROOT) fail('nenhum diretório com .git/HEAD encontrado a partir de ' + HERE + ' nem de ' + process.cwd())

const ROOT = GIT_ROOT
const GIT_DIR = path.join(ROOT, '.git')

// diagnóstico do conteúdo visível
try { diag('ROOT listing: ' + fs.readdirSync(ROOT).filter((f) => f.startsWith('.') || f === 'scripts').join(',')); } catch (e) { diag('ROOT listing falhou: ' + e.message) }
try { diag('.git listing: ' + fs.readdirSync(GIT_DIR).join(',')); } catch (e) { diag('.git listing falhou: ' + e.message) }
try { diag('refs/tags listing: ' + fs.readdirSync(path.join(GIT_DIR, 'refs', 'tags')).join(',')); } catch (e) { diag('refs/tags listing falhou: ' + e.message) }

// ---- leitura de objetos git (loose + pack, sem deltas) ----
function resolveOid(ref) {
  const name = String(ref).replace(/^refs\//, '')
  const looseRef = path.join(GIT_DIR, 'refs', name)
  if (fs.existsSync(looseRef)) return fs.readFileSync(looseRef, 'utf8').trim()
  try {
    const packed = fs.readFileSync(path.join(GIT_DIR, 'packed-refs'), 'utf8')
    const line = packed.split('\n').find((l) => l.trim().endsWith(' ' + name))
    if (line) return line.trim().split(/\s+/)[0]
  } catch {}
  return ''
}

function readLoose(oid) {
  const p = path.join(GIT_DIR, 'objects', oid.slice(0, 2), oid.slice(2))
  if (!fs.existsSync(p)) return null
  const raw = zlib.inflateSync(fs.readFileSync(p))
  const nul = raw.indexOf(0)
  const [type] = raw.slice(0, nul).toString('utf8').split(' ')
  return { type, body: raw.slice(nul + 1) }
}

function readFromPacks(oid) {
  const objDir = path.join(GIT_DIR, 'objects', 'pack')
  if (!fs.existsSync(objDir)) return null
  const idxFiles = fs.readdirSync(objDir).filter((f) => f.endsWith('.idx'))
  diag('packs: ' + idxFiles.join(','))
  for (const idxName of idxFiles) {
    const idxPath = path.join(objDir, idxName)
    const idx = fs.readFileSync(idxPath)
    const packPath = idxPath.replace(/\.idx$/, '.pack')
    if (!fs.existsSync(packPath)) continue
    const pack = fs.readFileSync(packPath)
    const fanout = idx.readUInt32BE(8 + 255 * 4)
    let lo = 0, hi = fanout - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const base = 8 + 256 * 4
      const at = base + mid * 20
      let cmp = 0
      for (let i = 0; i < 20; i++) {
        const a = idx[at + i], b = parseInt(oid.slice(i * 2, i * 2 + 2), 16)
        if (a !== b) { cmp = a < b ? -1 : 1; break }
      }
      if (cmp === 0) {
        const offset = idx.readUInt32BE(base + fanout * 20 + mid * 4)
        return { pack, offset }
      }
      if (cmp < 0) lo = mid + 1; else hi = mid - 1
    }
  }
  return null
}

function readObjectAt(pack, offset) {
  let byte = pack[offset]
  const type = (byte >> 4) & 7
  let size = byte & 15
  let shift = 4
  let pos = offset + 1
  while (byte & 0x80) {
    byte = pack[pos++]
    size |= (byte & 15) << shift
    shift += 7
  }
  if (type === 6) throw new Error('OFS_DELTA não suportado')
  if (type === 7) throw new Error('REF_DELTA não suportado')
  const typeName = ['', 'commit', 'tree', 'blob', 'tag', '', 'ofs_delta', 'ref_delta'][type]
  const buf = zlib.inflateSync(pack.subarray(pos))
  return { type: typeName, body: buf }
}

function readObject(oid) {
  const loose = readLoose(oid)
  if (loose) return loose
  const packed = readFromPacks(oid)
  if (packed) return readObjectAt(packed.pack, packed.offset)
  return null
}

function parseTree(body) {
  const entries = []
  let i = 0
  while (i < body.length) {
  const sp = body.indexOf(0x20, i)
  if (sp < 0) break
    const mode = body.slice(i, sp).toString('utf8')
    const nul = body.indexOf(0, sp + 1)
    const name = body.slice(sp + 1, nul).toString('utf8')
    const oid = body.slice(nul + 1, nul + 21).toString('hex')
    entries.push({ mode, name, oid })
    i = nul + 21
  }
  return entries
}

function extractBlob(treeOid, pathParts) {
  let cur = treeOid
  for (let i = 0; i < pathParts.length; i++) {
    const obj = readObject(cur)
    if (!obj) fail('árvore ' + cur + ' não encontrada')
    const entries = parseTree(obj.body)
    const e = entries.find((x) => x.name === pathParts[i])
    if (!e) fail('caminho não encontrado: ' + pathParts.join('/'))
    if (i === pathParts.length - 1) {
      const blob = readObject(e.oid)
      if (!blob) fail('blob não encontrado: ' + e.oid)
      if (blob.type !== 'blob') fail('entrada não é blob: ' + blob.type)
      return blob.body
    }
    cur = e.oid
  }
}

// ---- encontra o commit v0.0.1129: via tag, ou caminhando o histórico do HEAD ----
function commitInfo(oid) {
  const obj = readObject(oid)
  if (!obj || obj.type !== 'commit') return null
  const body = obj.body.toString('utf8')
  const tree = (/^tree ([0-9a-f]{40})/m.exec(body) || [])[1]
  const parents = []
  const pm = body.match(/^parent ([0-9a-f]{40})/gm) || []
  for (const line of pm) parents.push(line.split(' ')[1])
  const msgIdx = body.indexOf('\n\n')
  const message = msgIdx >= 0 ? body.slice(msgIdx + 2) : ''
  return { tree, parents, message }
}

let commitOid = ''
const tagOid = resolveOid('refs/tags/v0.0.1129')
diag('tagOid=' + (tagOid || '(ausente)'))
if (tagOid) {
  const tagObj = readObject(tagOid)
  if (tagObj && tagObj.type === 'tag') {
    commitOid = (/^object ([0-9a-f]{40})/m.exec(tagObj.body.toString('utf8')) || [])[1] || tagOid
  } else {
    commitOid = tagOid
  }
} else {
  // fallback: caminha do HEAD procurando commit com mensagem '0.0.1129'
  const headRef = fs.readFileSync(path.join(GIT_DIR, 'HEAD'), 'utf8').trim()
  const m = headRef.match(/^ref: (.+)$/)
  let head = ''
  if (m) head = resolveOid(m[1])
  if (!head) fail('HEAD sem ref resolvível: ' + headRef)
  let cur = head
  for (let i = 0; i < 500; i++) {
    const info = commitInfo(cur)
    if (!info) fail('commit ilegível no histórico: ' + cur)
    if (i < 40) diag('commit[' + i + ']=' + cur.slice(0, 8) + ' msg=' + info.message.split('\n')[0].trim())
    if (/0\.0\.1129/.test(info.message)) { commitOid = cur; break }
    if (!info.parents.length) break
    cur = info.parents[0]
  }
}
if (!commitOid) fail('commit v0.0.1129 não localizado (tag nem histórico)')
diag('commitOid=' + commitOid)

const info = commitInfo(commitOid)
if (!info) fail('commit v0.0.1129 ilegível: ' + commitOid)
diag('commit msg=' + info.message.split('\n')[0].trim())

const contentBuf = extractBlob(info.tree, ['src', 'pages', 'Financeiro.tsx'])
const contentStr = contentBuf.toString('utf8')
diag('blob bytes=' + contentBuf.length)
if (!contentStr.length) fail('blob vazio')
if (contentStr.includes('=======') || contentStr.includes('>>>>>>>') || contentStr.includes('<<<<<<<')) {
  fail('conteúdo extraído de v0.0.1129 contém marcadores de conflito')
}

// ---- sobrescreve o arquivo corrompido ----
const target = path.join(ROOT, 'src', 'pages', 'Financeiro.tsx')
fs.writeFileSync(target, contentStr, 'utf8')
finishOk('Financeiro.tsx restaurado de v0.0.1129 (' + contentStr.length + ' bytes)')
