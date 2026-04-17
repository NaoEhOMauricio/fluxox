import { IpcMain } from 'electron'
import { ExpensesService } from '../../src/business/ExpensesService'
import { LoggerService } from '../../src/utils/LoggerService'
import type { CreateExpenseDTO, ExpenseFilters } from '../../src/utils/types'

const service = new ExpensesService()
const logger  = new LoggerService()

export function registerExpensesIpc(ipcMain: IpcMain): void {
  ipcMain.handle('expenses:list', async (_e, filters?: ExpenseFilters) => {
    try {
      return { ok: true, data: service.list(filters) }
    } catch (err) {
      logger.error('expenses:list', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('expenses:create', async (_e, data: CreateExpenseDTO) => {
    try {
      const expense = service.create(data)
      logger.info('expense created', { id: expense.id, amount: expense.amount, category: expense.category })
      return { ok: true, data: expense }
    } catch (err) {
      logger.error('expenses:create', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('expenses:remove', async (_e, id: number) => {
    try {
      service.remove(id)
      logger.info('expense removed', { id })
      return { ok: true }
    } catch (err) {
      logger.error('expenses:remove', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('expenses:totalByCategory', async (_e, start?: string, end?: string) => {
    try {
      return { ok: true, data: service.totalByCategory(start, end) }
    } catch (err) {
      logger.error('expenses:totalByCategory', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('expenses:totalPeriod', async (_e, start?: string, end?: string) => {
    try {
      return { ok: true, data: service.totalPeriod(start, end) }
    } catch (err) {
      logger.error('expenses:totalPeriod', err)
      return { ok: false, error: String(err) }
    }
  })
}
