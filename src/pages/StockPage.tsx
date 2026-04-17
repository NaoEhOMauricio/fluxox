import React, { useEffect, useRef, useState } from 'react'
import type {
  StockItem, StockMovement, StockCMV,
  CreateStockItemDTO, UpdateStockItemDTO,
  CreateMovementDTO, MovementType, StockCategory, SalePrice,
} from '../utils/types'
import { fetchFichaXRecipesFull, type FichaXRecipeFull } from '../services/fichaXService'

// ─── Constantes ───────────────────────────────────────────────────────────────

const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'cx', 'pc', 'dz', 'm', 'porção']

const CATEGORIES: { value: StockCategory; label: string; icon: string }[] = [
  { value: 'materia_prima', label: 'Matéria-prima', icon: '🌾' },
  { value: 'embalagem',     label: 'Embalagem',     icon: '📦' },
  { value: 'bebida',        label: 'Bebida',         icon: '🥤' },
  { value: 'limpeza',       label: 'Limpeza',        icon: '🧹' },
  { value: 'outros',        label: 'Outros',         icon: '📋' },
]

const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c]))

const MOVEMENT_LABELS: Record<MovementType, { label: string; color: string; icon: string }> = {
  entrada: { label: 'Entrada',  color: 'text-green-400',  icon: '⬆️' },
  saida:   { label: 'Saída',    color: 'text-red-400',    icon: '⬇️' },
  ajuste:  { label: 'Ajuste',   color: 'text-yellow-400', icon: '⚖️' },
  perda:   { label: 'Perda',    color: 'text-orange-400', icon: '⚠️' },
}

const fmt     = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNum  = (n: number, unit: string) => `${n % 1 === 0 ? n : n.toFixed(3)} ${unit}`
const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR')

function cmvColor(pct: number) {
  if (pct === 0)   return 'text-slate-400'
  if (pct < 30)    return 'text-green-400'
  if (pct < 35)    return 'text-emerald-400'
  if (pct < 40)    return 'text-yellow-400'
  return 'text-red-400'
}
function cmvLabel(pct: number) {
  if (pct === 0)   return '—'
  if (pct < 30)    return '🟢 Excelente'
  if (pct < 35)    return '🟡 Saudável'
  if (pct < 40)    return '🟠 Atenção'
  return '🔴 Alerta'
}

// ─── Modal: Novo/editar item ──────────────────────────────────────────────────

function ItemModal({ initial, onClose, onSaved }: {
  initial?: StockItem
  onClose: () => void
  onSaved: () => void
}) {
  const [name,     setName]     = useState(initial?.name ?? '')
  const [unit,     setUnit]     = useState(initial?.unit ?? 'un')
  const [category, setCategory] = useState<StockCategory>(initial?.category ?? 'materia_prima')
  const [qty,      setQty]      = useState(initial ? String(initial.quantity) : '0')
  const [minQty,   setMinQty]   = useState(String(initial?.min_quantity ?? '0'))
  const [cost,     setCost]     = useState(String(initial?.cost_per_unit ?? '0'))
  const [expiry,      setExpiry]      = useState(initial?.expiry_date ?? '')
  const [code,        setCode]        = useState(initial?.code ?? '')
  const [salePrices,  setSalePrices]  = useState<SalePrice[]>(initial?.sale_prices ?? [])
  const [saving,      setSaving]      = useState(false)
  const [error,       setError]       = useState<string | null>(null)

  // ── Importar do FichaX ──
  const [showFichaX,   setShowFichaX]   = useState(false)
  const [fichaXList,   setFichaXList]   = useState<FichaXRecipeFull[]>([])
  const [fichaXSearch, setFichaXSearch] = useState('')
  const [fichaXLoading,setFichaXLoading]= useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  async function openFichaX() {
    setShowFichaX(true)
    if (fichaXList.length > 0) return
    setFichaXLoading(true)
    const recipes = await fetchFichaXRecipesFull()
    setFichaXList(recipes)
    setFichaXLoading(false)
    setTimeout(() => searchRef.current?.focus(), 50)
  }

  function applyRecipe(r: FichaXRecipeFull) {
    setName(r.name)
    setUnit(r.portion_weight_unit || 'porção')
    setCost(r.portion_cost.toFixed(2).replace('.', ','))
    setShowFichaX(false)
    setFichaXSearch('')
  }

  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
  const fichaXFiltered = fichaXList.filter(r =>
    r.name.toLowerCase().includes(fichaXSearch.toLowerCase()) ||
    (r.category ?? '').toLowerCase().includes(fichaXSearch.toLowerCase())
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) { setError('Nome obrigatório.'); return }

    setSaving(true)
    let res
    const validCombos = salePrices.filter(sp => sp.qty > 0 && sp.price > 0)
    if (initial) {
      const dto: UpdateStockItemDTO = {
        name: name.trim(), unit, category,
        min_quantity: parseFloat(minQty) || 0,
        expiry_date:  expiry.trim() || null,
        sale_prices:  validCombos.length ? validCombos : null,
        code:         code.trim() || null,
      }
      res = await window.fluxox.stock.updateItem(initial.id, dto)
    } else {
      const dto: CreateStockItemDTO = {
        name: name.trim(), unit, category,
        quantity:      parseFloat(qty)    || 0,
        min_quantity:  parseFloat(minQty) || 0,
        cost_per_unit: parseFloat(cost.replace(',', '.')) || 0,
        expiry_date:   expiry.trim() || null,
        sale_prices:   validCombos.length ? validCombos : null,
        code:          code.trim() || null,
      }
      res = await window.fluxox.stock.createItem(dto)
    }
    setSaving(false)
    if (res.ok) { onSaved(); onClose() }
    else setError(res.error ?? 'Erro ao salvar.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">{initial ? 'Editar Item' : 'Novo Item de Estoque'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">

          {/* ── Importar do FichaX (só em novo item) ── */}
          {!initial && (
            <div>
              <button
                type="button"
                onClick={openFichaX}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 text-sm font-medium transition-colors"
              >
                📋 Importar receita do FichaX
              </button>

              {showFichaX && (
                <div className="mt-2 bg-slate-900 border border-slate-700 rounded-lg overflow-hidden">
                  <div className="p-2 border-b border-slate-700">
                    <div className="relative">
                      <input
                        ref={searchRef}
                        className="input py-1.5 text-sm w-full pr-8"
                        placeholder="Buscar receita..."
                        value={fichaXSearch}
                        onChange={e => setFichaXSearch(e.target.value)}
                      />
                      {fichaXSearch && (
                        <button
                          type="button"
                          onClick={() => { setFichaXSearch(''); searchRef.current?.focus() }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 text-lg leading-none"
                          title="Limpar"
                        >×</button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {fichaXLoading && (
                      <p className="text-slate-500 text-sm text-center py-4">Carregando receitas...</p>
                    )}
                    {!fichaXLoading && fichaXFiltered.length === 0 && (
                      <p className="text-slate-500 text-sm text-center py-4">Nenhuma receita encontrada.</p>
                    )}
                    {fichaXFiltered.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => applyRecipe(r)}
                        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 text-sm text-left border-b border-slate-800 last:border-0 transition-colors"
                      >
                        <div>
                          <span className="text-slate-200 font-medium">{r.name}</span>
                          {r.category && (
                            <span className="ml-2 text-xs text-slate-500">{r.category}</span>
                          )}
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <span className="text-indigo-300 font-medium">{fmt.format(r.portion_cost)}</span>
                          <span className="text-slate-500 text-xs ml-1">/ {r.portion_weight_unit || 'porção'}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="p-2 border-t border-slate-700">
                    <button
                      type="button"
                      onClick={() => { setShowFichaX(false); setFichaXSearch('') }}
                      className="text-xs text-slate-500 hover:text-slate-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="label">Nome *</label>
              <input className="input" placeholder="Ex: Farinha de trigo" value={name}
                onChange={e => setName(e.target.value.slice(0, 150))} autoFocus={!showFichaX} />
            </div>
            <div>
              <label className="label">Cód. transação</label>
              <input
                className="input uppercase"
                placeholder="Ex: ARR01"
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 20))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Unidade</label>
              <select className="input" value={unit} onChange={e => setUnit(e.target.value)}>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Qtd. mínima (alerta)</label>
              <input className="input" placeholder="0" inputMode="decimal" value={minQty}
                onChange={e => setMinQty(e.target.value.replace(/[^0-9.,]/g, ''))} />
            </div>
          </div>

          {!initial && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Quantidade inicial</label>
                <input className="input" placeholder="0" inputMode="decimal" value={qty}
                  onChange={e => setQty(e.target.value.replace(/[^0-9.,]/g, ''))} />
              </div>
              <div>
                <label className="label">Custo por {unit} (R$)</label>
                <input className="input" placeholder="0,00" inputMode="decimal" value={cost}
                  onChange={e => setCost(e.target.value.replace(/[^0-9,\.]/g, ''))} />
              </div>
            </div>
          )}

          <div>
            <label className="label">Categoria</label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map(c => (
                <button key={c.value} type="button" onClick={() => setCategory(c.value)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                    category === c.value
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                      : 'border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}>
                  <span>{c.icon}</span>{c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Data de validade (opcional)</label>
            <input
              className="input"
              type="date"
              value={expiry}
              onChange={e => setExpiry(e.target.value)}
            />
            <p className="text-xs text-slate-500 mt-1">Avisos ao atingir 80% do prazo de validade.</p>
          </div>

          {/* ── Combos de venda ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">Combos de venda (opcional)</label>
              <button
                type="button"
                onClick={() => setSalePrices(prev => [...prev, { qty: 1, price: 0 }])}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                + Adicionar combo
              </button>
            </div>
            {salePrices.length === 0 && (
              <p className="text-xs text-slate-500">Ex: "3 por R$30", "1 por R$12". Aparece como atalho na tela de vendas.</p>
            )}
            {salePrices.map((sp, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <input
                  className="input w-20 text-center"
                  inputMode="decimal"
                  placeholder="Qtd"
                  value={sp.qty === 0 ? '' : String(sp.qty)}
                  onChange={e => {
                    const v = parseFloat(e.target.value.replace(',', '.')) || 0
                    setSalePrices(prev => prev.map((p, j) => j === i ? { ...p, qty: v } : p))
                  }}
                />
                <span className="text-slate-500 text-xs shrink-0">por</span>
                <input
                  className="input flex-1"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={sp.price === 0 ? '' : String(sp.price).replace('.', ',')}
                  onChange={e => {
                    const v = parseFloat(e.target.value.replace(',', '.')) || 0
                    setSalePrices(prev => prev.map((p, j) => j === i ? { ...p, price: v } : p))
                  }}
                />
                <span className="text-slate-500 text-xs shrink-0">R$</span>
                <button
                  type="button"
                  onClick={() => setSalePrices(prev => prev.filter((_, j) => j !== i))}
                  className="text-slate-500 hover:text-red-400 text-lg leading-none px-1"
                  title="Remover"
                >×</button>
              </div>
            ))}
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Modal: Movimentação ──────────────────────────────────────────────────────

function MovementModal({ items, initialItem, onClose, onSaved }: {
  items: StockItem[]
  initialItem?: StockItem
  onClose: () => void
  onSaved: () => void
}) {
  const today = new Date().toISOString().slice(0, 10)
  const [itemId,  setItemId]  = useState(String(initialItem?.id ?? (items[0]?.id ?? '')))
  const [type,    setType]    = useState<MovementType>('entrada')
  const [qty,     setQty]     = useState('')
  const [cost,    setCost]    = useState('')
  const [date,    setDate]    = useState(today)
  const [notes,   setNotes]   = useState('')
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState<string | null>(null)

  const selectedItem = items.find(i => i.id === parseInt(itemId))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const qtyVal = parseFloat(qty.replace(',', '.'))
    if (!itemId) { setError('Selecione um item.'); return }
    if (!isFinite(qtyVal) || qtyVal <= 0) { setError('Quantidade inválida.'); return }

    const dto: CreateMovementDTO = {
      item_id:       parseInt(itemId),
      type,
      quantity:      qtyVal,
      cost_per_unit: type === 'entrada' ? (parseFloat(cost.replace(',', '.')) || 0) : undefined,
      notes:         notes.trim() || undefined,
      date,
    }
    setSaving(true)
    const res = await window.fluxox.stock.addMovement(dto)
    setSaving(false)
    if (res.ok) { onSaved(); onClose() }
    else setError(res.error ?? 'Erro ao registrar movimento.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Movimentação de Estoque</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Item *</label>
            <select className="input" value={itemId} onChange={e => setItemId(e.target.value)}>
              {items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
            </select>
            {selectedItem && (
              <p className="text-xs text-slate-500 mt-1">
                Estoque atual: <span className="text-slate-300">{fmtNum(selectedItem.quantity, selectedItem.unit)}</span>
                {' · '}Custo médio: <span className="text-slate-300">{fmt.format(selectedItem.cost_per_unit)}</span>
              </p>
            )}
          </div>

          <div>
            <label className="label">Tipo</label>
            <div className="grid grid-cols-4 gap-2">
              {(Object.entries(MOVEMENT_LABELS) as [MovementType, typeof MOVEMENT_LABELS[MovementType]][]).map(([t, m]) => (
                <button key={t} type="button" onClick={() => setType(t)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors ${
                    type === t
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                      : 'border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}>
                  <span className="text-base">{m.icon}</span>{m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Quantidade *</label>
              <input className="input" placeholder="0" inputMode="decimal" value={qty} autoFocus
                onChange={e => setQty(e.target.value.replace(/[^0-9,\.]/g, ''))} />
            </div>
            {type === 'entrada' && (
              <div>
                <label className="label">Custo por unidade (R$)</label>
                <input className="input" placeholder="0,00" inputMode="decimal" value={cost}
                  onChange={e => setCost(e.target.value.replace(/[^0-9,\.]/g, ''))} />
              </div>
            )}
            <div>
              <label className="label">Data</label>
              <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label">Observações</label>
            <input className="input" placeholder="Ex: NF 1234, Fornecedor X..." value={notes}
              onChange={e => setNotes(e.target.value.slice(0, 500))} />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Registrando...' : 'Confirmar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Tab: Itens ───────────────────────────────────────────────────────────────

function ItemsTab() {
  const [items,    setItems]    = useState<StockItem[]>([])
  const [loading,  setLoading]  = useState(true)
  const [showNew,  setShowNew]  = useState(false)
  const [editing,  setEditing]  = useState<StockItem | undefined>()
  const [search,   setSearch]   = useState('')
  const [movItem,  setMovItem]  = useState<StockItem | undefined>()

  async function load() {
    setLoading(true)
    const res = await window.fluxox.stock.listItems()
    if (res.ok && res.data) setItems(res.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleRemove(id: number) {
    if (!confirm('Remover este item e todos os movimentos? Esta ação não pode ser desfeita.')) return
    await window.fluxox.stock.removeItem(id)
    load()
  }

  const lowStock = items.filter(i => i.min_quantity > 0 && i.quantity < i.min_quantity)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <input
            className="input w-full pr-8"
            placeholder="Buscar item..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 text-lg leading-none"
              title="Limpar"
            >×</button>
          )}
        </div>
        {lowStock.length > 0 && (
          <span className="text-xs bg-red-900/30 border border-red-800 text-red-400 px-2 py-1 rounded-full shrink-0">
            ⚠️ {lowStock.length} item{lowStock.length > 1 ? 'ns' : ''} abaixo do mínimo
          </span>
        )}
        <button className="btn-primary shrink-0" onClick={() => setShowNew(true)}>+ Novo item</button>
      </div>

      {loading ? <p className="text-slate-400">Carregando...</p>
      : items.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          Nenhum item cadastrado no estoque.
        </div>
      ) : (
        <div className="space-y-2">
          {items
            .filter(item => !search.trim() ||
              item.name.toLowerCase().includes(search.trim().toLowerCase()) ||
              (item.code ?? '').toUpperCase().includes(search.trim().toUpperCase())
            )
            .map(item => {
            const cat        = CAT_MAP[item.category]
            const isDepleted = item.quantity === 0
            const isLow      = !isDepleted && item.min_quantity > 0 && item.quantity < item.min_quantity
            const value      = item.quantity * item.cost_per_unit

            // Validade
            let expiryBadge: React.ReactNode = null
            if (item.expiry_date) {
              const today      = new Date(); today.setHours(0,0,0,0)
              const exp        = new Date(item.expiry_date + 'T12:00:00')
              const daysLeft   = Math.round((exp.getTime() - today.getTime()) / 86400000)
              const created    = new Date(item.created_at); created.setHours(0,0,0,0)
              const totalDays  = Math.round((exp.getTime() - created.getTime()) / 86400000)
              const pctElapsed = totalDays > 0 ? (totalDays - daysLeft) / totalDays : 1

              if (daysLeft < 0)
                expiryBadge = <span className="text-xs text-red-400 shrink-0 font-medium">🚨 Vencido</span>
              else if (pctElapsed >= 0.8)
                expiryBadge = <span className="text-xs text-amber-400 shrink-0 font-medium">⏰ {daysLeft}d</span>
              else
                expiryBadge = <span className="text-xs text-slate-500 shrink-0">Val: {fmtDate(item.expiry_date)}</span>
            }

            const borderClass = isDepleted
              ? 'border-slate-600/80 opacity-70'
              : isLow
              ? 'border-red-800/50'
              : ''

            return (
              <div key={item.id} className={`card flex items-center justify-between gap-3 ${borderClass}`}>
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-xl leading-none shrink-0">{cat?.icon ?? '📋'}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`font-medium truncate ${isDepleted ? 'text-slate-500' : 'text-slate-100'}`}>{item.name}</p>
                      {item.code && <span className="text-[10px] font-mono bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded shrink-0">{item.code}</span>}
                      {isDepleted && <span className="text-xs text-slate-500 bg-slate-700 px-1.5 py-0.5 rounded shrink-0">Sem estoque</span>}
                      {isLow && <span className="text-xs text-red-400 shrink-0">⚠️ Baixo</span>}
                      {expiryBadge}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {cat?.label} · Custo médio: {fmt.format(item.cost_per_unit)}/{item.unit}
                      {item.min_quantity > 0 && ` · Mín: ${fmtNum(item.min_quantity, item.unit)}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className={`font-semibold ${isDepleted ? 'text-slate-500' : isLow ? 'text-red-400' : 'text-slate-100'}`}>
                      {fmtNum(item.quantity, item.unit)}
                    </p>
                    <p className="text-xs text-slate-500">{fmt.format(value)}</p>
                  </div>
                  <div className="flex gap-1">
                    {isDepleted ? (
                      <button
                        onClick={() => setMovItem(item)}
                        className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded-md font-medium transition-colors"
                      >
                        + Repor
                      </button>
                    ) : (
                      <button onClick={() => setMovItem(item)} className="btn-ghost text-xs px-2 py-1 text-indigo-400">Mov.</button>
                    )}
                    <button onClick={() => setEditing(item)} className="btn-ghost text-xs px-2 py-1">Editar</button>
                    <button onClick={() => handleRemove(item.id)} className="btn-ghost text-red-400 hover:text-red-300 text-xs px-2 py-1">✕</button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showNew  && <ItemModal onClose={() => setShowNew(false)} onSaved={load} />}
      {editing  && <ItemModal initial={editing} onClose={() => setEditing(undefined)} onSaved={load} />}
      {movItem  && <MovementModal items={items} initialItem={movItem} onClose={() => setMovItem(undefined)} onSaved={load} />}
    </div>
  )
}

// ─── Tab: Movimentações ───────────────────────────────────────────────────────

function MovementsTab() {
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [items,     setItems]     = useState<StockItem[]>([])
  const [loading,   setLoading]   = useState(true)
  const [showMov,   setShowMov]   = useState(false)

  async function load() {
    setLoading(true)
    const [mRes, iRes] = await Promise.all([
      window.fluxox.stock.listMovements(undefined, 200),
      window.fluxox.stock.listItems(),
    ])
    if (mRes.ok && mRes.data) setMovements(mRes.data)
    if (iRes.ok && iRes.data) setItems(iRes.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="btn-primary" onClick={() => setShowMov(true)}>+ Movimentação</button>
      </div>

      {loading ? <p className="text-slate-400">Carregando...</p>
      : movements.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">Nenhuma movimentação registrada.</div>
      ) : (
        <div className="space-y-2">
          {movements.map(mv => {
            const m     = MOVEMENT_LABELS[mv.type]
            const sign  = mv.type === 'entrada' ? '+' : '−'
            const isIn  = mv.type === 'entrada'
            return (
              <div key={mv.id} className="card flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-lg leading-none">{m.icon}</span>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100 truncate">{mv.item_name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className={m.color}>{m.label}</span>
                      {' · '}{fmtDate(mv.date)}
                      {mv.notes && <span className="ml-1 text-slate-600">· {mv.notes}</span>}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`font-semibold ${isIn ? 'text-green-400' : m.color}`}>
                    {sign}{mv.quantity} {mv.unit}
                  </p>
                  {mv.total_cost > 0 && (
                    <p className="text-xs text-slate-500">{fmt.format(mv.total_cost)}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showMov && <MovementModal items={items} onClose={() => setShowMov(false)} onSaved={load} />}
    </div>
  )
}

// ─── Tab: CMV ─────────────────────────────────────────────────────────────────

function CMVTab() {
  const today         = new Date().toISOString().slice(0, 10)
  const firstOfMonth  = today.slice(0, 7) + '-01'

  const [start,   setStart]   = useState(firstOfMonth)
  const [end,     setEnd]     = useState(today)
  const [cmv,     setCmv]     = useState<StockCMV | null>(null)
  const [loading, setLoading] = useState(false)

  async function load() {
    if (!start || !end) return
    setLoading(true)
    const res = await window.fluxox.stock.cmv(start, end)
    if (res.ok && res.data) setCmv(res.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [start, end])

  return (
    <div className="space-y-5">
      {/* Período */}
      <div className="flex gap-3 items-end">
        <div>
          <label className="label text-xs">De</label>
          <input className="input text-sm py-1.5" type="date" value={start} onChange={e => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label text-xs">Até</label>
          <input className="input text-sm py-1.5" type="date" value={end} onChange={e => setEnd(e.target.value)} />
        </div>
      </div>

      {loading ? <p className="text-slate-400">Calculando...</p>
      : !cmv ? null
      : (
        <div className="space-y-4">
          {/* Fórmula visual */}
          <div className="card space-y-4">
            <h3 className="text-sm font-semibold text-slate-200">Cálculo do CMV</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">📦 Estoque inicial</span>
                <span className="font-medium text-slate-100">{fmt.format(cmv.opening_stock)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">🛒 (+) Compras no período</span>
                <span className="font-medium text-green-400">+ {fmt.format(cmv.purchases)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">📦 (−) Estoque final</span>
                <span className="font-medium text-slate-300">− {fmt.format(cmv.closing_stock)}</span>
              </div>
              <div className="flex justify-between items-center py-3 bg-slate-700/50 rounded-lg px-3">
                <span className="font-semibold text-slate-200">= CMV do período</span>
                <span className="font-bold text-xl text-slate-100">{fmt.format(cmv.cmv)}</span>
              </div>
            </div>
          </div>

          {/* CMV% */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-200">CMV em % do faturamento</h3>
              <span className="text-xs text-slate-500">{cmvLabel(cmv.cmv_pct)}</span>
            </div>
            <div className="flex items-end gap-3">
              <span className={`text-4xl font-bold ${cmvColor(cmv.cmv_pct)}`}>
                {cmv.cmv_pct > 0 ? cmv.cmv_pct.toFixed(1) + '%' : '—'}
              </span>
              {cmv.cmv_pct > 0 && (
                <div className="flex-1 mb-1">
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cmv.cmv_pct < 30 ? 'bg-green-500' :
                        cmv.cmv_pct < 35 ? 'bg-emerald-500' :
                        cmv.cmv_pct < 40 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(cmv.cmv_pct, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                    <span>0%</span><span>30%</span><span>35%</span><span>40%+</span>
                  </div>
                </div>
              )}
            </div>
            {cmv.cmv_pct === 0 && (
              <p className="text-xs text-slate-500 mt-2">
                Nenhuma saída registrada no período. Registre movimentos de saída para calcular o CMV%.
              </p>
            )}
          </div>

          {/* Referência */}
          <div className="card bg-slate-800/50 space-y-2 text-xs text-slate-500">
            <p className="font-semibold text-slate-400">Referência CMV%</p>
            <div className="grid grid-cols-2 gap-1">
              <span>🟢 Abaixo de 30% — Excelente</span>
              <span>🟡 30% a 35% — Saudável</span>
              <span>🟠 35% a 40% — Atenção</span>
              <span>🔴 Acima de 40% — Alerta</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Tab = 'itens' | 'movimentos' | 'cmv'

export default function StockPage() {
  const [tab, setTab] = useState<Tab>('itens')

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'itens',     label: 'Itens',           icon: '📦' },
    { key: 'movimentos',label: 'Movimentações',   icon: '🔄' },
    { key: 'cmv',       label: 'CMV',             icon: '📊' },
  ]

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-slate-100">Estoque</h1>

      <div className="flex gap-1 border-b border-slate-700">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              tab === t.key
                ? 'bg-slate-800 text-indigo-400 border border-b-slate-800 border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}>
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>

      {tab === 'itens'      && <ItemsTab />}
      {tab === 'movimentos' && <MovementsTab />}
      {tab === 'cmv'        && <CMVTab />}
    </div>
  )
}
