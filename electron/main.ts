import { app, BrowserWindow, ipcMain, shell, dialog, Notification } from 'electron'
import path from 'path'
import { autoUpdater } from 'electron-updater'
import { registerSalesIpc } from './ipc/sales.ipc'
import { registerClientsIpc } from './ipc/clients.ipc'
import { registerReportsIpc } from './ipc/reports.ipc'
import { registerBackupIpc } from './ipc/backup.ipc'
import { registerExportIpc } from './ipc/export.ipc'
import { registerSangriaIpc } from './ipc/sangria.ipc'
import { registerExpensesIpc } from './ipc/expenses.ipc'
import { registerStockIpc } from './ipc/stock.ipc'
import { registerCaixaIpc } from './ipc/caixa.ipc'
import { registerMesaIpc } from './ipc/mesa.ipc'
import { registerDeliveryIpc } from './ipc/delivery.ipc'
import { initDatabase } from '../src/data/database'
import { CaixaService } from '../src/business/CaixaService'
import { BackupService } from '../src/utils/BackupService'
import { StockService } from '../src/business/StockService'
import { LoggerService } from '../src/utils/LoggerService'

const logger  = new LoggerService()
const backup  = new BackupService()
let allowQuit = false

// ─── Auto-backup ─────────────────────────────────────────────────────────────
// Roda no startup e a cada 24h. Mantém no máximo 7 cópias.

const MAX_BACKUPS     = 7
const BACKUP_INTERVAL = 24 * 60 * 60 * 1000  // 24 horas

function runAutoBackup() {
  try {
    backup.create()
    // Apaga os mais antigos se passar do limite
    const files = backup.list()  // ordenado do mais novo para o mais antigo
    files.slice(MAX_BACKUPS).forEach(f => {
      try {
        const fs = require('fs') as typeof import('fs')
        const p  = require('path') as typeof import('path')
        const backupDir = p.join(app.getPath('userData'), 'backups')
        fs.unlinkSync(p.join(backupDir, f))
      } catch { /* ignora */ }
    })
    logger.info('Auto-backup created')
  } catch (err) {
    logger.error('Auto-backup failed', err)
  }
}

// ─── Notificações de estoque ──────────────────────────────────────────────────

function showStockNotifications() {
  if (!Notification.isSupported()) return
  try {
    const stock = new StockService()

    const low    = stock.lowStockItems()
    const expiry = stock.expiryItems().filter(i => i.days_remaining <= 7)

    if (low.length > 0) {
      new Notification({
        title: `⚠️ Estoque baixo — ${low.length} ${low.length === 1 ? 'item' : 'itens'}`,
        body:  low.slice(0, 3).map(i => `${i.name}: ${i.quantity} ${i.unit}`).join('\n') +
               (low.length > 3 ? `\n...e mais ${low.length - 3}` : ''),
      }).show()
    }

    if (expiry.length > 0) {
      const expired = expiry.filter(i => i.days_remaining < 0)
      const soon    = expiry.filter(i => i.days_remaining >= 0)
      const lines: string[] = []
      expired.slice(0, 2).forEach(i => lines.push(`${i.name}: VENCIDO`))
      soon.slice(0, 2).forEach(i => lines.push(`${i.name}: vence em ${i.days_remaining}d`))
      new Notification({
        title: `📅 Validade — ${expiry.length} ${expiry.length === 1 ? 'item' : 'itens'}`,
        body:  lines.join('\n') + (expiry.length > 4 ? `\n...e mais ${expiry.length - 4}` : ''),
      }).show()
    }
  } catch (err) {
    logger.error('Stock notifications failed', err)
  }
}

// ─── Window ───────────────────────────────────────────────────────────────────

function createWindow(): void {
  const isDev = !app.isPackaged
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hidden',
    backgroundColor: '#0f172a',
    show: false,
  })

  // Open external links in the default browser (only allow http/https)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools()
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  win.once('ready-to-show', () => {
    win.show()
    logger.info('FluxoX started', { version: app.getVersion() })
    // Mostra notificações de estoque após a janela aparecer
    setTimeout(showStockNotifications, 2000)
  })
}

// ─── App ready ────────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  // Initialize SQLite database
  initDatabase()

  // Auto-backup no startup
  runAutoBackup()
  // Agenda backup a cada 24h enquanto o app estiver aberto
  setInterval(runAutoBackup, BACKUP_INTERVAL)

  // Register all IPC handlers
  registerSalesIpc(ipcMain)
  registerClientsIpc(ipcMain)
  registerReportsIpc(ipcMain)
  registerBackupIpc(ipcMain)
  registerExportIpc(ipcMain)
  registerSangriaIpc(ipcMain)
  registerExpensesIpc(ipcMain)
  registerStockIpc(ipcMain)
  registerCaixaIpc(ipcMain)
  registerMesaIpc(ipcMain)
  registerDeliveryIpc(ipcMain)

  // Apaga todos os dados operacionais, mantendo o schema
  ipcMain.handle('app:resetData', () => {
    try {
      const { getDb } = require('../src/data/database') as typeof import('../src/data/database')
      const db = getDb()
      db.transaction(() => {
        db.exec(`
          DELETE FROM daily_closings;
          DELETE FROM delivery_items;
          DELETE FROM delivery_orders;
          DELETE FROM mesa_items;
          DELETE FROM mesa_tables;
          DELETE FROM sale_items;
          DELETE FROM sales;
          DELETE FROM stock_movements;
          DELETE FROM stock_items;
          DELETE FROM sangrias;
          DELETE FROM caixas;
          DELETE FROM expenses;
          DELETE FROM clients;
          DELETE FROM activity_log;
        `)
      })()
      logger.info('All data reset by user')
      return { ok: true }
    } catch (err) {
      logger.error('app:resetData', err)
      return { ok: false, error: String(err) }
    }
  })

  // App controls — checa caixa aberto antes de sair
  ipcMain.handle('app:quit', () => {
    const caixa = new CaixaService().today()
    if (caixa?.status === 'aberto') {
      const choice = dialog.showMessageBoxSync({
        type:    'warning',
        title:   'Caixa ainda aberto',
        message: 'O caixa está aberto. Sair agora pode causar inconsistências no relatório do dia.',
        detail:  'Recomendamos fechar o caixa antes de sair.',
        buttons: ['Cancelar', 'Sair mesmo assim'],
        defaultId: 0,
        cancelId:  0,
      })
      if (choice !== 1) return  // usuário cancelou
    }
    logger.info('FluxoX quit by user')
    allowQuit = true
    app.quit()
  })

  createWindow()

  // ─── Auto-update ────────────────────────────────────────────────────────────
  if (app.isPackaged) {
    autoUpdater.autoDownload = true
    autoUpdater.autoInstallOnAppQuit = true

    autoUpdater.on('update-available', () => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('update-available')
    })

    autoUpdater.on('update-downloaded', () => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('update-downloaded')
    })

    autoUpdater.on('error', (err) => {
      logger.error('Auto-update error', err)
    })

    // Verifica após 3 segundos para não atrasar o startup
    setTimeout(() => autoUpdater.checkForUpdates(), 3000)
  }

  ipcMain.on('update:install', () => {
    autoUpdater.quitAndInstall()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Intercepta fechamento pelo botão X do sistema operacional
app.on('before-quit', (e) => {
  if (allowQuit) return   // já confirmado via app:quit
  const caixa = (() => { try { return new CaixaService().today() } catch { return null } })()
  if (caixa?.status === 'aberto') {
    e.preventDefault()
    const choice = dialog.showMessageBoxSync({
      type:    'warning',
      title:   'Caixa ainda aberto',
      message: 'O caixa está aberto. Sair agora pode causar inconsistências no relatório do dia.',
      detail:  'Recomendamos fechar o caixa antes de sair.',
      buttons: ['Cancelar', 'Sair mesmo assim'],
      defaultId: 0,
      cancelId:  0,
    })
    if (choice === 1) {
      allowQuit = true
      logger.info('FluxoX force-quit with open caixa')
      app.quit()
    }
  }
})

app.on('window-all-closed', () => {
  logger.info('FluxoX closed')
  if (process.platform !== 'darwin') app.quit()
})
