import type { Command, Frame } from '@echoes/shared';

/** The game client talks to a simulation through this, whether it runs here or on a server. */
export interface Transport {
  readonly online: boolean;
  /** Seconds that rendering runs behind the newest snapshot, so movement can be interpolated. */
  readonly delay: number;
  readonly playerId: string;
  onFrame: (f: Frame) => void;
  onClosed: (reason: string) => void;
  send(c: Command): void;
  update(dt: number): void;
  setPaused(p: boolean): void;
  save(): void;
  dispose(): Promise<void>;
}
