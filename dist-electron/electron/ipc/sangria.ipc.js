"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerSangriaIpc = registerSangriaIpc;
const SangriaService_1 = require("../../src/business/SangriaService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const service = new SangriaService_1.SangriaService();
const logger = new LoggerService_1.LoggerService();
function registerSangriaIpc(ipcMain) {
    ipcMain.handle('sangria:list', async (_e, limit) => {
        try {
            return { ok: true, data: service.list(limit) };
        }
        catch (err) {
            logger.error('sangria:list', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sangria:create', async (_e, data) => {
        try {
            const sangria = service.create(data);
            logger.info('sangria created', { id: sangria.id, amount: sangria.amount });
            return { ok: true, data: sangria };
        }
        catch (err) {
            logger.error('sangria:create', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sangria:totalToday', async () => {
        try {
            return { ok: true, data: service.totalToday() };
        }
        catch (err) {
            logger.error('sangria:totalToday', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sangria:totalByPeriod', async (_e, start, end) => {
        try {
            return { ok: true, data: service.totalByPeriod(start, end) };
        }
        catch (err) {
            logger.error('sangria:totalByPeriod', err);
            return { ok: false, error: String(err) };
        }
    });
}
