"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class StockService {
    // ─── Items ────────────────────────────────────────────────────────────────
    listItems() {
        const rows = (0, database_1.getDb)()
            .prepare(`SELECT * FROM stock_items ORDER BY category, name`)
            .all();
        return rows.map(r => ({ ...r, sale_prices: r.sale_prices ? JSON.parse(r.sale_prices) : null }));
    }
    createItem(dto) {
        const name = dto.name.trim().slice(0, 150);
        if (!name)
            throw new Error('Nome obrigatório.');
        const unit = dto.unit?.trim().slice(0, 20) || 'un';
        const category = dto.category?.trim().slice(0, 50) || 'materia_prima';
        const qty = Math.max(0, Number(dto.quantity) || 0);
        const minQty = Math.max(0, Number(dto.min_quantity) || 0);
        const cost = Math.max(0, Number(dto.cost_per_unit) || 0);
        const expiry = dto.expiry_date?.trim() || null;
        const code = dto.code?.trim().toUpperCase().slice(0, 20) || null;
        const salePricesJson = dto.sale_prices?.length ? JSON.stringify(dto.sale_prices) : null;
        const rawItem = (0, database_1.getDb)()
            .prepare(`INSERT INTO stock_items (name, unit, category, quantity, min_quantity, cost_per_unit, expiry_date, sale_prices, code)
                VALUES (?,?,?,?,?,?,?,?,?) RETURNING *`)
            .get(name, unit, category, qty, minQty, cost, expiry, salePricesJson, code);
        const item = { ...rawItem, sale_prices: rawItem.sale_prices ? JSON.parse(rawItem.sale_prices) : null };
        // If initial quantity > 0, register an entry movement
        if (qty > 0) {
            (0, database_1.getDb)().prepare(`
        INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date)
        VALUES (?, 'entrada', ?, ?, ?, 'Estoque inicial', date('now'))
      `).run(item.id, qty, cost, qty * cost);
            (0, ActivityLogService_1.logActivity)({
                type: 'stock_in',
                entity_id: item.id,
                title: `Entrada de estoque: ${item.name}`,
                amount: -(qty * cost),
                meta: { item_id: item.id, item_name: item.name, quantity: qty, unit: item.unit, notes: 'Estoque inicial' },
            });
        }
        return item;
    }
    updateItem(id, dto) {
        const item = (0, database_1.getDb)().prepare('SELECT * FROM stock_items WHERE id = ?').get(id);
        if (!item)
            throw new Error('Item não encontrado.');
        const name = dto.name?.trim().slice(0, 150) ?? item.name;
        const unit = dto.unit?.trim().slice(0, 20) ?? item.unit;
        const cat = dto.category?.trim().slice(0, 50) ?? item.category;
        const minQty = dto.min_quantity !== undefined ? Math.max(0, Number(dto.min_quantity)) : item.min_quantity;
        const expiry = dto.expiry_date !== undefined ? (dto.expiry_date?.trim() || null) : item.expiry_date ?? null;
        const code = dto.code !== undefined ? (dto.code?.trim().toUpperCase().slice(0, 20) || null) : item.code ?? null;
        const salePricesJson = dto.sale_prices !== undefined
            ? (dto.sale_prices?.length ? JSON.stringify(dto.sale_prices) : null)
            : (item.sale_prices ? JSON.stringify(item.sale_prices) : null);
        const rawUpdated = (0, database_1.getDb)()
            .prepare(`UPDATE stock_items SET name=?,unit=?,category=?,min_quantity=?,expiry_date=?,sale_prices=?,code=? WHERE id=? RETURNING *`)
            .get(name, unit, cat, minQty, expiry, salePricesJson, code, id);
        return { ...rawUpdated, sale_prices: rawUpdated.sale_prices ? JSON.parse(rawUpdated.sale_prices) : null };
    }
    removeItem(id) {
        const item = (0, database_1.getDb)().prepare('SELECT * FROM stock_items WHERE id = ?').get(id);
        (0, database_1.getDb)().prepare('DELETE FROM stock_items WHERE id = ?').run(id);
        if (item) {
            (0, ActivityLogService_1.logActivity)({
                type: 'stock_item_deleted',
                entity_id: id,
                title: `Item excluído: ${item.name}`,
                meta: { unit: item.unit, category: item.category, quantity: item.quantity },
            });
        }
    }
    // ─── Movements ────────────────────────────────────────────────────────────
    listMovements(item_id, limit = 100) {
        if (item_id) {
            return (0, database_1.getDb)()
                .prepare(`SELECT m.*, i.name AS item_name, i.unit FROM stock_movements m
                  JOIN stock_items i ON i.id = m.item_id
                  WHERE m.item_id = ? ORDER BY m.date DESC, m.id DESC LIMIT ?`)
                .all(item_id, limit);
        }
        return (0, database_1.getDb)()
            .prepare(`SELECT m.*, i.name AS item_name, i.unit FROM stock_movements m
                JOIN stock_items i ON i.id = m.item_id
                ORDER BY m.date DESC, m.id DESC LIMIT ?`)
            .all(limit);
    }
    addMovement(dto) {
        const db = (0, database_1.getDb)();
        const item = db.prepare('SELECT * FROM stock_items WHERE id = ?').get(dto.item_id);
        if (!item)
            throw new Error('Item de estoque não encontrado.');
        const qty = Number(dto.quantity);
        if (!isFinite(qty) || qty <= 0)
            throw new Error('Quantidade inválida.');
        const date = dto.date || new Date().toISOString().slice(0, 10);
        const notes = dto.notes?.trim().slice(0, 500) ?? '';
        let costPerUnit = 0;
        let totalCost = 0;
        let newQty = item.quantity;
        let newCost = item.cost_per_unit;
        if (dto.type === 'entrada') {
            costPerUnit = Math.max(0, Number(dto.cost_per_unit) || item.cost_per_unit);
            totalCost = qty * costPerUnit;
            // Custo médio ponderado: (qtd_atual * custo_atual + qtd_entrada * custo_entrada) / qtd_total
            const totalQty = item.quantity + qty;
            newCost = totalQty > 0 ? (item.quantity * item.cost_per_unit + qty * costPerUnit) / totalQty : costPerUnit;
            newQty = item.quantity + qty;
        }
        else if (dto.type === 'saida' || dto.type === 'perda') {
            if (qty > item.quantity)
                throw new Error(`Quantidade insuficiente em estoque (disponível: ${item.quantity} ${item.unit}).`);
            costPerUnit = item.cost_per_unit;
            totalCost = qty * costPerUnit;
            newQty = item.quantity - qty;
            newCost = item.cost_per_unit; // custo médio não muda na saída
        }
        else if (dto.type === 'ajuste') {
            // Ajuste define nova quantidade absoluta
            costPerUnit = item.cost_per_unit;
            totalCost = Math.abs(qty - item.quantity) * costPerUnit;
            newQty = qty;
            newCost = item.cost_per_unit;
        }
        const movement = db.prepare(`
      INSERT INTO stock_movements (item_id, type, quantity, cost_per_unit, total_cost, notes, date)
      VALUES (?,?,?,?,?,?,?) RETURNING *
    `).get(dto.item_id, dto.type, qty, costPerUnit, totalCost, notes, date);
        db.prepare(`UPDATE stock_items SET quantity=?, cost_per_unit=? WHERE id=?`)
            .run(newQty, newCost, dto.item_id);
        const typeMap = { entrada: 'stock_in', saida: 'stock_out', ajuste: 'stock_adjust', perda: 'stock_loss' };
        const titleMap = { entrada: 'Entrada de estoque', saida: 'Saída de estoque', ajuste: 'Ajuste de estoque', perda: 'Perda de estoque' };
        (0, ActivityLogService_1.logActivity)({
            type: typeMap[dto.type] ?? 'stock_out',
            entity_id: movement.id,
            title: `${titleMap[dto.type] ?? dto.type}: ${item.name}`,
            amount: dto.type === 'entrada' ? -totalCost : undefined,
            meta: { item_id: dto.item_id, item_name: item.name, quantity: qty, unit: item.unit, notes: dto.notes ?? null },
        });
        if (newQty === 0) {
            (0, ActivityLogService_1.logActivity)({
                type: 'stock_depleted',
                entity_id: dto.item_id,
                title: `Estoque zerado: ${item.name}`,
                meta: { item_name: item.name, unit: item.unit },
            });
        }
        return { ...movement, item_name: item.name, unit: item.unit };
    }
    // ─── CMV ─────────────────────────────────────────────────────────────────
    // CMV = Estoque Inicial + Compras − Estoque Final
    // Estoque Inicial = Estoque Final − Compras + Saídas (recalculado)
    // CMV = Saídas + Perdas do período (método CMP)
    cmv(start_date, end_date) {
        const db = (0, database_1.getDb)();
        // Compras no período (entradas)
        const purchasesRow = db.prepare(`
      SELECT COALESCE(SUM(total_cost), 0) AS total
      FROM stock_movements WHERE type = 'entrada' AND date >= ? AND date <= ?
    `).get(start_date, end_date);
        const purchases = purchasesRow.total;
        // CMV do período = saídas + perdas (custo médio ponderado)
        const cmvRow = db.prepare(`
      SELECT COALESCE(SUM(total_cost), 0) AS total
      FROM stock_movements WHERE type IN ('saida','perda') AND date >= ? AND date <= ?
    `).get(start_date, end_date);
        const cmvValue = cmvRow.total;
        // Estoque final atual (valor)
        const closingRow = db.prepare(`
      SELECT COALESCE(SUM(quantity * cost_per_unit), 0) AS total FROM stock_items
    `).get();
        const closingStock = closingRow.total;
        // Estoque inicial = Estoque final − Compras + CMV
        const openingStock = closingStock - purchases + cmvValue;
        return {
            opening_stock: Math.max(0, openingStock),
            purchases,
            closing_stock: closingStock,
            cmv: cmvValue,
            cmv_pct: 0, // preenchido no IPC com o faturamento
        };
    }
    // Itens com data de validade, ordenados por urgência
    expiryItems() {
        const rows = (0, database_1.getDb)().prepare(`
      SELECT *,
        CAST(julianday(expiry_date) - julianday('now') AS INTEGER) AS days_remaining,
        CASE
          WHEN julianday(expiry_date) <= julianday(date(created_at))
            THEN 1.0
          ELSE CAST(julianday('now') - julianday(date(created_at)) AS REAL)
             / CAST(julianday(expiry_date) - julianday(date(created_at)) AS REAL)
        END AS pct_elapsed
      FROM stock_items
      WHERE expiry_date IS NOT NULL
      ORDER BY expiry_date ASC
    `).all();
        return rows;
    }
    // Itens com estoque abaixo do mínimo
    lowStockItems() {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM stock_items WHERE min_quantity > 0 AND quantity < min_quantity ORDER BY name`)
            .all();
    }
    // Valor total do estoque atual
    totalValue() {
        const row = (0, database_1.getDb)()
            .prepare(`SELECT COALESCE(SUM(quantity * cost_per_unit), 0) AS total FROM stock_items`)
            .get();
        return row.total;
    }
}
exports.StockService = StockService;
