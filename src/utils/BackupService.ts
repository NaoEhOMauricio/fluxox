import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import { getDbPath } from '../data/database'

export class BackupService {
  private _backupDir: string | null = null

  private get backupDir(): string {
    if (!this._backupDir) {
      this._backupDir = path.join(app.getPath('userData'), 'backups')
      if (!fs.existsSync(this._backupDir)) {
        fs.mkdirSync(this._backupDir, { recursive: true })
      }
    }
    return this._backupDir
  }

  /** Creates a timestamped copy of fluxox.db and returns the filename. */
  create(): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `fluxox-backup-${stamp}.db`
    const dest = path.join(this.backupDir, filename)
    fs.copyFileSync(getDbPath(), dest)
    return filename
  }

  /** Lists all backup filenames sorted newest first. */
  list(): string[] {
    return fs
      .readdirSync(this.backupDir)
      .filter(f => f.endsWith('.db'))
      .sort()
      .reverse()
  }

  /** Overwrites fluxox.db with the specified backup file. */
  restore(filename: string): void {
    // Sanitize: only allow filenames, no path traversal
    const safe = path.basename(filename)
    const src = path.join(this.backupDir, safe)
    if (!fs.existsSync(src)) throw new Error(`Backup not found: ${safe}`)
    fs.copyFileSync(src, getDbPath())
  }
}
