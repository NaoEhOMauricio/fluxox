"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const sales_ipc_1 = require("./ipc/sales.ipc");
const clients_ipc_1 = require("./ipc/clients.ipc");
const reports_ipc_1 = require("./ipc/reports.ipc");
const backup_ipc_1 = require("./ipc/backup.ipc");
const export_ipc_1 = require("./ipc/export.ipc");
const sangria_ipc_1 = require("./ipc/sangria.ipc");
const expenses_ipc_1 = require("./ipc/expenses.ipc");
const stock_ipc_1 = require("./ipc/stock.ipc");
const caixa_ipc_1 = require("./ipc/caixa.ipc");
const mesa_ipc_1 = require("./ipc/mesa.ipc");
const delivery_ipc_1 = require("./ipc/delivery.ipc");
const database_1 = require("../src/data/database");
const CaixaService_1 = require("../src/business/CaixaService");
const BackupService_1 = require("../src/utils/BackupService");
const StockService_1 = require("../src/business/StockService");
const LoggerService_1 = require("../src/utils/LoggerService");
const logger = new LoggerService_1.LoggerService();
const backup = new BackupService_1.BackupService();
let allowQuit = false;
// ─── Auto-backup ─────────────────────────────────────────────────────────────
// Roda no startup e a cada 24h. Mantém no máximo 7 cópias.
const MAX_BACKUPS = 7;
const BACKUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 horas
function runAutoBackup() {
    try {
        backup.create();
        // Apaga os mais antigos se passar do limite
        const files = backup.list(); // ordenado do mais novo para o mais antigo
        files.slice(MAX_BACKUPS).forEach(f => {
            try {
                const fs = require('fs');
                const p = require('path');
                const backupDir = p.join(electron_1.app.getPath('userData'), 'backups');
                fs.unlinkSync(p.join(backupDir, f));
            }
            catch { /* ignora */ }
        });
        logger.info('Auto-backup created');
    }
    catch (err) {
        logger.error('Auto-backup failed', err);
    }
}
// ─── Notificações de estoque ──────────────────────────────────────────────────
function showStockNotifications() {
    if (!electron_1.Notification.isSupported())
        return;
    try {
        const stock = new StockService_1.StockService();
        const low = stock.lowStockItems();
        const expiry = stock.expiryItems().filter(i => i.days_remaining <= 7);
        if (low.length > 0) {
            new electron_1.Notification({
                title: `⚠️ Estoque baixo — ${low.length} ${low.length === 1 ? 'item' : 'itens'}`,
                body: low.slice(0, 3).map(i => `${i.name}: ${i.quantity} ${i.unit}`).join('\n') +
                    (low.length > 3 ? `\n...e mais ${low.length - 3}` : ''),
            }).show();
        }
        if (expiry.length > 0) {
            const expired = expiry.filter(i => i.days_remaining < 0);
            const soon = expiry.filter(i => i.days_remaining >= 0);
            const lines = [];
            expired.slice(0, 2).forEach(i => lines.push(`${i.name}: VENCIDO`));
            soon.slice(0, 2).forEach(i => lines.push(`${i.name}: vence em ${i.days_remaining}d`));
            new electron_1.Notification({
                title: `📅 Validade — ${expiry.length} ${expiry.length === 1 ? 'item' : 'itens'}`,
                body: lines.join('\n') + (expiry.length > 4 ? `\n...e mais ${expiry.length - 4}` : ''),
            }).show();
        }
    }
    catch (err) {
        logger.error('Stock notifications failed', err);
    }
}
// ─── Window ───────────────────────────────────────────────────────────────────
function createWindow() {
    const isDev = !electron_1.app.isPackaged;
    const win = new electron_1.BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
        titleBarStyle: 'hidden',
        backgroundColor: '#0f172a',
        show: false,
    });
    // Open external links in the default browser (only allow http/https)
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('https://') || url.startsWith('http://')) {
            electron_1.shell.openExternal(url);
        }
        return { action: 'deny' };
    });
    if (isDev) {
        win.loadURL('http://localhost:5173');
        win.webContents.openDevTools();
    }
    else {
        win.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
    }
    win.once('ready-to-show', () => {
        win.show();
        logger.info('FluxoX started', { version: electron_1.app.getVersion() });
        // Mostra notificações de estoque após a janela aparecer
        setTimeout(showStockNotifications, 2000);
    });
}
// ─── App ready ────────────────────────────────────────────────────────────────
electron_1.app.whenReady().then(() => {
    // Initialize SQLite database
    (0, database_1.initDatabase)();
    // Auto-backup no startup
    runAutoBackup();
    // Agenda backup a cada 24h enquanto o app estiver aberto
    setInterval(runAutoBackup, BACKUP_INTERVAL);
    // Register all IPC handlers
    (0, sales_ipc_1.registerSalesIpc)(electron_1.ipcMain);
    (0, clients_ipc_1.registerClientsIpc)(electron_1.ipcMain);
    (0, reports_ipc_1.registerReportsIpc)(electron_1.ipcMain);
    (0, backup_ipc_1.registerBackupIpc)(electron_1.ipcMain);
    (0, export_ipc_1.registerExportIpc)(electron_1.ipcMain);
    (0, sangria_ipc_1.registerSangriaIpc)(electron_1.ipcMain);
    (0, expenses_ipc_1.registerExpensesIpc)(electron_1.ipcMain);
    (0, stock_ipc_1.registerStockIpc)(electron_1.ipcMain);
    (0, caixa_ipc_1.registerCaixaIpc)(electron_1.ipcMain);
    (0, mesa_ipc_1.registerMesaIpc)(electron_1.ipcMain);
    (0, delivery_ipc_1.registerDeliveryIpc)(electron_1.ipcMain);
    // Apaga todos os dados operacionais, mantendo o schema
    electron_1.ipcMain.handle('app:resetData', () => {
        try {
            const { getDb } = require('../src/data/database');
            const db = getDb();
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
        `);
            })();
            logger.info('All data reset by user');
            return { ok: true };
        }
        catch (err) {
            logger.error('app:resetData', err);
            return { ok: false, error: String(err) };
        }
    });
    // App controls — checa caixa aberto antes de sair
    electron_1.ipcMain.handle('app:quit', () => {
        const caixa = new CaixaService_1.CaixaService().today();
        if (caixa?.status === 'aberto') {
            const choice = electron_1.dialog.showMessageBoxSync({
                type: 'warning',
                title: 'Caixa ainda aberto',
                message: 'O caixa está aberto. Sair agora pode causar inconsistências no relatório do dia.',
                detail: 'Recomendamos fechar o caixa antes de sair.',
                buttons: ['Cancelar', 'Sair mesmo assim'],
                defaultId: 0,
                cancelId: 0,
            });
            if (choice !== 1)
                return; // usuário cancelou
        }
        logger.info('FluxoX quit by user');
        allowQuit = true;
        electron_1.app.quit();
    });
    createWindow();
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0)
            createWindow();
    });
});
// Intercepta fechamento pelo botão X do sistema operacional
electron_1.app.on('before-quit', (e) => {
    if (allowQuit)
        return; // já confirmado via app:quit
    const caixa = (() => { try {
        return new CaixaService_1.CaixaService().today();
    }
    catch {
        return null;
    } })();
    if (caixa?.status === 'aberto') {
        e.preventDefault();
        const choice = electron_1.dialog.showMessageBoxSync({
            type: 'warning',
            title: 'Caixa ainda aberto',
            message: 'O caixa está aberto. Sair agora pode causar inconsistências no relatório do dia.',
            detail: 'Recomendamos fechar o caixa antes de sair.',
            buttons: ['Cancelar', 'Sair mesmo assim'],
            defaultId: 0,
            cancelId: 0,
        });
        if (choice === 1) {
            allowQuit = true;
            logger.info('FluxoX force-quit with open caixa');
            electron_1.app.quit();
        }
    }
});
electron_1.app.on('window-all-closed', () => {
    logger.info('FluxoX closed');
    if (process.platform !== 'darwin')
        electron_1.app.quit();
});
