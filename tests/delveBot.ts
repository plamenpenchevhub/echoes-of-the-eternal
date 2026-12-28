import {
  CLASS_ABILITIES, CLASSES, createCharacter, dist2, doorPlaces, gearScore, GameSim, heightAt, insideShape, ITEMS, knows, lineBlocked, resolveCircle, SLOTS, STAIR, standable, talentsFor, TALENT_TIERS, follow, flowTo,
  type BlessingId, type ClassId, type SimEvent,
} from '../shared/src/index';

/** A decent player without tricks: looks for safe ground, walks round shields, stops the healer first and mixes its spells. */
export class Delver {
  sim: GameSim; events: SimEvent[] = []; seconds = 0; private last = ''; private react = 0; /** Keeps to one way round a pillar, or both would dance on either side of it. */ private plan = { x: 0, z: 0, until: 0 };
  /** `care` is the share of marked attacks it notices. */
  constructor(public cls: ClassId, seed: number, level: number, private care = 0.6) {
    this.sim = new GameSim(seed); const save = createCharacter('bot', 'Botwin', cls, { skin: 0, hair: 0, hairStyle: 0 }); save.level = level;
    save.spells = CLASS_ABILITIES[cls].filter((a) => a.unlock <= level).map((a) => a.id); for (const id of save.spells) save.ranks[id] = 1 + Math.floor((level - 1) / 3); for (const t of TALENT_TIERS) if (level >= t) save.talents[t] = talentsFor(cls, t)[0].id;
    // Wears what somebody of this level would have found, rather than the best there is.
    for (const slot of SLOTS) { const best = Object.values(ITEMS).filter((i) => i.slot === slot && (i.level ?? 1) <= level - 1 && i.rarity !== 'epic' && gearScore(i.id, cls) > 0).sort((a, b) => gearScore(b.id, cls) - gearScore(a.id, cls))[0]; if (best) save.equipment[slot] = best.id; }
    save.bag[20] = { id: 'health_potion', qty: 10 }; save.pos = { ...STAIR.out, y: heightAt(STAIR.out.x, STAIR.out.z), yaw: 0 }; this.sim.addPlayer(save); this.p.save.hp = this.p.stats.maxHp;
  }
  get p() { return this.sim.players.get('bot')!; }
  tick() { this.sim.step(1 / 30); this.seconds += 1 / 30; for (const o of this.sim.drain()) this.events.push(o.ev); }
  step(x: number, z: number) { const p = this.p, d = dist2(p.x, p.z, x, z), s = Math.min(d, 7 / 30); if (d < 0.05) return; const r = resolveCircle(p.x + ((x - p.x) / d) * s, p.y, p.z + ((z - p.z) / d) * s, 0.45); this.sim.handle('bot', { c: 'move', x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: Math.atan2(x - p.x, z - p.z), g: true }); }
  walk(x: number, z: number) { const p = this.p, w = follow(p.run!.room, flowTo(p.run!.room, x, z), p.x, p.z); if (w && dist2(p.x, p.z, x, z) > 1.5) this.step(w.x, w.z); else this.step(x, z); }
  goto(x: number, z: number, r: number) { for (let i = 0; i < 30 * 40 && !this.p.dead && dist2(this.p.x, this.p.z, x, z) > r; i++) { this.walk(x, z); this.tick(); } if (!this.p.dead && dist2(this.p.x, this.p.z, x, z) > r) throw new Error(`stuck in a ${this.p.run!.kind} room at ${this.p.x},${this.p.z} on the way to ${x},${z}`); }
  /** One moment of a fight. */
  fight() {
    const p = this.p, run = p.run!, t = this.sim.time, do_ = (c: Parameters<GameSim['handle']>[1]) => this.sim.handle('bot', c);
    const foes = [...this.sim.enemies.values()].filter((e) => e.group === 'delve:bot' && e.state !== 'dead'), melee = CLASSES[this.cls].attack === 'melee', near = (e: (typeof foes)[number]) => dist2(p.x, p.z, e.x, e.z);
    const e = foes.sort((a, b) => near(a) - (a.type === 'singer' ? 9 : 0) - (a.marked ? 12 : 0) - near(b) + (b.type === 'singer' ? 9 : 0) + (b.marked ? 12 : 0))[0];
    const threats = this.sim.hazards.filter((h) => h.visible && h.at - t < 1.15 && h.at > t && ((h.id * 7919) % 100) / 100 < this.care), hit = (x: number, z: number) => threats.some((h) => insideShape({ ...h, r: h.r + 0.4, arc: h.shape === 'line' ? h.arc + 0.3 : h.arc + 0.1, inner: h.inner ? h.inner - 0.4 : 0 }, x, z));
    if (hit(p.x, p.z)) {
      this.react += 1 / 30; let best: { x: number; z: number } | null = null, far = 99; for (let d = 1; d <= 9; d += 1) for (let a = 0; a < 16; a++) { const x = p.x + Math.sin((a / 16) * 6.283) * d, z = p.z + Math.cos((a / 16) * 6.283) * d; if (d < far && standable(run.room, x, z) && !hit(x, z) && !lineBlocked(p.x, p.y, p.z, x, p.y, z, 0.35)) { best = { x, z }; far = d; } }
      const soon = Math.min(...threats.filter((h) => insideShape(h, p.x, p.z)).map((h) => h.at - t)); if (soon < 0.25) do_({ c: 'dodge' }); if (best && this.react > 0.35) this.step(best.x, best.z); if (this.react > 0.35) return;
    } else this.react = 0;
    if (p.save.hp < p.stats.maxHp * 0.45) { const i = p.save.bag.findIndex((s) => s?.id === 'health_potion'); if (i >= 0) do_({ c: 'use', index: i }); }
    if (!e) return; const d = near(e), seen = !lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z), want = melee ? 2.2 : 13, body = this.sim.def(e).radius;
    const shut = (e.type === 'warden' || e.type === 'captain') && t >= e.openUntil && e.state !== 'stunned';
    if (shut && seen && d < 9) { const a = e.yaw + Math.PI, now = Math.atan2(p.x - e.x, p.z - e.z), turn = Math.atan2(Math.sin(a - now), Math.cos(a - now)), n = now + Math.sign(turn) * Math.min(Math.abs(turn), 0.8), r = Math.abs(turn) < 1.3 && melee ? want + body - 0.3 : Math.max(2, Math.min(d, 4)) + body; this.step(e.x + Math.sin(n) * r, e.z + Math.cos(n) * r); }
    else if (d - body > want || !seen) { if (t > this.plan.until || seen) this.plan = { x: e.x, z: e.z, until: t + 1.5 }; this.walk(this.plan.x, this.plan.z); } else if (!melee && d < 6) { const a = Math.atan2(p.x - e.x, p.z - e.z) + 0.7; this.step(p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2); }
    if (p.target !== e.id) do_({ c: 'target', id: e.id }); if (!p.autoAttack) do_({ c: 'attack', on: true }); if (p.casting || t < p.gcdUntil) return;
    const hurt = p.save.hp < p.stats.maxHp * 0.6; for (const a of [...CLASS_ABILITIES[this.cls]].reverse()) {
      if (!knows(p.save, a.id) || p.save.mp < a.mana || (p.cooldowns[a.id]?.t1 ?? 0) > t || ((a.id === 'healing_light' || a.id === 'crimson_feast') && !hurt) || (a.target === 'self' && a.id !== 'healing_light' && a.id !== 'winds_grace' && d > 6) || (e.type === 'listener' && e.heard?.id === a.id && this.last === a.id)) continue;
      do_({ c: 'ability', id: a.id, target: e.id }); this.last = a.id; break;
    }
  }
  /** Goes down and does not come back up until it falls, or until it has beaten `floors` bosses. */
  descend(floors: number, bargains = false) {
    this.sim.handle('bot', { c: 'delve', do: 'enter' }); const start = this.seconds, log: string[] = [];
    while (this.p.run && this.seconds - start < 3600) {
      if (this.p.dead) { log.push('fell after a fight'); break; }
      const run = this.p.run; if (run.fighting) { const t0 = this.seconds; let low = 1; while (this.p.run?.fighting && !this.p.dead && this.seconds - t0 < 300) { this.fight(); this.tick(); low = Math.min(low, this.p.save.hp / this.p.stats.maxHp); } if (this.p.dead) { log.push(`fell in ${run.kind} ${run.mode ?? ''} ${run.kind === 'boss' ? run.bosses[(run.floor - 1) % 4] : ''}`); break; } if (this.p.run?.fighting) throw new Error(`a ${run.kind} ${run.mode} fight never ended: ${JSON.stringify([...this.sim.enemies.values()].filter((e) => e.group && e.state !== 'dead').map((e) => [e.type, e.state, e.hp, e.x - this.p.x, e.z - this.p.z]))} at ${this.p.x},${this.p.z} seed ${run.seed} ${run.n}`); if (run.kind === 'boss') log.push(`${run.bosses[(run.floor - 1) % 4]} ${Math.round(this.seconds - t0)}s ${Math.round(low * 100)}%`); else log.push(`${run.kind[0]}${run.mode![0]}${Math.round(this.seconds - t0)}s${Math.round(low * 100)}`); continue; }
      if (run.altar) { this.goto(run.room.heart.x, run.room.heart.z, 2); this.sim.handle('bot', { c: 'interact', kind: 'altar', id: '' }); if (run.offers.length) { const o = run.offers[0], like: BlessingId[] = ['candle', 'edge', 'skin', 'thirst', 'echo', 'lanternward', 'habit', 'company', 'marrow']; this.sim.handle('bot', { c: 'delve', do: 'choose', pick: o.of === 'bargain' ? (bargains ? 0 : null) : Math.max(0, o.ids.findIndex((id) => like.includes(id))) }); } this.tick(); continue; }
      const low = this.p.save.hp < this.p.stats.maxHp * 0.5, prefer = (k: { kind: string; reward: string | null }) => (k.kind === 'out' ? (run.floor >= floors ? 9 : -9) : k.kind === 'rest' ? (low ? 8 : 3) : k.kind === 'elite' ? 0 : k.kind === 'shrine' ? (bargains ? 7 : -1) : k.reward === 'blessing' ? 6 : k.reward === 'supplies' ? 4 : 2);
      const i = run.doors.map((v, n) => ({ n, s: prefer(v) })).sort((a, b) => b.s - a.s)[0].n, at = doorPlaces(run.room, run.doors.length)[i]; this.goto(at.x + Math.sin(at.yaw), at.z + Math.cos(at.yaw), 2); this.sim.handle('bot', { c: 'interact', kind: 'door', id: String(i) }); this.tick();
    }
    const cleared = this.p.run?.cleared ?? this.p.save.delve.best; if (this.p.dead) { this.sim.handle('bot', { c: 'respawn' }); this.tick(); } return { cleared, seconds: Math.round(this.seconds - start), log };
  }
}
