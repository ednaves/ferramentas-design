// Cor de fotos: as mesmas contas de colormatch/*.py, escritas em JavaScript (2026-12-22). Sem bibliotecas.
const DIRECOES = [0.0030339, 0.7367971, -0.6761071, -0.6323985, -0.3228562, -0.7041562, 0.0420877, 0.9378646, -0.3444395, -0.7153654, 0.5647546, 0.4114665, 0.1125166, -0.9931592, -0.0312227, 0.4397685, -0.8501948, -0.2894348, -0.6457061, -0.4379615, -0.6255025, -0.1784647, -0.9621566, 0.2059249, 0.0619923, -0.073928, -0.9953349, -0.9748101, -0.0877665, 0.2050421, -0.8147481, -0.2543883, -0.5210299, -0.5186734, 0.6803099, -0.5178382, -0.0306782, 0.8342586, -0.5505193, -0.6588077, 0.6515073, 0.376179, -0.669024, 0.0415815, 0.7420767, -0.8722102, 0.4844811, 0.0672864, -0.2870411, 0.8951337, 0.3410911, -0.899811, 0.0559086, 0.4326828, -0.265278, 0.9596306, -0.0934706, 0.3871055, 0.8345629, -0.3919873, 0.3894172, -0.8881616, 0.2439738, -0.8889629, -0.4337769, -0.1469102, 0.4568062, 0.5820712, -0.672697, -0.3546777, 0.2887364, -0.8892891];
const { min, max, abs, sqrt, cbrt, pow, exp, floor, round, atan2, sin, cos, PI, tanh, sign } = Math;
const hypot = (x, y) => sqrt(x * x + y * y);   // Math.hypot é muito mais lento
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
const rp = (v) => { const r = round(v); return abs(v % 1) === 0.5 && r % 2 ? r - 1 : r; };          // arredonda como o Python
export const passo = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------- matrizes 3×3 (por linhas)
const vm = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const mm = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
function inv3(m) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / D); }
function primarias(p) { const X = p.map((q) => q[0] / q[1]), Z = p.map((q) => (1 - q[0] - q[1]) / q[1]), P = [...X, 1, 1, 1, ...Z], S = vm(inv3(P), 0.3127 / 0.3290, 1, (1 - 0.3127 - 0.3290) / 0.3290); return P.map((v, i) => v * S[i % 3]); }

class Espaco {
  constructor(nome, prim, trc) { this.nome = nome; this.M = primarias(prim); this.I = inv3(this.M); this.trc = trc; this.t = {}; }
  dec(c) { c = lim(c, 0, 1); return this.trc ? pow(c, this.trc) : c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4); }
  cod(c) { c = lim(c, 0, 1); return this.trc ? pow(c, 1 / this.trc) : c <= 0.0031308 ? c * 12.92 : 1.055 * pow(c, 1 / 2.4) - 0.055; }
  tabela(m) { return this.t[m] ||= Float32Array.from({ length: m + 1 }, (_, i) => this.dec(i / m)); }
  // codificar rápido: tabela na raiz quarta, onde a curva é quase reta
  codTab() { return this.t.c ||= Float32Array.from({ length: 8193 }, (_, i) => this.cod(pow(i / 8192, 4))); }
  deXYZ(x, y, z, o, i) {       // com compressão de gamut em direção ao cinza
    const m = this.I; let r = m[0] * x + m[1] * y + m[2] * z, g = m[3] * x + m[4] * y + m[5] * z, b = m[6] * x + m[7] * y + m[8] * z; const Y = lim(y, 0, 1); let t = 1;
    for (const v of [r, g, b]) { if (v > 1) t = min(t, (1 - Y) / (v - Y)); else if (v < 0) t = min(t, -Y / (v - Y)); } t = lim(t || 0, 0, 1);
    o[i] = this.cod(Y + t * (r - Y)); o[i + 1] = this.cod(Y + t * (g - Y)); o[i + 2] = this.cod(Y + t * (b - Y));
  }
}
export const ESPACOS = {
  s: new Espaco('sRGB', [[0.64, 0.33], [0.30, 0.60], [0.15, 0.06]], 0), p: new Espaco('Display P3', [[0.680, 0.320], [0.265, 0.690], [0.150, 0.060]], 0),
  a: new Espaco('Adobe RGB (1998)', [[0.64, 0.33], [0.21, 0.71], [0.15, 0.06]], 563 / 256),
};
export function espacoDe(desc) { const d = desc.toLowerCase(); if (d.includes('p3')) return [ESPACOS.p, true]; if (d.includes('adobe') && d.includes('rgb')) return [ESPACOS.a, true]; return [ESPACOS.s, d.includes('srgb') || d.includes('61966') || !d]; }

const M1 = [0.8189330101, 0.3618667424, -0.1288597137, 0.0329845436, 0.9293118715, 0.0361456387, 0.0482003018, 0.2643662691, 0.6338517070];
const M2 = [0.2104542553, 0.7936177850, -0.0040720468, 1.9779984951, -2.4285922050, 0.4505937099, 0.0259040371, 0.7827717662, -0.8086757660], M1i = inv3(M1), M2i = inv3(M2);
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function oklab(xyz, o, i, M = M1) { const x = xyz[i], y = xyz[i + 1], z = xyz[i + 2], a = cbrt(M[0] * x + M[1] * y + M[2] * z), b = cbrt(M[3] * x + M[4] * y + M[5] * z), c = cbrt(M[6] * x + M[7] * y + M[8] * z); o[i] = M2[0] * a + M2[1] * b + M2[2] * c; o[i + 1] = M2[3] * a + M2[4] * b + M2[5] * c; o[i + 2] = M2[6] * a + M2[7] * b + M2[8] * c; }
function deOklab(L, a, b) { const [x, y, z] = vm(M2i, L, a, b); return vm(M1i, x * x * x, y * y * y, z * z * z); }
const flab = (t) => t > 216 / 24389 ? cbrt(t) : (24389 / 27 * t + 16) / 116;
function cielab(xyz, o, i) { const X = flab(xyz[i] / 0.95047), Y = flab(xyz[i + 1]), Z = flab(xyz[i + 2] / 1.08883); o[i] = 116 * Y - 16; o[i + 1] = 500 * (X - Y); o[i + 2] = 200 * (Y - Z); }
export function hexLab(h) { h = h.replace('#', ''); const E = ESPACOS.s, c = [0, 2, 4].map((i) => E.dec(parseInt(h.slice(i, i + 2), 16) / 255)), o = [0, 0, 0]; cielab(vm(E.M, ...c), o, 0); return o; }
export function de2000(L1, a1, b1, L2, a2, b2) {
  const p7 = (v) => { const q = v * v * v; return q * q * v; }, C = (hypot(a1, b1) + hypot(a2, b2)) / 2, C7 = p7(C), G = 0.5 * (1 - sqrt(C7 / (C7 + 6103515625))), A1 = a1 * (1 + G), A2 = a2 * (1 + G), c1 = hypot(A1, b1), c2 = hypot(A2, b2); let h1 = atan2(b1, A1), h2 = atan2(b2, A2); if (h1 < 0) h1 += 2 * PI; if (h2 < 0) h2 += 2 * PI;
  const cc = c1 * c2; let dh = h2 - h1; if (cc === 0) dh = 0; else if (dh > PI) dh -= 2 * PI; else if (dh < -PI) dh += 2 * PI; const dH = 2 * sqrt(cc) * sin(dh / 2); let Hs = h1 + h2; if (cc !== 0 && abs(h1 - h2) > PI) Hs += Hs < 2 * PI ? 2 * PI : -2 * PI; const H = cc === 0 ? Hs : Hs / 2;
  const Lm = ((L1 + L2) / 2 - 50) ** 2, Cm = (c1 + c2) / 2, T = 1 - 0.17 * cos(H - PI / 6) + 0.24 * cos(2 * H) + 0.32 * cos(3 * H + PI / 30) - 0.20 * cos(4 * H - 63 * PI / 180), Cm7 = p7(Cm);
  const SL = 1 + 0.015 * Lm / sqrt(20 + Lm), SC = 1 + 0.045 * Cm, SH = 1 + 0.015 * Cm * T, RT = -2 * sqrt(Cm7 / (Cm7 + 6103515625)) * sin(PI / 3 * exp(-(((H * 180 / PI - 275) / 25) ** 2))), x = (L2 - L1) / SL, y = (c2 - c1) / SC, z = dH / SH;
  return sqrt(max(0, x * x + y * y + z * z + RT * y * z));
}

// ---------------- estatística
const ordem = (v) => Float32Array.from(v).sort();
const pctO = (s, p) => { const i = (s.length - 1) * p / 100, a = floor(i); return a + 1 < s.length ? s[a] + (s[a + 1] - s[a]) * (i - a) : s[a]; };
const pct = (v, ps) => { if (!Array.isArray(ps)) return umPct(v, ps); const s = ordem(v); return ps.map((p) => pctO(s, p)); };
// k-ésimo menor sem ordenar tudo (bem mais rápido em mapas grandes)
function kesimo(s, k) { let a = 0, b = s.length - 1; while (a < b) { const p = s[a + b >> 1]; let i = a, j = b; while (i <= j) { while (s[i] < p) i++; while (s[j] > p) j--; if (i <= j) { const t = s[i]; s[i++] = s[j]; s[j--] = t; } } if (k <= j) b = j; else if (k >= i) a = i; else break; } return s[k]; }
const umPct = (v, p) => { const s = Float32Array.from(v), i = (s.length - 1) * p / 100, a = floor(i), x = kesimo(s, a); if (a === i || a + 1 >= s.length) return x; let y = Infinity; for (let j = a + 1; j < s.length; j++) if (s[j] < y) y = s[j]; return x + (y - x) * (i - a); };
const mediana = (v) => v.length ? umPct(v, 50) : NaN;
const filtra = (n, f, v) => { const r = new Float32Array(n); let k = 0; for (let i = 0; i < n; i++) if (f(i)) r[k++] = v(i); return r.subarray(0, k); };
const conta = (m) => { let s = 0; for (let i = 0; i < m.length; i++) s += m[i]; return s; };
function sorteio(s) { s = s >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; }; }

// ---------------- imagem: { w, h, ch, linha(y, buf) } — a imagem inteira nunca é copiada em números quebrados
export const deFoto = (f) => { const k = 1 / f.max, n = f.w * 3; return { w: f.w, h: f.h, ch: 3, linha: (y, b) => { for (let i = 0, o = y * n; i < n; i++, o++) b[i] = f.px[o] * k; } }; };
export const deMapa = (m, w, h) => ({ w, h, ch: 1, linha: (y, b) => b.set(m.subarray(y * w, y * w + w)) });
const abas = (s, d) => { const k = s / d, r = []; for (let i = 0; i < d; i++) { const a = i * k, b = a + k, c = min(k, s - a); let x1 = Math.ceil(a), x2 = min(floor(b), s - 1); x1 = min(x1, x2); if (x1 - a > 1e-3) r.push([i, x1 - 1, (x1 - a) / c]); for (let x = x1; x < x2; x++) r.push([i, x, 1 / c]); if (b - x2 > 1e-3) r.push([i, x2, min(min(b - x2, 1), c) / c]); } return r; };
export function reduzirPara(im, W, H) {     // média por área, igual ao INTER_AREA
  const { w, h, ch } = im, o = new Float32Array(W * H * ch), l = new Float32Array(w * ch), r = new Float64Array(W * ch); if (W === w && H === h) { for (let y = 0; y < h; y++) { im.linha(y, l); o.set(l, y * w * ch); } return o; }
  const X = abas(w, W), Y = abas(h, H), xi = Int32Array.from(X, (t) => t[0] * ch), xs = Int32Array.from(X, (t) => t[1] * ch), xp = Float64Array.from(X, (t) => t[2]); let feita = -1;
  for (const [dy, sy, p] of Y) { if (sy !== feita) { im.linha(sy, l); r.fill(0); if (ch === 1) for (let k = 0; k < xp.length; k++) r[xi[k]] += l[xs[k]] * xp[k]; else for (let k = 0; k < xp.length; k++) { const a = xi[k], b = xs[k], q = xp[k]; r[a] += l[b] * q; r[a + 1] += l[b + 1] * q; r[a + 2] += l[b + 2] * q; } feita = sy; } for (let i = 0, k = dy * W * ch; i < r.length; i++, k++) o[k] += r[i] * p; }
  return o;
}
export const tamLado = (w, h, lado) => { const s = lado / max(w, h); return s >= 1 ? [w, h] : [max(1, rp(w * s)), max(1, rp(h * s))]; };
const tamArea = (w, h, a) => { const s = sqrt(a / (w * h)); return s >= 1 ? [w, h, 1] : [max(1, rp(w * s)), max(1, rp(h * s)), 1 / s]; };
export function ampliar(m, w, h, W, H) {    // bilinear, por linha
  const kx = w / W, ky = h / H, x0 = new Int32Array(W), fx = new Float32Array(W); for (let x = 0; x < W; x++) { let f = (x + 0.5) * kx - 0.5, i = floor(f); f -= i; if (i < 0) { i = 0; f = 0; } if (i >= w - 1) { i = w - 1; f = 0; } x0[x] = i; fx[x] = f; }
  return { w: W, h: H, ch: 1, linha: (y, b) => { let f = (y + 0.5) * ky - 0.5, i = floor(f); f -= i; if (i < 0) { i = 0; f = 0; } const j = min(h - 1, i + 1); i = min(i, h - 1); for (let x = 0; x < W; x++) { const a = x0[x], c = min(w - 1, a + 1), t = fx[x], p = m[i * w + a] * (1 - t) + m[i * w + c] * t, q = m[j * w + a] * (1 - t) + m[j * w + c] * t; b[x] = p * (1 - f) + q * f; } } };
}

// ---------------- filtros em mapas de um canal
const esp = (i, n) => { if (n === 1) return 0; while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i; return i; };
export function borrar(s, w, h, sg, o = new Float32Array(w * h)) {      // gaussiano; o pode ser o próprio s
  const n = rp(sg * 8 + 1) | 1, r = n >> 1, k = Float32Array.from({ length: r + 1 }, (_, i) => exp(-i * i / (2 * sg * sg))); let t = k[0]; for (let i = 1; i <= r; i++) t += 2 * k[i]; for (let i = 0; i <= r; i++) k[i] /= t;
  const anel = Array.from({ length: n }, () => new Float32Array(w)), dono = new Int32Array(n).fill(-1), pad = new Float32Array(w + 2 * r), topo = [];
  const hor = (y, d) => { const a = y * w; for (let x = 0; x < w; x++) pad[x + r] = s[a + x]; for (let i = 1; i <= r; i++) { pad[r - i] = s[a + esp(-i, w)]; pad[w + r - 1 + i] = s[a + esp(w - 1 + i, w)]; } for (let x = 0; x < w; x++) { let v = pad[x + r] * k[0]; for (let i = 1; i <= r; i++) v += (pad[x + r - i] + pad[x + r + i]) * k[i]; d[x] = v; } };
  if (h <= n + 1) { const T = Array.from({ length: h }, (_, y) => { const d = new Float32Array(w); hor(y, d); return d; }); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += T[esp(y + i, h)][x] * k[abs(i)]; o[y * w + x] = v; } return o; }
  // as linhas já filtradas ficam num anel; as que o espelho pede no fim continuam nele
  const pega = (y) => { const i = y % n; if (dono[i] !== y) { hor(y, anel[i]); dono[i] = y; } return anel[i]; };
  const ac = new Float32Array(w);
  for (let y = 0; y < h; y++) { for (let j = max(0, y - r); j <= min(h - 1, y + r); j++) pega(j); const c = anel[y % n]; for (let x = 0; x < w; x++) ac[x] = c[x] * k[0]; for (let i = 1; i <= r; i++) { const a = anel[esp(y - i, h) % n], b = anel[esp(y + i, h) % n], q = k[i]; for (let x = 0; x < w; x++) ac[x] += (a[x] + b[x]) * q; } o.set(ac, y * w); }
  return o;
}
function gradiente(s, w, h) {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const a = esp(y - 1, h) * w, b = y * w, c = esp(y + 1, h) * w; for (let x = 0; x < w; x++) { const e = esp(x - 1, w), d = esp(x + 1, w), gx = s[a + d] - s[a + e] + 2 * (s[b + d] - s[b + e]) + s[c + d] - s[c + e], gy = s[c + e] - s[a + e] + 2 * (s[c + x] - s[a + x]) + s[c + d] - s[a + d]; o[b + x] = sqrt(gx * gx + gy * gy); } } return o;
}
function morfo(m, w, h, lado, cresce) {      // dilatar (max) ou erodir (min) com quadrado
  const r = lado >> 1, t = new (m.constructor)(w * h), o = new (m.constructor)(w * h), f = cresce ? max : min;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = m[y * w + x]; for (let i = max(0, x - r), e = min(w - 1, x + r); i <= e; i++) v = f(v, m[y * w + i]); t[y * w + x] = v; }
  for (let y = 0; y < h; y++) { o.set(t.subarray(y * w, y * w + w), y * w); for (let j = max(0, y - r), e = min(h - 1, y + r); j <= e; j++) if (j !== y) for (let x = 0; x < w; x++) { const v = t[j * w + x], k = y * w + x; if (cresce ? v > o[k] : v < o[k]) o[k] = v; } } return o;
}
function bilateral(s, w, h, sc, ss) {
  const r = max(1, rp(ss * 1.5)), dx = [], dy = [], we = [], kc = -0.5 / (sc * sc), ks = -0.5 / (ss * ss); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if ((x || y) && x * x + y * y <= r * r) { dx.push(x); dy.push(y); we.push(exp((x * x + y * y) * ks)); }
  const NB = 4096, dm = sc * 7, esc = NB / dm, tb = Float32Array.from({ length: NB + 2 }, (_, i) => exp((i / esc) ** 2 * kc)), n = dx.length, of = Int32Array.from(dx, (x, i) => dy[i] * w + x), pe = Float32Array.from(we), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, c = s[i], dentro = y >= r && y < h - r && x >= r && x < w - r; let a = c, b = 1; for (let k = 0; k < n; k++) { const v = dentro ? s[i + of[k]] : s[esp(y + dy[k], h) * w + esp(x + dx[k], w)], d = abs(v - c); if (d < dm) { const p = pe[k] * tb[d * esc | 0]; a += v * p; b += p; } } o[i] = a / b; } return o;
}

// ---------------- medidas
const PERC = [0.5, 2, 5, 10, 25, 50, 75, 90, 95, 98, 99.5];
export function amostra(im, E, alfa, prot, lado = 1024) {
  const [w, h] = tamLado(im.w, im.h, lado), n = w * h, enc = reduzirPara(im, w, h), xyz = new Float32Array(n * 3), lab = new Float32Array(n * 3); let v = new Uint8Array(n); const A = alfa && reduzirPara(alfa, w, h), M = E.M, td = E.tabela(65535);
  for (let i = 0, k = 0; i < n; i++, k += 3) { const r = enc[k], g = enc[k + 1], b = enc[k + 2], R = td[r * 65535 + 0.5 | 0], G = td[g * 65535 + 0.5 | 0], B = td[b * 65535 + 0.5 | 0]; xyz[k] = M[0] * R + M[1] * G + M[2] * B; xyz[k + 1] = M[3] * R + M[4] * G + M[5] * B; xyz[k + 2] = M[6] * R + M[7] * G + M[8] * B; oklab(xyz, lab, k); const L = lab[k]; v[i] = L > 0.03 && L < 0.97 && max(r, g, b) < 0.995 && min(r, g, b) > 0.004 && (!A || A[i] > 0.5) ? 1 : 0; }
  if (conta(v) < 1000) v.fill(1); let vc = v; if (prot) { const p = reduzirPara(prot, w, h), q = v.map((x, i) => x && p[i] < 0.5 ? 1 : 0); if (conta(q) >= 1000) vc = q; }
  return { n, xyz, lab, valido: v, validoCor: vc };
}
export function combinar(as) { if (as.length === 1) return as[0]; const j = (k, T) => { const r = new T(as.reduce((s, a) => s + a[k].length, 0)); let i = 0; for (const a of as) { r.set(a[k], i); i += a[k].length; } return r; }; return { n: as.reduce((s, a) => s + a.n, 0), xyz: j('xyz', Float32Array), lab: j('lab', Float32Array), valido: j('valido', Uint8Array), validoCor: j('validoCor', Uint8Array) }; }
const croma = (lab, i) => sqrt(lab[i * 3 + 1] ** 2 + lab[i * 3 + 2] ** 2);
function branco(am) {
  const { n, lab, xyz } = am; let m = am.valido.map((v, i) => v && lab[i * 3] > 0.25 && lab[i * 3] < 0.93 ? 1 : 0); if (conta(m) < 500) m = am.valido; const p = pct(filtra(n, (i) => m[i], (i) => croma(lab, i)), 12), usa = (l) => m.map((v, i) => v && croma(lab, i) <= l ? 1 : 0); let c = usa(min(p, 0.06)); if (conta(c) < 200) c = usa(p);
  let X = 0, Y = 0, Z = 0; for (let i = 0; i < n; i++) if (c[i]) { X += xyz[i * 3]; Y += xyz[i * 3 + 1]; Z += xyz[i * 3 + 2]; } const s = X + Y + Z; return { xy: [X / s, Y / s], croma: mediana(filtra(n, (i) => c[i], (i) => croma(lab, i))) };
}
function cromaMediano(lab, v) { const C = filtra(v.length, (i) => v[i], (i) => croma(lab, i)), c = C.filter((x) => x > 0.025); return mediana(c.length > 500 ? c : C); }
function tonsDivididos(lab, v) {
  const n = v.length, lc = pct(filtra(n, (i) => v[i], (i) => croma(lab, i)), 50), p = pct(filtra(n, (i) => v[i], (i) => lab[i * 3]), [25, 40, 60, 75]), med = (f) => { const g = (i) => v[i] && croma(lab, i) <= lc && f(lab[i * 3]), a = filtra(n, g, (i) => lab[i * 3 + 1]); return a.length > 50 ? [mediana(a), mediana(filtra(n, g, (i) => lab[i * 3 + 2]))] : [0, 0]; };
  const m = med((L) => L > p[1] && L < p[2]), s = med((L) => L < p[0]), a = med((L) => L > p[3]); return [[s[0] - m[0], s[1] - m[1]], [a[0] - m[0], a[1] - m[1]]];
}

function luz(im, E, mx) {       // L perceptual, linha a linha
  const [a, b, c] = E.M.slice(3, 6), t = E.tabela(mx || 65535), k = mx || 65535, l = new Float32Array(im.w * 3);
  return { w: im.w, h: im.h, ch: 1, linha: (y, o) => { im.linha(y, l); for (let x = 0, i = 0; x < im.w; x++, i += 3) o[x] = cbrt(a * t[l[i] * k + 0.5 | 0] + b * t[l[i + 1] * k + 0.5 | 0] + c * t[l[i + 2] * k + 0.5 | 0]); } };
}
export function grao(L, w, h, val) {
  const n = w * h, base = borrar(L, w, h, 2), g = gradiente(base, w, h); let m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = base[i] > 0.12 && base[i] < 0.95 && (!val || val[i]) ? 1 : 0; if (conta(m) < 1000) m.fill(1);
  const q = pct(filtra(n, (i) => m[i], (i) => g[i]), 20), lisa = morfo(m.map((v, i) => v && g[i] <= q ? 1 : 0), w, h, 3, false), r = base; for (let i = 0; i < n; i++) r[i] = L[i] - base[i];
  if (conta(lisa) < 200) return [0, 1]; const rv = filtra(n, (i) => lisa[i], (i) => r[i]), md = mediana(rv), sg = 1.4826 * mediana(rv.map((v) => abs(v - md))), t = 24, ac = [0, 0, 0, 0]; let nb = 0; const P = new Float64Array(t * t);
  fora: for (let y = 0; y < h - t; y += t) for (let x = 0; x < w - t; x += t) { if (nb >= 300) break fora; let c = 0, s = 0; for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) { const k = (y + j) * w + x + i; c += lisa[k]; s += P[j * t + i] = r[k]; } if (c < t * t * 0.9) continue; s /= t * t; for (let i = 0; i < P.length; i++) P[i] -= s; nb++;
    for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) { const v = P[j * t + i]; ac[0] += v * v; for (let d = 1; d < 4; d++) { if (i + d < t) ac[d] += v * P[j * t + i + d] / 2; if (j + d < t) ac[d] += v * P[(j + d) * t + i] / 2; } } }
  if (nb < 5) return [sg, 1]; const [a1, a2, a3] = [1, 2, 3].map((d) => ac[d] / ac[0]), rh = a1 < 0.5 ? 0.5 / (1 - a1) : a2 < 0.5 ? 1 + (a1 - 0.5) / (a1 - a2) : a3 < 0.5 ? 2 + (a2 - 0.5) / (a2 - a3) : 3; return [sg, 2 * rh];
}
function sigmaOnda(L, w, h) {     // desvio do ruído pela faixa mais fina da wavelet db2
  const k = [-0.48296291314453416, 0.8365163037378079, -0.2241438680420134, -0.12940952255126037], sm = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -1 - i : 2 * n - 1 - i; return i; }, W = floor((w + 3) / 2), H = floor((h + 3) / 2), t = new Float32Array(W * h), o = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = 0; j < 4; j++) v += k[j] * L[y * w + sm(2 * x + 1 - j, w)]; t[y * W + x] = v; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let j = 0; j < 4; j++) v += k[j] * t[sm(2 * y + 1 - j, h) * W + x]; o[y * W + x] = abs(v); }
  return mediana(o.filter((v) => v !== 0)) / 0.6744897501960817 || 0;
}
function nitidez(L, w, h, val) {
  const g = gradiente(L, w, h), n = w * h, q = pct(val ? filtra(n, (i) => val[i], (i) => g[i]) : g, 95); let sl = 0, sg = 0, c = 0;
  for (let y = 0; y < h; y++) { const a = esp(y - 1, h) * w, b = y * w, d = esp(y + 1, h) * w; for (let x = 0; x < w; x++) if (g[b + x] >= q && (!val || val[b + x])) { const e = esp(x - 1, w), f = esp(x + 1, w); sl += abs(2 * (L[a + e] + L[a + f] + L[d + e] + L[d + f]) - 8 * L[b + x]); sg += g[b + x]; c++; } } return (sl / c) / (sg / c + 1e-6);
}
export function textura(im, E, area, alfa, mx) {
  const [w, h, fator] = tamArea(im.w, im.h, area), L = reduzirPara(luz(im, E, mx), w, h), val = alfa ? reduzirPara(alfa, w, h).map((v) => v > 0.5 ? 1 : 0) : null, [sl, tam] = grao(L, w, h, val), so = sigmaOnda(L, w, h), conf = sl <= 1.6 * so;
  return { fator, sigma: min(sl, 1.5 * so), tamanho: conf ? lim(tam, 1, 2.5) : 1.3, confiavel: conf, acutancia: nitidez(L, w, h, val) };
}
export const mediaTexturas = (t) => { const m = (k) => t.reduce((s, x) => s + x[k], 0) / t.length; return { sigma: m('sigma'), tamanho: m('tamanho'), acutancia: m('acutancia') }; };

// ---------------- ajustes de cor e tom (limites evitam exagero)
const LIM = { mired: 60, duv: 0.010, sat: [0.80, 1.22], split: 0.015, ab: 0.035, L: 0.035 }, TOM = ['ev', 'pretos', 'brancos', 'contraste'], LO = [-1, -0.05, -0.06, -0.15], HI = [1, 0.05, 0.05, 0.20], PESO = [0.25, 0.4, 0.8, 1, 1.2, 1.5, 1.2, 1, 0.8, 0.4, 0.25], ESC = [1, 0.06, 0.06, 0.3], REG = [0.02, 0.05, 0.05, 0.05];
const APEGO = 0.3;   // força do ajuste fino de tom, medida para dar a mesma intensidade média da versão em Python (0 = vai até o fim)
export function curva(L, ev, pr, br, ct, pivo) {
  let x = max(L, 0) * pow(2, ev / 3); if (x > 0.9) x = 0.9 + 0.1 * tanh((x - 0.9) / 0.1); x += pr * (1 - x) ** 4; x += br * x ** 4; x = lim(x, 0, 1); const c = 1 + ct, p = lim(pivo, 0.2, 0.8); return lim(x < p ? p * pow(x / p, c) : 1 - (1 - p) * pow((1 - x) / (1 - p), c), 0, 1);
}
function resolver(A, b) { const n = b.length; A = A.map((l, i) => [...l, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (abs(A[j][i]) > abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } } return A.map((l, i) => l[n] / l[i]); }
export function ajustarTom(Ls, Lr) {
  const qs = pct(Ls, PERC), qr = pct(Lr, PERC), pivo = qr[5], ev0 = lim(3 * Math.log2(max(qr[5], 1e-3) / max(qs[5], 1e-3)), LO[0] + 1e-3, HI[0] - 1e-3), x0 = [ev0, 0, 0, 0];
  const res = (t) => [...qs.map((q, i) => PESO[i] * (curva(q, ...t, pivo) - qr[i])), ...t.map((v, i) => REG[i] * v / ESC[i]), ...t.map((v, i) => APEGO * (v - x0[i]) / ESC[i])], custo = (r) => r.reduce((s, v) => s + v * v, 0);
  let t = x0.slice(), r = res(t), c = custo(r), mu = 1e-3;
  for (let it = 0; it < 80; it++) { const J = t.map((v, j) => { const u = t.slice(), d = v + 1e-6 > HI[j] ? -1e-6 : 1e-6; u[j] += d; return res(u).map((x, i) => (x - r[i]) / d); }), g = J.map((l) => l.reduce((s, v, i) => s + v * r[i], 0)), livre = t.map((v, j) => !((v <= LO[j] && g[j] > 0) || (v >= HI[j] && g[j] < 0))), ix = [0, 1, 2, 3].filter((j) => livre[j]); if (!ix.length) break; let ok = false;
    for (let k = 0; k < 12 && !ok; k++) { const A = ix.map((a) => ix.map((b) => J[a].reduce((s, v, i) => s + v * J[b][i], 0) * (a === b ? 1 + mu : 1))), d = resolver(A, ix.map((j) => -g[j])), u = t.slice(); ix.forEach((j, i) => { u[j] = lim(t[j] + d[i], LO[j], HI[j]); }); const ru = res(u), cu = custo(ru); if (cu < c) { ok = c - cu > 1e-12; t = u; r = ru; c = cu; mu = max(1e-9, mu / 5); break; } mu *= 6; } if (!ok) break; }
  return [t, pivo, TOM.filter((_, i) => min(t[i] - LO[i], HI[i] - t[i]) < 1e-3 * (HI[i] - LO[i]))];
}

const planck = (T) => [(0.860117757 + 1.54118254e-4 * T + 1.28641212e-7 * T * T) / (1 + 8.42420235e-4 * T + 7.08145163e-7 * T * T), (0.317398726 + 4.22806245e-5 * T + 4.20481691e-8 * T * T) / (1 - 2.89741816e-5 * T + 1.61456053e-7 * T * T)];
function cct([x, y]) { const n = (x - 0.3320) / (0.1858 - y), T = lim(449 * n ** 3 + 3525 * n * n + 6823.3 * n + 5520.33, 1700, 25000), d = -2 * x + 12 * y + 3, [u, v] = [4 * x / d, 6 * y / d], [a, b] = planck(T); return [T, hypot(u - a, v - b) * sign(v - b)]; }
function xyDe(T, duv) { const [u0, v0] = planck(T), [u1, v1] = planck(T + 1), du = u1 - u0, dv = v1 - v0, n = hypot(du, dv); let nu = -dv / n, nv = du / n; if (nv < 0) { nu = -nu; nv = -nv; } const u = u0 + duv * nu, v = v0 + duv * nv, d = 2 * u - 8 * v + 4; return [3 * u / d, 2 * v / d]; }
const BR = [0.8951, 0.2664, -0.1614, -0.7502, 1.7135, 0.0367, 0.0389, -0.0685, 1.0296], deXy = ([x, y]) => [x / y, 1, (1 - x - y) / y];
function bradford(a, b) { const s = vm(BR, ...deXy(a)), d = vm(BR, ...deXy(b)); return mm(inv3(BR), BR.map((v, i) => v * d[i / 3 | 0] / s[i / 3 | 0])); }
function ajustarBranco(s, r, forca, conf) {
  const [Ts, ds] = cct(s), [Tr, dr] = cct(r), l = []; let dm = 1e6 / Tr - 1e6 / Ts, dd = dr - ds; if (abs(dm) > LIM.mired) { dm = sign(dm) * LIM.mired; l.push('temperatura'); } if (abs(dd) > LIM.duv) { dd = sign(dd) * LIM.duv; l.push('tint'); } forca *= conf;
  const Tt = 1e6 / (1e6 / Ts + forca * dm), dt = ds + forca * dd; return [bradford(xyDe(Ts, ds), xyDe(Tt, dt)), { T_origem: Ts, T_destino: Tt, duv_origem: ds, duv_destino: dt, confianca: conf }, l];
}
const pele = (a, b) => { const C = sqrt(a * a + b * b); return exp(-(((atan2(b, a) * 180 / PI - 50) / 24) ** 2)) * passo(0.17, 0.10, C) * passo(0.01, 0.03, C); };

// autovalores de matriz simétrica 3×3 (Jacobi) → função f aplicada a ela
function funcSim(A, f) { let a = A.slice(), V = ID.slice(); for (let it = 0; it < 60; it++) { let p = 0, q = 1; if (abs(a[2]) > abs(a[p * 3 + q])) { p = 0; q = 2; } if (abs(a[5]) > abs(a[p * 3 + q])) { p = 1; q = 2; } if (abs(a[p * 3 + q]) < 1e-18) break; const th = 0.5 * atan2(2 * a[p * 3 + q], a[q * 3 + q] - a[p * 3 + p]), c = cos(th), s = sin(th), R = ID.slice(); R[p * 3 + p] = R[q * 3 + q] = c; R[p * 3 + q] = s; R[q * 3 + p] = -s; const Rt = tr(R); a = mm(mm(Rt, a), R); V = mm(V, R); } const D = [f(a[0]), 0, 0, 0, f(a[4]), 0, 0, 0, f(a[8])]; return mm(mm(V, D), tr(V)); }
const tr = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
function mediaCov(v) { const n = v.length / 3, m = [0, 0, 0], c = Array(9).fill(0); for (let i = 0; i < v.length; i += 3) { m[0] += v[i]; m[1] += v[i + 1]; m[2] += v[i + 2]; } for (let k = 0; k < 3; k++) m[k] /= n; for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) c[a * 3 + b] += (v[i + a] - m[a]) * (v[i + b] - m[b]); for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) c[b * 3 + a] = c[a * 3 + b] /= n - 1; return [m, c]; }
function histograma(s, r) {     // iguala a distribuição de cada canal
  const n = s.length / 3, m = r.length / 3, o = new Float32Array(s.length);
  for (let c = 0; c < 3; c++) { const a = new Float32Array(n), b = new Float32Array(m); for (let i = 0; i < n; i++) a[i] = s[i * 3 + c]; for (let i = 0; i < m; i++) b[i] = r[i * 3 + c]; a.sort(); b.sort(); const uv = [], uc = []; for (let i = 0; i < m; i++) if (i === m - 1 || b[i] !== b[i + 1]) { uv.push(b[i]); uc.push((i + 1) / m); }
    const av = new Float32Array(n), al = new Float32Array(n); let k = 0, j = 0; for (let i = 0; i < n; i++) if (i === n - 1 || a[i] !== a[i + 1]) { const q = (i + 1) / n; while (j < uc.length - 1 && uc[j] < q) j++; av[k] = a[i]; al[k++] = j === 0 || uc[j] <= q ? uv[j] : uv[j - 1] + (uv[j] - uv[j - 1]) * (q - uc[j - 1]) / (uc[j] - uc[j - 1]); }
    for (let i = 0; i < n; i++) { const v = s[i * 3 + c]; let lo = 0, hi = k - 1; while (lo < hi) { const md = lo + hi >> 1; if (av[md] < v) lo = md + 1; else hi = md; } o[i * 3 + c] = al[lo]; } } return o;
}
function gaussiana(s, r) {      // transporte linear entre duas nuvens de cor (Monge-Kantorovich)
  const [ms, A] = mediaCov(s), [mr, B] = mediaCov(r), h = funcSim(A, (v) => sqrt(max(v, 0))), hi = funcSim(A, (v) => 1 / (sqrt(max(v, 0)) + 2.2e-16)), T = mm(mm(hi, funcSim(mm(mm(h, B), h), (v) => sqrt(max(v, 0)))), hi), o = new Float32Array(s.length);
  for (let i = 0; i < s.length; i += 3) { const p = vm(T, s[i] - ms[0], s[i + 1] - ms[1], s[i + 2] - ms[2]); o[i] = p[0] + mr[0]; o[i + 1] = p[1] + mr[1]; o[i + 2] = p[2] + mr[2]; } return o;
}
const N = 21, RLO = [0, -0.3, -0.3], RK = [20, 20 / 0.6, 20 / 0.6];
function residuo(s, r) {
  const o = histograma(gaussiana(histograma(s, r), r), r), G = N * N * N, H = [0, 1, 2, 3].map(() => new Float64Array(G)), n = s.length / 3;
  for (let i = 0; i < s.length; i += 3) { const a = floor((s[i] - RLO[0]) * RK[0] + 0.5), b = floor((s[i + 1] - RLO[1]) * RK[1] + 0.5), c = floor((s[i + 2] - RLO[2]) * RK[2] + 0.5); if (a < 0 || b < 0 || c < 0 || a >= N || b >= N || c >= N) continue; const k = (a * N + b) * N + c; H[3][k]++; H[0][k] += (o[i] - s[i]) * 0.35; H[1][k] += o[i + 1] - s[i + 1]; H[2][k] += o[i + 2] - s[i + 2]; }
  const kg = [0, 1, 2, 3, 4, 5].map((i) => exp(-i * i / 2.88)), t = kg[0] + 2 * kg.slice(1).reduce((x, y) => x + y); for (let i = 0; i < 6; i++) kg[i] /= t;
  for (const h of H) for (const p of [N * N, N, 1]) { const u = new Float64Array(N); for (let k = 0; k < G; k++) { if (floor(k / p) % N) continue; for (let i = 0; i < N; i++) u[i] = h[k + i * p]; for (let i = 0; i < N; i++) { let v = u[i] * kg[0]; for (let j = 1; j < 6; j++) v += (u[max(0, i - j)] + u[min(N - 1, i + j)]) * kg[j]; h[k + i * p] = v; } } }
  const g = new Float32Array(G * 3), k0 = 0.0015 * n; for (let k = 0; k < G; k++) { const q = H[3][k] + k0, a = H[1][k] / q, b = H[2][k] / q, f = min(1, LIM.ab / max(hypot(a, b), 1e-9)); g[k * 3] = lim(H[0][k] / q, -LIM.L, LIM.L); g[k * 3 + 1] = a * f; g[k * 3 + 2] = b * f; } return g;
}
const D3 = [0, 0, 0];
function delta(g, L, a, b) { const x = lim((L - RLO[0]) * RK[0], 0, N - 1), y = lim((a - RLO[1]) * RK[1], 0, N - 1), z = lim((b - RLO[2]) * RK[2], 0, N - 1), i = min(x | 0, N - 2), j = min(y | 0, N - 2), k = min(z | 0, N - 2), u = x - i, v = y - j, w = z - k; D3[0] = D3[1] = D3[2] = 0; for (let q = 0; q < 8; q++) { const p = (q & 4 ? u : 1 - u) * (q & 2 ? v : 1 - v) * (q & 1 ? w : 1 - w); if (!p) continue; const o = (((i + (q >> 2)) * N + j + (q >> 1 & 1)) * N + k + (q & 1)) * 3; D3[0] += g[o] * p; D3[1] += g[o + 1] * p; D3[2] += g[o + 2] * p; } return D3; }

export class Transformacao {
  constructor(E) { this.E = E; this.wb = ID; this.tom = [0, 0, 0, 0]; this.pivo = 0.5; this.sat = 1; this.ss = [0, 0]; this.sa = [0, 0]; this.g = null; this.fr = 0; this.limitados = []; }
  corTom(xyz, ate) {
    const n = xyz.length, o = new Float32Array(n), O = new Float32Array(3), P = new Float32Array(3), M = mm(M1, this.wb), [ev, pr, br, ct] = this.tom, s = this.sat;
    for (let i = 0; i < n; i += 3) {
      P[0] = xyz[i]; P[1] = xyz[i + 1]; P[2] = xyz[i + 2]; oklab(P, O, 0, M); let L = O[0], a = O[1], b = O[2];
      if (ate >= 2) L = curva(L, ev, pr, br, ct, this.pivo);
      if (ate >= 3 && s !== 1) { const e = s > 1 ? 1 + (s - 1) * (1 - 0.8 * pele(a, b)) * (0.3 + 0.7 * passo(0.01, 0.05, hypot(a, b))) : s; a *= e; b *= e; }
      if (ate >= 4) { const p = 1 - 0.5 * pele(a, b), x = (1 - passo(0.12, 0.55, L)) * p, y = passo(0.45, 0.88, L) * p; a += x * this.ss[0] + y * this.sa[0]; b += x * this.ss[1] + y * this.sa[1]; }
      if (ate >= 5 && this.fr > 0) { const d = delta(this.g, L, a, b), k = (1 - 0.7 * pele(a, b)) * (0.4 + 0.6 * passo(0.015, 0.06, hypot(a, b))) * this.fr; L += this.fr * d[0]; a += k * d[1]; b += k * d[2]; }
      if (ate >= 99) { oklab(P, O, 0); const w = pele(O[1], O[2]), C = hypot(a, b), t = hypot(O[1], O[2]) * 1.10 + 0.004, f = 1 - w * (1 - (C > t ? t / max(C, 1e-6) : 1)); a *= f; b *= f; }
      o[i] = L; o[i + 1] = a; o[i + 2] = b;
    } return o;
  }
  ajustar(am, ref, fTom, fCor, fRef) {
    const s = branco(am), r = branco(ref), conf = passo(0.05, 0.03, max(s.croma, r.croma)); let l; [this.wb, this.branco, l] = ajustarBranco(s.xy, r.xy, fCor, conf); this.limitados.push(...l);
    let lab = this.corTom(am.xyz, 1); const vs = am.valido, vr = ref.valido, [t, pv, l2] = ajustarTom(filtra(am.n, (i) => vs[i], (i) => lab[i * 3]), filtra(ref.n, (i) => vr[i], (i) => ref.lab[i * 3])); this.pivo = pv; this.limitados.push(...l2); this.tom = t.map((v) => v * fTom);
    const cs = am.validoCor, cr = ref.validoCor; lab = this.corTom(am.xyz, 2); let q = sqrt(cromaMediano(ref.lab, cr) / max(cromaMediano(lab, cs), 1e-4)); if (!(q >= LIM.sat[0] && q <= LIM.sat[1])) this.limitados.push('saturação'); q = lim(q, ...LIM.sat); this.sat = 1 + (q - 1) * fCor;
    const [s1, a1] = tonsDivididos(this.corTom(am.xyz, 3), cs), [s2, a2] = tonsDivididos(ref.lab, cr), lm = (x, y) => { const v = [x[0] - y[0], x[1] - y[1]], n = hypot(...v), k = (n > LIM.split ? LIM.split / n : 1) * fCor * conf; return [v[0] * k, v[1] * k]; }; this.ss = lm(s2, s1); this.sa = lm(a2, a1);
    if (fRef > 0) { const sep = (x, v) => { const n = conta(v), k = min(1, 250000 / n), o = new Float32Array(3 * Math.ceil(n * k + 1)); let c = 0, z = 0; for (let i = 0; i < v.length; i++) if (v[i]) { c += k; if (c >= 1 - 1e-9) { c -= 1; o[z++] = x[i * 3]; o[z++] = x[i * 3 + 1]; o[z++] = x[i * 3 + 2]; } } return o.subarray(0, z); }; this.g = residuo(sep(this.corTom(am.xyz, 4), cs), sep(ref.lab, cr)); this.fr = fRef; }
    return this;
  }
  lut(n, soLuz) {   // tabela n³ [r][g][b]; soLuz mantém a cor original (áreas protegidas)
    const E = this.E, xyz = new Float32Array(n ** 3 * 3), o = new Float32Array(n ** 3 * 3), t = Array.from({ length: n }, (_, i) => E.dec(i / (n - 1))); let k = 0; for (let r = 0; r < n; r++) for (let g = 0; g < n; g++) for (let b = 0; b < n; b++, k += 3) { const v = vm(E.M, t[r], t[g], t[b]); xyz[k] = v[0]; xyz[k + 1] = v[1]; xyz[k + 2] = v[2]; }
    let lab; if (soLuz) { lab = new Float32Array(xyz.length); for (let i = 0; i < lab.length; i += 3) { oklab(xyz, lab, i); lab[i] = curva(lab[i], ...this.tom, this.pivo); } } else lab = this.corTom(xyz, 99);
    for (let i = 0; i < lab.length; i += 3) E.deXYZ(...deOklab(lab[i], lab[i + 1], lab[i + 2]), o, i); return o;
  }
}
/** Aplica a tabela na foto inteira → 16 bits. prot (opcional) mistura com a versão que só muda a luz. */
export function aplicarLut(f, lut, prot, lutLuz, n = 65) {
  const o = new Uint16Array(f.px.length), k = (n - 1) / f.max, A = n * n * 3, B = n * 3, w = f.w, pl = prot && new Float32Array(w), v = [0, 0, 0];
  const tri = (T, r, g, b, rf, gf, bf, i) => { for (let c = 0; c < 3; c++, i++) { const a = T[i] + (T[i + A] - T[i]) * rf, d = T[i + B] + (T[i + A + B] - T[i + B]) * rf, e = T[i + 3] + (T[i + A + 3] - T[i + 3]) * rf, h = T[i + B + 3] + (T[i + A + B + 3] - T[i + B + 3]) * rf, x = a + (d - a) * gf, y = e + (h - e) * gf; v[c] = x + (y - x) * bf; } };
  for (let y = 0, i = 0; y < f.h; y++) { if (prot) prot.linha(y, pl); for (let x = 0; x < w; x++, i += 3) { const r = f.px[i] * k, g = f.px[i + 1] * k, b = f.px[i + 2] * k, ri = min(r | 0, n - 2), gi = min(g | 0, n - 2), bi = min(b | 0, n - 2), j = ((ri * n + gi) * n + bi) * 3; tri(lut, 0, 0, 0, r - ri, g - gi, b - bi, j); let p = v[0], q = v[1], s = v[2]; if (prot && pl[x] > 0) { tri(lutLuz, 0, 0, 0, r - ri, g - gi, b - bi, j); const t = pl[x]; p += t * (v[0] - p); q += t * (v[1] - q); s += t * (v[2] - s); } o[i] = p * 65535 + 0.5; o[i + 1] = q * 65535 + 0.5; o[i + 2] = s * 65535 + 0.5; } } return o;
}
export function cube(t, n, titulo) {
  const T = t.lut(n), L = [`TITLE "${titulo}"`, '# color-match: cor e tom (sem grão, nitidez nem proteção de marca)', `# Aplicar em documento com perfil ${t.E.nome}`, `LUT_3D_SIZE ${n}`, 'DOMAIN_MIN 0.0 0.0 0.0', 'DOMAIN_MAX 1.0 1.0 1.0']; for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const i = ((r * n + g) * n + b) * 3; L.push(`${T[i].toFixed(6)} ${T[i + 1].toFixed(6)} ${T[i + 2].toFixed(6)}`); } return L.join('\n') + '\n';
}

// ---------------- grão e nitidez, só na luz, em tamanho real (muda out, em 16 bits)
let NORMAL; function normais() { if (NORMAL) return NORMAL; const n = 65536, t = new Float32Array(n), a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]; for (let i = 0; i < n / 2; i++) { const p = (i + 0.5) / n; let v; if (p < 0.02425) { const q = sqrt(-2 * Math.log(p)); v = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); } else { const q = p - 0.5, r = q * q; v = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); } t[i] = v; t[n - 1 - i] = -v; } return NORMAL = t; }
export function acabamento(out, w, h, E, tx, ref, area, fg, fn, op, semente) {
  const ac = {}, n = w * h, fazG = !op.sem_grao && fg > 0, fazN = !op.sem_nitidez && fn > 0, mais = fazG && tx.sigma < 0.85 * ref.sigma, menos = fazG && !mais && tx.sigma > 1.15 * ref.sigma, nit = fazN && tx.acutancia < 0.85 * ref.acutancia; if (fazN && tx.acutancia > 1.3 * ref.acutancia) ac.nitidez = ['mantida', tx.acutancia, ref.acutancia]; if (!mais && !menos && !nit) return ac;
  const im = { w, h, ch: 3, linha: (y, b) => { for (let i = 0, o = y * w * 3; i < w * 3; i++, o++) b[i] = out[o] / 65535; } }, LL = luz(im, E, 65535), L = new Float32Array(n); for (let y = 0; y < h; y++) LL.linha(y, L.subarray(y * w, y * w + w));
  if (mais) { const alvo = sqrt(ref.sigma ** 2 - tx.sigma ** 2) * fg, tam = min(ref.tamanho * tx.fator, 2.5), G = new Float32Array(n), T = normais(), rnd = sorteio(semente || 7); for (let i = 0; i < n; i++) G[i] = T[rnd() >>> 16]; const sg = tam / 3.33; if (sg > 0.35) borrar(G, w, h, sg, G); let s = 0, q = 0; for (let i = 0; i < n; i++) { s += G[i]; q += G[i] * G[i]; } const dv = sqrt(q / n - (s / n) ** 2) + 1e-9; for (let i = 0; i < n; i++) G[i] /= dv;
    const [gw, gh] = tamArea(w, h, area), Gc = reduzirPara(deMapa(G, w, h), gw, gh); for (let i = 0; i < Gc.length; i++) Gc[i] = 0.5 + 0.01 * Gc[i]; const amp = min(alvo / max(grao(Gc, gw, gh)[0] / 0.01, 1e-6), 0.010); for (let i = 0; i < n; i++) { const l = L[i]; L[i] = l + amp * G[i] * (0.35 + 0.65 * 4 * l * (1 - l)); } ac.grao = ['adicionado', alvo, tam, amp]; }
  else if (menos) { const cy = h >> 1, cx = w >> 1, r = min(1024, cy, cx), R = new Float32Array(4 * r * r); for (let y = 0; y < 2 * r; y++) R.set(L.subarray((cy - r + y) * w + cx - r, (cy - r + y) * w + cx + r), y * 2 * r); const [sf, tf] = grao(R, 2 * r, 2 * r), raio = max(1, tf, 0.5 * tx.fator); let D = L; if (sf > 0) { D = bilateral(L, w, h, 2.5 * sf, raio); D = bilateral(D, w, h, 2 * sf, raio); }
    const alvo = tx.sigma - 0.75 * fg * (tx.sigma - ref.sigma), [gw, gh] = tamArea(w, h, area), sd = grao(reduzirPara(deMapa(D, w, h), gw, gh), gw, gh)[0], al = lim((tx.sigma - alvo) / max(tx.sigma - sd, 1e-6), 0, 0.85); for (let i = 0; i < n; i++) L[i] += al * (D[i] - L[i]); ac.grao = ['suavizado', al, tx.sigma, ref.sigma]; }
  if (nit) { const q = lim((ref.acutancia / tx.acutancia - 1) * 1.2, 0, 0.6) * fn, raio = 0.8 * max(1, tx.fator), B = borrar(L, w, h, raio); for (let i = 0; i < n; i++) { let d = L[i] - B[i]; d *= lim((abs(d) - 0.002) / 0.004, 0, 1); L[i] += q * lim(d, -0.04, 0.04); } ac.nitidez = ['realçada', q, raio]; }
  const dec = E.tabela(65535), cod = E.codTab(), [a, b, c] = E.M.slice(3, 6), em = (v) => { if (v <= 0) return 0; if (v >= 1) return 65535; const t = sqrt(sqrt(v)) * 8192, i = t | 0; return (cod[i] + (cod[i + 1] - cod[i]) * (t - i)) * 65535 + 0.5; };
  for (let i = 0, k = 0; i < n; i++, k += 3) { const R = dec[out[k]], G = dec[out[k + 1]], B = dec[out[k + 2]], Y = a * R + b * G + c * B, l = lim(L[i], 0, 1), Z = l * l * l, q = lim((Z + 1e-5) / (Y + 1e-5), 0.25, 4), s = Z - Y * q; out[k] = em(R * q + s); out[k + 1] = em(G * q + s); out[k + 2] = em(B * q + s); } return ac;
}

// ---------------- proteção da cor da marca
export function mascaraCores(im, E, cores, tol) {
  const [w, h] = tamLado(im.w, im.h, 3000), n = w * h, enc = reduzirPara(im, w, h), L = new Float32Array(n), m = new Float32Array(n), al = cores.map((c) => { const l = hexLab(c); return [...l, tol * (0.6 + 0.4 * min(1, hypot(l[1], l[2]) / 15))]; }), P = [0, 0, 0], M = E.M, td = E.tabela(65535);
  for (let i = 0; i < n; i++) { const r = td[enc[i * 3] * 65535 + 0.5 | 0], g = td[enc[i * 3 + 1] * 65535 + 0.5 | 0], b = td[enc[i * 3 + 2] * 65535 + 0.5 | 0]; cielab([M[0] * r + M[1] * g + M[2] * b, M[3] * r + M[4] * g + M[5] * b, M[6] * r + M[7] * g + M[8] * b], P, 0); L[i] = P[0]; let d = 1e9; for (const a of al) if (abs(P[0] - a[0]) < 2.8 * a[3]) d = min(d, de2000(P[0], P[1], P[2], a[0], a[1], a[2]) / a[3]); const t = 1 - lim((d - 1) / 0.6, 0, 1); m[i] = t * t * (3 - 2 * t); }
  // só ficam regiões com contorno nítido: logo e placa têm; parede que "parece" a cor, não
  const b = Uint8Array.from(m, (v) => v > 0.3 ? 1 : 0), rot = new Int32Array(n), pai = [0], raiz = (x) => { while (pai[x] !== x) x = pai[x] = pai[pai[x]]; return x; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!b[i]) continue; let r = 0; for (const j of [x ? i - 1 : -1, y && x ? i - w - 1 : -1, y ? i - w : -1, y && x < w - 1 ? i - w + 1 : -1]) if (j >= 0 && rot[j]) { const q = raiz(rot[j]); if (!r) r = q; else if (q !== r) { pai[max(q, r)] = min(q, r); r = min(q, r); } } if (!r) { r = pai.length; pai.push(r); } rot[i] = r; }
  const K = pai.length, ar = new Float64Array(K), tot = new Float64Array(K), ok = new Float64Array(K); for (let i = 0; i < n; i++) if (rot[i]) ar[rot[i] = raiz(rot[i])]++; let fora = 0, r = m;
  if (K > 1) { const g = gradiente(borrar(L, w, h, 2), w, h); for (let i = 0; i < n; i++) g[i] /= 8; const lm = max(1, 4 * mediana(g)), er = morfo(b, w, h, 3, false), nt = morfo(Uint8Array.from(g, (v) => v > lm ? 1 : 0), w, h, 7, true); for (let i = 0; i < n; i++) if (b[i] && !er[i]) { tot[rot[i]]++; if (nt[i]) ok[rot[i]]++; } const am = max(12, 3e-5 * n), fica = new Uint8Array(K); for (let i = 1; i < K; i++) if (ar[i]) { fica[i] = ar[i] >= am && ok[i] >= 0.5 * max(tot[i], 1) ? 1 : 0; if (!fica[i] && ar[i] >= am) fora++; }
    const kp = new Uint8Array(n); for (let i = 0; i < n; i++) kp[i] = fica[rot[i]]; const pt = morfo(kp, w, h, 9, true); r = m.map((v, i) => kp[i] || (!rot[i] && pt[i]) ? v : 0); }
  r = morfo(r, w, h, 3, true); borrar(r, w, h, max(1, 0.0015 * max(w, h)), r); for (let i = 0; i < n; i++) r[i] = lim(r[i], 0, 1); return [ampliar(r, w, h, im.w, im.h), fora];
}

// ---------------- distância até a referência
function labDe(am) { const v = am.validoCor, n = conta(v), k = min(1, 200000 / n), o = new Float32Array(3 * Math.ceil(n * k + 1)), P = [0, 0, 0], Q = [0, 0, 0]; let c = 0, z = 0; for (let i = 0; i < am.n; i++) if (v[i]) { c += k; if (c < 1 - 1e-9) continue; c -= 1; Q[0] = am.xyz[i * 3]; Q[1] = am.xyz[i * 3 + 1]; Q[2] = am.xyz[i * 3 + 2]; cielab(Q, P, 0); o[z++] = P[0]; o[z++] = P[1]; o[z++] = P[2]; } return o.subarray(0, z); }
function resumoCor(am) {
  if (am.rc) return am.rc; const a = labDe(am), n = a.length / 3, L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = a[i * 3]; const p = pct(L, [0, 10, 30, 70, 90, 100]), fx = []; for (let k = 0; k < 5; k++) { const s = [0, 0, 0]; let c = 0; for (let i = 0; i < n; i++) if (L[i] >= p[k] && L[i] <= p[k + 1]) { c++; s[0] += a[i * 3]; s[1] += a[i * 3 + 1]; s[2] += a[i * 3 + 2]; } fx.push(s.map((v) => v / c)); }
  const dir = [], pj = new Float32Array(n); for (let d = 0; d < 24; d++) { const [x, y, z] = DIRECOES.slice(d * 3, d * 3 + 3); for (let i = 0; i < n; i++) pj[i] = a[i * 3] * x + a[i * 3 + 1] * y + a[i * 3 + 2] * z; pj.sort(); for (let q = 0; q <= 100; q++) dir.push(pctO(pj, q)); } return am.rc = { fx, dir };
}
export function metricas(am, ref) { const a = resumoCor(am), r = resumoCor(ref), d = a.fx.map((f, i) => de2000(...f, ...r.fx[i])), m = (v) => v.reduce((s, x) => s + x, 0) / v.length; return { de_faixas: m(d), de_por_faixa: d, distribuicao: m(a.dir.map((v, i) => abs(v - r.dir[i]))) }; }
export { sorteio };
