import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, RANGE, roll, nameOf, passport, clean, toLink, fromLink, moonsAt } from '../planet.js';

test('одно зерно даёт одну и ту же планету, все настройки в пределах', () => {
  assert.deepEqual(roll('мир'), roll('мир'));
  const kinds = new Set();
  for (let i = 0; i < 500; i++) {
    const p = roll(`п${i}`);
    kinds.add(p.type);
    assert.deepEqual(clean(p), p, `зерно п${i} вышло за пределы`);
  }
  assert.equal(kinds.size, Object.keys(TYPES).length);
});

test('вид планеты можно закрепить', () => {
  for (const type of Object.keys(TYPES)) assert.equal(roll('а', type).type, type);
});

test('у газового гиганта нет воды, облаков и льдов, у камня почти нет воздуха', () => {
  for (let i = 0; i < 60; i++) {
    const gas = roll(`г${i}`, 'gas'), rock = roll(`к${i}`, 'rock');
    assert.equal(gas.water + gas.clouds + gas.ice, 0);
    assert.ok(rock.air < 15);
  }
});

test('ссылка возвращает ту же планету, даже с тильдой и пробелом в имени', () => {
  for (const name of ['Орвения', 'Дом III', 'Ёж №5 ~ Ко']) {
    const p = clean({ ...roll('ссылка'), name });
    assert.deepEqual(fromLink(toLink(p)), p);
    assert.deepEqual(fromLink(`#${toLink(p)}`), p);
  }
});

test('испорченная ссылка не ломает страницу', () => {
  for (const bad of ['', '#', 'abc', '%E0%A4%A', '~'.repeat(15), 'x~99~1']) assert.equal(fromLink(bad), null, bad);
  const p = clean({ type: 'нет', water: 1e9, moons: 'много', palette: -4, name: 'я'.repeat(80) });
  assert.equal(p.type, 'earth');
  assert.equal(p.water, 100);
  assert.equal(p.moons, 0);
  assert.equal(p.palette, 0);
  assert.equal(p.name.length, 24);
});

test('имена читаются, паспорт без пропусков', () => {
  for (let i = 0; i < 300; i++) {
    const name = nameOf(`и${i}`);
    assert.match(name, /^[А-ЯЁ][а-яё]{3,}(-\d| (II|III|IV|VI|IX))?$/);
    assert.match(passport(roll(`и${i}`)), /^−?\d+ °C, сутки \d+ ч, (нет лун|1 луна|[23] луны)$/);
  }
});

test('луны не задевают планету и друг друга, кольцо их не пересекает', () => {
  for (let i = 0; i < 200; i++) for (const time of [0, 13, 700]) {
    const p = { ...roll(`л${i}`), moons: 3 }, list = moonsAt(p, time), edge = p.ring ? 1.55 + (p.ring / 100) * 0.85 : 1;
    assert.equal(list.length, 3);
    list.forEach((m, j) => {
      assert.ok(Math.hypot(m.x, m.y, m.z) - m.size > edge, `зерно л${i}`);
      list.slice(j + 1).forEach((o) => assert.ok(Math.hypot(m.x - o.x, m.y - o.y, m.z - o.z) > m.size + o.size));
    });
  }
});

test('у каждого вида есть палитры по шесть цветов', () => {
  for (const t of Object.values(TYPES)) for (const c of t.palettes) assert.ok(c.colors.length === 6 && [...c.colors, c.air, c.clouds].every((x) => /^#[\da-f]{6}$/.test(x)), c.name);
  assert.equal(Object.keys(RANGE).length, 12);
});
