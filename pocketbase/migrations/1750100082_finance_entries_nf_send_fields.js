// [0.0.948] Etapa 3 — envio da NF (MRT Busmar) do contas a receber + confirmação de recebimento.
//
// - nf_share_token: token curto (8 chars, padrão da proposta/OS) usado no link
//   público de visualização/Confirmação da nota (/nota/<token>);
// - nf_confirmed_at: data/hora da confirmação de recebimento pelo destinatário;
// - nf_confirmed_by: nome/free-text do quem confirmou (nome informado no link público);
// - nf_send_history: JSON com um registro por envio (canal, destinatário, data/hora,
//   usuário que enviou) — grava o histórico de envios no próprio lançamento.
//
// Idempotente: só adiciona o campo quando ele não existe. Regras de acesso
// permanecem as que já estão no coleção (finance_entries já é list/view/create/update/delete).

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('finance_entries')

    if (!col.fields.getByName('nf_share_token')) {
      col.fields.add(new TextField({ name: 'nf_share_token' }))
    }
    if (!col.fields.getByName('nf_confirmed_at')) {
      col.fields.add(new DateField({ name: 'nf_confirmed_at' }))
    }
    if (!col.fields.getByName('nf_confirmed_by')) {
      col.fields.add(new TextField({ name: 'nf_confirmed_by' }))
    }
    if (!col.fields.getByName('nf_send_history')) {
      col.fields.add(new JSONField({ name: 'nf_send_history', maxSize: 5242880 }))
    }

    if (!col.fields.getByName('idx_fin_nf_share_token')) {
      col.addIndex('idx_fin_nf_share_token', false, 'nf_share_token', '')
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('finance_entries')
    const idx = col.fields.getByName('idx_fin_nf_share_token')
    if (idx) col.removeIndex('idx_fin_nf_share_token')
    for (const name of [
      'nf_send_history',
      'nf_confirmed_by',
      'nf_confirmed_at',
      'nf_share_token',
    ]) {
      if (col.fields.getByName(name)) col.fields.removeByName(name)
    }
    app.save(col)
  },
)
