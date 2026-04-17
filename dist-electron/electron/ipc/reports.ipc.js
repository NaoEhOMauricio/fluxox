"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerReportsIpc = registerReportsIpc;
const ReportsService_1 = require("../../src/business/ReportsService");
const StockService_1 = require("../../src/business/StockService");
const ExpensesService_1 = require("../../src/business/ExpensesService");
const SangriaService_1 = require("../../src/business/SangriaService");
const database_1 = require("../../src/data/database");
const LoggerService_1 = require("../../src/utils/LoggerService");
const reports = new ReportsService_1.ReportsService();
const stock = new StockService_1.StockService();
const expenses = new ExpensesService_1.ExpensesService();
const sangria = new SangriaService_1.SangriaService();
const logger = new LoggerService_1.LoggerService();
function registerReportsIpc(ipcMain) {
    ipcMain.handle('reports:summary', async (_e, params) => {
        try {
            return { ok: true, data: reports.summary(params) };
        }
        catch (err) {
            logger.error('reports:summary', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:byPeriod', async (_e, params) => {
        try {
            return { ok: true, data: reports.byPeriod(params) };
        }
        catch (err) {
            logger.error('reports:byPeriod', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:byClient', async (_e, params) => {
        try {
            return { ok: true, data: reports.byClient(params) };
        }
        catch (err) {
            logger.error('reports:byClient', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:byProduct', async (_e, params) => {
        try {
            return { ok: true, data: reports.byProduct(params) };
        }
        catch (err) {
            logger.error('reports:byProduct', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:byPayment', async (_e, params) => {
        try {
            return { ok: true, data: reports.byPayment(params) };
        }
        catch (err) {
            logger.error('reports:byPayment', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:topProducts', async (_e, params) => {
        try {
            return { ok: true, data: reports.topProducts(params) };
        }
        catch (err) {
            logger.error('reports:topProducts', err);
            return { ok: false, error: String(err) };
        }
    });
    // ─── Fechamento do Dia ─────────────────────────────────────────────────────
    // Agrega todos os dados do dia: vendas, CMV, gastos, sangrias → resultado líquido
    ipcMain.handle('reports:dailyClosing', async (_e, date) => {
        try {
            const params = { start_date: date, end_date: date };
            const summary = reports.summary(params);
            const cmvData = stock.cmv(date, date);
            const totalExpenses = expenses.totalPeriod(date, date);
            const expByCategory = expenses.totalByCategory(date, date);
            const totalSangrias = sangria.totalByPeriod(date, date);
            const cmvPct = summary.total_revenue > 0
                ? (cmvData.cmv / summary.total_revenue) * 100
                : 0;
            const grossProfit = summary.total_revenue - cmvData.cmv;
            const netResult = grossProfit - totalExpenses - totalSangrias;
            const closing = {
                date,
                total_sales: summary.total_sales,
                total_revenue: summary.total_revenue,
                revenue_by_payment: summary.revenue_by_payment,
                top_product: summary.top_product,
                cmv: cmvData.cmv,
                cmv_pct: cmvPct,
                opening_stock: cmvData.opening_stock,
                closing_stock: cmvData.closing_stock,
                purchases: cmvData.purchases,
                operational_expenses: totalExpenses,
                expenses_by_category: expByCategory,
                sangrias: totalSangrias,
                gross_profit: grossProfit,
                net_result: netResult,
            };
            return { ok: true, data: closing };
        }
        catch (err) {
            logger.error('reports:dailyClosing', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:saveClosing', async (_e, closing) => {
        try {
            const db = (0, database_1.getDb)();
            const existing = db.prepare('SELECT id FROM daily_closings WHERE date = ?').get(closing.date);
            if (existing) {
                db.prepare(`
          UPDATE daily_closings
          SET total_sales=?, total_revenue=?, cmv=?, cmv_pct=?,
              operational_expenses=?, sangrias=?, gross_profit=?, net_result=?,
              notes=?, saved_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE date=?
        `).run(closing.total_sales, closing.total_revenue, closing.cmv, closing.cmv_pct, closing.operational_expenses, closing.sangrias, closing.gross_profit, closing.net_result, closing.notes ?? null, closing.date);
            }
            else {
                db.prepare(`
          INSERT INTO daily_closings
            (date, total_sales, total_revenue, cmv, cmv_pct,
             operational_expenses, sangrias, gross_profit, net_result, notes)
          VALUES (?,?,?,?,?,?,?,?,?,?)
        `).run(closing.date, closing.total_sales, closing.total_revenue, closing.cmv, closing.cmv_pct, closing.operational_expenses, closing.sangrias, closing.gross_profit, closing.net_result, closing.notes ?? null);
            }
            logger.info('daily closing saved', { date: closing.date, net_result: closing.net_result });
            return { ok: true };
        }
        catch (err) {
            logger.error('reports:saveClosing', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:activityFeed', async (_e, date) => {
        try {
            return { ok: true, data: reports.activityFeed(date) };
        }
        catch (err) {
            logger.error('reports:activityFeed', err);
            return { ok: false, error: String(err) };
        }
    });
    ipcMain.handle('reports:listClosings', async (_e, limit) => {
        try {
            const rows = (0, database_1.getDb)()
                .prepare(`SELECT * FROM daily_closings ORDER BY date DESC LIMIT ?`)
                .all(limit ?? 60);
            return { ok: true, data: rows };
        }
        catch (err) {
            logger.error('reports:listClosings', err);
            return { ok: false, error: String(err) };
        }
    });
}
