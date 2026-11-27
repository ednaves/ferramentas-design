// Malha — grid do logo em movimento, do jeito rápido: escolhe o logo, o estilo e exporta (imagem, vídeo, GIF ou SVG).
import { $, h, aviso } from '../comum/estudio.js';
import { montarCena, desenharQuadro, TelaGfx, SvgGfx, MODOS, PALETAS, OPCOES_PADRAO, marcasDoModo, svgLimpo, ehEscura } from '../comum/motor.js';
import { Palco, Player, progresso, duracaoTotal, fracaoDe } from '../comum/palco.js';
import { abrirExportacao } from '../comum/exportar.js';
import { guardado, secao, deslizar, escolha, chipsLiga, Biblioteca, gradePaletas } from '../comum/painel.js';

const LS = guardado('malha.');
const EXEMPLOS = [
  { id: 'ex-registro', nome: 'Registro', arquivo: '../comum/amostras/registro.svg' },
  { id: 'ex-051', nome: '051', arquivo: '../comum/amostras/051-aneis.svg' },
  { id: 'ex-mono', nome: 'Monograma', arquivo: '../comum/amostras/monograma.svg' },
  { id: 'ex-folha', nome: 'Folha', arquivo: '../comum/amostras/folha.svg' },
];
const FORMATOS = { '4:5': [800, 1000], '1:1': [800, 800], '16:9': [1422, 800], '9:16': [800, 1422] };
const NOMES_FMT = { '4:5': 'retrato', '1:1': 'quadrado', '16:9': 'paisagem', '9:16': 'story' };
const CORES_FORMA = [['Paleta', null], ['Preto', '#111111'], ['Laranja', '#ff5b2e'], ['Verde', '#1f8a4c'], ['Grafite', '#4a4a48'], ['Vinho', '#7a1f2b'], ['Azul', '#2f5bff']];
const PADRAO = {
  logo: 'ex-registro', modo: 'padrao', vel: 1, fmt: '4:5', paleta: 'papel', forma: null,
  op: { ...structuredClone(OPCOES_PADRAO), tangents: false, lw: 1.2, gw: 1, zoomFoco: 3 },
};
const ehObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const mesclar = (a, b) => { const o = { ...a }; for (const k in b) o[k] = ehObj(a[k]) && ehObj(b[k]) ? mesclar(a[k], b[k]) : b[k]; return o; };
const st = mesclar(structuredClone(PADRAO), LS.get('estado', {}));
let salvarT; const salvar = () => { clearTimeout(salvarT); salvarT = setTimeout(() => LS.set('estado', st), 300); };

let geo = null, cena = null, nomeLogo = 'logo', player = null;
const palco = new Palco($('#area'), $('#cena'), { aoMudar: () => desenhar() });
const tempo = () => ({ anim: MODOS[st.modo].base / st.vel, pausa: 0.8, vaiVolta: false });
const prog = (t) => progresso(t, tempo());
const cores = () => { const c = { ...PALETAS[st.paleta] }; if (st.forma) c.logo = st.forma; c.escuro = ehEscura(c.fundo); return c; };
const cfg = () => ({ modo: st.modo, cores: cores(), op: st.op, camera: null });

function desenhar(t = player ? player.t : 0) {
  if (!cena) return;
  desenharQuadro(new TelaGfx(palco.ctx, cena.W, cena.H, palco.k), prog(t), cena, cfg());
}
function remontar() {
  if (!geo) return;
  const [W, H] = FORMATOS[st.fmt];
  cena = montarCena(geo, W, H, { escala: 0.56, foco: 4 });
  palco.definir(W, H);
  info.textContent = `${geo.pontos} pontos · ${cena.circles.length} círculos · ${cena.H_.length + cena.V_.length} alinhamentos`;
  player.definirDuracao(duracaoTotal(tempo()));
  player.definirMarcas(marcasDoModo(st.modo, cena).map((p) => ({ f: fracaoDe(p, tempo()), tipo: 'linha' })));
  desenhar();
}

player = new Player($('#player'), { aoQuadro: (t) => desenhar(t) });
const dica = h('span', { class: 'dica' });
const pintarFmt = () => { dica.textContent = `${NOMES_FMT[st.fmt]} · ${FORMATOS[st.fmt].join(' × ')}`; };
$('#barra').append(h('span', { class: 'dica' }, 'Resolução'), escolha(Object.keys(FORMATOS).map((k) => [k, k]), st.fmt, (v) => { st.fmt = v; pintarFmt(); remontar(); salvar(); }), dica, h('span', { class: 'esp' }),
  h('span', { class: 'dica' }, 'Solte um SVG aqui para adicionar'));
pintarFmt();

// ---------------------------------------------------------------- painéis
const info = h('p', { class: 'nota' });
const gradeLogos = h('div', { class: 'biblioteca' });
const bib = new Biblioteca({ el: gradeLogos, chave: 'malha.logos', exemplos: EXEMPLOS, aoEscolher: (it, g) => {
  if (!g) { aviso('Este SVG não tem formas preenchidas.'); return; }
  geo = g; nomeLogo = (it.nome || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '-'); st.logo = it.id; salvar(); remontar(); player.ir(0); player.tocando = true; player.icone();
} });
const notaModo = h('p', { class: 'nota' });
const caixaPaletas = h('div');
const pintarPaletas = () => caixaPaletas.replaceChildren(gradePaletas(PALETAS, st.paleta, (k) => { st.paleta = k; desenhar(); salvar(); }));
const modos = escolha(Object.entries(MODOS).map(([k, m]) => [k, m.nome]), st.modo, (k) => {
  st.modo = k; notaModo.textContent = MODOS[k].nota;
  if (MODOS[k].paleta || st.paleta !== 'papel') { st.paleta = MODOS[k].paleta || 'papel'; pintarPaletas(); }
  remontar(); player.ir(0); player.tocando = true; player.icone(); salvar();
});
notaModo.textContent = MODOS[st.modo].nota;
const formas = h('div', { class: 'amostras' });
const pintarFormas = () => formas.replaceChildren(...CORES_FORMA.map(([n, c]) => h('button', { type: 'button', class: 'amostra' + (c === st.forma ? ' on' : ''), title: n,
  style: c ? { background: c, boxShadow: c === st.forma ? '0 0 0 2px var(--acento)' : '' } : { background: 'linear-gradient(135deg,#fff 50%,#111 50%)', boxShadow: !st.forma ? '0 0 0 2px var(--acento)' : '' },
  onclick: () => { st.forma = c; pintarFormas(); desenhar(); salvar(); } })));
pintarFormas();
const muda = (fn) => (v) => { fn(v); desenhar(); salvar(); };
$('#esq').append(
  secao('Biblioteca', 'texto em contorno', gradeLogos, bib.controles({ area: $('#area') }), info),
  secao('Animação', null, modos, notaModo,
    deslizar('Velocidade', { min: 0.4, max: 2.5, passo: 0.05, valor: st.vel, formato: (v) => v.toFixed(2) + '×', aoMudar: (v) => { st.vel = v; remontar(); salvar(); } })),
);
$('#dir').append(
  secao('Estilo', null, caixaPaletas, h('div', { class: 'campo' }, h('label', {}, 'Cor da forma'), formas)),
  secao('Grid', null,
    chipsLiga([['circles', 'círculos'], ['destaques', 'fortes'], ['horizontals', 'horizont.'], ['verticals', 'verticais'], ['diagonals', 'diagonais'], ['tangents', 'tangentes'], ['grid', 'grid'], ['dots', 'pontos'], ['hatch', 'hachura'], ['labels', 'rótulos'], ['anchorsAll', 'âncoras sempre']], st.op, () => { desenhar(); salvar(); }),
    deslizar('Círculos', { min: 0, max: 1, valor: st.op.circA, formato: (v) => Math.round(v * 100) + '%', aoMudar: muda((v) => { st.op.circA = v; }) }),
    deslizar('Sombra', { min: 0, max: 0.8, valor: st.op.shade, formato: (v) => Math.round(v * 100) + '%', aoMudar: muda((v) => { st.op.shade = v; }) }),
    h('details', { class: 'mais' }, h('summary', {}, 'Mais'), h('div', {},
      deslizar('Espessura das linhas', { min: 0.4, max: 3, valor: st.op.gw, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.gw = v; st.op.lw = v * 1.2; }) }),
      deslizar('Tamanho das âncoras', { min: 2, max: 12, passo: 0.1, valor: st.op.no, formato: (v) => v.toFixed(1), aoMudar: muda((v) => { st.op.no = v; }) })))),
);
pintarPaletas();

function exportar() {
  if (!cena) { aviso('Escolha um logo primeiro.'); return; }
  player.pausar();
  abrirExportacao({ nome: 'malha-' + nomeLogo, W: cena.W, H: cena.H, duracao: player.duracao, t: player.t,
    desenhar: (g, t) => desenharQuadro(g, prog(t), cena, cfg()),
    svgQuadro: (t) => desenharQuadro(new SvgGfx(cena.W, cena.H), prog(t), cena, cfg()),
    svgLimpo: () => svgLimpo(cena, cfg()) });
}
$('#btnExportar').addEventListener('click', exportar);
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); exportar(); } });
window.addEventListener('hub-tema', () => bib.desenhar());

await bib.carregar();
bib.escolher(bib.item(st.logo) ? st.logo : EXEMPLOS[0].id);
window.malha = { st, get cena() { return cena; }, player };
