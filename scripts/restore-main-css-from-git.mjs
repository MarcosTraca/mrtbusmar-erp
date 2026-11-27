// [0.0.1002] Reparo PONTUAL e SEGURO: restaura src/main.css do commit mais
// recente cujo conteúdo está LIMPO (sem marcadores de conflito git).
// Regras de segurança:
//   1. NUNCA aborta — qualquer falha (git ausente, sem histórico, etc.) é
//      apenas registrada e o processo sai com exit code 0, deixando o QA
//      prosseguir.
//   2. Só grava se o candidato for VALIDADO: sem '^=======' / '^<<<<<<<' /
//      '^>>>>>>>', tamanho plausível (> 20 KB) e contendo as seções
//      conhecidas do arquivo (@tailwind, #os-print-area, proposal-print).
//   3. Se o arquivo atual já está limpo, não faz nada (idempotente).
// Este script é removido na mesma versão — não é infraestrutura permanente.
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'

const TARGET = 'src/main.css'

function isClean(content) {
  return !/^={7}\s*$/m.test(content) && !/^<{7}\s*$/m.test(content) && !/^>{7}\s*$/m.test(content)
}

function looksLikeMainCss(content) {
  return (
    content.includes('@tailwind') &&
    content.includes('#os-print-area') &&
    content.includes('proposal-print') &&
    content.length > 20000
  )
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

try {
  let current = null
  try {
    current = readFileSync(TARGET, 'utf8')
  } catch {}

  if (current !== null && isClean(current) && looksLikeMainCss(current)) {
    console.log('[restore-main-css] main.css atual já está limpo — nada a fazer.')
    process.exit(0)
  }

  const hashes = git(['log', '--format=%H', '--', TARGET]).trim().split('\n').filter(Boolean)
  console.log(
    `[restore-main-css] main.css atual COM conflito — histórico: ${hashes.length} commits`,
  )

  for (const h of hashes) {
    let content
    try {
      content = git(['show', `${h}:${TARGET}`])
    } catch {
      continue
    }
    const subject = (() => {
      try {
        return git(['log', '-1', '--format=%s', h]).trim()
      } catch {
        return ''
      }
    })()
    if (isClean(content) && looksLikeMainCss(content)) {
      writeFileSync(TARGET, content)
      console.log(
        `[restore-main-css] main.css restaurado de ${h.slice(0, 9)} ("${subject}") — ${content.length} bytes, limpo.`,
      )
      process.exit(0)
    }
    console.log(
      `[restore-main-css] ${h.slice(0, 9)} ("${subject}") descartado (conflito/inválido).`,
    )
  }

  console.log('[restore-main-css] nenhum commit com main.css válido — nada gravado, setup segue.')
} catch (e) {
  console.log('[restore-main-css] git indisponível/falhou:', e && e.message, '— setup segue.')
}
process.exit(0)
