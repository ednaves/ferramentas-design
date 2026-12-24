// Virada — o logo antigo vira o novo: âncora por âncora, com a câmera visitando cada letra que mudou.
// Desde 2026-12-15 no kit: abre parada (Antes / Depois com o grid) e o botão Animar liga a transformação.
import { $, h, FORMATOS, aviso, lerArquivos, zonaDeSoltar } from '../comum/estudio.js';
import { lerGeo, montarVirada, desenharVirada, marcasVirada, meiaJanela, VIRADA_BASE, TelaGfx, SvgGfx, PALETAS, ehEscura, clamp, gerarEstilos } from '../comum/motor.js';
import { Palco, Player, progresso, duracaoTotal, fracaoDe } from '../comum/palco.js';
import { abrirExportacao } from '../comum/exportar.js';
import { guardado, deslizar, escolha, chipsLiga, ligar, miniatura, gradePaletas, editorCores, Biblioteca } from '../comum/painel.js';
import { painel, grupo, nota, pilula, botaoIcone, flutuanteEscolha, botaoAnimar, abrirModelos } from '../comum/kit.js?v=2';
import { cameraFolha, aplicarFolha, FOLHA_NEUTRA } from '../comum/folha.js';
import { CORES } from '../comum/cores.js';

const LS = guardado('virada.');
const EXEMPLO = { a: { nome: '051 antigo', arquivo: '../comum/amostras/051-antes.svg' }, b: { nome: '051 novo', arquivo: '../comum/amostras/051-aneis.svg' } };
const PADRAO = {
  animar: false, ver: 'b', alvo: 'b', vel: 1, pausa: 1, fmt: '4:5', livre: [1080, 1350], paleta: 'noite', cores: { ...PALETAS.noite }, marca: [],
  camModo: 'auto', zoom: 5, cenas: [], junto: false, escala: 0.6, folha: { ...FOLHA_NEUTRA },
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
const prog = (t) => (st.animar ? progresso(t, tempo()) : st.ver === 'a' ? 0 : 1);
const dimsFormato = () => (st.fmt === 'livre' ? st.livre : [FORMATOS[st.fmt].w, FORMATOS[st.fmt].h]);
const dimsCena = () => { const [w, hh] = dimsFormato(), k = 800 / Math.min(w, hh); return [Math.round(w * k), Math.round(hh * k)]; };
const cfg = () => ({ cores: st.cores, op: st.op, junto: st.junto });
const manual = () => st.camModo === 'manual';

// ---------------------------------------------------------------- desenho
const verCenas = () => ms && st.animar && manual() && !st.junto && (escolhendo || arrasto || !player.tocando);
function desenhar(t = player ? player.t : 0) {
  const ctx = palco.ctx;
  $('#vazio').hidden = !!ms;
  if (!ms) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = st.cores.fundo; ctx.fillRect(0, 0, palco.cv.width, palco.cv.height); return; }
  const p = verCenas() && (escolhendo || arrasto) ? 0 : prog(t);
  desenharVirada(new TelaGfx(ctx, ms.W, ms.H, palco.k), p, ms, cfg());
  if (!verCenas()) aplicarFolha(palco.cv, st.folha, st.cores.fundo); // editando cenas, a folha fica reta para o quadro laranja bater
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
  clearTimeout(remontar.t); remontar.t = setTimeout(() => { try { camF.redesenhar(W / H); } catch {} }, 150);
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
// os dois lados: cartões clicáveis (o selecionado recebe o logo escolhido na biblioteca)
const ladoEl = { a: h('button', { type: 'button', class: 'k-lado' }), b: h('button', { type: 'button', class: 'k-lado' }) };
for (const k of ['a', 'b']) ladoEl[k].addEventListener('click', () => { st.alvo = k; st.ver = k; pintarPar(); desenhar(); salvar(); });
function pintarPar() {
  for (const k of ['a', 'b']) {
    ladoEl[k].classList.toggle('on', st.alvo === k);
    ladoEl[k].replaceChildren(h('div', { class: 'k-lado-mini' }, par[k] ? miniatura(par[k].geo, { logo: '#f2f2f2' }, 120) : h('span', { class: 'k-nota' }, 'vazio')),
      h('div', {}, h('b', {}, k === 'a' ? 'Antes' : 'Depois'), h('small', {}, par[k]?.nome || 'escolha abaixo')));
  }
  verFlut?.definir(st.ver);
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

// ---------------------------------------------------------------- cabeçalho
$('#cab').append(
  botaoIcone('ajuda', 'Como usar', () => aviso('Escolha o Antes e o Depois (clique no cartão e depois no logo) · monte o grid · aperte Animar · ⌘E exporta')),
  botaoIcone('restaurar', 'Voltar tudo ao padrão', () => { if (window.confirm('Voltar todos os ajustes ao padrão?')) { LS.set('estado2', {}); location.reload(); } }),
  pilula('Modelos', { icone: 'grade', titulo: 'Modelos prontos', aoClicar: () => abrirModelosVirada() }),
  botaoAnimar(st.animar, (v) => definirAnimar(v)),
  pilula('Exportar', { icone: 'baixar', prim: true, titulo: 'Imagem, vídeo, GIF ou SVG (⌘E)', aoClicar: () => exportar() }));

// Modelos: o antes e o depois em cada paleta (as prontas e as geradas com as cores da marca do hub)
function abrirModelosVirada() {
  if (!ms) return aviso('Escolha o Antes e o Depois primeiro.');
  const marca = gerarEstilos(CORES.lista()).slice(0, 4).map((c, i) => ['Marca ' + (i + 1), c, 'Cores da marca']);
  const pals = [...marca, ...Object.entries(PALETAS).map(([k, c]) => [c.nome, c, 'Paletas', k])];
  const itens = [];
  for (const [ver, p] of [['Depois', 1], ['Antes', 0]]) for (const [nome, cores, tipo, chave] of pals)
    itens.push({ nome: nome + ' · ' + ver, tipo: tipo === 'Cores da marca' ? tipo : ver, cores, chave, ver: p ? 'b' : 'a',
      desenhar: (c) => desenharVirada(new TelaGfx(c.getContext('2d'), ms.W, ms.H, c.width / ms.W), p, ms, { ...cfg(), cores: { ...cores, escuro: ehEscura(cores.fundo) } }) });
  abrirModelos({ itens, proporcao: ms.W / ms.H, aoEscolher: (it) => {
    st.paleta = it.chave || 'livre'; st.cores = { ...it.cores, escuro: ehEscura(it.cores.fundo) }; st.ver = it.ver;
    LS.set('estado2', st); location.reload();
  } });
}

// ---------------------------------------------------------------- palco
player = new Player($('#player'), { aoQuadro: (t) => desenhar(t) });
const FMT_RAPIDOS = [['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16'], ['16:9', '16:9']];
const fmtFlut = flutuanteEscolha('sd', FMT_RAPIDOS, st.fmt, (v) => { st.fmt = v; sincFmt(); remontar(); salvar(); });
var verFlut = flutuanteEscolha('se', [['a', 'Antes'], ['b', 'Depois']], st.ver, (v) => { st.ver = v; desenhar(); salvar(); });
$('#area').append(fmtFlut, verFlut);
const selFmt = h('select', { class: 'entrada', 'aria-label': 'Formato' }, ...Object.entries(FORMATOS).map(([k, f]) => h('option', { value: k }, f.nome)));
const inW = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Largura' }), inH = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Altura' });
function sincFmt() { const [w, hh] = dimsFormato(); inW.value = w; inH.value = hh; inW.disabled = inH.disabled = st.fmt !== 'livre'; selFmt.value = st.fmt; fmtFlut.definir(st.fmt); }
selFmt.addEventListener('change', () => { const ant = dimsFormato(); st.fmt = selFmt.value; if (st.fmt === 'livre') st.livre = ant; sincFmt(); remontar(); salvar(); });
for (const inp of [inW, inH]) inp.addEventListener('change', () => { st.livre = [clamp(+inW.value || 1080, 200, 4000), clamp(+inH.value || 1080, 200, 4000)]; sincFmt(); remontar(); salvar(); });
sincFmt();

// ---------------------------------------------------------------- painel único
const P = painel($('#painel'), { chave: 'virada', lado: $('#lado'), abas: [['ajustes', 'Ajustes'], ['camera', 'Câmera']] });
const info = h('p', { class: 'k-nota' });
const muda = (fn) => (v) => { fn(v); desenhar(); salvar(); };
const remonta = (fn) => (v) => { fn(v); remontar(); salvar(); };
const campo = (rot, ctl) => h('div', { class: 'campo' }, h('label', {}, rot), ctl);
const gradeLogos = h('div', { class: 'biblioteca' });
const bib = new Biblioteca({ el: gradeLogos, chave: 'virada.logos', exemplos: [
  { id: 'ex-051-antes', nome: '051 antigo', arquivo: '../comum/amostras/051-antes.svg' },
  { id: 'ex-051', nome: '051 novo', arquivo: '../comum/amostras/051-aneis.svg' }],
  aoEscolher: (it, g) => {
    if (!g) { aviso('Este SVG não tem formas preenchidas.'); return; }
    if (definirLado(st.alvo, it.nome, it.svg)) { st.ver = st.alvo; st.cenas = []; remontar(); salvar(); }
  } });

let grupoMov, grupoCam;
P.aba('ajustes').append(
  grupoMov = grupo({ titulo: 'Movimento', icone: 'movimento', chave: 'virada.mov',
    basico: [campo('Como muda', escolha([['visita', 'Visita cada mudança'], ['junto', 'Tudo junto']], st.junto ? 'junto' : 'visita', remonta((v) => { st.junto = v === 'junto'; }))),
      deslizar('Velocidade', { min: 0.4, max: 2.5, passo: 0.05, valor: st.vel, formato: (v) => v.toFixed(2) + '×', aoMudar: (v) => { st.vel = v; atualizarTempo(); salvar(); } })],
    fino: [deslizar('Pausa no início e no fim', { min: 0, max: 4, passo: 0.1, valor: st.pausa, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.pausa = v; atualizarTempo(); salvar(); } })] }),
  grupoCam = grupo({ titulo: 'Câmera', icone: 'camera', chave: 'virada.cam',
    basico: [escolha([['auto', 'Automática'], ['manual', 'Cenas manuais']], st.camModo, remonta((v) => { st.camModo = v; escolhendo = false; if (v === 'manual' && !st.cenas.length && ms) st.cenas = ms.stops.map((s) => { const [u, w] = logoDe(s.p); return { u, v: w, z: s.z }; }); })),
      deslizar('Zoom', { min: 1.5, max: 10, passo: 0.1, valor: st.zoom, formato: (v) => v.toFixed(1) + '×', aoMudar: remonta((v) => { st.zoom = v; }) }), caixaManual] }),
  grupo({ titulo: 'Grid', icone: 'grade', chave: 'virada.grid',
    basico: [chipsLiga([['strong', 'fortes'], ['horizontals', 'horizontais'], ['verticals', 'verticais'], ['diagonals', 'diagonais'], ['labels', 'rótulos']], st.op, () => { desenhar(); salvar(); }),
      deslizar('Tamanho do logo', { min: 0.3, max: 0.9, valor: st.escala, formato: (v) => Math.round(v * 100) + '%', aoMudar: remonta((v) => { st.escala = v; }) })],
    fino: [chipsLiga([['grid', 'malha'], ['dots', 'pontos do fundo'], ['ghostBefore', 'contorno do antes']], st.op, () => { desenhar(); salvar(); }),
      deslizar('Sombra', { min: 0, max: 0.8, valor: st.op.shade, formato: (v) => Math.round(v * 100) + '%', aoMudar: muda((v) => { st.op.shade = v; }) }),
      deslizar('Espessura das linhas', { min: 0.4, max: 3, valor: st.op.lw, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.lw = v; }) }),
      deslizar('Tamanho das âncoras', { min: 2, max: 12, passo: 0.1, valor: st.op.no, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.no = v; }) }),
      campo('Formato das âncoras', escolha([['q', 'Quadrado'], ['c', 'Circular']], st.op.noRedondo ? 'c' : 'q', muda((v) => { st.op.noRedondo = v === 'c'; }))),
      campo('Linhas do grid', escolha([['traco-ponto', 'Traço-ponto'], ['tracejada', 'Tracejada'], ['solida', 'Sólida']], st.op.linhas, muda((v) => { st.op.linhas = v; })))] }),
);
// lado esquerdo: Logo · Cores · Formato (igual em todas as ferramentas)
P.lado.append(
  grupo({ titulo: 'Logo', icone: 'logo', chave: 'virada.logos',
    basico: [h('div', { class: 'k-lados' }, ladoEl.a, ladoEl.b),
      nota('Marque Antes ou Depois e escolha o logo. Os dois precisam vir do mesmo artboard.'),
      gradeLogos, bib.controles({ area: $('#area') })],
    fino: [info,
      h('button', { class: 'btn peq bloco', onclick: () => { [par.a, par.b] = [par.b, par.a]; LS.set('par', { a: par.a && { nome: par.a.nome, svg: par.a.svg }, b: par.b && { nome: par.b.nome, svg: par.b.svg } }); pintarPar(); st.cenas = []; remontar(); salvar(); } }, 'Inverter Antes e Depois')] }),
);
const VAGAS = [['fundo', 'Fundo'], ['logo', 'Forma'], ['traco', 'Linhas'], ['guias', 'Guias'], ['forte', 'Forte'], ['pontos', 'Âncoras']];
const caixaPaletas = h('div'); let editor = null;
const pintarPaletas = () => caixaPaletas.replaceChildren(gradePaletas(PALETAS, st.paleta, (k) => { st.paleta = k; Object.assign(st.cores, PALETAS[k]); st.cores.escuro = ehEscura(st.cores.fundo); editor.atualizar(); desenhar(); salvar(); }));
editor = editorCores({ vagas: VAGAS, cores: st.cores, marca: st.marca, aoMudar: () => { st.paleta = 'livre'; st.cores.escuro = ehEscura(st.cores.fundo); pintarPaletas(); desenhar(); salvar(); }, aoMarca: salvar });
P.lado.append(grupo({ titulo: 'Cores', icone: 'cor', chave: 'virada.cores', basico: [caixaPaletas],
  fino: [editor, ligar('Pintar com as cores originais dos SVGs', st.op.originais, muda((v) => { st.op.originais = v; }))] }));
pintarPaletas();
P.lado.append(grupo({ titulo: 'Formato', icone: 'forma', chave: 'virada.formato', basico: [selFmt, h('div', { class: 'par' }, inW, inH)] }));

// câmera de folha (como no Antes e depois do Rafael): vistas prontas, ângulo, perspectiva, foco e desfoque
const camF = cameraFolha({ obter: () => st.folha, chave: 'virada.folha', canvas: palco.cv, canto: 'ie',
  proporcao: (() => { const [w, hh] = dimsFormato(); return w / hh; })(),
  pausado: () => escolhendo || !!arrasto,
  mudou: () => { desenhar(); salvar(); }, fundo: () => st.cores.fundo,
  miniatura: (c) => { if (!ms) return; desenharVirada(new TelaGfx(c.getContext('2d'), ms.W, ms.H, c.width / ms.W), prog(player.t), ms, cfg()); } });
$('#area').append(camF.ferramenta);
P.aba('camera').append(...camF.grupos);

function definirAnimar(v) {
  st.animar = v; salvar();
  $('#player').hidden = !v; grupoMov.hidden = !v; grupoCam.hidden = !v; verFlut.hidden = v;
  if (v) { player.ir(0); player.tocando = true; player.icone(); } else { player.pausar(); escolhendo = false; }
  atualizarTempo(); pintarCenas(); desenhar();
}

// ---------------------------------------------------------------- exportação
function exportar() {
  if (!ms) { aviso('Envie o Antes e o Depois primeiro.'); return; }
  player.pausar(); escolhendo = false;
  const nome = 'virada-' + [par.a.nome, par.b.nome].join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  abrirExportacao({ nome, W: ms.W, H: ms.H, duracao: player.duracao, t: player.t,
    desenhar: (g, t) => { desenharVirada(g, prog(t), ms, cfg()); if (g.c) aplicarFolha(g.c.canvas, st.folha, st.cores.fundo); },
    svgQuadro: (t) => desenharVirada(new SvgGfx(ms.W, ms.H), prog(t), ms, cfg()), parado: !st.animar });
}
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); exportar(); }
  if (e.key === 'Escape' && escolhendo) { escolhendo = false; pintarCenas(); desenhar(); }
});
zonaDeSoltar($('#area'), (lista) => {
  if (lista.length >= 2) { definirLado('a', lista[0].nome, lista[0].svg); definirLado('b', lista[1].nome, lista[1].svg); }
  else if (lista[0]) definirLado(par.a ? 'b' : 'a', lista[0].nome, lista[0].svg);
  st.cenas = []; remontar(); salvar();
});

// ---------------------------------------------------------------- início
const salvo = LS.get('par', null);
if (salvo?.a?.svg && salvo?.b?.svg) { definirLado('a', salvo.a.nome, salvo.a.svg, false); definirLado('b', salvo.b.nome, salvo.b.svg, false); remontar(); }
else await usarExemplo();
await bib.carregar(); bib.desenhar();
pintarPar(); definirAnimar(st.animar);
window.virada = { st, get ms() { return ms; }, player, desenhar };
