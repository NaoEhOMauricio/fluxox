import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'path'
import fs from 'fs'

let db: Database.Database

/**
 * Returns the singleton SQLite connection.
 * Must be called after initDatabase().
 */
export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.')
  return db
}

/**
 * Initializes the SQLite database, running migrations if needed.
 * Called once from the Electron main process.
 */
export function initDatabase(): void {
  const userDataPath = app.getPath('userData')
  const dbDir  = path.join(userDataPath, 'data')
  const dbPath = path.join(dbDir, 'fluxox.db')

  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })

  db = new Database(dbPath, { verbose: undefined })

  // Performance pragmas
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')
  db.pragma('cache_size = -32000') // ~32 MB

  runMigrations()
}

function runMigrations(): void {
  // Em dev: __dirname = dist-electron/src/data → ../../.. = raiz do projeto
  // Em prod (packaged): schema.sql fica junto com o .js compilado
  const candidates = [
    path.join(__dirname, '../../../src/data/schema.sql'), // dev
    path.join(__dirname, 'schema.sql'),                   // prod
    path.join(__dirname, '../../src/data/schema.sql'),    // fallback
  ]
  const schemaPath = candidates.find(p => fs.existsSync(p))
  if (!schemaPath) throw new Error(`schema.sql not found. Tried:\n${candidates.join('\n')}`)
  const sql = fs.readFileSync(schemaPath, 'utf-8')

  // Execute every statement in the schema (CREATE TABLE IF NOT EXISTS is idempotent)
  db.exec(sql)

  // ─── Column migrations (ALTER TABLE for existing DBs) ─────────────────────
  const clientCols = db.prepare(`PRAGMA table_info(clients)`).all() as { name: string }[]
  if (!clientCols.some(c => c.name === 'address')) {
    db.exec(`ALTER TABLE clients ADD COLUMN address TEXT`)
  }

  const stockCols = db.prepare(`PRAGMA table_info(stock_items)`).all() as { name: string }[]
  if (!stockCols.some(c => c.name === 'expiry_date')) {
    db.exec(`ALTER TABLE stock_items ADD COLUMN expiry_date TEXT`)
  }
  if (!stockCols.some(c => c.name === 'sale_prices')) {
    db.exec(`ALTER TABLE stock_items ADD COLUMN sale_prices TEXT`)
  }
  if (!stockCols.some(c => c.name === 'code')) {
    db.exec(`ALTER TABLE stock_items ADD COLUMN code TEXT`)
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_items_code ON stock_items (code) WHERE code IS NOT NULL`)
  }

  // delivery_orders / delivery_items — criadas via schema (IF NOT EXISTS) para DBs antigos
  db.exec(`
    CREATE TABLE IF NOT EXISTS delivery_orders (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id      INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      client_name    TEXT    NOT NULL,
      address        TEXT    NOT NULL DEFAULT '',
      status         TEXT    NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','em_preparo','saiu','entregue','cancelado')),
      payment_method TEXT    CHECK (payment_method IN ('dinheiro','pix','cartao_credito','cartao_debito')),
      total          REAL    NOT NULL DEFAULT 0,
      notes          TEXT,
      created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
      updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE TABLE IF NOT EXISTS delivery_items (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id      INTEGER NOT NULL REFERENCES delivery_orders(id) ON DELETE CASCADE,
      stock_item_id INTEGER REFERENCES stock_items(id) ON DELETE SET NULL,
      product_name  TEXT    NOT NULL,
      quantity      REAL    NOT NULL DEFAULT 1,
      unit_price    REAL    NOT NULL,
      total         REAL    NOT NULL,
      added_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_delivery_orders_status     ON delivery_orders (status);
    CREATE INDEX IF NOT EXISTS idx_delivery_orders_created_at ON delivery_orders (created_at);
    CREATE INDEX IF NOT EXISTS idx_delivery_items_order       ON delivery_items (order_id);
  `)

  // activity_log — criada via schema (IF NOT EXISTS), mas garante o índice em DBs antigos
  db.exec(`CREATE INDEX IF NOT EXISTS idx_activity_log_date ON activity_log (date(created_at))`)

  // mesa_tables / mesa_items — criadas via schema (IF NOT EXISTS) para DBs antigos
  db.exec(`
    CREATE TABLE IF NOT EXISTS mesa_tables (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      status     TEXT    NOT NULL DEFAULT 'livre' CHECK (status IN ('livre','ocupada')),
      opened_at  TEXT,
      created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE TABLE IF NOT EXISTS mesa_items (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id      INTEGER NOT NULL REFERENCES mesa_tables(id) ON DELETE CASCADE,
      stock_item_id INTEGER REFERENCES stock_items(id) ON DELETE SET NULL,
      product_name  TEXT    NOT NULL,
      quantity      REAL    NOT NULL DEFAULT 1,
      unit_price    REAL    NOT NULL,
      total         REAL    NOT NULL,
      added_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_mesa_items_table ON mesa_items (table_id);
  `)

  // delivery_orders — novas colunas para DBs antigos
  const delivCols = db.prepare(`PRAGMA table_info(delivery_orders)`).all() as { name: string }[]
  if (!delivCols.some(c => c.name === 'delivery_fee')) {
    db.exec(`ALTER TABLE delivery_orders ADD COLUMN delivery_fee REAL NOT NULL DEFAULT 0`)
  }
  if (!delivCols.some(c => c.name === 'cancel_reason')) {
    db.exec(`ALTER TABLE delivery_orders ADD COLUMN cancel_reason TEXT`)
  }
  if (!delivCols.some(c => c.name === 'entregador')) {
    db.exec(`ALTER TABLE delivery_orders ADD COLUMN entregador TEXT`)
  }
}

/** Returns the filesystem path to fluxox.db */
export function getDbPath(): string {
  const userDataPath = app.getPath('userData')
  return path.join(userDataPath, 'data', 'fluxox.db')
}
