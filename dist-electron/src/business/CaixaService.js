"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaixaService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class CaixaService {
    today() {
        const today = new Date().toISOString().slice(0, 10);
        return (0, database_1.getDb)()
            .prepare('SELECT * FROM caixas WHERE date = ?')
            .get(today);
    }
    byDate(date) {
        return (0, database_1.getDb)()
            .prepare('SELECT * FROM caixas WHERE date = ?')
            .get(date);
    }
    open(dto) {
        const today = new Date().toISOString().slice(0, 10);
        const existing = (0, database_1.getDb)()
            .prepare('SELECT id FROM caixas WHERE date = ?')
            .get(today);
        if (existing)
            throw new Error('Caixa já foi aberto hoje.');
        const amount = Math.max(0, Number(dto.opening_amount) || 0);
        const notes = dto.notes?.trim().slice(0, 500) || null;
        const caixa = (0, database_1.getDb)()
            .prepare(`
        INSERT INTO caixas (date, status, opening_amount, notes)
        VALUES (?, 'aberto', ?, ?) RETURNING *
      `)
            .get(today, amount, notes);
        (0, ActivityLogService_1.logActivity)({ type: 'caixa_open', entity_id: caixa.id, title: 'Abertura de caixa', amount, meta: { notes } });
        return caixa;
    }
    // Fecha o caixa criando a sangria de fechamento em uma transação atômica
    close(dto) {
        const today = new Date().toISOString().slice(0, 10);
        const db = (0, database_1.getDb)();
        const caixa = db
            .prepare('SELECT * FROM caixas WHERE date = ?')
            .get(today);
        if (!caixa)
            throw new Error('Nenhum caixa aberto hoje.');
        if (caixa.status === 'fechado')
            throw new Error('Caixa já está fechado.');
        const amount = Number(dto.sangria_amount);
        if (!isFinite(amount) || amount <= 0)
            throw new Error('Informe o valor da sangria para fechar o caixa.');
        const reason = dto.reason?.trim().slice(0, 500) || 'Fechamento do caixa';
        const tx = db.transaction(() => {
            const sangria = db
                .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
                .get(amount, reason);
            const closed = db
                .prepare(`
          UPDATE caixas
          SET status='fechado', closing_amount=?, sangria_id=?,
              closed_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE date=? RETURNING *
        `)
                .get(amount, sangria.id, today);
            return { caixa: closed, sangria_id: sangria.id };
        });
        const result = tx();
        (0, ActivityLogService_1.logActivity)({ type: 'caixa_close', entity_id: result.caixa.id, title: 'Fechamento de caixa', amount: dto.sangria_amount });
        return result;
    }
    /** Retorna qualquer caixa com status 'aberto' de um dia ANTERIOR a hoje */
    staleCaixa() {
        const today = new Date().toISOString().slice(0, 10);
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM caixas WHERE status = 'aberto' AND date < ? ORDER BY date DESC LIMIT 1`)
            .get(today);
    }
    /** Histórico dos últimos caixas, independente de data */
    history(limit = 30) {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM caixas ORDER BY date DESC LIMIT ?`)
            .all(limit);
    }
    /** Força o fechamento de um caixa aberto de qualquer data (ex: caixa do dia anterior) */
    closeByDate(date, dto) {
        const db = (0, database_1.getDb)();
        const caixa = db
            .prepare(`SELECT * FROM caixas WHERE date = ?`)
            .get(date);
        if (!caixa)
            throw new Error(`Nenhum caixa encontrado para ${date}.`);
        if (caixa.status === 'fechado')
            throw new Error('Caixa já está fechado.');
        const amount = Number(dto.sangria_amount);
        if (!isFinite(amount) || amount <= 0)
            throw new Error('Informe o valor da sangria para fechar o caixa.');
        const reason = dto.reason?.trim().slice(0, 500) || `Fechamento tardio — ${date}`;
        const tx = db.transaction(() => {
            const sangria = db
                .prepare(`INSERT INTO sangrias (amount, reason) VALUES (?, ?) RETURNING *`)
                .get(amount, reason);
            return db
                .prepare(`
          UPDATE caixas
          SET status='fechado', closing_amount=?, sangria_id=?,
              closed_at=strftime('%Y-%m-%dT%H:%M:%SZ','now')
          WHERE date=? RETURNING *
        `)
                .get(amount, sangria.id, date);
        });
        const closed = tx();
        (0, ActivityLogService_1.logActivity)({ type: 'caixa_close', entity_id: closed.id, title: `Fechamento tardio — ${date}`, amount });
        return closed;
    }
    /** Adiciona dinheiro ao fundo de caixa do dia (ex: troco extra, esqueceu de adicionar) */
    addFundo(amount) {
        const today = new Date().toISOString().slice(0, 10);
        const db = (0, database_1.getDb)();
        const caixa = db
            .prepare('SELECT * FROM caixas WHERE date = ?')
            .get(today);
        if (!caixa)
            throw new Error('Nenhum caixa aberto hoje.');
        if (caixa.status === 'fechado')
            throw new Error('O caixa está fechado.');
        const val = Number(amount);
        if (!isFinite(val) || val <= 0)
            throw new Error('Informe um valor válido.');
        const updated = db
            .prepare(`UPDATE caixas SET opening_amount = opening_amount + ? WHERE date = ? RETURNING *`)
            .get(val, today);
        (0, ActivityLogService_1.logActivity)({ type: 'fundo_added', entity_id: updated.id, title: 'Dinheiro adicionado ao caixa', amount: val });
        return updated;
    }
    // Reabre um caixa já fechado no mesmo dia (vendas extras após fechamento)
    reopen() {
        const today = new Date().toISOString().slice(0, 10);
        const caixa = (0, database_1.getDb)()
            .prepare('SELECT * FROM caixas WHERE date = ?')
            .get(today);
        if (!caixa)
            throw new Error('Nenhum caixa registrado hoje.');
        if (caixa.status === 'aberto')
            throw new Error('O caixa já está aberto.');
        const reopened = (0, database_1.getDb)()
            .prepare(`
        UPDATE caixas
        SET status='aberto', closing_amount=NULL, sangria_id=NULL, closed_at=NULL
        WHERE date=? RETURNING *
      `)
            .get(today);
        (0, ActivityLogService_1.logActivity)({ type: 'caixa_reopen', entity_id: reopened.id, title: 'Caixa reaberto' });
        return reopened;
    }
}
exports.CaixaService = CaixaService;
