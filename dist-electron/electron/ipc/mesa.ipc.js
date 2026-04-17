"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMesaIpc = registerMesaIpc;
const MesaService_1 = require("../../src/business/MesaService");
const service = new MesaService_1.MesaService();
function registerMesaIpc(ipcMain) {
    ipcMain.handle('mesa:listTables', async () => wrap(() => service.listTables()));
    ipcMain.handle('mesa:createTable', async (_e, name) => wrap(() => service.createTable(name)));
    ipcMain.handle('mesa:removeTable', async (_e, id) => wrap(() => { service.removeTable(id); }));
    ipcMain.handle('mesa:openTable', async (_e, id) => wrap(() => service.openTable(id)));
    ipcMain.handle('mesa:addItem', async (_e, dto) => wrap(() => service.addItem(dto)));
    ipcMain.handle('mesa:removeItem', async (_e, id) => wrap(() => { service.removeItem(id); }));
    ipcMain.handle('mesa:closeTable', async (_e, dto) => wrap(() => service.closeTable(dto)));
}
function wrap(fn) {
    try {
        return { ok: true, data: fn() };
    }
    catch (err) {
        return { ok: false, error: String(err) };
    }
}
