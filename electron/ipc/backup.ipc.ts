import { IpcMain } from 'electron'
import { BackupService } from '../../src/utils/BackupService'
import { LoggerService } from '../../src/utils/LoggerService'

const service = new BackupService()
const logger  = new LoggerService()

export function registerBackupIpc(ipcMain: IpcMain): void {
  ipcMain.handle('backup:create', async () => {
    try {
      const file = service.create()
      logger.info('backup created', { file })
      return { ok: true, data: { file } }
    } catch (err) {
      logger.error('backup:create', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('backup:list', async () => {
    try {
      return { ok: true, data: service.list() }
    } catch (err) {
      logger.error('backup:list', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('backup:restore', async (_e, file: string) => {
    try {
      service.restore(file)
      logger.info('backup restored', { file })
      return { ok: true }
    } catch (err) {
      logger.error('backup:restore', err)
      return { ok: false, error: String(err) }
    }
  })
}
