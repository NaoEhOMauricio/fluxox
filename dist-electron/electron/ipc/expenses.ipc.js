"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerExpensesIpc = registerExpensesIpc;
const ExpensesService_1 = require("../../src/business/ExpensesService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const service = new ExpensesService_1.ExpensesService();
const logger = new LoggerService_1.LoggerService();
function registerExpensesIpc(ipcMain) {
    ipcMain.handle('expenses:list', async (_e, filters) => {
        try {
            return { ok: true, data: service.list(filters) };
        }
        catch (err) {
            logger.error('expenses:list', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('expenses:create', async (_e, data) => {
        try {
            const expense = service.create(data);
            logger.info('expense created', { id: expense.id, amount: expense.amount, category: expense.category });
            return { ok: true, data: expense };
        }
        catch (err) {
            logger.error('expenses:create', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('expenses:remove', async (_e, id) => {
        try {
            service.remove(id);
            logger.info('expense removed', { id });
            return { ok: true };
        }
        catch (err) {
            logger.error('expenses:remove', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('expenses:totalByCategory', async (_e, start, end) => {
        try {
            return { ok: true, data: service.totalByCategory(start, end) };
        }
        catch (err) {
            logger.error('expenses:totalByCategory', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('expenses:totalPeriod', async (_e, start, end) => {
        try {
            return { ok: true, data: service.totalPeriod(start, end) };
        }
        catch (err) {
            logger.error('expenses:totalPeriod', err);
            return { ok: false, error: String(err) };
        }
    });
}
