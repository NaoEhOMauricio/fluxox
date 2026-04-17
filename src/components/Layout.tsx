import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import UpdateBanner from './UpdateBanner'
import { useCaixa } from '../context/CaixaContext'
import type { CloseCaixaDTO } from '../utils/types'

const fmt    = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDia = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

// ─── Modal: Abrir Caixa ───────────────────────────────────────────────────────

function AbrirCaixaModal({ onClose }: { onClose: () => void }) {
  const { openCaixa } = useCaixa()
  const [amount, setAmount] = useState('')
  const [notes,  setNotes]  = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await openCaixa({ opening_amount: parseFloat(amount.replace(',', '.')) || 0, notes: notes.trim() || undefined })
      onClose()
    } catch (err) {
      setError(String(err).replace('Error: ', ''))
    } finally {
      setSaving(false)
    }
  }

  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4 shadow-2xl">
        <div className="px-6 py-5 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100 text-base">Abrir Caixa</h2>
          <p className="text-xs text-slate-400 mt-0.5 capitalize">{today}</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-slate-400">
            Informe o fundo de caixa (dinheiro que já está na gaveta para dar troco).
          </p>
          <div>
            <label className="label">Fundo de caixa (R$)</label>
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
              placeholder="Opcional..."
              value={notes}
              onChange={e => setNotes(e.target.value.slice(0, 200))}
            />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">
              Não trabalhar hoje
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Abrindo...' : '🟢 Abrir Caixa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Modal: Reabrir Caixa (mesmo dia, exceção) ───────────────────────────────

function ReabrirCaixaModal({ onClose }: { onClose: () => void }) {
  const { reopenCaixa } = useCaixa()
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState<string | null>(null)

  async function handleConfirm() {
    setSaving(true)
    setError(null)
    try {
      await reopenCaixa()
      onClose()
    } catch (err) {
      setError(String(err).replace('Error: ', ''))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-sm mx-4 shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Reabrir Caixa?</h2>
          <p className="text-xs text-amber-400 mt-0.5">Exceção — venda após fechamento do dia</p>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-300">
            O caixa já foi fechado hoje. Ao reabrir, novas vendas e transações poderão ser registradas.
          </p>
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3 text-xs text-amber-300">
            ⚠️ O relatório diário já salvo será <strong>substituído</strong> quando o caixa for fechado novamente.
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
            <button onClick={handleConfirm} disabled={saving} className="btn-primary flex-1">
              {saving ? 'Reabrindo...' : '🔓 Reabrir mesmo assim'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Modal: Fechar caixa de dia anterior ─────────────────────────────────────

function FecharStaleModal({ date, onClose }: { date: string; onClose: () => void }) {
  const { closeStale } = useCaixa()
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const val = parseFloat(amount.replace(',', '.'))
    if (!val || val <= 0) { setError('Informe o valor da sangria.'); return }
    setSaving(true)
    setError(null)
    const dto: CloseCaixaDTO = {
      sangria_amount: val,
      reason: reason.trim() || `Fechamento tardio — ${date}`,
    }
    try {
      await closeStale(date, dto)
      onClose()
    } catch (err) {
      setError(String(err).replace('Error: ', ''))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-red-800/60 rounded-xl w-full max-w-sm mx-4 shadow-2xl">
        <div className="px-6 py-5 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">Fechar caixa anterior</h2>
          <p className="text-xs text-red-400 mt-0.5 capitalize">{fmtDia(date)}</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-red-500/10 border border-red-700/40 rounded-lg px-4 py-3 text-xs text-red-300">
            🚨 O caixa de <strong>{new Date(date + 'T12:00:00').toLocaleDateString('pt-BR')}</strong> foi
            deixado aberto. Feche-o para liberar a abertura do caixa de hoje.
          </div>
          <div>
            <label className="label">Valor da sangria (R$)</label>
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
              placeholder={`Fechamento tardio — ${date}`}
              value={reason}
              onChange={e => setReason(e.target.value.slice(0, 200))}
            />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Fechando...' : '🔒 Fechar caixa anterior'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function Layout() {
  const { caixa, staleCaixa, loading } = useCaixa()
  const [showAbrir,      setShowAbrir]      = useState(false)
  const [showReabrir,    setShowReabrir]    = useState(false)
  const [showFecharStale,setShowFecharStale]= useState(false)
  const [dismissed,      setDismissed]      = useState(false)

  // Só abre automaticamente uma vez; "Não trabalhar hoje" dispensa
  const shouldPromptOpen = !loading && caixa === null && staleCaixa === null && !dismissed

  function handleModalClose() {
    setShowAbrir(false)
    setDismissed(true)
  }

  return (
    <div className="flex h-full flex-col">
      {/* Banners de status */}
      {!loading && (
        <>
          {/* Caixa aberto do dia anterior — bloqueia tudo */}
          {staleCaixa && (
            <div className="shrink-0 bg-red-500/10 border-b border-red-700/50 px-4 py-2 flex items-center justify-between gap-3">
              <span className="text-red-300 text-sm font-medium">
                🚨 Caixa de{' '}
                <strong>
                  {new Date(staleCaixa.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                </strong>{' '}
                ainda está aberto — feche antes de iniciar o dia de hoje
              </span>
              <button
                onClick={() => setShowFecharStale(true)}
                className="text-xs bg-red-600 hover:bg-red-500 text-white font-semibold px-3 py-1 rounded-md transition-colors shrink-0"
              >
                Fechar caixa anterior
              </button>
            </div>
          )}

          {/* Sem caixa hoje */}
          {caixa === null && staleCaixa === null && (
            <div className="shrink-0 bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 flex items-center justify-between">
              <span className="text-amber-300 text-sm font-medium">
                ⚠️ Caixa não aberto — registre o fundo de caixa para começar a vender
              </span>
              <button
                onClick={() => { setDismissed(false); setShowAbrir(true) }}
                className="text-xs bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold px-3 py-1 rounded-md transition-colors"
              >
                Abrir Caixa
              </button>
            </div>
          )}

          {/* Caixa fechado hoje — opção de reabrir (exceção) */}
          {caixa?.status === 'fechado' && (
            <div className="shrink-0 bg-slate-700/40 border-b border-slate-600 px-4 py-2 flex items-center justify-between gap-3">
              <span className="text-slate-400 text-sm">
                🔒 Caixa fechado
                {caixa.closed_at && (
                  <span className="ml-1">
                    às {new Date(caixa.closed_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
                {caixa.closing_amount != null && (
                  <span className="ml-2 text-slate-500">— Sangria: {fmt.format(caixa.closing_amount)}</span>
                )}
              </span>
              <button
                onClick={() => setShowReabrir(true)}
                className="text-xs text-slate-400 hover:text-slate-200 border border-slate-600 hover:border-slate-400 px-3 py-1 rounded-md transition-colors shrink-0"
                title="Exceção: venda realizada após o fechamento do dia"
              >
                Reabrir Caixa
              </button>
            </div>
          )}
        </>
      )}

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>

      {(showAbrir || shouldPromptOpen) && (
        <AbrirCaixaModal onClose={handleModalClose} />
      )}

      {showReabrir && (
        <ReabrirCaixaModal onClose={() => setShowReabrir(false)} />
      )}

      {showFecharStale && staleCaixa && (
        <FecharStaleModal
          date={staleCaixa.date}
          onClose={() => setShowFecharStale(false)}
        />
      )}

      <UpdateBanner />
    </div>
  )
}
