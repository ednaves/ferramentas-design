// Vazado · presets recriados a partir das miniaturas públicas do marketplace da referência.
// Nada aqui veio dos arquivos pagos: cada estado foi montado à mão, comparando o resultado com a miniatura.
// As formas são geradas por código (coordenadas unitárias ~-0.5..0.5 para furos; unidades da tela para a tela livre).

import { criarMais } from './recriados2.js?v=3';

const uid = () => 'r' + Math.random().toString(36).slice(2, 9);

// ---------------------------------------------------------------- geometria de apoio
const camadaPoli = (pts, extra = {}) => ({ id: uid(), name: 'Camada', isClosed: true, isHidden: false, mirrorMode: 0, ...extra, nodes: pts.map(([x, y]) => ({ x, y, hIn: { x, y }, hOut: { x, y } })) });
const camadaMorf = (a, b) => { const c = camadaPoli(a); c.morphNodes = camadaPoli(b).nodes; return c; };
function elipse(cx, cy, rx, ry, ang, extra = {}) {
  const k = 0.5523, c = Math.cos(ang), s = Math.sin(ang), T = (u, v) => ({ x: cx + u * c - v * s, y: cy + u * s + v * c });
  const nodes = [[rx, 0, 0, ry], [0, ry, -rx, 0], [-rx, 0, 0, -ry], [0, -ry, rx, 0]].map(([u, v, tu, tv]) => { const p = T(u, v); return { x: p.x, y: p.y, hIn: T(u - tu * k, v - tv * k), hOut: T(u + tu * k, v + tv * k) }; });
  return { id: uid(), name: 'Camada', isClosed: true, isHidden: false, mirrorMode: 0, ...extra, nodes };
}
function retArred(cx, cy, w, h, r, n = 3) {
  const pts = [];
  for (const [x, y, a0] of [[w / 2 - r, h / 2 - r, 0], [-(w / 2 - r), h / 2 - r, 90], [-(w / 2 - r), -(h / 2 - r), 180], [w / 2 - r, -(h / 2 - r), 270]])
    for (let k = 0; k <= n; k++) { const a = (a0 + 90 * k / n) * Math.PI / 180; pts.push([cx + x + r * Math.cos(a), cy + y + r * Math.sin(a)]); }
  return camadaPoli(pts);
}
// subdivide um polígono (para metamorfoses com o mesmo número de nós)
const subdivide = (P, sub) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; for (let k = 0; k < sub; k++) { const t = k / sub; o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };

const CL = () => globalThis.ClipperLib;
const KC = 1e5;
const paraClipper = (pts) => pts.map(([x, y]) => ({ X: Math.round(x * KC), Y: Math.round(y * KC) }));
function desloca(paths, d, aberto) {
  const C = CL(), co = new C.ClipperOffset(2, 0.002 * KC);
  co.AddPaths(paths, C.JoinType.jtRound, aberto ? C.EndType.etOpenRound : C.EndType.etClosedPolygon);
  const s = []; co.Execute(s, d * KC); return s;
}
// traços de espessura w com pontas redondas (unidades da tela)
const tracos = (linhas, w) => desloca(linhas.map(paraClipper), w / 2, true).map((p) => camadaPoli(p.map((q) => [q.X / KC, q.Y / KC])));

// ---------------------------------------------------------------- formas de cada preset
function raios159() {
  const out = [], N = 64, Ls = [214, 182, 204, 170];
  const raio = (a, perfil) => { const c = Math.cos(a), s = Math.sin(a), lado = (sg) => perfil.map(([r, w]) => [r * c - sg * w * s, r * s + sg * w * c]); return camadaPoli([...lado(1), ...lado(-1).reverse()]); };
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, L = Ls[i % 4];
    out.push(raio(a, [[70, 2.9], [140, 1.3], [L - 7, 1.7], [L - 2, 1.3], [L, 0.01]]));
    out.push(raio(a + Math.PI / N, [[70, 2.1], [112, 1.2], [128, 0.6], [131, 0.01]]));
  }
  return out;
}
function linhas154() {
  const s = 21.9, E = 219, topo = -222, y0 = -6, L = [];
  for (let k = -10; k <= 10; k++) {
    const dx = k * s, sg = Math.sign(k);
    if (k === 0) { L.push([[0, topo], [0, y0]]); continue; }
    const by = y0 - 0.4142 * Math.abs(dx), t = Math.min(E - Math.abs(dx), E - by);
    L.push([[dx, topo], [dx, by], [dx + sg * t, by + t]]);
  }
  L.push([[-E, y0 + E], [0, y0], [E, y0 + E]]);
  for (let j = 1; j < 12; j++) { const a = y0 + j * s * Math.SQRT2; if (a > E) break; const t = E - a; L.push([[-t, a + t], [0, a], [t, a + t]]); }
  return L;
}
const flor4 = () => [0, 1, 2, 3].map((i) => { const a = Math.PI / 4 + i * Math.PI / 2, d = 0.3; return elipse(d * Math.cos(a), d * Math.sin(a), 0.2, 0.095, a); });
function trio(giro = 0.35, enc = 0.8) {
  const out = [], R = 0.55, V = [0, 1, 2].map((i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; return [R * Math.cos(a), R * Math.sin(a)]; });
  for (let i = 0; i < 3; i++) {
    const A = V[i], B = V[(i + 1) % 3], C = V[(i + 2) % 3];
    let t = [A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]];
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, c = Math.cos(giro), s = Math.sin(giro);
    t = t.map(([x, y]) => { const u = (x - cx) * enc, v = (y - cy) * enc; return [cx + u * c - v * s, cy + u * s + v * c]; });
    out.push(camadaPoli(t));
  }
  return out;
}
// hexágono dividido em 3 losangos, cada um uma folha com nervuras (as tiras verdes são os furos)
function folhasHex(nV = 6, gap = 0.03, veia = 0.016) {
  const C = CL(), out = [], V = (i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [0.5 * Math.cos(a), 0.5 * Math.sin(a)]; };
  const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let k = 0; k < 3; k++) {
    const A = V(2 * k), B = V(2 * k + 1), Cc = V(2 * k + 2), O = [0, 0];
    const folha = desloca([paraClipper([O, A, B, Cc])], -gap, false), lin = [[O, B]];
    for (let i = 1; i <= nV; i++) {
      const t = i / (nV + 0.6), M = L(O, B, t - 0.02);
      for (const S of [A, Cc]) {
        const E = L(S, B, Math.min(1, t * 0.9 + 0.05)), mid = L(M, E, 0.5), n = [(B[0] - O[0]) * 0.06, (B[1] - O[1]) * 0.06];
        lin.push([M, [mid[0] + n[0], mid[1] + n[1]], [E[0] + n[0] * 1.6, E[1] + n[1] * 1.6], [E[0] + (E[0] - M[0]) * 0.5, E[1] + (E[1] - M[1]) * 0.5]]);
      }
    }
    const cortes = desloca(lin.map(paraClipper), veia, true), cl = new C.Clipper(), sol = [];
    cl.AddPaths(folha, C.PolyType.ptSubject, true); cl.AddPaths(cortes, C.PolyType.ptClip, true);
    cl.Execute(C.ClipType.ctDifference, sol, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
    for (const p of sol) if (Math.abs(C.Clipper.Area(p)) > 2e-5 * KC * KC) out.push(camadaPoli(p.map((q) => [q.X / KC, q.Y / KC])));
  }
  return out;
}
function olho(px = 0.12, pr = 0.14) {
  const h = 0.3, k = 0.62;
  const amendoa = { id: uid(), name: 'Camada', isClosed: true, isHidden: false, mirrorMode: 0, nodes: [
    { x: -0.5, y: 0, hIn: { x: -0.5 + 0.25 * k, y: h * k * 0.9 }, hOut: { x: -0.5 + 0.25 * k, y: -h * k * 0.9 } },
    { x: 0, y: -h, hIn: { x: -0.3, y: -h }, hOut: { x: 0.3, y: -h } },
    { x: 0.5, y: 0, hIn: { x: 0.5 - 0.25 * k, y: -h * k * 0.9 }, hOut: { x: 0.5 - 0.25 * k, y: h * k * 0.9 } },
    { x: 0, y: h, hIn: { x: 0.3, y: h }, hOut: { x: -0.3, y: h } }] };
  return [amendoa, elipse(px, 0, pr, pr, 0, { booleanRole: 'subtract' })];
}
function hexParaChevron() {
  const hex = [0, 1, 2, 3, 4, 5].map((i) => { const t = -Math.PI / 2 + i * Math.PI / 3; return [0.5 * Math.cos(t), 0.5 * Math.sin(t)]; });
  return [camadaMorf(hex, [[0, 0.02], [0.46, -0.3], [0.46, 0.02], [0, 0.36], [-0.46, 0.02], [-0.46, -0.3]])];
}
// barra arredondada que vira X: os dois contornos têm os mesmos nós, tirados no mesmo ângulo
function barraParaX(a = 0.1, L = 0.45, bw = 1, bh = 0.28) {
  const c = Math.SQRT1_2;
  const X = subdivide([[a, -L], [a, -a], [L, -a], [L, a], [a, a], [a, L], [-a, L], [-a, a], [-L, a], [-L, -a], [-a, -a], [-a, -L]].map(([x, y]) => [(x - y) * c, (x + y) * c]), 4);
  const r = bh / 2, dentro = (x, y) => { const dx = Math.max(Math.abs(x) - (bw / 2 - r), 0); return dx * dx + y * y <= r * r; };
  const B = X.map(([x, y]) => { const th = Math.atan2(y, x), ux = Math.cos(th), uy = Math.sin(th); let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (dentro(m * ux, m * uy)) lo = m; else hi = m; } return [lo * ux, lo * uy]; });
  return [camadaMorf(B, X)];
}
const losangoParaAsa = () => [camadaMorf(subdivide([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]], 3), subdivide([[0, 0.02], [0.52, -0.2], [0, 0.2], [-0.52, -0.2]], 3))];

// ---------------------------------------------------------------- controles de apoio
const ponto = (x, z) => ({ id: uid(), type: 'point', x, z });
const reta = (x0, z0, x1, z1) => ({ id: uid(), type: 'polyline', x: x0, z: z0, interpolation: 'linear', points: [{ x: x0, z: z0 }, { x: x1, z: z1 }] });
const tam = (els, perto, longe, alcance, extra = {}) => ({ controlElements: els, controlTargetScale: perto, controlBaseScale: longe, controlInfluence: alcance, unifyControlValue: true, unifyControlInfluence: true, ...extra });
const morf = (ctrls, alcance, extra = {}) => ({ morphEnabled: true, morphControls: ctrls, morphStrength: alcance, morphUnifyStrength: true, unifyMorphControlValue: true, morphTargetScale: 1, ...extra });
const placa = { width: 500, height: 500, unidade: 'px', canvasEdgeMethod: 'strict', shape: 'none' };
const moldura = (escala, metodo = 'strict') => ({ shape: 'rounded_rectangle', scale: escala, boundaryCornerRadius: 0, boundaryMethod: metodo });

export const H = { uid, camadaPoli, camadaMorf, elipse, retArred, subdivide, desloca, paraClipper, tracos, ponto, reta, tam, morf, placa, moldura };

// ---------------------------------------------------------------- os presets
export function criarRecriados() {
  const base = [
    { id: '165', nome: 'Anel de traços', estado: { ...placa, pattern: 'concentric', concentricRings: 21, concentricRingSpacing: 10.4, concentricSpacing: 15.5, concentricRotateToPath: true, pointShape: 'rectangle', pointSize: 10.5, pointWidth: 10.5, pointHeight: 4.6, pointCornerRadius: 0, pointRotation: 45, color: '#7fb2f5', shape: 'circle', scale: 0.88, boundaryMethod: 'strict', ...tam([ponto(0, 0)], 0, 1, 99, { sizeHardEdge: true }) } },
    { id: '164', nome: 'Espiral pontilhada', estado: { ...placa, pattern: 'spiral', spiralPoints: 950, spiralLoops: 14.3, spiralRadius: 215, spiralInnerRadius: 28, spiralRadialBias: 1, spiralEvenSpacing: false, pointShape: 'circle', pointSize: 9.5, color: '#f0605a', ...tam([ponto(0, 0)], 0.05, 1, 250) } },
    { id: '163', nome: 'Girassol recortado', estado: { ...placa, pattern: 'fibonacci', fibPoints: 212, fibAngle: 137.508, fibDensity: 13, pointShape: 'circle', pointSize: 11.5, color: '#6ee68a' } },
    { id: '159', nome: 'Explosão radial', estado: { ...placa, pattern: 'free_canvas', freeCanvasShape: raios159(), color: '#f27aa6' } },
    { id: '157', nome: 'Quadrados que viram estrelas', estado: { ...placa, pattern: 'array', spacingX: 25, spacingZ: 25, pointShape: 'rectangle', pointSize: 16, pointWidth: 16, pointHeight: 16, pointCornerRadius: 1.5, color: '#f2ec5c', ...moldura(0.93),
      ...morf([reta(-250, -250, 250, 250)], 170, { morphTarget: { shapeType: 'star', params: { points: 4, innerRatio: 38, rounding: 0.35 } }, morphTargetScale: 1.3, morphTargetAngle: 45 }), ...tam([ponto(0, 0)], 0.4, 1, 200) } },
    { id: '156', nome: 'Folhas em colmeia', estado: { ...placa, pattern: 'array', arrangement: 'hexagonal', spacingX: 60, spacingZ: 69.28, pointShape: 'custom', customShape: folhasHex(), pointSize: 80, pointRotation: 30, color: '#5ef0a0', ...moldura(0.83, 'clip') } },
    { id: '155', nome: 'Cata-ventos', estado: { ...placa, pattern: 'array', spacingX: 26, spacingZ: 26, pointShape: 'custom', customShape: [camadaPoli([[-0.5, 0.13], [0, -0.13], [0.5, -0.13], [0, 0.13]])], pointSize: 40, pointRotation: 25, gridSpinStep: 90, gridSpinAxis: 'both', color: '#9aa6f5', ...tam([ponto(0, 0)], 1, 0.3, 300) } },
    { id: '154', nome: 'Linhas em Y', estado: { ...placa, pattern: 'free_canvas', freeCanvasShape: tracos(linhas154(), 12.5), color: '#3fd0f2' } },
    { id: '153', nome: 'Flores em X', estado: { ...placa, pattern: 'array', arrangement: 'diamond', spacingX: 21.5, spacingZ: 34, pointShape: 'custom', customShape: flor4(), pointSize: 38, color: '#f5b733', ...tam([ponto(0, 0)], 1, 0.55, 320) } },
    { id: '152', nome: 'Trios de triângulos', estado: { ...placa, pattern: 'array', arrangement: 'hexagonal', spacingX: 34, spacingZ: 39, pointShape: 'custom', customShape: trio(), pointSize: 50, color: '#f2405e', ...tam([ponto(0, 0)], 1, 0.28, 300) } },
    { id: '151', nome: 'Olhos', estado: { ...placa, pattern: 'array', arrangement: 'diamond', spacingX: 24, spacingZ: 24, pointShape: 'custom', customShape: olho(), pointSize: 37, gridSpinStep: 180, gridSpinAxis: 'col', color: '#c8f03a', ...moldura(0.9) } },
    { id: '150', nome: 'Hexágonos em chevron', estado: { ...placa, pattern: 'array', arrangement: 'hexagonal', spacingX: 29, spacingZ: 38.5, pointShape: 'custom', customShape: hexParaChevron(), pointSize: 31, color: '#45f5f2',
      ...morf([reta(-300, 250, 300, 250)], 470), ...tam([reta(-300, -250, 300, -250)], 1, 0.4, 500) } },
    { id: '149', nome: 'Barras que viram X', estado: { ...placa, pattern: 'array', arrangement: 'diamond', spacingX: 28.75, spacingZ: 28.75, pointShape: 'custom', customShape: barraParaX(), pointSize: 30, color: '#8ef03a', ...morf([reta(-300, 0, 300, 0)], 195) } },
    { id: '148', nome: 'Trama de cesto', estado: { ...placa, pattern: 'array', angle: 45, spacingX: 48, spacingZ: 48, pointShape: 'custom', customShape: [retArred(0, -0.25, 0.9, 0.4, 0.06), retArred(0, 0.25, 0.9, 0.4, 0.06)], pointSize: 48, gridSpinStep: 90, gridSpinAxis: 'both', color: '#f7bb3b', ...moldura(0.92, 'clip'), canvasEdgeMethod: 'clip' } },
    { id: '147', nome: 'Hélices', estado: { ...placa, pattern: 'array', arrangement: 'hexagonal', spacingX: 21.9, spacingZ: 52.5, pointShape: 'star', starPoints: 3, starInnerRatio: 22, starRadius: 2, pointSize: 30, color: '#f08a4b', ...moldura(0.9),
      ...morf([ponto(250, 250)], 420, { morphTarget: { shapeType: 'star', params: { points: 3, innerRatio: 40, rounding: 1 } } }) } },
    { id: '146', nome: 'Losangos que viram asas', estado: { ...placa, pattern: 'array', arrangement: 'diamond', spacingX: 16, spacingZ: 16, pointShape: 'custom', customShape: losangoParaAsa(), pointSize: 27, color: '#3ff0dc', ...moldura(0.85), ...morf([reta(-300, 250, 300, 250)], 430) } },
  ];
  return [...base, ...criarMais(H)];
}
