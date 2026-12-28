import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITIES, ARTS, canUse, CLASS_ABILITIES, CLASS_IDS, CLASSES, createCharacter, DEEP_SPELLS, dist2, GameSim, heightAt, ITEMS, POWERS, powerSlots, RACE_IDS, RACES, resourceOf, RUNES, sanitizeSave, SPELL_KEYS, spellAt, TALENTS, tune, ULTIMATES,
  type AbilityId, type ClassId, type Command, type Enemy, type EnemyType, type RaceId, type SimEvent, type TalentId,
} from '../shared/src/index';

/** An empty field and a level 8 character who knows everything. */
class Field {
  sim = new GameSim(19); events: SimEvent[] = [];
  constructor(public cls: ClassId, race: RaceId = 'human', talent?: TalentId) {
    const save = createCharacter('me', 'Tester', cls, { skin: 0, hair: 0, hairStyle: 0 }, race); save.level = 8; save.spells = [...CLASS_ABILITIES[cls], ...DEEP_SPELLS[cls], ULTIMATES[cls], ...ARTS[cls]].map((a) => a.id); if (talent) { save.level = 10; save.talents[TALENTS[talent].tier] = talent; }
    this.sim.addPlayer(save); this.sim.enemies.clear(); this.at(0, 0); this.full(); this.p.nextSwing = Infinity;
  }
  get p() { return this.sim.players.get('me')!; }
  full() { this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); }
  do(cmd: Command) { this.sim.handle('me', cmd); this.drain(); }
  drain() { for (const o of this.sim.drain()) this.events.push(o.ev); }
  run(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 20; i++) { each?.(); this.sim.step(1 / 20); this.drain(); } }
  foe(x: number, z: number, hp = 1e6, type: EnemyType = 'skeleton'): Enemy { const e = this.sim.summon(type, x, z, 6, null, 'field'); e.hp = e.maxHp = hp; e.damage = 0.01; this.sim.ai.root(e, 60); return e; }
  use(id: AbilityId, target: Enemy | null = null) { this.p.gcdUntil = 0; this.p.cooldowns = {}; this.do({ c: 'ability', id, target: target?.id ?? null }); if (this.p.casting) this.run(ABILITIES[id].castTime + 0.1); }
  wear(rune: string) { this.p.save.path.runes = [rune]; this.p.combatUntil = 0; this.do({ c: 'socket', ability: RUNES[rune].ability, rune }); return this; }
}
const lost = (e: Enemy) => e.maxHp - e.hp;

test('every people can follow every calling, use all of it, and be saved', () => {
  let pairs = 0;
  for (const race of RACE_IDS) for (const cls of CLASS_IDS) {
    pairs++; const who = `${race} ${cls}`, first = createCharacter('me', 'Tester', cls, { skin: 1, hair: 2, hairStyle: 3 }, race);
    for (const id of Object.values(first.equipment)) assert.ok(canUse(id!, cls), `${who} starts with ${id}`); assert.ok(Object.values(first.equipment).includes(RACES[race].heirloom)); assert.equal(first.spells.length, 2, `${who} starts with two spells`);
    const f = new Field(cls, race), foes = [f.foe(0, 3), f.foe(2.5, 4), f.foe(-2.5, 4)], keys = [...CLASS_ABILITIES[cls], ULTIMATES[cls], ...ARTS[cls]];
    assert.ok(f.p.stats.maxHp > 60 && f.p.stats.maxMp >= 8, who);
    for (const a of keys) { f.at(0, 0); f.full(); f.p.save.hp *= 0.7; f.p.until = {}; const n = f.events.length; f.use(a.id, foes[0]); assert.ok(f.events.slice(n).some((e) => e.e === 'ability' && e.id === a.id), `${who} casts ${a.id}`); f.run(1.2); assert.ok(f.p.save.hp > 0 && f.p.save.hp <= f.p.stats.maxHp && f.p.save.mp >= 0 && f.p.save.mp <= f.p.stats.maxMp, `${who} after ${a.id}`); }
    for (const slot of [4, 5]) { const d = powerSlots(f.p.save)[slot]!; assert.equal(d.id, RACES[race].abilities[slot - 4]); f.at(0, 0); f.p.gcdUntil = 0; const mp = f.p.save.mp; f.do({ c: 'power', slot, target: foes[0].id }); assert.ok(f.events.some((e) => e.e === 'power' && e.id === d.id), `${who} uses ${d.id}`); assert.ok(f.p.save.mp >= mp, 'gifts of birth cost nothing'); f.do({ c: 'power', slot, target: foes[0].id }); assert.equal(f.events.filter((e) => e.e === 'power' && e.id === d.id).length, 1, 'once'); }
    assert.ok(lost(foes[0]) > 0, who); f.sim.snapshot(); f.sim.self('me');
    f.p.save.quests = { q1: { status: 'done', progress: [20, 1, 1, 2, 1] } }; f.p.save.path.runes = [`${CLASS_ABILITIES[cls][0].id}`].flatMap((id) => Object.values(RUNES).filter((r) => r.ability === id).map((r) => r.id)); f.p.save.path.sockets = { [CLASS_ABILITIES[cls][0].id]: f.p.save.path.runes[1] };
    f.p.save.appearance = { skin: 1, hair: 2, hairStyle: 3, female: true }; const out = JSON.parse(JSON.stringify(f.sim.exportSave('me'))), back = sanitizeSave(out)!;
    for (const k of ['race', 'cls', 'appearance', 'level', 'equipment', 'quests', 'path', 'ranks', 'bag'] as const) assert.deepEqual(back[k], out[k], `${who} keeps ${k}`); assert.deepEqual([...back.spells].sort(), [...out.spells].sort(), `${who} keeps its spells`); assert.ok(Math.abs(back.mp - out.mp) < 1e-6);
  }
  assert.equal(pairs, 48);
});

test('keys, names and texts are whole', () => {
  assert.equal(new Set(SPELL_KEYS).size, 6);
  for (const cls of CLASS_IDS) {
    assert.ok(CLASS_ABILITIES[cls].length >= 4, `${cls} has at least four abilities`); const all = Array.from({ length: 11 }, (_, i) => spellAt(cls, i + 1)).filter((a) => a), names = all.map((a) => a!.name); assert.equal(new Set(names).size, names.length); assert.equal(spellAt(cls, 9), ULTIMATES[cls]);
    for (const a of all) assert.ok(a!.description.length > 30 && a!.cls === cls); assert.ok(CLASSES[cls].origin.length > 60);
    for (const id of Object.values(CLASSES[cls].starting.equipment)) assert.ok(ITEMS[id], id);
  }
  for (const r of RACE_IDS) { const d = RACES[r]; assert.equal(d.houses.length, 3); assert.ok(d.history.length > 80 && d.powers.length > 30); for (const id of d.abilities) assert.equal(POWERS[id].mana, 0); assert.ok(ITEMS[d.heirloom].slot); }
});

test('each resource has a rhythm of its own', () => {
  const after = (cls: ClassId, mp: number, seconds: number, fight: boolean) => { const f = new Field(cls); f.p.save.mp = mp * f.p.stats.maxMp; f.run(seconds, () => { f.p.combatUntil = fight ? Infinity : 0; }); return f.p.save.mp / f.p.stats.maxMp; };
  assert.ok(after('nightblade', 0, 5, true) > 0.45, 'focus is back in seconds'); assert.equal(after('bloodweaver', 0.2, 5, true), 0.2, 'essence waits to be drawn'); assert.equal(after('warden', 1, 30, false), resourceOf('warden').rest, 'spirit settles'); assert.equal(after('soulbinder', 0, 60, false), resourceOf('soulbinder').rest); assert.equal(after('arcanist', 0, 60, false), 1);
  const gain = (cls: ClassId, id: AbilityId) => { const f = new Field(cls), e = f.foe(0, 3); f.p.save.mp = 1; f.p.combatUntil = Infinity; f.use(id, e); f.run(0.3); return f.p.save.mp; }; assert.ok(gain('bloodweaver', 'sanguine_bolt') >= 13); assert.ok(gain('warden', 'wild_cleave') >= 11); assert.ok(gain('soulbinder', 'soul_lance') >= 2); 
  const p = new Field('bloodweaver'); p.p.save.mp = 0; const hp = p.p.save.hp; p.use('blood_pact'); assert.ok(p.p.save.hp < hp * 0.9 && p.p.save.mp >= 45); p.p.save.hp = 1; p.use('blood_pact'); assert.ok(!p.p.dead && p.p.save.hp > 0, 'a pact never kills');
  const s = new Field('soulbinder'), e = s.foe(0, 3, 1); s.p.save.mp = 2; s.use('soul_lance', e); s.run(0.3); assert.equal(e.state, 'dead'); assert.ok(s.p.save.mp >= 5, 'the fallen leave fragments');
  const t = new Field('templar'), foe = t.foe(0, 2.4); foe.damage = 5; t.p.save.mp = 0; t.sim.ai.provoke(foe, 'me'); t.run(4); assert.ok(t.p.save.mp > t.p.stats.maxMp * 0.08, 'blows feed resolve');
  const poor = new Field('nightblade'); poor.p.save.mp = 0; poor.use('shadow_strike', poor.foe(0, 3)); assert.ok(poor.events.some((v) => v.e === 'notice' && v.text === 'Not enough focus.'));
});

test('those who are called fight, follow, and leave', () => {
  const f = new Field('warden'), e = f.foe(0, 8); f.use('spirit_companion'); assert.equal(f.sim.allies.length, 1); f.run(1); assert.equal(lost(e), 0, 'it does not start fights'); f.do({ c: 'target', id: e.id }); f.do({ c: 'attack', on: true }); f.run(4); assert.ok(lost(e) > 0, 'it bites what you fight'); assert.ok(f.sim.snapshot().allies[0].strikes > 0);
  f.do({ c: 'target', id: null }); f.at(60, 0); f.run(1); assert.ok(dist2(f.sim.allies[0].x, f.sim.allies[0].z, 60, 0) < 6, 'it keeps up'); f.run(20); assert.equal(f.sim.allies.length, 0, 'and goes home');
  f.use('spirit_companion'); f.p.save.mp = 100; f.use('spirit_companion'); assert.equal(f.sim.allies.length, 1, 'one at a time'); f.sim.killPlayer(f.p); assert.equal(f.sim.allies.length, 0);
  const s = new Field('soulbinder'); for (let i = 0; i < 4; i++) { s.full(); s.use('wraithcall'); s.run(0.6); } assert.equal(s.sim.allies.length, 2); s.full(); s.use('army_of_the_forgotten'); assert.equal(s.sim.allies.length, 7); const foe = s.foe(0, 5); foe.target = 'me'; s.run(5); assert.ok(lost(foe) > 0, 'they defend their friend'); s.run(16); assert.equal(s.sim.allies.length, 0);
  const third = new Field('soulbinder', 'human', 'third_voice'); for (let i = 0; i < 4; i++) { third.full(); third.use('wraithcall'); } assert.equal(third.sim.allies.length, 3); third.sim.removePlayer('me'); assert.equal(third.sim.allies.length, 0);
  const err = new Field('soulbinder').wear('last_errand'), v = err.foe(0, 3); err.use('wraithcall'); err.sim.allies[0].next = Infinity; err.run(16); assert.ok(lost(v) > 0, 'a last errand'); 
});

test('ultimates end things', () => {
  const least: Record<string, number> = {};
  for (const cls of CLASS_IDS) {
    const f = new Field(cls), foes = [f.foe(0, 3), f.foe(2.5, 4), f.foe(-2.5, 4)], u = ULTIMATES[cls], plain = new Field(cls), one = plain.foe(0, 3); assert.ok(u.cooldown >= 70 && u.unlock === 5);
    f.do({ c: 'target', id: foes[0].id }); f.use(u.id, foes[0]); f.p.autoAttack = false; f.p.nextSwing = Infinity; f.run(u.duration + 2, () => { if (cls === 'soulbinder' || cls === 'ranger') f.p.autoAttack = true; f.p.nextSwing = Infinity; }); plain.use(CLASS_ABILITIES[cls][0].id, one); plain.p.nextSwing = Infinity; plain.p.autoAttack = false; plain.run(1); least[cls] = foes.reduce((n, e) => n + lost(e), 0) / lost(one);
  }
  if (process.env.TABLE) console.log('ultimate / first ability', least); for (const [cls, k] of Object.entries(least)) assert.ok(k > 4.5 && k < 40, `${cls}: ${k.toFixed(1)} times the first ability`);
  const d = new Field('nightblade'), e = d.foe(0, 14, 40); d.use('deaths_embrace', e); assert.equal(e.state, 'dead'); assert.ok(d.sim.snapshot().players[0].form === 'veil'); assert.ok(d.p.cooldowns.deaths_embrace!.t1 - d.p.cooldowns.deaths_embrace!.t0 < 40);
  const a = new Field('arcanist'); a.p.yaw = Math.PI; const z = a.p.z; a.use('rift_step'); assert.ok(z - a.p.z > 6, 'one page further on');
});

test('traits, gifts and runes with rules of their own', () => {
  const hit = (cls: ClassId, id: AbilityId, before: (f: Field, e: Enemy) => void, race: RaceId = 'human') => { const f = new Field(cls, race), e = f.foe(0, 3); e.rootUntil = 0; e.hp = e.maxHp * 0.9; f.p.stats.crit = 0; before(f, e); const hp = e.hp; f.use(id, e); f.run(0.4); return hp - e.hp; }, none = () => {};
  assert.ok(hit('nightblade', 'shadow_strike', (f) => { f.do({ c: 'dodge' }); f.run(0.3); }) > hit('nightblade', 'shadow_strike', none) * 1.15, 'unseen edge'); assert.ok(hit('nightblade', 'shadow_strike', (f) => f.use('veil_of_shadows')) > hit('nightblade', 'shadow_strike', none) * 1.6, 'out of the gap'); assert.ok(hit('nightblade', 'shadow_strike', (f, e) => f.sim.ai.root(e, 9)) > hit('nightblade', 'shadow_strike', none) * 1.15);
  assert.ok(hit('reaver', 'cleave', (f) => { f.p.save.hp *= 0.1; }) > hit('reaver', 'cleave', none) * 1.02); assert.ok(hit('ranger', 'swift_shot', (_, e) => { e.hp = e.maxHp; }) > hit('ranger', 'swift_shot', none) * 1.1);
  const taken = (race: RaceId, power: number | null, school: 'physical' | 'shadow' = 'shadow') => { let sum = 0; const f = new Field('templar', race), e = f.foe(0, 2.4); if (power !== null) f.do({ c: 'power', slot: power, target: null }); for (let i = 0; i < 30; i++) { f.full(); f.p.absorb = 0; const hp = f.p.save.hp; damage(f, e, school); sum += hp - f.p.save.hp; } return sum; };
  assert.ok(taken('ashborn', null) < taken('human', null) * 0.93, 'cinder blood'); assert.ok(taken('human', 4) < taken('human', null) * 0.9); assert.ok(taken('elf', 5) < taken('elf', null) * 0.9); assert.ok(taken('nephilim', 4) < taken('nephilim', null) * 0.85);
  const heal = (race: RaceId) => { const f = new Field('templar', race); f.p.save.hp = 1; f.sim.heal(f.p, 50); return f.p.save.hp; }; assert.ok(heal('nephilim') > heal('human') * 1.08); assert.ok(new Field('ranger', 'elf').p.stats.crit > new Field('ranger').p.stats.crit + 0.03);
  const w = new Field('warden'), foe = w.foe(0, 2.4); foe.damage = 20; w.sim.ai.provoke(foe, 'me'); w.run(4); assert.ok(lost(foe) > 0, 'thorns');
  const fer = (on: boolean) => { const f = new Field('templar', 'vargr'), e = f.foe(0, 2.5); f.p.stats.crit = 0; if (on) f.do({ c: 'power', slot: 5, target: null }); f.p.nextSwing = 0; f.do({ c: 'target', id: e.id }); f.do({ c: 'attack', on: true }); f.run(10); return lost(e); }; assert.ok(fer(true) > fer(false) * 1.4, 'feral');
  const g = new Field('nightblade').wear('left_behind'), n = g.foe(0, 3); g.use('veil_of_shadows'); g.run(1); assert.ok(lost(n) > 0 && n.slowUntil > g.sim.time);
  const pact = (rune: string) => { const f = new Field('bloodweaver').wear(rune); f.p.save.mp = 0; f.use('blood_pact'); return { paid: 1 - f.p.save.hp / f.p.stats.maxHp, shield: f.p.absorb, mp: f.p.save.mp }; }; assert.ok(pact('small_print').paid < 0.1 && pact('signed_twice').paid > 0.2 && pact('red_seal').shield > 20);
  const links = (rune?: string) => { const f = new Field('bloodweaver'), l = [0, 1, 2, 3, 4, 5, 6].map((i) => f.foe(i * 1.2 - 3, 5)); if (rune) f.wear(rune); f.use('crimson_chains', l[3]); return l.filter((e) => lost(e)).length; }; assert.equal(links(), 3); assert.equal(links('many_links'), 6);
  const drop = new Field('bloodweaver').wear('last_drop'), a = drop.foe(0, 4, 30), b = drop.foe(3, 4); drop.use('siphon_life', a); drop.run(5); assert.equal(a.state, 'dead'); assert.ok(lost(b) > 0, 'the thread moves on');
  const dead = new Field('soulbinder').wear('watchful_dead'), o = dead.foe(0, 3); dead.use('spirit_ward'); assert.equal(dead.sim.snapshot().players[0].shield, 'spirit'); dead.run(10.5); assert.ok(lost(o) > 0, 'the dead strike once more');
  const thorn = new Field('warden').wear('sleeping_thorn'); thorn.use('thornbind'); assert.equal(thorn.p.traps.length, 1); assert.equal(tune(thorn.p.save, 'thornbind').cooldown, 8);
  const kin = Object.values(ITEMS).find((i) => i.cls === 'ranger' && i.slot === 'chest')!; assert.ok(canUse(kin.id, 'nightblade') && !canUse(kin.id, 'templar')); assert.ok(!canUse('rusty_sword', 'warden'));
});
import { damagePlayer } from '../shared/src/sim/combat';
const damage = (f: Field, e: Enemy, school: 'physical' | 'shadow') => damagePlayer(f.sim, f.p, e, 30, school);

test('friends share a kindness, and older saves gain what their story taught', () => {
  const f = new Field('warden'); f.sim.addPlayer(createCharacter('you', 'Friend', 'templar', { skin: 0, hair: 0, hairStyle: 0 })); const you = f.sim.players.get('you')!; you.x = 3; you.z = 0; you.y = heightAt(3, 0); you.save.hp = 5; f.p.save.hp = 5; f.use('natures_embrace'); f.run(4); assert.ok(you.save.hp > 15 && f.p.save.hp > 15);
  const old = JSON.parse(JSON.stringify(createCharacter('o', 'Older', 'arcanist', { skin: 0, hair: 0, hairStyle: 0 }, 'upir'))); delete old.equipment.ring; old.level = 9; old.quests.a4 = { status: 'done', progress: [9, 9, 9] }; const back = sanitizeSave(old)!; assert.ok(back.spells.includes('rift_step')); assert.equal(back.race, 'upir'); assert.ok(!back.spells.includes('cataclysm'), 'that one waits for a new quest');
});
