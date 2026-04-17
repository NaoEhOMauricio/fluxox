import { useEffect, useState } from 'react'
import type {
  PeriodRow, ProductReportRow, PaymentReportRow, ReportParams,
  DailyClosing, SavedDailyClosing, StockCMV, ActivityEvent,
} from '../utils/types'

const fmt    = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtPct = (n: number) => n.toFixed(1) + '%'
const fmtCsv = (v: unknown) => {
  const s = String(v ?? '')
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
}
function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  return [headers.map(fmtCsv).join(','), ...rows.map(r => headers.map(h => fmtCsv(r[h])).join(','))].join('\r\n')
}
async function exportCsv(filename: string, rows: Record<string, unknown>[]) {
  await window.fluxox.export.csv(filename, toCsv(rows))
}

const PAYMENT_LABELS: Record<string, string> = {
  dinheiro:       'Dinheiro',
  pix:            'Pix',
  cartao_credito: 'Cartão Crédito',
  cartao_debito:  'Cartão Débito',
}

const PAYMENT_ICONS: Record<string, string> = {
  dinheiro:       '💵',
  pix:            '📱',
  cartao_credito: '💳',
  cartao_debito:  '💳',
}

const EXPENSE_LABELS: Record<string, string> = {
  gas:          '🔥 Gás',
  energia:      '⚡ Energia',
  mercado:      '🛒 Mercado',
  embalagens:   '📦 Embalagens',
  transporte:   '🚚 Transporte',
  aluguel:      '🏠 Aluguel',
  marketing:    '📣 Marketing',
  equipamentos: '🔧 Equipamentos',
  outros:       '💼 Outros',
}

function todayStr() { return new Date().toISOString().slice(0, 10) }
function firstOfMonth() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10)
}

function netAccent(n: number) { return n >= 0 ? 'text-green-400' : 'text-red-400' }
function cmvColor(pct: number) {
  if (pct === 0)  return 'text-slate-400'
  if (pct < 30)   return 'text-green-400'
  if (pct < 35)   return 'text-emerald-400'
  if (pct < 40)   return 'text-yellow-400'
  return 'text-red-400'
}

// ─── Tab: Período ─────────────────────────────────────────────────────────────

function PeriodoTab() {
  const [startDate, setStartDate]     = useState(firstOfMonth())
  const [endDate,   setEndDate]       = useState(todayStr())
  const [period,    setPeriod]        = useState<PeriodRow[]>([])
  const [products,  setProducts]      = useState<ProductReportRow[]>([])
  const [payments,  setPayments]      = useState<PaymentReportRow[]>([])
  const [cmv,       setCmv]           = useState<StockCMV | null>(null)
  const [totalExp,  setTotalExp]      = useState(0)
  const [totalSang, setTotalSang]     = useState(0)
  const [loading,   setLoading]       = useState(false)

  async function load() {
    setLoading(true)
    const params: ReportParams = { start_date: startDate, end_date: endDate }
    const [pRes, prRes, pmRes, cmvRes, expRes, sangRes] = await Promise.all([
      window.fluxox.reports.byPeriod(params),
      window.fluxox.reports.topProducts({ ...params, limit: 10 }),
      window.fluxox.reports.byPayment(params),
      window.fluxox.stock.cmv(startDate, endDate),
      window.fluxox.expenses.totalPeriod(startDate, endDate),
      window.fluxox.sangria.totalByPeriod(startDate, endDate),
    ])
    if (pRes.ok   && pRes.data)              setPeriod(pRes.data)
    if (prRes.ok  && prRes.data)             setProducts(prRes.data)
    if (pmRes.ok  && pmRes.data)             setPayments(pmRes.data)
    if (cmvRes.ok && cmvRes.data)            setCmv(cmvRes.data)
    if (expRes.ok && expRes.data !== undefined)  setTotalExp(expRes.data)
    if (sangRes.ok && sangRes.data !== undefined) setTotalSang(sangRes.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const totalRevenue = period.reduce((s, r) => s + r.revenue, 0)
  const totalSales   = period.reduce((s, r) => s + r.count, 0)
  const cmvValue     = cmv?.cmv ?? 0
  const cmvPct       = cmv?.cmv_pct ?? 0
  const netResult    = totalRevenue - cmvValue - totalExp - totalSang

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">De</label>
          <input type="date" className="input w-40" value={startDate} onChange={e => setStartDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Até</label>
          <input type="date" className="input w-40" value={endDate} onChange={e => setEndDate(e.target.value)} />
        </div>
        <button onClick={load} disabled={loading} className="btn-primary">
          {loading ? 'Carregando...' : 'Filtrar'}
        </button>
        {period.length > 0 && (
          <button
            onClick={() => exportCsv(`relatorio-${startDate}_${endDate}.csv`,
              period.map(r => ({ Data: r.date, Vendas: r.count, Receita: r.revenue }))
            )}
            className="btn-ghost px-3 text-sm"
            title="Exportar CSV"
          >📥 CSV</button>
        )}
      </div>

      {/* Cards de topo */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <p className="text-xs text-slate-400 mb-1">Total de vendas</p>
          <p className="text-2xl font-bold text-slate-100">{totalSales}</p>
        </div>
        <div className="card">
          <p className="text-xs text-slate-400 mb-1">Receita total</p>
          <p className="text-2xl font-bold text-slate-100">{fmt.format(totalRevenue)}</p>
        </div>
      </div>

      {/* DRE — Resultado do período */}
      <div className="card space-y-2">
        <h2 className="text-sm font-semibold text-slate-300 mb-3">Resultado do período</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">💰 Receita bruta</span>
            <span className="text-green-400 font-medium">{fmt.format(totalRevenue)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">
              🏭 (−) CMV
              {cmvPct > 0 && (
                <span className={`ml-1 text-xs ${cmvColor(cmvPct)}`}>({fmtPct(cmvPct)})</span>
              )}
            </span>
            <span className="text-red-400 font-medium">− {fmt.format(cmvValue)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">💳 (−) Gastos operacionais</span>
            <span className="text-red-400 font-medium">− {fmt.format(totalExp)}</span>
          </div>
          {totalSang > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-slate-400">💸 (−) Sangrias</span>
              <span className="text-orange-400 font-medium">− {fmt.format(totalSang)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-2 border-t border-slate-700">
            <span className="font-semibold text-slate-200">= Resultado líquido</span>
            <span className={`font-bold text-lg ${netAccent(netResult)}`}>{fmt.format(netResult)}</span>
          </div>
        </div>
      </div>

      {/* Vendas por dia */}
      {period.length > 0 && (
        <div className="card space-y-2">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Vendas por dia</h2>
          {period.map(row => (
            <div key={row.date} className="flex justify-between items-center text-sm">
              <span className="text-slate-400">{new Date(row.date + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
              <div className="flex gap-4">
                <span className="text-slate-500">{row.count} {row.count === 1 ? 'venda' : 'vendas'}</span>
                <span className="font-medium text-slate-100 w-28 text-right">{fmt.format(row.revenue)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Por forma de pagamento */}
      {payments.length > 0 && (
        <div className="card space-y-2">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Por forma de pagamento</h2>
          {payments.map(row => (
            <div key={row.payment_method} className="flex justify-between items-center text-sm">
              <span className="text-slate-400">
                {PAYMENT_ICONS[row.payment_method] ?? ''} {PAYMENT_LABELS[row.payment_method] ?? row.payment_method}
              </span>
              <div className="flex gap-4">
                <span className="text-slate-500">{row.count} {row.count === 1 ? 'venda' : 'vendas'}</span>
                <span className="font-medium text-slate-100 w-28 text-right">{fmt.format(row.revenue)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Top produtos */}
      {products.length > 0 && (
        <div className="card space-y-2">
          <h2 className="text-sm font-semibold text-slate-300 mb-3">Top produtos</h2>
          {products.map((row, i) => (
            <div key={row.product_name} className="flex items-center gap-3 text-sm">
              <span className="text-slate-600 w-5 text-right">{i + 1}.</span>
              <span className="flex-1 text-slate-300">{row.product_name}</span>
              <span className="text-slate-500">{row.qty_sold}x</span>
              <span className="font-medium text-slate-100 w-28 text-right">{fmt.format(row.revenue)}</span>
            </div>
          ))}
        </div>
      )}

      {!loading && period.length === 0 && (
        <div className="card text-center py-12 text-slate-500">
          Nenhum dado no período selecionado.
        </div>
      )}
    </div>
  )
}

// ─── Tab: Fechamento do Dia ───────────────────────────────────────────────────

function FechamentoTab() {
  const [date,      setDate]      = useState(todayStr())
  const [closing,   setClosing]   = useState<DailyClosing | null>(null)
  const [notes,     setNotes]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [saving,    setSaving]    = useState(false)
  const [saved,     setSaved]     = useState(false)
  const [savedList, setSavedList] = useState<SavedDailyClosing[]>([])
  const [error,     setError]     = useState<string | null>(null)

  async function loadHistory() {
    const res = await window.fluxox.reports.listClosings()
    if (res.ok && res.data) setSavedList(res.data)
  }

  useEffect(() => { loadHistory() }, [])

  async function generate() {
    setLoading(true)
    setError(null)
    setSaved(false)
    setClosing(null)
    const res = await window.fluxox.reports.dailyClosing(date)
    setLoading(false)
    if (res.ok && res.data) {
      setClosing(res.data)
      setNotes(res.data.notes ?? '')
    } else {
      setError(res.error ?? 'Erro ao gerar fechamento.')
    }
  }

  async function save() {
    if (!closing) return
    setSaving(true)
    setError(null)
    const res = await window.fluxox.reports.saveClosing({ ...closing, notes: notes.trim() || undefined })
    setSaving(false)
    if (res.ok) {
      setSaved(true)
      loadHistory()
    } else {
      setError(res.error ?? 'Erro ao salvar.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Seleção de data */}
      <div className="flex items-end gap-3">
        <div>
          <label className="label">Data do fechamento</label>
          <input
            type="date"
            className="input w-44"
            value={date}
            max={todayStr()}
            onChange={e => { setDate(e.target.value); setClosing(null); setSaved(false) }}
          />
        </div>
        <button onClick={generate} disabled={loading} className="btn-primary">
          {loading ? 'Gerando...' : '📊 Gerar Fechamento'}
        </button>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {/* Relatório gerado */}
      {closing && (
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-slate-100 capitalize">
            {new Date(closing.date + 'T12:00:00').toLocaleDateString('pt-BR', {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            })}
          </h2>

          {/* Resumo de vendas */}
          <div className="card">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Vendas</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xl font-bold text-slate-100">{closing.total_sales}</p>
                <p className="text-xs text-slate-500 mt-0.5">vendas</p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-100">{fmt.format(closing.total_revenue)}</p>
                <p className="text-xs text-slate-500 mt-0.5">receita</p>
              </div>
              <div>
                <p className="text-xl font-bold text-slate-100">
                  {closing.total_sales > 0
                    ? fmt.format(closing.total_revenue / closing.total_sales)
                    : '—'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">ticket médio</p>
              </div>
            </div>
            {closing.top_product && (
              <p className="text-xs text-slate-500 text-center mt-3">
                Destaque do dia: <span className="text-slate-300">{closing.top_product}</span>
              </p>
            )}
          </div>

          {/* Formas de pagamento */}
          {Object.entries(closing.revenue_by_payment).some(([, v]) => v > 0) && (
            <div className="card space-y-2">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Formas de pagamento</h3>
              {Object.entries(closing.revenue_by_payment)
                .filter(([, v]) => v > 0)
                .map(([method, value]) => (
                  <div key={method} className="flex justify-between items-center text-sm">
                    <span className="text-slate-400">
                      {PAYMENT_ICONS[method] ?? ''} {PAYMENT_LABELS[method] ?? method}
                    </span>
                    <div className="flex items-center gap-3">
                      {closing.total_revenue > 0 && (
                        <span className="text-slate-600 text-xs">
                          {fmtPct((value / closing.total_revenue) * 100)}
                        </span>
                      )}
                      <span className="font-medium text-slate-100 w-28 text-right">{fmt.format(value)}</span>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* DRE do dia */}
          <div className="card space-y-2">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Resultado financeiro</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">💰 Receita bruta</span>
                <span className="text-green-400 font-medium">{fmt.format(closing.total_revenue)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">
                  🏭 (−) CMV
                  {closing.cmv_pct > 0 && (
                    <span className={`ml-1 text-xs ${cmvColor(closing.cmv_pct)}`}>
                      ({fmtPct(closing.cmv_pct)})
                    </span>
                  )}
                </span>
                <span className="text-red-400 font-medium">− {fmt.format(closing.cmv)}</span>
              </div>
              {closing.operational_expenses > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">💳 (−) Gastos operacionais</span>
                  <span className="text-red-400 font-medium">− {fmt.format(closing.operational_expenses)}</span>
                </div>
              )}
              {closing.sangrias > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">💸 (−) Sangrias</span>
                  <span className="text-orange-400 font-medium">− {fmt.format(closing.sangrias)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-700">
                <span className="font-semibold text-slate-200">= Resultado líquido</span>
                <span className={`font-bold text-xl ${netAccent(closing.net_result)}`}>
                  {fmt.format(closing.net_result)}
                </span>
              </div>
            </div>
          </div>

          {/* Gastos por categoria (se houver) */}
          {closing.expenses_by_category.some(r => r.total > 0) && (
            <div className="card space-y-2">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Gastos por categoria</h3>
              {closing.expenses_by_category
                .filter(r => r.total > 0)
                .map(row => (
                  <div key={row.category} className="flex justify-between items-center text-sm">
                    <span className="text-slate-400">{EXPENSE_LABELS[row.category] ?? row.category}</span>
                    <span className="font-medium text-red-400">− {fmt.format(row.total)}</span>
                  </div>
                ))}
            </div>
          )}

          {/* Salvar + Exportar */}
          <div className="card space-y-3">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Salvar fechamento</h3>
            <div>
              <label className="label">Observações (opcional)</label>
              <input
                className="input"
                placeholder="Ex: dia movimentado, promoção especial..."
                value={notes}
                onChange={e => setNotes(e.target.value.slice(0, 500))}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={save}
                disabled={saving || saved}
                className={`flex-1 py-2 rounded-lg font-medium text-sm transition-colors ${
                  saved
                    ? 'bg-green-600/20 text-green-400 border border-green-700 cursor-default'
                    : 'btn-primary'
                }`}
              >
                {saving ? 'Salvando...' : saved ? '✅ Salvo!' : '💾 Salvar'}
              </button>
              <button
                onClick={() => {
                  const rows: Record<string, unknown>[] = [
                    { Campo: 'Data',                Valor: closing.date },
                    { Campo: 'Vendas',              Valor: closing.total_sales },
                    { Campo: 'Receita',             Valor: closing.total_revenue },
                    { Campo: 'CMV',                 Valor: closing.cmv },
                    { Campo: 'CMV %',               Valor: fmtPct(closing.cmv_pct) },
                    { Campo: 'Gastos operacionais', Valor: closing.operational_expenses },
                    { Campo: 'Sangrias',            Valor: closing.sangrias },
                    { Campo: 'Resultado líquido',   Valor: closing.net_result },
                    ...Object.entries(closing.revenue_by_payment)
                      .filter(([, v]) => v > 0)
                      .map(([m, v]) => ({ Campo: `Pagamento - ${PAYMENT_LABELS[m] ?? m}`, Valor: v })),
                  ]
                  exportCsv(`fechamento-${closing.date}.csv`, rows)
                }}
                className="btn-ghost px-4 text-sm"
                title="Exportar CSV"
              >
                📥 CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Histórico de fechamentos salvos */}
      {savedList.length > 0 && (
        <div className="card space-y-3">
          <h2 className="text-sm font-semibold text-slate-300">Fechamentos salvos</h2>
          <div className="space-y-1">
            {savedList.map(c => (
              <div
                key={c.id}
                className="flex items-center gap-3 text-sm py-2.5 border-b border-slate-700/60 last:border-0"
              >
                <div className="flex-1 min-w-0">
                  <span className="text-slate-300 font-medium">
                    {new Date(c.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </span>
                  {c.notes && (
                    <span className="text-slate-500 ml-2 text-xs truncate">— {c.notes}</span>
                  )}
                </div>
                <span className="text-slate-500 text-xs shrink-0">{c.total_sales} vendas</span>
                <span className="text-slate-400 shrink-0 w-24 text-right">{fmt.format(c.total_revenue)}</span>
                <span className={`font-semibold w-28 text-right shrink-0 ${netAccent(c.net_result)}`}>
                  {fmt.format(c.net_result)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Tab: Diário ──────────────────────────────────────────────────────────────

const EVENT_CONFIG: Record<string, { icon: string; label: string; color: string }> = {
  caixa_open:         { icon: '🟢', label: 'Abertura de caixa',      color: 'text-green-400'  },
  caixa_close:        { icon: '🔒', label: 'Fechamento de caixa',     color: 'text-slate-400'  },
  caixa_reopen:       { icon: '🔓', label: 'Caixa reaberto',          color: 'text-amber-400'  },
  fundo_added:        { icon: '💵', label: 'Dinheiro adicionado',     color: 'text-green-300'  },
  sale_created:       { icon: '🛒', label: 'Venda',                   color: 'text-indigo-300' },
  sale_deleted:       { icon: '🗑️', label: 'Venda excluída',          color: 'text-red-500'    },
  expense_created:    { icon: '💳', label: 'Gasto',                   color: 'text-red-400'    },
  expense_deleted:    { icon: '🗑️', label: 'Gasto excluído',          color: 'text-slate-500'  },
  sangria:            { icon: '💸', label: 'Sangria',                  color: 'text-orange-400' },
  stock_in:           { icon: '📦', label: 'Entrada de estoque',      color: 'text-cyan-400'   },
  stock_out:          { icon: '📤', label: 'Saída de estoque',        color: 'text-slate-400'  },
  stock_sale:         { icon: '📤', label: 'Baixa por venda',         color: 'text-slate-500'  },
  stock_adjust:       { icon: '⚖️', label: 'Ajuste de estoque',       color: 'text-yellow-400' },
  stock_loss:         { icon: '🗑️', label: 'Perda de estoque',        color: 'text-red-400'    },
  stock_item_deleted: { icon: '🗑️', label: 'Item excluído do estoque', color: 'text-red-500'   },
  stock_depleted:     { icon: '📭', label: 'Estoque zerado',           color: 'text-slate-400'  },
  client_created:     { icon: '👤', label: 'Cliente adicionado',      color: 'text-violet-300' },
  client_deleted:     { icon: '🗑️', label: 'Cliente excluído',        color: 'text-slate-500'  },
}

const MOVEMENT_LABELS: Record<string, string> = {
  entrada: 'Entrada',
  saida:   'Saída',
  ajuste:  'Ajuste',
  perda:   'Perda',
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function EventCard({ ev }: { ev: ActivityEvent }) {
  const cfg     = EVENT_CONFIG[ev.type] ?? { icon: '•', label: ev.type, color: 'text-slate-400' }
  const meta    = ev.meta ?? {}
  const hasAmt  = ev.amount !== undefined && ev.amount !== 0

  return (
    <div className="flex gap-3 py-3 border-b border-slate-700/50 last:border-0">
      {/* Time + icon */}
      <div className="flex flex-col items-center gap-1 shrink-0 w-14">
        <span className="text-xs text-slate-500 tabular-nums">{fmtTime(ev.time)}</span>
        <span className="text-lg leading-none">{cfg.icon}</span>
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className={`text-xs font-medium ${cfg.color}`}>{cfg.label}</span>
            <p className="text-sm text-slate-200 truncate mt-0.5">{ev.title}</p>
          </div>
          {hasAmt && (
            <span className={`text-sm font-semibold shrink-0 tabular-nums ${
              ev.amount! >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {ev.amount! >= 0 ? '+' : ''}{fmt.format(ev.amount!)}
            </span>
          )}
        </div>

        {/* Meta details */}
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
          {ev.type === 'sale_created' && meta.payment_method && (
            <span>{PAYMENT_ICONS[meta.payment_method as string] ?? ''} {PAYMENT_LABELS[meta.payment_method as string] ?? String(meta.payment_method)}</span>
          )}
          {ev.type === 'sale_created' && meta.client_id && (
            <span>👥 cliente vinculado</span>
          )}
          {ev.type === 'caixa_open' && ev.amount != null && ev.amount > 0 && (
            <span>Fundo inicial: {fmt.format(ev.amount)}</span>
          )}
          {ev.type === 'fundo_added' && ev.amount != null && (
            <span>+ {fmt.format(ev.amount)} no fundo</span>
          )}
          {(['stock_in','stock_out','stock_sale','stock_adjust','stock_loss'] as string[]).includes(ev.type) && meta.quantity != null && (
            <span>{String(meta.quantity)} {String(meta.unit ?? '')} · {String(meta.item_name ?? ev.title)}</span>
          )}
          {ev.type === 'expense_created' && meta.category && (
            <span>{EXPENSE_LABELS[String(meta.category)] ?? String(meta.category)}</span>
          )}
          {meta.notes && <span className="italic">{String(meta.notes)}</span>}
          {ev.type === 'client_created' && meta.phone && (
            <span>📞 {String(meta.phone)}</span>
          )}
        </div>
      </div>
    </div>
  )
}

function DiarioTab() {
  const [date,         setDate]         = useState(todayStr())
  const [events,       setEvents]       = useState<ActivityEvent[]>([])
  const [caixaInfo,    setCaixaInfo]    = useState<{ status: 'aberto' | 'fechado'; closed_at: string | null } | null>(null)
  const [loading,      setLoading]      = useState(false)

  async function load(d: string) {
    setLoading(true)
    const [feedRes, caixaRes] = await Promise.all([
      window.fluxox.reports.activityFeed(d),
      window.fluxox.caixa.byDate(d),
    ])
    if (feedRes.ok && feedRes.data) setEvents(feedRes.data)
    else setEvents([])
    // Status real do caixa vem da tabela caixas, não do activity_log
    setCaixaInfo(caixaRes.ok && caixaRes.data
      ? { status: caixaRes.data.status, closed_at: caixaRes.data.closed_at ?? null }
      : null)
    setLoading(false)
  }

  useEffect(() => { load(date) }, [date])

  // Totais do dia
  const totalVendas   = events.filter(e => ['sale_created','sale_deleted'].includes(e.type)).reduce((s, e) => s + (e.amount ?? 0), 0)
  const totalSaidas   = events.filter(e => ['expense_created','expense_deleted','sangria'].includes(e.type)).reduce((s, e) => s + (e.amount ?? 0), 0)
  const totalEntradas = events.filter(e => e.type === 'stock_in').reduce((s, e) => s + Math.abs(e.amount ?? 0), 0)
  const saldo         = totalVendas + totalSaidas  // saidas já são negativas

  const hasCaixaOpen  = caixaInfo !== null
  const hasCaixaClose = caixaInfo?.status === 'fechado'

  // Formata quando o caixa foi encerrado, incluindo se foi no dia seguinte
  const closedAtLabel = (() => {
    if (!caixaInfo?.closed_at) return ''
    const closed   = new Date(caixaInfo.closed_at)
    const closedDay = closed.toISOString().slice(0, 10)
    const timeStr  = closed.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    if (closedDay !== date) {
      // fechamento tardio — dia diferente
      const dayFmt = closed.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
      return ` — encerrado em ${dayFmt} às ${timeStr}`
    }
    return ` às ${timeStr}`
  })()

  return (
    <div className="space-y-4">
      {/* Seletor de data */}
      <div className="flex items-center gap-3">
        <div>
          <label className="label">Data</label>
          <input
            type="date"
            className="input w-44"
            value={date}
            max={todayStr()}
            onChange={e => setDate(e.target.value)}
          />
        </div>
        <div className="pt-5 flex gap-1.5">
          <button
            onClick={() => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() - 1); setDate(d.toISOString().slice(0, 10)) }}
            className="btn-ghost px-2 py-1 text-xs"
          >← Anterior</button>
          <button
            onClick={() => setDate(todayStr())}
            className="btn-ghost px-2 py-1 text-xs"
          >Hoje</button>
          <button
            onClick={() => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + 1); if (d.toISOString().slice(0,10) <= todayStr()) setDate(d.toISOString().slice(0, 10)) }}
            className="btn-ghost px-2 py-1 text-xs"
          >Próximo →</button>
        </div>
      </div>

      {loading && (
        <div className="card text-center py-10 text-slate-500">Carregando...</div>
      )}

      {!loading && events.length === 0 && (
        <div className="card text-center py-12 text-slate-500">
          Nenhuma atividade registrada neste dia.
        </div>
      )}

      {!loading && events.length > 0 && (
        <>
          {/* Resumo do dia */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card py-3 text-center">
              <p className="text-xs text-slate-500">Vendas</p>
              <p className="text-base font-bold text-green-400 mt-0.5">{fmt.format(totalVendas)}</p>
            </div>
            <div className="card py-3 text-center">
              <p className="text-xs text-slate-500">Saídas</p>
              <p className="text-base font-bold text-red-400 mt-0.5">{fmt.format(Math.abs(totalSaidas))}</p>
            </div>
            <div className="card py-3 text-center">
              <p className="text-xs text-slate-500">Compras estoque</p>
              <p className="text-base font-bold text-cyan-400 mt-0.5">{fmt.format(totalEntradas)}</p>
            </div>
            <div className="card py-3 text-center">
              <p className="text-xs text-slate-500">Saldo líquido</p>
              <p className={`text-base font-bold mt-0.5 ${saldo >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {fmt.format(saldo)}
              </p>
            </div>
          </div>

          {/* Status do caixa */}
          <div className={`text-xs px-3 py-2 rounded-lg flex items-center gap-2 ${
            hasCaixaClose
              ? 'bg-slate-700/40 text-slate-400'
              : hasCaixaOpen
              ? 'bg-green-500/10 text-green-400 border border-green-700/40'
              : 'bg-amber-500/10 text-amber-400'
          }`}>
            {hasCaixaClose ? `🔒 Caixa encerrado${closedAtLabel}`
              : hasCaixaOpen ? '🟢 Caixa aberto (não encerrado)'
              : '⚠️ Sem registro de caixa neste dia'}
          </div>

          {/* Timeline */}
          <div className="card divide-y-0 p-0 overflow-hidden flex flex-col" style={{ maxHeight: '60vh' }}>
            <div className="px-4 py-3 border-b border-slate-700 shrink-0 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-300">
                  Timeline — {new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{events.length} {events.length === 1 ? 'evento' : 'eventos'}</p>
              </div>
              <button
                onClick={() => exportCsv(`timeline-${date}.csv`, events.map(ev => ({
                  Hora:  new Date(ev.time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                  Tipo:  ev.type,
                  Título: ev.title,
                  Valor: ev.amount ?? '',
                })))}
                className="btn-ghost px-3 py-1.5 text-xs"
                title="Exportar CSV"
              >📥 CSV</button>
            </div>
            <div className="px-4 divide-y-0 overflow-y-auto">
              {events.map(ev => <EventCard key={ev.id} ev={ev} />)}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function ReportsPage() {
  const [tab, setTab] = useState<'diario' | 'periodo' | 'fechamento'>('diario')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Relatórios</h1>
        <p className="text-sm text-slate-400 mt-0.5">Análise financeira e fechamento</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-800/80 p-1 rounded-lg w-fit border border-slate-700">
        {([
          { key: 'diario',     label: '📅 Diário'           },
          { key: 'periodo',    label: '📈 Período'          },
          { key: 'fechamento', label: '📋 Fechamento'       },
        ] as const).map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              tab === t.key
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'diario'     && <DiarioTab />}
      {tab === 'periodo'    && <PeriodoTab />}
      {tab === 'fechamento' && <FechamentoTab />}
    </div>
  )
}
