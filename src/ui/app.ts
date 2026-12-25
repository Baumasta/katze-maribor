import { Key, onLang, t } from '../i18n';
/** Als App: Manifest und Service Worker nur auf der eigenen Seite; im privaten Spiel-Link (Rahmen, ohne diese Dateien) läuft das Spiel ohne sie */
export function initApp(button: HTMLElement, hint: HTMLElement, note: (s: string) => void) {
  const inApp = matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches && !document.fullscreenElement || (navigator as any).standalone === true;
  let can = false; try { can = import.meta.env.PROD && isSecureContext && window.top === window && !(window as any).claude && 'serviceWorker' in navigator; } catch { /* Rahmen */ }
  if (!can) return; let ask: any = null, key: Key | '' = ''; const say = () => { hint.textContent = key ? t(key) : ''; hint.hidden = !key; }; onLang(say);
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), tell = () => { key = ios ? 'appIos' : 'appHow'; say(); };
  void (async () => {
    // fehlt die Datei (andere Ablage), bleibt alles wie im Browser
    const ok = await fetch('./manifest.webmanifest').then((r) => r.ok && /json/.test(r.headers.get('content-type') ?? ''), () => false); if (!ok) return;
    for (const [rel, href] of [['manifest', './manifest.webmanifest'], ['apple-touch-icon', './app/symbol-180.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; document.head.append(l); }
    if (!inApp) button.hidden = false;
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.katze) note(t(e.data.katze === 'neu' ? 'appNew' : 'appReady')); });
    // erst nach dem Start speichern, damit das Laden der Stadt Vorrang hat
    setTimeout(() => void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {}), 9000);
  })();
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; key = ''; say(); });
  addEventListener('appinstalled', () => { button.hidden = true; key = ''; say(); });
  button.onclick = async () => { if (!ask) return tell(); const a = ask; ask = null; await a.prompt(); if ((await a.userChoice).outcome === 'accepted') button.hidden = true; };
}
