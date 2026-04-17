"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerDeliveryIpc = registerDeliveryIpc;
const DeliveryService_1 = require("../../src/business/DeliveryService");
const service = new DeliveryService_1.DeliveryService();
function registerDeliveryIpc(ipcMain) {
    ipcMain.handle('delivery:list', async () => wrap(() => service.list()));
    ipcMain.handle('delivery:create', async (_e, dto) => wrap(() => service.create(dto)));
    ipcMain.handle('delivery:remove', async (_e, id) => wrap(() => { service.remove(id); }));
    ipcMain.handle('delivery:cancel', async (_e, id) => wrap(() => service.cancel(id)));
    ipcMain.handle('delivery:updateStatus', async (_e, id, st) => wrap(() => service.updateStatus(id, st)));
    ipcMain.handle('delivery:addItem', async (_e, dto) => wrap(() => service.addItem(dto)));
    ipcMain.handle('delivery:removeItem', async (_e, id) => wrap(() => { service.removeItem(id); }));
    ipcMain.handle('delivery:close', async (_e, dto) => wrap(() => { service.close(dto); }));
}
function wrap(fn) {
    try {
        return { ok: true, data: fn() };
    }
    catch (err) {
        return { ok: false, error: String(err) };
    }
}
