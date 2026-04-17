"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoggerService = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
class LoggerService {
    constructor() {
        this.logPath = null;
    }
    getLogPath() {
        if (!this.logPath) {
            const userData = electron_1.app.getPath('userData');
            const logDir = path_1.default.join(userData, 'logs');
            if (!fs_1.default.existsSync(logDir))
                fs_1.default.mkdirSync(logDir, { recursive: true });
            this.logPath = path_1.default.join(logDir, 'fluxox.log');
        }
        return this.logPath;
    }
    info(message, meta) {
        this.write('info', message, meta);
    }
    warn(message, meta) {
        this.write('warn', message, meta);
    }
    error(message, err) {
        const meta = err instanceof Error
            ? { message: err.message, stack: err.stack }
            : { raw: String(err) };
        this.write('error', message, meta);
    }
    write(level, message, meta) {
        const line = JSON.stringify({
            ts: new Date().toISOString(),
            level,
            message,
            ...(meta ?? {}),
        });
        fs_1.default.appendFileSync(this.getLogPath(), line + '\n', 'utf-8');
        if (level === 'error')
            console.error(line);
        else
            console.log(line);
    }
}
exports.LoggerService = LoggerService;
