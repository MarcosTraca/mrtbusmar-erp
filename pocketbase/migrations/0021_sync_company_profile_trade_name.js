migrate(
  (app) => {
    // Alinha os registros existentes de company_profile garantindo que
    // trade_name reflita a razão social (legal_name) para eliminar resíduos antigos.
    try {
      const records = app.findRecordsByFilter('company_profile', '1=1', '', 50, 0)
      for (const rec of records) {
        const legalName = rec.getString('legal_name')
        if (legalName) {
          rec.set('trade_name', legalName)
          app.save(rec)
        }
      }
    } catch (e) {
      console.log('Migração 0021 company_profile notice:', e)
    }
  },
  (app) => {
    // Reversão no-op
  },
)
