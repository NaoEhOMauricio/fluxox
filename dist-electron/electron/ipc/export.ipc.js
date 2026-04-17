"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerExportIpc = registerExportIpc;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
function registerExportIpc(ipcMain) {
    ipcMain.handle('export:csv', async (_e, { filename, content }) => {
        try {
            const win = electron_1.BrowserWindow.getFocusedWindow();
            const result = await electron_1.dialog.showSaveDialog(win, {
                title: 'Salvar CSV',
                defaultPath: filename,
                filters: [{ name: 'CSV', extensions: ['csv'] }],
            });
            if (result.canceled || !result.filePath)
                return { ok: false, error: 'Cancelado' };
            // UTF-8 BOM so Excel opens correctly with accented characters
            fs_1.default.writeFileSync(result.filePath, '\uFEFF' + content, 'utf-8');
            return { ok: true };
        }
        catch (err) {
            return { ok: false, error: String(err) };
        }
    });
}
