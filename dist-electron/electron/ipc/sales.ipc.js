"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerSalesIpc = registerSalesIpc;
const SalesService_1 = require("../../src/business/SalesService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const service = new SalesService_1.SalesService();
const logger = new LoggerService_1.LoggerService();
function registerSalesIpc(ipcMain) {
    ipcMain.handle('sales:list', async (_e, filters) => {
        try {
            return { ok: true, data: service.list(filters) };
        }
        catch (err) {
            logger.error('sales:list', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sales:get', async (_e, id) => {
        try {
            return { ok: true, data: service.getById(id) };
        }
        catch (err) {
            logger.error('sales:get', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sales:create', async (_e, data) => {
        try {
            const sale = service.create(data);
            logger.info('sale created', { id: sale.id, total: sale.total });
            return { ok: true, data: sale };
        }
        catch (err) {
            logger.error('sales:create', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sales:update', async (_e, id, data) => {
        try {
            const sale = service.update(id, data);
            logger.info('sale updated', { id });
            return { ok: true, data: sale };
        }
        catch (err) {
            logger.error('sales:update', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('sales:remove', async (_e, id) => {
        try {
            service.remove(id);
            logger.info('sale removed', { id });
            return { ok: true };
        }
        catch (err) {
            logger.error('sales:remove', err);
            return { ok: false, error: String(err) };
        }
    });
}
