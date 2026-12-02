/// <reference path="../pb_data/types.d.ts" />

/**
 * Temporário: grava a senha do usuário marcos@mrtbusmar.com.br a partir da variável de ambiente
 * TMP_MARCOS_PASSWORD, limpa tentativas de login falhadas e remove o bloqueio. Removido após a validação.
 */
cronAdd('tmp_set_marcos_password', '*/2 * * * *', () => {
  const pw = $os.getenv('TMP_MARCOS_PW_2')
  if (!pw) {
    console.log('[TMP_MARCOS] VARIÁVEL AUSENTE')
    return
  }
  const email = 'marcos@mrtbusmar.com.br'
  try {
    const u = $app.findFirstRecordByFilter('users', "email = 'marcos@mrtbusmar.com.br'")
    u.set('password', pw)
    u.set('passwordConfirm', pw)
    u.set('is_blocked', false)
    $app.save(u)
    console.log('[TMP_MARCOS] SENHA GRAVADA PARA', email, 'ID', u.id)
  } catch (err) {
    console.log('[TMP_MARCOS] ERRO AO GRAVAR SENHA:', err)
  }
  try {
    const attempts = $app.findRecordsByFilter(
      'login_failed_attempts',
      "email = 'marcos@mrtbusmar.com.br'",
      '',
      0,
      0,
    )
    attempts.forEach((r) => $app.delete(r))
    console.log('[TMP_MARCOS] TENTATIVAS LIMPAS:', attempts.length)
  } catch (err) {
    console.log('[TMP_MARCOS] SEM TENTATIVAS PARA LIMPAR')
  }
})
