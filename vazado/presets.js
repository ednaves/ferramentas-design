// Vazado · presets: repositório oficial (grátis), marketplace oficial (nossos, por categoria) e comunidade (designs públicos, com autoria).
// Os estados guardam só o que difere dos valores padrão; as camadas de forma vêm comprimidas (n = nós, mn = nós de metamorfose).

import { criarRecriados } from './recriados.js?v=3';

const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------- descompressão
const dec = (a) => a.length === 2 ? { x: a[0], y: a[1], hIn: { x: a[0], y: a[1] }, hOut: { x: a[0], y: a[1] } } : { x: a[0], y: a[1], hIn: { x: a[2], y: a[3] }, hOut: { x: a[4], y: a[5] } };
let seq = 0;
function camada(c) {
  if (!c || !Array.isArray(c.n)) return c;
  const { n, mn, ...resto } = c, out = { id: 'c' + (++seq), name: 'Camada', isClosed: true, isHidden: false, ...resto, nodes: n.map(dec) };
  if (mn) out.morphNodes = mn.map(dec);
  return out;
}
export const CHAVES_FORMA = ['customShape', 'customBoundaryShape', 'pathPatternShape', 'freeCanvasShape'];
export function descomprime(estado) {
  const e = clone(estado);
  for (const k of CHAVES_FORMA) if (Array.isArray(e[k])) e[k] = e[k].map(camada);
  return e;
}

// ---------------------------------------------------------------- formas de apoio (coordenadas unitárias, ~-0.5..0.5)
const N = (x, y, ix = x, iy = y, ox = x, oy = y) => [x, y, ix, iy, ox, oy];
const K = 0.5522847498;
const circulo = (cx, cy, r) => { const k = r * K; return [N(cx, cy - r, cx - k, cy - r, cx + k, cy - r), N(cx + r, cy, cx + r, cy - k, cx + r, cy + k), N(cx, cy + r, cx + k, cy + r, cx - k, cy + r), N(cx - r, cy, cx - r, cy + k, cx - r, cy - k)]; };
const poligono = (pts) => pts.map(([x, y]) => [x, y]);
const FORMAS = {
  gota: [{ isClosed: true, mirrorMode: 0, n: [N(0, -0.5, -0.08, -0.32, 0.08, -0.32), N(0.33, 0.17, 0.33, -0.04, 0.33, 0.35), N(0, 0.5, 0.18, 0.5, -0.18, 0.5), N(-0.33, 0.17, -0.33, 0.35, -0.33, -0.04)] }],
  cruz: [{ isClosed: true, mirrorMode: 0, n: poligono([[-0.14, -0.5], [0.14, -0.5], [0.14, -0.14], [0.5, -0.14], [0.5, 0.14], [0.14, 0.14], [0.14, 0.5], [-0.14, 0.5], [-0.14, 0.14], [-0.5, 0.14], [-0.5, -0.14], [-0.14, -0.14]]) }],
  folha: [{ isClosed: true, mirrorMode: 0, n: [N(0, -0.5, -0.32, -0.22, 0.32, -0.22), N(0, 0.5, 0.32, 0.22, -0.32, 0.22)] }],
  lua: [{ isClosed: true, mirrorMode: 0, n: circulo(0, 0, 0.5) }, { isClosed: true, mirrorMode: 0, booleanRole: 'subtract', n: circulo(0.2, -0.1, 0.42) }],
  anel: [{ isClosed: true, mirrorMode: 0, n: circulo(0, 0, 0.5) }, { isClosed: true, mirrorMode: 0, booleanRole: 'subtract', n: circulo(0, 0, 0.26) }],
  seta: [{ isClosed: true, mirrorMode: 0, n: poligono([[0, -0.5], [0.42, -0.06], [0.16, -0.06], [0.16, 0.5], [-0.16, 0.5], [-0.16, -0.06], [-0.42, -0.06]]) }],
  petala: [{ isClosed: true, mirrorMode: 0, n: [N(0, 0.5, 0.06, 0.5, -0.06, 0.5), N(-0.3, -0.12, -0.3, 0.2, -0.3, -0.36), N(0, -0.5, -0.17, -0.5, 0.17, -0.5), N(0.3, -0.12, 0.3, -0.36, 0.3, 0.2)] }],
};
const forma = (nome) => clone(FORMAS[nome]);

// ---------------------------------------------------------------- controles de apoio
const ponto = (x, z, extra = {}) => ({ type: 'point', x, z, ...extra });
const linha = (pts, extra = {}) => ({ type: 'polyline', x: pts[0][0], z: pts[0][1], interpolation: 'linear', points: pts.map(([x, z]) => ({ x, z })), ...extra });
const curva = (pts, extra = {}) => ({ ...linha(pts, extra), interpolation: 'spline' });

// ---------------------------------------------------------------- regras "IA sob medida"
const REGRAS = {
  rosacea: { name: 'Rosácea', params: [{ key: 'rings', label: 'Anéis', default: 8, min: 1, max: 20, unit: 'count' }, { key: 'ringGap', label: 'Distância entre anéis', default: 26, min: 6, max: 80, unit: 'mm' }, { key: 'base', label: 'Furos no 1º anel', default: 6, min: 3, max: 24, unit: 'count' }, { key: 'twist', label: 'Torção', default: 15, min: -90, max: 90, unit: 'deg' }],
    body: [{ hole: { x: 0, z: 0 } }, { for: 'r', from: 1, to: 'rings+1', do: [{ let: { n: 'base*r' } }, { for: 'k', from: 0, to: 'n', do: [{ hole: { r: 'r*ringGap', a: 'k*360/n + r*twist', rotation: 'k*360/n + r*twist', size: '1 - r/(rings+2)*0.6' } }] }] }] },
  ondulacao: { name: 'Ondulação', params: [{ key: 'n', label: 'Furos por lado', default: 33, min: 5, max: 80, unit: 'count' }, { key: 'gap', label: 'Passo', default: 16, min: 4, max: 60, unit: 'mm' }, { key: 'freq', label: 'Frequência', default: 4, min: 0.5, max: 20, unit: 'deg' }],
    body: [{ for: 'i', from: 0, to: 'n', do: [{ for: 'j', from: 0, to: 'n', do: [{ let: { px: '(i-(n-1)/2)*gap + (j%2)*gap/2', pz: '(j-(n-1)/2)*gap*0.866' } }, { let: { d: 'hypot(px,pz)' } }, { hole: { x: 'px', z: 'pz', size: '0.3+0.7*abs(sin(d*freq))' } }] }] }] },
  senoide: { name: 'Grade senoidal', params: [{ key: 'cols', label: 'Colunas', default: 22, min: 2, max: 80, unit: 'count' }, { key: 'rows', label: 'Linhas', default: 22, min: 2, max: 80, unit: 'count' }, { key: 'gap', label: 'Passo', default: 22, min: 4, max: 60, unit: 'mm' }, { key: 'amp', label: 'Amplitude', default: 10, min: 0, max: 60, unit: 'mm' }, { key: 'freq', label: 'Frequência', default: 30, min: 0, max: 180, unit: 'deg' }],
    body: [{ for: 'i', from: 0, to: 'cols', do: [{ for: 'j', from: 0, to: 'rows', do: [{ hole: { x: '(i-(cols-1)/2)*gap', z: '(j-(rows-1)/2)*gap + sin(i*freq)*amp', rotation: 'cos(i*freq)*35', size: '0.55+0.45*abs(sin(j*freq))' } }] }] }] },
  sorteio: { name: 'Chuva', params: [{ key: 'n', label: 'Furos', default: 500, min: 10, max: 4000, unit: 'count' }, { key: 'w', label: 'Largura', default: 460, min: 50, max: 2000, unit: 'mm' }],
    body: [{ for: 'i', from: 0, to: 'n', do: [{ let: { px: '(rand(i,1)-0.5)*w', pz: '(rand(i,2)-0.5)*w' } }, { hole: { x: 'px', z: 'pz', size: '0.25+0.75*rand(i,3)^2', rotation: '20' } }] }] },
};
export const EXEMPLOS_REGRAS = REGRAS;

// ---------------------------------------------------------------- marketplace oficial (nossos designs, nas mesmas categorias)
export const CATEGORIAS = ['Geométricos', 'Formas personalizadas', 'Linhas', 'Fissuras de pedra', 'Meio-tom', 'IA sob medida'];
export const OFICIAIS = [
  // Geométricos
  { nome: 'Colmeia', cat: 'Geométricos', estado: { arrangement: 'hexagonal', spacingX: 30, spacingZ: 34, pointShape: 'polygon', polygonSides: 6, pointSize: 32, pointRotation: 30, polygonCornerRadius: 2, color: '#f7bb3b', controlElements: [ponto(0, 0, { influence: 260 })], controlTargetScale: 0.35 } },
  { nome: 'Girassol', cat: 'Geométricos', estado: { pattern: 'fibonacci', fibPoints: 520, fibDensity: 10.5, pointSize: 15, controlBaseScale: 1.25, controlTargetScale: 0.3, controlElements: [ponto(0, 0, { influence: 240 })], color: '#f7973b' } },
  { nome: 'Estrelas em espiral', cat: 'Geométricos', estado: { pattern: 'spiral', spiralRadius: 235, spiralLoops: 7, spiralPoints: 260, spiralInnerRadius: 20, spiralRotateToPath: true, pointShape: 'star', starPoints: 5, starInnerRatio: 45, starRadius: 1, pointSize: 22, color: '#3bb3f7', controlElements: [ponto(0, 0, { influence: 230 })], controlTargetScale: 0.35 } },
  { nome: 'Losangos girando', cat: 'Geométricos', estado: { arrangement: 'diamond', spacingX: 22, spacingZ: 22, pointShape: 'rectangle', pointSize: 20, pointWidth: 16, pointHeight: 16, pointCornerRadius: 2, pointRotation: 45, color: '#7a3bf7', angleControlElements: [linha([[-250, 250], [250, -250]], { influence: 330 })], activeControlMode: 'angle' } },
  { nome: 'Anéis concêntricos', cat: 'Geométricos', estado: { pattern: 'concentric', concentricRings: 9, concentricRingSpacing: 26, concentricSpacing: 22, concentricRotateToPath: true, pointShape: 'rectangle', pointSize: 14, pointWidth: 18, pointHeight: 7, pointCornerRadius: 3.5, color: '#f73b8a' } },
  { nome: 'Triângulos alternados', cat: 'Geométricos', estado: { spacingX: 26, spacingZ: 24, pointShape: 'polygon', polygonSides: 3, pointSize: 26, polygonCornerRadius: 2.5, gridSpinStep: 180, gridSpinAxis: 'both', color: '#3bf7a6', sizeNoise: 30, sizeNoiseMode: 'wave' } },
  // Formas personalizadas
  { nome: 'Gotas', cat: 'Formas personalizadas', estado: { arrangement: 'hexagonal', spacingX: 26, spacingZ: 34, pointShape: 'custom', customShape: forma('gota'), pointSize: 30, color: '#3b8af7', angleControlElements: [ponto(0, 0, { influence: 400 })], angleControlTarget: 180 } },
  { nome: 'Cruzes', cat: 'Formas personalizadas', estado: { spacingX: 30, spacingZ: 30, pointShape: 'custom', customShape: forma('cruz'), pointSize: 24, gridSpinStep: 45, gridSpinAxis: 'both', color: '#f74e3b' } },
  { nome: 'Folhas ao vento', cat: 'Formas personalizadas', estado: { arrangement: 'diamond', spacingX: 18, spacingZ: 26, pointShape: 'custom', customShape: forma('folha'), pointSize: 30, angleNoise: 22, sizeNoise: 25, color: '#5fbf3b' } },
  { nome: 'Anéis', cat: 'Formas personalizadas', estado: { spacingX: 32, spacingZ: 32, pointShape: 'custom', customShape: forma('anel'), pointSize: 28, controlElements: [linha([[-250, 0], [250, 0]], { influence: 220 })], controlTargetScale: 0.4, color: '#c53bf7' } },
  { nome: 'Setas', cat: 'Formas personalizadas', estado: { arrangement: 'hexagonal', spacingX: 28, spacingZ: 30, pointShape: 'custom', customShape: forma('seta'), pointSize: 22, angleControlElements: [ponto(0, 0, { influence: 360 })], angleControlTarget: 180, color: '#3bf7f0' } },
  { nome: 'Pétalas em flor', cat: 'Formas personalizadas', estado: { pattern: 'concentric', concentricRings: 7, concentricRingSpacing: 32, concentricSpacing: 26, concentricRotateToPath: true, pointShape: 'custom', customShape: forma('petala'), pointSize: 28, pointRotation: 90, color: '#f73b6b' } },
  // Linhas
  { nome: 'Topográfico', cat: 'Linhas', estado: { pattern: 'flow_lines', flowLineSpacing: 13, flowLineThickness: 3.5, flowLineCapStyle: 'round', morphEnabled: true, morphControls: [curva([[-60, -110], [110, -70], [90, 80], [-40, 120], [-130, 20]], { isClosed: true, influence: 150 })], color: '#1f9e6b' } },
  { nome: 'Fendas', cat: 'Linhas', estado: { arrangement: 'diamond', spacingX: 46, spacingZ: 11, pointShape: 'rectangle', pointSize: 25, pointWidth: 42, pointHeight: 4, pointCornerRadius: 2, lockHeight: true, lockRadius: true, controlElements: [ponto(0, 0, { influence: 280 })], controlTargetScale: 0.15, color: '#f7bb3b' } },
  { nome: 'Trama cruzada', cat: 'Linhas', estado: { pattern: 'cross_lines', crossLeftSpacing: 26, crossRightSpacing: 26, pointShape: 'rectangle', pointSize: 18, pointWidth: 18, pointHeight: 5, pointCornerRadius: 2.5, gridSpinStep: 90, gridSpinAxis: 'both', color: '#7a7af7' } },
  { nome: 'Espessura variável', cat: 'Linhas', estado: { pattern: 'flow_lines', flowLineSpacing: 16, flowLineThickness: 9, controlElements: [linha([[-250, 0], [250, 0]], { influence: 250 })], controlTargetScale: 0.15, color: '#f73b3b' } },
  // Fissuras de pedra
  { nome: 'Pedra', cat: 'Fissuras de pedra', estado: { pattern: 'voronoi', voronoiCellSize: 55, voronoiIrregularity: 75, voronoiGap: 4, voronoiCornerRadius: 5, color: '#9b8f7a' } },
  { nome: 'Pedra graduada', cat: 'Fissuras de pedra', estado: { pattern: 'voronoi', voronoiCellSize: 42, voronoiIrregularity: 85, voronoiGap: 3, voronoiCornerRadius: 3, controlElements: [linha([[-250, -250], [250, 250]], { influence: 300 })], controlTargetScale: 0.35, color: '#6b7a8f' } },
  { nome: 'Mosaico fino', cat: 'Fissuras de pedra', estado: { pattern: 'voronoi', voronoiCellSize: 28, voronoiIrregularity: 95, voronoiGap: 2.5, voronoiCornerRadius: 1.5, seed: 4242, color: '#c27a4e' } },
  // Meio-tom
  { nome: 'Meio-tom radial', cat: 'Meio-tom', estado: { spacingX: 13, spacingZ: 13, pointSize: 12.5, controlBaseScale: 0.12, controlTargetScale: 1, controlElements: [ponto(0, 0, { influence: 300 })], color: '#111110' } },
  { nome: 'Meio-tom linear', cat: 'Meio-tom', estado: { arrangement: 'hexagonal', spacingX: 11, spacingZ: 12, pointSize: 11.5, controlBaseScale: 0.08, controlTargetScale: 1, controlElements: [linha([[-250, -250], [-250, 250]], { influence: 500 })], color: '#3b5bf7' } },
  { nome: 'Meio-tom quadrado', cat: 'Meio-tom', estado: { spacingX: 14, spacingZ: 14, pointShape: 'rectangle', pointSize: 14, pointWidth: 14, pointHeight: 14, pointCornerRadius: 1, controlBaseScale: 0.1, controlTargetScale: 1, controlElements: [ponto(-140, -140, { influence: 260 }), ponto(150, 150, { influence: 220 })], pointRotation: 45, color: '#111110' } },
  // IA sob medida
  { nome: 'Ondulação', cat: 'IA sob medida', estado: { pattern: 'ai_custom', aiRule: REGRAS.ondulacao, aiRuleValues: {}, pointSize: 15, color: '#3b9ff7' } },
  { nome: 'Grade senoidal', cat: 'IA sob medida', estado: { pattern: 'ai_custom', aiRule: REGRAS.senoide, aiRuleValues: {}, pointShape: 'rectangle', pointSize: 18, pointWidth: 18, pointHeight: 8, pointCornerRadius: 4, color: '#a23bf7' } },
];

// ---------------------------------------------------------------- dados capturados (repositório grátis + comunidade)
let cache = null;
export async function carregarDados() {
  if (cache) return cache;
  const [cap, repo] = await Promise.all([fetch('dados/captura.json').then((r) => r.json()), fetch('dados/repo-oficiais.json').then((r) => r.json())]);
  const NOMES_REPO = ['Retângulos com borda', 'Fibonacci estrela', 'Diamante em metamorfose'];
  cache = {
    padroes: cap.defaults,
    repositorio: repo.map((e, i) => ({ nome: NOMES_REPO[i] || 'Preset ' + (i + 1), estado: descomprime(e) })),
    comunidade: cap.community.map((c, i) => ({ nome: c.titulo || 'Design ' + (i + 1), autor: c.autor || 'Anónimo', estado: descomprime(c.estado) })),
    oficiais: OFICIAIS.map((o) => ({ ...o, estado: descomprime(o.estado) })),
    recriados: criarRecriados(),
  };
  return cache;
}

// formas prontas para o ponto personalizado (já descomprimidas)
export const NOMES_FORMAS = { gota: 'Gota', cruz: 'Cruz', folha: 'Folha', lua: 'Lua', anel: 'Anel', seta: 'Seta', petala: 'Pétala' };
export const formaPronta = (nome) => forma(nome).map(camada);
