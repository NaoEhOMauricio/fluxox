import { useEffect, useState } from 'react'
import type { ExpiryStockItem, StockItem } from '../utils/types'

// ─── Dismiss storage ─────────────────────────────────────────────────────────
// { [cardId]: "YYYY-MM-DD" }  — card is shown again the next day

const today = () => new Date().toISOString().slice(0, 10)

function getDismissed(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem('fluxox_dismissed_cards') ?? '{}') }
  catch { return {} }
}

function dismiss(id: string) {
  const d = getDismissed()
  d[id] = today()
  localStorage.setItem('fluxox_dismissed_cards', JSON.stringify(d))
}

function isVisible(id: string): boolean {
  return getDismissed()[id] !== today()
}

// ─── Brazilian holidays ───────────────────────────────────────────────────────

function brazilianHolidays(year: number): { date: string; name: string }[] {
  // Cálculo do domingo de Páscoa (algoritmo de Butcher)
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day   = ((h + l - 7 * m + 114) % 31) + 1
  const easter = new Date(year, month - 1, day)

  function addDays(date: Date, days: number): string {
    const d = new Date(date)
    d.setDate(d.getDate() + days)
    return d.toISOString().slice(0, 10)
  }

  const yyyy = String(year)
  const pad  = (n: number) => String(n).padStart(2, '0')

  return [
    { date: `${yyyy}-01-01`, name: '🎆 Ano Novo' },
    { date: addDays(easter, -48), name: '🎉 Carnaval (seg)' },
    { date: addDays(easter, -47), name: '🎉 Carnaval (ter)' },
    { date: addDays(easter, -2),  name: '✝️ Sexta-feira Santa' },
    { date: addDays(easter, 0),   name: '🐣 Páscoa' },
    { date: `${yyyy}-04-21`, name: '⚔️ Tiradentes' },
    { date: `${yyyy}-05-01`, name: '👷 Dia do Trabalho' },
    { date: addDays(easter, 60),  name: '✝️ Corpus Christi' },
    { date: `${yyyy}-09-07`, name: '🇧🇷 Independência do Brasil' },
    { date: `${yyyy}-10-12`, name: '🙏 N. Sra. Aparecida' },
    { date: `${yyyy}-11-02`, name: '🕯️ Finados' },
    { date: `${yyyy}-11-15`, name: '🇧🇷 Proclamação da República' },
    { date: `${yyyy}-11-20`, name: '✊ Consciência Negra' },
    { date: `${yyyy}-12-25`, name: '🎄 Natal' },
    // Datas comerciais relevantes
    { date: `${yyyy}-05-${pad(getMothersDay(year))}`, name: "🌸 Dia das Mães" },
    { date: `${yyyy}-06-12`, name: '❤️ Dia dos Namorados' },
    { date: `${yyyy}-08-${pad(getFathersDay(year))}`,  name: "👔 Dia dos Pais" },
    { date: `${yyyy}-10-${pad(getChildrenDay(year))}`, name: "🧒 Dia das Crianças" },
    { date: `${yyyy}-11-${pad(getBlackFriday(year))}`, name: "🛍️ Black Friday" },
  ].sort((a, b) => a.date.localeCompare(b.date))
}

// Segundo domingo de maio
function getMothersDay(year: number): number {
  const may1 = new Date(year, 4, 1).getDay()
  return may1 === 0 ? 8 : 8 + (7 - may1)
}
// Segundo domingo de agosto
function getFathersDay(year: number): number {
  const aug1 = new Date(year, 7, 1).getDay()
  return aug1 === 0 ? 8 : 8 + (7 - aug1)
}
// Segundo domingo de outubro
function getChildrenDay(year: number): number {
  const oct1 = new Date(year, 9, 1).getDay()
  return oct1 === 0 ? 8 : 8 + (7 - oct1)
}
// Sexta-feira após o quarto quinta-feira de novembro
function getBlackFriday(year: number): number {
  const nov1 = new Date(year, 10, 1).getDay()
  const firstThursday = nov1 <= 4 ? 5 - nov1 : 12 - nov1
  return firstThursday + 21 + 1 // quarto quinta + sexta
}

function upcomingHolidays(days = 7): { date: string; name: string }[] {
  const now  = new Date(); now.setHours(0,0,0,0)
  const year = now.getFullYear()
  const cutoff = new Date(now); cutoff.setDate(cutoff.getDate() + days)

  const all = [
    ...brazilianHolidays(year),
    ...brazilianHolidays(year + 1),
  ]

  return all.filter(h => {
    const d = new Date(h.date + 'T12:00:00')
    return d >= now && d <= cutoff
  })
}

// ─── Card primitivo ───────────────────────────────────────────────────────────

function Card({
  id, icon, title, children, accent = 'border-slate-700',
  onDismiss,
}: {
  id: string
  icon: string
  title: string
  children: React.ReactNode
  accent?: string
  onDismiss: (id: string) => void
}) {
  return (
    <div className={`relative bg-slate-800/80 border rounded-xl p-4 ${accent}`}>
      <button
        onClick={() => onDismiss(id)}
        className="absolute top-3 right-3 text-slate-500 hover:text-slate-300 text-lg leading-none"
        title="Fechar (volta amanhã)"
      >
        &times;
      </button>
      <div className="flex items-start gap-3 pr-6">
        <span className="text-2xl leading-none shrink-0 mt-0.5">{icon}</span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{title}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

// ─── Card types ───────────────────────────────────────────────────────────────

function ExpiryCard({ item, onDismiss }: { item: ExpiryStockItem; onDismiss: (id: string) => void }) {
  const id = `expiry_${item.id}`
  const expired = item.days_remaining < 0
  const daysAbs = Math.abs(item.days_remaining)
  const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR')

  return (
    <Card
      id={id}
      icon={expired ? '🚨' : '⏰'}
      title={expired ? 'Item vencido' : 'Validade próxima'}
      accent={expired ? 'border-red-800/60' : 'border-amber-700/60'}
      onDismiss={onDismiss}
    >
      <p className={`font-semibold ${expired ? 'text-red-300' : 'text-amber-300'}`}>{item.name}</p>
      <p className="text-xs text-slate-400 mt-0.5">
        {expired
          ? `Venceu há ${daysAbs} dia${daysAbs !== 1 ? 's' : ''} (${fmtDate(item.expiry_date!)})`
          : `Vence em ${item.days_remaining} dia${item.days_remaining !== 1 ? 's' : ''} — ${fmtDate(item.expiry_date!)}`
        }
      </p>
      {!expired && (
        <div className="mt-2 h-1.5 rounded-full bg-slate-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-amber-400 transition-all"
            style={{ width: `${Math.min(100, item.pct_elapsed * 100).toFixed(1)}%` }}
          />
        </div>
      )}
    </Card>
  )
}

function LowStockCard({ items, onDismiss }: { items: StockItem[]; onDismiss: (id: string) => void }) {
  const id = 'low_stock'
  return (
    <Card id={id} icon="📉" title="Estoque abaixo do mínimo" accent="border-red-800/50" onDismiss={onDismiss}>
      <div className="space-y-1">
        {items.slice(0, 4).map(it => (
          <p key={it.id} className="text-sm text-slate-300">
            <span className="text-red-400 font-medium">{it.name}</span>
            <span className="text-slate-500 ml-2 text-xs">
              {it.quantity} {it.unit} / mín {it.min_quantity} {it.unit}
            </span>
          </p>
        ))}
        {items.length > 4 && (
          <p className="text-xs text-slate-500">+ {items.length - 4} outros itens</p>
        )}
      </div>
    </Card>
  )
}

function TopProductCard({
  id, period, product, revenue, onDismiss,
}: {
  id: string; period: string; product: string; revenue: number; onDismiss: (id: string) => void
}) {
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
  return (
    <Card id={id} icon="🏆" title={`Top produto — ${period}`} accent="border-indigo-800/50" onDismiss={onDismiss}>
      <p className="font-semibold text-indigo-300 text-base">{product}</p>
      <p className="text-xs text-slate-400 mt-0.5">{fmt.format(revenue)} em receita</p>
    </Card>
  )
}

function HolidayCard({ holiday, onDismiss }: { holiday: { date: string; name: string }; onDismiss: (id: string) => void }) {
  const id = `holiday_${holiday.date}`
  const d  = new Date(holiday.date + 'T12:00:00')
  const now = new Date(); now.setHours(0,0,0,0)
  const daysLeft = Math.round((d.getTime() - now.getTime()) / 86400000)
  const label = daysLeft === 0 ? 'Hoje!' : daysLeft === 1 ? 'Amanhã' : `Em ${daysLeft} dias`

  return (
    <Card id={id} icon="📅" title="Data especial" accent="border-violet-800/50" onDismiss={onDismiss}>
      <p className="font-semibold text-violet-300">{holiday.name}</p>
      <p className="text-xs text-slate-400 mt-0.5">
        {label} — {d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}
      </p>
      {daysLeft <= 3 && (
        <p className="text-xs text-violet-400 mt-1">Boa oportunidade para promoções especiais!</p>
      )}
    </Card>
  )
}

function InsightCard({ onDismiss }: { onDismiss: (id: string) => void }) {
  const id   = 'daily_insight'
  const tips = [
    { icon: '💡', text: 'Produtos com validade curta podem virar promoção do dia para reduzir perdas.' },
    { icon: '📊', text: 'CMV abaixo de 30% é sinal de boa margem. Acima de 40%, revise seus preços.' },
    { icon: '🎯', text: 'Clientes cadastrados compram em média 2x mais. Registre seus compradores frequentes.' },
    { icon: '🔄', text: 'Faça sangria diária para manter o controle exato do caixa.' },
    { icon: '📦', text: 'Estoque bem controlado evita compras por impulso e reduz desperdício.' },
    { icon: '💰', text: 'O ticket médio sobe com combos e sugestões no momento da venda.' },
  ]
  const tip = tips[new Date().getDate() % tips.length]

  return (
    <Card id={id} icon={tip.icon} title="Dica do dia" accent="border-teal-800/50" onDismiss={onDismiss}>
      <p className="text-sm text-slate-300 leading-relaxed">{tip.text}</p>
    </Card>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function DashboardCards() {
  const [visible, setVisible]       = useState<Set<string>>(new Set())
  const [expiryItems, setExpiry]    = useState<ExpiryStockItem[]>([])
  const [lowItems, setLowItems]     = useState<StockItem[]>([])
  const [topYesterday, setTopYest]  = useState<{ product: string; revenue: number } | null>(null)
  const [topWeek, setTopWeek]       = useState<{ product: string; revenue: number } | null>(null)
  const [topMonth, setTopMonth]     = useState<{ product: string; revenue: number } | null>(null)
  const holidays                    = upcomingHolidays(7)

  useEffect(() => {
    const todayStr   = today()
    const now        = new Date()
    const yesterday  = new Date(now); yesterday.setDate(now.getDate() - 1)
    const weekStart  = new Date(now); weekStart.setDate(now.getDate() - 6)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

    const fmt = (d: Date) => d.toISOString().slice(0, 10)

    Promise.all([
      window.fluxox.stock.expiryItems(),
      window.fluxox.stock.lowStockItems(),
      window.fluxox.reports.topProducts({ start_date: fmt(yesterday), end_date: fmt(yesterday) }),
      window.fluxox.reports.topProducts({ start_date: fmt(weekStart),  end_date: todayStr }),
      window.fluxox.reports.topProducts({ start_date: fmt(monthStart), end_date: todayStr }),
    ]).then(([expRes, lowRes, topYRes, topWRes, topMRes]) => {
      const expItems = expRes.ok && expRes.data
        ? expRes.data.filter(i => i.days_remaining < 0 || i.pct_elapsed >= 0.8)
        : []
      setExpiry(expItems)

      if (lowRes.ok && lowRes.data) setLowItems(lowRes.data)

      if (topYRes.ok && topYRes.data && topYRes.data[0])
        setTopYest({ product: topYRes.data[0].product_name, revenue: topYRes.data[0].revenue })
      if (topWRes.ok && topWRes.data && topWRes.data[0])
        setTopWeek({ product: topWRes.data[0].product_name, revenue: topWRes.data[0].revenue })
      if (topMRes.ok && topMRes.data && topMRes.data[0])
        setTopMonth({ product: topMRes.data[0].product_name, revenue: topMRes.data[0].revenue })

      // Compute which cards are visible based on today's dismissals
      const ids = new Set<string>()

      expItems.forEach(i => { if (isVisible(`expiry_${i.id}`)) ids.add(`expiry_${i.id}`) })
      if (lowRes.ok && lowRes.data && lowRes.data.length > 0 && isVisible('low_stock'))
        ids.add('low_stock')
      if (topYRes.ok && topYRes.data && topYRes.data[0] && isVisible('top_yesterday'))
        ids.add('top_yesterday')
      if (topWRes.ok && topWRes.data && topWRes.data[0] && isVisible('top_week'))
        ids.add('top_week')
      if (topMRes.ok && topMRes.data && topMRes.data[0] && isVisible('top_month'))
        ids.add('top_month')
      holidays.forEach(h => { if (isVisible(`holiday_${h.date}`)) ids.add(`holiday_${h.date}`) })
      if (isVisible('daily_insight')) ids.add('daily_insight')

      setVisible(ids)
    })
  }, [])

  function handleDismiss(id: string) {
    dismiss(id)
    setVisible(prev => { const s = new Set(prev); s.delete(id); return s })
  }

  if (visible.size === 0) return null

  return (
    <div className="space-y-3">
      <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Avisos & destaques</h2>
      <div className="grid grid-cols-1 gap-3">
        {/* Itens vencidos / próximos do vencimento */}
        {expiryItems
          .filter(i => visible.has(`expiry_${i.id}`))
          .map(i => (
            <ExpiryCard key={i.id} item={i} onDismiss={handleDismiss} />
          ))
        }

        {/* Estoque baixo */}
        {visible.has('low_stock') && lowItems.length > 0 && (
          <LowStockCard items={lowItems} onDismiss={handleDismiss} />
        )}

        {/* Feriados / datas especiais */}
        {holidays
          .filter(h => visible.has(`holiday_${h.date}`))
          .map(h => (
            <HolidayCard key={h.date} holiday={h} onDismiss={handleDismiss} />
          ))
        }

        {/* Top produtos */}
        {visible.has('top_yesterday') && topYesterday && (
          <TopProductCard
            id="top_yesterday"
            period="ontem"
            product={topYesterday.product}
            revenue={topYesterday.revenue}
            onDismiss={handleDismiss}
          />
        )}
        {visible.has('top_week') && topWeek && (
          <TopProductCard
            id="top_week"
            period="últimos 7 dias"
            product={topWeek.product}
            revenue={topWeek.revenue}
            onDismiss={handleDismiss}
          />
        )}
        {visible.has('top_month') && topMonth && (
          <TopProductCard
            id="top_month"
            period="este mês"
            product={topMonth.product}
            revenue={topMonth.revenue}
            onDismiss={handleDismiss}
          />
        )}

        {/* Dica do dia */}
        {visible.has('daily_insight') && (
          <InsightCard onDismiss={handleDismiss} />
        )}
      </div>
    </div>
  )
}
