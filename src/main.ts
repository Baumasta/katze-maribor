import './style.css';
import { City } from './world/city';
import { Cat, START } from './cat/cat';
import { wind } from './world/trees';
import { Quality, View } from './render';
import { CatRig } from './cat/rig';
import { boneIndex } from './cat/model';
import { CamRig } from './camera';
import { Life } from './life/life';
import { Input } from './input';
import { Audio } from './audio';
import { Quests } from './game/quests';
import { Clock, CLOCKS, Sky, SKIES, Weather } from './world/weather';
import { initTravel, Place, PLACES } from './ui/travel';
import { initLang, Key, onLang, t } from './i18n';
const $ = (id: string) => document.getElementById(id)!, debug = location.search.includes('debug');
async function main() {
  initLang();
  await new Promise((r) => setTimeout(r, 30));
  const view = new View($('c') as HTMLCanvasElement), city = new City(view.r.capabilities.getMaxAnisotropy()); view.scene.add(city.group); await city.ready(START.x, START.z, 90);
  const rig = new CatRig(city.col), cat = new Cat(city.col, rig), cam = new CamRig(view.cam, city.col, cat), input = new Input($('c')); view.scene.add(rig.group);
  cat.spray = city.spray; const life = new Life(city, view.cam); view.scene.add(life.group); const audio = new Audio(city, life), quests = new Quests(city, life, audio); view.scene.add(quests.group); const weather = new Weather(city, view, cat, life, audio.mood); let canClimb = false, playing = false, time = 0, streetT = 0, street = '', showT = 0;
  const page = (id: string) => { for (const s of document.querySelectorAll<HTMLElement>('#menu>section')) s.hidden = s.id !== id; if (id === 'pgTravel') drawMap(); $('menu').scrollTop = 0; };
  let busy = false; const travel = async (p: Place) => { if (busy) return; busy = true; page('pgMain'); $('btns').hidden = true; $('load').hidden = false; await city.ready(p.x, p.z, 90); cat.place(p.x, p.z, p.yaw); cam.reset(); input.toggleSneak(false); $('load').hidden = true; $('btns').hidden = false; busy = false; start(); say(t(p.id)); street = ''; streetT = 2.5; }, drawMap = initTravel(city, cat, travel, () => quests.marks);
  const home = () => { void travel(PLACES[0]); }; const menu = (open: boolean) => { playing = !open; input.enabled = !open; input.release(); $('menu').hidden = !open; $('ui').hidden = open; if (open) page('pgMain'); audio.level(open); };
  const meow = () => { audio.s?.meow(); cat.rig.meow(); life.people.hear(cat); }; input.onMeow = meow; input.onCatch = () => { if (!quests.canCatch) return false; quests.grab(cat); return true; }; addEventListener('pointerup', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
  { const v = $('oVol') as HTMLInputElement, m = $('oMute') as HTMLInputElement; v.value = String(audio.vol * 100); m.checked = audio.mute; v.oninput = () => { audio.vol = +v.value / 100; if (audio.vol > 0) m.checked = audio.mute = false; audio.level(); }; v.onchange = () => audio.s?.meow(1, 0.9); m.onchange = () => { audio.mute = m.checked; audio.level(); }; }
  input.onHome = home; input.onMenu = () => menu(playing); input.onCam = () => { cam.toggle(); $('bCam').classList.toggle('on', cam.fp); };
  for (const b of document.querySelectorAll<HTMLElement>('[data-page]')) b.onclick = () => page(b.dataset.page!); for (const b of document.querySelectorAll<HTMLElement>('.back')) b.onclick = () => page('pgMain');
  const start = () => { $('bPlay').dataset.t = 'resume'; $('bPlay').textContent = t('resume'); menu(false); if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }; $('bPlay').onclick = start;
  const label = (q: Quality) => { ($('oQ') as HTMLSelectElement).options[0].text = t('auto') + (view.auto ? ` (${t('now')}: ${t(('q' + q) as Key)})` : ''); }; onLang(() => label(view.q)); view.onAuto = (q) => { label(q); try { localStorage.qa = String(q); } catch { /* privat */ } };
  const setQ = (v: string) => { view.auto = v === 'auto'; let a = 2; try { a = +(localStorage.qa ?? 2); } catch { /* privat */ } const q = (v === 'auto' ? a : +v) as Quality; view.setQuality(q); label(q); try { localStorage.q = v; } catch { /* privat */ } }, oq = $('oQ') as HTMLSelectElement; let saved = 'auto'; try { saved = localStorage.q || 'auto'; } catch { /* privat */ } oq.value = saved; setQ(saved); oq.onchange = () => setQ(oq.value);
  { const a = $('oClock') as HTMLSelectElement, b = $('oSky') as HTMLSelectElement, fill = () => { for (const [s, L, v, p] of [[a, CLOCKS, weather.clock, 'c_'], [b, SKIES, weather.sky, 'w_']] as [HTMLSelectElement, string[], string, string][]) { s.replaceChildren(...L.map((k) => new Option(t((p + k) as Key), k))); s.value = v; } }; onLang(fill); fill(); a.onchange = b.onchange = () => weather.set(a.value as Clock, b.value as Sky); }
  ($('oFps') as HTMLInputElement).onchange = (e) => ($('fps').hidden = !(e.target as HTMLInputElement).checked);
  const say = (s: string) => { $('street').textContent = s; $('street').style.opacity = '1'; showT = 3; };
  const nameAt = (x: number, z: number) => { let b = 9, n = ''; for (const s of city.streets) for (let i = 2; i < s.p.length; i += 2) { const ax = s.p[i - 2], az = s.p[i - 1], ex = s.p[i] - ax, ez = s.p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d < b) { b = d; n = s.name; } } return n; };
  /** ein Simulationsschritt; getrennt vom Zeichnen, damit Tests ihn aufrufen können */
  const step = (dt: number, m: { x: number; y: number; jump: boolean; climb?: boolean; sneak: boolean; lx: number; ly: number }) => { time += dt; wind.value = time; cam.look(m.lx, m.ly); const n = Math.ceil(dt / 0.021); for (let i = 0; i < n; i++) cat.update(dt / n, { ...m, jump: m.jump && !i, climb: m.climb && !i }, cam.yaw, cam, cam.fp); cam.update(dt); city.spray.update(dt); weather.update(dt, cam.fp); life.update(dt, cat, view.q); rig.group.visible = !cam.tooClose; };
  const draw = () => { city.level = view.q; city.update(cat.x, cat.z, playing ? 3 : 8); city.grass.update(cat.x, cat.z); rig.setShells(view.q === 2 ? 7 : view.q === 1 ? 5 : 3); view.render(city, cat.x, cat.z, cat.y); };
  let last = performance.now(), fa = 0, fn = 0; const g = { pause: false };
  const frame = (now: number) => {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, 0.06); last = now; if (g.pause) return;
    const m = input.poll(); step(dt, playing ? m : { x: 0, y: 0, jump: false, sneak: false, lx: 0, ly: 0 }); audio.update(dt, cat, cam.yaw, playing); if (playing) quests.update(dt, cat); draw(); if (canClimb !== (!!cat.near && !quests.canCatch)) $('bClimb').hidden = !(canClimb = !!cat.near && !quests.canCatch); if (playing) view.adapt(raw);
    if ((streetT -= dt) < 0) { streetT = 0.6; const n = cat.atEdge ? t('edge') : nameAt(cat.x, cat.z) || (cat.x < -125 && cat.x > -580 && cat.z < 60 && city.park.has(cat.x, cat.z) ? 'Mestni park' : ''); if (n && n !== street) say((street = n)); } if (showT > 0 && (showT -= dt) <= 0) $('street').style.opacity = '0';
    fa += raw; if (++fn >= 30) { $('fps').textContent = `${Math.round(fn / fa)} ${t('unitFps')} · ${view.r.info.render.calls} ${t('calls')} · ${Math.round(view.r.info.render.triangles / 1000)}k`; fa = fn = 0; }
  };
  $('load').hidden = true; $('btns').hidden = false; requestAnimationFrame(frame);
  if (debug) (window as any).__g = Object.assign(g, { audio, quests, weather, meow, names: boneIndex, view, city, life, cat, cam, rig, input, step, draw, menu, shot(p: number[], t: number[], fov = 60) { const c = view.cam; c.fov = fov; c.updateProjectionMatrix(); c.position.set(p[0], p[1], p[2]); c.lookAt(t[0], t[1], t[2]); draw(); return view.r.info.render; } });
}
main().catch((e) => { console.error(e); $('load').textContent = t('err') + ' ' + e.message; });
