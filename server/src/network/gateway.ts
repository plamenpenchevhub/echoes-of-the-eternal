import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { atHome, CLASSES, createCharacter, NAME_PATTERN, RACES, summarize, type Ack, type Appearance, type ClientToServer, type ServerToClient } from '@echoes/shared';
import { Server, type Socket } from 'socket.io';
import { AuthError, type Auth } from '../auth/Auth';
import type { Account, Database } from '../database/Database';
import type { Realm } from '../game/Realm';

const MAX_CHARACTERS = 6, MAX_COMMANDS_PER_SECOND = 90;
interface Conn { account: Account | null; character: string | null; budget: number; stamp: number; attempts: number[] }
type S = Socket<ClientToServer, ServerToClient>;

/** Maps socket messages to accounts, characters and the realm. Every payload is treated as hostile. */
export function attachGateway(http: HttpServer, db: Database, auth: Auth, realm: Realm, origins: string[]) {
  const io = new Server<ClientToServer, ServerToClient>(http, { maxHttpBufferSize: 16_384, cors: { origin: origins } }), owners = new Map<string, S>();

  io.on('connection', (socket: S) => {
    const c: Conn = { account: null, character: null, budget: MAX_COMMANDS_PER_SECOND, stamp: Date.now(), attempts: [] };
    /** Runs a handler, answers through its ack, and hides internal errors from the client. */
    const reply = <T,>(ack: Ack<T> | undefined, work: () => T | Promise<T>) => {
      if (typeof ack !== 'function') return;
      Promise.resolve().then(work).then((data) => ack({ ok: true, data }), (e: unknown) => { if (!(e instanceof AuthError)) console.error('[gateway]', e); ack({ ok: false, error: e instanceof AuthError ? e.message : 'Something went wrong on the server.' }); });
    };
    const need = () => { if (!c.account) throw new AuthError('Sign in first.'); return c.account; };
    const throttle = () => { c.attempts = c.attempts.filter((t) => t > Date.now() - 60_000); if (c.attempts.length >= 8) throw new AuthError('Too many attempts. Wait a minute and try again.'); c.attempts.push(Date.now()); };
    const leave = () => { if (c.character && owners.get(c.character) === socket) { owners.delete(c.character); realm.leave(c.character); } c.character = null; };

    socket.on('register', (d, ack) => reply(ack, async () => { throttle(); const r = await auth.register(d?.name, d?.password); leave(); c.account = r.account; return { token: r.token }; }));
    socket.on('login', (d, ack) => reply(ack, async () => { throttle(); const r = await auth.login(d?.name, d?.password); leave(); c.account = r.account; return { token: r.token }; }));
    socket.on('resume', (d, ack) => reply(ack, () => { throttle(); leave(); c.account = auth.resume(d?.token); return { name: c.account.name }; }));
    socket.on('characters', (ack) => reply(ack, () => db.characters(need().id).map(summarize)));
    socket.on('createCharacter', (d, ack) => reply(ack, () => {
      const a = need(), name = typeof d?.name === 'string' ? d.name.trim() : ''; if (!NAME_PATTERN.test(name)) throw new AuthError('Use 3 to 16 letters. Spaces, hyphens and apostrophes are fine inside the name.');
      if (!Object.hasOwn(CLASSES, String(d.cls))) throw new AuthError('Unknown class.'); const race = d.race ?? 'human'; if (!Object.hasOwn(RACES, String(race))) throw new AuthError('Unknown race.'); if (db.nameTaken(name)) throw new AuthError('That name is taken.'); if (db.characters(a.id).length >= MAX_CHARACTERS) throw new AuthError(`You can have ${MAX_CHARACTERS} characters.`);
      const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 10 ? (v as number) : 0), look: Appearance = { skin: n(d.appearance?.skin), hair: n(d.appearance?.hair), hairStyle: n(d.appearance?.hairStyle), female: d.appearance?.female === true }, save = atHome(createCharacter(randomUUID(), name, d.cls, look, race));
      db.insertCharacter(a.id, save); return summarize(save);
    }));
    socket.on('deleteCharacter', (d, ack) => reply(ack, () => { const a = need(), id = String(d?.id); if (realm.has(id)) throw new AuthError('That character is in the world right now.'); db.deleteCharacter(a.id, id); return null; }));
    socket.on('enter', (d, ack) => reply(ack, () => {
      const a = need(), id = String(d?.id); if (!db.character(a.id, id)) throw new AuthError('That character does not exist.'); leave();
      const other = owners.get(id); if (other) { other.emit('kicked', 'This character signed in somewhere else.'); owners.delete(id); realm.leave(id); }
      // Read again: leaving the realm may have just written a newer save.
      const save = db.character(a.id, id)!; owners.set(id, socket); c.character = id; realm.join(save, (f) => socket.emit('frame', f)); return { playerId: id };
    }));
    socket.on('leave', (ack) => reply(ack, () => { leave(); return null; }));
    socket.on('cmd', (cmd) => {
      const now = Date.now(); c.budget = Math.min(MAX_COMMANDS_PER_SECOND, c.budget + ((now - c.stamp) / 1000) * MAX_COMMANDS_PER_SECOND); c.stamp = now; if (c.budget < 1 || !c.character || owners.get(c.character) !== socket) return; c.budget--;
      try { realm.command(c.character, cmd); } catch (e) { console.error('[command]', cmd?.c, e); }
    });
    socket.on('disconnect', leave);
  });
  return io;
}
