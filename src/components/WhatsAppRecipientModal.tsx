import { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getClients, type ClientModel } from '@/services/clients'
import { getTransportadoras, type TransportadoraModel } from '@/services/transportadoras'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { Search, MessageCircle, Building2, Truck, User, Phone, Loader2 } from 'lucide-react'

export interface ContactRecipient {
  id: string
  name: string
  secondaryName?: string
  phone: string
  type: 'CLIENTE' | 'TRANSPORTADORA' | 'CONTATO'
}

interface WhatsAppRecipientModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectRecipient: (phone: string, recipientName: string) => void
  title?: string
  description?: string
}

export function WhatsAppRecipientModal({
  open,
  onOpenChange,
  onSelectRecipient,
  title = 'ESCOLHER DESTINATÁRIO',
  description = 'O CLIENTE DESTA OPERAÇÃO NÃO POSSUI NÚMERO CADASTRADO. SELECIONE UM CONTATO NA LISTA ABAIXO PARA ENVIAR VIA WHATSAPP.',
}: WhatsAppRecipientModalProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [clients, setClients] = useState<ClientModel[]>([])
  const [transportadoras, setTransportadoras] = useState<TransportadoraModel[]>([])
  const [manualPhone, setManualPhone] = useState('')
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    if (!open) {
      setSearchTerm('')
      setManualPhone('')
      return
    }

    let isMounted = true
    setLoading(true)

    Promise.all([
      getClients().catch(() => [] as ClientModel[]),
      getTransportadoras('', true).catch(() => [] as TransportadoraModel[]),
      getCompanyProfile().catch(() => null),
    ]).then(([clientsData, transpData, profileData]) => {
      if (isMounted) {
        setClients(clientsData || [])
        setTransportadoras(transpData || [])
        if (profileData) setCompanyProfile(profileData)
        setLoading(false)
      }
    })

    return () => {
      isMounted = false
    }
  }, [open])

  // Consolida todos os contatos que possuem número de telefone/whatsapp
  const availableRecipients = useMemo<ContactRecipient[]>(() => {
    const list: ContactRecipient[] = []

    // 1. Clientes
    for (const c of clients) {
      const mainPhone =
        c.purchase_whatsapp || c.finance_whatsapp || c.whatsapp || c.purchase_phone || c.phone || ''
      const cleanMain = mainPhone.replace(/\D/g, '')
      if (cleanMain.length >= 8) {
        list.push({
          id: `cli-${c.id}`,
          name: (c.name || 'CLIENTE SEM NOME').toUpperCase(),
          secondaryName: c.cnpj || c.cpf || '',
          phone: mainPhone,
          type: 'CLIENTE',
        })
      }

      // Contatos específicos do cliente (compras / empresa)
      const parseContacts = (raw: any): any[] => {
        if (!raw) return []
        if (Array.isArray(raw)) return raw
        try {
          return JSON.parse(raw)
        } catch {
          return []
        }
      }

      const extraContacts = [
        ...parseContacts(c.purchase_contacts),
        ...parseContacts(c.company_contacts),
      ]

      for (let i = 0; i < extraContacts.length; i++) {
        const ec = extraContacts[i]
        const ecPhone = ec.whatsapp || ec.phone || ''
        const cleanEc = ecPhone.replace(/\D/g, '')
        if (cleanEc.length >= 8) {
          list.push({
            id: `cli-contact-${c.id}-${i}`,
            name: (ec.name || `${c.name} (CONTATO)`).toUpperCase(),
            secondaryName: `CLIENTE: ${(c.name || '').toUpperCase()}${ec.role ? ` · ${ec.role.toUpperCase()}` : ''}`,
            phone: ecPhone,
            type: 'CONTATO',
          })
        }
      }
    }

    // 2. Transportadoras
    for (const t of transportadoras) {
      const tPhone = t.telefone || ''
      const cleanT = tPhone.replace(/\D/g, '')
      if (cleanT.length >= 8) {
        list.push({
          id: `transp-${t.id}`,
          name: (t.nome || 'TRANSPORTADORA').toUpperCase(),
          secondaryName: t.nome_atendente
            ? `ATENDENTE: ${t.nome_atendente.toUpperCase()}`
            : t.placa
              ? `PLACA: ${t.placa.toUpperCase()}`
              : '',
          phone: tPhone,
          type: 'TRANSPORTADORA',
        })
      }
    }

    return list
  }, [clients, transportadoras])

  const filteredRecipients = useMemo(() => {
    const q = searchTerm.trim().toUpperCase()
    if (!q) return availableRecipients
    return availableRecipients.filter(
      (r) =>
        r.name.includes(q) ||
        (r.secondaryName && r.secondaryName.toUpperCase().includes(q)) ||
        r.phone.replace(/\D/g, '').includes(q),
    )
  }, [availableRecipients, searchTerm])

  const handleSelect = (r: ContactRecipient) => {
    onSelectRecipient(r.phone, r.name)
    onOpenChange(false)
  }

  const handleConfirmManual = () => {
    const clean = manualPhone.replace(/\D/g, '')
    if (clean.length < 8) return
    onSelectRecipient(manualPhone, 'DESTINATÁRIO INFORMADO')
    onOpenChange(false)
  }

  const companyLogoUrl = getCompanyLogoUrl(companyProfile)
  const companyLegalName = (
    companyProfile?.legal_name ||
    companyProfile?.trade_name ||
    companyProfile?.company_name ||
    'MRT BUSMAR'
  ).toUpperCase()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#A5CBE3] sm:max-w-xl p-6 bg-white shadow-2xl">
        <DialogHeader className="text-left space-y-2">
          {/* IDENTIFICAÇÃO DA MINHA EMPRESA COM LOGO EM CORES ORIGINAIS */}
          <div className="flex items-center justify-between pb-2 border-b border-[#EDF4E9]">
            <div className="flex items-center gap-2.5">
              {companyLogoUrl && !logoFailed ? (
                <div className="h-9 w-auto max-w-[120px] bg-white rounded-lg flex items-center justify-center p-0.5 border border-[#DCE8D6] shrink-0">
                  <img
                    src={companyLogoUrl}
                    alt={companyLegalName}
                    onError={() => setLogoFailed(true)}
                    className="max-h-8 max-w-full object-contain"
                    style={{ filter: 'none', colorScheme: 'light' }}
                  />
                </div>
              ) : (
                <div className="h-8 w-8 rounded-lg bg-[#2070A0] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  MB
                </div>
              )}
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#22301E] uppercase block truncate leading-tight">
                  {companyLegalName}
                </span>
                <span className="text-[9px] text-[#2070A0] font-bold uppercase tracking-wider block">
                  CANAL OFICIAL DE ENVIO
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#E8F8EE] border border-[#A5D6A7] text-[#25D366]">
              <MessageCircle className="h-3.5 w-3.5 text-[#25D366] shrink-0" />
              <span className="text-[10px] font-extrabold uppercase text-[#128C7E] tracking-wider">
                WHATSAPP
              </span>
            </div>
          </div>

          <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E] flex items-center gap-2 pt-1">
            <MessageCircle className="h-5 w-5 text-[#25D366]" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68] uppercase font-medium">
            {description}
          </DialogDescription>
        </DialogHeader>

        {/* BUSCA POR NOME OU TELEFONE */}
        <div className="space-y-3 pt-2">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#2070A0]" />
            <Input
              type="text"
              placeholder="BUSCAR CLIENTE, TRANSPORTADORA OU NÚMERO..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
              className="h-10 pl-10 pr-4 rounded-xl border-[#A5CBE3] text-xs font-semibold uppercase focus-visible:ring-1 focus-visible:ring-[#2070A0]"
              autoFocus
            />
          </div>

          {/* LISTAGEM DE CONTATOS DISPONÍVEIS */}
          <div className="border border-[#DCE8D6] rounded-2xl max-h-[300px] overflow-y-auto divide-y divide-[#EDF4E9] bg-[#F8FAF7]">
            {loading ? (
              <div className="py-10 text-center text-[#6E7A68]">
                <Loader2 className="h-6 w-6 animate-spin text-[#2070A0] mx-auto mb-2" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  CARREGANDO CONTATOS...
                </span>
              </div>
            ) : filteredRecipients.length === 0 ? (
              <div className="py-8 text-center text-[#6E7A68] px-4 space-y-1">
                <p className="text-xs font-bold uppercase">NENHUM CONTATO ENCONTRADO</p>
                <p className="text-[11px] uppercase">
                  DIGITE UM NÚMERO MANUALMENTE NO CAMPO ABAIXO PARA ENVIAR.
                </p>
              </div>
            ) : (
              filteredRecipients.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => handleSelect(rec)}
                  className="p-3 hover:bg-[#EFF6FA] cursor-pointer transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#22301E] group-hover:text-[#2070A0] truncate">
                        {rec.name}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                          rec.type === 'CLIENTE'
                            ? 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
                            : rec.type === 'TRANSPORTADORA'
                              ? 'bg-[#FFF8E6] text-[#B85D19] border-[#FED7AA]'
                              : 'bg-[#EDF4E9] text-[#2E7D32] border-[#CDE1C8]'
                        }`}
                      >
                        {rec.type === 'CLIENTE' ? (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="h-2.5 w-2.5" /> CLIENTE
                          </span>
                        ) : rec.type === 'TRANSPORTADORA' ? (
                          <span className="inline-flex items-center gap-1">
                            <Truck className="h-2.5 w-2.5" /> TRANSPORTADORA
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-2.5 w-2.5" /> CONTATO
                          </span>
                        )}
                      </span>
                    </div>
                    {rec.secondaryName && (
                      <p className="text-[10px] text-[#6E7A68] uppercase truncate mt-0.5 font-medium">
                        {rec.secondaryName}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#2070A0] bg-white px-2.5 py-1 rounded-lg border border-[#A5CBE3]">
                      <Phone className="h-3 w-3 text-[#25D366]" />
                      {rec.phone}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* OU INSERIR NÚMERO MANUALMENTE */}
          <div className="pt-2 border-t border-[#EDF4E9] space-y-1.5">
            <span className="text-[11px] font-bold text-[#22301E] uppercase">
              OU INFORMAR NÚMERO MANUAL:
            </span>
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="(21) 99999-9999"
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleConfirmManual()
                  }
                }}
                className="h-10 rounded-xl border-[#A5CBE3] text-xs font-mono font-bold focus-visible:ring-1 focus-visible:ring-[#2070A0]"
              />
              <Button
                type="button"
                onClick={handleConfirmManual}
                disabled={manualPhone.replace(/\D/g, '').length < 8}
                className="h-10 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white font-bold text-xs uppercase shrink-0"
              >
                USAR ESTE NÚMERO
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="pt-3 border-t border-[#EDF4E9]">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-[#DCE8D6] text-xs font-bold uppercase h-9 px-4 text-[#6E7A68]"
          >
            CANCELAR
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
