// Показ планеты. Поверхность один раз запекается в кубическую текстуру, поэтому вращение остаётся лёгким.
import { open, FULL, toCanvas } from './gl.js';
import { vec, flat } from './palettes.js';
import { SURFACE, SPACE, FRAME } from './shaders.js';
import { TYPES, moonsAt, seedNumber } from './planet.js';

const mul = (a, b) => a.map((row) => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const RAD = Math.PI / 180;

export function createSpace(canvas) {
  const g = open(canvas);
  if (!g) return null;
  const { gl } = g, deep = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const surface = g.program(FULL, SURFACE), space = g.program(FULL, SPACE), frame = g.program(FULL, FRAME);

  function globe(size) {
    const levels = Math.log2(size) + 1, make = (inner) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, inner, size, size);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const skin = make(gl.RGBA8), form = make(deep ? gl.RGBA16F : gl.RGBA8), buffer = gl.createFramebuffer();
    return { size, skin, form, buffer, drop() { gl.deleteTexture(skin); gl.deleteTexture(form); gl.deleteFramebuffer(buffer); } };
  }
  const look = (p) => { const t = TYPES[p.type], c = t.palettes[p.palette]; return { t, c }; };
  function bakeFace(cube, p, face) {
    const { t, c } = look(p);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cube.buffer);
    [cube.skin, cube.form].forEach((tex, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, tex, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    surface.set({ face, kind: t.kind, pal: flat(c.colors), seed: seedNumber(p.seed), water: p.water / 100, relief: p.relief / 100, scale: p.scale / 100, ice: p.ice / 100 });
    g.fill({ frame: cube.buffer, width: cube.size, height: cube.size });
  }
  function seal(cube) { for (const t of [cube.skin, cube.form]) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); } }
  const bake = (p, size) => { const cube = globe(size); for (let i = 0; i < 6; i++) bakeFace(cube, p, i); seal(cube); return cube; };

  let cube = null, coming = null, back = null, backKey = '';
  /** Небо зависит только от размера кадра, зерна и цветов. */
  function heaven(p, width, height) {
    const place = g.target(width, height), { c } = look(p), [a, b, d] = [c.air, c.colors[1], c.colors[3]].map((x) => vec(x).map((v) => v ** 2.2));
    space.set({ size: [width, height], unit: Math.max(width, height) / 2, nebula: p.nebula / 100, a, b, c: d, seed: seedNumber(`небо ${p.seed}`) });
    g.fill(place);
    return place;
  }
  /** view: { x, y, radius } в точках кадра, pose: { yaw, pitch, time } */
  function paint(p, globe_, sky, view, pose, width, height, place = null) {
    const { t, c } = look(p), hold = mul(rx(pose.pitch), rz(-p.tilt * RAD)), body = mul(hold, ry(pose.yaw)), air = mul(hold, ry(pose.yaw * 1.06 + pose.time * 0.006));
    const moons = moonsAt(p, pose.time), list = new Float32Array(12), tones = [1, 1, 1], s = p.sun * RAD, up = 0.2;
    moons.forEach((m, i) => { list.set(hold.map((row) => row[0] * m.x + row[1] * m.y + row[2] * m.z), i * 4); list[i * 4 + 3] = m.size; tones[i] = m.tone; });
    const R = view.radius, ring = p.ring / 100;
    frame.set({
      skin: globe_.skin, form: globe_.form, space: sky, ground: body.flat(), sky: air.flat(), axis: hold.map((r) => r[1]), sun: [Math.sin(s) * Math.cos(up), Math.sin(up), Math.cos(s) * Math.cos(up)],
      half_: [width / 2 / R, height / 2 / R], shift: [(view.x - width / 2) / R, (height / 2 - view.y) / R], px: 0.9 / R, face: globe_.size,
      air: vec(c.air), tint: vec(c.clouds), dense: p.air / 100, clouds: p.clouds / 100, bump: ((0.035 + 0.06 * (p.relief / 100)) * globe_.size) / 1.6, night: t.kind === 0 ? 1 : 0, gas: t.kind === 4 ? 1 : 0,
      ring: [1.32, 1.55 + ring * 0.85, p.ring ? 0.35 + ring * 0.6 : 0], ringA: vec(c.colors[t.kind === 3 ? 4 : 2]), ringB: vec(c.colors[5]), moons: list, tones, count: moons.length,
    });
    g.fill(place);
  }
  return {
    fit: g.fit, gl,
    /** Готовит поверхность: сначала быстро и грубо, потом по одной грани за кадр подробно. */
    prepare(p, size, quick) {
      coming?.cube.drop();
      coming = null;
      if (quick || !cube) { const old = cube; cube = bake(p, quick ? 128 : 256); old?.drop(); }
      if (!quick && size > 256) coming = { p: { ...p }, cube: globe(size), face: 0 };
    },
    work() {
      if (!coming) return false;
      bakeFace(coming.cube, coming.p, coming.face++);
      if (coming.face === 6) { seal(coming.cube); cube?.drop(); cube = coming.cube; coming = null; }
      return true;
    },
    draw(p, view, pose) {
      const key = [p.seed, p.type, p.palette, p.nebula, canvas.width, canvas.height].join();
      if (key !== backKey) { back?.drop(); back = heaven(p, canvas.width, canvas.height); backKey = key; }
      paint(p, cube, back, view, pose, canvas.width, canvas.height);
    },
    /** Маленькая картинка для кнопки. */
    thumb(p, width, height) {
      const c = bake(p, 128), sky = heaven(p, width, height), place = g.target(width, height);
      paint(p, c, sky, { x: width / 2, y: height / 2, radius: height * 0.4 }, { yaw: 0.6, pitch: 0.12, time: 0 }, width, height, place);
      const out = toCanvas(gl, place);
      [c, sky, place].forEach((x) => x.drop());
      return out;
    },
    /** Большая картинка. Грани считаются по очереди, чтобы телефон не завис. */
    async picture(p, view, pose, width, height) {
      const place = g.target(width, height);
      if (!place.ok || gl.getError()) { place.drop(); return null; }
      const c = globe(1024);
      for (let i = 0; i < 6; i++) { bakeFace(c, p, i); await new Promise((r) => setTimeout(r, 30)); }
      seal(c);
      const sky = heaven(p, width, height);
      paint(p, c, sky, view, pose, width, height, place);
      const out = toCanvas(gl, place);
      [c, sky, place].forEach((x) => x.drop());
      return out;
    },
  };
}
