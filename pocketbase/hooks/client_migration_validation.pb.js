/// <reference path="../pb_data/types.d.ts" />

/**
 * Validação de defesa em duas camadas para Migração de Clientes.
 * Regra do ERP MRT Busmar:
 * A migração de clientes só pode ser feita do Comercial/Administrativo para Comercial/Administrativo.
 * Destinos não podem ser de outros setores (financeiro, produção, faturista, filial, etc).
 */
onRecordUpdateRequest((e) => {
  const collection = e.record.collection().name
  if (collection !== 'clients') {
    e.next()
    return
  }

  // Verifica se o campo 'seller' ou 'client_origin' está sendo alterado para migração
  const newSeller = e.record.getString('seller')
  const origin = e.record.getString('client_origin')

  if (newSeller && origin === 'migrado') {
    try {
      // Busca o vendedor de destino na coleção sellers
      const targetSeller = $app.findRecordById('sellers', newSeller)
      if (targetSeller) {
        const role = (targetSeller.getString('role') || '').toLowerCase()
        const deptId = targetSeller.getString('department')
        let deptName = ''
        if (deptId) {
          try {
            const deptRecord = $app.findRecordById('departments', deptId)
            if (deptRecord) {
              deptName = (deptRecord.getString('name') || '').toLowerCase()
            }
          } catch (_) {}
        }

        // Verifica proibições explícitas
        const isForbiddenRole =
          role.includes('financ') ||
          role.includes('produç') ||
          role.includes('produc') ||
          role.includes('fatur') ||
          role.includes('operador') ||
          role.includes('motorista')

        const isForbiddenDept =
          deptName.includes('financ') ||
          deptName.includes('produç') ||
          deptName.includes('produc') ||
          deptName.includes('fatur') ||
          deptName.includes('filial')

        if (isForbiddenRole || isForbiddenDept) {
          throw new BadRequestError(
            'MIGRAÇÃO DE CLIENTES PERMITIDA APENAS PARA COMERCIAL E ADMINISTRATIVO',
          )
        }

        const isComercial =
          role.includes('comercial') ||
          role.includes('vendedor') ||
          role.includes('vendas') ||
          deptName.includes('comercial') ||
          deptName.includes('vendas')

        const isAdministrativo =
          role.includes('admin') ||
          role.includes('administrativ') ||
          role.includes('gerente') ||
          role.includes('diretor') ||
          deptName.includes('admin') ||
          deptName.includes('administrativ')

        if (!isComercial && !isAdministrativo) {
          throw new BadRequestError(
            'MIGRAÇÃO DE CLIENTES PERMITIDA APENAS PARA COMERCIAL E ADMINISTRATIVO',
          )
        }
      }
    } catch (err) {
      if (err && err.message && err.message.includes('MIGRAÇÃO DE CLIENTES PERMITIDA APENAS')) {
        throw err
      }
      console.log('Hook de validação de migração:', err)
    }
  }

  e.next()
}, 'clients')
