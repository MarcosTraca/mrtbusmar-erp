/**
 * PERMISSÕES DE ENVIO POR USUÁRIO — seção do CONFIG. AGENTE (/config-agentes).
 * Um liga/desliga por item do hub ENVIOS (SEND_ITEMS) para cada usuário com e-mail.
 * Sem registro em send_permissions = LIBERADO. Gravação imediata em send_permissions.
 * Acesso: a própria tela já está restrita a Comercial, Financeiro, Gerência e Administrador.
 */
import { useEffect, useState } from 'react'
import { Loader2, Send } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import { SEND_ITEMS, saveSendPermission, type SendItemKey } from '@/services/sendPermissions'

interface SellerRow {
  id: string
  name: string
  email: string
  role: string
  dept: string
}

export function SendPermissionsAdminSection() {
  const { toast } = useToast()
  const [sellers, setSellers] = useState<SellerRow[]>([])
  // chave: `${email}|${item}` → allowed (ausente = liberado)
  const [perms, setPerms] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      pb.collection('sellers').getFullList({
        sort: 'name',
        expand: 'department',
        requestKey: null,
      }),
      pb.collection('send_permissions').getFullList({ requestKey: null }),
    ])
      .then(([sellerRows, permRows]) => {
        if (!active) return
        const lista: SellerRow[] = sellerRows
          .map((r: any) => ({
            id: String(r.id),
            name: String(r.name || ''),
            email: String(r.email || '')
              .trim()
              .toLowerCase(),
            role: String(r.role || ''),
            dept: String(r.expand?.department?.name || ''),
          }))
          .filter((s) => s.email !== '')
        const map: Record<string, boolean> = {}
        permRows.forEach((r: any) => {
          const email = String(r.user_email || '')
            .trim()
            .toLowerCase()
          map[`${email}|${r.item}`] = Boolean(r.allowed)
        })
        setSellers(lista)
        setPerms(map)
      })
      .catch(() => {
        if (active) toast({ title: 'ERRO AO CARREGAR PERMISSÕES DE ENVIO', variant: 'destructive' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [toast])

  const toggle = async (email: string, item: SendItemKey, allowed: boolean) => {
    const key = `${email}|${item}`
    setSavingKey(key)
    try {
      await saveSendPermission(email, item, allowed)
      setPerms((prev) => ({ ...prev, [key]: allowed }))
    } catch {
      toast({ title: 'ERRO AO SALVAR PERMISSÃO', variant: 'destructive' })
    } finally {
      setSavingKey(null)
    }
  }

  return (
    <div className="rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-[#E3EEF7] dark:bg-[#1B2A3A] text-[#2070A0] dark:text-[#6DB8E8]">
          <Send className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            PERMISSÕES DE ENVIO POR USUÁRIO
          </span>
          <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
            DESLIGUE O ITEM PARA BLOQUEAR O CARD EM ENVIOS E O BOTÃO ENVIAR CORRESPONDENTE. SEM
            REGISTRO, O ITEM ESTÁ LIBERADO.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#5A6D80] uppercase">
          <Loader2 className="h-4 w-4 animate-spin" /> CARREGANDO USUÁRIOS...
        </div>
      ) : sellers.length === 0 ? (
        <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
          NENHUM USUÁRIO COM E-MAIL CADASTRADO.
        </p>
      ) : (
        <div className="space-y-3">
          {sellers.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-[#D6E3EE] dark:border-[#203144] p-4 bg-[#F8FBFD] dark:bg-[#0D141D] space-y-3"
            >
              <div className="min-w-0">
                <span className="block text-xs font-bold text-[#1B2A38] dark:text-white uppercase truncate">
                  {s.name || s.email}
                </span>
                <span className="block text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase truncate">
                  {[s.dept, s.role].filter(Boolean).join(' — ') || s.email}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SEND_ITEMS.map((item) => {
                  const key = `${s.email}|${item.key}`
                  const allowed = perms[key] !== false
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold text-[#1B2A38] dark:text-white uppercase truncate">
                          {item.label}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            allowed ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {allowed ? 'LIBERADO' : 'BLOQUEADO'}
                        </span>
                      </div>
                      <Switch
                        checked={allowed}
                        disabled={savingKey === key}
                        onCheckedChange={(v) => toggle(s.email, item.key, v)}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
