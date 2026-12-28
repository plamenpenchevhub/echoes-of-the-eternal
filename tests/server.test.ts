import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServer, Frame, ServerToClient } from '../shared/src/index';

type S = Socket<ServerToClient, ClientToServer>;
const PORT = 18787, DB = join(mkdtempSync(join(tmpdir(), 'echoes-')), 'test.db');
const boot = () => new Promise<() => Promise<void>>((ok, fail) => {
  const p = spawn(process.execPath, ['--import', 'tsx', 'server/src/index.ts'], { env: { ...process.env, PORT: String(PORT), DB_FILE: DB } });
  p.stdout.on('data', (d) => String(d).includes('server on') && ok(() => new Promise((r) => { p.on('exit', () => r()); p.kill('SIGTERM'); }))); p.stderr.on('data', (d) => { if (!/ExperimentalWarning|trace-warnings/.test(String(d))) console.error(String(d)); }); p.on('exit', (c) => fail(new Error(`server exited ${c}`)));
});
const open = () => new Promise<S>((ok, fail) => { const s: S = io(`http://localhost:${PORT}`, { forceNew: true }); s.on('connect', () => ok(s)); s.on('connect_error', fail); });
const ask = <T,>(f: (a: Ack<T>) => void) => new Promise<T>((ok, fail) => f((r) => (r.ok ? ok(r.data) : fail(new Error(r.error)))));
const wait = async (f: () => unknown, what: string) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 40)); } assert.fail(`timed out: ${what}`); };
const watch = (s: S) => { const w = { last: null as Frame | null, self: null as Frame['self'] | null, chat: [] as string[], fixes: 0 }; s.on('frame', (f) => { w.last = f; if (f.self) w.self = f.self; for (const e of f.events) { if (e.e === 'chat') w.chat.push(`${e.from}:${e.text}`); if (e.e === 'teleport') w.fixes++; } }); return w; };

test('two players share one world, and progress survives a restart', { timeout: 40000 }, async () => {
  let stop = await boot(); const a = await open(), b = await open();
  await assert.rejects(ask((k) => a.emit('characters', k)), /Sign in first/);
  await ask((k) => a.emit('register', { name: 'alice', password: 'secret-1' }, k)); await ask((k) => b.emit('register', { name: 'bob', password: 'secret-2' }, k));
  await assert.rejects(ask((k) => b.emit('login', { name: 'alice', password: 'wrong-pass' }, k)), /Wrong account/);
  const look = { skin: 1, hair: 2, hairStyle: 4, female: true }, ca = await ask<{ id: string }>((k) => a.emit('createCharacter', { name: 'Alys', cls: 'templar', appearance: look }, k)), cb = await ask<{ id: string }>((k) => b.emit('createCharacter', { name: 'Borin', cls: 'arcanist', appearance: look }, k));
  await assert.rejects(ask((k) => b.emit('createCharacter', { name: 'alys', cls: 'templar', appearance: look }, k)), /taken/); await assert.rejects(ask((k) => b.emit('enter', { id: ca.id }, k)), /does not exist/);
  await ask((k) => b.emit('createCharacter', { name: 'Ulfa', cls: 'ranger', race: 'vargr', appearance: look }, k)); const ulfa = (await ask<{ name: string; race: string; cls: string }[]>((k) => b.emit('characters', k))).find((c) => c.name === 'Ulfa')!; assert.deepEqual([ulfa.race, ulfa.cls], ['vargr', 'ranger']);
  await assert.rejects(ask((k) => b.emit('createCharacter', { name: 'Ogg', cls: 'reaver', race: 'ogre' as 'human', appearance: look }, k)));
  const wa = watch(a), wb = watch(b); await ask((k) => a.emit('enter', { id: ca.id }, k)); await ask((k) => b.emit('enter', { id: cb.id }, k));
  await wait(() => wb.last?.snap.players.length === 2, 'both visible'); assert.deepEqual(wb.last!.snap.players.find((p) => p.name === 'Alys')!.appearance, look);
  // Walking is synchronised; teleporting is refused.
  const p0 = wa.last!.snap.players.find((p) => p.id === ca.id)!; for (let i = 1; i <= 20; i++) { a.emit('cmd', { c: 'move', x: p0.x, y: p0.y, z: p0.z + i * 0.2, yaw: 0, g: true }); await new Promise((r) => setTimeout(r, 40)); }
  await wait(() => Math.abs(wb.last!.snap.players.find((p) => p.id === ca.id)!.z - (p0.z + 4)) < 0.1, 'movement reaches the other player');
  a.emit('cmd', { c: 'move', x: 100, y: 5, z: -60, yaw: 0, g: true }); await wait(() => wa.fixes > 0, 'server corrects a teleport');
  a.emit('cmd', { c: 'chat', text: '  hello   there ' }); await wait(() => wb.chat.includes('Alys:hello there'), 'chat');
  // Junk must not crash the server or change anything.
  const raw = a as unknown as { emit: (...x: unknown[]) => void }; for (const junk of [null, 5, {}, { c: 'equip', index: 'x' }, { c: 'moveItem', from: -1, to: 1e9 }, { c: 'ability', id: '__proto__' }, { c: 'accept', quest: 'q9' }, { c: 'turnin' }, { c: 'loot', source: {} }, { c: 'unequip', slot: 'constructor' }, { c: 'move', x: 'a' }, { c: 'sell', npc: '__proto__', index: 0 }, { c: 'buy', npc: 'constructor', item: 'oathkeeper' }]) raw.emit('cmd', junk);
  a.emit('cmd', { c: 'unequip', slot: 'offhand' }); await wait(() => wa.self && !wa.self.save.equipment.offhand, 'equipment change'); assert.equal(wa.self!.save.gold, 0);
  // Growth, runes and oaths are decided by the server: none of this may be taken by asking.
  for (const x of [{ c: 'socket', ability: 'holy_strike', rune: 'thrown_dawn' }, { c: 'socket', ability: '__proto__', rune: null }, { c: 'echo', kind: 'power', slot: 0, source: 'king' }, { c: 'swear', god: 'ares' }, { c: 'delve', do: 'enter' }, { c: 'delve', do: 'mark', id: '__proto__' }, { c: 'delve', do: 'mark', id: 'whet' }, { c: 'delve', do: 'choose', pick: 1e9 }, { c: 'delve' }, { c: 'interact', kind: 'door', id: '0' }, { c: 'fate', id: 'king', verdict: 'mercy' }, { c: 'carve' }, { c: 'cure' }]) raw.emit('cmd', x);
  await new Promise((r) => setTimeout(r, 1300)); const path = wa.self!.save.path; assert.deepEqual([path.runes, path.sockets, path.oaths, path.fates, path.powers.filter(Boolean)], [[], {}, [], {}, []]); assert.equal(wa.self!.run, null); assert.deepEqual(wa.self!.save.delve.marks, {});
  await ask((k) => a.emit('leave', k)); await wait(() => wb.last?.snap.players.length === 1, 'player leaves'); a.close(); b.close(); await stop();
  stop = await boot(); const c = await open(); await ask((k) => c.emit('login', { name: 'alice', password: 'secret-1' }, k)); const wc = watch(c); await ask((k) => c.emit('enter', { id: ca.id }, k)); await wait(() => wc.self, 'state after restart');
  assert.equal(wc.self!.save.equipment.offhand, undefined); assert.ok(wc.self!.save.bag.some((s) => s?.id === 'oak_shield')); assert.ok(Math.abs(wc.self!.save.pos.z - (p0.z + 4)) < 0.2); c.close(); await stop();
});
