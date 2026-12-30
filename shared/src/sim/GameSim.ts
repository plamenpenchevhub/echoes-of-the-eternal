import { ABILITIES, MAX_RANK, type AbilityId, type School } from '../data/abilities';
import { BOSS_CLASS_LOOT, CHAMPIONS, CHESTS, CRATES, delveScale, ENEMIES, enemyName, enemyScale, toughness, RESPAWNS, SEAL, SPAWNS, WARD_FOE_LEVEL, WARDS, type ChampionId, type EnemyType } from '../data/enemies';
import { NPC_BY_ID } from '../data/npcs';
import { HUMAN_XP, LEVEL_CAP, NEPHILIM_HEAL, xpToNext } from '../data/progression';
import { TALENTS } from '../data/talents';
import { homeStone, LOCALS, type HomeSpawn } from '../data/homes';
import { FAR } from '../data/lands';
import { homeOf, isFar } from '../world/homeland';
import { lordLast } from './lords';
import { carries, caught, Homes } from './homes';
import { clamp, dist2, isNight, makeRng, type Rng } from '../math';
import { lineBlocked } from '../world/collision';
import { ALTAR } from '../world/layout';
import { heightAt, inDelve, insideCrypt, offMap } from '../world/terrain';
import { computeStats } from './character';
import { hasTalent, noteStrike, spared, spreadDots, stepCombat } from './combat';
import { useAbility, EARLY } from './casting';
import { dropDeep, moved, newDeep, omens, stepDeep } from './deep';
import { PAGE_RANKS } from '../data/spellbook';
import { SPOTS, type SpotId } from '../data/spots';
import { boons, clearTimers, dark, dodgeCooldown, dodgeStarted, felled, earnFavour, findRune, on, pathCommand, practise, shield, speedOf } from './path';
import { devotion, fate, knows, mastered, rankOf } from './pathSave';
import { usePower } from './powers';
import { CURSE_LEVEL, CURSES, type CurseId } from '../data/curses';
import { OATH_STONES } from '../data/gods';
import { STAIR } from '../data/delve';
import { delveCommand, delveFelled, delveInteract, end as endRun, hunted, mayStand, runView, settle, stepRun, sworn } from './delve';
import { LAST_WORDS, shielded } from './delveFoes';
import { callDuel, duelOver } from './duels';
import { barred, dropFinds, findCommand, healTo, newFindState, openHidden, Visitors } from './finds';
import { moodOf, newFoe } from './foes';
import { EnemyAI } from './EnemyAI';
import * as inv from './inventory';
import { discover, seeMemory, touchStone, travel } from './explore';
import { SPOT_QUEST } from '../data/quests';
import { accept, advance, turnIn } from './quests';
import type { Ally, Arrow, Blast, Bolt, Dot, CharacterSave, Command, Enemy, Hazard, LootBag, Outgoing, Player, SelfState, SimEvent, Snapshot } from './types';

export const RUN_SPEED = 7.4;
export const DODGE = { distance: 6.2, time: 0.42, cooldown: 1.4, immune: 0.5 };
const MAX_ALLOWANCE = 9;
export const INTERACT_RANGE = 4.2;
const AILMENT: Partial<Record<School, 'bleed' | 'poison' | 'burn'>> = { blood: 'bleed', nature: 'poison', fire: 'burn' };
/** Timers of abilities that are shown with the time they have left. */
const LASTING: [string, AbilityId][] = [['pact', 'blood_pact'], ['embrace', 'natures_embrace'], ['hunt', 'wild_hunt'], ['wrath', 'wrath_of_the_ancients']];
/** How far a player can step back from a body or chest and still take from it. */
export const LOOT_RANGE = 7;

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
  /** Eruptions that players have set off. */
  blasts: Blast[] = [];
  allies: Ally[] = [];
  nextAlly = 1;
  readonly ai: EnemyAI;
  private visitors = new Visitors(this);
  private homes = new Homes(this);
  readonly rng: Rng;
  private outbox: Outgoing[] = [];
  private nextEnemy = 1;

  constructor(seed = Date.now() & 0xffffff) {
    this.rng = makeRng(seed);
    this.ai = new EnemyAI(this);
    for (const s of SPAWNS) this.spawn(s.type, s.x, s.z, s.level, s.patrol, s.champion);
  }

  def(e: Enemy) { return ENEMIES[e.type]; }
  emit(ev: SimEvent, to?: string) { this.outbox.push({ ev, to }); }
  notice(p: Player, text: string, good = false) { this.emit({ e: 'notice', text, good }, p.save.id); }
  drain(): Outgoing[] { const o = this.outbox; this.outbox = []; return o; }

  step(dt: number) {
    this.time += dt;
    for (const p of this.players.values()) {
      p.save.playedSeconds += dt;
      p.allowance = Math.min(MAX_ALLOWANCE, p.allowance + RUN_SPEED * speedOf(this, p) * 1.2 * dt);
      if (p.ward) this.stepWard(p);
    }
    stepCombat(this, dt); for (const p of this.players.values()) if (!p.dead) stepDeep(this, p);
    this.ai.step(dt); for (const p of this.players.values()) if (p.run) stepRun(this, p);
    this.visitors.step(); this.homes.step();
  }

  /* ---------- Enemies ---------- */
  private spawn(type: EnemyType, x: number, z: number, level: number, patrol: number, champion?: ChampionId, group?: string): Enemy {
    const c = champion && CHAMPIONS[champion], w = c || /^(delve|boss|visit):/.test(group ?? '') ? undefined : toughness(type, level), k = group?.startsWith('delve:') ? delveScale(type, level) : { hp: enemyScale(type, level) * (w?.hp ?? 1), damage: enemyScale(type, level) * (w?.damage ?? 1) }, hp = Math.round(ENEMIES[type].hp * k.hp * (c?.hp ?? 1));
    const e: Enemy = {
      id: this.nextEnemy++, type, level, homeX: x, homeZ: z, patrol, x, y: heightAt(x, z), z, yaw: type === 'dummy' || type === 'guardian' || type === 'librarian' || type === 'carrow' ? 0 : this.rng() * 6.28, hp, maxHp: hp, damage: ENEMIES[type].damage * k.damage * (c?.damage ?? 1), champion, group, rootUntil: 0, dots: [], hexUntil: 0, hexBy: '', weakUntil: 0, signs: [], haste: 1, openUntil: 0, heard: null, song: null, leap: null, foe: newFoe(),
      state: 'idle', target: null, threat: new Map(), tagged: new Set(), nextAttack: 0, stateUntil: this.time + this.rng() * 4, stunUntil: 0, slowUntil: 0, slow: 0,
      wx: x, wz: z, attackCount: 0, pending: null, diedAt: 0, losLostAt: 0, stuck: 0, side: 1, phase: 0, summoned: 0,
    };
    this.enemies.set(e.id, e);
    return e;
  }
  /** Calls an enemy that belongs to a fight. The whole group leaves when the fight is over. */
  summon(type: EnemyType, x: number, z: number, level: number, target: string | null, group: string) {
    const e = this.spawn(type, x, z, level, 3, undefined, group);
    this.emit({ e: 'impact', x, z, r: 2, school: 'shadow' });
    if (target) this.ai.provoke(e, target);
    return e;
  }
  /** One of those who live in a homeland. */
  settle(s: HomeSpawn) {
    const d = s.local && LOCALS[s.local], e = this.spawn(s.type, s.x, s.z, s.level, s.patrol, undefined, d?.says ? 'boss:home' : undefined); if (!d) return e;
    e.local = s.local; e.hp = e.maxHp = Math.round(e.maxHp * d.hp); e.damage *= d.damage; return e;
  }
  /** A rare visitor. It leaves for good when it falls or loses interest. */
  visit(type: EnemyType, x: number, z: number, level: number, who: ChampionId) { return this.spawn(type, x, z, level, 6, who, `visit:${who}`); }
  dismiss(group: string) { for (const e of [...this.enemies.values()]) if (e.group === group && e.state !== 'dead') { this.ai.cancel(e); this.enemies.delete(e.id); } }

  reviveEnemy(e: Enemy) {
    for (const p of this.players.values()) { p.searched.delete(e.id); if (p.loot.delete(`corpse:${e.id}`)) p.dirty = true; }
    if (e.group && !e.local) { this.enemies.delete(e.id); return; }
    Object.assign(e, { x: e.homeX, z: e.homeZ, y: heightAt(e.homeX, e.homeZ), hp: e.maxHp, state: 'idle', target: null, stateUntil: this.time + 2, attackCount: 0, phase: 0, summoned: 0, slowUntil: 0, rootUntil: 0, dots: [], hexUntil: 0, weakUntil: 0, signs: [], foe: newFoe() });
    e.threat.clear(); e.tagged.clear();
  }

  /** Leaves damage on an enemy, once a second. Using the same source again renews it. */
  afflict(p: Player, e: Enemy, key: string, school: School, total: number, seconds: number, more: Pick<Dot, 'leech' | 'spread'> = {}) {
    if (e.state === 'dead' || e.state === 'return') return;
    e.dots = e.dots.filter((d) => d.owner !== p.save.id || d.key !== key);
    e.dots.push({ key, owner: p.save.id, school, amount: total / seconds, left: seconds, next: this.time + 1, ...more });
  }

  /** `critBy` is the player whose critical hit ended it, if one did. */
  killEnemy(e: Enemy, critBy: string | null = null) {
    // One death can bring on others, and nothing dies (or pays) twice.
    if (e.state === 'dead') return;
    this.ai.cancel(e); spreadDots(this, e);
    e.hp = 0; e.state = 'dead'; e.diedAt = this.time; e.target = null; e.dots = [];
    const def = this.def(e), champ = e.champion && CHAMPIONS[e.champion], gold = champ?.gold ?? def.gold, title = enemyName(e);
    this.emit({ e: 'death', target: e.id, name: title });
    if (def.boss) { this.emit({ e: 'boss', name: def.name, text: lordLast(e) ?? LAST_WORDS[e.type] ?? (e.type === 'king' ? 'So light... it was always... so light...' : 'At last... the watch... is yours.'), x: e.x, z: e.z }); for (const s of [...this.enemies.values()]) if (s.group === `boss:${e.id}` && s.state !== 'dead') this.killEnemy(s); }
    duelOver(this, e);
    if (e.group?.startsWith('ward:')) { const ward = this.players.get(e.group.slice(5))?.ward; if (ward) ward.foes = ward.foes.filter((id) => id !== e.id); }
    const runner = hunted(this, e); if (runner) delveFelled(this, runner, e);
    for (const id of e.tagged) {
      const p = this.players.get(id);
      if (!p || dist2(p.x, p.z, e.x, e.z) > 70) continue;
      const gap = p.save.level - e.level;
      this.grantXp(p, Math.round(def.xp * (e.local ? LOCALS[e.local].xp : champ?.xp ?? 1) * (1 + (e.level - 1) * 0.18) * clamp(1 - (gap - 2) * 0.18, 0.15, 1) * (e.prime ? 3 : 1) * (sworn(p, 'crowded') ? 1.75 : 1)));
      const loot: LootBag = { source: `corpse:${e.id}`, title, gold: Math.round((gold[0] + this.rng() * (gold[1] - gold[0])) * (devotion(p.save, 'veles') ? 1.5 : 1) * (fate(p.save, 'varrik', 'mercy') ? 1.25 : 1)), items: [] };
      for (const l of [...(champ?.loot ?? []), ...def.loot]) if (this.rng() < l.chance && carries(e, l.id)) loot.items.push({ id: l.id, qty: (l.min ?? 1) + Math.floor(this.rng() * ((l.max ?? 1) - (l.min ?? 1) + 1)) });
      for (const l of BOSS_CLASS_LOOT[e.type]?.[p.save.cls] ?? []) if (this.rng() < l.chance) loot.items.unshift({ id: l.id, qty: 1 });
      // What the Deep gives goes into the haul instead.
      if (!runner && (loot.gold || loot.items.length)) p.loot.set(loot.source, loot);
      advance(this, p, (o) => o.type === 'kill' && (o.local || e.local ? o.local === e.local : o.enemy === e.type));
      if (e.champion) advance(this, p, (o) => o.type === 'champion' && o.champion === e.champion);
      if (hasTalent(p, 'battle_hunger') && !p.dead) { this.heal(p, p.stats.maxHp * 0.1); p.save.mp = Math.min(p.stats.maxMp, p.save.mp + p.stats.maxMp * 0.1); }
      felled(this, p, e, critBy === id);
    }
  }

  /* ---------- Players ---------- */
  addPlayer(save: CharacterSave): Player {
    // The ground may have changed shape since the character was saved.
    save.pos.y = Math.max(save.pos.y, heightAt(save.pos.x, save.pos.z));
    const p: Player = {
      save, stats: computeStats(save), dirty: true, x: save.pos.x, y: save.pos.y, z: save.pos.z, yaw: save.pos.yaw, g: true, allowance: MAX_ALLOWANCE, dead: false, diedAt: 0,
      target: null, autoAttack: false, nextSwing: 0, cooldowns: {}, gcdUntil: 0, casting: null, dodgeUntil: 0, combatUntil: 0, divineUntil: 0, absorb: 0, absorbUntil: 0, graceUntil: 0, howlUntil: 0, undyingAt: 0, grounds: [], traps: [], until: {}, stacks: {}, last: { id: null, school: null, turned: false }, casts: 0, searched: new Set(), ward: null, run: null, deep: newDeep(), finds: newFindState(), loot: new Map(), chatTimes: [],
    };
    if (save.hp <= 0) { const r = this.nearestShrine(p); p.x = r.x; p.z = r.z; p.y = heightAt(r.x, r.z); save.hp = Math.round(p.stats.maxHp * 0.6); }
    this.players.set(save.id, p);
    return p;
  }
  /** Ends a player's fields and traps, and tells everyone who sees them. */
  endGrounds(p: Player) { for (const z of [...p.grounds, ...p.traps]) this.emit({ e: 'zoneEnd', id: z.zone }); p.grounds = []; p.traps = []; }
  removePlayer(id: string): CharacterSave | null {
    const save = this.exportSave(id);
    const leaver = this.players.get(id); if (leaver) dropDeep(this, leaver);
    if (leaver?.ward) this.dismiss(`ward:${id}`);
    if (leaver?.run) endRun(this, leaver, 'quit');
    if (leaver) this.endGrounds(leaver);
    this.players.delete(id); this.allies = this.allies.filter((a) => a.owner !== id);
    for (const e of this.enemies.values()) { e.threat.delete(id); e.tagged.delete(id); if (e.target === id) e.target = null; }
    return save;
  }
  exportSave(id: string): CharacterSave | null {
    const p = this.players.get(id);
    if (!p) return null;
    p.save.pos = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    p.save.updatedAt = Date.now();
    const out = structuredClone(p.save);
    // The gold of a chest that was opened but not emptied: the save remembers only the items left in it.
    for (const l of p.loot.values()) if (l.source.startsWith('chest:')) out.gold += l.gold;
    // Whoever leaves the game in the Deep has given up the run, and wakes at the top of the stair.
    if (p.run) { settle(out, p.run, 'quit'); out.pos = { x: STAIR.out.x, y: heightAt(STAIR.out.x, STAIR.out.z), z: STAIR.out.z, yaw: 0 }; out.hp = Math.max(out.hp, Math.round(p.stats.maxHp * 0.6)); }
    return out;
  }

  private healK(p: Player) { return 1 + rankOf(p.save, 'mending') * 0.02 + (fate(p.save, 'choirmaster', 'mercy') ? 0.1 : 0) + (fate(p.save, 'king', 'mercy') ? 0.25 : 0) + (p.save.race === 'nephilim' ? NEPHILIM_HEAL : 0); }
  /** `anyway` is for what keeps the dying alive, which nothing can forbid. */
  heal(p: Player, amount: number, anyway = false) {
    if (!anyway && barred(this, p)) return; amount *= this.healK(p); const n = Math.min(amount, healTo(this, p) - p.save.hp);
    p.save.hp += n; p.dirty = true; practise(this, p, 'mending', n);
    if (mastered(p.save, 'mending')) shield(this, p, amount * 0.25, 8);
    this.emit({ e: 'heal', target: p.save.id, amount: Math.round(n) });
  }
  /** Healing in drops: draining hits and slow recovery. It shows no number. */
  mend(p: Player, amount: number) {
    if (p.dead || barred(this, p)) return; const n = Math.min(amount * this.healK(p), healTo(this, p) - p.save.hp); if (n <= 0) return;
    p.save.hp += n; practise(this, p, 'mending', n);
  }
  /** The player's health has run out without a blow. */
  lethal(p: Player) { if (spared(this, p)) return; p.save.hp = 0; this.killPlayer(p); }
  killPlayer(p: Player) {
    this.endGrounds(p);
    Object.assign(p, { dead: true, diedAt: this.time, casting: null, autoAttack: false, target: null, absorb: 0, divineUntil: 0, graceUntil: 0, howlUntil: 0, dirty: true });
    dropDeep(this, p); dropFinds(p); clearTimers(p); this.allies = this.allies.filter((a) => a.owner !== p.save.id); this.blasts = this.blasts.filter((b) => b.owner !== p.save.id);
    this.emit({ e: 'death', target: p.save.id, name: p.save.name });
  }
  private nearestShrine(p: Player) {
    const home = homeOf(p.x); if (home) { const s = homeStone(home); return { x: s.x - 2.2, z: s.z + 1.6, name: isFar(home) ? FAR[home].places.hub[0] : 'the waystone of your people' }; }
    return insideCrypt(p.x, p.y, p.z) ? RESPAWNS[1] : [...RESPAWNS].sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z))[0];
  }
  private respawn(p: Player) {
    if (!p.dead) return; if (p.run) return endRun(this, p, 'fall');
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
    if (p.save.race === 'human') amount = Math.round(amount * HUMAN_XP);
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
    if (pathCommand(this, p, cmd)) return;
    switch (cmd.c) {
      case 'power': return usePower(this, p, cmd.slot, typeof cmd.target === 'number' ? cmd.target : null);
      case 'move': return this.move(p, cmd);
      case 'jump': return advance(this, p, (o) => o.type === 'jump');
      case 'dodge':
        if ((p.cooldowns.dodge?.t1 ?? 0) - EARLY > this.time) return;
        p.cooldowns.dodge = { t0: this.time, t1: this.time + DODGE.cooldown * (hasTalent(p, 'quick_feet') ? 0.5 : 1) * dodgeCooldown(this, p) };
        dodgeStarted(this, p);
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
        if (used) advance(this, p, (o) => o.type === 'cast' && o.ability === cmd.id);
        return;
      }
      case 'find': return findCommand(this, p, cmd);
      case 'delve': return delveCommand(this, p, cmd);
      case 'interact': return this.interact(p, cmd.kind, String(cmd.id));
      case 'travel': return travel(this, p, cmd.to);
      case 'loot': return this.takeLoot(p, cmd.source, cmd.index);
      case 'accept': return accept(this, p, cmd.quest);
      case 'turnin': return turnIn(this, p, cmd.quest, cmd.choice);
      case 'equip': return inv.equip(this, p, cmd.index);
      case 'unequip': return inv.unequip(this, p, cmd.slot);
      case 'moveItem': return inv.moveItem(p, cmd.from, cmd.to);
      case 'use': return inv.useItem(this, p, cmd.index);
      case 'discard': return inv.discard(this, p, cmd.index);
      case 'buy': return inv.buy(this, p, cmd.npc, cmd.item);
      case 'sell': return inv.sell(this, p, cmd.npc, cmd.index);
      case 'sellJunk': return inv.sellJunk(this, p, cmd.npc);
      case 'talent': {
        const t = Object.hasOwn(TALENTS, cmd.id) ? TALENTS[cmd.id] : null;
        if (!t || (t.cls && t.cls !== p.save.cls) || p.save.level < t.tier || p.save.talents[t.tier] === t.id) return;
        if (this.time < p.combatUntil) return this.notice(p, 'You cannot change talents while fighting.');
        p.save.talents[t.tier] = t.id;
        inv.refreshStats(p);
        return this.notice(p, `You have taken ${t.name}.`, true);
      }
      case 'rank': {
        const a = Object.hasOwn(ABILITIES, cmd.ability) ? ABILITIES[cmd.ability] : null, r = p.save.ranks[cmd.ability] ?? 1;
        if (!a || a.cls !== p.save.cls || !knows(p.save, a.id) || r >= MAX_RANK || p.save.skillPoints < 1) return;
        p.save.ranks[cmd.ability] = r + 1; p.save.skillPoints--; p.dirty = true;
        const page = (PAGE_RANKS as readonly number[]).indexOf(r + 1); if (page > 0) this.emit({ e: 'gain', kind: 'page', id: a.id, rank: page + 1 }, p.save.id);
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
    const bad = d > p.allowance + 0.5 || (inDelve(m.x) && !mayStand(p, m.x, m.z)) || offMap(m.x, m.z) || m.y < ground - 2 || m.y > ground + 34 || (d > 0.05 && lineBlocked(p.x, p.y, p.z, m.x, m.y, m.z, 0.35));
    if (bad) return this.emit({ e: 'teleport', x: p.x, y: p.y, z: p.z }, p.save.id);
    p.allowance -= d;
    p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.yaw; p.g = !!m.g;
    if (caught(this, p)) return;
    if (d > 0) { moved(this, p, d); advance(this, p, (o) => o.type === 'move', d); practise(this, p, 'swiftness', d); }
    if (insideCrypt(p.x, p.y, p.z) && p.z < -116) advance(this, p, (o) => o.type === 'enter');
    if (d > 0) discover(this, p);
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
      if (e && loot && close(e.x, e.z)) { if (!p.searched.has(e.id)) { p.searched.add(e.id); earnFavour(this, p, 'veles', 2); } this.emit({ e: 'lootOpen', loot }, p.save.id); }
    } else if (kind === 'stair' || kind === 'door' || kind === 'altar') { delveInteract(this, p, kind, id);
    } else if (kind === 'chest') {
      const c = CHESTS.find((v) => v.id === id);
      if (!c || !close(c.x, c.z)) return;
      const left = p.save.chests[id];
      if (left && !left.length) return this.notice(p, 'The chest is empty.');
      const loot: LootBag = { source: `chest:${id}`, title: c.name, gold: left ? p.loot.get(`chest:${id}`)?.gold ?? 0 : c.gold, items: left ?? c.items[p.save.cls].map(([item, qty]) => ({ id: item, qty })) };
      if (!left) { findRune(this, p); earnFavour(this, p, 'veles', 25); }
      p.save.chests[id] = loot.items; p.loot.set(loot.source, loot); p.dirty = true;
      this.emit({ e: 'lootOpen', loot }, p.save.id);
    } else if (kind === 'crate') {
      const i = Number(id), c = CRATES[i];
      if (!c || !close(c.x, c.z) || p.save.crates.includes(i)) return;
      if (p.save.quests.q3?.status !== 'active') return this.notice(p, 'Stolen village stores. Dobrava might want these back.');
      p.save.crates.push(i); p.dirty = true;
      advance(this, p, (o) => o.type === 'crate');
    } else if (kind === 'ward') {
      const i = Number(id), w = WARDS[i];
      if (!w || !close(w.x, w.z)) return;
      if (p.save.quests.q7?.status !== 'active' || p.save.wards.includes(i)) return this.notice(p, p.save.wards.includes(i) ? 'The stone burns steadily.' : 'The stone is cold. Sister Ysolde may know why.', true);
      if (p.ward) return this.notice(p, 'Defend the stone first.');
      const foes = w.foes.map((type, k) => { const a = (k / w.foes.length) * Math.PI * 2 + 0.5; return this.summon(type, w.x + Math.sin(a) * 7, w.z + Math.cos(a) * 7, WARD_FOE_LEVEL, p.save.id, `ward:${p.save.id}`).id; });
      p.ward = { index: i, foes };
      this.notice(p, `The ${w.name} wakes, and so do the dead. Defend it.`, true);
    } else if (kind === 'seal') {
      if (!close(SEAL.x, SEAL.z)) return;
      const q = p.save.quests.q8, again = q?.status === 'done';
      if (!again && (q?.status !== 'active' || q.progress[1] >= 1)) return;
      if ([...this.enemies.values()].some((e) => e.type === 'king')) return this.notice(p, 'The seal is still smoking. Wait a moment.');
      advance(this, p, (o) => o.type === 'seal');
      const depth = again ? p.save.path.depth + 1 : 0, king = this.summon('king', SEAL.x, SEAL.z - 6, 9 + depth, p.save.id, 'king');
      // Called back, he returns stronger each time.
      if (depth) { king.depth = depth; king.hp = king.maxHp = Math.round(king.maxHp * (1.2 + depth * 0.3)); king.damage *= 1.1 + depth * 0.12; }
    } else if (kind === 'spot') {
      const s = Object.hasOwn(SPOTS, id) ? SPOTS[id as SpotId] : null; if (!s || p.save.quests[SPOT_QUEST[id as SpotId]]?.status !== 'active' || !close(s.x, s.z)) return;
      if (p.save.found.includes(id as SpotId)) return callDuel(this, p, id as SpotId);
      p.save.found.push(id as SpotId); p.dirty = true;
      this.emit({ e: 'story', title: s.name, text: s.text }, p.save.id);
      advance(this, p, (o) => o.type === 'find' && o.spots.includes(id as SpotId)); callDuel(this, p, id as SpotId);
    } else if (kind === 'oath') {
      const o = OATH_STONES.find((v) => v.god === id); if (o && close(o.x, o.z)) this.emit({ e: 'oath', god: o.god }, p.save.id);
    } else if (kind === 'stone') { touchStone(this, p, id);
    } else if (kind === 'hidden') { openHidden(this, p, id);
    } else if (kind === 'memory') { seeMemory(this, p, id);
    } else if (kind === 'curse') {
      const c = Object.hasOwn(CURSES, id) ? CURSES[id as CurseId] : null; if (!c || !close(c.x, c.z)) return;
      if (p.save.path.curse) return this.notice(p, p.save.path.curse.id === id ? 'It has already given you what it had.' : 'It wants nothing to do with what you carry.');
      if (p.save.level < CURSE_LEVEL) return this.notice(p, `It does not notice you yet. Come back at level ${CURSE_LEVEL}.`);
      this.emit({ e: 'temptation', curse: c.id }, p.save.id);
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

  /** A wardstone is lit once everything it called has fallen. Dying or walking away puts it out. */
  private stepWard(p: Player) {
    const w = p.ward!, stone = WARDS[w.index];
    if (p.dead || dist2(p.x, p.z, stone.x, stone.z) > 45) { p.ward = null; this.dismiss(`ward:${p.save.id}`); return this.notice(p, 'The stone goes cold again.'); }
    // An enemy that left the world without dying was led too far away.
    if (w.foes.some((id) => !this.enemies.has(id))) { p.ward = null; this.dismiss(`ward:${p.save.id}`); return this.notice(p, 'The dead lost your trail, and the stone went cold again.'); }
    if (w.foes.length) return;
    p.ward = null; p.save.wards.push(w.index); p.dirty = true;
    this.emit({ e: 'impact', x: stone.x, z: stone.z, r: 5, school: 'holy' });
    advance(this, p, (o) => o.type === 'ward');
  }

  private takeLoot(p: Player, source: string, index: number | 'all') {
    const loot = p.loot.get(source), [kind, id] = source.split(':'), at = kind === 'corpse' ? this.enemies.get(Number(id)) : CHESTS.find((c) => c.id === id);
    if (!loot || !at || dist2(p.x, p.z, at.x, at.z) > LOOT_RANGE) return;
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
    const stuck = new Map<number, { embers?: number; arrows?: number }>(); for (const p of this.players.values()) for (const k of ['embers', 'arrows'] as const) for (const v of p.finds[k]) { const s = stuck.get(v.enemy) ?? {}; s[k] = (s[k] ?? 0) + 1; stuck.set(v.enemy, s); }
    return {
      t: this.time,
      players: [...this.players.values()].map((p) => ({
        id: p.save.id, name: p.save.name, race: p.save.race, cls: p.save.cls, appearance: p.save.appearance, equipment: p.save.equipment, x: p.x, y: p.y, z: p.z, yaw: p.yaw, g: p.g, level: p.save.level,
        hp: Math.ceil(p.save.hp), maxHp: p.stats.maxHp, mp: Math.floor(p.save.mp), maxMp: p.stats.maxMp, dead: p.dead,
        shield: this.time < p.divineUntil ? 'divine' : this.time < p.absorbUntil && p.absorb > 0 ? (on(this, p, 'ward') ? 'spirit' : 'arcane') : this.time < p.graceUntil ? 'wind' : this.time < p.howlUntil ? 'rage' : 'none', spinning: p.grounds.some((g) => g.id === 'whirlwind' && g.follow), form: on(this, p, 'beast') ? 'beast' : on(this, p, 'mist') ? 'mist' : on(this, p, 'veil') ? 'veil' : on(this, p, 'feral') ? 'feral' : null, torches: on(this, p, 'torches'), omens: omens(this, p), copy: p.finds.copy && { x: p.finds.copy.x, y: p.finds.copy.y, z: p.finds.copy.z, yaw: p.finds.copy.yaw }, cast: p.casting ? { id: p.casting.id, t0: p.casting.t0, t1: p.casting.t1 } : null,
      })),
      allies: this.allies.map((a) => ({ id: a.id, kind: a.kind, owner: a.owner, x: a.x, y: a.y, z: a.z, yaw: a.yaw, strikes: a.strikes, size: a.size })),
      enemies: [...this.enemies.values()].map((e) => ({ id: e.id, type: e.type, level: e.level, x: e.x, y: e.y, z: e.z, yaw: e.yaw, hp: Math.max(0, Math.ceil(e.hp)), maxHp: e.maxHp, state: e.state, slowed: this.time < e.slowUntil, rooted: this.time < e.rootUntil, ailment: e.dots.length ? AILMENT[e.dots[e.dots.length - 1].school] ?? null : null, hexed: this.time < e.hexUntil || this.time < e.weakUntil, champion: e.champion, local: e.local, depth: e.depth, target: e.target, enraged: e.phase === 3, mood: moodOf(this, e), ...(e.group?.startsWith('delve:') ? { prime: e.prime, marked: e.marked, guard: shielded(this, e) || undefined, heard: e.heard?.id, song: e.song?.target } : null), ...stuck.get(e.id) })),
    };
  }
  self(id: string): SelfState | null {
    const p = this.players.get(id);
    if (!p) return null;
    const effects: SelfState['effects'] = [];
    if (this.time < p.divineUntil) effects.push({ id: 'divine_shield', until: p.divineUntil, amount: 0 });
    if (this.time < p.absorbUntil && p.absorb > 0) effects.push({ id: on(this, p, 'ward') ? 'spirit_ward' : 'arcane_shield', until: p.absorbUntil, amount: Math.round(p.absorb) });
    if (this.time < p.graceUntil) effects.push({ id: 'winds_grace', until: p.graceUntil, amount: 0 });
    if (this.time < p.howlUntil) effects.push({ id: 'blood_howl', until: p.howlUntil, amount: 0 });
    for (const [key, id] of LASTING) if (on(this, p, key)) effects.push({ id, until: p.until[key], amount: 0 });
    for (const a of this.allies) if (a.owner === id && !effects.some((e) => e.id === a.ability)) effects.push({ id: a.ability, until: a.until, amount: 0 });
    for (const g of p.grounds) if (Object.hasOwn(ABILITIES, g.id) && !effects.some((e) => e.id === g.id)) effects.push({ id: g.id as AbilityId, until: g.until, amount: 0 });
    return { save: structuredClone(p.save), stats: p.stats, xpNext: xpToNext(p.save.level), cooldowns: { ...p.cooldowns }, effects, inCombat: this.time < p.combatUntil, autoAttack: p.autoAttack, gcd: p.gcdUntil, speed: speedOf(this, p), dark: dark(this, p), night: isNight(this.time), boons: boons(this, p), run: runView(this, p), lootable: [...p.loot.keys()].filter((k) => k.startsWith('corpse:')).map((k) => Number(k.slice(7))) };
  }
}
