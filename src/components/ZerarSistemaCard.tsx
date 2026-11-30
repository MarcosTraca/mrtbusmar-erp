import React, { useState } from 'react'
import {
  Trash2,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Database,
  RotateCcw,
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
import { useToast } from '@/hooks/use-toast'
import { executeResetData, type ResetDataResult } from '@/services/resetData'

const CONFIRMATION_KEYWORD = 'ZERAR'

interface DeletedCountsInfo {
  [collectionName: string]: number
}

/**
 * Cartão "ZERAR SISTEMA" — zeragem total da MOVIMENTAÇÃO (PS/OS, financeiro,
 * sino, webdesk, CRM, ponto, holerites, comissões, testes), preservando
 * usuários, senhas, permissões, cadastros e dados da empresa.
 * Ação destrutiva e irreversível com dupla confirmação (digitar ZERAR).
 */
export function ZerarSistemaCard() {
  const { toast } = useToast()

  // Modal de confirmação em 2 etapas
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [typedConfirmation, setTypedConfirmation] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)

  // Modal de resultado pós-execução
  const [resultData, setResultData] = useState<ResetDataResult | null>(null)
  const [isResultModalOpen, setIsResultModalOpen] = useState(false)

  const isConfirmationValid = typedConfirmation.trim().toUpperCase() === CONFIRMATION_KEYWORD
  const canSubmit = isConfirmationValid && !isExecuting

  const handleOpenConfirm = () => {
    setTypedConfirmation('')
    setIsConfirmOpen(true)
  }

  const handleCloseConfirm = () => {
    if (isExecuting) return
    setIsConfirmOpen(false)
    setTypedConfirmation('')
  }

  const handleExecute = async () => {
    if (typedConfirmation.trim().toUpperCase() !== CONFIRMATION_KEYWORD) {
      toast({
        title: 'CONFIRMAÇÃO INVÁLIDA',
        description: `DIGITE EXATAMENTE "${CONFIRMATION_KEYWORD}" PARA CONFIRMAR.`,
        variant: 'destructive',
      })
      return
    }

    try {
      setIsExecuting(true)
      const res = await executeResetData({
        target: 'sistema_completo',
        confirmationPhrase: typedConfirmation.trim().toUpperCase(),
        mode: 'tudo',
      })

      setIsConfirmOpen(false)
      setTypedConfirmation('')
      setResultData(res)
      setIsResultModalOpen(true)

      toast({
        title: 'SISTEMA ZERADO',
        description: res.message,
      })

      // Recarrega a página após fechar o modal de resultado (app volta como 1º uso)
      if (res.success) {
        setTimeout(() => {
          window.location.reload()
        }, 400)
      }
    } catch (err: any) {
      console.error('Erro na zeragem do sistema completo:', err)
      toast({
        title: 'ERRO AO ZERAR SISTEMA',
        description: String(err?.message || 'FALHA NA COMUNICAÇÃO COM O SERVIDOR.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setIsExecuting(false)
    }
  }

  const formatCountName = (col: string) => {
    const labels: { [key: string]: string } = {
      notifications: 'NOTIFICAÇÕES (SINO)',
      webdesk_tickets: 'CHAMADOS WEBDESK',
      webdesk_replies: 'RESPOSTAS WEBDESK',
      crm_leads: 'LEADS DO CRM',
      crm_atividades: 'ATIVIDADES DO CRM',
      crm_pos_venda: 'PÓS-VENDA DO CRM',
      suggestions: 'SUGESTÕES E IDEIAS',
      system_changes: 'ALTERAÇÕES DE SISTEMA SOLICITADAS',
      agenda_events: 'AGENDA',
      material_transfer_items: 'ITENS DE TRANSFERÊNCIA',
      material_transfers: 'TRANSFERÊNCIAS DE MATERIAIS',
      chapas_consumos: 'CONSUMOS DE CHAPAS',
      chapas_estoque: 'ESTOQUE DE CHAPAS',
      compras: 'COMPRAS',
      maintenance_records: 'MANUTENÇÕES',
      time_tracking: 'PONTO',
      payroll_records: 'HOLERITES',
      overtime_requests: 'HORAS EXTRAS',
      commission_records: 'COMISSÕES',
      collaborator_documents: 'DOCUMENTOS DE COLABORADORES',
      credit_analysis_history: 'ANÁLISE DE CRÉDITO',
      client_notes: 'NOTAS DE CLIENTES',
      billing_release_history: 'LIBERAÇÕES DE FATURAMENTO',
      login_failed_attempts: 'TENTATIVAS DE LOGIN',
      finance_history: 'HISTÓRICO FINANCEIRO',
      finance_entries: 'CONTAS A PAGAR E A RECEBER',
      proposal_history: 'HISTÓRICO DAS PS',
      service_proposals: 'PROPOSTAS DE SERVIÇO (PS)',
      order_history: 'HISTÓRICO DAS OS',
      production_allocations: 'ALOCAÇÕES DE PRODUÇÃO',
      service_orders: 'ORDENS DE SERVIÇO (OS)',
    }
    return labels[col] || col.toUpperCase()
  }

  const deletedTotal = resultData?.deletedCounts
    ? Object.values(resultData.deletedCounts).reduce((a, b) => a + (Number(b) || 0), 0)
    : 0

  return (
    <>
      <Card className="rounded-3xl border-2 border-red-300 shadow-sm overflow-hidden bg-white">
        <CardHeader className="bg-red-50/70 border-b border-red-100 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="p-2.5 rounded-2xl bg-white text-red-600 border border-red-200 shadow-2xs">
              <RotateCcw className="h-5 w-5" />
            </span>
            <Badge
              variant="outline"
              className="bg-red-100 text-red-800 border-red-300 text-[10px] font-bold uppercase px-2.5 py-0.5"
            >
              AÇÃO DESTRUTIVA IRREVERSÍVEL
            </Badge>
          </div>
          <div>
            <CardTitle className="text-lg font-serif italic font-bold text-red-800 uppercase">
              ZERAR SISTEMA
            </CardTitle>
            <CardDescription className="text-[11px] font-semibold text-[#5A6D80] uppercase mt-0.5">
              VOLTA O SISTEMA AO PRIMEIRO USO — APAGA TODA A MOVIMENTAÇÃO
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4 text-xs">
          <p className="text-[#1B2A38] uppercase font-semibold leading-relaxed">
            APAGA PS E OS (COM HISTÓRICOS, ALOCAÇÕES, RETIRADAS E COMENTÁRIOS), CONTAS A PAGAR E A
            RECEBER, NOTIFICAÇÕES DO SINO, WEBDESK, CRM, SUGESTÕES, ALTERAÇÕES DE SISTEMA, AGENDA,
            TRANSFERÊNCIAS DE MATERIAIS, ESTOQUE DE CHAPAS, COMPRAS, MANUTENÇÕES, PONTO, HOLERITES,
            COMISSÕES, DOCUMENTOS DE COLABORADORES, ANÁLISE DE CRÉDITO, LIBERAÇÕES DE FATURAMENTO,
            NOTAS DE CLIENTES E TENTATIVAS DE LOGIN.
          </p>

          <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9]">
            <span className="text-[11px] font-bold text-emerald-800 uppercase block">
              O QUE CONTINUA PRESERVADO (SEM MEXER):
            </span>
            <ul className="space-y-1 text-[11px] text-[#5A6D80] uppercase">
              {[
                'USUÁRIOS, LOGINS, SENHAS E COLABORADORES',
                'CONTAS DE VENDEDOR E PERMISSÕES (DEPARTAMENTO/GRUPO/CARGO)',
                'DADOS DA EMPRESA (LOGO, CNPJ, WHATSAPP)',
                'CLIENTES, ITENS, FORNECEDORES, TRANSPORTADORAS E UNIDADES',
                'TIPOS DE SERVIÇO, STATUS COMERCIAIS, PAGAMENTOS, BANCOS',
                'LINHAS DE WHATSAPP, AGENTES, ETIQUETAS E MULTAS/JUROS',
              ].map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-1">
            <span className="font-bold block text-[11px] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>ESTA AÇÃO NÃO PODE SER DESFEITA E NÃO GERA BACKUP:</span>
            </span>
            <p className="text-[11px] text-red-800 leading-relaxed font-medium">
              TODOS OS REGISTROS DE MOVIMENTAÇÃO LISTADOS ACIMA SERÃO APAGADOS IMEDIATA E
              DEFINITIVAMENTE DO BANCO DE DADOS. CONFIRME SOMENTE SE TIVER CERTEZA ABSOLUTA.
            </p>
          </div>
        </CardContent>

        <div className="px-5 pb-5">
          <Button
            type="button"
            variant="destructive"
            onClick={handleOpenConfirm}
            className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase shadow-md flex items-center justify-center gap-2"
          >
            <Trash2 className="h-4 w-4" />
            <span>ZERAR SISTEMA (PRIMEIRO USO)</span>
          </Button>
        </div>
      </Card>

      {/* Modal de confirmação — dupla etapa com digitação obrigatória de ZERAR */}
      <Dialog open={isConfirmOpen} onOpenChange={(open) => !open && handleCloseConfirm()}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-red-300">
          <DialogHeader className="space-y-2 text-left">
            <div className="h-12 w-12 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <DialogTitle className="text-lg font-serif italic font-bold text-red-700 uppercase">
              ZERAGEM COMPLETA DO SISTEMA
            </DialogTitle>
            <DialogDescription className="text-xs text-[#1B2A38] uppercase font-semibold leading-relaxed">
              ATENÇÃO: VOCÊ ESTÁ PRESTES A APAGAR{' '}
              <strong className="text-red-700">TODA A MOVIMENTAÇÃO DO SISTEMA</strong> (PS, OS,
              FINANCEIRO, SINO, WEBDESK, CRM, PONTO, COMISSÕES E TESTES). ESTA AÇÃO É IRREVERSÍVEL.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs uppercase">
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-1">
              <p className="text-[11px] text-red-800 leading-relaxed font-medium">
                • SERÃO APAGADOS TODOS OS REGISTROS DE MOVIMENTAÇÃO E TESTE DO SISTEMA.
                <br />• USUÁRIOS, SENHAS, COLABORADORES, PERMISSÕES, CADASTROS E DADOS DA EMPRESA
                FICAM INTACTOS.
                <br />• NÃO EXISTE VOLTA: OS REGISTROS NÃO PODERÃO SER RECUPERADOS.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B2A38] block uppercase">
                PRIMEIRA CONFIRMAÇÃO — LEIA O AVISO ACIMA E DIGITE
                <span className="text-red-700 font-mono underline select-all"> ZERAR </span>
                NO CAMPO ABAIXO:
              </label>
              <Input
                value={typedConfirmation}
                onChange={(e) => setTypedConfirmation(e.target.value.toUpperCase())}
                placeholder={CONFIRMATION_KEYWORD}
                disabled={isExecuting}
                aria-label="DIGITE ZERAR PARA CONFIRMAR A ZERAGEM COMPLETA"
                className="h-11 rounded-xl text-center font-mono font-bold tracking-wider text-sm border-2 border-red-300 uppercase focus-visible:ring-red-400"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[#1B2A38] block uppercase">
                SEGUNDA CONFIRMAÇÃO — CLIQUE NO BOTÃO VERMELHO ABAIXO:
              </span>
              <p className="text-[10px] text-[#5A6D80] uppercase leading-tight font-medium">
                O BOTÃO SÓ É HABILITADO APÓS DIGITAR "{CONFIRMATION_KEYWORD}" EXATAMENTE.
              </p>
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
                  <span>APAGANDO TODO O SISTEMA NO SERVIDOR...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  <span>CONFIRMAR E ZERAR O SISTEMA</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de resultado — contagens apagadas por coleção */}
      <Dialog open={isResultModalOpen} onOpenChange={setIsResultModalOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-emerald-300">
          <DialogHeader className="space-y-2 text-left">
            <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <DialogTitle className="text-lg font-serif italic font-bold text-emerald-800 uppercase">
              SISTEMA ZERADO COM SUCESSO!
            </DialogTitle>
            <DialogDescription className="text-xs text-[#1B2A38] uppercase font-semibold">
              {resultData?.message ||
                'TODOS OS REGISTROS DE MOVIMENTAÇÃO FORAM APAGADOS DO BANCO DE DADOS.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs uppercase">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl">
              <span className="text-[11px] font-bold text-emerald-800 uppercase block flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                <span>TOTAL GERAL APAGADO: {deletedTotal} REGISTROS</span>
              </span>
            </div>

            <span className="text-[11px] font-bold text-[#1B2A38] block">
              TOTAL APAGADO POR COLEÇÃO:
            </span>

            <div className="bg-[#F8FAFD] border border-[#D6E3EE] rounded-2xl p-4 divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto">
              {resultData?.deletedCounts &&
                Object.entries(resultData.deletedCounts).map(([col, count]) => (
                  <div
                    key={col}
                    className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
                  >
                    <span className="font-semibold text-[#5A6D80] text-[11px]">
                      {formatCountName(col)}
                    </span>
                    <Badge
                      variant="outline"
                      className="font-mono font-bold text-xs bg-white text-red-700 border-red-200 px-2.5 py-0.5"
                    >
                      {count}
                    </Badge>
                  </div>
                ))}
            </div>

            {resultData?.warnings && resultData.warnings.length > 0 && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                <span className="text-[11px] font-bold text-amber-800 uppercase block">
                  AVISOS (NADA FOI PERDIDO):
                </span>
                {resultData.warnings.map((w, i) => (
                  <p key={i} className="text-[10px] text-amber-800 uppercase font-medium">
                    • {w}
                  </p>
                ))}
              </div>
            )}

            <p className="text-[11px] text-[#5A6D80] leading-relaxed pt-1 font-medium">
              O SISTEMA VOLTOU AO ESTADO DE PRIMEIRO USO. A PÁGINA SERÁ RECARREGADA.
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
    </>
  )
}

export default ZerarSistemaCard
