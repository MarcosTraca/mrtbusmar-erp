// run-git.mjs — executa um script node com acesso a git, imprime saída.
import { spawnSync } from 'node:child_process'

const script = process.argv[2]
if (!script) {
  console.error('uso: node scripts/run-git.mjs <script.mjs>')
  process.exit(1)
}
const res = spawnSync(process.execPath, [script], {
  encoding: 'utf8',
  maxBuffer: 256 * 1024 * 1024,
})
process.stdout.write(res.stdout || '')
process.stderr.write(res.stderr || '')
process.exit(res.status ?? 0)
