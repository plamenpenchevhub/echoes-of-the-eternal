import type { Collider } from './layout';
import { worldLayout } from './layout';
import { DELVE_SLOT, DELVE_X, inDelve } from './terrain';
import { homeOf, inHome } from './homeland';
import { homeLayout } from './homeLayout';
import type { RaceId } from '../data/races';

/** 2D collision queries for the headless simulation, backed by a uniform grid. */
const CELL = 8, slotAt = (x: number) => Math.round((x - DELVE_X) / DELVE_SLOT);
let hash: Map<number, Collider[]> | null = null;
const key = (i: number, j: number) => (i + 500) * 1000 + (j + 500);

const sorted = (list: Collider[]) => {
  const hash = new Map<number, Collider[]>();
  for (const c of list) {
    const r = c.k === 'cyl' ? c.r : Math.hypot(c.hx, c.hz);
    for (let i = Math.floor((c.x - r - 1.5) / CELL); i <= Math.floor((c.x + r + 1.5) / CELL); i++)
      for (let j = Math.floor((c.z - r - 1.5) / CELL); j <= Math.floor((c.z + r + 1.5) / CELL); j++) {
        const k = key(i, j);
        const b = hash.get(k);
        if (b) b.push(c); else hash.set(k, [c]);
      }
  }
  return hash;
};
const buckets = () => (hash ??= sorted(worldLayout().colliders));
/** The homelands are only looked at once somebody lives there. */
const homes = new Map<RaceId, Map<number, Collider[]>>();
const homeBuckets = (race: RaceId) => { let h = homes.get(race); if (!h) homes.set(race, (h = sorted(homeLayout(race).colliders))); return h; };
/** Colliders of rooms that come and go, by slot. */
const rooms = new Map<number, Collider[]>();
export function setRoomColliders(slot: number, list: Collider[] | null) { if (list) rooms.set(slot, list); else rooms.delete(slot); }
/** Takes a free place for a new run. Shared by every simulation in this process, because the colliders are. */
export function claimSlot(): number { let s = 0; while (rooms.has(s)) s++; rooms.set(s, []); return s; }
const near = (x: number, z: number) => inDelve(x) ? rooms.get(slotAt(x)) ?? [] : (inHome(x) ? homeBuckets(homeOf(x)!) : buckets()).get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

/** Pushes a circle out of every collider it overlaps. */
export function resolveCircle(x: number, y: number, z: number, r: number): { x: number; z: number; hit: boolean } {
  let hit = false;
  for (const c of near(x, z)) {
    if (y + 1.6 < c.y0 || y + 0.4 > c.y1) continue;
    if (c.k === 'cyl') {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m) { const s = m / (d || 1e-4); x = c.x + (d ? dx : 1e-4) * s; z = c.z + dz * s; hit = true; }
    } else {
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot), dx = x - c.x, dz = z - c.z;
      let lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
      const ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d >= r) continue;
      if (d > 1e-5) { lx = qx + (ex / d) * r; lz = qz + (ez / d) * r; }
      else if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (c.hx + r);
      else lz = Math.sign(lz || 1) * (c.hz + r);
      x = c.x + lx * cs + lz * sn; z = c.z - lx * sn + lz * cs; hit = true;
    }
  }
  return { x, z, hit };
}

/** True when a wall or building blocks the straight line between two points. Trees and props do not block. */
export function lineBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, shrink = 0): boolean {
  const len = Math.hypot(bx - ax, bz - az);
  const seen = new Set<Collider>();
  const steps = Math.max(1, Math.ceil(len / 4));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    for (const c of near(ax + (bx - ax) * t, az + (bz - az) * t)) {
      if (c.k !== 'box' || seen.has(c)) continue;
      seen.add(c);
      const eye = Math.min(ay, by) + 1.4;
      if (c.y1 < eye || c.y0 > Math.max(ay, by) + 1.4) continue;
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      const px = (ax - c.x) * cs - (az - c.z) * sn, pz = (ax - c.x) * sn + (az - c.z) * cs;
      const qx = (bx - c.x) * cs - (bz - c.z) * sn, qz = (bx - c.x) * sn + (bz - c.z) * cs;
      let t0 = 0, t1 = 1, ok = true;
      for (const [p, q, h] of [[px, qx, c.hx - shrink], [pz, qz, c.hz - shrink]] as const) {
        const d = q - p;
        if (h <= 0) { ok = false; break; }
        if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) { ok = false; break; } continue; }
        const u = (-h - p) / d, v = (h - p) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (ok && t0 < t1) return true;
    }
  }
  return false;
}
