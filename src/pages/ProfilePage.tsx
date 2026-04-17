import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../services/supabaseClient'

// ─── Máscaras brasileiras ─────────────────────────────────────────────────────

export function maskPhone(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 10)
    return d.replace(/^(\d{2})(\d{4})(\d{0,4})$/, '($1) $2-$3').replace(/-$/, '')
  return d.replace(/^(\d{2})(\d{5})(\d{0,4})$/, '($1) $2-$3').replace(/-$/, '')
}

export function maskCPF(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11)
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function maskCNPJ(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 14)
  return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2')
}

export function maskCEP(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 8)
  return d.replace(/(\d{5})(\d{1,3})$/, '$1-$2')
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface Address {
  cep: string; rua: string; numero: string
  complemento: string; bairro: string; cidade: string; estado: string
}

interface CompanyInfo {
  name: string; cnpj: string; tipo: string; descricao: string
}

const EMPTY_ADDRESS: Address = { cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '' }
const EMPTY_COMPANY: CompanyInfo = { name: '', cnpj: '', tipo: 'MEI', descricao: '' }
const BUSINESS_TYPES = ['MEI', 'Autônomo', 'ME', 'EPP', 'Outro']

type Tab = 'empresa' | 'perfil' | 'seguranca'

// ─── Componente auxiliar: campo de visualização ───────────────────────────────

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm text-slate-200">{value}</p>
    </div>
  )
}

// ─── Onboarding ───────────────────────────────────────────────────────────────

function OnboardingModal({ onComplete }: { onComplete: (c: CompanyInfo) => void }) {
  const [step, setStep]       = useState(0)
  const [company, setCompany] = useState<CompanyInfo>(EMPTY_COMPANY)
  const [saving, setSaving]   = useState(false)

  async function handleFinish() {
    setSaving(true)
    await supabase.auth.updateUser({ data: { company, onboarding_complete: true } })
    setSaving(false)
    onComplete(company)
  }

  const steps = [
    {
      title: 'Bem-vindo ao FluxoX!',
      desc: 'Vamos configurar seu negócio. Leva menos de 1 minuto.',
      canNext: company.name.trim().length >= 2,
      fields: (
        <div className="space-y-4">
          <div>
            <label className="label">Nome do negócio *</label>
            <input className="input" placeholder="Ex: Doceria da Maria" autoFocus
              value={company.name} onChange={e => setCompany(c => ({ ...c, name: e.target.value.slice(0, 100) }))} />
          </div>
          <div>
            <label className="label">Tipo de negócio</label>
            <select className="input" value={company.tipo} onChange={e => setCompany(c => ({ ...c, tipo: e.target.value }))}>
              {BUSINESS_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
      ),
    },
    {
      title: 'Dados da empresa',
      desc: 'Opcional — útil para relatórios e notas.',
      canNext: true,
      fields: (
        <div className="space-y-4">
          <div>
            <label className="label">CNPJ / CPF do MEI</label>
            <input className="input" placeholder="00.000.000/0001-00" value={company.cnpj} inputMode="numeric"
              onChange={e => setCompany(c => ({ ...c, cnpj: maskCNPJ(e.target.value) }))} />
          </div>
          <div>
            <label className="label">Breve descrição</label>
            <textarea className="input resize-none" rows={3} value={company.descricao}
              placeholder="Ex: Vendemos doces e salgados artesanais."
              onChange={e => setCompany(c => ({ ...c, descricao: e.target.value.slice(0, 300) }))} />
            <p className="text-xs text-slate-500 mt-1">{company.descricao.length}/300</p>
          </div>
        </div>
      ),
    },
  ]

  const cur = steps[step]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md mx-4 shadow-2xl">
        <div className="px-6 pt-6 pb-0">
          <div className="flex gap-2 mb-5">
            {steps.map((_, i) => <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-indigo-500' : 'bg-slate-700'}`} />)}
          </div>
          <p className="text-xs text-slate-500 mb-1">Passo {step + 1} de {steps.length}</p>
          <h2 className="text-lg font-bold text-slate-100">{cur.title}</h2>
          <p className="text-sm text-slate-400 mt-1 mb-5">{cur.desc}</p>
        </div>
        <div className="px-6 pb-6">
          {cur.fields}
          <div className="flex justify-between mt-6">
            {step > 0
              ? <button onClick={() => setStep(s => s - 1)} className="btn-ghost text-sm">← Voltar</button>
              : <button onClick={handleFinish} disabled={saving} className="btn-ghost text-xs text-slate-500">{saving ? 'Salvando...' : 'Pular'}</button>
            }
            {step < steps.length - 1
              ? <button onClick={() => setStep(s => s + 1)} disabled={!cur.canNext} className="btn-primary">Próximo →</button>
              : <button onClick={handleFinish} disabled={saving} className="btn-primary">{saving ? 'Salvando...' : 'Concluir'}</button>
            }
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { user, signOut } = useAuth()

  const [tab, setTab]               = useState<Tab>('empresa')
  const [saving, setSaving]         = useState(false)
  const [feedback, setFeedback]     = useState<{ ok: boolean; msg: string } | null>(null)
  const [cepLoading, setCepLoading] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)

  // Modo de edição por seção
  const [editingEmpresa, setEditingEmpresa] = useState(false)
  const [editingPerfil,  setEditingPerfil]  = useState(false)

  // Dados atuais (usados em edição)
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone]             = useState('')
  const [cpf, setCpf]                 = useState('')
  const [address, setAddress]         = useState<Address>(EMPTY_ADDRESS)
  const [company, setCompany]         = useState<CompanyInfo>(EMPTY_COMPANY)

  // Snapshots salvos (usados em visualização e para cancelar edição)
  const [savedCompany, setSavedCompany] = useState<CompanyInfo>(EMPTY_COMPANY)
  const [savedPerfil,  setSavedPerfil]  = useState({ displayName: '', phone: '', cpf: '', address: EMPTY_ADDRESS })

  // Segurança
  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd]         = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [showPwd, setShowPwd]       = useState(false)

  useEffect(() => {
    if (!user) return
    const m  = user.user_metadata || {}
    const c  = m.company      || EMPTY_COMPANY
    const dn = m.display_name || ''
    const ph = m.phone        || ''
    const cf = m.cpf          || ''
    const ad = m.address      || EMPTY_ADDRESS
    setDisplayName(dn); setPhone(ph); setCpf(cf); setAddress(ad); setCompany(c)
    setSavedCompany(c)
    setSavedPerfil({ displayName: dn, phone: ph, cpf: cf, address: ad })
    if (!m.onboarding_complete) setShowOnboarding(true)
  }, [user])

  function flash(ok: boolean, msg: string) {
    setFeedback({ ok, msg })
    setTimeout(() => setFeedback(null), 4000)
  }

  function cancelEmpresa() {
    setCompany(savedCompany)
    setEditingEmpresa(false)
  }

  function cancelPerfil() {
    setDisplayName(savedPerfil.displayName)
    setPhone(savedPerfil.phone)
    setCpf(savedPerfil.cpf)
    setAddress(savedPerfil.address)
    setEditingPerfil(false)
  }

  async function fetchCep(raw: string) {
    const clean = raw.replace(/\D/g, '')
    if (clean.length !== 8) return
    setCepLoading(true)
    try {
      const res  = await fetch(`https://viacep.com.br/ws/${clean}/json/`)
      const data = await res.json()
      if (!data.erro) setAddress(p => ({
        ...p,
        rua:    data.logradouro || p.rua,
        bairro: data.bairro     || p.bairro,
        cidade: data.localidade || p.cidade,
        estado: data.uf         || p.estado,
      }))
    } catch { /* silencioso */ }
    setCepLoading(false)
  }

  async function handleSaveEmpresa(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ data: { company } })
    setSaving(false)
    if (error) { flash(false, error.message) }
    else { setSavedCompany(company); setEditingEmpresa(false); flash(true, 'Dados da empresa atualizados!') }
  }

  async function handleSavePerfil(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.auth.updateUser({
      data: { display_name: displayName.trim(), phone, cpf, address },
    })
    setSaving(false)
    if (error) { flash(false, error.message) }
    else { setSavedPerfil({ displayName, phone, cpf, address }); setEditingPerfil(false); flash(true, 'Perfil atualizado!') }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    if (newPwd !== confirmPwd) { flash(false, 'As senhas não coincidem.'); return }
    if (newPwd.length < 8)    { flash(false, 'Mínimo de 8 caracteres.'); return }
    setSaving(true)
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: user?.email ?? '', password: currentPwd })
    if (e1) { setSaving(false); flash(false, 'Senha atual incorreta.'); return }
    const { error: e2 } = await supabase.auth.updateUser({ password: newPwd })
    setSaving(false)
    if (e2) { flash(false, e2.message) }
    else { flash(true, 'Senha alterada!'); setCurrentPwd(''); setNewPwd(''); setConfirmPwd('') }
  }

  const meta     = user?.user_metadata || {}
  const initials = (meta.display_name || meta.company?.name || user?.email || '?')
    .split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
  const lastSignIn = user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString('pt-BR') : '—'
  const createdAt  = user?.created_at      ? new Date(user.created_at).toLocaleDateString('pt-BR')  : '—'

  const addrFormatted = [
    savedPerfil.address.rua && `${savedPerfil.address.rua}${savedPerfil.address.numero ? ', ' + savedPerfil.address.numero : ''}`,
    savedPerfil.address.complemento,
    savedPerfil.address.bairro,
    savedPerfil.address.cidade && `${savedPerfil.address.cidade}${savedPerfil.address.estado ? ' - ' + savedPerfil.address.estado : ''}`,
    savedPerfil.address.cep,
  ].filter(Boolean).join(' · ')

  const TABS: { key: Tab; label: string }[] = [
    { key: 'empresa',   label: 'Empresa' },
    { key: 'perfil',    label: 'Dados Pessoais' },
    { key: 'seguranca', label: 'Segurança' },
  ]

  return (
    <>
      {showOnboarding && (
        <OnboardingModal onComplete={c => {
          setShowOnboarding(false)
          setCompany(c); setSavedCompany(c)
        }} />
      )}

      <div className="space-y-5 max-w-xl">
        {/* Cabeçalho */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-indigo-600 flex items-center justify-center text-xl font-bold text-white shrink-0">
            {initials}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-100">
              {meta.display_name || meta.company?.name || 'Meu Perfil'}
            </h1>
            <p className="text-sm text-slate-400">{user?.email}</p>
            {meta.company?.name && (
              <p className="text-xs text-indigo-400">{meta.company.name} · {meta.company.tipo}</p>
            )}
          </div>
        </div>

        {feedback && (
          <div className={`text-sm rounded-lg px-4 py-2.5 border ${
            feedback.ok ? 'bg-green-900/20 border-green-700 text-green-400' : 'bg-red-900/20 border-red-800 text-red-400'
          }`}>{feedback.msg}</div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-700">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
                tab === t.key
                  ? 'bg-slate-800 text-indigo-400 border border-b-slate-800 border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Empresa ─────────────────────────────────────────────────────── */}
        {tab === 'empresa' && (
          !editingEmpresa ? (
            /* MODO VISUALIZAÇÃO */
            <div className="card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-200">Dados da empresa</h3>
                <button onClick={() => setEditingEmpresa(true)} className="btn-ghost text-xs px-3 py-1.5">
                  ✏️ Alterar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <InfoRow label="Nome do negócio" value={savedCompany.name || '—'} />
                <InfoRow label="Tipo" value={savedCompany.tipo} />
                <InfoRow label="CNPJ" value={savedCompany.cnpj || '—'} />
              </div>
              {savedCompany.descricao && (
                <InfoRow label="Descrição" value={savedCompany.descricao} />
              )}
              {!savedCompany.name && (
                <p className="text-xs text-slate-500 italic">Nenhuma informação cadastrada ainda. Clique em "Alterar" para adicionar.</p>
              )}
            </div>
          ) : (
            /* MODO EDIÇÃO */
            <form onSubmit={handleSaveEmpresa} className="card space-y-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-slate-200">Editar empresa</h3>
              </div>
              <div>
                <label className="label">Nome do negócio *</label>
                <input className="input" placeholder="Ex: Doceria da Maria" value={company.name}
                  onChange={e => setCompany(c => ({ ...c, name: e.target.value.slice(0, 100) }))} autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Tipo</label>
                  <select className="input" value={company.tipo} onChange={e => setCompany(c => ({ ...c, tipo: e.target.value }))}>
                    {BUSINESS_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">CNPJ</label>
                  <input className="input" placeholder="00.000.000/0001-00" value={company.cnpj} inputMode="numeric"
                    onChange={e => setCompany(c => ({ ...c, cnpj: maskCNPJ(e.target.value) }))} />
                </div>
              </div>
              <div>
                <label className="label">Descrição do negócio</label>
                <textarea className="input resize-none" rows={3} value={company.descricao}
                  placeholder="Descreva brevemente o que você vende..."
                  onChange={e => setCompany(c => ({ ...c, descricao: e.target.value.slice(0, 300) }))} />
                <p className="text-xs text-slate-500 mt-1">{company.descricao.length}/300</p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={cancelEmpresa} className="btn-ghost">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          )
        )}

        {/* ── Dados Pessoais ───────────────────────────────────────────────── */}
        {tab === 'perfil' && (
          !editingPerfil ? (
            /* MODO VISUALIZAÇÃO */
            <div className="card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-200">Dados pessoais</h3>
                <button onClick={() => setEditingPerfil(true)} className="btn-ghost text-xs px-3 py-1.5">
                  ✏️ Alterar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <InfoRow label="Nome" value={savedPerfil.displayName || '—'} />
                <InfoRow label="E-mail" value={user?.email} />
                <InfoRow label="Telefone / WhatsApp" value={savedPerfil.phone || '—'} />
                <InfoRow label="CPF" value={savedPerfil.cpf || '—'} />
              </div>
              {addrFormatted && (
                <InfoRow label="Endereço" value={addrFormatted} />
              )}
              {!savedPerfil.displayName && !savedPerfil.phone && (
                <p className="text-xs text-slate-500 italic">Nenhuma informação cadastrada ainda. Clique em "Alterar" para adicionar.</p>
              )}
            </div>
          ) : (
            /* MODO EDIÇÃO */
            <form onSubmit={handleSavePerfil} className="card space-y-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-slate-200">Editar dados pessoais</h3>
              </div>
              <div>
                <label className="label">Nome de exibição</label>
                <input className="input" placeholder="Seu nome completo" value={displayName} autoFocus
                  onChange={e => setDisplayName(e.target.value.slice(0, 100))} />
              </div>
              <div>
                <label className="label">E-mail</label>
                <input className="input opacity-60 cursor-not-allowed" value={user?.email ?? ''} readOnly />
                <p className="text-xs text-slate-500 mt-1">Para alterar o e-mail, entre em contato com o suporte.</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Telefone / WhatsApp</label>
                  <input className="input" placeholder="(11) 99999-9999" value={phone} inputMode="tel"
                    onChange={e => setPhone(maskPhone(e.target.value))} />
                </div>
                <div>
                  <label className="label">CPF</label>
                  <input className="input" placeholder="000.000.000-00" value={cpf} inputMode="numeric"
                    onChange={e => setCpf(maskCPF(e.target.value))} />
                </div>
              </div>

              <div className="border-t border-slate-700 pt-4">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Endereço</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">CEP</label>
                    <div className="relative">
                      <input className="input" placeholder="00000-000" value={address.cep} inputMode="numeric"
                        onChange={e => setAddress(p => ({ ...p, cep: maskCEP(e.target.value) }))}
                        onBlur={e => fetchCep(e.target.value)} />
                      {cepLoading && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">Buscando…</span>}
                    </div>
                  </div>
                  <div>
                    <label className="label">Número</label>
                    <input className="input" placeholder="123" value={address.numero}
                      onChange={e => setAddress(p => ({ ...p, numero: e.target.value.slice(0, 10) }))} />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Rua / Logradouro</label>
                    <input className="input" placeholder="Rua das Flores" value={address.rua}
                      onChange={e => setAddress(p => ({ ...p, rua: e.target.value.slice(0, 150) }))} />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Complemento</label>
                    <input className="input" placeholder="Apto 42, Bloco B" value={address.complemento}
                      onChange={e => setAddress(p => ({ ...p, complemento: e.target.value.slice(0, 100) }))} />
                  </div>
                  <div>
                    <label className="label">Bairro</label>
                    <input className="input" placeholder="Centro" value={address.bairro}
                      onChange={e => setAddress(p => ({ ...p, bairro: e.target.value.slice(0, 100) }))} />
                  </div>
                  <div>
                    <label className="label">Cidade</label>
                    <input className="input" placeholder="São Paulo" value={address.cidade}
                      onChange={e => setAddress(p => ({ ...p, cidade: e.target.value.slice(0, 100) }))} />
                  </div>
                  <div>
                    <label className="label">Estado (UF)</label>
                    <input className="input uppercase" placeholder="SP" maxLength={2} value={address.estado}
                      onChange={e => setAddress(p => ({ ...p, estado: e.target.value.toUpperCase() }))} />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={cancelPerfil} className="btn-ghost">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          )
        )}

        {/* ── Segurança ────────────────────────────────────────────────────── */}
        {tab === 'seguranca' && (
          <div className="space-y-4">
            <div className="card space-y-3">
              <h3 className="text-sm font-semibold text-slate-200">Informações da conta</h3>
              <div className="grid grid-cols-2 gap-3">
                <InfoRow label="E-mail" value={user?.email} />
                <InfoRow label="Conta criada em" value={createdAt} />
                <InfoRow label="Último acesso" value={lastSignIn} />
                <div>
                  <p className="text-xs text-slate-500 mb-0.5">ID da conta</p>
                  <p className="text-slate-400 font-mono text-xs truncate">{user?.id?.slice(0, 16)}…</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="card space-y-4">
              <h3 className="text-sm font-semibold text-slate-200">Alterar senha</h3>
              <p className="text-xs text-slate-500">Mínimo de 8 caracteres. Use letras, números e símbolos.</p>
              {([['Senha atual', currentPwd, setCurrentPwd], ['Nova senha', newPwd, setNewPwd], ['Confirmar nova senha', confirmPwd, setConfirmPwd]] as const).map(([label, val, setter]) => (
                <div key={label}>
                  <label className="label">{label}</label>
                  <input className="input" type={showPwd ? 'text' : 'password'} placeholder="••••••••"
                    value={val} onChange={e => setter(e.target.value)} required />
                </div>
              ))}
              <div className="flex items-center gap-2">
                <input id="show-pwd" type="checkbox" checked={showPwd} onChange={e => setShowPwd(e.target.checked)} className="accent-indigo-500" />
                <label htmlFor="show-pwd" className="text-xs text-slate-400 cursor-pointer">Mostrar senhas</label>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Alterando...' : 'Alterar senha'}
                </button>
              </div>
            </form>

            <div className="card">
              <h3 className="text-sm font-semibold text-slate-200 mb-2">Sessão ativa</h3>
              <p className="text-xs text-slate-400 mb-4">
                Você está logado como <span className="text-slate-200">{user?.email}</span>.
                Ao sair, precisará entrar com e-mail e senha novamente.
              </p>
              <button onClick={signOut} className="btn-danger w-full">Sair da conta</button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
