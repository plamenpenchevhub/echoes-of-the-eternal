import { dist2, makeRng, TAU, type Rng } from '../math';
import type { RoomKind } from '../data/delve';
import type { Collider } from './layout';
import { DELVE_FLOOR, DELVE_SLOT, DELVE_X } from './terrain';

/**
 * Rooms of the Restless Deep. A room follows from its seed and kind alone, so the simulation and every
 * screen build the same one. Each run has a slot of its own, far away from the world.
 */
const CELL = 4, W = 11, H = 9;
export const ROOM_HALF_X = (W * CELL) / 2, ROOM_HALF_Z = (H * CELL) / 2, DELVE_CEIL = DELVE_FLOOR + 7.5;
export const slotX = (slot: number) => DELVE_X + slot * DELVE_SLOT;

export interface RoomWall { x: number; z: number; hx: number; hz: number; /** Side that faces the room. */ nx: number; nz: number }
export interface DelveRoom {
  slot: number; walls: RoomWall[]; floors: { x: number; z: number }[]; blocks: { x: number; z: number; hx: number; hz: number }[]; pillars: { x: number; z: number; r: number }[]; tombs: { x: number; z: number; rot: number }[];
  /** Where the player comes in, the middle, and up to three doors. `yaw` faces the room. */
  start: { x: number; z: number; yaw: number }; heart: { x: number; z: number }; doors: { x: number; z: number; yaw: number }[];
  /** One byte for each square metre: 1 where somebody can stand. */ walk: Uint8Array;
}
export const FLOOR_CELL = CELL, WALK_W = W * CELL, WALK_H = H * CELL;
type Fill = (i0: number, i1: number, j0: number, j1: number, on?: boolean) => void;

/** Each shape fills squares of the plan. j = 0 is the far side. */
const SHAPES: ((f: Fill, r: (lo: number, hi: number) => number) => void)[] = [
  (f, r) => { const w = r(6, 9), h = r(5, 7); f(5 - (w >> 1), 5 - (w >> 1) + w - 1, 4 - (h >> 1), 4 - (h >> 1) + h - 1); },
  (f, r) => { const a = r(3, 5), b = r(3, 4); f(5 - (a >> 1), 5 - (a >> 1) + a - 1, 0, 8); f(1, 9, 4 - (b >> 1), 4 - (b >> 1) + b - 1); },
  (f, r) => { const a = r(4, 5); f(1, a, 0, 8); f(1, 9, 8 - r(3, 4), 8); if (r(0, 1)) f(6, 9, 1, 3); if (r(0, 1)) f(a, 6, 2, 2); },
  (f, r) => { f(0, 10, 0, r(3, 4)); const a = r(3, 5); f(5 - (a >> 1), 5 - (a >> 1) + a - 1, 0, 8); },
  (f, r) => { f(1, 9, 0, 8); const w = r(1, 2); f(5 - w, 5 + w, 3, 5, false); },
  (f, r) => { f(1, 9, 5, 8); f(r(1, 2), r(8, 9), 0, 3); const g = r(2, 6); f(g, g + 1, 4, 4); if (r(0, 1)) f(8, 9, 4, 4); },
  (f, r) => { const h = r(3, 4); f(0, 4, 8 - h, 8); f(3, 7, 3, 6); f(6, 10, 0, r(3, 4)); },
  (f) => { f(3, 7, 0, 8); f(2, 8, 1, 7); f(1, 9, 2, 6); },
];
const OPEN = SHAPES.length - 1;

function attempt(rng: Rng, kind: RoomKind, ox: number, slot: number): DelveRoom | null {
  const r = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1)), plan = new Uint8Array(W * H), small = kind === 'rest' || kind === 'shrine' || kind === 'threshold', flip = rng() < 0.5;
  const fill: Fill = (i0, i1, j0, j1, on = true) => { for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) plan[j * W + (flip ? W - 1 - i : i)] = on ? 1 : 0; };
  if (small) { const w = r(4, 6), h = r(4, 5); fill(5 - (w >> 1), 5 - (w >> 1) + w - 1, 4 - (h >> 1), 4 - (h >> 1) + h - 1); if (rng() < 0.6) fill(4, 6, 1, 7); } else if (kind === 'boss') { if (rng() < 0.5) SHAPES[OPEN](fill, r); else fill(1, 9, 1, 8); } else {
    SHAPES[r(0, SHAPES.length - 1)](fill, r);
    // A nook or two along the edge, so that even the same shape is rarely the same room.
    for (let k = r(1, 3); k > 0; k--) { const i = r(0, W - 2), j = r(0, H - 2), here = [i, i + 1].flatMap((a) => [j, j + 1].map((b) => plan[b * W + a])), on = here.reduce((a, b) => a + b, 0); if (on > 0 && on < 4) for (const a of [i, i + 1]) for (const b of [j, j + 1]) plan[b * W + a] = 1; }
  }
  const full = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && plan[j * W + i] === 1, X = (i: number) => ox - ROOM_HALF_X + i * CELL, Z = (j: number) => -ROOM_HALF_Z + j * CELL;
  const floors: DelveRoom['floors'] = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (full(i, j)) floors.push({ x: X(i) + CELL / 2, z: Z(j) + CELL / 2 });

  // Walls stand outside the filled squares. Neighbouring stretches are joined.
  const walls: RoomWall[] = [];
  for (const s of [-1, 1]) {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (!full(i, j) || full(i, j + s)) continue; let e = i; while (full(e + 1, j) && !full(e + 1, j + s)) e++; walls.push({ x: (X(i) + X(e + 1)) / 2, z: (s < 0 ? Z(j) - 0.5 : Z(j + 1) + 0.5), hx: (X(e + 1) - X(i)) / 2, hz: 0.5, nx: 0, nz: -s }); i = e; }
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { if (!full(i, j) || full(i + s, j)) continue; let e = j; while (full(i, e + 1) && !full(i + s, e + 1)) e++; walls.push({ x: (s < 0 ? X(i) - 0.5 : X(i + 1) + 0.5), z: (Z(j) + Z(e + 1)) / 2, hx: 0.5, hz: (Z(e + 1) - Z(j)) / 2, nx: -s, nz: 0 }); j = e; }
  }

  // The way in is on the near side, the doors as far from it as the shape allows.
  let last = H - 1; while (![...Array(W).keys()].some((i) => full(i, last))) last--;
  const row = [...Array(W).keys()].filter((i) => full(i, last)), si = row[Math.floor(row.length / 2)], start = { x: X(si) + CELL / 2, z: Z(last + 1) - (full(si, last - 1) ? 5 : 2.5), yaw: Math.PI };
  const spots: DelveRoom['doors'] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (!full(i, j)) continue; const x = X(i) + CELL / 2, z = Z(j) + CELL / 2; if (!full(i, j - 1)) spots.push({ x, z: Z(j), yaw: 0 }); if (!full(i - 1, j)) spots.push({ x: X(i), z, yaw: Math.PI / 2 }); if (!full(i + 1, j)) spots.push({ x: X(i + 1), z, yaw: -Math.PI / 2 }); }
  const doors: DelveRoom['doors'] = [], far = spots.map((d) => ({ d, s: dist2(d.x, d.z, start.x, start.z) + (d.yaw === 0 ? 7 : 0) + rng() * 5 })).sort((a, b) => b.s - a.s);
  for (const { d } of far) { if (doors.length === 3) break; if (dist2(d.x, d.z, start.x, start.z) < 9 || doors.some((o) => dist2(o.x, o.z, d.x, d.z) < 6.5)) continue; doors.push(d); }
  if (doors.length < 3) return null;
  doors.sort((a, b) => a.x - b.x || a.z - b.z);
  const mid = floors.reduce((a, f) => ({ x: a.x + f.x / floors.length, z: a.z + f.z / floors.length }), { x: 0, z: 0 }), heart = { ...[...floors].sort((a, b) => dist2(a.x, a.z, mid.x, mid.z) - dist2(b.x, b.z, mid.x, mid.z))[0] };
  if (dist2(heart.x, heart.z, start.x, start.z) < 4.5) return null;

  // What stands in it
  const blocks: DelveRoom['blocks'] = [], pillars: DelveRoom['pillars'] = [], tombs: DelveRoom['tombs'] = [];
  const free = (x: number, z: number, pad: number) => dist2(x, z, start.x, start.z) > pad + 4 && dist2(x, z, heart.x, heart.z) > pad + 2.6 && doors.every((d) => dist2(x, z, d.x, d.z) > pad + 3) && [...blocks, ...tombs, ...pillars].every((o) => dist2(x, z, o.x, o.z) > pad + 3.4);
  const inside = (x: number, z: number) => { const i = Math.floor((x - ox + ROOM_HALF_X) / CELL), j = Math.floor((z + ROOM_HALF_Z) / CELL); return full(i, j); };
  // Never a gap that is too narrow to walk through, because somebody would get caught in it. This much always leaves a square of the map below open.
  const GAP = 2.4;
  const taken = () => [...blocks, ...pillars.map((p) => ({ ...p, hx: p.r, hz: p.r })), ...tombs.map((t) => ({ ...t, hx: 1.5, hz: 1.5 }))];
  const roomy = (x: number, z: number, hx: number, hz: number) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => inside(x + a * (hx + GAP), z + b * (hz + GAP)))) && taken().every((o) => Math.abs(o.x - x) > o.hx + hx + GAP || Math.abs(o.z - z) > o.hz + hz + GAP);
  if (kind === 'boss') { const n = r(4, 6), turn = rng() * TAU; for (let k = 0; k < n; k++) { const a = turn + (k / n) * TAU, x = heart.x + Math.sin(a) * 9.5, z = heart.z + Math.cos(a) * 8.5; if (floors.some((f) => Math.abs(f.x - x) < 2 && Math.abs(f.z - z) < 2) && free(x, z, 0.4)) pillars.push({ x, z, r: 0.8 }); } }
  else for (let k = 0, want = small ? r(1, 3) : r(3, 8); k < 70 && want > 0; k++) {
    const f = floors[Math.floor(rng() * floors.length)], x = f.x + (rng() - 0.5) * 2.4, z = f.z + (rng() - 0.5) * 2.4, what = rng(); if (!free(x, z, small ? 0 : 0.6)) continue;
    const u = rng(), v = rng(), pillar = what < 0.45, tomb = !pillar && (what < 0.75 || small), hx = pillar ? 0.6 + u * 0.4 : tomb ? 1.5 : 0.8 + u * 1.1, hz = pillar ? hx : tomb ? 1.5 : 0.8 + v * 1.1; if (!roomy(x, z, hx, hz)) continue; want--;
    if (pillar) pillars.push({ x, z, r: hx }); else if (tomb) tombs.push({ x, z, rot: Math.floor(u * 4) * (Math.PI / 2) }); else blocks.push({ x, z, hx, hz });
  }

  // Everything has to be within reach.
  const walk = new Uint8Array(WALK_W * WALK_H), seen = new Uint8Array(WALK_W * WALK_H), PAD = 0.7;
  for (let j = 0; j < WALK_H; j++) for (let i = 0; i < WALK_W; i++) {
    const x = ox - ROOM_HALF_X + i + 0.5, z = -ROOM_HALF_Z + j + 0.5;
    if ([[PAD, PAD], [-PAD, PAD], [PAD, -PAD], [-PAD, -PAD]].some(([a, b]) => !inside(x + a, z + b)) || pillars.some((p) => dist2(p.x, p.z, x, z) < p.r + PAD) || blocks.some((b) => Math.abs(b.x - x) < b.hx + PAD && Math.abs(b.z - z) < b.hz + PAD) || tombs.some((t) => dist2(t.x, t.z, x, z) < 1.5 + PAD)) continue;
    walk[j * WALK_W + i] = 1;
  }
  const at = (x: number, z: number) => Math.floor(z + ROOM_HALF_Z) * WALK_W + Math.floor(x - ox + ROOM_HALF_X), queue = [at(start.x, start.z)]; if (!walk[queue[0]]) return null; seen[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) for (const d of [1, -1, WALK_W, -WALK_W]) { const n = queue[q] + d; if (walk[n] && !seen[n]) { seen[n] = 1; queue.push(n); } }
  const total = walk.reduce((a, b) => a + b, 0); if (queue.length < total * 0.97 || !seen[at(heart.x, heart.z)] || doors.some((d) => !seen[at(d.x + Math.sin(d.yaw) * 1.6, d.z + Math.cos(d.yaw) * 1.6)])) return null;
  return { slot, walls, floors, blocks, pillars, tombs, start, heart, doors, walk: seen };
}

const known = new Map<string, DelveRoom>();
export function delveRoom(seed: number, n: number, kind: RoomKind, slot: number): DelveRoom {
  const key = `${seed}:${n}:${kind}:${slot}`; let room = known.get(key) ?? null; if (room) return room;
  const rng = makeRng((Math.imul(seed + 1, 2654435761) ^ Math.imul(n + 1, 40503)) >>> 0);
  while (!room) room = attempt(rng, kind, slotX(slot), slot);
  if (known.size > 24) known.delete(known.keys().next().value!); known.set(key, room); return room;
}
export function roomColliders(r: DelveRoom): Collider[] {
  const y0 = DELVE_FLOOR - 0.5, y1 = DELVE_CEIL;
  return [
    // Thicker than they look, outwards, so that nothing is ever pushed out through one.
    ...r.walls.map((w): Collider => ({ k: 'box', x: w.x - w.nx * 1.4, z: w.z - w.nz * 1.4, hx: w.nx ? 1.9 : w.hx, hz: w.nz ? 1.9 : w.hz, rot: 0, y0, y1 })), ...r.blocks.map((b): Collider => ({ k: 'box', ...b, rot: 0, y0, y1 })),
    ...r.pillars.map((p): Collider => ({ k: 'cyl', ...p, y0, y1 })), ...r.tombs.map((t): Collider => ({ k: 'box', x: t.x, z: t.z, hx: 0.9, hz: 1.5, rot: t.rot, y0, y1: DELVE_FLOOR + 1.1 })),
  ];
}
/** Which of the three places are used when there are fewer doors. */
export const doorPlaces = (r: DelveRoom, n: number) => (n === 1 ? [r.doors[1]] : n === 2 ? [r.doors[0], r.doors[2]] : r.doors);
const index = (r: DelveRoom, x: number, z: number) => { const i = Math.floor(x - slotX(r.slot) + ROOM_HALF_X), j = Math.floor(z + ROOM_HALF_Z); return i < 0 || j < 0 || i >= WALK_W || j >= WALK_H ? -1 : j * WALK_W + i; };
export const standable = (r: DelveRoom, x: number, z: number) => { const i = index(r, x, z); return i >= 0 && r.walk[i] === 1; };
/** Whether a point lies on the floor of the room at all, up to its walls. */
export const onFloor = (r: DelveRoom, x: number, z: number, pad = 0.3) => r.floors.some((f) => Math.abs(f.x - x) <= CELL / 2 + pad && Math.abs(f.z - z) <= CELL / 2 + pad);
/** Every square metre somebody can stand on. */
export function* squares(r: DelveRoom) { for (let k = 0; k < r.walk.length; k++) if (r.walk[k]) yield { x: slotX(r.slot) - ROOM_HALF_X + (k % WALK_W) + 0.5, z: -ROOM_HALF_Z + Math.floor(k / WALK_W) + 0.5 }; }
/** Steps to a point from everywhere, so that enemies find the way round corners. */
export function flowTo(r: DelveRoom, x: number, z: number): Uint16Array {
  const far = new Uint16Array(r.walk.length).fill(65535); let from = index(r, x, z);
  if (from < 0 || !r.walk[from]) {
    // Pressed against something: count from the nearest open square on this side of it.
    const shut = (px: number, pz: number) => !onFloor(r, px, pz, 0) || r.blocks.some((b) => Math.abs(b.x - px) < b.hx && Math.abs(b.z - pz) < b.hz), near = [...squares(r)].map((s) => ({ ...s, d: dist2(s.x, s.z, x, z) })).sort((a, b) => a.d - b.d).slice(0, 12);
    const s = near.find((n) => !Array.from({ length: 15 }, (_, i) => (i + 1) / 16).some((u) => shut(x + (n.x - x) * u, z + (n.z - z) * u))) ?? near[0]; from = index(r, s.x, s.z);
  }
  const q = [from]; far[from] = 0; for (let i = 0; i < q.length; i++) for (const d of [1, -1, WALK_W, -WALK_W]) { const n = q[i] + d; if (r.walk[n] && far[n] === 65535) { far[n] = far[q[i]] + 1; q.push(n); } }
  return far;
}
/** The next point on the way, a step or two ahead, or null when already there. */
export function follow(r: DelveRoom, flow: Uint16Array, x: number, z: number): { x: number; z: number } | null {
  let k = index(r, x, z); if (k < 0) return null; const at = (n: number) => ({ x: slotX(r.slot) - ROOM_HALF_X + (n % WALK_W) + 0.5, z: -ROOM_HALF_Z + Math.floor(n / WALK_W) + 0.5 });
  if (flow[k] === 65535) {
    // Pressed against something: back to the nearest open square first.
    const far = (n: number) => { const c = at(n); return dist2(c.x, c.z, x, z); }, near = [-1, 1, WALK_W, -WALK_W, WALK_W + 1, WALK_W - 1, 1 - WALK_W, -WALK_W - 1].map((d) => k + d).filter((n) => flow[n] < 65535).sort((a, b) => far(a) - far(b))[0]; if (near !== undefined) return at(near);
    return [...squares(r)].filter((q) => flow[index(r, q.x, q.z)] < 65535).sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0] ?? null;
  }
  const down = (n: number) => [1, -1, WALK_W, -WALK_W].find((d) => flow[n + d] < flow[n]); if (flow[k] < 2) return null; const next = down(k); if (next === undefined) return null;
  // Two steps at once only straight ahead, because across a corner there may be a pillar; but never a point that is as good as reached.
  k += next; if (flow[k + next] < flow[k]) k += next; else { const p = at(k), more = down(k); if (more !== undefined && dist2(p.x, p.z, x, z) < 0.7) k += more; } return at(k);
}
