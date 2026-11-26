// run-git.mjs — executa um comando git e imprime stdout/stderr
import { execFileSync } from 'node:child_process'

function git(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (e) {
    return `ERRO: ${e.message}\nstdout: ${e.stdout || ''}\nstderr: ${e.stderr || ''}`
  }
}

console.log(git(process.argv.slice(2)))
