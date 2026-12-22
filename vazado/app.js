// Vazado · editor de padrões de furos (chapas vazadas, brises, painéis perfurados).
// Mesmo modelo de estado e os mesmos controles da ferramenta de referência: os mesmos parâmetros dão o mesmo resultado.
import { h, aviso, baixar, preencherRange } from '../comum/estudio.js';
import { guardado } from '../comum/painel.js';
import { lerGeo } from '../comum/motor.js';
import { LOGOS } from '../comum/logos.js';
import { faixaCores, usarNoCampo } from '../comum/cores.js';
import { carregarDados, descomprime, EXEMPLOS_REGRAS, NOMES_FORMAS, formaPronta, CHAVES_FORMA } from './presets.js?v=23';

const Mo = window.Motor, Dz = window.Desenho, $ = (s) => document.querySelector(s);
const mem = guardado('vazado:');
const clone = (o) => JSON.parse(JSON.stringify(o));
const fmt = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();
const uid = () => Math.random().toString(36).slice(2, 10);

let D = null, S = null, DADOS = null;
let IMG = null; // { src, el, w, h }
let aba = 'size', sel = null, ferr = null, rascunho = null, regua = null, arrasto = null, sobre = null;
let res = { furos: [], tracos: null }, met = { pontos: 0, proporcao: 0 }, ms = 0, avisoMotor = '';
let vista = { z: 1, x: 0, y: 0 }, fixo = null;
let sincronizar = mem.get('sincronizar', false);

// ---------------------------------------------------------------- ícones
const SV = (d, w = 14) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO = {
  mover: '<path d="M5 3l14 7-6 2-2 6z"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  repo: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4"/><path d="M3 17l9 4 9-4"/>',
  tela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',
  contorno: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  gradiente: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  ponto: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>',
  linha: '<path d="M4 12h16"/>',
  curva: '<path d="M4 18C8 6 16 6 20 6"/>',
  estilo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  modo: '<circle cx="6" cy="6" r="1.4"/><circle cx="12" cy="6" r="1.4"/><circle cx="18" cy="6" r="1.4"/><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/><circle cx="6" cy="18" r="1.4"/><circle cx="12" cy="18" r="1.4"/><circle cx="18" cy="18" r="1.4"/>',
  dado: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="15" r=".8" fill="currentColor"/><circle cx="15" cy="9" r=".8" fill="currentColor"/><circle cx="9" cy="15" r=".8" fill="currentColor"/>',
  valor: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  alcance: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="2"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 13a8 8 0 0 0 14 4l2-2"/><path d="M4 4v5h5M20 20v-5h-5"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  aberto: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  restaurar: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  regua: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  ajustar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  refazer: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  loja: '<path d="M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16"/>',
  baixar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  subir: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  circulo: '<circle cx="12" cy="12" r="7"/>',
  retangulo: '<rect x="5" y="5" width="14" height="14" rx="1.5"/>',
  poligono: '<path d="M12 4l7 4v8l-7 4-7-4V8z"/>',
  estrela: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5L12 16.4 7.1 19l1-5.5L4 9.7 9.6 9z"/>',
  livre: '<path d="M4 16c3-9 6 3 9-5s5-1 7-5"/>',
};
const ico = (n, w) => { const s = document.createElement('span'); s.className = 'ic'; s.style.display = 'inline-flex'; s.innerHTML = SV(ICO[n] || '', w); return s; };

// ---------------------------------------------------------------- abas do controle de gradiente
const ABAS = {
  size: { nome: 'Tamanho', fluxo: 'Espessura', lista: 'controlElements', alvo: 'controlTargetScale', base: 'controlBaseScale', inf: 'controlInfluence', uniVal: 'unifyControlValue', uniInf: 'unifyControlInfluence', ruido: 'sizeNoise', semente: 'sizeNoiseSeed', img: 'sizeImage', pre: 'size', passo: 0.01, rot: 'Escala Central', un: 'Proporção' },
  spacing: { nome: 'Espaçamento', fluxo: 'Espaçamento', lista: 'spacingControlElements', alvo: 'spacingControlTarget', base: 'spacingControlBase', inf: 'spacingControlInfluence', uniVal: 'unifySpacingControlValue', uniInf: 'unifySpacingControlInfluence', ruido: 'spacingNoise', semente: 'spacingNoiseSeed', img: 'spacingImage', pre: 'spacing', passo: 0.01, rot: 'Espaçamento Central', un: 'Multiplicador' },
  angle: { nome: 'Ângulo', fluxo: 'Curvatura', lista: 'angleControlElements', alvo: 'angleControlTarget', base: 'angleControlBase', inf: 'angleControlInfluence', uniVal: 'unifyAngleControlValue', uniInf: 'unifyAngleControlInfluence', ruido: 'angleNoise', semente: 'angleNoiseSeed', img: 'angleImage', pre: 'angle', passo: 1, rot: 'Ângulo Central', un: 'Graus (°)' },
  shape: { nome: 'Forma', fluxo: 'Direção', lista: 'morphControls', alvo: 'morphTargetScale', base: null, inf: 'morphStrength', uniVal: 'unifyMorphControlValue', uniInf: 'morphUnifyStrength', ruido: 'morphNoise', semente: 'morphNoiseSeed', img: 'shapeImage', pre: 'shape', passo: 0.01, rot: 'Escala de Destino', un: 'Proporção' },
};
const PADROES = [
  ['faixas', 'Faixas'], ['random', 'Aleatório'], ['array', 'Matriz'], ['path', 'Caminho'], ['spiral', 'Espiral'], ['concentric', 'Concêntrico'], ['fibonacci', 'Fibonacci'],
  ['cross_lines', 'Cruzadas'], ['voronoi', 'Fissuras'], ['flow_lines', 'Fluxo'], ['free_canvas', 'Tela livre'], ['ai_custom', 'IA sob medida'],
];
const fluxo = () => S.pattern === 'flow_lines';
// unidades: os números do estado são os mesmos do motor; a unidade diz como lê-los e exportá-los
const MMU = { px: 25.4 / 96, mm: 1, cm: 10, in: 25.4 }, NOME_UN = { px: 'px', mm: 'mm', cm: 'cm', in: 'pol' };
const UN = () => NOME_UN[S?.unidade] || 'px';
const passoUn = () => ({ px: 1, mm: 0.5, cm: 0.1, in: 0.05 }[S?.unidade] || 1);
const arredTela = (v) => { const p = { px: 1, mm: 0.1, cm: 0.01, in: 0.01 }[S.unidade] || 1; return Math.max(p, +(Math.round(v / p) * p).toFixed(4)); };
const r9 = (x) => { const n = Math.round(x * 1e4) / 1e4; return Math.abs(x - n) < 1e-6 * Math.max(1, Math.abs(x)) ? n : +x.toPrecision(12); };
function trocaUnidade(v) {
  if (!MMU[v] || v === S.unidade) return;
  const f = MMU[S.unidade] / MMU[v];
  if (f !== 1) { escalarEstado(S, S.width * f, S.height * f); for (const k of ['width', 'height', ...MM]) if (typeof S[k] === 'number') S[k] = r9(S[k]); }
  S.unidade = v; mudou(true);
}
const celulas = () => S.pattern === 'voronoi' || S.pattern === 'free_canvas';
const lista = () => (S[ABAS[aba].lista] ||= []);

// ---------------------------------------------------------------- saneamento (mesmos limites da referência)
const lim = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
function sanear(e) {
  e.width = lim(e.width, 0.1, 1e5, 500); e.height = lim(e.height, 0.1, 1e5, 500);
  e.polygonSides = Math.round(lim(e.polygonSides, 3, 20, 6)); e.starPoints = Math.round(lim(e.starPoints, 3, 20, 5)); e.starInnerRatio = lim(e.starInnerRatio, 10, 90, 50);
  for (const k of ['sizeNoise', 'spacingNoise', 'angleNoise', 'morphNoise']) e[k] = lim(e[k], 0, 200, 0);
  e.pointsCount = Math.round(lim(e.pointsCount, 1, 20000, 100)); e.pathCopies = Math.round(lim(e.pathCopies, 1, 200, 1));
  for (const k of ['sizeImageContrast', 'spacingImageContrast', 'angleImageContrast', 'shapeImageContrast']) e[k] = lim(e[k], 0.2, 3, 1);
  for (const k of ['controlInfluence', 'spacingControlInfluence', 'angleControlInfluence', 'morphStrength']) e[k] = Math.max(0.01, +e[k] || 1);
  if (e.activeControlMode === 'morph') e.activeControlMode = 'shape';
  for (const k of ['controlElements', 'spacingControlElements', 'angleControlElements', 'morphControls']) e[k] = (Array.isArray(e[k]) ? e[k] : []).map((c) => ({ id: c.id || uid(), ...c }));
  for (const k of CHAVES_FORMA) if (!Array.isArray(e[k])) e[k] = [];
  const FX = { faixaLargura: 100, faixaPasso: 98, faixaEsp: 0.5, faixaComp: 1, faixaInc: 20, faixaDesl: 0.25, faixaCampoAng: 35, faixaCampoAlc: 1.1, faixaCampoPos: 0, faixaVarEsp: -0.82, faixaVarInc: -34 };
  for (const k in FX) if (typeof e[k] !== 'number' || !isFinite(e[k])) e[k] = FX[k];
  if (e.fundo && !/^#[0-9a-f]{6}$/i.test(e.fundo)) delete e.fundo;
  if (!MMU[e.unidade]) e.unidade = 'px';
  if (!['clip', 'strict', 'center'].includes(e.canvasEdgeMethod)) e.canvasEdgeMethod = 'clip';
  return e;
}
const comPadroes = (diff) => sanear(Object.assign(clone(D), descomprime(diff || {})));

// ---------------------------------------------------------------- escala de parâmetros (tela sincronizada / ajustar preset)
const MM = ['faixaLargura', 'faixaPasso', 'spacingX', 'spacingZ', 'gridOffsetX', 'gridOffsetZ', 'minDistance', 'pointSize', 'pointWidth', 'pointHeight', 'pointCornerRadius', 'polygonCornerRadius', 'starRadius', 'pathSpacing', 'pathSpacingIncrement', 'pathOffset', 'pathCopyOffset', 'pathCopyShift', 'spiralRadius', 'spiralInnerRadius', 'concentricSpacing', 'concentricRingSpacing', 'fibDensity', 'crossLeftSpacing', 'crossRightSpacing', 'voronoiCellSize', 'voronoiGap', 'voronoiCornerRadius', 'flowLineSpacing', 'flowLineThickness', 'flowLineCornerRadius', 'offset', 'boundaryCornerRadius', 'controlInfluence', 'spacingControlInfluence', 'angleControlInfluence', 'morphStrength', 'imgOffX', 'imgOffY', 'imgScale'];
function escalarEstado(e, W, H) {
  if (!(e.width > 0 && e.height > 0 && W > 0 && H > 0)) return e;
  const r = Math.min(W / e.width, H / e.height), area = W * H / (e.width * e.height * r * r);
  for (const k of MM) if (typeof e[k] === 'number') e[k] *= r;
  e.pointsCount = Math.max(1, Math.round(e.pointsCount * area));
  if (r !== 1) e.noiseScale = (e.noiseScale || 1) * r;
  if (e.aiRuleScale || e.pattern === 'ai_custom') e.aiRuleScale = (e.aiRuleScale || 1) * r;
  const P = (p) => { p.x *= r; p.z *= r; };
  for (const k of ['controlElements', 'spacingControlElements', 'angleControlElements', 'morphControls']) for (const c of e[k] || []) {
    P(c); if (c.points) c.points.forEach(P); for (const a of ['x2', 'c1x']) if (c[a] !== undefined) { c[a] *= r; c[a.replace('x', 'z')] *= r; }
    if (typeof c.influence === 'number') c.influence *= r; if (typeof c.cornerRadius === 'number') c.cornerRadius *= r;
  }
  const N = (n) => { n.x *= r; n.y *= r; n.hIn.x *= r; n.hIn.y *= r; n.hOut.x *= r; n.hOut.y *= r; };
  for (const k of ['customBoundaryShape', 'pathPatternShape', 'freeCanvasShape']) for (const c of e[k] || []) (c.nodes || []).forEach(N);
  e.width = W; e.height = H;
  return e;
}

// ---------------------------------------------------------------- histórico e rascunho
let hist = [], refaz = [], ultimo = '', tHist = 0;
const foto = () => JSON.stringify(S);
function registrar() {
  clearTimeout(tHist); tHist = 0;
  const agora = foto(); if (agora === ultimo) return;
  if (ultimo) { hist.push(ultimo); if (hist.length > 80) hist.shift(); refaz = []; }
  ultimo = agora; mem.set('rascunho', S); botoesHist();
}
function desfazer() { registrar(); if (!hist.length) return; refaz.push(ultimo); ultimo = hist.pop(); S = JSON.parse(ultimo); mem.set('rascunho', S); sel = null; tudo(); }
function refazer() { registrar(); if (!refaz.length) return; hist.push(ultimo); ultimo = refaz.pop(); S = JSON.parse(ultimo); mem.set('rascunho', S); sel = null; tudo(); }
function botoesHist() { const a = $('#bDesfazer'), b = $('#bRefazer'); if (a) a.disabled = !hist.length && foto() === ultimo; if (b) b.disabled = !refaz.length; }

function mudou(reconstruir = false) {
  gerar();
  clearTimeout(tHist); tHist = setTimeout(registrar, 350);
  if (reconstruir) montar(); else desenhar();
}
function tudo() { montar(); gerar(); botoesHist(); }

// ---------------------------------------------------------------- motor (worker)
const worker = new Worker('motor.js?v=13');
let ocupado = false, pendente = false, lumMsg;
function estadoMotor() { return { ...S, bgImageSrc: IMG ? 'imagem' : null }; }
function gerar() {
  if (ocupado) { pendente = true; return; }
  ocupado = true; pendente = false;
  const msg = { id: Date.now(), estado: estadoMotor() };
  if (lumMsg !== undefined) { msg.lum = lumMsg; lumMsg = undefined; }
  worker.postMessage(msg);
}
worker.onmessage = (e) => {
  ocupado = false;
  if (e.data.erro) { avisoMotor = 'Erro: ' + e.data.erro; }
  else { res = { furos: e.data.furos, tracos: e.data.tracos, linhas: e.data.linhas }; ms = e.data.ms; avisoMotor = e.data.aviso ? 'Regra: ' + e.data.aviso : ''; try { met = Dz.metricas(S, res); } catch (err) { met = { pontos: res.furos.length, proporcao: 0 }; } }
  desenhar(); rodape();
  if (pendente) gerar();
};

// ---------------------------------------------------------------- componentes de painel (no desenho da referência)
const alvoDe = (alvo) => () => (typeof alvo === 'function' ? alvo() : alvo);
let rebuildPendente = false;

// campo numérico: arraste para os lados (no rótulo ou no campo) para ajustar; clique para digitar; ↑↓ e roda com o campo ativo
function num(rot, alvo, k, o = {}) {
  const obj = alvoDe(alvo), passo = o.passo ?? 1, dec = o.dec ?? 3;
  const inp = h('input', { type: 'text', inputmode: 'decimal', class: 'nin', 'aria-label': rot, spellcheck: 'false', autocomplete: 'off', title: 'Arraste para os lados para ajustar (Shift ×10, Alt ÷10). Clique para digitar.' });
  const ler = () => { const v = obj()?.[k]; return typeof v === 'number' && isFinite(v) ? v : (o.padrao ?? 0); };
  const mostra = () => { inp.value = fmt(ler(), dec); };
  const limita = (v) => { if (o.min !== undefined) v = Math.max(o.min, v); if (o.max !== undefined) v = Math.min(o.max, v); if (o.inteiro) v = Math.round(v); return v; };
  let arr = null;
  const aplica = (v) => {
    v = limita(+v); const t = obj(); if (!t || !isFinite(v)) { mostra(); return; }
    const ant = ler(); if (v === ant && t[k] !== undefined) { mostra(); return; }
    t[k] = v; mostra(); o.aoMudar?.(v, ant);
    if (o.reconstruir && arr) { rebuildPendente = true; mudou(false); } else mudou(!!o.reconstruir);
  };
  const inicia = (e, foco) => {
    if (e.button !== 0 || (foco && document.activeElement === inp)) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    arr = { x: e.clientX, v0: ler(), moveu: false, foco };
  };
  const move = (e) => {
    if (!arr) return; const dx = e.clientX - arr.x;
    if (!arr.moveu && Math.abs(dx) < 3) return;
    if (!arr.moveu) { arr.moveu = true; inp.classList.add('arrastando'); document.body.style.cursor = 'ew-resize'; inp.blur(); }
    const f = e.shiftKey ? 10 : e.altKey ? 0.1 : 1, p = passo * f;
    aplica(+(arr.v0 + Math.round(dx / 2) * p).toFixed(6));
  };
  const solta = () => {
    if (!arr) return; const { moveu, foco } = arr; arr = null; inp.classList.remove('arrastando'); document.body.style.cursor = '';
    if (!moveu && foco) { inp.focus(); inp.select(); }
    if (rebuildPendente) { rebuildPendente = false; montar(); }
    o.aoSoltar?.();
  };
  inp.addEventListener('pointerdown', (e) => inicia(e, true)); inp.addEventListener('pointermove', move);
  inp.addEventListener('pointerup', solta); inp.addEventListener('pointercancel', solta);
  inp.addEventListener('change', () => { const v = parseFloat(String(inp.value).replace(',', '.')); if (isFinite(v)) aplica(v); else mostra(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') inp.blur();
    else if (e.key === 'Escape') { mostra(); inp.blur(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); aplica(+(ler() + (e.key === 'ArrowUp' ? 1 : -1) * passo * (e.shiftKey ? 10 : 1)).toFixed(6)); }
  });
  inp.addEventListener('wheel', (e) => { if (document.activeElement !== inp) return; e.preventDefault(); aplica(+(ler() + (e.deltaY < 0 ? 1 : -1) * passo * (e.shiftKey ? 10 : 1)).toFixed(6)); }, { passive: false });
  mostra();
  const r = h('div', { class: 'rot', title: 'Arraste para os lados para ajustar' }, h('span', {}, rot), o.un ? h('span', { class: 'un' + (o.unAmb ? ' amb' : '') }, o.un) : null);
  r.addEventListener('pointerdown', (e) => inicia(e, false)); r.addEventListener('pointermove', move); r.addEventListener('pointerup', solta); r.addEventListener('pointercancel', solta);
  const el = h('div', { class: 'f' + (o.cls ? ' ' + o.cls : '') }, r, inp);
  el.atualiza = mostra;
  return el;
}
const g2 = (...f) => h('div', { class: 'g2' }, ...f.filter(Boolean));
function selecao(rot, alvo, k, opcoes, o = {}) {
  const obj = alvoDe(alvo), s = h('select', { class: 'vsel', 'aria-label': rot || k });
  for (const [v, n] of opcoes) s.append(h('option', { value: v }, n));
  s.value = String(obj()?.[k] ?? opcoes[0][0]);
  s.addEventListener('change', () => { const t = obj(); const v = s.value; t[k] = typeof t[k] === 'number' ? +v : v; o.aoMudar?.(v); mudou(o.reconstruir !== false); });
  return rot ? h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, rot)), s) : s;
}
function segs(opcoes, atual, aoMudar) {
  const el = h('div', { class: 'segs' });
  for (const [v, n, ic] of opcoes) el.append(h('button', { type: 'button', class: String(v) === String(atual) ? 'on' : '', onclick: () => aoMudar(v) }, ic ? ico(ic, 13) : null, n));
  return el;
}
function chave(rot, alvo, k, o = {}) {
  const obj = alvoDe(alvo), c = h('input', { type: 'checkbox' }); c.checked = !!obj()?.[k];
  c.addEventListener('change', () => { obj()[k] = c.checked; o.aoMudar?.(c.checked); mudou(o.reconstruir !== false); });
  return h('label', { class: 'chave', title: o.dica || '' }, h('span', {}, rot), c, h('i'));
}
function deslize(rot, alvo, k, min, max, passo, o = {}) {
  const obj = alvoDe(alvo), v0 = obj()?.[k] ?? min;
  const r = h('input', { type: 'range', class: 'vr', min, max, step: passo, value: v0, 'aria-label': rot });
  const out = h('span', { class: 'v' }, fmt(v0, 2) + (o.un || ''));
  preencherRange(r);
  r.addEventListener('input', () => { preencherRange(r); out.textContent = fmt(+r.value, 2) + (o.un || ''); obj()[k] = +r.value; o.aoMudar?.(+r.value); mudou(false); });
  return h('div', { class: 'desl' }, h('div', { class: 'topo-d' }, o.ic ? ico(o.ic, 13) : null, h('span', {}, rot), o.extra || null, out), r);
}
const nota = (t) => h('p', { class: 'nota' }, t);
const av = (titulo, ...filhos) => h('details', { class: 'av' }, h('summary', {}, titulo), h('div', {}, ...filhos.filter(Boolean)));
function card(id, titulo, icone, ...filhos) {
  const fechado = mem.get('fechado:' + id, false);
  const el = h('section', { class: 'card' + (fechado ? ' fechado' : '') });
  const seta = ico('chev', 14); seta.classList.add('seta');
  const cab = h('header', { title: fechado ? 'Mostrar' : 'Ocultar', onclick: () => { const f = !el.classList.contains('fechado'); el.classList.toggle('fechado', f); mem.set('fechado:' + id, f); cab.title = f ? 'Mostrar' : 'Ocultar'; } }, ico(icone, 14), h('b', {}, titulo), seta);
  el.append(cab, h('div', { class: 'corpo' }, ...filhos.flat().filter(Boolean)));
  return el;
}
function semente(k) { return h('button', { class: 'dado', type: 'button', title: 'Aleatorizar padrão de ruído', onclick: (e) => { e.preventDefault(); S[k] = Math.floor(Math.random() * 100000); mudou(true); } }, ico('dado', 13)); }

// menu com ícones (Forma, Modo de Padrão, Disposição)
let menuAberto = null;
document.addEventListener('pointerdown', (e) => { if (menuAberto && !menuAberto.contains(e.target)) menuAberto.fechar(); });
function menuIcones(alvo, k, itens, o = {}) {
  const obj = alvoDe(alvo), atual = itens.find((i) => i[0] === obj()?.[k]) || itens[0];
  const lst = h('div', { class: 'lista' + (o.cinco ? ' l5' : ''), hidden: true });
  const el = h('div', { class: 'menu' });
  el.fechar = () => { lst.hidden = true; el.classList.remove('aberto'); if (menuAberto === el) menuAberto = null; };
  const seta = ico('chev', 14); seta.classList.add('seta');
  const bt = h('button', { type: 'button', class: 'atual', onclick: () => { if (lst.hidden) { menuAberto?.fechar(); lst.hidden = false; el.classList.add('aberto'); menuAberto = el; } else el.fechar(); } },
    h('span', { class: 'icone' }, atual[2]()), h('span', {}, atual[1]), seta);
  for (const [v, n, f] of itens) lst.append(h('button', { type: 'button', class: v === atual[0] ? 'on' : '', title: n, onclick: () => { el.fechar(); if (v === obj()[k]) return; obj()[k] = v; o.aoMudar?.(v); mudou(true); } }, f(), o.cinco ? null : h('span', {}, n)));
  el.append(bt, lst);
  return el;
}
// ícones desenhados dos modos de padrão
function iconeCanvas(desenha, w = 44, hh = 30) {
  const c = document.createElement('canvas'), d = 2; c.width = w * d; c.height = hh * d; c.style.width = w + 'px'; c.style.height = hh + 'px';
  const x = c.getContext('2d'); x.scale(d, d); x.fillStyle = x.strokeStyle = '#a3a3a3'; x.lineWidth = 1.2; desenha(x, w, hh); return c;
}
const bola = (x, px, pz, r) => { x.beginPath(); x.arc(px, pz, r, 0, Math.PI * 2); x.fill(); };
const ICONES_PADRAO = {
  faixas: (x, w, hh) => { for (let j = 0; j < 3; j++) for (let i = -1; i < 7; i++) { const t = (i + 1) / 8, e = 1.2 + t * 4.2, sh = 3.2 - t * 2.6, x0 = 4 + i * 6 + (j % 2) * 3, y0 = 2 + j * 9; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + e, y0); x.lineTo(x0 + e + sh, y0 + 8.4); x.lineTo(x0 + sh, y0 + 8.4); x.closePath(); x.fill(); } },
  random: (x, w, hh) => { let s = 7; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280); for (let i = 0; i < 26; i++) bola(x, 3 + R() * (w - 6), 3 + R() * (hh - 6), 1.1 + R() * 0.8); },
  array: (x) => { for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) bola(x, 6 + i * 5.3, 6 + j * 6, 1.7); },
  path: (x, w, hh) => { for (let i = 0; i < 14; i++) { const t = i / 13; bola(x, 4 + t * (w - 8), hh / 2 + Math.sin(t * Math.PI * 2) * 9, 1.6); } },
  spiral: (x, w, hh) => { for (let i = 0; i < 40; i++) { const a = i * 0.42, r = 0.8 + i * 0.33; bola(x, w / 2 + Math.cos(a) * r, hh / 2 + Math.sin(a) * r, 1.1); } },
  concentric: (x, w, hh) => { for (let k = 1; k <= 3; k++) { const n = 6 * k; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; bola(x, w / 2 + Math.cos(a) * 4.3 * k, hh / 2 + Math.sin(a) * 4.3 * k, 1.1); } } bola(x, w / 2, hh / 2, 1.2); },
  fibonacci: (x, w, hh) => { for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 1.6 * Math.sqrt(i); bola(x, w / 2 + Math.cos(a) * r, hh / 2 + Math.sin(a) * r, 0.9); } },
  cross_lines: (x, w, hh) => { for (let i = -6; i < 12; i++) for (let j = 0; j < 9; j++) { const px = i * 5 + j * 3.2, pz = j * 3.6 + 1; if (px > 2 && px < w - 2 && pz < hh - 1) bola(x, px, pz, 1); } },
  voronoi: (x) => { x.beginPath(); const L = [[2, 2, 16, 4, 14, 16, 2, 14], [18, 3, 30, 2, 28, 13, 16, 15], [32, 2, 42, 3, 42, 15, 30, 14], [3, 17, 13, 18, 15, 28, 2, 28], [17, 17, 27, 16, 29, 28, 16, 28], [31, 17, 42, 18, 42, 28, 31, 28]]; for (const p of L) { x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); } x.fill(); },
  flow_lines: (x) => { x.lineWidth = 2; for (let j = 0; j < 5; j++) { x.beginPath(); for (let i = 0; i <= 22; i++) { const px = 2 + i * 1.82, pz = 4 + j * 5.5 + Math.sin(i / 22 * Math.PI * 2 + j * 0.3) * 2.6; i ? x.lineTo(px, pz) : x.moveTo(px, pz); } x.stroke(); } },
  free_canvas: (x) => { x.beginPath(); x.ellipse(13, 12, 8, 6, 0.4, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(27, 6); x.lineTo(40, 9); x.lineTo(33, 22); x.closePath(); x.fill(); x.beginPath(); x.arc(22, 23, 4, 0, Math.PI * 2); x.fill(); },
  ai_custom: (x, w, hh) => { x.lineWidth = 1.4; x.beginPath(); x.arc(w / 2, hh / 2, 11, 0, Math.PI * 2); x.stroke(); x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 2.1 : 7; i ? x.lineTo(w / 2 + Math.cos(a) * rr, hh / 2 + Math.sin(a) * rr) : x.moveTo(w / 2 + rr, hh / 2); } x.closePath(); x.fill(); },
};
const ICONES_DISP = {
  square: (x) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) bola(x, 8 + i * 5.6, 6 + j * 6, 1.7); },
  diamond: (x) => { for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) bola(x, 7 + i * 6 + (j % 2) * 3, 4 + j * 5.5, 1.6); },
  hexagonal: (x) => { for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) bola(x, 5 + i * 5.2 + (j % 2) * 2.6, 4 + j * 5.5, 1.7); },
};
const iconeSvg = (n) => () => ico(n, 18);

// ---------------------------------------------------------------- envio de SVG → camadas Bézier {nodes:[{x,y,hIn,hOut}]}
function camadasDeSVG(texto, { unitario = false, lado = 400 } = {}) {
  const g = lerGeo(texto), out = [];
  const esc = unitario ? 1 / Math.max(g.bw, g.bh) : lado / Math.max(g.bw, g.bh), cx = g.bx + g.bw / 2, cy = g.by + g.bh / 2;
  const T = (p) => ({ x: (p[0] - cx) * esc, y: (p[1] - cy) * esc });
  for (const sh of g.shapes) for (const sp of sh.subs) {
    if (!sp.segs.length) continue;
    const nos = [], ini = T(sp.start); nos.push({ x: ini.x, y: ini.y, hIn: { ...ini }, hOut: { ...ini } });
    for (const sg of sp.segs) { const a = T(sg.c1), b = T(sg.c2), p = T(sg.p); nos[nos.length - 1].hOut = a; nos.push({ x: p.x, y: p.y, hIn: b, hOut: { ...p } }); }
    const u = nos[nos.length - 1], f = nos[0];
    if (nos.length > 1 && Math.hypot(u.x - f.x, u.y - f.y) < 1e-6) { f.hIn = u.hIn; nos.pop(); }
    if (nos.length < 2) continue;
    out.push({ id: uid(), name: 'Camada', isClosed: sp.closed, isHidden: false, mirrorMode: 0, booleanRole: sh.knock ? 'subtract' : undefined, nodes: nos });
  }
  if (!out.length) throw new Error('O SVG não tem caminhos.');
  return out;
}
// logos do hub (o do Edson primeiro; os que você sobe em qualquer ferramenta aparecem aqui)
function gradeLogos(aoUsar) {
  return h('div', { class: 'k-logos-vz' }, [...LOGOS.EXEMPLOS, ...LOGOS.salvos()].map((it) => h('button', { type: 'button', title: 'Usar ' + it.nome + ' como contorno',
    onclick: async () => { const t = it.svg || await LOGOS.svgDe(it.id); if (t) { LOGOS.definirAtual(it.id); aoUsar(t); } } },
    h('img', { alt: it.nome, src: it.arquivo || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(it.svg) }))));
}
function soltarSVG(texto, aoReceber) {
  const inp = h('input', { type: 'file', accept: '.svg,image/svg+xml', hidden: true });
  const z = h('button', { class: 'soltar', type: 'button', onclick: () => inp.click() }, h('b', {}, 'Enviar SVG'), h('span', {}, texto));
  const ler = async (f) => { if (!f) return; try { aoReceber(await f.text()); } catch (e) { aviso(e.message || 'Não consegui ler o SVG.'); } };
  inp.addEventListener('change', () => ler(inp.files[0]));
  z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('sobre'); });
  z.addEventListener('dragleave', () => z.classList.remove('sobre'));
  z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('sobre'); ler(e.dataTransfer.files[0]); });
  return h('div', {}, z, inp);
}

// ---------------------------------------------------------------- painel esquerdo
let campoW = null, campoH = null;
function ajustaTela(k, v, ant) {
  const W0 = k === 'width' ? ant : S.width, H0 = k === 'height' ? ant : S.height;
  if (S.canvasAspectLocked && W0 > 0 && H0 > 0) { if (k === 'width') S.height = arredTela(H0 * v / W0); else S.width = arredTela(W0 * v / H0); }
  if (sincronizar) { const W = S.width, H = S.height; S.width = W0; S.height = H0; escalarEstado(S, W, H); }
  campoW?.atualiza(); campoH?.atualiza();
}
function montarEsq() {
  const el = $('#esq'), rolagem = el.scrollTop; el.replaceChildren();
  // Configurações da Tela
  campoW = num('Largura', S, 'width', { un: UN(), passo: passoUn(), min: 0.1, aoMudar: (v, a) => ajustaTela('width', v, a) });
  campoH = num('Altura', S, 'height', { un: UN(), passo: passoUn(), min: 0.1, aoMudar: (v, a) => ajustaTela('height', v, a) });
  const bSync = h('button', { type: 'button', class: 'bbloco' + (sincronizar ? ' on' : ' amb'), title: 'Ligado: ao mudar o tamanho da tela, espaçamentos, tamanhos e controles escalam junto', onclick: () => { sincronizar = !sincronizar; mem.set('sincronizar', sincronizar); montarEsq(); aviso(sincronizar ? 'Sincronizar ligado: mudar a tela escala todos os parâmetros.' : 'Sincronizar desligado: mudar a tela não mexe nos furos.'); } },
    ico('sync', 13), sincronizar ? 'Sincronizando parâmetros' : 'Sincronizar parâmetros');
  const bTrava = h('button', { type: 'button', class: 'ib' + (S.canvasAspectLocked ? ' on' : ''), title: S.canvasAspectLocked ? 'Proporção travada (clique para soltar)' : 'Travar proporção', onclick: () => { S.canvasAspectLocked = !S.canvasAspectLocked; mudou(true); } }, ico(S.canvasAspectLocked ? 'cadeado' : 'aberto', 15));
  el.append(card('tela', 'Configurações da Tela', 'tela',
    h('div', { class: 'g2', style: { gridTemplateColumns: '1fr auto 1fr' } }, campoW, bTrava, campoH),
    bSync,
    selecao('Unidade', { get u() { return S.unidade; }, set u(v) { trocaUnidade(v); } }, 'u', [['px', 'Pixels (px)'], ['mm', 'Milímetros (mm)'], ['cm', 'Centímetros (cm)'], ['in', 'Polegadas (pol)']], { reconstruir: false }),
    nota('Também dá para arrastar os cantos e as bordas da chapa no canvas.')));
  // Contorno
  const cont = [selecao('Tipo de Contorno', S, 'shape', [['none', 'Nenhum'], ['circle', 'Círculo'], ['rounded_rectangle', 'Retângulo Arredondado'], ['custom', 'Personalizado']])];
  if (S.shape !== 'none') {
    cont.push(selecao('Método de Determinação', S, 'boundaryMethod', [['center', 'Ponto Central'], ['strict', 'Área Completa'], ['clip', 'Recorte de Contorno']]));
    cont.push(g2(S.shape !== 'custom' ? num('Escala', S, 'scale', { passo: 0.01, min: 0.01 }) : null, num('Deslocamento', S, 'offset', { un: UN(), passo: passoUn(), min: 0 })));
    if (S.shape === 'rounded_rectangle') cont.push(g2(num('Raio do Canto', S, 'boundaryCornerRadius', { un: UN(), passo: passoUn(), min: 0 }), num('Rotação', S, 'boundaryRotation', { un: '°', passo: 1 })));
    if (S.shape === 'custom') {
      const usar = (t) => { S.customBoundaryShape = camadasDeSVG(t, { lado: 0.9 * Math.min(S.width, S.height) }); mudou(true); };
      cont.push(gradeLogos(usar), soltarSVG(S.customBoundaryShape.length ? 'Trocar o contorno (ajusta a 90% da tela)' : 'Arraste o contorno da peça (ajusta a 90% da tela)', (t) => { LOGOS.adicionar('Contorno', t); usar(t); }));
    }
  } else if (!fluxo()) cont.push(selecao('Furos na borda da tela', S, 'canvasEdgeMethod', [['clip', 'Recortar na borda'], ['strict', 'Só os inteiros'], ['center', 'Pelo centro']]));
  el.append(card('contorno', 'Contorno', 'contorno', ...cont));
  // Imagem de fundo
  const img = [];
  const inp = h('input', { type: 'file', accept: 'image/*', hidden: true }); inp.onchange = () => inp.files[0] && lerImagem(inp.files[0]);
  if (!IMG) img.push(h('button', { class: 'bbloco', type: 'button', onclick: () => inp.click() }, ico('imagem', 13), 'Enviar Imagem'), inp);
  else {
    const fit = Math.min(S.width / IMG.w, S.height / IMG.h);
    img.push(h('div', { class: 'miniimg' }, IMG.el.cloneNode()), deslize('Opacidade', S, 'imgAlpha', 0, 1, 0.01),
      num('Escala', { get v() { return +(S.imgScale / fit * 100).toFixed(1); }, set v(x) { S.imgScale = Math.max(1e-4, x / 100 * fit); } }, 'v', { un: '%', passo: 1, min: 1 }),
      g2(num('Posição X', S, 'imgOffX', { un: UN(), passo: passoUn() }), num('Posição Y', S, 'imgOffY', { un: UN(), passo: passoUn() })),
      g2(h('button', { class: 'bbloco', type: 'button', onclick: () => { S.imgScale = fit; S.imgOffX = 0; S.imgOffY = 0; mudou(true); } }, 'Ajustar à tela'), h('button', { class: 'bbloco', type: 'button', onclick: () => { IMG = null; S.bgImageSrc = null; mem.set('imagem', null); lumMsg = null; mudou(true); } }, 'Remover')));
  }
  el.append(card('imagem', 'Imagem de Fundo', 'imagem', ...img));
  el.scrollTop = rolagem;
}

function lerImagem(arq, manter = false) {
  const fr = new FileReader();
  fr.onload = () => carregarImagem(fr.result, manter);
  fr.readAsDataURL(arq);
}
function carregarImagem(src, manter = false) {
  const el = new Image();
  el.onload = () => {
    const w = el.naturalWidth, hh = el.naturalHeight, n = Math.min(1, 256 / Math.max(w, hh)), cw = Math.max(1, Math.round(w * n)), ch = Math.max(1, Math.round(hh * n));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.drawImage(el, 0, 0, cw, ch);
    const px = x.getImageData(0, 0, cw, ch).data, data = new Float32Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) { const a = px[i * 4 + 3] / 255; data[i] = ((0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255) * a + (1 - a); }
    IMG = { src, el, w, h: hh };
    lumMsg = { w: cw, h: ch, data, naturalW: w, naturalH: hh };
    S.bgImageSrc = 'imagem';
    if (!manter) { S.imgScale = Math.min(S.width / w, S.height / hh); S.imgOffX = 0; S.imgOffY = 0; }
    try { mem.set('imagem', src); } catch { /* imagem grande demais para guardar */ }
    mudou(true);
  };
  el.src = src;
}

// ---------------------------------------------------------------- painel direito
function montarDir() {
  const el = $('#dir'), rolagem = el.scrollTop; el.replaceChildren();
  if (S.pattern === 'faixas') { el.append(painelPadrao(), ...painelFaixas(), card('ponto', 'Cores', 'estilo', g2(rotuloCor(), rotuloFundo()), faixaCores({ aoUsar: (c) => { if (!usarNoCampo(c)) { S.color = c; mudou(true); } } }))); el.scrollTop = rolagem; return; }
  el.append(painelGradiente());
  if (!celulas() && !fluxo()) el.append(painelPonto());
  else el.append(card('ponto', 'Estilo', 'estilo', rotuloCor(), g2(rotuloFundo()), faixaCores({ aoUsar: (c) => { if (!usarNoCampo(c)) { S.color = c; mudou(true); } } })));
  el.append(painelPadrao());
  el.scrollTop = rolagem;
}
function rotuloCor() { return h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, 'Cor')), corCampo()); }
function rotuloFundo() { return h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, 'Fundo')), corCampo('fundo', '#262626')); }
function corCampo(k = 'color', pad = '#f7c53b') {
  const val = () => S[k] || pad;
  const c = h('input', { type: 'color', value: val() }), t = h('input', { class: 'hex', value: val().toUpperCase(), spellcheck: 'false' }), am = h('span', { class: 'amostra', style: { background: val() } });
  c.oninput = () => { S[k] = c.value; t.value = c.value.toUpperCase(); am.style.background = c.value; mudou(); };
  t.onchange = () => { let v = t.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { S[k] = v.toLowerCase(); c.value = S[k]; am.style.background = v; mudou(); } else t.value = val().toUpperCase(); };
  return h('label', { class: 'cor' }, c, am, t);
}
const infDe = (c, A = ABAS[aba]) => (S[A.uniInf] ? S[A.inf] : c.influence ?? S[A.inf]);

function painelGradiente() {
  const A = ABAS[aba], els = lista(), eSel = sel != null ? els[sel] : null;
  const f = [segs(Object.entries(ABAS).map(([k, a]) => [k, fluxo() ? a.fluxo : a.nome]), aba, (v) => { aba = v; S.activeControlMode = v; sel = null; rascunho = null; montarDir(); barra(); desenhar(); dica(); })];
  if (aba === 'shape' && !fluxo()) {
    f.push(chave('Ativar metamorfose', S, 'morphEnabled'));
    if (!S.morphEnabled) { f.push(nota('A metamorfose transforma cada furo da forma de origem (Estilo de Ponto) numa forma de destino, perto dos controles.')); return card('grad', 'Controle de Gradiente', 'gradiente', ...f); }
  }
  // ruído
  f.push(h('div', { class: 'sub' }, deslize('Ruído', S, A.ruido, 0, 200, 1, { un: '%', ic: 'valor', extra: semente(A.semente) })));
  // controles
  const bt = (id, rot, icn) => h('button', { type: 'button', class: 'tg' + (ferr === id ? ' on' : ''), title: rot + ' (' + rot[0] + ')', onclick: () => escolherFerr(ferr === id ? null : id) }, ico(icn, 14), rot);
  const ctl = [h('div', { style: { fontSize: '12px', fontWeight: 500, color: '#d1d5db' } }, 'Controles'), h('div', { class: 'segs' }, bt('ponto', 'Ponto', 'ponto'), bt('linha', 'Linha', 'linha'), bt('curva', 'Curva', 'curva'))];
  // forma de destino (metamorfose)
  if (aba === 'shape' && !fluxo() && S.pointShape !== 'custom') {
    const mt = S.morphTarget || (S.morphTarget = { shapeType: 'circle', params: {} }); mt.params ||= {}; const p = mt.params;
    ctl.push(selecao('Forma de Destino', mt, 'shapeType', [['circle', 'Círculo'], ['rectangle', 'Retângulo'], ['polygon', 'Polígono'], ['star', 'Estrela']]));
    const lin = [num('Ângulo', S, 'morphTargetAngle', { un: '°', passo: 1 })];
    if (mt.shapeType === 'polygon') lin.push(num('Lados', p, 'sides', { padrao: 6, inteiro: true, min: 3, max: 20 }));
    if (mt.shapeType === 'star') lin.push(num('Pontas', p, 'points', { padrao: 5, inteiro: true, min: 3, max: 20 }));
    if (mt.shapeType === 'rectangle') lin.push(num('Proporção', p, 'aspectRatio', { padrao: 1, passo: 0.01, min: 0.05 }));
    ctl.push(g2(...lin));
    const lin2 = [];
    if (mt.shapeType === 'star') lin2.push(num('Raio interno', p, 'innerRatio', { padrao: 50, min: 10, max: 90, un: '%' }));
    if (mt.shapeType !== 'circle') lin2.push(num('Arredondamento', p, 'rounding', { padrao: 0, passo: 0.01, min: 0, max: 1 }));
    if (lin2.length) ctl.push(g2(...lin2));
  } else if (aba === 'shape' && S.pointShape === 'custom' && !fluxo()) ctl.push(nota('Com forma personalizada, a metamorfose usa os nós de destino de cada camada (vindos do preset ou do arquivo importado).'));
  if (fluxo() && aba === 'shape') ctl.push(nota('Desenhe uma Linha ou Curva: as linhas de fluxo passam a correr paralelas a ela.'));
  // valor central e alcance
  const uniVal = !!S[A.uniVal], uniInf = !!S[A.uniInf];
  if (!(fluxo() && aba === 'shape')) {
    const usaSel = !uniVal && eSel; if (usaSel && eSel.targetValue === undefined) eSel.targetValue = S[A.alvo];
    ctl.push(num(A.rot + (usaSel ? ' · selecionado' : ''), usaSel ? eSel : S, usaSel ? 'targetValue' : A.alvo, { un: A.un, unAmb: true, passo: A.passo }));
  }
  const infSel = !uniInf && eSel; if (infSel && eSel.influence === undefined) eSel.influence = S[A.inf];
  ctl.push(num('Alcance' + (infSel ? ' · selecionado' : ''), infSel ? eSel : S, infSel ? 'influence' : A.inf, { un: UN(), passo: passoUn(), min: 0.01 }));
  ctl.push(h('div', { class: 'linha' },
    h('button', { type: 'button', class: 'tg' + (uniVal ? ' on' : ''), title: uniVal ? 'Todos os controles usam o mesmo valor (clique para valor por controle)' : 'Cada controle tem seu valor (clique para unificar)', onclick: () => { S[A.uniVal] = !uniVal; if (uniVal) for (const c of els) if (c.targetValue === undefined) c.targetValue = S[A.alvo]; mudou(true); } }, ico('valor', 13), eSel ? 'Unif. Valor' : 'Valor'),
    h('button', { type: 'button', class: 'tg' + (uniInf ? ' on' : ''), title: uniInf ? 'Todos os controles usam o mesmo alcance (clique para alcance por controle)' : 'Cada controle tem seu alcance (clique para unificar)', onclick: () => { S[A.uniInf] = !uniInf; if (uniInf) for (const c of els) if (c.influence === undefined) c.influence = S[A.inf]; mudou(true); } }, ico('alcance', 13), eSel ? 'Unif. Alcance' : 'Alcance'),
    h('button', { type: 'button', class: 'tg perigo', disabled: !els.length, title: 'Apagar todos os controles desta aba', onclick: () => { S[A.lista] = []; sel = null; mudou(true); } }, ico('lixo', 13), 'Limpar')));
  // controle selecionado
  if (eSel) {
    const x = [h('b', {}, eSel.type === 'point' ? 'Ponto selecionado' : (eSel.interpolation === 'spline' ? 'Curva selecionada' : 'Linha selecionada'))];
    if (eSel.type === 'polyline') x.push(segs([['linear', 'Linha'], ['spline', 'Curva']], eSel.interpolation || 'linear', (v) => { eSel.interpolation = v; mudou(true); }), chave('Fechada', eSel, 'isClosed'), eSel.interpolation !== 'spline' ? num('Arredondar cantos', eSel, 'cornerRadius', { un: UN(), passo: passoUn(), min: 0 }) : null);
    x.push(h('button', { type: 'button', class: 'tg perigo', style: { height: '28px' }, onclick: () => { els.splice(sel, 1); sel = null; mudou(true); dica(); } }, ico('lixo', 13), 'Excluir controle'));
    ctl.push(h('div', { class: 'caixa-sel' }, ...x.filter(Boolean)));
  }
  f.push(h('div', { class: 'sub' }, ...ctl));
  // imagem como controlador
  const ligImg = !!S[A.img + 'Enabled'];
  f.push(h('button', { type: 'button', class: 'bbloco' + (ligImg && IMG ? ' on' : ''), disabled: !IMG, title: IMG ? 'Usar o brilho da imagem de fundo neste gradiente' : 'Envie uma imagem em Imagem de Fundo primeiro', onclick: () => { S[A.img + 'Enabled'] = !ligImg; mudou(true); } }, ico('imagem', 13), 'Imagem como Controlador'));
  if (IMG && ligImg) f.push(h('div', { class: 'sub' }, chave('Inverter (claro = mais efeito)', S, A.img + 'Invert'), deslize('Contraste', S, A.img + 'Contrast', 0.2, 3, 0.01)));
  // avançado
  const ind = !uniVal, alvoAv = ind ? eSel : S, k = (g, e) => (ind ? e : A.pre + g);
  const avd = [];
  if (A.base && !(fluxo() && aba === 'shape')) avd.push(num(aba === 'angle' ? 'Ângulo base (longe dos controles)' : 'Valor base (longe dos controles)', S, A.base, { passo: A.passo, un: aba === 'angle' ? '°' : '×' }));
  if (aba === 'size') avd.push(selecao('Tipo de ruído', S, 'sizeNoiseMode', [['random', 'Aleatório'], ['wave', 'Onda']]));
  avd.push(num('Escala do ruído', S, 'noiseScale', { passo: 0.05, min: 0.01 }));
  if (aba === 'angle') avd.push(num('Incremento do ângulo', S, 'angleGradientIncrement', { un: '°', passo: 1, min: 0 }), chave('Ruído também em incrementos', S, 'angleNoiseSnapIncrement'));
  if (ind && !eSel) avd.push(nota('Com “Valor” desligado, as opções abaixo valem por controle: selecione um controle.'));
  else {
    avd.push(chave('Borda dura (sem degradê)', alvoAv, k('HardEdge', 'hardEdge')));
    if (!(fluxo() && aba === 'spacing')) avd.push(chave('Preencher dentro de linhas fechadas', alvoAv, k('FillClosed', 'fillClosed')));
    avd.push(chave('Prolongar as pontas ao infinito', alvoAv, k('InfiniteExtend', 'infiniteExtend')));
    avd.push(selecao('Agir de um lado só', { get v() { return String(alvoAv[k('SingleSide', 'singleSide')] ?? 0); }, set v(x) { alvoAv[k('SingleSide', 'singleSide')] = +x; } }, 'v', [['0', 'Os dois lados'], ['1', 'Lado esquerdo'], ['-1', 'Lado direito']]));
    if (aba === 'angle') avd.push(chave('Simétrico (espelha de cada lado da linha)', alvoAv, ind ? 'symmetricAngle' : 'defaultSymmetricAngle'));
    if (aba === 'size' && !fluxo()) {
      const kd = ind ? 'dropout' : 'sizeDropout', kdir = ind ? 'dropoutDir' : 'sizeDropoutDir', ks = ind ? 'dropoutSeed' : 'sizeDropoutSeed';
      avd.push(g2(num('Remoção de furos', alvoAv, kd, { padrao: 0, min: 0, max: 100, un: '%' }), selecao('Onde', { get v() { return alvoAv[kdir] ?? 'flat'; }, set v(x) { alvoAv[kdir] = x; } }, 'v', [['near', 'Perto'], ['far', 'Longe'], ['flat', 'Igual']])),
        h('button', { class: 'bbloco', type: 'button', onclick: () => { alvoAv[ks] = Math.floor(Math.random() * 100000); mudou(true); } }, ico('dado', 13), 'Sortear remoção'));
    }
  }
  f.push(av('Avançado', ...avd));
  return card('grad', 'Controle de Gradiente', 'gradiente', ...f);
}

function painelPonto() {
  const formas = [['circle', 'Círculo', iconeSvg('circulo')], ['rectangle', 'Retângulo', iconeSvg('retangulo')], ['polygon', 'Polígono', iconeSvg('poligono')], ['star', 'Estrela', iconeSvg('estrela')], ['custom', 'Personalizada', iconeSvg('livre')]];
  const f = [h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, 'Forma')), menuIcones(S, 'pointShape', formas, { cinco: true }))];
  f.push(num(S.pointShape === 'circle' ? 'Diâmetro' : 'Tamanho', S, 'pointSize', { un: UN(), passo: passoUn(), min: 0.01 }));
  if (S.pointShape === 'rectangle') f.push(g2(num('Largura', S, 'pointWidth', { un: UN(), passo: passoUn(), min: 0.01 }), num('Altura', S, 'pointHeight', { un: UN(), passo: passoUn(), min: 0.01 })),
    num('Raio do Canto', S, 'pointCornerRadius', { un: UN(), passo: passoUn() / 2, min: 0 }),
    av('Travar no gradiente', chave('Largura fixa', S, 'lockWidth'), chave('Altura fixa', S, 'lockHeight'), chave('Raio fixo', S, 'lockRadius')));
  if (S.pointShape === 'polygon') f.push(g2(num('Lados', S, 'polygonSides', { min: 3, max: 20, inteiro: true }), num('Raio do Canto', S, 'polygonCornerRadius', { un: UN(), passo: passoUn() / 2, min: 0 })));
  if (S.pointShape === 'star') f.push(g2(num('Pontas', S, 'starPoints', { min: 3, max: 20, inteiro: true }), num('Raio interno', S, 'starInnerRatio', { min: 10, max: 90, un: '%' })),
    num('Raio do Canto', S, 'starRadius', { un: UN(), passo: passoUn() / 2, min: 0 }), chave('Raio fixo no gradiente', S, 'lockStarRadius'));
  if (S.pointShape === 'custom') {
    const lib = h('div', { class: 'formas' });
    for (const [kf, n] of Object.entries(NOMES_FORMAS)) lib.append(h('button', { type: 'button', onclick: () => { S.customShape = formaPronta(kf); mudou(true); } }, n));
    f.push(lib, soltarSVG('Sua forma (o maior lado = Tamanho)', (t) => { S.customShape = camadasDeSVG(t, { unitario: true }); mudou(true); }),
      g2(chave('Largura fixa', S, 'customLockWidth'), chave('Altura fixa', S, 'customLockHeight')),
      nota(S.customShape.length ? Mo.expande(S.customShape).length + ' camada(s). Formas brancas do SVG viram recortes.' : 'Sem forma: escolha uma pronta ou envie um SVG.'));
  }
  f.push(g2(num('Rotação', S, 'pointRotation', { un: '°', passo: 1 }), rotuloCor()));
  f.push(g2(rotuloFundo()), faixaCores({ aoUsar: (c) => { if (!usarNoCampo(c)) { S.color = c; mudou(true); } } }));
  return card('ponto', 'Estilo de Ponto', 'estilo', ...f);
}

function painelPadrao() {
  const P = S.pattern, U = UN(), pu = passoUn();
  const itens = PADROES.map(([k, n]) => [k, n, () => iconeCanvas(ICONES_PADRAO[k])]);
  const f = [menuIcones(S, 'pattern', itens, { aoMudar: (k) => { if (k === 'ai_custom' && !S.aiRule) { S.aiRule = clone(EXEMPLOS_REGRAS.rosacea); S.aiRuleValues = {}; } sel = null; } })];
  const rot = () => num('Rotação', S, 'angle', { un: '°', passo: 1 });
  const giro = () => [g2(num('Giro por linha', S, 'gridSpinStep', { un: '°', passo: 1 }), selecao('Girar por', S, 'gridSpinAxis', [['row', 'Linha'], ['col', 'Coluna'], ['both', 'Ambos (xadrez)']])),
    av('Mais do giro', num('Ciclo (0 = sem repetir)', S, 'gridSpinCycle', { min: 0, inteiro: true }), S.pointShape === 'custom' ? chave('Espelhar alternado', S, 'gridFlipAlternate') : null)];
  const disp = [['square', 'Quadrada', () => iconeCanvas(ICONES_DISP.square)], ['diamond', 'Losango', () => iconeCanvas(ICONES_DISP.diamond)], ['hexagonal', 'Hexagonal', () => iconeCanvas(ICONES_DISP.hexagonal)]];
  const semRnd = () => h('button', { class: 'bbloco', type: 'button', onclick: () => { S.seed = Math.floor(Math.random() * 100000); mudou(true); } }, ico('dado', 13), 'Nova semente');
  if (P === 'random') f.push(g2(num('Pontos', S, 'pointsCount', { min: 1, max: 20000, inteiro: true }), num('Distância mínima', S, 'minDistance', { un: U, passo: pu, min: 0 })), g2(num('Semente', S, 'seed', { inteiro: true }), rot()), semRnd());
  if (P === 'array') f.push(h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, 'Disposição')), menuIcones(S, 'arrangement', disp)),
    g2(num('Espaçamento X', S, 'spacingX', { un: U, passo: pu, min: 0.01 }), num('Espaçamento Z', S, 'spacingZ', { un: U, passo: pu, min: 0.01 })),
    g2(num('Deslocamento da grade X', S, 'gridOffsetX', { un: U, passo: pu }), num('Deslocamento da grade Z', S, 'gridOffsetZ', { un: U, passo: pu })), rot(), ...giro());
  if (P === 'path') f.push(soltarSVG(S.pathPatternShape.length ? 'Trocar o caminho' : 'O caminho que os furos seguem (sem caminho: um círculo)', (t) => { S.pathPatternShape = camadasDeSVG(t, { lado: 0.8 * Math.min(S.width, S.height) }); mudou(true); }),
    S.pathPatternShape.length ? h('button', { class: 'bbloco', type: 'button', onclick: () => { S.pathPatternShape = []; mudou(true); } }, 'Voltar ao círculo') : null,
    selecao('Distribuir por', S, 'pathMode', [['count', 'Quantidade'], ['spacing', 'Espaçamento']]),
    g2(S.pathMode === 'count' ? num('Pontos', S, 'pathPointCount', { min: 1, inteiro: true }) : num('Espaçamento', S, 'pathSpacing', { un: U, passo: pu, min: 0.01 }), num('Início no caminho', S, 'pathOffset', { un: U, passo: pu })),
    chave('Girar com o caminho', S, 'pathRotateToPath'),
    av('Cópias paralelas', g2(num('Cópias', S, 'pathCopies', { min: 1, max: 200, inteiro: true }), num('Distância', S, 'pathCopyOffset', { un: U, passo: pu })),
      selecao('Direção', S, 'pathOffsetDirection', [['out', 'Para fora'], ['in', 'Para dentro'], ['both', 'Os dois lados']]), g2(num('Deslocar início', S, 'pathCopyShift', { un: U, passo: pu }), num('Acréscimo de espaç.', S, 'pathSpacingIncrement', { un: U, passo: pu })),
      selecao('Nas cópias, manter', S, 'pathLayerMode', [['density', 'Densidade'], ['count', 'Quantidade']])), rot());
  if (P === 'spiral') f.push(g2(num('Raio', S, 'spiralRadius', { un: U, passo: pu, min: 0.01 }), num('Raio interno', S, 'spiralInnerRadius', { un: U, passo: pu, min: 0 })), g2(num('Voltas', S, 'spiralLoops', { passo: 0.1, min: 0.1 }), num('Pontos', S, 'spiralPoints', { min: 1, inteiro: true })),
    g2(num('Concentração', S, 'spiralRadialBias', { passo: 0.01, min: 0.05 }), rot()), chave('Espaçamento uniforme', S, 'spiralEvenSpacing'), chave('Girar com a espiral', S, 'spiralRotateToPath'));
  if (P === 'concentric') f.push(g2(num('Anéis', S, 'concentricRings', { min: 1, inteiro: true }), num('Entre anéis', S, 'concentricRingSpacing', { un: U, passo: pu, min: 0.01 })), g2(num('Espaçamento no anel', S, 'concentricSpacing', { un: U, passo: pu, min: 0.01 }), rot()), chave('Girar com o anel', S, 'concentricRotateToPath'));
  if (P === 'fibonacci') f.push(g2(num('Pontos', S, 'fibPoints', { min: 1, inteiro: true }), num('Ângulo', S, 'fibAngle', { un: '°', passo: 0.1 })), g2(num('Densidade', S, 'fibDensity', { passo: 0.1, min: 0.1 }), rot()));
  if (P === 'cross_lines') f.push(g2(num('Ângulo esquerdo', S, 'crossLeftAngle', { un: '°', passo: 1 }), num('Ângulo direito', S, 'crossRightAngle', { un: '°', passo: 1 })),
    g2(num('Espaçamento esq.', S, 'crossLeftSpacing', { un: U, passo: pu, min: 0.01 }), num('Espaçamento dir.', S, 'crossRightSpacing', { un: U, passo: pu, min: 0.01 })), rot(), ...giro());
  if (P === 'voronoi') f.push(g2(num('Tamanho da célula', S, 'voronoiCellSize', { un: U, passo: pu, min: 0.1 }), num('Irregularidade', S, 'voronoiIrregularity', { un: '%', min: 0, max: 100 })),
    g2(num('Fresta', S, 'voronoiGap', { un: U, passo: pu / 2, min: 0 }), num('Raio do Canto', S, 'voronoiCornerRadius', { un: U, passo: pu / 2, min: 0 })), g2(num('Semente', S, 'seed', { inteiro: true }), semRnd()));
  if (P === 'flow_lines') f.push(g2(num('Espaçamento', S, 'flowLineSpacing', { un: U, passo: pu / 2, min: 0.05 }), num('Espessura', S, 'flowLineThickness', { un: U, passo: pu / 5, min: 0.01 })),
    g2(selecao('Pontas', S, 'flowLineCapStyle', [['flat', 'Retas'], ['round', 'Redondas'], ['boundary', 'No contorno']]), num('Suavizar cantos', S, 'flowLineCornerRadius', { un: U, passo: pu / 2, min: 0 })),
    rot(), chave('Inverter (as linhas viram chapa)', S, 'flowLineInvert'));
  if (P === 'free_canvas') f.push(soltarSVG(S.freeCanvasShape.length ? 'Trocar o desenho' : 'Cada forma fechada do SVG vira um furo (ajusta a 90% da tela)', (t) => { S.freeCanvasShape = camadasDeSVG(t, { lado: 0.9 * Math.min(S.width, S.height) }); mudou(true); }),
    nota('Formas dentro de formas viram ilhas (chapa). O gradiente de tamanho escala cada furo.'));
  if (P === 'ai_custom') f.push(...painelRegra());
  return card('padrao', 'Modo de Padrão', 'modo', ...f);
}

const PECAS_FX = [
  ['faixa', 'Faixa', 'M-.45-1H.15L.45 1H-.15Z'], ['arredondada', 'Cápsula', 'M-.35-1H.35A.35.35 0 0 1 .7-.65V.65A.35.35 0 0 1 .35 1H-.35A.35.35 0 0 1-.7.65V-.65A.35.35 0 0 1-.35-1Z'],
  ['elipse', 'Elipse', 'M0-1A.6 1 0 1 1 0 1A.6 1 0 1 1 0-1Z'], ['losango', 'Losango', 'M0-1L.7 0L0 1L-.7 0Z'],
  ['triangulo', 'Triângulo', 'M-.8.8H.8L0-.9Z'], ['chevron', 'Chevron', 'M-1-.1L0-.9L1-.1V.6L0-.2L-1 .6Z'],
];
function painelFaixas() {
  const U = UN(), pu = passoUn();
  return [
    card('faixas', 'Peça', 'modo',
      h('div', { class: 'pecas-fx' }, ...PECAS_FX.map(([k, n, d]) => h('button', { type: 'button', class: (S.faixaPeca || 'faixa') === k ? 'on' : '', title: n, onclick: () => { S.faixaPeca = k; mudou(true); } },
        Object.assign(h('span', { class: 'ic' }), { innerHTML: '<svg viewBox="-1.2 -1.2 2.4 2.4" width="22" height="22"><path d="' + d + '" fill="currentColor"/></svg>' }), h('small', {}, n)))),
      g2(num('Largura da peça', S, 'faixaLargura', { un: U, passo: pu, min: 1 }), num('Altura da fileira', S, 'faixaPasso', { un: U, passo: pu, min: 1 })),
      deslize('Espessura', S, 'faixaEsp', 0, 1, 0.01), deslize('Inclinação', S, 'faixaInc', -60, 60, 1, { un: '°' }),
      deslize('Desencontro entre fileiras', S, 'faixaDesl', 0, 1, 0.05),
      av('Ajuste fino', deslize('Comprimento', S, 'faixaComp', 0.1, 1.2, 0.01), num('Rotação', S, 'angle', { un: '°', passo: 1 }))),
    card('faixas-campo', 'Variação', 'gradiente',
      nota('Um degradê cruza a chapa: de um lado as peças ficam finas e deitadas, do outro grossas e em pé.'),
      deslize('Direção', S, 'faixaCampoAng', 0, 360, 1, { un: '°' }),
      deslize('Varia a espessura', S, 'faixaVarEsp', -1.5, 1.5, 0.01), deslize('Varia a inclinação', S, 'faixaVarInc', -80, 80, 1, { un: '°' }),
      av('Ajuste fino', deslize('Suavidade', S, 'faixaCampoAlc', 0.2, 3, 0.05), deslize('Posição', S, 'faixaCampoPos', -1.5, 1.5, 0.01))),
  ];
}

function painelRegra() {
  const r = S.aiRule, f = [];
  const ex = h('div', { class: 'formas' });
  for (const v of Object.values(EXEMPLOS_REGRAS)) ex.append(h('button', { type: 'button', onclick: () => { S.aiRule = clone(v); S.aiRuleValues = {}; mudou(true); } }, v.name));
  f.push(h('div', { class: 'f' }, h('div', { class: 'rot', style: { cursor: 'default' } }, h('span', {}, 'Regras de exemplo')), ex));
  if (r) {
    S.aiRuleValues ||= {};
    for (const p of r.params || []) {
      const fat = p.unit === 'mm' ? (S.aiRuleScale || 1) : 1, v = { get v() { return S.aiRuleValues[p.key] ?? p.default * fat; }, set v(x) { S.aiRuleValues[p.key] = x; } };
      f.push(num(p.label || p.key, v, 'v', { passo: p.unit === 'count' ? 1 : 0.1, min: (p.min ?? -1e9) * fat, max: (p.max ?? 1e9) * fat, un: p.unit === 'mm' ? UN() : p.unit === 'deg' ? '°' : '' }));
    }
  }
  const ta = h('textarea', { class: 'vtxt', spellcheck: 'false' }); ta.value = r ? JSON.stringify(r, null, 1) : '';
  f.push(av('Editar regra (JSON)', ta, h('button', { class: 'bbloco', type: 'button', onclick: () => { try { const v = JSON.parse(ta.value); if (!Array.isArray(v.body)) throw new Error('A regra precisa de "body".'); S.aiRule = v; S.aiRuleValues = {}; mudou(true); } catch (e) { aviso(e.message); } } }, 'Aplicar regra'),
    nota('Formato: params [{key,label,default,min,max,unit: mm|count|deg}] e body com {for,from,to,do}, {let:{…}}, {if,then,else} e {hole:{x,z | r,a, size, rotation}}. Funções: sin cos tan sqrt abs pow min max mod clamp lerp hypot atan2 rand(…).')));
  return f;
}

function montar() {
  if (!S) return;
  if (ABAS[S.activeControlMode]) aba = S.activeControlMode;
  montarEsq(); montarDir(); barra(); rodape(); botoesHist(); dica();
}

// ---------------------------------------------------------------- barra do topo e pílulas
function escolherFerr(f) { ferr = f; if (rascunho && f !== 'linha' && f !== 'curva') rascunho = null; if (f !== 'regua') regua = null; barra(); montarDir(); desenhar(); dica(); }
function barra() {
  const b = $('#meio'); if (!b) return; b.replaceChildren();
  const ib = (id, n, t, on, fn, tecla) => h('button', { type: 'button', class: 'ib' + (on ? ' on' : ''), id, title: t, onclick: fn }, ico(n, 16), tecla ? h('span', { class: 'tec' }, tecla) : null);
  b.append(ib('bRestaurar', 'restaurar', 'Restaurar padrões', false, restaurar), ib('bAleatorio', 'dado', 'Aleatorizar', false, aleatorizar),
    h('span', { class: 'vsep' }),
    ib('bMover', 'mover', 'Selecionar e mover (V) · sai das ferramentas de desenho', !ferr, () => escolherFerr(null), 'V'),
    ib('bRegua', 'regua', 'Régua (R) · Shift trava 45°', ferr === 'regua', () => escolherFerr(ferr === 'regua' ? null : 'regua'), 'R'),
    ib('bZoom', 'ajustar', 'Ajustar à janela (Z) · ' + Math.round(vista.z * 100) + '%', false, () => { vista = { z: 1, x: 0, y: 0 }; desenhar(); barra(); }, 'Z'),
    ib('bVer', 'olho', S?.showControls === false ? 'Mostrar controles' : 'Esconder controles', S?.showControls !== false, () => { S.showControls = S.showControls === false; barra(); desenhar(); }),
    h('span', { class: 'vsep' }),
    ib('bDesfazer', 'desfazer', 'Desfazer (⌘Z)', false, desfazer), ib('bRefazer', 'refazer', 'Refazer (⌘⇧Z)', false, refazer));
  botoesHist();
}
function rodape() {
  const p = $('#rodape'); if (!p || !S) return;
  p.replaceChildren(h('span', {}, 'Pontos: '), h('b', {}, met.pontos.toLocaleString('pt-BR')), h('span', { class: 'sp' }, '|'), h('span', {}, 'Proporção de Furos: '), h('b', { class: 'amb' }, (met.proporcao * 100).toFixed(1) + '%'));
  $('#erro').textContent = avisoMotor || '';
}
let dicaTemp = '';
function dica() {
  const el = $('#dica'); if (!el || !S) return;
  let t = dicaTemp;
  if (!t) {
    if (rascunho) t = 'Botão direito ou Enter finaliza · clique no início para fechar';
    else if (ferr === 'linha' || ferr === 'curva') t = 'Clique para pôr cada vértice · botão direito finaliza';
    else if (ferr === 'ponto') t = 'Clique na chapa para pôr um ponto de controle';
    else if (ferr === 'regua') t = 'Arraste para medir · Shift trava 45°';
    else if (sel != null) { const c = lista()[sel]; t = c?.type === 'point' ? 'Arraste o ponto para mover · arraste a borda do círculo para mudar o alcance' : 'Arraste a borda da faixa para mudar o alcance · botão direito na linha adiciona vértice'; }
  }
  el.replaceChildren();
  if (!t) return;
  el.append(h('span', {}, t));
  if (ferr) el.append(h('button', { type: 'button', class: 'sair', onclick: () => { rascunho = null; escolherFerr(null); } }, 'Parar de desenhar', h('kbd', {}, 'Esc')));
}

// ---------------------------------------------------------------- canvas
const area = $('#area'), cv = $('#cena'), ctx = cv.getContext('2d');
const ov = document.createElement('canvas'), octx = ov.getContext('2d'); ov.className = 'vz-ov'; // alças e guias (some no Apresentar)
let dpr = 1, CW = 0, CH = 0;
function dimensionar() { const r = area.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; CW = r.width; CH = r.height; cv.width = ov.width = Math.round(CW * dpr); cv.height = ov.height = Math.round(CH * dpr); cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; desenhar(); }
new ResizeObserver(dimensionar).observe(area);
const k0 = () => Math.min((CW - 90) / S.width, (CH - 90) / S.height);
const kk = () => (fixo ? fixo.k : k0() * vista.z);
const cX = () => (fixo ? fixo.cx : CW / 2 + vista.x), cY = () => (fixo ? fixo.cy : CH / 2 + vista.y);
const tela = (x, z) => ({ X: cX() + x * kk(), Y: cY() + z * kk() });
const mundo = (X, Y) => ({ x: (X - cX()) / kk(), z: (Y - cY()) / kk() });

function splineAberta(P, passos = 12) {
  const out = []; const n = P.length; if (n < 3) return P;
  for (let i = 0; i < n - 1; i++) {
    const A = P[Math.max(0, i - 1)], B = P[i], C = P[i + 1], Dd = P[Math.min(n - 1, i + 2)];
    const c1 = { x: B.x + (C.x - A.x) / 6, z: B.z + (C.z - A.z) / 6 }, c2 = { x: C.x - (Dd.x - B.x) / 6, z: C.z - (Dd.z - B.z) / 6 };
    for (let s = 0; s < passos; s++) { const t = s / passos, u = 1 - t; out.push({ x: u * u * u * B.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * C.x, z: u * u * u * B.z + 3 * u * u * t * c1.z + 3 * u * t * t * c2.z + t * t * t * C.z }); }
  }
  out.push(P[n - 1]); return out;
}
function tracadoControle(c) {
  if (c.type === 'point') return null;
  if (c.type === 'polyline') {
    if (!c.points || c.points.length < 2) return c.points || [];
    if (c.isClosed && c.points.length >= 3) { const p = Mo.poligonoControle(c); return [...p, p[0]]; }
    if (c.interpolation === 'spline') return splineAberta(c.points);
    if ((c.cornerRadius ?? 0) > 0.1) { const cmds = Mo.cantos(c.points.map((p) => ({ x: p.x, y: p.z })), c.cornerRadius, false), out = []; let X = 0, Z = 0; for (const q of cmds) { if (q[0] === 'Q') { for (let s = 1; s <= 6; s++) { const t = s / 6, u = 1 - t; out.push({ x: u * u * X + 2 * u * t * q[1] + t * t * q[3], z: u * u * Z + 2 * u * t * q[2] + t * t * q[4] }); } X = q[3]; Z = q[4]; } else { X = q[1]; Z = q[2]; out.push({ x: X, z: Z }); } } return out; }
    return c.points;
  }
  if (c.type === 'line') return [{ x: c.x, z: c.z }, { x: c.x2, z: c.z2 }];
  if (c.type === 'curve') { const o = []; for (let s = 0; s <= 24; s++) { const t = s / 24, u = 1 - t; o.push({ x: u * u * c.x + 2 * u * t * c.c1x + t * t * c.x2, z: u * u * c.z + 2 * u * t * c.c1z + t * t * c.z2 }); } return o; }
  return null;
}
function vertices(c) { if (c.type === 'point') return [{ x: c.x, z: c.z }]; if (c.type === 'polyline') return c.points || []; if (c.type === 'line') return [{ x: c.x, z: c.z }, { x: c.x2, z: c.z2 }]; if (c.type === 'curve') return [{ x: c.x, z: c.z }, { x: c.c1x, z: c.c1z }, { x: c.x2, z: c.z2 }]; return []; }
// distância de p ao controle (ponto: ao centro; linha: ao traçado) e o ponto mais próximo
function pertoDoControle(c, p) {
  if (c.type === 'point') return { d: Math.hypot(p.x - c.x, p.z - c.z), q: { x: c.x, z: c.z }, seg: -1 };
  const tr = tracadoControle(c); let best = { d: Infinity, q: null, seg: -1 };
  if (!tr) return best;
  for (let j = 0; j < tr.length - 1; j++) { const a = tr[j], b = tr[j + 1], L = (b.x - a.x) ** 2 + (b.z - a.z) ** 2; let t = L ? ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L : 0; t = Math.max(0, Math.min(1, t)); const q = { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) }, d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best.d) best = { d, q, seg: j }; }
  return best;
}
// alça do alcance: um ponto na borda da área de influência
function alcaAlcance(c, inf) {
  if (c.type === 'point') return { x: c.x + inf * Math.SQRT1_2, z: c.z - inf * Math.SQRT1_2 };
  const tr = tracadoControle(c); if (!tr || tr.length < 2) return null;
  let j = 0, L = -1; for (let i = 0; i < tr.length - 1; i++) { const l = Math.hypot(tr[i + 1].x - tr[i].x, tr[i + 1].z - tr[i].z); if (l > L) { L = l; j = i; } }
  const a = tr[j], b = tr[j + 1], m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, nx = -(b.z - a.z) / (L || 1), nz = (b.x - a.x) / (L || 1);
  return { x: m.x + nx * inf, z: m.z + nz * inf };
}

const COR_CTL = '#ef4444', COR_SEL = getComputedStyle(document.documentElement).getPropertyValue('--hub-acento').trim() || '#f59e0b'; // cor da ferramenta no hub
const ALCAS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
function desenhar() {
  if (!S || !CW) return;
  const k = kk(), W = S.width, H = S.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * cX(), dpr * cY());
  // chapa
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24 * dpr; ctx.shadowOffsetY = 8 * dpr; ctx.fillStyle = S.fundo || '#262626'; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.restore();
  if (IMG) { const nw = IMG.w * S.imgScale, nh = IMG.h * S.imgScale; ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); ctx.clip(); ctx.globalAlpha = S.imgAlpha; ctx.drawImage(IMG.el, S.imgOffX - nw / 2, S.imgOffY - nh / 2, nw, nh); ctx.restore(); }
  if (S.shape !== 'none') { ctx.save(); ctx.beginPath(); ctx.rect(-W / 2, -H / 2, W, H); Dz.caminhoContorno(ctx, S); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill('evenodd'); ctx.restore(); }
  try { Dz.desenhaPadrao(ctx, S, res); } catch (e) { console.error(e); }
  if (document.body.classList.contains('k-apresentando')) return; // Apresentar: só a peça, sem guias nem alças
  if (S.shape !== 'none') { ctx.save(); ctx.beginPath(); Dz.caminhoContorno(ctx, S); ctx.setLineDash([5 / k, 4 / k]); ctx.lineWidth = 1 / k; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke(); ctx.restore(); }
  ctx.save(); ctx.setLineDash([4 / k, 4 / k]); ctx.lineWidth = 1 / k; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.strokeRect(-W / 2, -H / 2, W, H); ctx.restore();
  // controles
  if (S.showControls !== false) {
    const A = ABAS[aba], els = lista();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, ov.width, ov.height); octx.setTransform(dpr * k, 0, 0, dpr * k, dpr * cX(), dpr * cY());
    let usouOv = false;
    els.forEach((c, i) => {
      const inf = infDe(c, A), on = i === sel, cor = on ? COR_SEL : COR_CTL, tr = tracadoControle(c);
      const forte = (sobre && sobre.i === i && sobre.tipo === 'raio') || (arrasto?.tipo === 'raio' && arrasto.i === i), lw = (forte ? 2.4 : 1.2) / k;
      ctx.save();
      if (c.type === 'point') {
        ctx.beginPath(); ctx.arc(c.x, c.z, inf, 0, Math.PI * 2); ctx.fillStyle = cor + (on ? '14' : '0c'); ctx.fill();
        ctx.lineWidth = lw; ctx.strokeStyle = cor + (on || forte ? 'ee' : '80'); ctx.stroke();
      } else if (tr && tr.length > 1) {
        // faixa de alcance: contorno da faixa (numa camada auxiliar) + preenchimento leve
        octx.lineCap = 'round'; octx.lineJoin = 'round'; octx.beginPath(); tr.forEach((p, j) => (j ? octx.lineTo(p.x, p.z) : octx.moveTo(p.x, p.z)));
        octx.globalCompositeOperation = 'source-over'; octx.strokeStyle = cor + (on || forte ? 'ee' : '80'); octx.lineWidth = inf * 2 + lw * 2; octx.stroke();
        octx.globalCompositeOperation = 'destination-out'; octx.strokeStyle = '#000'; octx.lineWidth = inf * 2; octx.stroke();
        octx.globalCompositeOperation = 'source-over'; octx.strokeStyle = cor + (on ? '14' : '0c'); octx.lineWidth = inf * 2; octx.stroke();
        usouOv = true;
        ctx.beginPath(); tr.forEach((p, j) => (j ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = cor; ctx.lineWidth = (on ? 2 : 1.4) / k; ctx.stroke();
      }
      ctx.restore();
    });
    if (usouOv) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(ov, 0, 0); ctx.restore(); }
    // vértices e alças por cima
    els.forEach((c, i) => {
      const on = i === sel, cor = on ? COR_SEL : COR_CTL;
      ctx.save();
      for (const v of vertices(c)) {
        ctx.beginPath(); ctx.arc(v.x, v.z, (c.type === 'point' ? 5 : 4) / k, 0, Math.PI * 2); ctx.fillStyle = c.type === 'point' ? 'rgba(0,0,0,.35)' : '#fff'; ctx.fill(); ctx.lineWidth = (on ? 2 : 1.5) / k; ctx.strokeStyle = on && c.type === 'point' ? '#fff' : cor; ctx.stroke();
        if (c.type === 'point') { ctx.beginPath(); ctx.arc(v.x, v.z, 1.6 / k, 0, Math.PI * 2); ctx.fillStyle = on ? '#fff' : cor; ctx.fill(); }
      }
      if (on || (sobre && sobre.i === i)) {
        const q = alcaAlcance(c, infDe(c));
        if (q) { ctx.beginPath(); ctx.arc(q.x, q.z, 4.5 / k, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5 / k; ctx.strokeStyle = cor; ctx.stroke(); }
      }
      ctx.restore();
    });
  }
  // rascunho
  if (rascunho && rascunho.points.length) {
    const Pp = [...rascunho.points, rascunho.cursor].filter(Boolean), tr = rascunho.interpolation === 'spline' ? splineAberta(Pp) : Pp;
    ctx.save(); ctx.beginPath(); tr.forEach((p, j) => (j ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z))); ctx.strokeStyle = COR_SEL; ctx.lineWidth = 1.6 / k; ctx.stroke();
    for (const v of rascunho.points) { ctx.beginPath(); ctx.arc(v.x, v.z, 4 / k, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = COR_SEL; ctx.lineWidth = 1.5 / k; ctx.stroke(); }
    ctx.restore();
  }
  // régua
  if (regua) {
    const { a, b } = regua, d = Math.hypot(b.x - a.x, b.z - a.z);
    ctx.save(); ctx.beginPath(); ctx.moveTo(a.x, a.z); ctx.lineTo(b.x, b.z); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 / k; ctx.stroke();
    for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.z, 3 / k, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.restore();
    const m = tela((a.x + b.x) / 2, (a.z + b.z) / 2); etiqueta(fmt(d, 2) + ' ' + UN() + ' · ' + fmt(Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI, 1) + '°', m.X, m.Y - 18);
  }
  // alças da chapa (redimensionar como no Figma) e medida
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!ferr && !rascunho) {
    const ativa = arrasto?.tipo === 'tela', hover = sobre && sobre.tipo === 'tela';
    const a = tela(-W / 2, -H / 2), b = tela(W / 2, H / 2);
    if (ativa || hover) { ctx.strokeStyle = COR_SEL; ctx.lineWidth = 1; ctx.strokeRect(Math.round(a.X) + 0.5, Math.round(a.Y) + 0.5, Math.round(b.X - a.X), Math.round(b.Y - a.Y)); }
    for (const [hx, hz] of ALCAS) {
      const p = tela(hx * W / 2, hz * H / 2), on = (hover && sobre.hx === hx && sobre.hz === hz) || (ativa && arrasto.hx === hx && arrasto.hz === hz);
      const s = hx && hz ? 8 : 6;
      ctx.fillStyle = on ? COR_SEL : '#fff'; ctx.strokeStyle = on ? '#fff' : COR_SEL; ctx.lineWidth = 1;
      ctx.fillRect(Math.round(p.X - s / 2), Math.round(p.Y - s / 2), s, s); ctx.strokeRect(Math.round(p.X - s / 2) + 0.5, Math.round(p.Y - s / 2) + 0.5, s - 1, s - 1);
    }
    if (ativa || hover) etiqueta(fmt(W, 2) + ' × ' + fmt(H, 2) + ' ' + UN(), (a.X + b.X) / 2, b.Y + 18, COR_SEL);
  }
  if (arrasto?.tipo === 'raio') { const c = lista()[arrasto.i]; if (c) etiqueta('Alcance ' + fmt(infDe(c), 1) + ' ' + UN(), arrasto.X, arrasto.Y - 22, COR_SEL); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function etiqueta(txt, X, Y, fundo = '#111') {
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '600 11px Inter, system-ui, sans-serif';
  const tw = ctx.measureText(txt).width + 14; ctx.fillStyle = fundo; ctx.beginPath(); ctx.roundRect(X - tw / 2, Y - 10, tw, 20, 5); ctx.fill();
  ctx.fillStyle = fundo === COR_SEL ? '#111' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, X, Y + 0.5); ctx.restore();
}

// acerto: vértices → borda do alcance → corpo do controle → alças da chapa
function acertar(p, X, Y) {
  const k = kk();
  if (S.showControls !== false) {
    const els = lista(), ordem = [...els.keys()].reverse();
    if (sel != null && ordem.includes(sel)) { ordem.splice(ordem.indexOf(sel), 1); ordem.unshift(sel); }
    for (const i of ordem) { const vs = vertices(els[i]); for (let j = 0; j < vs.length; j++) if (Math.hypot(vs[j].x - p.x, vs[j].z - p.z) * k < 9) return { tipo: 'vert', i, v: j }; }
    for (const i of ordem) {
      const c = els[i], inf = infDe(c), q = alcaAlcance(c, inf);
      if (q && Math.hypot(q.x - p.x, q.z - p.z) * k < 9) return { tipo: 'raio', i };
      if (Math.abs(pertoDoControle(c, p).d - inf) * k < 6) return { tipo: 'raio', i };
    }
    for (const i of ordem) { const c = els[i]; if (c.type !== 'point' && pertoDoControle(c, p).d * k < 7) return { tipo: 'todo', i }; }
  }
  if (!ferr) {
    const W = S.width, H = S.height;
    for (const [hx, hz] of ALCAS) { const t = tela(hx * W / 2, hz * H / 2); if (Math.abs(t.X - X) < 8 && Math.abs(t.Y - Y) < 8) return { tipo: 'tela', hx, hz }; }
    const a = tela(-W / 2, -H / 2), b = tela(W / 2, H / 2), dentroY = Y > a.Y && Y < b.Y, dentroX = X > a.X && X < b.X;
    if (dentroY && Math.abs(X - a.X) < 5) return { tipo: 'tela', hx: -1, hz: 0 }; if (dentroY && Math.abs(X - b.X) < 5) return { tipo: 'tela', hx: 1, hz: 0 };
    if (dentroX && Math.abs(Y - a.Y) < 5) return { tipo: 'tela', hx: 0, hz: -1 }; if (dentroX && Math.abs(Y - b.Y) < 5) return { tipo: 'tela', hx: 0, hz: 1 };
  }
  return null;
}
const CURSOR_TELA = (hx, hz) => (hx && hz ? (hx === hz ? 'nwse-resize' : 'nesw-resize') : hx ? 'ew-resize' : 'ns-resize');
function moverVert(c, v, x, z) {
  if (c.type === 'point') { c.x = x; c.z = z; return; }
  if (c.type === 'polyline') { c.points[v].x = x; c.points[v].z = z; if (v === 0) { c.x = x; c.z = z; } return; }
  if (c.type === 'line') { if (v === 0) { c.x = x; c.z = z; } else { c.x2 = x; c.z2 = z; } return; }
  if (c.type === 'curve') { if (v === 0) { c.x = x; c.z = z; } else if (v === 1) { c.c1x = x; c.c1z = z; } else { c.x2 = x; c.z2 = z; } }
}
function moverTodo(c, dx, dz) {
  c.x += dx; c.z += dz; if (c.points) for (const p of c.points) { p.x += dx; p.z += dz; }
  if (c.x2 !== undefined) { c.x2 += dx; c.z2 += dz; } if (c.c1x !== undefined) { c.c1x += dx; c.c1z += dz; }
}
function novoControle(base) {
  const A = ABAS[aba], c = { id: uid(), ...base };
  if (!S[A.uniInf]) c.influence = S[A.inf];
  if (!S[A.uniVal]) c.targetValue = S[A.alvo];
  if (aba === 'shape' && !fluxo()) S.morphEnabled = true;
  return c;
}
function terminarRascunho(fechar = false) {
  if (!rascunho) return;
  const pts = rascunho.points, interp = rascunho.interpolation; rascunho = null;
  if (pts.length >= 2) { lista().push(novoControle({ type: 'polyline', x: pts[0].x, z: pts[0].z, points: pts, interpolation: interp, isClosed: fechar && pts.length >= 3 })); sel = lista().length - 1; ferr = null; mudou(true); }
  else desenhar();
  dica();
}
function poeAlcance(c, v) { const A = ABAS[aba]; v = Math.max(0.01, +v.toFixed(3)); if (S[A.uniInf]) S[A.inf] = v; else c.influence = v; }

const pos = (e) => { const r = cv.getBoundingClientRect(); return { X: e.clientX - r.left, Y: e.clientY - r.top }; };
cv.addEventListener('pointerdown', (e) => {
  if (!S) return;
  menuAberto?.fechar();
  const { X, Y } = pos(e), p = mundo(X, Y);
  cv.setPointerCapture(e.pointerId);
  if (e.button === 1 || espaco) { arrasto = { tipo: 'pan', X, Y, vx: vista.x, vy: vista.y }; cv.style.cursor = 'grabbing'; return; }
  if (e.button === 2) { // botão direito: finaliza a linha ou insere vértice na linha selecionada
    if (rascunho) { terminarRascunho(false); return; }
    const c = sel != null ? lista()[sel] : null;
    if (c && c.type === 'polyline') {
      const pr = pertoDoControle(c, p);
      if (pr.d * kk() < 12) {
        if (c.interpolation !== 'spline' && !(c.cornerRadius > 0.1) && !c.isClosed) c.points.splice(pr.seg + 1, 0, { x: pr.q.x, z: pr.q.z });
        else { let best = 0, bd = Infinity; const n = c.points.length, m = c.isClosed ? n : n - 1; for (let j = 0; j < m; j++) { const a = c.points[j], b = c.points[(j + 1) % n], d = Math.hypot((a.x + b.x) / 2 - p.x, (a.z + b.z) / 2 - p.z); if (d < bd) { bd = d; best = j; } } c.points.splice(best + 1, 0, { x: p.x, z: p.z }); }
        mudou();
      }
    }
    return;
  }
  if (ferr === 'regua') { regua = { a: p, b: p }; arrasto = { tipo: 'regua' }; desenhar(); return; }
  if (ferr === 'linha' || ferr === 'curva') {
    if (!rascunho) rascunho = { points: [], interpolation: ferr === 'curva' ? 'spline' : 'linear' };
    const f0 = rascunho.points[0];
    if (f0 && rascunho.points.length >= 3 && Math.hypot(f0.x - p.x, f0.z - p.z) * kk() < 10) { terminarRascunho(true); return; }
    const u = rascunho.points[rascunho.points.length - 1];
    if (!u || Math.hypot(u.x - p.x, u.z - p.z) > 1e-6) rascunho.points.push({ x: p.x, z: p.z });
    desenhar(); dica(); return;
  }
  const alvo = acertar(p, X, Y);
  if (alvo && alvo.tipo === 'tela') {
    fixo = { k: kk(), cx: cX(), cy: cY() };
    arrasto = { tipo: 'tela', hx: alvo.hx, hz: alvo.hz, X0: X, Y0: Y, W0: S.width, H0: S.height, cx0: fixo.cx, cy0: fixo.cy, base: sincronizar ? clone(S) : null, moveu: false };
    return;
  }
  if (alvo) {
    if (sel !== alvo.i) { sel = alvo.i; montarDir(); }
    arrasto = { ...alvo, ult: p, moveu: false, X, Y }; desenhar(); dica(); return;
  }
  if (ferr === 'ponto') { lista().push(novoControle({ type: 'point', x: p.x, z: p.z })); sel = lista().length - 1; arrasto = { tipo: 'vert', i: sel, v: 0, ult: p }; mudou(true); dica(); return; }
  if (sel != null) { sel = null; montarDir(); dica(); }
  arrasto = { tipo: 'pan', X, Y, vx: vista.x, vy: vista.y }; cv.style.cursor = 'grabbing';
});
cv.addEventListener('pointermove', (e) => {
  if (!S) return;
  const { X, Y } = pos(e), p = mundo(X, Y);
  if (rascunho && !arrasto) { rascunho.cursor = p; desenhar(); }
  if (!arrasto) {
    const a = ferr === 'linha' || ferr === 'curva' || ferr === 'regua' ? null : acertar(p, X, Y), mudouSobre = JSON.stringify(a) !== JSON.stringify(sobre);
    sobre = a;
    cv.style.cursor = espaco ? 'grab' : !a ? (ferr ? 'crosshair' : 'default') : a.tipo === 'tela' ? CURSOR_TELA(a.hx, a.hz) : a.tipo === 'raio' ? 'col-resize' : 'move';
    const t = a?.tipo === 'tela' ? 'Arraste para mudar o tamanho da chapa · Shift mantém a proporção' : a?.tipo === 'raio' ? 'Arraste para mudar o alcance' : '';
    if (t !== dicaTemp) { dicaTemp = t; dica(); }
    if (mudouSobre) desenhar();
    return;
  }
  if (arrasto.tipo === 'pan') { vista.x = arrasto.vx + X - arrasto.X; vista.y = arrasto.vy + Y - arrasto.Y; desenhar(); return; }
  if (arrasto.tipo === 'regua') { let b = p; if (e.shiftKey) { const a = regua.a, ang = Math.round(Math.atan2(p.z - a.z, p.x - a.x) / (Math.PI / 4)) * Math.PI / 4, d = Math.hypot(p.x - a.x, p.z - a.z); b = { x: a.x + Math.cos(ang) * d, z: a.z + Math.sin(ang) * d }; } regua.b = b; desenhar(); return; }
  if (arrasto.tipo === 'tela') {
    const A = arrasto, dX = (X - A.X0) / fixo.k, dZ = (Y - A.Y0) / fixo.k, trava = e.shiftKey || S.canvasAspectLocked;
    let W = A.hx ? A.W0 + A.hx * dX : A.W0, H = A.hz ? A.H0 + A.hz * dZ : A.H0;
    W = Math.max(A.W0 * 0.02, W); H = Math.max(A.H0 * 0.02, H);
    if (trava) { const r = A.hx && A.hz ? Math.max(W / A.W0, H / A.H0) : A.hx ? W / A.W0 : H / A.H0; W = A.W0 * r; H = A.H0 * r; }
    W = arredTela(W); H = arredTela(H);
    if (W === S.width && H === S.height) return;
    fixo.cx = A.hx ? A.cx0 + A.hx * (W - A.W0) / 2 * fixo.k : A.cx0; fixo.cy = A.hz ? A.cy0 + A.hz * (H - A.H0) / 2 * fixo.k : A.cy0;
    if (A.base) { const n = escalarEstado(clone(A.base), W, H); for (const kx of Object.keys(n)) S[kx] = n[kx]; } else { S.width = W; S.height = H; }
    A.moveu = true; campoW?.atualiza(); campoH?.atualiza(); mudou(); return;
  }
  const c = lista()[arrasto.i]; if (!c) return;
  if (arrasto.tipo === 'raio') { poeAlcance(c, pertoDoControle(c, p).d); arrasto.X = X; arrasto.Y = Y; arrasto.moveu = true; mudou(); return; }
  if (arrasto.tipo === 'vert') moverVert(c, arrasto.v, p.x, p.z); else moverTodo(c, p.x - arrasto.ult.x, p.z - arrasto.ult.z);
  arrasto.ult = p; arrasto.moveu = true; mudou();
});
function soltar() {
  if (!arrasto) return;
  const a = arrasto; arrasto = null;
  if (a.tipo === 'tela') { const k = fixo.k, cx = fixo.cx, cy = fixo.cy; fixo = null; vista.z = k / k0(); vista.x = cx - CW / 2; vista.y = cy - CH / 2; if (a.moveu) montar(); barra(); desenhar(); return; }
  if (a.moveu && (a.tipo === 'raio' || a.tipo === 'vert' || a.tipo === 'todo')) montarDir();
  cv.style.cursor = ''; desenhar();
}
cv.addEventListener('pointerup', soltar);
cv.addEventListener('pointercancel', soltar);
cv.addEventListener('pointerleave', () => { if (!arrasto && sobre) { sobre = null; dicaTemp = ''; dica(); desenhar(); } });
cv.addEventListener('dblclick', () => { if (rascunho) { rascunho.points.pop(); terminarRascunho(false); } });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); if (!S || fixo) return;
  const { X, Y } = pos(e), p = mundo(X, Y), f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
  // a chapa nunca fica menor que a área (igual ao Compasso): o zoom só aproxima; no mínimo volta ao enquadramento
  vista.z = Math.max(1, Math.min(40, vista.z * f));
  if (vista.z <= 1.001) { vista = { z: 1, x: 0, y: 0 }; desenhar(); barra(); return; }
  const q = tela(p.x, p.z); vista.x += X - q.X; vista.y += Y - q.Y; desenhar(); barra();
}, { passive: false });

let espaco = false;
const digitando = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !['range', 'checkbox', 'color'].includes(document.activeElement.type);
addEventListener('keydown', (e) => {
  if (!S) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z' && !digitando()) { e.preventDefault(); e.shiftKey ? refazer() : desfazer(); return; }
  if (mod && e.key.toLowerCase() === 'y' && !digitando()) { e.preventDefault(); refazer(); return; }
  if (mod && e.key.toLowerCase() === 'e') { e.preventDefault(); abrirExportar(); return; }
  if (digitando() || document.querySelector('.modal') || mod) return;
  if (e.key === ' ') { espaco = true; e.preventDefault(); cv.style.cursor = 'grab'; return; }
  if (e.key === 'Escape') { if (menuAberto) menuAberto.fechar(); else if (rascunho) { rascunho = null; desenhar(); dica(); } else if (ferr) escolherFerr(null); else if (sel != null) { sel = null; montarDir(); desenhar(); dica(); } return; }
  if (e.key === 'Enter' && rascunho) { terminarRascunho(false); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel != null) { lista().splice(sel, 1); sel = null; mudou(true); dica(); return; }
  const t = e.key.toLowerCase();
  if (t === 'v') escolherFerr(null); else if (t === 'p') escolherFerr('ponto'); else if (t === 'l') escolherFerr('linha'); else if (t === 'c') escolherFerr('curva');
  else if (t === 'r') escolherFerr(ferr === 'regua' ? null : 'regua'); else if (t === 'z') { vista = { z: 1, x: 0, y: 0 }; desenhar(); barra(); }
});
addEventListener('keyup', (e) => { if (e.key === ' ') { espaco = false; cv.style.cursor = ''; } });

// ---------------------------------------------------------------- carregar estados / presets
function carregarEstado(e, { ajustar = false } = {}) {
  let n = comPadroes(e); n.unidade = (e && MMU[e.unidade]) ? e.unidade : (S?.unidade || 'px');
  if (ajustar && (n.width !== S.width || n.height !== S.height)) n = escalarEstado(n, S.width, S.height);
  if (n.bgImageSrc && typeof n.bgImageSrc === 'string' && n.bgImageSrc.startsWith('data:')) { const src = n.bgImageSrc; S = n; carregarImagem(src, true); }
  else { if (IMG) n.bgImageSrc = 'imagem'; S = n; }
  sel = null; rascunho = null; vista = { z: 1, x: 0, y: 0 };
  if (ABAS[S.activeControlMode]) aba = S.activeControlMode;
  tudo(); registrar();
}
function aplicarPreset(p, ajustar = false) { carregarEstado(p.estado, { ajustar }); aviso('Preset “' + p.nome + '” carregado.'); }

// miniaturas: geradas num worker próprio (a página nunca trava esperando um preset pesado) e guardadas para as próximas aberturas
const wMini = new Worker('motor.js?v=13'), esperaMini = new Map(), cacheMini = new WeakMap(); let idMini = 0;
function pintaMini(c, s, r) {
  const x = c.getContext('2d'), k = Math.max(c.width / s.width, c.height / s.height);
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = s.fundo || '#262626'; x.fillRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  try { Dz.desenhaPadrao(x, s, r); } catch (e) { console.warn('miniatura', e); } x.setTransform(1, 0, 0, 1, 0, 0);
}
wMini.onmessage = (e) => {
  const w = esperaMini.get(e.data.id); if (!w) return; esperaMini.delete(e.data.id);
  if (e.data.erro) { console.warn('miniatura', e.data.erro); return; }
  const r = { furos: e.data.furos, tracos: e.data.tracos, linhas: e.data.linhas };
  cacheMini.set(w.estado, { s: w.s, r }); for (const c of w.telas) pintaMini(c, w.s, r);
};
function miniatura(estado, lado = 120) {
  const c = h('canvas', { width: lado * 2, height: lado * 2 }), pronto = cacheMini.get(estado);
  if (pronto) { pintaMini(c, pronto.s, pronto.r); return c; }
  for (const w of esperaMini.values()) if (w.estado === estado) { w.telas.push(c); return c; }
  const id = ++idMini, s = comPadroes(estado); s.bgImageSrc = null;
  esperaMini.set(id, { estado, s, telas: [c] }); wMini.postMessage({ id, estado: s });
  return c;
}
function cartao(p, aoClicar, extra) {
  return h('button', { type: 'button', class: 'cartao', title: p.nome, onclick: aoClicar }, h('span', { class: 'mini' }, miniatura(p.estado)), h('span', { class: 'cartao-nome' }, p.nome), extra ? h('small', {}, extra) : null);
}

const FAIXA = (nome, fundo, color, o = {}) => ({ nome, estado: { pattern: 'faixas', width: 800, height: 1000, shape: 'none', canvasEdgeMethod: 'clip', angle: 0, color, fundo,
  controlElements: [], spacingControlElements: [], angleControlElements: [], morphControls: [], sizeNoise: 0, spacingNoise: 0, angleNoise: 0,
  faixaLargura: 100, faixaPasso: 98, faixaEsp: 0.5, faixaComp: 1, faixaInc: 20, faixaDesl: 0.25, faixaCampoAng: 35, faixaCampoAlc: 1.1, faixaCampoPos: 0, faixaVarEsp: -0.82, faixaVarInc: -34, faixaPeca: 'faixa', ...o } });
const MODELOS = [
  FAIXA('Diagonal', '#095650', '#ff8337'),
  FAIXA('Diagonal clara', '#feffff', '#095650'),
  FAIXA('Diagonal invertida', '#ff8337', '#095650'),
  FAIXA('Rampa fina', '#0c1f1d', '#ff8337', { faixaLargura: 60, faixaPasso: 60, faixaVarEsp: -0.9, faixaVarInc: -40, faixaCampoAng: 120 }),
  FAIXA('Losangos', '#0c1f1d', '#ff8337', { faixaPeca: 'losango', faixaLargura: 70, faixaPasso: 90, faixaInc: 0, faixaVarInc: 0, faixaDesl: 0.5, faixaEsp: 0.55, faixaVarEsp: -0.9, faixaCampoAng: 60 }),
  FAIXA('Cápsulas', '#feffff', '#095650', { faixaPeca: 'arredondada', faixaLargura: 80, faixaPasso: 110, faixaComp: 0.82, faixaInc: 18, faixaVarInc: -36, faixaVarEsp: -0.75 }),
  FAIXA('Triângulos', '#f3eee4', '#095650', { faixaPeca: 'triangulo', faixaLargura: 60, faixaPasso: 100, faixaInc: 0, faixaVarInc: 0, faixaDesl: 0, faixaEsp: 0.6, faixaVarEsp: 1, faixaCampoAng: 90 }),
  FAIXA('Chevrons', '#095650', '#ff8337', { faixaPeca: 'chevron', faixaLargura: 110, faixaPasso: 70, faixaInc: 0, faixaVarInc: 0, faixaDesl: 0, faixaEsp: 0.5, faixaVarEsp: -0.85, faixaCampoAng: 0 }),
  FAIXA('Pontos', '#ff8337', '#0c1f1d', { faixaPeca: 'elipse', faixaLargura: 52, faixaPasso: 52, faixaComp: 0.9, faixaInc: 0, faixaVarInc: 0, faixaDesl: 0.5, faixaEsp: 0.5, faixaVarEsp: -0.95, faixaCampoAng: 45 }),
  FAIXA('Escamas', '#0c1f1d', '#feffff', { faixaPeca: 'elipse', faixaLargura: 90, faixaPasso: 120, faixaComp: 1, faixaInc: 25, faixaVarInc: -50, faixaDesl: 0.5, faixaEsp: 0.7, faixaVarEsp: -0.6, faixaCampoAng: 120 }),
  FAIXA('Leque', '#095650', '#feffff', { faixaLargura: 80, faixaPasso: 125, faixaInc: -10, faixaVarInc: 60, faixaVarEsp: -0.6, faixaCampoAng: 0, faixaDesl: 0 }),
];
// modelos no topo, como no Chanfro: tudo numa janela só, com filtro por tipo
function abrirModelos(cat = 'Todos') {
  const fechar = () => modal.remove();
  const tipo = (e) => { const c = comPadroes(e); if (c.pattern === 'faixas') return 'Faixas'; if (c.pattern === 'flow_lines') return 'Linhas'; if (c.pattern === 'voronoi') return 'Fissuras'; if (c.pattern === 'ai_custom') return 'Regras';
    if (c.sizeImageEnabled) return 'Meio-tom'; if (c.pattern === 'free_canvas' || c.pointShape === 'custom') return 'Formas'; return 'Geométricos'; };
  const nomeTipo = (e) => PADROES.find((q) => q[0] === comPadroes(e).pattern)?.[1] || 'Design';
  const itens = [...MODELOS.map((p) => ({ ...p, tipo: 'Faixas' })),
    ...DADOS.repositorio.map((p) => ({ ...p, tipo: tipo(p.estado) })),
    ...(DADOS.recriados || []).map((p) => ({ ...p, tipo: tipo(p.estado) })),
    ...DADOS.oficiais.map((p) => ({ ...p, tipo: tipo(p.estado) })),
    ...DADOS.comunidade.map((p) => ({ nome: nomeTipo(p.estado) + ' de ' + p.autor, estado: p.estado, tipo: tipo(p.estado) }))];
  const ORDEM = ['Faixas', 'Geométricos', 'Formas', 'Linhas', 'Fissuras', 'Meio-tom', 'Regras'];
  const tipos = ['Todos', ...[...new Set(itens.map((p) => p.tipo))].sort((a, b) => (ORDEM.indexOf(a) + 1 || 99) - (ORDEM.indexOf(b) + 1 || 99)), 'Meus designs'];
  const salvos = mem.get('repo', []);
  const filtros = h('div', { class: 'chips' }), grade = h('div', { class: 'mk-grade' });
  const pinta = () => {
    filtros.replaceChildren(...tipos.map((t) => h('button', { type: 'button', class: 'chip' + (t === cat ? ' on' : ''), onclick: () => { cat = t; pinta(); } }, t)));
    grade.replaceChildren();
    if (cat === 'Meus designs') {
      for (const q of salvos) grade.append(h('div', { class: 'salvo' }, cartao({ nome: q.nome, estado: q.estado }, () => { carregarEstado(q.estado); aviso('“' + q.nome + '” aberto.'); fechar(); }),
        h('button', { type: 'button', class: 'x', title: 'Excluir', onclick: () => { if (!confirm('Excluir “' + q.nome + '”?')) return; mem.set('repo', mem.get('repo', []).filter((z) => z.id !== q.id)); fechar(); abrirModelos('Meus designs'); } }, '×')));
      grade.append(h('button', { type: 'button', class: 'mais-tile', title: 'Salvar o design atual', onclick: () => {
        const n = prompt('Nome do design', 'Design ' + (salvos.length + 1)); if (n == null) return;
        const r = mem.get('repo', []); r.push({ id: uid(), nome: n.trim() || 'Design ' + (salvos.length + 1), estado: clone(S), data: Date.now() }); mem.set('repo', r); aviso('Salvo neste navegador.'); fechar(); abrirModelos('Meus designs');
      } }, ico('mais', 18), h('span', {}, 'Salvar o atual')));
      return;
    }
    for (const p of itens.filter((q) => cat === 'Todos' || q.tipo === cat)) grade.append(cartao(p, () => { aplicarPreset(p); fechar(); }, cat === 'Todos' ? p.tipo : null));
  };
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) fechar(); } },
    h('div', { class: 'folha larga modelos-vz' }, h('h2', {}, 'Modelos', h('button', { type: 'button', onclick: fechar, 'aria-label': 'Fechar' }, '✕')),
      filtros,
      h('div', { class: 'mod-corpo' }, grade,
        h('div', { class: 'mod-rodape' },
          h('button', { class: 'k-pilula', type: 'button', onclick: importarJSON }, 'Importar .json'),
          h('button', { class: 'k-pilula', type: 'button', onclick: exportarJSON }, 'Exportar .json')))));
  document.body.append(modal); pinta();
}

function abrirMarketplace() {
  let cat = 'Todos', ajustar = mem.get('ajustarPreset', false);
  const corpo = h('div', { class: 'mk-grade' }), filtros = h('div', { class: 'chips' });
  const fechar = () => modal.remove();
  const aj = h('input', { type: 'checkbox' }); aj.checked = ajustar; aj.onchange = () => { ajustar = aj.checked; mem.set('ajustarPreset', ajustar); };
  // categorias como no marketplace de referência; quem não tem categoria recebe uma pelo tipo de padrão
  const nomeTipo = (e) => PADROES.find((q) => q[0] === comPadroes(e).pattern)?.[1] || 'Design';
  const ORDEM = ['Geométricos', 'Formas personalizadas', 'Linhas', 'Fissuras de pedra', 'Meio-tom', 'IA sob medida'];
  const tipo = (e) => { const c = comPadroes(e); if (c.pattern === 'flow_lines') return 'Linhas'; if (c.pattern === 'voronoi') return 'Fissuras de pedra'; if (c.pattern === 'ai_custom') return 'IA sob medida';
    if (c.sizeImageEnabled) return 'Meio-tom'; if (c.pattern === 'free_canvas' || c.pointShape === 'custom') return 'Formas personalizadas'; return 'Geométricos'; };
  // uma lista só: as recriações, os designs públicos (com crédito de quem criou) e a coleção própria
  const itens = [...(DADOS.recriados || []).map((p) => ({ nome: p.nome, estado: p.estado, tipo: p.cat || tipo(p.estado), carregar: p })),
    ...DADOS.comunidade.map((p) => ({ nome: nomeTipo(p.estado), estado: p.estado, credito: 'por ' + p.autor, tipo: tipo(p.estado), carregar: { ...p, nome: nomeTipo(p.estado) + ' de ' + p.autor } })),
    ...DADOS.oficiais.map((p) => ({ nome: p.nome, estado: p.estado, tipo: p.cat || tipo(p.estado), carregar: p }))];
  const tipos = ['Todos', ...[...new Set(itens.map((p) => p.tipo))].sort((a, b) => (ORDEM.indexOf(a) + 1 || 99) - (ORDEM.indexOf(b) + 1 || 99))];
  function pinta() {
    filtros.replaceChildren(); corpo.replaceChildren();
    for (const c of tipos) filtros.append(h('button', { type: 'button', class: 'chip' + (cat === c ? ' on' : ''), onclick: () => { cat = c; pinta(); } }, c));
    for (const p of itens.filter((q) => cat === 'Todos' || q.tipo === cat)) corpo.append(cartao(p, () => { aplicarPreset(p.carregar, ajustar); fechar(); }, p.credito || p.tipo));
  }
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) fechar(); } },
    h('div', { class: 'folha larga' }, h('h2', {}, 'Mais opções', h('button', { type: 'button', onclick: fechar, 'aria-label': 'Fechar' }, '✕')),
      h('div', { class: 'mk-topo' }, h('label', { class: 'chave', style: { justifyContent: 'flex-start' } }, aj, h('i'), h('span', {}, 'Ajustar ao tamanho da tela atual'))), filtros, corpo));
  document.body.append(modal); pinta();
}

// ---------------------------------------------------------------- aleatorizar / restaurar
function aleatorizar() {
  const um = (a) => a[Math.floor(Math.random() * a.length)], az = (a, b) => a + Math.random() * (b - a), r1 = (v) => Math.round(v * 10) / 10;
  const n = comPadroes({ thickness: S.thickness, shape: S.shape, scale: S.scale, boundaryMethod: S.boundaryMethod, boundaryRotation: S.boundaryRotation });
  n.canvasEdgeMethod = S.canvasEdgeMethod;
  n.pattern = um(['array', 'array', 'array', 'fibonacci', 'spiral', 'concentric', 'cross_lines', 'voronoi', 'random', 'flow_lines']);
  n.pointShape = um(['circle', 'circle', 'rectangle', 'polygon', 'star', 'custom']);
  if (n.pointShape === 'custom') n.customShape = formaPronta(um(Object.keys(NOMES_FORMAS)));
  const base = az(12, 34); n.spacingX = r1(base); n.spacingZ = r1(base * az(0.8, 1.3)); n.arrangement = um(['square', 'diamond', 'hexagonal']);
  n.pointSize = r1(base * az(0.5, 0.95)); n.pointWidth = r1(n.pointSize * az(0.5, 1.6)); n.pointHeight = r1(n.pointSize * az(0.3, 1)); n.pointCornerRadius = r1(az(0, 4));
  n.polygonSides = Math.round(az(3, 8)); n.starPoints = Math.round(az(4, 8)); n.starInnerRatio = Math.round(az(35, 65)); n.pointRotation = um([0, 0, 15, 30, 45]);
  n.color = '#' + [0, 0, 0].map(() => Math.round(az(60, 250)).toString(16).padStart(2, '0')).join('');
  n.fibPoints = Math.round(az(200, 600)); n.fibDensity = r1(az(9, 14)); n.spiralLoops = r1(az(3, 10)); n.spiralPoints = Math.round(az(150, 450)); n.concentricRings = Math.round(az(4, 10));
  n.voronoiCellSize = r1(az(28, 70)); n.voronoiIrregularity = Math.round(az(40, 100)); n.voronoiGap = r1(az(2, 6)); n.voronoiCornerRadius = r1(az(0, 5));
  n.flowLineSpacing = r1(az(8, 20)); n.flowLineThickness = r1(n.flowLineSpacing * az(0.2, 0.55));
  n.seed = Math.floor(Math.random() * 99999); n.sizeNoiseSeed = Math.floor(Math.random() * 99999); n.angleNoiseSeed = Math.floor(Math.random() * 99999);
  const R = 250;
  if (Math.random() < 0.7) { n.controlElements = [Math.random() < 0.5 ? { id: uid(), type: 'point', x: r1(az(-R, R) * 0.5), z: r1(az(-R, R) * 0.5), influence: r1(az(0.5, 1.2) * R) } : { id: uid(), type: 'polyline', x: -R, z: r1(az(-R, R)), interpolation: 'linear', points: [{ x: -R, z: r1(az(-R, R)) }, { x: R, z: r1(az(-R, R)) }], influence: r1(az(0.4, 1) * R) }]; n.controlTargetScale = r1(az(0.1, 0.6)); }
  if (Math.random() < 0.35) n.sizeNoise = Math.round(az(10, 60));
  if (Math.random() < 0.35 && n.pointShape !== 'circle') n.angleNoise = Math.round(az(5, 40));
  if (n.pattern === 'flow_lines' && Math.random() < 0.6) n.angleControlElements = [{ id: uid(), type: 'point', x: r1(az(-R, R) * 0.4), z: r1(az(-R, R) * 0.4), influence: r1(R * az(0.6, 1.2)) }];
  // gerado para 500 × 500; leva para o tamanho atual da tela
  const W = S.width, H = S.height, m = Math.min(W, H);
  n.width = 500 * W / m; n.height = 500 * H / m; escalarEstado(n, W, H); n.unidade = S.unidade;
  S = sanear(n); sel = null; tudo(); registrar();
}
function restaurar() { if (!confirm('Restaurar todos os parâmetros para o padrão?')) return; S = clone(D); IMG = null; lumMsg = null; mem.set('imagem', null); sel = null; vista = { z: 1, x: 0, y: 0 }; tudo(); registrar(); }

// ---------------------------------------------------------------- JSON
function estadoExportavel() { const e = clone(S); e.bgImageSrc = IMG ? IMG.src : null; return e; }
function exportarJSON() { baixar(new Blob([JSON.stringify(estadoExportavel(), null, 1)], { type: 'application/json' }), 'padrao-' + S.pattern + '.json'); }
function importarJSON() {
  const inp = h('input', { type: 'file', accept: '.json,application/json' });
  inp.onchange = async () => { try { const e = JSON.parse(await inp.files[0].text()); carregarEstado(e.state || e.estado || e); aviso('Design importado.'); } catch (err) { aviso('JSON inválido: ' + err.message); } };
  inp.click();
}

// ---------------------------------------------------------------- exportação
function abrirExportar() {
  let fmtSel = mem.get('formato', 'svg');
  const msg = h('p', { class: 'nota' }), corpo = h('div', { style: { display: 'grid', gap: '10px' } }), abas = h('div');
  const fechar = () => modal.remove();
  const pinta = () => {
    abas.replaceChildren(segs([['svg', 'SVG'], ['dxf', 'DXF'], ['png', 'PNG'], ['stl', 'STL'], ['stp', 'STEP'], ['json', 'JSON']], fmtSel, (v) => { fmtSel = v; mem.set('formato', v); pinta(); }));
    corpo.replaceChildren();
    corpo.append(h('div', { class: 'exp-resumo' }, `${fmt(S.width)} × ${fmt(S.height)} ${UN()} · ${met.pontos.toLocaleString('pt-BR')} furos · ${(met.proporcao * 100).toFixed(1)}% vazado`));
    if (fmtSel === 'stp' || fmtSel === 'stl') {
      corpo.append(num('Espessura da chapa', S, 'thickness', { passo: 0.5, min: 0.1, un: 'mm' }));
      if (fmtSel === 'stp') corpo.append(selecao('Tipo', S, 'stpExportType', [['surface', 'Superfície'], ['solid', 'Sólido']], { reconstruir: false }));
      corpo.append(chave('Dividir em partes', S, 'stpSplitEnabled', { reconstruir: false, aoMudar: () => pinta() }));
      if (S.stpSplitEnabled) corpo.append(g2(num('Linhas', S, 'stpSplitRows', { min: 1, max: 20, inteiro: true }), num('Colunas', S, 'stpSplitCols', { min: 1, max: 20, inteiro: true })), nota('Cada parte sai num arquivo separado.'));
      corpo.append(nota('Furos achatados em segmentos retos (tolerância fina). ' + (S.unidade === 'mm' ? 'Medidas em mm.' : 'Medidas convertidas para mm (' + UN() + (S.unidade === 'px' ? ' a 96 ppp' : '') + ').')));
    }
    if (fmtSel === 'png') {
      if (S.unidade === 'px') corpo.append(segs([['1', '1×'], ['2', '2×'], ['4', '4×']], String(mem.get('pngEscala', 1)), (v) => { mem.set('pngEscala', +v); pinta(); }));
      else corpo.append(segs([['150', '150 ppp'], ['300', '300 ppp'], ['600', '600 ppp']], String(mem.get('pngPpp', 300)), (v) => { mem.set('pngPpp', +v); pinta(); }));
      const t = tamPNG(); corpo.append(nota(`PNG de ${t.w} × ${t.h} px, fundo branco.`));
    }
    if (fmtSel === 'svg') corpo.append(nota(`Vetorial em ${UN()}, com curvas Bézier exatas. Abre no Illustrator, Figma, Inkscape e cortadoras a laser.`));
    if (fmtSel === 'dxf') corpo.append(nota(`DXF R12 em ${UN()}, camadas CONTORNO e FUROS. Círculos saem como CIRCLE; o resto como polilinhas.`));
    if (fmtSel === 'json') corpo.append(nota('O estado completo do design, para abrir de novo aqui (Meus designs → importar).'));
  };
  const ir = h('button', { class: 'bprim', type: 'button', onclick: async () => { ir.disabled = true; msg.textContent = 'Gerando…'; try { await exportar(fmtSel); msg.textContent = 'Pronto.'; setTimeout(fechar, 500); } catch (e) { console.error(e); msg.textContent = 'Falhou: ' + e.message; } ir.disabled = false; } }, 'Baixar');
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) fechar(); } }, h('div', { class: 'folha' }, h('h2', {}, 'Exportar', h('button', { type: 'button', onclick: fechar, 'aria-label': 'Fechar' }, '✕')), abas, corpo, ir, msg));
  document.body.append(modal); pinta();
}
// pixels por unidade do PNG: em px é a escala escolhida; nas unidades físicas, a resolução em ppp (máx. 12000 px)
function tamPNG() {
  let k = S.unidade === 'px' ? mem.get('pngEscala', 1) : mem.get('pngPpp', 300) * MMU[S.unidade] / 25.4;
  k = Math.min(k, 12000 / Math.max(S.width, S.height));
  return { k, w: Math.round(S.width * k), h: Math.round(S.height * k) };
}
async function exportar(f) {
  const s = clone(S); s.bgImageSrc = IMG ? 'imagem' : null; const r = res, nome = 'padrao-' + s.pattern;
  if (f === 'json') return exportarJSON();
  if (f === 'svg') return baixar(new Blob([Dz.svg(s, r)], { type: 'image/svg+xml' }), nome + '.svg');
  if (f === 'dxf') return baixar(new Blob([Dz.dxf(s, r)], { type: 'application/dxf' }), nome + '.dxf');
  if (f === 'png') {
    const { k } = tamPNG(), c = document.createElement('canvas'); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k);
    const x = c.getContext('2d'); x.fillStyle = s.fundo || '#fff'; x.fillRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); Dz.desenhaPadrao(x, s, r);
    return new Promise((ok) => c.toBlob((b) => { baixar(b, nome + '.png'); ok(); }, 'image/png'));
  }
  const partes = [];
  if (s.stpSplitEnabled && (s.stpSplitRows > 1 || s.stpSplitCols > 1)) {
    const R = s.stpSplitRows, C = s.stpSplitCols, w = s.width / C, hh = s.height / R;
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) partes.push({ sufixo: `-L${i + 1}C${j + 1}`, rect: { x0: -s.width / 2 + j * w, z0: -s.height / 2 + i * hh, x1: -s.width / 2 + (j + 1) * w, z1: -s.height / 2 + (i + 1) * hh } });
  } else partes.push({ sufixo: '', rect: null });
  for (const p of partes) {
    const b = f === 'stl' ? await Dz.stl(s, r, s.thickness, p.rect) : await Dz.step(s, r, s.thickness, s.stpExportType, p.rect);
    baixar(b, nome + p.sufixo + (f === 'stl' ? '.stl' : '.stp'));
    if (partes.length > 1) await new Promise((ok) => setTimeout(ok, 350));
  }
}

// ---------------------------------------------------------------- topo
function topo() {
  $('#bExportar').onclick = abrirExportar;
  $('#bModelos').onclick = () => abrirModelos();
  $('#bAjuda').onclick = () => {
    const fechar = () => m.remove();
    const m = h('div', { class: 'modal', onclick: (e) => { if (e.target === m) fechar(); } }, h('div', { class: 'folha' }, h('h2', {}, 'Como usar', h('button', { type: 'button', onclick: fechar }, '✕')),
      h('div', { class: 'ajuda' },
        h('p', {}, h('b', {}, 'Padrão. '), 'Escolha o Modo de Padrão e o Estilo de Ponto (forma dos furos).'),
        h('p', {}, h('b', {}, 'Gradiente. '), 'Em Controle de Gradiente, escolha o que varia (Tamanho, Espaçamento, Ângulo ou Forma) e desenhe controles na chapa: Ponto (P), Linha (L) ou Curva (C). Perto do controle vale o valor central; o Alcance diz até onde vai o efeito. Arraste a borda do círculo (ou da faixa) para mudar o alcance ali mesmo.'),
        h('p', {}, h('b', {}, 'Tamanho da chapa. '), 'Arraste os cantos ou as bordas da chapa no canvas (Shift mantém a proporção), ou digite em Configurações da Tela.'),
        h('p', {}, h('b', {}, 'Campos. '), 'Arraste qualquer campo numérico para os lados para ajustar (Shift ×10, Alt ÷10); clique para digitar; ↑↓ também ajustam.'),
        h('p', {}, h('b', {}, 'Atalhos. '), 'V mover · P ponto · L linha · C curva · botão direito finaliza a linha (ou adiciona vértice na linha selecionada) · R régua · Z ajustar · Delete exclui · Espaço+arrastar move a vista · roda dá zoom · ⌘Z / ⌘⇧Z · ⌘E exporta.'))));
    document.body.append(m);
  };
}

// ---------------------------------------------------------------- início
(async function iniciar() {
  try { DADOS = await carregarDados(); } catch (e) { aviso('Não carreguei os presets: ' + e.message); DADOS = { padroes: {}, repositorio: [], comunidade: [], oficiais: [], recriados: [] }; }
  D = sanear(clone(DADOS.padroes)); D.unidade = 'px'; D.canvasEdgeMethod = 'clip';
  const r = mem.get('rascunho', null);
  S = r ? sanear(Object.assign(clone(D), r)) : comPadroes(MODELOS[0].estado);
  const src = mem.get('imagem', null);
  ultimo = foto();
  topo(); dimensionar(); tudo();
  if (src && S.bgImageSrc) carregarImagem(src, true); else S.bgImageSrc = null;
  window.VAZADO = { get estado() { return S; }, get res() { return res; }, get met() { return met; }, carregar: carregarEstado, comPadroes, escalarEstado, mudou, Mo, Dz, tela: (x, z) => { const r = cv.getBoundingClientRect(), t = tela(x, z); return { X: r.left + t.X, Y: r.top + t.Y }; } };
})();
