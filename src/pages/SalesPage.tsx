import { useEffect, useState } from 'react'
import type { Sale, Client, StockItem, CreateSaleDTO, PaymentMethod } from '../utils/types'
import { useCaixa } from '../context/CaixaContext'

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  dinheiro:       'Dinheiro',
  pix:            'Pix',
  cartao_credito: 'Cartão Crédito',
  cartao_debito:  'Cartão Débito',
}

const PAYMENT_ICONS: Record<PaymentMethod, string> = {
  dinheiro:       '💵',
  pix:            '📱',
  cartao_credito: '💳',
  cartao_debito:  '💳',
}

// ─── Unit helpers ─────────────────────────────────────────────────────────────

/** Unidades contínuas (peso/volume) permitem decimal; todo o resto é inteiro */
const CONTINUOUS_UNITS = new Set(['g', 'kg', 'mg', 'ml', 'l', 'lt', 'litro', 'litros'])

function isContinuous(unit: string): boolean {
  return CONTINUOUS_UNITS.has(unit.toLowerCase().trim())
}

function fmtQty(qty: number, unit: string): string {
  if (isContinuous(unit)) return qty % 1 === 0 ? String(qty) : qty.toFixed(2)
  return String(Math.round(qty))
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface ItemRow {
  stock_item_id: string
  product_name:  string
  quantity:      string
  unit_price:    string
}

interface WithdrawnItem {
  name:     string
  quantity: number
  unit:     string
}

// ─── New sale modal ───────────────────────────────────────────────────────────

function NewSaleModal({ clients, stockItems, onClose, onCreated }: {
  clients:    Client[]
  stockItems: StockItem[]
  onClose:    () => void
  onCreated:  (withdrawn: WithdrawnItem[]) => void
}) {
  const [step, setStep]         = useState<'form' | 'confirm'>('form')
  const [clientId, setClientId] = useState('')
  const [payment, setPayment]   = useState<PaymentMethod>('pix')
  const [notes, setNotes]       = useState('')
  const [items, setItems]       = useState<ItemRow[]>([
    { stock_item_id: '', product_name: '', quantity: '1', unit_price: '' },
  ])
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [codeBuf, setCodeBuf]   = useState('')

  function handleCodeAdd(val: string) {
    setCodeBuf(val)
    const upper = val.toUpperCase().trim()
    if (!upper) return
    const found = stockItems.find(s => s.code?.toUpperCase() === upper && s.quantity > 0)
    if (!found) return
    const unitPrice = found.sale_prices?.length
      ? String((found.sale_prices[0].price / found.sale_prices[0].qty).toFixed(2))
      : String(found.cost_per_unit)
    // Preenche nome e preço — quantidade fica para o usuário definir
    setItems(prev => {
      const last = prev[prev.length - 1]
      const row: ItemRow = { stock_item_id: String(found.id), product_name: found.name, quantity: '1', unit_price: unitPrice }
      if (!last.stock_item_id && !last.product_name) {
        return [...prev.slice(0, -1), row]
      }
      return [...prev, row]
    })
    setCodeBuf('')
  }

  function addItem() {
    setItems(prev => [...prev, { stock_item_id: '', product_name: '', quantity: '1', unit_price: '' }])
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function selectStockItem(idx: number, id: string) {
    const found = stockItems.find(s => String(s.id) === id)
    const unitPrice = found
      ? (found.sale_prices?.length
          ? String((found.sale_prices[0].price / found.sale_prices[0].qty).toFixed(2))
          : String(found.cost_per_unit))
      : ''
    setItems(prev => prev.map((it, i) =>
      i !== idx ? it : {
        stock_item_id: id,
        product_name:  found ? found.name : '',
        quantity:      found?.sale_prices?.length ? String(found.sale_prices[0].qty) : it.quantity,
        unit_price:    unitPrice,
      }
    ))
  }

  function updateQty(idx: number, value: string) {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, quantity: value } : it))
  }

  function updatePrice(idx: number, value: string) {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, unit_price: value } : it))
  }

  const parsedItems = items.map(it => ({
    stock_item_id: it.stock_item_id ? parseInt(it.stock_item_id) : undefined,
    product_name:  it.product_name.trim(),
    quantity:      parseFloat(it.quantity)   || 0,
    unit_price:    parseFloat(it.unit_price) || 0,
    total:         (parseFloat(it.quantity) || 0) * (parseFloat(it.unit_price) || 0),
  }))

  const total = parsedItems.reduce((s, it) => s + it.total, 0)
  const selectedClient = clients.find(c => String(c.id) === clientId)

  function handleReview(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (items.some(it => !it.stock_item_id)) {
      setError('Selecione um produto do estoque em todos os itens.')
      return
    }
    if (parsedItems.some(it => it.quantity <= 0 || it.unit_price <= 0)) {
      setError('Quantidade e preço devem ser maiores que zero.')
      return
    }
    setStep('confirm')
  }

  async function handleConfirm() {
    const dto: CreateSaleDTO = {
      client_id:      clientId ? parseInt(clientId) : null,
      payment_method: payment,
      notes:          notes.trim() || undefined,
      items:          parsedItems,
    }
    setSaving(true)
    setError(null)
    const res = await window.fluxox.sales.create(dto)
    setSaving(false)
    if (res.ok) {
      // Monta lista de retiradas para exibir no aviso
      const withdrawn: WithdrawnItem[] = items.map(it => {
        const stockItem = stockItems.find(s => String(s.id) === it.stock_item_id)
        return {
          name:     it.product_name,
          quantity: parseFloat(it.quantity) || 0,
          unit:     stockItem?.unit ?? '',
        }
      })
      onCreated(withdrawn)
      onClose()
    } else {
      setError(res.error ?? 'Erro ao criar venda.')
      setStep('form')
    }
  }

  // ── Tela de confirmação ───────────────────────────────────────────────────
  if (step === 'confirm') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
        <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
          <div className="px-6 py-4 border-b border-slate-700">
            <h2 className="font-semibold text-slate-100">Confirmar venda</h2>
            <p className="text-xs text-slate-400 mt-0.5">Revise os dados antes de salvar</p>
          </div>

          <div className="p-6 space-y-4">
            {/* Itens */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Itens</p>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {parsedItems.map((it, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <div className="flex-1 min-w-0">
                      <span className="text-slate-200">{it.product_name}</span>
                      <span className="text-slate-500 ml-2 text-xs">
                        {it.quantity % 1 === 0 ? it.quantity : it.quantity.toFixed(2)}x {fmt.format(it.unit_price)}
                      </span>
                    </div>
                    <span className="font-medium text-slate-100 ml-3">{fmt.format(it.total)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-700 font-semibold">
                <span className="text-slate-300">Total</span>
                <span className="text-xl text-white">{fmt.format(total)}</span>
              </div>
            </div>

            {/* Pagamento + cliente */}
            <div className="bg-slate-900/60 rounded-lg p-3 space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Pagamento</span>
                <span className="text-slate-200 font-medium">
                  {PAYMENT_ICONS[payment]} {PAYMENT_LABELS[payment]}
                </span>
              </div>
              {selectedClient && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Cliente</span>
                  <span className="text-slate-200">{selectedClient.name}</span>
                </div>
              )}
              {notes.trim() && (
                <div className="flex justify-between items-start gap-4">
                  <span className="text-slate-400 shrink-0">Obs.</span>
                  <span className="text-slate-300 text-right text-xs">{notes.trim()}</span>
                </div>
              )}
            </div>

            {/* Aviso de baixa no estoque */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-xs text-amber-300 space-y-0.5">
              <p className="font-semibold mb-1">Baixa no estoque ao confirmar:</p>
              {parsedItems.map((it, i) => {
                const stockItem = stockItems.find(s => s.id === it.stock_item_id)
                const unit = stockItem?.unit ?? ''
                return (
                  <p key={i}>
                    — <span className="font-semibold">{fmtQty(it.quantity, unit)} {unit}</span> de {it.product_name}
                  </p>
                )
              })}
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => { setStep('form'); setError(null) }}
                className="btn-ghost flex-1"
              >
                ← Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={saving}
                className="btn-primary flex-1"
              >
                {saving ? 'Salvando...' : '✅ Confirmar venda'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Tela de preenchimento ─────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-lg mx-4 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 shrink-0">
          <h2 className="font-semibold text-slate-100">Nova Venda</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>

        <form onSubmit={handleReview} className="flex flex-col flex-1 min-h-0">
          {/* Campos fixos */}
          <div className="px-6 pt-4 space-y-4 shrink-0">
            <div>
              <label className="label">Cliente (opcional)</label>
              <select className="input" value={clientId} onChange={e => setClientId(e.target.value)}>
                <option value="">— Sem cliente —</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Forma de pagamento</label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayment(m)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                      payment === m
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300'
                        : 'border-slate-700 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    <span>{PAYMENT_ICONS[m]}</span> {PAYMENT_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Itens</label>
              <div className="flex gap-2 mb-1 text-xs text-slate-500 px-0.5">
                <span className="flex-1">Produto</span>
                <span className="w-28 text-center">Qtd + unidade</span>
                <span className="w-24 text-right">Preço unit.</span>
                <span className="w-4" />
              </div>
            </div>
          </div>

          {/* Busca rápida por código */}
          <div className="px-6 pb-1">
            <div className="relative">
              <input
                className="input w-full uppercase text-sm"
                placeholder="⌨️ Código de transação (ex: ARR01)"
                value={codeBuf}
                onChange={e => handleCodeAdd(e.target.value.toUpperCase())}
              />
              {codeBuf && !stockItems.find(s => s.code?.toUpperCase() === codeBuf.trim() && s.quantity > 0) && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">não encontrado</span>
              )}
            </div>
          </div>

          {/* Lista de itens — scroll */}
          <div className="flex-1 overflow-y-auto px-6 space-y-2 pb-2">
            {items.map((item, idx) => {
              const stockItem  = stockItems.find(s => String(s.id) === item.stock_item_id)
              const unit       = stockItem?.unit ?? ''
              const continuous = isContinuous(unit)
              const combos     = stockItem?.sale_prices ?? []
              return (
              <div key={idx} className="space-y-1.5">
                <div className="flex gap-2 items-center">
                  <select
                    className="input flex-1"
                    value={item.stock_item_id}
                    onChange={e => selectStockItem(idx, e.target.value)}
                  >
                    <option value="">— Selecione —</option>
                    {stockItems.filter(s => s.quantity > 0).map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.unit})
                      </option>
                    ))}
                  </select>
                  {/* Quantidade + badge de unidade */}
                  <div className="flex items-center gap-1 w-28 shrink-0">
                    <input
                      className="input w-16 text-center"
                      placeholder="Qtd"
                      type="number"
                      min={continuous ? '0.01' : '1'}
                      step={continuous ? '0.01' : '1'}
                      value={item.quantity}
                      onChange={e => updateQty(idx, e.target.value)}
                    />
                    {unit && (
                      <span className="text-xs text-slate-400 font-medium w-10 truncate" title={unit}>
                        {unit}
                      </span>
                    )}
                  </div>
                  <input
                    className="input w-24 text-right"
                    placeholder="Preço"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.unit_price}
                    onChange={e => updatePrice(idx, e.target.value)}
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="text-red-400 hover:text-red-300 text-lg leading-none w-4 shrink-0"
                    >
                      &times;
                    </button>
                  )}
                </div>
                {/* Combos de venda */}
                {combos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-1">
                    {combos.map((sp, ci) => (
                      <button
                        key={ci}
                        type="button"
                        onClick={() => {
                          setItems(prev => prev.map((it, i) => i !== idx ? it : {
                            ...it,
                            quantity:   String(sp.qty),
                            unit_price: String((sp.price / sp.qty).toFixed(2)),
                          }))
                        }}
                        className="text-xs px-2.5 py-1 rounded-full border border-indigo-500/40 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 transition-colors"
                      >
                        {sp.qty}× por {fmt.format(sp.price)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              )
            })}
            <button type="button" onClick={addItem} className="btn-ghost text-xs mt-1">
              + Adicionar item
            </button>
          </div>

          {/* Rodapé fixo */}
          <div className="px-6 pb-4 pt-2 space-y-3 border-t border-slate-700 shrink-0">
            <div>
              <label className="label">Observações</label>
              <textarea
                className="input resize-none"
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-400">
                Total: <span className="font-bold text-slate-100">{fmt.format(total)}</span>
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="btn-ghost">Cancelar</button>
                <button type="submit" className="btn-primary">Revisar →</button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Withdrawal toast ─────────────────────────────────────────────────────────

function unitBadgeColor(unit: string) {
  const u = unit.toLowerCase().trim()
  if (['g', 'kg', 'mg'].includes(u))            return 'bg-orange-500/20 text-orange-300 border-orange-500/30'
  if (['ml', 'l', 'lt', 'litro', 'litros'].includes(u)) return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
  return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
}

function WithdrawalToast({ items, onClose }: { items: WithdrawnItem[]; onClose: () => void }) {
  // Só mostra itens que tiveram baixa real no estoque (unit preenchida)
  const stockItems = items.filter(it => it.unit)
  if (stockItems.length === 0) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 bg-slate-800 border border-amber-500/40 rounded-xl shadow-xl w-72 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-amber-400">📦 Baixa no estoque</span>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-lg leading-none">&times;</button>
      </div>
      <div className="space-y-2">
        {stockItems.map((it, i) => (
          <div key={i} className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-300 truncate">{it.name}</span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border shrink-0 ${unitBadgeColor(it.unit)}`}>
              {fmtQty(it.quantity, it.unit)} {it.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SalesPage() {
  const { caixa }                       = useCaixa()
  const [sales, setSales]               = useState<Sale[]>([])
  const [clients, setClients]           = useState<Client[]>([])
  const [stockItems, setStockItems]     = useState<StockItem[]>([])
  const [loading, setLoading]           = useState(true)
  const [showNew, setShowNew]           = useState(false)
  const [withdrawn, setWithdrawn]       = useState<WithdrawnItem[] | null>(null)

  const caixaAberto = caixa?.status === 'aberto'

  async function load() {
    const [sRes, cRes, stRes] = await Promise.all([
      window.fluxox.sales.list(),
      window.fluxox.clients.list(),
      window.fluxox.stock.listItems(),
    ])
    if (sRes.ok  && sRes.data)  setSales(sRes.data)
    if (cRes.ok  && cRes.data)  setClients(cRes.data)
    if (stRes.ok && stRes.data) setStockItems(stRes.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleRemove(id: number) {
    if (!confirm('Remover esta venda?')) return
    await window.fluxox.sales.remove(id)
    load()
  }

  function handleCreated(items: WithdrawnItem[]) {
    load()
    setWithdrawn(items)
    // Auto-dismiss após 6s
    setTimeout(() => setWithdrawn(null), 6000)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">Vendas</h1>
        <button
          className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
          onClick={() => setShowNew(true)}
          disabled={!caixaAberto}
          title={!caixaAberto ? 'Abra o caixa antes de registrar vendas' : undefined}
        >
          + Nova venda
        </button>
      </div>

      {loading ? (
        <p className="text-slate-400">Carregando...</p>
      ) : sales.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          Nenhuma venda registrada ainda.
        </div>
      ) : (
        <div className="space-y-2">
          {sales.map(sale => (
            <div key={sale.id} className="card flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-100">{fmt.format(sale.total)}</span>
                  <span className="badge bg-slate-700 text-slate-300">{PAYMENT_LABELS[sale.payment_method]}</span>
                  {sale.client_name && (
                    <span className="text-sm text-slate-400 truncate">{sale.client_name}</span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {new Date(sale.created_at).toLocaleString('pt-BR')} &bull; {sale.items.length} {sale.items.length === 1 ? 'item' : 'itens'}
                </div>
              </div>
              <button onClick={() => handleRemove(sale.id)} className="btn-ghost text-red-400 hover:text-red-300 text-xs px-2 py-1">
                Remover
              </button>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <NewSaleModal
          clients={clients}
          stockItems={stockItems}
          onClose={() => setShowNew(false)}
          onCreated={handleCreated}
        />
      )}

      {withdrawn && (
        <WithdrawalToast items={withdrawn} onClose={() => setWithdrawn(null)} />
      )}
    </div>
  )
}
