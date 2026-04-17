import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type { Caixa, OpenCaixaDTO, CloseCaixaDTO } from '../utils/types'

export class CaixaService {
  today(): Caixa | null {
    const today = new Date().toISOString().slice(0, 10)
    return getDb()
      .prepare('SELECT * FROM caixas WHERE date = ?')
      .get(today) as Caixa | null
  }

  byDate(date: string): Caixa | null {
    return getDb()
      .prepare('SELECT * FROM caixas WHERE date = ?')
      .get(date) as Caixa | null
  }

  open(dto: OpenCaixaDTO): Caixa {
    const today = new Date().toISOString().slice(0, 10)
    const existing = getDb()
      .prepare('SELECT id FROM caixas WHERE date = ?')
      .get(today)
    if (existing) throw new Error('Caixa já foi aberto hoje.')

    const amount = Math.max(0, Number(dto.opening_amount) || 0)
    const notes  = dto.notes?.trim().slice(0, 500) || null

    const caixa = getDb()
      .prepare(`
        INSERT INTO caixas (date, status, opening_amount, notes)
        VALUES (?, 'aberto', ?, ?) RETURNING *
      `)
      .get(today, amount, notes) as Caixa

    logActivity({ type: 'caixa_open', entity_id: caixa.id, title: 'Abertura de caixa', amount, meta: { notes } })
    return caixa
  }

  // Fecha o caixa criando a sangria de fechamento em uma transação atômica
  close(dto: CloseCaixaDTO): { caixa: Caixa; sangria_id: number } {
    const today = new Date().toISOString().slice(0, 10)
    const db    = getDb()

    const caixa = db
      .prepare('SELECT * FROM caixas WHERE date = ?')
      .get(today) as Caixa | null
    if (!caixa) throw new Error('Nenhum caixa aberto hoje.')
    if (caixa.status === 'fechado') throw new Error('Caixa já está fechado.')

    const amount = Number(dto.sangria_amount)
    if (!isFinite(amount) || amount <= 0)
      throw new Error('Informe o valor da sangria para fechar o caixa.')

    const reason = dto.reason?.trim().slice(0, 500) || 'Fechamento do caixa'

    const tx = db.transaction(() => {
      const sangria = db
        .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
        .get(amount, reason) as { id: number }

      const closed = db
        .prepare(`
          UPDATE caixas
          SET status='fechado', closing_amount=?, sangria_id=?,
              closed_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE date=? RETURNING *
        `)
        .get(amount, sangria.id, today) as Caixa

      return { caixa: closed, sangria_id: sangria.id }
    })

    const result = tx()
    logActivity({ type: 'caixa_close', entity_id: result.caixa.id, title: 'Fechamento de caixa', amount: dto.sangria_amount })
    return result
  }

  /** Retorna qualquer caixa com status 'aberto' de um dia ANTERIOR a hoje */
  staleCaixa(): Caixa | null {
    const today = new Date().toISOString().slice(0, 10)
    return getDb()
      .prepare(`SELECT * FROM caixas WHERE status = 'aberto' AND date < ? ORDER BY date DESC LIMIT 1`)
      .get(today) as Caixa | null
  }

  /** Histórico dos últimos caixas, independente de data */
  history(limit = 30): Caixa[] {
    return getDb()
      .prepare(`SELECT * FROM caixas ORDER BY date DESC LIMIT ?`)
      .all(limit) as Caixa[]
  }

  /** Força o fechamento de um caixa aberto de qualquer data (ex: caixa do dia anterior) */
  closeByDate(date: string, dto: import('../utils/types').CloseCaixaDTO): Caixa {
    const db = getDb()
    const caixa = db
      .prepare(`SELECT * FROM caixas WHERE date = ?`)
      .get(date) as Caixa | null
    if (!caixa) throw new Error(`Nenhum caixa encontrado para ${date}.`)
    if (caixa.status === 'fechado') throw new Error('Caixa já está fechado.')

    const amount = Number(dto.sangria_amount)
    if (!isFinite(amount) || amount <= 0)
      throw new Error('Informe o valor da sangria para fechar o caixa.')

    const reason = dto.reason?.trim().slice(0, 500) || `Fechamento tardio — ${date}`

    const tx = db.transaction(() => {
      const sangria = db
        .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
        .get(amount, reason) as { id: number }

      return db
        .prepare(`
          UPDATE caixas
          SET status='fechado', closing_amount=?, sangria_id=?,
              closed_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE date=? RETURNING *
        `)
        .get(amount, sangria.id, date) as Caixa
    })

    const closed = tx()
    logActivity({ type: 'caixa_close', entity_id: closed.id, title: `Fechamento tardio — ${date}`, amount })
    return closed
  }

  /** Adiciona dinheiro ao fundo de caixa do dia (ex: troco extra, esqueceu de adicionar) */
  addFundo(amount: number): Caixa {
    const today = new Date().toISOString().slice(0, 10)
    const db    = getDb()
    const caixa = db
      .prepare('SELECT * FROM caixas WHERE date = ?')
      .get(today) as Caixa | null
    if (!caixa)                    throw new Error('Nenhum caixa aberto hoje.')
    if (caixa.status === 'fechado') throw new Error('O caixa está fechado.')
    const val = Number(amount)
    if (!isFinite(val) || val <= 0) throw new Error('Informe um valor válido.')
    const updated = db
      .prepare(`UPDATE caixas SET opening_amount = opening_amount + ? WHERE date = ? RETURNING *`)
      .get(val, today) as Caixa
    logActivity({ type: 'fundo_added', entity_id: updated.id, title: 'Dinheiro adicionado ao caixa', amount: val })
    return updated
  }

  // Reabre um caixa já fechado no mesmo dia (vendas extras após fechamento)
  reopen(): Caixa {
    const today = new Date().toISOString().slice(0, 10)
    const caixa = getDb()
      .prepare('SELECT * FROM caixas WHERE date = ?')
      .get(today) as Caixa | null

    if (!caixa) throw new Error('Nenhum caixa registrado hoje.')
    if (caixa.status === 'aberto') throw new Error('O caixa já está aberto.')

    const reopened = getDb()
      .prepare(`
        UPDATE caixas
        SET status='aberto', closing_amount=NULL, sangria_id=NULL, closed_at=NULL
        WHERE date=? RETURNING *
      `)
      .get(today) as Caixa
    logActivity({ type: 'caixa_reopen', entity_id: reopened.id, title: 'Caixa reaberto' })
    return reopened
  }
}
