import { IpcMain, dialog, BrowserWindow } from 'electron'
import fs from 'fs'

export function registerExportIpc(ipcMain: IpcMain): void {
  ipcMain.handle('export:csv', async (_e, { filename, content }: { filename: string; content: string }) => {
    try {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showSaveDialog(win!, {
        title:       'Salvar CSV',
        defaultPath: filename,
        filters:     [{ name: 'CSV', extensions: ['csv'] }],
      })
      if (result.canceled || !result.filePath) return { ok: false, error: 'Cancelado' }
      // UTF-8 BOM so Excel opens correctly with accented characters
      fs.writeFileSync(result.filePath, '\uFEFF' + content, 'utf-8')
      return { ok: true }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })
}
