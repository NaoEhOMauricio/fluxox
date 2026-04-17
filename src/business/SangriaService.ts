import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type { Sangria, CreateSangriaDTO } from '../utils/types'

export class SangriaService {
  list(limit = 50): Sangria[] {
    return getDb()
      .prepare(`SELECT * FROM sangrias ORDER BY created_at DESC LIMIT ?`)
      .all(limit) as Sangria[]
  }

  create(dto: CreateSangriaDTO): Sangria {
    const amount = Number(dto.amount)
    if (!isFinite(amount) || amount <= 0) throw new Error('Valor inválido para sangria.')
    const reason = dto.reason?.trim().slice(0, 500) ?? ''
    const result = getDb()
      .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
      .get(amount, reason) as Sangria
    logActivity({ type: 'sangria', entity_id: result.id, title: reason || 'Sangria', amount: -amount })
    return result
  }

  totalToday(): number {
    const today = new Date().toISOString().slice(0, 10)
    const row = getDb()
      .prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM sangrias WHERE date(created_at) = ?`)
      .get(today) as { total: number }
    return row.total
  }

  totalByPeriod(start: string, end: string): number {
    const row = getDb()
      .prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM sangrias WHERE date(created_at) >= ? AND date(created_at) <= ?`)
      .get(start, end) as { total: number }
    return row.total
  }
}
