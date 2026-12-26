/** Bild als JPEG oder PNG verpacken. Chrome erledigt `toBlob` auf der Seite nur in Leerlaufpausen; zeichnet das Spiel mit 60 Bildern weiter,
 *  gibt es keine, und das Foto dauert viele Sekunden. Ein eigener Arbeiter kodiert sofort. Ersatz: `toBlob`, dabei ruht das Spiel (`Photo.still`). */
const CODE = 'onmessage=async(e)=>{const{i,m,t,q}=e.data;try{const c=new OffscreenCanvas(m.width,m.height);c.getContext("bitmaprenderer").transferFromImageBitmap(m);postMessage({i,b:await c.convertToBlob({type:t,quality:q})})}catch(x){postMessage({i,b:null})}}';
let w: Worker | null | undefined, n = 0;
/** Arbeiter schon beim Öffnen des Fotomodus starten */
export function warmUp() { if (w !== undefined) return; w = null; try { if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined' || !OffscreenCanvas.prototype.convertToBlob) return; const u = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })); w = new Worker(u); w.addEventListener('error', () => { w = null; }); } catch { w = null; } }
export async function encode(c: HTMLCanvasElement, type: 'image/jpeg' | 'image/png', q = 0.92): Promise<Blob | null> {
  warmUp(); const a = w; if (a) { try { const m = await createImageBitmap(c), i = ++n, b = await new Promise<Blob | null>((f) => { const end = (x: Blob | null) => { a.removeEventListener('message', on); a.removeEventListener('error', bad); clearTimeout(z); f(x); }, on = (e: MessageEvent) => { if (e.data.i === i) end(e.data.b); }, bad = () => end(null), z = setTimeout(bad, 4000); a.addEventListener('message', on); a.addEventListener('error', bad); a.postMessage({ i, m, t: type, q }, [m]); }); if (b?.type === type) return b; } catch { /* Ersatzweg */ } w = null; }
  return new Promise((f) => c.toBlob(f, type, q));
}
