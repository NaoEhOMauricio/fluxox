import { IpcMain } from 'electron'
import { MesaService } from '../../src/business/MesaService'

const service = new MesaService()

export function registerMesaIpc(ipcMain: IpcMain): void {
  ipcMain.handle('mesa:listTables',  async ()          => wrap(() => service.listTables()))
  ipcMain.handle('mesa:createTable', async (_e, name)  => wrap(() => service.createTable(name)))
  ipcMain.handle('mesa:removeTable', async (_e, id)    => wrap(() => { service.removeTable(id) }))
  ipcMain.handle('mesa:openTable',   async (_e, id)    => wrap(() => service.openTable(id)))
  ipcMain.handle('mesa:addItem',     async (_e, dto)   => wrap(() => service.addItem(dto)))
  ipcMain.handle('mesa:removeItem',  async (_e, id)    => wrap(() => { service.removeItem(id) }))
  ipcMain.handle('mesa:closeTable',  async (_e, dto)          => wrap(() => service.closeTable(dto)))
  ipcMain.handle('mesa:cancelTable', async (_e, id, reason)   => wrap(() => service.cancelTable(id, reason)))
}

function wrap<T>(fn: () => T): { ok: boolean; data?: T; error?: string } {
  try   { return { ok: true, data: fn() } }
  catch (err) { return { ok: false, error: String(err) } }
}
