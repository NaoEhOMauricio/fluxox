// ─── Payment methods ─────────────────────────────────────────────────────────
export type PaymentMethod = 'dinheiro' | 'pix' | 'cartao_credito' | 'cartao_debito'

// ─── Sale item ───────────────────────────────────────────────────────────────
export interface SaleItem {
  id?:            number
  sale_id?:       number
  stock_item_id?: number | null
  product_name:   string
  quantity:       number
  unit_price:     number
  total:          number
}

// ─── Sale ────────────────────────────────────────────────────────────────────
export interface Sale {
  id:             number
  client_id?:     number | null
  client_name?:   string | null
  payment_method: PaymentMethod
  total:          number
  notes?:         string | null
  created_at:     string
  updated_at:     string
  items:          SaleItem[]
}

export interface CreateSaleDTO {
  client_id?:     number | null
  payment_method: PaymentMethod
  notes?:         string
  items:          Omit<SaleItem, 'id' | 'sale_id'>[]
}

export interface UpdateSaleDTO {
  payment_method?: PaymentMethod
  notes?:          string
}

export interface SaleFilters {
  start_date?:     string   // ISO date YYYY-MM-DD
  end_date?:       string
  client_id?:      number
  payment_method?: PaymentMethod
}

// ─── Client ──────────────────────────────────────────────────────────────────
export interface Client {
  id:         number
  name:       string
  phone?:     string | null
  email?:     string | null
  cpf?:       string | null
  address?:   string | null
  notes?:     string | null
  created_at: string
  updated_at: string
}

export interface CreateClientDTO {
  name:     string
  phone?:   string
  email?:   string
  cpf?:     string
  address?: string
  notes?:   string
}

export type UpdateClientDTO = Partial<CreateClientDTO>

// ─── Reports ─────────────────────────────────────────────────────────────────
export interface ReportParams {
  start_date?: string
  end_date?:   string
  client_id?:  number
  limit?:      number
}

export interface DashboardSummary {
  total_sales:        number
  total_revenue:      number
  average_ticket:     number
  top_product:        string | null
  last_sale_at:       string | null
  revenue_by_payment: Record<PaymentMethod, number>
}

export interface PeriodRow {
  date:    string
  count:   number
  revenue: number
}

export interface ClientReportRow {
  client_id:   number | null
  client_name: string | null
  count:       number
  revenue:     number
}

export interface ProductReportRow {
  product_name: string
  qty_sold:     number
  revenue:      number
}

export interface PaymentReportRow {
  payment_method: PaymentMethod
  count:          number
  revenue:        number
}

// ─── Sangria ─────────────────────────────────────────────────────────────────
export interface Sangria {
  id:         number
  amount:     number
  reason:     string | null
  created_at: string
}

export interface CreateSangriaDTO {
  amount: number
  reason?: string
}

// ─── Stock ───────────────────────────────────────────────────────────────────
export type StockCategory = 'materia_prima' | 'embalagem' | 'bebida' | 'limpeza' | 'outros'
export type MovementType  = 'entrada' | 'saida' | 'ajuste' | 'perda'

/** Combo de venda pré-configurado: ex. { qty: 3, price: 30 } = "3 por R$30" */
export interface SalePrice {
  qty:   number
  price: number
}

export interface StockItem {
  id:            number
  name:          string
  unit:          string
  category:      StockCategory
  quantity:      number
  min_quantity:  number
  cost_per_unit: number
  expiry_date?:  string | null
  sale_prices?:  SalePrice[] | null
  code?:         string | null
  created_at:    string
  updated_at:    string
}

/** StockItem com campos calculados de validade */
export interface ExpiryStockItem extends StockItem {
  days_remaining: number   // negativo = vencido
  pct_elapsed:    number   // 0‒1; >= 0.8 = alerta; >= 1 = vencido
}

export interface CreateStockItemDTO {
  name:           string
  unit?:          string
  category?:      StockCategory
  quantity?:      number
  min_quantity?:  number
  cost_per_unit?: number
  expiry_date?:   string | null
  sale_prices?:   SalePrice[] | null
  code?:          string | null
}

export type UpdateStockItemDTO = Partial<Omit<CreateStockItemDTO, 'quantity'>>

export interface StockMovement {
  id:            number
  item_id:       number
  item_name?:    string
  unit?:         string
  type:          MovementType
  quantity:      number
  cost_per_unit: number
  total_cost:    number
  notes:         string | null
  date:          string
  created_at:    string
}

export interface CreateMovementDTO {
  item_id:        number
  type:           MovementType
  quantity:       number
  cost_per_unit?: number
  notes?:         string
  date?:          string
}

export interface StockCMV {
  opening_stock: number
  purchases:     number
  closing_stock: number
  cmv:           number
  cmv_pct:       number   // CMV / faturamento * 100
}

// ─── Expense categories ───────────────────────────────────────────────────────
export type ExpenseCategory =
  | 'gas'
  | 'energia'
  | 'mercado'
  | 'embalagens'
  | 'transporte'
  | 'aluguel'
  | 'marketing'
  | 'equipamentos'
  | 'outros'

export interface Expense {
  id:          number
  description: string
  amount:      number
  category:    ExpenseCategory
  date:        string   // YYYY-MM-DD
  notes:       string | null
  created_at:  string
}

export interface CreateExpenseDTO {
  description: string
  amount:      number
  category:    ExpenseCategory
  date?:       string
  notes?:      string
}

export interface ExpenseFilters {
  start_date?: string
  end_date?:   string
  category?:   ExpenseCategory
}

// ─── Caixa ───────────────────────────────────────────────────────────────────
export interface Caixa {
  id:             number
  date:           string
  status:         'aberto' | 'fechado'
  opening_amount: number
  closing_amount: number | null
  sangria_id:     number | null
  opened_at:      string
  closed_at:      string | null
  notes:          string | null
}

export interface OpenCaixaDTO {
  opening_amount: number
  notes?:         string
}

export interface CloseCaixaDTO {
  sangria_amount: number
  reason?:        string
}

// ─── Daily Closing (Fechamento do Dia) ───────────────────────────────────────
export interface DailyClosing {
  date:                 string
  total_sales:          number
  total_revenue:        number
  revenue_by_payment:   Record<PaymentMethod, number>
  top_product:          string | null
  cmv:                  number
  cmv_pct:              number
  opening_stock:        number
  closing_stock:        number
  purchases:            number
  operational_expenses: number
  expenses_by_category: { category: string; total: number }[]
  sangrias:             number
  gross_profit:         number
  net_result:           number
  notes?:               string
}

export interface SavedDailyClosing {
  id:                   number
  date:                 string
  total_sales:          number
  total_revenue:        number
  cmv:                  number
  cmv_pct:              number
  operational_expenses: number
  sangrias:             number
  gross_profit:         number
  net_result:           number
  notes:                string | null
  saved_at:             string
}

// ─── Activity Feed ───────────────────────────────────────────────────────────
export type ActivityEventType =
  | 'caixa_open'
  | 'caixa_close'
  | 'caixa_reopen'
  | 'fundo_added'
  | 'sale_created'
  | 'sale_deleted'
  | 'expense_created'
  | 'expense_deleted'
  | 'sangria'
  | 'stock_in'
  | 'stock_out'
  | 'stock_adjust'
  | 'stock_loss'
  | 'stock_sale'
  | 'stock_item_deleted'
  | 'stock_depleted'
  | 'client_created'
  | 'client_deleted'
  | string   // fallback para tipos futuros

export interface ActivityEvent {
  id:      string
  time:    string                      // ISO timestamp (UTC)
  type:    ActivityEventType
  title:   string
  amount?: number                      // valor monetário (+receita / -saída)
  meta?:   Record<string, unknown>
}

// ─── Mesas ───────────────────────────────────────────────────────────────────
export interface MesaItem {
  id:            number
  table_id:      number
  stock_item_id: number | null
  product_name:  string
  quantity:      number
  unit_price:    number
  total:         number
  added_at:      string
}

export interface MesaTable {
  id:         number
  name:       string
  status:     'livre' | 'ocupada'
  opened_at:  string | null
  created_at: string
  items:      MesaItem[]
  total:      number
}

export interface AddMesaItemDTO {
  table_id:      number
  stock_item_id?: number | null
  product_name:  string
  quantity:      number
  unit_price:    number
}

export interface CloseMesaDTO {
  table_id:       number
  payment_method: PaymentMethod
  client_id?:     number | null
}

// ─── Delivery ─────────────────────────────────────────────────────────────────
export type DeliveryStatus = 'pendente' | 'em_preparo' | 'saiu' | 'entregue' | 'cancelado'

export interface DeliveryItem {
  id:            number
  order_id:      number
  stock_item_id: number | null
  product_name:  string
  quantity:      number
  unit_price:    number
  total:         number
  added_at:      string
}

export interface DeliveryOrder {
  id:             number
  client_id:      number | null
  client_name:    string
  address:        string
  status:         DeliveryStatus
  payment_method: PaymentMethod | null
  total:          number
  delivery_fee:   number
  entregador:     string | null
  notes:          string | null
  cancel_reason:  string | null
  created_at:     string
  updated_at:     string
  items:          DeliveryItem[]
}

export interface CreateDeliveryOrderDTO {
  client_id?:    number | null
  client_name:   string
  address:       string
  notes?:        string
  delivery_fee?: number
  entregador?:   string
}

export interface AddDeliveryItemDTO {
  order_id:       number
  stock_item_id?: number | null
  product_name:   string
  quantity:       number
  unit_price:     number
}

export interface CloseDeliveryOrderDTO {
  order_id:       number
  payment_method: PaymentMethod
}

// ─── IPC response envelope ───────────────────────────────────────────────────
export interface IpcResponse<T = unknown> {
  ok:     boolean
  data?:  T
  error?: string
}

// ─── Window augmentation (renderer types for the preload bridge) ──────────────
declare global {
  interface Window {
    fluxox: FluxoxBridge
  }
}

export interface FluxoxBridge {
  sales: {
    list:   (filters?: SaleFilters) => Promise<IpcResponse<Sale[]>>
    get:    (id: number)            => Promise<IpcResponse<Sale>>
    create: (data: CreateSaleDTO)   => Promise<IpcResponse<Sale>>
    update: (id: number, data: UpdateSaleDTO) => Promise<IpcResponse<Sale>>
    remove: (id: number)            => Promise<IpcResponse<void>>
  }
  clients: {
    list:   (search?: string)       => Promise<IpcResponse<Client[]>>
    get:    (id: number)            => Promise<IpcResponse<Client>>
    create: (data: CreateClientDTO) => Promise<IpcResponse<Client>>
    update: (id: number, data: UpdateClientDTO) => Promise<IpcResponse<Client>>
    remove: (id: number)            => Promise<IpcResponse<void>>
  }
  reports: {
    summary:      (params: ReportParams) => Promise<IpcResponse<DashboardSummary>>
    byPeriod:     (params: ReportParams) => Promise<IpcResponse<PeriodRow[]>>
    byClient:     (params: ReportParams) => Promise<IpcResponse<ClientReportRow[]>>
    byProduct:    (params: ReportParams) => Promise<IpcResponse<ProductReportRow[]>>
    byPayment:    (params: ReportParams) => Promise<IpcResponse<PaymentReportRow[]>>
    topProducts:  (params: ReportParams) => Promise<IpcResponse<ProductReportRow[]>>
    dailyClosing: (date: string)         => Promise<IpcResponse<DailyClosing>>
    saveClosing:  (closing: DailyClosing) => Promise<IpcResponse<void>>
    listClosings: (limit?: number)       => Promise<IpcResponse<SavedDailyClosing[]>>
    activityFeed: (date: string)         => Promise<IpcResponse<ActivityEvent[]>>
  }
  backup: {
    create:  ()              => Promise<IpcResponse<{ file: string }>>
    list:    ()              => Promise<IpcResponse<string[]>>
    restore: (file: string)  => Promise<IpcResponse<void>>
  }
  sangria: {
    list:          (limit?: number)         => Promise<IpcResponse<Sangria[]>>
    create:        (data: CreateSangriaDTO) => Promise<IpcResponse<Sangria>>
    totalToday:    ()                       => Promise<IpcResponse<number>>
    totalByPeriod: (start: string, end: string) => Promise<IpcResponse<number>>
  }
  stock: {
    listItems:      ()                                   => Promise<IpcResponse<StockItem[]>>
    createItem:     (data: CreateStockItemDTO)           => Promise<IpcResponse<StockItem>>
    updateItem:     (id: number, data: UpdateStockItemDTO) => Promise<IpcResponse<StockItem>>
    removeItem:     (id: number)                         => Promise<IpcResponse<void>>
    listMovements:  (item_id?: number, limit?: number)   => Promise<IpcResponse<StockMovement[]>>
    addMovement:    (data: CreateMovementDTO)            => Promise<IpcResponse<StockMovement>>
    cmv:            (start: string, end: string)         => Promise<IpcResponse<StockCMV>>
    lowStockItems:  ()                                   => Promise<IpcResponse<StockItem[]>>
    expiryItems:    ()                                   => Promise<IpcResponse<ExpiryStockItem[]>>
    totalValue:     ()                                   => Promise<IpcResponse<number>>
  }
  expenses: {
    list:            (filters?: ExpenseFilters)        => Promise<IpcResponse<Expense[]>>
    create:          (data: CreateExpenseDTO)           => Promise<IpcResponse<Expense>>
    remove:          (id: number)                       => Promise<IpcResponse<void>>
    totalByCategory: (start?: string, end?: string)    => Promise<IpcResponse<{ category: string; total: number }[]>>
    totalPeriod:     (start?: string, end?: string)    => Promise<IpcResponse<number>>
  }
  caixa: {
    byDate:     (date: string)                        => Promise<IpcResponse<Caixa | null>>
    today:      ()                                    => Promise<IpcResponse<Caixa | null>>
    stale:      ()                                    => Promise<IpcResponse<Caixa | null>>
    history:    (limit?: number)                      => Promise<IpcResponse<Caixa[]>>
    open:       (dto: OpenCaixaDTO)                   => Promise<IpcResponse<Caixa>>
    addFundo:   (amount: number)                      => Promise<IpcResponse<Caixa>>
    close:      (dto: CloseCaixaDTO)                  => Promise<IpcResponse<Caixa>>
    reopen:     ()                                    => Promise<IpcResponse<Caixa>>
    closeStale: (date: string, dto: CloseCaixaDTO)    => Promise<IpcResponse<Caixa>>
  }
  app: {
    quit:      () => Promise<void>
    resetData: () => Promise<IpcResponse<{ ok: boolean }>>
  }
  export: {
    csv: (filename: string, content: string) => Promise<IpcResponse<void>>
  }
  mesa: {
    listTables:  ()                          => Promise<IpcResponse<MesaTable[]>>
    createTable: (name: string)              => Promise<IpcResponse<MesaTable>>
    removeTable: (id: number)                => Promise<IpcResponse<void>>
    openTable:   (id: number)                => Promise<IpcResponse<MesaTable>>
    addItem:     (dto: AddMesaItemDTO)       => Promise<IpcResponse<MesaItem>>
    removeItem:  (item_id: number)           => Promise<IpcResponse<void>>
    closeTable:  (dto: CloseMesaDTO)         => Promise<IpcResponse<Sale>>
    cancelTable: (id: number, reason?: string) => Promise<IpcResponse<MesaTable>>
  }
  delivery: {
    list:         ()                                    => Promise<IpcResponse<DeliveryOrder[]>>
    create:       (dto: CreateDeliveryOrderDTO)         => Promise<IpcResponse<DeliveryOrder>>
    remove:       (id: number)                          => Promise<IpcResponse<void>>
    cancel:       (id: number, reason?: string)          => Promise<IpcResponse<DeliveryOrder>>
    updateStatus: (id: number, status: DeliveryStatus)  => Promise<IpcResponse<DeliveryOrder>>
    addItem:      (dto: AddDeliveryItemDTO)             => Promise<IpcResponse<DeliveryItem>>
    removeItem:   (item_id: number)                     => Promise<IpcResponse<void>>
    close:        (dto: CloseDeliveryOrderDTO)          => Promise<IpcResponse<void>>
  }
}
