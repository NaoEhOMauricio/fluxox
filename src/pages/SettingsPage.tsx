import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../services/supabaseClient'

// ─── Step types ───────────────────────────────────────────────────────────────

type ResetStep = 'idle' | 'confirm1' | 'confirm2' | 'password' | 'done'

// ─── Reset Flow Modal ─────────────────────────────────────────────────────────

function ResetDataModal({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const [step,     setStep]     = useState<ResetStep>('confirm1')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState<string | null>(null)
  const [loading,  setLoading]  = useState(false)

  async function handlePasswordConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.email) { setError('Usuário não identificado.'); return }
    setLoading(true)
    setError(null)

    const { error: authErr } = await supabase.auth.signInWithPassword({
      email:    user.email,
      password: password,
    })

    if (authErr) {
      setError('Senha incorreta. Confirme sua senha para continuar.')
      setLoading(false)
      return
    }

    // Password confirmed — execute reset
    const res = await window.fluxox.app.resetData()
    setLoading(false)

    if (!res.ok) {
      setError(res.error ?? 'Erro ao limpar os dados.')
      return
    }

    setStep('done')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-red-800/60 rounded-xl w-full max-w-sm mx-4 shadow-2xl">

        {/* Step 1 — first confirmation */}
        {step === 'confirm1' && (
          <>
            <div className="px-6 py-5 border-b border-slate-700">
              <h2 className="font-semibold text-slate-100">Limpar todos os dados?</h2>
              <p className="text-xs text-red-400 mt-0.5">Esta ação não pode ser desfeita</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-red-500/10 border border-red-700/40 rounded-lg px-4 py-3 text-sm text-red-300 space-y-1">
                <p className="font-semibold">⚠️ Atenção</p>
                <p>Todos os dados operacionais serão apagados permanentemente:</p>
                <ul className="list-disc list-inside text-xs mt-2 space-y-0.5 text-red-400">
                  <li>Vendas e itens de venda</li>
                  <li>Registros de caixa (aberturas e fechamentos)</li>
                  <li>Sangrias</li>
                  <li>Estoque e movimentações</li>
                  <li>Gastos</li>
                  <li>Clientes</li>
                  <li>Relatórios diários salvos</li>
                </ul>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
                <button
                  onClick={() => setStep('confirm2')}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                >
                  Continuar
                </button>
              </div>
            </div>
          </>
        )}

        {/* Step 2 — second confirmation */}
        {step === 'confirm2' && (
          <>
            <div className="px-6 py-5 border-b border-slate-700">
              <h2 className="font-semibold text-slate-100">Tem certeza absoluta?</h2>
              <p className="text-xs text-red-400 mt-0.5">Passo 2 de 3</p>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-300">
                Você está prestes a apagar <strong className="text-white">todos os dados</strong> do FluxoX.
                O aplicativo ficará como se fosse a primeira vez que foi aberto.
              </p>
              <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
                💡 Recomendamos fazer um <strong>backup</strong> antes de continuar.
              </p>
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
                <button
                  onClick={() => setStep('password')}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                >
                  Entendo, continuar
                </button>
              </div>
            </div>
          </>
        )}

        {/* Step 3 — password confirmation */}
        {step === 'password' && (
          <>
            <div className="px-6 py-5 border-b border-slate-700">
              <h2 className="font-semibold text-slate-100">Confirme sua senha</h2>
              <p className="text-xs text-red-400 mt-0.5">Passo 3 de 3 — confirmação final</p>
            </div>
            <form onSubmit={handlePasswordConfirm} className="p-6 space-y-4">
              <p className="text-sm text-slate-400">
                Digite sua senha para autorizar a limpeza de todos os dados.
              </p>
              <div>
                <label className="label">Senha da conta</label>
                <input
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoFocus
                  autoComplete="current-password"
                />
              </div>
              {error && <p className="text-red-400 text-sm">{error}</p>}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancelar</button>
                <button
                  type="submit"
                  disabled={loading || !password}
                  className="flex-1 bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
                >
                  {loading ? 'Verificando...' : '🗑️ Limpar tudo'}
                </button>
              </div>
            </form>
          </>
        )}

        {/* Done */}
        {step === 'done' && (
          <div className="p-8 text-center space-y-4">
            <div className="text-4xl">✅</div>
            <p className="text-slate-100 font-semibold">Dados apagados com sucesso</p>
            <p className="text-slate-400 text-sm">O FluxoX está limpo e pronto para começar do zero.</p>
            <button
              onClick={() => { onClose(); window.location.reload() }}
              className="btn-primary w-full"
            >
              Fechar e recarregar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Settings Page ────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user, userProfile } = useAuth()
  const [showReset, setShowReset] = useState(false)

  const mesaEnabled  = userProfile?.mesa     ?? false
  const delivEnabled = userProfile?.delivery ?? false

  const meta        = (user?.user_metadata || {}) as Record<string, unknown>
  const displayName = (meta.display_name as string | undefined)
    || ((meta.company as { name?: string } | undefined)?.name)

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-bold text-slate-100">Configurações</h1>
        <p className="text-slate-500 text-sm mt-0.5">Gerencie sua conta e os dados do aplicativo</p>
      </div>

      {/* ── Conta ── */}
      <section className="bg-slate-800 border border-slate-700 rounded-xl divide-y divide-slate-700">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Conta</h2>
        </div>
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-200">{displayName || 'Usuário'}</p>
            <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
          </div>
          <a
            href="/profile"
            className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Editar perfil →
          </a>
        </div>
      </section>

      {/* ── Dados ── */}
      <section className="bg-slate-800 border border-slate-700 rounded-xl divide-y divide-slate-700">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Dados</h2>
        </div>

        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-200">Backup dos dados</p>
            <p className="text-xs text-slate-500 mt-0.5">Exporte uma cópia do banco de dados local</p>
          </div>
          <a
            href="/backup"
            className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-slate-100 px-3 py-1.5 rounded-md transition-colors"
          >
            Ir para Backup
          </a>
        </div>

        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-red-400">Limpar todos os dados</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Remove todas as vendas, caixas, estoque, gastos e clientes permanentemente
            </p>
          </div>
          <button
            onClick={() => setShowReset(true)}
            className="text-xs bg-red-900/40 hover:bg-red-800/60 text-red-400 hover:text-red-300 border border-red-800/50 px-3 py-1.5 rounded-md transition-colors shrink-0"
          >
            🗑️ Restaurar sistema
          </button>
        </div>
      </section>

      {/* ── Premium ── */}
      <section className="bg-slate-800 border border-slate-700 rounded-xl divide-y divide-slate-700">
        <div className="px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Funcionalidades Premium</h2>
            <p className="text-xs text-slate-500 mt-0.5">Módulos opcionais para seu negócio</p>
          </div>
          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-semibold">BETA</span>
        </div>
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-200">🍽️ Mesas — Consumação</p>
            <p className="text-xs text-slate-500 mt-0.5">Comanda por mesa com fechamento de conta e baixa no estoque</p>
          </div>
          <div className="flex items-center gap-2">
            <div
              title="Ativado/desativado pelo administrador"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent cursor-not-allowed opacity-60 ${
                mesaEnabled ? 'bg-indigo-600' : 'bg-slate-600'
              }`}
              role="switch"
              aria-checked={mesaEnabled}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                mesaEnabled ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </div>
            <span className="text-xs text-slate-500">Gerenciado pelo admin</span>
          </div>
        </div>
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-200">🛵 Delivery — Pedidos de entrega</p>
            <p className="text-xs text-slate-500 mt-0.5">Gerencie pedidos delivery com pipeline de status e baixa no estoque</p>
          </div>
          <div className="flex items-center gap-2">
            <div
              title="Ativado/desativado pelo administrador"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent cursor-not-allowed opacity-60 ${
                delivEnabled ? 'bg-indigo-600' : 'bg-slate-600'
              }`}
              role="switch"
              aria-checked={delivEnabled}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                delivEnabled ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </div>
            <span className="text-xs text-slate-500">Gerenciado pelo admin</span>
          </div>
        </div>
      </section>

      {/* ── Sobre ── */}
      <section className="bg-slate-800 border border-slate-700 rounded-xl divide-y divide-slate-700">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Sobre</h2>
        </div>
        <div className="px-5 py-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Aplicativo</span>
            <span className="text-slate-300">FluxoX</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Versão</span>
            <span className="text-slate-300">1.0.0</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Plataforma</span>
            <span className="text-slate-300">Desktop (Electron)</span>
          </div>
        </div>
      </section>

      {showReset && <ResetDataModal onClose={() => setShowReset(false)} />}
    </div>
  )
}
