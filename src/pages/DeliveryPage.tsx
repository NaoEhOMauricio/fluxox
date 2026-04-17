import { useEffect, useState } from 'react'
import type {
  DeliveryOrder, DeliveryItem, DeliveryStatus,
  AddDeliveryItemDTO, CloseDeliveryOrderDTO,
  StockItem, PaymentMethod, Client,
} from '../utils/types'

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  dinheiro:       'Dinheiro',
  pix:            'Pix',
  cartao_credito: 'Cartão Crédito',
  cartao_debito:  'Cartão Débito',
}

const STATUS_CONFIG: Record<DeliveryStatus, { label: string; color: string; badge: string; icon: string }> = {
  pendente:   { label: 'Pendente',        color: 'border-yellow-500/40 bg-yellow-500/5',  badge: 'bg-yellow-500/20 text-yellow-400',  icon: '🕐' },
  em_preparo: { label: 'Em Preparo',      color: 'border-blue-500/40 bg-blue-500/5',      badge: 'bg-blue-500/20 text-blue-400',      icon: '🍳' },
  saiu:       { label: 'Saiu p/ Entrega', color: 'border-indigo-500/40 bg-indigo-500/5',  badge: 'bg-indigo-500/20 text-indigo-400',  icon: '🛵' },
  entregue:   { label: 'Entregue',        color: 'border-green-500/40 bg-green-500/5',    badge: 'bg-green-500/20 text-green-400',    icon: '✅' },
  cancelado:  { label: 'Cancelado',       color: 'border-slate-700 bg-slate-800',         badge: 'bg-slate-700 text-slate-400',       icon: '❌' },
}

const STATUS_PIPELINE: DeliveryStatus[] = ['pendente', 'em_preparo', 'saiu']

function nextStatus(s: DeliveryStatus): DeliveryStatus | null {
  const idx = STATUS_PIPELINE.indexOf(s)
  return idx >= 0 && idx < STATUS_PIPELINE.length - 1 ? STATUS_PIPELINE[idx + 1] : null
}

// ─── Modal: Detalhes do pedido ────────────────────────────────────────────────

function OrderModal({ order, stockItems, onClose, onRefresh }: {
  order:      DeliveryOrder
  stockItems: StockItem[]
  onClose:    () => void
  onRefresh:  () => Promise<void>
}) {
  const [items,           setItems]           = useState<DeliveryItem[]>(order.items)
  const [total,           setTotal]           = useState(order.total)
  const [deliveryFee]                         = useState(order.delivery_fee ?? 0)
  const [status,          setStatus]          = useState<DeliveryStatus>(order.status)
  const [addMode,         setAddMode]         = useState(false)
  const [closing,         setClosing]         = useState(false)
  const [confirming,      setConfirming]      = useState(false)
  const [confirmingAdv,   setConfirmingAdv]   = useState(false)
  const [payment,         setPayment]         = useState<PaymentMethod>('dinheiro')
  const [saving,          setSaving]          = useState(false)
  const [addError,        setAddError]        = useState<string | null>(null)
  const [closeError,      setCloseError]      = useState<string | null>(null)

  // add item form
  const [codeSearch, setCodeSearch] = useState('')
  const [stockId,    setStockId]    = useState('')
  const [prodName,   setProdName]   = useState('')
  const [qty,        setQty]        = useState('1')
  const [price,      setPrice]      = useState('')

  // dividir conta
  const [splitting, setSplitting] = useState(false)
  const [splitBy,   setSplitBy]   = useState('2')

  const isFinished = status === 'entregue' || status === 'cancelado'
  const cfg        = STATUS_CONFIG[status]
  const grandTotal = total + deliveryFee

  function applyStock(found: StockItem) {
    setStockId(String(found.id))
    setProdName(found.name)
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
    if (!prodName.trim())                    { setAddError('Informe o produto.'); return }
    if (!isFinite(qtyVal)   || qtyVal <= 0)  { setAddError('Quantidade inválida.'); return }
    if (!isFinite(priceVal) || priceVal < 0) { setAddError('Preço inválido.'); return }

    const dto: AddDeliveryItemDTO = {
      order_id:      order.id,
      stock_item_id: stockId ? parseInt(stockId) : null,
      product_name:  prodName.trim(),
      quantity:      qtyVal,
      unit_price:    priceVal,
    }
    setSaving(true)
    const res = await window.fluxox.delivery.addItem(dto)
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

  async function handleRemoveItem(item: DeliveryItem) {
    const res = await window.fluxox.delivery.removeItem(item.id)
    if (res.ok) {
      setItems(prev => prev.filter(i => i.id !== item.id))
      setTotal(prev => prev - item.total)
      onRefresh()
    }
  }

  async function handleAdvanceStatus() {
    const next = nextStatus(status)
    if (!next) return
    setSaving(true)
    const res = await window.fluxox.delivery.updateStatus(order.id, next)
    setSaving(false)
    if (res.ok && res.data) { setStatus(res.data.status); setConfirmingAdv(false); await onRefresh() }
  }

  async function handleClose() {
    setCloseError(null)
    if (items.length === 0) { setCloseError('Adicione pelo menos um item.'); return }
    const dto: CloseDeliveryOrderDTO = { order_id: order.id, payment_method: payment }
    setSaving(true)
    const res = await window.fluxox.delivery.close(dto)
    setSaving(false)
    if (res.ok) { await onRefresh(); onClose() }
    else setCloseError(res.error ?? 'Erro ao finalizar.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh]">

        {/* Cabeçalho */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-700 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                {cfg.icon} {cfg.label}
              </span>
            </div>
            <h2 className="font-semibold text-slate-100 mt-1 truncate">{order.client_name}</h2>
            {order.address && (
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                <span>📍</span><span className="truncate">{order.address}</span>
              </p>
            )}
            {order.notes && (
              <p className="text-xs text-slate-600 mt-0.5 italic truncate">{order.notes}</p>
            )}
          </div>
          <button onClick={async () => { await onRefresh(); onClose() }} className="text-slate-400 hover:text-slate-100 text-xl leading-none ml-3 shrink-0">&times;</button>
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
              {!isFinished && (
                <button
                  onClick={() => handleRemoveItem(it)}
                  className="text-slate-500 hover:text-red-400 text-lg leading-none shrink-0 px-1"
                  title="Remover item"
                >×</button>
              )}
            </div>
          ))}
        </div>

        {/* Formulário de adicionar item */}
        {!isFinished && addMode && (
          <div className="px-6 py-4 border-t border-slate-700 space-y-3 shrink-0">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Adicionar item</p>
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
                  {stockItems.find(s => s.code?.toUpperCase() === codeSearch.trim()) ? '✅' : '⌨️'}
                </span>
              )}
            </div>
            <select className="input" value={stockId} onChange={e => selectStock(e.target.value)}>
              <option value="">— Estoque (opcional) —</option>
              {stockItems.filter(s => s.quantity > 0).map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.unit})</option>
              ))}
            </select>
            <input className="input" placeholder="Nome do produto *" value={prodName}
              onChange={e => setProdName(e.target.value)} />
            <div className="flex gap-2">
              <input className="input w-24 text-center" placeholder="Qtd" inputMode="decimal"
                value={qty} onChange={e => setQty(e.target.value.replace(/[^0-9.,]/g, ''))} />
              <input className="input flex-1" placeholder="Preço unit. (R$)" inputMode="decimal"
                value={price} onChange={e => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))} />
            </div>
            {stockId && stockItems.find(s => String(s.id) === stockId)?.sale_prices?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {stockItems.find(s => String(s.id) === stockId)!.sale_prices!.map((sp, i) => (
                  <button key={i} type="button"
                    onClick={() => { setQty(String(sp.qty)); setPrice(String((sp.price / sp.qty).toFixed(2))) }}
                    className="text-xs px-2.5 py-1 rounded-full border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20">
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
        )}

        {/* Botão adicionar item */}
        {!isFinished && !addMode && (
          <div className="px-6 pt-2 pb-1 shrink-0">
            <button onClick={() => setAddMode(true)}
              className="w-full py-2 text-sm border border-dashed border-slate-600 text-slate-400 hover:border-indigo-500 hover:text-indigo-400 rounded-lg transition-colors">
              + Adicionar item
            </button>
          </div>
        )}

        {/* Rodapé: total + ações */}
        {!addMode && (
          <div className="px-6 pt-3 pb-5 border-t border-slate-700 space-y-3 shrink-0">
            {/* Total */}
            <div className="space-y-1">
              {deliveryFee > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Subtotal dos itens</span>
                  <span>{fmt.format(total)}</span>
                </div>
              )}
              {deliveryFee > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>🛵 Taxa de entrega</span>
                  <span>{fmt.format(deliveryFee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Total do pedido</span>
                <span className="text-xl font-bold text-slate-100">{fmt.format(grandTotal)}</span>
              </div>
              {!isFinished && (
                <div className="flex items-center justify-between">
                  <button onClick={() => setSplitting(p => !p)}
                    className="text-xs text-slate-500 hover:text-indigo-400 transition-colors">
                    {splitting ? '▲ cancelar divisão' : '÷ Dividir conta'}
                  </button>
                  {splitting && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Dividir por</span>
                      <input className="input w-14 text-center py-1 text-sm" type="number"
                        min="2" max="20" value={splitBy} onChange={e => setSplitBy(e.target.value)} />
                      <span className="text-xs text-slate-400">pessoas</span>
                    </div>
                  )}
                </div>
              )}
              {splitting && parseInt(splitBy) >= 2 && (
                <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-3 py-2 text-center">
                  <span className="text-xs text-slate-400">Por pessoa: </span>
                  <span className="text-base font-bold text-indigo-300">
                    {fmt.format(grandTotal / (parseInt(splitBy) || 1))}
                  </span>
                </div>
              )}
            </div>

            {isFinished ? (
              <div className="text-center text-sm text-slate-500 py-2">
                {status === 'entregue' ? '✅ Pedido entregue e venda registrada.' : '❌ Pedido cancelado.'}
                {status === 'cancelado' && order.cancel_reason && (
                  <p className="text-xs text-slate-600 mt-1 italic">Motivo: {order.cancel_reason}</p>
                )}
              </div>
            ) : confirmingAdv ? (
              /* Confirmação de avanço de status */
              <div className="space-y-3">
                <div className="bg-slate-900/60 rounded-lg px-4 py-3 text-center">
                  <p className="text-sm text-slate-300">
                    Avançar para <strong className="text-indigo-300">{STATUS_CONFIG[nextStatus(status)!]?.label}</strong>?
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmingAdv(false)} className="btn-ghost flex-1">Não</button>
                  <button onClick={handleAdvanceStatus} disabled={saving}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors">
                    {saving ? 'Avançando...' : 'Sim, avançar'}
                  </button>
                </div>
              </div>
            ) : !closing ? (
              <div className="space-y-2">
                {nextStatus(status) && (
                  <button onClick={() => setConfirmingAdv(true)} disabled={saving}
                    className="w-full py-2.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 text-sm font-medium transition-colors disabled:opacity-40">
                    {STATUS_CONFIG[nextStatus(status)!].icon} Avançar para {STATUS_CONFIG[nextStatus(status)!].label}
                  </button>
                )}
                <button onClick={() => setClosing(true)} disabled={items.length === 0}
                  className="w-full btn-primary py-2.5 disabled:opacity-40">
                  💳 Finalizar entrega
                </button>
              </div>
            ) : confirming ? (
              /* Etapa 3: confirmação final */
              <div className="space-y-3">
                <div className="bg-slate-900/60 rounded-lg p-4 space-y-2 text-sm">
                  <p className="text-slate-300 font-semibold text-center mb-3">Tudo certo com o pedido?</p>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Cliente</span>
                    <span className="text-slate-200 font-medium">{order.client_name}</span>
                  </div>
                  {order.address && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Endereço</span>
                      <span className="text-slate-200 text-right max-w-[60%]">{order.address}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-700 pt-2 space-y-1">
                    {items.map(it => (
                      <div key={it.id} className="flex justify-between text-xs">
                        <span className="text-slate-400 truncate max-w-[60%]">
                          {it.quantity % 1 === 0 ? it.quantity : it.quantity.toFixed(2)}× {it.product_name}
                        </span>
                        <span className="text-slate-300">{fmt.format(it.total)}</span>
                      </div>
                    ))}
                    {deliveryFee > 0 && (
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">🛵 Taxa de entrega</span>
                        <span className="text-slate-300">{fmt.format(deliveryFee)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between text-xs border-t border-slate-700 pt-2">
                    <span className="text-slate-500">Pagamento</span>
                    <span className="text-slate-200">{PAYMENT_LABELS[payment]}</span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-slate-700 pt-2">
                    <span className="text-slate-300">Total</span>
                    <span className="text-green-400">{fmt.format(grandTotal)}</span>
                  </div>
                </div>
                {closeError && <p className="text-red-400 text-xs">{closeError}</p>}
                <div className="flex gap-2">
                  <button onClick={() => setConfirming(false)} className="btn-ghost flex-1">Voltar</button>
                  <button onClick={handleClose} disabled={saving} className="btn-primary flex-1">
                    {saving ? 'Finalizando...' : '✅ Confirmar entrega'}
                  </button>
                </div>
              </div>
            ) : (
              /* Etapa 2: forma de pagamento */
              <div className="space-y-3">
                <p className="text-xs text-slate-400 font-medium">Forma de pagamento</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map(m => (
                    <button key={m} onClick={() => setPayment(m)}
                      className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                        payment === m
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                          : 'border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}>{PAYMENT_LABELS[m]}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setClosing(false)} className="btn-ghost flex-1">Cancelar</button>
                  <button onClick={() => setConfirming(true)} className="btn-primary flex-1">
                    Revisar pedido →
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

// ─── Modal: Novo pedido ────────────────────────────────────────────────────────

function NewOrderModal({ clients, onClose, onCreated }: {
  clients:   Client[]
  onClose:   () => void
  onCreated: (order: DeliveryOrder) => void
}) {
  const [clientId,     setClientId]     = useState('')
  const [clientName,   setClientName]   = useState('')
  const [address,      setAddress]      = useState('')
  const [notes,        setNotes]        = useState('')
  const [deliveryFee,  setDeliveryFee]  = useState('')
  const [entregador,   setEntregador]   = useState('')
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState<string | null>(null)

  function selectClient(id: string) {
    setClientId(id)
    if (!id) { setClientName(''); setAddress(''); return }
    const c = clients.find(cl => String(cl.id) === id)
    if (c) { setClientName(c.name); setAddress(c.address ?? '') }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!clientName.trim()) { setError('Nome do cliente obrigatório.'); return }
    const fee = parseFloat(deliveryFee.replace(',', '.')) || 0

    setSaving(true)
    const res = await window.fluxox.delivery.create({
      client_id:    clientId ? parseInt(clientId) : null,
      client_name:  clientName.trim(),
      address:      address.trim(),
      notes:        notes.trim() || undefined,
      delivery_fee: fee > 0 ? fee : undefined,
      entregador:   entregador.trim() || undefined,
    })
    setSaving(false)
    if (res.ok && res.data) { onCreated(res.data); onClose() }
    else setError(res.error ?? 'Erro ao criar pedido.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">🛵 Novo Pedido Delivery</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {clients.length > 0 && (
            <div>
              <label className="label">Cliente cadastrado</label>
              <select className="input" value={clientId} onChange={e => selectClient(e.target.value)}>
                <option value="">— Selecionar cliente (opcional) —</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label">Nome *</label>
            <input className="input" placeholder="Nome do cliente"
              value={clientName} onChange={e => setClientName(e.target.value.slice(0, 150))} autoFocus={!clients.length} />
          </div>
          <div>
            <label className="label">Endereço de entrega</label>
            <input className="input" placeholder="Rua, número, bairro..."
              value={address} onChange={e => setAddress(e.target.value.slice(0, 300))} />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="label">Taxa de entrega (R$)</label>
              <input className="input" placeholder="0,00" inputMode="decimal"
                value={deliveryFee} onChange={e => setDeliveryFee(e.target.value.replace(/[^0-9.,]/g, ''))} />
            </div>
          </div>
          <div>
            <label className="label">Entregador</label>
            <input className="input" placeholder="Nome do entregador (opcional)"
              value={entregador} onChange={e => setEntregador(e.target.value.slice(0, 100))} />
          </div>
          <div>
            <label className="label">Observações</label>
            <textarea className="input resize-none" rows={2} placeholder="Ex: sem cebola, interfone 201..."
              value={notes} onChange={e => setNotes(e.target.value.slice(0, 500))} />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Criando...' : 'Criar pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Página principal ─────────────────────────────────────────────────────────

type FilterTab = 'ativos' | DeliveryStatus | 'historico'

export default function DeliveryPage() {
  const [orders,     setOrders]     = useState<DeliveryOrder[]>([])
  const [stockItems, setStockItems] = useState<StockItem[]>([])
  const [clients,    setClients]    = useState<Client[]>([])
  const [loading,    setLoading]    = useState(true)
  const [showNew,    setShowNew]    = useState(false)
  const [selected,   setSelected]   = useState<DeliveryOrder | null>(null)
  const [filter,     setFilter]     = useState<FilterTab>('ativos')

  // Confirmação de avanço de status no card
  const [confirmingAdvId, setConfirmingAdvId] = useState<number | null>(null)

  // Cancelamento com motivo no card
  const [cancellingId,     setCancellingId]     = useState<number | null>(null)
  const [cancelReason,     setCancelReason]     = useState('')
  const [cancelSaving,     setCancelSaving]     = useState(false)

  // Histórico — pesquisa e filtros
  const [histSearch,      setHistSearch]      = useState('')
  const [histSort,        setHistSort]        = useState<'recente' | 'antigo'>('recente')
  const [histPayment,     setHistPayment]     = useState<PaymentMethod | ''>('')
  const [histEntregador,  setHistEntregador]  = useState('')
  const [histDate,        setHistDate]        = useState('')
  const [histExpanded,    setHistExpanded]    = useState<number | null>(null)

  async function load() {
    const [oRes, sRes, cRes] = await Promise.all([
      window.fluxox.delivery.list(),
      window.fluxox.stock.listItems(),
      window.fluxox.clients.list(),
    ])
    if (oRes.ok && oRes.data != null) setOrders(oRes.data)
    if (sRes.ok && sRes.data != null) setStockItems(sRes.data)
    if (cRes.ok && cRes.data != null) setClients(cRes.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  // Cancela pedido com motivo
  async function handleCancel(order: DeliveryOrder) {
    setCancelSaving(true)
    const res = await window.fluxox.delivery.cancel(order.id, cancelReason.trim() || undefined)
    setCancelSaving(false)
    if (res.ok) {
      setCancellingId(null)
      setCancelReason('')
      load()
    }
  }

  // Filtragem das tabs ativas
  const activeOrders = orders.filter(o => o.status !== 'entregue' && o.status !== 'cancelado')
  const filtered = filter === 'ativos'
    ? activeOrders
    : filter === 'historico'
      ? [] // tratado separado
      : orders.filter(o => o.status === filter)

  // Histórico filtrado + ordenado
  const histOrders = orders
    .filter(o => o.status === 'entregue' || o.status === 'cancelado')
    .filter(o => !histSearch      || o.client_name.toLowerCase().includes(histSearch.toLowerCase()))
    .filter(o => !histPayment     || o.payment_method === histPayment)
    .filter(o => !histEntregador  || (o.entregador ?? '').toLowerCase().includes(histEntregador.toLowerCase()))
    .filter(o => !histDate        || o.created_at.startsWith(histDate))
    .sort((a, b) => histSort === 'recente'
      ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      : new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )

  const countByStatus = (s: DeliveryStatus) => orders.filter(o => o.status === s).length

  const TABS: { key: FilterTab; label: string; icon: string }[] = [
    { key: 'ativos',     label: 'Ativos',    icon: '🔴' },
    { key: 'pendente',   label: 'Pendente',  icon: '🕐' },
    { key: 'em_preparo', label: 'Em Preparo',icon: '🍳' },
    { key: 'saiu',       label: 'Saiu',      icon: '🛵' },
    { key: 'historico',  label: 'Histórico', icon: '📋' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Delivery</h1>
          {!loading && (
            <p className="text-xs text-slate-500 mt-0.5">
              {activeOrders.length} ativo{activeOrders.length !== 1 ? 's' : ''} · {countByStatus('entregue')} entregue{countByStatus('entregue') !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <button onClick={() => setShowNew(true)} className="btn-primary">+ Novo pedido</button>
      </div>

      {/* Tabs de filtro */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(tab => {
          const count = tab.key === 'ativos'
            ? activeOrders.length
            : tab.key === 'historico'
              ? (countByStatus('entregue') + countByStatus('cancelado'))
              : countByStatus(tab.key as DeliveryStatus)
          return (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                filter === tab.key
                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                  : 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
              {count > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                  filter === tab.key ? 'bg-indigo-500/20 text-indigo-300' : 'bg-slate-700 text-slate-400'
                }`}>{count}</span>
              )}
            </button>
          )
        })}
      </div>

      {loading && (
        <div className="card text-center py-12 text-slate-500">Carregando...</div>
      )}

      {/* ─── Aba Histórico ─── */}
      {!loading && filter === 'historico' && (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <input className="input pr-8" placeholder="🔍 Cliente..."
                value={histSearch} onChange={e => setHistSearch(e.target.value)} />
              {histSearch && <button onClick={() => setHistSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 text-lg">×</button>}
            </div>
            <div className="relative">
              <input className="input pr-8" placeholder="🛵 Entregador..."
                value={histEntregador} onChange={e => setHistEntregador(e.target.value)} />
              {histEntregador && <button onClick={() => setHistEntregador('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 text-lg">×</button>}
            </div>
            <div className="relative">
              <select className="input" value={histPayment} onChange={e => setHistPayment(e.target.value as PaymentMethod | '')}>
                <option value="">💳 Todos os pagamentos</option>
                {(Object.entries(PAYMENT_LABELS) as [PaymentMethod, string][]).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-1 items-center">
              <input type="date" className="input flex-1 text-sm" value={histDate}
                onChange={e => setHistDate(e.target.value)} />
              {histDate && <button onClick={() => setHistDate('')}
                className="text-slate-400 hover:text-slate-100 text-lg px-1">×</button>}
            </div>
          </div>

          {/* Ordenação + resumo */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-xs text-slate-500">
              {histOrders.length} resultado{histOrders.length !== 1 ? 's' : ''}
              {histOrders.filter(o => o.status === 'entregue').length > 0 && (
                <span className="ml-2 text-green-400 font-medium">
                  · Total: {fmt.format(histOrders.filter(o => o.status === 'entregue').reduce((s, o) => s + o.total + (o.delivery_fee ?? 0), 0))}
                </span>
              )}
            </p>
            <div className="flex gap-1 border border-slate-700 rounded-lg overflow-hidden text-xs">
              <button onClick={() => setHistSort('recente')}
                className={`px-3 py-2 transition-colors ${histSort === 'recente' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                Mais recente</button>
              <button onClick={() => setHistSort('antigo')}
                className={`px-3 py-2 transition-colors ${histSort === 'antigo' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                Mais antigo</button>
            </div>
          </div>

          {histOrders.length === 0 ? (
            <div className="card text-center py-12 text-slate-500">
              <p className="text-3xl mb-2">📋</p>
              <p>{histSearch || histEntregador || histPayment || histDate ? 'Nenhum resultado.' : 'Sem pedidos no histórico ainda.'}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {histOrders.map(order => {
                const cfg        = STATUS_CONFIG[order.status]
                const grandTotal = order.total + (order.delivery_fee ?? 0)
                const isExpanded = histExpanded === order.id
                return (
                  <div key={order.id} className={`card cursor-pointer ${cfg.color}`}
                    onClick={() => setHistExpanded(isExpanded ? null : order.id)}>
                    {/* Linha principal */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                            {cfg.icon} {cfg.label}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(order.created_at).toLocaleDateString('pt-BR')} · {new Date(order.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {order.entregador && (
                            <span className="text-xs text-indigo-400">🛵 {order.entregador}</span>
                          )}
                        </div>
                        <p className="font-medium text-slate-200 truncate">{order.client_name}</p>
                        {order.address && <p className="text-xs text-slate-500 truncate">📍 {order.address}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`font-bold text-base ${order.status === 'entregue' ? 'text-green-400' : 'text-slate-500'}`}>
                          {fmt.format(grandTotal)}
                        </p>
                        {order.payment_method && (
                          <p className="text-xs text-slate-500">{PAYMENT_LABELS[order.payment_method]}</p>
                        )}
                        <p className="text-xs text-slate-600">{isExpanded ? '▲' : '▼'} detalhes</p>
                      </div>
                    </div>

                    {/* Detalhes expandidos */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-700 space-y-2" onClick={e => e.stopPropagation()}>
                        {/* Itens entregues */}
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Itens</p>
                        {order.items.length === 0 ? (
                          <p className="text-xs text-slate-600 italic">Nenhum item registrado.</p>
                        ) : (
                          <div className="space-y-1">
                            {order.items.map(it => (
                              <div key={it.id} className="flex justify-between text-xs">
                                <span className="text-slate-400">
                                  {it.quantity % 1 === 0 ? it.quantity : it.quantity.toFixed(2)}× {it.product_name}
                                </span>
                                <span className="text-slate-300">{fmt.format(it.total)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {/* Resumo financeiro */}
                        <div className="border-t border-slate-700 pt-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Subtotal produtos</span>
                            <span className="text-slate-300">{fmt.format(order.total)}</span>
                          </div>
                          {(order.delivery_fee ?? 0) > 0 && (
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-500">Taxa de entrega</span>
                              <span className="text-slate-300">{fmt.format(order.delivery_fee ?? 0)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-400">Total pago</span>
                            <span className={order.status === 'entregue' ? 'text-green-400' : 'text-slate-500'}>
                              {fmt.format(grandTotal)}
                            </span>
                          </div>
                        </div>
                        {/* Info entregador */}
                        {order.entregador && (
                          <div className="flex justify-between text-xs pt-1 border-t border-slate-700">
                            <span className="text-slate-500">Entregador</span>
                            <span className="text-indigo-400 font-medium">🛵 {order.entregador}</span>
                          </div>
                        )}
                        {order.cancel_reason && (
                          <div className="flex justify-between text-xs pt-1 border-t border-slate-700">
                            <span className="text-slate-500">Motivo cancelamento</span>
                            <span className="text-red-400 italic max-w-[60%] text-right">{order.cancel_reason}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Tabs normais ─── */}
      {!loading && filter !== 'historico' && filtered.length === 0 && (
        <div className="card text-center py-16 text-slate-500">
          <p className="text-4xl mb-3">🛵</p>
          <p className="font-medium">
            {filter === 'ativos' ? 'Nenhum pedido ativo.' : `Nenhum pedido ${STATUS_CONFIG[filter as DeliveryStatus]?.label.toLowerCase() ?? ''}.`}
          </p>
          {filter === 'ativos' && (
            <>
              <p className="text-sm mt-1">Crie um pedido para começar.</p>
              <button onClick={() => setShowNew(true)} className="btn-primary mt-4">+ Criar primeiro pedido</button>
            </>
          )}
        </div>
      )}

      {/* Grid de pedidos */}
      {!loading && filter !== 'historico' && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(order => {
            const cfg    = STATUS_CONFIG[order.status]
            const next   = nextStatus(order.status)
            const isConfirmingAdv = confirmingAdvId === order.id
            const isCancelling    = cancellingId === order.id
            const grandTotal      = order.total + (order.delivery_fee ?? 0)

            return (
              <div
                key={order.id}
                className={`card cursor-pointer transition-all hover:scale-[1.01] select-none relative ${cfg.color}`}
                onClick={() => {
                  if (isConfirmingAdv || isCancelling) return
                  setSelected(order)
                }}
              >
                {/* Overlay: confirmar avanço de status */}
                {isConfirmingAdv && (
                  <div
                    className="absolute inset-0 bg-slate-900/92 rounded-xl flex flex-col items-center justify-center gap-3 p-4 z-10"
                    onClick={e => e.stopPropagation()}
                  >
                    <p className="text-sm text-slate-200 text-center font-medium">
                      Avançar para<br/>
                      <span className="text-indigo-300">{STATUS_CONFIG[next!].icon} {STATUS_CONFIG[next!].label}</span>?
                    </p>
                    <div className="flex gap-2 w-full">
                      <button
                        onClick={() => setConfirmingAdvId(null)}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600"
                      >Não</button>
                      <button
                        onClick={async e => {
                          e.stopPropagation()
                          const res = await window.fluxox.delivery.updateStatus(order.id, next!)
                          if (res.ok) { setConfirmingAdvId(null); load() }
                        }}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
                      >Sim</button>
                    </div>
                  </div>
                )}

                {/* Overlay: cancelar com motivo */}
                {isCancelling && (
                  <div
                    className="absolute inset-0 bg-slate-900/92 rounded-xl flex flex-col items-center justify-center gap-3 p-4 z-10"
                    onClick={e => e.stopPropagation()}
                  >
                    <p className="text-sm text-slate-200 font-medium text-center">Cancelar pedido?</p>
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
                        onClick={() => handleCancel(order)}
                        disabled={cancelSaving}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-medium"
                      >{cancelSaving ? '...' : 'Cancelar pedido'}</button>
                    </div>
                  </div>
                )}

                {/* Badge + hora + X */}
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                    {cfg.icon} {cfg.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">
                      {new Date(order.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {order.status !== 'entregue' && order.status !== 'cancelado' && (
                      <button
                        onClick={e => { e.stopPropagation(); setCancellingId(order.id); setCancelReason('') }}
                        className="text-slate-600 hover:text-red-400 text-base leading-none transition-colors"
                        title="Cancelar pedido"
                      >✕</button>
                    )}
                  </div>
                </div>

                {/* Cliente */}
                <p className="font-semibold text-slate-100 text-sm truncate">{order.client_name}</p>
                {order.address && (
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                    <span>📍</span><span className="truncate">{order.address}</span>
                  </p>
                )}

                {/* Itens + total */}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-slate-500">
                    {order.items.length} {order.items.length === 1 ? 'item' : 'itens'}
                    {order.delivery_fee > 0 && <span className="ml-1 text-slate-600">· 🛵 {fmt.format(order.delivery_fee)}</span>}
                  </span>
                  <span className={`text-base font-bold ${order.status === 'entregue' ? 'text-green-400' : 'text-slate-100'}`}>
                    {fmt.format(grandTotal)}
                  </span>
                </div>

                {/* Avançar status — com confirmação */}
                {next && !isCancelling && !isConfirmingAdv && (
                  <button
                    onClick={e => { e.stopPropagation(); setConfirmingAdvId(order.id); setCancellingId(null) }}
                    className="mt-3 w-full py-1.5 text-xs border border-dashed border-slate-600 text-slate-400 hover:border-indigo-500 hover:text-indigo-400 rounded-lg transition-colors"
                  >
                    → {STATUS_CONFIG[next].label}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modais */}
      {showNew && (
        <NewOrderModal
          clients={clients}
          onClose={() => setShowNew(false)}
          onCreated={order => { setOrders(prev => [order, ...prev]) }}
        />
      )}
      {selected && (
        <OrderModal
          order={selected}
          stockItems={stockItems}
          onClose={() => setSelected(null)}
          onRefresh={load}
        />
      )}
    </div>
  )
}
