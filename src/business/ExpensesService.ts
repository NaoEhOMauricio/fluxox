import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type { Expense, CreateExpenseDTO, ExpenseFilters } from '../utils/types'

export class ExpensesService {
  list(filters: ExpenseFilters = {}): Expense[] {
    const conditions: string[] = []
    const args: unknown[] = []

    if (filters.start_date) { conditions.push('date >= ?'); args.push(filters.start_date) }
    if (filters.end_date)   { conditions.push('date <= ?'); args.push(filters.end_date) }
    if (filters.category)   { conditions.push('category = ?'); args.push(filters.category) }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''
    return getDb()
      .prepare(`SELECT * FROM expenses ${where} ORDER BY date DESC, id DESC`)
      .all(...args) as Expense[]
  }

  create(dto: CreateExpenseDTO): Expense {
    const amount = Number(dto.amount)
    if (!isFinite(amount) || amount <= 0) throw new Error('Valor inválido.')
    const description = dto.description.trim().slice(0, 200)
    if (!description) throw new Error('Descrição obrigatória.')
    const category = dto.category?.trim().slice(0, 50) || 'outros'
    const date     = dto.date || new Date().toISOString().slice(0, 10)
    const notes    = dto.notes?.trim().slice(0, 500) ?? ''
    const expense = getDb()
      .prepare(`INSERT INTO expenses (description, amount, category, date, notes) VALUES (?,?,?,?,?) RETURNING *`)
      .get(description, amount, category, date, notes) as Expense
    logActivity({ type: 'expense_created', entity_id: expense.id, title: description, amount: -amount, meta: { category, notes: notes || null } })
    return expense
  }

  remove(id: number): void {
    const exp = getDb().prepare('SELECT * FROM expenses WHERE id = ?').get(id) as Expense | undefined
    getDb().prepare('DELETE FROM expenses WHERE id = ?').run(id)
    if (exp) logActivity({ type: 'expense_deleted', entity_id: id, title: `Gasto excluído: ${exp.description}`, amount: exp.amount, meta: { category: exp.category } })
  }

  totalByCategory(start_date?: string, end_date?: string): { category: string; total: number }[] {
    const conditions: string[] = []
    const args: unknown[] = []
    if (start_date) { conditions.push('date >= ?'); args.push(start_date) }
    if (end_date)   { conditions.push('date <= ?'); args.push(end_date) }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''
    return getDb()
      .prepare(`SELECT category, COALESCE(SUM(amount),0) AS total FROM expenses ${where} GROUP BY category ORDER BY total DESC`)
      .all(...args) as { category: string; total: number }[]
  }

  totalPeriod(start_date?: string, end_date?: string): number {
    const conditions: string[] = []
    const args: unknown[] = []
    if (start_date) { conditions.push('date >= ?'); args.push(start_date) }
    if (end_date)   { conditions.push('date <= ?'); args.push(end_date) }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''
    const row = getDb()
      .prepare(`SELECT COALESCE(SUM(amount),0) AS total FROM expenses ${where}`)
      .get(...args) as { total: number }
    return row.total
  }
}
