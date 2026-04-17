-- FluxoX — SQLite Schema v1
-- Encoding: UTF-8

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ─── Clients ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clients (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  phone      TEXT,
  email      TEXT,
  cpf        TEXT,
  address    TEXT,
  notes      TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_clients_name ON clients (name);

-- ─── Sales ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sales (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id      INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  payment_method TEXT    NOT NULL CHECK (payment_method IN ('dinheiro','pix','cartao_credito','cartao_debito')),
  total          REAL    NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sales_created_at  ON sales (created_at);
CREATE INDEX IF NOT EXISTS idx_sales_client_id   ON sales (client_id);
CREATE INDEX IF NOT EXISTS idx_sales_payment     ON sales (payment_method);

-- ─── Sale items ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sale_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id      INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_name TEXT    NOT NULL,
  quantity     REAL    NOT NULL DEFAULT 1,
  unit_price   REAL    NOT NULL,
  total        REAL    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id      ON sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_product_name ON sale_items (product_name);

-- ─── Triggers: updated_at ─────────────────────────────────────────────────────
CREATE TRIGGER IF NOT EXISTS trg_clients_updated
  AFTER UPDATE ON clients
  FOR EACH ROW
BEGIN
  UPDATE clients SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_sales_updated
  AFTER UPDATE ON sales
  FOR EACH ROW
BEGIN
  UPDATE sales SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = OLD.id;
END;

-- ─── Estoque ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stock_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  unit          TEXT    NOT NULL DEFAULT 'un',
  category      TEXT    NOT NULL DEFAULT 'materia_prima',
  quantity      REAL    NOT NULL DEFAULT 0,
  min_quantity  REAL    NOT NULL DEFAULT 0,
  cost_per_unit REAL    NOT NULL DEFAULT 0,  -- custo médio ponderado
  expiry_date   TEXT,                        -- data de validade (YYYY-MM-DD), opcional
  sale_prices   TEXT,                        -- JSON: [{"qty":N,"price":X}] combos de venda
  code          TEXT UNIQUE,                 -- código de transação (ex: "ARR", "001")
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_stock_items_name     ON stock_items (name);
CREATE INDEX IF NOT EXISTS idx_stock_items_category ON stock_items (category);

CREATE TABLE IF NOT EXISTS stock_movements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id       INTEGER NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
  type          TEXT    NOT NULL CHECK (type IN ('entrada','saida','ajuste','perda')),
  quantity      REAL    NOT NULL CHECK (quantity > 0),
  cost_per_unit REAL    NOT NULL DEFAULT 0,
  total_cost    REAL    NOT NULL DEFAULT 0,
  notes         TEXT,
  date          TEXT    NOT NULL DEFAULT (date('now')),
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item_id    ON stock_movements (item_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_date       ON stock_movements (date);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type       ON stock_movements (type);

CREATE TRIGGER IF NOT EXISTS trg_stock_items_updated
  AFTER UPDATE ON stock_items FOR EACH ROW
BEGIN
  UPDATE stock_items SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = OLD.id;
END;

-- ─── Gastos (despesas operacionais) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS expenses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  description TEXT    NOT NULL,
  amount      REAL    NOT NULL CHECK (amount > 0),
  category    TEXT    NOT NULL DEFAULT 'outros',
  date        TEXT    NOT NULL DEFAULT (date('now')),
  notes       TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_expenses_date     ON expenses (date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses (category);

-- ─── Sangrias (retiradas do caixa) ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sangrias (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  amount     REAL    NOT NULL CHECK (amount > 0),
  reason     TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sangrias_created_at ON sangrias (created_at);

-- ─── Caixa (sessão diária) ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS caixas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  date           TEXT    NOT NULL UNIQUE,
  status         TEXT    NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','fechado')),
  opening_amount REAL    NOT NULL DEFAULT 0,
  closing_amount REAL,
  sangria_id     INTEGER REFERENCES sangrias(id),
  opened_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  closed_at      TEXT,
  notes          TEXT
);

CREATE INDEX IF NOT EXISTS idx_caixas_date ON caixas (date);

-- ─── Fechamentos diários ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_closings (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  date                 TEXT    NOT NULL UNIQUE,
  total_sales          INTEGER NOT NULL DEFAULT 0,
  total_revenue        REAL    NOT NULL DEFAULT 0,
  cmv                  REAL    NOT NULL DEFAULT 0,
  cmv_pct              REAL    NOT NULL DEFAULT 0,
  operational_expenses REAL    NOT NULL DEFAULT 0,
  sangrias             REAL    NOT NULL DEFAULT 0,
  gross_profit         REAL    NOT NULL DEFAULT 0,
  net_result           REAL    NOT NULL DEFAULT 0,
  notes                TEXT,
  saved_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_daily_closings_date ON daily_closings (date);

-- ─── Mesas (consumação — feature premium) ───────────────────────────────────
CREATE TABLE IF NOT EXISTS mesa_tables (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  status     TEXT    NOT NULL DEFAULT 'livre' CHECK (status IN ('livre', 'ocupada')),
  opened_at  TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS mesa_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id      INTEGER NOT NULL REFERENCES mesa_tables(id) ON DELETE CASCADE,
  stock_item_id INTEGER REFERENCES stock_items(id) ON DELETE SET NULL,
  product_name  TEXT    NOT NULL,
  quantity      REAL    NOT NULL DEFAULT 1,
  unit_price    REAL    NOT NULL,
  total         REAL    NOT NULL,
  added_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_mesa_items_table ON mesa_items (table_id);

-- ─── Delivery (pedidos de entrega) ──────────────────────────────────────────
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

CREATE INDEX IF NOT EXISTS idx_delivery_orders_status     ON delivery_orders (status);
CREATE INDEX IF NOT EXISTS idx_delivery_orders_created_at ON delivery_orders (created_at);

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

CREATE INDEX IF NOT EXISTS idx_delivery_items_order ON delivery_items (order_id);

CREATE TRIGGER IF NOT EXISTS trg_delivery_orders_updated
  AFTER UPDATE ON delivery_orders FOR EACH ROW
BEGIN
  UPDATE delivery_orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = OLD.id;
END;

-- ─── Log de atividades (timeline geral) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS activity_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT    NOT NULL,   -- ex: sale_created, stock_in, caixa_open, fundo_added...
  entity_id  INTEGER,            -- ID da entidade relacionada
  title      TEXT    NOT NULL,
  amount     REAL,               -- valor monetário (+receita / -saída)
  meta       TEXT,               -- JSON com dados extras
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_activity_log_date ON activity_log (date(created_at));

-- ─── Trigger: recalculate sale total on item change ───────────────────────────
CREATE TRIGGER IF NOT EXISTS trg_sale_items_insert
  AFTER INSERT ON sale_items
BEGIN
  UPDATE sales
  SET total = (SELECT COALESCE(SUM(total), 0) FROM sale_items WHERE sale_id = NEW.sale_id)
  WHERE id = NEW.sale_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_sale_items_update
  AFTER UPDATE ON sale_items
BEGIN
  UPDATE sales
  SET total = (SELECT COALESCE(SUM(total), 0) FROM sale_items WHERE sale_id = NEW.sale_id)
  WHERE id = NEW.sale_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_sale_items_delete
  AFTER DELETE ON sale_items
BEGIN
  UPDATE sales
  SET total = (SELECT COALESCE(SUM(total), 0) FROM sale_items WHERE sale_id = OLD.sale_id)
  WHERE id = OLD.sale_id;
END;
