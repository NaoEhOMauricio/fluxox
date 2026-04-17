import { useEffect, useState } from 'react'

type UpdateState = 'idle' | 'available' | 'downloaded'

declare global {
  interface Window {
    fluxoxUpdater?: {
      onUpdateAvailable:  (cb: () => void) => void
      onUpdateDownloaded: (cb: () => void) => void
      install: () => void
    }
  }
}

export default function UpdateBanner() {
  const [state, setState] = useState<UpdateState>('idle')

  useEffect(() => {
    window.fluxoxUpdater?.onUpdateAvailable(()  => setState('available'))
    window.fluxoxUpdater?.onUpdateDownloaded(() => setState('downloaded'))
  }, [])

  if (state === 'idle') return null

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-slate-800 border border-indigo-600/60 rounded-xl shadow-2xl px-4 py-3 flex items-center gap-3 max-w-xs">
      <span className="text-lg shrink-0">{state === 'downloaded' ? '🚀' : '⬇️'}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-100">
          {state === 'downloaded' ? 'Atualização pronta!' : 'Nova versão disponível'}
        </p>
        <p className="text-xs text-slate-400 truncate">
          {state === 'downloaded' ? 'Reinicie para instalar.' : 'Baixando em segundo plano...'}
        </p>
      </div>
      {state === 'downloaded' && (
        <button
          onClick={() => window.fluxoxUpdater?.install()}
          className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
        >
          Reiniciar
        </button>
      )}
    </div>
  )
}
