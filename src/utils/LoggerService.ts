import fs from 'fs'
import path from 'path'
import { app } from 'electron'

type LogLevel = 'info' | 'warn' | 'error'

export class LoggerService {
  private logPath: string | null = null

  private getLogPath(): string {
    if (!this.logPath) {
      const userData = app.getPath('userData')
      const logDir = path.join(userData, 'logs')
      if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true })
      this.logPath = path.join(logDir, 'fluxox.log')
    }
    return this.logPath
  }

  info(message: string, meta?: object): void {
    this.write('info', message, meta)
  }

  warn(message: string, meta?: object): void {
    this.write('warn', message, meta)
  }

  error(message: string, err?: unknown): void {
    const meta = err instanceof Error
      ? { message: err.message, stack: err.stack }
      : { raw: String(err) }
    this.write('error', message, meta)
  }

  private write(level: LogLevel, message: string, meta?: object): void {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      message,
      ...(meta ?? {}),
    })
    fs.appendFileSync(this.getLogPath(), line + '\n', 'utf-8')
    if (level === 'error') console.error(line)
    else console.log(line)
  }
}
