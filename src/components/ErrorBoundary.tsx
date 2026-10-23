import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary capturou um erro não tratado:', error, errorInfo)
    this.setState({ error, errorInfo })
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoHome = () => {
    window.location.href = '/painel'
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F8F2] flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_10px_40px_rgba(91,140,81,0.1)] space-y-6">
            <div className="flex items-start gap-4 border-b border-[#EDF4E9] pb-4">
              <div className="p-3 bg-[#FDF2F0] rounded-2xl text-[#C76A5A] border border-[#F5D5CF] shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-[#22301E] tracking-tight">
                  ERRO NA PÁGINA
                </h1>
                <p className="text-xs sm:text-sm text-[#6E7A68]">
                  OCORREU UMA FALHA INESPERADA NA RENDERIZAÇÃO DESTA TELA. DETALHES TÉCNICOS ABAIXO:
                </p>
              </div>
            </div>

            {/* Mensagem do erro */}
            <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2">
              <span className="text-[11px] font-bold text-[#3F6B37] uppercase tracking-wider">
                MENSAGEM DO ERRO:
              </span>
              <p className="font-mono text-xs text-[#C76A5A] break-words whitespace-pre-wrap font-semibold">
                {this.state.error?.message || 'ERRO NÃO ESPECIFICADO NO COMPONENTE.'}
              </p>
            </div>

            {/* Stack / Detalhes técnicos */}
            {this.state.error?.stack && (
              <div className="p-4 rounded-2xl bg-[#EDF4E9]/50 border border-[#DCE8D6] space-y-2">
                <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider">
                  DETALHES DO STACK TRACE:
                </span>
                <pre className="font-mono text-[10px] text-[#556350] max-h-48 overflow-auto whitespace-pre-wrap break-words leading-relaxed p-2 bg-white rounded-xl border border-[#DCE8D6]">
                  {this.state.error.stack}
                </pre>
              </div>
            )}

            {this.state.errorInfo?.componentStack && (
              <div className="p-4 rounded-2xl bg-[#EDF4E9]/50 border border-[#DCE8D6] space-y-2">
                <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider">
                  PILHA DO COMPONENTE:
                </span>
                <pre className="font-mono text-[10px] text-[#556350] max-h-36 overflow-auto whitespace-pre-wrap break-words leading-relaxed p-2 bg-white rounded-xl border border-[#DCE8D6]">
                  {this.state.errorInfo.componentStack}
                </pre>
              </div>
            )}

            {/* Ações */}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-[#EDF4E9]">
              <Button
                type="button"
                variant="outline"
                onClick={this.handleGoHome}
                className="rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold uppercase tracking-wider flex items-center gap-2"
              >
                <Home className="h-4 w-4" />
                IR PARA O PAINEL
              </Button>
              <Button
                type="button"
                onClick={this.handleReload}
                className="rounded-xl bg-[#5B8C51] text-white hover:bg-[#4A7342] text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm"
              >
                <RefreshCw className="h-4 w-4" />
                RECARREGAR PÁGINA
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
