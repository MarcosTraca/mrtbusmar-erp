# Notas — conversão de anexos legados (base64 → files)

Situação registrada em 05/12/2026 (v0.0.1188):

- A migração `1767511200_legacy_attachments_base64_to_files.js` consta como
  applied, mas não converteu os registros (comportamento já documentado em
  rodadas anteriores: migrações podem rodar applied sem efetivar o campo).
- A migração de reparo `1767511202_legacy_attachments_base64_to_files_final.js`
  é o conserto definitivo: idempotente, em lotes de 100, converte apenas
  `file_data` que começa com `data:` (não toca em `blob:`/https), nunca
  duplica arquivo em `files` e pula registro com anexo que falhar sem apagar
  nada. Este arquivo de notas existe apenas para permitir o deploy que aplica
  a migração pendente — nenhum código funcional foi alterado nesta rodada.
- Verificação por leitura em produção: PS 2467/26 (rz3fh7duza3y6cc),
  PS 2458/26 (osfqg9d852f98u8) e PS 2457/26 (qy0i237rriyiwv0) seguiam com
  `file_data: "data:..."` e `files: []` antes do apply.
