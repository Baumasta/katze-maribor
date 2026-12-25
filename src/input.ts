import { clamp } from './util';
const $ = (id: string) => document.getElementById(id)!;
/** Touch (Joystick links, Umsehen rechts, Tasten) sowie Tastatur und Maus */
export class Input {
  x = 0; y = 0; jump = false; climb = false; sneak = false; lookX = 0; lookY = 0; enabled = false; onCam = () => {}; onHome = () => {}; onOut = () => {}; onMenu = () => {}; onMeow = () => {}; onPhoto = () => {}; onAct = () => {}; onCatch = () => false as boolean;
  private keys = new Set<string>(); private sid = -1; private lid = -1; private ox = 0; private oy = 0; private lx = 0; private ly = 0; private sx = 0; private sy = 0; private stick = $('stick'); private knob = $('stick').firstElementChild as HTMLElement;
  constructor(c: HTMLElement) {
    c.addEventListener('pointerdown', (e) => { if (!this.enabled) return; c.setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && this.sid < 0) { this.sid = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; Object.assign(this.stick.style, { left: this.ox + 'px', top: this.oy + 'px', bottom: 'auto', opacity: '1' }); } else if (this.lid < 0) { this.lid = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; } });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.sid) { const R = 58; let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } this.sx = dx / R; this.sy = -dy / R; this.knob.style.transform = `translate(${dx}px,${dy}px)`; }
      else if (e.pointerId === this.lid) { const k = e.pointerType === 'mouse' ? 0.0042 : 0.0062; this.lookX += (e.clientX - this.lx) * k; this.lookY += (e.clientY - this.ly) * k * 0.8; this.lx = e.clientX; this.ly = e.clientY; }
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.sid) this.dropStick(); if (e.pointerId === this.lid) this.lid = -1; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', (e) => e.preventDefault());
    const btn = (id: string, f: () => void) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); f(); });
    btn('bJump', () => (this.jump = true)); btn('bClimb', () => (this.climb = true)); btn('bSneak', () => this.toggleSneak()); btn('bCam', () => this.onCam()); btn('bOut', () => this.onOut()); btn('bMeow', () => this.onMeow()); $('bPhoto').addEventListener('click', () => this.onPhoto()); btn('bAct', () => this.onAct()); btn('bCatch', () => void this.onCatch()); $('bMenu').addEventListener('click', () => this.onMenu());
    addEventListener('keydown', (e) => { if (e.code === 'Escape') return this.onMenu(); if (!this.enabled) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); if (e.code === 'Space') this.jump = true; if (e.code === 'KeyE' && !this.onCatch()) this.climb = true; if (e.code === 'KeyQ') this.onAct(); if (e.code === 'KeyC') this.toggleSneak(); if (e.code === 'KeyV') this.onCam(); if (e.code === 'KeyT') $('bTrick').dispatchEvent(new PointerEvent('pointerdown', { cancelable: true })); if (e.code === 'KeyM') this.onMeow(); if (e.code === 'KeyP') this.onPhoto(); if (e.code === 'KeyR') this.onHome(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release()); $('bJump').blur();
    for (const b of document.querySelectorAll('#ui button')) (b as HTMLElement).tabIndex = -1;
  }
  toggleSneak(v = !this.sneak) { this.sneak = v; $('bSneak').classList.toggle('on', v); }
  private dropStick() { this.sid = -1; this.sx = this.sy = 0; this.knob.style.transform = ''; this.stick.removeAttribute('style'); }
  release() { this.keys.clear(); this.dropStick(); this.lid = -1; this.jump = this.climb = false; }
  /** pro Bild abholen */
  poll() {
    const k = (...c: string[]) => (c.some((q) => this.keys.has(q)) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); const l = Math.hypot(x, y); if (l) { const s = k('ShiftLeft', 'ShiftRight') ? 1 : 0.62; x *= s / l; y *= s / l; } this.x = clamp(x + this.sx, -1, 1); this.y = clamp(y + this.sy, -1, 1);
    const o = { x: this.x, y: this.y, jump: this.jump, climb: this.climb, sneak: this.sneak, lx: this.lookX, ly: this.lookY }; this.jump = this.climb = false; this.lookX = this.lookY = 0; return o;
  }
}
