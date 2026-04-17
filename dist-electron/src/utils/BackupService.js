"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupService = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
const database_1 = require("../data/database");
class BackupService {
    constructor() {
        this._backupDir = null;
    }
    get backupDir() {
        if (!this._backupDir) {
            this._backupDir = path_1.default.join(electron_1.app.getPath('userData'), 'backups');
            if (!fs_1.default.existsSync(this._backupDir)) {
                fs_1.default.mkdirSync(this._backupDir, { recursive: true });
            }
        }
        return this._backupDir;
    }
    /** Creates a timestamped copy of fluxox.db and returns the filename. */
    create() {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `fluxox-backup-${stamp}.db`;
        const dest = path_1.default.join(this.backupDir, filename);
        fs_1.default.copyFileSync((0, database_1.getDbPath)(), dest);
        return filename;
    }
    /** Lists all backup filenames sorted newest first. */
    list() {
        return fs_1.default
            .readdirSync(this.backupDir)
            .filter(f => f.endsWith('.db'))
            .sort()
            .reverse();
    }
    /** Overwrites fluxox.db with the specified backup file. */
    restore(filename) {
        // Sanitize: only allow filenames, no path traversal
        const safe = path_1.default.basename(filename);
        const src = path_1.default.join(this.backupDir, safe);
        if (!fs_1.default.existsSync(src))
            throw new Error(`Backup not found: ${safe}`);
        fs_1.default.copyFileSync(src, (0, database_1.getDbPath)());
    }
}
exports.BackupService = BackupService;
