import type { ClientToServer, Command, Frame, ServerToClient, Ack } from '@echoes/shared';
import { io, type Socket } from 'socket.io-client';
import type { Transport } from './Transport';

export type GameSocket = Socket<ServerToClient, ClientToServer>;
let socket: GameSocket | null = null;

/** Opens the connection, or reuses it. In development Vite proxies /socket.io to the game server. */
export function connect(): Promise<GameSocket> {
  if (socket?.connected) return Promise.resolve(socket);
  socket?.close();
  const s: GameSocket = (socket = io({ transports: ['websocket', 'polling'], reconnection: false, timeout: 5000 }));
  return new Promise((ok, fail) => {
    s.once('connect', () => ok(s));
    s.once('connect_error', () => { s.close(); fail(new Error('Cannot reach the game server. Start it with "npm run dev:server", or play solo.')); });
  });
}
export function disconnect() { socket?.close(); socket = null; }
/** Turns an acknowledgement callback into a promise that times out. */
export function ask<T>(send: (ack: Ack<T>) => void): Promise<T> {
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('The server did not answer.')), 8000);
    send((r) => { clearTimeout(timer); if (r.ok) ok(r.data); else fail(new Error(r.error)); });
  });
}

/** Plays on the Node server, which runs the same simulation for everyone. */
export class SocketTransport implements Transport {
  readonly online = true; readonly delay = 0.13;
  onFrame: (f: Frame) => void = () => {}; onClosed: (reason: string) => void = () => {};
  private frame = (f: Frame) => this.onFrame(f); private gone = () => this.onClosed('The connection to the server was lost. Your character is saved there.'); private kicked = (r: string) => this.onClosed(r);
  constructor(private s: GameSocket, readonly playerId: string) { s.on('frame', this.frame); s.on('disconnect', this.gone); s.on('kicked', this.kicked); }
  send(c: Command) { this.s.emit('cmd', c); }
  update() {}
  setPaused() {}
  save() {}
  async dispose() { this.s.off('frame', this.frame); this.s.off('disconnect', this.gone); this.s.off('kicked', this.kicked); if (this.s.connected) await ask<null>((a) => this.s.emit('leave', a)).catch(() => null); }
}
