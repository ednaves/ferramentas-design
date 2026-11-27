// Relevo em chapa: o logo sai (ou entra) de uma chapa de metal, como se fosse estampado.
// A superfície de cima é uma malha densa deslocada por um mapa de altura feito do campo de distância do logo.
import * as THREE from 'three';
import { contornosNormalizados } from './geometry.js';

const MAX_PX = 1024;      // resolução do mapa de altura (lado maior)
const MEIA_GRADE = 256;   // malha do topo: (2·256+1)² vértices
const LADO = 2.5;         // maior dimensão da chapa

export const BASES = { chapa: 'Chapa', arredondada: 'Arredondada', moeda: 'Moeda', sextavado: 'Sextavado' };

function dimensoes(p) {
  if (p.plateBase === 'moeda') return { W: LADO, H: LADO };
  if (p.plateBase === 'sextavado') return { W: LADO, H: LADO * Math.sqrt(3) / 2 };
  const r = Math.max(0.25, Math.min(4, p.plateRatio || 1));
  return r >= 1 ? { W: LADO, H: LADO / r } : { W: LADO * r, H: LADO };
}

// Quatro polilinhas (âncora k → âncora k+1, sentido anti-horário, começando no canto inferior esquerdo)
// do contorno recuado em `o`. Cada lado corresponde a um lado do quadrado da malha.
const ANG = [225, 315, 45, 135].map((a) => a * Math.PI / 180);
function lados(base, d, o) {
  const W = d.W / 2 - o, H = d.H / 2 - o;
  if (base === 'chapa') {
    const c = [[-W, -H], [W, -H], [W, H], [-W, H]];
    return [0, 1, 2, 3].map((k) => [c[k], c[(k + 1) % 4]]);
  }
  if (base === 'arredondada') {
    const r = Math.max(1e-4, Math.min(d.W, d.H) * 0.18 - o);
    const cs = [[-W + r, -H + r], [W - r, -H + r], [W - r, H - r], [-W + r, H - r]];
    return [0, 1, 2, 3].map((k) => {
      const A = cs[k], B = cs[(k + 1) % 4], pts = [];
      for (let i = 0; i <= 12; i++) { const a = ANG[k] + (Math.PI / 4) * (i / 12); pts.push([A[0] + r * Math.cos(a), A[1] + r * Math.sin(a)]); }
      for (let i = 0; i <= 12; i++) { const a = ANG[(k + 1) % 4] - Math.PI / 4 + (Math.PI / 4) * (i / 12); pts.push([B[0] + r * Math.cos(a), B[1] + r * Math.sin(a)]); }
      return pts;
    });
  }
  if (base === 'moeda') {
    const R = W;
    return [0, 1, 2, 3].map((k) => {
      const pts = [];
      for (let i = 0; i <= 96; i++) { const a = ANG[k] + (Math.PI / 2) * (i / 96); pts.push([R * Math.cos(a), R * Math.sin(a)]); }
      return pts;
    });
  }
  // sextavado: lados de cima/baixo retos, vértices a 0°, 60°, … ; apótema recuado em o
  const ap = d.H / 2 - o;
  const raio = (t) => { const m = ((t - Math.PI / 6) % (Math.PI / 3) + Math.PI / 3) % (Math.PI / 3); return ap / Math.cos(m <= Math.PI / 6 ? m : m - Math.PI / 3); };
  const pt = (t) => [raio(t) * Math.cos(t), raio(t) * Math.sin(t)];
  return [0, 1, 2, 3].map((k) => {
    const a0 = ANG[k], a1 = a0 + Math.PI / 2, pts = [pt(a0)];
    for (let v = 0; v < 12; v++) { let va = v * Math.PI / 3; while (va <= a0) va += Math.PI * 2; if (va < a1 - 1e-9 && va > a0 + 1e-9) pts.push(pt(va)); }
    // ordena por ângulo crescente
    pts.sort((p, q) => { const f = (z) => { let a = Math.atan2(z[1], z[0]); while (a < a0 - 1e-9) a += Math.PI * 2; return a; }; return f(p) - f(q); });
    pts.push(pt(a1));
    return pts;
  });
}

// Polilinha com comprimento acumulado, para amostrar por fração do comprimento.
function preparar(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, acc, L: acc[acc.length - 1] || 1 };
}
function ponto(l, a) {
  const alvo = a * l.L, { acc, pts } = l;
  let lo = 0, hi = acc.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] <= alvo) lo = m; else hi = m; }
  const seg = acc[hi] - acc[lo] || 1, t = Math.min(1, Math.max(0, (alvo - acc[lo]) / seg));
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
}

// ---------------------------------------------------------------- campo de distância (Felzenszwalb)
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    while (true) {
      const r = v[k];
      s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r);
      if (s <= z[k] && k > 0) k--; else break;
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
}
function edt(alvo, W, H) {
  const INF = 1e20, g = new Float32Array(W * H);
  for (let i = 0; i < g.length; i++) g[i] = alvo[i] ? 0 : INF;
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = g[y * W + x];
    edt1d(f, H, d, v, z);
    for (let y = 0; y < H; y++) g[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = g[y * W + x];
    edt1d(f, W, d, v, z);
    for (let x = 0; x < W; x++) g[y * W + x] = Math.sqrt(d[x]);
  }
  return g;
}
function caixaBorrada(a, W, H, r) {
  if (r < 1) return a;
  const t = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let s = 0; const o = y * W;
    for (let x = -r; x <= r; x++) s += a[o + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { t[o + x] = s / n; s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { a[y * W + x] = s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; }
  }
  return a;
}

// Mapa de altura (0..1) e distância assinada (px) do logo, rasterizado na área da chapa.
let cacheMapa = { fonte: null, chave: '', mapa: null };
function mapaDoLogo(fonte, p, d, borda) {
  const chave = JSON.stringify([p.plateBase, p.plateRatio, p.logoSize, p.reliefRound, p.reliefSoft, p.reliefProfile, p.curveSegments, borda]);
  if (cacheMapa.fonte === fonte && cacheMapa.chave === chave) return cacheMapa.mapa;
  const mapa = calcularMapa(fonte, p, d, borda);
  cacheMapa = { fonte, chave, mapa };
  return mapa;
}
function calcularMapa(fonte, p, d, borda) {
  const cont = contornosNormalizados(fonte, Math.max(12, p.curveSegments || 24));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cont) for (const q of c.outer) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  const lw = Math.max(1e-3, x1 - x0), lh = Math.max(1e-3, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const tam = Math.max(0.1, Math.min(0.95, p.logoSize ?? 0.65));
  let k;
  if (p.plateBase === 'moeda') k = tam * 2 * (d.W / 2 - borda) / Math.hypot(lw, lh);
  else if (p.plateBase === 'sextavado') k = tam * 2 * (d.H / 2 - borda) / Math.hypot(lw, lh);
  else k = tam * Math.min((d.W - 2 * borda) / lw, (d.H - 2 * borda) / lh);

  const R = MAX_PX / Math.max(d.W, d.H);
  const CW = Math.round(d.W * R), CH = Math.round(d.H * R);
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(R * k, 0, 0, -R * k, CW / 2 - cx * R * k, CH / 2 + cy * R * k);
  ctx.fillStyle = '#fff';
  for (const c of cont) {
    ctx.beginPath();
    for (const anel of [c.outer, ...c.holes]) { anel.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); }
    ctx.fill('evenodd');
  }
  const px = ctx.getImageData(0, 0, CW, CH).data;
  const dentro = new Uint8Array(CW * CH), fora = new Uint8Array(CW * CH);
  for (let i = 0; i < dentro.length; i++) { const v = px[i * 4 + 3] >= 128; dentro[i] = v ? 1 : 0; fora[i] = v ? 0 : 1; }
  const dIn = edt(fora, CW, CH), dOut = edt(dentro, CW, CH);
  const sd = new Float32Array(CW * CH);
  for (let i = 0; i < sd.length; i++) sd[i] = dentro[i] ? dIn[i] - 0.5 : -(dOut[i] - 0.5);

  const rIn = Math.max(1, (p.reliefRound ?? 0.05) * R);
  const perfil = p.reliefProfile || 'arredondado';
  const h = new Float32Array(CW * CH);
  for (let i = 0; i < h.length; i++) {
    const u = Math.min(1, Math.max(0, sd[i] / rIn));
    h[i] = perfil === 'chanfro' ? u : perfil === 'suave' ? u * u * (3 - 2 * u) : Math.sqrt(1 - (1 - u) * (1 - u));
  }
  const rb = Math.max(1, Math.round((p.reliefSoft ?? 0.02) * R));
  caixaBorrada(h, CW, CH, rb); caixaBorrada(h, CW, CH, rb); caixaBorrada(h, CW, CH, Math.max(1, Math.round(rb * 0.6)));
  return { h, sd, CW, CH, R, rb };
}

function amostra(a, CW, CH, X, Y) {
  const x = Math.min(CW - 1.001, Math.max(0, X - 0.5)), y = Math.min(CH - 1.001, Math.max(0, Y - 0.5));
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, o = j * CW + i;
  return (a[o] * (1 - fx) + a[o + 1] * fx) * (1 - fy) + (a[o + CW] * (1 - fx) + a[o + CW + 1] * fx) * fy;
}

// ---------------------------------------------------------------- geometria
export function construirRelevo(fonte, p) {
  const d = dimensoes(p);
  const base = BASES[p.plateBase] ? p.plateBase : 'chapa';
  const D = Math.max(0.03, p.plateDepth ?? 0.2);
  const reto = base === 'sextavado' || (p.plateBevel ?? 0) < 0.004;
  const b = Math.min(D * 0.48, Math.min(d.W, d.H) * 0.2, Math.max(0, p.plateBevel ?? 0.04));
  const zT = D / 2, zB = -D / 2;
  const sinal = p.reliefDir === 'baixo' ? -1 : 1;
  const H = Math.min(sinal < 0 ? D * 0.8 : 1, Math.max(0, p.reliefHeight ?? 0.07));
  const m = mapaDoLogo(fonte, p, d, b + 0.04);

  const G = 2 * MEIA_GRADE + 1, N = G - 1;
  const topo = lados(base, d, b).map(preparar);
  const pos = [], uv = [], idxPlaca = [], idxLogo = [];
  const nv = G * G;
  const ehLogo = new Uint8Array(nv);
  const limiar = -m.rb * 0.6 - 0.5;
  for (let j = 0; j < G; j++) {
    const v = j / MEIA_GRADE - 1;
    for (let i = 0; i < G; i++) {
      const u = i / MEIA_GRADE - 1, t = Math.max(Math.abs(u), Math.abs(v));
      let x = 0, y = 0;
      if (t > 0) {
        let lado, a;
        if (Math.abs(v) >= Math.abs(u)) { lado = v < 0 ? 0 : 2; a = v < 0 ? (u / t + 1) / 2 : (1 - u / t) / 2; }
        else { lado = u > 0 ? 1 : 3; a = u > 0 ? (v / t + 1) / 2 : (1 - v / t) / 2; }
        const q = ponto(topo[lado], a); x = q[0] * t; y = q[1] * t;
      }
      const X = (x + d.W / 2) * m.R, Y = (d.H / 2 - y) * m.R;
      const hh = t >= 1 ? 0 : amostra(m.h, m.CW, m.CH, X, Y);
      pos.push(x, y, zT + sinal * H * hh);
      uv.push(x, y);
      ehLogo[j * G + i] = amostra(m.sd, m.CW, m.CH, X, Y) >= limiar ? 1 : 0;
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * G + i, b2 = a + 1, c = a + G + 1, e = a + G;
    const l1 = ehLogo[a] + ehLogo[b2] + ehLogo[c] >= 2, l2 = ehLogo[a] + ehLogo[c] + ehLogo[e] >= 2;
    (l1 ? idxLogo : idxPlaca).push(a, b2, c);
    (l2 ? idxLogo : idxPlaca).push(a, c, e);
  }

  // anel da borda da malha (anti-horário a partir do canto inferior esquerdo) e o parâmetro de cada vértice
  const anel0 = [];
  for (let i = 0; i < N; i++) anel0.push(i);
  for (let j = 0; j < N; j++) anel0.push(j * G + N);
  for (let i = N; i > 0; i--) anel0.push(N * G + i);
  for (let j = N; j > 0; j--) anel0.push(j * G);
  const M = anel0.length;

  // perfis da borda: lista de anéis {o: recuo, z, novo: duplica vértices (vinco)}
  const aneis = [];
  if (reto) {
    aneis.push({ o: b, z: zT, novo: true });
    if (b > 0) aneis.push({ o: 0, z: zT - b }, { o: 0, z: zT - b, novo: true });
    aneis.push({ o: 0, z: zB + b });
    if (b > 0) aneis.push({ o: 0, z: zB + b, novo: true }, { o: b, z: zB });
    aneis.push({ o: b, z: zB, novo: true });
  } else {
    const S = 7;
    for (let s = 1; s <= S; s++) { const th = (s / S) * Math.PI / 2; aneis.push({ o: b * (1 - Math.sin(th)), z: zT - b * (1 - Math.cos(th)) }); }
    aneis.push({ o: 0, z: zB + b });
    for (let s = S - 1; s >= 0; s--) { const th = (s / S) * Math.PI / 2; aneis.push({ o: b * (1 - Math.sin(th)), z: zB + b * (1 - Math.cos(th)) }); }
  }
  let anterior = anel0;
  let perim = 0;
  for (const an of aneis) {
    const ls = lados(base, d, an.o).map(preparar);
    const atual = [];
    for (let k = 0; k < M; k++) {
      const lado = Math.floor(k / N), a = (k % N) / N;
      const q = ponto(ls[lado], a);
      atual.push(pos.length / 3);
      pos.push(q[0], q[1], an.z);
      uv.push((lado + a) * 1.2, an.z + perim);
    }
    perim += 0.1;
    // anel duplicado (vinco) gera uma faixa de área zero: não pesa nas normais
    for (let k = 0; k < M; k++) {
      const k1 = (k + 1) % M;
      idxPlaca.push(anterior[k], atual[k], atual[k1], anterior[k], atual[k1], anterior[k1]);
    }
    anterior = atual;
  }
  // fundo (leque a partir do centro)
  const centro = pos.length / 3;
  pos.push(0, 0, zB); uv.push(0, 0);
  const fundo = [];
  for (let k = 0; k < M; k++) { const q = [pos[anterior[k] * 3], pos[anterior[k] * 3 + 1]]; fundo.push(pos.length / 3); pos.push(q[0], q[1], zB); uv.push(q[0], q[1]); }
  for (let k = 0; k < M; k++) idxPlaca.push(centro, fundo[(k + 1) % M], fundo[k]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const indices = idxPlaca.concat(idxLogo);
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  geo.addGroup(0, idxPlaca.length, 0);
  geo.addGroup(idxPlaca.length, idxLogo.length, 1);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const c = new THREE.Vector3(); geo.boundingBox.getCenter(c);
  geo.translate(-c.x, -c.y, -c.z);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.relevo = true;
  return geo;
}
