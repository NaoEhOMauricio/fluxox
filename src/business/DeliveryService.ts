import { getDb } from '../data/database'
import { logActivity } from './ActivityLogService'
import type {
  DeliveryOrder, DeliveryItem,
  CreateDeliveryOrderDTO, AddDeliveryItemDTO, CloseDeliveryOrderDTO,
  DeliveryStatus,
} from '../utils/types'

export class DeliveryService {

  private hydrate(order: Omit<DeliveryOrder, 'items'>): DeliveryOrder {
    const items = getDb()
      .prepare('SELECT * FROM delivery_items WHERE order_id = ? ORDER BY id ASC')
      .all(order.id) as DeliveryItem[]
    return { ...order, items }
  }

  private getRow(id: number): Omit<DeliveryOrder, 'items'> {
    const row = getDb()
      .prepare('SELECT * FROM delivery_orders WHERE id = ?')
      .get(id) as Omit<DeliveryOrder, 'items'> | undefined
    if (!row) throw new Error(`Pedido não encontrado: ${id}`)
    return row
  }

  getById(id: number): DeliveryOrder {
    return this.hydrate(this.getRow(id))
  }

  list(): DeliveryOrder[] {
    // Retorna todos os pedidos, do mais recente ao mais antigo
    const rows = getDb()
      .prepare(`SELECT * FROM delivery_orders ORDER BY created_at DESC`)
      .all() as Omit<DeliveryOrder, 'items'>[]
    return rows.map(r => this.hydrate(r))
  }

  create(dto: CreateDeliveryOrderDTO): DeliveryOrder {
    const db = getDb()
    const result = db.prepare(`
      INSERT INTO delivery_orders (client_id, client_name, address, notes, delivery_fee, entregador)
      VALUES (@client_id, @client_name, @address, @notes, @delivery_fee, @entregador)
    `).run({
      client_id:    dto.client_id ?? null,
      client_name:  dto.client_name.trim().slice(0, 150),
      address:      dto.address?.trim().slice(0, 300) ?? '',
      notes:        dto.notes?.trim().slice(0, 500) ?? null,
      delivery_fee: dto.delivery_fee ?? 0,
      entregador:   dto.entregador?.trim().slice(0, 100) ?? null,
    })
    const order = this.getById(result.lastInsertRowid as number)
    logActivity({ type: 'delivery_created', entity_id: order.id, title: `Delivery criado: ${order.client_name}` })
    return order
  }

  updateStatus(id: number, status: DeliveryStatus): DeliveryOrder {
    getDb().prepare('UPDATE delivery_orders SET status = ? WHERE id = ?').run(status, id)
    return this.getById(id)
  }

  addItem(dto: AddDeliveryItemDTO): DeliveryItem {
    const db    = getDb()
    const qty   = Math.max(0.001, Number(dto.quantity) || 1)
    const price = Math.max(0, Number(dto.unit_price) || 0)
    const total = qty * price

    const result = db.prepare(`
      INSERT INTO delivery_items (order_id, stock_item_id, product_name, quantity, unit_price, total)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(dto.order_id, dto.stock_item_id ?? null, dto.product_name.trim().slice(0, 150), qty, price, total)

    // Atualiza total do pedido
    db.prepare(`
      UPDATE delivery_orders
      SET total = (SELECT COALESCE(SUM(total), 0) FROM delivery_items WHERE order_id = ?)
      WHERE id = ?
    `).run(dto.order_id, dto.order_id)

    return db.prepare('SELECT * FROM delivery_items WHERE id = ?')
      .get(result.lastInsertRowid as number) as DeliveryItem
  }

  removeItem(item_id: number): void {
    const db   = getDb()
    const item = db.prepare('SELECT * FROM delivery_items WHERE id = ?').get(item_id) as DeliveryItem | undefined
    if (!item) throw new Error(`Item não encontrado: ${item_id}`)
    db.prepare('DELETE FROM delivery_items WHERE id = ?').run(item_id)
    // Recalcula total
    db.prepare(`
      UPDATE delivery_orders
      SET total = (SELECT COALESCE(SUM(total), 0) FROM delivery_items WHERE order_id = ?)
      WHERE id = ?
    `).run(item.order_id, item.order_id)
  }

  close(dto: CloseDeliveryOrderDTO): void {
    const db    = getDb()
    const order = this.getById(dto.order_id)
    if (order.items.length === 0) throw new Error('Adicione pelo menos um item antes de finalizar.')

    db.transaction(() => {
      // Cria a venda
      const saleRow = db.prepare(`
        INSERT INTO sales (client_id, payment_method, notes)
        VALUES (?, ?, ?) RETURNING *
      `).get(
        order.client_id ?? null,
        dto.payment_method,
        `Delivery — ${order.client_name}${order.address ? ` (${order.address})` : ''}`,
      ) as { id: number; total: number }

      // Insere itens
      for (const it of order.items) {
        db.prepare(`INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total) VALUES (?,?,?,?,?)`)
          .run(saleRow.id, it.product_name, it.quantity, it.unit_price, it.total)

        // Baixa no estoque se vinculado
        if (it.stock_item_id) {
          const si = db.prepare('SELECT * FROM stock_items WHERE id = ?')
            .get(it.stock_item_id) as { id: number; quantity: number; cost_per_unit: number } | undefined
          if (si && it.quantity <= si.quantity) {
            db.prepare('UPDATE stock_items SET quantity = ? WHERE id = ?').run(si.quantity - it.quantity, si.id)
            db.prepare(`INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date) VALUES (?,?,?,?,?,?,date('now'))`)
              .run(si.id, 'saida', it.quantity, si.cost_per_unit, it.quantity * si.cost_per_unit, `Delivery — ${order.client_name}`)
          }
        }
      }

      // Taxa de entrega como item separado na venda
      if (order.delivery_fee > 0) {
        db.prepare(`INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total) VALUES (?,?,?,?,?)`)
          .run(saleRow.id, 'Taxa de entrega', 1, order.delivery_fee, order.delivery_fee)
      }

      // Marca como entregue
      db.prepare(`UPDATE delivery_orders SET status = 'entregue', payment_method = ? WHERE id = ?`)
        .run(dto.payment_method, dto.order_id)

      const finalSale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleRow.id) as { id: number; total: number }
      logActivity({
        type:      'sale_created',
        entity_id: finalSale.id,
        title:     `Venda (delivery) — ${order.client_name}`,
        amount:    finalSale.total,
        meta:      { delivery_order_id: order.id, payment_method: dto.payment_method },
      })
      logActivity({ type: 'delivery_closed', entity_id: order.id, title: `Delivery entregue: ${order.client_name}`, amount: finalSale.total })
    })()
  }

  cancel(id: number, reason?: string): DeliveryOrder {
    getDb().prepare(`UPDATE delivery_orders SET status = 'cancelado', cancel_reason = ? WHERE id = ?`)
      .run(reason?.trim() ?? null, id)
    return this.getById(id)
  }

  remove(id: number): void {
    const result = getDb().prepare('DELETE FROM delivery_orders WHERE id = ?').run(id)
    if (result.changes === 0) throw new Error(`Pedido não encontrado: ${id}`)
  }
}
