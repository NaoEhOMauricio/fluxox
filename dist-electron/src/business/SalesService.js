"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class SalesService {
    list(filters) {
        const db = (0, database_1.getDb)();
        const conditions = [];
        const params = [];
        if (filters?.start_date) {
            conditions.push("s.created_at >= ?");
            params.push(filters.start_date);
        }
        if (filters?.end_date) {
            conditions.push("s.created_at <= ?");
            params.push(filters.end_date + 'T23:59:59Z');
        }
        if (filters?.client_id) {
            conditions.push("s.client_id = ?");
            params.push(filters.client_id);
        }
        if (filters?.payment_method) {
            conditions.push("s.payment_method = ?");
            params.push(filters.payment_method);
        }
        const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
        const rows = db.prepare(`
      SELECT s.*, c.name AS client_name
      FROM sales s
      LEFT JOIN clients c ON c.id = s.client_id
      ${where}
      ORDER BY s.created_at DESC
    `).all(...params);
        return rows.map(row => ({
            ...row,
            items: this.getItems(row.id),
        }));
    }
    getById(id) {
        const db = (0, database_1.getDb)();
        const row = db.prepare(`
      SELECT s.*, c.name AS client_name
      FROM sales s
      LEFT JOIN clients c ON c.id = s.client_id
      WHERE s.id = ?
    `).get(id);
        if (!row)
            throw new Error(`Sale not found: ${id}`);
        return { ...row, items: this.getItems(id) };
    }
    create(data) {
        const db = (0, database_1.getDb)();
        if (!data.items || data.items.length === 0) {
            throw new Error('A venda deve ter ao menos um item.');
        }
        const insertSale = db.prepare(`
      INSERT INTO sales (client_id, payment_method, notes)
      VALUES (@client_id, @payment_method, @notes)
    `);
        const insertItem = db.prepare(`
      INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total)
      VALUES (@sale_id, @product_name, @quantity, @unit_price, @total)
    `);
        const getStockItem = db.prepare(`SELECT * FROM stock_items WHERE id = ?`);
        const insertMovement = db.prepare(`
      INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date)
      VALUES (?, 'saida', ?, ?, ?, ?, date('now'))
    `);
        const deductStock = db.prepare(`
      UPDATE stock_items SET quantity = quantity - ? WHERE id = ?
    `);
        const run = db.transaction(() => {
            const result = insertSale.run({
                client_id: data.client_id ?? null,
                payment_method: data.payment_method,
                notes: data.notes ?? null,
            });
            const saleId = result.lastInsertRowid;
            for (const item of data.items) {
                const total = item.quantity * item.unit_price;
                insertItem.run({
                    sale_id: saleId,
                    product_name: item.product_name,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    total,
                });
                // Dar baixa no estoque se o item estiver vinculado
                if (item.stock_item_id) {
                    const stockItem = getStockItem.get(item.stock_item_id);
                    if (!stockItem)
                        throw new Error(`Item de estoque #${item.stock_item_id} não encontrado.`);
                    if (item.quantity > stockItem.quantity) {
                        throw new Error(`Estoque insuficiente para "${item.product_name}" (disponível: ${stockItem.quantity} ${stockItem.unit}).`);
                    }
                    const movCost = item.quantity * stockItem.cost_per_unit;
                    insertMovement.run(item.stock_item_id, item.quantity, stockItem.cost_per_unit, movCost, `Venda #${saleId}`);
                    deductStock.run(item.quantity, item.stock_item_id);
                    (0, ActivityLogService_1.logActivity)({
                        type: 'stock_sale',
                        entity_id: Number(item.stock_item_id),
                        title: `Baixa por venda: ${stockItem.name}`,
                        meta: { sale_id: saleId, quantity: item.quantity, unit: stockItem.unit },
                    });
                    if (stockItem.quantity - item.quantity === 0) {
                        (0, ActivityLogService_1.logActivity)({
                            type: 'stock_depleted',
                            entity_id: Number(item.stock_item_id),
                            title: `Estoque zerado: ${stockItem.name}`,
                            meta: { item_name: stockItem.name, unit: stockItem.unit },
                        });
                    }
                }
            }
            return saleId;
        });
        const saleId = run();
        const sale = this.getById(saleId);
        const itemsSummary = sale.items.map(i => `${i.product_name} ×${i.quantity}`).join(', ');
        (0, ActivityLogService_1.logActivity)({
            type: 'sale_created',
            entity_id: saleId,
            title: itemsSummary || 'Venda',
            amount: sale.total,
            meta: {
                payment_method: data.payment_method,
                client_id: data.client_id ?? null,
                notes: data.notes ?? null,
            },
        });
        return sale;
    }
    update(id, data) {
        const db = (0, database_1.getDb)();
        const fields = [];
        const params = [];
        if (data.payment_method !== undefined) {
            fields.push('payment_method = ?');
            params.push(data.payment_method);
        }
        if (data.notes !== undefined) {
            fields.push('notes = ?');
            params.push(data.notes);
        }
        if (fields.length === 0)
            return this.getById(id);
        params.push(id);
        db.prepare(`UPDATE sales SET ${fields.join(', ')} WHERE id = ?`).run(...params);
        return this.getById(id);
    }
    remove(id) {
        const db = (0, database_1.getDb)();
        const sale = db.prepare(`SELECT s.*, c.name AS client_name FROM sales s LEFT JOIN clients c ON c.id = s.client_id WHERE s.id = ?`).get(id);
        const result = db.prepare('DELETE FROM sales WHERE id = ?').run(id);
        if (result.changes === 0)
            throw new Error(`Sale not found: ${id}`);
        if (sale) {
            (0, ActivityLogService_1.logActivity)({
                type: 'sale_deleted',
                entity_id: id,
                title: `Venda excluída — ${sale.client_name ?? 'sem cliente'}`,
                amount: -sale.total,
                meta: { payment_method: sale.payment_method },
            });
        }
    }
    getItems(saleId) {
        return (0, database_1.getDb)()
            .prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id')
            .all(saleId);
    }
}
exports.SalesService = SalesService;
