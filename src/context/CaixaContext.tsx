import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Caixa, OpenCaixaDTO, CloseCaixaDTO } from '../utils/types'

interface CaixaContextValue {
  caixa:          Caixa | null
  staleCaixa:     Caixa | null   // caixa aberto de um dia anterior
  loading:        boolean
  refresh:        () => Promise<void>
  openCaixa:      (dto: OpenCaixaDTO)                => Promise<void>
  closeCaixa:     (dto: CloseCaixaDTO)               => Promise<void>
  reopenCaixa:    ()                                 => Promise<void>
  closeStale:     (date: string, dto: CloseCaixaDTO) => Promise<void>
}

const CaixaContext = createContext<CaixaContextValue | null>(null)

export function CaixaProvider({ children }: { children: ReactNode }) {
  const [caixa,      setCaixa]      = useState<Caixa | null>(null)
  const [staleCaixa, setStaleCaixa] = useState<Caixa | null>(null)
  const [loading,    setLoading]    = useState(true)

  async function refresh() {
    const [todayRes, staleRes] = await Promise.all([
      window.fluxox.caixa.today(),
      window.fluxox.caixa.stale(),
    ])
    setCaixa(todayRes.ok ? (todayRes.data ?? null) : null)
    setStaleCaixa(staleRes.ok ? (staleRes.data ?? null) : null)
    setLoading(false)
  }

  async function openCaixa(dto: OpenCaixaDTO) {
    const res = await window.fluxox.caixa.open(dto)
    if (!res.ok) throw new Error(res.error ?? 'Erro ao abrir caixa.')
    setCaixa(res.data!)
  }

  async function closeCaixa(dto: CloseCaixaDTO) {
    const res = await window.fluxox.caixa.close(dto)
    if (!res.ok) throw new Error(res.error ?? 'Erro ao fechar caixa.')
    setCaixa(res.data!)
  }

  async function reopenCaixa() {
    const res = await window.fluxox.caixa.reopen()
    if (!res.ok) throw new Error(res.error ?? 'Erro ao reabrir caixa.')
    setCaixa(res.data!)
  }

  async function closeStale(date: string, dto: CloseCaixaDTO) {
    const res = await window.fluxox.caixa.closeStale(date, dto)
    if (!res.ok) throw new Error(res.error ?? 'Erro ao fechar caixa anterior.')
    setStaleCaixa(null)
  }

  useEffect(() => { refresh() }, [])

  return (
    <CaixaContext.Provider value={{
      caixa, staleCaixa, loading,
      refresh, openCaixa, closeCaixa, reopenCaixa, closeStale,
    }}>
      {children}
    </CaixaContext.Provider>
  )
}

export function useCaixa() {
  const ctx = useContext(CaixaContext)
  if (!ctx) throw new Error('useCaixa must be used inside CaixaProvider')
  return ctx
}
