import test from 'node:test';
import assert from 'node:assert/strict';
import { ALTAR, CALLING_LETTER, canUse, kinQuest, RACE_IDS, taughtBy, ULTIMATES, CHESTS, CHAMPIONS, CLASS_ABILITIES, CLASSES, CRATES, createCharacter, dist2, DUELS, GameSim, heightAt, ITEMS, knows, lineBlocked, NPC_BY_ID, QUESTS, resolveCircle, sanitizeSave, SEAL, SPOTS, SPOT_IDS, type SpotId, talentsFor, TALENT_TIERS, WARDS, type ClassId, type Enemy, type EnemyType, type QuestId, type RaceId, type SimEvent } from '../shared/src/index';
import { wayTo } from './wayfinder';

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
    for (let i = 0; i < 20 * 120 && dist2(this.p.x, this.p.z, x, z) > r; i++) { this.approach(x, z); this.tick(); }
    assert.ok(dist2(this.p.x, this.p.z, x, z) <= r + 0.1, `could not reach ${x},${z}; stopped at ${this.p.x.toFixed(1)},${this.p.z.toFixed(1)}`);
  }
  private way = { x: 0, z: 0, at: 0, left: [] as { x: number; z: number }[] };
  /** One step towards something: straight at it, or round whatever turned out to stand in between. */
  approach(x: number, z: number) {
    const p = this.p, w = this.way, t = this.seconds;
    if (t - w.at >= 0.5) { if (t - w.at < 0.6 && dist2(p.x, p.z, w.x, w.z) < 1) w.left = wayTo(p.x, p.z, x, z); else if (t - w.at > 0.6) w.left = []; Object.assign(w, { x: p.x, z: p.z, at: t }); }
    while (w.left.length && dist2(p.x, p.z, w.left[0].x, w.left[0].z) < 0.6) w.left.shift();
    const to = w.left[0] ?? { x, z }; this.step(to.x, to.z);
  }
  route(...pts: [number, number][]) {
    for (const [x, z] of pts) {
      this.goto(x, z, 2.5); let fought = false;
      // Ordinary enemies are too dangerous to drag along, so whoever followed is dealt with first.
      const at = this.deaths, follows = (e: Enemy) => !e.champion && !!e.target && (e.state === 'chase' || e.state === 'windup') && dist2(this.p.x, this.p.z, e.x, e.z) < 14 && dist2(e.x, e.z, x, z) < 18 && !lineBlocked(this.p.x, this.p.y, this.p.z, e.x, e.y, e.z);
      for (const type of ['archer', 'skeleton', 'bandit', 'wolf'] as const) while (this.deaths === at && [...this.sim.enemies.values()].some((e) => e.type === type && follows(e))) { fought = true; this.kill(type, 1, follows, () => true); }
      if (fought) this.goto(x, z, 2.5);
    }
  }
  potion(kind: 'heal' | 'mana') { const i = this.p.save.bag.findIndex((s) => s && ITEMS[s.id][kind]); if (i >= 0) this.sim.handle(this.id, { c: 'use', index: i }); }
  kill(type: EnemyType, need: number, only: (e: Enemy) => boolean = (e) => !e.champion, over: () => boolean = () => false) {
    for (let n = 0; n < need; ) {
      const e = [...this.sim.enemies.values()].filter((e) => e.type === type && e.state !== 'dead' && only(e)).sort((a, b) => dist2(this.p.x, this.p.z, a.x, a.z) - dist2(this.p.x, this.p.z, b.x, b.z))[0];
      if (!e) { if (over()) return; this.tick(); continue; }
      // A careful player tops up before the next fight.
      while (this.p.save.hp < this.p.stats.maxHp * 0.85 && this.sim.time > this.p.combatUntil) this.tick();
      assert.ok(this.seconds < 8000, `${this.cls} is getting nowhere with a ${type} at ${e.x.toFixed(0)},${e.z.toFixed(0)}`); const t0 = this.seconds, d0 = this.deaths;
      while (e.state !== 'dead' && only(e) && this.seconds - t0 < 240 && this.deaths === d0) {
        const p = this.p, d = dist2(p.x, p.z, e.x, e.z), want = CLASSES[this.cls].attack === 'melee' ? 2.4 : 16;
        const danger = this.sim.hazards.find((h) => h.visible && dist2(p.x, p.z, h.x, h.z) < h.r + 0.4);
        if (danger && this.sim.time > danger.at - 1.1) {
          const a = danger.shape === 'cone' ? danger.yaw + Math.PI / 2 : Math.atan2(p.x - danger.x, p.z - danger.z + 0.01);
          this.step(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4);
          if (danger.at - this.sim.time < 0.3) this.sim.handle(this.id, { c: 'dodge' });
        } else if (d - this.sim.def(e).radius > want || lineBlocked(p.x, p.y, p.z, e.x, e.y, e.z)) this.approach(e.x, e.z);
        this.sim.handle(this.id, { c: 'target', id: e.id });
        const hurt = p.save.hp < p.stats.maxHp * 0.5, heals = (id: string) => ['healing_light', 'crimson_feast', 'natures_embrace', 'spirit_ward', 'veil_of_shadows'].includes(id);
        if (hurt) this.potion('heal');
        if (p.save.mp < p.stats.maxMp * 0.2) this.potion('mana');
        // Gifts of birth cost nothing, so they are used whenever a fight is on.
        if (d < 7) for (const slot of [4, 5]) this.sim.handle(this.id, { c: 'power', slot, target: e.id });
        for (const a of [ULTIMATES[this.cls], ...[...CLASS_ABILITIES[this.cls]].reverse()]) {
          if (!knows(p.save, a.id) || p.save.mp < a.mana) continue;
          if (heals(a.id) && !hurt) continue; if (a.id === 'blood_pact' && (hurt || p.save.mp > 40)) continue;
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
      if (!it?.slot || !canUse(it.id, this.cls) || (it.level ?? 1) > this.p.save.level) return;
      const now = this.p.save.equipment[it.slot];
      const score = (d?: (typeof ITEMS)[string]) => (d ? (d.armor ?? 0) + (d.weapon ?? 0) * 3 + (d.sta ?? 0) + (d.str ?? 0) + (d.int ?? 0) : -1);
      if (score(it) > score(now ? ITEMS[now] : undefined)) this.sim.handle(this.id, { c: 'equip', index: i });
    });
    // What nobody in this story will ever wear is left where it fell, or the bag would fill up.
    this.p.save.bag.forEach((s, i) => { if (s && ITEMS[s.id].slot && ITEMS[s.id].rarity !== 'find' && (!canUse(s.id, this.cls) || (ITEMS[s.id].level ?? 1) <= this.p.save.level)) this.sim.handle(this.id, { c: 'discard', index: i }); });
    for (const a of CLASS_ABILITIES[this.cls]) this.sim.handle(this.id, { c: 'rank', ability: a.id });
    for (const t of TALENT_TIERS) if (!this.p.save.talents[t]) this.sim.handle(this.id, { c: 'talent', id: talentsFor(this.cls, t)[this.pick].id });
  }
  talk(npc: string) { const n = NPC_BY_ID[npc]; this.goto(n.x, n.z, 3); this.sim.handle(this.id, { c: 'interact', kind: 'npc', id: npc }); this.tick(); }
  /** Finds and reads everything a quest asks for, along the given way. */
  find(...ids: SpotId[]) { for (const id of ids) { this.goto(SPOTS[id].x, SPOTS[id].z, 3); this.sim.handle(this.id, { c: 'interact', kind: 'spot', id }); assert.ok(this.p.save.found.includes(id), `${id} should be found`); } }
  /** Practises a spell on the training dummies until the lesson is satisfied. */
  practise(q: QuestId) {
    const o = QUESTS[q].objectives.findIndex((v) => v.type === 'cast'), goal = QUESTS[q].objectives[o]; if (goal?.type !== 'cast') return;
    const dummy = [...this.sim.enemies.values()].find((e) => e.type === 'dummy')!; this.goto(dummy.x, dummy.z, 2.5);
    for (let i = 0; i < 20 * 120 && this.p.save.quests[q]!.progress[o] < goal.count; i++) { for (const id of [goal.ability, CLASS_ABILITIES[this.cls][0].id]) this.sim.handle(this.id, { c: 'ability', id, target: dummy.id }); this.tick(); }
    assert.ok(this.p.save.quests[q]!.progress[o] >= goal.count, `${q} practised`);
  }
  turnin(q: QuestId) {
    assert.equal(this.p.save.quests[q]?.status, 'ready', `${q} should be ready: ${JSON.stringify(this.p.save.quests[q])}`);
    this.talk(QUESTS[q].turnIn); this.sim.handle(this.id, { c: 'turnin', quest: q, ...(QUESTS[q].choice ? { choice: this.pick as 0 | 1 } : {}) }); this.gear();
    assert.equal(this.p.save.quests[q]?.status, QUESTS[q].chapter === 'bounty' ? undefined : 'done'); const spell = taughtBy(QUESTS[q], this.cls); if (spell) assert.ok(knows(this.p.save, spell)); if (QUESTS[q].choice) assert.equal(this.p.save.quests[q]?.choice, this.pick);
  }
  accept(q: QuestId) { this.talk(QUESTS[q].giver); this.sim.handle(this.id, { c: 'accept', quest: q }); assert.equal(this.p.save.quests[q]?.status, 'active'); }
}

/** Three runs for each class, spread so that every people plays four different classes. */
for (const [i, cls] of (Object.keys(CLASSES) as ClassId[]).entries()) for (const [j, seed] of [11, 42, 99].entries()) {
  const race: RaceId = RACE_IDS[(i + j * 2) % RACE_IDS.length];
  test(`${race} ${cls} can finish the whole storyline (seed ${seed})`, () => {
    const b = new Bot(cls, seed, race, seed % 2), log: string[] = [];
    const mark = (s: string) => log.push(`${s} L${b.p.save.level} ${Math.round(b.seconds)}s d${b.deaths}`);
    b.route([8, 33]); b.sim.handle(b.id, { c: 'jump' }); b.sim.handle(b.id, { c: 'dodge' });
    const dummy = [...b.sim.enemies.values()].find((e) => e.type === 'dummy')!;
    b.goto(dummy.x, dummy.z, 2.5);
    for (let i = 0; i < 80; i++) { b.sim.handle(b.id, { c: 'ability', id: CLASS_ABILITIES[cls][0].id, target: dummy.id }); b.tick(); }
    b.route([4, 36]); b.talk('maren'); b.turnin('q1'); b.accept('q2'); mark('q1');
    // The class story runs beside the main one. Ysolde's chapel and the gate need a way round the statue.
    const letter = CALLING_LETTER[cls], five = 'tarv'.includes(letter), step = (n: number) => `${letter}${n}` as QuestId, teacher = QUESTS[step(1)].giver;
    const ways: Record<string, [number, number][]> = { ysolde: [[6, 38], [8, 52], [-7, 66]], maren: [[6, 40]], guard1: [[0, 30], [0, 16]], hakon: [[6, 38], [13, 45]], anwen: [[5, 40], [9, 41]], milo: [[4, 40], [-6, 42]], dobrava: [[4, 40], [-9, 44]] }, toTeacher = () => b.route(...ways[teacher]), fromTeacher = () => b.route(...[...ways[teacher]].reverse(), [5, 38]);
    const spots = (n: number) => { const o = QUESTS[step(n)].objectives.find((v) => v.type === 'find'); return o?.type === 'find' ? o.spots : []; };
    const learn = (n: number) => { toTeacher(); b.accept(step(n)); fromTeacher(); }, finish = (n: number) => { toTeacher(); b.turnin(step(n)); fromTeacher(); };
    /** Out of the north gate to a point and back to the square. */
    const trip = (way: [number, number][], what: () => void) => { b.route([0, 30], [0, 8], [0, 0], ...way); what(); b.route(...[...way].reverse(), [0, 0], [0, 8], [0, 30], [5, 38]); };
    // The first signs, and a word for one's own people.
    b.accept('e1'); b.route([6, 40], [-6, 42]); b.talk('milo'); b.route([-6, 42], [0, 32], [0, 14]); b.talk('guard2'); b.route([0, 14], [0, 30], [6, 40], [8, 52], [-7, 66]); b.talk('ysolde'); b.route([-7, 66], [8, 52], [6, 42]); b.turnin('e1');
    learn(1);
    const ring: [number, number][] = [[6, 40], [8, 52], [7, 64]];
    if (cls === 'soulbinder') { b.route(...ring, [-4, 72]); b.find('s1_chapel', 's1_shrine'); b.route([8, 56]); b.find('s1_square'); b.route([8, 50], [6, 40]); }
    else if (cls === 'warden') trip([], () => b.find('w1_hedge', 'w1_nest', 'w1_birch'));
    else if (cls === 'nightblade') { b.route([12, 43]); b.find('n1_post'); b.route([12, 45], [8, 52]); b.find('n1_well'); b.route([8, 52], [6, 42], [-8, 42]); b.find('n1_inn'); b.route([-8, 42], [5, 40]); }
    else if (cls === 'bloodweaver') { b.route([6, 40], [8, 52]); b.find('c1_well'); b.route([8, 52], [6, 42], [-8, 42]); b.find('c1_inn'); b.route([-8, 42], [5, 40], [0, 30]); b.find('c1_gate'); b.route([0, 30], [5, 38]); }
    else if (cls === 'templar') { b.route(...ring, [-4, 72]); b.find('t1_chapel', 't1_shrine'); b.route([8, 56]); b.find('t1_square'); b.route([8, 50], [6, 40]); }
    else if (cls === 'arcanist') { b.route([6, 40], [8, 52]); b.find('a1_well'); b.route([8, 52], [6, 42], [-6, 43]); b.find('a1_statue'); b.route([-8, 42]); b.find('a1_inn'); b.route([-8, 42], [5, 40]); }
    else if (cls === 'ranger') trip([], () => b.find('r1_thorn', 'r1_stump', 'r1_birch'));
    else { b.route([12, 43]); b.find('v1_post'); b.route([12, 45], [8, 52]); b.find('v1_well'); b.route([8, 52], [6, 40], [0, 30]); b.find('v1_gate'); b.route([0, 30], [5, 38]); }
    finish(1); mark('lesson1');
    b.route([4, 36], [0, 20], [0, 0], [30, 0]); b.kill('wolf', 5); b.route([26, 0], [0, 0], [0, 20], [4, 36]); b.turnin('q2'); mark('q2');
    learn(2); b.practise(step(2)); b.route([6, 33]); b.accept('m1');
    const east = cls === 'ranger' || cls === 'warden', north = cls === 'soulbinder';
    if (east) trip([[30, 0]], () => b.find(...spots(2))); if (north) trip([[5, -14], [-5, -38]], () => b.find(...spots(2)));
    trip([[-22, 10], [-42, 7]], () => { b.find('m1_satchel', 'm1_tracks'); if (!east && !north) b.find(...spots(2)); b.route([-52, 2], [-76, 4]); b.find('m1_order'); b.route([-76, 4], [-52, 2]); });
    b.turnin('m1'); finish(2); mark('lesson2');
    b.route([-9, 45]); b.accept('q3'); b.route([-9, 45], [0, 32], [0, 8], [-24, 10], [-52, 2], [-76, 4]);
    b.kill('bandit', 4);
    for (const i of [2, 0, 1]) { b.goto(CRATES[i].x, CRATES[i].z, 3); b.sim.handle(b.id, { c: 'interact', kind: 'crate', id: String(i) }); }
    const back: [number, number][] = [[-84, 2], [-76, 4], [-52, 2], [-24, 10], [0, 8], [0, 30]];
    b.route(...back, [-9, 45]); b.turnin('q3'); mark('q3');
    b.route([-9, 45], [6, 40]); if (five) { learn(3); b.practise(step(3)); b.route([6, 33]); trip([[5, -14], [-5, -38]], () => { if (cls === 'ranger') b.route([12, -46]); b.find(...spots(3)); b.route([-5, -40]); }); finish(3); mark('lesson3'); } b.route([6, 38], [8, 52]);
    b.route([-9, 58], [-7, 70]); b.accept('q4'); b.accept('m2'); b.route([-7, 66], [8, 52], [6, 38], [0, 30], [0, 8], [5, -14], [-5, -38], [0, -56]);
    b.kill('skeleton', 5); b.route([0, -72]); b.find('m2_first'); b.route([0, -76]); b.find('m2_second'); b.route([0, -76], [0, -98]); b.find('m2_third'); b.route([0, -98], [0, -60], [-5, -38], [5, -14], [0, 8], [0, 30], [6, 38], [8, 52], [-7, 66]); b.turnin('q4'); mark('q4');
    b.route([-7, 66], [8, 52], [6, 42]); b.turnin('m2'); b.accept('q5'); b.route([6, 38], [0, 30], [0, 8], [5, -14], [-5, -38], [0, -56], [0, -104], [0, -122], [0, -127]);
    b.kill('guardian', 1); mark('boss');
    b.goto(ALTAR.x, ALTAR.z, 3.4); b.sim.handle(b.id, { c: 'interact', kind: 'artifact', id: '0' });
    b.route([0, -156], [0, -147], [0, -125], [0, -106], [0, -60], [-5, -38], [5, -14], [0, 8], [0, 30], [5, 38]); b.turnin('q5'); mark('q5');
    assert.ok(b.p.save.level >= 6); assert.ok(b.deaths <= 6, `${b.deaths} deaths in chapter one`);

    b.accept('m3'); b.route([6, 40], [-6, 42], [-10, 44]); b.talk('dobrava'); b.route([-10, 44], [-8, 40]); b.talk('milo'); b.route([-6, 42], [6, 42], [8, 52], [-7, 66]); b.talk('ysolde'); b.route([-7, 66], [8, 52], [6, 42]); b.turnin('m3');
    // What answers, and the last step of the younger stories.
    b.route([8, 52], [-7, 66]); b.accept('e3'); b.route([-7, 66], [5, 78], [3, 100]); b.find('e3_ring'); b.route([3, 100], [5, 78], [-7, 66]); b.turnin('e3'); b.route([-7, 66], [8, 52], [6, 42]); mark('ultimate');
    if (!five) {
      learn(3); const at: Record<string, [number, number][]> = { nightblade: [[5, -14], [-5, -38], [0, -56], [0, -104], [0, -122], [0, -127]], bloodweaver: [[5, -14], [-5, -38], [0, -56], [0, -76]], soulbinder: [[5, -14], [-5, -38], [0, -56], [0, -76]], warden: [[30, 0], [66, -4], [104, -4]] };
      trip(at[cls], () => { const o = QUESTS[step(3)].objectives[0]; if (o.type === 'kill') b.kill(o.enemy, o.count); b.route(at[cls][at[cls].length - 1]); b.find(...spots(3)); }); finish(3); mark('lesson3');
    }
    const out: [number, number][] = [[6, 38], [0, 30], [0, 8], [0, 0]], home = [...out].reverse(), champion = (id: keyof typeof CHAMPIONS, type: EnemyType) => b.kill(type, 1, (e) => e.champion === id);
    /** The fourth and fifth part of a younger story: something to look for, and somebody to face. */
    const fourth = () => {
      learn(4); b.practise(step(4)); b.route([6, 33]); const [one, two, three] = spots(4);
      if (cls === 'nightblade') { trip([[30, 0]], () => b.find(one)); trip([[5, -14], [-5, -38], [12, -46]], () => b.find(two)); }
      else if (cls === 'bloodweaver') { b.route([6, 38], [12, 43]); b.find(one); b.route([12, 45], [8, 52]); b.find(two); b.route([7, 66], [-4, 72]); b.find(three); b.route([-4, 72], [7, 64], [8, 52], [6, 40]); }
      else if (cls === 'warden') trip([[30, 0]], () => { b.kill('wolf', 4); b.route([30, 0]); b.find(two); b.route([66, -4], [104, -4]); b.find(one); b.route([104, -4], [66, -4]); });
      else trip([[5, -14], [-5, -38]], () => { b.find(one); b.route([-5, -50], [0, -56], [0, -76]); b.find(two); b.route([0, -76], [0, -98]); b.find(three); b.route([0, -98], [0, -56], [-5, -40]); });
      finish(4); mark('lesson4');
    }, fifth = () => {
      learn(5); const [spot] = spots(5), o = QUESTS[step(5)].objectives.find((v) => v.type === 'champion'), way: Record<string, [number, number][]> = { nightblade: [[-22, 10]], bloodweaver: [[-22, 10]], warden: [[30, 0]], soulbinder: [[5, -14], [-5, -38], [12, -46]] }; assert.ok(o?.type === 'champion');
      trip(way[cls], () => {
        const alive = () => [...b.sim.enemies.values()].some((e) => e.champion === o.champion && e.state !== 'dead'); b.goto(SPOTS[spot].x, SPOTS[spot].z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.95) b.tick(); b.find(spot); assert.ok(alive(), 'somebody was waiting there');
        for (let tries = 0; tries < 6 && b.p.save.quests[step(5)]!.status !== 'ready'; tries++) { if (!alive()) { b.route(...out, ...way[cls]); b.goto(SPOTS[spot].x, SPOTS[spot].z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.95) b.tick(); b.sim.handle(b.id, { c: 'interact', kind: 'spot', id: spot }); } b.kill(DUELS[spot]!.type, 1, (e) => e.champion === o.champion, () => !alive()); }
        b.route(...way[cls]);
      }); finish(5); mark('duel');
    };
    // Chapter two
    b.accept('q6'); b.route(...out, [30, 0], [66, -4], [110, -4]); champion('greymaw', 'wolf'); b.route([110, -4], [66, -4], [30, 0], [5, -14], [-5, -38], [0, -56], [28, -66], [40, -110]); champion('choirmaster', 'skeleton');
    b.route([40, -110], [28, -66], [0, -56], [-5, -38], [-50, -40], [-100, -45]); champion('varrik', 'bandit'); b.route([-100, -45], [-50, -40], [-24, 5], ...home, [5, 38]); b.turnin('q6'); mark('q6'); if (!five) fourth();
    b.route([6, 38], [8, 52], [-7, 66]); b.accept('q7'); b.route([-7, 66], [8, 52], ...out);
    const ward = (i: number) => {
      for (let tries = 0; tries < 4 && !b.p.save.wards.includes(i); tries++) {
        b.goto(WARDS[i].x, WARDS[i].z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.9) b.tick();
        b.sim.handle(b.id, { c: 'interact', kind: 'ward', id: String(i) }); const group = `ward:${b.id}`;
        for (const type of WARDS[i].foes) if (b.p.ward) b.kill(type, 1, (e) => e.group === group, () => true); // One great spell can fell two of them at once.
        for (let k = 0; k < 10; k++) b.tick();
      }
      assert.ok(b.p.save.wards.includes(i), `wardstone ${i} should burn`);
    };
    b.route([5, -14], [30, -20]); ward(1); b.route([30, -20], [5, -14], [0, 4], [-24, 10], [-52, 2]); ward(0); b.route([-52, 2], [-24, 10], ...home, [6, 38], [-8, 50], [-14, 50], [-44, 54], [-66, 66]); ward(2);
    b.route([-66, 66], [-44, 54], [-14, 50], [-8, 60], [-7, 70]); b.turnin('q7'); mark('q7');
    b.route([-7, 66], [8, 52], [6, 42]); if (!five) fifth(); b.accept('m4'); trip([[5, -14]], () => { b.find('m4_ribbon', 'm4_page', 'm4_lantern'); b.route([53, -31], [28, -19]); }); b.turnin('m4'); b.accept('q8'); b.route(...out, [5, -14], [34, -20], [64, -34], [88, -46], [100, -56]);
    for (let tries = 0; tries < 5 && b.p.save.quests.q8?.status === 'active'; tries++) {
      b.goto(SEAL.x, SEAL.z, 3); while (b.p.save.hp < b.p.stats.maxHp * 0.95) b.tick();
      b.sim.handle(b.id, { c: 'interact', kind: 'seal', id: '0' }); b.kill('king', 1);
    }
    mark('king'); b.route([88, -46], [64, -34], [34, -20], [5, -14], ...home, [5, 38]); b.turnin('q8'); mark('q8'); b.route([6, 38], [8, 52], [-7, 66]); b.accept('e4'); b.route([-7, 66], [8, 52]); b.find('e4_well'); b.route([8, 52], [6, 42]); trip([[5, -14], [34, -20], [64, -34], [88, -46]], () => b.find('e4_throne')); b.turnin('e4'); b.accept('m5'); b.route([12, 42]); b.talk('hakon'); b.route([10, 42]); b.talk('anwen'); b.route([6, 40], [8, 52], [-7, 66]); b.talk('ysolde'); b.route([-7, 66], [8, 52], [6, 42]); b.turnin('m5'); mark('m5');
    // A bounty can be taken again after it is paid.
    b.accept('b1'); b.route([0, 8], [0, 0], [30, 0]); b.kill('wolf', 6); b.route([26, 0], [0, 0], [0, 8]); b.turnin('b1'); b.accept('b1'); mark('bounty');
    console.log(`${cls}/${seed}: ${log.join(' | ')} | gold ${b.p.save.gold} hp ${b.p.stats.maxHp}`);
    assert.ok(b.p.save.level >= 8); for (const a of CLASS_ABILITIES[cls]) assert.ok(knows(b.p.save, a.id)); assert.ok(knows(b.p.save, ULTIMATES[cls].id)); assert.ok(b.deaths <= 14, `${b.deaths} deaths`); assert.equal(Object.keys(b.p.save.talents).length, TALENT_TIERS.filter((t) => t <= b.p.save.level).length);
    const again = sanitizeSave(JSON.parse(JSON.stringify(b.sim.exportSave(b.id))));
    assert.deepEqual(again?.quests, b.p.save.quests); assert.deepEqual(again?.equipment, b.p.save.equipment); assert.equal(again?.level, b.p.save.level); assert.deepEqual(again?.talents, b.p.save.talents); assert.equal(again?.race, race);
  });
}

test('every people has a short story that can be walked and finished', () => {
  for (const race of RACE_IDS) {
    const b = new Bot('templar', 7, race), q = kinQuest(race), [spot, use] = q.objectives; b.p.save.quests.q1 = { status: 'done', progress: QUESTS.q1.objectives.map((o) => o.count) };
    const ways: Record<string, [number, number][]> = { anwen: [[9, 41]], maren: [[6, 40]], dobrava: [[4, 40], [-9, 44]], guard1: [[0, 30], [0, 14]], ysolde: [[6, 40], [8, 52], [-7, 66]], hakon: [[6, 38], [13, 45]] }, to = ways[q.giver], back = [...to].reverse();
    const at: Record<string, [number, number][]> = { h_lamp: [[6, 40], [8, 52], [24, 54]], h_page: [[6, 40], [8, 52], [-2, 74], [-19, 75]], h_cup: [[4, 40], [-9, 46], [-24, 50]], h_tracks: [[0, 30], [0, 6]], h_feather: [[6, 40], [8, 52], [8, 66]], h_ember: [[6, 40], [8, 52]] };
    b.route([5, 38], ...to); b.accept(q.id); b.route(...back, [5, 38]);
    if (spot.type === 'find') { const way = at[spot.spots[0]]; b.route(...way); b.find(...spot.spots); b.route(...[...way].reverse(), [5, 38]); }
    const dummy = [...b.sim.enemies.values()].find((e) => e.type === 'dummy')!; b.goto(dummy.x, dummy.z, 2.5); if (use.type === 'power') for (const slot of [4, 5]) { b.sim.handle(b.id, { c: 'power', slot, target: dummy.id }); for (let i = 0; i < 30; i++) b.tick(); }
    b.route([5, 38], ...to); b.turnin(q.id);
  }
});

test('the places of the later class steps can be walked to', () => {
  const b = new Bot('ranger', 3); b.sim.enemies.clear();
  const north: [number, number][] = [[6, 33], [0, 30], [0, 8], [0, 0]], reach = (id: SpotId, ...way: [number, number][]) => { b.route(...north, ...way); b.goto(SPOTS[id].x, SPOTS[id].z, 3); b.route(...[...way].reverse(), ...[...north].reverse()); };
  reach('t5_grave', [5, -14], [-5, -38], [0, -56], [0, -72]); reach('a5_stone', [5, -14], [-5, -38], [0, -56], [0, -76]); reach('v5_cairn', [5, -14], [-5, -38], [0, -56], [0, -98]); reach('t4_glove', [5, -14], [-5, -38], [0, -56], [0, -104], [0, -122], [0, -127]);
  b.route([5, 38]); reach('e2_stag', [30, 0], [36, 22]); reach('e2_echo', [30, 0], [36, 22], [48, 32]); reach('a4_school', [5, -14], [34, -20], [64, -34], [88, -46]); reach('r4_den', [30, 0], [66, -4]); reach('v4_ledger', [5, -14], [-5, -38], [-50, -40], [-100, -45]);
  b.route([6, 40], [8, 52], [5, 78], [3, 100]); b.goto(SPOTS.r5_seed.x, SPOTS.r5_seed.z, 3);
});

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

test('every chest, crate, story spot and spawn stands on open ground', () => {
  const sim = new GameSim(1);
  for (const c of [...CHESTS, ...CRATES, ...SPOT_IDS.map((id) => SPOTS[id])]) { const r = resolveCircle(c.x, heightAt(c.x, c.z), c.z, 0.4); assert.ok(!r.hit, `blocked: ${JSON.stringify([c.x, c.z])}`); }
  for (const e of sim.enemies.values()) { const r = resolveCircle(e.x, e.y, e.z, 0.4); assert.ok(!r.hit, `spawn blocked: ${e.type} ${e.x},${e.z}`); }
});
