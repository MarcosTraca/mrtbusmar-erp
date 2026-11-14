import React, { useState } from 'react'
import { getCompanyLogoUrl, type CompanyProfileModel } from '@/services/companyProfile'

interface CompanyLogoImageProps {
  profile?: CompanyProfileModel | null
  /** Classes da caixa (tamanho fixo). A imagem ocupa a caixa inteira com object-contain: nunca é cortada. */
  boxClassName?: string
}

/**
 * Logo da empresa (company_profile) para cabeçalhos de documentos e envios.
 * A logo é exibida inteira (object-contain, proporção preservada). Sem logo ou com falha
 * de carregamento, não renderiza nada.
 */
export const CompanyLogoImage: React.FC<CompanyLogoImageProps> = ({
  profile,
  boxClassName = 'h-16 w-28',
}) => {
  const [failed, setFailed] = useState(false)
  const logoUrl = getCompanyLogoUrl(profile)
  if (!logoUrl || failed) return null

  return (
    <div
      className={`${boxClassName} shrink-0 bg-white rounded flex items-center justify-center overflow-hidden`}
    >
      <img
        src={logoUrl}
        alt={profile?.legal_name || 'MRT BUSMAR'}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  )
}

export default CompanyLogoImage
