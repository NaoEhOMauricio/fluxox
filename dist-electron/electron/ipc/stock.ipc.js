"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerStockIpc = registerStockIpc;
const StockService_1 = require("../../src/business/StockService");
const ReportsService_1 = require("../../src/business/ReportsService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const stock = new StockService_1.StockService();
const reports = new ReportsService_1.ReportsService();
const logger = new LoggerService_1.LoggerService();
function registerStockIpc(ipcMain) {
    ipcMain.handle('stock:listItems', async () => {
        try {
            return { ok: true, data: stock.listItems() };
        }
        catch (err) {
            logger.error('stock:listItems', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:createItem', async (_e, data) => {
        try {
            const item = stock.createItem(data);
            logger.info('stock item created', { id: item.id, name: item.name });
            return { ok: true, data: item };
        }
        catch (err) {
            logger.error('stock:createItem', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:updateItem', async (_e, id, data) => {
        try {
            return { ok: true, data: stock.updateItem(id, data) };
        }
        catch (err) {
            logger.error('stock:updateItem', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:removeItem', async (_e, id) => {
        try {
            stock.removeItem(id);
            return { ok: true };
        }
        catch (err) {
            logger.error('stock:removeItem', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:listMovements', async (_e, item_id, limit) => {
        try {
            return { ok: true, data: stock.listMovements(item_id, limit) };
        }
        catch (err) {
            logger.error('stock:listMovements', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:addMovement', async (_e, data) => {
        try {
            const mv = stock.addMovement(data);
            logger.info('stock movement', { type: mv.type, item: mv.item_id, qty: mv.quantity });
            return { ok: true, data: mv };
        }
        catch (err) {
            logger.error('stock:addMovement', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:cmv', async (_e, start, end) => {
        try {
            const cmvData = stock.cmv(start, end);
            // Adiciona CMV% usando o faturamento do período
            const rev = reports.summary({ start_date: start, end_date: end });
            cmvData.cmv_pct = rev.total_revenue > 0
                ? (cmvData.cmv / rev.total_revenue) * 100
                : 0;
            return { ok: true, data: cmvData };
        }
        catch (err) {
            logger.error('stock:cmv', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:lowStockItems', async () => {
        try {
            return { ok: true, data: stock.lowStockItems() };
        }
        catch (err) {
            logger.error('stock:lowStockItems', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:expiryItems', async () => {
        try {
            return { ok: true, data: stock.expiryItems() };
        }
        catch (err) {
            logger.error('stock:expiryItems', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('stock:totalValue', async () => {
        try {
            return { ok: true, data: stock.totalValue() };
        }
        catch (err) {
            logger.error('stock:totalValue', err);
            return { ok: false, error: String(err) };
        }
    });
}
