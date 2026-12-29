import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_ABILITIES, CLASSES, createCharacter, dist2, FOES, GameSim, gearScore, heightAt, insideShape, ITEMS, resolveCircle, SLOTS, type AbilityId, type ClassId, type Enemy, type EnemyType, type SimEvent } from '../shared/src/index';

/** One player and a few enemies on open ground. */
class Field {
  sim: GameSim; events: SimEvent[] = [];
  constructor(public cls: ClassId = 'templar', level = 6, seed = 5) {
    this.sim = new GameSim(seed); this.sim.enemies.clear(); const s = createCharacter('me', 'Me', cls, { skin: 0, hair: 0, hairStyle: 0 }); s.level = level; s.spells = CLASS_ABILITIES[cls].filter((a) => a.unlock <= level).map((a) => a.id);
    for (const slot of SLOTS) { const best = Object.values(ITEMS).filter((i) => i.slot === slot && (i.level ?? 1) < level && i.rarity !== 'epic' && i.rarity !== 'find' && gearScore(i.id, cls) > 0).sort((a, b) => gearScore(b.id, cls) - gearScore(a.id, cls))[0]; if (best) s.equipment[slot] = best.id; }
    s.pos = { x: 0, y: heightAt(0, 0), z: 0, yaw: 0 }; this.sim.addPlayer(s); this.p.save.hp = this.p.stats.maxHp; this.p.save.mp = this.p.stats.maxMp;
  }
  get p() { return this.sim.players.get('me')!; }
  foe(type: EnemyType, x: number, z: number, level = 6, hp?: number): Enemy { const e = this.sim.summon(type, x, z, level, 'me', 'field'); if (hp) e.hp = e.maxHp = hp; return e; }
  at(x: number, z: number) { Object.assign(this.p, { x, z, y: heightAt(x, z) }); }
  run(s: number, each?: () => void) { for (let i = 0; i < s * 30; i++) { each?.(); this.sim.step(1 / 30); for (const o of this.sim.drain()) this.events.push(o.ev); } }
  until(what: () => boolean, max = 20) { for (let i = 0; i < max * 30 && !what(); i++) this.run(1 / 30); assert.ok(what(), 'it should have happened by now'); }
  use(id: AbilityId, e: Enemy) { this.p.gcdUntil = 0; this.p.cooldowns = {}; this.p.save.mp = 999; this.sim.handle('me', { c: 'ability', id, target: e.id }); }
  mood(e: Enemy) { return this.sim.snapshot().enemies.find((o) => o.id === e.id)?.mood; }
  tricks(what: string) { return this.events.filter((v) => v.e === 'trick' && v.what === what).length; }
}

test('a marked blow that hits nobody leaves its owner off balance, and one that hits does not', () => {
  for (const leaves of [true, false]) {
    const f = new Field(), e = f.foe('skeleton', 0, 2.5, 6, 1e5); f.p.stats.maxHp = f.p.save.hp = 1e5; f.until(() => f.sim.hazards.some((h) => h.tires)); if (leaves) f.at(12, 0);
    f.run(1.1); assert.equal(f.mood(e) === 'open', leaves); if (!leaves) continue;
    const { x, z } = e; f.at(e.x, e.z - 2); f.run(0.8); assert.equal(dist2(e.x, e.z, x, z), 0, 'it stands still'); f.run(3); assert.notEqual(f.mood(e), 'open');
  }
  const f = new Field(), e = f.foe('skeleton', 0, 2.5, 6, 1e6); f.sim.ai.stun(e, 60); const hit = () => { let sum = 0; for (let i = 0; i < 40; i++) { const hp = e.hp; f.use('holy_strike', e); sum += hp - e.hp; } return sum; };
  const usual = hit(); e.foe.openUntil = Infinity; assert.ok(Math.abs(hit() / usual / FOES.open - 1) < 0.12);
});
test('a dodge roll through the blow counts as well', () => {
  const f = new Field(), e = f.foe('skeleton', 0, 2.5, 6, 1e5); f.p.stats.maxHp = f.p.save.hp = 1e5; f.until(() => f.sim.hazards.some((h) => h.tires && h.at - f.sim.time < 0.25)); f.sim.handle('me', { c: 'dodge' }); f.run(0.3); assert.equal(f.mood(e), 'open');
});
test('wolves leap from a distance, and past whoever steps aside', () => {
  const f = new Field(), e = f.foe('wolf', 0, 8, 1, 1e5); f.until(() => f.sim.hazards.some((h) => h.shape === 'line'), 3); const from = { x: e.x, z: e.z }; assert.ok(dist2(0, 0, e.x, e.z) > FOES.lunge.from);
  f.at(5, 0); f.until(() => f.tricks('open') > 0, 3); f.run(0.5); assert.ok(dist2(from.x, from.z, e.x, e.z) > 5, 'it went all the way');
});
test('a howl drives the pack on unless it is stopped', () => {
  const start = () => { const f = new Field(), a = f.foe('wolf', 0, 2.5, 6, 1e4), b = f.foe('wolf', 14, 14, 6, 1e4); f.p.stats.maxHp = f.p.save.hp = 1e6; f.sim.ai.stun(b, 60); a.hp = 5000; f.until(() => f.mood(a) === 'howl'); return { f, a, b }; };
  const loud = start(); loud.f.run(2.1); assert.equal(loud.f.tricks('howled'), 1); assert.ok(loud.b.foe.frenzyUntil > loud.f.sim.time); assert.equal(loud.f.mood(loud.a), 'frenzy'); loud.f.run(12); assert.equal(loud.f.tricks('howl'), 1, 'only once');
  const hurt = start(); hurt.a.hp -= 2000; hurt.f.run(0.1); assert.equal(hurt.f.mood(hurt.a), 'open'); hurt.f.run(3); assert.equal(hurt.f.tricks('howled'), 0);
  const bashed = start(); bashed.f.use('shield_bash', bashed.a); bashed.f.run(3); assert.equal(bashed.f.tricks('howled'), 0);
  const young = new Field(), cub = young.foe('wolf', 0, 2.5, 1, 1e4); young.p.stats.maxHp = young.p.save.hp = 1e6; cub.hp = 3000; young.run(8); assert.equal(young.tricks('howl'), 0, 'the youngest do not howl');
});
test('a guard stops and answers a spell from the front, but not from behind, and waiting is rewarded', () => {
  const start = () => { const f = new Field(), e = f.foe('bandit', 0, 2.5, 6, 1e6); f.p.stats.maxHp = f.p.save.hp = 1e6; f.until(() => f.mood(e) === 'guard'); return { f, e }; }, loss = (e: Enemy, what: () => void) => { const hp = e.hp; what(); return hp - e.hp; };
  const quick = start(); quick.f.use('holy_strike', quick.e); assert.equal(quick.f.tricks('riposte'), 0, 'nobody is punished for what was already under way');
  const front = start(); front.f.run(FOES.guard.grace + 0.1); const stopped = loss(front.e, () => front.f.use('holy_strike', front.e)); assert.equal(front.f.sim.hazards.length, 1); front.f.events = []; front.f.run(0.8); assert.ok(front.f.events.some((v) => v.e === 'damage' && v.target === 'me' && v.amount > 10), 'it is answered');
  const back = start(); back.f.run(0.5); back.f.at(back.e.x - Math.sin(back.e.yaw) * 2, back.e.z - Math.cos(back.e.yaw) * 2); const through = loss(back.e, () => back.f.use('holy_strike', back.e)); assert.ok(through > stopped * 4, `${through} against ${stopped}`); assert.equal(back.f.tricks('riposte'), 0);
  const calm = start(); calm.f.run(2.1); assert.equal(calm.f.mood(calm.e), 'open');
  const bash = start(); bash.f.run(0.5); bash.f.use('shield_bash', bash.e); assert.equal(bash.e.state, 'stunned'); assert.equal(bash.f.sim.hazards.length, 0, 'a stun stops the answer too');
  const far = start(); far.f.at(0, -9); far.f.run(0.4); far.f.sim.ai.root(far.e, 9); far.f.p.save.spells.push('arcane_bolt'); far.f.p.save.cls = 'arcanist'; far.f.use('arcane_bolt', far.e); far.f.run(0.6); assert.ok(far.f.events.some((v) => v.e === 'telegraph' && v.shape === 'line'), 'the knife flies at whoever stands far away');
});
test('skeletons get up once, unless the bones are broken or the blow was heavy', () => {
  const kills = (f: Field) => f.events.filter((v) => v.e === 'death').length, nearly = () => { const f = new Field(), e = f.foe('skeleton', 0, 2.5, 6, 2000); f.p.stats.maxHp = f.p.save.hp = 1e6; e.hp = 1; f.use('holy_strike', e); f.run(0.1); return { f, e }; };
  const up = nearly(); assert.equal(up.f.mood(up.e), 'bones'); assert.equal(kills(up.f), 0); up.f.p.autoAttack = false; up.f.p.nextSwing = Infinity; up.f.run(FOES.bones.time + 0.1); assert.equal(up.f.tricks('rise'), 1); assert.equal(up.e.hp, Math.round(2000 * FOES.bones.back)); up.e.hp = 1; up.f.use('holy_strike', up.e); assert.equal(up.e.state, 'dead', 'only once');
  const broken = nearly(); broken.e.hp = 1; broken.f.use('holy_strike', broken.e); assert.equal(broken.e.state, 'dead');
  const f = new Field(), weak = f.foe('skeleton', 0, 2.5, 6, 40); f.use('holy_strike', weak); assert.equal(weak.state, 'dead', 'one heavy blow is enough');
});
test('archers spring away and loose three arrows at every third shot', () => {
  const f = new Field(), e = f.foe('archer', 0, 3, 6, 1e5); f.p.stats.maxHp = f.p.save.hp = 1e6; f.run(1.2); assert.ok(dist2(0, 0, e.x, e.z) > 7); f.until(() => f.sim.arrows.length === 3, 20);
});
test('named enemies and called ones keep their own ways', () => {
  const f = new Field(), wolf = f.sim.visit('wolf', 0, 2.5, 6, 'snowmother'), dead = f.sim.summon('skeleton', 3, 0, 6, 'me', 'boss:1'); f.p.stats.maxHp = f.p.save.hp = 1e6; f.sim.ai.provoke(wolf, 'me'); wolf.hp = wolf.maxHp * 0.4; f.run(9); assert.equal(f.tricks('howl'), 0); f.at(dead.x, dead.z - 2); dead.maxHp = 5000; dead.hp = 1; f.use('holy_strike', dead); assert.equal(dead.state, 'dead');
});

/** `answers`: steps out of marked blows, waits out guards, and turns to howls and bones first. Otherwise it stands there and presses everything. */
function fight(cls: ClassId, level: number, foes: [EnemyType, number][], answers: boolean, seed: number) {
  const f = new Field(cls, level, seed), { p, sim } = f, es = foes.map(([t, l], i) => f.foe(t, 8 + i * 2.5, i % 2 ? 4 : 0, l)), melee = CLASSES[cls].attack === 'melee'; let lost = 0, time = 0, last = p.save.hp;
  const step = (x: number, z: number) => { const d = dist2(p.x, p.z, x, z), k = Math.min(d, 7 / 30); if (d < 0.05) return; const r = resolveCircle(p.x + ((x - p.x) / d) * k, p.y, p.z + ((z - p.z) / d) * k, 0.45); sim.handle('me', { c: 'move', x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: 0, g: true }); };
  while (time < 120 && !p.dead) {
    const up = es.filter((e) => e.state !== 'dead' && sim.enemies.has(e.id)).sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z)), e = (answers && up.find((o) => o.foe.howl || o.foe.bones)) || up[0]; if (!e) break;
    const h = answers ? sim.hazards.filter((v) => v.visible && v.at - time < 0.75 && insideShape({ ...v, r: v.r + 0.3 }, p.x, p.z)).sort((a, b) => a.at - b.at)[0] : undefined, d = dist2(p.x, p.z, e.x, e.z);
    if (h) { const s = (p.x - h.x) * Math.cos(h.yaw) - (p.z - h.z) * Math.sin(h.yaw) < 0 ? -1 : 1, a = h.yaw + (Math.PI / 2) * s; step(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3); if (h.at - time < 0.3) sim.handle('me', { c: 'dodge' }); } else if (d - sim.def(e).radius > (melee ? 2.4 : 16)) step(e.x, e.z);
    if (answers && sim.arrows.some((a) => dist2(a.x, a.z, p.x, p.z) < 4)) sim.handle('me', { c: 'dodge' });
    sim.handle('me', { c: 'target', id: e.id }); sim.handle('me', { c: 'attack', on: true });
    for (const a of [...CLASS_ABILITIES[cls]].reverse()) if (p.save.mp >= a.mana && !(a.target === 'self' && d > 7) && !(answers && e.foe.guard)) sim.handle('me', { c: 'ability', id: a.id, target: e.id });
    f.run(1 / 30); time = sim.time; if (p.save.hp < last) lost += last - p.save.hp; last = p.save.hp;
  }
  return { time, lost: lost / p.stats.maxHp };
}
test('a pack hurts whoever only presses buttons far more than whoever answers it, and no fight is over at once', () => {
  for (const cls of ['templar', 'nightblade', 'warden', 'soulbinder', 'ranger'] as const) {
    const sum = (answers: boolean) => [3, 7, 11, 15].map((s) => fight(cls, 8, [['skeleton', 7], ['skeleton', 7], ['archer', 7]], answers, s)).reduce((a, b) => ({ time: a.time + b.time / 4, lost: a.lost + b.lost / 4 }), { time: 0, lost: 0 }), mash = sum(false), think = sum(true);
    assert.ok(mash.lost > 0.25 && mash.lost > think.lost * 1.5, `${cls} loses ${mash.lost.toFixed(2)} and ${think.lost.toFixed(2)}`); assert.ok(mash.time > 12, `${cls} needs ${mash.time.toFixed(0)}s`);
  }
});
