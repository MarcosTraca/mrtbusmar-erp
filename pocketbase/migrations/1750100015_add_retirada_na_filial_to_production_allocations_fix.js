// [0.0.794] Corretiva: o select 'retirada' da production_allocations está sem a opção
// 'RETIRADA NA FILIAL' no banco live (a 1750100013 foi reportada como aplicada, mas o
// schema live mostra só 'NOSSO CARRO | CLIENTE'). Sem esse valor, QUALQUER update de
// alocação cujo payload carregue 'RETIRADA NA FILIAL' é rejeitado pelo PocketBase —
// o que derruba também o salvamento do status/datas/portador na tela de distribuição.
// Idempotente: só reatribui quando o valor estiver faltando.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const field = col.fields.getByName('retirada')
    if (field && field.type === 'select') {
      const values = ['NOSSO CARRO', 'CLIENTE', 'RETIRADA NA FILIAL']
      const missing = values.filter((v) => !(field.values || []).includes(v))
      if (missing.length > 0) {
        field.values = values
        app.save(col)
      }
    }
  },
  (app) => {
    // Down NÃO remove 'RETIRADA NA FILIAL': se houver registros usando o valor,
    // rebaixar o select quebraria a leitura deles. Ação reversa manual apenas.
  },
)
