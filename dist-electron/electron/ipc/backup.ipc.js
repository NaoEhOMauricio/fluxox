"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerBackupIpc = registerBackupIpc;
const BackupService_1 = require("../../src/utils/BackupService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const service = new BackupService_1.BackupService();
const logger = new LoggerService_1.LoggerService();
function registerBackupIpc(ipcMain) {
    ipcMain.handle('backup:create', async () => {
        try {
            const file = service.create();
            logger.info('backup created', { file });
            return { ok: true, data: { file } };
        }
        catch (err) {
            logger.error('backup:create', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('backup:list', async () => {
        try {
            return { ok: true, data: service.list() };
        }
        catch (err) {
            logger.error('backup:list', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('backup:restore', async (_e, file) => {
        try {
            service.restore(file);
            logger.info('backup restored', { file });
            return { ok: true };
        }
        catch (err) {
            logger.error('backup:restore', err);
            return { ok: false, error: String(err) };
        }
    });
}
