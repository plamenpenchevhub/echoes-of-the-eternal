import test from 'node:test';
import assert from 'node:assert/strict';
import { ALTAR, CHESTS, CHAMPIONS, CLASS_ABILITIES, CLASSES, CRATES, createCharacter, dist2, GameSim, heightAt, ITEMS, lineBlocked, NPC_BY_ID, QUESTS, resolveCircle, sanitizeSave, SEAL, talentsFor, TALENT_TIERS, WARDS, type ClassId, type Enemy, type EnemyType, type QuestId, type RaceId, type SimEvent } from '../shared/src/index';

/** Plays the whole storyline through the same commands a browser client sends. */
class Bot {
  sim: GameSim; id = 'bot'; events: SimEvent[] = []; deaths = 0; seconds = 0;
  constructor(public cls: ClassId, seed: number, race: RaceId = 'human', private pick = 0) {
    this.sim = new GameSim(seed);
    this.sim.addPlayer(createCharacter(this.id, 'Botwin', cls, { skin: 0, hair: 0, hairStyle: 0 }, race));
  }
  get p() { return this.sim.players.get(this.id)!; }
  tick() {
    this.sim.step(1 / 20); this.seconds += 1 / 20;
    for (const o of this.sim.drain()) this.events.push(o.ev);
    if (this.p.dead) { this.deaths++; this.sim.handle(this.id, { c: 'respawn' }); }
  }
  step(x: number, z: number, speed = 7) {
    const p = this.p, d = dist2(p.x, p.z, x, z), s = Math.min(d, speed / 20);
    if (d < 0.05) return;
    const r = resolveCircle(p.x + ((x - p.x) / d) * s, p.y, p.z + ((z - p.z) / d) * s, 0.4);
    this.sim.handle(this.id, { c: 'move', x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: 0, g: true });
  }
  goto(x: number, z: number, r = 2) {
    let last = dist2(this.p.x, this.p.z, x, z), stuck = 0;
    for (let i = 0; i < 20 * 120 && dist2(this.p.x, this.p.z, x, z) > r; i++) {
      const p = this.p, a = Math.atan2(x - p.x, z - p.z) + (stuck > 0 ? 1.4 : 0);
      this.step(stuck > 0 ? p.x + Math.sin(a) * 3 : x, stuck > 0 ? p.z + Math.cos(a) * 3 : z);
      this.tick();
      if (stuck > 0) stuck--;
      else if (i % 10 === 9) { const d = dist2(this.p.x, this.p.z, x, z); if (last - d < 1) stuck = 14; last = d; }
    }
    assert.ok(dist2(this.p.x, this.p.z, x, z) <= r + 0.1, `could not reach ${x},${z}; stopped at ${this.p.x.toFixed(1)},${this.p.z.toFixed(1)}`);
  }
  route(...pts: [number, number][]) { for (const [x, z] of pts) this.goto(x, z, 2.5); }
  potion(kind: 'heal' | 'mana') { const i = this.p.save.bag.findIndex((s) => s && ITEMS[s.id][kind]); if (i >= 0) this.sim.handle(this.id, { c: 'use', index: i }); }
  kill(type: EnemyType, need: number, only: (e: Enemy) => boolean = (e) => !e.champion) {
    for (let n = 0; n < need; ) {
      const e = [...this.sim.enemies.values()].filter((e) => e.type === type && e.state !== 'dead' && only(e)).sort((a, b) => dist2(this.p.x, this.p.z, a.x, a.z) - dist2(this.p.x, this.p.z, b.x, b.z))[0];
      if (!e) { this.tick(); continue; }
      // A careful player tops up before the next fight.
      while (this.p.save.hp < this.p.stats.maxHp * 0.85 && this.sim.time > this.p.combatUntil) this.tick();
      const t0 = this.seconds, d0 = this.deaths;
      while (e.state !== 'dead' && this.seconds - t0 < 240 && this.deaths === d0) {
        const p = this.p, d = dist2(p.x, p.z, e.x, e.z), want = CLASSES[this.cls].attack === 'melee' ? 2.4 : 16;
        const danger = this.sim.hazards.find((h) => h.visible && dist2(p.x, p.z, h.x, h.z) < h.r + 0.4);
        if (danger && this.sim.time > danger.at - 1.1) {
          const a = danger.shape === 'cone' ? danger.yaw + Math.PI / 2 : Math.atan2(p.x - danger.x, p.z - danger.z + 0.01);
          this.step(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4);
          if (danger.at - this.sim.time < 0.3) this.sim.handle(this.id, { c: 'dodge' });
        } else if (d - this.sim.def(e).radius > want || lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z)) this.step(e.x, e.z);
        this.sim.handle(this.id, { c: 'target', id: e.id });
        const hurt = p.save.hp < p.stats.maxHp * 0.5, heals = (id: string) => id === 'healing_light' || id === 'crimson_feast';
        if (hurt) this.potion('heal');
        if (p.save.mp < 20) this.potion('mana');
        for (const a of [...CLASS_ABILITIES[this.cls]].reverse()) {
          if (a.unlock > p.save.level || p.save.mp < a.mana) continue;
          if (heals(a.id) && !hurt) continue;
          if (a.target === 'self' && a.id !== 'healing_light' && a.id !== 'winds_grace' && d > 7) continue;
          this.sim.handle(this.id, { c: 'ability', id: a.id, target: e.id });
        }
        this.tick();
      }
      if (e.state === 'dead') {
        n++;
        if (this.p.loot.has(`corpse:${e.id}`)) { this.goto(e.x, e.z, 3.5); this.sim.handle(this.id, { c: 'interact', kind: 'corpse', id: String(e.id) }); this.sim.handle(this.id, { c: 'loot', source: `corpse:${e.id}`, index: 'all' }); }
        this.gear();
      } else if (this.deaths > 12) assert.fail(`${this.cls} died too often fighting ${type}`);
    }
  }
  gear() {
    this.p.save.bag.forEach((s, i) => { if (s && ITEMS[s.id].kind === 'junk') this.sim.handle(this.id, { c: 'discard', index: i }); });
    this.p.save.bag.forEach((s, i) => {
      const it = s && ITEMS[s.id];
      if (!it?.slot || (it.cls && it.cls !== this.cls) || (it.level ?? 1) > this.p.save.level) return;
      const now = this.p.save.equipment[it.slot];
      const score = (d?: (typeof ITEMS)[string]) => (d ? (d.armor ?? 0) + (d.weapon ?? 0) * 3 + (d.sta ?? 0) + (d.str ?? 0) + (d.int ?? 0) : -1);
      if (score(it) > score(now ? ITEMS[now] : undefined)) this.sim.handle(this.id, { c: 'equip', index: i });
    });
    for (const a of CLASS_ABILITIES[this.cls]) this.sim.handle(this.id, { c: 'rank', ability: a.id });
    for (const t of TALENT_TIERS) if (!this.p.save.talents[t]) this.sim.handle(this.id, { c: 'talent', id: talentsFor(this.cls, t)[this.pick].id });
  }
  talk(npc: string) { const n = NPC_BY_ID[npc]; this.goto(n.x, n.z, 3); this.sim.handle(this.id, { c: 'interact', kind: 'npc', id: npc }); this.tick(); }
  turnin(q: QuestId) {
    assert.equal(this.p.save.quests[q]?.status, 'ready', `${q} should be ready: ${JSON.stringify(this.p.save.quests[q])}`);
    this.talk(QUESTS[q].turnIn); this.sim.handle(this.id, { c: 'turnin', quest: q }); this.gear();
    assert.equal(this.p.save.quests[q]?.status, QUESTS[q].chapter === 'bounty' ? undefined : 'done');
  }
  accept(q: QuestId) { this.talk(QUESTS[q].giver); this.sim.handle(this.id, { c: 'accept', quest: q }); assert.equal(this.p.save.quests[q]?.status, 'active'); }
}

const RUNS: [number, RaceId][] = [[11, 'human'], [42, 'vargr'], [99, 'upir']];
for (const cls of Object.keys(CLASSES) as ClassId[]) for (const [seed, race] of RUNS) {
  test(`${race} ${cls} can finish the whole storyline (seed ${seed})`, () => {
    const b = new Bot(cls, seed, race, seed % 2), log: string[] = [];
    const mark = (s: string) => log.push(`${s} L${b.p.save.level} ${Math.round(b.seconds)}s d${b.deaths}`);
    b.route([8, 33]); b.sim.handle(b.id, { c: 'jump' }); b.sim.handle(b.id, { c: 'dodge' });
    const dummy = [...b.sim.enemies.values()].find((e) => e.type === 'dummy')!;
    b.goto(dummy.x, dummy.z, 2.5);
    for (let i = 0; i < 80; i++) { b.sim.handle(b.id, { c: 'ability', id: CLASS_ABILITIES[cls][0].id, target: dummy.id }); b.tick(); }
    b.route([4, 36]); b.talk('maren'); b.turnin('q1'); b.accept('q2'); mark('q1');
    b.route([4, 36], [0, 20], [0, 0], [30, 0]); b.kill('wolf', 5); b.route([26, 0], [0, 0], [0, 20], [4, 36]); b.turnin('q2'); mark('q2');
    b.route([-9, 45]); b.accept('q3'); b.route([-9, 45], [0, 32], [0, 8], [-24, 10], [-52, 2], [-76, 4]);
    b.kill('bandit', 4);
    for (const i of [2, 0, 1]) { b.goto(CRATES[i].x, CRATES[i].z, 3); b.sim.handle(b.id, { c: 'interact', kind: 'crate', id: String(i) }); }
    const back: [number, number][] = [[-84, 2], [-76, 4], [-52, 2], [-24, 10], [0, 8], [0, 30]];
    b.route(...back, [-9, 45]); b.turnin('q3'); mark('q3');
    b.route([-9, 58], [-7, 70]); b.accept('q4'); b.route([-7, 66], [8, 52], [6, 38], [0, 30], [0, 8], [5, -14], [-5, -38], [0, -56]);
    b.kill('skeleton', 5); b.route([0, -60], [-5, -38], [5, -14], [0, 8], [0, 30], [6, 38], [8, 52], [-7, 66]); b.turnin('q4'); mark('q4');
    b.route([-7, 66], [8, 52], [6, 42]); b.accept('q5'); b.route([6, 38], [0, 30], [0, 8], [5, -14], [-5, -38], [0, -56], [0, -104], [0, -122], [0, -127]);
    b.kill('guardian', 1); mark('boss');
    b.goto(ALTAR.x, ALTAR.z, 3.4); b.sim.handle(b.id, { c: 'interact', kind: 'artifact', id: '0' });
    b.route([0, -156], [0, -147], [0, -125], [0, -106], [0, -60], [-5, -38], [5, -14], [0, 8], [0, 30], [5, 38]); b.turnin('q5'); mark('q5');
    assert.ok(b.p.save.level >= 6); assert.ok(b.deaths <= 6, `${b.deaths} deaths in chapter one`);

    // Chapter two
    const out: [number, number][] = [[6, 38], [0, 30], [0, 8], [0, 0]], home = [...out].reverse(), champion = (id: keyof typeof CHAMPIONS, type: EnemyType) => b.kill(type, 1, (e) => e.champion === id);
    b.accept('q6'); b.route(...out, [30, 0], [66, -4], [110, -4]); champion('greymaw', 'wolf'); b.route([110, -4], [66, -4], [30, 0], [5, -14], [-5, -38], [0, -56], [28, -66], [40, -110]); champion('choirmaster', 'skeleton');
    b.route([40, -110], [28, -66], [0, -56], [-5, -38], [-50, -40], [-100, -45]); champion('varrik', 'bandit'); b.route([-100, -45], [-50, -40], [-24, 5], ...home, [5, 38]); b.turnin('q6'); mark('q6');
    b.route([6, 38], [8, 52], [-7, 66]); b.accept('q7'); b.route([-7, 66], [8, 52], ...out);
    const ward = (i: number) => {
      for (let tries = 0; tries < 4 && !b.p.save.wards.includes(i); tries++) {
        b.goto(WARDS[i].x, WARDS[i].z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.9) b.tick();
        b.sim.handle(b.id, { c: 'interact', kind: 'ward', id: String(i) }); const group = `ward:${b.id}`;
        for (const type of WARDS[i].foes) if (b.p.ward) b.kill(type, 1, (e) => e.group === group);
        for (let k = 0; k < 10; k++) b.tick();
      }
      assert.ok(b.p.save.wards.includes(i), `wardstone ${i} should burn`);
    };
    b.route([5, -14], [30, -20]); ward(1); b.route([30, -20], [5, -14], [0, 4], [-24, 10], [-52, 2]); ward(0); b.route([-52, 2], [-24, 10], ...home, [6, 38], [-8, 50], [-14, 50], [-44, 54], [-66, 66]); ward(2);
    b.route([-66, 66], [-44, 54], [-14, 50], [-8, 60], [-7, 70]); b.turnin('q7'); mark('q7');
    b.route([-7, 66], [8, 52], [6, 42]); b.accept('q8'); b.route(...out, [5, -14], [34, -20], [64, -34], [88, -46], [100, -56]);
    for (let tries = 0; tries < 5 && b.p.save.quests.q8?.status === 'active'; tries++) {
      b.goto(SEAL.x, SEAL.z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.95) b.tick();
      b.sim.handle(b.id, { c: 'interact', kind: 'seal', id: '0' }); b.kill('king', 1);
    }
    mark('king'); b.route([88, -46], [64, -34], [34, -20], [5, -14], ...home, [5, 38]); b.turnin('q8'); mark('q8');
    // A bounty can be taken again after it is paid.
    b.accept('b1'); b.route([0, 8], [0, 0], [30, 0]); b.kill('wolf', 6); b.route([26, 0], [0, 0], [0, 8]); b.turnin('b1'); b.accept('b1'); mark('bounty');
    console.log(`${cls}/${seed}: ${log.join(' | ')} | gold ${b.p.save.gold} hp ${b.p.stats.maxHp}`);
    assert.ok(b.p.save.level >= 8); assert.ok(b.deaths <= 14, `${b.deaths} deaths`); assert.equal(Object.keys(b.p.save.talents).length, TALENT_TIERS.filter((t) => t <= b.p.save.level).length);
    const again = sanitizeSave(JSON.parse(JSON.stringify(b.sim.exportSave(b.id))));
    assert.deepEqual(again?.quests, b.p.save.quests); assert.deepEqual(again?.equipment, b.p.save.equipment); assert.equal(again?.level, b.p.save.level); assert.deepEqual(again?.talents, b.p.save.talents); assert.equal(again?.race, race);
  });
}

test('a save keeps the chosen gender, and saves from before that choice still load', () => {
  const save = JSON.parse(JSON.stringify(createCharacter('g', 'Greta', 'ranger', { skin: 1, hair: 2, hairStyle: 4, female: true }, 'upir')));
  assert.deepEqual(sanitizeSave(save)!.appearance, { skin: 1, hair: 2, hairStyle: 4, female: true });
  save.appearance = { skin: 1, hair: 2, hairStyle: 1 }; assert.deepEqual(sanitizeSave(save)!.appearance, { skin: 1, hair: 2, hairStyle: 1, female: false });
});

test('the simulation refuses to be cheated', () => {
  const b = new Bot('templar', 5), wolf = [...b.sim.enemies.values()].find((e) => e.type === 'wolf')!;
  b.sim.handle(b.id, { c: 'move', x: wolf.x, y: wolf.y, z: wolf.z, yaw: 0, g: true });
  assert.ok(dist2(b.p.x, b.p.z, wolf.x, wolf.z) > 20, 'teleporting is rejected');
  b.sim.handle(b.id, { c: 'ability', id: 'holy_strike', target: wolf.id });
  assert.equal(wolf.hp, wolf.maxHp, 'out of range hits are rejected');
  b.sim.handle(b.id, { c: 'turnin', quest: 'q5' }); b.sim.handle(b.id, { c: 'interact', kind: 'chest', id: 'vael' }); b.sim.handle(b.id, { c: 'loot', source: 'chest:vael', index: 'all' });
  b.sim.handle(b.id, { c: 'buy', npc: 'hakon', item: 'oathkeeper' }); b.sim.handle(b.id, { c: 'equip', index: 999 }); b.sim.handle(b.id, { c: 'ability', id: 'constructor' as never, target: null });
  assert.equal(b.p.save.gold, 0); assert.equal(b.p.save.level, 1);
});

test('every chest, crate and spawn stands on open ground', () => {
  const sim = new GameSim(1);
  for (const c of [...CHESTS, ...CRATES]) { const r = resolveCircle(c.x, heightAt(c.x, c.z), c.z, 0.4); assert.ok(!r.hit, `blocked: ${JSON.stringify([c.x, c.z])}`); }
  for (const e of sim.enemies.values()) { const r = resolveCircle(e.x, e.y, e.z, 0.4); assert.ok(!r.hit, `spawn blocked: ${e.type} ${e.x},${e.z}`); }
});
