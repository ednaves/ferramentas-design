// Leitura de SVG para os estúdios do hub (Compasso e Virada).
// Converte qualquer forma preenchida (path, rect, circle, ellipse, polygon, polyline) em subcaminhos de
// segmentos cúbicos, já com as transformações aplicadas, em coordenadas da prancheta do SVG (origem no topo).

const NS = 'http://www.w3.org/2000/svg';

// ---------------------------------------------------------------- leitura do "d"
function tokens(d) {
  const r = [], re = /[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
  let m, arco = false, k = 0;
  while ((m = re.exec(d))) {
    if (/[a-z]/i.test(m[0][0])) { r.push(m[0]); arco = m[0] === 'A' || m[0] === 'a'; k = 0; continue; }
    // no arco, as duas marcas (0 ou 1) podem vir coladas no número seguinte: "0 01-3-4"
    if (arco && (k % 7 === 3 || k % 7 === 4)) { r.push(+m[0][0]); re.lastIndex = m.index + 1; } else r.push(parseFloat(m[0]));
    k++;
  }
  return r;
}

// arco elíptico → cúbicas (algoritmo padrão, segmentos de até 90°)
function arcoParaCubicas(x1, y1, rx, ry, ang, grande, varre, x2, y2) {
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  const phi = ang * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const sinal = grande === varre ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const co = sinal * Math.sqrt(Math.max(0, num / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angv = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  let t1 = angv(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = angv((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!varre && dt > 0) dt -= 2 * Math.PI; else if (varre && dt < 0) dt += 2 * Math.PI;
  const n = Math.ceil(Math.abs(dt) / (Math.PI / 2)), passo = dt / n, k = 4 / 3 * Math.tan(passo / 4);
  const pt = (t) => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
  const der = (t) => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = t1 + i * passo, b = a + passo, [ax, ay] = pt(a), [bx, by] = pt(b), [dax, day] = der(a), [dbx, dby] = der(b);
    out.push([ax + k * dax, ay + k * day, bx - k * dbx, by - k * dby, bx, by]);
  }
  return out;
}

// "d" → subcaminhos [{ segs: [{ x0,y0,x1,y1,x2,y2,x3,y3, reta }], fechado }]
export function lerD(d) {
  const tk = tokens(d), subs = [];
  let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, atual = null;
  const num = () => tk[i++];
  const tem = () => i < tk.length && typeof tk[i] === 'number';
  const novo = (px, py) => { atual = { segs: [], fechado: false }; subs.push(atual); x = sx = px; y = sy = py; };
  const cub = (x1, y1, x2, y2, x3, y3, reta = false) => {
    if (!atual) novo(x, y);
    atual.segs.push({ x0: x, y0: y, x1, y1, x2, y2, x3, y3, reta });
    cx = x2; cy = y2; x = x3; y = y3;
  };
  const lin = (x3, y3) => cub(x + (x3 - x) / 3, y + (y3 - y) / 3, x + 2 * (x3 - x) / 3, y + 2 * (y3 - y) / 3, x3, y3, true);
  while (i < tk.length) {
    if (typeof tk[i] === 'string') cmd = tk[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') { if (atual) { if (Math.hypot(x - sx, y - sy) > 1e-6) lin(sx, sy); atual.fechado = true; } x = sx; y = sy; atual = null; continue; }
    if (!tem()) { i++; continue; }
    switch (C) {
      case 'M': { novo(num() + ox, num() + oy); cmd = rel ? 'l' : 'L'; break; }
      case 'L': lin(num() + ox, num() + oy); qx = x; qy = y; break;
      case 'H': lin(num() + (rel ? x : 0), y); break;
      case 'V': lin(x, num() + (rel ? y : 0)); break;
      case 'C': { const a = num() + ox, b = num() + oy, c = num() + ox, d2 = num() + oy, e = num() + ox, f = num() + oy; cub(a, b, c, d2, e, f); break; }
      case 'S': { const a = 2 * x - cx, b = 2 * y - cy, c = num() + ox, d2 = num() + oy, e = num() + ox, f = num() + oy; cub(a, b, c, d2, e, f); break; }
      case 'Q': { qx = num() + ox; qy = num() + oy; const e = num() + ox, f = num() + oy; cub(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), e + 2 / 3 * (qx - e), f + 2 / 3 * (qy - f), e, f); break; }
      case 'T': { qx = 2 * x - qx; qy = 2 * y - qy; const e = num() + ox, f = num() + oy; cub(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), e + 2 / 3 * (qx - e), f + 2 / 3 * (qy - f), e, f); break; }
      case 'A': {
        const rx = num(), ry = num(), ang = num(), g = num(), v = num(), ex = num() + ox, ey = num() + oy;
        for (const c of arcoParaCubicas(x, y, rx, ry, ang, g, v, ex, ey)) cub(...c);
        break;
      }
      default: i++;
    }
    if (C !== 'Q' && C !== 'T') { qx = x; qy = y; }
    if (C !== 'C' && C !== 'S') { cx = x; cy = y; }
  }
  return subs.filter((s) => s.segs.length);
}

export function dDoElemento(el) {
  const n = (a) => parseFloat(el.getAttribute(a) || 0);
  switch (el.tagName.toLowerCase()) {
    case 'path': return el.getAttribute('d') || '';
    case 'rect': {
      const x = n('x'), y = n('y'), w = n('width'), h = n('height');
      let rx = el.hasAttribute('rx') ? n('rx') : n('ry'), ry = el.hasAttribute('ry') ? n('ry') : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx && !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case 'circle': case 'ellipse': {
      const cx = n('cx'), cy = n('cy'), rx = el.tagName === 'circle' ? n('r') : n('rx'), ry = el.tagName === 'circle' ? n('r') : n('ry');
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    case 'polygon': case 'polyline': {
      const p = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
      let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1];
      return d + (el.tagName === 'polygon' ? 'Z' : '');
    }
  }
  return '';
}

// SVG (texto) → { largura, altura, formas: [{ subs, cor }] }
export function lerSVG(texto) {
  const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
  const raiz = doc.querySelector('svg');
  if (!raiz || doc.querySelector('parsererror')) throw new Error('Este arquivo não parece ser um SVG válido.');
  const svg = document.importNode(raiz, true);
  let vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((v) => !isFinite(v))) vb = [0, 0, parseFloat(svg.getAttribute('width')) || 1000, parseFloat(svg.getAttribute('height')) || 1000];
  svg.setAttribute('width', vb[2]); svg.setAttribute('height', vb[3]);
  const caixa = document.createElement('div');
  caixa.style.cssText = 'position:absolute;left:-99999px;top:0;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none';
  caixa.append(svg); document.body.append(caixa);
  const formas = [];
  try {
    for (const el of svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline')) {
      if (el.closest('defs,clipPath,mask,symbol,pattern')) continue;
      const est = getComputedStyle(el);
      if (est.display === 'none' || est.visibility === 'hidden') continue;
      const preenche = est.fill && est.fill !== 'none' && parseFloat(est.fillOpacity) > 0;
      if (!preenche) continue;
      const m = el.getCTM() || svg.createSVGMatrix();
      const tp = (px, py) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f];
      const subs = lerD(dDoElemento(el)).map((s) => ({
        fechado: true,
        segs: s.segs.map((g) => {
          const [x0, y0] = tp(g.x0, g.y0), [x1, y1] = tp(g.x1, g.y1), [x2, y2] = tp(g.x2, g.y2), [x3, y3] = tp(g.x3, g.y3);
          return { x0, y0, x1, y1, x2, y2, x3, y3, reta: g.reta };
        }),
      }));
      if (subs.length) formas.push({ subs, cor: est.fill, regra: est.fillRule === 'evenodd' ? 'evenodd' : 'nonzero' });
    }
  } finally { caixa.remove(); }
  if (!formas.length) throw new Error('Nenhuma forma preenchida no SVG. Converta o texto em contorno antes de exportar.');
  return { largura: vb[2], altura: vb[3], formas };
}

// ---------------------------------------------------------------- utilitários geométricos
export const ponto = (g, t) => {
  const u = 1 - t;
  return [u * u * u * g.x0 + 3 * u * u * t * g.x1 + 3 * u * t * t * g.x2 + t * t * t * g.x3,
    u * u * u * g.y0 + 3 * u * u * t * g.y1 + 3 * u * t * t * g.y2 + t * t * t * g.y3];
};

export function caixaDe(formas) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of formas) for (const s of f.subs) for (const g of s.segs) for (let k = 0; k <= 8; k++) {
    const [x, y] = ponto(g, k / 8); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// Polilinha densa de um subcaminho (para traçar aos poucos e para o morph)
export function polilinha(sub, porSeg = 24) {
  const pts = [];
  sub.segs.forEach((g, i) => { for (let k = i ? 1 : 0; k <= (g.reta ? 1 : porSeg); k++) pts.push(ponto(g, k / (g.reta ? 1 : porSeg))); });
  return pts;
}

export function comprimentos(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return acc;
}

// Reamostra uma polilinha fechada com n pontos igualmente espaçados
export function reamostrar(pts, n) {
  const fech = pts.concat([pts[0]]), acc = comprimentos(fech), L = acc[acc.length - 1] || 1, out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const alvo = (i / n) * L;
    while (j < acc.length - 2 && acc[j + 1] < alvo) j++;
    const seg = acc[j + 1] - acc[j] || 1, t = (alvo - acc[j]) / seg;
    out.push([fech[j][0] + (fech[j + 1][0] - fech[j][0]) * t, fech[j][1] + (fech[j + 1][1] - fech[j][1]) * t]);
  }
  return out;
}

export function areaAssinada(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

export function dentro(p, poli) {
  let d = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i], b = poli[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d;
  }
  return d;
}

// Caminho do Canvas a partir das formas (mantém curvas exatas)
export function caminho(formas) {
  const p = new Path2D();
  for (const f of formas) for (const s of f.subs) {
    s.segs.forEach((g, i) => { if (!i) p.moveTo(g.x0, g.y0); p.bezierCurveTo(g.x1, g.y1, g.x2, g.y2, g.x3, g.y3); });
    p.closePath();
  }
  return p;
}
