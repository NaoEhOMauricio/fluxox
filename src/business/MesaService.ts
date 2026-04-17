import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type { MesaTable, MesaItem, AddMesaItemDTO, CloseMesaDTO, Sale } from '../utils/types'

export class MesaService {

  private hydrate(table: Omit<MesaTable, 'items' | 'total'>): MesaTable {
    const items = getDb()
      .prepare(`SELECT * FROM mesa_items WHERE table_id = ? ORDER BY added_at ASC`)
      .all(table.id) as MesaItem[]
    const total = items.reduce((s, i) => s + i.total, 0)
    return { ...table, items, total }
  }

  listTables(): MesaTable[] {
    const rows = getDb()
      .prepare(`SELECT * FROM mesa_tables ORDER BY name ASC`)
      .all() as Omit<MesaTable, 'items' | 'total'>[]
    return rows.map(r => this.hydrate(r))
  }

  createTable(name: string): MesaTable {
    const n = name.trim().slice(0, 50)
    if (!n) throw new Error('Nome obrigatório.')
    const row = getDb()
      .prepare(`INSERT INTO mesa_tables (name) VALUES (?) RETURNING *`)
      .get(n) as Omit<MesaTable, 'items' | 'total'>
    return this.hydrate(row)
  }

  removeTable(id: number): void {
    const t = getDb().prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(id) as MesaTable | undefined
    if (t?.status === 'ocupada') throw new Error('Não é possível excluir uma mesa ocupada.')
    getDb().prepare(`DELETE FROM mesa_tables WHERE id = ?`).run(id)
  }

  cancelTable(id: number, reason?: string): MesaTable {
    const db = getDb()
    const t  = db.prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(id) as Omit<MesaTable, 'items' | 'total'> | undefined
    if (!t) throw new Error('Mesa não encontrada.')
    db.transaction(() => {
      db.prepare(`DELETE FROM mesa_items WHERE table_id = ?`).run(id)
      db.prepare(`UPDATE mesa_tables SET status='livre', opened_at=NULL WHERE id=?`).run(id)
    })()
    logActivity({ type: 'mesa_cancelled', entity_id: id, title: `Consumação cancelada: ${t.name}${reason ? ` — ${reason}` : ''}` })
    return this.hydrate(db.prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(id) as Omit<MesaTable, 'items' | 'total'>)
  }

  openTable(id: number): MesaTable {
    const row = getDb()
      .prepare(`UPDATE mesa_tables SET status='ocupada', opened_at=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=? RETURNING *`)
      .get(id) as Omit<MesaTable, 'items' | 'total'> | undefined
    if (!row) throw new Error('Mesa não encontrada.')
    logActivity({ type: 'mesa_open', entity_id: id, title: `Mesa aberta: ${row.name}` })
    return this.hydrate(row)
  }

  addItem(dto: AddMesaItemDTO): MesaItem {
    const qty   = Math.max(0.001, Number(dto.quantity) || 1)
    const price = Math.max(0, Number(dto.unit_price) || 0)
    const total = qty * price
    const item  = getDb()
      .prepare(`INSERT INTO mesa_items (table_id, stock_item_id, product_name, quantity, unit_price, total)
                VALUES (?,?,?,?,?,?) RETURNING *`)
      .get(dto.table_id, dto.stock_item_id ?? null, dto.product_name.trim().slice(0, 150), qty, price, total) as MesaItem
    return item
  }

  removeItem(item_id: number): void {
    getDb().prepare(`DELETE FROM mesa_items WHERE id = ?`).run(item_id)
  }

  closeTable(dto: CloseMesaDTO): Sale {
    const db    = getDb()
    const table = this.hydrate(
      db.prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(dto.table_id) as Omit<MesaTable, 'items' | 'total'>
    )
    if (!table) throw new Error('Mesa não encontrada.')
    if (table.items.length === 0) throw new Error('A mesa não possui itens.')

    const sale = db.transaction(() => {
      // Cria a venda
      const saleRow = db.prepare(`
        INSERT INTO sales (client_id, payment_method, notes)
        VALUES (?, ?, ?) RETURNING *
      `).get(dto.client_id ?? null, dto.payment_method, `Consumação - ${table.name}`) as Sale

      // Insere os itens da venda
      for (const it of table.items) {
        db.prepare(`INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total) VALUES (?,?,?,?,?)`)
          .run(saleRow.id, it.product_name, it.quantity, it.unit_price, it.total)

        // Dá baixa no estoque se o item for vinculado
        if (it.stock_item_id) {
          const stockItem = db.prepare(`SELECT * FROM stock_items WHERE id = ?`).get(it.stock_item_id) as { id: number; quantity: number; cost_per_unit: number; name: string; unit: string } | undefined
          if (stockItem && it.quantity <= stockItem.quantity) {
            const newQty = stockItem.quantity - it.quantity
            db.prepare(`UPDATE stock_items SET quantity = ? WHERE id = ?`).run(newQty, it.stock_item_id)
            db.prepare(`INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date) VALUES (?,?,?,?,?,?,date('now'))`)
              .run(it.stock_item_id, 'saida', it.quantity, stockItem.cost_per_unit, it.quantity * stockItem.cost_per_unit, `Consumação - ${table.name}`)
          }
        }
      }

      // Busca total atualizado
      const finalSale = db.prepare(`SELECT * FROM sales WHERE id = ?`).get(saleRow.id) as Sale
      const items     = db.prepare(`SELECT * FROM sale_items WHERE sale_id = ?`).all(finalSale.id) as Sale['items']

      // Limpa a mesa
      db.prepare(`DELETE FROM mesa_items WHERE table_id = ?`).run(dto.table_id)
      db.prepare(`UPDATE mesa_tables SET status='livre', opened_at=NULL WHERE id=?`).run(dto.table_id)

      return { ...finalSale, items }
    })()

    logActivity({
      type:      'sale_created',
      entity_id: sale.id,
      title:     `Venda (mesa) — ${table.name}`,
      amount:    sale.total,
      meta:      { mesa: table.name, payment_method: dto.payment_method },
    })
    logActivity({ type: 'mesa_close', entity_id: dto.table_id, title: `Mesa fechada: ${table.name}`, amount: sale.total })

    return sale
  }
}
