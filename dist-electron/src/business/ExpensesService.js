"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpensesService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class ExpensesService {
    list(filters = {}) {
        const conditions = [];
        const args = [];
        if (filters.start_date) {
            conditions.push('date >= ?');
            args.push(filters.start_date);
        }
        if (filters.end_date) {
            conditions.push('date <= ?');
            args.push(filters.end_date);
        }
        if (filters.category) {
            conditions.push('category = ?');
            args.push(filters.category);
        }
        const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM expenses ${where} ORDER BY date DESC, id DESC`)
            .all(...args);
    }
    create(dto) {
        const amount = Number(dto.amount);
        if (!isFinite(amount) || amount <= 0)
            throw new Error('Valor inválido.');
        const description = dto.description.trim().slice(0, 200);
        if (!description)
            throw new Error('Descrição obrigatória.');
        const category = dto.category?.trim().slice(0, 50) || 'outros';
        const date = dto.date || new Date().toISOString().slice(0, 10);
        const notes = dto.notes?.trim().slice(0, 500) ?? '';
        const expense = (0, database_1.getDb)()
            .prepare(`INSERT INTO expenses (description, amount, category, date, notes) VALUES (?,?,?,?,?) RETURNING *`)
            .get(description, amount, category, date, notes);
        (0, ActivityLogService_1.logActivity)({ type: 'expense_created', entity_id: expense.id, title: description, amount: -amount, meta: { category, notes: notes || null } });
        return expense;
    }
    remove(id) {
        const exp = (0, database_1.getDb)().prepare('SELECT * FROM expenses WHERE id = ?').get(id);
        (0, database_1.getDb)().prepare('DELETE FROM expenses WHERE id = ?').run(id);
        if (exp)
            (0, ActivityLogService_1.logActivity)({ type: 'expense_deleted', entity_id: id, title: `Gasto excluído: ${exp.description}`, amount: exp.amount, meta: { category: exp.category } });
    }
    totalByCategory(start_date, end_date) {
        const conditions = [];
        const args = [];
        if (start_date) {
            conditions.push('date >= ?');
            args.push(start_date);
        }
        if (end_date) {
            conditions.push('date <= ?');
            args.push(end_date);
        }
        const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
        return (0, database_1.getDb)()
            .prepare(`SELECT category, COALESCE(SUM(amount),0) AS total FROM expenses ${where} GROUP BY category ORDER BY total DESC`)
            .all(...args);
    }
    totalPeriod(start_date, end_date) {
        const conditions = [];
        const args = [];
        if (start_date) {
            conditions.push('date >= ?');
            args.push(start_date);
        }
        if (end_date) {
            conditions.push('date <= ?');
            args.push(end_date);
        }
        const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
        const row = (0, database_1.getDb)()
            .prepare(`SELECT COALESCE(SUM(amount),0) AS total FROM expenses ${where}`)
            .get(...args);
        return row.total;
    }
}
exports.ExpensesService = ExpensesService;
