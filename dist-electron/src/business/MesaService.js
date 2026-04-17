"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MesaService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class MesaService {
    hydrate(table) {
        const items = (0, database_1.getDb)()
            .prepare(`SELECT * FROM mesa_items WHERE table_id = ? ORDER BY added_at ASC`)
            .all(table.id);
        const total = items.reduce((s, i) => s + i.total, 0);
        return { ...table, items, total };
    }
    listTables() {
        const rows = (0, database_1.getDb)()
            .prepare(`SELECT * FROM mesa_tables ORDER BY name ASC`)
            .all();
        return rows.map(r => this.hydrate(r));
    }
    createTable(name) {
        const n = name.trim().slice(0, 50);
        if (!n)
            throw new Error('Nome obrigatório.');
        const row = (0, database_1.getDb)()
            .prepare(`INSERT INTO mesa_tables (name) VALUES (?) RETURNING *`)
            .get(n);
        return this.hydrate(row);
    }
    removeTable(id) {
        const t = (0, database_1.getDb)().prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(id);
        if (t?.status === 'ocupada')
            throw new Error('Não é possível excluir uma mesa ocupada.');
        (0, database_1.getDb)().prepare(`DELETE FROM mesa_tables WHERE id = ?`).run(id);
    }
    openTable(id) {
        const row = (0, database_1.getDb)()
            .prepare(`UPDATE mesa_tables SET status='ocupada', opened_at=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=? RETURNING *`)
            .get(id);
        if (!row)
            throw new Error('Mesa não encontrada.');
        (0, ActivityLogService_1.logActivity)({ type: 'mesa_open', entity_id: id, title: `Mesa aberta: ${row.name}` });
        return this.hydrate(row);
    }
    addItem(dto) {
        const qty = Math.max(0.001, Number(dto.quantity) || 1);
        const price = Math.max(0, Number(dto.unit_price) || 0);
        const total = qty * price;
        const item = (0, database_1.getDb)()
            .prepare(`INSERT INTO mesa_items (table_id, stock_item_id, product_name, quantity, unit_price, total)
                VALUES (?,?,?,?,?,?) RETURNING *`)
            .get(dto.table_id, dto.stock_item_id ?? null, dto.product_name.trim().slice(0, 150), qty, price, total);
        return item;
    }
    removeItem(item_id) {
        (0, database_1.getDb)().prepare(`DELETE FROM mesa_items WHERE id = ?`).run(item_id);
    }
    closeTable(dto) {
        const db = (0, database_1.getDb)();
        const table = this.hydrate(db.prepare(`SELECT * FROM mesa_tables WHERE id = ?`).get(dto.table_id));
        if (!table)
            throw new Error('Mesa não encontrada.');
        if (table.items.length === 0)
            throw new Error('A mesa não possui itens.');
        const sale = db.transaction(() => {
            // Cria a venda
            const saleRow = db.prepare(`
        INSERT INTO sales (client_id, payment_method, notes)
        VALUES (?, ?, ?) RETURNING *
      `).get(dto.client_id ?? null, dto.payment_method, `Consumação - ${table.name}`);
            // Insere os itens da venda
            for (const it of table.items) {
                db.prepare(`INSERT INTO sale_items (sale_id, product_name, quantity, unit_price, total) VALUES (?,?,?,?,?)`)
                    .run(saleRow.id, it.product_name, it.quantity, it.unit_price, it.total);
                // Dá baixa no estoque se o item for vinculado
                if (it.stock_item_id) {
                    const stockItem = db.prepare(`SELECT * FROM stock_items WHERE id = ?`).get(it.stock_item_id);
                    if (stockItem && it.quantity <= stockItem.quantity) {
                        const newQty = stockItem.quantity - it.quantity;
                        db.prepare(`UPDATE stock_items SET quantity = ? WHERE id = ?`).run(newQty, it.stock_item_id);
                        db.prepare(`INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date) VALUES (?,?,?,?,?,?,date('now'))`)
                            .run(it.stock_item_id, 'saida', it.quantity, stockItem.cost_per_unit, it.quantity * stockItem.cost_per_unit, `Consumação - ${table.name}`);
                    }
                }
            }
            // Busca total atualizado
            const finalSale = db.prepare(`SELECT * FROM sales WHERE id = ?`).get(saleRow.id);
            const items = db.prepare(`SELECT * FROM sale_items WHERE sale_id = ?`).all(finalSale.id);
            // Limpa a mesa
            db.prepare(`DELETE FROM mesa_items WHERE table_id = ?`).run(dto.table_id);
            db.prepare(`UPDATE mesa_tables SET status='livre', opened_at=NULL WHERE id=?`).run(dto.table_id);
            return { ...finalSale, items };
        })();
        (0, ActivityLogService_1.logActivity)({
            type: 'sale_created',
            entity_id: sale.id,
            title: `Venda (mesa) — ${table.name}`,
            amount: sale.total,
            meta: { mesa: table.name, payment_method: dto.payment_method },
        });
        (0, ActivityLogService_1.logActivity)({ type: 'mesa_close', entity_id: dto.table_id, title: `Mesa fechada: ${table.name}`, amount: sale.total });
        return sale;
    }
}
exports.MesaService = MesaService;
