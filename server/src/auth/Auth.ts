import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Account, Database } from '../database/Database';

const derive = promisify(scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const WEEK = 7 * 24 * 3600 * 1000;
export class AuthError extends Error {}

/** Accounts with scrypt password hashes and random session tokens. Only token hashes are stored. */
export class Auth {
  constructor(private db: Database) {}
  private check(name: unknown, password: unknown): asserts name is string {
    if (typeof name !== 'string' || !/^[A-Za-z0-9_-]{3,20}$/.test(name)) throw new AuthError('Account names use 3 to 20 letters, digits, hyphens or underscores.');
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) throw new AuthError('Passwords need 6 to 100 characters.');
  }
  async register(name: unknown, password: unknown) {
    this.check(name, password);
    const salt = randomBytes(16).toString('hex'), hash = (await derive(password as string, salt, 64)).toString('hex'), a = this.db.createAccount(name, hash, salt);
    if (!a) throw new AuthError('That account name is taken.');
    return this.open(a);
  }
  async login(name: unknown, password: unknown) {
    this.check(name, password);
    const a = this.db.account(name), hash = await derive(password as string, a?.salt ?? 'no-such-account', 64);
    if (!a || !timingSafeEqual(hash, Buffer.from(a.hash, 'hex'))) throw new AuthError('Wrong account name or password.');
    return this.open(a);
  }
  private open(account: Account) { const token = randomBytes(32).toString('base64url'); this.db.addSession(sha(token), account.id, Date.now() + WEEK); return { account, token }; }
  resume(token: unknown): Account { const a = typeof token === 'string' ? this.db.sessionAccount(sha(token)) : null; if (!a) throw new AuthError('Your session has expired. Sign in again.'); return a; }
}
