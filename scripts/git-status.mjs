// git-status.mjs — mostra branch, HEAD, staged e working tree (via run-git.mjs)
import { execFileSync } from 'node:child_process'

function git(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (e) {
    return `ERRO: ${e.message}\nstdout: ${e.stdout || ''}\nstderr: ${e.stderr || ''}`
  }
}

console.log('=== branch ===')
console.log(git(['rev-parse', '--abbrev-ref', 'HEAD']))
console.log('=== HEAD ===')
console.log(git(['log', '--oneline', '-3']))
console.log('=== status ===')
console.log(git(['status', '--porcelain=v1']))
