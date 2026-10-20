import pb from '@/lib/pocketbase/client'

export interface ManagerOrAdminOption {
  id: string
  name: string
  email: string
  roleTitle: string
  role?: string
}

/**
 * Busca a lista de usuários com perfil de Gerente ou Administrador para seleção no cancelamento.
 */
export async function getManagersAndAdminsList(): Promise<ManagerOrAdminOption[]> {
  const result: ManagerOrAdminOption[] = []
  const seenEmails = new Set<string>()

  // 1. Marcos Traça (Administrador Geral)
  result.push({
    id: 'admin_marcos_traca',
    name: 'Marcos Traça',
    email: 'marcostraca@icloud.com',
    roleTitle: 'Administrador Geral',
  })
  seenEmails.add('marcostraca@icloud.com')

  // 2. Marcos (Gerente)
  result.push({
    id: 'gerente_marcos',
    name: 'Marcos',
    email: 'marcos@mrtbusmar.com.br',
    roleTitle: 'Gerente',
  })
  seenEmails.add('marcos@mrtbusmar.com.br')

  // 3. Consulta outros usuários cadastrados na coleção users
  try {
    const users = await pb.collection('users').getFullList({
      sort: 'name,email',
      requestKey: null,
    })

    for (const u of users) {
      const email = (u.email || '').trim().toLowerCase()
      if (!email || seenEmails.has(email)) continue

      const isAdmin =
        (u as any).role === 'admin' ||
        (u as any).is_admin === true ||
        email.includes('admin') ||
        email === 'marcostraca@icloud.com'

      const isGerente =
        (u as any).role === 'gerente' ||
        (u as any).role === 'manager' ||
        (u as any).role === 'financeiro' ||
        email.includes('gerente') ||
        email.includes('financeiro') ||
        email === 'marcos@mrtbusmar.com.br'

      if (isAdmin || isGerente) {
        const title = isAdmin
          ? 'Administrador'
          : (u as any).role === 'financeiro' || email.includes('financeiro')
            ? 'Financeiro'
            : 'Gerente'
        result.push({
          id: u.id,
          name: u.name || title,
          email,
          roleTitle: title,
        })
        seenEmails.add(email)
      }
    }
  } catch (err) {
    console.warn('Erro ao consultar users para gerentes/admins:', err)
  }

  // 4. Consulta colaboradores na tabela sellers com papel Gerente/Diretor/Financeiro/Admin
  try {
    const sellers = await pb.collection('sellers').getFullList({
      filter:
        "role ~ 'gerente' || role ~ 'Gerente' || role ~ 'Administrador' || role ~ 'Diretor' || role ~ 'financeiro' || role ~ 'Financeiro'",
      requestKey: null,
    })

    for (const s of sellers) {
      const email = (s.email || '').trim().toLowerCase()
      if (!email || seenEmails.has(email)) continue

      result.push({
        id: s.id,
        name: s.name || 'Gerente',
        email,
        roleTitle: s.role || 'Gerente',
      })
      seenEmails.add(email)
    }
  } catch (err) {
    console.warn('Erro ao consultar sellers para gerentes/financeiro:', err)
  }

  return result
}

/**
 * Valida se uma senha informada pertence a um usuário com papel de Gerente ou Administrador.
 * Realiza autenticação temporária no PocketBase restaurando o token da sessão original.
 */
export async function verifyManagerOrAdminPassword(
  email: string,
  password: string,
): Promise<{
  valid: boolean
  error?: string
  authorizedBy?: string
  authorizedEmail?: string
}> {
  const cleanEmail = (email || '').trim().toLowerCase()
  const cleanPass = (password || '').trim()

  if (!cleanEmail) {
    return {
      valid: false,
      error: 'Selecione ou informe o usuário gerente ou administrador.',
    }
  }

  if (!cleanPass) {
    return {
      valid: false,
      error: 'Senha de gerente ou administrador é obrigatória.',
    }
  }

  const originalToken = pb.authStore.token
  const originalModel = pb.authStore.record

  try {
    const authData = await pb.collection('users').authWithPassword(cleanEmail, cleanPass)
    const record = authData.record

    const recEmail = (record.email || '').trim().toLowerCase()
    const recRole = ((record as any).role || '').toLowerCase()
    const isAdmin =
      recEmail === 'marcostraca@icloud.com' ||
      recEmail === 'marcos@mrtbusmar.com.br' ||
      recEmail.includes('admin') ||
      recRole === 'admin' ||
      recRole === 'administrador' ||
      (record as any).is_admin === true

    let isGerente =
      recEmail === 'marcos@mrtbusmar.com.br' ||
      recRole === 'gerente' ||
      recRole === 'financeiro' ||
      recRole.includes('finance')

    if (!isAdmin && !isGerente) {
      try {
        const sellerList = await pb.collection('sellers').getFullList({
          filter: `email = '${recEmail}'`,
          limit: 1,
          requestKey: null,
        })
        if (sellerList.length > 0) {
          const sRole = (sellerList[0].role || '').toLowerCase()
          if (
            sRole.includes('gerente') ||
            sRole.includes('diretor') ||
            sRole.includes('admin') ||
            sRole.includes('financeiro')
          ) {
            isGerente = true
          }
        }
      } catch (sellerErr) {
        console.warn('Erro ao checar papel de gerente/financeiro em sellers:', sellerErr)
      }
    }

    if (!isAdmin && !isGerente) {
      return {
        valid: false,
        error: 'Senha inválida ou sem permissão de gerente, administrador ou financeiro',
      }
    }

    const authorizedName =
      (record as any).name ||
      (recEmail === 'marcostraca@icloud.com'
        ? 'Marcos Traça'
        : recEmail === 'marcos@mrtbusmar.com.br'
          ? 'Marcos'
          : recEmail)

    return {
      valid: true,
      authorizedBy: authorizedName,
      authorizedEmail: recEmail,
    }
  } catch (err: any) {
    return {
      valid: false,
      error: 'Senha inválida ou sem permissão de gerente/administrador',
    }
  } finally {
    // Restaura imediatamente a sessão do usuário logado
    if (originalToken && originalModel) {
      pb.authStore.save(originalToken, originalModel)
    }
  }
}
