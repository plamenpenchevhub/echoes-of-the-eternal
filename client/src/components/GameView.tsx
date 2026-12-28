import { useEffect, useRef, type MouseEvent } from 'react';
import { Engine } from '../game/core/Engine';
import { LocalTransport } from '../game/network/LocalTransport';
import { ask, connect, SocketTransport } from '../game/network/SocketTransport';
import type { Transport } from '../game/network/Transport';
import { bridge, resetPlay, useGame, type Session } from '../stores/game';
import { GraphicsTestPanel, Hud } from './Hud';
import { Windows } from './Windows';

async function open(s: Session): Promise<Transport> {
  if (s.mode === 'local') return new LocalTransport(s.save);
  const sock = await connect(), { playerId } = await ask<{ playerId: string }>((a) => sock.emit('enter', { id: s.id }, a)); return new SocketTransport(sock, playerId);
}

/** Hosts the canvas, starts the engine, and shows load progress or a readable error. */
export function GameView() {
  const canvas = useRef<HTMLCanvasElement>(null), overlay = useRef<HTMLDivElement>(null), playing = useGame((s) => s.screen === 'playing'), loading = useGame((s) => s.loading);
  useEffect(() => {
    let live = true, engine: Engine | null = null; const { session, set } = useGame.getState(); if (!session) { set({ screen: 'characters' }); return; } resetPlay(); set({ loading: { label: 'Waking the old stones', value: 0 } });
    const leave = async (error: string | null = null) => { if (!live) return; live = false; await engine?.dispose(); resetPlay(); set({ screen: 'characters', session: null, error, account: error && session.mode === 'online' ? null : useGame.getState().account }); }; bridge.leave = () => leave();
    void (async () => {
      try {
        const net = await open(session); if (!live) { await net.dispose(); return; } net.onClosed = (r) => void leave(r); engine = new Engine(canvas.current!, overlay.current!, net);
        if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { __engine: engine, __game: useGame });
        await engine.load((label, value) => set({ loading: { label, value } })); if (!live) return; engine.start(); set({ screen: 'playing' }); useGame.getState().log('Welcome to Eldoria. Press Esc for the menu and the full list of controls.', 'system');
      } catch (e) { if (!live) return; console.warn('Could not start the game', e); await leave(/webgl/i.test(String(e)) ? 'Your browser could not start WebGL. Turn on hardware acceleration and try again.' : `The game could not start: ${e instanceof Error ? e.message : e}`); }
    })();
    return () => { if (live) { live = false; void engine?.dispose(); } };
  }, []);
  // A button keeps the focus after a click, and then Space and Enter would press it again instead of jumping or opening the chat.
  const letGo = (e: MouseEvent) => { if (e.detail && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); };
  return <div className="game" onClick={letGo}><canvas ref={canvas} className="world" /><div ref={overlay} className="overlay" />{playing ? <><Hud /><Windows /><GraphicsTestPanel /></> : <div className="loading"><h2>{loading.label}</h2><div className="bar"><i style={{ transform: `scaleX(${loading.value})` }} /></div></div>}</div>;
}
