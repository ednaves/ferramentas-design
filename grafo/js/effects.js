// Efeitos de grafismo. Cada efeito recebe o contexto g e desenha primitivas no Builder g.b.
import { simplify, hash, rng } from './render.js';
import { maskContours, fieldContours } from './mask.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rev = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };

function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}

// Sistema de coordenadas girado cobrindo a prancheta: u = ao longo da linha, n = normal
function frame(W, H, deg) {
  const a = (deg * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  let s0 = Infinity, s1 = -Infinity, o0 = Infinity, o1 = -Infinity;
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { const s = x * ux + y * uy, o = x * nx + y * ny; s0 = Math.min(s0, s); s1 = Math.max(s1, s); o0 = Math.min(o0, o); o1 = Math.max(o1, o); }
  return { ux, uy, nx, ny, s0: s0 - 6, s1: s1 + 6, o0, o1, pt: (s, o) => [ux * s + nx * o, uy * s + ny * o] };
}

// Faixas ao longo das linhas do frame. hc(s,o,x,y) -> [deslocamento do centro, meia-espessura]
function bands(g, F, sp, hc, idx0 = 0) {
  const ds = clamp(sp / 5, 1.5, 4);
  let idx = idx0;
  const k0 = Math.floor(F.o0 / sp) - 2, k1 = Math.ceil(F.o1 / sp) + 2;
  for (let k = k0; k <= k1; k++, idx++) {
    const o = (k + g.anim.slide) * sp;
    let top = [], bot = [];
    const flush = () => { if (top.length >= 4) { const pts = simplify(top, 0.3).concat(rev(simplify(bot, 0.3))); g.b.poly(pts, idx, { closed: true }); } top = []; bot = []; };
    for (let s = F.s0; s <= F.s1 + ds; s += ds) {
      const [x, y] = F.pt(s, o);
      const [c, h] = hc(s, o, x, y, k);
      if (h > 0.08) { let p = F.pt(s, o + c + h); top.push(p[0], p[1]); p = F.pt(s, o + c - h); bot.push(p[0], p[1]); }
      else flush();
    }
    flush();
  }
}

// Trechos de uma linha onde pred é verdadeiro (interpolando a borda)
function runs(g, F, o, ds, th = 0.5) {
  const out = []; let start = null, ps = 0, pv = 0, first = true;
  for (let s = F.s0; s <= F.s1; s += ds) {
    const [x, y] = F.pt(s, o); const v = g.f(x, y);
    if (v >= th && start === null) start = first ? s : ps + ((th - pv) / (v - pv || 1)) * ds;
    if (v < th && start !== null) { out.push([start, ps + ((th - pv) / (v - pv || 1)) * ds]); start = null; }
    ps = s; pv = v; first = false;
  }
  if (start !== null) out.push([start, F.s1]);
  return out;
}

// Polilinha amostrada -> trechos onde keep(x,y) é verdadeiro
function clipLine(pts, keep) {
  const out = []; let cur = [];
  for (let i = 0; i < pts.length; i += 2) { if (keep(pts[i], pts[i + 1])) cur.push(pts[i], pts[i + 1]); else { if (cur.length >= 4) out.push(cur); cur = []; } }
  if (cur.length >= 4) out.push(cur);
  return out;
}

const clipPred = (g, mode) => (mode === 'dentro' ? (x, y) => g.f(x, y) >= 0.5 : mode === 'fora' ? (x, y) => g.f(x, y) < 0.5 : () => true);
const CLIP = { dentro: 'Dentro', fora: 'Fora', tudo: 'Tudo' };

// ---------------- Efeitos ----------------
export const EFFECTS = {
  listras: {
    nome: 'Listras', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Modo', opt: { espessura: 'Espessura', deslocar: 'Deslocar', ondular: 'Ondular', rastro: 'Rastro', fatiado: 'Fatiado' }, v: 'espessura' },
      { k: 'esp', l: 'Espaçamento', min: 4, max: 120, st: 1, v: 22 },
      { k: 'ang', l: 'Ângulo', min: 0, max: 180, st: 1, v: 0 },
      { k: 'fora', l: 'Espessura fora', min: 0, max: 1, st: 0.01, v: 0.18 },
      { k: 'dentro', l: 'Espessura dentro', min: 0, max: 1, st: 0.01, v: 0.82 },
      { k: 'amp', l: 'Intensidade', min: 0, max: 3, st: 0.01, v: 0.6 },
      { k: 'onda', l: 'Comprimento da onda', min: 10, max: 400, st: 1, v: 80 },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 80, st: 0.5, v: 2 },
    ],
    gen(g) {
      const { p } = g, ang = g.ang(p.ang), sp = g.fit(p.esp, ang), F = frame(g.W, g.H, ang), br = g.anim.breath;
      if (p.modo === 'rastro' || p.modo === 'fatiado') {
        const ds = clamp(sp / 6, 1, 3), h = (sp / 2) * p.dentro;
        let idx = 0;
        for (let k = Math.floor(F.o0 / sp) - 1; k <= F.o1 / sp + 1; k++, idx++) {
          const o = (k + g.anim.slide) * sp;
          for (const [a, b] of runs(g, F, o, ds)) {
            if (p.modo === 'rastro') {
              const T = p.amp * (F.s1 - F.s0) * 0.25 * br;
              const pts = [...F.pt(a, o + h), ...F.pt(b, o + h), ...F.pt(b + T, o), ...F.pt(b, o - h), ...F.pt(a, o - h)];
              g.b.poly(pts, idx, { closed: true });
            } else {
              const sh = (k % 2 ? 1 : -1) * p.amp * sp * br;
              g.b.poly([...F.pt(a + sh, o + h), ...F.pt(b + sh, o + h), ...F.pt(b + sh, o - h), ...F.pt(a + sh, o - h)], idx, { closed: true });
            }
          }
        }
        return;
      }
      bands(g, F, sp, (s, o, x, y) => {
        const f = g.f(x, y);
        if (p.modo === 'espessura') return [0, (sp / 2) * (p.fora + (p.dentro - p.fora) * f) * (f > 0.01 ? br : 1)];
        if (p.modo === 'deslocar') return [f * p.amp * sp * br, (sp / 2) * p.dentro];
        return [f * p.amp * sp * 0.5 * br * Math.sin((s / p.onda) * TAU + g.anim.wave), (sp / 2) * p.dentro];
      });
    },
  },

  pontos: {
    nome: 'Pontos', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Modo', opt: { tamanho: 'Tamanho', lente: 'Lente', borda: 'Borda', gradiente: 'Profundidade' }, v: 'tamanho' },
      { k: 'grade', l: 'Grade', opt: { quadrada: 'Quadrada', hex: 'Hexagonal', radial: 'Radial', diagonal: 'Diagonal' }, v: 'quadrada' },
      { k: 'esp', l: 'Espaçamento', min: 4, max: 120, st: 1, v: 20 },
      { k: 'fora', l: 'Tamanho fora', min: 0, max: 1.4, st: 0.01, v: 0.12 },
      { k: 'dentro', l: 'Tamanho dentro', min: 0, max: 1.4, st: 0.01, v: 0.9 },
      { k: 'amp', l: 'Intensidade', min: 0, max: 3, st: 0.01, v: 1 },
      { k: 'ang', l: 'Rotação das formas', min: 0, max: 180, st: 1, v: 0 },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 120, st: 0.5, v: 2 },
    ],
    gen(g) {
      const { p, m } = g, sp = g.fit(p.esp, 0), br = g.anim.breath, rot = (g.ang(p.ang) * Math.PI) / 180;
      const pts = [];
      if (p.grade === 'radial') {
        const R = Math.hypot(g.W, g.H);
        for (let k = 0; k * sp < R; k++) { const r = (k + g.anim.slide) * sp; const n = Math.max(1, Math.round((TAU * r) / sp)); for (let j = 0; j < n; j++) { const a = (j / n) * TAU; pts.push(m.cx + Math.cos(a) * r, m.cy + Math.sin(a) * r); } }
      } else {
        const hex = p.grade === 'hex', rowH = hex ? sp * 0.866 : sp, diag = p.grade === 'diagonal';
        for (let r = -1, y = sp / 2 - rowH; y < g.H + rowH; r++, y += rowH)
          for (let x = sp / 2 - sp * 2; x < g.W + sp * 2; x += sp) {
            let px = x + (hex && r % 2 ? sp / 2 : 0) + g.anim.slide * sp, py = y;
            if (diag) { px += (r % 2 ? sp / 2 : 0); }
            pts.push(px, py);
          }
      }
      const R = Math.max(10, m.maxIn);
      for (let i = 0; i < pts.length; i += 2) {
        let x = pts[i], y = pts[i + 1]; const d = g.D(x, y); let f = g.f(x, y);
        if (p.modo === 'borda') f = Math.exp(-((d / (sp * p.amp + 1)) ** 2));
        else if (p.modo === 'gradiente') f = clamp(-d / (R * clamp(p.amp, 0.05, 3)));
        else if (p.modo === 'lente') {
          const bump = Math.exp(-((d / (R * 0.6)) ** 2)) * p.amp * sp; const [gx, gy] = g.m.grad(x, y);
          x -= gx * bump * (g.inv ? -1 : 1); y -= gy * bump * (g.inv ? -1 : 1); f = g.f(x, y);
        }
        const r = (sp / 2) * (p.fora + (p.dentro - p.fora) * f) * (f > 0.01 ? br : 1);
        g.b.dot(x, y, r, i >> 1, rot);
      }
    },
  },

  linhas: {
    nome: 'Linhas', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Modo', opt: { onda: 'Relevo', senoide: 'Senoide', zigue: 'Zigue-zague', degrau: 'Degrau' }, v: 'onda' },
      { k: 'esp', l: 'Espaçamento', min: 3, max: 120, st: 1, v: 14 },
      { k: 'ang', l: 'Ângulo', min: 0, max: 180, st: 1, v: 0 },
      { k: 'traco', l: 'Traço', min: 0.3, max: 30, st: 0.1, v: 2.4 },
      { k: 'amp', l: 'Altura', min: -4, max: 4, st: 0.01, v: 1.4 },
      { k: 'onda', l: 'Comprimento da onda', min: 6, max: 300, st: 1, v: 40 },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 120, st: 0.5, v: 18 },
    ],
    gen(g) {
      const { p } = g, ang = g.ang(p.ang), sp = g.fit(p.esp, ang), F = frame(g.W, g.H, ang), ds = 2, br = g.anim.breath;
      let idx = 0;
      for (let k = Math.floor(F.o0 / sp) - 4; k <= F.o1 / sp + 4; k++, idx++) {
        const o = (k + g.anim.slide) * sp, pts = [];
        for (let s = F.s0; s <= F.s1; s += ds) {
          const [x, y] = F.pt(s, o); const f = g.f(x, y);
          const ph = (s / p.onda) * TAU + g.anim.wave; let w = 1;
          if (p.modo === 'senoide') w = Math.sin(ph);
          else if (p.modo === 'zigue') w = (2 / Math.PI) * Math.asin(Math.sin(ph));
          else if (p.modo === 'degrau') w = Math.sign(Math.sin(ph));
          else w = 1;
          const q = F.pt(s, o - f * p.amp * sp * w * br); pts.push(q[0], q[1]);
        }
        g.b.poly(simplify(pts, 0.25), idx, { sw: p.traco });
      }
    },
  },

  contornos: {
    nome: 'Contornos', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Onde', opt: { eco: 'Eco (fora)', dentro: 'Dentro', ambos: 'Dentro e fora' }, v: 'eco' },
      { k: 'estilo', l: 'Estilo', opt: { linha: 'Linha', faixa: 'Faixas preenchidas' }, v: 'linha' },
      { k: 'esp', l: 'Espaçamento', min: 3, max: 150, st: 1, v: 18 },
      { k: 'qtd', l: 'Quantidade', min: 1, max: 80, st: 1, v: 14 },
      { k: 'traco', l: 'Traço / faixa', min: 0.3, max: 40, st: 0.1, v: 3 },
      { k: 'solido', l: 'Preencher a forma', opt: { nao: 'Não', sim: 'Sim' }, v: 'sim' },
    ],
    gen(g) {
      const { p, m } = g, sp = p.esp * g.anim.breath, sgn = g.inv ? -1 : 1;
      const levels = [];
      const n = Math.round(p.qtd);
      if (p.modo !== 'dentro') for (let k = 0; k < n; k++) levels.push((k + 1 - g.anim.slide) * sp);
      if (p.modo !== 'eco') for (let k = 0; k < n; k++) { const L = -(k + g.anim.slide) * sp; if (-L < m.maxIn) levels.push(L); }
      let idx = 0;
      if (p.solido === 'sim') { const c = maskContours(m, 0); if (c.length) g.b.path(c.map((l) => simplify(l.pts, 0.3)), idx++, {}); }
      for (const L of levels) {
        const lines = maskContours(m, L * sgn);
        if (!lines.length) continue;
        if (p.estilo === 'faixa') {
          const inner = maskContours(m, (L - Math.min(p.traco, sp * 0.95)) * sgn);
          g.b.path([...lines, ...inner].map((l) => simplify(l.pts, 0.3)), idx++, {});
        } else for (const l of lines) g.b.poly(simplify(l.pts, 0.3), idx, { sw: p.traco, closed: l.closed }), idx++;
      }
    },
  },

  moire: {
    nome: 'Moiré', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Modo', opt: { linhas: 'Linhas', circulos: 'Círculos' }, v: 'linhas' },
      { k: 'esp', l: 'Espaçamento', min: 3, max: 60, st: 0.5, v: 9 },
      { k: 'ang', l: 'Ângulo de fora', min: 0, max: 180, st: 1, v: 0 },
      { k: 'giro', l: 'Diferença dentro', min: -90, max: 90, st: 0.5, v: 12 },
      { k: 'traco', l: 'Traço', min: 0.3, max: 20, st: 0.1, v: 3 },
      { k: 'desloc', l: 'Deslocamento dos círculos', min: 0, max: 400, st: 1, v: 60 },
    ],
    gen(g) {
      const { p, m } = g, sp = p.esp, ins = (x, y) => g.f(x, y) >= 0.5;
      const emit = (pts, keep, idx) => { for (const r of clipLine(pts, keep)) g.b.poly(simplify(r, 0.25), idx, { sw: p.traco }); };
      if (p.modo === 'circulos') {
        const R = Math.hypot(g.W, g.H), d = p.desloc;
        [[m.cx - d / 2, m.cy, (x, y) => !ins(x, y)], [m.cx + d / 2, m.cy, ins]].forEach(([cx, cy, keep], set) => {
          for (let k = 1; k * sp < R; k++) {
            const r = (k + g.anim.slide) * sp * g.anim.breath, n = Math.max(24, Math.ceil((TAU * r) / 2)), pts = [];
            for (let j = 0; j <= n; j++) { const a = (j / n) * TAU; pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
            emit(pts, keep, set);
          }
        });
        return;
      }
      [[g.ang(p.ang), (x, y) => !ins(x, y)], [g.ang(p.ang) + p.giro * g.anim.breath, ins]].forEach(([ang, keep], set) => {
        const F = frame(g.W, g.H, ang);
        for (let k = Math.floor(F.o0 / sp) - 1; k <= F.o1 / sp + 1; k++) {
          const o = (k + g.anim.slide) * sp, pts = [];
          for (let s = F.s0; s <= F.s1; s += 2) { const q = F.pt(s, o); pts.push(q[0], q[1]); }
          emit(pts, keep, set);
        }
      });
    },
  },

  modulos: {
    nome: 'Módulos', grupo: 'Op art e geométricos',
    params: [
      { k: 'tipo', l: 'Módulo', opt: { quartos: 'Quarto de círculo', truchet: 'Truchet', triangulos: 'Triângulos', semicirculos: 'Meio círculo', alvo: 'Alvo', mix: 'Misturado' }, v: 'quartos' },
      { k: 'esp', l: 'Tamanho da célula', min: 6, max: 160, st: 1, v: 36 },
      { k: 'vao', l: 'Vão', min: 0, max: 0.45, st: 0.01, v: 0.04 },
      { k: 'limiar', l: 'Limiar', min: 0.05, max: 0.95, st: 0.01, v: 0.5 },
      { k: 'traco', l: 'Traço (Truchet/alvo)', min: 0.5, max: 30, st: 0.1, v: 5 },
    ],
    gen(g) {
      const { p } = g, sz = g.fit(p.esp, 0), inset = sz * p.vao, step = Math.floor(g.anim.slide * 4);
      const types = ['quartos', 'truchet', 'triangulos', 'semicirculos', 'alvo'];
      let idx = 0;
      for (let j = 0, y = 0; y < g.H; j++, y += sz) for (let i = 0, x = 0; x < g.W; i++, x += sz, idx++) {
        const cx = x + sz / 2, cy = y + sz / 2; if (g.f(cx, cy) < p.limiar) continue;
        const h = hash(i, j + g.seed * 101), o = (Math.floor(h * 4) + step) % 4, s = (sz - inset * 2) * g.anim.breath;
        const tp = p.tipo === 'mix' ? types[Math.floor(hash(j, i + 7) * 5)] : p.tipo;
        const rotp = (px, py) => { const a = (o * Math.PI) / 2, c = Math.cos(a), sn = Math.sin(a); return [cx + px * c - py * sn, cy + px * sn + py * c]; };
        const half = s / 2;
        if (tp === 'quartos') { const pts = [...rotp(-half, -half)]; for (let k = 0; k <= 16; k++) { const a = (k / 16) * (Math.PI / 2); pts.push(...rotp(-half + Math.cos(a) * s, -half + Math.sin(a) * s)); } g.b.poly(pts, idx, { closed: true, cx, cy }); }
        else if (tp === 'triangulos') g.b.poly([...rotp(-half, -half), ...rotp(half, -half), ...rotp(-half, half)], idx, { closed: true, cx, cy });
        else if (tp === 'semicirculos') { const pts = []; for (let k = 0; k <= 20; k++) { const a = (k / 20) * Math.PI; pts.push(...rotp(Math.cos(a) * half, -half + Math.sin(a) * half)); } g.b.poly(pts, idx, { closed: true, cx, cy }); }
        else if (tp === 'truchet') { for (const [ox, oy] of [[-half, -half], [half, half]]) { const pts = []; const a0 = ox < 0 ? 0 : Math.PI; for (let k = 0; k <= 12; k++) { const a = a0 + (k / 12) * (Math.PI / 2); pts.push(...rotp(ox + Math.cos(a) * half, oy + Math.sin(a) * half)); } g.b.poly(pts, idx, { sw: p.traco, cx, cy }); } }
        else if (tp === 'alvo') { for (let r = half; r > p.traco; r -= p.traco * 2.2) g.b.items.push({ k: 'c', x: cx, y: cy, r: r - p.traco / 2, f: g.b.color(idx, cx, cy), sw: p.traco }); }
      }
    },
  },

  constelacao: {
    nome: 'Constelação', grupo: 'Op art e geométricos',
    params: [
      { k: 'qtd', l: 'Estrelas', min: 20, max: 1500, st: 1, v: 420 },
      { k: 'dist', l: 'Distância de ligação', min: 5, max: 200, st: 1, v: 52 },
      { k: 'traco', l: 'Traço', min: 0.2, max: 8, st: 0.1, v: 1.6 },
      { k: 'ponto', l: 'Tamanho do ponto', min: 0, max: 16, st: 0.1, v: 3.6 },
      { k: 'mov', l: 'Movimento', min: 0, max: 30, st: 0.5, v: 6 },
    ],
    gen(g) {
      const { p, m } = g, r = rng(g.seed * 7 + 3), P = [];
      // amostragem com distância mínima (evita aglomerados e buracos)
      const [bx0, by0, bx1, by1] = g.inv ? [0, 0, g.W, g.H] : m.bbox, area = Math.max(1, (bx1 - bx0) * (by1 - by0));
      const minD = Math.sqrt(area / Math.max(1, p.qtd)) * 0.45, cell = Math.max(2, minD), grid = new Map();
      const near = (x, y) => { const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = grid.get((cx + i) + ',' + (cy + j)); if (q && (q[0] - x) ** 2 + (q[1] - y) ** 2 < minD * minD) return true; } return false; };
      for (let t = 0; t < p.qtd * 60 && P.length < p.qtd * 2; t++) {
        const x = bx0 + r() * (bx1 - bx0), y = by0 + r() * (by1 - by0); if (g.f(x, y) < 0.5 || near(x, y)) continue;
        grid.set(Math.floor(x / cell) + ',' + Math.floor(y / cell), [x, y]);
        const ph = r() * TAU, mx = Math.cos(g.anim.t * TAU + ph) * p.mov * (g.anim.on ? 1 : 0), my = Math.sin(g.anim.t * TAU + ph) * p.mov * (g.anim.on ? 1 : 0);
        P.push(x + mx, y + my);
      }
      const d2 = p.dist * p.dist;
      for (let i = 0; i < P.length; i += 2) for (let j = i + 2; j < P.length; j += 2) {
        const dx = P[i] - P[j], dy = P[i + 1] - P[j + 1]; if (dx * dx + dy * dy < d2) g.b.poly([P[i], P[i + 1], P[j], P[j + 1]], i >> 1, { sw: p.traco });
      }
      if (p.ponto > 0) for (let i = 0; i < P.length; i += 2) g.b.dot(P[i], P[i + 1], p.ponto * (0.6 + hash(i, 4) * 0.8), i >> 1);
    },
  },

  pixels: {
    nome: 'Pixels', grupo: 'Op art e geométricos',
    params: [
      { k: 'esp', l: 'Tamanho do pixel', min: 3, max: 120, st: 1, v: 18 },
      { k: 'vao', l: 'Vão', min: 0, max: 0.45, st: 0.01, v: 0.08 },
      { k: 'limiar', l: 'Limiar', min: 0.05, max: 0.95, st: 0.01, v: 0.5 },
      { k: 'ruido', l: 'Ruído', min: 0, max: 1, st: 0.01, v: 0.1 },
      { k: 'var', l: 'Variação de tamanho', min: 0, max: 1, st: 0.01, v: 0 },
    ],
    gen(g) {
      const { p } = g, sz = g.fit(p.esp, 0), step = g.anim.step;
      let idx = 0;
      for (let j = 0, y = 0; y < g.H; j++, y += sz) for (let i = 0, x = 0; x < g.W; i++, x += sz, idx++) {
        const f = g.f(x + sz / 2, y + sz / 2), h = hash(i * 13 + step, j * 7 + g.seed);
        const edge = Math.abs(f - 0.5) < 0.5 ? 1 - Math.abs(f - 0.5) * 2 : 0;
        if (f < p.limiar && h > p.ruido * edge * 0.6) continue;
        if (f >= p.limiar && h < p.ruido * 0.25) continue;
        const k = (1 - p.var * hash(i, j + 3)) * g.anim.breath, s = sz * (1 - p.vao * 2) * k;
        g.b.rect(x + (sz - s) / 2, y + (sz - s) / 2, s, s, idx);
      }
    },
  },

  malha: {
    nome: 'Malha', grupo: 'Op art e geométricos',
    params: [
      { k: 'modo', l: 'Deformação', opt: { bolha: 'Bolha', borda: 'Borda', funil: 'Funil' }, v: 'bolha' },
      { k: 'esp', l: 'Espaçamento', min: 4, max: 120, st: 1, v: 24 },
      { k: 'amp', l: 'Intensidade', min: -2, max: 2, st: 0.01, v: 0.5 },
      { k: 'traco', l: 'Traço', min: 0.3, max: 16, st: 0.1, v: 1.8 },
      { k: 'dir', l: 'Direções', opt: { ambas: 'Horizontal e vertical', h: 'Só horizontal', v: 'Só vertical' }, v: 'ambas' },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 160, st: 0.5, v: 40 },
    ],
    gen(g) {
      const { p, m } = g, sp = g.fit(p.esp, 0), br = g.anim.breath, R = Math.max(20, m.maxIn);
      const warp = (x, y) => {
        const f = g.f(x, y);
        if (p.modo === 'bolha') return [x + (x - m.cx) * p.amp * f * br, y + (y - m.cy) * p.amp * f * br];
        const d = g.D(x, y), [gx, gy] = m.grad(x, y), b = Math.exp(-((d / (R * 0.5)) ** 2)) * p.amp * R * 0.5 * br;
        return p.modo === 'borda' ? [x + gx * b, y + gy * b] : [x - gx * b * f, y - gy * b * f];
      };
      let idx = 0;
      const line = (x0, y0, dx, dy, n) => { const pts = []; for (let i = 0; i <= n; i++) { const q = warp(x0 + dx * i, y0 + dy * i); pts.push(q[0], q[1]); } g.b.poly(simplify(pts, 0.25), idx++, { sw: p.traco }); };
      const o = g.anim.slide * sp;
      if (p.dir !== 'v') for (let y = -sp + o; y <= g.H + sp; y += sp) line(-4, y, 3, 0, Math.ceil(g.W / 3) + 3);
      if (p.dir !== 'h') for (let x = -sp + o; x <= g.W + sp; x += sp) line(x, -4, 0, 3, Math.ceil(g.H / 3) + 3);
    },
  },

  pontilhismo: {
    nome: 'Pontilhismo', grupo: 'Traços e texturas',
    params: [
      { k: 'qtd', l: 'Pontos', min: 200, max: 20000, st: 50, v: 5000 },
      { k: 'rmin', l: 'Raio mínimo', min: 0.3, max: 12, st: 0.1, v: 1.2 },
      { k: 'rmax', l: 'Raio máximo', min: 0.3, max: 24, st: 0.1, v: 3.2 },
      { k: 'borda', l: 'Ênfase na borda', min: 0, max: 1, st: 0.01, v: 0.35 },
      { k: 'fora', l: 'Densidade fora', min: 0, max: 0.5, st: 0.005, v: 0.02 },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 160, st: 0.5, v: 24 },
    ],
    gen(g) {
      const { p } = g, r = rng(g.seed * 13 + 1 + g.anim.step); let n = 0;
      for (let t = 0; t < p.qtd * 12 && n < p.qtd; t++) {
        const x = r() * g.W, y = r() * g.H, f = g.f(x, y), d = g.D(x, y);
        const prob = p.fora + (1 - p.fora) * (f * (1 - p.borda) + p.borda * Math.exp(-((d / 14) ** 2)));
        if (r() > prob) continue;
        g.b.dot(x, y, p.rmin + (p.rmax - p.rmin) * r() * g.anim.breath, n++, r() * TAU);
      }
    },
  },

  fluxo: {
    nome: 'Fluxo', grupo: 'Traços e texturas',
    params: [
      { k: 'campo', l: 'Campo', opt: { contorno: 'Contorna a forma', ruido: 'Ruído', misto: 'Misto', radial: 'Radial' }, v: 'contorno' },
      { k: 'onde', l: 'Onde', opt: CLIP, v: 'tudo' },
      { k: 'esp', l: 'Densidade', min: 4, max: 60, st: 1, v: 12 },
      { k: 'passos', l: 'Comprimento', min: 5, max: 400, st: 1, v: 80 },
      { k: 'traco', l: 'Traço', min: 0.3, max: 12, st: 0.1, v: 1.4 },
      { k: 'escala', l: 'Escala do ruído', min: 0.5, max: 20, st: 0.1, v: 3 },
    ],
    gen(g) {
      const { p, m } = g, keep = clipPred(g, p.onde), r = rng(g.seed * 3 + 11);
      const cx = Math.cos(g.anim.t * TAU) * 0.6, cy = Math.sin(g.anim.t * TAU) * 0.6, fq = p.escala / Math.max(g.W, g.H);
      const dir = (x, y) => {
        let a;
        const nz = () => vnoise(x * fq + cx, y * fq + cy) * TAU * 2;
        if (p.campo === 'ruido') a = nz();
        else if (p.campo === 'radial') a = Math.atan2(y - m.cy, x - m.cx) + 0.4 * Math.sin(nz());
        else { const [gx, gy] = m.grad(x, y); a = Math.atan2(gx, -gy); if (p.campo === 'misto') { const w = Math.exp(-Math.abs(g.D(x, y)) / 60); a = a * w + nz() * (1 - w); } }
        return [Math.cos(a), Math.sin(a)];
      };
      const sp = p.esp, st = 2.5; let idx = 0;
      for (let y = sp / 2; y < g.H; y += sp) for (let x = sp / 2; x < g.W; x += sp, idx++) {
        const sx = x + (r() - 0.5) * sp, sy = y + (r() - 0.5) * sp;
        const trace = (sg) => { const out = []; let px = sx, py = sy; for (let i = 0; i < p.passos / 2; i++) { const [dx, dy] = dir(px, py); px += dx * st * sg; py += dy * st * sg; if (px < -10 || py < -10 || px > g.W + 10 || py > g.H + 10) break; out.push(px, py); } return out; };
        const pts = rev(trace(-1)).concat([sx, sy], trace(1));
        for (const seg of clipLine(pts, keep)) g.b.poly(simplify(seg, 0.2), idx, { sw: p.traco * g.anim.breath });
      }
    },
  },

  gravura: {
    nome: 'Gravura', grupo: 'Traços e texturas',
    params: [
      { k: 'esp', l: 'Espaçamento', min: 2, max: 60, st: 0.5, v: 8 },
      { k: 'ang', l: 'Ângulo', min: 0, max: 180, st: 1, v: 30 },
      { k: 'base', l: 'Traço mínimo', min: 0, max: 1, st: 0.01, v: 0.08 },
      { k: 'max', l: 'Traço máximo', min: 0, max: 1, st: 0.01, v: 0.92 },
      { k: 'prof', l: 'Profundidade', min: 0.05, max: 1.5, st: 0.01, v: 0.6 },
      { k: 'amp', l: 'Ondulação', min: 0, max: 2, st: 0.01, v: 0.3 },
      { k: 'onda', l: 'Comprimento da onda', min: 10, max: 400, st: 1, v: 120 },
      { k: 'cruz', l: 'Hachura cruzada', opt: { nao: 'Não', sim: 'Sim' }, v: 'nao' },
    ],
    gen(g) {
      const { p, m } = g, sp = p.esp, br = g.anim.breath;
      const depth = (x, y) => clamp(-g.D(x, y) / (m.maxIn * p.prof)) * br;
      const hc = (s, o, x, y) => { const d = depth(x, y); const fo = g.f(x, y); return [Math.sin((s / p.onda) * TAU + g.anim.wave) * p.amp * sp * fo, fo > 0.02 ? (sp / 2) * (p.base + (p.max - p.base) * clamp(d)) * clamp(fo * 2) : (sp / 2) * p.base * 0.5]; };
      const ang = g.ang(p.ang);
      bands(g, frame(g.W, g.H, ang), sp, hc);
      if (p.cruz === 'sim') bands(g, frame(g.W, g.H, ang + 90), sp, (s, o, x, y) => { const d = depth(x, y); return [0, d > 0.45 ? (sp / 2) * p.max * (d - 0.45) * 1.6 : 0]; }, 1000);
    },
  },

  guilloche: {
    nome: 'Guilhoché', grupo: 'Traços e texturas',
    params: [
      { k: 'aneis', l: 'Anéis', min: 1, max: 24, st: 1, v: 7 },
      { k: 'copias', l: 'Cópias por anel', min: 1, max: 120, st: 1, v: 24 },
      { k: 'petalas', l: 'Pétalas', min: 1, max: 40, st: 1, v: 7 },
      { k: 'raio', l: 'Raio', min: 0.1, max: 2, st: 0.01, v: 1 },
      { k: 'amp', l: 'Amplitude', min: 0, max: 1, st: 0.01, v: 0.35 },
      { k: 'p2', l: 'Harmônico', min: 0, max: 30, st: 1, v: 3 },
      { k: 'a2', l: 'Amplitude do harmônico', min: 0, max: 0.6, st: 0.01, v: 0.08 },
      { k: 'traco', l: 'Traço', min: 0.2, max: 8, st: 0.1, v: 1 },
      { k: 'onde', l: 'Onde', opt: CLIP, v: 'dentro' },
    ],
    gen(g) {
      const { p, m } = g, [x0, y0, x1, y1] = m.bbox, R = (Math.max(x1 - x0, y1 - y0) / 2) * p.raio * g.anim.breath, keep = clipPred(g, p.onde);
      const n = Math.round(p.copias), rings = Math.round(p.aneis ?? 1), N = 720, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let idx = 0;
      for (let j = 0; j < rings; j++) {
        const Rj = (R * (j + 1)) / rings, dir = j % 2 ? -1 : 1;
        for (let c = 0; c < n; c++, idx++) {
          const phi = ((c + g.anim.slide * dir) / n) * TAU + j * 0.37, pts = [];
          for (let i = 0; i <= N; i++) { const th = (i / N) * TAU; const r = Rj * (1 + p.amp * Math.cos(p.petalas * th) + p.a2 * Math.sin(p.p2 * th + phi * 2)); pts.push(cx + Math.cos(th + phi) * r, cy + Math.sin(th + phi) * r); }
          for (const seg of clipLine(pts, keep)) g.b.poly(simplify(seg, 0.15), j, { sw: p.traco });
        }
      }
    },
  },

  ascii: {
    nome: 'ASCII', grupo: 'Traços e texturas',
    params: [
      { k: 'modo', l: 'Caracteres', opt: { rampa: 'Rampa de tons', marca: 'Letras do texto', binario: 'Binário', blocos: 'Blocos' }, v: 'rampa' },
      { k: 'esp', l: 'Tamanho da célula', min: 5, max: 80, st: 1, v: 16 },
      { k: 'prof', l: 'Profundidade', min: 0.05, max: 1.5, st: 0.01, v: 0.5 },
      { k: 'fora', l: 'Caracteres fora', opt: { nao: 'Não', sim: 'Sim' }, v: 'nao' },
    ],
    gen(g) {
      const { p, m } = g, sz = g.fit(p.esp, 0), step = g.anim.step;
      const ramps = { rampa: ' .:-=+*#%@', binario: ' 01', blocos: ' ░▒▓█' };
      const txt = (g.text || 'GRAFO').replace(/\s+/g, '') || 'A';
      let idx = 0;
      for (let j = 0, y = sz / 2; y < g.H; j++, y += sz) for (let i = 0, x = sz / 2; x < g.W; i++, x += sz * 0.62, idx++) {
        const f = g.f(x, y); const dpt = clamp(-g.D(x, y) / (m.maxIn * p.prof)) * f;
        let ch;
        if (p.modo === 'marca') { if (f < 0.5) { if (p.fora === 'sim' && hash(i, j) < 0.08) ch = '·'; else continue; } else ch = txt[(idx + step) % txt.length]; }
        else {
          const ramp = ramps[p.modo]; let v = f < 0.5 ? (p.fora === 'sim' ? 0.12 * hash(i + step, j) : 0) : 0.25 + dpt * 0.75;
          if (p.modo === 'binario') ch = v < 0.1 ? '' : hash(i + step * 3, j) > 0.5 ? '1' : '0';
          else ch = ramp[Math.min(ramp.length - 1, Math.round(v * (ramp.length - 1)))];
        }
        if (ch && ch !== ' ') g.b.text(x, y, sz * 1.02, ch, idx);
      }
    },
  },

  blend: {
    nome: 'Blend', grupo: 'Traços e texturas',
    params: [
      { k: 'copias', l: 'Cópias', min: 2, max: 60, st: 1, v: 12 },
      { k: 'escala', l: 'Escala da primeira', min: 0, max: 2, st: 0.01, v: 0.2 },
      { k: 'dist', l: 'Deslocamento', min: 0, max: 600, st: 1, v: 0 },
      { k: 'ang', l: 'Direção', min: 0, max: 360, st: 1, v: 45 },
      { k: 'estilo', l: 'Estilo', opt: { cheio: 'Preenchido', linha: 'Contorno' }, v: 'cheio' },
      { k: 'traco', l: 'Traço', min: 0.3, max: 12, st: 0.1, v: 1.5 },
    ],
    gen(g) {
      const { p, m } = g, base = maskContours(m, 0).map((l) => simplify(l.pts, 0.4)); if (!base.length) return;
      const n = Math.round(p.copias), a = ((p.ang + 360 * g.anim.t * (g.anim.spin ? 1 : 0)) * Math.PI) / 180;
      // com deslocamento, a cópia original fica na frente; sem deslocamento, da maior para a menor
      const order = [...Array(n).keys()]; if (p.dist === 0 && p.escala < 1) order.reverse();
      for (const k of order) {
        const t = n === 1 ? 1 : k / (n - 1), s = p.escala + (1 - p.escala) * t, off = p.dist * (1 - t) * g.anim.breath;
        const ox = Math.cos(a) * off, oy = Math.sin(a) * off;
        const subs = base.map((pts) => pts.map((v, i) => (i % 2 ? m.cy + (v - m.cy) * s + oy : m.cx + (v - m.cx) * s + ox)));
        if (p.estilo === 'linha') subs.forEach((sp) => g.b.poly(sp, k, { sw: p.traco, closed: true })); else g.b.path(subs, k, {});
      }
    },
  },

  liquido: {
    nome: 'Líquido', grupo: 'Contemporâneos',
    params: [
      { k: 'esp', l: 'Espaçamento', min: 4, max: 120, st: 1, v: 22 },
      { k: 'amp', l: 'Distorção', min: 0, max: 3, st: 0.01, v: 1 },
      { k: 'escala', l: 'Escala do ruído', min: 0.5, max: 12, st: 0.1, v: 3 },
      { k: 'qtd', l: 'Faixas', min: 2, max: 60, st: 1, v: 18 },
      { k: 'estilo', l: 'Estilo', opt: { faixa: 'Faixas', linha: 'Linhas' }, v: 'faixa' },
      { k: 'traco', l: 'Traço', min: 0.3, max: 20, st: 0.1, v: 3 },
    ],
    gen(g) {
      const { p, m } = g, w = m.mw, h = m.mh, A = p.amp * w * 0.06, fq = p.escala / w;
      const cx = Math.cos(g.anim.t * TAU) * 0.8, cy = Math.sin(g.anim.t * TAU) * 0.8;
      const field = new Float32Array(w * h), inv = 1 / m.s, sg = g.inv ? -1 : 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (vnoise(x * fq + cx, y * fq + cy) - 0.5) * 2 * A, dy = (vnoise(x * fq + 40 + cy, y * fq - 20 + cx) - 0.5) * 2 * A;
        field[y * w + x] = m.d((x + 0.5 + dx) * inv, (y + 0.5 + dy) * inv) * sg;
      }
      const sp = p.esp * g.anim.breath; let idx = 0;
      for (let k = -Math.round(p.qtd / 2); k < p.qtd / 2; k++) {
        const L = (k + g.anim.slide) * sp;
        if (p.estilo === 'faixa') { const a = fieldContours(m, field, L), b = fieldContours(m, field, L + sp / 2); if (a.length || b.length) g.b.path([...a, ...b].map((l) => simplify(l.pts, 0.3)), idx++, {}); }
        else for (const l of fieldContours(m, field, L)) g.b.poly(simplify(l.pts, 0.3), idx++, { sw: p.traco, closed: l.closed });
      }
    },
  },

  esticado: {
    nome: 'Esticado', grupo: 'Contemporâneos',
    params: [
      { k: 'faixa', l: 'Altura da faixa', min: 1, max: 40, st: 0.5, v: 5 },
      { k: 'corte', l: 'Posição do corte', min: 0, max: 1, st: 0.01, v: 0.55 },
      { k: 'ang', l: 'Direção', min: 0, max: 360, st: 1, v: 0 },
      { k: 'vao', l: 'Vão', min: 0, max: 0.9, st: 0.01, v: 0.32 },
      { k: 'comp', l: 'Comprimento', min: 0.05, max: 1.5, st: 0.01, v: 1 },
    ],
    gen(g) {
      const { p, m } = g, ang = g.ang(p.ang), F = frame(g.W, g.H, ang), sp = p.faixa, h = (sp / 2) * (1 - p.vao);
      const [x0, y0, x1, y1] = m.bbox; const ss = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => x * F.ux + y * F.uy);
      const smin = Math.min(...ss), smax = Math.max(...ss);
      const sc = smin + (smax - smin) * clamp(p.corte + (g.anim.on ? 0.15 * Math.sin(g.anim.t * TAU) : 0));
      const len = (F.s1 - F.s0) * p.comp;
      let idx = 0;
      for (let k = Math.floor(F.o0 / sp); k <= F.o1 / sp; k++, idx++) {
        const o = (k + 0.5) * sp;
        for (const [a, b] of runs(g, F, o, 1)) { const e = Math.min(b, sc); if (e > a) g.b.poly([...F.pt(a, o - h), ...F.pt(e, o - h), ...F.pt(e, o + h), ...F.pt(a, o + h)], idx, { closed: true }); }
        const [x, y] = F.pt(sc, o);
        if (g.f(x, y) >= 0.5) g.b.poly([...F.pt(sc, o - h), ...F.pt(sc + len, o - h), ...F.pt(sc + len, o + h), ...F.pt(sc, o + h)], idx, { closed: true });
      }
    },
  },

  desalinhado: {
    nome: 'Desalinhado', grupo: 'Contemporâneos',
    params: [
      { k: 'faixa', l: 'Altura da fatia', min: 2, max: 200, st: 1, v: 26 },
      { k: 'amp', l: 'Deslocamento', min: 0, max: 400, st: 1, v: 60 },
      { k: 'ang', l: 'Direção', min: 0, max: 180, st: 1, v: 0 },
      { k: 'vao', l: 'Vão', min: 0, max: 0.9, st: 0.01, v: 0.1 },
      { k: 'ritmo', l: 'Ritmo', opt: { aleatorio: 'Aleatório', alternado: 'Alternado', onda: 'Onda', escada: 'Escada' }, v: 'aleatorio' },
    ],
    gen(g) {
      const { p } = g, F = frame(g.W, g.H, g.ang(p.ang)), sp = p.faixa, h = (sp / 2) * (1 - p.vao);
      let idx = 0; const n = Math.ceil((F.o1 - F.o0) / sp);
      for (let k = Math.floor(F.o0 / sp); k <= F.o1 / sp; k++, idx++) {
        const o = (k + 0.5) * sp; let sh;
        if (p.ritmo === 'alternado') sh = k % 2 ? 1 : -1;
        else if (p.ritmo === 'onda') sh = Math.sin((k / n) * TAU * 2 + g.anim.wave);
        else if (p.ritmo === 'escada') sh = ((k % 6) - 2.5) / 2.5;
        else sh = (hash(k, g.seed) - 0.5) * 2;
        sh *= p.amp * g.anim.breath * (g.anim.on && p.ritmo !== 'onda' ? Math.sin(g.anim.t * TAU + hash(k, 9) * TAU) : 1);
        for (const [a, b] of runs(g, F, o, 1)) g.b.poly([...F.pt(a + sh, o - h), ...F.pt(b + sh, o - h), ...F.pt(b + sh, o + h), ...F.pt(a + sh, o + h)], idx, { closed: true });
      }
    },
  },

  aneis: {
    nome: 'Anéis', grupo: 'Op art e geométricos',
    params: [
      { k: 'esp', l: 'Espaçamento', min: 4, max: 140, st: 1, v: 24 },
      { k: 'fora', l: 'Espessura fora', min: 0, max: 1, st: 0.01, v: 0.15 },
      { k: 'dentro', l: 'Espessura dentro', min: 0, max: 1, st: 0.01, v: 0.85 },
      { k: 'desloc', l: 'Deslocamento dentro', min: -2, max: 2, st: 0.01, v: 0 },
      { k: 'cx', l: 'Centro X', min: -0.5, max: 0.5, st: 0.01, v: 0 },
      { k: 'cy', l: 'Centro Y', min: -0.5, max: 0.5, st: 0.01, v: 0 },
      { k: 'suave', l: 'Suavidade da borda', min: 0.5, max: 80, st: 0.5, v: 2 },
    ],
    gen(g) {
      const { p, m } = g, sp = p.esp, br = g.anim.breath, cx = m.cx + p.cx * g.W, cy = m.cy + p.cy * g.H;
      const R = Math.hypot(Math.max(cx, g.W - cx), Math.max(cy, g.H - cy)) + sp;
      let idx = 0;
      for (let k = 0; k * sp < R + sp; k++, idx++) {
        const r = (k + g.anim.slide) * sp; if (r <= 0) continue;
        const n = Math.max(36, Math.ceil((TAU * r) / 3)); let outer = [], inner = [], segs = [], full = true;
        const flush = () => { if (outer.length >= 4) segs.push(outer.concat(rev(inner))); outer = []; inner = []; };
        for (let j = 0; j <= n; j++) {
          const a = (j / n) * TAU, c = Math.cos(a), s = Math.sin(a), f = g.f(cx + c * r, cy + s * r);
          const hh = (sp / 2) * (p.fora + (p.dentro - p.fora) * f) * (f > 0.01 ? br : 1), rr = r + f * p.desloc * sp;
          if (hh > 0.08) { outer.push(cx + c * (rr + hh), cy + s * (rr + hh)); inner.push(cx + c * Math.max(0, rr - hh), cy + s * Math.max(0, rr - hh)); }
          else { full = false; flush(); }
        }
        if (full) g.b.path([simplify(outer, 0.3), simplify(inner, 0.3)], idx, { cx, cy: cy - r });
        else { flush(); segs.forEach((sg) => g.b.poly(simplify(sg, 0.3), idx, { closed: true })); }
      }
    },
  },

  solido: {
    nome: 'Sólido', grupo: 'Traços e texturas',
    params: [
      { k: 'expandir', l: 'Expandir', min: -60, max: 200, st: 1, v: 0 },
      { k: 'estilo', l: 'Estilo', opt: { cheio: 'Preenchido', linha: 'Contorno' }, v: 'cheio' },
      { k: 'traco', l: 'Traço', min: 0.3, max: 40, st: 0.1, v: 4 },
      { k: 'dx', l: 'Deslocar X', min: -300, max: 300, st: 1, v: 0 },
      { k: 'dy', l: 'Deslocar Y', min: -300, max: 300, st: 1, v: 0 },
    ],
    gen(g) {
      const { p, m } = g; let L = p.expandir * g.anim.breath;
      const c = maskContours(m, g.inv ? -L : L).map((l) => simplify(l.pts, 0.3).map((v, i) => v + (i % 2 ? p.dy : p.dx)));
      if (!c.length) return;
      if (g.inv) c.push([0, 0, g.W, 0, g.W, g.H, 0, g.H]);
      if (p.estilo === 'linha') c.forEach((s) => g.b.poly(s, 0, { sw: p.traco, closed: true })); else g.b.path(c, 0, {});
    },
  },
};

// ---------------- Estilos prontos ----------------
// Cada estilo: [efeito, nome curto, parâmetros, extras da camada]
const S = (e, n, p, x = {}) => ({ e, n, p, x });
export const STYLES = [
  S('listras', '01', { esp: 22, fora: 0.18, dentro: 0.82 }),
  S('listras', '02', { esp: 12, fora: 0.05, dentro: 0.95, ang: 90 }),
  S('listras', '03', { esp: 30, fora: 0.5, dentro: 0.5, modo: 'deslocar', amp: 0.5 }),
  S('listras', '04', { esp: 16, modo: 'ondular', dentro: 0.55, amp: 1.2, onda: 60 }),
  S('listras', '05', { esp: 10, modo: 'rastro', dentro: 0.6, amp: 0.7 }),
  S('listras', '06', { esp: 14, modo: 'fatiado', dentro: 0.7, amp: 0.8 }),
  S('listras', '07', { esp: 40, fora: 0.06, dentro: 0.94, ang: 45, suave: 30 }),
  S('listras', '08', { esp: 18, fora: 0.35, dentro: 0.08, ang: 0 }),
  S('listras', '09', { esp: 8, fora: 0, dentro: 0.7, ang: 135 }),
  S('listras', '10', { esp: 26, modo: 'deslocar', dentro: 0.4, amp: 1, ang: 90 }, { colorMode: 'alternada' }),
  S('listras', '11', { esp: 20, modo: 'rastro', dentro: 0.85, amp: 1.4, ang: 180 }, { colorMode: 'gradiente' }),
  S('listras', '12', { esp: 12, modo: 'ondular', dentro: 0.5, amp: 2, onda: 30, ang: 90 }),
  S('listras', '13', { esp: 34, fora: 0.12, dentro: 0.88, suave: 60 }, { aesthetic: 'organico' }),
  S('listras', '14', { esp: 9, modo: 'fatiado', dentro: 0.9, amp: 2.2, ang: 90 }, { colorMode: 'alternada' }),
  S('pontos', '01', { esp: 20, fora: 0.12, dentro: 0.9 }),
  S('pontos', '02', { esp: 14, grade: 'hex', fora: 0.08, dentro: 1.05 }),
  S('pontos', '03', { esp: 24, modo: 'lente', amp: 1.4, fora: 0.25, dentro: 0.85 }),
  S('pontos', '04', { esp: 12, modo: 'borda', amp: 1.2, fora: 0.06, dentro: 1 }),
  S('pontos', '05', { esp: 18, grade: 'radial', fora: 0.15, dentro: 0.95 }),
  S('pontos', '06', { esp: 22, modo: 'gradiente', amp: 0.7, fora: 0.05, dentro: 1.3 }, { aesthetic: 'quadrado' }),
  S('pontos', '07', { esp: 26, fora: 0, dentro: 1, ang: 45 }, { aesthetic: 'pontudo' }),
  S('pontos', '08', { esp: 28, fora: 0.2, dentro: 0.95 }, { aesthetic: 'estrela', colorMode: 'aleatoria' }),
  S('pontos', '09', { esp: 32, fora: 0, dentro: 1.1 }, { aesthetic: 'floral' }),
  S('pontos', '10', { esp: 16, fora: 0.9, dentro: 0.15, suave: 20 }),
  S('pontos', '11', { esp: 20, grade: 'diagonal', fora: 0, dentro: 0.9 }, { aesthetic: 'anel' }),
  S('pontos', '12', { esp: 10, modo: 'lente', amp: 2.5, grade: 'hex', fora: 0.3, dentro: 0.9 }),
  S('pontos', '13', { esp: 30, fora: 0.1, dentro: 1.2, suave: 50 }, { aesthetic: 'organico', colorMode: 'gradiente' }),
  S('pontos', '14', { esp: 24, grade: 'radial', modo: 'borda', amp: 2, fora: 0.05, dentro: 1 }, { aesthetic: 'gota' }),
  S('pontos', '15', { esp: 22, fora: 0, dentro: 1 }, { aesthetic: 'rabisco' }),
  S('pontos', '16', { esp: 18, fora: 0.15, dentro: 1 }, { aesthetic: 'cruz' }),
  S('linhas', '01', { esp: 14, amp: 1.4, traco: 2.4, suave: 18 }),
  S('linhas', '02', { esp: 10, modo: 'senoide', amp: 1.2, onda: 30, traco: 2 }),
  S('linhas', '03', { esp: 12, modo: 'zigue', amp: 1, onda: 18, traco: 1.6 }),
  S('linhas', '04', { esp: 20, modo: 'degrau', amp: 0.8, onda: 50, traco: 3 }),
  S('linhas', '05', { esp: 8, amp: -2.5, traco: 1.2, suave: 40, ang: 90 }),
  S('linhas', '06', { esp: 16, amp: 3, traco: 5, suave: 60 }, { colorMode: 'gradiente' }),
  S('contornos', '01', { modo: 'eco', esp: 18, qtd: 14, traco: 3 }),
  S('contornos', '02', { modo: 'dentro', esp: 10, qtd: 30, traco: 2, solido: 'nao' }),
  S('contornos', '03', { modo: 'ambos', estilo: 'faixa', esp: 24, qtd: 20, traco: 12, solido: 'nao' }, { colorMode: 'alternada' }),
  S('contornos', '04', { modo: 'eco', estilo: 'faixa', esp: 30, qtd: 12, traco: 15 }),
  S('contornos', '05', { modo: 'eco', esp: 8, qtd: 40, traco: 1 }, { colorMode: 'gradiente' }),
  S('contornos', '06', { modo: 'ambos', esp: 14, qtd: 24, traco: 4, solido: 'nao' }, { aesthetic: 'rabisco' }),
  S('moire', '01', { modo: 'linhas', esp: 9, giro: 12, traco: 3 }),
  S('moire', '02', { modo: 'circulos', esp: 8, desloc: 60, traco: 3 }),
  S('moire', '03', { modo: 'linhas', esp: 6, giro: 90, traco: 2.4, ang: 45 }),
  S('moire', '04', { modo: 'circulos', esp: 14, desloc: 160, traco: 6 }, { colorMode: 'alternada' }),
  S('modulos', '01', { tipo: 'quartos', esp: 36 }),
  S('modulos', '02', { tipo: 'truchet', esp: 30, traco: 5 }),
  S('modulos', '03', { tipo: 'triangulos', esp: 28 }, { colorMode: 'aleatoria' }),
  S('modulos', '04', { tipo: 'semicirculos', esp: 40, vao: 0.06 }),
  S('modulos', '05', { tipo: 'alvo', esp: 44, traco: 4 }),
  S('modulos', '06', { tipo: 'mix', esp: 32, vao: 0.03 }, { colorMode: 'aleatoria' }),
  S('constelacao', '01', { qtd: 260, dist: 60 }),
  S('constelacao', '02', { qtd: 700, dist: 34, traco: 0.6, ponto: 1.6 }),
  S('constelacao', '03', { qtd: 120, dist: 120, traco: 1.4, ponto: 5 }, { colorMode: 'aleatoria' }),
  S('pixels', '01', { esp: 18, vao: 0.08, ruido: 0.1 }),
  S('pixels', '02', { esp: 10, vao: 0, ruido: 0.4 }, { colorMode: 'aleatoria' }),
  S('pixels', '03', { esp: 26, vao: 0.15, var: 0.6 }, { aesthetic: 'arredondado' }),
  S('pixels', '04', { esp: 40, vao: 0.05, ruido: 0.6 }, { colorMode: 'aleatoria' }),
  S('malha', '01', { modo: 'bolha', esp: 24, amp: 0.5 }),
  S('malha', '02', { modo: 'borda', esp: 18, amp: 1 }),
  S('malha', '03', { modo: 'funil', esp: 20, amp: 1.4, dir: 'h' }),
  S('malha', '04', { modo: 'bolha', esp: 12, amp: -0.4, traco: 1, dir: 'v' }),
  S('pontilhismo', '01', { qtd: 5000 }),
  S('pontilhismo', '02', { qtd: 14000, rmin: 0.6, rmax: 1.6, borda: 0.6 }),
  S('pontilhismo', '03', { qtd: 1600, rmin: 3, rmax: 9, borda: 0.1 }, { colorMode: 'aleatoria' }),
  S('pontilhismo', '04', { qtd: 4000, rmin: 1, rmax: 4, fora: 0.12 }, { aesthetic: 'quadrado' }),
  S('fluxo', '01', { campo: 'contorno', onde: 'tudo', esp: 12 }),
  S('fluxo', '02', { campo: 'ruido', onde: 'dentro', esp: 8, passos: 120 }),
  S('fluxo', '03', { campo: 'misto', onde: 'fora', esp: 10, passos: 160 }),
  S('fluxo', '04', { campo: 'radial', onde: 'tudo', esp: 14, passos: 60, traco: 2 }, { colorMode: 'gradiente' }),
  S('gravura', '01', { esp: 8, ang: 30 }),
  S('gravura', '02', { esp: 6, ang: 0, amp: 0.8, onda: 60, cruz: 'sim' }),
  S('gravura', '03', { esp: 12, ang: 90, prof: 0.3, amp: 0 }),
  S('gravura', '04', { esp: 5, ang: 45, base: 0, max: 1, prof: 1 }),
  S('gravura', '05', { esp: 10, ang: 15, amp: 1.4, onda: 40 }, { aesthetic: 'organico' }),
  S('gravura', '06', { esp: 7, ang: 60, cruz: 'sim', prof: 0.9 }),
  S('guilloche', '01', { copias: 36, petalas: 7 }),
  S('guilloche', '02', { aneis: 3, copias: 60, petalas: 12, amp: 0.2, raio: 0.9, traco: 0.6, onde: 'tudo' }),
  S('guilloche', '03', { aneis: 2, copias: 24, petalas: 5, amp: 0.5, p2: 9, a2: 0.15, onde: 'fora', raio: 1.4 }),
  S('guilloche', '04', { aneis: 10, copias: 30, petalas: 18, amp: 0.12, traco: 0.8 }, { colorMode: 'gradiente' }),
  S('ascii', '01', { modo: 'rampa', esp: 16 }),
  S('ascii', '02', { modo: 'marca', esp: 14 }),
  S('ascii', '03', { modo: 'binario', esp: 12, fora: 'sim' }),
  S('ascii', '04', { modo: 'blocos', esp: 18 }),
  S('blend', '01', { copias: 12, escala: 0.2 }, { colorMode: 'gradiente' }),
  S('blend', '02', { copias: 24, escala: 1, dist: 160, ang: 45 }, { colorMode: 'gradiente' }),
  S('blend', '03', { copias: 18, escala: 0.6, dist: 90, ang: 300, estilo: 'linha' }),
  S('blend', '04', { copias: 8, escala: 1, dist: 60, ang: 135 }, { colorMode: 'alternada' }),
  S('liquido', '01', { esp: 22, amp: 1 }, { colorMode: 'alternada' }),
  S('liquido', '02', { esp: 14, amp: 2, escala: 5, estilo: 'linha', traco: 2 }),
  S('liquido', '03', { esp: 36, amp: 0.6, escala: 2, qtd: 24 }, { colorMode: 'gradiente' }),
  S('esticado', '01', { faixa: 3, corte: 0.55 }),
  S('esticado', '02', { faixa: 6, corte: 0.4, ang: 90, vao: 0.3 }),
  S('esticado', '03', { faixa: 2, corte: 0.7, ang: 180, comp: 0.6 }, { colorMode: 'gradiente' }),
  S('desalinhado', '01', { faixa: 26, amp: 60 }),
  S('desalinhado', '02', { faixa: 12, amp: 40, ritmo: 'onda' }),
  S('desalinhado', '03', { faixa: 40, amp: 120, ritmo: 'alternado', ang: 90 }, { colorMode: 'alternada' }),
  S('desalinhado', '04', { faixa: 18, amp: 30, ritmo: 'escada', vao: 0.25 }),
  S('aneis', '01', { esp: 24, fora: 0.15, dentro: 0.85 }),
  S('aneis', '02', { esp: 14, fora: 0.5, dentro: 0.5, desloc: 0.6 }),
  S('aneis', '03', { esp: 30, fora: 0, dentro: 0.9, suave: 20 }, { colorMode: 'alternada' }),
  S('aneis', '04', { esp: 10, fora: 0.75, dentro: 0.1 }),
  S('solido', '01', { expandir: 0 }),
  S('solido', '02', { expandir: 20, estilo: 'linha', traco: 3 }),
  S('solido', '03', { expandir: 0, dx: 24, dy: 24 }),
  S('solido', '04', { expandir: 40 }, { aesthetic: 'organico' }),
  S('solido', '05', { expandir: 8, estilo: 'linha', traco: 10 }, { aesthetic: 'rabisco' }),
  S('linhas', '07', { esp: 6, modo: 'senoide', amp: 0.8, onda: 14, traco: 1 }),
  S('linhas', '08', { esp: 24, amp: 2.2, traco: 8, suave: 80, ang: 45 }, { colorMode: 'alternada' }),
  S('contornos', '07', { modo: 'dentro', estilo: 'faixa', esp: 16, qtd: 30, traco: 8, solido: 'nao' }, { colorMode: 'gradiente' }),
  S('contornos', '08', { modo: 'eco', esp: 40, qtd: 8, traco: 20, estilo: 'faixa' }, { colorMode: 'alternada', aesthetic: 'organico' }),
  S('moire', '05', { modo: 'linhas', esp: 5, giro: 4, traco: 2.5 }),
  S('moire', '06', { modo: 'circulos', esp: 6, desloc: 20, traco: 2.6 }),
  S('moire', '07', { modo: 'linhas', esp: 12, giro: -30, traco: 5, ang: 90 }, { colorMode: 'alternada' }),
  S('modulos', '07', { tipo: 'quartos', esp: 18, vao: 0 }, { colorMode: 'alternada' }),
  S('modulos', '08', { tipo: 'truchet', esp: 60, traco: 12 }, { colorMode: 'gradiente' }),
  S('constelacao', '04', { qtd: 500, dist: 50, traco: 0.8, ponto: 0 }),
  S('constelacao', '05', { qtd: 80, dist: 200, traco: 0.5, ponto: 8 }, { aesthetic: 'estrela' }),
  S('constelacao', '06', { qtd: 900, dist: 22, traco: 1.2, ponto: 2.2 }, { colorMode: 'gradiente' }),
  S('pixels', '05', { esp: 6, vao: 0.1, ruido: 0.2 }),
  S('pixels', '06', { esp: 30, vao: 0.2, var: 0.4 }, { aesthetic: 'circulo', colorMode: 'aleatoria' }),
  S('malha', '05', { modo: 'borda', esp: 10, amp: -1.2, traco: 0.8 }),
  S('malha', '06', { modo: 'bolha', esp: 30, amp: 0.9, traco: 3, dir: 'h' }, { colorMode: 'gradiente' }),
  S('pontilhismo', '05', { qtd: 9000, rmin: 0.8, rmax: 2.4, borda: 0.9, fora: 0 }),
  S('pontilhismo', '06', { qtd: 2500, rmin: 2, rmax: 6, borda: 0.2 }, { aesthetic: 'estrela', colorMode: 'aleatoria' }),
  S('fluxo', '05', { campo: 'contorno', onde: 'fora', esp: 7, passos: 220, traco: 0.8 }),
  S('fluxo', '06', { campo: 'ruido', onde: 'tudo', esp: 18, passos: 40, traco: 3, escala: 8 }, { colorMode: 'aleatoria' }),
  S('guilloche', '05', { aneis: 12, copias: 16, petalas: 9, amp: 0.3, traco: 0.7, onde: 'dentro' }),
  S('guilloche', '06', { aneis: 4, copias: 48, petalas: 24, amp: 0.08, raio: 1.6, traco: 0.5, onde: 'fora' }, { colorMode: 'alternada' }),
  S('ascii', '05', { modo: 'marca', esp: 22, fora: 'sim' }, { colorMode: 'aleatoria' }),
  S('ascii', '06', { modo: 'rampa', esp: 9, prof: 0.9 }, { colorMode: 'gradiente' }),
  S('blend', '05', { copias: 40, escala: 0.05, estilo: 'linha', traco: 0.8 }),
  S('blend', '06', { copias: 6, escala: 1, dist: 220, ang: 90 }, { colorMode: 'gradiente' }),
  S('liquido', '04', { esp: 10, amp: 2.4, escala: 6, qtd: 40, estilo: 'linha', traco: 1.2 }),
  S('liquido', '05', { esp: 50, amp: 1.5, escala: 1.5, qtd: 12 }, { colorMode: 'alternada', aesthetic: 'organico' }),
  S('liquido', '06', { esp: 18, amp: 0.4, escala: 8, qtd: 30 }, { colorMode: 'gradiente' }),
  S('esticado', '04', { faixa: 8, corte: 0.5, vao: 0.4, ang: 270 }, { colorMode: 'alternada' }),
  S('esticado', '05', { faixa: 1.5, corte: 0.8, comp: 0.4, ang: 45 }),
  S('esticado', '06', { faixa: 4, corte: 0.3, vao: 0.25, ang: 90 }, { colorMode: 'gradiente' }),
  S('desalinhado', '05', { faixa: 8, amp: 20, ritmo: 'aleatorio', vao: 0.35, ang: 90 }),
  S('desalinhado', '06', { faixa: 60, amp: 200, ritmo: 'onda', vao: 0.05 }, { colorMode: 'gradiente' }),
  S('aneis', '05', { esp: 8, fora: 0.25, dentro: 0.6, desloc: 1.2 }),
  S('aneis', '06', { esp: 40, fora: 0.05, dentro: 0.95, cx: -0.3, cy: -0.3 }),
  S('aneis', '07', { esp: 18, fora: 0, dentro: 0.7, suave: 40 }, { aesthetic: 'organico', colorMode: 'gradiente' }),
];

export function defaultParams(effect) {
  const o = {}; for (const p of EFFECTS[effect].params) o[p.k] = p.v; return o;
}

// Sorteia ajustes do efeito (mantém conteúdo e cores)
export function randomizeParams(effect, current, r) {
  const o = { ...current };
  for (const p of EFFECTS[effect].params) {
    if (p.opt) { if (r() < 0.5) { const ks = Object.keys(p.opt); o[p.k] = ks[Math.floor(r() * ks.length)]; } continue; }
    if (p.k === 'suave' && r() < 0.6) continue;
    const span = p.max - p.min, base = current[p.k] ?? p.v;
    let v = r() < 0.5 ? p.min + r() * span : base + (r() - 0.5) * span * 0.5;
    v = Math.min(p.max, Math.max(p.min, v));
    if (/esp|faixa|qtd|copias/.test(p.k)) v = Math.min(p.max, Math.max(p.min, base * (0.5 + r() * 1.2)));
    o[p.k] = Math.round(v / p.st) * p.st;
  }
  return o;
}
