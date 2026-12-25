import * as THREE from 'three';
import { Key, t } from '../i18n';
const $ = (id: string) => document.getElementById(id)!;
/** Fotomodus: Spiel steht, Kamera kreist frei, Bild speichern oder teilen. Alles bleibt auf dem Gerät. */
export class Photo {
  on = false; private blob: Blob | null = null; private url = ''; private dl: any = null; private asked = false; private busy = false;
  constructor(private r: THREE.WebGLRenderer, private draw: () => void, private zoom: (f: number) => void, private leave: () => void, private name: () => string) {
    $('pShot').onclick = () => void this.shoot(); $('pClose').onclick = () => this.leave(); $('pHide').onclick = () => this.bare(true); $('pIn').onclick = () => this.zoom(0.8); $('pOut').onclick = () => this.zoom(1.25); $('pBack').onclick = () => this.show(false); $('pSave').onclick = () => void this.save(); $('pShare').onclick = () => void this.share();
    // Antippen holt ausgeblendete Knöpfe zurück, Ziehen nicht
    let x = 0, y = 0; $('c').addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; }); $('c').addEventListener('pointerup', (e) => { if (this.on && Math.hypot(e.clientX - x, e.clientY - y) < 8) this.bare(false); });
  }
  open() { this.on = true; $('photo').hidden = false; this.bare(false); this.show(false); if (!this.asked) { this.asked = true; const c = (window as any).claude; if (c?.use) Promise.resolve(c.use('downloads')).then((d) => { this.dl = d; if (d) $('pSave').hidden = false; }, () => {}); } }
  close() { this.on = false; $('photo').hidden = true; this.show(false); }
  /** nur das Bild zeigen */
  private bare(b: boolean) { $('photo').classList.toggle('bare', b); }
  /** offene Vorschau schließen; false, wenn keine offen war */
  back() { if ($('pView').hidden) return false; this.show(false); return true; }
  private show(b: boolean) { $('pView').hidden = !b; if (!b && this.url) { URL.revokeObjectURL(this.url); this.url = ''; ($('pImg') as HTMLImageElement).removeAttribute('src'); this.blob = null; } }
  private say(k: Key) { $('pMsg').textContent = t(k); }
  async shoot() {
    if (this.busy) return; this.busy = true; const r = this.r, old = r.getPixelRatio(), w = innerWidth, h = innerHeight; try {
      r.setPixelRatio(Math.min(2400 / Math.max(w, h), 4)); r.setSize(w, h, false); this.draw(); const g = r.domElement, c = document.createElement('canvas'); c.width = g.width; c.height = g.height; const k = c.getContext('2d')!; k.drawImage(g, 0, 0); const s = Math.round(c.height > c.width ? c.width / 38 : c.height / 38); k.font = `600 ${s}px system-ui,Roboto,sans-serif`; k.textAlign = 'right'; k.fillStyle = 'rgba(255,255,255,.9)'; k.shadowColor = 'rgba(0,0,0,.6)'; k.shadowBlur = s / 3; k.fillText(this.name(), c.width - s, c.height - s * 2.1); k.font = `${Math.round(s * 0.62)}px system-ui,Roboto,sans-serif`; k.fillText(t('osmLink'), c.width - s, c.height - s);
      this.blob = await new Promise<Blob | null>((f) => c.toBlob(f, 'image/jpeg', 0.92)); } finally { r.setPixelRatio(old); r.setSize(w, h, false); this.draw(); this.busy = false; }
    if (!this.blob || !this.on) return; this.url = URL.createObjectURL(this.blob); ($('pImg') as HTMLImageElement).src = this.url; $('pView').hidden = false; this.say('pHold'); const f = this.file(); let ok = false; try { const P = (document as any).permissionsPolicy ?? (document as any).featurePolicy; ok = !!f && !!navigator.canShare?.({ files: [f] }) && (P?.allowsFeature?.('web-share') ?? true); } catch { /* nicht erlaubt */ } $('pShare').hidden = !ok; $('pSave').hidden = !this.dl && !!(window as any).claude;
  }
  private file() { return this.blob && new File([this.blob], `katze-maribor-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`, { type: 'image/jpeg' }); }
  private async save() { const f = this.file(); if (!f) return; if (this.dl) { try { await this.dl.save({ filename: f.name, data: f }); this.say('pDone'); } catch (e) { this.say((e as any)?.code === 'declined' ? 'pHold' : 'pNo'); } return; } const a = document.createElement('a'); a.href = this.url; a.download = f.name; a.click(); this.say('pDone'); }
  private async share() { const f = this.file(); if (!f) return; try { await navigator.share({ files: [f], title: this.name() }); this.say('pHold'); } catch (e) { if ((e as Error).name !== 'AbortError') this.say('pNo'); } }
}
