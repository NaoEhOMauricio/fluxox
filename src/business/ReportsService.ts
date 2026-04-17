import { getDb } from '../data/database'
import type {
  ReportParams,
  DashboardSummary,
  PeriodRow,
  ClientReportRow,
  ProductReportRow,
  PaymentReportRow,
  PaymentMethod,
  ActivityEvent,
} from '../utils/types'

export class ReportsService {
  summary(params: ReportParams): DashboardSummary {
    const db = getDb()
    const { where, args } = this.buildWhere(params)

    const base = db.prepare(`
      SELECT
        COUNT(*)        AS total_sales,
        COALESCE(SUM(s.total), 0) AS total_revenue,
        COALESCE(AVG(s.total), 0) AS average_ticket,
        MAX(s.created_at) AS last_sale_at
      FROM sales s ${where}
    `).get(...args) as {
      total_sales: number
      total_revenue: number
      average_ticket: number
      last_sale_at: string | null
    }

    const byPayment = db.prepare(`
      SELECT s.payment_method, COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY s.payment_method
    `).all(...args) as { payment_method: PaymentMethod; revenue: number }[]

    const topProductRow = db.prepare(`
      SELECT si.product_name, SUM(si.quantity) AS qty
      FROM sale_items si
      JOIN sales s ON s.id = si.sale_id
      ${where}
      GROUP BY si.product_name
      ORDER BY qty DESC
      LIMIT 1
    `).get(...args) as { product_name: string } | undefined

    const revenueByPayment = {
      dinheiro: 0,
      pix: 0,
      cartao_credito: 0,
      cartao_debito: 0,
    } as Record<PaymentMethod, number>

    for (const row of byPayment) {
      revenueByPayment[row.payment_method] = row.revenue
    }

    return {
      total_sales: base.total_sales,
      total_revenue: base.total_revenue,
      average_ticket: base.average_ticket,
      top_product: topProductRow?.product_name ?? null,
      last_sale_at: base.last_sale_at,
      revenue_by_payment: revenueByPayment,
    }
  }

  byPeriod(params: ReportParams): PeriodRow[] {
    const { where, args } = this.buildWhere(params)
    return getDb().prepare(`
      SELECT
        strftime('%Y-%m-%d', s.created_at) AS date,
        COUNT(*) AS count,
        COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY date
      ORDER BY date ASC
    `).all(...args) as PeriodRow[]
  }

  byClient(params: ReportParams): ClientReportRow[] {
    const { where, args } = this.buildWhere(params)
    return getDb().prepare(`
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
    `).all(...args) as ClientReportRow[]
  }

  byProduct(params: ReportParams): ProductReportRow[] {
    const { where, args } = this.buildWhere(params)
    return getDb().prepare(`
      SELECT
        si.product_name,
        SUM(si.quantity) AS qty_sold,
        COALESCE(SUM(si.total), 0) AS revenue
      FROM sale_items si
      JOIN sales s ON s.id = si.sale_id
      ${where}
      GROUP BY si.product_name
      ORDER BY revenue DESC
    `).all(...args) as ProductReportRow[]
  }

  byPayment(params: ReportParams): PaymentReportRow[] {
    const { where, args } = this.buildWhere(params)
    return getDb().prepare(`
      SELECT
        s.payment_method,
        COUNT(*) AS count,
        COALESCE(SUM(s.total), 0) AS revenue
      FROM sales s ${where}
      GROUP BY s.payment_method
      ORDER BY revenue DESC
    `).all(...args) as PaymentReportRow[]
  }

  topProducts(params: ReportParams): ProductReportRow[] {
    const limit = params.limit ?? 10
    const { where, args } = this.buildWhere(params)
    return getDb().prepare(`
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
    `).all(...args) as ProductReportRow[]
  }

  activityFeed(date: string): ActivityEvent[] {
    const rows = getDb().prepare(`
      SELECT id, type, entity_id, title, amount, meta, created_at
      FROM activity_log
      WHERE date(created_at) = ?
      ORDER BY created_at ASC
    `).all(date) as {
      id: number; type: string; entity_id: number | null
      title: string; amount: number | null; meta: string | null; created_at: string
    }[]

    return rows.map(row => ({
      id:     `log_${row.id}`,
      time:   row.created_at,
      type:   row.type as ActivityEvent['type'],
      title:  row.title,
      amount: row.amount ?? undefined,
      meta:   row.meta ? (JSON.parse(row.meta) as Record<string, unknown>) : undefined,
    }))
  }

  private buildWhere(params: ReportParams): { where: string; args: unknown[] } {
    const conditions: string[] = []
    const args: unknown[] = []

    if (params.start_date) {
      conditions.push("s.created_at >= ?")
      args.push(params.start_date)
    }
    if (params.end_date) {
      conditions.push("s.created_at <= ?")
      args.push(params.end_date + 'T23:59:59Z')
    }
    if (params.client_id) {
      conditions.push("s.client_id = ?")
      args.push(params.client_id)
    }

    return {
      where: conditions.length ? 'WHERE ' + conditions.join(' AND ') : '',
      args,
    }
  }
}
