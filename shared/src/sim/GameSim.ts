import { ABILITIES, MAX_RANK } from '../data/abilities';
import { BOSS_CLASS_LOOT, CHESTS, CRATES, ENEMIES, enemyScale, RESPAWNS, SPAWNS, type EnemyType } from '../data/enemies';
import { NPC_BY_ID } from '../data/npcs';
import { LEVEL_CAP, xpToNext } from '../data/progression';
import { clamp, dist2, makeRng, type Rng } from '../math';
import { lineBlocked } from '../world/collision';
import { ALTAR } from '../world/layout';
import { heightAt, insideCrypt, WORLD_BOUND } from '../world/terrain';
import { computeStats } from './character';
import { noteStrike, stepCombat, useAbility } from './combat';
import { EnemyAI } from './EnemyAI';
import * as inv from './inventory';
import { accept, advance, turnIn } from './quests';
import type { Arrow, Bolt, CharacterSave, Command, Enemy, Hazard, LootBag, Outgoing, Player, SelfState, SimEvent, Snapshot } from './types';

export const RUN_SPEED = 7.4;
export const DODGE = { distance: 6.2, time: 0.42, cooldown: 1.4, immune: 0.5 };
const MAX_ALLOWANCE = 9;
export const INTERACT_RANGE = 4.2;

/**
 * The whole game, without any rendering. It is the single authority on health, damage, loot,
 * quests and experience. In local play it runs inside the browser; online it runs on the server.
 * Clients can only send Commands and read Snapshots, SelfStates and events.
 */
export class GameSim {
  time = 0;
  players = new Map<string, Player>();
  enemies = new Map<number, Enemy>();
  hazards: Hazard[] = [];
  bolts: Bolt[] = [];
  arrows: Arrow[] = [];
  readonly ai: EnemyAI;
  readonly rng: Rng;
  private outbox: Outgoing[] = [];
  private nextEnemy = 1;

  constructor(seed = Date.now() & 0xffffff) {
    this.rng = makeRng(seed);
    this.ai = new EnemyAI(this);
    for (const s of SPAWNS) this.spawn(s.type, s.x, s.z, s.level, s.patrol);
  }

  def(e: Enemy) { return ENEMIES[e.type]; }
  emit(ev: SimEvent, to?: string) { this.outbox.push({ ev, to }); }
  notice(p: Player, text: string, good = false) { this.emit({ e: 'notice', text, good }, p.save.id); }
  drain(): Outgoing[] { const o = this.outbox; this.outbox = []; return o; }

  step(dt: number) {
    this.time += dt;
    for (const p of this.players.values()) {
      p.save.playedSeconds += dt;
      p.allowance = Math.min(MAX_ALLOWANCE, p.allowance + RUN_SPEED * 1.2 * dt);
    }
    stepCombat(this, dt);
    this.ai.step(dt);
  }

  /* ---------- Enemies ---------- */
  private spawn(type: EnemyType, x: number, z: number, level: number, patrol: number): Enemy {
    const k = enemyScale(type, level), hp = Math.round(ENEMIES[type].hp * k);
    const e: Enemy = {
      id: this.nextEnemy++, type, level, homeX: x, homeZ: z, patrol, x, y: heightAt(x, z), z, yaw: type === 'dummy' || type === 'guardian' ? 0 : this.rng() * 6.28, hp, maxHp: hp, damage: ENEMIES[type].damage * k,
      state: 'idle', target: null, threat: new Map(), tagged: new Set(), nextAttack: 0, stateUntil: this.time + this.rng() * 4, stunUntil: 0, slowUntil: 0, slow: 0,
      wx: x, wz: z, attackCount: 0, pending: null, diedAt: 0, losLostAt: 0, stuck: 0, side: 1, phase: 0, summoned: false,
    };
    this.enemies.set(e.id, e);
    return e;
  }
  private summons: number[] = [];
  summon(type: EnemyType, x: number, z: number, level: number, target: string | null) {
    const e = this.spawn(type, x, z, level, 3);
    this.summons.push(e.id);
    this.emit({ e: 'impact', x, z, r: 2, school: 'shadow' });
    if (target) this.ai.provoke(e, target);
  }
  dismissSummons() { for (const id of this.summons) this.enemies.delete(id); this.summons = []; }

  reviveEnemy(e: Enemy) {
    for (const p of this.players.values()) if (p.loot.delete(`corpse:${e.id}`)) p.dirty = true;
    if (this.summons.includes(e.id)) { this.enemies.delete(e.id); this.summons = this.summons.filter((i) => i !== e.id); return; }
    Object.assign(e, { x: e.homeX, z: e.homeZ, y: heightAt(e.homeX, e.homeZ), hp: e.maxHp, state: 'idle', target: null, stateUntil: this.time + 2, attackCount: 0, phase: 0, summoned: false, slowUntil: 0 });
    e.threat.clear(); e.tagged.clear();
  }

  killEnemy(e: Enemy) {
    this.ai.cancel(e);
    e.hp = 0; e.state = 'dead'; e.diedAt = this.time; e.target = null;
    const def = this.def(e);
    this.emit({ e: 'death', target: e.id, name: def.name });
    if (e.type === 'guardian') { this.emit({ e: 'boss', text: 'At last... the watch... is yours.' }); for (const id of [...this.summons]) { const s = this.enemies.get(id); if (s && s.state !== 'dead') this.killEnemy(s); } }
    for (const id of e.tagged) {
      const p = this.players.get(id);
      if (!p || dist2(p.x, p.z, e.x, e.z) > 70) continue;
      const gap = p.save.level - e.level;
      this.grantXp(p, Math.round(def.xp * (1 + (e.level - 1) * 0.18) * clamp(1 - (gap - 2) * 0.18, 0.15, 1)));
      const loot: LootBag = { source: `corpse:${e.id}`, title: def.name, gold: Math.round(def.gold[0] + this.rng() * (def.gold[1] - def.gold[0])), items: [] };
      for (const l of def.loot) if (this.rng() < l.chance) loot.items.push({ id: l.id, qty: (l.min ?? 1) + Math.floor(this.rng() * ((l.max ?? 1) - (l.min ?? 1) + 1)) });
      if (e.type === 'guardian') for (const l of BOSS_CLASS_LOOT[p.save.cls]) if (this.rng() < l.chance) loot.items.unshift({ id: l.id, qty: 1 });
      if (loot.gold || loot.items.length) p.loot.set(loot.source, loot);
      advance(this, p, (o) => o.type === 'kill' && o.enemy === e.type);
      p.dirty = true;
    }
  }

  /* ---------- Players ---------- */
  addPlayer(save: CharacterSave): Player {
    const p: Player = {
      save, stats: computeStats(save), dirty: true, x: save.pos.x, y: save.pos.y, z: save.pos.z, yaw: save.pos.yaw, g: true, allowance: MAX_ALLOWANCE, dead: false, diedAt: 0,
      target: null, autoAttack: false, nextSwing: 0, cooldowns: {}, gcdUntil: 0, casting: null, dodgeUntil: 0, combatUntil: 0, divineUntil: 0, absorb: 0, absorbUntil: 0, ground: null, loot: new Map(), chatTimes: [],
    };
    if (save.hp <= 0) { const r = this.nearestShrine(p); p.x = r.x; p.z = r.z; p.y = heightAt(r.x, r.z); save.hp = Math.round(p.stats.maxHp * 0.6); }
    this.players.set(save.id, p);
    return p;
  }
  removePlayer(id: string): CharacterSave | null {
    const save = this.exportSave(id);
    this.players.delete(id);
    for (const e of this.enemies.values()) { e.threat.delete(id); e.tagged.delete(id); if (e.target === id) e.target = null; }
    return save;
  }
  exportSave(id: string): CharacterSave | null {
    const p = this.players.get(id);
    if (!p) return null;
    p.save.pos = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    p.save.updatedAt = Date.now();
    return structuredClone(p.save);
  }

  heal(p: Player, amount: number) {
    const n = Math.min(amount, p.stats.maxHp - p.save.hp);
    p.save.hp += n; p.dirty = true;
    this.emit({ e: 'heal', target: p.save.id, amount: Math.round(n) });
  }
  killPlayer(p: Player) {
    Object.assign(p, { dead: true, diedAt: this.time, casting: null, autoAttack: false, target: null, ground: null, absorb: 0, divineUntil: 0, dirty: true });
    this.emit({ e: 'death', target: p.save.id, name: p.save.name });
  }
  private nearestShrine(p: Player) {
    return insideCrypt(p.x, p.y, p.z) ? RESPAWNS[1] : [...RESPAWNS].sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z))[0];
  }
  private respawn(p: Player) {
    if (!p.dead) return;
    const r = this.nearestShrine(p);
    p.dead = false; p.save.hp = Math.round(p.stats.maxHp * 0.6); p.save.mp = Math.round(p.stats.maxMp * 0.6); p.dirty = true; p.combatUntil = 0;
    this.teleport(p, r.x, r.z);
    this.emit({ e: 'respawn', target: p.save.id });
    this.notice(p, `You wake beside ${r.name === 'Hollowmere' ? "Hollowmere's shrine" : r.name}.`);
  }
  teleport(p: Player, x: number, z: number) {
    p.x = x; p.z = z; p.y = heightAt(x, z); p.allowance = MAX_ALLOWANCE;
    this.emit({ e: 'teleport', x, y: p.y, z }, p.save.id);
  }

  grantXp(p: Player, amount: number) {
    if (p.save.level >= LEVEL_CAP || amount <= 0) return;
    p.save.xp += amount; p.dirty = true;
    this.emit({ e: 'xp', amount }, p.save.id);
    while (p.save.level < LEVEL_CAP && p.save.xp >= xpToNext(p.save.level)) {
      p.save.xp -= xpToNext(p.save.level);
      p.save.level++; p.save.skillPoints++;
      inv.refreshStats(p);
      if (!p.dead) { p.save.hp = p.stats.maxHp; p.save.mp = p.stats.maxMp; }
      this.emit({ e: 'levelup', target: p.save.id, level: p.save.level });
    }
    if (p.save.level >= LEVEL_CAP) p.save.xp = 0;
  }

  nearNpc(p: Player, id: string) { const n = NPC_BY_ID[id]; return !!n && !p.dead && dist2(p.x, p.z, n.x, n.z) < INTERACT_RANGE + 3; }

  /* ---------- Commands ---------- */
  handle(id: string, cmd: Command) {
    const p = this.players.get(id);
    if (!p || !cmd || typeof cmd !== 'object') return;
    if (p.dead && cmd.c !== 'respawn' && cmd.c !== 'chat') return;
    switch (cmd.c) {
      case 'move': return this.move(p, cmd);
      case 'jump': return advance(this, p, (o) => o.type === 'jump');
      case 'dodge':
        if ((p.cooldowns.dodge?.t1 ?? 0) > this.time) return;
        p.cooldowns.dodge = { t0: this.time, t1: this.time + DODGE.cooldown };
        p.dodgeUntil = this.time + DODGE.immune; p.allowance += DODGE.distance; p.dirty = true;
        return advance(this, p, (o) => o.type === 'dodge');
      case 'target': p.target = typeof cmd.id === 'number' && this.enemies.has(cmd.id) ? cmd.id : null; if (p.target === null) p.autoAttack = false; p.dirty = true; return;
      case 'attack': p.autoAttack = !!cmd.on && p.target !== null; p.dirty = true; return;
      case 'ability': {
        if (!Object.hasOwn(ABILITIES, cmd.id)) return;
        const before = p.cooldowns[cmd.id]?.t0, casting = p.casting;
        useAbility(this, p, cmd.id, typeof cmd.target === 'number' ? cmd.target : null);
        const used = p.cooldowns[cmd.id]?.t0 !== before || (p.casting && p.casting !== casting);
        if (used && cmd.target !== null && this.enemies.get(cmd.target)?.type === 'dummy') noteStrike(this, p);
        return;
      }
      case 'interact': return this.interact(p, cmd.kind, String(cmd.id));
      case 'loot': return this.takeLoot(p, cmd.source, cmd.index);
      case 'accept': return accept(this, p, cmd.quest);
      case 'turnin': return turnIn(this, p, cmd.quest);
      case 'equip': return inv.equip(this, p, cmd.index);
      case 'unequip': return inv.unequip(this, p, cmd.slot);
      case 'moveItem': return inv.moveItem(p, cmd.from, cmd.to);
      case 'use': return inv.useItem(this, p, cmd.index);
      case 'discard': return inv.discard(this, p, cmd.index);
      case 'buy': return inv.buy(this, p, cmd.npc, cmd.item);
      case 'sell': return inv.sell(this, p, cmd.npc, cmd.index);
      case 'rank': {
        const a = Object.hasOwn(ABILITIES, cmd.ability) ? ABILITIES[cmd.ability] : null, r = p.save.ranks[cmd.ability] ?? 1;
        if (!a || a.cls !== p.save.cls || p.save.level < a.unlock || r >= MAX_RANK || p.save.skillPoints < 1) return;
        p.save.ranks[cmd.ability] = r + 1; p.save.skillPoints--; p.dirty = true;
        return this.notice(p, `${a.name} is now rank ${r + 1}.`, true);
      }
      case 'respawn': return this.respawn(p);
      case 'chat': {
        const text = String(cmd.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
        p.chatTimes = p.chatTimes.filter((t) => t > this.time - 10);
        if (!text) return;
        if (p.chatTimes.length >= 6) return this.notice(p, 'You are sending messages too quickly.');
        p.chatTimes.push(this.time);
        return this.emit({ e: 'chat', from: p.save.name, text });
      }
    }
  }

  /** Clients report where they walked. The sim accepts it only at a believable speed and not through walls. */
  private move(p: Player, m: Extract<Command, { c: 'move' }>) {
    if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite)) return;
    const d = dist2(m.x, m.z, p.x, p.z), ground = heightAt(m.x, m.z);
    const bad = d > p.allowance + 0.5 || Math.abs(m.x) > WORLD_BOUND + 1 || Math.abs(m.z) > WORLD_BOUND + 1 || m.y < ground - 2 || m.y > ground + 34 || (d > 0.05 && lineBlocked(p.x, p.y, p.z, m.x, m.y, m.z, 0.35));
    if (bad) return this.emit({ e: 'teleport', x: p.x, y: p.y, z: p.z }, p.save.id);
    p.allowance -= d;
    p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.yaw; p.g = !!m.g;
    if (d > 0) advance(this, p, (o) => o.type === 'move', d);
    if (insideCrypt(p.x, p.y, p.z) && p.z < -116) advance(this, p, (o) => o.type === 'enter');
  }

  private interact(p: Player, kind: string, id: string) {
    const close = (x: number, z: number, r = INTERACT_RANGE) => dist2(p.x, p.z, x, z) <= r + 0.8 || (this.notice(p, 'Too far away.'), false);
    if (kind === 'npc') {
      const n = NPC_BY_ID[id];
      if (!n || !close(n.x, n.z)) return;
      // Talking only counts once the lessons before it are finished.
      const q1 = p.save.quests.q1;
      const lessons = !q1 || q1.status !== 'active' || q1.progress.slice(0, 4).every((v, i) => v >= [20, 1, 1, 2][i]);
      advance(this, p, (o) => o.type === 'talk' && o.npc === id && lessons);
      this.emit({ e: 'dialogue', npc: id }, p.save.id);
    } else if (kind === 'corpse') {
      const e = this.enemies.get(Number(id)), loot = p.loot.get(`corpse:${id}`);
      if (e && loot && close(e.x, e.z)) this.emit({ e: 'lootOpen', loot }, p.save.id);
    } else if (kind === 'chest') {
      const c = CHESTS.find((v) => v.id === id);
      if (!c || !close(c.x, c.z)) return;
      const left = p.save.chests[id];
      if (left && !left.length) return this.notice(p, 'The chest is empty.');
      const loot: LootBag = { source: `chest:${id}`, title: c.name, gold: left ? 0 : c.gold, items: left ?? c.items[p.save.cls].map(([item, qty]) => ({ id: item, qty })) };
      p.save.chests[id] = loot.items; p.loot.set(loot.source, loot); p.dirty = true;
      this.emit({ e: 'lootOpen', loot }, p.save.id);
    } else if (kind === 'crate') {
      const i = Number(id), c = CRATES[i];
      if (!c || !close(c.x, c.z) || p.save.crates.includes(i)) return;
      if (p.save.quests.q3?.status !== 'active') return this.notice(p, 'Stolen village stores. Dobrava might want these back.');
      p.save.crates.push(i); p.dirty = true;
      advance(this, p, (o) => o.type === 'crate');
    } else if (kind === 'artifact') {
      if (!close(ALTAR.x, ALTAR.z)) return;
      const q = p.save.quests.q5;
      if (q?.status !== 'active' || q.progress[2] >= 1) return;
      if (q.progress[1] < 1) return this.notice(p, 'The Heart will not move while its Guardian stands.');
      if (inv.addItem(p, 'eternal_heart', 1) > 0) return this.notice(p, 'Your bag is full.');
      this.emit({ e: 'item', id: 'eternal_heart', qty: 1 }, p.save.id);
      advance(this, p, (o) => o.type === 'artifact');
    }
  }

  private takeLoot(p: Player, source: string, index: number | 'all') {
    const loot = p.loot.get(source);
    if (!loot) return;
    if (loot.gold) { p.save.gold += loot.gold; this.emit({ e: 'gold', amount: loot.gold }, p.save.id); loot.gold = 0; }
    const take = (i: number) => {
      const s = loot.items[i];
      if (!s) return;
      const left = inv.addItem(p, s.id, s.qty), got = s.qty - left;
      if (got) this.emit({ e: 'item', id: s.id, qty: got }, p.save.id);
      if (left) { s.qty = left; this.notice(p, 'Your bag is full.'); } else loot.items.splice(i, 1);
    };
    if (index === 'all') for (let i = loot.items.length - 1; i >= 0; i--) take(i); else take(index);
    if (!loot.items.length) p.loot.delete(source);
    p.dirty = true;
    this.emit({ e: 'lootUpdate', loot }, p.save.id);
  }

  /* ---------- Views ---------- */
  snapshot(): Snapshot {
    return {
      t: this.time,
      players: [...this.players.values()].map((p) => ({
        id: p.save.id, name: p.save.name, cls: p.save.cls, appearance: p.save.appearance, equipment: p.save.equipment, x: p.x, y: p.y, z: p.z, yaw: p.yaw, g: p.g, level: p.save.level,
        hp: Math.ceil(p.save.hp), maxHp: p.stats.maxHp, mp: Math.floor(p.save.mp), maxMp: p.stats.maxMp, dead: p.dead,
        shield: this.time < p.divineUntil ? 'divine' : this.time < p.absorbUntil && p.absorb > 0 ? 'arcane' : 'none', cast: p.casting ? { id: p.casting.id, t0: p.casting.t0, t1: p.casting.t1 } : null,
      })),
      enemies: [...this.enemies.values()].map((e) => ({ id: e.id, type: e.type, level: e.level, x: e.x, y: e.y, z: e.z, yaw: e.yaw, hp: Math.max(0, Math.ceil(e.hp)), maxHp: e.maxHp, state: e.state, slowed: this.time < e.slowUntil, target: e.target, enraged: e.phase === 3 })),
    };
  }
  self(id: string): SelfState | null {
    const p = this.players.get(id);
    if (!p) return null;
    const effects: SelfState['effects'] = [];
    if (this.time < p.divineUntil) effects.push({ id: 'divine_shield', until: p.divineUntil, amount: 0 });
    if (this.time < p.absorbUntil && p.absorb > 0) effects.push({ id: 'arcane_shield', until: p.absorbUntil, amount: Math.round(p.absorb) });
    if (p.ground) effects.push({ id: 'consecration', until: p.ground.until, amount: 0 });
    return { save: structuredClone(p.save), stats: p.stats, xpNext: xpToNext(p.save.level), cooldowns: { ...p.cooldowns }, effects, inCombat: this.time < p.combatUntil, autoAttack: p.autoAttack, lootable: [...p.loot.keys()].filter((k) => k.startsWith('corpse:')).map((k) => Number(k.slice(7))) };
  }
}
