// Primitivas vetoriais -> Canvas 2D e SVG. O Builder aplica cor e acabamento (estética).

export const AESTHETICS = {
  circulo: 'Redondo', quadrado: 'Reto', arredondado: 'Arredondado', pontudo: 'Pontudo', estrela: 'Estrela',
  floral: 'Floral', cruz: 'Cruz', organico: 'Orgânico', rabisco: 'Rabisco', rasgado: 'Papel rasgado', gota: 'Gota', anel: 'Anel',
};
export const COLOR_MODES = { unica: 'Uma cor', alternada: 'Alternada', aleatoria: 'Aleatória', gradiente: 'Gradiente' };
export const BLENDS = {
  'source-over': 'Normal', multiply: 'Multiplicar', screen: 'Tela', overlay: 'Sobrepor', darken: 'Escurecer',
  lighten: 'Clarear', difference: 'Diferença', exclusion: 'Exclusão', 'color-dodge': 'Subexposição', 'soft-light': 'Luz suave',
};

export function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function hash(i, j = 0) { let n = (i | 0) * 374761393 + (j | 0) * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }

export class Builder {
  constructor(layer, palette, W, H) {
    this.items = []; this.W = W; this.H = H; this.layer = layer;
    this.cols = (layer.colors?.length ? layer.colors : [0]).map((i) => palette[i % palette.length] || '#000');
    this.mode = layer.colorMode || 'unica';
    this.aes = layer.aesthetic || 'circulo';
    this.seed = layer.seed || 1;
    this.rgbs = this.cols.map(hexToRgb);
    const ang = ((layer.gradAngle ?? 90) * Math.PI) / 180; this.gx = Math.cos(ang); this.gy = Math.sin(ang);
    this.n = 0;
  }
  color(i, x, y) {
    const c = this.cols;
    if (c.length === 1 || this.mode === 'unica') return c[0];
    if (this.mode === 'alternada') return c[((i % c.length) + c.length) % c.length];
    if (this.mode === 'aleatoria') return c[Math.floor(hash(i, this.seed) * c.length) % c.length];
    // gradiente ao longo do eixo
    const L = Math.abs(this.gx) * this.W + Math.abs(this.gy) * this.H;
    let t = ((x - this.W / 2) * this.gx + (y - this.H / 2) * this.gy) / L + 0.5; t = Math.min(1, Math.max(0, t)) * (c.length - 1);
    const k = Math.min(c.length - 2, Math.floor(t)), f = t - k, a = this.rgbs[k], b = this.rgbs[k + 1];
    return toHex(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
  }
  // ponto com o acabamento escolhido
  dot(x, y, r, i, rot = 0) {
    if (r <= 0.15) return;
    const col = this.color(i, x, y), a = this.aes;
    switch (a) {
      case 'circulo': this.items.push({ k: 'c', x, y, r, f: col }); return;
      case 'quadrado': this.items.push({ k: 'r', x: x - r, y: y - r, w: r * 2, h: r * 2, rot, f: col }); return;
      case 'arredondado': this.items.push({ k: 'r', x: x - r, y: y - r, w: r * 2, h: r * 2, rr: r * 0.45, rot, f: col }); return;
      case 'anel': this.items.push({ k: 'c', x, y, r: r * 0.78, f: col, sw: r * 0.44 }); return;
    }
    const pts = [];
    const push = (n, fr) => { for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2 + rot; const rr = r * fr(t, k); pts.push(x + Math.cos(t) * rr, y + Math.sin(t) * rr); } };
    switch (a) {
      case 'pontudo': push(4, () => 1.15); break;
      case 'estrela': push(10, (t, k) => (k % 2 ? 0.42 : 1.2)); break;
      case 'cruz': push(12, (t, k) => [1.1, 0.45, 0.45][k % 3]); break;
      case 'floral': push(40, (t) => 0.62 + 0.42 * Math.abs(Math.cos(2.5 * (t - rot)))); break;
      case 'gota': push(24, (t) => 0.75 + 0.45 * Math.max(0, Math.cos(t - rot)) ** 3); break;
      case 'organico': { const h1 = hash(i, 3) * 6, h2 = hash(i, 5) * 6; push(18, (t) => 0.9 + 0.12 * Math.sin(3 * t + h1) + 0.08 * Math.cos(2 * t + h2)); break; }
      case 'rasgado': push(22, (t, k) => 0.8 + 0.35 * hash(i * 31 + k, 7)); break;
      case 'rabisco': {
        const sp = []; const n = 14; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 4; const rr = r * (0.3 + 0.6 * (k / n)); sp.push(x + Math.cos(t + i) * rr, y + Math.sin(t + i) * rr * 0.8); }
        this.items.push({ k: 'p', d: [sp], f: col, sw: Math.max(0.6, r * 0.28), open: true }); return;
      }
      default: push(16, () => 1);
    }
    this.items.push({ k: 'p', d: [pts], f: col });
  }
  rect(x, y, w, h, i, rot = 0) {
    const col = this.color(i, x + w / 2, y + h / 2);
    if (this.aes === 'arredondado' || this.aes === 'circulo') this.items.push({ k: 'r', x, y, w, h, rr: Math.min(w, h) / 2, rot, f: col });
    else if (['organico', 'rasgado', 'rabisco'].includes(this.aes)) this.poly([x, y, x + w, y, x + w, y + h, x, y + h], i, { closed: true, cx: x + w / 2, cy: y + h / 2 });
    else this.items.push({ k: 'r', x, y, w, h, rot, f: col });
  }
  // polígono fechado (preenchido) ou linha aberta (traço). Aplica jitter de estética em linhas.
  poly(pts, i, o = {}) {
    if (pts.length < 4) return;
    pts = this.finish(pts, i, o.closed !== false && !o.sw);
    const col = this.color(i, o.cx ?? pts[0], o.cy ?? pts[1]);
    this.items.push({ k: 'p', d: [pts], f: col, sw: o.sw, open: !!o.sw && !o.closed });
  }
  path(subs, i, o = {}) {
    if (!subs.length) return;
    subs = subs.map((s) => this.finish(s, i, !o.sw));
    const col = this.color(i, o.cx ?? subs[0][0], o.cy ?? subs[0][1]);
    this.items.push({ k: 'p', d: subs, f: col, sw: o.sw, eo: o.evenodd !== false, open: !!o.sw && !o.closed });
  }
  text(x, y, size, ch, i) { this.items.push({ k: 't', x, y, s: size, ch, f: this.color(i, x, y) }); }
  finish(pts, i, closed) {
    const a = this.aes;
    if (a !== 'organico' && a !== 'rabisco' && a !== 'rasgado') return pts;
    const out = new Array(pts.length);
    const amp = a === 'organico' ? 2.2 : a === 'rabisco' ? 1.6 : 1.2;
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k], y = pts[k + 1];
      let dx, dy;
      if (a === 'organico') { dx = Math.sin(y * 0.031 + i) * amp + Math.sin(x * 0.017) * amp; dy = Math.cos(x * 0.029 + i) * amp; }
      else if (a === 'rabisco') { dx = (hash(k, i) - 0.5) * amp * 2; dy = (hash(k + 1, i) - 0.5) * amp * 2; }
      else { dx = (hash(k, i + 9) - 0.5) * amp * 3; dy = (hash(k + 7, i) - 0.5) * amp * 3; }
      out[k] = x + dx; out[k + 1] = y + dy;
    }
    return out;
  }
}

// ---------- Canvas ----------
export function drawItems(ctx, items) {
  for (const it of items) {
    if (it.k === 'c') {
      ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      if (it.sw) { ctx.strokeStyle = it.f; ctx.lineWidth = it.sw; ctx.stroke(); } else { ctx.fillStyle = it.f; ctx.fill(); }
    } else if (it.k === 'r') {
      ctx.fillStyle = it.f;
      if (it.rot) { ctx.save(); ctx.translate(it.x + it.w / 2, it.y + it.h / 2); ctx.rotate(it.rot); ctx.beginPath(); rr(ctx, -it.w / 2, -it.h / 2, it.w, it.h, it.rr || 0); ctx.fill(); ctx.restore(); }
      else { ctx.beginPath(); rr(ctx, it.x, it.y, it.w, it.h, it.rr || 0); ctx.fill(); }
    } else if (it.k === 'p') {
      ctx.beginPath();
      for (const s of it.d) { ctx.moveTo(s[0], s[1]); for (let k = 2; k < s.length; k += 2) ctx.lineTo(s[k], s[k + 1]); if (!it.open) ctx.closePath(); }
      if (it.sw) { ctx.strokeStyle = it.f; ctx.lineWidth = it.sw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
      else { ctx.fillStyle = it.f; ctx.fill(it.eo ? 'evenodd' : 'nonzero'); }
    } else if (it.k === 't') {
      ctx.fillStyle = it.f; ctx.font = `700 ${it.s}px "Space Mono", ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.ch, it.x, it.y);
    }
  }
}
function rr(ctx, x, y, w, h, r) { if (!r) return ctx.rect(x, y, w, h); r = Math.min(r, w / 2, h / 2); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// ---------- SVG ----------
const n2 = (v) => Math.round(v * 100) / 100;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function itemsToSVG(items) {
  const out = [];
  for (const it of items) {
    if (it.k === 'c') out.push(it.sw ? `<circle cx="${n2(it.x)}" cy="${n2(it.y)}" r="${n2(it.r)}" fill="none" stroke="${it.f}" stroke-width="${n2(it.sw)}"/>` : `<circle cx="${n2(it.x)}" cy="${n2(it.y)}" r="${n2(it.r)}" fill="${it.f}"/>`);
    else if (it.k === 'r') {
      const tr = it.rot ? ` transform="rotate(${n2((it.rot * 180) / Math.PI)} ${n2(it.x + it.w / 2)} ${n2(it.y + it.h / 2)})"` : '';
      out.push(`<rect x="${n2(it.x)}" y="${n2(it.y)}" width="${n2(it.w)}" height="${n2(it.h)}"${it.rr ? ` rx="${n2(it.rr)}"` : ''} fill="${it.f}"${tr}/>`);
    } else if (it.k === 'p') {
      let d = '';
      for (const s of it.d) { d += 'M' + n2(s[0]) + ' ' + n2(s[1]); for (let k = 2; k < s.length; k += 2) d += 'L' + n2(s[k]) + ' ' + n2(s[k + 1]); if (!it.open) d += 'Z'; }
      out.push(it.sw ? `<path d="${d}" fill="none" stroke="${it.f}" stroke-width="${n2(it.sw)}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${d}" fill="${it.f}"${it.eo ? ' fill-rule="evenodd"' : ''}/>`);
    } else if (it.k === 't') out.push(`<text x="${n2(it.x)}" y="${n2(it.y)}" font-size="${n2(it.s)}" font-family="Space Mono, monospace" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${it.f}">${esc(it.ch)}</text>`);
  }
  return out.join('\n');
}

// Simplificação Ramer-Douglas-Peucker em array plano
export function simplify(p, eps = 0.35) {
  const n = p.length / 2; if (n < 3) return p;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-6 ? Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay) : Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1]);
  return out;
}
