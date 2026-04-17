import { useEffect, useState, useCallback } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCaixa } from '../context/CaixaContext'
import type { CreateSangriaDTO } from '../utils/types'

const BASE_NAV = [
  { to: '/dashboard', label: 'Dashboard',    icon: '📊' },
  { to: '/sales',     label: 'Vendas',       icon: '🛒' },
  { to: '/stock',     label: 'Estoque',      icon: '📦' },
  { to: '/expenses',  label: 'Gastos',       icon: '💳' },
  { to: '/clients',   label: 'Clientes',     icon: '👥' },
  { to: '/reports',   label: 'Relatórios',   icon: '📈' },
  { to: '/backup',    label: 'Backup',       icon: '💾' },
  { to: '/settings',  label: 'Configurações',icon: '⚙️' },
]

const MESA_NAV     = { to: '/mesas',    label: 'Mesas',    icon: '🍽️' }
const DELIVERY_NAV = { to: '/delivery', label: 'Delivery', icon: '🛵' }

/** @deprecated Use useAuth().userProfile.mesa instead */
export function isPremiumEnabled() {
  return localStorage.getItem('fluxox_premium') === 'true'
}

/** @deprecated Use useAuth().userProfile.delivery instead */
export function isDeliveryEnabled() {
  return localStorage.getItem('fluxox_delivery') === 'true'
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// ─── Modal de Sangria (retirada simples, sem fechar caixa) ────────────────────

function SangriaModal({ onClose }: { onClose: () => void }) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState<string | null>(null)
  const [done,   setDone]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const val = parseFloat(amount.replace(',', '.'))
    if (!isFinite(val) || val <= 0) { setError('Informe um valor válido.'); return }
    setSaving(true)
    setError(null)
    const dto: CreateSangriaDTO = { amount: val, reason: reason.trim() || undefined }
    const res = await window.fluxox.sangria.create(dto)
    setSaving(false)
    if (res.ok) setDone(true)
    else setError(res.error ?? 'Erro ao registrar sangria.')
  }

  const parsedAmount = parseFloat(amount.replace(',', '.'))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Fazer Sangria</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>

        {done ? (
          <div className="p-6 text-center space-y-4">
            <div className="text-4xl">✅</div>
            <p className="text-slate-200 font-medium">Sangria registrada!</p>
            {isFinite(parsedAmount) && (
              <p className="text-slate-400 text-sm">
                Valor retirado: <span className="text-slate-100 font-semibold">{fmt.format(parsedAmount)}</span>
              </p>
            )}
            <button onClick={onClose} className="btn-primary w-full">Fechar</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <p className="text-xs text-slate-400">
              Retirada parcial do caixa. Para encerrar o dia, use "Fechar Caixa".
            </p>
            <div>
              <label className="label">Valor (R$) *</label>
              <input
                className="input text-lg font-semibold"
                placeholder="0,00"
                inputMode="decimal"
                value={amount}
                onChange={e => setAmount(e.target.value.replace(/[^0-9,\.]/g, ''))}
                autoFocus
              />
            </div>
            <div>
              <label className="label">Motivo</label>
              <input
                className="input"
                placeholder="Ex: Pagamento fornecedor, troco..."
                value={reason}
                onChange={e => setReason(e.target.value.slice(0, 200))}
              />
            </div>
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? 'Registrando...' : 'Confirmar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ─── Modal de Fechamento de Caixa ─────────────────────────────────────────────

type DaySummary = {
  total_sales: number
  total_revenue: number
  cmv: number
  operational_expenses: number
  sangrias: number
  net_result: number
}

function FecharCaixaModal({ onClose }: { onClose: () => void }) {
  const { closeCaixa } = useCaixa()
  const [amount,     setAmount]     = useState('')
  const [reason,     setReason]     = useState('')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [done,       setDone]       = useState(false)
  const [daySummary, setDaySummary] = useState<DaySummary | null>(null)

  // Carrega o resumo do dia ao abrir o modal
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    window.fluxox.reports.dailyClosing(today).then(res => {
      if (res.ok && res.data) setDaySummary(res.data)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const val = parseFloat(amount.replace(',', '.'))
    if (!isFinite(val) || val <= 0) { setError('Informe o valor da sangria de fechamento.'); return }
    setSaving(true)
    setError(null)
    try {
      await closeCaixa({ sangria_amount: val, reason: reason.trim() || 'Fechamento do caixa' })
      setDone(true)
    } catch (err) {
      setError(String(err).replace('Error: ', ''))
    } finally {
      setSaving(false)
    }
  }

  const parsedAmount = parseFloat(amount.replace(',', '.'))
  const netColor = (n: number) => n >= 0 ? 'text-green-400' : 'text-red-400'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <div>
            <h2 className="font-semibold text-slate-100">Fechar Caixa</h2>
            <p className="text-xs text-slate-500 mt-0.5">A sangria encerrará o caixa do dia</p>
          </div>
          {!done && (
            <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
          )}
        </div>

        {done ? (
          <div className="p-6 text-center space-y-4">
            <div className="text-4xl">🔒</div>
            <p className="text-slate-100 font-semibold">Caixa fechado com sucesso!</p>
            {isFinite(parsedAmount) && (
              <p className="text-slate-400 text-sm">
                Sangria: <span className="text-slate-100 font-semibold">{fmt.format(parsedAmount)}</span>
              </p>
            )}
            <p className="text-xs text-slate-500">O relatório do dia foi salvo automaticamente.</p>
            <button onClick={onClose} className="btn-primary w-full">Fechar</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Resumo do dia */}
            {daySummary && (
              <div className="bg-slate-900/60 rounded-lg p-3 space-y-1.5 text-xs">
                <p className="text-slate-400 font-medium mb-2">Resumo de hoje</p>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vendas</span>
                  <span className="text-slate-300">{daySummary.total_sales} · {fmt.format(daySummary.total_revenue)}</span>
                </div>
                {daySummary.cmv > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">(−) CMV</span>
                    <span className="text-red-400">− {fmt.format(daySummary.cmv)}</span>
                  </div>
                )}
                {daySummary.operational_expenses > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">(−) Gastos</span>
                    <span className="text-red-400">− {fmt.format(daySummary.operational_expenses)}</span>
                  </div>
                )}
                {daySummary.sangrias > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">(−) Sangrias</span>
                    <span className="text-orange-400">− {fmt.format(daySummary.sangrias)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1.5 border-t border-slate-700 font-semibold">
                  <span className="text-slate-400">Resultado</span>
                  <span className={netColor(daySummary.net_result)}>{fmt.format(daySummary.net_result)}</span>
                </div>
              </div>
            )}
            <p className="text-xs text-slate-400">
              Informe o valor que está sendo retirado para encerrar o dia.
              O relatório diário será salvo automaticamente.
            </p>
            <div>
              <label className="label">Valor da sangria (R$) *</label>
              <input
                className="input text-lg font-semibold"
                placeholder="0,00"
                inputMode="decimal"
                value={amount}
                onChange={e => setAmount(e.target.value.replace(/[^0-9,\.]/g, ''))}
                autoFocus
              />
            </div>
            <div>
              <label className="label">Observações</label>
              <input
                className="input"
                placeholder="Ex: entrega no banco, cofre..."
                value={reason}
                onChange={e => setReason(e.target.value.slice(0, 200))}
              />
            </div>
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
              <button
                type="submit"
                disabled={saving}
                className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium flex-1 transition-colors"
              >
                {saving ? 'Fechando...' : '🔒 Confirmar Fechamento'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────

export default function Sidebar() {
  const { user, userProfile } = useAuth()
  const { caixa } = useCaixa()
  const [showSangria,     setShowSangria]     = useState(false)
  const [showFecharCaixa, setShowFecharCaixa] = useState(false)
  const [quitting,        setQuitting]        = useState(false)
  const [showAddFundo,    setShowAddFundo]    = useState(false)
  const [fundoAmount,     setFundoAmount]     = useState('')
  const [fundoSaving,     setFundoSaving]     = useState(false)
  const [fundoError,      setFundoError]      = useState<string | null>(null)

  const { trialDaysLeft } = useAuth()

  const meta        = (user?.user_metadata || {}) as Record<string, unknown>
  const displayName = (meta.display_name as string | undefined)
    || ((meta.company as { name?: string } | undefined)?.name)
  const initials = (displayName || user?.email || '?')
    .split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()

  const caixaAberto = caixa?.status === 'aberto'

  // Saldo estimado em caixa: fundo + vendas dinheiro - sangrias
  const [cashBalance, setCashBalance] = useState<number | null>(null)

  const refreshBalance = useCallback(async () => {
    if (!caixaAberto || !caixa) { setCashBalance(null); return }
    const today = new Date().toISOString().slice(0, 10)
    const [payRes, sanRes] = await Promise.all([
      window.fluxox.reports.byPayment({ start_date: today, end_date: today }),
      window.fluxox.sangria.totalToday(),
    ])
    const cashSales = payRes.ok
      ? (payRes.data?.find(r => r.payment_method === 'dinheiro')?.revenue ?? 0)
      : 0
    const sangrias = sanRes.ok ? (sanRes.data ?? 0) : 0
    setCashBalance(caixa.opening_amount + cashSales - sangrias)
  }, [caixaAberto, caixa])

  useEffect(() => { refreshBalance() }, [refreshBalance])

  async function handleAddFundo(e: React.FormEvent) {
    e.preventDefault()
    const val = parseFloat(fundoAmount.replace(',', '.'))
    if (!isFinite(val) || val <= 0) { setFundoError('Informe um valor válido.'); return }
    setFundoSaving(true)
    setFundoError(null)
    const res = await window.fluxox.caixa.addFundo(val)
    setFundoSaving(false)
    if (!res.ok) { setFundoError(res.error ?? 'Erro ao adicionar.'); return }
    setShowAddFundo(false)
    setFundoAmount('')
    refreshBalance()
  }

  async function handleQuit() {
    setQuitting(true)
    await window.fluxox.app.quit()
    setQuitting(false)  // usuário cancelou o diálogo
  }

  return (
    <>
      {showSangria     && <SangriaModal     onClose={() => { setShowSangria(false);     refreshBalance() }} />}
      {showFecharCaixa && <FecharCaixaModal onClose={() => { setShowFecharCaixa(false); refreshBalance() }} />}

      <aside className="w-56 shrink-0 bg-slate-800 border-r border-slate-700 flex flex-col">
        {/* Logo + status do caixa */}
        <div className="px-5 py-4 border-b border-slate-700">
          <span className="text-lg font-bold text-indigo-400 tracking-tight">FluxoX</span>
          <p className="text-xs text-slate-500 mt-0.5">Fluxo de Caixa MEI</p>
          <div className="mt-2">
            {caixa === null && (
              <span className="inline-flex items-center gap-1.5 text-xs text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                Sem caixa
              </span>
            )}
            {caixaAberto && (
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs text-green-400 bg-green-400/10 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span>
                  Caixa aberto
                </span>
                {cashBalance !== null && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <span>Em caixa:</span>
                      <span className={`font-semibold ${cashBalance >= 0 ? 'text-green-300' : 'text-red-400'}`}>
                        {fmt.format(cashBalance)}
                      </span>
                      <button
                        onClick={() => { setShowAddFundo(v => !v); setFundoError(null); setFundoAmount('') }}
                        title="Adicionar dinheiro ao caixa"
                        className="w-4 h-4 rounded-full bg-slate-600 hover:bg-indigo-500 text-slate-200 hover:text-white flex items-center justify-center leading-none transition-colors text-[10px] font-bold shrink-0"
                      >
                        +
                      </button>
                    </div>
                    {showAddFundo && (
                      <form onSubmit={handleAddFundo} className="bg-slate-900/80 border border-slate-600 rounded-lg p-2.5 space-y-2">
                        <p className="text-[11px] text-slate-400">Adicionar ao fundo de caixa</p>
                        <input
                          className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                          placeholder="0,00"
                          inputMode="decimal"
                          value={fundoAmount}
                          onChange={e => setFundoAmount(e.target.value.replace(/[^0-9,.]/g, ''))}
                          autoFocus
                        />
                        {fundoError && <p className="text-red-400 text-[10px]">{fundoError}</p>}
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowAddFundo(false)}
                            className="flex-1 text-[11px] text-slate-400 hover:text-slate-200 py-1 rounded transition-colors"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={fundoSaving}
                            className="flex-1 text-[11px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-1 rounded transition-colors font-medium"
                          >
                            {fundoSaving ? '...' : 'Confirmar'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
            {caixa?.status === 'fechado' && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 bg-slate-700 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                Caixa fechado
              </span>
            )}
          </div>
        </div>

        {/* Banner trial */}
        {trialDaysLeft >= 0 && (
          <div className={`mx-3 my-2 rounded-lg px-3 py-2 text-xs ${
            trialDaysLeft <= 3
              ? 'bg-red-500/15 border border-red-600/40 text-red-400'
              : 'bg-amber-500/10 border border-amber-600/30 text-amber-400'
          }`}>
            {trialDaysLeft === 0
              ? '⏰ Trial expirado'
              : `⏳ ${trialDaysLeft} dia${trialDaysLeft === 1 ? '' : 's'} de teste restante${trialDaysLeft === 1 ? '' : 's'}`
            }
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {[...BASE_NAV, ...(userProfile?.mesa ? [MESA_NAV] : []), ...(userProfile?.delivery ? [DELIVERY_NAV] : [])].map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
                }`
              }
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}

          {/* Ações de caixa — só quando aberto */}
          {caixaAberto && (
            <div className="pt-2 mt-2 border-t border-slate-700/60 space-y-1">
              <button
                onClick={() => setShowSangria(true)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-amber-400 hover:bg-amber-500/10 hover:text-amber-300"
              >
                <span className="text-base leading-none">💸</span>
                Fazer Sangria
              </button>
              <button
                onClick={() => setShowFecharCaixa(true)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-red-400 hover:bg-red-500/10 hover:text-red-300"
              >
                <span className="text-base leading-none">🔒</span>
                Fechar Caixa
              </button>
            </div>
          )}
        </nav>

        {/* Rodapé */}
        <div className="px-3 pb-3 pt-3 border-t border-slate-700 space-y-1">
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white font-medium'
                  : 'text-slate-400 hover:bg-slate-700 hover:text-slate-100'
              }`
            }
          >
            <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
              {initials}
            </div>
            <span className="truncate">{displayName || user?.email?.split('@')[0] || 'Perfil'}</span>
          </NavLink>

          <button
            onClick={handleQuit}
            disabled={quitting}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-slate-500 hover:bg-red-500/10 hover:text-red-400"
          >
            <span className="text-base leading-none">🚪</span>
            {quitting ? 'Saindo...' : 'Sair do aplicativo'}
          </button>

          <p className="text-xs text-slate-600 px-3">v1.0.0</p>
        </div>
      </aside>
    </>
  )
}
