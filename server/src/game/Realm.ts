import { dist2, GameSim, type CharacterSave, type Command, type Frame, type Outgoing, type SimEvent } from '@echoes/shared';
import type { Database } from '../database/Database';

const TICK = 1 / 30, SEND_EVERY = 2, VIEW = 95, AUTOSAVE = 20;
interface Member { send: (f: Frame) => void; selfAge: number }

/** One shared world. Steps the authoritative simulation and sends each player what is near them. */
export class Realm {
  readonly sim = new GameSim(); private members = new Map<string, Member>(); private timer: NodeJS.Timeout | null = null; private last = 0; private acc = 0; private ticks = 0; private saveAge = 0; private pending: Outgoing[] = [];
  constructor(private db: Database) {}
  start() { this.last = performance.now(); this.timer = setInterval(() => this.pump(), 1000 * TICK); }
  stop() { if (this.timer) clearInterval(this.timer); this.saveAll(); }
  get size() { return this.members.size; }
  has(id: string) { return this.members.has(id); }

  join(save: CharacterSave, send: Member['send']) { this.sim.addPlayer(save); this.members.set(save.id, { send, selfAge: 99 }); this.announce(`${save.name} has entered Eldoria.`, save.id); }
  leave(id: string) { if (!this.members.delete(id)) return; const s = this.sim.removePlayer(id); if (s) { this.save(s); this.announce(`${s.name} has left Eldoria.`); } }
  command(id: string, c: Command) { if (this.members.has(id)) this.sim.handle(id, c); }
  private announce(text: string, except?: string) { for (const id of this.members.keys()) if (id !== except) this.sim.emit({ e: 'chat', from: '', text, system: true }, id); }
  saveAll() { this.saveAge = 0; for (const id of this.members.keys()) { const s = this.sim.exportSave(id); if (s) this.save(s); } }
  /** One character that cannot be written must not cost the others their progress, or stop the world. */
  private save(s: CharacterSave) { try { this.db.saveCharacter(s); } catch (e) { console.error('[save]', s.id, e); } }

  private pump() {
    const now = performance.now(); this.acc = Math.min(this.acc + (now - this.last) / 1000, 0.5); this.last = now;
    while (this.acc >= TICK) { this.acc -= TICK; this.ticks++; this.saveAge += TICK; if (this.members.size) this.step(); this.pending.push(...this.sim.drain()); if (this.ticks % SEND_EVERY === 0) this.broadcast(); }
    if (this.saveAge > AUTOSAVE) this.saveAll();
  }

  /** An error in the rules ends this step, not the server. It is written down at most once a second. */
  private step() { try { this.sim.step(TICK); } catch (e) { if (this.last - this.failed > 1000) { this.failed = this.last; console.error('[step]', e); } } }
  private failed = -Infinity;

  /** Where an event happens, or null when everyone should hear it. */
  private place(ev: SimEvent): { x: number; z: number } | null {
    const at = (id: string | number) => (typeof id === 'number' ? this.sim.enemies.get(id) : this.sim.players.get(id)) ?? null;
    if ('x' in ev && 'z' in ev) return ev; if (ev.e === 'projectile' || ev.e === 'arc') return { x: ev.from[0], z: ev.from[2] };
    if (ev.e === 'damage' || ev.e === 'heal' || ev.e === 'mana' || ev.e === 'evade' || ev.e === 'levelup' || ev.e === 'respawn' || ev.e === 'death') return at(ev.target);
    if (ev.e === 'swing') return at(ev.source); if (ev.e === 'aggro') return at(ev.enemy); return null;
  }
  private broadcast() {
    const events = this.pending.map((o) => ({ ...o, at: o.to ? null : this.place(o.ev) })); this.pending = []; if (!this.members.size) return;
    const snap = this.sim.snapshot(), r = (n: number) => Math.round(n * 100) / 100;
    for (const e of snap.enemies) { e.x = r(e.x); e.y = r(e.y); e.z = r(e.z); e.yaw = r(e.yaw); } for (const a of snap.allies) { a.x = r(a.x); a.y = r(a.y); a.z = r(a.z); a.yaw = r(a.yaw); } for (const p of snap.players) { p.x = r(p.x); p.y = r(p.y); p.z = r(p.z); p.yaw = r(p.yaw); }
    for (const [id, m] of this.members) {
      const p = this.sim.players.get(id)!, near = (o: { x: number; z: number }) => dist2(o.x, o.z, p.x, p.z) < VIEW; m.selfAge += TICK * SEND_EVERY; const self = p.dirty || m.selfAge > 1;
      if (self) { m.selfAge = 0; p.dirty = false; }
      m.send({ snap: { t: snap.t, players: snap.players.filter(near), enemies: snap.enemies.filter(near), allies: snap.allies.filter(near) }, self: self ? this.sim.self(id)! : undefined, events: events.filter((e) => (e.to ? e.to === id : !e.at || near(e.at))).map((e) => e.ev) });
    }
  }
}
