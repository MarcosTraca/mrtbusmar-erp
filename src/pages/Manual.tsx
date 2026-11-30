import { useState, useMemo, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { BookOpen, Search } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin, resolveUserPermissions } from '@/services/menuPermissions'
import type { ResolvedPermissions } from '@/services/menuPermissions'
import {
  MANUAL_SECTIONS,
  MANUAL_DEPARTMENT_LABELS,
  type ManualSection,
  type ManualDepartment,
} from '@/manual/manualSections'

const DEPARTMENT_ICONS: Record<ManualDepartment, typeof BookOpen> = {
  GERAL: BookOpen,
  COMERCIAL: BookOpen,
  PRODUÇÃO: BookOpen,
  FINANCEIRO: BookOpen,
  ADMINISTRATIVO: BookOpen,
  SISTEMA: BookOpen,
}

interface ManualEntry {
  section: ManualSection
}

function matchesQuery(section: ManualSection, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const haystack = [
    section.title,
    section.intro,
    section.purpose,
    section.steps.join(' '),
    section.tips.join(' '),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

export default function Manual() {
  const { user } = useAuth()
  const [perms, setPerms] = useState<ResolvedPermissions | null>(null)
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    resolveUserPermissions(user)
      .then((p) => {
        if (active) setPerms(p)
      })
      .catch(() => {
        if (active) setPerms({} as ResolvedPermissions)
      })
    return () => {
      active = false
    }
  }, [user])

  // Controle de acesso: mesma matriz de permissões do sistema (department_permissions).
  // ADMIN (bypass) enxerga tudo; demais usuários veem a seção se tiverem can_view
  // em algum dos módulos ligados à seção.
  const allowedSections: ManualSection[] = useMemo(() => {
    if (!perms) return []
    const admin = isUserAdmin(user) || perms.isAdmin === true
    return MANUAL_SECTIONS.filter((section) => {
      if (admin) return true
      if (section.moduleKeys.some((k) => perms.modules[k]?.can_view)) return true
      if (section.department === 'GERAL') return true
      return false
    })
  }, [user, perms])

  const visibleSections = useMemo(
    () => allowedSections.filter((s) => matchesQuery(s, query)),
    [allowedSections, query],
  )

  useEffect(() => {
    if (visibleSections.length === 0) {
      setActiveId(null)
      return
    }
    if (!visibleSections.some((s) => s.id === activeId)) {
      setActiveId(visibleSections[0].id)
    }
  }, [visibleSections, activeId])

  const activeSection = visibleSections.find((s) => s.id === activeId) ?? null

  return (
    <div className="min-h-dvh bg-[#F2F7FA] p-4 dark:bg-[#0D141B] md:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2070A0] text-white">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-[#22301E] dark:text-[#E8EEF4]">
              MANUAL DO SISTEMA
            </h1>
            <p className="text-sm text-muted-foreground">
              Guia de uso por área — o conteúdo abaixo respeita suas permissões de acesso.
            </p>
          </div>
        </header>

        <div className="relative mb-4">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Buscar no manual (ex.: OS, propostas, ponto)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar no manual"
            className="pl-9"
          />
        </div>

        <div className="flex flex-col gap-4 md:flex-row">
          <aside className="w-full md:w-72 md:shrink-0">
            <ScrollArea className="h-64 rounded-lg border bg-white dark:bg-[#111A24] md:h-[70vh]">
              <nav aria-label="Índice do manual" className="p-2">
                {visibleSections.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    {perms
                      ? query
                        ? 'Nenhuma seção encontrada para a busca.'
                        : 'Nenhuma seção disponível para o seu perfil de acesso.'
                      : 'Carregando permissões...'}
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {visibleSections.map((section) => {
                      const Icon = DEPARTMENT_ICONS[section.department] ?? BookOpen
                      const isActive = section.id === activeId
                      return (
                        <li key={section.id}>
                          <button
                            type="button"
                            onClick={() => setActiveId(section.id)}
                            aria-current={isActive ? 'true' : undefined}
                            className={`flex w-full items-start gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                              isActive
                                ? 'bg-[#2070A0] text-white'
                                : 'text-[#22301E] dark:text-[#C7D3DE] hover:bg-[#E3EEF6] dark:hover:bg-[#1B2838]'
                            }`}
                          >
                            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 flex-1">{section.title}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </nav>
            </ScrollArea>
          </aside>

          <section className="min-w-0 flex-1" aria-live="polite">
            {activeSection ? (
              <article className="rounded-lg border bg-white p-5 dark:bg-[#111A24] md:p-6">
                <Badge variant="outline" className="mb-3 flex w-fit items-center gap-1.5">
                  {MANUAL_DEPARTMENT_LABELS[activeSection.department]}
                </Badge>
                <h2 className="mb-1 text-lg font-bold text-[#22301E] dark:text-[#E8EEF4]">
                  {activeSection.title}
                </h2>
                <p className="mb-3 text-sm font-medium text-[#2070A0] dark:text-[#7FC0E0]">
                  {activeSection.purpose}
                </p>
                <p className="mb-4 text-sm leading-relaxed text-[#22301E] dark:text-[#C7D3DE]">
                  {activeSection.intro}
                </p>

                <h3 className="mb-2 text-sm font-semibold text-[#22301E] dark:text-[#E8EEF4]">
                  Como usar, passo a passo
                </h3>
                <ol className="mb-4 list-decimal space-y-1.5 pl-5">
                  {activeSection.steps.map((step, i) => (
                    <li
                      key={i}
                      className="text-sm leading-relaxed text-[#22301E] dark:text-[#C7D3DE]"
                    >
                      {step}
                    </li>
                  ))}
                </ol>

                {activeSection.tips.length > 0 && (
                  <div className="rounded-md border border-[#BFD9F5] bg-[#EFF5FC] p-3 dark:border-[#245D9E] dark:bg-[#12283A]">
                    <h3 className="mb-1 text-sm font-semibold text-[#245D9E] dark:text-[#7FC0E0]">
                      Dicas
                    </h3>
                    <ul className="list-disc space-y-1 pl-5">
                      {activeSection.tips.map((tip, i) => (
                        <li key={i} className="text-sm text-[#22301E] dark:text-[#C7D3DE]">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ) : (
              <div className="rounded-lg border bg-white p-8 text-center dark:bg-[#111A24]">
                <p className="text-sm text-muted-foreground">
                  {perms
                    ? 'Nenhuma seção do manual disponível para o seu perfil de acesso.'
                    : 'Carregando permissões de acesso...'}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
