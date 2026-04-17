import { IpcMain } from 'electron'
import { DeliveryService } from '../../src/business/DeliveryService'

const service = new DeliveryService()

export function registerDeliveryIpc(ipcMain: IpcMain): void {
  ipcMain.handle('delivery:list',         async ()           => wrap(() => service.list()))
  ipcMain.handle('delivery:create',       async (_e, dto)    => wrap(() => service.create(dto)))
  ipcMain.handle('delivery:remove',       async (_e, id)     => wrap(() => { service.remove(id) }))
  ipcMain.handle('delivery:cancel',       async (_e, id, reason) => wrap(() => service.cancel(id, reason)))
  ipcMain.handle('delivery:updateStatus', async (_e, id, st) => wrap(() => service.updateStatus(id, st)))
  ipcMain.handle('delivery:addItem',      async (_e, dto)    => wrap(() => service.addItem(dto)))
  ipcMain.handle('delivery:removeItem',   async (_e, id)     => wrap(() => { service.removeItem(id) }))
  ipcMain.handle('delivery:close',        async (_e, dto)    => wrap(() => { service.close(dto) }))
}

function wrap<T>(fn: () => T): { ok: boolean; data?: T; error?: string } {
  try   { return { ok: true, data: fn() } }
  catch (err) { return { ok: false, error: String(err) } }
}
