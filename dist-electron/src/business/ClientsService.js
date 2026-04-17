"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClientsService = void 0;
const database_1 = require("../data/database");
const ActivityLogService_1 = require("./ActivityLogService");
class ClientsService {
    list(search) {
        const db = (0, database_1.getDb)();
        if (search && search.trim()) {
            const term = `%${search.trim()}%`;
            return db.prepare(`
        SELECT * FROM clients
        WHERE name LIKE ? OR phone LIKE ? OR email LIKE ? OR cpf LIKE ?
        ORDER BY name ASC
      `).all(term, term, term, term);
        }
        return db.prepare('SELECT * FROM clients ORDER BY name ASC').all();
    }
    getById(id) {
        const row = (0, database_1.getDb)()
            .prepare('SELECT * FROM clients WHERE id = ?')
            .get(id);
        if (!row)
            throw new Error(`Client not found: ${id}`);
        return row;
    }
    create(data) {
        const db = (0, database_1.getDb)();
        const result = db.prepare(`
      INSERT INTO clients (name, phone, email, cpf, address, notes)
      VALUES (@name, @phone, @email, @cpf, @address, @notes)
    `).run({
            name: data.name,
            phone: data.phone ?? null,
            email: data.email ?? null,
            cpf: data.cpf ?? null,
            address: data.address ?? null,
            notes: data.notes ?? null,
        });
        const client = this.getById(result.lastInsertRowid);
        (0, ActivityLogService_1.logActivity)({ type: 'client_created', entity_id: client.id, title: `Cliente adicionado: ${client.name}`, meta: { phone: client.phone ?? null, email: client.email ?? null } });
        return client;
    }
    update(id, data) {
        const db = (0, database_1.getDb)();
        const fields = [];
        const params = [];
        if (data.name !== undefined) {
            fields.push('name = ?');
            params.push(data.name);
        }
        if (data.phone !== undefined) {
            fields.push('phone = ?');
            params.push(data.phone);
        }
        if (data.email !== undefined) {
            fields.push('email = ?');
            params.push(data.email);
        }
        if (data.cpf !== undefined) {
            fields.push('cpf = ?');
            params.push(data.cpf);
        }
        if (data.address !== undefined) {
            fields.push('address = ?');
            params.push(data.address);
        }
        if (data.notes !== undefined) {
            fields.push('notes = ?');
            params.push(data.notes);
        }
        if (fields.length === 0)
            return this.getById(id);
        params.push(id);
        db.prepare(`UPDATE clients SET ${fields.join(', ')} WHERE id = ?`).run(...params);
        return this.getById(id);
    }
    remove(id) {
        const client = (0, database_1.getDb)().prepare('SELECT * FROM clients WHERE id = ?').get(id);
        const result = (0, database_1.getDb)().prepare('DELETE FROM clients WHERE id = ?').run(id);
        if (result.changes === 0)
            throw new Error(`Client not found: ${id}`);
        if (client)
            (0, ActivityLogService_1.logActivity)({ type: 'client_deleted', entity_id: id, title: `Cliente excluído: ${client.name}` });
    }
}
exports.ClientsService = ClientsService;
