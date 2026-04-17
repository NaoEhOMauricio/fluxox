import { useEffect, useState } from 'react'
import type { Client, CreateClientDTO } from '../utils/types'
import { maskPhone, maskCPF } from './ProfilePage'

// ─── Modal ────────────────────────────────────────────────────────────────────

function ClientModal({ initial, onClose, onSaved }: {
  initial?: Client
  onClose: () => void
  onSaved: () => void
}) {
  const [name,    setName]    = useState(initial?.name    ?? '')
  const [phone,   setPhone]   = useState(initial?.phone   ?? '')
  const [email,   setEmail]   = useState(initial?.email   ?? '')
  const [cpf,     setCpf]     = useState(initial?.cpf     ?? '')
  const [address, setAddress] = useState(initial?.address ?? '')
  const [notes,   setNotes]   = useState(initial?.notes   ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) { setError('Nome é obrigatório.'); return }

    const dto: CreateClientDTO = {
      name:    name.trim().slice(0, 150),
      phone:   phone.trim() || undefined,
      email:   email.trim().toLowerCase() || undefined,
      cpf:     cpf.trim() || undefined,
      address: address.trim().slice(0, 300) || undefined,
      notes:   notes.trim().slice(0, 500) || undefined,
    }

    setSaving(true)
    const res = initial
      ? await window.fluxox.clients.update(initial.id, dto)
      : await window.fluxox.clients.create(dto)
    setSaving(false)

    if (res.ok) { onSaved(); onClose() }
    else setError(res.error ?? 'Erro ao salvar.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="font-semibold text-slate-100">{initial ? 'Editar Cliente' : 'Novo Cliente'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 text-xl leading-none">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3">
          <div>
            <label className="label">Nome *</label>
            <input className="input" value={name}
              onChange={e => setName(e.target.value.slice(0, 150))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Telefone</label>
              <input className="input" placeholder="(11) 99999-9999" inputMode="tel"
                value={phone} onChange={e => setPhone(maskPhone(e.target.value))} />
            </div>
            <div>
              <label className="label">CPF</label>
              <input className="input" placeholder="000.000.000-00" inputMode="numeric"
                value={cpf} onChange={e => setCpf(maskCPF(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="label">E-mail</label>
            <input className="input" type="email" value={email}
              onChange={e => setEmail(e.target.value.slice(0, 200))} />
          </div>
          <div>
            <label className="label">Endereço (delivery)</label>
            <input className="input" placeholder="Rua, número, bairro, cidade..."
              value={address} onChange={e => setAddress(e.target.value.slice(0, 300))} />
          </div>
          <div>
            <label className="label">Observações</label>
            <textarea className="input resize-none" rows={2} value={notes}
              onChange={e => setNotes(e.target.value.slice(0, 500))} />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [search, setSearch]   = useState('')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Client | undefined>()
  const [showNew, setShowNew] = useState(false)

  async function load(q?: string) {
    const res = await window.fluxox.clients.list(q)
    if (res.ok && res.data) setClients(res.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function handleSearch(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value
    setSearch(q)
    load(q)
  }

  async function handleRemove(id: number) {
    if (!confirm('Remover este cliente?')) return
    await window.fluxox.clients.remove(id)
    load(search)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">Clientes</h1>
        <button className="btn-primary" onClick={() => setShowNew(true)}>+ Novo cliente</button>
      </div>

      <div className="relative max-w-sm">
        <input
          className="input w-full pr-8"
          placeholder="Buscar por nome, telefone, e-mail ou CPF..."
          value={search}
          onChange={handleSearch}
        />
        {search && (
          <button
            type="button"
            onClick={() => { setSearch(''); load('') }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100 text-lg leading-none"
            title="Limpar"
          >×</button>
        )}
      </div>

      {loading ? (
        <p className="text-slate-400">Carregando...</p>
      ) : clients.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          {search ? 'Nenhum resultado encontrado.' : 'Nenhum cliente cadastrado ainda.'}
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map(c => (
            <div key={c.id} className="card flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-100">{c.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {[c.phone, c.email, c.cpf].filter(Boolean).join(' · ') || 'Sem contato'}
                </p>
                {c.address && (
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                    <span>📍</span>
                    <span className="truncate">{c.address}</span>
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setEditing(c)} className="btn-ghost text-xs px-2 py-1">Editar</button>
                <button onClick={() => handleRemove(c.id)} className="btn-ghost text-red-400 hover:text-red-300 text-xs px-2 py-1">Remover</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <ClientModal
          onClose={() => setShowNew(false)}
          onSaved={() => load(search)}
        />
      )}
      {editing && (
        <ClientModal
          initial={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => load(search)}
        />
      )}
    </div>
  )
}
