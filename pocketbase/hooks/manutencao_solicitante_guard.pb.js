/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1179 — Controle de Manutenção: somente colaboradores cadastrados podem
 * solicitar manutenção. Cliente e fornecedor não solicitam.
 *
 * - Em onCreate de maintenance_records, o solicitante_usuario precisa apontar
 *   para um usuário que tenha ficha de colaborador (sellers.user_account).
 * - Sem solicitante ou sem ficha vinculada, a criação é recusada (400).
 * - Não altera atualizações nem outras coleções.
 *
 * Toda a lógica vive DENTRO do callback (VM do PocketBase).
 */

onRecordCreate((e) => {
  const solicitanteUsuario = String(e.record.get('solicitante_usuario') || '').trim()
  if (!solicitanteUsuario) {
    throw new BadRequestError('Somente colaboradores cadastrados podem solicitar manutenção.')
  }

  // IDs do PocketBase são alfanuméricos: outro valor é recusado antes de montar o filtro
  if (!/^[a-zA-Z0-9]{1,30}$/.test(solicitanteUsuario)) {
    throw new BadRequestError('Somente colaboradores cadastrados podem solicitar manutenção.')
  }

  let colaboradores = []
  try {
    colaboradores = $app.findRecordsByFilter(
      'sellers',
      'user_account = "' + solicitanteUsuario + '"',
      '',
      1,
      0,
    )
  } catch (_) {
    colaboradores = []
  }

  if (colaboradores.length === 0) {
    throw new BadRequestError('Somente colaboradores cadastrados podem solicitar manutenção.')
  }

  e.next()
}, 'maintenance_records')
