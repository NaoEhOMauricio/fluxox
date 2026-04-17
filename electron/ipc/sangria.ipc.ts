import { IpcMain } from 'electron'
import { SangriaService } from '../../src/business/SangriaService'
import { LoggerService } from '../../src/utils/LoggerService'
import type { CreateSangriaDTO } from '../../src/utils/types'

const service = new SangriaService()
const logger  = new LoggerService()

export function registerSangriaIpc(ipcMain: IpcMain): void {
  ipcMain.handle('sangria:list', async (_e, limit?: number) => {
    try {
      return { ok: true, data: service.list(limit) }
    } catch (err) {
      logger.error('sangria:list', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sangria:create', async (_e, data: CreateSangriaDTO) => {
    try {
      const sangria = service.create(data)
      logger.info('sangria created', { id: sangria.id, amount: sangria.amount })
      return { ok: true, data: sangria }
    } catch (err) {
      logger.error('sangria:create', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sangria:totalToday', async () => {
    try {
      return { ok: true, data: service.totalToday() }
    } catch (err) {
      logger.error('sangria:totalToday', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('sangria:totalByPeriod', async (_e, start: string, end: string) => {
    try {
      return { ok: true, data: service.totalByPeriod(start, end) }
    } catch (err) {
      logger.error('sangria:totalByPeriod', err)
      return { ok: false, error: String(err) }
    }
  })
}
