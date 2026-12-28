import { GameSim, type CharacterSave, type Command, type Frame } from '@echoes/shared';
import { writeSave } from '../persistence/localSaves';
import type { Transport } from './Transport';

const STEP = 1 / 30, AUTOSAVE = 10;
/** Runs the full simulation inside the browser tab. No server needed. */
export class LocalTransport implements Transport {
  readonly online = false; readonly delay = STEP * 1.5; readonly playerId: string;
  onFrame: (f: Frame) => void = () => {}; onClosed: (reason: string) => void = () => {};
  readonly sim = new GameSim();
  private acc = 0; private paused = false; private sinceSelf = 1; private sinceSave = 0; private unload = () => this.save();

  constructor(save: CharacterSave) {
    this.playerId = save.id; this.sim.addPlayer(save);
    window.addEventListener('pagehide', this.unload); document.addEventListener('visibilitychange', this.unload);
  }
  send(c: Command) { if (!this.paused || c.c === 'chat' || c.c === 'fate' || c.c === 'curse' || c.c === 'delve') this.sim.handle(this.playerId, c); }
  /** Called every frame, so it only saves at the moment the game stops. */
  setPaused(p: boolean) { if (p === this.paused) return; this.paused = p; if (p) this.save(); }
  update(dt: number) {
    if (this.paused) { this.flush(false); return; }
    this.acc = Math.min(this.acc + dt, 0.25); this.sinceSave += dt;
    let stepped = false;
    while (this.acc >= STEP) { this.sim.step(STEP); this.acc -= STEP; this.sinceSelf += STEP; stepped = true; }
    this.flush(stepped);
    if (this.sinceSave > AUTOSAVE) this.save();
  }
  private flush(stepped: boolean) {
    const p = this.sim.players.get(this.playerId)!, out = this.sim.drain();
    if (!stepped && !out.length && !p.dirty) return;
    const withSelf = p.dirty || this.sinceSelf > 0.25;
    if (withSelf) { p.dirty = false; this.sinceSelf = 0; }
    this.onFrame({ snap: this.sim.snapshot(), self: withSelf ? this.sim.self(this.playerId)! : undefined, events: out.map((o) => o.ev) });
  }
  save() { this.sinceSave = 0; const s = this.sim.exportSave(this.playerId); if (s) writeSave(s); }
  /** Leaving the world also gives back the player's rooms in the Deep, which the next game may need. */
  async dispose() { this.save(); this.sim.removePlayer(this.playerId); window.removeEventListener('pagehide', this.unload); document.removeEventListener('visibilitychange', this.unload); }
}
