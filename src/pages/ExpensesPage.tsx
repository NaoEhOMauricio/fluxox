import { useEffect, useState } from 'react'
import type { Expense, CreateExpenseDTO, ExpenseCategory, ExpenseFilters } from '../utils/types'

// ─── Categorias ───────────────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: string }[] = [
  { value: 'gas',          label: 'Gás',              icon: '🔥' },
  { value: 'energia',      label: 'Energia elétrica', icon: '⚡' },
  { value: 'mercado',      label: 'Mercado / Insumos', icon: '🛒' },
  { value: 'embalagens',   label: 'Embalagens',       icon: '📦' },
  { value: 'transporte',   label: 'Transporte / Frete', icon: '🚚' },
  { value: 'aluguel',      label: 'Aluguel',          icon: '🏠' },
  { value: 'marketing',    label: 'Marketing',        icon: '📣' },
  { value: 'equipamentos', label: 'Equipamentos',     icon: '🔧' },
  { value: 'outros',       label: 'Outros',           icon: '💼' },
]

const CATEGORY_MAP = Object.fromEntries(EXPENSE_CATEGORIES.map(c => [c.value, c]))

const fmt    = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR')

// ─── Modal novo gasto ─────────────────────────────────────────────────────────

function NewExpenseModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const today = new Date().toISOString().slice(0, 10)

  const [description, setDescription] = useState('')
  const [amount,      setAmount]       = useState('')
  const [category,    setCategory]     = useState<ExpenseCategory>('mercado')
  const [date,        setDate]         = useState(today)
  const [notes,       setNotes]        = useState('')
  const [saving,      setSaving]       = useState(false)
  const [error,       setError]        = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const val = parseFloat(amount.replace(',', '.'))
    if (!description.trim())        { setError('Descrição obrigatória.'); return }
    if (!isFinite(val) || val <= 0) { setError('Informe um valor válido.'); return }

    const dto: CreateExpenseDTO = {
      description: description.trim(),
      amount: val,
      category,
      date,
      notes: notes.trim() || undefined,
    }
    setSaving(true)
    const res = await window.fluxox.expenses.create(dto)
    setSaving(false)
    if (res.ok) { onCreated(); onClose() }
    else setError(res.error ?? 'Erro ao registrar gasto.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Novo Gasto</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Descrição *</label>
            <input className="input" placeholder="Ex: Gás de cozinha 13kg"
              value={description} onChange={e => setDescription(e.target.value.slice(0, 200))} autoFocus />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Valor (R$) *</label>
              <input className="input" placeholder="0,00" inputMode="decimal"
                value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9,\.]/g, ''))} />
            </div>
            <div>
              <label className="label">Data</label>
              <input className="input" type="date" value={date}
                onChange={e => setDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Categoria</label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_CATEGORIES.map(c => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors ${
                    category === c.value
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                      : 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
                >
                  <span className="text-lg leading-none">{c.icon}</span>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Observações</label>
            <textarea className="input resize-none" rows={2}
              placeholder="Detalhes adicionais..."
              value={notes} onChange={e => setNotes(e.target.value.slice(0, 500))} />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Salvando...' : 'Registrar gasto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const today      = new Date().toISOString().slice(0, 10)
  const firstOfMonth = today.slice(0, 7) + '-01'

  const [expenses,   setExpenses]   = useState<Expense[]>([])
  const [totals,     setTotals]     = useState<{ category: string; total: number }[]>([])
  const [grandTotal, setGrandTotal] = useState(0)
  const [loading,    setLoading]    = useState(true)
  const [showNew,    setShowNew]    = useState(false)
  const [removingId, setRemovingId] = useState<number | null>(null)

  // Filtros
  const [filterCat,   setFilterCat]   = useState<ExpenseCategory | ''>('')
  const [filterStart, setFilterStart] = useState(firstOfMonth)
  const [filterEnd,   setFilterEnd]   = useState(today)

  async function load() {
    setLoading(true)
    try {
      const filters: ExpenseFilters = {
        start_date: filterStart || undefined,
        end_date:   filterEnd   || undefined,
        category:   filterCat   || undefined,
      }
      const [listRes, totRes, totalRes] = await Promise.all([
        window.fluxox.expenses.list(filters),
        window.fluxox.expenses.totalByCategory(filterStart || undefined, filterEnd || undefined),
        window.fluxox.expenses.totalPeriod(filterStart || undefined, filterEnd || undefined),
      ])
      if (listRes.ok  && listRes.data  != null) setExpenses(listRes.data)
      if (totRes.ok   && totRes.data   != null) setTotals(totRes.data)
      if (totalRes.ok && totalRes.data != null) setGrandTotal(totalRes.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [filterCat, filterStart, filterEnd])

  async function handleRemove(id: number) {
    await window.fluxox.expenses.remove(id)
    setRemovingId(null)
    await load()
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">Gastos</h1>
        <button className="btn-primary" onClick={() => setShowNew(true)}>+ Novo gasto</button>
      </div>

      {/* Resumo por categoria */}
      {totals.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {totals.map(t => {
            const cat = CATEGORY_MAP[t.category as ExpenseCategory]
            return (
              <div key={t.category} className="card flex items-center gap-3 py-3">
                <span className="text-2xl leading-none">{cat?.icon ?? '💼'}</span>
                <div className="min-w-0">
                  <p className="text-xs text-slate-400 truncate">{cat?.label ?? t.category}</p>
                  <p className="font-semibold text-slate-100">{fmt.format(t.total)}</p>
                </div>
              </div>
            )
          })}
          <div className="card flex items-center gap-3 py-3 border-red-800/50">
            <span className="text-2xl leading-none">📊</span>
            <div>
              <p className="text-xs text-slate-400">Total do período</p>
              <p className="font-bold text-red-400">{fmt.format(grandTotal)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-end">
        <div>
          <label className="label text-xs">De</label>
          <input className="input text-sm py-1.5" type="date" value={filterStart}
            onChange={e => setFilterStart(e.target.value)} />
        </div>
        <div>
          <label className="label text-xs">Até</label>
          <input className="input text-sm py-1.5" type="date" value={filterEnd}
            onChange={e => setFilterEnd(e.target.value)} />
        </div>
        <div>
          <label className="label text-xs">Categoria</label>
          <select className="input text-sm py-1.5" value={filterCat}
            onChange={e => setFilterCat(e.target.value as ExpenseCategory | '')}>
            <option value="">Todas</option>
            {EXPENSE_CATEGORIES.map(c => (
              <option key={c.value} value={c.value}>{c.icon} {c.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista */}
      {loading ? (
        <p className="text-slate-400">Carregando...</p>
      ) : expenses.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          Nenhum gasto registrado no período.
        </div>
      ) : (
        <div className="space-y-2">
          {expenses.map(exp => {
            const cat = CATEGORY_MAP[exp.category]
            return (
              <div key={exp.id} className="card flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-xl leading-none shrink-0">{cat?.icon ?? '💼'}</span>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100 truncate">{exp.description}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {cat?.label ?? exp.category} · {fmtDate(exp.date)}
                      {exp.notes && <span className="ml-1 text-slate-600">· {exp.notes}</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-red-400">{fmt.format(exp.amount)}</span>
                  {removingId === exp.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleRemove(exp.id)}
                        className="text-xs px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white"
                      >Confirmar</button>
                      <button
                        onClick={() => setRemovingId(null)}
                        className="btn-ghost text-xs px-2 py-1"
                      >Cancelar</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setRemovingId(exp.id)}
                      className="btn-ghost text-red-400 hover:text-red-300 text-xs px-2 py-1"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showNew && (
        <NewExpenseModal onClose={() => setShowNew(false)} onCreated={load} />
      )}
    </div>
  )
}
