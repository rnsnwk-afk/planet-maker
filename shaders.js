// Шейдеры: поверхность планеты, звёздное небо и итоговый кадр.
const NOISE = `uniform uint seed;
uint mixer(ivec3 p) {
  uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint h = q.x ^ q.y ^ q.z ^ seed;
  h = (h ^ (h >> 15)) * 2246822519u;
  h = (h ^ (h >> 13)) * 3266489917u;
  return h ^ (h >> 16);
}
vec3 spread(uint h) { return vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) / 511.5 - 1.0; }
float corner(ivec3 c, vec3 f) { return dot(spread(mixer(c)), f); }
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(corner(i, f), corner(i + ivec3(1,0,0), f - vec3(1,0,0)), u.x), mix(corner(i + ivec3(0,1,0), f - vec3(0,1,0)), corner(i + ivec3(1,1,0), f - vec3(1,1,0)), u.x), u.y),
    mix(mix(corner(i + ivec3(0,0,1), f - vec3(0,0,1)), corner(i + ivec3(1,0,1), f - vec3(1,0,1)), u.x), mix(corner(i + ivec3(0,1,1), f - vec3(0,1,1)), corner(i + ivec3(1,1,1), f - vec3(1,1,1)), u.x), u.y), u.z) * 1.35;
}
const mat3 TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
float fbm(vec3 p, int n) { float s = 0.0, k = 0.5; for (int i = 0; i < n; i++) { s += k * noise(p); p = TURN * p * 2.03 + 1.7; k *= 0.5; } return s; }
float ridge(vec3 p, int n) { float s = 0.0, k = 0.5, w = 1.0; for (int i = 0; i < n; i++) { float r = 1.0 - abs(noise(p)); r *= r * w; s += k * r; w = clamp(r * 1.8, 0.0, 1.0); p = TURN * p * 2.07 + 4.1; k *= 0.5; } return s; }
`;

/** Одна грань куба: цвет, высота, вода и облака для каждого направления. */
export const SURFACE = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
layout(location=0) out vec4 skin;
layout(location=1) out vec4 form;
uniform int face, kind;
uniform vec3 pal[6];
uniform float water, relief, scale, ice;
${NOISE}
vec3 along(vec2 p) {
  if (face == 0) return vec3(1.0, -p.y, -p.x);
  if (face == 1) return vec3(-1.0, -p.y, p.x);
  if (face == 2) return vec3(p.x, 1.0, p.y);
  if (face == 3) return vec3(p.x, -1.0, -p.y);
  if (face == 4) return vec3(p.x, -p.y, 1.0);
  return vec3(-p.x, -p.y, -1.0);
}
// кратеры: ямы с валом в случайных местах
float craters(vec3 p, float many) {
  ivec3 c = ivec3(floor(p));
  vec3 f = fract(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    ivec3 o = ivec3(x, y, z);
    uint k = mixer(c + o);
    if (float(k & 255u) / 255.0 > many) continue;
    vec3 q = spread(k) * 0.35 + 0.5;
    float r = 0.16 + 0.26 * float((k >> 8) & 255u) / 255.0, d = length(vec3(o) + q - f) / r;
    if (d > 1.7) continue;
    float bowl = d * d - 1.0, rim = exp(-pow((d - 1.0) * 4.2, 2.0));
    h += (min(0.0, bowl) * 0.75 + rim * 0.42) * r;
  }
  return h;
}
void main() {
  vec3 n = normalize(along(uv * 2.0 - 1.0));
  float size = mix(0.7, 3.1, scale);
  vec3 q = n * size + vec3(float(seed & 63u), float((seed >> 6) & 63u), float((seed >> 12) & 63u));
  float h = 0.5, wet = 0.0, glow = 0.0, cover = 0.0;
  vec3 col;
  if (kind == 4) { // газовый гигант: пояса, завихрения, бури
    vec3 s = n;
    float eye = 0.0;
    for (int i = 0; i < 7; i++) {
      vec3 v = spread(mixer(ivec3(i, 77, 5)));
      vec3 at = normalize(vec3(v.x, v.y * 0.55, v.z) + 1e-3);
      float r = (i == 0 ? 0.24 : 0.05 + 0.09 * abs(v.z)) * (0.6 + relief * 0.7);
      vec3 d = (n - at) * vec3(1.0, 1.9, 1.0);
      float k = exp(-dot(d, d) / (r * r)), a = k * 3.6 * sign(at.y + 0.01);
      vec3 o = s - at;
      s = at + o * cos(a) + cross(at, o) * sin(a) + at * dot(at, o) * (1.0 - cos(a));
      eye = max(eye, smoothstep(0.35, 0.95, k) * (i == 0 ? 1.0 : 0.6));
    }
    vec3 w = s * vec3(2.2, 5.0, 2.2) * (0.6 + scale) + 9.0;
    vec3 z = vec3(fbm(w, 4), 0.0, fbm(w + 13.0, 4));
    float wave = fbm(w * 1.7 + z * 2.4, 5), lat = s.y + relief * (0.075 * z.x + 0.05 * wave);
    float band = 0.5 + 0.62 * fbm(vec3(lat * mix(3.0, 9.0, scale), 3.3, 7.7), 4) + 0.10 * relief * wave;
    float thread = fbm(vec3(s.x * 2.5, lat * 46.0, s.z * 2.5), 3);
    float t = clamp(band + thread * 0.13, 0.0, 1.0) * 4.0;
    int i = int(min(t, 3.0));
    col = mix(pal[i], pal[i + 1], smoothstep(0.0, 1.0, t - float(i)));
    col = mix(col, pal[0], eye * 0.6);
    col = mix(col, pal[5], smoothstep(0.16, 0.42, wave) * 0.4 * relief);
    h = 0.5 + 0.05 * thread + 0.08 * wave;
  } else {
    vec3 w = vec3(fbm(q + 1.7, 3), fbm(q + 9.2, 3), fbm(q + 5.3, 3));
    float base = fbm(q + w * 0.9, 8), rough = ridge(q * 2.1 + w * 0.8, 6), crack = 0.0;
    if (kind == 0) h = 0.5 + base * 0.95 + (rough - 0.42) * relief * 0.42 * smoothstep(-0.12, 0.18, base);
    else if (kind == 1) { // пустыня: барханы и каньоны
      float dune = abs(sin((q.x + q.z * 0.6 + w.x * 2.2) * 16.0 + noise(q * 5.0) * 2.0));
      h = 0.5 + base * 0.75 + (rough - 0.4) * relief * 0.5 + (0.5 - dune) * 0.035 * relief * smoothstep(0.1, -0.15, base) + craters(q * 3.1, 0.28) * 0.35 * relief;
      h -= pow(1.0 - abs(noise(q * 0.9 + w * 0.7)), 18.0) * 0.22 * relief;
    } else if (kind == 2) { // лёд: ровные поля и трещины
      crack = pow(1.0 - abs(noise(q * 1.7 + w * 1.4)), 26.0) + 0.7 * pow(1.0 - abs(noise(q * 4.1 + w * 2.0)), 22.0);
      h = 0.56 + base * 0.5 + (rough - 0.4) * relief * 0.22 - crack * 0.07 * (0.4 + relief);
    } else if (kind == 3) h = 0.5 + base * 0.8 + (rough - 0.4) * relief * 0.5;
    else { // камень
      float big = craters(q * 1.3, 0.6), mid = craters(q * 3.7 + 11.0, 0.55), small = craters(q * 9.7 + 5.0, 0.5) + 0.5 * craters(q * 23.0 + 5.0, 0.4);
      h = 0.55 + base * 0.32 + (big * 0.75 + mid * 0.42 + small * 0.2) * (0.25 + relief) + (rough - 0.4) * relief * 0.1;
    }
    float sea = kind == 3 ? water * 0.9 + 0.03 : water * 0.98, land = (h - sea) / max(0.12, 1.02 - sea);
    float moist = fbm(q * 1.4 + 21.0, 5), pole = abs(n.y) + fbm(q * 2.6 + 3.0, 5) * 0.16;
    float cap = ice > 0.0 ? smoothstep(-0.02, 0.05, pole - (1.05 - ice * 0.75) + max(0.0, land) * 0.35) : 0.0;
    if (h < sea && water > 0.0) {
      float depth = clamp((sea - h) / 0.26, 0.0, 1.0);
      if (kind == 3) { // лавовые озёра
        float crust = smoothstep(0.02, 0.4, fbm(q * 5.0 + w * 3.0, 5) + 0.12);
        col = mix(pal[0], pal[1], depth * 0.4 + crust * 0.6);
        col = mix(col, pal[2], crust * 0.75);
        glow = 1.0 - crust * 0.85;
      } else {
        col = mix(pal[1], pal[0], pow(depth, 0.55));
        wet = 1.0;
        cap *= 0.94;
      }
      h = sea - (kind == 3 ? 0.0 : 0.004);
      if (cap > 0.0) { col = mix(col, pal[5], cap); wet *= 1.0 - cap; h += cap * 0.012; }
    } else {
      float t = clamp(land * 1.25 + moist * 0.22, 0.0, 1.0);
      if (kind == 1 || kind == 5) { // без воды в дело идут все шесть цветов
        float u = clamp(h * 1.15 - 0.1 + moist * 0.28, 0.0, 0.999) * 5.0; int i = int(min(u, 4.0));
        col = mix(pal[i], pal[i + 1], smoothstep(0.0, 1.0, u - float(i)));
        if (kind == 1) col = mix(col, col * 0.72, smoothstep(0.05, 0.3, fbm(q * 0.8 + 40.0, 4)));
      } else {
        col = mix(pal[3], pal[4], smoothstep(0.22, 0.55, t));
        col = mix(col, pal[2], smoothstep(0.05, 0.3, moist) * 0.55 * (1.0 - smoothstep(0.3, 0.6, t)));
        col = mix(col, pal[5], smoothstep(0.62, 0.8, t));
        if (kind != 2 && water > 0.0) col = mix(pal[2], col, smoothstep(0.0, 0.045, land));
      }
      if (kind == 2) col = mix(col, pal[1], clamp(crack, 0.0, 1.0) * 0.85);
      if (kind == 3) { float vein = pow(1.0 - abs(noise(q * 2.3 + w * 1.6)), 20.0) * smoothstep(0.55, 0.0, land); glow = vein; col = mix(col, pal[1], vein); }
      col *= 0.88 + 0.24 * (0.5 + noise(q * 26.0) * 0.5);
      col = mix(col, pal[5], cap);
      h += cap * 0.02;
      if (kind == 0 && water > 0.05) { // огни городов на ночной стороне
        float town = smoothstep(0.16, 0.5, noise(q * 9.0 + 50.0)) * smoothstep(0.55, 0.05, land) * (1.0 - cap), dots = pow(max(0.0, noise(q * 62.0)), 1.6);
        glow = clamp(town * dots * 3.2, 0.0, 1.0);
      }
    }
  }
  vec3 cq = n * vec3(1.6, 2.5, 1.6) + float(seed & 31u) + 30.0;
  vec3 cw = vec3(fbm(cq, 4), fbm(cq + 7.0, 4), fbm(cq + 3.0, 4));
  cover = 0.5 + 0.9 * fbm(cq + cw * 1.7, 7);
  skin = vec4(clamp(col, 0.0, 1.0), glow);
  form = vec4(h, wet, cover, 1.0);
}`;

/** Звёзды и туманность. Считаются один раз на размер кадра. */
export const SPACE = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform float unit, nebula;
uniform vec3 a, b, c;
${NOISE}
void main() {
  vec2 p = (uv - 0.5) * size / unit;
  vec3 q = vec3(p * 0.75, float(seed & 63u));
  float w = fbm(q + 4.0, 4), cloud = fbm(q * 1.2 + vec3(w * 2.2), 6) + 0.1, dust = ridge(q * 1.6 + w, 5);
  vec3 sky = vec3(0.004, 0.005, 0.011);
  float mist = smoothstep(-0.12, 0.62, cloud) * nebula;
  sky += mix(a, b, smoothstep(-0.3, 0.35, w)) * mist * 0.24 + c * pow(max(mist, 0.0), 3.0) * 0.55;
  sky *= mix(1.0, 0.35 + dust, nebula * 0.8);
  for (int layer = 0; layer < 4; layer++) {
    float grid = 7.0 * pow(1.9, float(layer));
    if (unit / grid < 11.0) break;
    vec2 g = p * grid; ivec2 cell = ivec2(floor(g));
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      ivec2 o = cell + ivec2(x, y);
      uint k = mixer(ivec3(o, layer + 90));
      float rare = float(k & 255u) / 255.0;
      if (rare > (layer == 0 ? 0.3 : 0.2)) continue;
      vec3 r = spread(k) * 0.5 + 0.5;
      vec2 d = (g - vec2(o) - r.xy) / grid * unit;
      float power = pow(r.z, 4.0) * (layer == 0 ? 2.6 : 0.95) + 0.07, soft = max(0.75, unit / 900.0) * (layer == 0 ? 1.45 : 1.0), l = length(d);
      float star = exp(-l * l / (soft * soft * 1.2)) * power + (layer == 0 ? 0.05 * power * exp(-l / (soft * 5.0)) : 0.0);
      if (layer == 0 && r.z > 0.86) star += power * 0.16 * (exp(-abs(d.x) / (soft * 0.5) - abs(d.y) / (soft * 8.0)) + exp(-abs(d.y) / (soft * 0.5) - abs(d.x) / (soft * 8.0)));
      sky += star * mix(vec3(0.65, 0.8, 1.0), vec3(1.0, 0.82, 0.62), float((k >> 9) & 255u) / 255.0);
    }
  }
  color = vec4(pow(clamp(sky, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

/** Кадр: небо, солнце, планета с воздухом и облаками, кольцо, луны, тени. */
export const FRAME = `#version 300 es
precision highp float;
precision highp samplerCube;
in vec2 uv;
out vec4 color;
uniform samplerCube skin, form;
uniform sampler2D space;
uniform mat3 ground, sky;      // из мира в координаты поверхности и облаков
uniform vec3 sun, axis, air, haze, tint, ringA, ringB;
uniform vec2 half_, shift;     // половина кадра и сдвиг центра в радиусах планеты
uniform float px, dense, clouds, bump, night, face, gas;
uniform vec3 ring;             // внутренний край, внешний край, плотность
uniform vec4 moons[3];
uniform vec3 tones;
uniform int count;
const float FAR = 7.0;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float hash(float n) { return fract(sin(n * 127.1 + ringA.x * 31.0) * 43758.5453); }
float line(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
// плотность кольца на расстоянии r, step — размер точки экрана
vec2 band(float r, float step_) {
  if (ring.z <= 0.0) return vec2(0.0);
  float t = (r - ring.x) / (ring.y - ring.x), edge = smoothstep(-0.01, 0.02, t) * smoothstep(1.01, 0.97, t);
  if (edge <= 0.0) return vec2(0.0);
  float fade = 1.0 / (1.0 + step_ * 60.0), a = line(t * 7.0 + 3.0), b = mix(0.5, line(t * 31.0), fade), c = mix(0.5, line(t * 110.0), fade * fade);
  float d = clamp(0.25 + a * 0.75, 0.0, 1.0) * (0.55 + b * 0.45) * (0.7 + c * 0.45);
  d *= 1.0 - 0.9 * smoothstep(0.035, 0.018, abs(t - 0.62)) - 0.5 * smoothstep(0.02, 0.008, abs(t - 0.86));
  d *= smoothstep(0.0, 0.3, t + 0.12);
  return vec2(clamp(d * edge * ring.z, 0.0, 1.0), a * 0.6 + b * 0.4);
}
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 from = vec3(0.0, 0.0, FAR), ray = normalize(vec3((uv * 2.0 - 1.0) * half_ - shift, -FAR));
  float b = dot(from, ray), away = sqrt(max(0.0, dot(from, from) - b * b)); // ближайшее расстояние луча до центра
  vec3 near = normalize(from - ray * b);
  vec3 c = lin(texture(space, uv).rgb);
  float toward = max(dot(ray, sun), 0.0);
  c += vec3(1.0, 0.93, 0.8) * (smoothstep(0.99985, 0.99993, toward) * 6.0 + pow(toward, 2600.0) * 1.6 + pow(toward, 240.0) * 0.32 + pow(toward, 30.0) * 0.05);
  // кольцо
  float slope = dot(ray, axis), at = abs(slope) > 1e-4 ? -dot(from, axis) / slope : -1.0;
  vec4 disc = vec4(0.0);
  if (at > 0.0 && ring.z > 0.0) {
    vec3 x = from + ray * at;
    vec2 d = band(length(x), px / max(abs(slope), 0.05));
    if (d.x > 0.0) {
      float s = dot(x, sun), dark = s < 0.0 ? smoothstep(0.955, 1.03, length(x - sun * s)) : 1.0;
      float side = dot(axis, sun) * -slope > 0.0 ? 1.0 : 0.55;
      disc = vec4(lin(mix(ringA, ringB, d.y)) * (0.05 + dark * side * (0.75 + 0.5 * abs(dot(axis, sun))) * 1.25), d.x);
    }
  }
  float cover = smoothstep(1.0 + px, 1.0 - px, away), hit = -b - sqrt(max(0.0, 1.0 - away * away));
  hit = b < 0.0 ? hit : 1e9;
  vec4 lunar[3]; float depth[3];
  for (int i = 0; i < 3; i++) {
    lunar[i] = vec4(0.0); depth[i] = 1e9;
    if (i >= count) continue;
    vec3 o = from - moons[i].xyz; float r = moons[i].w, k = dot(o, ray), l = sqrt(max(0.0, dot(o, o) - k * k)) / r;
    if (l > 1.0 + px / r) continue;
    float t = -k - r * sqrt(max(0.0, 1.0 - l * l));
    vec3 n = normalize(o + ray * t), g = n.zxy;
    float h = texture(form, g).x, e = 3.0 / face;
    vec3 u = normalize(cross(n, vec3(0.13, 1.0, 0.07))), v = cross(n, u);
    n = normalize(n - (u * (texture(form, (n + u * e).zxy).x - h) + v * (texture(form, (n + v * e).zxy).x - h)) * 14.0);
    vec3 x = moons[i].xyz; float s = dot(x, sun), dim = s < 0.0 ? smoothstep(0.9, 1.1, length(x - sun * s)) : 1.0;
    lunar[i] = vec4(vec3(0.62, 0.6, 0.57) * tones[i] * (0.45 + h) * (max(dot(n, sun), 0.0) * 1.35 * dim + 0.012), smoothstep(1.0 + px / r, 1.0 - px / r, l));
    depth[i] = t;
  }
  for (int i = 0; i < 3; i++) if (depth[i] < 1e8 && depth[i] > hit) c = mix(c, lunar[i].rgb, lunar[i].a);
  bool front = at > 0.0 && at < hit && cover > 0.0;
  if (!front) c = mix(c, disc.rgb, disc.a);
  // воздух вокруг
  float sunny = dot(near, sun);
  if (dense > 0.0 && b < 0.0) {
    float thick = 0.022 + 0.05 * dense, out_ = max(0.0, away - 1.0);
    float lit = smoothstep(-0.45, 0.55, sunny) + pow(toward, 14.0) * 1.3 * smoothstep(-1.0, 0.4, sunny);
    vec3 warm = mix(vec3(1.0, 0.42, 0.16), vec3(1.0), smoothstep(-0.25, 0.3, sunny));
    c += lin(air) * warm * exp(-out_ / thick) * dense * lit * 1.15 + lin(air) * exp(-out_ / (thick * 4.5)) * dense * lit * 0.13;
  }
  if (cover > 0.0) {
    vec3 n = away < 1.0 ? normalize(from + ray * hit) : near, p = ground * n, q = sky * n;
    vec4 s = texture(skin, p), f = texture(form, p);
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.001), p)), v = cross(p, u);
    float e = 1.6 / face, hu = texture(form, p + u * e).x - f.x, hv = texture(form, p + v * e).x - f.x;
    vec3 m = normalize(n - (u * hu + v * hv) * ground * bump * (1.0 - f.y));
    float flat_ = dot(n, sun), day = smoothstep(-0.10 - 0.1 * dense, 0.22, flat_), direct = max(dot(m, sun), 0.0) * smoothstep(-0.06, 0.1, flat_);
    direct = mix(direct, max(flat_, 0.0), gas);
    float shade = 1.0;
    float up = dot(sun, axis);
    if (ring.z > 0.0 && abs(up) > 1e-3) { float t = -dot(n, axis) / up; if (t > 0.0) shade *= 1.0 - 0.8 * band(length(n + sun * t), 0.02).x; }
    for (int i = 0; i < 3; i++) if (i < count) { vec3 o = moons[i].xyz - n; float along = dot(o, sun); if (along > 0.0) shade *= mix(0.12, 1.0, smoothstep(moons[i].w * 0.55, moons[i].w * 1.35, length(o - sun * along))); }
    float low = 1.02 - clouds * 0.72, veil = clouds > 0.0 ? smoothstep(low - 0.1, low + 0.26, texture(form, q).z) : 0.0;
    float under = clouds > 0.0 ? smoothstep(low - 0.1, low + 0.26, texture(form, normalize(q + (sky * sun) * 0.022)).z) : 0.0;
    vec3 base = lin(s.rgb), warm = mix(vec3(1.0, 0.5, 0.25), vec3(1.0), smoothstep(0.0, 0.32, flat_ + (1.0 - dense) * 0.4));
    vec3 lightc = vec3(1.55) * warm * shade;
    vec3 o = base * (direct * lightc * (1.0 - under * 0.55) + 0.006 + lin(air) * day * dense * 0.10);
    vec3 half2 = normalize(sun - ray);
    o += f.y * (1.0 - veil) * shade * (pow(max(dot(n, half2), 0.0), 260.0) * 1.2 + pow(max(dot(n, half2), 0.0), 30.0) * 0.07) * day * vec3(1.0, 0.94, 0.82);
    vec3 fire = night > 0.5 ? vec3(1.0, 0.72, 0.36) * 1.5 * smoothstep(0.02, -0.16, flat_) * (1.0 - veil * 0.8) : base * 3.4;
    o += fire * s.a * (night > 0.5 ? s.a : 1.0);
    vec3 fluff = lin(tint) * (max(flat_ * 0.92 + 0.08, 0.0) * smoothstep(-0.1, 0.1, flat_) * lightc * 0.95 + 0.004);
    o = mix(o, fluff, veil * 0.94);
    float rim = pow(1.0 - max(dot(n, -ray), 0.0), 2.6);
    vec3 dusk = mix(vec3(1.0, 0.4, 0.15), vec3(1.0), smoothstep(-0.12, 0.3, flat_));
    o = mix(o, lin(air) * dusk * 1.25, clamp(rim * dense * day * 1.05 + 0.05 * dense * day, 0.0, 1.0));
    o += lin(air) * vec3(1.0, 0.6, 0.4) * exp(-pow(flat_ / 0.13, 2.0)) * dense * 0.07;
    o += lin(air) * pow(toward, 14.0) * rim * dense * 1.4;
    c = mix(c, o, cover);
  }
  if (front) c = mix(c, disc.rgb, disc.a);
  for (int i = 0; i < 3; i++) if (depth[i] < 1e8 && depth[i] <= hit) c = mix(c, lunar[i].rgb, lunar[i].a);
  c = pow(film(c * 0.92), vec3(1.0 / 2.2));
  color = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, 1.0);
}`;
