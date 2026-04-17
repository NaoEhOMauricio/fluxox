import { IpcMain } from 'electron'
import { CaixaService } from '../../src/business/CaixaService'
import { ReportsService } from '../../src/business/ReportsService'
import { StockService } from '../../src/business/StockService'
import { ExpensesService } from '../../src/business/ExpensesService'
import { SangriaService } from '../../src/business/SangriaService'
import { getDb } from '../../src/data/database'
import { LoggerService } from '../../src/utils/LoggerService'
import type { OpenCaixaDTO, CloseCaixaDTO } from '../../src/utils/types'

const caixaService   = new CaixaService()
const reportsService = new ReportsService()
const stockService   = new StockService()
const expService     = new ExpensesService()
const sangService    = new SangriaService()
const logger         = new LoggerService()

export function registerCaixaIpc(ipcMain: IpcMain): void {
  ipcMain.handle('caixa:byDate', async (_e, date: string) => {
    try {
      return { ok: true, data: caixaService.byDate(date) }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:today', async () => {
    try {
      return { ok: true, data: caixaService.today() }
    } catch (err) {
      logger.error('caixa:today', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:stale', async () => {
    try {
      return { ok: true, data: caixaService.staleCaixa() }
    } catch (err) {
      logger.error('caixa:stale', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:history', async (_e, limit?: number) => {
    try {
      return { ok: true, data: caixaService.history(limit) }
    } catch (err) {
      logger.error('caixa:history', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:closeStale', async (_e, date: string, dto: CloseCaixaDTO) => {
    try {
      const caixa = caixaService.closeByDate(date, dto)
      logger.info('stale caixa closed', { date, closing_amount: dto.sangria_amount })
      // Auto-salva o relatório do dia anterior
      try {
        const params    = { start_date: date, end_date: date }
        const summary   = reportsService.summary(params)
        const cmvData   = stockService.cmv(date, date)
        const totalExp  = expService.totalPeriod(date, date)
        const totalSang = sangService.totalByPeriod(date, date)
        const cmvPct    = summary.total_revenue > 0 ? (cmvData.cmv / summary.total_revenue) * 100 : 0
        const gross     = summary.total_revenue - cmvData.cmv
        const net       = gross - totalExp - totalSang
        const db        = getDb()
        const existing  = db.prepare('SELECT id FROM daily_closings WHERE date = ?').get(date)
        if (existing) {
          db.prepare(`UPDATE daily_closings SET total_sales=?,total_revenue=?,cmv=?,cmv_pct=?,operational_expenses=?,sangrias=?,gross_profit=?,net_result=?,saved_at=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE date=?`)
            .run(summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, gross, net, date)
        } else {
          db.prepare(`INSERT INTO daily_closings (date,total_sales,total_revenue,cmv,cmv_pct,operational_expenses,sangrias,gross_profit,net_result) VALUES (?,?,?,?,?,?,?,?,?)`)
            .run(date, summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct, totalExp, totalSang, gross, net)
        }
      } catch (reportErr) {
        logger.error('caixa:closeStale auto-report failed (non-fatal)', reportErr)
      }
      return { ok: true, data: caixa }
    } catch (err) {
      logger.error('caixa:closeStale', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:addFundo', async (_e, amount: number) => {
    try {
      const caixa = caixaService.addFundo(amount)
      logger.info('caixa fundo added', { amount })
      return { ok: true, data: caixa }
    } catch (err) {
      logger.error('caixa:addFundo', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:open', async (_e, dto: OpenCaixaDTO) => {
    try {
      const caixa = caixaService.open(dto)
      logger.info('caixa opened', { date: caixa.date, opening_amount: caixa.opening_amount })
      return { ok: true, data: caixa }
    } catch (err) {
      logger.error('caixa:open', err)
      return { ok: false, error: String(err) }
    }
  })

  // Fecha o caixa (cria sangria) e auto-salva o relatório diário
  ipcMain.handle('caixa:reopen', async () => {
    try {
      const caixa = caixaService.reopen()
      logger.info('caixa reopened', { date: caixa.date })
      return { ok: true, data: caixa }
    } catch (err) {
      logger.error('caixa:reopen', err)
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('caixa:close', async (_e, dto: CloseCaixaDTO) => {
    try {
      const { caixa } = caixaService.close(dto)
      const date      = caixa.date

      // Auto-salva o fechamento diário silenciosamente
      try {
        const params   = { start_date: date, end_date: date }
        const summary  = reportsService.summary(params)
        const cmvData  = stockService.cmv(date, date)
        const totalExp = expService.totalPeriod(date, date)
        const expByCat = expService.totalByCategory(date, date)
        const totalSang = sangService.totalByPeriod(date, date)

        const cmvPct     = summary.total_revenue > 0
          ? (cmvData.cmv / summary.total_revenue) * 100
          : 0
        const grossProfit = summary.total_revenue - cmvData.cmv
        const netResult   = grossProfit - totalExp - totalSang

        const db = getDb()
        const existing = db.prepare('SELECT id FROM daily_closings WHERE date = ?').get(date)
        if (existing) {
          db.prepare(`
            UPDATE daily_closings
            SET total_sales=?, total_revenue=?, cmv=?, cmv_pct=?,
                operational_expenses=?, sangrias=?, gross_profit=?, net_result=?,
                saved_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
            WHERE date=?
          `).run(
            summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct,
            totalExp, totalSang, grossProfit, netResult, date,
          )
        } else {
          db.prepare(`
            INSERT INTO daily_closings
              (date, total_sales, total_revenue, cmv, cmv_pct,
               operational_expenses, sangrias, gross_profit, net_result)
            VALUES (?,?,?,?,?,?,?,?,?)
          `).run(
            date, summary.total_sales, summary.total_revenue, cmvData.cmv, cmvPct,
            totalExp, totalSang, grossProfit, netResult,
          )
        }
        logger.info('daily closing auto-saved on caixa close', { date, net_result: netResult })
        // suppress unused vars
        void expByCat
      } catch (reportErr) {
        logger.error('caixa:close auto-report failed (non-fatal)', reportErr)
      }

      logger.info('caixa closed', { date, closing_amount: dto.sangria_amount })
      return { ok: true, data: caixa }
    } catch (err) {
      logger.error('caixa:close', err)
      return { ok: false, error: String(err) }
    }
  })
}
