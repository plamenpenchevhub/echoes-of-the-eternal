import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import sqlite from 'node-sqlite3-wasm';
import { sanitizeSave, type CharacterSave } from '@echoes/shared';

export interface Account { id: number; name: string; hash: string; salt: string }

/** SQLite compiled to WebAssembly: a normal database file, with no native binary tied to one Node or OS version. */
export class Database {
  private db: InstanceType<typeof sqlite.Database>;
  constructor(file: string) {
    mkdirSync(dirname(file), { recursive: true });
    // The driver locks with a folder, which stays behind if the process is killed in the middle of a write.
    rmSync(`${file}.lock`, { recursive: true, force: true });
    this.db = new sqlite.Database(file);
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE, race TEXT NOT NULL, class TEXT NOT NULL, level INTEGER NOT NULL, xp INTEGER NOT NULL,
        data TEXT NOT NULL, updated_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS characters_by_account ON characters(account_id);`);
  }
  createAccount(name: string, hash: string, salt: string): Account | null {
    if (this.account(name)) return null;
    this.db.run('INSERT INTO accounts (name, hash, salt, created_at) VALUES (?, ?, ?, ?)', [name, hash, salt, Date.now()]);
    return this.account(name);
  }
  account(name: string) { return (this.db.get('SELECT id, name, hash, salt FROM accounts WHERE name = ?', [name]) as unknown as Account | undefined) ?? null; }

  addSession(tokenHash: string, account: number, expires: number) {
    this.db.run('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
    this.db.run('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)', [tokenHash, account, expires]);
  }
  sessionAccount(tokenHash: string) {
    return (this.db.get('SELECT a.id, a.name, a.hash, a.salt FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?', [tokenHash, Date.now()]) as unknown as Account | undefined) ?? null;
  }

  characters(account: number): CharacterSave[] {
    const rows = this.db.all('SELECT data FROM characters WHERE account_id = ? ORDER BY updated_at DESC', [account]) as { data: string }[];
    return rows.map((r) => this.parse(r.data)).filter((s): s is CharacterSave => !!s);
  }
  character(account: number, id: string): CharacterSave | null {
    const r = this.db.get('SELECT data FROM characters WHERE id = ? AND account_id = ?', [id, account]) as { data: string } | undefined;
    return r ? this.parse(r.data) : null;
  }
  nameTaken(name: string) { return !!this.db.get('SELECT 1 FROM characters WHERE name = ?', [name]); }
  insertCharacter(account: number, s: CharacterSave) {
    this.db.run('INSERT INTO characters (id, account_id, name, race, class, level, xp, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [s.id, account, s.name, s.race, s.cls, s.level, s.xp, JSON.stringify(s), s.updatedAt]);
  }
  saveCharacter(s: CharacterSave) { this.db.run('UPDATE characters SET level = ?, xp = ?, data = ?, updated_at = ? WHERE id = ?', [s.level, s.xp, JSON.stringify(s), s.updatedAt, s.id]); }
  deleteCharacter(account: number, id: string) { this.db.run('DELETE FROM characters WHERE id = ? AND account_id = ?', [id, account]); }
  private parse(raw: string) { try { return sanitizeSave(JSON.parse(raw)); } catch { return null; } }
  close() { this.db.close(); }
}
