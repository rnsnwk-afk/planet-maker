// Описание планеты: виды, цвета, случайный выбор, имя, паспорт, ссылка. Без экрана и браузера.
import { random, hash } from './rng.js';

// Цвета по высоте: глубина, мелководье, берег, низина, плоскогорье, вершины. Затем воздух и облака.
const c = (name, colors, air, clouds = '#ffffff') => ({ name, colors: colors.split(' ').map((x) => `#${x}`), air, clouds });
export const TYPES = {
  earth: { name: 'Живая', kind: 0, palettes: [
    c('Земля', '04174a 1277b8 e3cf95 3f8f3a 8a7a55 ffffff', '#5fb0ff'), c('Лагуна', '063b5c 19c3c0 fff0b8 6fbf3b b0874c fff8ea', '#7fe3ff'), c('Сирень', '1a0f52 5a4be0 ffc6e6 b04fd0 6b3a8c ffe9ff', '#c08bff'),
    c('Осень', '0c2a3a 2f8f95 f2d28a d9731f 8c3b1c fff3dc', '#ffb27a'), c('Кислота', '143a06 7bd41a e9ff9a 1f8a5a 34506b f2ffd9', '#b7ff5a')] },
  desert: { name: 'Пустыня', kind: 1, palettes: [
    c('Марс', '3a1208 7a2c12 b5532a cf7440 e39a62 f7d6b4', '#ff9d6b', '#ffe0c8'), c('Дюна', '6b4218 a9712c d9a24c ecc274 f6dc9e fff4d6', '#ffd48a', '#fff2d2'), c('Медь', '10302f 1f6a62 4fa58c c97b4a e8a56a ffe3bd', '#8be0c6', '#fff0dd'), c('Уголь', '15100f 332522 5a3a2f 8f4c31 cf7c43 ffc98a', '#ff8a5a', '#ffd9bf')] },
  ice: { name: 'Лёд', kind: 2, palettes: [
    c('Стужа', '0b3a66 2f86c4 8fd0f0 c4e8fa e4f6ff ffffff', '#9fdcff'), c('Европа', '5a2f22 a8674a dcc3a4 ece0cd f7f1e6 ffffff', '#cfe4ff'), c('Аквамарин', '053f4a 0fa3a3 7fe3d2 bdf5e6 e2fff7 ffffff', '#7ff5e0'), c('Аметист', '2a1a66 6a55d8 b7abff dcd4ff f1ecff ffffff', '#b9a6ff')] },
  lava: { name: 'Лава', kind: 3, palettes: [
    c('Жар', 'ffb02e ff4a0a 5a1408 2a100d 3d2420 6b4a40', '#ff6a2a', '#5a4a48'), c('Магма', 'fff07a ff8a1f 6b1f0a 1a1416 2f2a2f 5c5560', '#ffa04a', '#4a4550'), c('Плазма', '9ffcff 18b5ff 0a2a66 0e1024 1f2242 454a7a', '#3fb8ff', '#3a4470'), c('Яд', 'f2ff8a 7dff2e 1d4a12 0f1610 232e24 4c5e4a', '#8cff4a', '#46584a')] },
  gas: { name: 'Газовый гигант', kind: 4, palettes: [
    c('Юпитер', '7a3f22 b86f3f e0b284 f3dfc0 c98f62 fff6e6', '#ffd9b0'), c('Сатурн', 'a57c42 cfa968 ead09a f8eac6 dcbc84 fffaea', '#ffe9b5'), c('Нептун', '0d2a8c 1f56d8 3f8cf5 7fc0ff 2a6ae6 e0f2ff', '#5f9dff'), c('Коралл', 'a3204a e0406a ff7f7a ffb9a0 f25f78 fff0e2', '#ff9d9d'), c('Малахит', '064a3a 0f8a66 4fc79a a7ecc8 1fa57a f2fff6', '#7ff0c0')] },
  rock: { name: 'Камень', kind: 5, palettes: [
    c('Луна', '2b2c30 4a4b50 77777a 9c9a98 bdbab5 e6e3dd', '#b8c4d8'), c('Меркурий', '2a211b 55443a 85705f ab9682 cbb9a5 f0e4d4', '#d8c4a8'), c('Ржавчина', '2a0f0b 5c2418 8f4028 b96a45 d79a72 f2d0b0', '#ffa98a'), c('Кобальт', '0e1730 233a6b 3f61a0 6f8fc4 a3bbdd dfe9f7', '#8fb0ff')] },
};
const KEYS = Object.keys(TYPES);

/** Пределы настроек: [от, до, шаг]. */
export const RANGE = { water: [0, 100], relief: [0, 100], scale: [10, 100], clouds: [0, 100], ice: [0, 100], air: [0, 100], ring: [0, 100], moons: [0, 3], nebula: [0, 100], sun: [-180, 180], tilt: [-60, 60], spin: [-50, 50] };

/** Случайная планета. type можно закрепить. */
export function roll(seed, type) {
  const r = random(seed), kind = type || r.pick(['earth', 'earth', 'earth', 'desert', 'ice', 'lava', 'gas', 'gas', 'rock']), i = (a, b) => r.int(a, b);
  const own = {
    earth: { water: i(42, 66), relief: i(40, 75), scale: i(28, 55), clouds: i(35, 65), ice: i(15, 50), air: i(50, 80) },
    desert: { water: r.chance(0.2) ? i(20, 34) : 0, relief: i(45, 85), scale: i(30, 60), clouds: r.chance(0.5) ? i(8, 28) : 0, ice: i(0, 35), air: i(25, 60) },
    ice: { water: r.chance(0.4) ? i(22, 40) : 0, relief: i(35, 75), scale: i(30, 65), clouds: i(0, 40), ice: i(20, 70), air: i(30, 65) },
    lava: { water: i(26, 46), relief: i(50, 90), scale: i(30, 60), clouds: r.chance(0.4) ? i(15, 35) : 0, ice: 0, air: i(35, 70) },
    gas: { water: 0, relief: i(25, 85), scale: i(25, 80), clouds: 0, ice: 0, air: i(35, 65) },
    rock: { water: 0, relief: i(55, 95), scale: i(30, 70), clouds: 0, ice: r.chance(0.3) ? i(10, 30) : 0, air: i(0, 14) },
  }[kind];
  return { seed, type: kind, palette: i(0, TYPES[kind].palettes.length - 1), ...own, ring: r.chance(kind === 'gas' ? 0.7 : 0.22) ? i(45, 100) : 0, moons: r.pick([0, 0, 1, 1, 2, 3]), nebula: i(25, 85), sun: r.pick([-1, 1]) * i(25, 75), tilt: r.pick([-1, 1]) * i(5, 32), spin: r.pick([-1, 1]) * i(10, 22), name: nameOf(seed) };
}

/** Имя из слогов: одинаковое для одного зерна. */
export function nameOf(seed) {
  const r = random(`имя ${seed}`), start = ['Ор', 'Вел', 'Та', 'Ка', 'Мир', 'Эл', 'Зор', 'Аль', 'Те', 'Но', 'Ли', 'Ас', 'Ир', 'Са', 'Дэ', 'Юн', 'Гел', 'Фе', 'Арк', 'Ме'], mid = ['ве', 'ли', 'та', 'ри', 'до', 'на', 'са', 'ми', 'ло', 'ра', 'не', 'ка', 'зи', 'ту'], end = ['ния', 'рия', 'лон', 'дос', 'рис', 'тея', 'мар', 'сия', 'нар', 'лия', 'тон', 'рея', 'вис', 'дан'];
  const word = r.pick(start) + (r.chance(0.65) ? r.pick(mid) : '') + r.pick(end);
  return word + (r.chance(0.3) ? `-${r.int(2, 9)}` : r.chance(0.15) ? ` ${r.pick(['II', 'III', 'IV', 'VI', 'IX'])}` : '');
}

/** Строка под именем: выдуманные, но связанные с настройками числа. */
export function passport(p) {
  const r = random(`паспорт ${p.seed}`), base = { earth: 14, desert: 38, ice: -120, lava: 860, gas: -130, rock: 60 }[p.type];
  const heat = Math.round(base + r.range(-14, 14) - (p.type === 'earth' ? (p.ice - 30) * 0.5 : 0) + (p.type === 'lava' ? p.water * 6 : 0));
  const day = Math.round(5 + 460 / (Math.abs(p.spin) + 4)), moons = ['нет лун', '1 луна', '2 луны', '3 луны'][p.moons];
  return `${String(heat).replace('-', '−')} °C, сутки ${day} ч, ${moons}`;
}

// тильда разделяет части ссылки, в имени ей не место
const text = (v) => String(v).replace(/~/g, '-').slice(0, 24);

/** Приводит чужие данные к допустимым: ссылка могла прийти испорченной. */
export function clean(raw) {
  const type = KEYS.includes(raw?.type) ? raw.type : 'earth', out = { seed: text(raw?.seed ?? 'земля'), type, name: text(raw?.name ?? '') };
  out.palette = Math.min(TYPES[type].palettes.length - 1, Math.max(0, Math.round(+raw?.palette) || 0));
  for (const [key, [a, b]] of Object.entries(RANGE)) out[key] = Math.min(b, Math.max(a, Math.round(+raw?.[key]) || 0));
  return out;
}
const ORDER = ['palette', ...Object.keys(RANGE)];
export const toLink = (p) => encodeURIComponent([p.seed, KEYS.indexOf(p.type), ...ORDER.map((k) => p[k]), p.name].join('~'));
export function fromLink(text) {
  let parts;
  try { parts = decodeURIComponent(String(text).replace(/^#/, '')).split('~'); } catch { return null; }
  if (parts.length !== ORDER.length + 3 || !parts[0] || !/^\d$/.test(parts[1]) || !KEYS[+parts[1]]) return null;
  return clean({ seed: parts[0], type: KEYS[+parts[1]], name: parts.at(-1), ...Object.fromEntries(ORDER.map((k, i) => [k, parts[i + 2]])) });
}
export const seedNumber = (seed) => hash(seed) >>> 0;

/** Где сейчас луны: одна плоскость с кольцом, небольшой наклон у каждой. */
export function moonsAt(p, time) {
  const r = random(`луны ${p.seed}`), out = [], rings = p.ring > 0;
  for (let i = 0; i < p.moons; i++) {
    const far = (rings ? 2.75 : 1.75) + i * 0.62 + r.range(0, 0.25), size = r.range(0.07, 0.19) * (i === 1 ? 0.7 : 1), start = r.range(0, 6.28), lean = r.range(-0.28, 0.28), a = start + (time * 0.55) / far ** 1.5;
    out.push({ x: far * Math.cos(a) * Math.cos(lean), y: far * Math.cos(a) * Math.sin(lean), z: far * Math.sin(a), size, tone: r.range(0.55, 1) });
  }
  return out;
}
