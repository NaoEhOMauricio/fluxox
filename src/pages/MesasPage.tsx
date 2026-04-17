import { useEffect, useState } from 'react'
import type {
  MesaTable, MesaItem, AddMesaItemDTO, CloseMesaDTO,
  StockItem, PaymentMethod,
} from '../utils/types'

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  dinheiro:       'Dinheiro',
  pix:            'Pix',
  cartao_credito: 'Cartão Crédito',
  cartao_debito:  'Cartão Débito',
}

// ─── Modal: Comanda da mesa ───────────────────────────────────────────────────

function ComandaModal({ table, stockItems, onClose, onRefresh }: {
  table:      MesaTable
  stockItems: StockItem[]
  onClose:    () => void
  onRefresh:  () => void
}) {
  const [items,       setItems]       = useState<MesaItem[]>(table.items)
  const [total,       setTotal]       = useState(table.total)
  const [addMode,      setAddMode]      = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [closing,      setClosing]      = useState(false)
  const [payment,      setPayment]      = useState<PaymentMethod>('dinheiro')

  // Add item form
  const [codeSearch,  setCodeSearch]  = useState('')
  const [stockId,     setStockId]     = useState('')
  const [prodName,    setProdName]    = useState('')
  const [qty,         setQty]         = useState('1')
  const [price,       setPrice]       = useState('')
  const [addError,    setAddError]    = useState<string | null>(null)
  const [closeError,  setCloseError]  = useState<string | null>(null)
  const [saving,      setSaving]      = useState(false)

  // Remover item inline
  const [removingItemId, setRemovingItemId] = useState<number | null>(null)

  // Dividir conta
  const [splitting,   setSplitting]   = useState(false)
  const [splitBy,     setSplitBy]     = useState('2')

  function applyStock(found: StockItem) {
    setStockId(String(found.id))
    setProdName(found.name)
    // Preenche preço unitário; quantidade fica para o usuário definir
    const unitPrice = found.sale_prices?.length
      ? (found.sale_prices[0].price / found.sale_prices[0].qty).toFixed(2)
      : found.cost_per_unit > 0 ? found.cost_per_unit.toFixed(2) : ''
    setPrice(unitPrice)
    setQty('1')
  }

  function handleCodeSearch(val: string) {
    setCodeSearch(val)
    const upper = val.toUpperCase().trim()
    if (!upper) return
    const found = stockItems.find(s => s.code?.toUpperCase() === upper)
    if (found) { applyStock(found); setCodeSearch('') }
  }

  function selectStock(id: string) {
    const found = stockItems.find(s => String(s.id) === id)
    if (found) applyStock(found)
  }

  async function handleAddItem() {
    setAddError(null)
    const qtyVal   = parseFloat(qty.replace(',', '.'))
    const priceVal = parseFloat(price.replace(',', '.'))
    if (!prodName.trim())              { setAddError('Informe o produto.'); return }
    if (!isFinite(qtyVal) || qtyVal <= 0) { setAddError('Quantidade inválida.'); return }
    if (!isFinite(priceVal) || priceVal < 0) { setAddError('Preço inválido.'); return }

    const dto: AddMesaItemDTO = {
      table_id:       table.id,
      stock_item_id:  stockId ? parseInt(stockId) : null,
      product_name:   prodName.trim(),
      quantity:       qtyVal,
      unit_price:     priceVal,
    }
    setSaving(true)
    const res = await window.fluxox.mesa.addItem(dto)
    setSaving(false)
    if (res.ok && res.data) {
      const newItem = res.data
      setItems(prev => [...prev, newItem])
      setTotal(prev => prev + newItem.total)
      setAddMode(false)
      setStockId(''); setProdName(''); setQty('1'); setPrice('')
      onRefresh()
    } else {
      setAddError(res.error ?? 'Erro ao adicionar.')
    }
  }

  async function handleRemoveItem(item: MesaItem) {
    await window.fluxox.mesa.removeItem(item.id)
    setItems(prev => prev.filter(i => i.id !== item.id))
    setTotal(prev => prev - item.total)
    setRemovingItemId(null)
    onRefresh()
  }

  async function handleClose() {
    setCloseError(null)
    if (items.length === 0) { setCloseError('Adicione pelo menos um item.'); return }
    const dto: CloseMesaDTO = { table_id: table.id, payment_method: payment }
    setSaving(true)
    const res = await window.fluxox.mesa.closeTable(dto)
    setSaving(false)
    if (res.ok) { onRefresh(); onClose() }
    else setCloseError(res.error ?? 'Erro ao fechar a conta.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh]">

        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 shrink-0">
          <div>
            <h2 className="font-semibold text-slate-100">{table.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aberta {table.opened_at ? new Date(table.opened_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
            </p>
          </div>
          <button onClick={() => { onRefresh(); onClose() }} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>

        {/* Lista de itens */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {items.length === 0 && (
            <p className="text-slate-500 text-sm text-center py-6">Nenhum item adicionado.</p>
          )}
          {items.map(it => (
            <div key={it.id} className="flex items-center gap-2 text-sm">
              <div className="flex-1 min-w-0">
                <span className="text-slate-200">{it.product_name}</span>
                <span className="text-slate-500 ml-2 text-xs">
                  {it.quantity % 1 === 0 ? it.quantity : it.quantity.toFixed(2)}× {fmt.format(it.unit_price)}
                </span>
              </div>
              <span className="font-medium text-slate-300 shrink-0">{fmt.format(it.total)}</span>
              {removingItemId === it.id ? (
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => handleRemoveItem(it)} className="text-[10px] px-1.5 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white">Sim</button>
                  <button onClick={() => setRemovingItemId(null)} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-600 text-slate-300">Não</button>
                </div>
              ) : (
                <button
                  onClick={() => setRemovingItemId(it.id)}
                  className="text-slate-500 hover:text-red-400 text-lg leading-none shrink-0 px-1"
                  title="Remover item"
                >×</button>
              )}
            </div>
          ))}
        </div>

        {/* Formulário de adicionar item */}
        {addMode ? (
          <div className="px-6 py-4 border-t border-slate-700 space-y-3 shrink-0">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Adicionar item</p>
            {/* Busca por código de transação */}
            <div className="relative">
              <input
                className="input uppercase pr-24"
                placeholder="Código (ex: ARR01) ou selecione abaixo"
                value={codeSearch}
                onChange={e => handleCodeSearch(e.target.value.toUpperCase())}
                autoFocus
              />
              {codeSearch && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                  {stockItems.find(s => s.code?.toUpperCase() === codeSearch.trim()) ? '✅' : '⌨️ digitando...'}
                </span>
              )}
            </div>
            <select className="input" value={stockId} onChange={e => selectStock(e.target.value)}>
              <option value="">— Estoque (opcional) —</option>
              {stockItems.filter(s => s.quantity > 0).map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.unit})</option>
              ))}
            </select>
            <input
              className="input"
              placeholder="Nome do produto *"
              value={prodName}
              onChange={e => setProdName(e.target.value)}
            />
            <div className="flex gap-2">
              <input
                className="input w-24 text-center"
                placeholder="Qtd"
                inputMode="decimal"
                value={qty}
                onChange={e => setQty(e.target.value.replace(/[^0-9.,]/g, ''))}
              />
              <input
                className="input flex-1"
                placeholder="Preço unit. (R$)"
                inputMode="decimal"
                value={price}
                onChange={e => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))}
              />
            </div>
            {/* Combos de venda do item selecionado */}
            {stockId && stockItems.find(s => String(s.id) === stockId)?.sale_prices?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {stockItems.find(s => String(s.id) === stockId)!.sale_prices!.map((sp, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => { setQty(String(sp.qty)); setPrice(String((sp.price / sp.qty).toFixed(2))) }}
                    className="text-xs px-2.5 py-1 rounded-full border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20"
                  >
                    {sp.qty}× por {fmt.format(sp.price)}
                  </button>
                ))}
              </div>
            ) : null}
            {addError && <p className="text-red-400 text-xs">{addError}</p>}
            <div className="flex gap-2">
              <button onClick={() => { setAddMode(false); setAddError(null) }} className="btn-ghost flex-1">Cancelar</button>
              <button onClick={handleAddItem} disabled={saving} className="btn-primary flex-1">
                {saving ? 'Adicionando...' : 'Adicionar'}
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 pt-2 pb-1 shrink-0">
            <button
              onClick={() => setAddMode(true)}
              className="w-full py-2 text-sm border border-dashed border-slate-600 text-slate-400 hover:border-indigo-500 hover:text-indigo-400 rounded-lg transition-colors"
            >
              + Adicionar item
            </button>
          </div>
        )}

        {/* Fechar conta */}
        {!addMode && (
          <div className="px-6 pt-3 pb-5 border-t border-slate-700 space-y-3 shrink-0">
            {/* Total + dividir */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Total da conta</span>
                <span className="text-xl font-bold text-slate-100">{fmt.format(total)}</span>
              </div>
              {/* Toggle dividir */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSplitting(p => !p)}
                  className="text-xs text-slate-500 hover:text-indigo-400 transition-colors"
                >
                  {splitting ? '▲ cancelar divisão' : '÷ Dividir conta'}
                </button>
                {splitting && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Dividir por</span>
                    <input
                      className="input w-14 text-center py-1 text-sm"
                      type="number"
                      min="2"
                      max="20"
                      value={splitBy}
                      onChange={e => setSplitBy(e.target.value)}
                    />
                    <span className="text-xs text-slate-400">pessoas</span>
                  </div>
                )}
              </div>
              {splitting && parseInt(splitBy) >= 2 && (
                <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-3 py-2 text-center">
                  <span className="text-xs text-slate-400">Por pessoa: </span>
                  <span className="text-base font-bold text-indigo-300">
                    {fmt.format(total / (parseInt(splitBy) || 1))}
                  </span>
                </div>
              )}
            </div>

            {!confirmClose && !closing ? (
              /* Etapa 1: botão de fechar conta */
              <button
                onClick={() => setConfirmClose(true)}
                disabled={items.length === 0}
                className="w-full btn-primary py-2.5 disabled:opacity-40"
              >
                💳 Fechar conta
              </button>
            ) : confirmClose && !closing ? (
              /* Etapa 2: confirmação */
              <div className="space-y-3">
                <div className="bg-slate-900/60 rounded-lg px-4 py-3 text-center">
                  <p className="text-sm text-slate-300">
                    Fechar a conta de <strong className="text-slate-100">{table.name}</strong>?
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Total: {fmt.format(total)}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmClose(false)} className="btn-ghost flex-1">Não</button>
                  <button onClick={() => setClosing(true)} className="btn-primary flex-1">
                    Sim, fechar
                  </button>
                </div>
              </div>
            ) : (
              /* Etapa 3: pagamento */
              <div className="space-y-3">
                <p className="text-xs text-slate-400 font-medium">Forma de pagamento</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map(m => (
                    <button
                      key={m}
                      onClick={() => setPayment(m)}
                      className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                        payment === m
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                          : 'border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >{PAYMENT_LABELS[m]}</button>
                  ))}
                </div>
                {closeError && <p className="text-red-400 text-xs">{closeError}</p>}
                <div className="flex gap-2">
                  <button onClick={() => { setClosing(false); setConfirmClose(false) }} className="btn-ghost flex-1">Cancelar</button>
                  <button onClick={handleClose} disabled={saving} className="btn-primary flex-1">
                    {saving ? 'Finalizando...' : '✅ Confirmar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Modal: Nova mesa ─────────────────────────────────────────────────────────

function NewTableModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name,   setName]   = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Nome obrigatório.'); return }
    setSaving(true)
    const res = await window.fluxox.mesa.createTable(name.trim())
    setSaving(false)
    if (res.ok) { onCreated(); onClose() }
    else setError(res.error ?? 'Erro ao criar.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Nova Mesa</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Nome da mesa *</label>
            <input
              className="input"
              placeholder="Ex: Mesa 1, Balcão, Terraço..."
              value={name}
              onChange={e => setName(e.target.value.slice(0, 50))}
              autoFocus
            />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Criando...' : 'Criar mesa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function MesasPage() {
  const [tables,     setTables]     = useState<MesaTable[]>([])
  const [stockItems, setStockItems] = useState<StockItem[]>([])
  const [loading,    setLoading]    = useState(true)
  const [showNew,    setShowNew]    = useState(false)
  const [comanda,    setComanda]    = useState<MesaTable | null>(null)
  const [removingId,    setRemovingId]    = useState<number | null>(null)
  const [removeErr,     setRemoveErr]     = useState<string | null>(null)
  const [cancellingId,  setCancellingId]  = useState<number | null>(null)
  const [cancelReason,  setCancelReason]  = useState('')
  const [cancelSaving,  setCancelSaving]  = useState(false)

  async function load() {
    const [tRes, sRes] = await Promise.all([
      window.fluxox.mesa.listTables(),
      window.fluxox.stock.listItems(),
    ])
    if (tRes.ok && tRes.data) setTables(tRes.data)
    if (sRes.ok && sRes.data) setStockItems(sRes.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleOpen(table: MesaTable) {
    if (table.status === 'livre') {
      const res = await window.fluxox.mesa.openTable(table.id)
      if (res.ok && res.data) setComanda(res.data)
    } else {
      setComanda(table)
    }
  }

  async function handleRemove(table: MesaTable) {
    setRemoveErr(null)
    const res = await window.fluxox.mesa.removeTable(table.id)
    if (res.ok) { setRemovingId(null); load() }
    else { setRemoveErr(res.error ?? 'Erro ao excluir.') }
  }

  const livres   = tables.filter(t => t.status === 'livre').length
  const ocupadas = tables.filter(t => t.status === 'ocupada').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Mesas</h1>
          {!loading && (
            <p className="text-xs text-slate-500 mt-0.5">
              {ocupadas} ocupada{ocupadas !== 1 ? 's' : ''} · {livres} livre{livres !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <button onClick={() => setShowNew(true)} className="btn-primary">+ Nova mesa</button>
      </div>

      {loading && (
        <div className="card text-center py-12 text-slate-500">Carregando...</div>
      )}

      {!loading && tables.length === 0 && (
        <div className="card text-center py-16 text-slate-500">
          <p className="text-4xl mb-3">🍽️</p>
          <p className="font-medium">Nenhuma mesa cadastrada.</p>
          <p className="text-sm mt-1">Crie mesas para começar a registrar consumações.</p>
          <button onClick={() => setShowNew(true)} className="btn-primary mt-4">+ Criar primeira mesa</button>
        </div>
      )}

      {/* Grid de mesas */}
      {!loading && tables.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {tables.map(table => {
            const isOcupada    = table.status === 'ocupada'
            const isCancelling = cancellingId === table.id
            return (
              <div
                key={table.id}
                className={`card cursor-pointer transition-all hover:scale-[1.02] select-none relative group ${
                  isOcupada
                    ? 'border-orange-500/40 bg-orange-500/5'
                    : 'border-slate-700 hover:border-slate-500'
                }`}
                onClick={() => { if (!isCancelling && removingId !== table.id) handleOpen(table) }}
              >
                {/* Overlay: cancelar consumação com motivo */}
                {isCancelling && (
                  <div
                    className="absolute inset-0 bg-slate-900/95 rounded-xl flex flex-col items-center justify-center gap-3 p-4 z-10"
                    onClick={e => e.stopPropagation()}
                  >
                    <p className="text-sm text-slate-200 font-medium text-center">Cancelar consumação?</p>
                    <p className="text-xs text-slate-500 text-center">Os itens serão removidos e a mesa voltará para livre.</p>
                    <input
                      className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-red-500"
                      placeholder="Motivo (opcional)"
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      autoFocus
                    />
                    <div className="flex gap-2 w-full">
                      <button
                        onClick={() => { setCancellingId(null); setCancelReason('') }}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600"
                      >Não</button>
                      <button
                        onClick={async () => {
                          setCancelSaving(true)
                          const res = await window.fluxox.mesa.cancelTable(table.id, cancelReason.trim() || undefined)
                          setCancelSaving(false)
                          if (res.ok) { setCancellingId(null); setCancelReason(''); load() }
                        }}
                        disabled={cancelSaving}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-medium"
                      >{cancelSaving ? '...' : 'Cancelar'}</button>
                    </div>
                  </div>
                )}

                {/* Badge de status + X */}
                <div className="flex items-start justify-between mb-2">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                    isOcupada
                      ? 'bg-orange-500/20 text-orange-400'
                      : 'bg-green-500/20 text-green-400'
                  }`}>
                    {isOcupada ? 'Ocupada' : 'Livre'}
                  </span>
                  {isOcupada && (
                    <button
                      onClick={e => { e.stopPropagation(); setCancellingId(table.id); setCancelReason(''); setRemovingId(null) }}
                      className="text-slate-600 hover:text-red-400 text-base leading-none transition-colors"
                      title="Cancelar consumação"
                    >✕</button>
                  )}
                </div>

                <div className="text-3xl mb-2">{isOcupada ? '🍽️' : '⬜'}</div>
                <p className="font-semibold text-slate-100 text-sm">{table.name}</p>

                {isOcupada && (
                  <>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {table.items.length} {table.items.length === 1 ? 'item' : 'itens'}
                    </p>
                    <p className="text-base font-bold text-orange-400 mt-1">{fmt.format(table.total)}</p>
                  </>
                )}

                {!isOcupada && (
                  <p className="text-xs text-slate-500 mt-0.5">Toque para abrir</p>
                )}

                {/* Botão excluir (só mesas livres) — confirmação inline */}
                {!isOcupada && removingId !== table.id && (
                  <button
                    onClick={e => { e.stopPropagation(); setRemovingId(table.id); setRemoveErr(null) }}
                    className="absolute bottom-2 right-2 text-slate-700 hover:text-red-400 text-sm opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Excluir mesa"
                  >🗑</button>
                )}
                {!isOcupada && removingId === table.id && (
                  <div
                    className="absolute inset-0 bg-slate-900/90 rounded-xl flex flex-col items-center justify-center gap-2 p-3"
                    onClick={e => e.stopPropagation()}
                  >
                    <p className="text-xs text-slate-300 text-center">Excluir "{table.name}"?</p>
                    {removeErr && <p className="text-red-400 text-[10px] text-center">{removeErr}</p>}
                    <div className="flex gap-2">
                      <button onClick={() => { setRemovingId(null); setRemoveErr(null) }} className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-300 hover:bg-slate-600">Não</button>
                      <button onClick={() => handleRemove(table)} className="text-xs px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white">Sim</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modais */}
      {showNew && (
        <NewTableModal
          onClose={() => setShowNew(false)}
          onCreated={load}
        />
      )}
      {comanda && (
        <ComandaModal
          table={comanda}
          stockItems={stockItems}
          onClose={() => setComanda(null)}
          onRefresh={load}
        />
      )}
    </div>
  )
}
