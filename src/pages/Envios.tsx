import { useNavigate } from 'react-router-dom'
import {
  Send,
  Landmark,
  MapPin,
  FileText,
  FileCheck2,
  ShieldAlert,
  Bot,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermissions } from '@/hooks/useSendItemPermission'
import type { SendItemKey } from '@/services/sendPermissions'
import { EnvioMaterialFinalizadoCard } from '@/components/EnvioMaterialFinalizadoCard'

/**
 * HUB ENVIOS — concentra os envios do sistema:
 * dados bancários/PIX (bancos), localização MATRIZ/FILIAL (unidades de produção)
 * e envio rápido de proposta/OS (ações ENVIAR nos menus de ação).
 * Liberado somente para Comercial, Financeiro, Gerência e Administrador
 * (mesma fonte do useMessagingPermission) — e cada card respeita a SUA
 * permissão separada por item (send_permissions; ausência = liberado).
 */
const ALL_CARDS: {
  key: SendItemKey
  title: string
  description: string
  icon: typeof Landmark
  path: string
}[] = [
  {
    key: 'bancos',
    title: 'DADOS BANCÁRIOS / PIX',
    description: 'ENVIAR DADOS BANCÁRIOS E CHAVE PIX DO BANCO AO CLIENTE POR WHATSAPP OU E-MAIL',
    icon: Landmark,
    path: '/bancos',
  },
  {
    key: 'localizacao',
    title: 'LOCALIZAÇÃO MATRIZ/FILIAL',
    description: 'COMPARTILHAR A LOCALIZAÇÃO DAS UNIDADES DE PRODUÇÃO POR WAZE, MAPS OU WHATSAPP',
    icon: MapPin,
    path: '/producao/unidades',
  },
  {
    key: 'proposta',
    title: 'PROPOSTA DE SERVIÇO',
    description:
      'ABRA A PROPOSTA E USE A AÇÃO ENVIAR NO MENU DE AÇÕES (AO LADO DE HISTÓRICO) PARA WHATSAPP OU E-MAIL',
    icon: FileText,
    path: '/propostas',
  },
  {
    key: 'ordem',
    title: 'ORDEM DE SERVIÇO',
    description:
      'ABRA A OS E USE A AÇÃO ENVIAR NO MENU DE AÇÕES (AO LADO DE HISTÓRICO) PARA WHATSAPP OU E-MAIL',
    icon: FileCheck2,
    path: '/ordens-servico',
  },
  {
    key: 'agente_mensagens',
    title: 'MENSAGENS DO AGENTE',
    description:
      'PÓS-VENDA E COBRANÇA FINANCEIRA — MENSAGENS PRONTAS DO AGENTE PARA WHATSAPP OU E-MAIL',
    icon: Bot,
    path: '/agentes/mensagens',
  },
]

export function Envios() {
  const navigate = useNavigate()
  const canSendMessages = useMessagingPermission()
  const { can: canSendItem, loaded: sendPermsLoaded } = useSendItemPermissions()

  // Cada card só entra na lista se o usuário tem a permissão daquele item
  const sendCards = sendPermsLoaded ? ALL_CARDS.filter((c) => canSendItem(c.key)) : ALL_CARDS
  const canMaterialFinalizado = sendPermsLoaded ? canSendItem('envio_material_finalizado') : true

  if (!canSendMessages) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="text-xl font-bold uppercase text-[#1B2A38] dark:text-white text-center">
          ACESSO RESTRITO
        </h1>
        <p className="text-sm text-[#5A6D80] dark:text-[#8EABC0] text-center max-w-md uppercase">
          O HUB DE ENVIOS ESTÁ DISPONÍVEL APENAS PARA OS DEPARTAMENTOS COMERCIAL, FINANCEIRO,
          GERÊNCIA E ADMINISTRADOR.
        </p>
      </div>
    )
  }

  // Todos os itens bloqueados individualmente: nenhum card a mostrar
  if (sendPermsLoaded && sendCards.length === 0 && !canMaterialFinalizado) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="text-xl font-bold uppercase text-[#1B2A38] dark:text-white text-center">
          NENHUM ITEM DE ENVIO LIBERADO
        </h1>
        <p className="text-sm text-[#5A6D80] dark:text-[#8EABC0] text-center max-w-md uppercase">
          TODOS OS ITENS DE ENVIO ESTÃO BLOQUEADOS PARA O SEU USUÁRIO. SOLICITE LIBERAÇÃO À GERÊNCIA
          EM CONFIGURAÇÃO DO AGENTE — SEÇÃO PERMISSÕES DE ENVIO.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] dark:bg-[#0D141D]">
      {/* Cabeçalho azul padrão do sistema */}
      <div className="bg-[#2070A0] px-4 sm:px-6 py-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[rgba(255,255,255,0.12)] border border-white/40">
              <Send className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-serif italic font-bold text-white uppercase">
                ENVIOS
              </h1>
              <p className="text-xs text-white/90 uppercase">
                CENTRAL DE ENVIO DE MENSAGENS: BANCÁRIOS, LOCALIZAÇÃO, PROPOSTAS E ORDENS DE SERVIÇO
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.location.reload()}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              title="ATUALIZAR ENVIOS"
            >
              <RefreshCw className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              <span className="text-white" style={{ color: '#FFFFFF' }}>
                ATUALIZAR
              </span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/config-agentes')}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <Bot className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              <span className="text-white" style={{ color: '#FFFFFF' }}>
                CONFIGURAR
              </span>
            </Button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-6 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* [0.0.1294/0.0.1301] MATERIAL FINALIZADO — cartão FECHADO no mesmo padrão dos
              demais (ícone + título + descrição); ao clicar, expande o formulário de envio
              (OS + canal + destinatário) ocupando as duas colunas do grid. */}
          {canMaterialFinalizado && <EnvioMaterialFinalizadoCard />}
          {sendCards.map((card) => {
            const Icon = card.icon
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => navigate(card.path)}
                className="text-left p-5 rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] hover:border-[#2070A0] hover:shadow-md transition-all flex items-start gap-4"
              >
                <div className="p-3 rounded-xl bg-[#E3EEF7] dark:bg-[#1B2A3A] text-[#2070A0] dark:text-[#6DB8E8] shrink-0">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="space-y-1 min-w-0">
                  <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
                    {card.title}
                  </span>
                  <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] leading-snug uppercase">
                    {card.description}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        <p className="mt-6 text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase text-center">
          OS ENVIOS POR WHATSAPP PERMITEM DIGITAR QUALQUER NÚMERO E OS POR E-MAIL ACEITAM ENDEREÇO
          LIVRE — MESMO QUE NÃO ESTEJAM CADASTRADOS.
        </p>
      </div>
    </div>
  )
}
