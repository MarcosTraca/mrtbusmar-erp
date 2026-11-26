// css-audit.mjs — auditoria do src/main.css (log, marcadores de conflito e diff)
// Uso: node scripts/css-audit.mjs <rev-opcional>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const rev = process.argv[2] || 'HEAD'

function run(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (e) {
    return `ERRO: ${e.message}\nstdout: ${e.stdout || ''}\nstderr: ${e.stderr || ''}`
  }
}

const log = run(['log', '--format=%H %s', '-12', '--', 'src/main.css'])
console.log('=== log de src/main.css ===')
console.log(log)

const diff = run(['diff', rev, '--', 'src/main.css'])
console.log(`=== diff working tree vs ${rev} -- src/main.css ===`)
console.log(diff)

const css = readFileSync('src/main.css', 'utf8')
const conflictLines = css.split('\n').filter((l) => /^(<{7}|={7}|>{7})/.test(l))
console.log(`=== marcadores de conflito no working tree: ${conflictLines.length} ===`)
console.log(conflictLines.join('\n'))
