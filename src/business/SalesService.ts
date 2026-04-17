import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type { Sale, SaleItem, CreateSaleDTO, UpdateSaleDTO, SaleFilters } from '../utils/types'

export class SalesService {
  list(filters?: SaleFilters): Sale[] {
    const db = getDb()
    const conditions: string[] = []
    const params: unknown[] = []

    if (filters?.start_date) {
      conditions.push("s.created_at >= ?")
      params.push(filters.start_date)
    }
    if (filters?.end_date) {
      conditions.push("s.created_at <= ?")
      params.push(filters.end_date + 'T23:59:59Z')
    }
    if (filters?.client_id) {
      conditions.push("s.client_id = ?")
      params.push(filters.client_id)
    }
    if (filters?.payment_method) {
      conditions.push("s.payment_method = ?")
      params.push(filters.payment_method)
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''

    const rows = db.prepare(`
      SELECT s.*, c.name AS client_name
      FROM sales s
      LEFT JOIN clients c ON c.id = s.client_id
      ${where}
      ORDER BY s.created_at DESC
    `).all(...params) as (Sale & { client_name: string | null })[]

    return rows.map(row => ({
      ...row,
      items: this.getItems(row.id),
    }))
  }

  getById(id: number): Sale {
    const db = getDb()
    const row = db.prepare(`
      SELECT s.*, c.name AS client_name
      FROM sales s
      LEFT JOIN clients c ON c.id = s.client_id
      WHERE s.id = ?
    `).get(id) as (Sale & { client_name: string | null }) | undefined

    if (!row) throw new Error(`Sale not found: ${id}`)
    return { ...row, items: this.getItems(id) }
  }

  create(data: CreateSaleDTO): Sale {
    const db = getDb()

    if (!data.items || data.items.length === 0) {
      throw new Error('A venda deve ter ao menos um item.')
    }

    const insertSale = db.prepare(`
      INSERT INTO sales (client_id, payment_method, notes)
      VALUES (@client_id, @payment_method, @notes)
    `)

    const insertItem = db.prepare(`
      INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total)
      VALUES (@sale_id, @product_name, @quantity, @unit_price, @total)
    `)

    const getStockItem = db.prepare(`SELECT * FROM stock_items WHERE id = ?`)

    const insertMovement = db.prepare(`
      INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date)
      VALUES (?, 'saida', ?, ?, ?, ?, date('now'))
    `)

    const deductStock = db.prepare(`
      UPDATE stock_items SET quantity = quantity - ? WHERE id = ?
    `)

    const run = db.transaction(() => {
      const result = insertSale.run({
        client_id:      data.client_id ?? null,
        payment_method: data.payment_method,
        notes:          data.notes ?? null,
      })
      const saleId = result.lastInsertRowid as number

      for (const item of data.items) {
        const total = item.quantity * item.unit_price
        insertItem.run({
          sale_id:      saleId,
          product_name: item.product_name,
          quantity:     item.quantity,
          unit_price:   item.unit_price,
          total,
        })

        // Dar baixa no estoque se o item estiver vinculado
        if (item.stock_item_id) {
          const stockItem = getStockItem.get(item.stock_item_id) as { quantity: number; cost_per_unit: number; unit: string; name: string } | undefined
          if (!stockItem) throw new Error(`Item de estoque #${item.stock_item_id} não encontrado.`)
          if (item.quantity > stockItem.quantity) {
            throw new Error(`Estoque insuficiente para "${item.product_name}" (disponível: ${stockItem.quantity} ${stockItem.unit}).`)
          }
          const movCost = item.quantity * stockItem.cost_per_unit
          insertMovement.run(item.stock_item_id, item.quantity, stockItem.cost_per_unit, movCost, `Venda #${saleId}`)
          deductStock.run(item.quantity, item.stock_item_id)
          logActivity({
            type:      'stock_sale',
            entity_id: Number(item.stock_item_id),
            title:     `Baixa por venda: ${stockItem.name}`,
            meta:      { sale_id: saleId, quantity: item.quantity, unit: stockItem.unit },
          })
          if (stockItem.quantity - item.quantity === 0) {
            logActivity({
              type:      'stock_depleted',
              entity_id: Number(item.stock_item_id),
              title:     `Estoque zerado: ${stockItem.name}`,
              meta:      { item_name: stockItem.name, unit: stockItem.unit },
            })
          }
        }
      }

      return saleId
    })

    const saleId = run()
    const sale   = this.getById(saleId)
    const itemsSummary = sale.items.map(i => `${i.product_name} ×${i.quantity}`).join(', ')
    logActivity({
      type:      'sale_created',
      entity_id: saleId,
      title:     itemsSummary || 'Venda',
      amount:    sale.total,
      meta: {
        payment_method: data.payment_method,
        client_id:      data.client_id ?? null,
        notes:          data.notes ?? null,
      },
    })
    return sale
  }

  update(id: number, data: UpdateSaleDTO): Sale {
    const db = getDb()
    const fields: string[] = []
    const params: unknown[] = []

    if (data.payment_method !== undefined) {
      fields.push('payment_method = ?')
      params.push(data.payment_method)
    }
    if (data.notes !== undefined) {
      fields.push('notes = ?')
      params.push(data.notes)
    }

    if (fields.length === 0) return this.getById(id)

    params.push(id)
    db.prepare(`UPDATE sales SET ${fields.join(', ')} WHERE id = ?`).run(...params)
    return this.getById(id)
  }

  remove(id: number): void {
    const db   = getDb()
    const sale = db.prepare(`SELECT s.*, c.name AS client_name FROM sales s LEFT JOIN clients c ON c.id = s.client_id WHERE s.id = ?`).get(id) as (Sale & { client_name: string | null }) | undefined
    const result = db.prepare('DELETE FROM sales WHERE id = ?').run(id)
    if (result.changes === 0) throw new Error(`Sale not found: ${id}`)
    if (sale) {
      logActivity({
        type:      'sale_deleted',
        entity_id: id,
        title:     `Venda excluída — ${sale.client_name ?? 'sem cliente'}`,
        amount:    -sale.total,
        meta:      { payment_method: sale.payment_method },
      })
    }
  }

  private getItems(saleId: number): SaleItem[] {
    return getDb()
      .prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id')
      .all(saleId) as SaleItem[]
  }
}
