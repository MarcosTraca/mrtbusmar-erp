import React, { useState, useEffect } from 'react'
import {
  Palette,
  Sparkles,
  Check,
  Moon,
  Sun,
  Loader2,
  RefreshCw,
  LayoutGrid,
  Paintbrush,
  Sidebar,
  Menu,
  Square,
  Sparkle,
  Grid3X3,
  Columns,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useTheme, type ThemeMode } from '@/hooks/use-theme'
import {
  PRESET_COLOR_PALETTES,
  PRESET_BG_PALETTES,
  LAYOUT_STYLE_OPTIONS,
  type LayoutStyleId,
} from '@/lib/themeColors'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'

interface UserCustomizationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UserCustomizationModal({ open, onOpenChange }: UserCustomizationModalProps) {
  const { toast } = useToast()
  const {
    mode,
    setMode,
    primaryColor,
    colorSource,
    setPrimaryColor,
    bgColor,
    setBgColor,
    layoutStyle,
    setLayoutStyle,
    applyLogoDominantColor,
    resetToDefaultColor,
    isExtractingLogoColor,
  } = useTheme()

  const [customHex, setCustomHex] = useState(primaryColor)
  const [customBgHex, setCustomBgHex] = useState(bgColor || '#FFFFFF')
  const [hasCompanyLogo, setHasCompanyLogo] = useState(false)
  const [isApplying, setIsApplying] = useState(false)

  useEffect(() => {
    setCustomHex(primaryColor)
  }, [primaryColor])

  useEffect(() => {
    setCustomBgHex(bgColor || '#FFFFFF')
  }, [bgColor])

  // Checa se há logotipo cadastrado na empresa para permitir extração
  useEffect(() => {
    if (open) {
      getCompanyProfile()
        .then((profile) => {
          setHasCompanyLogo(Boolean(profile?.logo))
        })
        .catch(() => {
          setHasCompanyLogo(false)
        })
    }
  }, [open])

  // Selecionar paleta pronta
  const handleSelectPreset = async (hex: string) => {
    setCustomHex(hex)
    try {
      setIsApplying(true)
      await setPrimaryColor(hex, 'palette')
      toast({
        title: 'Paleta aplicada ao seu perfil!',
        description: 'Sua preferência foi salva e aplicada em todo o sistema.',
      })
    } catch {
      toast({
        title: 'Erro ao salvar cor',
        description: 'Não foi possível salvar sua preferência.',
        variant: 'destructive',
      })
    } finally {
      setIsApplying(false)
    }
  }

  // Aplicar cor personalizada
  const handleApplyCustomHex = async () => {
    if (!/^#([0-9A-F]{3}){1,2}$/i.test(customHex)) {
      toast({
        title: 'Código hexadecimal inválido',
        description: 'Digite um código no formato #RRGGBB ou #RGB.',
        variant: 'destructive',
      })
      return
    }

    try {
      setIsApplying(true)
      await setPrimaryColor(customHex.toUpperCase(), 'custom')
      toast({
        title: 'Cor personalizada aplicada!',
        description: `Cor ${customHex.toUpperCase()} salva na sua preferência individual.`,
      })
    } catch {
      toast({
        title: 'Erro ao aplicar cor',
        description: 'Não foi possível salvar a cor personalizada.',
        variant: 'destructive',
      })
    } finally {
      setIsApplying(false)
    }
  }

  // Extrair cor da logo
  const handleExtractFromLogo = async () => {
    try {
      const color = await applyLogoDominantColor()
      if (color) {
        setCustomHex(color)
        toast({
          title: 'Cor predominante da logo extraída!',
          description: `A cor ${color} foi salva e aplicada no seu perfil.`,
        })
      } else {
        toast({
          title: 'Logotipo sem cor predominante nítida',
          description: 'A imagem possui cores neutras ou nenhuma logo foi encontrada.',
          variant: 'destructive',
        })
      }
    } catch (err: any) {
      toast({
        title: 'Falha ao extrair cor',
        description: err?.message || 'Erro ao processar imagem.',
        variant: 'destructive',
      })
    }
  }

  // Selecionar tom pré-definido de fundo da paleta
  const handleSelectBgPreset = async (hex: string) => {
    try {
      setIsApplying(true)
      setCustomBgHex(hex)
      document.documentElement.style.setProperty('--mrt-custom-bg', hex)
      document.body.style.backgroundColor = hex
      await setBgColor(hex)
      toast({
        title: 'Cor de fundo aplicada!',
        description: `Cor ${hex} salva como fundo do sistema.`,
      })
    } catch {
      toast({
        title: 'Erro ao aplicar fundo',
        description: 'Não foi possível salvar a cor de fundo.',
        variant: 'destructive',
      })
    } finally {
      setIsApplying(false)
    }
  }

  // Aplicar cor de fundo personalizada (HEX livre)
  const handleApplyCustomBgHex = async () => {
    if (!/^#([0-9A-F]{3}){1,2}$/i.test(customBgHex)) {
      toast({
        title: 'Código hexadecimal inválido',
        description: 'Digite um código no formato #RRGGBB ou #RGB.',
        variant: 'destructive',
      })
      return
    }

    try {
      setIsApplying(true)
      const formattedHex = customBgHex.toUpperCase()
      document.documentElement.style.setProperty('--mrt-custom-bg', formattedHex)
      document.body.style.backgroundColor = formattedHex
      await setBgColor(formattedHex)
      toast({
        title: 'Cor de fundo personalizada aplicada!',
        description: `Cor ${formattedHex} salva como fundo do sistema.`,
      })
    } catch {
      toast({
        title: 'Erro ao aplicar fundo',
        description: 'Não foi possível salvar a cor de fundo.',
        variant: 'destructive',
      })
    } finally {
      setIsApplying(false)
    }
  }

  // Selecionar modelo de layout de interface
  const handleSelectLayoutStyle = async (styleId: LayoutStyleId) => {
    try {
      setIsApplying(true)
      document.documentElement.setAttribute('data-layout-style', styleId)
      await setLayoutStyle(styleId)
      toast({
        title: 'Estilo de layout alterado!',
        description: 'A interface agora responde ao modelo selecionado.',
      })
    } catch {
      toast({
        title: 'Erro ao trocar layout',
        description: 'Não foi possível aplicar o modelo de layout.',
        variant: 'destructive',
      })
    } finally {
      setIsApplying(false)
    }
  }

  // Redefinir para cor padrão
  const handleResetDefault = async () => {
    try {
      setIsApplying(true)
      await resetToDefaultColor()
      await setBgColor('#FFFFFF')
      await setLayoutStyle('sidebar-default')
      toast({
        title: 'Preferências restauradas para o padrão',
        description: 'Cores, fundo e layout foram redefinidos para os valores padrão.',
      })
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[96vw] max-h-[90vh] overflow-y-auto p-0 rounded-3xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#141E2B] text-[#1B2A38] dark:text-[#E1EAF2] shadow-[0_20px_60px_rgba(27,42,56,0.2)]">
        {/* Cabeçalho */}
        <DialogHeader className="p-6 pb-4 border-b border-[#E5EFF6] dark:border-[#1E2E40]">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-[#2070A0]/15 dark:bg-[#2070A0]/25 text-[#1B5E86] dark:text-[#6DB8E8] flex items-center justify-center border border-[#2070A0]/40 shrink-0">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#1B2A38] dark:text-[#E1EAF2]">
                Personalização do Seu Perfil
              </DialogTitle>
              <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                Escolha sua própria paleta de cores e modo de aparência (claro ou escuro). As
                escolhas são individuais para o seu usuário.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {/* SEÇÃO 1: MODO CLARO / ESCURO */}
          <div className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#0F1722] border border-[#D6E3EE] dark:border-[#203144] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                  Aparência do Perfil
                </Label>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                  Alternar entre modo claro e escuro para sua visualização
                </p>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#E5EFF6] dark:bg-[#182332] text-[#1B5E86] dark:text-[#6DB8E8]">
                {mode === 'dark' ? 'Modo Dark Ativo' : 'Modo Claro Ativo'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setMode('light')}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-semibold transition-all ${
                  mode === 'light'
                    ? 'border-[#2070A0] bg-white text-[#1B5E86] shadow-sm ring-2 ring-[#2070A0]/20'
                    : 'border-[#D6E3EE] dark:border-[#203144] bg-white/60 dark:bg-[#182332] text-[#5A6D80] dark:text-[#8EABC0] hover:border-[#2070A0]'
                }`}
              >
                <Sun className="h-4 w-4 text-[#D97706]" />
                <span>Modo Claro</span>
                {mode === 'light' && (
                  <Check className="h-3.5 w-3.5 ml-auto text-[#2070A0] stroke-[3]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMode('dark')}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-semibold transition-all ${
                  mode === 'dark'
                    ? 'border-[#2070A0] bg-[#111A24] text-[#6DB8E8] shadow-sm ring-2 ring-[#2070A0]/20'
                    : 'border-[#D6E3EE] dark:border-[#203144] bg-white/60 dark:bg-[#182332] text-[#5A6D80] dark:text-[#8EABC0] hover:border-[#2070A0]'
                }`}
              >
                <Moon className="h-4 w-4 text-[#818CF8]" />
                <span>Modo Escuro (Dark)</span>
                {mode === 'dark' && (
                  <Check className="h-3.5 w-3.5 ml-auto text-[#6DB8E8] stroke-[3]" />
                )}
              </button>
            </div>
          </div>

          {/* SEÇÃO 2: COR PREDOMINANTE DA LOGO & RESET */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#0F1722] border border-[#D6E3EE] dark:border-[#203144]">
            <div>
              <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                Cor da Identidade Visual
              </Label>
              <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                Extraia a cor predominante da logo da empresa ou volte ao padrão
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExtractFromLogo}
                disabled={isExtractingLogoColor || !hasCompanyLogo}
                title={
                  hasCompanyLogo
                    ? 'Extrai automaticamente a cor da logo cadastrada em Minha Empresa'
                    : 'Nenhuma logo cadastrada em Minha Empresa'
                }
                className="h-9 px-3 rounded-xl border-[#2070A0]/50 text-[#1B5E86] dark:text-[#6DB8E8] hover:bg-[#E5EFF6] dark:hover:bg-[#182332] text-xs font-semibold flex items-center gap-1.5"
              >
                {isExtractingLogoColor ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#2070A0]" />
                )}
                <span>Usar cor da logo</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetDefault}
                disabled={isApplying}
                className="h-9 px-3 rounded-xl text-xs text-[#5A6D80] dark:text-[#8EABC0] hover:bg-[#E5EFF6] dark:hover:bg-[#182332]"
                title="Restaurar cor padrão"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1" />
                <span>Padrão</span>
              </Button>
            </div>
          </div>

          {/* SEÇÃO 3: PALETA DE COR DE FUNDO */}
          <div className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#0F1722] border border-[#D6E3EE] dark:border-[#203144] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] flex items-center gap-1.5">
                  <Paintbrush className="h-4 w-4 text-[#2070A0]" />
                  Cor de Fundo do Sistema (Paleta de Cores)
                </Label>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                  Escolha um tom de fundo neutro, suave ou escuro aplicado a todas as telas
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-[#2070A0] dark:text-[#6DB8E8] bg-white dark:bg-[#182332] px-2.5 py-0.5 rounded-md border border-[#D6E3EE] dark:border-[#203144]">
                {bgColor}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              {PRESET_BG_PALETTES.map((preset) => {
                const isSelected = (bgColor || '').toUpperCase() === preset.hex.toUpperCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectBgPreset(preset.hex)}
                    disabled={isApplying}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? 'border-[#2070A0] bg-white dark:bg-[#182332] ring-2 ring-[#2070A0]/20 shadow-xs'
                        : 'border-[#D6E3EE] dark:border-[#203144] bg-white/70 dark:bg-[#111A24] hover:border-[#2070A0]'
                    }`}
                  >
                    <span
                      className="h-6 w-6 rounded-lg shadow-2xs border border-neutral-300 dark:border-neutral-700 shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {isSelected && (
                        <Check
                          className={`h-3.5 w-3.5 stroke-[3] ${
                            preset.themeHint === 'dark' ? 'text-white' : 'text-[#22301E]'
                          }`}
                        />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#1B2A38] dark:text-[#E1EAF2] block truncate">
                        {preset.name}
                      </span>
                      <span className="text-[9px] font-mono text-[#5A6D80] dark:text-[#8EABC0]">
                        {preset.hex}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Fundo Personalizado com input color */}
            <div className="pt-2 border-t border-[#E5EFF6] dark:border-[#1E2E40] flex items-center gap-2">
              <input
                type="color"
                value={
                  customBgHex.startsWith('#') && customBgHex.length === 7 ? customBgHex : '#F2F7FA'
                }
                onChange={(e) => setCustomBgHex(e.target.value.toUpperCase())}
                className="h-8 w-10 rounded-lg border border-[#D6E3EE] dark:border-[#203144] cursor-pointer bg-white p-0.5 shrink-0"
                title="Tom de fundo livre"
              />
              <Input
                type="text"
                maxLength={7}
                placeholder="#F2F7FA"
                value={customBgHex}
                onChange={(e) => setCustomBgHex(e.target.value.toUpperCase())}
                className="h-8 w-24 font-mono text-xs font-bold uppercase rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#182332]"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleApplyCustomBgHex}
                disabled={isApplying}
                className="h-8 px-3 rounded-xl border-[#2070A0]/50 text-[#1B5E86] dark:text-[#6DB8E8] hover:bg-[#E5EFF6] text-xs font-semibold ml-auto"
              >
                Aplicar Fundo
              </Button>
            </div>
          </div>

          {/* SEÇÃO 4: ESTILO DE LAYOUT DA INTERFACE (6 MODELOS EM MINIATURA) */}
          <div className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#0F1722] border border-[#D6E3EE] dark:border-[#203144] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] flex items-center gap-1.5">
                  <LayoutGrid className="h-4 w-4 text-[#2070A0]" />
                  Estilo de Layout da Interface (6 Modelos)
                </Label>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                  Escolha o modelo de visualização ideal para sua rotina de trabalho
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#2070A0]/15 text-[#1B5E86] dark:text-[#6DB8E8]">
                {LAYOUT_STYLE_OPTIONS.find((s) => s.id === layoutStyle)?.badge || 'Padrão'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              {LAYOUT_STYLE_OPTIONS.map((style) => {
                const isSelected = (layoutStyle || 'sidebar-default') === style.id
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => handleSelectLayoutStyle(style.id)}
                    disabled={isApplying}
                    className={`p-3 rounded-2xl border-2 text-left transition-all flex flex-col justify-between group relative overflow-hidden ${
                      isSelected
                        ? 'border-[#2070A0] bg-white dark:bg-[#182332] ring-2 ring-[#2070A0]/25 shadow-md'
                        : 'border-[#D6E3EE] dark:border-[#203144] bg-white/70 dark:bg-[#111A24] hover:border-[#2070A0]'
                    }`}
                  >
                    {/* Miniatura Gráfica Ilustrativa */}
                    <div className="w-full h-14 rounded-xl bg-[#E5EFF6] dark:bg-[#182332] border border-[#D6E3EE] dark:border-[#203144] p-1.5 mb-2.5 flex flex-col gap-1 relative overflow-hidden">
                      {/* Miniatura 1: Sidebar Clássica Expandida */}
                      {style.id === 'sidebar-default' && (
                        <div className="w-full h-full flex gap-1">
                          <div className="w-1/3 h-full bg-[#2070A0] rounded flex flex-col gap-0.5 p-0.5">
                            <div className="w-3 h-1 bg-white/70 rounded-full" />
                            <div className="w-4 h-1 bg-white/40 rounded-full" />
                            <div className="w-3.5 h-1 bg-white/40 rounded-full" />
                          </div>
                          <div className="w-2/3 h-full flex flex-col gap-1">
                            <div className="w-full h-2 bg-white/80 dark:bg-white/20 rounded" />
                            <div className="w-full h-full bg-white/50 dark:bg-white/10 rounded" />
                          </div>
                        </div>
                      )}

                      {/* Miniatura 2: Sidebar Ícones Compacta */}
                      {style.id === 'sidebar-compact' && (
                        <div className="w-full h-full flex gap-1">
                          <div className="w-2.5 h-full bg-[#2070A0] rounded flex flex-col items-center gap-0.5 py-0.5">
                            <div className="w-1.5 h-1 bg-white/80 rounded-full" />
                            <div className="w-1.5 h-1 bg-white/80 rounded-full" />
                            <div className="w-1.5 h-1 bg-white/80 rounded-full" />
                          </div>
                          <div className="flex-1 h-full flex flex-col gap-1">
                            <div className="w-full h-2 bg-white/80 dark:bg-white/20 rounded" />
                            <div className="w-full h-full bg-white/50 dark:bg-white/10 rounded" />
                          </div>
                        </div>
                      )}

                      {/* Miniatura 3: Navegação Topo Horizontal */}
                      {style.id === 'top-navigation' && (
                        <div className="w-full h-full flex flex-col gap-1">
                          <div className="w-full h-3 bg-[#2070A0] rounded flex items-center gap-1 px-1">
                            <div className="w-2 h-1 bg-white rounded-full" />
                            <div className="w-3 h-1 bg-white/70 rounded-full" />
                            <div className="w-3 h-1 bg-white/70 rounded-full" />
                          </div>
                          <div className="w-full h-full bg-white/50 dark:bg-white/10 rounded" />
                        </div>
                      )}

                      {/* Miniatura 4: Cards Curvados Modernos */}
                      {style.id === 'cards-rounded' && (
                        <div className="w-full h-full flex gap-1">
                          <div className="w-1/3 h-full bg-[#2070A0] rounded-lg" />
                          <div className="w-2/3 h-full flex flex-col gap-1">
                            <div className="w-full h-2.5 bg-white/80 dark:bg-white/20 rounded-lg" />
                            <div className="w-full h-full bg-white/50 dark:bg-white/10 rounded-xl border border-[#2070A0]/30" />
                          </div>
                        </div>
                      )}

                      {/* Miniatura 5: Densidade Alta Compacto */}
                      {style.id === 'compact-dense' && (
                        <div className="w-full h-full flex flex-col gap-0.5">
                          <div className="w-full h-1.5 bg-[#2070A0] rounded-xs" />
                          <div className="grid grid-cols-3 gap-0.5 h-full">
                            <div className="bg-white/80 dark:bg-white/20 rounded-xs" />
                            <div className="bg-white/80 dark:bg-white/20 rounded-xs" />
                            <div className="bg-white/80 dark:bg-white/20 rounded-xs" />
                          </div>
                        </div>
                      )}

                      {/* Miniatura 6: Industrial Sharp (Reto) */}
                      {style.id === 'industrial-sharp' && (
                        <div className="w-full h-full flex gap-1 border-2 border-[#2070A0]/50 p-0.5">
                          <div className="w-1/4 h-full bg-[#2070A0]" />
                          <div className="flex-1 h-full bg-white/60 dark:bg-white/20" />
                        </div>
                      )}

                      {isSelected && (
                        <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-[#2070A0] text-white flex items-center justify-center shadow-xs">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] leading-tight block">
                          {style.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 leading-tight line-clamp-2">
                        {style.description}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* SEÇÃO 5: PALETAS DE CORES SUGERIDAS (IDENTIDADE) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                  Paletas Sugeridas (Tons Metalúrgicos & Industriais)
                </Label>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                  Clique para ativar uma combinação testada para corte e dobra
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-[#2070A0] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#182332] px-2.5 py-0.5 rounded-md">
                {primaryColor}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRESET_COLOR_PALETTES.map((preset) => {
                const isSelected = primaryColor.toUpperCase() === preset.hex.toUpperCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.hex)}
                    disabled={isApplying}
                    className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-[#2070A0] bg-[#E5EFF6]/60 dark:bg-[#182332] ring-2 ring-[#2070A0]/20 shadow-xs'
                        : 'border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] hover:border-[#2070A0] dark:hover:border-[#2070A0]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-7 w-7 rounded-full shadow-2xs border border-white/60 shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: preset.hex }}
                      >
                        {isSelected && <Check className="h-4 w-4 text-white stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] block truncate">
                          {preset.name}
                        </span>
                        <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] truncate">
                          {preset.description}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-[#5A6D80] dark:text-[#8EABC0] shrink-0">
                      {preset.hex}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* SEÇÃO 6: SELETOR CUSTOMIZADO / HEX */}
          <div className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#0F1722] border border-[#D6E3EE] dark:border-[#203144] space-y-3">
            <div>
              <Label className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                Cor da Identidade Personalizada (Qualquer tom)
              </Label>
              <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                Escolha pelo seletor de cores ou digite o código hexadecimal
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    customHex.startsWith('#') && customHex.length === 7 ? customHex : '#2070A0'
                  }
                  onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                  className="h-10 w-12 rounded-xl border border-[#D6E3EE] dark:border-[#203144] cursor-pointer bg-white dark:bg-[#182332] p-1 shrink-0"
                  title="Seletor de cor"
                />
                <Input
                  type="text"
                  maxLength={7}
                  placeholder="#2070A0"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                  className="h-10 w-28 font-mono text-xs font-bold uppercase rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#182332]"
                />
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleApplyCustomHex}
                disabled={isApplying}
                className="h-10 px-4 rounded-xl border-[#2070A0]/50 text-[#1B5E86] dark:text-[#6DB8E8] hover:bg-[#E5EFF6] dark:hover:bg-[#182332] text-xs font-semibold sm:ml-auto"
              >
                {isApplying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Aplicando...
                  </>
                ) : (
                  'Aplicar Cor Personalizada'
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Rodapé do Modal */}
        <div className="p-4 border-t border-[#E5EFF6] dark:border-[#1E2E40] bg-[#F2F7FA] dark:bg-[#0F1722] flex items-center justify-between">
          <span className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
            Origem ativa:{' '}
            <strong className="text-[#1B5E86] dark:text-[#6DB8E8] capitalize">{colorSource}</strong>
          </span>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold"
          >
            Concluir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
