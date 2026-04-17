import { IpcMain } from 'electron'
import { ClientsService } from '../../src/business/ClientsService'
import { LoggerService } from '../../src/utils/LoggerService'
import type { CreateClientDTO, UpdateClientDTO } from '../../src/utils/types'

const service = new ClientsService()
const logger  = new LoggerService()

export function registerClientsIpc(ipcMain: IpcMain): void {
  ipcMain.handle('clients:list', async (_e, search?: string) => {
    try {
      return { ok: true, data: service.list(search) }
    } catch (err) {
      logger.error('clients:list', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('clients:get', async (_e, id: number) => {
    try {
      return { ok: true, data: service.getById(id) }
    } catch (err) {
      logger.error('clients:get', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('clients:create', async (_e, data: CreateClientDTO) => {
    try {
      const client = service.create(data)
      logger.info('client created', { id: client.id, name: client.name })
      return { ok: true, data: client }
    } catch (err) {
      logger.error('clients:create', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('clients:update', async (_e, id: number, data: UpdateClientDTO) => {
    try {
      const client = service.update(id, data)
      return { ok: true, data: client }
    } catch (err) {
      logger.error('clients:update', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('clients:remove', async (_e, id: number) => {
    try {
      service.remove(id)
      return { ok: true }
    } catch (err) {
      logger.error('clients:remove', err)
      return { ok: false, error: String(err) }
    }
  })
}
