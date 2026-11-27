// Geometria: SVG → formas, imagem → contornos (marching squares), texto → SVG, extrusão com chanfro.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

// ---------------------------------------------------------------- SVG
// Retorna { tipo:'curvas', shapes, ignorados } em coordenadas do SVG (y para baixo) ou null.
export function formasDoSVG(textoSVG) {
  let dados;
  try {
    dados = new SVGLoader().parse(textoSVG);
  } catch (e) {
    throw new Error('Não foi possível ler este SVG.');
  }
  const shapes = [];
  let ignorados = 0;
  for (const path of dados.paths) {
    const estilo = path.userData?.style || {};
    const temPreenchimento = estilo.fill !== undefined && estilo.fill !== 'none' && estilo.fill !== 'transparent'
      && Number(estilo.fillOpacity ?? 1) > 0 && Number(estilo.opacity ?? 1) > 0;
    if (!temPreenchimento) { ignorados++; continue; }
    for (const s of SVGLoader.createShapes(path)) shapes.push(s);
  }
  if (!shapes.length) return null;
  return { tipo: 'curvas', shapes, ignorados };
}

// Rasteriza o SVG (para SVGs só com traçado) e contorna como imagem.
export async function rasterizarSVG(textoSVG) {
  const blob = new Blob([textoSVG], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await carregarImagem(url);
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function carregarImagem(src) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => falha(new Error('Não foi possível abrir a imagem.'));
    img.src = src;
  });
}

// ---------------------------------------------------------------- Texto
let opentypePromessa = null;
const cacheFontes = new Map();

async function carregarFonte(def) {
  if (cacheFontes.has(def.id)) return cacheFontes.get(def.id);
  if (!opentypePromessa) opentypePromessa = import('https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js');
  const ot = await opentypePromessa;
  const resp = await fetch(def.url);
  if (!resp.ok) throw new Error('Fonte indisponível.');
  const buf = await resp.arrayBuffer();
  const fonte = ot.parse(buf);
  cacheFontes.set(def.id, fonte);
  return fonte;
}

export async function textoParaSVG(texto, def) {
  const fonte = await carregarFonte(def);
  const caminho = fonte.getPath(texto, 0, 0, 200);
  const d = caminho.toPathData(2);
  if (!d) throw new Error('Texto vazio.');
  return `<svg xmlns="http://www.w3.org/2000/svg"><path fill="#000" d="${d}"/></svg>`;
}

// ---------------------------------------------------------------- Imagem → contornos
export function tracarImagem(img, limiar = 128, { ampliar = false } = {}) {
  const MAX = 512;
  const iw = img.naturalWidth || img.width || MAX, ih = img.naturalHeight || img.height || MAX;
  const esc = ampliar ? MAX / Math.max(iw, ih) : Math.min(1, MAX / Math.max(iw, ih));
  const W = Math.max(2, Math.round(iw * esc));
  const H = Math.max(2, Math.round(ih * esc));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;

  // decide entre alfa e luminância
  let transparentes = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 250) transparentes++;
  const modoAlfa = transparentes > W * H * 0.005;

  let campo = new Float32Array(W * H);
  for (let i = 0, j = 0; j < campo.length; i += 4, j++) {
    if (modoAlfa) campo[j] = px[i + 3];
    else {
      const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      campo[j] = 255 - lum; // escuro = sólido, fundo claro = vazio
    }
  }
  campo = desfocar(campo, W, H);
  const contornos = marchingSquares(campo, W, H, limiar);

  const polis = [];
  for (const c of contornos) {
    let s = simplificarFechado(c, 0.9);
    if (s.length < 3) continue;
    s = chaikin(s);
    const area = areaAssinada(s);
    if (Math.abs(area) < 10) continue;
    polis.push({ pts: s, area: Math.abs(area) });
  }
  return { tipo: 'polis', polis: classificarFuros(polis), modo: modoAlfa ? 'alfa' : 'luminancia', W, H };
}

function desfocar(c, W, H) {
  const r = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= H) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= W) continue;
          s += c[yy * W + xx]; n++;
        }
      }
      r[y * W + x] = s / n;
    }
  }
  return r;
}

// Marching squares com grade acolchoada (bordas = 0) para que todo contorno feche.
function marchingSquares(campo, W, H, iso) {
  const GW = W + 2, GH = H + 2;
  const v = (x, y) => (x <= 0 || y <= 0 || x > W || y > H) ? 0 : campo[(y - 1) * W + (x - 1)];
  // chave de aresta: horizontal (x,y)->(x+1,y) = (y*GW+x)*2 ; vertical (x,y)->(x,y+1) = (y*GW+x)*2+1
  const kH = (x, y) => (y * GW + x) * 2;
  const kV = (x, y) => (y * GW + x) * 2 + 1;
  const pontos = new Map();
  const ponto = (k) => {
    let p = pontos.get(k);
    if (p) return p;
    const id = k >> 1, x = id % GW, y = (id - x) / GW;
    if (k & 1) { const a = v(x, y), b = v(x, y + 1); const t = (iso - a) / (b - a || 1e-6); p = [x, y + Math.min(1, Math.max(0, t))]; }
    else { const a = v(x, y), b = v(x + 1, y); const t = (iso - a) / (b - a || 1e-6); p = [x + Math.min(1, Math.max(0, t)), y]; }
    pontos.set(k, p);
    return p;
  };
  const segs = [];
  const adj = new Map();
  const add = (a, b) => {
    const i = segs.length;
    segs.push([a, b]);
    (adj.get(a) || adj.set(a, []).get(a)).push(i);
    (adj.get(b) || adj.set(b, []).get(b)).push(i);
  };
  for (let y = 0; y < GH - 1; y++) {
    for (let x = 0; x < GW - 1; x++) {
      const a = v(x, y), b = v(x + 1, y), c = v(x + 1, y + 1), d = v(x, y + 1);
      const caso = (a >= iso ? 8 : 0) | (b >= iso ? 4 : 0) | (c >= iso ? 2 : 0) | (d >= iso ? 1 : 0);
      if (caso === 0 || caso === 15) continue;
      const T = kH(x, y), R = kV(x + 1, y), B = kH(x, y + 1), L = kV(x, y);
      const centro = (a + b + c + d) / 4 >= iso;
      switch (caso) {
        case 1: case 14: add(L, B); break;
        case 2: case 13: add(B, R); break;
        case 3: case 12: add(L, R); break;
        case 4: case 11: add(T, R); break;
        case 6: case 9: add(T, B); break;
        case 7: case 8: add(L, T); break;
        case 5: if (centro) { add(L, T); add(B, R); } else { add(T, R); add(L, B); } break;
        case 10: if (centro) { add(T, R); add(L, B); } else { add(L, T); add(B, R); } break;
      }
    }
  }
  const usado = new Uint8Array(segs.length);
  const contornos = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (usado[s0]) continue;
    usado[s0] = 1;
    const inicio = segs[s0][0];
    let atual = segs[s0][1];
    const c = [ponto(inicio)];
    let guarda = 0;
    while (atual !== inicio && guarda++ < 1e6) {
      c.push(ponto(atual));
      const lista = adj.get(atual) || [];
      let prox = -1;
      for (const i of lista) if (!usado[i]) { prox = i; break; }
      if (prox < 0) break;
      usado[prox] = 1;
      atual = segs[prox][0] === atual ? segs[prox][1] : segs[prox][0];
    }
    if (c.length >= 3) contornos.push(c.map(p => [p[0] - 1, p[1] - 1]));
  }
  return contornos;
}

function distPontoSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
  return Math.sqrt(x * x + y * y);
}

function douglasPeucker(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const manter = new Uint8Array(pts.length);
  manter[0] = manter[pts.length - 1] = 1;
  const pilha = [[0, pts.length - 1]];
  while (pilha.length) {
    const [i0, i1] = pilha.pop();
    let max = 0, idx = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const d = distPontoSeg(pts[i], pts[i0], pts[i1]);
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { manter[idx] = 1; pilha.push([i0, idx], [idx, i1]); }
  }
  return pts.filter((_, i) => manter[i]);
}

function simplificarFechado(pts, tol) {
  if (pts.length < 8) return pts;
  // divide no ponto mais distante do primeiro
  let idx = 0, max = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > max) { max = d; idx = i; }
  }
  const a = douglasPeucker(pts.slice(0, idx + 1), tol);
  const b = douglasPeucker(pts.slice(idx).concat([pts[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1));
}

function chaikin(pts) {
  const r = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    r.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]);
    r.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
  }
  return r;
}

function areaAssinada(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function pontoDentro(p, poli) {
  let dentro = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i], b = poli[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) dentro = !dentro;
  }
  return dentro;
}

// Profundidade de aninhamento: par = contorno externo, ímpar = furo do menor contorno que o contém.
function classificarFuros(polis) {
  polis.sort((a, b) => b.area - a.area);
  for (let i = 0; i < polis.length; i++) {
    const p = polis[i];
    const amostra = p.pts[0];
    p.pais = [];
    for (let j = 0; j < i; j++) if (pontoDentro(amostra, polis[j].pts)) p.pais.push(j);
    p.prof = p.pais.length;
  }
  const saida = [];
  const mapa = new Map();
  polis.forEach((p, i) => {
    if (p.prof % 2 === 0) { const o = { outer: p.pts, holes: [] }; mapa.set(i, o); saida.push(o); }
  });
  polis.forEach(p => {
    if (p.prof % 2 === 1) {
      const pai = p.pais[p.pais.length - 1]; // o menor (mais recente) que contém
      const o = mapa.get(pai);
      if (o) o.holes.push(p.pts);
    }
  });
  return saida;
}

// ---------------------------------------------------------------- Extrusão
function limpar(pts) {
  const r = [];
  for (const p of pts) {
    const u = r[r.length - 1];
    if (!u || Math.abs(u.x - p.x) > 1e-5 || Math.abs(u.y - p.y) > 1e-5) r.push(p);
  }
  while (r.length > 2 && Math.abs(r[0].x - r[r.length - 1].x) < 1e-5 && Math.abs(r[0].y - r[r.length - 1].y) < 1e-5) r.pop();
  return r;
}

// Converte a fonte (curvas ou polígonos, y para baixo) em listas de pontos y para cima, normalizadas (~2 unidades).
export function contornosNormalizados(fonte, curveSegments = 24) {
  let brutos = [];
  if (fonte.tipo === 'curvas') {
    for (const s of fonte.shapes) {
      const ex = s.extractPoints(curveSegments);
      brutos.push({ outer: ex.shape.map(p => [p.x, p.y]), holes: ex.holes.map(h => h.map(p => [p.x, p.y])) });
    }
  } else {
    brutos = fonte.polis;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const b of brutos) for (const p of b.outer) {
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
  }
  const w = maxX - minX, h = maxY - minY;
  if (!isFinite(w) || Math.max(w, h) <= 0) return [];
  const s = 2 / Math.max(w, h);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const conv = (pts) => limpar(pts.map(p => new THREE.Vector2((p[0] - cx) * s, -(p[1] - cy) * s)));
  return brutos.map(b => ({ outer: conv(b.outer), holes: b.holes.map(conv).filter(h => h.length >= 3) }))
    .filter(b => b.outer.length >= 3);
}

export function construirGeometria(fonte, p) {
  const contornos = contornosNormalizados(fonte, p.curveSegments);
  if (!contornos.length) return null;
  const shapes = contornos.map(c => {
    const s = new THREE.Shape(c.outer);
    for (const h of c.holes) s.holes.push(new THREE.Path(h));
    return s;
  });
  const perfil = p.bevelEnabled ? p.bevelProfile : 'nenhum';
  const comChanfro = perfil !== 'nenhum' && (p.bevelSize > 0 || p.bevelThickness > 0);
  const segs = perfil === 'reto' ? 1 : Math.max(1, Math.round(p.bevelSegments));
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth: p.depth,
    steps: 1,
    bevelEnabled: comChanfro,
    bevelThickness: Math.max(0.0001, p.bevelThickness),
    bevelSize: Math.max(0.0001, p.bevelSize),
    bevelOffset: 0,
    bevelSegments: segs,
    curveSegments: p.curveSegments,
  });
  geo.computeBoundingBox();
  const c = new THREE.Vector3();
  geo.boundingBox.getCenter(c);
  geo.translate(-c.x, -c.y, -c.z);
  // normais suavizadas no chanfro, mas preservando quinas
  const angulo = perfil === 'arredondado' ? Math.min(1.05, (Math.PI / 2) / segs + 0.2) : 0.32;
  normaisVincadas(geo, angulo);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Normais suavizadas entre faces que compartilham posição, respeitando um ângulo de vinco
// (ponderadas por área; hash de posição fino para geometrias pequenas).
function normaisVincadas(geo, angulo) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const lim = Math.cos(angulo);
  const tri = n / 3;
  const fn = new Float32Array(tri * 3);
  const fu = new Float32Array(tri * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1); c.fromBufferAttribute(pos, t * 3 + 2);
    e1.subVectors(c, b); e2.subVectors(a, b); e1.cross(e2);
    fn[t * 3] = e1.x; fn[t * 3 + 1] = e1.y; fn[t * 3 + 2] = e1.z; // ponderada por área
    const l = e1.length() || 1;
    fu[t * 3] = e1.x / l; fu[t * 3 + 1] = e1.y / l; fu[t * 3 + 2] = e1.z / l;
  }
  const M = 1e5;
  const mapa = new Map();
  const chave = (i) => Math.round(pos.getX(i) * M) + ',' + Math.round(pos.getY(i) * M) + ',' + Math.round(pos.getZ(i) * M);
  const chaves = new Array(n);
  for (let i = 0; i < n; i++) {
    const k = chave(i);
    chaves[i] = k;
    let l = mapa.get(k);
    if (!l) mapa.set(k, l = []);
    l.push((i / 3) | 0);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / 3) | 0;
    const ux = fu[t * 3], uy = fu[t * 3 + 1], uz = fu[t * 3 + 2];
    let sx = 0, sy = 0, sz = 0;
    for (const o of mapa.get(chaves[i])) {
      if (ux * fu[o * 3] + uy * fu[o * 3 + 1] + uz * fu[o * 3 + 2] >= lim) {
        sx += fn[o * 3]; sy += fn[o * 3 + 1]; sz += fn[o * 3 + 2];
      }
    }
    const l = Math.hypot(sx, sy, sz) || 1;
    out[i * 3] = sx / l; out[i * 3 + 1] = sy / l; out[i * 3 + 2] = sz / l;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
