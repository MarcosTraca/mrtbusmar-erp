import React, { useState, useEffect } from 'react'
import {
  Trash2,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  FileSpreadsheet,
  Users,
  FileCheck2,
  Clock,
  ArrowRight,
  Database,
  Lock,
  Calendar,
  Layers,
  ArrowLeftRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { ZerarSistemaCard } from '@/components/ZerarSistemaCard'
import { LegacyAttachmentsRepairCard } from '@/components/LegacyAttachmentsRepairCard'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  executeResetData,
  getResetSummaryStats,
  type ResetTarget,
  type ResetMode,
  type ResetDataResult,
  type ResetSummaryStats,
} from '@/services/resetData'

const CONFIRMATION_KEYWORD = 'APAGAR TUDO'

interface ActionCardConfig {
  target: ResetTarget
  title: string
  subtitle: string
  description: string
  dateReferenceDescription: string
  affectedItems: string[]
  unaffectedItems: string[]
  icon: React.ComponentType<{ className?: string }>
  badgeText: string
}

const ACTION_CONFIGS: ActionCardConfig[] = [
  {
    target: 'clientes',
    title: 'ZERAR CLIENTES',
    subtitle: 'BASE DE CLIENTES E VÍNCULOS COMERCIAIS / HISTÓRICO',
    description:
      'APAGA OS CLIENTES CADASTRADOS (TUDO OU APENAS DO PERÍODO ESCOLHIDO), INCLUINDO SEUS HISTÓRICOS DE LIBERAÇÃO, NOTAS, ANÁLISES DE CRÉDITO E VÍNCULOS COMERCIAIS.',
    dateReferenceDescription: 'DATA DE CADASTRO DO CLIENTE (DATA DE CRIAÇÃO NO BANCO)',
    affectedItems: [
      'REGISTROS DA TABELA DE CLIENTES (CLIENTS) DO ESCOPO SELECIONADO',
      'HISTÓRICO DE ANÁLISE DE CRÉDITO (CREDIT_ANALYSIS_HISTORY) DOS CLIENTES',
      'HISTÓRICO DE LIBERAÇÃO DE FATURAMENTO (BILLING_RELEASE_HISTORY) DOS CLIENTES',
      'NOTAS E OBSERVAÇÕES DOS CLIENTES (CLIENT_NOTES) DO ESCOPO',
      'HISTÓRICO DE MOVIMENTAÇÕES DE ESTOQUE VINCULADAS AOS CLIENTES',
      'ATIVIDADES E HISTÓRICO DE PÓS-VENDA DO CRM VINCULADOS AOS CLIENTES',
      'DESVINCULAÇÃO DE CLIENTES CONVERTIDOS NOS LEADS DO CRM',
    ],
    unaffectedItems: [
      'USUÁRIOS, COLABORADORES, VENDEDORES E CREDENCIAIS DE ACESSO',
      'DADOS DA EMPRESA (COMPANY_PROFILE)',
      'CONFIGURAÇÕES DE HORÁRIO, PONTO E PREFERÊNCIAS',
      'FORMAS DE PAGAMENTO, BANCOS E TABELAS DO SISTEMA',
    ],
    icon: Users,
    badgeText: 'AÇÃO DESTRUTIVA IRREVERSÍVEL',
  },
  {
    target: 'ordens_servico',
    title: 'ZERAR ORDENS DE SERVIÇO',
    subtitle: 'ORDENS DE SERVIÇO, DISTRIBUIÇÃO E FINANCEIRO ORIGINADO',
    description:
      'APAGA AS ORDENS DE SERVIÇO (OS) CADASTRADAS (TUDO OU APENAS DO PERÍODO ESCOLHIDO), INCLUINDO DISTRIBUIÇÃO DE PRODUÇÃO, HISTÓRICO DE ETAPAS E LANÇAMENTOS FINANCEIROS GERADOS PELA OS.',
    dateReferenceDescription: 'DATA DA ORDEM DE SERVIÇO (DATA DE EMISSÃO DA OS)',
    affectedItems: [
      'ORDENS DE SERVIÇO (SERVICE_ORDERS) DO ESCOPO SELECIONADO',
      'DISTRIBUIÇÃO DA PRODUÇÃO E UNIDADES (PRODUCTION_ALLOCATIONS) DA OS',
      'HISTÓRICO COMPLETO DAS ORDENS DE SERVIÇO (ORDER_HISTORY) DA OS',
      'LANÇAMENTOS FINANCEIROS A RECEBER/PAGAR ORIGINADOS DAS OS DO ESCOPO',
      'HISTÓRICO DE TRANSAÇÕES FINANCEIRAS (FINANCE_HISTORY) DAS OS DO ESCOPO',
      'REGISTROS DE PÓS-VENDA E NOTIFICAÇÕES VINCULADOS ÀS OS',
      'COMISSÕES VINCULADAS ÀS ORDENS DE SERVIÇO DO ESCOPO',
    ],
    unaffectedItems: [
      'CADASTRO DE CLIENTES (SEUS DADOS PERMANECEM SALVOS)',
      'PROPOSTAS DE SERVIÇO (NÃO SÃO APAGADAS NESTE BOTÃO)',
      'UNIDADES DE PRODUÇÃO (MATRIZ E FILIAIS PERMANECEM ATIVAS)',
      'CATÁLOGO DE PRODUTOS E MATÉRIAS-PRIMAS',
    ],
    icon: FileSpreadsheet,
    badgeText: 'AÇÃO DESTRUTIVA IRREVERSÍVEL',
  },
  {
    target: 'propostas',
    title: 'ZERAR PROPOSTAS',
    subtitle: 'ORÇAMENTOS, PROPOSTAS COMERCIAIS E HISTÓRICO',
    description:
      'APAGA AS PROPOSTAS DE SERVIÇO (PS) CADASTRADAS (TUDO OU APENAS DO PERÍODO ESCOLHIDO), INCLUINDO DETALHAMENTO DE ITENS, PARCELAS, VOLUMES DE TRANSPORTE, ANEXOS E COMENTÁRIOS INTERNOS.',
    dateReferenceDescription: 'DATA DA PROPOSTA DE SERVIÇO (DATA DE EMISSÃO DA PS)',
    affectedItems: [
      'PROPOSTAS DE SERVIÇO (SERVICE_PROPOSALS) DO ESCOPO SELECIONADO',
      'HISTÓRICO DE AUDITORIA DE PROPOSTAS (PROPOSAL_HISTORY) DAS PROPOSTAS',
      'ITENS, COMPOSIÇÃO DE VALOR E PARCELAS DAS PROPOSTAS DO ESCOPO',
      'VOLUMES DE TRANSPORTE E PEDIDOS DE COLETA DAS PROPOSTAS DO ESCOPO',
      'NOTIFICAÇÕES DE ENVIO E APROVAÇÃO DAS PROPOSTAS DO ESCOPO',
      'COMENTÁRIOS INTERNOS E AVALIAÇÕES DAS PROPOSTAS DO ESCOPO',
    ],
    unaffectedItems: [
      'CADASTRO DE CLIENTES (SEUS DADOS PERMANECEM SALVOS)',
      'ORDENS DE SERVIÇO JÁ GERADAS (NÃO SÃO APAGADAS NESTE BOTÃO)',
      'CADASTRO DE VENDEDORES E COLABORADORES',
      'CATÁLOGO DE PRODUTOS E MATÉRIAS-PRIMAS DO ESTOQUE',
    ],
    icon: FileCheck2,
    badgeText: 'AÇÃO DESTRUTIVA IRREVERSÍVEL',
  },
  {
    target: 'transferencias_materiais',
    title: 'ZERAR TRANSFERÊNCIAS DE MATERIAIS',
    subtitle: 'TRANSFERÊNCIAS ENTRE UNIDADES E ITENS VINCULADOS',
    description:
      'APAGA AS TRANSFERÊNCIAS DE MATERIAIS CADASTRADAS (TUDO OU APENAS DO PERÍODO ESCOLHIDO), INCLUINDO SEUS RESPECTIVOS ITENS VINCULADOS EM CASCATA (MATERIAL_TRANSFER_ITEMS).',
    dateReferenceDescription:
      'DATA DA SOLICITAÇÃO DA TRANSFERÊNCIA (OU DATA DE CRIAÇÃO DO REGISTRO)',
    affectedItems: [
      'TRANSFERÊNCIAS DE MATERIAIS (MATERIAL_TRANSFERS) DO ESCOPO SELECIONADO',
      'ITENS VINCULADOS ÀS TRANSFERÊNCIAS (MATERIAL_TRANSFER_ITEMS) EM CASCATA',
      'HISTÓRICO E RASTREABILIDADE DE ENVIO E RECEBIMENTO DAS TRANSFERÊNCIAS DO ESCOPO',
    ],
    unaffectedItems: [
      'CATÁLOGO DE PRODUTOS E MATÉRIAS-PRIMAS DO ESTOQUE',
      'UNIDADES DE PRODUÇÃO (MATRIZ E FILIAIS PERMANECEM ATIVAS)',
      'ORDENS DE SERVIÇO E PROPOSTAS COMERCIAIS',
      'CADASTRO DE CLIENTES, COLABORADORES E DADOS DA EMPRESA',
    ],
    icon: ArrowLeftRight,
    badgeText: 'AÇÃO DESTRUTIVA IRREVERSÍVEL',
  },
]

export default function ZerarDados() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  // Estatísticas prévias
  const [stats, setStats] = useState<ResetSummaryStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)

  // Modal de Confirmação em 2 etapas
  const [activeModalTarget, setActiveModalTarget] = useState<ResetTarget | null>(null)
  const [selectedMode, setSelectedMode] = useState<ResetMode>('tudo')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [typedConfirmation, setTypedConfirmation] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)

  // Modal de Resultado pós-execução
  const [resultData, setResultData] = useState<ResetDataResult | null>(null)
  const [isResultModalOpen, setIsResultModalOpen] = useState(false)

  const loadStats = async () => {
    try {
      setLoadingStats(true)
      const data = await getResetSummaryStats()
      setStats(data)
    } catch (err) {
      console.error('Erro ao buscar estatísticas para zeragem:', err)
    } finally {
      setLoadingStats(false)
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadStats()
    }
  }, [isAdmin])

  // Se não for administrador, exibe a tela de bloqueio com aviso mandatório em CAIXA ALTA
  if (!isAdmin) {
    return (
      <div className="p-8 max-w-xl mx-auto my-16 bg-white rounded-3xl border border-red-200 shadow-xl space-y-4 text-center">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-200">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-serif italic font-bold text-red-700 uppercase">
          ÁREA EXCLUSIVA DO ADMINISTRADOR
        </h2>
        <p className="text-xs text-[#1B2A38] uppercase font-semibold">
          ESTA ÁREA DE LIMPEZA E ZERAGEM DE DADOS É DE ACESSO ESTRITAMENTE EXCLUSIVO DO
          ADMINISTRADOR DO SISTEMA.
        </p>
        <p className="text-[11px] text-[#5A6D80] uppercase">
          SEU CARGO ATUAL NÃO POSSUI PERMISSÃO PARA ACESSAR OU EXECUTAR ROTINAS DESTRUTIVAS.
        </p>
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            onClick={() => {
              window.location.href = '/painel'
            }}
            className="h-10 px-5 rounded-xl bg-[#2070A0] hover:bg-[#17567E] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-md"
          >
            <span>VOLTAR PARA O PAINEL</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    )
  }

  const selectedConfig = ACTION_CONFIGS.find((c) => c.target === activeModalTarget)

  const handleOpenConfirm = (target: ResetTarget) => {
    setActiveModalTarget(target)
    setSelectedMode('tudo')
    setStartDate('')
    setEndDate('')
    setTypedConfirmation('')
  }

  const handleCloseConfirm = () => {
    if (isExecuting) return
    setActiveModalTarget(null)
    setSelectedMode('tudo')
    setStartDate('')
    setEndDate('')
    setTypedConfirmation('')
  }

  // Validação se o botão de apagar deve ser habilitado
  const isPeriodValid =
    selectedMode === 'tudo' || (Boolean(startDate) && Boolean(endDate) && startDate <= endDate)

  const isConfirmationValid = typedConfirmation.trim().toUpperCase() === CONFIRMATION_KEYWORD

  const canSubmit = isConfirmationValid && isPeriodValid && !isExecuting

  const handleExecute = async () => {
    if (!activeModalTarget) return

    if (selectedMode === 'periodo') {
      if (!startDate || !endDate) {
        toast({
          title: 'PERÍODO INCOMPLETO',
          description: 'PREENCHA A DATA INICIAL E A DATA FINAL EM CAIXA ALTA ANTES DE PROSSEGUIR.',
          variant: 'destructive',
        })
        return
      }
      if (startDate > endDate) {
        toast({
          title: 'PERÍODO INVÁLIDO',
          description: 'A DATA INICIAL NÃO PODE SER POSTERIOR À DATA FINAL.',
          variant: 'destructive',
        })
        return
      }
    }

    if (typedConfirmation.trim().toUpperCase() !== CONFIRMATION_KEYWORD) {
      toast({
        title: 'CONFIRMAÇÃO INVÁLIDA',
        description: `DIGITE EXATAMENTE "${CONFIRMATION_KEYWORD}" EM CAIXA ALTA PARA CONFIRMAR.`,
        variant: 'destructive',
      })
      return
    }

    try {
      setIsExecuting(true)
      const res = await executeResetData({
        target: activeModalTarget,
        confirmationPhrase: typedConfirmation.trim().toUpperCase(),
        mode: selectedMode,
        startDate: selectedMode === 'periodo' ? startDate : undefined,
        endDate: selectedMode === 'periodo' ? endDate : undefined,
      })

      // Fecha o modal de confirmação
      setActiveModalTarget(null)
      setSelectedMode('tudo')
      setStartDate('')
      setEndDate('')
      setTypedConfirmation('')

      // Abre o modal com os totais apagados por coleção e período
      setResultData(res)
      setIsResultModalOpen(true)

      toast({
        title: 'OPERAÇÃO CONCLUÍDA',
        description: res.message,
      })

      // Recarrega contadores
      loadStats()
    } catch (err: any) {
      console.error('Erro na zeragem:', err)
      toast({
        title: 'ERRO AO ZERAR DADOS',
        description: String(err?.message || 'FALHA NA COMUNICAÇÃO COM O SERVIDOR.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setIsExecuting(false)
    }
  }

  // Formatação amigável das datas em DD/MM/AAAA para exibição
  const formatIsoDateToBr = (dStr?: string) => {
    if (!dStr) return ''
    const parts = dStr.split('-')
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
    return dStr
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Cabeçalho da Área */}
      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-red-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 rounded-2xl bg-red-100 text-red-700 border border-red-200">
              <Database className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-2xl font-serif italic font-bold text-[#1B2A38] uppercase">
                ZONA DE ZERAGEM DE DADOS
              </h1>
              <p className="text-xs font-semibold text-red-700 uppercase">
                ÁREA CRÍTICA DE RISCO ELEVADO — EXCLUSIVA DO ADMINISTRADOR
              </p>
            </div>
          </div>
          <p className="text-xs text-[#5A6D80] uppercase pt-1 max-w-3xl leading-relaxed">
            UTILIZE OS BOTÕES ABAIXO PARA ZERAR INDEPENDENTEMENTE A BASE DE CLIENTES, ORDENS DE
            SERVIÇO, PROPOSTAS OU TRANSFERÊNCIAS DE MATERIAIS. CADA OPÇÃO PERMITE APAGAR TUDO OU
            APENAS OS REGISTROS DE UM PERÍODO ESCOLHIDO, COM EXCLUSÃO EM CASCATA DOS REGISTROS
            VINCULADOS, SEM TOCAR EM COLABORADORES, SENHAS OU DADOS DA EMPRESA. PARA VOLTAR O
            SISTEMA AO PRIMEIRO USO (APAGANDO TODA A MOVIMENTAÇÃO DE UMA VEZ), USE O CARTÃO "ZERAR
            SISTEMA" ABAIXO.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadStats}
            disabled={loadingStats}
            className="h-9 px-3 rounded-xl border-[#D6E3EE] text-[#1B2A38] uppercase font-bold text-[11px] flex items-center gap-1.5 hover:bg-[#F2F7FA]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
            <span>ATUALIZAR CONTAGEM</span>
          </Button>
          <Badge
            variant="outline"
            className="bg-red-50 text-red-800 border-red-200 text-[11px] font-bold uppercase py-1.5 px-3 flex items-center gap-1.5"
          >
            <Lock className="h-3 w-3" />
            <span>ACESSO RESTRITO</span>
          </Badge>
        </div>
      </div>

      {/* Alerta de Diretriz de Proteção de Dados */}
      <div className="bg-amber-50 border border-amber-300 rounded-3xl p-5 flex items-start gap-3.5 text-amber-900 shadow-xs">
        <AlertTriangle className="h-5 w-5 text-amber-700 mt-0.5 shrink-0" />
        <div className="space-y-1 text-xs uppercase">
          <p className="font-bold text-amber-950">DIRETRIZES DE SEGURANÇA E PROTEÇÃO PERMANENTE:</p>
          <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
            • A EXECUÇÃO DE QUALQUER ZERAGEM É{' '}
            <strong className="text-red-700">IRREVERSÍVEL</strong> E NÃO PODE SER DESFEITA.
            <br />• É POSSÍVEL ESCOLHER ENTRE APAGAR <strong className="text-red-700">
              TUDO
            </strong>{' '}
            OU <strong className="text-[#2070A0]">ZERAR POR PERÍODO</strong> (COM DATA INICIAL E
            FINAL).
            <br />• TODOS OS COLABORADORES, CONTAS DE ACESSO, CREDENCIAIS, PERMISSÕES, REGISTROS DE
            PONTO E DADOS DA EMPRESA (COMPANY_PROFILE) PERMANECEM TOTALMENTE INTACTOS.
            <br />• É OBRIGATÓRIO DIGITAR A FRASE EXATA{' '}
            <strong className="text-red-700">"APAGAR TUDO"</strong> NO MODAL PARA HABILITAR CADA
            BOTÃO DESTRUTIVO.
          </p>
        </div>
      </div>

      {/* Resumo de Registros no Banco */}
      <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden">
        <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
          <CardTitle className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#2070A0]" />
            <span>VOLUME ATUAL DE REGISTROS NO SISTEMA</span>
          </CardTitle>
          <CardDescription className="text-[11px] text-[#5A6D80] uppercase">
            VISUALIZE O QUANTITATIVO DE DADOS ARMAZENADOS NAS PRINCIPAIS TABELAS ANTES DE DECIDIR
            EXECUTAR A LIMPEZA.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">CLIENTES</span>
              <span className="text-xl font-bold font-mono text-[#1B2A38]">
                {loadingStats ? '...' : (stats?.clients ?? 0)}
              </span>
            </div>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                NOTAS DE CLIENTES
              </span>
              <span className="text-xl font-bold font-mono text-[#1B2A38]">
                {loadingStats ? '...' : (stats?.clientNotes ?? 0)}
              </span>
            </div>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                ORDENS DE SERVIÇO (OS)
              </span>
              <span className="text-xl font-bold font-mono text-[#1B2A38]">
                {loadingStats ? '...' : (stats?.serviceOrders ?? 0)}
              </span>
            </div>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                PROPOSTAS DE SERVIÇO (PS)
              </span>
              <span className="text-xl font-bold font-mono text-[#1B2A38]">
                {loadingStats ? '...' : (stats?.serviceProposals ?? 0)}
              </span>
            </div>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                TRANSFERÊNCIAS
              </span>
              <span className="text-xl font-bold font-mono text-[#2070A0]">
                {loadingStats ? '...' : (stats?.materialTransfers ?? 0)}
              </span>
            </div>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
              <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                ITENS TRANSFERIDOS
              </span>
              <span className="text-xl font-bold font-mono text-[#1B2A38]">
                {loadingStats ? '...' : (stats?.materialTransferItems ?? 0)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* REPARO DOS ANEXOS LEGADOS (restauração a partir dos backups do servidor) */}
      <LegacyAttachmentsRepairCard />

      {/* ZERAR SISTEMA (PRIMEIRO USO) — zeragem completa da movimentação */}
      <ZerarSistemaCard />

      {/* Quatro Botões / Cards Independentes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {ACTION_CONFIGS.map((cfg) => {
          const IconComp = cfg.icon

          return (
            <Card
              key={cfg.target}
              className="rounded-3xl border-2 border-red-200 hover:border-red-400 transition-all shadow-sm flex flex-col justify-between overflow-hidden bg-white"
            >
              <div>
                <CardHeader className="bg-red-50/60 border-b border-red-100 p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="p-2.5 rounded-2xl bg-white text-red-600 border border-red-200 shadow-2xs">
                      <IconComp className="h-5 w-5" />
                    </span>
                    <Badge
                      variant="outline"
                      className="bg-red-100 text-red-800 border-red-300 text-[10px] font-bold uppercase px-2.5 py-0.5"
                    >
                      {cfg.badgeText}
                    </Badge>
                  </div>

                  <div>
                    <CardTitle className="text-lg font-serif italic font-bold text-red-800 uppercase">
                      {cfg.title}
                    </CardTitle>
                    <CardDescription className="text-[11px] font-semibold text-[#5A6D80] uppercase mt-0.5">
                      {cfg.subtitle}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="p-5 space-y-4 text-xs">
                  <p className="text-[#1B2A38] uppercase font-semibold leading-relaxed">
                    {cfg.description}
                  </p>

                  <div className="p-3 bg-[#F2F7FA] border border-[#D6E3EE] rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold text-[#2070A0] uppercase block flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>CAMPO DE DATA UTILIZADO NO PERÍODO:</span>
                    </span>
                    <p className="text-[11px] font-bold text-[#1B2A38] uppercase">
                      {cfg.dateReferenceDescription}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9]">
                    <span className="text-[11px] font-bold text-red-800 uppercase block">
                      O QUE SERÁ APAGADO EM CASCATA:
                    </span>
                    <ul className="space-y-1 text-[11px] text-[#5A6D80] uppercase">
                      {cfg.affectedItems.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-red-500 font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9]">
                    <span className="text-[11px] font-bold text-emerald-800 uppercase block">
                      O QUE CONTINUA PRESERVADO:
                    </span>
                    <ul className="space-y-1 text-[11px] text-[#5A6D80] uppercase">
                      {cfg.unaffectedItems.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </div>

              <div className="p-5 pt-0">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => handleOpenConfirm(cfg.target)}
                  className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase shadow-md flex items-center justify-center gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{cfg.title}</span>
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Modal 1: Confirmação com escolha de modo (TUDO ou POR PERÍODO) e digitação obrigatória */}
      <Dialog
        open={Boolean(activeModalTarget)}
        onOpenChange={(open) => !open && handleCloseConfirm()}
      >
        <DialogContent className="max-w-lg rounded-3xl p-6 border-red-300">
          <DialogHeader className="space-y-2 text-left">
            <div className="h-12 w-12 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <DialogTitle className="text-lg font-serif italic font-bold text-red-700 uppercase">
              CONFIRMAÇÃO DE ZERAGEM — {selectedConfig?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#1B2A38] uppercase font-semibold leading-relaxed">
              ATENÇÃO: VOCÊ ESTÁ PRESTES A APAGAR REGISTROS DE{' '}
              <strong className="text-red-700">{selectedConfig?.title}</strong> E SEUS VÍNCULOS EM
              CASCATA.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs uppercase">
            {/* ETAPA 1: ESCOLHA DO MODO DE ZERAGEM */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[#2070A0]" />
                <span>1. SELECIONE O MODO DE ZERAGEM:</span>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedMode('tudo')}
                  className={`p-3 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-1.5 ${
                    selectedMode === 'tudo'
                      ? 'border-red-500 bg-red-50/70 text-red-900 shadow-xs'
                      : 'border-[#D6E3EE] bg-[#F8FAFD] text-[#5A6D80] hover:border-gray-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase">APAGAR TUDO</span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                        selectedMode === 'tudo'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-gray-400'
                      }`}
                    >
                      {selectedMode === 'tudo' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <span className="text-[10px] leading-tight font-medium uppercase">
                    LIMPA TODA A BASE DE REGISTROS DO MÓDULO
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMode('periodo')}
                  className={`p-3 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-1.5 ${
                    selectedMode === 'periodo'
                      ? 'border-[#2070A0] bg-[#F2F7FA] text-[#1B2A38] shadow-xs'
                      : 'border-[#D6E3EE] bg-[#F8FAFD] text-[#5A6D80] hover:border-gray-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase">ZERAR POR PERÍODO</span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                        selectedMode === 'periodo'
                          ? 'border-[#2070A0] bg-[#2070A0] text-white'
                          : 'border-gray-400'
                      }`}
                    >
                      {selectedMode === 'periodo' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <span className="text-[10px] leading-tight font-medium uppercase">
                    APAGA APENAS REGISTROS CRIADOS NO INTERVALO
                  </span>
                </button>
              </div>
            </div>

            {/* CAMPOS DE DATA INICIAL E DATA FINAL (QUANDO NO MODO POR PERÍODO) */}
            {selectedMode === 'periodo' && (
              <div className="p-3.5 rounded-2xl bg-[#F2F7FA] border border-[#2070A0]/30 space-y-3">
                <div className="flex items-center gap-1.5 text-[#2070A0]">
                  <Calendar className="h-4 w-4" />
                  <span className="font-bold text-xs uppercase">
                    DEFINA O INTERVALO DE DATAS (EM CAIXA ALTA):
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase block">
                      DATA INICIAL:
                    </label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      disabled={isExecuting}
                      className="h-10 rounded-xl bg-white border-[#D6E3EE] text-xs font-mono font-bold uppercase text-[#1B2A38]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase block">
                      DATA FINAL:
                    </label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      disabled={isExecuting}
                      className="h-10 rounded-xl bg-white border-[#D6E3EE] text-xs font-mono font-bold uppercase text-[#1B2A38]"
                    />
                  </div>
                </div>

                {startDate && endDate && startDate > endDate && (
                  <p className="text-[11px] font-bold text-red-600 uppercase">
                    A DATA INICIAL NÃO PODE SER POSTERIOR À DATA FINAL.
                  </p>
                )}

                <p className="text-[10px] text-[#5A6D80] uppercase leading-tight font-medium">
                  • REFERÊNCIA DE DATA:{' '}
                  <strong className="text-[#1B2A38]">
                    {selectedConfig?.dateReferenceDescription}
                  </strong>
                  .<br />• APENAS OS REGISTROS CRIADOS NESTE INTERVALO E SEUS RESPECTIVOS VÍNCULOS
                  SERÃO APAGADOS.
                </p>
              </div>
            )}

            {/* AVISO DO IMPACTO */}
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-1">
              <span className="font-bold block text-[11px]">
                {selectedMode === 'periodo'
                  ? 'A ZERAGEM NO PERÍODO É DEFINITIVA E IRREVERSÍVEL:'
                  : 'A ZERAGEM TOTAL É DEFINITIVA E IRREVERSÍVEL:'}
              </span>
              <p className="text-[11px] text-red-800 leading-relaxed font-medium">
                {selectedMode === 'periodo' ? (
                  <>
                    • OS REGISTROS DENTRO DO INTERVALO E SEUS VÍNCULOS EM CASCATA SERÃO DELETADOS.
                    <br />• DEMAIS PERÍODOS E CADASTROS DE COLABORADORES/EMPRESA FICAM PRESERVADOS.
                  </>
                ) : (
                  <>
                    • TODOS OS REGISTROS RELACIONADOS SERÃO REMOVIDOS DO BANCO DE FORMA IMEDIATA.
                    <br />• CADASTROS DE COLABORADORES, SENHAS E EMPRESA NÃO SERÃO ALTERADOS.
                  </>
                )}
              </p>
            </div>

            {/* ETAPA 2: DIGITAÇÃO OBRIGATÓRIA DA FRASE */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B2A38] block uppercase">
                2. DIGITE EXATAMENTE A FRASE{' '}
                <span className="text-red-700 font-mono underline select-all">
                  "{CONFIRMATION_KEYWORD}"
                </span>{' '}
                PARA HABILITAR O BOTÃO:
              </label>
              <Input
                value={typedConfirmation}
                onChange={(e) => setTypedConfirmation(e.target.value.toUpperCase())}
                placeholder={CONFIRMATION_KEYWORD}
                disabled={isExecuting}
                className="h-11 rounded-xl text-center font-mono font-bold tracking-wider text-sm border-2 border-red-300 uppercase focus-visible:ring-red-400"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isExecuting}
              onClick={handleCloseConfirm}
              className="h-11 rounded-xl text-xs font-bold uppercase border-[#D6E3EE] text-[#1B2A38]"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!canSubmit}
              onClick={handleExecute}
              className="h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase flex items-center justify-center gap-2 shadow-md"
            >
              {isExecuting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>APAGANDO REGISTROS NO SERVIDOR...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  <span>
                    {selectedMode === 'periodo'
                      ? 'CONFIRMAR E APAGAR PERÍODO'
                      : 'CONFIRMAR E APAGAR TUDO'}
                  </span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Resultado detalhado pós-execução por coleção com período informado */}
      <Dialog open={isResultModalOpen} onOpenChange={setIsResultModalOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-emerald-300">
          <DialogHeader className="space-y-2 text-left">
            <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <DialogTitle className="text-lg font-serif italic font-bold text-emerald-800 uppercase">
              ZERAGEM CONCLUÍDA COM SUCESSO!
            </DialogTitle>
            <DialogDescription className="text-xs text-[#1B2A38] uppercase font-semibold">
              {resultData?.message || 'OS REGISTROS FORAM APAGADOS DO BANCO DE DADOS.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs uppercase">
            {/* INFORMAÇÃO DO MODO E PERÍODO */}
            <div className="p-3 bg-[#F2F7FA] border border-[#2070A0]/30 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                  MODO DE EXECUÇÃO:
                </span>
                <span className="text-xs font-bold text-[#2070A0] uppercase">
                  {resultData?.mode === 'periodo'
                    ? 'ZERAGEM POR PERÍODO'
                    : 'ZERAGEM COMPLETA (TUDO)'}
                </span>
              </div>

              {resultData?.mode === 'periodo' && (
                <div className="text-right">
                  <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">
                    INTERVALO:
                  </span>
                  <Badge
                    variant="outline"
                    className="font-mono font-bold text-xs bg-white text-[#2070A0] border-[#2070A0]/40 px-2 py-0.5"
                  >
                    NO PERÍODO DE{' '}
                    {resultData?.periodLabel ||
                      `${formatIsoDateToBr(resultData?.startDate)} A ${formatIsoDateToBr(resultData?.endDate)}`}
                  </Badge>
                </div>
              )}
            </div>

            <span className="text-[11px] font-bold text-[#1B2A38] block">
              TOTAL DE REGISTROS APAGADOS POR COLEÇÃO:
            </span>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] rounded-2xl p-4 divide-y divide-[#E2E8F0]">
              {resultData?.deletedCounts &&
                Object.entries(resultData.deletedCounts).map(([col, count]) => (
                  <div
                    key={col}
                    className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
                  >
                    <span className="font-semibold text-[#5A6D80] text-[11px]">
                      {col.toUpperCase()}
                    </span>
                    <Badge
                      variant="outline"
                      className="font-mono font-bold text-xs bg-white text-red-700 border-red-200 px-2.5 py-0.5"
                    >
                      {count} {count === 1 ? 'REGISTRO APAGADO' : 'REGISTROS APAGADOS'}
                    </Badge>
                  </div>
                ))}
            </div>

            <p className="text-[11px] text-[#5A6D80] leading-relaxed pt-1 font-medium">
              A INTERFACE E AS LISTAGENS JÁ FORAM ATUALIZADAS. AS ROTINAS DE PRODUÇÃO, FINANCEIRO E
              SISTEMA CONTINUAM OPERANDO NORMALMENTE.
            </p>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              onClick={() => setIsResultModalOpen(false)}
              className="w-full h-11 rounded-xl bg-[#2070A0] hover:bg-[#17567E] text-white text-xs font-bold uppercase shadow-md"
            >
              FECHAR E CONTINUAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
