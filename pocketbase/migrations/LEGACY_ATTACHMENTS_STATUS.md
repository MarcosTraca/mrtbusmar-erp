# Status da migração de anexos legados (base64 → files)

## 2026-12-05 — rodada 0.0.1187

- `1767511200` continua PENDENTE na instância (não aplicada).
- `1767511201` (reparo, idempotente, lotes de 100 re-filtrando do offset 0) está escrita
  e aguardando o deploy que acontece junto do QA/commit desta rodada.
- Leitura em produção confirma: PS 2444/26, 2445/26, 2447/26, 2448/26 (01–02/12) e
  OS 1176/26, 1177/26, 1178/26, 1180/26 ainda têm `file_data: "data:...;base64,..."`
  e `files: []`.
- Depois do commit 0.0.1187, conferir por leitura (db_query, produção) que
  `attachments_data ~ "data:"` devolve 0 registros nas duas coleções e que as PS/OS
  antigas têm o anexo servido a partir de `files` (arquivo real, acessível por URL).
