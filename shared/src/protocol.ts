import type { CharacterSummary, Command, Outgoing, SelfState, Snapshot, Appearance } from './sim/types';
import type { ClassId, RaceId } from './data/progression';

/** Socket.IO contract. Local play uses the same Command, Snapshot and event types without a socket. */
export type Ack<T> = (r: { ok: true; data: T } | { ok: false; error: string }) => void;
export interface ClientToServer {
  register: (d: { name: string; password: string }, ack: Ack<{ token: string }>) => void;
  login: (d: { name: string; password: string }, ack: Ack<{ token: string }>) => void;
  resume: (d: { token: string }, ack: Ack<{ name: string }>) => void;
  characters: (ack: Ack<CharacterSummary[]>) => void;
  createCharacter: (d: { name: string; race?: RaceId; cls: ClassId; appearance: Appearance }, ack: Ack<CharacterSummary>) => void;
  deleteCharacter: (d: { id: string }, ack: Ack<null>) => void;
  enter: (d: { id: string }, ack: Ack<{ playerId: string }>) => void;
  leave: (ack: Ack<null>) => void;
  cmd: (c: Command) => void;
}
export interface ServerToClient {
  frame: (f: Frame) => void;
  kicked: (reason: string) => void;
}
export interface Frame { snap: Snapshot; self?: SelfState; events: Outgoing['ev'][] }
export const SERVER_PORT = 8787;
