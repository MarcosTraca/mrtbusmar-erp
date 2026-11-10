import React, { useState, useEffect } from 'react'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import pb from '@/lib/pocketbase/client'

interface ReportHeaderLogoProps {
  title: string
  subtitle?: string
  rightInfo?: React.ReactNode
  className?: string
  originalColors?: boolean
  accentColor?: string
}

export function ReportHeaderLogo({
  title,
  subtitle,
  rightInfo,
  className = '',
  originalColors = false,
  accentColor,
}: ReportHeaderLogoProps) {
  const [profile, setProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    getCompanyProfile().then((p) => {
      if (p) setProfile(p)
    })
  }, [])

  const logoUrl = getCompanyLogoUrl(profile)
  const companyName = (
    profile?.legal_name ||
    profile?.trade_name ||
    profile?.company_name ||
    'MRT BUSMAR'
  ).toUpperCase()
  const tradeName = (profile?.trade_name || profile?.legal_name || '').toUpperCase()
  const cnpj = profile?.cnpj || ''
  const cityState = (
    profile?.city && profile?.state ? `${profile.city} - ${profile.state}` : ''
  ).toUpperCase()

  return (
    <div
      className={`${originalColors ? '' : 'report-print-header'} border-b-2 border-gray-400 pb-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3">
        {logoUrl && !logoFailed ? (
          <div className="h-14 w-auto max-w-[140px] flex items-center justify-center p-1 bg-white rounded-lg border border-gray-200 shrink-0">
            <img
              src={logoUrl}
              alt={tradeName}
              onError={() => setLogoFailed(true)}
              className="max-h-12 max-w-full object-contain"
              style={originalColors ? { filter: 'none', colorScheme: 'light' } : undefined}
            />
          </div>
        ) : (
          <div
            className="h-12 w-12 rounded-xl text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-sm shrink-0"
            style={{ backgroundColor: accentColor || '#2D5A27' }}
          >
            MB
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-bold text-sm tracking-wide text-gray-900 uppercase truncate">
            {companyName}
          </h2>
          {(cnpj || tradeName) && (
            <p className="text-[11px] text-gray-600 uppercase">
              {cnpj && (
                <>
                  CNPJ: <span className="font-mono">{cnpj}</span>
                </>
              )}
              {cnpj && tradeName && ' · '}
              {tradeName}
            </p>
          )}
          <div className="mt-0.5 flex items-center gap-2">
            <span
              className="font-semibold text-xs uppercase"
              style={{ color: accentColor || '#2D5A27' }}
            >
              {title}
            </span>
            {subtitle && <span className="text-[11px] text-gray-500 uppercase">· {subtitle}</span>}
          </div>
          {cityState && (
            <p className="text-[9px] text-gray-500 font-mono mt-0.5 uppercase">{cityState}</p>
          )}
        </div>
      </div>

      {rightInfo && <div className="text-right sm:self-auto shrink-0 uppercase">{rightInfo}</div>}
    </div>
  )
}
