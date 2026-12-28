/** Keyboard and mouse state. UI elements stop mouse events before they reach the canvas. */
export class Input {
  private keys = new Set<string>(); private fresh = new Set<string>();
  private dx = 0; private dy = 0; private wheel = 0; private moved = 0; private downAt = 0;
  leftHeld = false; rightHeld = false; mouse = { x: -1, y: -1, over: false };
  onClick: ((x: number, y: number) => void) | null = null;
  onKey: ((code: string, e: KeyboardEvent) => void) | null = null;
  private off: (() => void)[] = [];

  constructor(el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    on(window, 'keydown', (e) => {
      if (Input.typing(e.target)) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'].includes(e.code)) e.preventDefault();
      // Enter presses a focused button. Otherwise it opens the chat, and must not go on to send the empty line at once.
      if (e.code === 'Enter') { if (e.target instanceof HTMLButtonElement) return; e.preventDefault(); }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      this.keys.add(e.code); this.fresh.add(e.code); this.onKey?.(e.code, e);
    });
    // macOS sends no key-up for a key let go while Command is held, which would leave the player running.
    on(window, 'keyup', (e) => { if (e.key === 'Meta') this.release(); else this.keys.delete(e.code); });
    on(window, 'blur', () => this.release());
    on(el, 'contextmenu', (e) => e.preventDefault());
    on(el, 'pointerdown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (e.button === 0) this.leftHeld = true; if (e.button === 2) this.rightHeld = true;
      this.moved = 0; this.downAt = e.timeStamp; try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    on(el, 'pointermove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, over: true };
      if (!this.leftHeld && !this.rightHeld) return;
      this.moved += Math.abs(e.movementX) + Math.abs(e.movementY); if (this.moved < 4) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    on(el, 'pointerleave', () => { this.mouse.over = false; });
    on(window, 'pointerup', (e) => {
      const wasLeft = this.leftHeld; if (e.button === 0) this.leftHeld = false; if (e.button === 2) this.rightHeld = false;
      if (e.button === 0 && wasLeft && this.moved < 6 && e.timeStamp - this.downAt < 450) this.onClick?.(e.clientX, e.clientY);
    });
    on(window, 'pointercancel', () => this.release());
    on(el, 'wheel', (e) => { e.preventDefault(); this.wheel += Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 30 : 1))); }, { passive: false });
  }
  /** True for fields that take text. Sliders and tick boxes leave the game's keys alone. */
  static typing(t: EventTarget | null) { return t instanceof HTMLElement && ((t instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(t.type)) || t.tagName === 'TEXTAREA' || t.isContentEditable); }
  get dragging() { return (this.leftHeld || this.rightHeld) && this.moved >= 4; }
  down(code: string) { return this.keys.has(code); }
  /** True once per key press. */
  pressed(code: string) { return this.fresh.has(code); }
  /** Does what one press of a key does, for buttons on the screen. */
  tap(code: string) { this.fresh.add(code); }
  takeLook() { const o = { dx: this.dx, dy: this.dy, wheel: this.wheel }; this.dx = this.dy = this.wheel = 0; return o; }
  endFrame() { this.fresh.clear(); }
  release() { this.keys.clear(); this.fresh.clear(); this.leftHeld = this.rightHeld = false; }
  dispose() { this.off.forEach((f) => f()); }
}
