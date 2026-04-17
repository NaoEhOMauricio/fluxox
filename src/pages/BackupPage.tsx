import { useEffect, useState } from 'react'

export default function BackupPage() {
  const [files, setFiles]       = useState<string[]>([])
  const [loading, setLoading]   = useState(true)
  const [creating, setCreating] = useState(false)
  const [restoring, setRestoring] = useState<string | null>(null)
  const [message, setMessage]   = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  async function load() {
    const res = await window.fluxox.backup.list()
    if (res.ok && res.data) setFiles(res.data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleCreate() {
    setCreating(true)
    setMessage(null)
    const res = await window.fluxox.backup.create()
    setCreating(false)
    if (res.ok && res.data) {
      setMessage({ type: 'ok', text: `Backup criado: ${res.data.file}` })
      load()
    } else {
      setMessage({ type: 'err', text: res.error ?? 'Erro ao criar backup.' })
    }
  }

  async function handleRestore(file: string) {
    if (!confirm(`Restaurar o backup "${file}"?\n\nOs dados atuais serão substituídos.`)) return
    setRestoring(file)
    setMessage(null)
    const res = await window.fluxox.backup.restore(file)
    setRestoring(null)
    if (res.ok) {
      setMessage({ type: 'ok', text: 'Backup restaurado com sucesso.' })
    } else {
      setMessage({ type: 'err', text: res.error ?? 'Erro ao restaurar.' })
    }
  }

  function formatFilename(filename: string): string {
    // fluxox-backup-2024-04-13T12-30-00-000Z.db → 13/04/2024 12:30
    const match = filename.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})/)
    if (!match) return filename
    const [, y, mo, d, h, min] = match
    return `${d}/${mo}/${y} às ${h}:${min}`
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Backup</h1>
          <p className="text-sm text-slate-400 mt-0.5">Cópias de segurança do banco de dados</p>
        </div>
        <button onClick={handleCreate} disabled={creating} className="btn-primary">
          {creating ? 'Criando...' : '+ Criar backup'}
        </button>
      </div>

      {message && (
        <div className={`text-sm px-4 py-3 rounded-lg border ${
          message.type === 'ok'
            ? 'bg-green-900/30 border-green-700 text-green-300'
            : 'bg-red-900/30 border-red-700 text-red-300'
        }`}>
          {message.text}
        </div>
      )}

      {loading ? (
        <p className="text-slate-400">Carregando...</p>
      ) : files.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          Nenhum backup encontrado. Crie o primeiro agora.
        </div>
      ) : (
        <div className="space-y-2">
          {files.map(file => (
            <div key={file} className="card flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-100">{formatFilename(file)}</p>
                <p className="text-xs text-slate-500 mt-0.5">{file}</p>
              </div>
              <button
                onClick={() => handleRestore(file)}
                disabled={restoring === file}
                className="btn-ghost text-xs px-3 py-1"
              >
                {restoring === file ? 'Restaurando...' : 'Restaurar'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
