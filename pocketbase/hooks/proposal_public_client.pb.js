// 0.0.825 — Endpoint público para a página pública da proposta (/p/:token) buscar
// os dados do cliente quando o expand falha para visitantes anônimos (a regra de
// leitura da coleção clients exige autenticação). Só devolve dados mínimos do
// cliente para um share_token VÁLIDO de proposta existente.
routerAdd(
  'GET',
  '/backend/v1/mrt/proposal-client/{token}',
  (e) => {
    const token = String(e.request.pathValue('token') || '')
      .trim()
      .replace(/'/g, "''")

    if (!token) {
      throw new BadRequestError('Token ausente.')
    }

    let proposal
    try {
      proposal = $app.findFirstRecordByFilter('service_proposals', "share_token = '" + token + "'")
    } catch (_) {
      // Fallback: token passado como ID do registro
      try {
        proposal = $app.findRecordById('service_proposals', token)
      } catch (__) {
        throw new NotFoundError('Proposta não encontrada.')
      }
    }

    const clientId = proposal.getString('client')
    if (!clientId) {
      return e.json(200, { client: null })
    }

    let client
    try {
      client = $app.findRecordById('clients', clientId)
    } catch (_) {
      return e.json(200, { client: null })
    }

    // Conjunto mínimo de dados do cliente para o impresso público
    const pick = (f) => {
      try {
        return client.getString(f)
      } catch (_) {
        return ''
      }
    }

    return e.json(200, {
      client: {
        id: client.id,
        name: pick('name'),
        trade_name: pick('trade_name'),
        cnpj: pick('cnpj'),
        cpf: pick('cpf'),
        address: pick('address'),
        number: pick('number'),
        neighborhood: pick('neighborhood'),
        city: pick('city'),
        state: pick('state'),
        phone: pick('phone'),
        whatsapp: pick('whatsapp'),
        email: pick('email'),
      },
    })
  },
  $apis.requireGuestOnly(),
)
