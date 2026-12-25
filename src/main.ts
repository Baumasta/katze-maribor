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
import { load, save } from './store';
import { MiniGames, tips } from './game/mini';
import { Progress } from './game/progress';
import { Clock, CLOCKS, Sky, SKIES, Weather } from './world/weather';
import { COAT, COLLAR, cleanName, EYES, loadLook, saveLook } from './cat/look';
import { Orbit } from './ui/orbit';
import { Photo } from './ui/photo';
import { initTravel, Place, PLACES } from './ui/travel';
import { initLang, Key, onLang, t } from './i18n';
const $ = (id: string) => document.getElementById(id)!, debug = location.search.includes('debug');
async function main() {
  initLang();
  await new Promise((r) => setTimeout(r, 30));
  const view = new View($('c') as HTMLCanvasElement), city = new City(view.r.capabilities.getMaxAnisotropy()); view.scene.add(city.group); await city.ready(START.x, START.z, 90);
  const rig = new CatRig(city.col), cat = new Cat(city.col, rig), cam = new CamRig(view.cam, city.col, cat), input = new Input($('c')); view.scene.add(rig.group);
  cat.spray = city.spray; const life = new Life(city, view.cam); view.scene.add(life.group); const audio = new Audio(city, life), quests = new Quests(city, life, audio); view.scene.add(quests.group); const prog = new Progress(); prog.note = (s) => quests.note(s); prog.cheer = (b) => audio.s?.chime(true, b); prog.draw(); quests.onReset = () => prog.reset(); life.mice.onCatch = (k) => prog.mouse(k); const toys = life.toys; toys.find = (f) => { prog.find(f); }; toys.pts = (n, k) => prog.add(n, t(k)); toys.tell = (k) => { if (playing) quests.note(t(k)); }; toys.snd = (k, x, z, g = 1) => { if (!playing || !audio.s) return; if (k === 'bell') return audio.ring(cat, cam.yaw, 5); const a = audio.at(x, z, cat, cam.yaw); audio.s.toy(k, g / (1 + (a.d / (k === 'school' ? 28 : k === 'kid' ? 9 : 5)) ** 1.5), a.pan); }; life.pupils.snd = (k, x, z, g) => toys.snd(k as 'school', x, z, g);
  let act: ReturnType<typeof toys.context> = null, still = 0, actKey = ''; input.onAct = () => { if (act) { const a = act; act = null; a.run(); } };
  /** Kontext-Taste: bietet an, was an dieser Stelle geht */
  const offer = (dt: number) => { still = cat.v < 0.08 && !cat.actor.k && !cat.sneaking ? still + dt : 0; act = still > 0.25 ? toys.context(cat) : null; const k = act?.t ?? ''; if (k !== actKey) { actKey = k; $('bAct').hidden = !k; if (k) $('bAct').textContent = t(k as Key); } }; life.mice.onMiss = () => prog.miss(); life.mice.onSqueak = (x, z) => { const a = audio.at(x, z, cat, cam.yaw); if (playing) audio.s?.squeak(0.1 / (1 + a.d * 0.5), a.pan); }; const weather = new Weather(city, view, cat, life, audio.mood); let canClimb = false, playing = false, time = 0, streetT = 0, street = '', showT = 0;
  const page = (id: string) => { for (const s of document.querySelectorAll<HTMLElement>('#menu>section')) s.hidden = s.id !== id; dress(id === 'pgCat'); if (id === 'pgTravel') drawMap(); if (id === 'pgMini') mini.list(); $('menu').scrollTop = 0; };
  const look = loadLook(), orbit = new Orbit([$('menu'), $('pgCat'), $('c')], city.col); rig.setLook(look);
  const title = () => { $('title').textContent = look.name ? t('titleOf').replace('{n}', () => look.name) : t('title'); }; onLang(title);
  /** Seite „Katze“: Kamera kreist vor der sitzenden Katze, daneben die Auswahl */
  const dress = (on: boolean) => { if (on === $('menu').classList.contains('dress')) return; $('menu').classList.toggle('dress', on); weather.studio = on; if (on) { if (cam.fp) rig.setFirstPerson(false); orbit.min = 0.5; orbit.max = 2.2; orbit.start(orbit.clear(cat.x, cat.vis, cat.z, cat.yaw + Math.PI + 0.55, 1), 1.0, 0.16, -0.1); } else { orbit.stop(); view.cam.clearViewOffset(); cam.reset(); if (cam.fp) rig.setFirstPerson(true); saveLook(look); title(); } };
  { const row = (id: string, o: object, pre: string, cur: () => string, set: (k: string) => void, css: (k: string) => string) => { const draw = () => $(id).replaceChildren(...Object.keys(o).map((k) => { const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'); i.style.background = css(k); s.textContent = t((pre + k) as Key); b.append(i, s); b.setAttribute('aria-pressed', String(k === cur())); b.onclick = () => { set(k); rig.setLook(look); saveLook(look); for (const q of $(id).children) q.setAttribute('aria-pressed', String(q === b)); }; return b; })); draw(); onLang(draw); };
    row('lCoat', COAT, 'f_', () => look.coat, (k) => (look.coat = k as any), (k) => (COAT as any)[k].chip); row('lEyes', EYES, 'e_', () => look.eyes, (k) => (look.eyes = k as any), (k) => `radial-gradient(ellipse 14% 38% at 50% 50%,#111 96%,transparent),radial-gradient(${(EYES as any)[k].join(',')})`); row('lCollar', COLLAR, 'b_', () => look.collar, (k) => (look.collar = k as any), (k) => (k === 'none' ? 'linear-gradient(45deg,#fff 46%,#a33 46% 54%,#fff 54%)' : (COLLAR as any)[k])); const n = $('lName') as HTMLInputElement; n.value = look.name; n.oninput = () => { look.name = cleanName(n.value); }; n.onchange = () => { n.value = look.name; saveLook(look); }; n.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); }; }
  /** Bildausschnitt neben bzw. über die Auswahl rücken */
  const pose = () => { if (!orbit.on) return; const w = innerWidth, h = innerHeight, land = w > h; if (weather.studio) view.cam.setViewOffset(w, h, land ? w * 0.27 : 0, land ? 0 : h * 0.3, w, h); orbit.apply(view.cam, cat.x, cat.vis, cat.z, weather.studio ? (land ? 38 : 58) : land ? 50 : 66); rig.group.visible = true; };
  let busy = false, tipped = debug; const travel = async (p: Omit<Place, 'id'> & { id?: Key; y?: number }, keep = false) => { if (busy) return; if (!keep) mini.stop(); busy = true; page('pgMain'); $('btns').hidden = true; $('load').hidden = false; await city.ready(p.x, p.z, 90); cat.place(p.x, p.z, p.yaw, p.y); cam.reset(); input.toggleSneak(false); $('load').hidden = true; $('btns').hidden = false; busy = false; start(); if (p.id) say(t(p.id)); street = ''; streetT = 2.5; }, drawMap = initTravel(city, cat, travel, () => quests.marks);
  const mini = new MiniGames(city, cat, life, prog, () => cam.yaw, () => look.name); view.scene.add(mini.group); mini.go = (x, z, yaw, y) => travel({ x, z, yaw, y }, true); mini.show = (id) => { menu(true); page(id); }; mini.play = () => start(); mini.bell = (b) => audio.s?.chime(true, b); mini.meow = (x, z) => life.sound('meow', x, z, 1.25); mini.reset = () => cam.reset(); { const f = life.mice.onCatch; life.mice.onCatch = (k) => { f(k); mini.caught(); }; }
  const home = () => { void travel(PLACES[0]); }; const menu = (open: boolean) => { playing = !open; input.enabled = !open; input.release(); $('menu').hidden = !open; $('ui').hidden = open; if (open) page('pgMain'); audio.level(open); };
  const meow = () => { audio.s?.meow(); cat.rig.meow(); life.people.hear(cat); life.cats.hear(cat); }; life.sound = (k, x, z, p) => { const s = audio.s; if (!s || !playing) return; const { d, pan } = audio.at(x, z, cat, cam.yaw), g = 1 / (1 + (d / 4) ** 1.5); if (k === 'bark') s.bark(p, 0.42 * g, pan); else if (k === 'meow') s.meow(p, 0.7 * g, pan); else s.chirrup(p, 0.5 * g, pan); }; life.hello = (n) => { if (playing) quests.note(t('hello').replace('{n}', n)); }; input.onMeow = meow; input.onCatch = () => { if (!quests.canCatch) return false; quests.grab(cat); return true; }; addEventListener('pointerup', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
  { const v = $('oVol') as HTMLInputElement, m = $('oMute') as HTMLInputElement; v.value = String(audio.vol * 100); m.checked = audio.mute; v.oninput = () => { audio.vol = +v.value / 100; if (audio.vol > 0) m.checked = audio.mute = false; audio.level(); }; v.onchange = () => audio.s?.meow(1, 0.9); m.onchange = () => { audio.mute = m.checked; audio.level(); }; }
  input.onHome = home; input.onMenu = () => { if (photo.on) { if (!photo.back()) shut(); } else menu(playing); }; input.onCam = () => { cam.toggle(); $('bCam').classList.toggle('on', cam.fp); };
  for (const b of document.querySelectorAll<HTMLElement>('[data-page]')) b.onclick = () => page(b.dataset.page!); for (const b of document.querySelectorAll<HTMLElement>('.back')) b.onclick = () => page('pgMain');
  const start = () => { $('bPlay').dataset.t = 'resume'; $('bPlay').textContent = t('resume'); menu(false); if (!tipped) { tipped = true; if (!load('tipps', false)) tips(() => save('tipps', true)); } if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }; $('bPlay').onclick = start;
  const label = (q: Quality) => { ($('oQ') as HTMLSelectElement).options[0].text = t('auto') + (view.auto ? ` (${t('now')}: ${t(('q' + q) as Key)})` : ''); }; onLang(() => label(view.q)); view.onAuto = (q) => { label(q); try { localStorage.qa = String(q); } catch { /* privat */ } };
  const setQ = (v: string) => { view.auto = v === 'auto'; let a = 2; try { a = +(localStorage.qa ?? 2); } catch { /* privat */ } const q = (v === 'auto' ? a : +v) as Quality; view.setQuality(q); label(q); try { localStorage.q = v; } catch { /* privat */ } }, oq = $('oQ') as HTMLSelectElement; let saved = 'auto'; try { saved = localStorage.q || 'auto'; } catch { /* privat */ } oq.value = saved; setQ(saved); oq.onchange = () => setQ(oq.value);
  { const a = $('oClock') as HTMLSelectElement, b = $('oSky') as HTMLSelectElement, fill = () => { for (const [s, L, v, p] of [[a, CLOCKS, weather.clock, 'c_'], [b, SKIES, weather.sky, 'w_']] as [HTMLSelectElement, string[], string, string][]) { s.replaceChildren(...L.map((k) => new Option(t((p + k) as Key), k))); s.value = v; } }; onLang(fill); fill(); a.onchange = b.onchange = () => weather.set(a.value as Clock, b.value as Sky); }
  ($('oFps') as HTMLInputElement).onchange = (e) => ($('fps').hidden = !(e.target as HTMLInputElement).checked);
  const say = (s: string) => { $('street').textContent = s; $('street').style.opacity = '1'; showT = 3; };
  const nameAt = (x: number, z: number) => { let b = 9, n = ''; for (const s of city.streets) for (let i = 2; i < s.p.length; i += 2) { const ax = s.p[i - 2], az = s.p[i - 1], ex = s.p[i] - ax, ez = s.p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d < b) { b = d; n = s.name; } } return n; };
  /** ein Simulationsschritt; getrennt vom Zeichnen, damit Tests ihn aufrufen können */
  const step = (dt: number, m: { x: number; y: number; jump: boolean; climb?: boolean; sneak: boolean; lx: number; ly: number }) => { time += dt; wind.value = time; cam.look(m.lx, m.ly); const n = Math.ceil(dt / 0.021); for (let i = 0; i < n; i++) cat.update(dt / n, { ...m, jump: m.jump && !i, climb: m.climb && !i }, cam.yaw, cam, cam.fp); cam.update(dt); city.spray.update(dt); weather.update(dt, cam.fp); life.update(dt, cat, view.q); rig.group.visible = !cam.tooClose; pose(); };
  const draw = () => { city.level = view.q; city.update(cat.x, cat.z, playing ? 3 : 8); city.grass.update(cat.x, cat.z); rig.setShells(view.q === 2 ? 7 : view.q === 1 ? 5 : 3); view.render(city, cat.x, cat.z, cat.y); };
  const shut = () => { photo.close(); orbit.stop(); $('ui').hidden = false; if (cam.fp) rig.setFirstPerson(true); cam.reset(); playing = input.enabled = true; audio.level(false); };
  const photo = new Photo(view.r, draw, (f) => { orbit.zoom(f); }, shut, () => $('title').textContent!);
  input.onPhoto = () => { if (!playing || photo.on) return; playing = input.enabled = false; input.release(); $('ui').hidden = true; if (cam.fp) rig.setFirstPerson(false); orbit.min = 0.35; orbit.max = 9; orbit.start(cam.fp ? orbit.clear(cat.x, cat.vis, cat.z, cat.yaw, 1.2) : cam.yaw, 1.5, 0.2, -0.12); photo.open(); };
  let last = performance.now(), fa = 0, fn = 0; const g = { pause: false };
  const frame = (now: number) => {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, 0.06); last = now; if (g.pause) return;
    const m = input.poll(); if (photo.on) { pose(); audio.update(dt, cat, cam.yaw, false); draw(); return; } step(dt, playing ? m : { x: 0, y: 0, jump: false, sneak: false, lx: 0, ly: 0 }); audio.update(dt, cat, cam.yaw, playing); if (playing) { quests.update(dt, cat); prog.update(dt); offer(dt); mini.update(dt); } draw(); if (canClimb !== (!!cat.near && !quests.canCatch)) $('bClimb').hidden = !(canClimb = !!cat.near && !quests.canCatch); if (playing) view.adapt(raw);
    if ((streetT -= dt) < 0) { streetT = 0.6; const n = cat.atEdge ? t('edge') : nameAt(cat.x, cat.z) || (cat.x < -125 && cat.x > -580 && cat.z < 60 && city.park.has(cat.x, cat.z) ? 'Mestni park' : ''); if (n && n !== street) say((street = n)); } if (showT > 0 && (showT -= dt) <= 0) $('street').style.opacity = '0';
    fa += raw; if (++fn >= 30) { $('fps').textContent = `${Math.round(fn / fa)} ${t('unitFps')} · ${view.r.info.render.calls} ${t('calls')} · ${Math.round(view.r.info.render.triangles / 1000)}k`; fa = fn = 0; }
  };
  $('load').hidden = true; $('btns').hidden = false; requestAnimationFrame(frame);
  if (debug) (window as any).__g = Object.assign(g, { mini, offer, tips, prog, audio, quests, weather, look, photo, pose, orbit, page, meow, names: boneIndex, view, city, life, cat, cam, rig, input, step, draw, menu, shot(p: number[], t: number[], fov = 60) { const c = view.cam; c.fov = fov; c.updateProjectionMatrix(); c.position.set(p[0], p[1], p[2]); c.lookAt(t[0], t[1], t[2]); draw(); return view.r.info.render; } });
}
main().catch((e) => { console.error(e); $('load').textContent = t('err') + ' ' + e.message; });
