"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerCaixaIpc = registerCaixaIpc;
const CaixaService_1 = require("../../src/business/CaixaService");
const ReportsService_1 = require("../../src/business/ReportsService");
const StockService_1 = require("../../src/business/StockService");
const ExpensesService_1 = require("../../src/business/ExpensesService");
const SangriaService_1 = require("../../src/business/SangriaService");
const database_1 = require("../../src/data/database");
const LoggerService_1 = require("../../src/utils/LoggerService");
const caixaService = new CaixaService_1.CaixaService();
const reportsService = new ReportsService_1.ReportsService();
const stockService = new StockService_1.StockService();
const expService = new ExpensesService_1.ExpensesService();
const sangService = new SangriaService_1.SangriaService();
const logger = new LoggerService_1.LoggerService();
function registerCaixaIpc(ipcMain) {
    ipcMain.handle('caixa:byDate', async (_e, date) => {
        try {
            return { ok: true, data: caixaService.byDate(date) };
        }
        catch (err) {
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:today', async () => {
        try {
            return { ok: true, data: caixaService.today() };
        }
        catch (err) {
            logger.error('caixa:today', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:stale', async () => {
        try {
            return { ok: true, data: caixaService.staleCaixa() };
        }
        catch (err) {
            logger.error('caixa:stale', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:history', async (_e, limit) => {
        try {
            return { ok: true, data: caixaService.history(limit) };
        }
        catch (err) {
            logger.error('caixa:history', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:closeStale', async (_e, date, dto) => {
        try {
            const caixa = caixaService.closeByDate(date, dto);
            logger.info('stale caixa closed', { date, closing_amount: dto.sangria_amount });
            // Auto-salva o relatório do dia anterior
            try {
                const params = { start_date: date, end_date: date };
                const summary = reportsService.summary(params);
                const cmvData = stockService.cmv(date, date);
                const totalExp = expService.totalPeriod(date, date);
                const totalSang = sangService.totalByPeriod(date, date);
                const cmvPct = summary.total_revenue > 0 ? (cmvData.cmv / summary.total_revenue) * 100 : 0;
                const gross = summary.total_revenue - cmvData.cmv;
                const net = gross - totalExp - totalSang;
                const db = (0, database_1.getDb)();
                const existing = db.prepare('SELECT id FROM daily_closings WHERE date = ?').get(date);
                if (existing) {
                    db.prepare(`UPDATE daily_closings SET total_sales=?,total_revenue=?,cmv=?,cmv_pct=?,operational_expenses=?,sangrias=?,gross_profit=?,net_result=?,saved_at=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE date=?`)
                        .run(summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, gross, net, date);
                }
                else {
                    db.prepare(`INSERT INTO daily_closings (date,total_sales,total_revenue,cmv,cmv_pct,operational_expenses,sangrias,gross_profit,net_result) VALUES (?,?,?,?,?,?,?,?,?)`)
                        .run(date, summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, gross, net);
                }
            }
            catch (reportErr) {
                logger.error('caixa:closeStale auto-report failed (non-fatal)', reportErr);
            }
            return { ok: true, data: caixa };
        }
        catch (err) {
            logger.error('caixa:closeStale', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:addFundo', async (_e, amount) => {
        try {
            const caixa = caixaService.addFundo(amount);
            logger.info('caixa fundo added', { amount });
            return { ok: true, data: caixa };
        }
        catch (err) {
            logger.error('caixa:addFundo', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:open', async (_e, dto) => {
        try {
            const caixa = caixaService.open(dto);
            logger.info('caixa opened', { date: caixa.date, opening_amount: caixa.opening_amount });
            return { ok: true, data: caixa };
        }
        catch (err) {
            logger.error('caixa:open', err);
            return { ok: false, error: String(err) };
        }
    });
    // Fecha o caixa (cria sangria) e auto-salva o relatório diário
    ipcMain.handle('caixa:reopen', async () => {
        try {
            const caixa = caixaService.reopen();
            logger.info('caixa reopened', { date: caixa.date });
            return { ok: true, data: caixa };
        }
        catch (err) {
            logger.error('caixa:reopen', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('caixa:close', async (_e, dto) => {
        try {
            const { caixa } = caixaService.close(dto);
            const date = caixa.date;
            // Auto-salva o fechamento diário silenciosamente
            try {
                const params = { start_date: date, end_date: date };
                const summary = reportsService.summary(params);
                const cmvData = stockService.cmv(date, date);
                const totalExp = expService.totalPeriod(date, date);
                const expByCat = expService.totalByCategory(date, date);
                const totalSang = sangService.totalByPeriod(date, date);
                const cmvPct = summary.total_revenue > 0
                    ? (cmvData.cmv / summary.total_revenue) * 100
                    : 0;
                const grossProfit = summary.total_revenue - cmvData.cmv;
                const netResult = grossProfit - totalExp - totalSang;
                const db = (0, database_1.getDb)();
                const existing = db.prepare('SELECT id FROM daily_closings WHERE date = ?').get(date);
                if (existing) {
                    db.prepare(`
            UPDATE daily_closings
            SET total_sales=?, total_revenue=?, cmv=?, cmv_pct=?,
                operational_expenses=?, sangrias=?, gross_profit=?, net_result=?,
                saved_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
            WHERE date=?
          `).run(summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, grossProfit, netResult, date);
                }
                else {
                    db.prepare(`
            INSERT INTO daily_closings
              (date, total_sales, total_revenue, cmv, cmv_pct,
               operational_expenses, sangrias, gross_profit, net_result)
            VALUES (?,?,?,?,?,?,?,?,?)
          `).run(date, summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, grossProfit, netResult);
                }
                logger.info('daily closing auto-saved on caixa close', { date, net_result: netResult });
                // suppress unused vars
                void expByCat;
            }
            catch (reportErr) {
                logger.error('caixa:close auto-report failed (non-fatal)', reportErr);
            }
            logger.info('caixa closed', { date, closing_amount: dto.sangria_amount });
            return { ok: true, data: caixa };
        }
        catch (err) {
            logger.error('caixa:close', err);
            return { ok: false, error: String(err) };
        }
    });
}
