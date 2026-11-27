// Virada — o logo antigo vira o novo: âncora por âncora, com a câmera visitando cada letra que mudou.
import { $, h, FORMATOS, aviso, lerArquivos, zonaDeSoltar } from '../comum/estudio.js';
import { lerGeo, montarVirada, desenharVirada, marcasVirada, meiaJanela, VIRADA_BASE, TelaGfx, SvgGfx, PALETAS, ehEscura, clamp } from '../comum/motor.js';
import { Palco, Player, progresso, duracaoTotal, fracaoDe } from '../comum/palco.js';
import { abrirExportacao } from '../comum/exportar.js';
import { guardado, secao, deslizar, escolha, chipsLiga, ligar, miniatura, gradePaletas, editorCores } from '../comum/painel.js';

const LS = guardado('virada.');
const EXEMPLO = { a: { nome: '051 antigo', arquivo: '../comum/amostras/051-antes.svg' }, b: { nome: '051 novo', arquivo: '../comum/amostras/051-aneis.svg' } };
const PADRAO = {
  vel: 1, pausa: 1, fmt: '4:5', livre: [1080, 1350], paleta: 'noite', cores: { ...PALETAS.noite }, marca: [],
  camModo: 'auto', zoom: 5, cenas: [], junto: false, escala: 0.6,
  op: { strong: true, horizontals: true, verticals: true, diagonals: true, grid: false, dots: true, labels: true, ghostBefore: true, originais: false, shade: 0.2, lw: 1, no: 5.5, noRedondo: false, linhas: 'solida' },
};
const ehObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const mesclar = (a, b) => { const o = { ...a }; for (const k in b) o[k] = ehObj(a[k]) && ehObj(b[k]) ? mesclar(a[k], b[k]) : b[k]; return o; };
const st = mesclar(structuredClone(PADRAO), LS.get('estado2', {}));
let salvarT; const salvar = () => { clearTimeout(salvarT); salvarT = setTimeout(() => LS.set('estado2', st), 300); };

const par = { a: null, b: null }; // { nome, svg, geo }
let ms = null, player = null, escolhendo = false, arrasto = null;
const palco = new Palco($('#area'), $('#cena'), { aoMudar: () => desenhar() });
const tempo = () => ({ anim: VIRADA_BASE / st.vel, pausa: st.pausa, vaiVolta: false });
const prog = (t) => progresso(t, tempo());
const dimsFormato = () => (st.fmt === 'livre' ? st.livre : [FORMATOS[st.fmt].w, FORMATOS[st.fmt].h]);
const dimsCena = () => { const [w, hh] = dimsFormato(), k = 800 / Math.min(w, hh); return [Math.round(w * k), Math.round(hh * k)]; };
const cfg = () => ({ cores: st.cores, op: st.op, junto: st.junto });
const manual = () => st.camModo === 'manual';

// ---------------------------------------------------------------- desenho
const verCenas = () => ms && manual() && !st.junto && (escolhendo || arrasto || !player.tocando);
function desenhar(t = player ? player.t : 0) {
  const ctx = palco.ctx;
  $('#vazio').hidden = !!ms;
  if (!ms) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = st.cores.fundo; ctx.fillRect(0, 0, palco.cv.width, palco.cv.height); return; }
  const p = verCenas() && (escolhendo || arrasto) ? 0 : prog(t);
  desenharVirada(new TelaGfx(ctx, ms.W, ms.H, palco.k), p, ms, cfg());
  if (verCenas()) {
    const g = new TelaGfx(ctx, ms.W, ms.H, palco.k); g.cam(ms.W / 2, ms.H / 2, 1);
    ms.stops.forEach((s, i) => {
      const [hw, hh] = meiaJanela(ms.W, ms.H, s.z);
      g.frame(s.p[0] - hw, s.p[1] - hh, 2 * hw, 2 * hh, '#ff6a2b', 1, 1.6);
      g.rect(s.p[0] - hw, s.p[1] - hh - 18, 26, 18, '#ff6a2b', 1);
      g.text(s.p[0] - hw + 13, s.p[1] - hh - 9, String(i + 1), '#111110', 1, 11);
    });
  }
}
function remontar() {
  if (!par.a?.geo || !par.b?.geo) { ms = null; atualizarInfo(); desenhar(); return; }
  const [W, H] = dimsCena();
  ms = montarVirada(par.a.geo, par.b.geo, W, H, { zoom: st.zoom, cenas: manual() ? st.cenas : null, escala: st.escala });
  palco.definir(W, H); atualizarInfo(); atualizarTempo(); desenhar();
}
function atualizarInfo() {
  info.textContent = ms ? `${ms.grupos.length} partes · ${ms.mudou} âncoras mudam · ${ms.stops.length} cena${ms.stops.length === 1 ? '' : 's'} de câmera${ms.soltos ? ` · ${ms.soltos} contorno(s) aparecem ou somem` : ''}` : 'Faltam o Antes e o Depois.';
  pintarCenas();
}
function atualizarTempo() {
  player.definirDuracao(duracaoTotal(tempo()));
  if (!ms || st.junto) { player.definirMarcas([]); return; }
  const T = tempo(), m = marcasVirada(ms);
  player.definirMarcas(m.map((p, i) => ({ f: fracaoDe(p, T), tipo: i < ms.stops.length ? 'cena' : 'linha', rot: i < ms.stops.length ? `Cena ${i + 1}` : '', aoClicar: i < ms.stops.length ? () => { player.pausar(); player.ir(fracaoDe(p + 0.02, T) * player.duracao); } : null })));
}

// ---------------------------------------------------------------- par Antes / Depois
function definirLado(k, nome, svg, guardar = true) {
  let geo; try { geo = lerGeo(svg); } catch (e) { aviso(e.message); return false; }
  par[k] = { nome, svg, geo };
  if (guardar) LS.set('par', { a: par.a && { nome: par.a.nome, svg: par.a.svg }, b: par.b && { nome: par.b.nome, svg: par.b.svg } });
  pintarPar(); return true;
}
const ladoEl = { a: h('div', { class: 'lado' }), b: h('div', { class: 'lado' }) };
function pintarPar() {
  for (const k of ['a', 'b']) {
    const arq = h('input', { type: 'file', accept: '.svg,image/svg+xml', hidden: true });
    arq.addEventListener('change', async () => { const [f] = await lerArquivos(arq.files); if (f && definirLado(k, f.nome, f.svg)) { st.cenas = []; remontar(); salvar(); } arq.value = ''; });
    const caixa = h('button', { type: 'button', class: 'logo-item', title: 'Trocar o ' + (k === 'a' ? 'Antes' : 'Depois'), onclick: () => arq.click() },
      par[k] ? miniatura(par[k].geo, { logo: getComputedStyle(document.documentElement).getPropertyValue('--texto').trim() || '#111110' }, 120) : h('span', { class: 'nota' }, '+ enviar SVG'));
    zonaDeSoltar(caixa, (lista) => { if (lista[0] && definirLado(k, lista[0].nome, lista[0].svg)) { st.cenas = []; remontar(); salvar(); } });
    ladoEl[k].replaceChildren(h('div', { class: 'lado-top' }, h('b', {}, k === 'a' ? 'Antes' : 'Depois'), h('small', {}, par[k]?.nome || '')), caixa, arq);
  }
}
async function usarExemplo() {
  for (const k of ['a', 'b']) definirLado(k, EXEMPLO[k].nome, await (await fetch(EXEMPLO[k].arquivo)).text());
  st.cenas = []; remontar(); salvar();
}

// ---------------------------------------------------------------- cenas manuais
function logoDe(pt) { const c = ms.caixa; return [(pt[0] - ms.W / 2) / ms.s + c.bx + c.bw / 2, (pt[1] - ms.H / 2) / ms.s + c.by + c.bh / 2]; }
function cenaEm(pt) {
  let hit = -1, area = Infinity;
  ms.stops.forEach((s, i) => { const [hw, hh] = meiaJanela(ms.W, ms.H, s.z); if (Math.abs(pt[0] - s.p[0]) <= hw && Math.abs(pt[1] - s.p[1]) <= hh && hw * hh < area) { area = hw * hh; hit = i; } });
  return hit;
}
const listaCenas = h('div', { class: 'lista-cenas' });
function pintarCenas() {
  btAdd.classList.toggle('on', escolhendo); btAdd.textContent = escolhendo ? 'Clique no canvas…' : '+ Adicionar cena';
  caixaManual.hidden = !manual(); palco.cv.classList.toggle('mira', escolhendo);
  listaCenas.replaceChildren(...st.cenas.map((c, i) => {
    const z = h('input', { class: 'entrada', type: 'number', min: 1.2, max: 16, step: 0.1, value: c.z, 'aria-label': 'Zoom da cena ' + (i + 1) });
    z.addEventListener('change', () => { c.z = clamp(+z.value || st.zoom, 1.2, 16); remontar(); salvar(); });
    const mover = (d) => { const j = i + d; if (j < 0 || j >= st.cenas.length) return; [st.cenas[i], st.cenas[j]] = [st.cenas[j], st.cenas[i]]; remontar(); salvar(); };
    return h('div', { class: 'cena-item' }, h('b', {}, String(i + 1)), z,
      h('span', {}, h('button', { title: 'Subir', onclick: () => mover(-1) }, '↑'), h('button', { title: 'Descer', onclick: () => mover(1) }, '↓')),
      h('button', { title: 'Remover', onclick: () => { st.cenas.splice(i, 1); remontar(); salvar(); } }, '✕'));
  }));
}
const btAdd = h('button', { class: 'btn peq bloco', onclick: () => { if (!ms) return; escolhendo = !escolhendo; player.pausar(); pintarCenas(); desenhar(); } }, '+ Adicionar cena');
const caixaManual = h('div', { class: 'campo' }, btAdd, listaCenas, h('p', { class: 'nota' }, 'Clique no canvas onde a câmera deve ampliar. Arraste o quadro laranja para ajustar. A ordem da lista é a ordem do vídeo.'));
const cv = palco.cv;
cv.addEventListener('pointerdown', (e) => {
  if (!ms || !manual() || st.junto) return;
  const pt = palco.ponto(e);
  if (escolhendo) { const [u, v] = logoDe(pt); st.cenas.push({ u, v, z: st.zoom }); escolhendo = false; remontar(); salvar(); return; }
  const i = cenaEm(pt); if (i < 0) return;
  player.pausar(); arrasto = { i, de: pt, c0: { ...st.cenas[i] } }; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (!arrasto) return; const pt = palco.ponto(e), c = st.cenas[arrasto.i];
  c.u = arrasto.c0.u + (pt[0] - arrasto.de[0]) / ms.s; c.v = arrasto.c0.v + (pt[1] - arrasto.de[1]) / ms.s; remontar();
});
cv.addEventListener('pointerup', () => { if (arrasto) { arrasto = null; salvar(); desenhar(); } });
cv.addEventListener('wheel', (e) => {
  if (!ms || !manual()) return; const i = cenaEm(palco.ponto(e)); if (i < 0) return;
  e.preventDefault(); st.cenas[i].z = clamp(st.cenas[i].z * Math.exp(-e.deltaY * 0.0015), 1.2, 16); remontar(); salvar();
}, { passive: false });

// ---------------------------------------------------------------- player e barra
player = new Player($('#player'), { aoQuadro: (t) => desenhar(t) });
const selFmt = h('select', { class: 'entrada', 'aria-label': 'Formato' }, ...Object.entries(FORMATOS).map(([k, f]) => h('option', { value: k }, f.nome)));
selFmt.value = st.fmt;
const inW = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Largura' }), inH = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Altura' });
const sincFmt = () => { const [w, hh] = dimsFormato(); inW.value = w; inH.value = hh; inW.disabled = inH.disabled = st.fmt !== 'livre'; };
selFmt.addEventListener('change', () => { const ant = dimsFormato(); st.fmt = selFmt.value; if (st.fmt === 'livre') st.livre = ant; sincFmt(); remontar(); salvar(); });
for (const inp of [inW, inH]) inp.addEventListener('change', () => { st.livre = [clamp(+inW.value || 1080, 200, 4000), clamp(+inH.value || 1080, 200, 4000)]; sincFmt(); remontar(); salvar(); });
sincFmt();
$('#barra').append(h('span', { class: 'dica' }, 'Formato'), selFmt, h('div', { class: 'dims' }, inW, h('span', { class: 'dica' }, '×'), inH), h('span', { class: 'esp' }),
  h('span', { class: 'dica' }, 'Quadrados na linha do tempo = cenas da câmera'));

// ---------------------------------------------------------------- painéis
const info = h('p', { class: 'nota' });
const muda = (fn) => (v) => { fn(v); desenhar(); salvar(); };
const remonta = (fn) => (v) => { fn(v); remontar(); salvar(); };
$('#esq').append(
  secao('Antes / Depois', 'mesmo artboard', h('div', { class: 'par-lados' }, ladoEl.a, ladoEl.b),
    h('div', { class: 'par' },
      h('button', { class: 'btn peq', onclick: () => { [par.a, par.b] = [par.b, par.a]; LS.set('par', { a: par.a && { nome: par.a.nome, svg: par.a.svg }, b: par.b && { nome: par.b.nome, svg: par.b.svg } }); pintarPar(); st.cenas = []; remontar(); salvar(); } }, 'Inverter'),
      h('button', { class: 'btn peq', onclick: usarExemplo }, 'Usar exemplo')),
    h('p', { class: 'nota' }, 'Exporte os dois do mesmo artboard, no mesmo tamanho e posição. Texto em contorno.'), info),
  secao('Câmera', null,
    h('div', { class: 'campo' }, h('label', {}, 'Movimento'), escolha([['visita', 'Visita cada mudança'], ['junto', 'Tudo junto']], st.junto ? 'junto' : 'visita', remonta((v) => { st.junto = v === 'junto'; }))),
    escolha([['auto', 'Automática'], ['manual', 'Cenas manuais']], st.camModo, remonta((v) => { st.camModo = v; escolhendo = false; if (v === 'manual' && !st.cenas.length && ms) st.cenas = ms.stops.map((s) => { const [u, w] = logoDe(s.p); return { u, v: w, z: s.z }; }); })),
    deslizar('Zoom', { min: 1.5, max: 10, passo: 0.1, valor: st.zoom, formato: (v) => v.toFixed(1) + '×', aoMudar: remonta((v) => { st.zoom = v; }) }),
    caixaManual, h('p', { class: 'nota' }, 'A câmera visita os pontos que mudaram e cada letra se transforma inteira, do antigo para o novo.')),
  secao('Tempo', null,
    deslizar('Velocidade', { min: 0.4, max: 2.5, passo: 0.05, valor: st.vel, formato: (v) => v.toFixed(2) + '×', aoMudar: (v) => { st.vel = v; atualizarTempo(); salvar(); } }),
    deslizar('Pausa no início e no fim', { min: 0, max: 4, passo: 0.1, valor: st.pausa, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.pausa = v; atualizarTempo(); salvar(); } })),
);
const VAGAS = [['fundo', 'Fundo'], ['logo', 'Forma'], ['traco', 'Linhas'], ['guias', 'Guias'], ['forte', 'Forte'], ['pontos', 'Âncoras']];
const caixaPaletas = h('div'); let editor = null;
const pintarPaletas = () => caixaPaletas.replaceChildren(gradePaletas(PALETAS, st.paleta, (k) => { st.paleta = k; Object.assign(st.cores, PALETAS[k]); st.cores.escuro = ehEscura(st.cores.fundo); editor.atualizar(); desenhar(); salvar(); }));
editor = editorCores({ vagas: VAGAS, cores: st.cores, marca: st.marca, aoMudar: () => { st.paleta = 'livre'; st.cores.escuro = ehEscura(st.cores.fundo); pintarPaletas(); desenhar(); salvar(); }, aoMarca: salvar });
$('#dir').append(
  secao('Estilo', null, caixaPaletas, editor, ligar('Pintar com as cores originais dos SVGs', st.op.originais, muda((v) => { st.op.originais = v; }))),
  secao('Grid e detalhes', null,
    chipsLiga([['strong', 'fortes'], ['horizontals', 'horizontais'], ['verticals', 'verticais'], ['diagonals', 'diagonais'], ['grid', 'malha'], ['dots', 'pontos do fundo'], ['labels', 'rótulos'], ['ghostBefore', 'contorno do antes']], st.op, () => { desenhar(); salvar(); }),
    deslizar('Escala do logo', { min: 0.3, max: 0.9, valor: st.escala, formato: (v) => Math.round(v * 100) + '%', aoMudar: remonta((v) => { st.escala = v; }) }),
    deslizar('Sombra', { min: 0, max: 0.8, valor: st.op.shade, formato: (v) => Math.round(v * 100) + '%', aoMudar: muda((v) => { st.op.shade = v; }) }),
    deslizar('Espessura das linhas', { min: 0.4, max: 3, valor: st.op.lw, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.lw = v; }) }),
    deslizar('Tamanho das âncoras', { min: 2, max: 12, passo: 0.1, valor: st.op.no, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.no = v; }) }),
    h('div', { class: 'campo' }, h('label', {}, 'Formato das âncoras'), escolha([['q', 'Quadrado'], ['c', 'Circular']], st.op.noRedondo ? 'c' : 'q', muda((v) => { st.op.noRedondo = v === 'c'; }))),
    h('div', { class: 'campo' }, h('label', {}, 'Linhas do grid'), escolha([['traco-ponto', 'Traço-ponto'], ['tracejada', 'Tracejada'], ['solida', 'Sólida']], st.op.linhas, muda((v) => { st.op.linhas = v; })))),
);
pintarPaletas();

// ---------------------------------------------------------------- exportação
function exportar() {
  if (!ms) { aviso('Envie o Antes e o Depois primeiro.'); return; }
  player.pausar(); escolhendo = false;
  const nome = 'virada-' + [par.a.nome, par.b.nome].join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  abrirExportacao({ nome, W: ms.W, H: ms.H, duracao: player.duracao, t: player.t,
    desenhar: (g, t) => desenharVirada(g, prog(t), ms, cfg()),
    svgQuadro: (t) => desenharVirada(new SvgGfx(ms.W, ms.H), prog(t), ms, cfg()) });
}
$('#btnExportar').addEventListener('click', exportar);
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); exportar(); }
  if (e.key === 'Escape' && escolhendo) { escolhendo = false; pintarCenas(); desenhar(); }
});
zonaDeSoltar($('#area'), (lista) => {
  if (lista.length >= 2) { definirLado('a', lista[0].nome, lista[0].svg); definirLado('b', lista[1].nome, lista[1].svg); }
  else if (lista[0]) definirLado(par.a ? 'b' : 'a', lista[0].nome, lista[0].svg);
  st.cenas = []; remontar(); salvar();
});
window.addEventListener('hub-tema', () => pintarPar());

// ---------------------------------------------------------------- início
const salvo = LS.get('par', null);
if (salvo?.a?.svg && salvo?.b?.svg) { definirLado('a', salvo.a.nome, salvo.a.svg, false); definirLado('b', salvo.b.nome, salvo.b.svg, false); remontar(); }
else await usarExemplo();
pintarPar();
window.virada = { st, get ms() { return ms; }, player, desenhar };
