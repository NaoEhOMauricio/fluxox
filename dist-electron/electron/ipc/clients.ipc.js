"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerClientsIpc = registerClientsIpc;
const ClientsService_1 = require("../../src/business/ClientsService");
const LoggerService_1 = require("../../src/utils/LoggerService");
const service = new ClientsService_1.ClientsService();
const logger = new LoggerService_1.LoggerService();
function registerClientsIpc(ipcMain) {
    ipcMain.handle('clients:list', async (_e, search) => {
        try {
            return { ok: true, data: service.list(search) };
        }
        catch (err) {
            logger.error('clients:list', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('clients:get', async (_e, id) => {
        try {
            return { ok: true, data: service.getById(id) };
        }
        catch (err) {
            logger.error('clients:get', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('clients:create', async (_e, data) => {
        try {
            const client = service.create(data);
            logger.info('client created', { id: client.id, name: client.name });
            return { ok: true, data: client };
        }
        catch (err) {
            logger.error('clients:create', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('clients:update', async (_e, id, data) => {
        try {
            const client = service.update(id, data);
            return { ok: true, data: client };
        }
        catch (err) {
            logger.error('clients:update', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('clients:remove', async (_e, id) => {
        try {
            service.remove(id);
            return { ok: true };
        }
        catch (err) {
            logger.error('clients:remove', err);
            return { ok: false, error: String(err) };
        }
    });
}
