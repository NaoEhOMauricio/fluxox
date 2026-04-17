"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logActivity = logActivity;
const database_1 = require("../data/database");
/**
 * Grava um evento no activity_log.
 * Nunca lança exceção — falha de log não deve derrubar a operação principal.
 */
function logActivity(entry) {
    try {
        (0, database_1.getDb)()
            .prepare(`INSERT INTO activity_log (type, entity_id, title, amount, meta)
                VALUES (?, ?, ?, ?, ?)`)
            .run(entry.type, entry.entity_id ?? null, entry.title, entry.amount ?? null, entry.meta ? JSON.stringify(entry.meta) : null);
    }
    catch {
        // non-fatal
    }
}
