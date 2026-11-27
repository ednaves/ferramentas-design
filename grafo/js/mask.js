// Conteúdo (texto, arquivo, desenho, forma) -> máscara de cobertura + campo de distância assinado (SDF)

export const FONTS = [
  'Archivo Black', 'Inter', 'Space Grotesk', 'Bebas Neue', 'Playfair Display',
  'DM Serif Display', 'Syne', 'Unbounded', 'Rubik Mono One', 'Pacifico', 'Fraunces', 'Major Mono Display',
];

// Formas prontas em coordenadas unitárias [-1, 1]
export const SHAPES = {
  circulo: 'Círculo', quadrado: 'Quadrado', triangulo: 'Triângulo', estrela: 'Estrela', flor: 'Flor',
  coracao: 'Coração', gota: 'Gota', anel: 'Anel', cruz: 'Cruz', blob: 'Blob', raio: 'Raio', arco: 'Arco',
};

export function shapePath(name) {
  const p = new Path2D();
  const poly = (pts) => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); };
  const radial = (n, f) => {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; const r = f(a); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    poly(pts);
  };
  switch (name) {
    case 'circulo': p.arc(0, 0, 1, 0, Math.PI * 2); break;
    case 'quadrado': p.rect(-0.85, -0.85, 1.7, 1.7); break;
    case 'triangulo': poly([[0, -1], [0.95, 0.75], [-0.95, 0.75]]); break;
    case 'estrela': { const pts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 0.45 : 1; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(pts); break; }
    case 'flor': radial(360, (a) => 0.72 + 0.28 * Math.cos(6 * (a + Math.PI / 2))); break;
    case 'blob': radial(360, (a) => 0.8 + 0.12 * Math.sin(3 * a + 0.6) + 0.08 * Math.cos(5 * a + 1.3)); break;
    case 'coracao': {
      const pts = [];
      for (let i = 0; i < 200; i++) { const t = (i / 200) * Math.PI * 2; const x = 16 * Math.sin(t) ** 3; const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); pts.push([x / 17, y / 17 - 0.05]); }
      poly(pts); break;
    }
    case 'gota': { const pts = []; for (let i = 0; i < 200; i++) { const t = (i / 200) * Math.PI * 2; const x = Math.sin(t) * (1 - Math.cos(t)) * 0.55; const y = -Math.cos(t) * 0.95; pts.push([x * 1.3, y]); } poly(pts); break; }
    case 'anel': p.arc(0, 0, 1, 0, Math.PI * 2); p.moveTo(0.55, 0); p.arc(0, 0, 0.55, 0, Math.PI * 2, true); break;
    case 'cruz': poly([[-0.3, -1], [0.3, -1], [0.3, -0.3], [1, -0.3], [1, 0.3], [0.3, 0.3], [0.3, 1], [-0.3, 1], [-0.3, 0.3], [-1, 0.3], [-1, -0.3], [-0.3, -0.3]]); break;
    case 'raio': poly([[0.15, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.25, 1], [0.6, -0.2], [0.05, -0.2], [0.35, -1]]); break;
    case 'arco': p.arc(0, 0.35, 1, Math.PI, 0); p.lineTo(0.45, 0.35); p.arc(0, 0.35, 0.45, 0, Math.PI, true); p.closePath(); break;
    default: p.arc(0, 0, 1, 0, Math.PI * 2);
  }
  return p;
}

// Prepara um SVG enviado para ter width/height explícitos (senão o <img> pode ter tamanho 0)
export function normalizeSVG(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg) throw new Error('SVG inválido');
  let vb = svg.getAttribute('viewBox');
  let w = parseFloat(svg.getAttribute('width')), h = parseFloat(svg.getAttribute('height'));
  if (!vb) vb = `0 0 ${w || 1000} ${h || 1000}`, svg.setAttribute('viewBox', vb);
  const [, , vw, vh] = vb.split(/[\s,]+/).map(Number);
  const k = 1000 / Math.max(vw, vh);
  svg.setAttribute('width', vw * k); svg.setAttribute('height', vh * k);
  return new XMLSerializer().serializeToString(svg);
}

export function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Não foi possível ler a imagem')); im.src = url; });
}

// Gera um canvas com alfa = tinta (para imagens sem transparência usa luminância)
export function imageToInk(img, threshold, useLum) {
  const max = 1200, k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const lum = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
    let a = p[i + 3] / 255;
    if (useLum) a *= smooth(threshold + 0.06, threshold - 0.06, lum);
    p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = Math.round(a * 255);
  }
  x.putImageData(d, 0, 0);
  return c;
}

function smooth(e0, e1, x) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

// Desenha o conteúdo em preto (alfa = tinta) num contexto com coordenadas da prancheta
export function drawSource(ctx, W, H, src, assets) {
  ctx.save();
  const m = Math.min(W, H), pad = m * 0.1;
  ctx.translate(W / 2 + (src.x || 0) * W, H / 2 + (src.y || 0) * H);
  ctx.rotate(((src.rot || 0) * Math.PI) / 180);
  const sc = src.scale ?? 1; ctx.scale(sc, sc);
  ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
  const bw = W - pad * 2, bh = H - pad * 2;
  if (src.type === 'texto') {
    const lines = String(src.text || ' ').split('\n');
    const font = (s) => `${src.weight || 400} ${s}px "${src.font}"`;
    ctx.font = font(100);
    const sp = (src.spacing || 0) * 100;
    if ('letterSpacing' in ctx) ctx.letterSpacing = sp + 'px';
    const widths = lines.map((l) => ctx.measureText(l).width);
    const lh = src.lineHeight || 1;
    const fit = Math.min(bw / Math.max(1, ...widths), bh / (lines.length * 100 * lh * 0.9)) * 100;
    ctx.font = font(fit);
    if ('letterSpacing' in ctx) ctx.letterSpacing = (sp * fit) / 100 + 'px';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const total = lines.length * fit * lh * 0.9;
    lines.forEach((l, i) => ctx.fillText(l, 0, -total / 2 + (i + 0.5) * fit * lh * 0.9));
  } else if (src.type === 'forma') {
    const s = Math.min(bw, bh) / 2; ctx.scale(s, s); ctx.fill(shapePath(src.shape), 'evenodd');
  } else if (src.type === 'arquivo' && assets.ink) {
    const im = assets.ink, k = Math.min(bw / im.width, bh / im.height);
    ctx.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
  } else if (src.type === 'desenho') {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of src.strokes || []) {
      ctx.lineWidth = s.w * m; ctx.beginPath();
      s.p.forEach((v, i) => { const x = v[0] * m, y = v[1] * m; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      if (s.p.length === 1) ctx.lineTo(s.p[0][0] * m + 0.01, s.p[0][1] * m);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- Distância euclidiana exata (Felzenszwalb) ----------
const INF = 1e20;
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt(grid, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
  return grid;
}
function signedDistance(a, w, h) {
  const n = w * h, gi = new Float64Array(n), go = new Float64Array(n);
  for (let i = 0; i < n; i++) { const ins = a[i] >= 0.5; gi[i] = ins ? 0 : INF; go[i] = ins ? INF : 0; }
  edt(gi, w, h); edt(go, w, h);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) s[i] = a[i] >= 0.5 ? -(Math.sqrt(go[i]) - 0.5) : Math.sqrt(gi[i]) - 0.5;
  return s;
}

// ---------- Distorcer e repetir (mapeamento inverso em coordenadas 0..1) ----------
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (i, j) => { let n = i * 374761393 + j * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
export const DISTORTS = { nenhum: 'Nenhuma', grade: 'Grade', espelho: 'Espelho', caleido: 'Caleidoscópio', ondas: 'Ondas', torcao: 'Torção', liquido: 'Líquido' };

function distortFn(ds, aspect) {
  const A = ds.amount ?? 0.5, N = Math.max(1, Math.round(ds.n ?? 3));
  switch (ds.type) {
    case 'grade': return (u, v) => [fract(u * N), fract(v * N)];
    case 'espelho': return (u, v) => [0.5 - Math.abs(u - 0.5) + (A - 0.5) * 0.5, v];
    case 'caleido': return (u, v) => {
      const x = (u - 0.5) * aspect, y = v - 0.5; let a = Math.atan2(y, x); const r = Math.hypot(x, y);
      const seg = (Math.PI * 2) / Math.max(2, N * 2); a = Math.abs(((a % seg) + seg) % seg - seg / 2) + A * 0.8;
      return [0.5 + (Math.cos(a) * r) / aspect, 0.5 + Math.sin(a) * r];
    };
    case 'ondas': return (u, v) => [u + Math.sin(v * Math.PI * 2 * N) * A * 0.08, v + Math.sin(u * Math.PI * 2 * N) * A * 0.05];
    case 'torcao': return (u, v) => {
      const x = (u - 0.5) * aspect, y = v - 0.5, r = Math.hypot(x, y), t = Math.max(0, 1 - r / 0.6);
      const a = t * t * A * 5; const c = Math.cos(a), s = Math.sin(a);
      return [0.5 + (x * c - y * s) / aspect, 0.5 + x * s + y * c];
    };
    case 'liquido': return (u, v) => [u + (noise2(u * N * 2, v * N * 2) - 0.5) * A * 0.25, v + (noise2(u * N * 2 + 17, v * N * 2 + 9) - 0.5) * A * 0.25];
    default: return null;
  }
}
const fract = (x) => x - Math.floor(x);

// ---------- Máscara ----------
export function buildMask(W, H, src, assets, distort, tile) {
  const s = Math.min(1, 560 / Math.max(W, H));
  const mw = Math.max(8, Math.round(W * s)), mh = Math.max(8, Math.round(H * s));
  const c = document.createElement('canvas'); c.width = mw; c.height = mh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.scale(mw / W, mh / H);
  drawSource(ctx, W, H, src, assets);
  const px = ctx.getImageData(0, 0, mw, mh).data;
  let a = new Float32Array(mw * mh);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255;

  const fn = distortFn(distort || {}, W / H);
  if (fn) {
    const b = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const [u, v] = fn((x + 0.5) / mw, (y + 0.5) / mh);
      b[y * mw + x] = sampleArr(a, mw, mh, u * mw - 0.5, v * mh - 0.5, tile);
    }
    a = b;
  }

  let sdf;
  if (tile) {
    // padrão contínuo: distância toroidal (repete a máscara em volta antes de medir)
    const pw = mw * 2, ph = mh * 2, ox = mw >> 1, oy = mh >> 1, big = new Float32Array(pw * ph);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) big[y * pw + x] = a[(((y - oy) % mh + mh) % mh) * mw + (((x - ox) % mw + mw) % mw)];
    const bs = signedDistance(big, pw, ph);
    sdf = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) sdf[y * mw + x] = bs[(y + oy) * pw + x + ox];
  } else sdf = signedDistance(a, mw, mh);
  const inv = 1 / s;
  for (let i = 0; i < sdf.length; i++) sdf[i] *= inv;

  // bbox e centro de massa (em px da prancheta)
  let sx = 0, sy = 0, sw = 0, x0 = mw, y0 = mh, x1 = 0, y1 = 0;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const v = a[y * mw + x]; if (v > 0.5) { sx += x * v; sy += y * v; sw += v; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const empty = sw === 0;
  const cx = empty ? W / 2 : (sx / sw + 0.5) * inv, cy = empty ? H / 2 : (sy / sw + 0.5) * inv;
  const bbox = empty ? [W * 0.25, H * 0.25, W * 0.75, H * 0.75] : [x0 * inv, y0 * inv, (x1 + 1) * inv, (y1 + 1) * inv];
  let maxIn = 0; for (let i = 0; i < sdf.length; i++) if (-sdf[i] > maxIn) maxIn = -sdf[i];

  const mask = {
    W, H, s, mw, mh, a, sdf, tile, cx, cy, bbox, maxIn: Math.max(1, maxIn), empty,
    cov: (x, y) => {
      const gx = x * s - 0.5, gy = y * s - 0.5;
      if (!tile && (gx < -1 || gy < -1 || gx > mw || gy > mh)) return 0;
      return sampleArr(a, mw, mh, gx, gy, tile);
    },
    d: (x, y) => {
      const gx = x * s - 0.5, gy = y * s - 0.5;
      if (!tile && (gx < 0 || gy < 0 || gx > mw - 1 || gy > mh - 1)) {
        const cxp = Math.min(mw - 1, Math.max(0, gx)), cyp = Math.min(mh - 1, Math.max(0, gy));
        return sampleArr(sdf, mw, mh, cxp, cyp, false) + Math.hypot(gx - cxp, gy - cyp) * inv;
      }
      return sampleArr(sdf, mw, mh, gx, gy, tile);
    },
  };
  mask.grad = (x, y) => { const e = inv; const gx = mask.d(x + e, y) - mask.d(x - e, y), gy = mask.d(x, y + e) - mask.d(x, y - e); const l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; };
  return mask;
}

function sampleArr(arr, w, h, x, y, wrap) {
  if (wrap) { x = ((x % w) + w) % w; y = ((y % h) + h) % h; }
  else if (x < 0 || y < 0 || x > w - 1 || y > h - 1) { x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y)); }
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const x1 = wrap ? (x0 + 1) % w : Math.min(w - 1, x0 + 1), y1 = wrap ? (y0 + 1) % h : Math.min(h - 1, y0 + 1);
  const a = arr[y0 * w + x0], b = arr[y0 * w + x1], c = arr[y1 * w + x0], d = arr[y1 * w + x1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

// ---------- Marching squares: isolinhas do campo ----------
export function isolines(field, w, h, level, scale = 1, off = 0) {
  const pt = new Map(), adj = new Map();
  const key = (i, j, dir) => (j * (w + 1) + i) * 2 + dir;
  const ep = (i, j, dir) => {
    const k = key(i, j, dir);
    if (!pt.has(k)) {
      const a = field[j * w + i], b = dir === 0 ? field[j * w + i + 1] : field[(j + 1) * w + i];
      const t = b === a ? 0.5 : (level - a) / (b - a);
      pt.set(k, dir === 0 ? [(i + t + 0.5 + off) * scale, (j + 0.5 + off) * scale] : [(i + 0.5 + off) * scale, (j + t + 0.5 + off) * scale]);
    }
    return k;
  };
  const link = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const v0 = field[j * w + i], v1 = field[j * w + i + 1], v2 = field[(j + 1) * w + i + 1], v3 = field[(j + 1) * w + i];
    const c = (v0 > level ? 8 : 0) | (v1 > level ? 4 : 0) | (v2 > level ? 2 : 0) | (v3 > level ? 1 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => ep(i, j, 0), R = () => ep(i + 1, j, 1), B = () => ep(i, j + 1, 0), L = () => ep(i, j, 1);
    switch (c) {
      case 1: case 14: link(L(), B()); break;
      case 2: case 13: link(B(), R()); break;
      case 3: case 12: link(L(), R()); break;
      case 4: case 11: link(T(), R()); break;
      case 6: case 9: link(T(), B()); break;
      case 7: case 8: link(L(), T()); break;
      case 5: link(L(), T()); link(B(), R()); break;
      case 10: link(T(), R()); link(L(), B()); break;
    }
  }
  const used = new Set(), out = [];
  const walk = (start) => {
    const chain = [start]; used.add(start); let cur = start;
    for (;;) { let nx = -1; for (const n of adj.get(cur)) if (!used.has(n)) { nx = n; break; } if (nx < 0) break; chain.push(nx); used.add(nx); cur = nx; }
    const closed = chain.length > 2 && adj.get(cur).includes(start);
    const pts = []; for (const k of chain) { const p = pt.get(k); pts.push(p[0], p[1]); }
    return { pts, closed };
  };
  for (const [k, ns] of adj) if (ns.length === 1 && !used.has(k)) out.push(walk(k));
  for (const k of adj.keys()) if (!used.has(k)) out.push(walk(k));
  return out.filter((l) => l.pts.length >= 6);
}

// Isolinhas de um campo do tamanho da máscara. Sem padrão contínuo, a borda é "fora" para fechar os contornos.
export function fieldContours(mask, field, level) {
  if (mask.tile) return isolines(field, mask.mw, mask.mh, level, 1 / mask.s);
  const w = mask.mw + 2, h = mask.mh + 2, f = new Float32Array(w * h).fill(1e7);
  for (let y = 0; y < mask.mh; y++) f.set(field.subarray(y * mask.mw, (y + 1) * mask.mw), (y + 1) * w + 1);
  return isolines(f, w, h, level, 1 / mask.s, -1);
}
export function maskContours(mask, level = 0) { return fieldContours(mask, mask.sdf, level); }
