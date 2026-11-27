// Compasso — a construção do logo em movimento: grid, círculos, guias, âncoras, alças, medidas e câmera com chaves.
import { $, h, FORMATOS, aviso } from '../comum/estudio.js';
import { montarCena, desenharQuadro, TelaGfx, SvgGfx, MODOS, PALETAS, OPCOES_PADRAO, marcasDoModo, gerarEstilos, svgLimpo, ehEscura, lerp, suave, clamp } from '../comum/motor.js';
import { Palco, Player, progresso, duracaoTotal, fracaoDe } from '../comum/palco.js';
import { abrirExportacao } from '../comum/exportar.js';
import { guardado, secao, deslizar, escolha, chipsLiga, ligar, Biblioteca, gradePaletas, editorCores } from '../comum/painel.js';

const LS = guardado('compasso.');
const EXEMPLOS = [
  { id: 'ex-registro', nome: 'Registro', arquivo: '../comum/amostras/registro.svg' },
  { id: 'ex-051', nome: '051', arquivo: '../comum/amostras/051-aneis.svg' },
  { id: 'ex-mono', nome: 'Monograma', arquivo: '../comum/amostras/monograma.svg' },
  { id: 'ex-folha', nome: 'Folha', arquivo: '../comum/amostras/folha.svg' },
];
const chaveNeutra = () => ({ x: 0, y: 0, z: 1 });
const PADRAO = {
  logo: 'ex-registro', modo: 'padrao', anim: MODOS.padrao.base, pausa: 1.5, vaiVolta: false,
  fmt: '4:5', livre: [1080, 1350], paleta: 'papel', cores: { ...PALETAS.papel }, marca: [], gerados: {},
  op: { ...structuredClone(OPCOES_PADRAO), zoomFoco: 3 }, escala: 0.62, rotacao: 0, dx: 0, dy: 0, area: 'quadro', foco: 4, agrupar: 1,
  cam: { mov: false, sel: 0, base: chaveNeutra(), chaves: [chaveNeutra(), chaveNeutra(), chaveNeutra(), chaveNeutra()] },
};
const ehObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const mesclar = (a, b) => { const o = { ...a }; for (const k in b) o[k] = ehObj(a[k]) && ehObj(b[k]) ? mesclar(a[k], b[k]) : b[k]; return o; };
const st = mesclar(structuredClone(PADRAO), LS.get('estado2', {}));
let salvarT; const salvar = () => { clearTimeout(salvarT); salvarT = setTimeout(() => LS.set('estado2', st), 300); };

let geo = null, cena = null, nomeLogo = 'logo', player = null;
const palco = new Palco($('#area'), $('#cena'), { aoMudar: () => desenhar() });
const tempo = () => ({ anim: st.anim, pausa: st.pausa, vaiVolta: st.vaiVolta });
const prog = (t) => progresso(t, tempo());
const dimsFormato = () => (st.fmt === 'livre' ? st.livre : [FORMATOS[st.fmt].w, FORMATOS[st.fmt].h]);
const dimsCena = () => { const [w, hh] = dimsFormato(), k = 800 / Math.min(w, hh); return [Math.round(w * k), Math.round(hh * k)]; };

// ---------------------------------------------------------------- câmera (4 chaves ao longo da animação)
function posChaves() { const m = MODOS[st.modo].marcas; return m && m.length === 4 ? m : [0.1, 0.4, 0.7, 0.95]; }
function camUsuario(p) {
  if (!st.cam.mov) return st.cam.base;
  const ps = posChaves(), ks = st.cam.chaves;
  if (p <= ps[0]) return ks[0]; if (p >= ps[3]) return ks[3];
  let i = 0; while (i < 2 && p > ps[i + 1]) i++;
  const e = suave((p - ps[i]) / (ps[i + 1] - ps[i])), a = ks[i], b = ks[i + 1];
  return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) };
}
function camera(p) {
  if (!cena) return null;
  const u = camUsuario(p), neutra = u.x === 0 && u.y === 0 && u.z === 1;
  if (neutra && st.modo !== 'pentool') return null;
  const c = st.modo === 'pentool' ? MODOS.pentool.prog(p, cena, st.op).cam : [cena.W / 2, cena.H / 2, 1];
  return [c[0] + u.x * cena.W, c[1] + u.y * cena.H, c[2] * u.z];
}
const alvoCam = () => (st.cam.mov ? st.cam.chaves[st.cam.sel] : st.cam.base);
const cfg = () => ({ modo: st.modo, cores: st.cores, op: st.op, camera });

// ---------------------------------------------------------------- desenho
function desenhar(t = player ? player.t : 0) {
  const ctx = palco.ctx;
  if (!cena) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, palco.cv.width, palco.cv.height); return; }
  desenharQuadro(new TelaGfx(ctx, cena.W, cena.H, palco.k), prog(t), cena, cfg());
}
function remontar() {
  if (!geo) { cena = null; desenhar(); return; }
  const [W, H] = dimsCena();
  cena = montarCena(geo, W, H, { escala: st.escala, rotacao: st.rotacao, dx: st.dx, dy: st.dy, area: st.area, foco: st.foco, agrupar: st.agrupar });
  palco.definir(W, H);
  info.textContent = `${geo.pontos} pontos · ${cena.circles.length} círculos · ${cena.H_.length + cena.V_.length + cena.diags.length} guias`;
  atualizarTempo(); desenhar();
}
function atualizarTempo() {
  player.definirDuracao(duracaoTotal(tempo()));
  const T = tempo();
  if (st.cam.mov) player.definirMarcas(posChaves().map((p, i) => ({ f: fracaoDe(p, T), tipo: 'chave', rot: `Câmera #${i + 1} · clique para editar`, aoClicar: (k) => selecionarChave(k) })), st.cam.sel);
  else player.definirMarcas(marcasDoModo(st.modo, cena).map((p) => ({ f: fracaoDe(p, T), tipo: 'linha' })));
  camRot.textContent = st.cam.mov ? `câmera #${st.cam.sel + 1}` : 'câmera';
  btMov.classList.toggle('on', st.cam.mov);
  zoomCam.definir(alvoCam().z);
}
function selecionarChave(k) {
  st.cam.sel = k; player.pausar(); player.ir(fracaoDe(posChaves()[k], tempo()) * player.duracao + 0.001);
  atualizarTempo(); salvar();
}

// ---------------------------------------------------------------- player e barra do palco
const camRot = h('span', { class: 'chip on' }, 'câmera');
const btMov = h('button', { type: 'button', class: 'chip', title: 'Liga 4 chaves de câmera ao longo da animação (losangos na linha do tempo)', onclick: () => {
  st.cam.mov = !st.cam.mov;
  if (st.cam.mov && st.cam.chaves.every((c) => c.x === 0 && c.y === 0 && c.z === 1)) st.cam.chaves = st.cam.chaves.map(() => ({ ...st.cam.base }));
  atualizarTempo(); desenhar(); salvar();
} }, h('i'), 'Movimento de câmera');
const zoomCam = deslizar('zoom', { min: 0.4, max: 6, passo: 0.01, valor: 1, formato: (v) => v.toFixed(2) + '×', aoMudar: (v) => { alvoCam().z = v; desenhar(); salvar(); } });
zoomCam.classList.add('zoom-cam');
const extra = h('div', { class: 'player-extra' }, camRot, btMov, h('span', { class: 'esp' }), zoomCam,
  h('button', { class: 'btn peq', title: 'Volta a câmera para o quadro inteiro', onclick: () => { Object.assign(alvoCam(), chaveNeutra()); atualizarTempo(); desenhar(); salvar(); } }, 'resetar'));
player = new Player($('#player'), { aoQuadro: (t) => desenhar(t), extra });

const selFmt = h('select', { class: 'entrada', 'aria-label': 'Formato' }, ...Object.entries(FORMATOS).map(([k, f]) => h('option', { value: k }, f.nome)));
selFmt.value = st.fmt;
const inW = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Largura' }), inH = h('input', { class: 'entrada', type: 'number', min: 200, max: 4000, 'aria-label': 'Altura' });
const sincFmt = () => { const [w, hh] = dimsFormato(); inW.value = w; inH.value = hh; inW.disabled = inH.disabled = st.fmt !== 'livre'; };
selFmt.addEventListener('change', () => { const ant = dimsFormato(); st.fmt = selFmt.value; if (st.fmt === 'livre') st.livre = ant; sincFmt(); remontar(); salvar(); });
for (const inp of [inW, inH]) inp.addEventListener('change', () => { st.livre = [clamp(+inW.value || 1080, 200, 4000), clamp(+inH.value || 1080, 200, 4000)]; sincFmt(); remontar(); salvar(); });
sincFmt();
$('#barra').append(h('span', { class: 'dica' }, 'Formato'), selFmt, h('div', { class: 'dims' }, inW, h('span', { class: 'dica' }, '×'), inH),
  h('span', { class: 'esp' }), h('span', { class: 'dica' }, 'Arraste o quadro · rodinha = zoom'),
  h('button', { class: 'btn peq', onclick: async () => {
    if (!cena) return;
    try { await navigator.clipboard.writeText(desenharQuadro(new SvgGfx(cena.W, cena.H), prog(player.t), cena, cfg())); aviso('SVG do quadro copiado.'); } catch { aviso('Não consegui copiar.'); }
  } }, 'Copiar SVG'));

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

// ---------------------------------------------------------------- painel esquerdo
const info = h('p', { class: 'nota' });
const gradeLogos = h('div', { class: 'biblioteca' });
const bib = new Biblioteca({ el: gradeLogos, chave: 'compasso.logos', exemplos: EXEMPLOS, aoEscolher: (it, g) => {
  if (!g) { aviso('Este SVG não tem formas preenchidas.'); return; }
  geo = g; nomeLogo = (it.nome || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '-'); st.logo = it.id; salvar();
  remontar(); player.ir(0); player.tocando = true; player.icone();
} });
const modos = h('div', { class: 'grade2' }), notaModo = h('p', { class: 'nota' });
const pintarModos = () => {
  modos.replaceChildren(...Object.entries(MODOS).map(([k, m]) => h('button', { type: 'button', class: 'opcao' + (k === st.modo ? ' on' : ''), onclick: () => escolherModo(k) }, m.nome)));
  notaModo.textContent = MODOS[st.modo].nota;
};
const durS = deslizar('Duração', { min: 2, max: 30, passo: 0.1, valor: st.anim, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.anim = v; atualizarTempo(); salvar(); } });
function escolherModo(k) {
  st.modo = k; st.anim = MODOS[k].base; durS.definir(st.anim);
  const sug = MODOS[k].paleta || 'papel';
  if (PALETAS[st.paleta] && sug !== st.paleta) aplicarPaleta(sug);
  pintarModos(); remontar(); player.ir(0); player.tocando = true; player.icone(); salvar();
}
$('#esq').append(
  secao('Logotipo', 'texto em contorno', gradeLogos, bib.controles({ area: $('#area') }), info,
    h('div', { class: 'campo' }, h('label', {}, 'Pontos do vetor'), escolha([['originais', 'Originais'], ['estrategicos', 'Estratégicos']], st.op.pontos, (v) => { st.op.pontos = v; desenhar(); salvar(); })),
    h('div', { class: 'campo' }, h('label', {}, 'Pontos em foco', h('output', {}, 'Ferram. Caneta')), escolha([3, 4, 5, 6, 7, 8].map((n) => [n, String(n)]), st.foco, (v) => { st.foco = +v; remontar(); salvar(); }))),
  secao('Estilo de animação', null, modos, notaModo, durS,
    deslizar('Pausa no início e no fim', { min: 0, max: 4, passo: 0.1, valor: st.pausa, formato: (v) => v.toFixed(1) + ' s', aoMudar: (v) => { st.pausa = v; atualizarTempo(); salvar(); } }),
    ligar('Vai e volta (desfaz no fim)', st.vaiVolta, (v) => { st.vaiVolta = v; atualizarTempo(); salvar(); })),
);
pintarModos();

// ---------------------------------------------------------------- painel direito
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
const LIGAS = [['circles', 'círculos'], ['destaques', 'destaques'], ['horizontals', 'horizontais'], ['verticals', 'verticais'], ['diagonals', 'diagonais'], ['tangents', 'tangentes'], ['grid', 'malha'], ['hatch', 'hachura'], ['dots', 'pontos do fundo'], ['labels', 'medidas'], ['anchorsAll', 'âncoras sempre']];
const CAMADAS = [['hachura', 'hachura'], ['guias', 'guias'], ['ancoras', 'âncoras'], ['alcas', 'alças'], ['contorno', 'contorno'], ['preenchimento', 'preenchimento']];
const muda = (fn) => (v) => { fn(v); desenhar(); salvar(); };
const remonta = (fn) => (v) => { fn(v); remontar(); salvar(); };
const pct = (v) => Math.round(v * 100) + '%';
$('#dir').append(
  secao('Cores', null, caixaPaletas, editor,
    h('div', { class: 'par' },
      h('button', { class: 'btn peq', title: 'Coloca as cores do SVG nas cores da marca', onclick: () => { for (const c of geo?.cores || []) if (!st.marca.includes(c) && st.marca.length < 15) st.marca.push(c); editor.atualizar(); salvar(); } }, 'Cores do SVG'),
      h('button', { class: 'btn peq', title: 'Cria combinações de fundo, logo e linhas com as cores da marca', onclick: gerar }, 'Gerar estilos')),
    ligar('Pintar com as cores originais do SVG', st.op.originais, muda((v) => { st.op.originais = v; }))),
  secao('Grades, linhas e pontos', null, chipsLiga(LIGAS, st.op, () => { desenhar(); salvar(); }),
    deslizar('Escala do logo', { min: 0.25, max: 0.9, valor: st.escala, formato: pct, aoMudar: remonta((v) => { st.escala = v; }) }),
    deslizar('Círculos', { min: 0, max: 1, valor: st.op.circA, formato: pct, aoMudar: muda((v) => { st.op.circA = v; }) }),
    deslizar('Sombra dos círculos', { min: 0, max: 0.8, valor: st.op.shade, formato: pct, aoMudar: muda((v) => { st.op.shade = v; }) }),
    deslizar('Hachura', { min: 0, max: 0.25, valor: st.op.hatchA, formato: (v) => Math.round(v * 400) + '%', aoMudar: muda((v) => { st.op.hatchA = v; }) }),
    deslizar('Espessura do contorno', { min: 0.4, max: 4, valor: st.op.lw, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.lw = v; }) }),
    deslizar('Espessura da grade', { min: 0.3, max: 3, valor: st.op.gw, formato: (v) => v.toFixed(2), aoMudar: muda((v) => { st.op.gw = v; }) }),
    deslizar('Tamanho dos nós', { min: 2, max: 12, passo: 0.1, valor: st.op.no, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.no = v; }) }),
    h('div', { class: 'campo' }, h('label', {}, 'Formato dos pontos'), escolha([['q', 'Quadrado'], ['c', 'Circular']], st.op.noRedondo ? 'c' : 'q', muda((v) => { st.op.noRedondo = v === 'c'; }))),
    h('div', { class: 'campo' }, h('label', {}, 'Linhas'), escolha([['traco-ponto', 'Traço-ponto'], ['tracejada', 'Tracejada'], ['solida', 'Sólida']], st.op.linhas, muda((v) => { st.op.linhas = v; }))),
    h('div', { class: 'campo' }, h('label', {}, 'Círculos'), escolha([['tracejado', 'Tracejado'], ['solido', 'Sólido']], st.op.circulos, muda((v) => { st.op.circulos = v; }))),
    ligar('Mostrar alças das curvas', st.op.handles, muda((v) => { st.op.handles = v; })),
    h('details', { class: 'mais' }, h('summary', {}, 'Mais opções'), h('div', {},
      h('div', { class: 'campo' }, h('label', {}, 'Camadas'), chipsLiga(CAMADAS, st.op.camadas, () => { desenhar(); salvar(); })),
      deslizar('Atraso entre elementos', { min: 0, max: 2.5, valor: st.op.atraso, formato: (v) => v.toFixed(2) + '×', aoMudar: muda((v) => { st.op.atraso = v; }) }),
      deslizar('Rotação', { min: -180, max: 180, passo: 0.5, valor: st.rotacao, formato: (v) => v.toFixed(1) + '°', aoMudar: remonta((v) => { st.rotacao = v; }) }),
      deslizar('Esquerda · direita', { min: -0.35, max: 0.35, passo: 0.005, valor: st.dx, formato: pct, aoMudar: remonta((v) => { st.dx = v; }) }),
      deslizar('Cima · baixo', { min: -0.35, max: 0.35, passo: 0.005, valor: st.dy, formato: pct, aoMudar: remonta((v) => { st.dy = v; }) }),
      h('div', { class: 'campo' }, h('label', {}, 'Construção'), escolha([['quadro', 'Quadro inteiro'], ['logo', 'Ao redor do logo']], st.area, remonta((v) => { st.area = v; }))),
      deslizar('Agrupar círculos', { min: 0.4, max: 3, valor: st.agrupar, formato: (v) => v.toFixed(1) + 'u', aoMudar: remonta((v) => { st.agrupar = v; }) }),
      deslizar('Zoom nos pontos em foco', { min: 1.5, max: 6, valor: st.op.zoomFoco, formato: (v) => v.toFixed(1) + '×', aoMudar: muda((v) => { st.op.zoomFoco = v; }) }),
      h('button', { class: 'btn peq bloco', onclick: () => {
        if (!window.confirm('Voltar todas as opções do Compasso ao padrão? Seus logos enviados continuam salvos.')) return;
        LS.set('estado2', { logo: st.logo }); location.reload();
      } }, 'Voltar tudo ao padrão')))),
);
pintarPaletas();

// ---------------------------------------------------------------- exportação
function exportar() {
  if (!cena) { aviso('Escolha um logo primeiro.'); return; }
  player.pausar();
  abrirExportacao({ nome: 'compasso-' + nomeLogo, W: cena.W, H: cena.H, duracao: player.duracao, t: player.t,
    desenhar: (g, t) => desenharQuadro(g, prog(t), cena, cfg()),
    svgQuadro: (t) => desenharQuadro(new SvgGfx(cena.W, cena.H), prog(t), cena, cfg()),
    svgLimpo: () => svgLimpo(cena, cfg()) });
}
$('#btnExportar').addEventListener('click', exportar);
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); exportar(); } });
window.addEventListener('hub-tema', () => bib.desenhar());

// ---------------------------------------------------------------- início
await bib.carregar();
bib.escolher(bib.item(st.logo) ? st.logo : EXEMPLOS[0].id);
window.compasso = { st, get cena() { return cena; }, player, desenhar };
