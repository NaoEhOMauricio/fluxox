import { IpcMain } from 'electron'
import { SalesService } from '../../src/business/SalesService'
import { LoggerService } from '../../src/utils/LoggerService'
import type { CreateSaleDTO, UpdateSaleDTO, SaleFilters } from '../../src/utils/types'

const service = new SalesService()
const logger  = new LoggerService()

export function registerSalesIpc(ipcMain: IpcMain): void {
  ipcMain.handle('sales:list', async (_e, filters?: SaleFilters) => {
    try {
      return { ok: true, data: service.list(filters) }
    } catch (err) {
      logger.error('sales:list', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sales:get', async (_e, id: number) => {
    try {
      return { ok: true, data: service.getById(id) }
    } catch (err) {
      logger.error('sales:get', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sales:create', async (_e, data: CreateSaleDTO) => {
    try {
      const sale = service.create(data)
      logger.info('sale created', { id: sale.id, total: sale.total })
      return { ok: true, data: sale }
    } catch (err) {
      logger.error('sales:create', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sales:update', async (_e, id: number, data: UpdateSaleDTO) => {
    try {
      const sale = service.update(id, data)
      logger.info('sale updated', { id })
      return { ok: true, data: sale }
    } catch (err) {
      logger.error('sales:update', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sales:remove', async (_e, id: number) => {
    try {
      service.remove(id)
      logger.info('sale removed', { id })
      return { ok: true }
    } catch (err) {
      logger.error('sales:remove', err)
      return { ok: false, error: String(err) }
    }
  })
}
