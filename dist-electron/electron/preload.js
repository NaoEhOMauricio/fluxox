"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
// Type-safe IPC bridge exposed to the renderer (window.fluxox)
electron_1.contextBridge.exposeInMainWorld('fluxox', {
    // --- Sales ---
    sales: {
        list: (filters) => electron_1.ipcRenderer.invoke('sales:list', filters),
        get: (id) => electron_1.ipcRenderer.invoke('sales:get', id),
        create: (data) => electron_1.ipcRenderer.invoke('sales:create', data),
        update: (id, data) => electron_1.ipcRenderer.invoke('sales:update', id, data),
        remove: (id) => electron_1.ipcRenderer.invoke('sales:remove', id),
    },
    // --- Clients ---
    clients: {
        list: (search) => electron_1.ipcRenderer.invoke('clients:list', search),
        get: (id) => electron_1.ipcRenderer.invoke('clients:get', id),
        create: (data) => electron_1.ipcRenderer.invoke('clients:create', data),
        update: (id, data) => electron_1.ipcRenderer.invoke('clients:update', id, data),
        remove: (id) => electron_1.ipcRenderer.invoke('clients:remove', id),
    },
    // --- Reports ---
    reports: {
        summary: (params) => electron_1.ipcRenderer.invoke('reports:summary', params),
        byPeriod: (params) => electron_1.ipcRenderer.invoke('reports:byPeriod', params),
        byClient: (params) => electron_1.ipcRenderer.invoke('reports:byClient', params),
        byProduct: (params) => electron_1.ipcRenderer.invoke('reports:byProduct', params),
        byPayment: (params) => electron_1.ipcRenderer.invoke('reports:byPayment', params),
        topProducts: (params) => electron_1.ipcRenderer.invoke('reports:topProducts', params),
        dailyClosing: (date) => electron_1.ipcRenderer.invoke('reports:dailyClosing', date),
        saveClosing: (closing) => electron_1.ipcRenderer.invoke('reports:saveClosing', closing),
        listClosings: (limit) => electron_1.ipcRenderer.invoke('reports:listClosings', limit),
        activityFeed: (date) => electron_1.ipcRenderer.invoke('reports:activityFeed', date),
    },
    // --- Backup ---
    backup: {
        create: () => electron_1.ipcRenderer.invoke('backup:create'),
        list: () => electron_1.ipcRenderer.invoke('backup:list'),
        restore: (file) => electron_1.ipcRenderer.invoke('backup:restore', file),
    },
    // --- Sangria ---
    sangria: {
        list: (limit) => electron_1.ipcRenderer.invoke('sangria:list', limit),
        create: (data) => electron_1.ipcRenderer.invoke('sangria:create', data),
        totalToday: () => electron_1.ipcRenderer.invoke('sangria:totalToday'),
        totalByPeriod: (start, end) => electron_1.ipcRenderer.invoke('sangria:totalByPeriod', start, end),
    },
    // --- Stock ---
    stock: {
        listItems: () => electron_1.ipcRenderer.invoke('stock:listItems'),
        createItem: (data) => electron_1.ipcRenderer.invoke('stock:createItem', data),
        updateItem: (id, data) => electron_1.ipcRenderer.invoke('stock:updateItem', id, data),
        removeItem: (id) => electron_1.ipcRenderer.invoke('stock:removeItem', id),
        listMovements: (item_id, limit) => electron_1.ipcRenderer.invoke('stock:listMovements', item_id, limit),
        addMovement: (data) => electron_1.ipcRenderer.invoke('stock:addMovement', data),
        cmv: (start, end) => electron_1.ipcRenderer.invoke('stock:cmv', start, end),
        lowStockItems: () => electron_1.ipcRenderer.invoke('stock:lowStockItems'),
        expiryItems: () => electron_1.ipcRenderer.invoke('stock:expiryItems'),
        totalValue: () => electron_1.ipcRenderer.invoke('stock:totalValue'),
    },
    // --- Expenses ---
    expenses: {
        list: (filters) => electron_1.ipcRenderer.invoke('expenses:list', filters),
        create: (data) => electron_1.ipcRenderer.invoke('expenses:create', data),
        remove: (id) => electron_1.ipcRenderer.invoke('expenses:remove', id),
        totalByCategory: (start, end) => electron_1.ipcRenderer.invoke('expenses:totalByCategory', start, end),
        totalPeriod: (start, end) => electron_1.ipcRenderer.invoke('expenses:totalPeriod', start, end),
    },
    // --- Caixa ---
    caixa: {
        byDate: (date) => electron_1.ipcRenderer.invoke('caixa:byDate', date),
        today: () => electron_1.ipcRenderer.invoke('caixa:today'),
        stale: () => electron_1.ipcRenderer.invoke('caixa:stale'),
        history: (limit) => electron_1.ipcRenderer.invoke('caixa:history', limit),
        open: (dto) => electron_1.ipcRenderer.invoke('caixa:open', dto),
        close: (dto) => electron_1.ipcRenderer.invoke('caixa:close', dto),
        addFundo: (amount) => electron_1.ipcRenderer.invoke('caixa:addFundo', amount),
        reopen: () => electron_1.ipcRenderer.invoke('caixa:reopen'),
        closeStale: (date, dto) => electron_1.ipcRenderer.invoke('caixa:closeStale', date, dto),
    },
    // --- App ---
    app: {
        quit: () => electron_1.ipcRenderer.invoke('app:quit'),
        resetData: () => electron_1.ipcRenderer.invoke('app:resetData'),
    },
    // --- Export ---
    export: {
        csv: (filename, content) => electron_1.ipcRenderer.invoke('export:csv', { filename, content }),
    },
    // --- Delivery ---
    delivery: {
        list: () => electron_1.ipcRenderer.invoke('delivery:list'),
        create: (dto) => electron_1.ipcRenderer.invoke('delivery:create', dto),
        remove: (id) => electron_1.ipcRenderer.invoke('delivery:remove', id),
        cancel: (id) => electron_1.ipcRenderer.invoke('delivery:cancel', id),
        updateStatus: (id, st) => electron_1.ipcRenderer.invoke('delivery:updateStatus', id, st),
        addItem: (dto) => electron_1.ipcRenderer.invoke('delivery:addItem', dto),
        removeItem: (id) => electron_1.ipcRenderer.invoke('delivery:removeItem', id),
        close: (dto) => electron_1.ipcRenderer.invoke('delivery:close', dto),
    },
    // --- Mesa ---
    mesa: {
        listTables: () => electron_1.ipcRenderer.invoke('mesa:listTables'),
        createTable: (name) => electron_1.ipcRenderer.invoke('mesa:createTable', name),
        removeTable: (id) => electron_1.ipcRenderer.invoke('mesa:removeTable', id),
        openTable: (id) => electron_1.ipcRenderer.invoke('mesa:openTable', id),
        addItem: (dto) => electron_1.ipcRenderer.invoke('mesa:addItem', dto),
        removeItem: (id) => electron_1.ipcRenderer.invoke('mesa:removeItem', id),
        closeTable: (dto) => electron_1.ipcRenderer.invoke('mesa:closeTable', dto),
    },
});
