"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SangriaService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class SangriaService {
    list(limit = 50) {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM sangrias ORDER BY created_at DESC LIMIT ?`)
            .all(limit);
    }
    create(dto) {
        const amount = Number(dto.amount);
        if (!isFinite(amount) || amount <= 0)
            throw new Error('Valor inválido para sangria.');
        const reason = dto.reason?.trim().slice(0, 500) ?? '';
        const result = (0, database_1.getDb)()
            .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
            .get(amount, reason);
        (0, ActivityLogService_1.logActivity)({ type: 'sangria', entity_id: result.id, title: reason || 'Sangria', amount: -amount });
        return result;
    }
    totalToday() {
        const today = new Date().toISOString().slice(0, 10);
        const row = (0, database_1.getDb)()
            .prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM sangrias WHERE date(created_at) = ?`)
            .get(today);
        return row.total;
    }
    totalByPeriod(start, end) {
        const row = (0, database_1.getDb)()
            .prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM sangrias WHERE date(created_at) >= ? AND date(created_at) <= ?`)
            .get(start, end);
        return row.total;
    }
}
exports.SangriaService = SangriaService;
