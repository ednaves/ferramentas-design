// Gerador de ícones: geometria. Entra o desenho (grade de 24) e a família; saem caminhos prontos para tela, SVG, PNG e PDF.
import { lerD, lerSVG, ponto } from '../comum/svg.js';

export const PADRAO = { estilo: 'linha', esp: 2, detalhe: 1, raio: 2, canto: 'curvo', ponta: 'round', vao: 0, lado: 45, junta: 0, tamanho: 100, largura: 100, inclina: 0,
  otico: 24, quadra: 0, ponto: 100, corte: 'inteiro', dupla: 0, trama: 'chapado', desloca: 0, halo: 0, volume: 0, giroVol: 45, degrade: 'nao', giroCor: 45, encontro: 'auto',
  angulo: 45, forca: 100, risco: 100, folga: 100, sombraX: 0, sombraY: 0 };
const CL = () => window.ClipperLib, E = 1000;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const f = (v) => { const s = (Math.round(v * 1000) / 1000).toString(); return s === '-0' ? '0' : s; };
const reta = (x0, y0, x3, y3) => ({ x0, y0, x1: x0 + (x3 - x0) / 3, y1: y0 + (y3 - y0) / 3, x2: x0 + (x3 - x0) * 2 / 3, y2: y0 + (y3 - y0) * 2 / 3, x3, y3, reta: true });
const compSeg = (g) => { if (g.reta) return dist(g.x0, g.y0, g.x3, g.y3); let s = 0, p = [g.x0, g.y0]; for (let k = 1; k <= 12; k++) { const q = ponto(g, k / 12); s += dist(...p, ...q); p = q; } return s; };
export const comprimento = (s) => s.segs.reduce((a, g) => a + compSeg(g), 0);
function partir(g, t) {
  if (g.reta) { const [x, y] = ponto(g, t); return [reta(g.x0, g.y0, x, y), reta(x, y, g.x3, g.y3)]; }
  const m = (a, b) => a + (b - a) * t, X = [g.x0, g.x1, g.x2, g.x3], Y = [g.y0, g.y1, g.y2, g.y3];
  const c = (v) => { const a = m(v[0], v[1]), b = m(v[1], v[2]), d = m(v[2], v[3]), e = m(a, b), h = m(b, d), i = m(e, h); return [[v[0], a, e, i], [i, h, d, v[3]]]; };
  const [xa, xb] = c(X), [ya, yb] = c(Y), mk = (x, y) => ({ x0: x[0], y0: y[0], x1: x[1], y1: y[1], x2: x[2], y2: y[2], x3: x[3], y3: y[3], reta: false });
  return [mk(xa, ya), mk(xb, yb)];
}
// pedaço de um subcaminho entre os comprimentos a e b
export function trecho(s, a, b) {
  const out = []; let p = 0;
  for (const g of s.segs) {
    const L = compSeg(g), i = Math.max(0, a - p), j = Math.min(L, b - p); p += L;
    if (j - i < 1e-4 || L < 1e-6) continue;
    let q = g; if (j < L) q = partir(q, j / L)[0]; if (i > 0) q = partir(q, i / j)[1]; out.push(q);
  }
  return { segs: out, fechado: false };
}
const copia = (s) => ({ fechado: s.fechado, segs: s.segs.map((g) => ({ ...g })) });
const pontos = (s, n = 10, retas = 1) => { const r = []; s.segs.forEach((g, i) => { const k = g.reta ? retas : n; for (let j = i ? 1 : 0; j <= k; j++) r.push(ponto(g, j / k)); }); return r; };
const direcao = (g) => { const x = g.x3 - g.x0, y = g.y3 - g.y0, l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

// canto de mais de 90° chega do desenho em dois arcos: vira um só, para ser tratado como os outros cantos
function unirArcos(segs, fechado) {
  const n = segs.length, some = new Set(), troca = new Map();
  for (let i = 0; i < n; i++) {
    if (!fechado && (i < 1 || i > n - 3)) continue; const a = segs[(i - 1 + n) % n], g = segs[i], h = segs[(i + 1) % n], b = segs[(i + 2) % n];
    if (n < 4 || g.reta || h.reta || !a.reta || !b.reta || a === b) continue;
    const [ax, ay] = direcao(a), [bx, by] = direcao(b), cr = ax * by - ay * bx, abs = Math.abs(Math.atan2(cr, ax * bx + ay * by)); if (abs < 1.4 || abs > 2.7) continue;
    const t = ((b.x0 - a.x3) * by - (b.y0 - a.y3) * bx) / cr, r = t / Math.tan(abs / 2); if (!(t > 0) || r > 3.3) continue;
    const s = Math.sign(cr), cx = a.x3 - ay * s * r, cy = a.y3 + ax * s * r;   // centro do arco: os dois pedaços têm de estar nele
    if (![0.25, 0.5, 0.75, 1].every((u) => Math.abs(dist(...ponto(g, u), cx, cy) - r) < 0.12 && Math.abs(dist(...ponto(h, u), cx, cy) - r) < 0.12)) continue;
    troca.set(g, { ...g, x3: h.x3, y3: h.y3, reta: false }); some.add(h);
  }
  return some.size ? segs.filter((g) => !some.has(g)).map((g) => troca.get(g) || g) : segs;
}

// ---- cantos: desfaz o arredondado do desenho e refaz com o raio pedido em todas as quinas entre duas retas
// a força de cada quina vem do desenho (raio original / 2) ou, se era viva, do tamanho dos lados
// ang: inclinação do corte nos cantos retos; toca(x, y): outra linha chega nessa quina, então ela fica no lugar
// apoio(seg, x, y): até onde o canto pode comer a reta sem soltar a linha que encosta nela
function cantos(s, raio, tipo, ang = 45, toca = null, apoio = null) {
  let segs = s.segs.filter((g) => g.reta ? dist(g.x0, g.y0, g.x3, g.y3) > 1e-4 : true).map((g) => ({ ...g })); const n0 = segs.length;
  if (n0 < 2) return s;
  segs = unirArcos(segs, s.fechado); const n1 = segs.length;
  const viz = (i) => s.fechado ? segs[(i + segs.length) % segs.length] : segs[i];
  const marcas = new Map(), piso = new Map(), t0 = new Map(), tirar = new Set(), lados = [];
  for (let i = 0; i < n1; i++) {
    const g = segs[i], a = viz(i - 1), b = viz(i + 1); if (g.reta || !a?.reta || !b?.reta || a === b) continue;
    const [ax, ay] = direcao(a), [bx, by] = direcao(b), cr = ax * by - ay * bx, abs = Math.abs(Math.atan2(cr, ax * bx + ay * by));
    if (abs < 0.35 || abs > 2.7) continue;
    const t = ((b.x0 - a.x3) * by - (b.y0 - a.y3) * bx) / cr, r0 = t / Math.tan(abs / 2);
    if (!(t > 0) || r0 > 3.3) continue;
    const X = a.x3 + ax * t, Y = a.y3 + ay * t; if (Math.abs(dist(X, Y, b.x0, b.y0) - t) > 0.15) continue;   // não é canto redondo
    tirar.add(g); marcas.set(a, r0 / 2); t0.set(a, t); piso.set(a, Math.max(0, r0 - 1.8 / (1 / Math.cos(abs / 2) - 1))); lados.push(Math.sign(cr)); Object.assign(a, reta(a.x0, a.y0, X, Y)); Object.assign(b, reta(X, Y, b.x3, b.y3));
  }
  segs = segs.filter((g) => !tirar.has(g)); const N = segs.length, corte = new Map();
  // estrela: pontas e vãos se alternam, e todos levam a mesma força
  if (s.fechado && lados.length > 5 && lados.length === N && lados.every((v, i) => v === -lados[(i + 1) % N])) { const v = Math.exp([...marcas.values()].reduce((a, x) => a + Math.log(Math.max(x, 0.05)), 0) / N); for (const g of segs) marcas.set(g, v); }
  // quina que já era viva no desenho
  for (let i = 0; i < N; i++) {
    const a = segs[i], b = i + 1 < N ? segs[i + 1] : s.fechado ? segs[0] : null; if (!b || marcas.has(a) || !a.reta || !b.reta || dist(a.x3, a.y3, b.x0, b.y0) > 1e-3) continue;
    const [ax, ay] = direcao(a), [bx, by] = direcao(b), abs = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)); if (abs < 0.35 || abs > 2.7 || toca?.(a.x3, a.y3)) continue;
    marcas.set(a, Math.min(1, Math.min(compSeg(a), compSeg(b)) / 5) * Math.min(1, (1.3 / abs) ** 2));   // quanto mais aguda, menor
  }
  for (let i = 0; i < N; i++) {
    const a = segs[i], b = i + 1 < N ? segs[i + 1] : s.fechado ? segs[0] : null; if (!b || !marcas.has(a)) continue; const rr = Math.max(raio * marcas.get(a), piso.get(a) || 0); if (rr <= 0.02) continue;   // piso: canto muito fechado não vira uma lança
    const [ax, ay] = direcao(a), [bx, by] = direcao(b), abs = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
    if (!(abs > 0.05) || compSeg(a) < 1e-3 || compSeg(b) < 1e-3) continue;
    const antes = marcas.has(segs[(i - 1 + N) % N]) && (i || s.fechado), depois = marcas.has(b), m = tipo === 'cortado' ? 0.3 : 0.5;
    const t = Math.min(rr * Math.tan(abs / 2), compSeg(a) * (antes ? m : 0.6), compSeg(b) * (depois ? m : 0.6), apoio ? Math.max(t0.get(a) || 0, Math.min(apoio(a, a.x3, a.y3), apoio(b, a.x3, a.y3))) : 1e9);
    let ta = t, tb = t;
    if (tipo === 'cortado' && ang !== 45) { const H = (x, y) => Math.abs(y) < 0.02, V = (x, y) => Math.abs(x) < 0.02, q = Math.tan(ang * Math.PI / 180), h = t * Math.min(1, 1 / q), v = t * Math.min(1, q);
      if (H(ax, ay) && V(bx, by)) { ta = h; tb = v; } else if (V(ax, ay) && H(bx, by)) { ta = v; tb = h; } }
    corte.set(a, { t, ta, tb, abs, ax, ay, bx, by, x: a.x3, y: a.y3, b });
  }
  const ini = new Map(); for (const c of corte.values()) ini.set(c.b, c);
  const out = [];
  for (const g of segs) {
    const i = ini.get(g), c = corte.get(g);
    const p = i ? [i.x + i.bx * i.tb, i.y + i.by * i.tb] : [g.x0, g.y0], q = c ? [c.x - c.ax * c.ta, c.y - c.ay * c.ta] : [g.x3, g.y3];
    if (!g.reta) out.push(g); else if (dist(...p, ...q) > 1e-3) out.push(reta(...p, ...q));
    if (c) {
      const fx = c.x + c.bx * c.tb, fy = c.y + c.by * c.tb;
      if (tipo === 'cortado') out.push(reta(...q, fx, fy));
      else { const k = 4 / 3 * Math.tan(c.abs / 4) / Math.tan(c.abs / 2) * c.t; out.push({ x0: q[0], y0: q[1], x1: q[0] + c.ax * k, y1: q[1] + c.ay * k, x2: fx - c.bx * k, y2: fy - c.by * k, x3: fx, y3: fy, reta: false }); }
    }
  }
  return { segs: out, fechado: s.fechado };
}
// quina viva estica o desenho: encolhe e desloca o conjunto para continuar no tamanho original e dentro da área; null = já cabe
function encolher(L, S0, esp, vivo) {
  const w = esp / 2, lados = [], lim = (S) => caixa(S.flatMap((s) => pontos(s, 8))), o = lim(S0), v = lim(L);   // cada ponto: centro + sobra que não encolhe
  for (const s of L) { const S = s.segs, n = S.length; S.forEach((g, k) => { for (const t of [0, 0.25, 0.5, 0.75, 1]) { const [x, y] = ponto(g, t); lados.push([x, y, -w, -w, w, w]); }
    const h = k + 1 < n ? S[k + 1] : s.fechado ? S[0] : null; if (!h || !vivo) return; const p = ponto(g, 0.98), q = ponto(h, 0.02), x = g.x3, y = g.y3, la = dist(...p, x, y), lb = dist(x, y, ...q); if (la < 1e-5 || lb < 1e-5) return;
    const ax = (x - p[0]) / la, ay = (y - p[1]) / la, bx = (q[0] - x) / lb, by = (q[1] - y) / lb, m = 1 / Math.max(1e-6, Math.sqrt((1 + ax * bx + ay * by) / 2)); if (m > 4) return; const vx = ax - bx, vy = ay - by, l = Math.hypot(vx, vy) || 1, X = vx / l * m * w, Y = vy / l * m * w; lados.push([x, y, X, Y, X, Y]); }); }
  const sobra = (k) => { let a = 99, b = 99, c = -99, d = -99; for (const [x, y, p, q, u, z] of lados) { const X = 12 + (x - 12) * k, Y = 12 + (y - 12) * k; a = Math.min(a, X + p); b = Math.min(b, Y + q); c = Math.max(c, X + u); d = Math.max(d, Y + z); } return [a, b, c, d]; };
  let k = Math.min(1, (o.w + 0.7) / (v.w || 1), (o.h + 0.7) / (v.h || 1)), c = sobra(k); while (k > 0.75 && (c[2] - c[0] > 24 || c[3] - c[1] > 24)) c = sobra(k -= 0.005);
  // o meio do desenho fica onde estava, desde que caiba
  const mx = o.x + o.w / 2, my = o.y + o.h / 2, centra = (m, i) => { const p = i ? 12 + (v.y + v.h / 2 - 12) * k : 12 + (v.x + v.w / 2 - 12) * k; let d = k < 0.999 ? m - p : 0; if (c[i] + d < 0) d = -c[i]; if (c[i + 2] + d > 24) d = 24 - c[i + 2]; return d; };
  const x = centra(mx, 0), y = centra(my, 1); return k > 0.999 && Math.abs(x) + Math.abs(y) < 1e-3 ? null : { k, x, y };
}

const dentroDe = (p, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
const caixa = (P) => { let a = 99, b = 99, c = -99, d = -99; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b }; };
const perto = (p, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / l)) : 0; m = Math.min(m, dist(p[0], p[1], ax + (bx - ax) * t, ay + (by - ay) * t)); } return m; };

// círculo → quadrado de cantos cheios: estica as alças de todo quarto de círculo alinhado (relógio, pino do mapa, cabeça)
function quadrar(s, q) {
  if (q <= 0) return s; const e = 1 + 0.724 * q / 100, z = (v) => Math.abs(v) < 0.03, todo = s.fechado && s.segs.length === 4;
  return { fechado: s.fechado, segs: s.segs.map((g) => {
    if (g.reta) return g; const w = Math.abs(g.x3 - g.x0), h = Math.abs(g.y3 - g.y0), a = [g.x1 - g.x0, g.y1 - g.y0], b = [g.x2 - g.x3, g.y2 - g.y3], k = Math.max(w, h) * 0.5523;
    if (Math.abs(w - h) > 0.15 || w < (todo ? 0.4 : 2) || !((z(a[0]) && z(b[1])) || (z(a[1]) && z(b[0]))) || Math.abs(Math.hypot(...a) - k) > 0.12 || Math.abs(Math.hypot(...b) - k) > 0.12) return g;
    return { ...g, x1: g.x0 + a[0] * e, y1: g.y0 + a[1] * e, x2: g.x3 + b[0] * e, y2: g.y3 + b[1] * e }; }) };
}
const memoria = new Map();
export function subsDe(forma) {
  const k = forma.join('|'); if (memoria.has(k)) return memoria.get(k);
  // volta ao começo sem o comando de fechar: também é contorno fechado
  const r = forma.flatMap((d) => lerD(d)).map((s) => { const a = s.segs[0], b = s.segs[s.segs.length - 1]; return !s.fechado && s.segs.length > 2 && dist(a.x0, a.y0, b.x3, b.y3) < 0.02 ? { ...s, fechado: true } : s; }); memoria.set(k, r); return r;
}

// ---- desenho + família → { traços: [{ s, sw, papel }], ... } (papel: corpo, dentro, solto, ponto)
export function compor(forma, fam) {
  const F = { ...PADRAO, ...fam }; F.esp *= { 16: 1.2, 48: 0.78 }[F.otico] || 1; if (F.otico == 48) F.detalhe *= 0.9;
  const S0 = subsDe(forma), linhas0 = S0.map((s) => { const P = pontos(s, 10); if (s.fechado) P.push(P[0]); return P; });
  const feitos = S0.map((o, i) => cantos(o, F.raio, F.canto, F.angulo, (x, y) => linhas0.some((P, j) => j !== i && P.length > 1 && perto([x, y], P) < 0.35), (g, x, y) => { let m = 1e9; const [ux, uy] = direcao(g), k = x === g.x3 && y === g.y3 ? -1 : 1; S0.forEach((q, j) => { if (j === i || q.fechado) return; const z = q.segs[q.segs.length - 1]; for (const [px, py] of [[q.segs[0].x0, q.segs[0].y0], [z.x3, z.y3]]) { const d = ((px - x) * ux + (py - y) * uy) * k; if (d > 0.35 && d < compSeg(g) && Math.abs((px - x) * uy - (py - y) * ux) < 0.4) m = Math.min(m, d * 0.95); } }); return m; })), cabe = encolher(feitos, S0, F.esp, juncao(F) === 'miter');
  let itens = S0.map((o, io) => {
    const L = comprimento(o); if (L < 0.55 && !o.fechado) { const z = o.segs[o.segs.length - 1], p = [(o.segs[0].x0 + z.x3) / 2, (o.segs[0].y0 + z.y3) / 2]; return { ponto: p, P: [p] }; }
    const s = quadrar(feitos[io], F.quadra), P = o.segs.flatMap((g) => { const k = Math.max(4, Math.ceil(compSeg(g) / 0.5)); return Array.from({ length: k }, (_, j) => ponto(g, j / k)); }).concat([ponto(o.segs[o.segs.length - 1], 1)]), c = caixa(P), A = area(P), a = P[0], b = P[P.length - 1];
    // corpo = contorno fechado, ou aberto só na base (ex.: os ombros da pessoa)
    // arco solto (as ondas do Wi-Fi) ou aba aberta não é corpo: as pontas não chegam de frente na base
    const vaoA = dist(...a, ...b), rumo = (p, q) => Math.abs(((q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0])) / ((dist(...p, ...q) * vaoA) || 1)), t0 = rumo(P[0], P[1]), t1 = rumo(P[P.length - 2], b), solto = !o.fechado && (A > c.w * c.h || vaoA > L * 0.8 || (vaoA > L * 0.5 && t0 > 0.3 && t0 < 0.8 && t1 > 0.3 && t1 < 0.8));
    const corpo = !solto && c.w > 2.4 && c.h > 2.4 && (o.fechado || dist(...a, ...b) < Math.max(0.3, A / (c.w * c.h) > 0.5 ? L * 0.12 : 0) || (A / (c.w * c.h) > 0.6 && c.w > 5 && c.h > 3.5 && (Math.abs(a[1] - b[1]) < 0.1 || Math.abs(a[0] - b[0]) < 0.1)));
    return { s, P, A, L, corpo, tam: Math.max(c.w, c.h) };
  });
  const corpos = itens.filter((i) => i.corpo).sort((a, b) => b.A - a.A);
  for (const i of itens) {
    const n = corpos.filter((c) => c !== i && c.A > (i.A || 0) * (i.corpo ? 1.02 : 0) && i.P.filter((p) => dentroDe(p, c.P) || perto(p, c.P) < 0.25).length > i.P.length * 0.6
      && (i.ponto || i.P.some((p) => dentroDe(p, c.P) && perto(p, c.P) > 0.6))).length;
    i.nivel = n;
  }
  const maior = Math.max(...itens.map((i) => i.tam || 0));
  for (const i of itens) i.sw = F.esp * ((i.nivel > 0 || (i.tam || 0) < maior * 0.45) && itens.length > 1 ? F.detalhe : 1);
  // junção à mostra: a linha para antes de encostar na outra
  if (F.junta > 0.02) for (const i of itens) {
    if (i.ponto || i.s.fechado) continue;
    const L = comprimento(i.s), corta = (p) => itens.some((o) => o !== i && !o.ponto && perto(p, o.P) < 0.55 && !(o.P.length && (dist(...p, ...o.P[0]) < 0.3 || dist(...p, ...o.P[o.P.length - 1]) < 0.3) && !o.s.fechado));
    const x = F.junta + F.esp / 2 + (F.ponta === 'butt' ? 0 : i.sw / 2), a = corta(i.P[0]) ? x : 0, b = corta(i.P[i.P.length - 1]) ? x : 0;
    if ((a || b) && L - a - b > 1.1) i.s = trecho(i.s, a, L - b);
  }
  // abertura: o maior contorno se abre no lado escolhido, longe dos encontros
  if (F.vao > 0.05 && F.estilo !== 'cheio' && corpos.length) {
    const i = corpos.find((c) => c.s.fechado) || null;
    if (i) {
      const L = comprimento(i.s), g = Math.min(F.vao + (F.ponta === 'butt' ? 0 : i.sw), L * 0.3), c = caixa(i.P), cx = c.x + c.w / 2, cy = c.y + c.h / 2, r = F.lado * Math.PI / 180;
      let melhor = -1e9, onde = 0, q = 0; const ps = [], quinas = [];   // a abertura não cai em cima de um canto
      i.s.segs.forEach((sg, k, S) => { const l = compSeg(sg), h = S[(k + 1) % S.length], [ax, ay] = direcao({ ...sg, x0: sg.reta ? sg.x0 : sg.x2, y0: sg.reta ? sg.y0 : sg.y2 }), [bx, by] = direcao({ ...h, x3: h.reta ? h.x3 : h.x1, y3: h.reta ? h.y3 : h.y1 }); q += l; if (ax * bx + ay * by < 0.93) quinas.push(q); if (!sg.reta && l < 4 && S[(k - 1 + S.length) % S.length].reta && h.reta) quinas.push(q - l / 2); }); q = 0;
      for (const sg of i.s.segs) { const l = compSeg(sg), n = Math.max(2, Math.round(l * 2)); for (let k = 0; k < n; k++) ps.push([q + l * k / n, ponto(sg, k / n)]); q += l; }
      for (const [l, p] of ps) {
        const dx = p[0] - cx, dy = cy - p[1], m = Math.hypot(dx, dy) || 1; let v = (dx * Math.cos(r) + dy * Math.sin(r)) / m * 6;
        for (const o of itens) if (o !== i) { const d = perto(p, o.P.length > 1 ? o.P : [o.P[0], o.P[0]]); if (d < g / 2 + 1.2) v -= (g / 2 + 1.2 - d) * 4; }
        for (const c of quinas) { const d = Math.min(Math.abs(l - c), L - Math.abs(l - c)); if (d < g / 2 + 1.4) v -= (g / 2 + 1.4 - d) * 3; }
        if (v > melhor) { melhor = v; onde = l; }
      }
      const a = onde + g / 2, b = onde - g / 2 + L, dobro = { segs: i.s.segs.concat(i.s.segs) };
      i.aberto = trecho(dobro, a, b);
    }
  }
  // traço interrompido: riscos ou bolinhas, com o passo ajustado para fechar certo em cada linha
  if (F.corte !== 'inteiro' && F.estilo !== 'cheio') for (const i of itens) {
    if (i.ponto) continue; const s = i.aberto || i.s, L = comprimento(s), bola = F.corte === 'bolinhas', reto = F.ponta === 'butt', kr = F.risco / 100, kf = F.folga / 100, risco = i.sw * (reto ? 1.26 : 1.044) * kr, livre = i.sw * (reto ? 0.84 * kf : 1 + 0.856 * kf), passo = bola ? i.sw * (1 + 0.75 * kf) : risco + livre, n = Math.max(1, Math.round(L / passo));
    if (bola) { const k = s.fechado ? n : n + 1, m = Math.max(k, 2); i.bolas = Array.from({ length: m }, (_, j) => { const u = trecho(s, Math.max(0, Math.min(L - 0.02, L * j / (s.fechado ? m : m - 1))), L); return [u.segs[0].x0, u.segs[0].y0]; }); }
    else if (n > 1) { const cheio = risco / passo, vao = 1 - cheio, p = s.fechado ? L / n : L / (n - vao); i.pedacos = Array.from({ length: n }, (_, j) => trecho(s, j * p, Math.min(L, j * p + p * cheio))).filter((x) => x.segs.length); }
  }
  // proporção: muda a forma sem mudar a espessura do traço
  const kx = F.tamanho / 100 * F.largura / 100, ky = F.tamanho / 100, sh = Math.tan(F.inclina * Math.PI / 180);
  if (kx !== 1 || ky !== 1 || sh || cabe) {
    const { k: q, x: qx, y: qy } = cabe || { k: 1, x: 0, y: 0 }, X = (x, y) => 12 + ((x - 12) * q + qx) * kx - ((y - 12) * q + qy) * ky * sh, Y = (y) => 12 + ((y - 12) * q + qy) * ky;
    const m = (s) => s && { fechado: s.fechado, segs: s.segs.map((g) => ({ x0: X(g.x0, g.y0), y0: Y(g.y0), x1: X(g.x1, g.y1), y1: Y(g.y1), x2: X(g.x2, g.y2), y2: Y(g.y2), x3: X(g.x3, g.y3), y3: Y(g.y3), reta: g.reta })) };
    for (const i of itens) { if (i.ponto) i.ponto = [X(...i.ponto), Y(i.ponto[1])]; else { i.s = m(i.s); i.aberto = m(i.aberto); i.pedacos = i.pedacos?.map(m); i.bolas = i.bolas?.map(([x, y]) => [X(x, y), Y(y)]); } }
  }
  if (juncao(F) === 'miter') for (const i of itens) if (!i.ponto && fura(i, itens)) i.junta = 'round';
  return { itens, F };
}
// quina viva de uma linha de dentro que atravessa o contorno do corpo (a ponta que sobrava no diamante), ou que sai da área do ícone
function fura(i, itens) {
  const S = i.s.segs, n = S.length;
  for (let k = 0; k < n; k++) {
    const a = S[k], b = k + 1 < n ? S[k + 1] : i.s.fechado ? S[0] : null; if (!b) continue;
    const p = ponto(a, 0.98), q = ponto(b, 0.02), x = a.x3, y = a.y3, la = dist(...p, x, y), lb = dist(x, y, ...q); if (la < 1e-5 || lb < 1e-5) continue;
    const ax = (x - p[0]) / la, ay = (y - p[1]) / la, bx = (q[0] - x) / lb, by = (q[1] - y) / lb, m = 1 / Math.max(1e-6, Math.sqrt((1 + ax * bx + ay * by) / 2)); if (m < 1.25) continue; if (m > 4 || (m > 1.6 && itens.some((o) => o !== i && !o.ponto && o.s.segs.some((g, j) => (j < o.s.segs.length - 1 || o.s.fechado) && dist(g.x3, g.y3, x, y) < 0.2)))) return true;   // duas quinas no mesmo ponto brigam entre si
    const vx = ax - bx, vy = ay - by, l = Math.hypot(vx, vy) || 1, X = x + vx / l * m * i.sw / 2, Y = y + vy / l * m * i.sw / 2;
    if (X < -0.05 || Y < -0.05 || X > 24.05 || Y > 24.05) return true;
    if (itens.some((o) => { if (o === i || !o.corpo || !(o.A > (i.A || 0)) || !(i.nivel > (o.nivel || 0))) return false; const P = pontos(o.s, 12); if (o.s.fechado) P.push(P[0]); return (dentroDe([x, y], P) || perto([x, y], P) < 0.6) && !dentroDe([X, Y], P) && perto([X, Y], P) > o.sw / 2 + 0.03; })) return true;
  }
  return false;
}

export function dDe(s) {
  let r = '', x = null, y = null;
  for (const g of s.segs) { if (x === null || dist(x, y, g.x0, g.y0) > 2e-3) r += `M${f(g.x0)} ${f(g.y0)}`; r += g.reta ? `L${f(g.x3)} ${f(g.y3)}` : `C${f(g.x1)} ${f(g.y1)} ${f(g.x2)} ${f(g.y2)} ${f(g.x3)} ${f(g.y3)}`; x = g.x3; y = g.y3; }
  return r + (s.fechado ? 'Z' : '');
}
const dPonto = ([x, y], sw, ponta, k = 0.62) => { const r = sw * k; return ponta === 'round' ? `M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}Z` : `M${f(x - r)} ${f(y - r)}H${f(x + r)}V${f(y + r)}H${f(x - r)}Z`; };
const juncao = (F) => F.encontro && F.encontro !== 'auto' ? F.encontro : 'round';

// ---- Clipper: expandir traço, unir e recortar
const cam = (s) => { const r = []; for (const [x, y] of pontos(s, 16)) { const p = { X: Math.round(x * E), Y: Math.round(y * E) }, u = r[r.length - 1]; if (!u || u.X !== p.X || u.Y !== p.Y) r.push(p); } return r; };
function engrossar(s, sw, F) {
  const C = CL(), o = new C.ClipperOffset(4, 4), P = cam(s); if (s.fechado && P.length > 2 && P[0].X === P[P.length - 1].X && P[0].Y === P[P.length - 1].Y) P.pop();
  const j = { miter: C.JoinType.jtMiter, bevel: C.JoinType.jtSquare, round: C.JoinType.jtRound }[s.junta || juncao(F)];
  // curva feita de retinhas: junção redonda entre elas dá a mesma forma que o traço
  o.AddPath(P, j, s.fechado ? C.EndType.etClosedLine : { round: C.EndType.etOpenRound, butt: C.EndType.etOpenButt, square: C.EndType.etOpenSquare }[F.ponta]);
  const r = []; o.Execute(r, sw * E / 2); return r;
}
function juntar(a, b, tipo) { const C = CL(), c = new C.Clipper(), r = []; c.AddPaths(a, C.PolyType.ptSubject, true); if (b?.length) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(tipo, r, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return r; }
const unir = (a) => juntar(a, null, CL().ClipType.ctUnion);
const tirar = (a, b) => juntar(a, b, CL().ClipType.ctDifference);

// ---- polígono → curvas limpas (Schneider), para o arquivo abrir com poucos pontos no Illustrator
function ajustar(P, i, j, ta, tb, tol, out) {
  const n = j - i; if (n < 1) return; const a = P[i], b = P[j], D = dist(...a, ...b);
  if (n === 1) { out.push(`L${f(b[0])} ${f(b[1])}`); return; }
  let u = [0]; for (let k = i + 1; k <= j; k++) u.push(u[u.length - 1] + dist(...P[k - 1], ...P[k])); const T = u[n]; u = u.map((v) => v / T);
  const reto = P.slice(i, j + 1).every((p) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / (D || 1) < 0.004);
  if (reto && D > 0) { out.push(`L${f(b[0])} ${f(b[1])}`); return; }
  let c1, c2, pior, onde;
  for (let volta = 0; volta < 4; volta++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (let k = 0; k <= n; k++) { const t = u[k], m = 1 - t, b0 = m * m * m, b1 = 3 * m * m * t, b2 = 3 * m * t * t, b3 = t * t * t, p = P[i + k];
      const ax = ta[0] * b1, ay = ta[1] * b1, bx = tb[0] * b2, by = tb[1] * b2, rx = p[0] - a[0] * (b0 + b1) - b[0] * (b2 + b3), ry = p[1] - a[1] * (b0 + b1) - b[1] * (b2 + b3);
      c00 += ax * ax + ay * ay; c01 += ax * bx + ay * by; c11 += bx * bx + by * by; x0 += ax * rx + ay * ry; x1 += bx * rx + by * ry; }
    const det = c00 * c11 - c01 * c01; let l = det ? (x0 * c11 - x1 * c01) / det : 0, r = det ? (c00 * x1 - c01 * x0) / det : 0; if (l < D * 1e-3 || r < D * 1e-3 || l > T * 1.5 || r > T * 1.5) l = r = T / 3;   // alça maior que o próprio trecho: a conta disparou
    c1 = [a[0] + ta[0] * l, a[1] + ta[1] * l]; c2 = [b[0] + tb[0] * r, b[1] + tb[1] * r]; const g = { x0: a[0], y0: a[1], x1: c1[0], y1: c1[1], x2: c2[0], y2: c2[1], x3: b[0], y3: b[1] };
    pior = 0; onde = i + (n >> 1);
    for (let k = 1; k < n; k++) { const q = ponto(g, u[k]), p = P[i + k], d = dist(...q, ...p); if (d > pior) { pior = d; onde = i + k; }
      const t = u[k], m = 1 - t, dx = 3 * (m * m * (c1[0] - a[0]) + 2 * m * t * (c2[0] - c1[0]) + t * t * (b[0] - c2[0])), dy = 3 * (m * m * (c1[1] - a[1]) + 2 * m * t * (c2[1] - c1[1]) + t * t * (b[1] - c2[1])), q2 = dx * dx + dy * dy; if (q2) u[k] = Math.max(0, Math.min(1, t - ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / q2)); }
    if (pior < tol) { out.push(`C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(b[0])} ${f(b[1])}`); return; }
  }
  const A = P[Math.max(i, onde - 1)], B = P[Math.min(j, onde + 1)], l = dist(...A, ...B) || 1, t = [(A[0] - B[0]) / l, (A[1] - B[1]) / l];
  ajustar(P, i, onde, ta, t, tol, out); ajustar(P, onde, j, [-t[0], -t[1]], tb, tol, out);
}
export function curvas(polis, tol = 0.012) {
  let d = '';
  for (const q of polis) {
    let P = q.map((p) => [p.X / E, p.Y / E]).filter((p, i, a) => dist(...p, ...a[(i + 1) % a.length]) > 0.003); if (P.length < 3 || area(P) < 0.01) continue;
    const n = P.length, quina = [];
    for (let i = 0; i < n; i++) { const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], v = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))), l1 = dist(...a, ...b), l2 = dist(...b, ...c);
      if (v > 0.42 || (Math.max(l1, l2) > 0.6 && v > 0.004)) quina.push(i); }   // canto, ou fim de uma reta
    if (!quina.length) quina.push(0, n >> 1); else if (quina.length === 1) quina.push((quina[0] + (n >> 1)) % n);
    quina.sort((a, b) => a - b); const k0 = quina[0]; P = P.slice(k0).concat(P.slice(0, k0), [P[k0]]); const K = quina.map((v) => v - k0).concat(n), out = [];
    const tg = (i, s) => { const a = P[i], b = P[i + s], l = dist(...a, ...b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const suave = (i) => { const A = P[i === 0 || i === n ? n - 1 : i - 1], B = P[i === n || i === 0 ? 1 : i + 1], l = dist(...A, ...B) || 1; return [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; };
    const ang = (i) => { const A = P[i === 0 || i === n ? n - 1 : i - 1], p = P[i], B = P[i === n || i === 0 ? 1 : i + 1]; return Math.abs(Math.atan2((p[0] - A[0]) * (B[1] - p[1]) - (p[1] - A[1]) * (B[0] - p[0]), (p[0] - A[0]) * (B[0] - p[0]) + (p[1] - A[1]) * (B[1] - p[1]))); };
    const liso = (i) => ang(i) < 0.42, longo = (i, s) => dist(...P[i], ...P[i + s]) > 0.6;
    // tangente no começo/fim de cada pedaço: se do outro lado há uma reta, usa a direção dela
    const ini = (i) => { if (!liso(i)) return tg(i, 1); const ant = i === 0 ? n : i; return longo(ant, -1) ? tg(ant, -1).map((v) => -v) : suave(i); };
    const fim = (i) => { if (!liso(i)) return tg(i, -1); const dep = i === n ? 0 : i; return longo(dep, 1) ? tg(dep, 1).map((v) => -v) : suave(i).map((v) => -v); };
    for (let k = 0; k + 1 < K.length; k++) if (K[k + 1] > K[k]) ajustar(P, K[k], K[k + 1], ini(K[k]), fim(K[k + 1]), tol, out);
    d += `M${f(P[0][0])} ${f(P[0][1])}` + out.join('') + 'Z';
  }
  return d;
}

const poligono = (d) => lerD(d).map((s) => { const P = cam(s); P.pop(); return CL().Clipper.Orientation(P) ? P : P.reverse(); });
const comFuros = (d) => lerD(d).map((s) => { const P = cam(s); P.pop(); return P; });   // mantém o sentido de cada contorno, para os detalhes de dentro não serem tapados
const corpoDe = (i) => { const P = cam({ ...i.s, fechado: true }); return CL().Clipper.Orientation(P) ? P : P.reverse(); };

// desenhos em que os corpos ficam melhor fundidos do que separados: rosto do cachorro, câmera de vídeo, cérebro
const UNIDOS = ['M11.25 16.25h1.5', 'm16 13 5.223', 'M12 5A3 3 0 1 0 6.003'];

// ---- resultado final em camadas: [{ d, tipo: 'preenche'|'traco', cor: 1|2, sw, ponta, junta, solido }]
const cache = new Map();
export function camadas(forma, fam, contorno = false) {
  const k = forma.join('|') + JSON.stringify(fam) + contorno; if (cache.has(k)) return cache.get(k); if (cache.size > 4000) cache.clear();
  const { itens, F } = compor(forma, fam), out = [], solto = (i) => (i.pedacos || (i.bolas ? [] : [i.aberto || i.s])).map((s) => i.junta ? { ...s, junta: i.junta } : s);
  const doPonto = (i) => dPonto(i.ponto, i.sw, F.ponta, 0.62 * F.ponto / 100), dBolas = (i) => (i.bolas || []).map((p) => dPonto(p, i.sw, 'round', 0.5)).join('');
  // tudo o que é tinta, já virado em área (serve de base para volume, halo e contorno)
  const areas = (folga = 0) => itens.flatMap((i) => i.ponto ? (folga ? engrossar({ fechado: false, segs: [reta(...i.ponto, i.ponto[0] + 0.01, i.ponto[1])] }, i.sw * 1.24 + folga, { ...F, ponta: 'round' }) : poligono(doPonto(i))) : [...solto(i).flatMap((s) => engrossar(s, i.sw + folga, folga ? { ...F, ponta: 'round', raio: 2, canto: 'curvo' } : F)), ...poligono(dBolas(i))]);
  if (F.estilo === 'cheio') {
    let tudo = []; const base = itens.filter((x) => x.corpo && x.nivel === 0);
    // linha que atravessa o corpo (alça da maleta, fita do presente): vazada por dentro, cheia por fora
    const cruza = new Set(itens.filter((x) => !x.ponto && x.nivel < 2 && !x.s.fechado && base.some((b) => b !== x && b.A > (x.corpo ? x.A * 1.3 : 0)) && x.P.filter((p) => base.some((b) => b !== x && dentroDe(p, b.P))).length > x.P.length * 0.35));
    // corpos que se cruzam (rodas do caminhão, folha da impressora): o menor fica na frente, com um respiro em volta
    const juntos = UNIDOS.some((d) => forma.some((x) => x.startsWith(d))), areaP = (P) => P.reduce((a, p) => a + CL().Clipper.Area(p), 0) / E / E;
    let inteiro = [];   // a silhueta sem os respiros: linha só aparece cheia fora dela
    for (const i of base.filter((x) => !cruza.has(x)).sort((a, b) => b.A - a.A)) {
      const s = i.junta ? { ...i.s, junta: i.junta } : i.s, C = [corpoDe(i)], meu = unir([...C, ...engrossar(s, F.esp, F)]);
      const x = tudo.length ? areaP(juntar(tudo, C, CL().ClipType.ctIntersection)) : 0;
      if (!juntos && x > Math.max(0.8, areaP(C) * 0.06)) tudo = tirar(tudo, unir([...C, ...engrossar({ ...i.s, fechado: true }, F.esp + 1.7, F)]));
      tudo = unir([...tudo, ...meu]); inteiro = unir([...inteiro, ...meu]);
    }
    tudo = tudo.length ? unir(tudo) : []; const tem = tudo.length > 0, vaza = Math.max(1.15, F.esp * 0.85);
    const buraco = [], volta = [], fora = [];
    for (const i of itens) {
      if (i.ponto) { (i.nivel && tem ? (i.nivel % 2 ? buraco : volta) : fora).push(...poligono(doPonto(i))); continue; }
      if (i.corpo && i.nivel === 0 && !cruza.has(i)) continue;
      if (cruza.has(i)) { fora.push(...tirar(engrossar(i.junta ? { ...i.s, junta: i.junta } : i.s, i.sw, F), inteiro)); buraco.push(...engrossar(i.junta ? { ...i.s, junta: i.junta } : i.s, vaza, F)); continue; }
      const g = engrossar(i.junta ? { ...i.s, junta: i.junta } : i.s, i.nivel ? vaza : i.sw, F);
      if (i.nivel && tem) { (i.nivel % 2 ? buraco : volta).push(...g); if (i.corpo && i.nivel % 2) buraco.push(corpoDe(i)); } else fora.push(...g);
    }
    if (buraco.length) tudo = tirar(tudo, unir(buraco)); if (volta.length || fora.length) tudo = unir(tudo.concat(volta, fora));
    out.push({ d: curvas(tudo), tipo: 'preenche', cor: 1 });
  } else {
    if (F.estilo === 'duotom') {
      const c = itens.filter((x) => x.corpo && x.nivel === 0), z = F.desloca;
      if (c.length) { const d = F.trama === 'chapado' ? (contorno && c.length > 1 ? curvas(unir(c.map((i) => corpoDe({ ...i, s: mover(i.s, z, z) })))) : c.map((i) => dDe(mover(horario({ ...i.s, fechado: true }), z, z))).join('')) : tramar(c.map((i) => corpoDe({ ...i, s: mover(i.s, z, z) })), F.trama); if (d) out.push({ d, tipo: 'preenche', cor: 2 }); }
    }
    if (F.dupla > 0) {   // duas linhas paralelas no lugar de uma
      const fora = [], miolo = [], w = Math.max(0.5, F.esp * 0.36); for (const i of itens) { if (i.ponto) { fora.push(...poligono(doPonto(i))); continue; } const G = Math.max(i.sw * 1.15, 2 * w + F.dupla); fora.push(...solto(i).flatMap((s) => engrossar(s, G, F)), ...poligono(dBolas(i))); miolo.push(...solto(i).flatMap((s) => engrossar(s, G - 2 * w, F.ponta === 'butt' ? { ...F, ponta: 'butt' } : F))); }
      out.push({ d: curvas(tirar(unir(fora), unir(miolo))), tipo: 'preenche', cor: 1 });
    } else if (contorno) out.push({ d: curvas(unir(areas())), tipo: 'preenche', cor: 1 });
    else {
      const g = new Map(); for (const i of itens) if (!i.ponto) { const w = f(i.sw) + ' ' + (i.junta || juncao(F)); g.set(w, (g.get(w) || '') + solto(i).map(dDe).join('')); }
      for (const [w, d] of g) if (d) out.push({ d, tipo: 'traco', cor: 1, sw: +w.split(' ')[0], ponta: F.ponta, junta: w.split(' ')[1] });
      const p = itens.map((i) => i.ponto ? doPonto(i) : dBolas(i)).join(''); if (p) out.push({ d: p, tipo: 'preenche', cor: 1 });
    }
  }
  // o que vai atrás do desenho: contorno de adesivo ou volume
  const tinta = () => F.estilo === 'cheio' ? poligono(out[0].d) : unir([...areas(), ...(F.estilo === 'duotom' && !F.desloca ? itens.filter((x) => x.corpo && !x.nivel).map(corpoDe) : [])]);
  if (F.volume > 0 && !F.dupla) { const a = F.giroVol * Math.PI / 180, l = F.volume; out.unshift({ d: curvas(arrastar(tinta(), Math.cos(a) * l, Math.sin(a) * l), 0.02), tipo: 'preenche', cor: 3 }); }
  if (F.halo > 0) out.unshift({ d: curvas(unir([...areas(F.halo * 2), ...itens.filter((x) => x.corpo && !x.nivel).map(corpoDe)]), 0.02), tipo: 'preenche', cor: 2 });
  // sombra solta: o próprio desenho, deslocado, atrás de tudo
  if (F.sombraX || F.sombraY) { const T = F.estilo === 'cheio' ? comFuros(out.find((c) => c.cor === 1).d) : unir([...areas(), ...(F.estilo === 'duotom' ? itens.filter((x) => x.corpo && !x.nivel).map(corpoDe) : [])]), X = Math.round(F.sombraX * E), Y = Math.round(F.sombraY * E); out.unshift({ d: curvas(T.map((p) => p.map((q) => ({ X: q.X + X, Y: q.Y + Y })))), tipo: 'preenche', cor: 4 }); }
  cache.set(k, out); return out;
}
// todos os corpos no mesmo sentido: onde dois se cruzam a cor soma, em vez de um vazar o outro
const horario = (s) => { let a = 0; const P = pontos(s, 6); for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a >= 0 ? s : { ...s, segs: s.segs.slice().reverse().map((g) => ({ ...g, x0: g.x3, y0: g.y3, x1: g.x2, y1: g.y2, x2: g.x1, y2: g.y1, x3: g.x0, y3: g.y0 })) }; };
const mover = (s, x, y) => x || y ? { ...s, segs: s.segs.map((g) => ({ ...g, x0: g.x0 + x, x1: g.x1 + x, x2: g.x2 + x, x3: g.x3 + x, y0: g.y0 + y, y1: g.y1 + y, y2: g.y2 + y, y3: g.y3 + y })) } : s;
// a forma arrastada numa direção (bloco): a união de tudo por onde ela passou
function arrastar(polis, vx, vy) {
  const C = CL(), X = Math.round(vx * E), Y = Math.round(vy * E), P = C.Clipper.CleanPolygons(polis, 12).filter((p) => p.length > 2), out = [];
  for (const p of P) { out.push(p, p.map((q) => ({ X: q.X + X, Y: q.Y + Y }))); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], q = [a, b, { X: b.X + X, Y: b.Y + Y }, { X: a.X + X, Y: a.Y + Y }]; out.push(C.Clipper.Orientation(q) ? q : q.reverse()); } }
  // os vazados do desenho continuam vazados onde o arrasto não cobre
  const furos = P.filter((p) => !C.Clipper.Orientation(p)); const r = unir(out.filter((p) => C.Clipper.Orientation(p))); if (!furos.length) return r;
  const livres = furos.map((p) => { const a = p.slice().reverse(), b = a.map((q) => ({ X: q.X + X, Y: q.Y + Y })); return juntar([a], [b], C.ClipType.ctIntersection); }).flat(); return livres.length ? tirar(r, livres) : r;
}
// preenchimento em linhas ou pontos, recortado na forma
function tramar(polis, tipo) {
  if (tipo === 'pontos') { const P = polis.map((p) => p.concat([p[0]]).map((q) => [q.X / E, q.Y / E])); let d = ''; for (let j = 0; j < 26; j++) for (let i = 0; i < 18; i++) { const c = [i * 1.6 + (j % 2) * 0.8 - 1, j * 0.92]; if (P.some((q) => dentroDe(c, q) && perto(c, q) > 0.3)) d += dPonto(c, 0.72, 'round', 0.5); } return d; }
  const l = [], a = tipo === 'linhas' ? 1 : 0; for (let k = -26; k < 52; k += 1.45) { const q = a ? [[k, -1], [k + 0.62, -1], [k + 0.62 - 26, 25], [k - 26, 25]] : [[-1, k], [25, k], [25, k + 0.6], [-1, k + 0.6]], p = q.map(([x, y]) => ({ X: Math.round(x * E), Y: Math.round(y * E) })); l.push(CL().Clipper.Orientation(p) ? p : p.reverse()); }
  return juntar(unir(polis), l, CL().ClipType.ctIntersection).filter((p) => area(p.map((q) => [q.X / E, q.Y / E])) > 0.02).map((p) => 'M' + p.map((q) => `${f(q.X / E)} ${f(q.Y / E)}`).join('L') + 'Z').join('');
}
// linhas soltas em ordem, para o filme em que o ícone se desenha
const mLinhas = new Map();
export const linhas = (forma, fam) => {
  const k = forma.join('|') + JSON.stringify(fam); if (mLinhas.has(k)) return mLinhas.get(k); if (mLinhas.size > 3000) mLinhas.clear();
  const { itens, F } = compor(forma, { ...fam, estilo: 'linha', corte: 'inteiro' }), c = (P) => { const q = caixa(P); return [q.x + q.w / 2, q.y + q.h / 2]; };
  const r = itens.map((i) => { if (i.ponto) return { ponto: true, d: dPonto(i.ponto, i.sw, F.ponta, 0.62 * F.ponto / 100), sw: i.sw, c: i.ponto, s: null, P: [i.ponto] }; const s = i.aberto || i.s, P = pontos(s, 12, 4); return { d: dDe(s), L: comprimento(s), sw: i.sw, ponta: F.ponta, junta: i.junta || juncao(F), c: c(P), s, P, fechado: s.fechado }; }); mLinhas.set(k, r); return r;
};
// n pontos igualmente espaçados numa linha (para uma virar a outra)
export function amostrar(l, n) {
  if (l.ponto) return Array.from({ length: n }, () => l.c); const P = l.P, ac = [0]; for (let i = 1; i < P.length; i++) ac.push(ac[i - 1] + dist(...P[i - 1], ...P[i])); const T = ac[ac.length - 1] || 1, r = []; let j = 1;
  for (let i = 0; i < n; i++) { const a = T * i / (n - 1); while (j < P.length - 1 && ac[j] < a) j++; const u = (a - ac[j - 1]) / ((ac[j] - ac[j - 1]) || 1); r.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * u, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * u]); } return r;
}

// ---- caixa atrás do ícone (em unidades da grade de 24; o ícone encolhe para caber)
export const CAIXAS = { sem: 'Sem', suave: 'Suave', quadrado: 'Reta', circulo: 'Círculo', app: 'App', hexagono: 'Hexágono', escudo: 'Escudo', arco: 'Arco', losango: 'Losango', gota: 'Gota', flor: 'Flor', selo: 'Selo' };
export const ENCAIXE = { circulo: 0.58, hexagono: 0.54, escudo: 0.52, arco: 0.54, losango: 0.44, gota: 0.52, flor: 0.5, selo: 0.54 };
// caixas em que dá para mudar o raio do canto, com o raio de fábrica; o raio pedido vem junto do nome: 'suave@3'
export const RAIO_CAIXA = { suave: 5.5, quadrado: 0, hexagono: 2.6, losango: 3.4 };
export function caixaD(nome) {
  const [tipo, pedido] = nome.split('@'), rc = pedido == null ? RAIO_CAIXA[tipo] : +pedido;
  const poli = (P) => 'M' + P.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
  // polígono de cantos arredondados
  const macio = (P, r) => { const n = P.length; let d = ''; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], l1 = dist(...a, ...b), l2 = dist(...b, ...c), p = [b[0] + (a[0] - b[0]) * r / l1, b[1] + (a[1] - b[1]) * r / l1], q = [b[0] + (c[0] - b[0]) * r / l2, b[1] + (c[1] - b[1]) * r / l2]; d += `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}C${f((p[0] + 2 * b[0]) / 3)} ${f((p[1] + 2 * b[1]) / 3)} ${f((q[0] + 2 * b[0]) / 3)} ${f((q[1] + 2 * b[1]) / 3)} ${f(q[0])} ${f(q[1])}`; } return d + 'Z'; };
  const onda = (n, a) => { const N = n * 2, P = Array.from({ length: N }, (_, i) => { const t = i * Math.PI / n - Math.PI / 2, r = i % 2 ? 12 - a : 12; return [12 + r * Math.cos(t), 12 + r * Math.sin(t)]; }); let d = ''; for (let i = 0; i < N; i++) { const t = i * Math.PI / n - Math.PI / 2, u = t + Math.PI / n, k = 4 / 3 * Math.tan(Math.PI / n / 4) * 12 * 1.35, p = P[i], q = P[(i + 1) % N]; d += `${i ? '' : `M${f(p[0])} ${f(p[1])}`}C${f(p[0] - Math.sin(t) * k)} ${f(p[1] + Math.cos(t) * k)} ${f(q[0] + Math.sin(u) * k)} ${f(q[1] - Math.cos(u) * k)} ${f(q[0])} ${f(q[1])}`; } return d + 'Z'; };
  switch (tipo) {
    case 'circulo': return 'M0 12A12 12 0 0 1 24 12A12 12 0 0 1 0 12Z';
    case 'app': return 'M12 0C21.4 0 24 2.6 24 12C24 21.4 21.4 24 12 24C2.6 24 0 21.4 0 12C0 2.6 2.6 0 12 0Z';
    case 'hexagono': { const e = 0.6 * Math.min(1, rc / 2.6); return macio([[12, -e], [23, 5.7], [23, 18.3], [12, 24 + e], [1, 18.3], [1, 5.7]], Math.min(rc, 6)); }
    case 'losango': { const e = Math.min(1, rc / 3.4); return macio([[12, -e], [24 + e, 12], [12, 24 + e], [-e, 12]], Math.min(rc, 8)); }
    case 'escudo': return 'M12 0C15 2 18.4 3 22 3.2V12C22 18 18 22 12 24C6 22 2 18 2 12V3.2C5.6 3 9 2 12 0Z';
    case 'arco': return 'M2 24V10A10 10 0 0 1 22 10V24Z';
    case 'gota': return 'M12 0A12 12 0 0 1 24 12V21A3 3 0 0 1 21 24H12A12 12 0 0 1 12 0Z';
    case 'flor': return onda(6, 2.6);
    case 'selo': return onda(14, 1.15);
    default: { const r = Math.min(12, rc); if (r < 0.01) return 'M0 0H24V24H0Z'; return `M${r} 0H${24 - r}A${r} ${r} 0 0 1 24 ${r}V${24 - r}A${r} ${r} 0 0 1 ${24 - r} 24H${r}A${r} ${r} 0 0 1 0 ${24 - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`; }
  }
}
// caixa com o desenho recortado (transparente de verdade) e sombra longa que morre na borda
const noLugar = (P, k) => P.map((p) => p.map((q) => ({ X: Math.round((q.X / E * k + 12 - 12 * k) * E), Y: Math.round((q.Y / E * k + 12 - 12 * k) * E) })));
const mCaixa = new Map(); const lembra = (k, fn) => { if (!mCaixa.has(k)) { if (mCaixa.size > 1500) mCaixa.clear(); mCaixa.set(k, fn()); } return mCaixa.get(k); };
const soTinta = (forma, fam, furos) => camadas(forma, { ...fam, volume: 0, halo: 0, sombraX: 0, sombraY: 0, estilo: fam.estilo === 'duotom' ? 'linha' : fam.estilo }, true).flatMap((c) => furos ? comFuros(c.d) : poligono(c.d));
export const anel = (tipo, w) => lembra('a' + tipo + w, () => curvas(tirar(poligono(caixaD(tipo)), noLugar(poligono(caixaD(tipo)), 1 - w / 12))));
export const recorte = (tipo, forma, fam, k) => lembra('r' + tipo + k + forma.join('|') + JSON.stringify(fam), () => curvas(tirar(poligono(caixaD(tipo)), noLugar(soTinta(forma, fam, true), k))));
export const longa = (tipo, forma, fam, k) => lembra('l' + tipo + k + forma.join('|') + JSON.stringify(fam), () => curvas(juntar(arrastar(noLugar(soTinta(forma, fam), k), 24, 24), poligono(caixaD(tipo)), CL().ClipType.ctIntersection), 0.02));

// ---------------------------------------------------------------- leitura do logo
export function lerLogo(texto) {
  const { largura, altura, formas } = lerSVG(texto); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q of formas) for (const s of q.subs) for (const [x, y] of pontos(s)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const lado = Math.min(x1 - x0, y1 - y0) || 1, maior = Math.max(x1 - x0, y1 - y0), K = Math.min(420 / lado, 1400 / maior), W = Math.ceil((x1 - x0) * K) + 4, H = Math.ceil((y1 - y0) * K) + 4;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(K, 0, 0, K, 2 - x0 * K, 2 - y0 * K);
  // fundo do arquivo (retângulo do tamanho de tudo) não conta como desenho
  const uteis = formas.filter((q) => { const P = q.subs.flatMap((s) => pontos(s, 4)), b = P.reduce((a, [x, y]) => [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)], [1e9, 1e9, -1e9, -1e9]); return !(formas.length > 1 && q.subs.length === 1 && q.subs[0].segs.every((s) => s.reta) && (b[2] - b[0]) * (b[3] - b[1]) > 0.98 * (x1 - x0) * (y1 - y0) && q.subs[0].segs.length <= 5); });
  for (const q of uteis) { const p = new Path2D(q.subs.map((s) => dDe({ ...s, fechado: true })).join('')); g.fill(p, q.regra); }
  const px = g.getImageData(0, 0, W, H).data, D = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) D[i] = px[i * 4 + 3] > 127 ? 1e6 : 0;
  const R2 = Math.SQRT2;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (D[i]) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - W] + 1, D[i - W - 1] + R2, D[i - W + 1] + R2); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; if (D[i]) D[i] = Math.min(D[i], D[i + 1] + 1, D[i + W] + 1, D[i + W + 1] + R2, D[i + W - 1] + R2); }
  const eixo = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = D[i]; if (v > 1.5 && v >= D[i - 1] && v >= D[i + 1] && v >= D[i - W] && v >= D[i + W] && v >= D[i - W - 1] && v >= D[i + W + 1] && v >= D[i - W + 1] && v >= D[i + W - 1]) eixo.push(v * 2 - 1); }
  eixo.sort((a, b) => a - b); const q = (p) => (eixo[Math.floor((eixo.length - 1) * p)] || 1) / K / lado, meio = q(0.5), fino = q(0.2), grosso = q(0.8);
  let vivos = 0, redondos = 0, curva = 0, total = 0; const raios = [];
  for (const fo of uteis) for (const s of fo.subs) {
    const S = s.segs.filter((v) => compSeg(v) > lado * 1e-3), n = S.length; let giro = 0, L = 0; const fechar = () => { if (giro > 0.8) { const r = L / giro; if (r < lado * 0.09) { redondos++; raios.push(r / lado); } } giro = 0; L = 0; };
    const tg = (v, t) => { const a = ponto(v, Math.max(0, t - 0.02)), b = ponto(v, Math.min(1, t + 0.02)); return Math.atan2(b[1] - a[1], b[0] - a[0]); }, dif = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    for (let i = 0; i < n; i++) { const v = S[i], l = compSeg(v); total += l;
      let gi = 0; if (!v.reta) for (let k = 0; k < 6; k++) gi += dif(tg(v, k / 6), tg(v, (k + 1) / 6)); if (gi > 0.12) { curva += l; giro += gi; L += l; } else fechar();
      if (n > 1 && dif(tg(v, 1), tg(S[(i + 1) % n], 0)) > 0.5) { fechar(); vivos++; } }
    fechar();
  }
  const cores = [...new Set(uteis.map((v) => { const m = v.cor.match(/\d+(\.\d+)?/g); return m ? '#' + m.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('') : null; }).filter(Boolean))].slice(0, 6);
  const curvo = curva / (total || 1), raioM = raios.length ? raios.sort((a, b) => a - b)[raios.length >> 1] : 0, contraste = grosso > 0 ? 1 - fino / grosso : 0;
  const macio = redondos > vivos || (vivos === 0 && curvo > 0.5);
  const fam = { ...PADRAO, esp: Math.max(1, Math.min(2.75, Math.round(meio * 21 * 4) / 4)), raio: macio ? Math.max(1.5, Math.min(4, Math.round((raioM * 24 || 2.5) * 2) / 2)) : redondos ? 1 : 0, ponta: macio ? 'round' : 'butt', encontro: macio || redondos ? 'auto' : 'miter', detalhe: contraste > 0.3 ? Math.round((1 - Math.min(0.45, contraste * 0.6)) * 20) / 20 : 1 };
  const pct = (v) => Math.round(v * 100) + '%';
  return { fam, cores, leitura: [
    ['Traço', meio < 0.05 ? 'Fino' : meio < 0.13 ? 'Médio' : 'Grosso', `${pct(meio)} do lado do logo`],
    ['Cantos', macio ? 'Redondos' : vivos ? 'Vivos' : 'Sem cantos', `${vivos} vivos, ${redondos} redondos`],
    ['Forma', curvo > 0.65 ? 'Curva' : curvo < 0.2 ? 'Reta' : 'Mista', `${pct(curvo)} do contorno é curva`],
    ['Contraste', contraste > 0.3 ? 'Grosso e fino' : 'Uniforme', contraste > 0.3 ? 'detalhes mais finos' : 'mesma espessura'],
  ] };
}

// famílias em quatro grupos, sempre derivadas do logo (ou do padrão)
export const GRUPOS = { linha: 'Linha', cor: 'Duas cores', cheio: 'Cheio e volume', caixa: 'Em caixa' };
export function familias(b) {
  const L = (v) => Math.max(0.75, Math.min(3, Math.round(v * 4) / 4)), fina = L(Math.min(b.esp, 1.75));
  return [
    ['fiel', 'linha', 'Fiel ao logo', b], ['leve', 'linha', 'Leve', { ...b, esp: L(Math.min(b.esp * 0.6, 1.25)) }], ['firme', 'linha', 'Firme', { ...b, esp: L(Math.max(b.esp * 1.3, 2.25)) }],
    ['macia', 'linha', 'Macia', { ...b, raio: 4, ponta: 'round' }], ['reta', 'linha', 'Reta', { ...b, raio: 0, ponta: 'butt', encontro: 'miter' }], ['cortada', 'linha', 'Canto cortado', { ...b, raio: 3, canto: 'cortado', ponta: 'butt' }],
    ['quadra', 'linha', 'Quadradona', { ...b, quadra: 80, raio: Math.max(b.raio, 2.5) }], ['aberta', 'linha', 'Aberta', { ...b, vao: 2.5 }], ['solta', 'linha', 'Linhas soltas', { ...b, junta: 0.9 }],
    ['dupla', 'linha', 'Linha dupla', { ...b, esp: Math.min(b.esp, 2), dupla: 1.1 }], ['tracada', 'linha', 'Tracejada', { ...b, esp: fina, corte: 'tracos' }], ['bolinha', 'linha', 'Bolinhas', { ...b, esp: fina, corte: 'bolinhas' }],
    ['tons', 'cor', 'Dois tons', { ...b, estilo: 'duotom' }], ['fora', 'cor', 'Fora do registro', { ...b, esp: fina, estilo: 'duotom', desloca: 1.6, tamanho: 92 }], ['hachura', 'cor', 'Hachura', { ...b, esp: fina, estilo: 'duotom', trama: 'linhas' }],
    ['listra', 'cor', 'Listras', { ...b, esp: fina, estilo: 'duotom', trama: 'listras' }], ['reticula', 'cor', 'Retícula', { ...b, esp: fina, estilo: 'duotom', trama: 'pontos' }], ['degrade', 'cor', 'Degradê', { ...b, degrade: 'sim' }],
    ['cheia', 'cheio', 'Cheia', { ...b, estilo: 'cheio' }], ['degcheia', 'cheio', 'Cheia em degradê', { ...b, estilo: 'cheio', degrade: 'sim' }], ['bloco', 'cheio', 'Bloco 3D', { ...b, estilo: 'cheio', volume: 3, tamanho: 84 }],
    ['blocolinha', 'cheio', 'Linha com volume', { ...b, esp: fina, volume: 2, tamanho: 90 }], ['adesivo', 'cheio', 'Adesivo', { ...b, estilo: 'cheio', halo: 1.5, tamanho: 86 }], ['blocotom', 'cheio', 'Volume em dois tons', { ...b, esp: fina, estilo: 'duotom', volume: 2.4, tamanho: 86 }],
    ['caixa', 'caixa', 'Em caixa', { ...b, caixa: 'suave' }], ['selo', 'caixa', 'Selo redondo', { ...b, estilo: 'cheio', caixa: 'circulo' }], ['longa', 'caixa', 'Sombra longa', { ...b, estilo: 'cheio', caixa: 'app', sombra: 'longa' }],
    ['app', 'caixa', 'Ícone de app', { ...b, caixa: 'app', degrade: 'caixa' }], ['vazada', 'caixa', 'Recortado', { ...b, estilo: 'cheio', caixa: 'suave', miolo: 'vazado' }], ['hexa', 'caixa', 'Hexágono', { ...b, caixa: 'hexagono' }],
    ['moldura', 'caixa', 'Moldura', { ...b, esp: fina, caixa: 'circulo', miolo: 'moldura' }], ['flor', 'caixa', 'Flor', { ...b, estilo: 'cheio', caixa: 'flor' }], ['degrau', 'caixa', 'Caixa com degrau', { ...b, caixa: 'suave', sombra: 'degrau' }],
  ].map(([id, g, nome, fam]) => ({ id, g, nome, fam: { caixa: 'sem', miolo: 'cheio', sombra: 'sem', ...fam } })).filter((x, i, a) => a.findIndex((y) => Object.keys(x.fam).every((k) => x.fam[k] === y.fam[k]) && Object.keys(y.fam).length === Object.keys(x.fam).length) === i);
}
