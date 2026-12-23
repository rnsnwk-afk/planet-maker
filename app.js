import { $, load, store, toast, icons, calm, copy } from './kit.js';
import { group, slider, palettes, cards, toggle, button, row, onFrame, quiet, film, isFilming, png, fail, fullscreen } from './studio.js';
import { seed } from './rng.js';
import { TYPES, RANGE, roll, nameOf, passport, clean, toLink, fromLink } from './planet.js';
import { createSpace } from './space.js';

const KEY = 'orbita', canvas = $('canvas'), view = $('.view');
const space = createSpace(canvas);
if (!space) fail('Планета не запустилась', 'Этому браузеру не хватает WebGL2. Обновите его или откройте страницу в другом.');

const FIRST = { ...roll('талассия', 'earth'), palette: 0, water: 54, relief: 62, scale: 38, clouds: 46, ice: 34, air: 66, ring: 0, moons: 1, nebula: 62, sun: 58, tilt: 18, spin: 12, name: 'Талассия' };
let p = clean(fromLink(location.hash.slice(1)) || load(KEY, FIRST)), caption = false, past = [];
let yaw = 0.4, pitch = 0.16, drift = [0, 0], zoom = 1, clock = 0, born = -9, box = null, playing = !calm;
const FULL_SIZE = Math.min(devicePixelRatio || 1, 2) * Math.min(screen.width, screen.height) > 900 ? 1024 : 512;

const save = () => { clearTimeout(save.t); save.t = setTimeout(() => store(KEY, p), 300); };
/** Меняет настройку. Если задета поверхность, пересчитывает её: на ходу грубо, потом подробно. */
function set(part, surface = false) {
  Object.assign(p, part);
  save();
  if (!surface) return;
  space.prepare(p, 128, true);
  clearTimeout(set.t);
  set.t = setTimeout(() => space.prepare(p, FULL_SIZE), 260);
}
function show(next, remember = true) {
  if (remember) { past.push({ ...p }); if (past.length > 50) past.shift(); }
  p = clean(next);
  if (!p.name) p.name = nameOf(p.seed);
  space.prepare(p, 256, true);
  clearTimeout(set.t);
  set.t = setTimeout(() => space.prepare(p, FULL_SIZE), 700);
  born = clock;
  drift = [playing ? 2.6 : 0, 0];
  sync();
  save();
}
const random = (type) => show(roll(seed(), type));

// --- настройки ---
const ui = {}, range = (key, title, surface, text) => (ui[key] = slider(title, { min: RANGE[key][0], max: RANGE[key][1], value: p[key], text, on: (v) => { set({ [key]: v }, surface); label(); } }));
const kinds = Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, t.name]));
const field = document.createElement('label');
field.className = 'lab';
field.innerHTML = 'Имя<input class="in" maxlength="24" autocomplete="off" spellcheck="false">';
const input = $('input', field);
input.oninput = () => { set({ name: input.value.trim() || nameOf(p.seed) }); label(); };

group('Планета', 'planet', ui.type = cards('', kinds, { value: p.type, on: (type) => show({ ...roll(p.seed, type), name: p.name }) }), field, row(button('Случайная', 'dice', () => random(), 'main'), button('Другая такая', 'reset', () => random(p.type))));
group('Поверхность', 'layers', range('water', 'Вода', true), range('relief', 'Рельеф', true), range('scale', 'Мелкие формы', true), range('clouds', 'Облака'), range('ice', 'Льды', true));
const colors = group('Цвета', 'palette');
group('Космос', 'spark', range('sun', 'Солнце', false, (v) => (Math.abs(v) < 20 ? 'за спиной' : Math.abs(v) > 160 ? 'за планетой' : v > 0 ? 'справа' : 'слева')), range('ring', 'Кольца', false, (v) => v || 'нет'), range('moons', 'Луны', false, (v) => v || 'нет'), range('air', 'Воздух'), range('nebula', 'Туманность'), range('tilt', 'Наклон', false, (v) => `${v}°`), range('spin', 'Вращение', false, (v) => (v ? Math.abs(v) : 'нет')));
group('Сохранить', 'download',
  row(button('Квадрат', 'image', () => picture(2400, 2400), 'main'), button('Обои телефона', 'phone', () => picture(...tall())), button('Обои компьютера', 'screen', () => picture(3840, 2160))),
  row(button('Видео, 8 секунд', 'video', () => film(canvas, name(), { seconds: 8 })), button('Ссылка', 'link', () => copy(`${location.href.split('#')[0]}#${toLink(p)}`, 'Ссылка на планету скопирована'))),
  toggle('Подпись на картинке', { value: caption, on: (v) => { caption = v; } }));

function sync() {
  for (const key of Object.keys(RANGE)) ui[key].set(p[key]);
  ui.type.set(p.type);
  $('.pals', colors)?.remove();
  colors.append(palettes('Палитра', TYPES[p.type].palettes, { value: p.palette, on: (v) => set({ palette: v }, true) }));
  ui.water.hidden = ui.ice.hidden = ui.clouds.hidden = p.type === 'gas';
  $('span', ui.water).firstChild.data = p.type === 'lava' ? 'Лавовые озёра' : 'Вода';
  $('span', ui.relief).firstChild.data = p.type === 'gas' ? 'Бури' : 'Рельеф';
  $('span', ui.scale).firstChild.data = p.type === 'gas' ? 'Полосы' : 'Мелкие формы';
  $('#undo').disabled = !past.length;
  input.value = p.name;
  label();
}
function label() { $('.name strong').textContent = p.name; $('.name span').textContent = passport(p); }

// --- картинки ---
const name = () => `planeta-${p.name.toLowerCase().replace(/[^а-яёa-z0-9]+/gi, '-')}`;
const tall = () => { const k = Math.min(3, devicePixelRatio || 1), [a, b] = [screen.width * k, screen.height * k].sort((x, y) => x - y); return b / a > 1.5 && a >= 700 ? [Math.round(a), Math.round(b)] : [1080, 2400]; };
const reach = (w, h) => (p.ring ? (h > w * 1.2 ? 1.72 : 2.3) : 1.36) / zoom;
let busy = false;
async function picture(width, height) {
  if (busy) return;
  busy = true;
  toast('Рисую картинку');
  try {
    const out = await space.picture(p, { x: width / 2, y: height / 2, radius: Math.min(width, height) / 2 / reach(width, height) }, { yaw, pitch, time: clock }, width, height);
    if (!out) return toast('Не хватило памяти на картинку такого размера');
    if (caption) {
      const c = out.getContext('2d'), u = Math.min(width, height) / 24;
      c.textAlign = 'center';
      c.fillStyle = '#fff';
      c.font = `600 ${u * 1.5}px Geologica, sans-serif`;
      c.fillText(p.name, width / 2, height - u * 3.2);
      c.globalAlpha = 0.75;
      c.font = `400 ${u * 0.62}px Geologica, sans-serif`;
      c.fillText(passport(p), width / 2, height - u * 2);
    }
    await png(out, `${name()}.png`);
  } finally { busy = false; }
}

// --- касания: одним пальцем вращаем, двумя приближаем ---
const fingers = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, [e.clientX, e.clientY]); drift = [0, 0]; pinch = 0; });
canvas.addEventListener('pointermove', (e) => {
  const old = fingers.get(e.pointerId);
  if (!old || !box) return;
  const now = [e.clientX, e.clientY], r = box.radius;
  fingers.set(e.pointerId, now);
  if (fingers.size === 1) {
    const dx = (now[0] - old[0]) / r, dy = (now[1] - old[1]) / r;
    yaw += dx; pitch = Math.min(1.35, Math.max(-1.35, pitch + dy));
    drift = [drift[0] * 0.6 + dx * 24, drift[1] * 0.6 + dy * 24];
  } else {
    const [a, b] = [...fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoomBy(far / pinch);
    pinch = far;
  }
});
const lift = (e) => { fingers.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
const zoomBy = (k) => { zoom = Math.min(3.2, Math.max(0.45, zoom * k)); };

$('#undo').onclick = () => { if (past.length) show(past.pop(), false); };
$('#dice').onclick = () => random();
$('#full').onclick = () => { quiet(true); toast('Кнопки вернутся по двойному касанию'); };
let tapped = 0;
view.addEventListener('pointerup', () => { if (document.body.classList.contains('quiet')) { if (performance.now() - tapped < 340) quiet(false); tapped = performance.now(); } });
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input:not([type=range]),textarea')) return;
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); $('#undo').click(); }
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (e.code === 'KeyR') random();
  else if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); playing = !playing; }
  else if (e.code === 'KeyH') quiet(!document.body.classList.contains('quiet'));
  else if (e.code === 'KeyF') fullscreen();
  else if (e.code === 'Escape') quiet(false);
  else if (e.target === document.body && e.code.startsWith('Arrow')) { e.preventDefault(); const k = 0.12; yaw += e.code === 'ArrowRight' ? k : e.code === 'ArrowLeft' ? -k : 0; pitch = Math.min(1.35, Math.max(-1.35, pitch + (e.code === 'ArrowDown' ? k : e.code === 'ArrowUp' ? -k : 0))); }
});
addEventListener('hashchange', () => { const next = fromLink(location.hash.slice(1)); if (next) show(next); });
icons();

let area = null, last = performance.now(), slow = 0, limit = 2;
onFrame((a) => { area = a; view.style.setProperty('--low', `${a.bottom}px`); });
function tick(now) {
  requestAnimationFrame(tick);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw);
  last = now;
  if (document.hidden || !area) return;
  const baking = space.work();
  slow = raw < 0.2 && !baking ? slow * 0.97 + (raw > 0.026 ? 0.03 : 0) : slow;
  if (slow > 0.8 && limit > 1 && !isFilming()) { limit = limit > 1.5 ? 1.5 : 1; slow = 0; }
  space.fit(limit);
  if (playing) clock += dt;
  if (!fingers.size) {
    if (playing) yaw += ((dt * p.spin * Math.PI) / 180) * 0.6;
    yaw += drift[0] * dt; pitch = Math.min(1.35, Math.max(-1.35, pitch + drift[1] * dt));
    const f = Math.exp(-dt * 2.4); drift = [drift[0] * f, drift[1] * f];
  }
  const freeH = area.height - area.bottom - area.top - 56, want = { x: area.width / 2, y: area.top + freeH / 2, radius: Math.max(40, Math.min(area.width, freeH) / 2 / reach(area.width, freeH)) }, k = box && !calm ? 1 - Math.exp(-dt * 9) : 1;
  box = box ? { x: want.x, y: box.y + (want.y - box.y) * k, radius: box.radius + (want.radius - box.radius) * k } : want;
  const t = Math.min(1, (clock - born) / 0.7), pop = calm || !playing ? 1 : 1 - 0.35 * (1 - t) ** 3, s = canvas.width / area.width;
  space.draw(p, { x: box.x * s, y: box.y * s, radius: box.radius * s * pop }, { yaw, pitch, time: clock });
}
if (space) {
  if (!p.name) p.name = nameOf(p.seed);
  space.fit(2);
  space.prepare(p, FULL_SIZE);
  sync();
  requestAnimationFrame(tick);
  // картинки на кнопках рисуются по одной, чтобы не задерживать первый кадр
  const list = Object.keys(TYPES), pictures = [];
  const next = () => { const i = pictures.length; if (i === list.length) return; pictures.push(space.thumb({ ...roll('образец' + i, list[i]), palette: 0, ring: list[i] === 'gas' ? 60 : 0, moons: 0, sun: 42, nebula: 60 }, 208, 124).toDataURL()); ui.type.pictures(pictures); setTimeout(next, 90); };
  setTimeout(next, 900);
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
