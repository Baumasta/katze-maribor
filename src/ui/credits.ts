import { onLang, t } from '../i18n';
/** Tabelle aus public/quellen.csv (Dateiname;Urheber;Quelle;Lizenz) auf der Seite „Info“; neue Zeilen erscheinen von selbst */
export function credits(box: HTMLElement) {
  let rows: string[][] | null = null; const el = (tag: string, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
  const draw = () => { if (!rows) return; box.replaceChildren(el('p', t(rows.length ? 'cNote' : 'cNone'))); if (!rows.length) return; const tb = el('table'), h = el('tr'); for (const k of ['cFile', 'cBy', 'cFrom', 'cLic'] as const) h.append(el('th', t(k))); tb.append(h);
    for (const [file, by, url, lic] of rows) { const r = el('tr'), q = el('td'); if (/^https:\/\//.test(url)) { const a = el('a', new URL(url).hostname) as HTMLAnchorElement; a.href = url; a.target = '_blank'; a.rel = 'noopener'; q.append(a); } else q.textContent = url; r.append(el('td', file), el('td', by), q, el('td', lic)); tb.append(r); } box.append(tb); };
  onLang(draw); return () => { if (rows) return; void fetch('./quellen.csv').then((r) => (r.ok ? r.text() : '')).then((s) => { rows = s.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).map((l) => l.split(';').map((c) => c.trim())).filter((c) => c.length >= 4 && c[0]); draw(); }, () => { rows = []; draw(); }); };
}
