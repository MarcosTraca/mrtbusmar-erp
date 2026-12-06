/// <reference path="../pb_data/types.d.ts" />
/* eslint-disable */
/**
 * legacy_backup_restore.pb.js — [0.0.1202] Resgate dos anexos legados (PS/OS)
 * apagados do storage pelo bug do multipart sem `files+` (0.0.1199–0.0.1201: o
 * save substituía a lista `files` inteira ⇒ o PocketBase apagou do storage os
 * arquivos que saíram da lista). A 0.0.1201 fechou a torneira; esta rodada
 * tenta RECUPERAR o conteúdo dos arquivos perdidos.
 *
 * IMPORTANTE (instância MRT — padrão do projeto): o runtime Goja roda cada
 * callback num pool de VM separado, então TODA a lógica vive DENTRO de cada
 * callback (nenhuma função ou constante de topo é referenciada dentro deles).
 *
 * MECANISMO (tudo em hooks — $filesystem NÃO existe em migrações, já provado
 * na 0.0.1193):
 *
 *  1. POST /backend/v1/mrt/diag-legacy-storage (requireAuth)
 *     Diagnóstico SEM RISCO (não escreve nada): varre os registros de
 *     service_proposals/service_orders, confere arquivo por arquivo no storage
 *     live (pb_data/storage/<collectionId>/<recordId>/<nome> via $os.stat),
 *     lista os AUSENTES e PROCURA backups no disco ($os.readDir em
 *     pb_data/backups, pb_backup e vizinhos, com 1 nível de recursão).
 *     Rastro em migration_logs (summary + 1 linha por record com faltantes).
 *
 *  2. POST /backend/v1/mrt/restore-legacy-backup (requireAuth)
 *     Varre os zips do mais recente ao mais antigo, lê cada um com $os.readFile
 *     (SÓ LEITURA — $os.writeFile NÃO existe neste runtime; a escrita no
 *     storage é 100% via $filesystem.fileFromBytes + $app.save, mecanismo
 *     comprovado na conversão 0.0.1194), abre o ZIP com leitor mínimo próprio
 *     (central directory + inflate DEFLATE raw — blocos stored/fixed/dynamic,
 *     CRC32 conferido; sem biblioteca externa porque não existe em Goja), e
 *     para cada path storage/<collectionId>/<recordId>/<legado_*|anexo_*> que
 *     case com um nome ausente de um registro, restaura: lista `files` atual +
 *     nome (MERGE — NUNCA remove nada). Só entra no alvo quem NÃO existe no
 *     storage live (idempotente por construção) e quem ainda não tem marcador
 *     em migration_logs (run_key='restore-legacy-backup-file', record_id=
 *     '<recordId>/<filename>', status='restored'|'no-backup').
 *
 *  3. POST /backend/v1/mrt/rebuild-legacy-from-db (requireAuth)
 *     Correção para a classe de registros cujo attachments_data ainda guarda o
 *     BASE64 original (nunca convertidos ⇒ nunca apagados). Roda a mesma
 *     conversão da 0.0.1194 num run_key próprio. Classe vazia hoje; existe
 *     para o caso de o diagnóstico revelar algum.
 *
 * LIMITAÇÕES DO AMBIENTE (comprovadas):
 *  - $os sem writeFile/create neste runtime ⇒ nada é escrito direto no disco;
 *    a inserção no storage é só via $filesystem.fileFromBytes + save do record.
 *  - Nenhuma biblioteca zip/inflate disponível em Goja ⇒ leitor próprio abaixo.
 *  - O nome de arquivo gerado por $filesystem.fileFromBytes PRESERVA o nome
 *    pedido (mesma prova da 0.0.1194: legado_* criados com o nome exato).
 *  - backup mecânico (`/api/backups`) precisa de superuser token válido; se
 *    indisponível, a rota 1 mostra exatamente o que há no disco.
 */

// ==================== ROTAS (cada uma autocontida) =========================

routerAdd(
  'POST',
  '/backend/v1/mrt/diag-legacy-storage',
  function (e) {
    const TAG = '[LEGACY_DIAG]'
    const RUN_KEY = 'diag-legacy-storage-' + new Date().toISOString().slice(0, 10)
    try {
      // ---------- helpers locais (pool de VM separado) ----------
      const joinPath = function (a, b) {
        if (!a) return String(b)
        return String(a).replace(/\/+$/, '') + '/' + String(b).replace(/^\/+/, '')
      }
      const statPath = function (p) {
        try {
          return !!$os.stat(p)
        } catch (_) {
          return false
        }
      }
      const entryName = function (entry) {
        try {
          return String(entry.Name())
        } catch (_) {
          return String(entry)
        }
      }
      const entryIsDir = function (entry) {
        try {
          return !!entry.IsDir()
        } catch (_) {
          return false
        }
      }
      const logsCol = (function () {
        try {
          return $app.findCollectionByNameOrId('migration_logs')
        } catch (_) {
          return null
        }
      })()
      const addLog = function (runKey, recordId, status, message) {
        if (!logsCol) return
        try {
          const r = new Record(logsCol)
          r.set('run_key', String(runKey))
          r.set('collection_name', '')
          r.set('record_id', String(recordId || ''))
          r.set('status', String(status))
          r.set('message', String(message || '').slice(0, 900))
          $app.save(r)
        } catch (_) {}
      }
      const logInfo = function (msg) {
        try {
          console.log(TAG + ' ' + msg)
        } catch (_) {}
      }

      // ---------- 1. estado dos anexos legados ----------
      const targets = ['service_proposals', 'service_orders']
      const state = { scanned: {}, present: {}, missing: {}, refs: {} }
      for (const colName of targets) {
        let colId = ''
        try {
          colId = String($app.findCollectionByNameOrId(colName).id)
        } catch (eCol) {
          state[colName] = { error: String(eCol).slice(0, 200) }
          continue
        }
        let offset = 0
        let scanned = 0
        while (offset < 30000) {
          let records = []
          try {
            records = $app.findRecordsByFilter(colName, 'id != ""', '-created,id', 100, offset)
          } catch (eF) {
            state[colName] = { error: String(eF).slice(0, 200) }
            break
          }
          if (!records || records.length === 0) break
          offset += records.length
          for (const rec of records) {
            scanned++
            const rid = String(rec.get('id') || '')
            let files = []
            try {
              const f = rec.get('files') || []
              files = Array.isArray(f)
                ? f.map(function (x) {
                    return String(x && x.name ? x.name : x)
                  })
                : f
                  ? [String(f)]
                  : []
            } catch (_) {
              files = []
            }
            if (files.length === 0) continue
            const baseDir = 'pb_data/storage/' + colId + '/' + rid
            const present = []
            const missing = []
            for (const fname of files) {
              if (statPath(joinPath(baseDir, fname))) present.push(fname)
              else missing.push(fname)
            }
            state.refs[rid] = {
              col: colName,
              colId: colId,
              files: files,
              present: present,
              missing: missing,
            }
            if (missing.length) state.missing[rid] = missing
            if (present.length) state.present[rid] = present
          }
        }
        state.scanned[colName] = scanned
      }

      // ---------- 2. busca de backups no disco ----------
      const foundBackups = []
      const backupDirs = [
        'pb_data/backups',
        'pb_data/pb_backup',
        'pb_backup',
        '../pb_backup',
        '../backups',
        'backups',
      ]
      const backupProbes = {}
      for (const dir of backupDirs) {
        const probe = { exists: statPath(dir), entries: [] }
        if (probe.exists) {
          let entries = null
          try {
            entries = $os.readDir(dir)
          } catch (eD) {
            probe.error = String(eD).slice(0, 160)
            entries = null
          }
          for (const entry of entries || []) {
            const nm = entryName(entry)
            const isDir = entryIsDir(entry)
            probe.entries.push((isDir ? 'd:' : 'f:') + nm)
            const path = joinPath(dir, nm)
            if (isDir) {
              // 1 nível de recursão: <dir>/<subpasta>/<arquivo>.zip
              let sub = null
              try {
                sub = $os.readDir(path)
              } catch (_) {
                sub = null
              }
              for (const subEntry of sub || []) {
                const subNm = entryName(subEntry)
                if (!entryIsDir(subEntry) && /\.zip$/i.test(subNm))
                  foundBackups.push(joinPath(path, subNm))
              }
            } else if (/\.zip$/i.test(nm)) {
              foundBackups.push(path)
            }
          }
        }
        backupProbes[dir] = probe
      }
      // backup único (arquivo zip, não diretório)
      for (const f of ['pb_data/backups.zip', 'pb_data/pb_backup.zip', 'pb_backup.zip']) {
        if (statPath(f)) foundBackups.push(f)
      }
      foundBackups.sort().reverse() // mais recente primeiro (timestamp no nome)

      let missingFiles = 0
      for (const rid of Object.keys(state.missing)) missingFiles += state.missing[rid].length

      addLog(
        RUN_KEY,
        '',
        'summary',
        'missing_records=' +
          Object.keys(state.missing).length +
          ' missing_files=' +
          missingFiles +
          ' backups=' +
          foundBackups.length,
      )
      let n = 0
      for (const rid of Object.keys(state.missing)) {
        if (n >= 40) break
        n++
        addLog(RUN_KEY, rid, 'missing', state.missing[rid].join(', '))
      }
      logInfo(
        'missing_records=' +
          Object.keys(state.missing).length +
          ' missing_files=' +
          missingFiles +
          ' backups=' +
          foundBackups.length,
      )

      return e.json(200, {
        scanned: state.scanned,
        missing_records: Object.keys(state.missing).length,
        missing_files: missingFiles,
        missing: state.missing,
        present_count: Object.keys(state.present).length,
        backup_probes: backupProbes,
        backups: foundBackups,
      })
    } catch (err) {
      try {
        console.log(TAG + ' falhou: ' + err)
      } catch (_) {}
      return e.json(500, { error: String(err) })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/mrt/restore-legacy-backup',
  function (e) {
    const TAG = '[LEGACY_BACKUP_RESTORE]'
    // run_key FIXO: os marcadores '<rid>/<fname>' gravados nele são a guarda de
    // idempotência — rodadas novas pulam o que já foi restaurado.
    const RUN_KEY = 'restore-legacy-backup-file'
    try {
      // ---------- helpers locais (pool de VM separado) ----------
      const joinPath = function (a, b) {
        if (!a) return String(b)
        return String(a).replace(/\/+$/, '') + '/' + String(b).replace(/^\/+/, '')
      }
      const statPath = function (p) {
        try {
          return !!$os.stat(p)
        } catch (_) {
          return false
        }
      }
      const entryName = function (entry) {
        try {
          return String(entry.Name())
        } catch (_) {
          return String(entry)
        }
      }
      const entryIsDir = function (entry) {
        try {
          return !!entry.IsDir()
        } catch (_) {
          return false
        }
      }
      const logsCol = (function () {
        try {
          return $app.findCollectionByNameOrId('migration_logs')
        } catch (_) {
          return null
        }
      })()
      const addLog = function (runKey, recordId, status, message) {
        if (!logsCol) return
        try {
          const r = new Record(logsCol)
          r.set('run_key', String(runKey))
          r.set('collection_name', '')
          r.set('record_id', String(recordId || ''))
          r.set('status', String(status))
          r.set('message', String(message || '').slice(0, 900))
          $app.save(r)
        } catch (_) {}
      }
      const logInfo = function (msg) {
        try {
          console.log(TAG + ' ' + msg)
        } catch (_) {}
      }

      // ---------- leitor de ZIP (sem biblioteca em Goja) ----------
      const crcTable = (function () {
        const t = new Array(256)
        for (let n = 0; n < 256; n++) {
          let c = n
          for (let k = 0; k < 8; k++) {
            if (c & 1) c = (0xedb88320 ^ (c >>> 1)) >>> 0
            else c = c >>> 1
          }
          t[n] = c >>> 0
        }
        return t
      })()
      const crc32 = function (bytes, offset, len) {
        let c = 0xffffffff
        for (let i = offset; i < offset + len; i++) {
          c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
        }
        return (c ^ 0xffffffff) >>> 0
      }
      const LEN_BASE = [
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115,
        131, 163, 195, 227, 258,
      ]
      const LEN_EXTRA = [
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
      ]
      const DIST_BASE = [
        1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
        2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
      ]
      const DIST_EXTRA = [
        0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12,
        13, 13,
      ]
      const CODE_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]

      // Tabelas canônicas de Huffman no formato do algoritmo "puff" (Mark Adler)
      const buildHuffman = function (lengths) {
        const count = new Array(16)
        for (let i = 0; i < 16; i++) count[i] = 0
        for (let i = 0; i < lengths.length; i++) if (lengths[i]) count[lengths[i]]++
        const offs = new Array(16)
        offs[1] = 0
        for (let len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len]
        let total = 0
        for (let len = 1; len <= 15; len++) total += count[len]
        const symbol = new Array(total)
        for (let sym = 0; sym < lengths.length; sym++) {
          if (lengths[sym]) symbol[offs[lengths[sym]]++] = sym
        }
        return { count: count, symbol: symbol }
      }

      const inflateRaw = function (comp) {
        let pos = 0
        let bitBuf = 0
        let bitCnt = 0
        const out = []
        const bits = function (n) {
          while (bitCnt < n) {
            if (pos >= comp.length) throw new Error('deflate: fim inesperado')
            bitBuf |= comp[pos] << bitCnt
            pos++
            bitCnt += 8
          }
          const v = bitBuf & ((1 << n) - 1)
          bitBuf >>>= n
          bitCnt -= n
          return v
        }
        // decoder canônico "puff": consome 1 bit por nível de comprimento
        const decode = function (huff) {
          let code = 0
          let first = 0
          let index = 0
          for (let len = 1; len <= 15; len++) {
            code |= bits(1)
            const cnt = huff.count[len] | 0
            if (code - first < cnt) return huff.symbol[index + (code - first)]
            index += cnt
            first = (first + cnt) << 1
            code <<= 1
          }
          throw new Error('deflate: codigo invalido')
        }
        while (true) {
          const bfinal = bits(1)
          const btype = bits(2)
          if (btype === 0) {
            // stored: realinhar ao byte
            bitBuf = 0
            bitCnt = 0
            if (pos + 4 > comp.length) throw new Error('deflate: stored truncado')
            const len = comp[pos] | (comp[pos + 1] << 8)
            pos += 4
            for (let i = 0; i < len; i++) out.push(comp[pos + i])
            pos += len
          } else if (btype === 1 || btype === 2) {
            let lit, dist
            if (btype === 1) {
              const litLengths = new Array(288)
              for (let i = 0; i < 144; i++) litLengths[i] = 8
              for (let i = 144; i < 256; i++) litLengths[i] = 9
              for (let i = 256; i < 280; i++) litLengths[i] = 7
              for (let i = 280; i < 288; i++) litLengths[i] = 8
              lit = buildHuffman(litLengths)
              const distLengths = []
              for (let i = 0; i < 30; i++) distLengths.push(5)
              dist = buildHuffman(distLengths)
            } else {
              const hlit = bits(5) + 257
              const hdist = bits(5) + 1
              const hclen = bits(4) + 4
              const clLengths = []
              for (let i = 0; i < 19; i++) clLengths.push(0)
              for (let i = 0; i < hclen; i++) clLengths[CODE_ORDER[i]] = bits(3)
              const clHuff = buildHuffman(clLengths)
              const allLengths = []
              while (allLengths.length < hlit + hdist) {
                const sym = decode(clHuff)
                if (sym < 16) {
                  allLengths.push(sym)
                } else if (sym === 16) {
                  if (allLengths.length === 0) throw new Error('deflate: rep sem anterior')
                  const prev = allLengths[allLengths.length - 1]
                  const rep = 3 + bits(2)
                  for (let i = 0; i < rep; i++) allLengths.push(prev)
                } else if (sym === 17) {
                  const rep = 3 + bits(3)
                  for (let i = 0; i < rep; i++) allLengths.push(0)
                } else {
                  const rep = 11 + bits(7)
                  for (let i = 0; i < rep; i++) allLengths.push(0)
                }
              }
              lit = buildHuffman(allLengths.slice(0, hlit))
              dist = buildHuffman(allLengths.slice(hlit, hlit + hdist))
            }
            const lenBase = LEN_BASE
            const lenExtra = LEN_EXTRA
            const distBase = DIST_BASE
            const distExtra = DIST_EXTRA
            while (true) {
              const sym = decode(lit)
              if (sym === 256) break
              if (sym < 256) {
                out.push(sym)
              } else {
                const li = sym - 257
                if (li < 0 || li >= lenBase.length)
                  throw new Error('deflate: simbolo comprimento invalido ' + sym)
                const length = lenBase[li] + (lenExtra[li] ? bits(lenExtra[li]) : 0)
                const dsym = decode(dist)
                if (dsym < 0 || dsym >= distBase.length)
                  throw new Error('deflate: simbolo distancia invalido ' + dsym)
                const distance = distBase[dsym] + (distExtra[dsym] ? bits(distExtra[dsym]) : 0)
                if (distance > out.length) throw new Error('deflate: distancia maior que a saida')
                const from = out.length - distance
                for (let i = 0; i < length; i++) out.push(out[from + i])
              }
            }
          } else {
            throw new Error('deflate: btype 3 invalido')
          }
          if (bfinal) break
        }
        return out
      }

      const zipEntries = function (zipBytes) {
        let eocd = -1
        const start = zipBytes.length - 22
        const limit = Math.max(0, zipBytes.length - 65557)
        for (let i = start; i >= limit; i--) {
          if (
            zipBytes[i] === 0x50 &&
            zipBytes[i + 1] === 0x4b &&
            zipBytes[i + 2] === 0x05 &&
            zipBytes[i + 3] === 0x06
          ) {
            eocd = i
            break
          }
        }
        if (eocd < 0) throw new Error('zip sem EOCD')
        const cdCount = zipBytes[eocd + 10] | (zipBytes[eocd + 11] << 8)
        const cdOffset =
          (zipBytes[eocd + 16] |
            (zipBytes[eocd + 17] << 8) |
            (zipBytes[eocd + 18] << 16) |
            (zipBytes[eocd + 19] << 24)) >>>
          0
        const entries = []
        let p = cdOffset
        for (let n = 0; n < cdCount; n++) {
          if (p + 46 > zipBytes.length) break
          if (
            zipBytes[p] !== 0x50 ||
            zipBytes[p + 1] !== 0x4b ||
            zipBytes[p + 2] !== 0x01 ||
            zipBytes[p + 3] !== 0x02
          )
            break
          const method = zipBytes[p + 10] | (zipBytes[p + 11] << 8)
          const crc =
            (zipBytes[p + 16] |
              (zipBytes[p + 17] << 8) |
              (zipBytes[p + 18] << 16) |
              (zipBytes[p + 19] << 24)) >>>
            0
          const compSize =
            (zipBytes[p + 20] |
              (zipBytes[p + 21] << 8) |
              (zipBytes[p + 22] << 16) |
              (zipBytes[p + 23] << 24)) >>>
            0
          const nameLen = zipBytes[p + 28] | (zipBytes[p + 29] << 8)
          const extraLen = zipBytes[p + 30] | (zipBytes[p + 31] << 8)
          const commentLen = zipBytes[p + 32] | (zipBytes[p + 33] << 8)
          const localOff =
            (zipBytes[p + 42] |
              (zipBytes[p + 43] << 8) |
              (zipBytes[p + 44] << 16) |
              (zipBytes[p + 45] << 24)) >>>
            0
          let name = ''
          for (let i = 0; i < nameLen; i++) name += String.fromCharCode(zipBytes[p + 46 + i])
          entries.push({
            name: name,
            method: method,
            crc: crc,
            compSize: compSize,
            localOff: localOff,
          })
          p += 46 + nameLen + extraLen + commentLen
        }
        return entries
      }

      const zipExtract = function (zipBytes, entry) {
        const p = entry.localOff
        if (
          zipBytes[p] !== 0x50 ||
          zipBytes[p + 1] !== 0x4b ||
          zipBytes[p + 2] !== 0x03 ||
          zipBytes[p + 3] !== 0x04
        ) {
          throw new Error('local header invalido em ' + entry.localOff)
        }
        const nameLen = zipBytes[p + 26] | (zipBytes[p + 27] << 8)
        const extraLen = zipBytes[p + 28] | (zipBytes[p + 29] << 8)
        const dataStart = p + 30 + nameLen + extraLen
        if (entry.method === 0) {
          const out = new Array(entry.compSize)
          for (let i = 0; i < entry.compSize; i++) out[i] = zipBytes[dataStart + i]
          return out
        }
        if (entry.method !== 8) throw new Error('metodo nao suportado: ' + entry.method)
        const comp = zipBytes.slice(dataStart, dataStart + entry.compSize)
        return inflateRaw(comp)
      }

      // ---------- 1. estado dos anexos legados ----------
      const targets = ['service_proposals', 'service_orders']
      const state = { scanned: {}, refs: {}, missing: {}, present: {} }
      for (const colName of targets) {
        let colId = ''
        try {
          colId = String($app.findCollectionByNameOrId(colName).id)
        } catch (eCol) {
          state[colName] = { error: String(eCol).slice(0, 200) }
          continue
        }
        let offset = 0
        let scanned = 0
        while (offset < 30000) {
          let records = []
          try {
            records = $app.findRecordsByFilter(colName, 'id != ""', '-created,id', 100, offset)
          } catch (eF) {
            state[colName] = { error: String(eF).slice(0, 200) }
            break
          }
          if (!records || records.length === 0) break
          offset += records.length
          for (const rec of records) {
            scanned++
            const rid = String(rec.get('id') || '')
            let files = []
            try {
              const f = rec.get('files') || []
              files = Array.isArray(f)
                ? f.map(function (x) {
                    return String(x && x.name ? x.name : x)
                  })
                : f
                  ? [String(f)]
                  : []
            } catch (_) {
              files = []
            }
            if (files.length === 0) continue
            const baseDir = 'pb_data/storage/' + colId + '/' + rid
            const present = []
            const missing = []
            for (const fname of files) {
              if (statPath(joinPath(baseDir, fname))) present.push(fname)
              else missing.push(fname)
            }
            state.refs[rid] = {
              col: colName,
              colId: colId,
              files: files,
              present: present,
              missing: missing,
            }
            if (missing.length) state.missing[rid] = missing
            if (present.length) state.present[rid] = present
          }
        }
        state.scanned[colName] = scanned
      }

      // ---------- 2. busca de backups no disco ----------
      const foundBackups = []
      const backupDirs = [
        'pb_data/backups',
        'pb_data/pb_backup',
        'pb_backup',
        '../pb_backup',
        '../backups',
        'backups',
      ]
      for (const dir of backupDirs) {
        if (!statPath(dir)) continue
        let entries = null
        try {
          entries = $os.readDir(dir)
        } catch (_) {
          continue
        }
        for (const entry of entries || []) {
          const nm = entryName(entry)
          const isDir = entryIsDir(entry)
          const path = joinPath(dir, nm)
          if (isDir) {
            let sub = null
            try {
              sub = $os.readDir(path)
            } catch (_) {
              sub = null
            }
            for (const subEntry of sub || []) {
              const subNm = entryName(subEntry)
              if (!entryIsDir(subEntry) && /\.zip$/i.test(subNm))
                foundBackups.push(joinPath(path, subNm))
            }
          } else if (/\.zip$/i.test(nm)) {
            foundBackups.push(path)
          }
        }
      }
      for (const f of ['pb_data/backups.zip', 'pb_data/pb_backup.zip', 'pb_backup.zip']) {
        if (statPath(f)) foundBackups.push(f)
      }
      foundBackups.sort().reverse()

      // ---------- 3. restauração ----------
      // mapa nome ausente -> [ {rid, col, colId} ]
      const missingByName = {}
      for (const rid of Object.keys(state.missing)) {
        for (const fname of state.missing[rid]) {
          if (!/^(legado_|anexo_)/.test(fname)) continue
          if (!missingByName[fname]) missingByName[fname] = []
          missingByName[fname].push({
            rid: rid,
            col: state.refs[rid].col,
            colId: state.refs[rid].colId,
          })
        }
      }
      const targetsTotal = Object.keys(missingByName).length
      addLog(
        RUN_KEY,
        '',
        'info',
        'backups=' +
          foundBackups.length +
          ' alvos=' +
          targetsTotal +
          ' [' +
          foundBackups.slice(0, 8).join(' | ') +
          ']',
      )
      logInfo('backups=' + foundBackups.length + ' alvos=' + targetsTotal)

      const doneMarkers = {}
      try {
        const recs = $app.findRecordsByFilter(
          'migration_logs',
          "run_key='restore-legacy-backup-file'",
          '-created,id',
          500,
          0,
        )
        for (const r of recs || []) {
          doneMarkers[String(r.get('record_id') || '')] = true
        }
      } catch (_) {}

      const stats = { backups: foundBackups.length, restored: 0, noBackup: 0, errors: 0 }
      const restoredNames = {}
      const noBackupNames = {}

      if (foundBackups.length === 0) {
        addLog(RUN_KEY, '', 'summary', 'backups=0 — nada a fazer (sem zip acessivel no disco)')
        logInfo('backups=0 — nada a fazer')
      } else if (targetsTotal === 0) {
        addLog(RUN_KEY, '', 'summary', 'alvos=0 — nada ausente')
        logInfo('alvos=0 — nada ausente')
      } else {
        for (const zipPath of foundBackups) {
          let remaining = 0
          for (const nm2 of Object.keys(missingByName)) {
            if (!restoredNames[nm2] && !noBackupNames[nm2]) remaining++
          }
          if (remaining === 0) break
          let zipBytes = null
          try {
            zipBytes = $os.readFile(zipPath)
          } catch (eRead) {
            addLog(
              RUN_KEY,
              '',
              'error',
              'falha ao ler ' + zipPath + ': ' + String(eRead).slice(0, 200),
            )
            stats.errors++
            continue
          }
          let entries = []
          try {
            entries = zipEntries(zipBytes)
          } catch (eZip) {
            addLog(
              RUN_KEY,
              '',
              'error',
              'zip invalido ' + zipPath + ': ' + String(eZip).slice(0, 200),
            )
            stats.errors++
            continue
          }
          addLog(RUN_KEY, '', 'info', 'zip ' + zipPath + ': ' + entries.length + ' entradas')

          for (const entry of entries) {
            const m = /(?:^|\/)storage\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(entry.name)
            if (!m) continue
            const rid = m[2]
            const fname = m[3]
            if (!/^(legado_|anexo_)/.test(fname)) continue
            if (!missingByName[fname]) continue
            if (restoredNames[fname]) continue
            if (doneMarkers[rid + '/' + fname]) continue
            const zipTargets = missingByName[fname]
            let data = null
            try {
              data = zipExtract(zipBytes, entry)
            } catch (eInf) {
              addLog(
                RUN_KEY,
                rid + '/' + fname,
                'error',
                'inflate falhou (' + zipPath + '): ' + String(eInf).slice(0, 200),
              )
              stats.errors++
              continue
            }
            if (!data || data.length === 0) {
              addLog(RUN_KEY, rid + '/' + fname, 'error', 'conteudo vazio no zip ' + zipPath)
              stats.errors++
              continue
            }
            if (entry.crc) {
              const got = crc32(data, 0, data.length)
              if (got !== entry.crc) {
                addLog(
                  RUN_KEY,
                  rid + '/' + fname,
                  'error',
                  'CRC divergente (' + zipPath + '): esperado ' + entry.crc + ' obtido ' + got,
                )
                stats.errors++
                continue
              }
            }
            let applied = false
            for (const tgt of zipTargets) {
              try {
                const rec = $app.findRecordById(tgt.col, tgt.rid)
                const current = rec.get('files') || []
                // lista de OBJETOS (mesma forma do conversor 0.0.1194): o
                // filesystem.File de fileFromBytes vai direto no array
                const list = Array.isArray(current) ? current.slice() : current ? [current] : []
                let already = false
                for (const x of list) {
                  const n = String(x && x.name ? x.name : x)
                  if (n === fname) {
                    already = true
                    break
                  }
                }
                if (already) {
                  // já voltou à lista (storage live deve tê-lo) — nada a fazer
                  applied = true
                  continue
                }
                const fb = $filesystem.fileFromBytes(data, fname)
                // o nome morto pode estar na lista como string — substitui pelo
                // objeto File real (MERGE: nada é removido, só a referência vira real)
                let replaced = false
                for (let i = 0; i < list.length; i++) {
                  const x = list[i]
                  const n = String(x && x.name ? x.name : x)
                  if (n === fname && typeof x !== 'object') {
                    list[i] = fb
                    replaced = true
                    break
                  }
                }
                if (!replaced) list.push(fb)
                rec.set('files', list)
                $app.save(rec)
                applied = true
                addLog(
                  RUN_KEY,
                  tgt.rid + '/' + fname,
                  'restored',
                  'restaurado de ' + zipPath + ' (' + data.length + ' bytes)',
                )
                logInfo('restaurado ' + fname + ' -> ' + tgt.rid + ' (' + data.length + ' bytes)')
              } catch (eSave) {
                addLog(
                  RUN_KEY,
                  tgt.rid + '/' + fname,
                  'error',
                  'save falhou: ' + String(eSave).slice(0, 300),
                )
                stats.errors++
              }
            }
            if (applied) {
              restoredNames[fname] = true
              stats.restored++
            }
          }
          zipBytes = null // libera o zip anterior antes de ler o próximo
        }

        // o que sobrou sem backup
        for (const fname of Object.keys(missingByName)) {
          if (restoredNames[fname] || noBackupNames[fname]) continue
          noBackupNames[fname] = true
          stats.noBackup++
          for (const tgt of missingByName[fname]) {
            addLog(
              RUN_KEY,
              tgt.rid + '/' + fname,
              'no-backup',
              'nome referenciado mas não encontrado em nenhum backup varrido',
            )
          }
        }
        addLog(
          RUN_KEY,
          '',
          'summary',
          'backups=' +
            stats.backups +
            ' alvos=' +
            targetsTotal +
            ' restored=' +
            stats.restored +
            ' noBackup=' +
            stats.noBackup +
            ' errors=' +
            stats.errors,
        )
        logInfo(
          'summary: backups=' +
            stats.backups +
            ' alvos=' +
            targetsTotal +
            ' restored=' +
            stats.restored +
            ' noBackup=' +
            stats.noBackup +
            ' errors=' +
            stats.errors,
        )
      }

      // ---------- 4. estado pós-restauração ----------
      const stateAfter = { missing: {}, missing_records: 0, missing_files: 0 }
      for (const colName of targets) {
        let colId = ''
        try {
          colId = String($app.findCollectionByNameOrId(colName).id)
        } catch (_) {
          continue
        }
        let offset = 0
        while (offset < 30000) {
          let records = []
          try {
            records = $app.findRecordsByFilter(colName, 'id != ""', '-created,id', 100, offset)
          } catch (_) {
            break
          }
          if (!records || records.length === 0) break
          offset += records.length
          for (const rec of records) {
            const rid = String(rec.get('id') || '')
            let files = []
            try {
              const f = rec.get('files') || []
              files = Array.isArray(f)
                ? f.map(function (x) {
                    return String(x && x.name ? x.name : x)
                  })
                : f
                  ? [String(f)]
                  : []
            } catch (_) {
              files = []
            }
            if (files.length === 0) continue
            const baseDir = 'pb_data/storage/' + colId + '/' + rid
            const missing = []
            for (const fname of files) {
              if (!statPath(joinPath(baseDir, fname))) missing.push(fname)
            }
            if (missing.length) {
              stateAfter.missing[rid] = missing
              stateAfter.missing_records++
              stateAfter.missing_files += missing.length
            }
          }
        }
      }

      return e.json(200, {
        ok: true,
        scanned: state.scanned,
        missing_records_before: Object.keys(state.missing).length,
        missing_files_before: (function () {
          let t = 0
          for (const rid of Object.keys(state.missing)) t += state.missing[rid].length
          return t
        })(),
        ...stats,
        missing_after: stateAfter,
      })
    } catch (err) {
      try {
        console.log(TAG + ' falhou: ' + err)
      } catch (_) {}
      try {
        const c = $app.findCollectionByNameOrId('migration_logs')
        const r = new Record(c)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', '')
        r.set('record_id', '')
        r.set('status', 'error')
        r.set('message', 'rota falhou: ' + String(err).slice(0, 300))
        $app.save(r)
      } catch (_) {}
      return e.json(500, { error: String(err) })
    }
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/mrt/rebuild-legacy-from-db',
  function (e) {
    const TAG = '[LEGACY_REBUILD_DB]'
    const RUN_KEY = 'rebuild-legacy-from-db-' + new Date().toISOString().replace(/[:.]/g, '-')
    try {
      const logsCol = (function () {
        try {
          return $app.findCollectionByNameOrId('migration_logs')
        } catch (_) {
          return null
        }
      })()
      const addLog = function (recordId, status, message) {
        if (!logsCol) return
        try {
          const r = new Record(logsCol)
          r.set('run_key', RUN_KEY)
          r.set('collection_name', '')
          r.set('record_id', String(recordId || ''))
          r.set('status', String(status))
          r.set('message', String(message || '').slice(0, 500))
          $app.save(r)
        } catch (_) {}
      }
      const targets = ['service_proposals', 'service_orders']
      let scanned = 0
      let converted = 0
      let convertedFiles = 0
      let errors = 0
      for (const colName of targets) {
        let offset = 0
        while (offset < 30000) {
          let records = []
          try {
            records = $app.findRecordsByFilter(
              colName,
              'attachments_data ~ \'"file_data":"data:\'',
              '-created,id',
              100,
              offset,
            )
          } catch (_) {
            break
          }
          if (!records || records.length === 0) break
          offset += records.length
          for (const rec of records) {
            scanned++
            try {
              const rid = String(rec.get('id') || '')
              let atts = []
              try {
                atts = JSON.parse(String(rec.get('attachments_data') || '[]'))
              } catch (_) {
                atts = []
              }
              if (!Array.isArray(atts)) continue
              let changed = false
              for (const att of atts) {
                const fd = String(att && att.file_data ? att.file_data : '')
                if (fd.indexOf('data:') !== 0) continue
                const comma = fd.indexOf(',')
                if (comma < 0) continue
                const header = fd.slice(5, comma)
                const mimeMatch = /data:([^;]+)/.exec(header)
                const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'
                const b64 = fd.slice(comma + 1)
                let bytes = null
                try {
                  const bin = atob(b64)
                  const u8 = new Uint8Array(bin.length)
                  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i) & 0xff
                  bytes = Array.from(u8)
                } catch (_) {
                  continue
                }
                let ext = 'bin'
                const mimeExt = {
                  'application/pdf': 'pdf',
                  'image/jpeg': 'jpeg',
                  'image/png': 'png',
                  'image/webp': 'webp',
                  'application/dxf': 'dxf',
                  'image/vnd.dxf': 'dxf',
                  'application/acad': 'dxf',
                  'application/dwg': 'dwg',
                  'image/x-dwg': 'dwg',
                }
                if (mimeExt[mime]) ext = mimeExt[mime]
                else {
                  const mExt = /\.([a-z0-9]{1,5})$/i.exec(String(att.name || ''))
                  if (mExt) ext = mExt[1].toLowerCase()
                }
                const fname =
                  'legado_' +
                  rid +
                  '_' +
                  String(att.id || '').replace(/[^a-z0-9]/gi, '') +
                  '.' +
                  ext
                const fb = $filesystem.fileFromBytes(bytes, fname)
                const current = rec.get('files') || []
                const list = Array.isArray(current) ? current.slice() : current ? [current] : []
                let already = false
                for (const x of list) {
                  const n = String(x && x.name ? x.name : x)
                  if (n === fname) {
                    already = true
                    break
                  }
                }
                if (!already) list.push(fb)
                rec.set('files', list)
                $app.save(rec)
                convertedFiles++
                changed = true
                addLog(rid + '/' + fname, 'converted', mime + ' ' + bytes.length + ' bytes')
              }
              if (changed) converted++
            } catch (eRec) {
              errors++
              addLog(String(rec.get('id') || ''), 'error', String(eRec).slice(0, 300))
            }
          }
        }
      }
      addLog(
        '',
        'summary',
        'scanned=' +
          scanned +
          ' converted=' +
          converted +
          ' convertedFiles=' +
          convertedFiles +
          ' errors=' +
          errors,
      )
      try {
        console.log(
          TAG +
            ' scanned=' +
            scanned +
            ' converted=' +
            converted +
            ' convertedFiles=' +
            convertedFiles +
            ' errors=' +
            errors,
        )
      } catch (_) {}
      return e.json(200, {
        ok: true,
        scanned: scanned,
        converted: converted,
        convertedFiles: convertedFiles,
        errors: errors,
      })
    } catch (err) {
      try {
        console.log(TAG + ' falhou: ' + err)
      } catch (_) {}
      return e.json(500, { error: String(err) })
    }
  },
  $apis.requireAuth(),
)
