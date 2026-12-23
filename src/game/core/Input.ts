/** Keyboard and touch both resolve to the same intents. */
export interface Intents { throttle: number; brake: number; steer: number; handbrake: boolean; horn: boolean }
export type Action = 'camera' | 'reset' | 'pause' | 'map' | 'weather' | 'time';

const HELD: Record<string, keyof Input['keys']> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', KeyH: 'horn',
};
const PRESS: Record<string, Action> = { KeyC: 'camera', KeyR: 'reset', Escape: 'pause', KeyP: 'pause', KeyM: 'map', KeyT: 'time', KeyY: 'weather' };

export class Input {
  keys = { up: false, down: false, left: false, right: false, hand: false, horn: false };
  touch = { up: false, down: false, left: false, right: false, hand: false, horn: false };
  enabled = false;
  onAction: (a: Action) => void = () => {};
  look = { x: 0, y: 0, held: false };
  private out: Intents = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false };

  constructor(canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement;
      if (el instanceof HTMLInputElement && el.type !== 'range') return;
      const h = HELD[e.code];
      if (h && this.enabled) {
        this.keys[h] = true;
        e.preventDefault();
      }
      const p = PRESS[e.code];
      if (p && !e.repeat) this.onAction(p);
    });
    window.addEventListener('keyup', (e) => {
      const h = HELD[e.code];
      if (h) this.keys[h] = false;
    });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => document.hidden && this.clear());
    let id = -1;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      id = e.pointerId;
      this.look.held = true;
      canvas.setPointerCapture(id);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.look.held || e.pointerId !== id) return;
      this.look.x -= e.movementX * 0.005;
      this.look.y = Math.max(-0.25, Math.min(0.9, this.look.y + e.movementY * 0.004));
    });
    const end = () => (this.look.held = false);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
  }
  clear() {
    for (const o of [this.keys, this.touch]) for (const k in o) o[k as keyof typeof o] = false;
    this.look.held = false;
  }
  read(): Intents {
    const { keys: k, touch: t, out } = this;
    const on = this.enabled;
    out.throttle = on && (k.up || t.up) ? 1 : 0;
    out.brake = on && (k.down || t.down) ? 1 : 0;
    out.steer = on ? (k.left || t.left ? 1 : 0) - (k.right || t.right ? 1 : 0) : 0;
    out.handbrake = on && (k.hand || t.hand);
    out.horn = on && (k.horn || t.horn);
    return out;
  }
}
