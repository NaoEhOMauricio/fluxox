import { getDb } from '../data/database'

export interface LogEntry {
  type:       string
  entity_id?: number
  title:      string
  amount?:    number
  meta?:      Record<string, unknown>
}

/**
 * Grava um evento no activity_log.
 * Nunca lança exceção — falha de log não deve derrubar a operação principal.
 */
export function logActivity(entry: LogEntry): void {
  try {
    getDb()
      .prepare(`INSERT INTO activity_log (type, entity_id, title, amount, meta)
                VALUES (?, ?, ?, ?, ?)`)
      .run(
        entry.type,
        entry.entity_id ?? null,
        entry.title,
        entry.amount    ?? null,
        entry.meta      ? JSON.stringify(entry.meta) : null,
      )
  } catch {
    // non-fatal
  }
}
