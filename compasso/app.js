// Compasso — grid e construção do logo em movimento (desde 2026-12-15 inclui a Malha: o básico à vista, o resto em "Ajuste fino").
import { $, h, FORMATOS, aviso } from '../comum/estudio.js';
import { montarCena, desenharQuadro, TelaGfx, SvgGfx, MODOS, PALETAS, OPCOES_PADRAO, ESTRUTURAS, marcasDoModo, gerarEstilos, svgLimpo, ehEscura, lerp, suave, clamp } from '../comum/motor.js';
import { Palco, Player, progresso, duracaoTotal, fracaoDe } from '../comum/palco.js';
import { abrirExportacao } from '../comum/exportar.js';
import { guardado, deslizar, escolha, chipsLiga, ligar, Biblioteca, gradePaletas, editorCores, miniatura } from '../comum/painel.js';
import { painel, grupo, nota, pilula, botaoIcone, flutuante, flutuanteEscolha, svg, botaoAnimar, abrirModelos, vistasProntas } from '../comum/kit.js?v=2';
import { CORES } from '../comum/cores.js';
import { cameraFolha, aplicarFolha, FOLHA_NEUTRA } from '../comum/folha.js';

const LS = guardado('compasso.');
const EXEMPLOS = [
  { id: 'ex-registro', nome: 'Registro', arquivo: '../comum/amostras/registro.svg' },
  { id: 'ex-051', nome: '051', arquivo: '../comum/amostras/051-aneis.svg' },
  { id: 'ex-mono', nome: 'Monograma', arquivo: '../comum/amostras/monograma.svg' },
  { id: 'ex-folha', nome: 'Folha', arquivo: '../comum/amostras/folha.svg' },
];
const chaveNeutra = () => ({ x: 0, y: 0, z: 1 });
const PADRAO = {
  logo: 'ex-edson', animar: false, modo: 'padrao', anim: MODOS.padrao.base, pausa: 1.5, vaiVolta: false,
  fmt: '4:5', livre: [1080, 1350], paleta: 'papel', cores: { ...PALETAS.papel }, marca: [], gerados: {},
  op: { ...structuredClone(OPCOES_PADRAO), zoomFoco: 3, logoParado: 'cheio' }, escala: 0.62, rotacao: 0, dx: 0, dy: 0, area: 'quadro', foco: 4, agrupar: 1,
  cam: { mov: false, sel: 0, base: chaveNeutra(), chaves: [chaveNeutra(), chaveNeutra(), chaveNeutra(), chaveNeutra()] },
  folha: { ...FOLHA_NEUTRA },
};
const ehObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const mesclar = (a, b) => { const o = { ...a }; for (const k in b) o[k] = ehObj(a[k]) && ehObj(b[k]) ? mesclar(a[k], b[k]) : b[k]; return o; };
const st = mesclar(structuredClone(PADRAO), LS.get('estado2', {}));
let salvarT; const salvar = () => { clearTimeout(salvarT); salvarT = setTimeout(() => LS.set('estado2', st), 300); };

let geo = null, cena = null, nomeLogo = 'logo', player = null;
const palco = new Palco($('#area'), $('#cena'), { aoMudar: () => desenhar() });
const tempo = () => ({ anim: st.anim, pausa: st.pausa, vaiVolta: st.vaiVolta });
const prog = (t) => (st.animar ? progresso(t, tempo()) : 1);
const dimsFormato = () => (st.fmt === 'livre' ? st.livre : [FORMATOS[st.fmt].w, FORMATOS[st.fmt].h]);
const dimsCena = () => { const [w, hh] = dimsFormato(), k = 800 / Math.min(w, hh); return [Math.round(w * k), Math.round(hh * k)]; };

// ---------------------------------------------------------------- câmera (4 chaves ao longo da animação)
function posChaves() { const m = MODOS[st.modo].marcas; return m && m.length === 4 ? m : [0.1, 0.4, 0.7, 0.95]; }
function camUsuario(p) {
  if (!st.cam.mov || !st.animar) return st.cam.base;
  const ps = posChaves(), ks = st.cam.chaves;
  if (p <= ps[0]) return ks[0]; if (p >= ps[3]) return ks[3];
  let i = 0; while (i < 2 && p > ps[i + 1]) i++;
  const e = suave((p - ps[i]) / (ps[i + 1] - ps[i])), a = ks[i], b = ks[i + 1];
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) };
}
function camera(p) {
  if (!cena) return null;
  const u = camUsuario(p), neutra = u.x === 0 && u.y === 0 && u.z === 1;
  if (neutra && (st.modo !== 'pentool' || !st.animar)) return null;
  const c = st.modo === 'pentool' && st.animar ? MODOS.pentool.prog(p, cena, st.op).cam : [cena.W / 2, cena.H / 2, 1];
  return [c[0] + u.x * cena.W, c[1] + u.y * cena.H, c[2] * u.z];
}
const alvoCam = () => (st.cam.mov && st.animar ? st.cam.chaves[st.cam.sel] : st.cam.base);
const cfg = () => ({ modo: st.animar ? st.modo : 'estatico', cores: st.cores, op: st.op, camera });

// ---------------------------------------------------------------- desenho
function desenhar(t = player ? player.t : 0) {
  const ctx = palco.ctx;
  if (!cena) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, palco.cv.width, palco.cv.height); return; }
  desenharQuadro(new TelaGfx(ctx, cena.W, cena.H, palco.k), prog(t), cena, cfg());
  aplicarFolha(palco.cv, st.folha, st.cores.fundo);
}
function remontar() {
  if (!geo) { cena = null; desenhar(); return; }
  const [W, H] = dimsCena();
  cena = montarCena(geo, W, H, { escala: st.escala, rotacao: st.rotacao, dx: st.dx, dy: st.dy, area: st.area, foco: st.foco, agrupar: st.agrupar });
  palco.definir(W, H);
  info.textContent = `${geo.pontos} pontos · ${cena.circles.length} círculos · ${cena.H_.length + cena.V_.length + cena.diags.length} guias`;
  atualizarTempo(); desenhar();
  clearTimeout(remontar.t); remontar.t = setTimeout(() => gradeVistas?.redesenhar(cena.W / cena.H), 120);
}
function atualizarTempo() {
  player.definirDuracao(duracaoTotal(tempo()));
  const T = tempo();
  if (st.cam.mov && st.animar) player.definirMarcas(posChaves().map((p, i) => ({ f: fracaoDe(p, T), tipo: 'chave', rot: `Câmera #${i + 1} · clique para editar`, aoClicar: (k) => selecionarChave(k) })), st.cam.sel);
  else player.definirMarcas(marcasDoModo(st.modo, cena).map((p) => ({ f: fracaoDe(p, T), tipo: 'linha' })));
  camRot.textContent = st.cam.mov && st.animar ? `chave #${st.cam.sel + 1}` : '';
  btMov.classList.toggle('on', st.cam.mov);
  zoomCam.definir(alvoCam().z);
}
function selecionarChave(k) {
  st.cam.sel = k; player.pausar(); player.ir(fracaoDe(posChaves()[k], tempo()) * player.duracao + 0.001);
  atualizarTempo(); salvar();
}

// ---------------------------------------------------------------- cabeçalho
const ajuda = () => aviso('Monte o grid parado e depois aperte Animar · arraste o quadro para enquadrar · rodinha = zoom · ⌘E exporta');
const copiarSvg = async () => {
  if (!cena) return;
  try { await navigator.clipboard.writeText(desenharQuadro(new SvgGfx(cena.W, cena.H), prog(player.t), cena, cfg())); aviso('SVG do quadro copiado.'); } catch { aviso('Não consegui copiar.'); }
};
const restaurar = () => {
  if (!window.confirm('Voltar todos os ajustes ao padrão? Seus logos enviados continuam salvos.')) return;
  LS.set('estado2', { logo: st.logo }); location.reload();
};
// Modelos: paletas (as prontas e as geradas com as cores da marca do hub) × jeitos de mostrar a construção
const ESTILOS_CONSTR = [
  ['Construção completa', {}],
  ['Só círculos', { horizontals: false, verticals: false, diagonals: false, hatch: false, labels: false }],
  ['Guias retas', { circles: false, hatch: false, destaques: false }],
  ['Contorno', { logoParado: 'contorno', hatch: false, camadas: { preenchimento: false } }],
  ['Sem logo', { logoParado: 'nenhum', labels: false }],
];
function abrirModelosCompasso() {
  if (!geo) return aviso('Escolha um logo primeiro.');
  const marca = gerarEstilos(CORES.lista()).slice(0, 4).map((c, i) => ['Marca ' + (i + 1), c, 'Cores da marca']);
  const pals = [...marca, ...Object.entries(PALETAS).map(([k, c]) => [c.nome, c, 'Paletas', k])];
  const [W, H] = dimsCena(), sc = montarCena(geo, W, H, { escala: st.escala, rotacao: st.rotacao, dx: st.dx, dy: st.dy, area: st.area, foco: st.foco, agrupar: st.agrupar });
  const itens = [];
  for (const [nomeE, opE] of ESTILOS_CONSTR) for (const [nomeP, cores, tipo, chave] of pals) {
    const op = mesclar(st.op, opE);
    itens.push({ nome: nomeE + ' · ' + nomeP, tipo: tipo === 'Cores da marca' ? tipo : nomeE, op, cores, chave,
      desenhar: (c) => { const k = c.width / W; desenharQuadro(new TelaGfx(c.getContext('2d'), W, H, k), 1, sc, { modo: 'estatico', cores: { ...cores, escuro: ehEscura(cores.fundo) }, op, camera: () => null }); } });
  }
  abrirModelos({ itens, proporcao: W / H, aoEscolher: (it) => {
    st.op = it.op; st.paleta = it.chave || 'livre'; st.cores = { ...it.cores, escuro: ehEscura(it.cores.fundo) };
    LS.set('estado2', st); location.reload();
  } });
}
$('#cab').append(
  botaoIcone('ajuda', 'Como usar', ajuda),
  botaoIcone('restaurar', 'Voltar tudo ao padrão', restaurar),
  pilula('Copiar SVG', { icone: 'copiar', titulo: 'Copia o quadro atual como SVG', aoClicar: copiarSvg }),
  pilula('Modelos', { icone: 'grade', titulo: 'Modelos prontos', aoClicar: abrirModelosCompasso }),
  botaoAnimar(st.animar, (v) => definirAnimar(v)),
  pilula('Exportar', { icone: 'baixar', prim: true, titulo: 'Imagem, vídeo, GIF ou SVG (⌘E)', aoClicar: () => exportar() }));

// ---------------------------------------------------------------- palco: formatos, câmera e linha do tempo
const FMT_RAPIDOS = [['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16'], ['16:9', '16:9']];
const fmtFlut = flutuanteEscolha('sd', FMT_RAPIDOS, st.fmt, (v) => { st.fmt = v; sincFmt(); remontar(); salvar(); });
const camTexto = h('span', { class: 'k-texto' });
const camFlut = flutuante('ie', [
  { texto: 'Câmera fixa', valor: 'fixa', aoClicar: () => definirMov(false) },
  { texto: 'Em movimento', valor: 'mov', titulo: '4 chaves de câmera ao longo da animação (losangos na linha do tempo)', aoClicar: () => definirMov(true) },
  'sep', camTexto,
  { icone: 'ajustar', titulo: 'Volta a câmera para o quadro inteiro', aoClicar: () => { Object.assign(alvoCam(), chaveNeutra()); atualizarTempo(); desenhar(); salvar(); } },
]);
$('#area').append(fmtFlut, camFlut);
function definirMov(sim) {
  st.cam.mov = sim;
  if (sim && st.cam.chaves.every((c) => c.x === 0 && c.y === 0 && c.z === 1)) st.cam.chaves = st.cam.chaves.map(() => ({ ...st.cam.base }));
  atualizarTempo(); desenhar(); salvar();
}
// os elementos que atualizarTempo() espera (mesmos nomes de antes)
const camRot = { set textContent(t) { camTexto.textContent = t; } };
const btMov = { classList: { toggle: (_c, on) => camFlut.querySelectorAll('button[data-v]').forEach((b) => b.classList.toggle('on', (b.dataset.v === 'mov') === !!on)) } };
const zoomCam = deslizar('Zoom da câmera', { min: 0.4, max: 6, passo: 0.01, valor: 1, formato: (v) => v.toFixed(2) + '×', aoMudar: (v) => { alvoCam().z = v; desenhar(); salvar(); } });
player = new Player($('#player'), { aoQuadro: (t) => desenhar(t) });

// formato personalizado (fica na aba Câmera)
const selFmt = h('select', { class: 'entrada', 'aria-label': 'Formato' }, ...Object.entries(FORMATOS).map(([k, f]) => h('option', { value: k }, f.nome)));
selFmt.value = st.fmt;
const inW = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Largura' }), inH = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Altura' });
function sincFmt() { const [w, hh] = dimsFormato(); inW.value = w; inH.value = hh; inW.disabled = inH.disabled = st.fmt !== 'livre'; selFmt.value = st.fmt; fmtFlut.definir(st.fmt); }
selFmt.addEventListener('change', () => { const ant = dimsFormato(); st.fmt = selFmt.value; if (st.fmt === 'livre') st.livre = ant; sincFmt(); remontar(); salvar(); });
for (const inp of [inW, inH]) inp.addEventListener('change', () => { st.livre = [clamp(+inW.value || 1080, 200, 4000), clamp(+inH.value || 1080, 200, 4000)]; sincFmt(); remontar(); salvar(); });
sincFmt();

// arrastar o quadro = mover a câmera; rodinha = zoom
const cv = palco.cv; cv.classList.add('arrasta');
cv.addEventListener('pointerdown', (e) => {
  if (!cena) return; cv.setPointerCapture(e.pointerId); player.pausar();
  let ult = [e.clientX, e.clientY];
  const mv = (ev) => {
    const a = alvoCam(), d = palco.escalaCss * a.z;
    a.x -= (ev.clientX - ult[0]) / d / cena.W; a.y -= (ev.clientY - ult[1]) / d / cena.H; ult = [ev.clientX, ev.clientY]; desenhar();
  };
  const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); salvar(); };
  cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up);
});
cv.addEventListener('wheel', (e) => { if (!cena) return; e.preventDefault(); const a = alvoCam(); a.z = clamp(a.z * Math.exp(-e.deltaY * 0.0015), 0.4, 6); zoomCam.definir(a.z); desenhar(); salvar(); }, { passive: false });

// ---------------------------------------------------------------- painel único
const P = painel($('#painel'), { chave: 'compasso', lado: $('#lado'), abas: [['ajustes', 'Ajustes'], ['camera', 'Câmera']] });
const muda = (fn) => (v) => { fn(v); desenhar(); salvar(); };
const remonta = (fn) => (v) => { fn(v); remontar(); salvar(); };
const pct = (v) => Math.round(v * 100) + '%';
const redesenha = () => { desenhar(); salvar(); };
const campo = (rot, ctl, dir) => h('div', { class: 'campo' }, h('label', {}, rot, dir ? h('output', {}, dir) : null), ctl);

// logo
const info = h('p', { class: 'k-nota' });
const miniAtual = h('div', { class: 'k-mini' }), nomeAtual = h('b'), tipoAtual = h('span');
const gradeLogos = h('div', { class: 'biblioteca' });
const bib = new Biblioteca({ el: gradeLogos, chave: 'compasso.logos', exemplos: EXEMPLOS, aoEscolher: (it, g) => {
  if (!g) { aviso('Este SVG não tem formas preenchidas.'); return; }
  geo = g; nomeLogo = (it.nome || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '-'); st.logo = it.id; salvar();
  miniAtual.replaceChildren(miniatura(g, { logo: '#f2f2f2' }, 96)); nomeAtual.textContent = it.nome || 'Logo'; tipoAtual.textContent = it.ex ? 'Exemplo' : 'Seus logos · aparece em todas as ferramentas';
  remontar(); player.ir(0); player.tocando = true; player.icone();
} });

// aplicações (os estilos de animação)
const APLIC = { padrao: 'Grid', linhas: 'Desenho', caneta: 'Caneta', medidas: 'Medidas', pentool: 'Foco nos pontos', limpo: 'Apresentação' };
const modos = h('div', { class: 'opcoes' }), notaModo = nota('');
const pintarModos = () => {
  modos.replaceChildren(...Object.keys(MODOS).filter((k) => !MODOS[k].oculto).map((k) => h('button', { type: 'button', class: 'opcao' + (k === st.modo ? ' on' : ''), onclick: () => escolherModo(k) }, APLIC[k] || MODOS[k].nome)));
  notaModo.textContent = MODOS[st.modo].nota;
};
const durS = deslizar('Duração', { min: 2, max: 30, passo: 0.1, valor: st.anim, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.anim = v; atualizarTempo(); salvar(); } });
function escolherModo(k) {
  st.modo = k; st.anim = MODOS[k].base; durS.definir(st.anim);
  const sug = MODOS[k].paleta || 'papel';
  if (PALETAS[st.paleta] && sug !== st.paleta) aplicarPaleta(sug);
  pintarModos(); remontar(); player.ir(0); player.tocando = true; player.icone(); salvar();
}

let grupoMov;
P.aba('ajustes').append(
  grupoMov = grupo({ titulo: 'Movimento', icone: 'movimento', chave: 'compasso.aplic',
    basico: [modos, notaModo, durS],
    fino: [
      deslizar('Pausa no início e no fim', { min: 0, max: 4, passo: 0.1, valor: st.pausa, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.pausa = v; atualizarTempo(); salvar(); } }),
      ligar('Vai e volta (desfaz no fim)', st.vaiVolta, (v) => { st.vaiVolta = v; atualizarTempo(); salvar(); }),
      deslizar('Atraso entre elementos', { min: 0, max: 2.5, valor: st.op.atraso, formato: (v) => v.toFixed(2) + '×', aoMudar: muda((v) => { st.op.atraso = v; }) }),
      deslizar('Zoom nos pontos em foco', { min: 1.5, max: 6, valor: st.op.zoomFoco, formato: (v) => v.toFixed(1) + '×', aoMudar: muda((v) => { st.op.zoomFoco = v; }) }),
      campo('Pontos em foco', escolha([3, 4, 5, 6, 7, 8].map((n) => [n, String(n)]), st.foco, (v) => { st.foco = +v; remontar(); salvar(); }), 'Foco nos pontos'),
    ] }),
  grupo({ titulo: 'Grid', icone: 'grade', chave: 'compasso.elementos',
    basico: [
      campo('Logo', escolha([['cheio', 'Cheio'], ['contorno', 'Contorno'], ['nenhum', 'Sem logo']], st.op.logoParado, muda((v) => { st.op.logoParado = v; }))),
      chipsLiga([['circles', 'círculos'], ['horizontals', 'horizontais'], ['verticals', 'verticais'], ['diagonals', 'diagonais'], ['dots', 'pontos'], ['labels', 'medidas']], st.op, redesenha),
      deslizar('Círculos', { min: 0, max: 1, valor: st.op.circA, formato: pct, aoMudar: muda((v) => { st.op.circA = v; }) }),
      deslizar('Espessura das linhas', { min: 0.3, max: 3, valor: st.op.gw, formato: (v) => v.toFixed(2), aoMudar: muda((v) => { st.op.gw = v; }) }),
    ],
    fino: [
      chipsLiga([['destaques', 'destaques'], ['tangents', 'tangentes'], ['grid', 'malha'], ['hatch', 'hachura'], ['anchorsAll', 'âncoras sempre']], st.op, redesenha),
      deslizar('Sombra dos círculos', { min: 0, max: 0.8, valor: st.op.shade, formato: pct, aoMudar: muda((v) => { st.op.shade = v; }) }),
      deslizar('Hachura', { min: 0, max: 0.25, valor: st.op.hatchA, formato: (v) => Math.round(v * 400) + '%', aoMudar: muda((v) => { st.op.hatchA = v; }) }),
      deslizar('Espessura do contorno', { min: 0.4, max: 4, valor: st.op.lw, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.lw = v; }) }),
      deslizar('Tamanho dos nós', { min: 2, max: 12, passo: 0.1, valor: st.op.no, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.no = v; }) }),
      campo('Formato dos pontos', escolha([['q', 'Quadrado'], ['c', 'Círculo'], ['x', 'Cruz'], ['l', 'Losango']], st.op.noRedondo === true ? 'c' : st.op.noRedondo || 'q', muda((v) => { st.op.noRedondo = v; }))),
      campo('Linhas', escolha([['solida', 'Sólida'], ['tracejada', 'Tracejada'], ['pontilhada', 'Pontilhada'], ['traco-ponto', 'Traço-ponto']], st.op.linhas, muda((v) => { st.op.linhas = v; }))),
      deslizar('Ângulo da hachura', { min: 0, max: 180, passo: 1, valor: st.op.hatchAng, formato: (v) => Math.round(v) + '°', aoMudar: muda((v) => { st.op.hatchAng = v; }) }),
      deslizar('Espaço da hachura', { min: 0.4, max: 3, valor: st.op.hatchEsp, formato: (v) => v.toFixed(1) + '×', aoMudar: muda((v) => { st.op.hatchEsp = v; }) }),
      campo('Círculos', escolha([['tracejado', 'Tracejado'], ['solido', 'Sólido']], st.op.circulos, muda((v) => { st.op.circulos = v; }))),
      ligar('Mostrar alças das curvas', st.op.handles, muda((v) => { st.op.handles = v; })),
      campo('Camadas', chipsLiga([['hachura', 'hachura'], ['guias', 'guias'], ['ancoras', 'âncoras'], ['alcas', 'alças'], ['contorno', 'contorno'], ['preenchimento', 'preenchimento']], st.op.camadas, redesenha)),
    ] }),
  // estruturas de construção: sistemas de grid clássicos por baixo do desenho
  (() => {
    const div = deslizar('Divisões', { min: 2, max: 24, passo: 1, valor: st.op.estDiv, formato: (v) => String(Math.round(v)), aoMudar: muda((v) => { st.op.estDiv = v; }) });
    const ang = deslizar('Ângulo isométrico', { min: 10, max: 80, passo: 1, valor: st.op.estAng, formato: (v) => Math.round(v) + '°', aoMudar: muda((v) => { st.op.estAng = v; }) });
    const tipos = h('div', { class: 'opcoes' });
    const pintar = () => { tipos.replaceChildren(...Object.entries(ESTRUTURAS).map(([k, nome]) => h('button', { type: 'button', class: 'opcao' + (k === st.op.estrutura ? ' on' : ''), onclick: () => { st.op.estrutura = k; pintar(); desenhar(); salvar(); } }, nome))); ang.hidden = st.op.estrutura !== 'isometrica'; };
    pintar();
    return grupo({ titulo: 'Estrutura', icone: 'grade', chave: 'compasso.estrutura',
      basico: [tipos, nota('Um sistema de grid por baixo do logo: módulos, eixos isométricos, raios, proporção áurea com espiral, terços ou linhas de base.'), div],
      fino: [ang,
        campo('Ocupa', escolha([['quadro', 'Quadro inteiro'], ['logo', 'Só o logo']], st.op.estArea, muda((v) => { st.op.estArea = v; }))),
        deslizar('Girar a estrutura', { min: -90, max: 90, passo: 1, valor: st.op.estGiro, formato: (v) => Math.round(v) + '°', aoMudar: muda((v) => { st.op.estGiro = v; }) }),
        deslizar('Força da estrutura', { min: 0.05, max: 1, valor: st.op.estA, formato: pct, aoMudar: muda((v) => { st.op.estA = v; }) })] });
  })(),
  grupo({ titulo: 'Medição', icone: 'ajustar', chave: 'compasso.medicao',
    basico: [
      chipsLiga([['cotas', 'cotas'], ['reguas', 'réguas'], ['cantos', 'cantos']], st.op, redesenha),
      deslizar('Área de proteção', { min: 0, max: 4, passo: 0.25, valor: st.op.protecao, formato: (v) => (v ? v.toFixed(2).replace(/\.?0+$/, '') + '×' : 'desligada'), aoMudar: muda((v) => { st.op.protecao = v; }) }),
      nota('A área de proteção é medida na unidade × do logo (o menor círculo). As cotas mostram largura e altura em × e em pixels; as réguas contam a partir do canto do logo.')] }),
  grupo({ titulo: 'Estilo aleatório', icone: 'cor', chave: 'compasso.sorteio',
    basico: [h('button', { type: 'button', class: 'btn bloco', onclick: () => sortearEstilo() }, 'Embaralhar estilo'),
      nota('Sorteia paleta, estrutura, guias, marcadores e linhas, sem mexer no logo, no formato e no tempo.')] }),
);
pintarModos();

// lado esquerdo: Logo · Cores · Formato (igual em todas as ferramentas)
P.lado.append(
  grupo({ titulo: 'Logo', icone: 'logo', chave: 'compasso.logo',
    basico: [h('div', { class: 'k-logo-atual' }, miniAtual, h('div', {}, nomeAtual, tipoAtual)), gradeLogos, bib.controles({ area: $('#area') })],
    fino: [
      info,
      deslizar('Tamanho do logo', { min: 0.25, max: 0.9, valor: st.escala, formato: pct, aoMudar: remonta((v) => { st.escala = v; }) }),
      deslizar('Rotação', { min: -180, max: 180, passo: 0.5, valor: st.rotacao, formato: (v) => v.toFixed(1) + '°', aoMudar: remonta((v) => { st.rotacao = v; }) }),
      deslizar('Esquerda · direita', { min: -0.35, max: 0.35, passo: 0.005, valor: st.dx, formato: pct, aoMudar: remonta((v) => { st.dx = v; }) }),
      deslizar('Cima · baixo', { min: -0.35, max: 0.35, passo: 0.005, valor: st.dy, formato: pct, aoMudar: remonta((v) => { st.dy = v; }) }),
      campo('Pontos do vetor', escolha([['originais', 'Originais'], ['estrategicos', 'Estratégicos']], st.op.pontos, muda((v) => { st.op.pontos = v; }))),
      campo('Construção', escolha([['quadro', 'Quadro inteiro'], ['logo', 'Ao redor do logo']], st.area, remonta((v) => { st.area = v; }))),
      deslizar('Agrupar círculos', { min: 0.4, max: 3, valor: st.agrupar, formato: (v) => v.toFixed(1) + 'u', aoMudar: remonta((v) => { st.agrupar = v; }) }),
    ] }),
);

// estilo aleatório: combinações que costumam funcionar juntas
function sortearEstilo() {
  const um = (l) => l[Math.floor(Math.random() * l.length)], sim = (p = 0.5) => Math.random() < p, o = st.op;
  const pal = um(Object.keys(paletas()));
  o.estrutura = um(['nenhuma', 'modular', 'isometrica', 'radial', 'aurea', 'tercos', 'base', 'modular', 'radial']);
  o.estDiv = um([4, 6, 8, 8, 12, 16]); o.estGiro = sim(0.2) ? um([-30, -15, 15, 30, 45]) : 0; o.estArea = sim(0.6) ? 'quadro' : 'logo'; o.estA = um([0.2, 0.3, 0.45]);
  Object.assign(o, { circles: sim(0.85), horizontals: sim(0.8), verticals: sim(0.8), diagonals: sim(0.5), tangents: sim(0.25), dots: sim(0.5), labels: sim(0.6), hatch: sim(0.5), destaques: sim(0.7) });
  o.linhas = um(['solida', 'tracejada', 'pontilhada', 'traco-ponto']); o.circulos = um(['solido', 'tracejado']);
  o.noRedondo = um(['q', 'c', 'x', 'l']); o.hatchAng = um([30, 45, 60, 90, 135]); o.hatchEsp = um([0.7, 1, 1.4]);
  o.protecao = sim(0.35) ? um([0.5, 1, 1.5]) : 0; o.cotas = sim(0.35); o.cantos = sim(0.3); o.reguas = sim(0.3);
  o.gw = um([0.6, 0.8, 1, 1.3]); o.circA = um([0.4, 0.6, 0.8]); o.shade = um([0, 0.1, 0.2, 0.35]);
  aplicarPaleta(pal); clearTimeout(salvarT); LS.set('estado2', st);
  location.reload(); // os controles do painel releem o estado
}

// estilo: cores e elementos do grid
const VAGAS = [['fundo', 'Fundo'], ['logo', 'Logo'], ['traco', 'Traço'], ['guias', 'Guias'], ['forte', 'Forte'], ['pontos', 'Pontos']];
const paletas = () => ({ ...PALETAS, ...st.gerados });
const caixaPaletas = h('div');
let editor = null;
const pintarPaletas = () => caixaPaletas.replaceChildren(gradePaletas(paletas(), st.paleta, (k) => { aplicarPaleta(k); salvar(); }));
function aplicarPaleta(k) {
  const p = paletas()[k]; if (!p) return;
  st.paleta = k; Object.assign(st.cores, p); st.cores.escuro = ehEscura(st.cores.fundo); editor?.atualizar(); pintarPaletas(); desenhar();
}
editor = editorCores({ vagas: VAGAS, cores: st.cores, marca: st.marca, aoMudar: () => { st.paleta = 'livre'; st.cores.escuro = ehEscura(st.cores.fundo); pintarPaletas(); desenhar(); salvar(); }, aoMarca: salvar });
const gerar = () => {
  const base = [...st.marca, ...(geo?.cores || [])];
  if (!base.length) { aviso('Adicione cores da marca primeiro (+ Marca).'); return; }
  st.gerados = Object.fromEntries(gerarEstilos(base).map((e, i) => ['g' + i, e]));
  pintarPaletas(); aplicarPaleta('g0'); salvar(); aviso(`${Object.keys(st.gerados).length} estilos gerados com as cores da marca.`);
};
P.lado.append(
  grupo({ titulo: 'Cores', icone: 'cor', chave: 'compasso.cores',
    basico: [caixaPaletas],
    fino: [editor,
      h('div', { class: 'par' },
        h('button', { class: 'btn peq', title: 'Coloca as cores do SVG nas cores da marca', onclick: () => { for (const c of geo?.cores || []) if (!st.marca.includes(c) && st.marca.length < 15) st.marca.push(c); editor.atualizar(); salvar(); } }, 'Cores do SVG'),
        h('button', { class: 'btn peq', title: 'Cria combinações de fundo, logo e linhas com as cores da marca', onclick: gerar }, 'Gerar estilos')),
      ligar('Pintar com as cores originais do SVG', st.op.originais, muda((v) => { st.op.originais = v; }))] })
);
pintarPaletas();

// câmera e formato
// câmera de folha (como no Antes e depois do Rafael): vistas prontas, ângulo, perspectiva, foco e desfoque
const camF = cameraFolha({ obter: () => st.folha, chave: 'compasso.folha', canvas: palco.cv,
  proporcao: (() => { const [w, hh] = dimsCena(); return w / hh; })(),
  zoom: { ler: () => alvoCam().z, definir: (z) => { Object.assign(alvoCam(), { x: 0, y: 0, z }); zoomCam.definir(z); atualizarTempo(); } },
  mudou: () => { desenhar(); salvar(); }, fundo: () => st.cores.fundo,
  miniatura: (c, z) => { if (!cena) return; desenharQuadro(new TelaGfx(c.getContext('2d'), cena.W, cena.H, c.width / cena.W), 1, cena, { ...cfg(), modo: 'estatico', camera: () => [cena.W / 2, cena.H / 2, z] }); } });
$('#area').append(camF.ferramenta);
const gradeVistas = { redesenhar: (prop) => camF.redesenhar(prop), pintarAtual: () => camF.sincronizar() };
P.lado.append(
  grupo({ titulo: 'Formato', icone: 'forma', chave: 'compasso.formato',
    basico: [selFmt, h('div', { class: 'par' }, inW, inH)] }),
);
P.aba('camera').append(
  ...camF.grupos,
  grupo({ titulo: 'Câmera', icone: 'camera', chave: 'compasso.camera',
    basico: [nota('Arraste o quadro para enquadrar e use a rodinha para aproximar. "Em movimento" cria 4 chaves na linha do tempo: clique num losango para editar cada uma.')] }),
);

// ---------------------------------------------------------------- parado primeiro, animar depois
function definirAnimar(v) {
  st.animar = v; salvar();
  $('#player').hidden = !v; grupoMov.hidden = !v;
  camFlut.querySelectorAll('button[data-v], .k-sep, .k-texto').forEach((e) => { e.hidden = !v; });
  if (v) { grupoMov.classList.remove('fechado'); player.ir(0); player.tocando = true; player.icone(); }
  else player.pausar();
  atualizarTempo(); desenhar();
}
definirAnimar(st.animar);

// ---------------------------------------------------------------- exportação
function exportar() {
  if (!cena) { aviso('Escolha um logo primeiro.'); return; }
  player.pausar();
  abrirExportacao({ nome: 'compasso-' + nomeLogo, W: cena.W, H: cena.H, duracao: player.duracao, t: player.t,
    desenhar: (g, t) => { desenharQuadro(g, prog(t), cena, cfg()); if (g.c) aplicarFolha(g.c.canvas, st.folha, st.cores.fundo); },
    svgQuadro: (t) => desenharQuadro(new SvgGfx(cena.W, cena.H), prog(t), cena, cfg()),
    svgLimpo: () => svgLimpo(cena, cfg()), parado: !st.animar });
}
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); exportar(); } });
window.addEventListener('hub-tema', () => bib.desenhar());

// ---------------------------------------------------------------- início
await bib.carregar();
bib.escolher(bib.inicial(st.logo));
window.compasso = { st, get cena() { return cena; }, player, desenhar };
