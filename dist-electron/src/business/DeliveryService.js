"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeliveryService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class DeliveryService {
    hydrate(order) {
        const items = (0, database_1.getDb)()
            .prepare('SELECT * FROM delivery_items WHERE order_id = ? ORDER BY id ASC')
            .all(order.id);
        return { ...order, items };
    }
    getRow(id) {
        const row = (0, database_1.getDb)()
            .prepare('SELECT * FROM delivery_orders WHERE id = ?')
            .get(id);
        if (!row)
            throw new Error(`Pedido não encontrado: ${id}`);
        return row;
    }
    getById(id) {
        return this.hydrate(this.getRow(id));
    }
    list() {
        // Retorna todos exceto cancelados, do mais recente ao mais antigo
        const rows = (0, database_1.getDb)()
            .prepare(`SELECT * FROM delivery_orders WHERE status != 'cancelado' ORDER BY created_at DESC`)
            .all();
        return rows.map(r => this.hydrate(r));
    }
    create(dto) {
        const db = (0, database_1.getDb)();
        const result = db.prepare(`
      INSERT INTO delivery_orders (client_id, client_name, address, notes)
      VALUES (@client_id, @client_name, @address, @notes)
    `).run({
            client_id: dto.client_id ?? null,
            client_name: dto.client_name.trim().slice(0, 150),
            address: dto.address.trim().slice(0, 300),
            notes: dto.notes?.trim().slice(0, 500) ?? null,
        });
        const order = this.getById(result.lastInsertRowid);
        (0, ActivityLogService_1.logActivity)({ type: 'delivery_created', entity_id: order.id, title: `Delivery criado: ${order.client_name}` });
        return order;
    }
    updateStatus(id, status) {
        (0, database_1.getDb)().prepare('UPDATE delivery_orders SET status = ? WHERE id = ?').run(status, id);
        return this.getById(id);
    }
    addItem(dto) {
        const db = (0, database_1.getDb)();
        const qty = Math.max(0.001, Number(dto.quantity) || 1);
        const price = Math.max(0, Number(dto.unit_price) || 0);
        const total = qty * price;
        const result = db.prepare(`
      INSERT INTO delivery_items (order_id, stock_item_id, product_name, quantity, unit_price, total)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(dto.order_id, dto.stock_item_id ?? null, dto.product_name.trim().slice(0, 150), qty, price, total);
        // Atualiza total do pedido
        db.prepare(`
      UPDATE delivery_orders
      SET total = (SELECT COALESCE(SUM(total), 0) FROM delivery_items WHERE order_id = ?)
      WHERE id = ?
    `).run(dto.order_id, dto.order_id);
        return db.prepare('SELECT * FROM delivery_items WHERE id = ?')
            .get(result.lastInsertRowid);
    }
    removeItem(item_id) {
        const db = (0, database_1.getDb)();
        const item = db.prepare('SELECT * FROM delivery_items WHERE id = ?').get(item_id);
        if (!item)
            throw new Error(`Item não encontrado: ${item_id}`);
        db.prepare('DELETE FROM delivery_items WHERE id = ?').run(item_id);
        // Recalcula total
        db.prepare(`
      UPDATE delivery_orders
      SET total = (SELECT COALESCE(SUM(total), 0) FROM delivery_items WHERE order_id = ?)
      WHERE id = ?
    `).run(item.order_id, item.order_id);
    }
    close(dto) {
        const db = (0, database_1.getDb)();
        const order = this.getById(dto.order_id);
        if (order.items.length === 0)
            throw new Error('Adicione pelo menos um item antes de finalizar.');
        db.transaction(() => {
            // Cria a venda
            const saleRow = db.prepare(`
        INSERT INTO sales (client_id, payment_method, notes)
        VALUES (?, ?, ?) RETURNING *
      `).get(order.client_id ?? null, dto.payment_method, `Delivery — ${order.client_name}${order.address ? ` (${order.address})` : ''}`);
            // Insere itens
            for (const it of order.items) {
                db.prepare(`INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total) VALUES (?,?,?,?,?)`)
                    .run(saleRow.id, it.product_name, it.quantity, it.unit_price, it.total);
                // Baixa no estoque se vinculado
                if (it.stock_item_id) {
                    const si = db.prepare('SELECT * FROM stock_items WHERE id = ?')
                        .get(it.stock_item_id);
                    if (si && it.quantity <= si.quantity) {
                        db.prepare('UPDATE stock_items SET quantity = ? WHERE id = ?').run(si.quantity - it.quantity, si.id);
                        db.prepare(`INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date) VALUES (?,?,?,?,?,?,date('now'))`)
                            .run(si.id, 'saida', it.quantity, si.cost_per_unit, it.quantity * si.cost_per_unit, `Delivery — ${order.client_name}`);
                    }
                }
            }
            // Marca como entregue
            db.prepare(`UPDATE delivery_orders SET status = 'entregue', payment_method = ? WHERE id = ?`)
                .run(dto.payment_method, dto.order_id);
            const finalSale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleRow.id);
            (0, ActivityLogService_1.logActivity)({
                type: 'sale_created',
                entity_id: finalSale.id,
                title: `Venda (delivery) — ${order.client_name}`,
                amount: finalSale.total,
                meta: { delivery_order_id: order.id, payment_method: dto.payment_method },
            });
            (0, ActivityLogService_1.logActivity)({ type: 'delivery_closed', entity_id: order.id, title: `Delivery entregue: ${order.client_name}`, amount: finalSale.total });
        })();
    }
    cancel(id) {
        (0, database_1.getDb)().prepare(`UPDATE delivery_orders SET status = 'cancelado' WHERE id = ?`).run(id);
        return this.getById(id);
    }
    remove(id) {
        const result = (0, database_1.getDb)().prepare('DELETE FROM delivery_orders WHERE id = ?').run(id);
        if (result.changes === 0)
            throw new Error(`Pedido não encontrado: ${id}`);
    }
}
exports.DeliveryService = DeliveryService;
