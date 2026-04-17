"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
const database_1 = require("../data/database");
class ReportsService {
    summary(params) {
        const db = (0, database_1.getDb)();
        const { where, args } = this.buildWhere(params);
        const base = db.prepare(`
      SELECT
        COUNT(*)        AS total_sales,
        COALESCE(SUM(s.total), 0) AS total_revenue,
        COALESCE(AVG(s.total), 0) AS average_ticket,
        MAX(s.created_at) AS last_sale_at
      FROM sales s ${where}
    `).get(...args);
        const byPayment = db.prepare(`
      SELECT s.payment_method, COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY s.payment_method
    `).all(...args);
        const topProductRow = db.prepare(`
      SELECT si.product_name, SUM(si.quantity) AS qty
      FROM sale_items si
      JOIN sales s ON s.id = si.sale_id
      ${where}
      GROUP BY si.product_name
      ORDER BY qty DESC
      LIMIT 1
    `).get(...args);
        const revenueByPayment = {
            dinheiro: 0,
            pix: 0,
            cartao_credito: 0,
            cartao_debito: 0,
        };
        for (const row of byPayment) {
            revenueByPayment[row.payment_method] = row.revenue;
        }
        return {
            total_sales: base.total_sales,
            total_revenue: base.total_revenue,
            average_ticket: base.average_ticket,
            top_product: topProductRow?.product_name ?? null,
            last_sale_at: base.last_sale_at,
            revenue_by_payment: revenueByPayment,
        };
    }
    byPeriod(params) {
        const { where, args } = this.buildWhere(params);
        return (0, database_1.getDb)().prepare(`
      SELECT
        strftime('%Y-%m-%d', s.created_at) AS date,
        COUNT(*) AS count,
        COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY date
      ORDER BY date ASC
    `).all(...args);
    }
    byClient(params) {
        const { where, args } = this.buildWhere(params);
        return (0, database_1.getDb)().prepare(`
      SELECT
        s.client_id,
        c.name AS client_name,
        COUNT(*) AS count,
        COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s
      LEFT JOIN clients c ON c.id = s.client_id
      ${where}
      GROUP BY s.client_id
      ORDER BY revenue DESC
    `).all(...args);
    }
    byProduct(params) {
        const { where, args } = this.buildWhere(params);
        return (0, database_1.getDb)().prepare(`
      SELECT
        si.product_name,
        SUM(si.quantity) AS qty_sold,
        COALESCE(SUM(si.total), 0) AS revenue
      FROM sale_items si
      JOIN sales s ON s.id = si.sale_id
      ${where}
      GROUP BY si.product_name
      ORDER BY revenue DESC
    `).all(...args);
    }
    byPayment(params) {
        const { where, args } = this.buildWhere(params);
        return (0, database_1.getDb)().prepare(`
      SELECT
        s.payment_method,
        COUNT(*) AS count,
        COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY s.payment_method
      ORDER BY revenue DESC
    `).all(...args);
    }
    topProducts(params) {
        const limit = params.limit ?? 10;
        const { where, args } = this.buildWhere(params);
        return (0, database_1.getDb)().prepare(`
      SELECT
        si.product_name,
        SUM(si.quantity) AS qty_sold,
        COALESCE(SUM(si.total), 0) AS revenue
      FROM sale_items si
      JOIN sales s ON s.id = si.sale_id
      ${where}
      GROUP BY si.product_name
      ORDER BY qty_sold DESC
      LIMIT ${limit}
    `).all(...args);
    }
    activityFeed(date) {
        const rows = (0, database_1.getDb)().prepare(`
      SELECT id, type, entity_id, title, amount, meta, created_at
      FROM activity_log
      WHERE date(created_at) = ?
      ORDER BY created_at ASC
    `).all(date);
        return rows.map(row => ({
            id: `log_${row.id}`,
            time: row.created_at,
            type: row.type,
            title: row.title,
            amount: row.amount ?? undefined,
            meta: row.meta ? JSON.parse(row.meta) : undefined,
        }));
    }
    buildWhere(params) {
        const conditions = [];
        const args = [];
        if (params.start_date) {
            conditions.push("s.created_at >= ?");
            args.push(params.start_date);
        }
        if (params.end_date) {
            conditions.push("s.created_at <= ?");
            args.push(params.end_date + 'T23:59:59Z');
        }
        if (params.client_id) {
            conditions.push("s.client_id = ?");
            args.push(params.client_id);
        }
        return {
            where: conditions.length ? 'WHERE ' + conditions.join(' AND ') : '',
            args,
        };
    }
}
exports.ReportsService = ReportsService;
