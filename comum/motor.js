// Motor de construção de logo (Compasso, Malha e Virada).
// Lê o SVG, encontra a geometria do desenho (círculos, alinhamentos, diagonais, tangentes, âncoras e alças)
// e desenha cada quadro da animação num "pincel" de Canvas ou de SVG, sempre com a mesma lógica.
import { lerSVG } from './svg.js';

// ---------------------------------------------------------------- utilidades
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const faixa = (p, a, b) => suave(clamp((p - a) / (b - a)));
export const linear = (p, a, b) => clamp((p - a) / (b - a));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const L2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function bez(p0, c1, c2, p1, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
}
// divide a cúbica em t (de Casteljau): devolve as duas metades
function dividir(s, t) {
  const a = L2(s.p0, s.c1, t), b = L2(s.c1, s.c2, t), c = L2(s.c2, s.p1, t), d = L2(a, b, t), e = L2(b, c, t), f = L2(d, e, t);
  return [{ p0: s.p0, c1: a, c2: d, p1: f, line: s.line }, { p0: f, c1: e, c2: c, p1: s.p1, line: s.line }];
}
const reta = (a, b) => ({ p0: a, c1: L2(a, b, 1 / 3), c2: L2(a, b, 2 / 3), p1: b, line: true });

// ---------------------------------------------------------------- leitura do SVG
function rgbDe(cor) {
  const m = String(cor || '').match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  const x = String(cor || '').match(/^#([0-9a-f]{6})$/i);
  if (x) { const n = parseInt(x[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  return [0, 0, 0];
}
const hexDe = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const luz = (rgb) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;

// SVG (texto) → geometria { shapes:[{ subs:[{ start, segs:[{c1,c2,p,line}], closed }], rule, knock, cor }], bx, by, bw, bh, cores }
export function lerGeo(texto) {
  const { largura, altura, formas } = lerSVG(texto);
  const cores = formas.map((f) => rgbDe(f.cor));
  const temEscura = cores.some((c) => luz(c) < 0.9);
  const shapes = formas.map((f, i) => ({
    rule: f.regra, cor: hexDe(cores[i]),
    knock: temEscura && luz(cores[i]) > 0.94, // formas brancas sobre o desenho viram "furo" (cor do fundo)
    subs: f.subs.map((s) => ({
      start: [s.segs[0].x0, s.segs[0].y0], closed: s.fechado !== false,
      segs: s.segs.map((g) => ({ c1: [g.x1, g.y1], c2: [g.x2, g.y2], p: [g.x3, g.y3], line: !!g.reta })),
    })),
  }));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const sh of shapes) for (const sp of sh.subs) {
    let prev = sp.start;
    for (const g of sp.segs) { for (let k = 0; k <= 10; k++) { const q = bez(prev, g.c1, g.c2, g.p, k / 10); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } prev = g.p; }
  }
  const unicas = [...new Set(shapes.filter((s) => !s.knock).map((s) => s.cor))];
  const pontos = shapes.reduce((n, s) => n + s.subs.reduce((m, sp) => m + sp.segs.length, 0), 0);
  return { shapes, bx: x0, by: y0, bw: Math.max(1e-6, x1 - x0), bh: Math.max(1e-6, y1 - y0), largura, altura, cores: unicas, pontos };
}

// ---------------------------------------------------------------- geometria
// círculo que melhor passa pelos pontos (estimativa algébrica + refinamento de Gauss-Newton)
function ajustarCirculo(P) {
  const n = P.length; if (n < 3) return null;
  let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of P) { const u = p[0] - mx, v = p[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
  const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-12) return null;
  const A = 0.5 * (suuu + suvv), B = 0.5 * (svvv + svuu);
  const uc = (A * svv - B * suv) / det, vc = (B * suu - A * suv) / det;
  let cx = mx + uc, cy = my + vc, r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
  for (let it = 0; it < 8; it++) {
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0];
    for (const p of P) {
      const dx = p[0] - cx, dy = p[1] - cy, d = Math.hypot(dx, dy) || 1e-9, res = d - r, J = [-dx / d, -dy / d, -1];
      for (let a = 0; a < 3; a++) { g[a] += J[a] * res; for (let b = 0; b < 3; b++) M[a][b] += J[a] * J[b]; }
    }
    const s = resolver3(M, g.map((v) => -v)); if (!s) break;
    cx += s[0]; cy += s[1]; r += s[2];
    if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) < 1e-6) break;
  }
  if (!isFinite(cx + cy + r) || r <= 0) return null;
  let erro = 0; for (const p of P) erro = Math.max(erro, Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - r));
  return { x: cx, y: cy, r, erro };
}
function resolver3(M, b) {
  const A = M.map((l, i) => [...l, b[i]]);
  for (let c = 0; c < 3; c++) {
    let pv = c; for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[pv][c])) pv = r;
    if (Math.abs(A[pv][c]) < 1e-12) return null;
    [A[c], A[pv]] = [A[pv], A[c]];
    for (let r = 0; r < 3; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k]; }
  }
  return [A[0][3] / A[0][0], A[1][3] / A[1][1], A[2][3] / A[2][2]];
}
// reta infinita (ponto + direção) recortada por um retângulo
function recortar(px, py, dx, dy, R) {
  let t0 = -1e9, t1 = 1e9;
  for (const [p, q] of [[-dx, px - R[0]], [dx, R[2] - px], [-dy, py - R[1]], [dy, R[3] - py]]) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  }
  return t0 > t1 ? null : [px + dx * t0, py + dy * t0, px + dx * t1, py + dy * t1];
}

// Monta a cena: transforma o logo para o quadro W×H e calcula todos os elementos de construção.
// op: { escala, rotacao (graus), dx, dy (fração do quadro), area: 'quadro'|'logo', foco, agrupar, caixa }
export function montarCena(geo, W, H, op = {}) {
  const B = op.caixa || geo, esc = op.escala ?? 0.6;
  const s = Math.min(W * esc / B.bw, H * esc / B.bh);
  const bcx = B.bx + B.bw / 2, bcy = B.by + B.bh / 2;
  const ox = W / 2 + (op.dx || 0) * W, oy = H / 2 + (op.dy || 0) * H;
  const ang = (op.rotacao || 0) * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
  const T = (p) => { const u = (p[0] - bcx) * s, v = (p[1] - bcy) * s; return [ox + u * ca - v * sa, oy + u * sa + v * ca]; };
  const segs = [], anchors = [];
  const shapes = geo.shapes.map((sh) => ({
    rule: sh.rule, knock: sh.knock, cor: sh.cor,
    subs: sh.subs.map((sp) => {
      const o = { start: T(sp.start), closed: sp.closed, i0: segs.length, n: sp.segs.length };
      let prev = o.start;
      const nos = [{ x: prev[0], y: prev[1], hin: null, hout: null, segIn: -1, segOut: -1 }];
      for (const g of sp.segs) {
        const G = { p0: prev, c1: T(g.c1), c2: T(g.c2), p1: T(g.p), line: g.line }, i = segs.length; segs.push(G);
        const u = nos[nos.length - 1]; u.hout = g.line ? null : G.c1; u.segOut = i;
        nos.push({ x: G.p1[0], y: G.p1[1], hin: g.line ? null : G.c2, hout: null, segIn: i, segOut: -1 });
        prev = G.p1;
      }
      if (sp.closed && nos.length > 1 && Math.hypot(nos[0].x - prev[0], nos[0].y - prev[1]) < 1e-3) { const l = nos.pop(); nos[0].hin = l.hin; nos[0].segIn = l.segIn; }
      anchors.push(...nos);
      return o;
    }),
  }));
  // comprimentos (para traçar o contorno aos poucos)
  let acum = 0;
  for (const G of segs) {
    let L = 0;
    if (G.line) L = dist(G.p0, G.p1);
    else { let p = G.p0; for (let k = 1; k <= 16; k++) { const q = bez(G.p0, G.c1, G.c2, G.p1, k / 16); L += dist(p, q); p = q; } }
    G.len = Math.max(L, 1e-6); G.cum = acum; acum += G.len;
  }
  // caixa do logo já no quadro
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const G of segs) for (let k = 0; k <= 8; k++) { const q = bez(G.p0, G.c1, G.c2, G.p1, k / 8); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  if (!segs.length) { x0 = W / 2; y0 = H / 2; x1 = W / 2 + 1; y1 = H / 2 + 1; }
  const bb = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, size = Math.max(bb.w, bb.h), cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
  const R = op.area === 'logo' ? [bb.x - size * 0.2, bb.y - size * 0.2, bb.x + bb.w + size * 0.2, bb.y + bb.h + size * 0.2] : [0, 0, W, H];

  // círculos: cada curva é amostrada em 17 pontos; só entram as que são arcos de verdade
  const cand = [];
  for (const G of segs) {
    if (G.line || dist(G.p0, G.p1) < size * 0.03) continue;
    const pts = []; for (let i = 0; i <= 16; i++) pts.push(bez(G.p0, G.c1, G.c2, G.p1, i / 16));
    const c = ajustarCirculo(pts);
    if (!c || c.r > size * 1.3 || c.r < size * 0.025 || c.erro > Math.max(0.6, c.r * 0.012)) continue;
    cand.push({ c, pts });
  }
  const tolC = size * 0.03 * (op.agrupar ?? 1), grupos = [];
  for (const k of cand) {
    const q = grupos.find((g) => Math.hypot(g.c.x - k.c.x, g.c.y - k.c.y) < tolC && Math.abs(g.c.r - k.c.r) < tolC);
    if (q) { q.pts.push(...k.pts); q.m.push(k); } else grupos.push({ c: k.c, pts: [...k.pts], m: [k] });
  }
  const circles = grupos.map((q) => {
    let c = q.m.length > 1 ? ajustarCirculo(q.pts) : q.c;
    if (!c || c.erro > Math.max(0.8, c.r * 0.015)) c = q.m.reduce((b, k) => (k.c.erro < b.erro ? k.c : b), q.m[0].c);
    return { x: c.x, y: c.y, r: c.r };
  }).sort((a, b) => b.r - a.r).slice(0, 22);

  // horizontais e verticais: âncoras onde a curva passa deitada ou em pé (extremos do desenho)
  const tol = size * 0.015, hs = [], vs = [];
  const unico = (arr, v) => { if (arr.every((o) => Math.abs(o - v) > tol)) arr.push(v); };
  for (const a of anchors) {
    const dirs = [];
    if (a.hout) dirs.push([a.hout[0] - a.x, a.hout[1] - a.y]);
    if (a.hin) dirs.push([a.x - a.hin[0], a.y - a.hin[1]]);
    for (const k of [a.segOut, a.segIn]) if (k >= 0 && segs[k].line) { const g = segs[k]; dirs.push([g.p1[0] - g.p0[0], g.p1[1] - g.p0[1]]); }
    a.ext = false;
    for (const [dx, dy] of dirs) {
      const L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      if (Math.abs(dy) / L < 0.1) { unico(hs, a.y); a.ext = true; }
      if (Math.abs(dx) / L < 0.1) { unico(vs, a.x); a.ext = true; }
    }
    a.canto = !a.hin && !a.hout;
  }
  const longe = (v, arr) => arr.every((o) => Math.abs(o - v) > tol);
  const H_ = hs.filter((v) => longe(v, [bb.y, bb.y + bb.h, cy])).slice(0, 18).map((y) => [R[0], y, R[2], y]);
  const V_ = vs.filter((v) => longe(v, [bb.x, bb.x + bb.w, cx])).slice(0, 18).map((x) => [x, R[1], x, R[3]]);
  const strong = [[R[0], bb.y, R[2], bb.y], [R[0], bb.y + bb.h, R[2], bb.y + bb.h], [R[0], cy, R[2], cy],
    [bb.x, R[1], bb.x, R[3]], [bb.x + bb.w, R[1], bb.x + bb.w, R[3]], [cx, R[1], cx, R[3]]];
  const diags = [];
  for (const [dx, dy] of [[bb.w, bb.h], [bb.w, -bb.h]]) { const l = recortar(cx, cy, dx, dy, R); if (l) diags.push(l); }
  if (Math.abs(bb.w - bb.h) > size * 0.08) for (const [dx, dy] of [[1, 1], [1, -1]]) { const l = recortar(cx, cy, dx, dy, R); if (l) diags.push(l); }
  // diagonais vindas de trechos retos inclinados do próprio desenho
  for (const G of segs) {
    if (!G.line || diags.length >= 12) continue;
    const dx = G.p1[0] - G.p0[0], dy = G.p1[1] - G.p0[1], L = Math.hypot(dx, dy);
    if (L < size * 0.06 || Math.abs(dx / L) < 0.15 || Math.abs(dy / L) < 0.15) continue;
    const l = recortar(G.p0[0], G.p0[1], dx, dy, R); if (!l) continue;
    const a1 = Math.atan2(dy, dx);
    const jaTem = diags.some((o) => { const a2 = Math.atan2(o[3] - o[1], o[2] - o[0]); let da = Math.abs(a1 - a2) % Math.PI; da = Math.min(da, Math.PI - da); if (da > 0.03) return false; const nx = -Math.sin(a2), ny = Math.cos(a2); return Math.abs((G.p0[0] - o[0]) * nx + (G.p0[1] - o[1]) * ny) < size * 0.01; });
    if (!jaTem) diags.push(l);
  }
  const tans = [];
  for (const a of anchors) {
    const hh = a.hout || a.hin; if (!hh) continue;
    let dx = hh[0] - a.x, dy = hh[1] - a.y; const L = Math.hypot(dx, dy); if (L < size * 0.01) continue;
    dx /= L; dy /= L; const e = size * 0.38;
    tans.push([a.x - dx * e, a.y - dy * e, a.x + dx * e, a.y + dy * e]); if (tans.length >= 48) break;
  }
  // unidade de medida (×): o menor círculo relevante
  const minC = circles.filter((c) => c.r >= size * 0.04).reduce((m, c) => Math.min(m, c.r), Infinity);
  const u = Math.max(isFinite(minC) ? minC : size / 16, size / 40);
  // malha modular
  const gsp = size / 12, gridL = [];
  for (let x = bb.x - Math.ceil((bb.x - R[0]) / gsp) * gsp; x <= R[2]; x += gsp) gridL.push([x, R[1], x, R[3]]);
  for (let y = bb.y - Math.ceil((bb.y - R[1]) / gsp) * gsp; y <= R[3]; y += gsp) gridL.push([R[0], y, R[2], y]);
  // pontos em foco (paradas da câmera no Pen tool): espalhados pelo desenho
  const curvas = anchors.map((a, i) => i).filter((i) => anchors[i].hin || anchors[i].hout);
  const pool = curvas.length ? curvas : anchors.map((a, i) => i), stops = [], foco = clamp(op.foco || 4, 1, 8);
  if (pool.length) {
    let first = pool[0]; for (const i of pool) if (anchors[i].y < anchors[first].y) first = i;
    stops.push(first);
    while (stops.length < Math.min(foco, pool.length)) {
      let best = -1, bd = -1;
      for (const i of pool) { if (stops.includes(i)) continue; const d = Math.min(...stops.map((j) => Math.hypot(anchors[i].x - anchors[j].x, anchors[i].y - anchors[j].y))); if (d > bd) { bd = d; best = i; } }
      if (best < 0 || bd < size * 0.06) break; stops.push(best);
    }
    stops.sort((a, b) => a - b);
  }
  const segStop = new Array(segs.length).fill(-1);
  stops.forEach((ai, k) => { const a = anchors[ai]; for (const si of [a.segIn, a.segOut]) if (si >= 0 && segStop[si] < 0) segStop[si] = k; });
  stops.forEach((ai) => { anchors[ai].foco = true; });
  return { W, H, s, T, shapes, segs, anchors, total: acum, bb, size, cx, cy, circles, H_, V_, strong, diags, tans, u, gridL, stops, segStop, R };
}

// ---------------------------------------------------------------- pincéis (Canvas e SVG)
// formato do marcador: true/'c' círculo · 'x' cruz · 'l' losango · senão quadrado
const formaNo = (f) => (f === true ? 'c' : f || 'q');
// linhas paralelas que cobrem a caixa bb, com ângulo em graus e espaçamento sp
function linhasHachura(bb, sp, ang) {
  const a = ang * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), nx = -dy, ny = dx;
  const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2, R = Math.hypot(bb.w, bb.h) / 2 + sp, out = [];
  for (let d = -R; d <= R; d += sp) out.push([cx + nx * d - dx * R, cy + ny * d - dy * R, cx + nx * d + dx * R, cy + ny * d + dy * R]);
  return out;
}
const TXT = '"JetBrains Mono", ui-monospace, Menlo, monospace';
export class TelaGfx {
  constructor(ctx, W, H, k) { this.c = ctx; this.W = W; this.H = H; this.k = k; this.z = 1; }
  begin(bg) { const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setLineDash([]); c.fillStyle = bg; c.fillRect(0, 0, c.canvas.width, c.canvas.height); this.cam(this.W / 2, this.H / 2, 1); }
  cam(cx, cy, z) { this.z = z; const k = this.k; this.c.setTransform(k * z, 0, 0, k * z, k * (this.W / 2 - cx * z), k * (this.H / 2 - cy * z)); }
  blend(m) { this.c.globalCompositeOperation = m || 'source-over'; }
  _traco(col, a, w, dash) { const c = this.c; c.globalAlpha = Math.min(1, a); c.strokeStyle = col; c.lineWidth = w / this.z; c.setLineDash(dash ? dash.map((d) => d / this.z) : []); }
  line(l, col, a, w, dash) { if (a <= 0.003) return; const c = this.c; this._traco(col, a, w, dash); c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); c.setLineDash([]); }
  arc(x, y, r, col, a, w, a0, sw, dash) { if (a <= 0.003 || sw <= 0) return; const c = this.c; this._traco(col, a, w, dash); c.beginPath(); c.arc(x, y, r, a0, a0 + sw); c.stroke(); c.setLineDash([]); }
  disk(x, y, r, col, a) { if (a <= 0.003) return; const c = this.c; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  dots(pts, r, col, a) { if (a <= 0.003) return; const c = this.c; c.globalAlpha = a; c.fillStyle = col; c.beginPath(); for (const p of pts) { c.moveTo(p[0] + r, p[1]); c.arc(p[0], p[1], r, 0, Math.PI * 2); } c.fill(); }
  _p(cmds) { const p = new Path2D(); for (const s of cmds) { p.moveTo(s.start[0], s.start[1]); for (const g of s.segs) p.bezierCurveTo(g[0], g[1], g[2], g[3], g[4], g[5]); if (s.closed) p.closePath(); } return p; }
  fill(cmds, col, a, rule) { if (a <= 0.003) return; const c = this.c; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fill(this._p(cmds), rule || 'nonzero'); }
  stroke(cmds, col, a, w, dash) { if (a <= 0.003) return; const c = this.c; this._traco(col, a, w, dash); c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(this._p(cmds)); c.setLineDash([]); }
  hatch(cmds, rule, col, a, sp, w, bb, ang = 45) {
    if (a <= 0.003) return; const c = this.c; c.save(); c.clip(this._p(cmds), rule || 'nonzero'); this._traco(col, a, w);
    c.beginPath(); for (const l of linhasHachura(bb, sp, ang)) { c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); } c.stroke(); c.restore();
  }
  node(x, y, sz, fillCol, strokeCol, a, w, redondo) {
    if (a <= 0.003) return; const c = this.c, h = sz / this.z / 2; c.globalAlpha = Math.min(1, a); c.fillStyle = fillCol; c.strokeStyle = strokeCol; c.lineWidth = w / this.z; c.setLineDash([]);
    const f = formaNo(redondo);
    if (f === 'c') { c.beginPath(); c.arc(x, y, h, 0, Math.PI * 2); c.fill(); c.stroke(); }
    else if (f === 'x') { c.lineWidth = Math.max(w, 1.2) / this.z; c.beginPath(); c.moveTo(x - h, y - h); c.lineTo(x + h, y + h); c.moveTo(x + h, y - h); c.lineTo(x - h, y + h); c.stroke(); }
    else if (f === 'l') { c.beginPath(); c.moveTo(x, y - h * 1.25); c.lineTo(x + h * 1.25, y); c.lineTo(x, y + h * 1.25); c.lineTo(x - h * 1.25, y); c.closePath(); c.fill(); c.stroke(); }
    else { c.fillRect(x - h, y - h, 2 * h, 2 * h); c.strokeRect(x - h, y - h, 2 * h, 2 * h); }
  }
  rect(x, y, w, h, col, a) { if (a <= 0.003) return; const c = this.c; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(x, y, w, h); }
  frame(x, y, w, h, col, a, lw, dash) { if (a <= 0.003) return; const c = this.c; this._traco(col, a, lw, dash); c.strokeRect(x, y, w, h); c.setLineDash([]); }
  text(x, y, str, col, a, size, align) { if (a <= 0.003) return; const c = this.c; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.font = `500 ${size / this.z}px ${TXT}`; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillText(str, x, y); }
  end() {}
}

export class SvgGfx {
  constructor(W, H) { this.W = W; this.H = H; this.z = 1; this.o = []; this.aberto = false; this.id = 0; this.bl = ''; }
  n(v) { return Math.round(v * 100) / 100; }
  begin(bg) { this.o.push(`<rect width="${this.W}" height="${this.H}" fill="${bg}"/>`); this.cam(this.W / 2, this.H / 2, 1); }
  cam(cx, cy, z) { if (this.aberto) this.o.push('</g>'); this.z = z; this.o.push(`<g transform="matrix(${this.n(z)} 0 0 ${this.n(z)} ${this.n(this.W / 2 - cx * z)} ${this.n(this.H / 2 - cy * z)})">`); this.aberto = true; }
  blend(m) { this.bl = m && m !== 'source-over' ? ` style="mix-blend-mode:${m}"` : ''; }
  _st(col, a, w, dash) { const n = this.n.bind(this); return `stroke="${col}" stroke-opacity="${n(Math.min(1, a))}" stroke-width="${n(w / this.z)}"${dash ? ` stroke-dasharray="${dash.map((d) => n(d / this.z)).join(' ')}"` : ''}${this.bl}`; }
  line(l, col, a, w, dash) { if (a <= 0.003) return; const n = this.n.bind(this); this.o.push(`<line x1="${n(l[0])}" y1="${n(l[1])}" x2="${n(l[2])}" y2="${n(l[3])}" ${this._st(col, a, w, dash)}/>`); }
  arc(x, y, r, col, a, w, a0, sw, dash) {
    if (a <= 0.003 || sw <= 0) return; const n = this.n.bind(this);
    if (sw >= Math.PI * 2 - 1e-3) { this.o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" ${this._st(col, a, w, dash)}/>`); return; }
    const xa = x + r * Math.cos(a0), ya = y + r * Math.sin(a0), xb = x + r * Math.cos(a0 + sw), yb = y + r * Math.sin(a0 + sw);
    this.o.push(`<path d="M${n(xa)} ${n(ya)}A${n(r)} ${n(r)} 0 ${sw > Math.PI ? 1 : 0} 1 ${n(xb)} ${n(yb)}" fill="none" ${this._st(col, a, w, dash)}/>`);
  }
  disk(x, y, r, col, a) { if (a <= 0.003) return; const n = this.n.bind(this); this.o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${col}" fill-opacity="${n(Math.min(1, a))}"${this.bl}/>`); }
  dots(pts, r, col, a) { if (a <= 0.003) return; const n = this.n.bind(this); this.o.push(`<g fill="${col}" fill-opacity="${n(a)}">` + pts.map((p) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${n(r)}"/>`).join('') + '</g>'); }
  d(cmds) { const n = this.n.bind(this); let s = ''; for (const sp of cmds) { s += `M${n(sp.start[0])} ${n(sp.start[1])}`; for (const g of sp.segs) s += `C${n(g[0])} ${n(g[1])} ${n(g[2])} ${n(g[3])} ${n(g[4])} ${n(g[5])}`; if (sp.closed) s += 'Z'; } return s; }
  fill(cmds, col, a, rule) { if (a <= 0.003) return; this.o.push(`<path d="${this.d(cmds)}" fill="${col}" fill-opacity="${this.n(Math.min(1, a))}" fill-rule="${rule || 'nonzero'}"${this.bl}/>`); }
  stroke(cmds, col, a, w, dash) { if (a <= 0.003) return; this.o.push(`<path d="${this.d(cmds)}" fill="none" ${this._st(col, a, w, dash)} stroke-linejoin="round" stroke-linecap="round"/>`); }
  hatch(cmds, rule, col, a, sp, w, bb, ang = 45) {
    if (a <= 0.003) return; const n = this.n.bind(this), id = 'h' + this.id++;
    let L = ''; for (const l of linhasHachura(bb, sp, ang)) L += `M${n(l[0])} ${n(l[1])}L${n(l[2])} ${n(l[3])}`;
    this.o.push(`<clipPath id="${id}"><path d="${this.d(cmds)}" clip-rule="${rule || 'nonzero'}"/></clipPath><path d="${L}" clip-path="url(#${id})" fill="none" ${this._st(col, a, w)}/>`);
  }
  node(x, y, sz, fc, sc, a, w, redondo) {
    if (a <= 0.003) return; const n = this.n.bind(this), h = sz / this.z / 2;
    const f = formaNo(redondo), st = `fill="${fc}" stroke="${sc}" stroke-width="${n(w / this.z)}" opacity="${n(a)}"`, q = h * 1.25;
    this.o.push(f === 'c' ? `<circle cx="${n(x)}" cy="${n(y)}" r="${n(h)}" ${st}/>`
      : f === 'x' ? `<path d="M${n(x - h)} ${n(y - h)}L${n(x + h)} ${n(y + h)}M${n(x + h)} ${n(y - h)}L${n(x - h)} ${n(y + h)}" fill="none" stroke="${sc}" stroke-width="${n(Math.max(w, 1.2) / this.z)}" opacity="${n(a)}"/>`
      : f === 'l' ? `<path d="M${n(x)} ${n(y - q)}L${n(x + q)} ${n(y)}L${n(x)} ${n(y + q)}L${n(x - q)} ${n(y)}Z" ${st}/>`
      : `<rect x="${n(x - h)}" y="${n(y - h)}" width="${n(2 * h)}" height="${n(2 * h)}" ${st}/>`);
  }
  rect(x, y, w, h, col, a) { if (a <= 0.003) return; const n = this.n.bind(this); this.o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${col}" fill-opacity="${n(a)}"/>`); }
  frame(x, y, w, h, col, a, lw, dash) { if (a <= 0.003) return; const n = this.n.bind(this); this.o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="none" ${this._st(col, a, lw, dash)}/>`); }
  text(x, y, str, col, a, size, align) {
    if (a <= 0.003) return; const n = this.n.bind(this), anc = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
    this.o.push(`<text x="${n(x)}" y="${n(y)}" fill="${col}" fill-opacity="${n(a)}" font-family="JetBrains Mono, Menlo, monospace" font-weight="500" font-size="${n(size / this.z)}" text-anchor="${anc}" dominant-baseline="central">${String(str).replace(/[<&]/g, '')}</text>`);
  }
  end() { if (this.aberto) this.o.push('</g>'); this.aberto = false; return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${this.W}" height="${this.H}" viewBox="0 0 ${this.W} ${this.H}">\n${this.o.join('\n')}\n</svg>\n`; }
}

// ---------------------------------------------------------------- estilos de cor
export const PALETAS = {
  papel: { nome: 'Papel', fundo: '#ffffff', logo: '#111110', traco: '#111110', guias: '#111110', forte: '#111110', pontos: '#111110', destaque: '#ff5b2e' },
  noite: { nome: 'Noite', fundo: '#0e0d0d', logo: '#ecebe6', traco: '#ffffff', guias: '#ffffff', forte: '#ffffff', pontos: '#c8f36b', destaque: '#c8f36b', escuro: true },
  limao: { nome: 'Limão', fundo: '#d8f400', logo: '#0f0f0f', traco: '#0f0f0f', guias: '#0f0f0f', forte: '#0f0f0f', pontos: '#0f0f0f', destaque: '#0f0f0f' },
  planta: { nome: 'Planta', fundo: '#0d1b3d', logo: '#ffffff', traco: '#ffffff', guias: '#8fb0ff', forte: '#c4d4ff', pontos: '#4c7bff', destaque: '#4c7bff', escuro: true },
  contorno: { nome: 'Contorno', fundo: '#dfe6d8', logo: '#111111', traco: '#111111', guias: '#111111', forte: '#111111', pontos: '#111111', destaque: '#111111' },
  limpo: { nome: 'Limpo', fundo: '#000000', logo: '#2f5bff', traco: '#ffffff', guias: '#ffffff', forte: '#ffffff', pontos: '#ffffff', destaque: '#2f5bff', escuro: true },
};
export const ehEscura = (hex) => luz(rgbDe(hex)) < 0.45;

// Gera combinações a partir das cores da marca: fundo, logo e linhas com bom contraste
export function gerarEstilos(cores) {
  const cs = [...new Set(cores.map((c) => c.toLowerCase()))].filter(Boolean);
  if (!cs.length) return [];
  const contraste = (a, b) => { const la = luz(rgbDe(a)) + 0.05, lb = luz(rgbDe(b)) + 0.05; return Math.max(la, lb) / Math.min(la, lb); };
  const base = [...cs, '#ffffff', '#0e0d0d'], out = [], vistos = new Set();
  for (const fundo of base) for (const logo of base) {
    if (fundo === logo || contraste(fundo, logo) < 2.2) continue;
    const linha = contraste(fundo, '#ffffff') > contraste(fundo, '#0e0d0d') ? '#ffffff' : '#0e0d0d';
    const ponto = cs.find((c) => c !== fundo && c !== logo && contraste(fundo, c) > 1.8) || logo;
    const chave = fundo + logo; if (vistos.has(chave)) continue; vistos.add(chave);
    const marca = cs.includes(fundo) || cs.includes(logo);
    out.push({ nome: 'Marca ' + (out.length + 1), fundo, logo, traco: logo, guias: linha, forte: linha, pontos: ponto, destaque: ponto, escuro: ehEscura(fundo), peso: (marca ? 2 : 0) + contraste(fundo, logo) / 10 });
  }
  return out.sort((a, b) => b.peso - a.peso).slice(0, 6).map((e, i) => ({ ...e, nome: 'Marca ' + (i + 1) }));
}

// ---------------------------------------------------------------- estilos de animação
// Cada estilo devolve, para o progresso p (0–1), quanto de cada camada aparece.
const es = faixa;
const tre = (p, a, b) => linear(p, a, b);
export const MODOS = {
  padrao: { nome: 'Padrão', base: 8.8, nota: 'O grid se constrói, a hachura passa e o logo aparece preenchido.', marcas: [0.12, 0.38, 0.6, 0.8],
    prog: (p) => ({ dots: es(p, 0, 0.12), grid: es(p, 0.02, 0.2), strong: es(p, 0.05, 0.25), hv: es(p, 0.12, 0.38), diag: es(p, 0.22, 0.42), circ: es(p, 0.25, 0.55), tan: es(p, 0.35, 0.55), cA: 1 - 0.6 * es(p, 0.8, 0.93),
      hatch: es(p, 0.48, 0.58) * (1 - es(p, 0.66, 0.74)), fill: es(p, 0.6, 0.74), ghost: es(p, 0.3, 0.5) * (1 - es(p, 0.6, 0.74)), anchors: es(p, 0.4, 0.5) * (1 - es(p, 0.7, 0.8)) }) },
  linhas: { nome: 'Linhas/Círculos', base: 11.1, nota: 'O contorno do logo é desenhado por cima do grid.', marcas: [0.12, 0.38, 0.62, 0.86],
    prog: (p) => ({ dots: es(p, 0, 0.12), grid: es(p, 0.02, 0.2), strong: es(p, 0.05, 0.25), hv: es(p, 0.12, 0.36), diag: es(p, 0.2, 0.4), circ: es(p, 0.22, 0.5), tan: es(p, 0.3, 0.5), cA: 1 - 0.4 * es(p, 0.88, 0.97),
      outline: suave(tre(p, 0.38, 0.86)), ghost: es(p, 0.3, 0.45) * 0.6 }) },
  caneta: { nome: 'Caneta', base: 9.3, nota: 'A caneta traça o logo âncora por âncora, com as alças, e depois preenche.', marcas: [0.15, 0.44, 0.72, 0.84],
    prog: (p) => ({ dots: es(p, 0, 0.1), grid: es(p, 0, 0.15), strong: es(p, 0, 0.2), hv: es(p, 0.05, 0.25), diag: es(p, 0.1, 0.3), circ: es(p, 0.1, 0.35), tan: 0, cA: 0.75 - 0.35 * es(p, 0.8, 0.95),
      pen: tre(p, 0.15, 0.72), hatch: es(p, 0.7, 0.76) * (1 - es(p, 0.8, 0.86)), fill: es(p, 0.76, 0.86), anchors: 1 - es(p, 0.86, 0.95) }) },
  medidas: { nome: 'Medidas', base: 7.1, nota: 'Logo cheio com os círculos de construção por cima e as proporções (×).', marcas: [0.15, 0.35, 0.65, 0.8], paleta: 'noite',
    prog: (p) => ({ fill: es(p, 0, 0.15), dots: 0, grid: es(p, 0.05, 0.2), strong: es(p, 0.1, 0.3), hv: es(p, 0.15, 0.35), circ: es(p, 0.25, 0.65), diag: es(p, 0.35, 0.55), tan: es(p, 0.45, 0.6), labels: es(p, 0.55, 0.72), cA: 1, porCima: true, blend: 'difference' }) },
  pentool: { nome: 'Ferram. Caneta', base: 8.1, nota: 'A câmera voa até os pontos em foco e as alças puxam as curvas para o lugar.', paleta: 'noite', marcas: null, prog: null },
  limpo: { nome: 'Limpo', base: 8, nota: 'Apresentação final: logo cheio, círculos, barras e medidas.', marcas: [0.18, 0.4, 0.65, 0.8], paleta: 'limpo',
    prog: (p) => ({ fill: es(p, 0, 0.18), dots: 0, grid: es(p, 0.1, 0.25), strong: es(p, 0.15, 0.3), hv: es(p, 0.2, 0.4), circ: es(p, 0.3, 0.65), diag: es(p, 0.4, 0.55), tan: 0, labels: es(p, 0.6, 0.75), bars: es(p, 0.55, 0.75), cA: 1, porCima: true }) },
};
const PT = { w0: 0.04, w1: 0.72, zo: 0.86 };
const ptEtapa = (sc, i) => { const k = sc.stops.length, w = (PT.w1 - PT.w0) / k, a = PT.w0 + i * w; return { a, b: a + w, w }; };
MODOS.pentool.marcasDe = (sc) => { const k = sc.stops.length; if (!k) return [PT.w1, PT.zo]; const m = []; for (let i = 0; i < k; i++) m.push(ptEtapa(sc, i).a); m.push(PT.w1, PT.zo); return m; };
MODOS.pentool.prog = (p, sc, op = {}) => {
  const k = sc.stops.length, Z = op.zoomFoco || 3, W = sc.W, H = sc.H;
  const sp = (i) => { const a = sc.anchors[sc.stops[i]]; return [a.x, a.y]; };
  let cam = [W / 2, H / 2, 1];
  if (k) {
    if (p < PT.w1) {
      let i = 0; for (let j = 0; j < k; j++) if (p >= ptEtapa(sc, j).a) i = j;
      const e = ptEtapa(sc, i), mv = es(p, i ? e.a : 0, e.a + 0.35 * e.w), de = i > 0 ? sp(i - 1) : [W / 2, H / 2], para = sp(i);
      const z0 = i > 0 ? Z : 1;
      cam = [lerp(de[0], para[0], mv), lerp(de[1], para[1], mv), Math.exp(lerp(Math.log(z0), Math.log(Z), mv))];
    } else {
      const z = es(p, PT.w1, PT.zo), ult = sp(k - 1);
      cam = [lerp(ult[0], W / 2, z), lerp(ult[1], H / 2, z), Math.exp(lerp(Math.log(Z), 0, z))];
    }
  }
  const morph = (idx) => { const s = sc.segStop[idx]; if (s >= 0) { const e = ptEtapa(sc, s); return es(p, e.a + 0.35 * e.w, e.b - 0.05 * e.w); } return es(p, 0.7, PT.zo); };
  const handleA = (i) => { const e = ptEtapa(sc, i); return es(p, e.a + 0.3 * e.w, e.a + 0.45 * e.w) * (1 - 0.6 * es(p, e.b, e.b + 0.3 * e.w)) * (1 - es(p, 0.9, 0.97)); };
  return { cam, morph, handleA, dots: 0, grid: 0, strong: 0.6, hv: 0.6, diag: 0, circ: 0, tan: 0, cA: 0.6 * (1 - es(p, 0.86, 0.95)),
    ghost: 1 - es(p, 0.84, 0.92), outlineFull: 1 - es(p, 0.86, 0.93), fill: es(p, 0.84, 0.92), anchors: 1 - es(p, 0.9, 0.98) };
};
// Quadro parado: tudo o que está ligado aparece por inteiro (criar primeiro, animar depois).
// op.logoParado: 'cheio' | 'contorno' | 'nenhum'
MODOS.estatico = { nome: 'Parado', base: 1, oculto: true, nota: '', marcas: [],
  prog: (p, sc, op = {}) => {
    const lg = op.logoParado || 'cheio';
    return { dots: 1, grid: 1, strong: 1, hv: 1, diag: 1, circ: 1, tan: 1, cA: 1, labels: 1, anchors: 1, bars: 0,
      fill: lg === 'cheio' ? 1 : 0, outlineFull: lg === 'contorno' ? 1 : 0, ghost: lg === 'contorno' ? 1 : 0, hatch: 0 };
  } };
export const marcasDoModo = (modo, sc) => (MODOS[modo].marcasDe && sc ? MODOS[modo].marcasDe(sc) : MODOS[modo].marcas || []);

// ---------------------------------------------------------------- desenho de um quadro
export const OPCOES_PADRAO = {
  circles: true, destaques: true, horizontals: true, verticals: true, diagonals: true, tangents: false, grid: false, hatch: true, dots: true, labels: true,
  anchorsAll: false, handles: true, circA: 0.6, shade: 0.2, hatchA: 0.2, lw: 1.4, gw: 0.8, no: 5, noRedondo: false,
  linhas: 'solida', circulos: 'solido', atraso: 1, originais: false, pontos: 'originais',
  estrutura: 'nenhuma', estDiv: 8, estGiro: 0, estArea: 'quadro', estA: 0.35, estAng: 30, protecao: 0, cantos: false, cotas: false, reguas: false, hatchAng: 45, hatchEsp: 1,
  camadas: { hachura: true, guias: true, ancoras: true, alcas: true, contorno: true, preenchimento: true },
};
const TRACOS = { 'traco-ponto': [7, 3, 1.5, 3], tracejada: [5, 4], pontilhada: [1.2, 3.2], solida: null };

// estágio escalonado: cada elemento i de n entra um pouco depois do anterior
const etapa = (P, i, n, k = 1) => { const a = 0.6 * k; return clamp(P * (1 + a) - a * (n > 1 ? i / (n - 1) : 0)); };
let PONTOS = null, PONTOSK = '';
function pontosDoFundo(W, H) { const k = W + 'x' + H; if (PONTOSK !== k) { PONTOSK = k; PONTOS = []; const sp = Math.min(W, H) / 32; for (let y = sp / 2; y < H; y += sp) for (let x = sp / 2; x < W; x += sp) PONTOS.push([x, y]); } return PONTOS; }
const fmtX = (v) => { const r = Math.round(v * 2) / 2; return (r % 1 ? r.toFixed(1) : String(r)) + '×'; };

function cmdsDaForma(sc, sh, morph) {
  const out = [];
  for (const sp of sh.subs) {
    const o = { start: sp.start, segs: [], closed: sp.closed };
    for (let j = 0; j < sp.n; j++) {
      const idx = sp.i0 + j, G = sc.segs[idx]; let c1 = G.c1, c2 = G.c2;
      if (morph && !G.line) {
        const m = morph(idx);
        if (m < 1) { const r0 = L2(G.p0, G.p1, 1 / 3), r1 = L2(G.p0, G.p1, 2 / 3); c1 = L2(r0, G.c1, m); c2 = L2(r1, G.c2, m); }
      }
      o.segs.push([c1[0], c1[1], c2[0], c2[1], G.p1[0], G.p1[1]]);
    }
    out.push(o);
  }
  return out;
}
function cmdsParciais(sc, alvo) {
  const out = []; let atual = -1;
  for (const sh of sc.shapes) for (const sp of sh.subs) {
    if (!sp.n || sc.segs[sp.i0].cum >= alvo) return { out, atual };
    const o = { start: sp.start, segs: [], closed: false }; out.push(o);
    for (let j = 0; j < sp.n; j++) {
      const idx = sp.i0 + j, G = sc.segs[idx];
      if (G.cum + G.len <= alvo) { o.segs.push([G.c1[0], G.c1[1], G.c2[0], G.c2[1], G.p1[0], G.p1[1]]); continue; }
      const [a] = dividir(G, clamp((alvo - G.cum) / G.len));
      o.segs.push([a.c1[0], a.c1[1], a.c2[0], a.c2[1], a.p1[0], a.p1[1]]); atual = idx; return { out, atual };
    }
    o.closed = sp.closed;
  }
  return { out, atual };
}

export function desenharConstrucao(g, sc, pr, cr, o) {
  if (o.camadas && o.camadas.guias === false) return;
  const ca = pr.cA ?? 1, W = sc.W, R = sc.R, lw = o.gw ?? 0.8, k = o.atraso ?? 1;
  const dl = TRACOS[o.linhas] || null, dc = o.circulos === 'tracejado' ? [4, 4] : null;
  const cresce = (l, e) => { const mx = (l[0] + l[2]) / 2, my = (l[1] + l[3]) / 2; return [lerp(mx, l[0], e), lerp(my, l[1], e), lerp(mx, l[2], e), lerp(my, l[3], e)]; };
  if (o.grid && pr.grid > 0) sc.gridL.forEach((l) => g.line(l, cr.guias, 0.12 * ca * pr.grid, 0.6 * lw));
  if (o.circles && pr.circ > 0) {
    const n = sc.circles.length;
    sc.circles.forEach((c, i) => {
      const e = suave(etapa(pr.circ, i, n, k)); if (e <= 0) return;
      if (o.shade > 0) g.disk(c.x, c.y, c.r, cr.guias, o.shade * 0.1 * e * ca);
      g.arc(c.x, c.y, c.r, cr.guias, (o.circA ?? 0.6) * ca, 0.9 * lw, -Math.PI / 2, Math.PI * 2 * e, dc);
    });
  }
  if (o.horizontals && pr.hv > 0) { const n = sc.H_.length; sc.H_.forEach((l, i) => { const e = suave(etapa(pr.hv, i, n, k)); if (e > 0) g.line(cresce(l, e), cr.guias, 0.38 * ca, 0.75 * lw, dl); }); }
  if (o.verticals && pr.hv > 0) { const n = sc.V_.length; sc.V_.forEach((l, i) => { const e = suave(etapa(pr.hv, i, n, k)); if (e > 0) g.line(cresce(l, e), cr.guias, 0.38 * ca, 0.75 * lw, dl); }); }
  if (o.destaques && pr.strong > 0) { const n = sc.strong.length; sc.strong.forEach((l, i) => { const e = suave(etapa(pr.strong, i, n, k)); if (e > 0) g.line(cresce(l, e), cr.forte, 0.8 * ca, 1.1 * lw); }); }
  if (o.diagonals && pr.diag > 0) sc.diags.forEach((l, i) => { const e = suave(etapa(pr.diag, i, sc.diags.length, k)); if (e > 0) g.line(cresce(l, e), cr.guias, 0.38 * ca, 0.75 * lw, [4, 4]); });
  if (o.tangents && pr.tan > 0) sc.tans.forEach((l, i) => { const e = suave(etapa(pr.tan, i, sc.tans.length, k)); if (e > 0) g.line(cresce(l, e), cr.guias, 0.45 * ca, 0.7 * lw); });
  void W; void R;
}

// ---------------------------------------------------------------- estruturas de construção
// Sistemas de grid clássicos por baixo do desenho: modular, isométrico, radial, proporção áurea, terços e linha de base.
export const ESTRUTURAS = { nenhuma: 'Nenhuma', modular: 'Modular', isometrica: 'Isométrica', radial: 'Radial', aurea: 'Proporção áurea', tercos: 'Terços', base: 'Linha de base' };
function geometriaEstrutura(sc, o) {
  const tipo = o.estrutura || 'nenhuma'; if (tipo === 'nenhuma') return null;
  const bb = sc.bb, logo = o.estArea === 'logo';
  const B = logo ? [bb.x, bb.y, bb.x + bb.w, bb.y + bb.h] : [0, 0, sc.W, sc.H];
  const bw = B[2] - B[0], bh = B[3] - B[1], cx = (B[0] + B[2]) / 2, cy = (B[1] + B[3]) / 2;
  const n = Math.round(clamp(o.estDiv ?? 8, 2, 24)), giro = (o.estGiro || 0) * Math.PI / 180;
  const linhas = [], circ = [], curvas = [];
  // reta pelo ponto (px,py) na direção ang (rad), girada em volta do centro e cortada na caixa
  const reta = (px, py, ang) => {
    const c = Math.cos(giro), s = Math.sin(giro), x = cx + (px - cx) * c - (py - cy) * s, y = cy + (px - cx) * s + (py - cy) * c;
    const l = recortar(x, y, Math.cos(ang + giro), Math.sin(ang + giro), B); if (l) linhas.push(l);
  };
  if (tipo === 'modular' || tipo === 'tercos' || tipo === 'base') {
    const lin = tipo === 'tercos' ? 3 : tipo === 'base' ? n * 2 : n, col = tipo === 'tercos' ? 3 : tipo === 'base' ? Math.max(2, Math.round(n / 2)) : n;
    for (let i = 0; i <= lin; i++) reta(cx, B[1] + bh * i / lin, 0);
    for (let i = 0; i <= col; i++) reta(B[0] + bw * i / col, cy, Math.PI / 2);
  }
  if (tipo === 'isometrica') {
    const passo = Math.min(bw, bh) / n, R = Math.hypot(bw, bh), ang = clamp(o.estAng ?? 30, 10, 80) * Math.PI / 180;
    for (const a of [Math.PI / 2, ang, -ang]) { const nx = -Math.sin(a), ny = Math.cos(a); for (let i = -Math.ceil(R / passo); i <= Math.ceil(R / passo); i++) reta(cx + nx * i * passo, cy + ny * i * passo, a); }
  }
  if (tipo === 'radial') {
    const R = (logo ? Math.max(bw, bh) : Math.hypot(bw, bh)) / 2;
    for (let i = 0; i < n; i++) reta(cx, cy, i * Math.PI / n);
    for (let i = 1; i <= n; i++) circ.push([cx, cy, R * i / n]);
  }
  if (tipo === 'aurea') {
    const phi = (1 + Math.sqrt(5)) / 2;
    for (const r of [0, 1 / (phi * phi), 1 / phi, 1]) { reta(B[0] + bw * r, cy, Math.PI / 2); reta(cx, B[1] + bh * r, 0); }
    // espiral áurea (logarítmica), girada junto
    const voltas = Math.min(5, n / 2), Rm = Math.min(bw, bh) * 0.48, pts = [], c = Math.cos(giro), s = Math.sin(giro);
    for (let i = 0; i <= 240; i++) { const t = i / 240 * voltas * Math.PI * 2, r = Rm * Math.pow(phi, (t - voltas * Math.PI * 2) / (Math.PI / 2)), x = r * Math.cos(t), y = r * Math.sin(t); pts.push([cx + x * c - y * s, cy + x * s + y * c]); }
    curvas.push(pts);
    const k = Math.min(n, 6); for (let i = 1; i <= k; i++) circ.push([cx, cy, Math.min(bw, bh) * 0.5 * i / k]);
  }
  return { linhas, circ, curvas, B };
}
function desenharEstrutura(g, sc, pr, cr, o) {
  const geo = geometriaEstrutura(sc, o); if (!geo) return;
  const e = suave(clamp(pr.estr ?? pr.grid ?? pr.hv ?? 1)); if (e <= 0) return;
  const a = (o.estA ?? 0.35) * (pr.cA ?? 1), w = 0.7 * (o.gw ?? 0.8), dash = TRACOS[o.linhas] || null, n = geo.linhas.length;
  geo.linhas.forEach((l, i) => { const t = suave(etapa(e, i, n, 0.8)); if (t <= 0) return; const mx = (l[0] + l[2]) / 2, my = (l[1] + l[3]) / 2; g.line([lerp(mx, l[0], t), lerp(my, l[1], t), lerp(mx, l[2], t), lerp(my, l[3], t)], cr.guias, a, w, dash); });
  geo.circ.forEach(([x, y, r]) => g.arc(x, y, r, cr.guias, a, w, -Math.PI / 2, Math.PI * 2 * e, dash));
  for (const pts of geo.curvas) { const m = Math.max(2, Math.round(pts.length * e)); for (let i = 1; i < m; i++) g.line([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]], cr.forte || cr.guias, Math.min(1, a * 1.8), w * 1.3); }
}

// área de proteção (margem em volta do logo, em unidades ×), marcadores nos cantos e cotas de largura e altura
function desenharMedicao(g, sc, pr, cr, o) {
  const e = suave(clamp(pr.medir ?? pr.hv ?? 1)); if (e <= 0) return;
  const bb = sc.bb, a = (pr.cA ?? 1) * e, w = 0.9 * (o.gw ?? 0.8), cor = cr.destaque || cr.pontos;
  if (o.protecao > 0) {
    const m = o.protecao * sc.u;
    g.frame(bb.x - m, bb.y - m, bb.w + 2 * m, bb.h + 2 * m, cor, 0.85 * a, w, [5, 4]);
    g.frame(bb.x, bb.y, bb.w, bb.h, cr.guias, 0.35 * a, w * 0.8);
    // a margem em cada lado, como um quadradinho de 1 unidade
    for (const [x, y] of [[bb.x - m, bb.y - m], [bb.x + bb.w, bb.y - m], [bb.x - m, bb.y + bb.h], [bb.x + bb.w, bb.y + bb.h]]) { g.rect(x, y, m, m, cor, 0.12 * a); g.frame(x, y, m, m, cor, 0.6 * a, w * 0.8); }
    if (o.labels) g.text(bb.x - m / 2, bb.y - m / 2, fmtX(o.protecao), cr.guias, 0.9 * a, 11);
  }
  if (o.cantos) {
    const m = (o.protecao || 0) * sc.u, t = Math.max(8, sc.size * 0.05);
    for (const [x, y, sx, sy] of [[bb.x - m, bb.y - m, 1, 1], [bb.x + bb.w + m, bb.y - m, -1, 1], [bb.x - m, bb.y + bb.h + m, 1, -1], [bb.x + bb.w + m, bb.y + bb.h + m, -1, -1]]) {
      g.line([x, y, x + sx * t, y], cor, a, w * 1.6); g.line([x, y, x, y + sy * t], cor, a, w * 1.6);
      g.node(x, y, (o.no ?? 5) * 0.9, cr.fundo, cor, a, 1.1, o.noRedondo);
    }
  }
  if (o.cotas) {
    const m = (o.protecao || 0) * sc.u, gap = m + Math.max(14, sc.size * 0.07), tk = Math.max(5, sc.size * 0.02);
    // largura embaixo (ou em cima) e altura à direita (ou à esquerda): fica do lado que cabe no quadro
    const folga = Math.max(60, sc.size * 0.2), emCima = bb.y + bb.h + gap + 24 > sc.H && bb.y - gap - 24 > 0, aEsq = bb.x + bb.w + gap + folga > sc.W && bb.x > sc.W - bb.x - bb.w;
    const yb = emCima ? bb.y - gap : bb.y + bb.h + gap, xr = aEsq ? Math.max(tk + 4, bb.x - gap) : Math.min(sc.W - tk - 4, bb.x + bb.w + gap), L = (x1, y1, x2, y2) => g.line([x1, y1, x2, y2], cr.guias, 0.8 * a, w);
    const yBase = emCima ? bb.y : bb.y + bb.h, xBase = aEsq ? bb.x : bb.x + bb.w, sy = emCima ? -1 : 1, sx = aEsq ? -1 : 1;
    L(bb.x, yBase, bb.x, yb + sy * tk); L(bb.x + bb.w, yBase, bb.x + bb.w, yb + sy * tk); L(bb.x, yb, bb.x + bb.w * e, yb);
    L(xBase, bb.y, xr + sx * tk, bb.y); L(xBase, bb.y + bb.h, xr + sx * tk, bb.y + bb.h); L(xr, bb.y, xr, bb.y + bb.h * e);
    for (const [x, y] of [[bb.x, yb], [bb.x + bb.w, yb], [xr, bb.y], [xr, bb.y + bb.h]]) g.line([x - tk * 0.7, y + tk * 0.7, x + tk * 0.7, y - tk * 0.7], cr.guias, a, w * 1.3);
    const fmt = (v) => fmtX(v / sc.u) + '  ·  ' + Math.round(v / sc.s) + ' px';
    g.text(bb.x + bb.w / 2, yb + sy * 13, fmt(bb.w), cr.guias, 0.9 * a, 11);
    const fora = aEsq ? xr > 110 : xr < sc.W - 110; // o número fica do lado de fora da cota quando cabe
    g.text(xr + (fora ? sx : -sx) * 10, bb.y + bb.h / 2, fmt(bb.h), cr.guias, 0.9 * a, 11, (aEsq === fora) ? 'right' : 'left');
  }
}

// réguas no topo e à esquerda do quadro (ficam presas ao quadro, mas a numeração acompanha a câmera)
function desenharReguas(g, sc, pr, cr, o, cam) {
  const a = clamp(pr.reguas ?? pr.grid ?? pr.hv ?? 1); if (a <= 0) return;
  const W = sc.W, H = sc.H, T = Math.max(16, Math.min(W, H) * 0.028), [cx, cy, z] = cam || [W / 2, H / 2, 1];
  g.cam(W / 2, H / 2, 1);
  g.rect(0, 0, W, T, cr.fundo, 0.92 * a); g.rect(0, 0, T, H, cr.fundo, 0.92 * a);
  g.line([0, T, W, T], cr.guias, 0.5 * a, 0.8); g.line([T, 0, T, H], cr.guias, 0.5 * a, 0.8);
  // passo "redondo" em unidades do logo (px do original), de modo que caiba um número a cada ~70 px
  const pxU = sc.s * z, alvo = 70 / pxU, base = Math.pow(10, Math.floor(Math.log10(alvo))), passo = [1, 2, 5, 10].map((k) => k * base).find((v) => v >= alvo) || base * 10;
  const ox = sc.bb.x, oy = sc.bb.y; // zero no canto do logo
  const tela = (wx, wy) => [W / 2 + (wx - cx) * z, H / 2 + (wy - cy) * z];
  const u0 = Math.floor(((cx - W / 2 / z) - ox) / sc.s / passo) * passo, u1 = ((cx + W / 2 / z) - ox) / sc.s;
  for (let u = u0; u <= u1; u += passo / 5) {
    const x = tela(ox + u * sc.s, 0)[0]; if (x < T) continue; const grande = Math.abs(u / passo - Math.round(u / passo)) < 1e-6;
    g.line([x, T, x, T - (grande ? T * 0.55 : T * 0.25)], cr.guias, 0.7 * a, 0.8);
    if (grande) g.text(x + 3, T * 0.32, String(Math.round(u)), cr.guias, 0.75 * a, Math.max(8, T * 0.42), 'left');
  }
  const v0 = Math.floor(((cy - H / 2 / z) - oy) / sc.s / passo) * passo, v1 = ((cy + H / 2 / z) - oy) / sc.s;
  for (let v = v0; v <= v1; v += passo / 5) {
    const y = tela(0, oy + v * sc.s)[1]; if (y < T) continue; const grande = Math.abs(v / passo - Math.round(v / passo)) < 1e-6;
    g.line([T, y, T - (grande ? T * 0.55 : T * 0.25), y], cr.guias, 0.7 * a, 0.8);
    if (grande) g.text(T * 0.42, y + 3, String(Math.round(v)), cr.guias, 0.75 * a, Math.max(8, T * 0.42), 'left');
  }
  g.rect(0, 0, T, T, cr.fundo, a);
}

// Desenha o quadro p (0–1) da cena no pincel g.
// cfg: { modo, cores, op, camera(p) → [x,y,z] | null }
export function desenharQuadro(g, p, sc, cfg) {
  const cr = cfg.cores, o = cfg.op, M = MODOS[cfg.modo] || MODOS.padrao, cam = cfg.camera?.(p);
  const pr = M.prog(p, sc, o), lw = o.lw ?? 1.4, C = o.camadas || {};
  g.begin(cr.fundo);
  if (o.dots && pr.dots > 0) g.dots(pontosDoFundo(sc.W, sc.H), Math.min(sc.W, sc.H) / 900, cr.guias, (cr.escuro ? 0.24 : 0.17) * pr.dots);
  const c = cam || pr.cam; if (c) g.cam(c[0], c[1], c[2]);
  if (o.camadas?.guias !== false) desenharEstrutura(g, sc, pr, cr, o);
  if (!pr.porCima) desenharConstrucao(g, sc, pr, cr, o);
  const morph = pr.morph || null;
  const todas = sc.shapes.map((sh) => ({ sh, cmds: cmdsDaForma(sc, sh, morph) }));
  const corDe = (sh) => (sh.knock ? cr.fundo : o.originais ? sh.cor : cr.logo);
  const pintar = (alpha, modo) => {
    for (const { sh, cmds } of todas) {
      if (modo === 'fill') g.fill(cmds, corDe(sh), alpha, sh.rule);
      else if (!sh.knock) g.hatch(cmds, sh.rule, corDe(sh), alpha, Math.max(2, sc.size / 70 * (o.hatchEsp ?? 1)), 0.8, sc.bb, o.hatchAng ?? 45);
    }
  };
  const preenche = C.preenchimento !== false;
  if (pr.ghost > 0 && preenche) pintar(pr.ghost * Math.max(0.06, o.shade * 0.6), 'fill');
  if (o.hatch && C.hachura !== false && pr.hatch > 0) pintar(pr.hatch * clamp((o.hatchA ?? 0.2) * 4), 'hatch');
  if (C.contorno !== false) {
    if (pr.outline > 0) { const { out } = cmdsParciais(sc, sc.total * pr.outline); g.stroke(out, cr.traco, 1, lw); }
    if (pr.outlineFull > 0) for (const { cmds } of todas) g.stroke(cmds, cr.traco, 0.9 * pr.outlineFull, 0.8 * lw);
  }
  if (pr.pen !== undefined && pr.pen > 0 && pr.fill < 1) {
    const { out, atual } = cmdsParciais(sc, sc.total * pr.pen);
    g.stroke(out, cr.traco, 1 - pr.fill, lw);
    if (atual >= 0 && C.alcas !== false && o.handles) {
      const G = sc.segs[atual];
      if (!G.line) { g.line([G.p0[0], G.p0[1], G.c1[0], G.c1[1]], cr.pontos, 0.75, 0.9); g.line([G.p1[0], G.p1[1], G.c2[0], G.c2[1]], cr.pontos, 0.75, 0.9); g.disk(G.c1[0], G.c1[1], 2.8 / g.z, cr.pontos, 0.95); g.disk(G.c2[0], G.c2[1], 2.8 / g.z, cr.pontos, 0.95); }
    }
  }
  if (pr.fill > 0 && preenche) pintar(pr.fill, 'fill');
  if (pr.porCima) { g.blend(pr.blend); desenharConstrucao(g, sc, pr, cr, o); g.blend(); }
  // âncoras e alças
  const mostraA = Math.max(pr.anchors || 0, o.anchorsAll ? 1 : 0) * (C.ancoras === false ? 0 : 1);
  if (mostraA > 0) {
    const alvo = pr.pen !== undefined ? sc.total * pr.pen : Infinity;
    if (pr.handleA && o.handles && C.alcas !== false) sc.stops.forEach((ai, k) => {
      const ha = pr.handleA(k); if (ha <= 0) return; const a = sc.anchors[ai], hp = [];
      if (a.segOut >= 0 && !sc.segs[a.segOut].line) { const m = pr.morph(a.segOut), G = sc.segs[a.segOut]; hp.push(L2(L2(G.p0, G.p1, 1 / 3), G.c1, m)); }
      if (a.segIn >= 0 && !sc.segs[a.segIn].line) { const m = pr.morph(a.segIn), G = sc.segs[a.segIn]; hp.push(L2(L2(G.p0, G.p1, 2 / 3), G.c2, m)); }
      for (const hh of hp) { g.line([a.x, a.y, hh[0], hh[1]], cr.pontos, ha, 1.2); g.disk(hh[0], hh[1], 3.4 / g.z, cr.pontos, ha); }
    });
    const estrat = o.pontos === 'estrategicos';
    for (const a of sc.anchors) {
      if (estrat && !(a.foco || a.ext || a.canto)) continue;
      if (pr.pen !== undefined && !(pr.fill > 0)) { const k = a.segOut >= 0 ? a.segOut : a.segIn; const G = sc.segs[k]; if (!G) continue; const em = a.segOut >= 0 ? G.cum : G.cum + G.len; if (em > alvo + 1e-6) continue; }
      g.node(a.x, a.y, (o.no ?? 5) * (a.foco && pr.handleA ? 1.3 : 1), cr.fundo, cr.pontos, mostraA, 1.1, o.noRedondo);
    }
  }
  if (o.labels && pr.labels > 0) {
    const a = pr.labels * (pr.cA ?? 1), usados = [];
    g.blend(pr.blend);
    const por = (x, y, s) => { if (usados.some((q) => Math.hypot(q[0] - x, q[1] - y) < 18)) return; usados.push([x, y]); g.text(x, y, s, cr.guias, 0.9 * a, 12); };
    if (o.circles) sc.circles.forEach((c) => por(c.x, c.y, fmtX(c.r / sc.u)));
    g.blend();
  }
  if (o.camadas?.guias !== false && (o.protecao > 0 || o.cantos || o.cotas)) desenharMedicao(g, sc, pr, cr, o);
  if (pr.bars > 0) {
    const bb = sc.bb, gap = Math.max(18, sc.size * 0.09), e = suave(pr.bars);
    g.rect(bb.x, bb.y - gap, bb.w * e, 4, cr.destaque || cr.pontos, 1); g.rect(bb.x - gap, bb.y, 4, bb.h * e, cr.destaque || cr.pontos, 1);
    if (o.labels) { g.text(bb.x + bb.w / 2, bb.y - gap - 13, fmtX(bb.w / sc.u), cr.guias, pr.bars, 12); g.text(bb.x - gap - 14, bb.y + bb.h / 2, fmtX(bb.h / sc.u), cr.guias, pr.bars, 12, 'right'); }
  }
  if (o.reguas) desenharReguas(g, sc, pr, cr, o, c);
  return g.end();
}

// SVG final limpo: logo + construção completa, sem animação
export function svgLimpo(sc, cfg) {
  const g = new SvgGfx(sc.W, sc.H), cr = cfg.cores, o = cfg.op;
  g.begin(cr.fundo);
  const tudo = { grid: 1, strong: 1, hv: 1, diag: 1, circ: 1, tan: 1, cA: 1 };
  desenharEstrutura(g, sc, tudo, cr, o);
  desenharConstrucao(g, sc, tudo, cr, o);
  for (const sh of sc.shapes) g.fill(cmdsDaForma(sc, sh, null), sh.knock ? cr.fundo : o.originais ? sh.cor : cr.logo, 1, sh.rule);
  if (o.anchorsAll || o.camadas?.ancoras !== false) for (const a of sc.anchors) g.node(a.x, a.y, o.no ?? 5, cr.fundo, cr.pontos, 1, 1.1, o.noRedondo);
  if (o.protecao > 0 || o.cantos || o.cotas) desenharMedicao(g, sc, tudo, cr, o);
  if (o.reguas) desenharReguas(g, sc, tudo, cr, o, null);
  return g.end();
}

// ---------------------------------------------------------------- Antes → Depois
function contornosDe(geo, T) {
  const out = [];
  geo.shapes.forEach((sh, si) => {
    for (const sp of sh.subs) {
      let prev = T(sp.start); const segs = [];
      for (const g of sp.segs) { const s = { p0: prev, c1: T(g.c1), c2: T(g.c2), p1: T(g.p), line: g.line }; segs.push(s); prev = s.p1; }
      if (!segs.length) continue;
      if (dist(prev, segs[0].p0) > 1e-3) segs.push(reta(prev, segs[0].p0));
      const S = segs.filter((s) => dist(s.p0, s.p1) > 1e-4 || dist(s.c1, s.p0) > 1e-4 || dist(s.c2, s.p0) > 1e-4);
      if (S.length < 2) continue;
      let A = 0, cx = 0, cy = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const poli = [];
      for (const s of S) for (let t = 0; t < 8; t++) poli.push(bez(s.p0, s.c1, s.c2, s.p1, t / 8));
      for (let i = 0; i < poli.length; i++) { const p = poli[i], q = poli[(i + 1) % poli.length], x = p[0] * q[1] - q[0] * p[1]; A += x; cx += (p[0] + q[0]) * x; cy += (p[1] + q[1]) * x; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
      A /= 2; if (Math.abs(A) > 1e-6) { cx /= 6 * A; cy /= 6 * A; } else { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; }
      out.push({ segs: S, rule: sh.rule, knock: sh.knock, cor: sh.cor, shape: si, area: A, cx, cy, w: x1 - x0, h: y1 - y0, poli });
    }
  });
  // furo = está dentro de um número ímpar de outros contornos da mesma forma
  const dentroDe = (p, poli) => { let d = false; for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) { const a = poli[i], b = poli[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
  for (const c of out) { const q = c.poli[0]; c.furo = out.filter((o) => o !== c && o.shape === c.shape && Math.abs(o.area) > Math.abs(c.area) && dentroDe(q, o.poli)).length % 2 === 1; }
  return out;
}
// contorno encolhido até quase um ponto (para o que nasce ou some crescer / encolher)
const encolher = (S, cx, cy, k = 0.001) => S.map((s) => { const f = (p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]; return { p0: f(s.p0), c1: f(s.c1), c2: f(s.c2), p1: f(s.p1), line: s.line }; });
const inverter = (S) => S.slice().reverse().map((s) => ({ p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0, line: s.line }));
// ---- correspondência por comprimento do contorno: cada ponto do antes caminha para o ponto equivalente do depois
// (quadrado → círculo arredonda as quinas aos poucos, sem dobras). As âncoras reais dos dois desenhos viram amostras fixas.
function derivada(s, t) {
  const u = 1 - t;
  let dx = 3 * u * u * (s.c1[0] - s.p0[0]) + 6 * u * t * (s.c2[0] - s.c1[0]) + 3 * t * t * (s.p1[0] - s.c2[0]);
  let dy = 3 * u * u * (s.c1[1] - s.p0[1]) + 6 * u * t * (s.c2[1] - s.c1[1]) + 3 * t * t * (s.p1[1] - s.c2[1]);
  if (Math.hypot(dx, dy) < 1e-9) { // alça colada na âncora: usa a direção da corda
    const a = t < 0.5 ? s.p0 : s.c1, b = t < 0.5 ? (dist(s.c2, s.p0) > 1e-9 ? s.c2 : s.p1) : s.p1;
    dx = b[0] - a[0]; dy = b[1] - a[1];
  }
  const L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L];
}
function tabela(S) {
  const segs = S.map((s) => {
    const n = s.line ? 1 : 24, ts = [0], ls = [0]; let p = s.p0, L = 0;
    for (let i = 1; i <= n; i++) { const t = i / n, q = s.line ? s.p1 : bez(s.p0, s.c1, s.c2, s.p1, t); L += dist(p, q); ts.push(t); ls.push(L); p = q; }
    return { s, ts, ls, L };
  });
  const cum = [0]; for (const g of segs) cum.push(cum[cum.length - 1] + g.L);
  return { segs, cum, total: cum[cum.length - 1] || 1e-9 };
}
// ponto no contorno na fração u (0–1); se ancora = i, devolve a âncora i com as tangentes de entrada e saída
function emU(tb, u, ancora = -1) {
  const n = tb.segs.length;
  if (ancora >= 0) { const g = tb.segs[ancora].s, ant = tb.segs[(ancora - 1 + n) % n].s; return { p: g.p0, out: derivada(g, 0), inn: derivada(ant, 1), seg: ancora, t: 0 }; }
  const s = (((u % 1) + 1) % 1) * tb.total;
  let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tb.cum[m] <= s) lo = m; else hi = m - 1; }
  const g = tb.segs[lo], r = s - tb.cum[lo];
  let j = 0; while (j < g.ls.length - 2 && g.ls[j + 1] < r) j++;
  const t = lerp(g.ts[j], g.ts[j + 1], clamp((r - g.ls[j]) / ((g.ls[j + 1] - g.ls[j]) || 1)));
  const d = derivada(g.s, t);
  return { p: g.s.line ? L2(g.s.p0, g.s.p1, t) : bez(g.s.p0, g.s.c1, g.s.c2, g.s.p1, t), out: d, inn: d, seg: lo, t };
}
function corresponder(SA, SB, size) {
  const tA = tabela(SA), tB = tabela(SB), G = 96;
  // melhor ponto de partida: desliza o depois ao longo do contorno até encaixar no antes
  const gA = [], gB = [];
  for (let i = 0; i < G; i++) gA.push(emU(tA, i / G).p);
  for (let j = 0; j < 2 * G; j++) gB.push(emU(tB, j / (2 * G)).p);
  let melhor = 0, custo = Infinity, maxD = 0;
  for (let c = 0; c < 2 * G; c++) { let s = 0; for (let i = 0; i < G; i++) s += d2(gA[i], gB[(2 * i + c) % (2 * G)]); if (s < custo) { custo = s; melhor = c; } }
  for (let i = 0; i < G; i++) maxD = Math.max(maxD, Math.sqrt(d2(gA[i], gB[(2 * i + melhor) % (2 * G)])));
  const desl = melhor / (2 * G);
  // mesma forma no mesmo lugar: mantém os segmentos originais (nada se mexe)
  if (maxD < size * 0.002 && SA.length === SB.length) return { A: SA, B: SA, aA: SA.map(() => 1), aB: SA.map(() => 1) };
  // mapa do antes para o depois que segue a geometria (DTW): trechos próximos se ligam mesmo com comprimentos diferentes
  const N = 120, pa = [], pb = [];
  for (let i = 0; i <= N; i++) { pa.push(emU(tA, i / N).p); pb.push(emU(tB, desl + i / N).p); }
  const pen = (size * 0.025) ** 2, W1 = N + 1, D = new Float64Array(W1 * W1).fill(Infinity), O = new Int8Array(W1 * W1);
  D[0] = d2(pa[0], pb[0]);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    if (!i && !j) continue; const c = d2(pa[i], pb[j]); let v = Infinity, o = 0;
    if (i && j && D[(i - 1) * W1 + j - 1] + c < v) { v = D[(i - 1) * W1 + j - 1] + c; o = 1; }
    if (i && D[(i - 1) * W1 + j] + c + pen < v) { v = D[(i - 1) * W1 + j] + c + pen; o = 2; }
    if (j && D[i * W1 + j - 1] + c + pen < v) { v = D[i * W1 + j - 1] + c + pen; o = 3; }
    D[i * W1 + j] = v; O[i * W1 + j] = o;
  }
  const soma = new Float64Array(W1), cont = new Float64Array(W1);
  for (let i = N, j = N; ; ) { soma[i] += j; cont[i]++; if (!i && !j) break; const o = O[i * W1 + j]; if (o === 1) { i--; j--; } else if (o === 2) i--; else j--; }
  let gm = Array.from(soma, (v, i) => v / cont[i]);
  for (let it = 0; it < 3; it++) gm = gm.map((v, i) => (i === 0 || i === N ? v : (gm[i - 1] + 2 * v + gm[i + 1]) / 4)); // suaviza o mapa
  for (let i = 1; i <= N; i++) gm[i] = Math.max(gm[i], gm[i - 1]);
  const mapa = (u) => { const x = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); return desl + lerp(gm[i], gm[i + 1], x - i) / N; };
  const inverso = (v) => { // fração do antes que cai na fração v do depois
    const y = (((v - desl) % 1) + 1) % 1 * N; let i = 0; while (i < N - 1 && gm[i + 1] < y) i++;
    const a = gm[i], b = gm[i + 1]; return (i + (b - a > 1e-9 ? clamp((y - a) / (b - a)) : 0)) / N;
  };
  // amostras: âncoras do antes, âncoras do depois e pontos regulares para a curva ficar fiel
  const am = [];
  tA.cum.slice(0, -1).forEach((c, i) => am.push({ u: c / tA.total, iA: i, iB: -1 }));
  tB.cum.slice(0, -1).forEach((c, j) => am.push({ u: inverso(c / tB.total), iA: -1, iB: j }));
  am.sort((a, b) => a.u - b.u);
  const eps = 0.006, junto = [];
  for (const a of am) {
    const u = junto[junto.length - 1];
    if (u && a.u - u.u < eps && (u.iA < 0 || a.iA < 0) && (u.iB < 0 || a.iB < 0)) { if (a.iA >= 0) u.iA = a.iA; if (a.iB >= 0) u.iB = a.iB; }
    else junto.push({ ...a });
  }
  if (junto.length > 1 && 1 - junto[junto.length - 1].u + junto[0].u < eps) {
    const ul = junto[junto.length - 1], pr = junto[0];
    if ((ul.iA < 0 || pr.iA < 0) && (ul.iB < 0 || pr.iB < 0)) { if (ul.iA >= 0) pr.iA = ul.iA; if (ul.iB >= 0) pr.iB = ul.iB; junto.pop(); }
  }
  // Cada âncora do antes ganha um destino no depois (e cada âncora do depois, uma origem no antes).
  // Os pedaços entre âncoras são recortes exatos das curvas originais: no início o desenho é exatamente o antes,
  // no fim exatamente o depois, e as mesmas âncoras viajam (com as alças) de um para o outro.
  const lista = junto;
  const ladoA = lista.map((a) => emU(tA, a.u, a.iA)), ladoB = lista.map((a) => emU(tB, mapa(a.u), a.iB));
  const recorte = (tb, lado) => lista.map((_, k) => {
    const q = lado[k], r = lado[(k + 1) % lado.length], seg = tb.segs[q.seg].s;
    let t2 = r.seg === q.seg && r.t >= q.t - 1e-9 ? r.t : 1;
    if (r.seg === q.seg && r.t < q.t && q.t - r.t < 0.05) t2 = q.t; // volta completa minúscula: pedaço vazio
    return trecho(seg, q.t, Math.max(q.t, t2));
  });
  const A = recorte(tA, ladoA), B = recorte(tB, ladoB);
  A.forEach((s, k) => { const ln = s.line && B[k].line; s.line = ln; B[k].line = ln; });
  return { A, B, aA: lista.map(() => 1), aB: lista.map(() => 1) };
}
// pedaço exato de uma cúbica entre t1 e t2
function trecho(s, t1, t2) {
  if (t2 - t1 < 1e-6) { const p = s.line ? L2(s.p0, s.p1, t1) : bez(s.p0, s.c1, s.c2, s.p1, t1); return { p0: p, c1: p, c2: p, p1: p, line: s.line }; }
  let x = s;
  if (t1 > 1e-9) x = dividir(x, t1)[1];
  if (t2 < 1 - 1e-9) x = dividir(x, (t2 - t1) / (1 - t1))[0];
  return { p0: x.p0, c1: x.c1, c2: x.c2, p1: x.p1, line: s.line };
}
const caixaUniao = (a, b) => { const x0 = Math.min(a.bx, b.bx), y0 = Math.min(a.by, b.by), x1 = Math.max(a.bx + a.bw, b.bx + b.bw), y1 = Math.max(a.by + a.bh, b.by + b.bh); return { bx: x0, by: y0, bw: x1 - x0, bh: y1 - y0 }; };
export const meiaJanela = (W, H, z) => [W / (2 * z) * 0.92, H / (2 * z) * 0.92];

// Monta a transformação: pares de contornos, âncoras alinhadas e as cenas da câmera.
// op: { zoom, cenas:[{u,v,z}] (coordenadas do logo) | null, escala }
export function montarVirada(gA, gB, W, H, op = {}) {
  const zoom = op.zoom || 5, caixa = caixaUniao(gA, gB);
  const scB = montarCena(gB, W, H, { caixa, escala: op.escala ?? 0.6, area: 'quadro' });
  const T = scB.T, size = Math.max(caixa.bw, caixa.bh) * scB.s;
  const CA = contornosDe(gA, T), CB = contornosDe(gB, T);
  const pares = [];
  for (let i = 0; i < CA.length; i++) for (let j = 0; j < CB.length; j++) {
    const a = CA[i], b = CB[j]; if (a.knock !== b.knock || a.furo !== b.furo) continue;
    // só pareia formas que ocupam o mesmo lugar (as caixas se cruzam)
    if (Math.abs(a.cx - b.cx) > (a.w + b.w) / 2 || Math.abs(a.cy - b.cy) > (a.h + b.h) / 2) continue;
    const r = Math.abs(Math.log((Math.abs(a.area) + 1e-6) / (Math.abs(b.area) + 1e-6)));
    const c = Math.hypot(a.cx - b.cx, a.cy - b.cy) / size + 0.5 * r + 0.5 * (Math.abs(a.w - b.w) + Math.abs(a.h - b.h)) / size;
    if (c < 1.2) pares.push([c, i, j]);
  }
  pares.sort((x, y) => x[0] - y[0]);
  const usA = new Map(), usB = new Map();
  for (const [, i, j] of pares) { if (usA.has(i) || usB.has(j)) continue; usA.set(i, j); usB.set(j, i); }
  const mapa = {};
  for (const [i, j] of usA) { const ka = CA[i].shape; (mapa[ka] = mapa[ka] || {})[CB[j].shape] = (mapa[ka][CB[j].shape] || 0) + 1; }
  const formaB = (ka) => { const o = mapa[ka]; if (!o) return null; return +Object.keys(o).sort((x, y) => o[y] - o[x])[0]; };
  const contornos = [];
  for (const [i, j] of usA) {
    let SA = CA[i].segs; const SB = CB[j].segs;
    if (Math.sign(CA[i].area) !== Math.sign(CB[j].area)) SA = inverter(SA);
    const cr = corresponder(SA, SB, size);
    contornos.push({ A: cr.A, B: cr.B, aA: cr.aA, aB: cr.aB, grupo: 'b' + CB[j].shape, rule: gB.shapes[CB[j].shape].rule, knock: CB[j].knock, corA: CA[i].cor, corB: CB[j].cor, fade: 0 });
  }
  // sem par: o que só existe no antes encolhe até sumir; o que só existe no depois nasce de um ponto e cresce
  const uns = (S) => S.map(() => 1);
  CA.forEach((c, i) => { if (usA.has(i)) return; const mb = formaB(c.shape); contornos.push({ A: c.segs, B: encolher(c.segs, c.cx, c.cy), aA: uns(c.segs), aB: uns(c.segs), solto: 'sai', grupo: mb != null ? 'b' + mb : 'a' + c.shape, rule: mb != null ? gB.shapes[mb].rule : c.rule, knock: c.knock, corA: c.cor, corB: c.cor, fade: 0 }); });
  CB.forEach((c, j) => { if (usB.has(j)) return; contornos.push({ A: encolher(c.segs, c.cx, c.cy), B: c.segs, aA: uns(c.segs), aB: uns(c.segs), solto: 'entra', grupo: 'b' + c.shape, rule: c.rule, knock: c.knock, corA: c.cor, corB: c.cor, fade: 0 }); });
  const ordem = []; for (let k = 0; k < gB.shapes.length; k++) ordem.push('b' + k); for (let k = 0; k < gA.shapes.length; k++) ordem.push('a' + k);
  const grupos = ordem.map((key) => ({ key, cs: contornos.filter((c) => c.grupo === key) })).filter((g) => g.cs.length)
    .map((g) => ({ ...g, rule: g.cs[0].rule, knock: g.cs.every((c) => c.knock), cor: g.cs[0].corB, entra: g.cs.every((c) => c.fade === 1), sai: g.cs.every((c) => c.fade === -1) }));
  // quanto cada âncora muda
  let mudou = 0;
  for (const c of contornos) {
    const L = c.A.length; c.chg = new Float64Array(L); c.stop = new Int16Array(L).fill(-1);
    if (c.fade) continue;
    for (let k = 0; k < L; k++) { const pk = (k - 1 + L) % L; c.chg[k] = Math.max(dist(c.A[k].p0, c.B[k].p0), dist(c.A[k].c1, c.B[k].c1), dist(c.A[pk].c2, c.B[pk].c2)); if (c.chg[k] > size * 0.004) mudou++; }
  }
  let stops = [];
  if (op.cenas && op.cenas.length) stops = op.cenas.map((q) => ({ p: T([q.u, q.v]), z: clamp(q.z || zoom, 1.2, 16), manual: true }));
  else {
    // uma cena por letra que mudou, no ponto de maior mudança dela (até 6, da esquerda para a direita)
    const por = [];
    for (const gr of grupos) {
      let best = null;
      for (const c of gr.cs) { if (c.fade) continue; for (let k = 0; k < c.A.length; k++) if (c.chg[k] > size * 0.004 && (!best || c.chg[k] > best.v)) best = { v: c.chg[k], p: L2(c.A[k].p0, c.B[k].p0, 0.5) }; }
      if (best) por.push({ gr, p: best.p, v: best.v, z: zoom });
    }
    por.sort((x, y) => y.v - x.v); const top = por.slice(0, 6); top.sort((x, y) => (x.p[0] - y.p[0]) || (x.p[1] - y.p[1]));
    top.forEach((t, i) => { t.gr.parada = i; }); stops = top.map((t) => ({ p: t.p, v: t.v, z: t.z }));
  }
  for (const c of contornos) {
    if (c.fade) continue;
    for (let k = 0; k < c.A.length; k++) {
      if (c.chg[k] <= size * 0.002) continue;
      const p = L2(c.A[k].p0, c.B[k].p0, 0.5); let bi = -1, br = 1;
      stops.forEach((t, si) => { const hw = meiaJanela(W, H, t.z), r = Math.max(Math.abs(p[0] - t.p[0]) / hw[0], Math.abs(p[1] - t.p[1]) / hw[1]); if (r < br) { br = r; bi = si; } });
      c.stop[k] = bi;
    }
  }
  // a letra inteira (com os furos) se transforma de uma vez, na cena em que ela mais muda
  for (const c of contornos) { c.hot = new Uint8Array(c.A.length); for (let k = 0; k < c.A.length; k++) c.hot[k] = c.chg[k] > size * 0.002 ? 1 : 0; }
  for (const gr of grupos) {
    const w = new Float64Array(stops.length); let algum = false;
    for (const c of gr.cs) { if (c.fade) continue; for (let k = 0; k < c.A.length; k++) if (c.stop[k] >= 0) { w[c.stop[k]] += c.chg[k]; algum = true; } }
    let bs = -1; if (algum) { let bv = 0; w.forEach((v, i) => { if (v > bv) { bv = v; bs = i; } }); }
    if (gr.parada !== undefined) bs = gr.parada;
    for (const c of gr.cs) if (!c.fade) c.stop.fill(bs);
  }
  return { W, H, s: scB.s, T, size, scB, contornos, grupos, stops, mudou, soltos: contornos.filter((c) => c.solto).length, caixa };
}

const MP = { w0: 0.12, w1: 0.76, zo: 0.88 };
const mpEtapa = (ms, i) => { const k = ms.stops.length, w = (MP.w1 - MP.w0) / k, a = MP.w0 + i * w; return { a, b: a + w, w }; };
export const marcasVirada = (ms) => { const k = ms.stops.length, m = []; for (let i = 0; i < k; i++) m.push(mpEtapa(ms, i).a); m.push(MP.w1, MP.zo); return m; };
export const VIRADA_BASE = 9.6;
function progVirada(p, ms, junto) {
  const k = junto ? 0 : ms.stops.length, W = ms.W, H = ms.H;
  let cam = [W / 2, H / 2, 1];
  const voa = (f, t, e) => [lerp(f[0], t[0], e), lerp(f[1], t[1], e), Math.exp(lerp(Math.log(f[2]), Math.log(t[2]), e))];
  if (k) {
    if (p < MP.w1) {
      let i = 0; for (let j = 0; j < k; j++) if (p >= mpEtapa(ms, j).a) i = j;
      const s = mpEtapa(ms, i), P = ms.stops[i - 1], Cq = ms.stops[i];
      cam = voa(i ? [P.p[0], P.p[1], P.z] : [W / 2, H / 2, 1], [Cq.p[0], Cq.p[1], Cq.z], es(p, i ? s.a : s.a - 0.06, s.a + 0.35 * s.w));
    } else { const l = ms.stops[k - 1]; cam = voa([l.p[0], l.p[1], l.z], [W / 2, H / 2, 1], es(p, MP.w1, MP.zo)); }
  }
  const mStop = (i) => { const s = mpEtapa(ms, i); return es(p, s.a + 0.35 * s.w, s.b - 0.08 * s.w); };
  const mGlobal = k ? es(p, MP.w1 - 0.02, MP.zo) : es(p, 0.25, 0.75);
  const handleA = (i) => { const s = mpEtapa(ms, i); return es(p, s.a + 0.28 * s.w, s.a + 0.4 * s.w) * (1 - es(p, s.b, s.b + 0.25 * s.w)); };
  return { cam, mStop, mGlobal, handleA, junto: !k, fade: k ? es(p, MP.w1, MP.zo) : es(p, 0.3, 0.7),
    solid: Math.max(1 - es(p, 0.03, 0.1), es(p, 0.86, 0.94)), ghostA: es(p, 0.06, 0.14) * (1 - es(p, 0.84, 0.92)), cons: es(p, 0.02, 0.12) * (1 - 0.6 * es(p, 0.86, 0.95)),
    lblA: 1 - es(p, 0.06, 0.12), lblB: es(p, 0.9, 0.96) };
}

// cfg: { cores, op: { strong, horizontals, verticals, diagonals, grid, dots, labels, ghostBefore, shade, lw, no, originais }, junto }
export function desenharVirada(g, p, ms, cfg) {
  const cr = cfg.cores, o = cfg.op, pr = progVirada(p, ms, cfg.junto), lw = o.lw ?? 1;
  g.begin(cr.fundo);
  if (o.dots) g.dots(pontosDoFundo(ms.W, ms.H), Math.min(ms.W, ms.H) / 900, cr.guias, (cr.escuro ? 0.24 : 0.17) * pr.cons);
  g.cam(pr.cam[0], pr.cam[1], pr.cam[2]);
  if (pr.cons > 0) desenharConstrucao(g, ms.scB, { grid: pr.cons, strong: pr.cons, hv: pr.cons, circ: 0, diag: pr.cons, tan: 0, cA: 0.5 },
    cr, { ...o, destaques: o.strong, circles: false, tangents: false, atraso: 1, gw: lw });
  const mDe = (c, k) => { const s = c.stop[k]; return s >= 0 && !pr.junto ? pr.mStop(s) : pr.mGlobal; };
  const cmdsDe = (c) => {
    const L = c.A.length, M = new Float64Array(L);
    for (let k = 0; k < L; k++) { const m = c.fade ? 0 : mDe(c, k); M[k] = c.solto === 'entra' ? suave(clamp(m * 2 - 1)) : c.solto === 'sai' ? suave(clamp(m * 2)) : m; } // o que nasce cresce na 2ª metade; o que some encolhe na 1ª
    const P = (k) => L2(c.A[k].p0, c.B[k].p0, M[k]), sg = [];
    for (let k = 0; k < L; k++) { const k1 = (k + 1) % L, c1 = L2(c.A[k].c1, c.B[k].c1, M[k]), c2 = L2(c.A[k].c2, c.B[k].c2, M[k1]), p1 = P(k1); sg.push([c1[0], c1[1], c2[0], c2[1], p1[0], p1[1]]); }
    return { cmd: { start: P(0), segs: sg, closed: true }, M };
  };
  const cache = new Map(); for (const c of ms.contornos) cache.set(c, cmdsDe(c));
  const visivel = (c) => c.fade === 0 || (c.fade === 1 && pr.fade >= 0.5) || (c.fade === -1 && pr.fade < 0.5);
  const fio = 1 - pr.solid;
  for (const gr of ms.grupos) {
    const cs = gr.cs.filter(visivel); if (!cs.length) continue;
    let a = pr.solid + fio * Math.max(0.06, (o.shade ?? 0.2) * 0.6);
    if (gr.entra) a *= pr.fade; else if (gr.sai) a *= 1 - pr.fade;
    g.fill(cs.map((c) => cache.get(c).cmd), gr.knock ? cr.fundo : o.originais ? gr.cor : cr.logo, a, gr.rule);
  }
  if (o.ghostBefore && pr.ghostA > 0) for (const c of ms.contornos) {
    if (c.fade === 1) continue; const sg = c.A.map((s) => [s.c1[0], s.c1[1], s.c2[0], s.c2[1], s.p1[0], s.p1[1]]);
    g.stroke([{ start: c.A[0].p0, segs: sg, closed: true }], cr.pontos, 0.55 * pr.ghostA, lw, [4, 3]);
  }
  if (fio > 0) {
    for (const c of ms.contornos) { const fa = c.fade === 1 ? pr.fade : c.fade === -1 ? 1 - pr.fade : 1; g.stroke([cache.get(c).cmd], cr.traco, fio * fa, 1.3 * lw); }
    for (const c of ms.contornos) {
      if (c.fade) continue; const { M } = cache.get(c), L = c.A.length;
      for (let k = 0; k < L; k++) {
        const s = c.stop[k]; if (s < 0 || !c.hot[k] || pr.junto) continue; const ha = pr.handleA(s) * fio; if (ha <= 0) continue;
        const a = L2(c.A[k].p0, c.B[k].p0, M[k]), pk = (k - 1 + L) % L, hs = [];
        if (!(c.A[k].line && c.B[k].line)) hs.push(L2(c.A[k].c1, c.B[k].c1, M[k]));
        if (!(c.A[pk].line && c.B[pk].line)) hs.push(L2(c.A[pk].c2, c.B[pk].c2, M[k]));
        for (const hh of hs) { if (dist(hh, a) < 0.5) continue; g.line([a[0], a[1], hh[0], hh[1]], cr.pontos, ha, 1.2); g.disk(hh[0], hh[1], 3.2 / g.z, cr.pontos, ha); }
      }
    }
    for (const c of ms.contornos) {
      const fa = c.fade === 1 ? pr.fade : c.fade === -1 ? 1 - pr.fade : 1, { M } = cache.get(c);
      for (let k = 0; k < c.A.length; k++) {
        const a = L2(c.A[k].p0, c.B[k].p0, M[k]), hot = c.stop[k] >= 0 && c.hot && c.hot[k];
        g.node(a[0], a[1], (hot ? 1.3 : 1) * (o.no ?? 5.5), cr.fundo, cr.pontos, fio * fa * (hot ? 1 : 0.8), 1, o.noRedondo);
      }
    }
  }
  if (o.labels) { g.cam(ms.W / 2, ms.H / 2, 1); const m = Math.min(ms.W, ms.H) * 0.045; g.text(m, m, 'ANTES', cr.guias, 0.8 * pr.lblA, 13, 'left'); g.text(m, m, 'DEPOIS', cr.guias, 0.8 * pr.lblB, 13, 'left'); }
  return g.end();
}
