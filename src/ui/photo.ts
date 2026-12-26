import * as THREE from 'three';
import { Key, onLang, t } from '../i18n';
import { FRAMES, Frame, paint } from './frames';
import { clamp } from '../util';
import { Lens } from './lens';
import { encode, warmUp } from './encode';
const $ = (id: string) => document.getElementById(id)!;
/** Fotomodus: Spiel steht, Kamera kreist frei, Bild speichern oder teilen. Alles bleibt auf dem Gerät. */
export class Photo {
  on = false; readonly lens = new Lens(); /** gerade wird aufgenommen */ fine = false; /** längere Seite der Aufnahme in Pixeln */ size = 2400; frame: Frame = 'none'; private tab = ''; /** gewählte Uhrzeit, null = wie im Spiel */ hour: number | null = null; pose = ''; look = false; private url = ''; private dl: any = null; private asked = false; private busy = false;
  constructor(private r: THREE.WebGLRenderer, private draw: () => void, private zoom: (f: number) => void, private leave: () => void, private name: () => string, private ctl: { time: (h: number | null) => void; pose: (k: string) => void; look: (b: boolean) => void; now: () => number; poses: () => string[]; inside: () => boolean }) {
    for (const k of ['Time', 'Pose', 'Blur', 'Frame']) $('pT' + k).onclick = () => { this.tab = this.tab === k ? '' : k; this.tools(); }; onLang(() => this.tools()); addEventListener('resize', () => this.on && this.veil());
    $('pShot').onclick = () => void this.shoot(); $('pClose').onclick = () => this.leave(); $('pHide').onclick = () => this.bare(true); $('pIn').onclick = () => this.zoom(0.8); $('pOut').onclick = () => this.zoom(1.25); $('pBack').onclick = () => this.show(false); $('pSave').onclick = () => void this.save(); $('pShare').onclick = () => void this.share();
    // Antippen holt ausgeblendete Knöpfe zurück, Ziehen nicht
    let x = 0, y = 0; $('c').addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; }); $('c').addEventListener('pointerup', (e) => { if (this.on && Math.hypot(e.clientX - x, e.clientY - y) < 8) this.bare(false); });
  }
  open() { this.on = true; warmUp(); $('photo').hidden = false; this.tab = ''; this.hour = null; this.pose = ''; this.look = false; this.lens.power = 0; this.frame = 'none'; this.tools(); this.veil(); this.bare(false); this.show(false); if (!this.asked) { this.asked = true; const c = (window as any).claude; if (c?.use) Promise.resolve(c.use('downloads')).then((d) => { this.dl = d; if (d) $('pSave').hidden = false; }, () => {}); } }
  close() { this.on = false; this.lens.free(); this.lens.power = 0; $('photo').hidden = true; this.show(false); }
  /** Rahmen über dem Bild */
  private veil() { const c = $('pFrame') as HTMLCanvasElement, r = Math.min(devicePixelRatio, 2); c.hidden = this.frame === 'none'; if (c.hidden) { c.width = c.height = 1; return; } c.width = innerWidth * r; c.height = innerHeight * r; paint(c.getContext('2d')!, c.width, c.height, this.frame, this.name()); }
  /** Leiste zum gewählten Werkzeug */
  private tools() {
    const T = this.tab, box = $('pTool'), chip = (s: string, on: boolean, f: () => void) => { const b = document.createElement('button'); b.textContent = s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.onclick = f; return b; }, bar = (max: number, v: number, name: string, f: (v: number) => void) => { const i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = String(max); i.step = '1'; i.value = String(v); i.setAttribute('aria-label', name); i.oninput = () => f(+i.value); return i; }, out = document.createElement('output');
    for (const k of ['Time', 'Pose', 'Blur', 'Frame']) $('pT' + k).classList.toggle('on', T === k); $('pTTime').hidden = this.ctl.inside(); $('pTPose').hidden = !this.ctl.poses().length; box.hidden = !T; const L: HTMLElement[] = [];
    if (T === 'Time') { const h = this.hour ?? this.ctl.now(), say = (v: number) => (out.textContent = `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`), re = chip(t('pAsIs'), this.hour === null, () => { this.hour = null; this.ctl.time(null); this.tools(); }); say(h); L.push(bar(143, Math.round(h * 6) % 144, t('pTTime'), (v) => { this.hour = v / 6; say(this.hour); this.ctl.time(this.hour); re.classList.remove('on'); re.setAttribute('aria-pressed', 'false'); }), out, re); }
    if (T === 'Blur') { const say = (v: number) => (out.textContent = `${v} %`); say(Math.round(this.lens.power * 100)); L.push(bar(100, Math.round(this.lens.power * 100), t('pTBlur'), (v) => { this.lens.power = v / 100; say(v); }), out); }
    if (T === 'Pose') L.push(chip(t('pLook'), this.look, () => { this.look = !this.look; this.ctl.look(this.look); this.tools(); }), ...this.ctl.poses().map((k) => chip(t(('po_' + k) as Key), this.pose === k, () => { this.pose = k; this.ctl.pose(k); this.tools(); })));
    if (T === 'Frame') L.push(...FRAMES.map((k) => chip(t(('fr_' + k) as Key), this.frame === k, () => { this.frame = k; this.veil(); this.tools(); }))); const x = box.scrollLeft; box.replaceChildren(...L); box.scrollLeft = x; const O = T === 'Pose' || T === 'Frame' ? L.find((q, i) => (T !== 'Pose' || i) && q.classList.contains('on')) : null; if (O) box.scrollLeft = clamp(x, O.offsetLeft + O.offsetWidth + 60 - box.clientWidth, Math.max(0, O.offsetLeft - 60));
  }
  /** nur das Bild zeigen */
  private bare(b: boolean) { $('photo').classList.toggle('bare', b); }
  /** offene Vorschau schließen; false, wenn keine offen war */
  back() { if ($('pView').hidden) return false; this.show(false); return true; }
  /** Vorschau offen oder Aufnahme läuft: das Spiel zeichnet nicht weiter */
  get still() { return this.busy || !$('pView').hidden; }
  private show(b: boolean) { $('pView').hidden = !b; if (!b) { this.n++; if (this.url) URL.revokeObjectURL(this.url); this.url = ''; ($('pImg') as HTMLImageElement).removeAttribute('src'); const c = $('pCan') as HTMLCanvasElement; c.width = c.height = 1; this.f = this.can = null; } }
  private say(k: Key) { $('pMsg').textContent = t(k); }
  /** laufende Aufnahme; ältere Ergebnisse gelten nicht mehr */ private n = 0; /** fertige Datei: muss beim Tippen auf „Teilen“ schon da sein, sonst verweigert der Browser */ private f: File | null = null; /** Bild dazu, für die Zwischenablage */ private can: HTMLCanvasElement | null = null; /** gemessene Zeiten in ms, für Tests */ took = { seen: 0, done: 0 };
  async shoot() {
    if (this.still) return; this.busy = true; const t0 = performance.now(), F = $('pFlash'), r = this.r, w = innerWidth, h = innerHeight, c = $('pCan') as HTMLCanvasElement; let id = 0;
    try {
      F.classList.remove('on'); void F.offsetWidth; F.classList.add('on'); await new Promise<void>((f) => { const z = setTimeout(f, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(z); f(); }, 0)); }); // Blitz ist sichtbar, bevor die große Aufnahme rechnet
      if (!this.on) return; const old = r.getPixelRatio(); try { r.setPixelRatio(Math.min(this.size / Math.max(w, h), 4)); r.setSize(w, h, false); this.fine = true; this.draw(); const g = r.domElement; c.width = g.width; c.height = g.height; const k = c.getContext('2d')!; k.drawImage(g, 0, 0); paint(k, c.width, c.height, this.frame, this.name()); } finally { this.fine = false; r.setPixelRatio(old); r.setSize(w, h, false); }
      id = ++this.n; this.can = c; c.hidden = false; $('pImg').hidden = true; this.lock(true); this.say('pWait'); $('pView').hidden = false; this.took.seen = performance.now() - t0;
    } finally { this.busy = false; }
    const b = await encode(c, 'image/jpeg'); if (!b || id !== this.n || !this.on) { if (!b && id === this.n) this.say('pNo'); return; }
    this.f = new File([b], `katze-maribor-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`, { type: 'image/jpeg' }); this.url = URL.createObjectURL(b); this.took.done = performance.now() - t0; this.lock(false); this.offer(); requestAnimationFrame(() => this.on && this.draw()); // Hintergrund erst jetzt, sonst drängt er sich vor das Auslesen
    const m = $('pImg') as HTMLImageElement; m.src = this.url; try { await m.decode(); } catch { /* zeigt trotzdem */ } if (id === this.n) { m.hidden = false; c.hidden = true; } // echtes Bild: lässt sich lange drücken
  }
  private lock(b: boolean) { for (const k of ['pSave', 'pShare']) ($(k) as HTMLButtonElement).disabled = b; if (b) { $('pSave').hidden = false; this.way = 'share'; $('pShare').textContent = t('pShare'); $('pShare').hidden = false; } }
  /** Weg für den zweiten Knopf: Teilen-Menü, sonst Zwischenablage, sonst nur ein Hinweis */ way: 'share' | 'copy' | '' = 'share';
  /** false nur, wenn der Rahmen die Funktion nachweislich sperrt */
  private may(n: string) { try { const P = (document as any).permissionsPolicy ?? (document as any).featurePolicy; return !P?.allowsFeature || (P.features && !P.features().includes(n)) || P.allowsFeature(n); } catch { return true; } }
  private offer(no = false) {
    const nav = navigator; let sh = false; try { sh = !no && !(window as any).claude && !!nav.share && !!nav.canShare?.({ files: [this.f!] }) && this.may('web-share'); } catch { /* nicht erlaubt */ }
    const cp = !!nav.clipboard?.write && typeof ClipboardItem !== 'undefined' && this.may('clipboard-write'); this.way = sh ? 'share' : cp ? 'copy' : ''; const B = $('pShare'); B.hidden = !this.way; B.textContent = t(sh ? 'pShare' : 'pCopy');
    $('pSave').hidden = !this.dl && !!(window as any).claude; this.say(sh ? 'pHold' : window.top !== window ? 'pFramed' : 'pNoShare');
  }
  private async save() { const f = this.f; if (!f) return; if (this.dl) { try { await this.dl.save({ filename: f.name, data: f }); this.say('pDone'); } catch (e) { this.say((e as any)?.code === 'declined' ? 'pHold' : 'pNo'); } return; } const a = document.createElement('a'); a.href = this.url; a.download = f.name; a.click(); this.say('pDone'); }
  private async share() {
    const f = this.f, c = this.can; if (!f || !c) return;
    if (this.way === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': encode(c, 'image/png').then((b) => b ?? Promise.reject(new Error('leer'))) })]); this.say('pCopied'); } catch { this.say('pNo'); } return; }
    try { await navigator.share({ files: [f], title: this.name() }); this.say('pHold'); } catch (e) { const n = (e as Error).name; if (n !== 'AbortError' && n !== 'InvalidStateError') this.offer(true); }
  }
}
