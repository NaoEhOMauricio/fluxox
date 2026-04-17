import { contextBridge, ipcRenderer } from 'electron'

// Type-safe IPC bridge exposed to the renderer (window.fluxox)
contextBridge.exposeInMainWorld('fluxox', {
  // --- Sales ---
  sales: {
    list:   (filters?: unknown) => ipcRenderer.invoke('sales:list', filters),
    get:    (id: number)        => ipcRenderer.invoke('sales:get', id),
    create: (data: unknown)     => ipcRenderer.invoke('sales:create', data),
    update: (id: number, data: unknown) => ipcRenderer.invoke('sales:update', id, data),
    remove: (id: number)        => ipcRenderer.invoke('sales:remove', id),
  },

  // --- Clients ---
  clients: {
    list:   (search?: string)   => ipcRenderer.invoke('clients:list', search),
    get:    (id: number)        => ipcRenderer.invoke('clients:get', id),
    create: (data: unknown)     => ipcRenderer.invoke('clients:create', data),
    update: (id: number, data: unknown) => ipcRenderer.invoke('clients:update', id, data),
    remove: (id: number)        => ipcRenderer.invoke('clients:remove', id),
  },

  // --- Reports ---
  reports: {
    summary:      (params: unknown)   => ipcRenderer.invoke('reports:summary', params),
    byPeriod:     (params: unknown)   => ipcRenderer.invoke('reports:byPeriod', params),
    byClient:     (params: unknown)   => ipcRenderer.invoke('reports:byClient', params),
    byProduct:    (params: unknown)   => ipcRenderer.invoke('reports:byProduct', params),
    byPayment:    (params: unknown)   => ipcRenderer.invoke('reports:byPayment', params),
    topProducts:  (params: unknown)   => ipcRenderer.invoke('reports:topProducts', params),
    dailyClosing: (date: string)      => ipcRenderer.invoke('reports:dailyClosing', date),
    saveClosing:  (closing: unknown)  => ipcRenderer.invoke('reports:saveClosing', closing),
    listClosings: (limit?: number)    => ipcRenderer.invoke('reports:listClosings', limit),
    activityFeed: (date: string)      => ipcRenderer.invoke('reports:activityFeed', date),
  },

  // --- Backup ---
  backup: {
    create:  () => ipcRenderer.invoke('backup:create'),
    list:    () => ipcRenderer.invoke('backup:list'),
    restore: (file: string) => ipcRenderer.invoke('backup:restore', file),
  },

  // --- Sangria ---
  sangria: {
    list:          (limit?: number)              => ipcRenderer.invoke('sangria:list', limit),
    create:        (data: unknown)               => ipcRenderer.invoke('sangria:create', data),
    totalToday:    ()                            => ipcRenderer.invoke('sangria:totalToday'),
    totalByPeriod: (start: string, end: string)  => ipcRenderer.invoke('sangria:totalByPeriod', start, end),
  },

  // --- Stock ---
  stock: {
    listItems:     ()                             => ipcRenderer.invoke('stock:listItems'),
    createItem:    (data: unknown)                => ipcRenderer.invoke('stock:createItem', data),
    updateItem:    (id: number, data: unknown)    => ipcRenderer.invoke('stock:updateItem', id, data),
    removeItem:    (id: number)                   => ipcRenderer.invoke('stock:removeItem', id),
    listMovements: (item_id?: number, limit?: number) => ipcRenderer.invoke('stock:listMovements', item_id, limit),
    addMovement:   (data: unknown)                => ipcRenderer.invoke('stock:addMovement', data),
    cmv:           (start: string, end: string)   => ipcRenderer.invoke('stock:cmv', start, end),
    lowStockItems: ()                             => ipcRenderer.invoke('stock:lowStockItems'),
    expiryItems:   ()                             => ipcRenderer.invoke('stock:expiryItems'),
    totalValue:    ()                             => ipcRenderer.invoke('stock:totalValue'),
  },

  // --- Expenses ---
  expenses: {
    list:            (filters?: unknown)           => ipcRenderer.invoke('expenses:list', filters),
    create:          (data: unknown)               => ipcRenderer.invoke('expenses:create', data),
    remove:          (id: number)                  => ipcRenderer.invoke('expenses:remove', id),
    totalByCategory: (start?: string, end?: string) => ipcRenderer.invoke('expenses:totalByCategory', start, end),
    totalPeriod:     (start?: string, end?: string) => ipcRenderer.invoke('expenses:totalPeriod', start, end),
  },

  // --- Caixa ---
  caixa: {
    byDate:     (date: string)                => ipcRenderer.invoke('caixa:byDate', date),
    today:      ()                            => ipcRenderer.invoke('caixa:today'),
    stale:      ()                            => ipcRenderer.invoke('caixa:stale'),
    history:    (limit?: number)              => ipcRenderer.invoke('caixa:history', limit),
    open:       (dto: unknown)                => ipcRenderer.invoke('caixa:open', dto),
    close:      (dto: unknown)                => ipcRenderer.invoke('caixa:close', dto),
    addFundo:   (amount: number)              => ipcRenderer.invoke('caixa:addFundo', amount),
    reopen:     ()                            => ipcRenderer.invoke('caixa:reopen'),
    closeStale: (date: string, dto: unknown)  => ipcRenderer.invoke('caixa:closeStale', date, dto),
  },

  // --- App ---
  app: {
    quit:      () => ipcRenderer.invoke('app:quit'),
    resetData: () => ipcRenderer.invoke('app:resetData'),
  },

  // --- Export ---
  export: {
    csv: (filename: string, content: string) => ipcRenderer.invoke('export:csv', { filename, content }),
  },

  // --- Delivery ---
  delivery: {
    list:         ()                    => ipcRenderer.invoke('delivery:list'),
    create:       (dto: unknown)        => ipcRenderer.invoke('delivery:create', dto),
    remove:       (id: number)          => ipcRenderer.invoke('delivery:remove', id),
    cancel:       (id: number, reason?: string) => ipcRenderer.invoke('delivery:cancel', id, reason),
    updateStatus: (id: number, st: unknown) => ipcRenderer.invoke('delivery:updateStatus', id, st),
    addItem:      (dto: unknown)        => ipcRenderer.invoke('delivery:addItem', dto),
    removeItem:   (id: number)          => ipcRenderer.invoke('delivery:removeItem', id),
    close:        (dto: unknown)        => ipcRenderer.invoke('delivery:close', dto),
  },

  // --- Mesa ---
  mesa: {
    listTables:  ()               => ipcRenderer.invoke('mesa:listTables'),
    createTable: (name: string)   => ipcRenderer.invoke('mesa:createTable', name),
    removeTable: (id: number)     => ipcRenderer.invoke('mesa:removeTable', id),
    openTable:   (id: number)     => ipcRenderer.invoke('mesa:openTable', id),
    addItem:     (dto: unknown)            => ipcRenderer.invoke('mesa:addItem', dto),
    removeItem:  (id: number)              => ipcRenderer.invoke('mesa:removeItem', id),
    closeTable:  (dto: unknown)            => ipcRenderer.invoke('mesa:closeTable', dto),
    cancelTable: (id: number, reason?: string) => ipcRenderer.invoke('mesa:cancelTable', id, reason),
  },
})

// Eventos de auto-update (canal separado para não poluir window.fluxox)
contextBridge.exposeInMainWorld('fluxoxUpdater', {
  onUpdateAvailable:  (cb: () => void) => ipcRenderer.on('update-available',  () => cb()),
  onUpdateDownloaded: (cb: () => void) => ipcRenderer.on('update-downloaded', () => cb()),
  install: () => ipcRenderer.send('update:install'),
})
