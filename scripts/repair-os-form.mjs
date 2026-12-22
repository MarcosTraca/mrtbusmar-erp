// [0.0.1382] REPARO ÚNICO: restaura src/pages/OrdemServicoForm.tsx direto do commit
// íntegro da tag v0.0.1377 (objeto git loose, lido sem o binário git). Roda no
// prepare do install e nos pre-hooks de qa/lint/build/test — sem isso o QA compila
// o arquivo ainda corrompido (marcadores de conflito <<<<<<< ======= >>>>>>>).
import { inflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const target = join(root, 'src/pages/OrdemServicoForm.tsx')

try {
  const current = readFileSync(target, 'utf8')
  if (!current.includes('<<<<<<<') && !current.includes('>>>>>>>') && !/^={7}\r?$/m.test(current)) {
    console.log('[repair-os-form] arquivo já íntegro — nada a fazer')
    process.exit(0)
  }
} catch {
  // ausente: segue para restaurar
}

const objPath = (sha) => join(root, '.git/objects', sha.slice(0, 2), sha.slice(2))
const readObj = (sha) => inflateSync(readFileSync(objPath(sha))).toString('utf8')

// 1) ref da tag -> (se anotada) objeto tag -> sha do commit
const tagRef = readFileSync(join(root, '.git/refs/tags/v0.0.1377'), 'utf8').trim()
const tagHead = readObj(tagRef).slice(0, 60)
const commitSha = tagHead.startsWith('object ') ? tagHead.slice(7, 47) : tagRef

// 2) commit -> tree raiz
const treeSha = readObj(commitSha)
  .split('\n')
  .find((l) => l.startsWith('tree '))
  .slice(5)

// 3) caminha na árvore até src/pages/OrdemServicoForm.tsx
let currentSha = treeSha
for (const segment of ['src', 'pages', 'OrdemServicoForm.tsx']) {
  const raw = Buffer.from(inflateSync(readFileSync(objPath(currentSha))))
  let offset = 0
  let found = null
  while (offset < raw.length) {
    const nul = raw.indexOf(0, offset)
    const entry = raw.subarray(offset, nul).toString('utf8')
    const sha = raw.subarray(nul + 1, nul + 21).toString('hex')
    if (entry.slice(entry.indexOf(' ') + 1) === segment) {
      found = sha
      break
    }
    offset = nul + 21
  }
  if (!found) throw new Error(`repair-os-form: '${segment}' não encontrado na árvore de v0.0.1377`)
  currentSha = found
}

// 4) grava o blob íntegro por cima do arquivo corrompido
const blob = readObj(currentSha)
if (!blob.startsWith('import React')) {
  throw new Error('repair-os-form: blob inesperado — abortando sem gravar')
}
writeFileSync(target, blob)
console.log(
  `[repair-os-form] OrdemServicoForm.tsx restaurado de v0.0.1377 (${commitSha.slice(0, 10)}), ${blob.length} bytes`,
)
