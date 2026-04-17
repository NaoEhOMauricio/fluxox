import { useEffect, useState } from 'react'
import type { DashboardSummary, StockCMV } from '../utils/types'
import { useCaixa } from '../context/CaixaContext'
import DashboardCards from '../components/DashboardCards'

const PAYMENT_LABELS: Record<string, string> = {
  dinheiro:       'Dinheiro',
  pix:            'Pix',
  cartao_credito: 'Cartão Crédito',
  cartao_debito:  'Cartão Débito',
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function StatCard({ label, value, sub, accent }: {
  label: string; value: string; sub?: string; accent?: string
}) {
  return (
    <div className="card">
      <p className="text-xs text-slate-400 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${accent ?? 'text-slate-100'}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
    </div>
  )
}

function cmvAccent(pct: number) {
  if (pct === 0)  return 'text-slate-400'
  if (pct < 30)   return 'text-green-400'
  if (pct < 35)   return 'text-emerald-400'
  if (pct < 40)   return 'text-yellow-400'
  return 'text-red-400'
}

function cmvBadge(pct: number) {
  if (pct === 0)  return ''
  if (pct < 30)   return '🟢 Excelente'
  if (pct < 35)   return '🟡 Saudável'
  if (pct < 40)   return '🟠 Atenção'
  return '🔴 Alerta'
}

export default function DashboardPage() {
  const { caixa }             = useCaixa()
  const [summary,     setSummary]     = useState<DashboardSummary | null>(null)
  const [cmv,         setCmv]         = useState<StockCMV | null>(null)
  const [totalGastos, setTotalGastos] = useState(0)
  const [totalSangria,setTotalSangria]= useState(0)
  const [stockValue,  setStockValue]  = useState(0)
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState<string | null>(null)

  useEffect(() => {
    const now   = new Date()
    const from  = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
    const to    = now.toISOString().slice(0, 10)

    setLoading(true)
    Promise.all([
      window.fluxox.reports.summary({ start_date: from, end_date: to }),
      window.fluxox.stock.cmv(from, to),
      window.fluxox.expenses.totalPeriod(from, to),
      window.fluxox.sangria.totalByPeriod(from, to),
      window.fluxox.stock.totalValue(),
    ]).then(([sumRes, cmvRes, expRes, sangRes, stkRes]) => {
      if (sumRes.ok  && sumRes.data)               setSummary(sumRes.data)
      else if (!sumRes.ok)                         setError(sumRes.error ?? 'Erro')
      if (cmvRes.ok  && cmvRes.data)               setCmv(cmvRes.data)
      if (expRes.ok  && expRes.data !== undefined)  setTotalGastos(expRes.data)
      if (sangRes.ok && sangRes.data !== undefined) setTotalSangria(sangRes.data)
      if (stkRes.ok  && stkRes.data !== undefined)  setStockValue(stkRes.data)
      setLoading(false)
    })
  }, [caixa?.status])  // re-carrega quando o caixa abre ou fecha

  if (loading) return <p className="text-slate-400">Carregando...</p>
  if (error)   return <p className="text-red-400">{error}</p>
  if (!summary) return null

  const revenue      = summary.total_revenue
  const cmvValue     = cmv?.cmv ?? 0
  const cmvPct       = cmv?.cmv_pct ?? 0
  const netResult    = revenue - cmvValue - totalGastos - totalSangria
  const netAccent    = netResult >= 0 ? 'text-green-400' : 'text-red-400'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Dashboard</h1>
        <p className="text-sm text-slate-400 mt-0.5">Resumo do mês atual</p>
      </div>

      {/* Indicadores principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Vendas no mês"  value={String(summary.total_sales)} />
        <StatCard label="Receita"        value={fmt.format(revenue)} />
        <StatCard label="Ticket médio"   value={fmt.format(summary.average_ticket)} />
        <StatCard label="Produto top"    value={summary.top_product ?? '—'} />
      </div>

      {/* Resultado financeiro */}
      <div className="card space-y-3">
        <h2 className="text-sm font-semibold text-slate-300">Resultado do mês</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">💰 Receita total</span>
            <span className="text-green-400 font-medium">{fmt.format(revenue)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">🏭 (−) CMV</span>
            <span className="text-red-400 font-medium">− {fmt.format(cmvValue)}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">💳 (−) Gastos operacionais</span>
            <span className="text-red-400 font-medium">− {fmt.format(totalGastos)}</span>
          </div>
          {totalSangria > 0 && (
            <div className="flex justify-between items-center">
              <span className="text-slate-400">💸 (−) Sangrias no mês</span>
              <span className="text-orange-400 font-medium">− {fmt.format(totalSangria)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-2 border-t border-slate-700">
            <span className="font-semibold text-slate-200">= Resultado líquido</span>
            <span className={`font-bold text-lg ${netAccent}`}>{fmt.format(netResult)}</span>
          </div>
        </div>
      </div>

      {/* CMV + Estoque */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <p className="text-xs text-slate-400 mb-1">CMV do mês</p>
          <p className={`text-2xl font-bold ${cmvAccent(cmvPct)}`}>
            {cmvPct > 0 ? cmvPct.toFixed(1) + '%' : '—'}
          </p>
          {cmvPct > 0 && (
            <p className="text-xs text-slate-500 mt-0.5">{cmvBadge(cmvPct)}</p>
          )}
          {cmvPct === 0 && (
            <p className="text-xs text-slate-600 mt-0.5">Registre saídas no estoque</p>
          )}
        </div>
        <StatCard
          label="Valor em estoque"
          value={fmt.format(stockValue)}
          sub="valor atual do estoque"
        />
      </div>

      {/* Receita por pagamento */}
      <div className="card space-y-3">
        <h2 className="text-sm font-semibold text-slate-300">Receita por forma de pagamento</h2>
        {Object.entries(summary.revenue_by_payment).map(([method, value]) => (
          <div key={method} className="flex justify-between items-center text-sm">
            <span className="text-slate-400">{PAYMENT_LABELS[method] ?? method}</span>
            <span className="font-medium text-slate-100">{fmt.format(value)}</span>
          </div>
        ))}
      </div>

      {summary.last_sale_at && (
        <p className="text-xs text-slate-500">
          Última venda: {new Date(summary.last_sale_at).toLocaleString('pt-BR')}
        </p>
      )}

      {/* Cards inteligentes */}
      <DashboardCards />
    </div>
  )
}
