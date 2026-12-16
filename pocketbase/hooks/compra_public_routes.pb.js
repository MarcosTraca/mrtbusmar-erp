/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1346 — Rotas públicas da FICHA DE COMPRA (mesmo modelo das rotas da OS
 * em os_public_routes.pb.js):
 *  - GET/POST /backend/v1/mrt/compra-link/:token → devolve os dados da ficha
 *    (compra + perfil da empresa) SEM login, buscando por compras.share_token.
 *
 * Regras mantidas dos hooks existentes: lógica INLINE no callback (nada de
 * helpers top-level — pool separado da VM Goja); filtro por interpolação
 * direta de string (bind params {:t} não resolvem neste runtime — 0.0.1300).
 * A leitura é somente do conteúdo da ficha: nenhum outro campo sensível
 * (anexos, custo interno além dos valores já exibidos na ficha impressa).
 */

const registerCompraPublicRoutes = () => {
  const compraLinkHandler = (e) => {
    try {
      const token = String(e.request.pathValue('token') || '')
        .trim()
        .replace(/'/g, "''")
      if (!token) {
        return e.json(400, { error: 'token ausente' })
      }

      // Interpolação direta (bind params {:t} não resolvem neste runtime).
      let compra = null
      try {
        compra = $app.findFirstRecordByFilter('compras', "share_token = '" + token + "'")
      } catch (_) {
        compra = null
      }
      if (!compra) {
        return e.json(404, { error: 'ficha de compra não encontrada' })
      }

      // company_profile é registro ÚNICO (perfil da empresa emitente) — sem relação
      // na coleção compras, pega o primeiro registro existente.
      let company = null
      try {
        const companies = $app.findRecordsByFilter('company_profile', '', '-created', 1, 0)
        company = companies.length > 0 ? companies[0] : null
      } catch (_) {
        company = null
      }

      const pick = (rec, name) => {
        try {
          const v = rec ? rec.get(name) : ''
          return v === null || v === undefined ? '' : v
        } catch (_) {
          return ''
        }
      }

      const companyPayload = company
        ? {
            trade_name: pick(company, 'trade_name'),
            legal_name: pick(company, 'legal_name'),
            company_name: pick(company, 'company_name'),
            cnpj: pick(company, 'cnpj'),
            phone: pick(company, 'phone'),
            whatsapp: pick(company, 'whatsapp'),
            email: pick(company, 'email'),
            website: pick(company, 'website'),
            address: pick(company, 'address'),
            number: pick(company, 'number'),
            complement: pick(company, 'complement'),
            neighborhood: pick(company, 'neighborhood'),
            city: pick(company, 'city'),
            state: pick(company, 'state'),
            postal_code: pick(company, 'postal_code'),
            logo: pick(company, 'logo'),
            logo_url: (() => {
              const logo = pick(company, 'logo')
              if (!logo) return ''
              // Mesmo padrão dos hooks existentes: $app.settings().meta.appURL
              // (company.baseUrl() NÃO existe na VM Goja — 0.0.1347).
              try {
                const appUrl = String($app.settings().meta.appURL || '').replace(/\/+$/, '')
                if (!appUrl) return ''
                return (
                  appUrl + '/api/files/' + company.collection().id + '/' + company.id + '/' + logo
                )
              } catch (_) {
                return ''
              }
            })(),
          }
        : null

      const parseItens = () => {
        const raw = pick(compra, 'itens')
        if (!raw) return []
        if (Array.isArray(raw)) return raw
        try {
          const parsed = JSON.parse(raw)
          return Array.isArray(parsed) ? parsed : []
        } catch (_) {
          return []
        }
      }

      return e.json(200, {
        compra: {
          id: String(compra.get('id') || ''),
          codigo_sequencial: pick(compra, 'codigo_sequencial'),
          solicitante_nome: pick(compra, 'solicitante_nome'),
          unidade_destino: pick(compra, 'unidade_destino'),
          setor_destino: pick(compra, 'setor_destino'),
          fornecedor_nome: pick(compra, 'fornecedor_nome'),
          fornecedor_cnpj: pick(compra, 'fornecedor_cnpj'),
          fornecedor_contato: pick(compra, 'fornecedor_contato'),
          prioridade: pick(compra, 'prioridade'),
          status: pick(compra, 'status'),
          data_solicitacao: pick(compra, 'data_solicitacao'),
          data_prevista: pick(compra, 'data_prevista'),
          forma_pagamento: pick(compra, 'forma_pagamento'),
          valor_total: pick(compra, 'valor_total'),
          itens: parseItens(),
          observacoes: pick(compra, 'observacoes'),
          observacoes_negrito: pick(compra, 'observacoes_negrito'),
        },
        company: companyPayload,
      })
    } catch (err) {
      console.log('[COMPRA_LINK] erro na rota pública:', err)
      return e.json(500, { error: 'falha ao carregar a ficha de compra' })
    }
  }

  // GET + POST (mesmo padrão das rotas da OS: o link abre por navegação GET e
  // o front pode disparar POST via pb.send — MESMA lógica nos dois métodos).
  routerAdd('GET', '/backend/v1/mrt/compra-link/{token}', compraLinkHandler)
  routerAdd('POST', '/backend/v1/mrt/compra-link/{token}', compraLinkHandler)
}

registerCompraPublicRoutes()
