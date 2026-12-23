// Ícones (2026-12-22): o logo define o traço, uma lista só de famílias, e o conjunto inteiro muda na tela ao escolher.
import { h, $, baixar, aviso, deslizante, segmentado, clamp01, preencherRange } from '../comum/estudio.js';
import { painel, grupo, botaoIcone, pilula, flutuanteEscolha, flutuante, nota, svg as icoKit } from '../comum/kit.js';
import { LOGOS } from '../comum/logos.js';
import { CORES } from '../comum/cores.js';
import { zipar, video, gif, sequencia } from '../comum/exportar.js';
import { lerD, dDoElemento } from '../comum/svg.js';
import { ICONES } from './dados.js?v=5';
import { PADRAO, familias, GRUPOS, CAIXAS, RAIO_CAIXA, caixaD, lerLogo } from './motor.js?v=14';
import * as D from './desenho.js?v=10';
import { FILMES, FILME, CURVAS, ORDENS, FUNDOS, PROP, ajustesDe, total, cena, cenaBorrada, marcas, svgAnimado } from './filmes.js?v=11';

const CHAVE = 'icones.estado', MAPA = new Map(ICONES.map((i) => [i[0], i]));
const PACOTES = {
  Site: 'Casa Pessoa Telefone E-mail Endereço Horário Agenda Buscar Menu Estrela Escudo Baixar',
  Loja: 'Carrinho Sacola Loja Etiqueta Desconto Entrega Caixa Troca Cartão Presente Estrela Conversa',
  Restaurante: 'Talheres Panela Café Vinho Cerveja Pizza Hambúrguer Bolo Peixe Verdura Entrega Endereço',
  Clínica: 'Estetoscópio Batimento Remédio Hospital Laboratório Olho Gota Coração Agenda Pessoa Horário Escudo',
  Obra: 'Capacete Ferramentas Régua Tinta Tijolo Plantas Chave Porta Lâmpada Tomada Prédio Escudo',
  Advocacia: 'Balança Martelo Tribunal Documento Assinar Acordo Escudo Cadeado Maleta Prédio Agenda Telefone',
  Escola: 'Livro Formatura Lápis Caderno Ideia Laboratório Música Bola Equipe Agenda Mundo Prêmio',
  Finanças: 'Moeda Cédula Cartão Cofrinho Banco Calculadora Crescimento Indicadores Nota~fiscal Objetivo Escudo Acordo',
  Pet: 'Pata Cachorro Gato Pássaro Peixe Coração Estetoscópio Tesoura Casa Agenda Entrega Telefone',
  Redes: 'Instagram WhatsApp Facebook YouTube LinkedIn TikTok X Pinterest Telegram Spotify Behance Google',
  Viagem: 'Avião Mala Bússola Barco Carro Cama Guarda-sol Montanha Câmera Endereço Mundo Ingresso',
};
const doPacote = (k) => PACOTES[k].split(' ').map((n) => n.replace('~', ' ')).filter((n) => MAPA.has(n)).map((n) => ({ n, f: 0 }));
const inicial = () => ({ logo: null, base: { ...PADRAO }, leitura: null, doLogo: [], fam: 'fiel', aj: {}, conj: doPacote('Site'), meus: [], cor: '#111110', fundo: '#ffffff', cor2: '#c9c9c4', nomes: true, mov: { id: 'desenhar', prop: '16:9', quem: 'todos', aj: {} } });
let st = inicial(); try { st = { ...st, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch {}
let vista = 'conjunto', aberto = 0, espia = null, tipo = 'Todos', gfam = null;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- histórico
let passado = [], futuro = [], ultimo = JSON.stringify(st), relogio = 0;
function guardar() { clearTimeout(relogio); relogio = setTimeout(() => { const j = JSON.stringify(st); if (j === ultimo) return; passado.push(ultimo); if (passado.length > 60) passado.shift(); futuro = []; ultimo = j; try { localStorage.setItem(CHAVE, j); } catch {} pintarHist(); }, 250); }
function voltar(de, para) { if (!de.length) return; para.push(ultimo); ultimo = de.pop(); st = JSON.parse(ultimo); try { localStorage.setItem(CHAVE, ultimo); } catch {} montarPainel(); pintar(); pintarHist(); }
const btVoltar = botaoIcone('desfazer', 'Desfazer (⌘Z)', () => voltar(passado, futuro)), btRefazer = botaoIcone('refazer', 'Refazer (⇧⌘Z)', () => voltar(futuro, passado));
const pintarHist = () => { btVoltar.disabled = !passado.length; btRefazer.disabled = !futuro.length; };

// ---------------- família e desenho
// ---------------- meus estilos: guardados fora do histórico, para trocar de logo ou desfazer não levar embora
const CHAVE_ME = 'icones.estilos', CORES_ME = ['cor', 'fundo', 'cor2', 'corCaixa', 'corDentro', 'corSombra'], hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v);
const CHAVES_ME = [...Object.keys(PADRAO), 'caixa', 'miolo', 'sombra', 'respiro', 'raioCaixa', 'tamCaixa', 'espCaixa'];
// só entra o que a ferramenta conhece: vale para o navegador e para arquivo trazido de fora
function limpo(e) {
  if (!e || typeof e !== 'object' || !e.fam || typeof e.fam !== 'object') return null; const fam = {}, cores = {};
  for (const k of CHAVES_ME) { const v = e.fam[k]; if (k in PADRAO ? typeof v === typeof PADRAO[k] : ['number', 'string'].includes(typeof v)) if (typeof v === 'number' ? Number.isFinite(v) : /^[a-z]+$/i.test(v)) fam[k] = v; }
  if (!Object.keys(fam).length) return null; if (e.cores && ['cor', 'fundo', 'cor2'].every((k) => hexOk(e.cores[k]))) for (const k of CORES_ME) if (hexOk(e.cores[k])) cores[k] = e.cores[k].toLowerCase();
  return { id: /^meu-[a-z0-9]+$/.test(e.id) ? e.id : novoId(), nome: String(e.nome || 'Meu estilo').trim().slice(0, 40) || 'Meu estilo', fam, ...(cores.cor ? { cores } : {}) };
}
const novoId = () => 'meu-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const lerMeus = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE_ME) || '[]'); return Array.isArray(v) ? v.map(limpo).filter(Boolean) : []; } catch { return []; } };
let meusEst = lerMeus(), salvando = null, mexendo = null;
function gravarMeus(novo) { try { localStorage.setItem(CHAVE_ME, JSON.stringify(novo)); } catch { aviso('O navegador não deixou guardar. Verifique o espaço ou a navegação privada.'); return false; } meusEst = novo; return true; }
const meuDe = (id) => meusEst.find((x) => x.id === id);
const lista = () => [...meusEst.map((x) => ({ ...x, g: 'meus', fam: { ...PADRAO, ...x.fam } })), ...familias(st.base)];
const TODOS_G = { meus: 'Meus estilos', ...GRUPOS };
const famDe = (id) => ({ ...(lista().find((x) => x.id === id) || familias(st.base)[0]).fam });
const atual = () => { const F = { ...PADRAO, ...(espia ? famDe(espia) : { ...famDe(st.fam), ...st.aj }) }; if (!espia) caber(F); return F; };
// efeito ligado à mão que passaria da área do ícone: encolhe o desenho o bastante, a não ser que a pessoa já tenha escolhido o tamanho
function caber(F) { const a = st.aj; if ('tamanho' in a || (F.caixa && F.caixa !== 'sem')) return; let t = F.tamanho; if ('volume' in a) t = Math.min(t, 100 - 5.3 * F.volume); if ('halo' in a) t = Math.min(t, 100 - 9 * F.halo); if ('desloca' in a && F.estilo === 'duotom') t = Math.min(t, 100 - 5 * F.desloca); if ('sombraX' in a || 'sombraY' in a) t = Math.min(t, 100 - 6 * Math.max(Math.abs(F.sombraX), Math.abs(F.sombraY))); F.tamanho = Math.round(t); }
const item = (o) => o.m != null ? { nome: st.meus[o.m]?.nome || 'Ícone', formas: [st.meus[o.m]?.d || []] } : { nome: o.n, formas: MAPA.get(o.n)?.[3] || [[]] };
const forma = (o) => { const i = item(o); return i.formas[o.f] || i.formas[0]; };
const palDe = (c) => ({ cor: c.cor, fundo: c.fundo, cor2: c.cor2, caixa: c.corCaixa, dentro: c.corDentro, sombra: c.corSombra }), paleta = () => palDe((espia && meuDe(espia)?.cores) || st);
const miolo = (o, fam, P = paleta(), contorno) => D.miolo(forma(o), fam, P, contorno);
const svgIc = (o, fam, P) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${miolo(o, fam, P)}</svg>`;
const arquivoSVG = (o, contorno, m = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${24 + 2 * m}" height="${24 + 2 * m}" viewBox="${-m} ${-m} ${24 + 2 * m} ${24 + 2 * m}" fill="none">${miolo(o, atual(), paleta(), contorno)}</svg>\n`;
const contraste = (a, b) => { const l = (x) => { const v = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; }, [p, q] = [l(a), l(b)].sort((x, y) => y - x); return (p + 0.05) / (q + 0.05); };

// ---------------- palco
const palco = $('#palco'), cartao = palco.parentElement;
const vistas = flutuanteEscolha('se', [['conjunto', 'Conjunto'], ['comparar', 'Todos os estilos'], ['prova', 'Tamanhos']], vista, (v) => { vista = v; pintar(); });
cartao.append(vistas); let barra2 = null;
const irPara = (v) => { vista = v; vistas.definir(v); pintar(); };
function pintar() {
  document.body.style.setProperty('--fundo-ic', st.fundo); document.body.style.setProperty('--cor-ic', st.cor);
  { const p = paleta(); cartao.style.setProperty('--fundo-ic', p.fundo); cartao.style.setProperty('--cor-ic', p.cor); }
  barra2?.remove(); barra2 = null; vistas.hidden = vista === 'filme'; if (vista !== 'filme') cancelAnimationFrame(quadro);
  ({ conjunto: vConjunto, comparar: vComparar, prova: vProva, filme: vFilme, zoom: vZoom })[vista](); marcarFamilia();
}
function vConjunto() {
  if (!st.conj.length) { palco.replaceChildren(h('div', { class: 'ic-vazio' }, 'O conjunto está vazio.', pilula('Escolher ícones', { prim: true, aoClicar: () => pn.mostrar('icones') }))); return; }
  const W = palco.clientWidth - (innerWidth <= 760 ? 20 : 56), H = palco.clientHeight - (innerWidth <= 760 ? 80 : 106), n = st.conj.length; let s = 0;
  for (let c = 1; c <= n; c++) s = Math.max(s, Math.min(W / c, H / Math.ceil(n / c))); s = Math.max(innerWidth <= 760 ? 74 : 92, Math.min(190, Math.floor(s)));
  const cols = Math.max(1, Math.min(n, Math.floor(W / s))), F = atual(), g = h('div', { class: 'ic-grade', style: `grid-template-columns:repeat(${cols},${s}px);grid-auto-rows:${s}px` });
  st.conj.forEach((o, i) => { const nome = item(o).nome, lado = Math.round(s * 0.42);
    const c = h('div', { class: 'ic-cel', role: 'button', tabindex: 0, title: nome + ': ampliar', 'aria-label': nome, onclick: () => { aberto = i; irPara('zoom'); }, onkeydown: (e) => { if (e.key === 'Enter' && e.target === c) c.click(); } });
    c.innerHTML = `<i style="width:${lado}px;height:${lado}px">${svgIc(o, F)}</i>`; if (st.nomes) c.append(h('span', {}, nome));
    c.append(h('button', { class: 'ic-x', type: 'button', title: 'Tirar do conjunto', 'aria-label': 'Tirar ' + nome, onclick: (e) => { e.stopPropagation(); st.conj.splice(i, 1); mudou(); pintarBib(); } }, '✕')); g.append(c); });
  palco.replaceChildren(g);
}
function cartaoFam(x, n) {
  const am = st.conj.length ? st.conj.slice(0, n) : doPacote('Site').slice(0, n), F = x.id === st.fam ? { ...x.fam, ...st.aj } : x.fam;
  const b = h('button', { type: 'button', class: 'ic-fam' + (x.id === st.fam ? ' on' : ''), 'data-f': x.id, 'aria-pressed': x.id === st.fam, onclick: () => escolher(x.id) });
  const P = palDe(x.id !== st.fam && x.cores || st);
  b.innerHTML = `<i style="background:${P.fundo}">${am.map((o) => `<span>${svgIc(o, F, P)}</span>`).join('')}</i><b><span></span></b>`; b.querySelector('b span').textContent = x.nome; return b;
}
function vComparar() { const L = lista(); palco.replaceChildren(h('div', { class: 'ic-comp' }, Object.entries(TODOS_G).filter(([g]) => g !== 'meus' || meusEst.length).flatMap(([g, nome]) => [h('p', {}, nome), ...L.filter((x) => x.g === g).map((x) => cartaoFam(x, 8))]))); }
const usarCores = (c) => { for (const k of CORES_ME) st[k] = c[k]; };
function escolher(id) { const c = meuDe(id)?.cores; espia = null; gfam = null; salvando = null; mexendo = null; st.fam = id; st.aj = {}; if (c) usarCores(c); mudou(); pintarFamilias(); pintarAjustes(); pintarCor(); }
function vProva() {
  const F = atual(), am = st.conj.slice(0, innerWidth <= 760 ? 5 : 8), pp = paleta(), inv = { cor: pp.fundo, fundo: pp.cor, cor2: pp.cor2 };
  const bloco = (P) => { const d = h('div', { style: `background:${P.fundo};color:${P.cor}` }); d.innerHTML = [16, 24, 32, 48].map((t) => `<p><span>${t} px</span>${am.map((o) => `<i style="width:${t}px;height:${t}px">${svgIc(o, F, P)}</i>`).join('')}</p>`).join(''); return d; };
  palco.replaceChildren(h('div', { class: 'ic-prova' }, bloco(paleta()), bloco(inv)));
}
let construcao = true;
const copiaSVG = async (o, contorno) => { try { await navigator.clipboard.writeText(arquivoSVG(o, contorno)); aviso('SVG copiado. Cole no Figma ou no Illustrator.'); } catch { aviso('O navegador não deixou copiar.'); } };
// o mesmo botão põe e tira; tirar a que está aberta passa para outra forma do mesmo ícone, se houver
function trocaForma(o, i) {
  const k = st.conj.findIndex((q) => q.n === o.n && q.m == null && (q.f || 0) === i);
  if (k < 0) { st.conj.splice(aberto + 1, 0, { ...o, f: i }); aviso('Esta forma entrou no conjunto.'); }
  else { const meu = k === aberto; st.conj.splice(k, 1); if (k < aberto) aberto--; else if (meu) { const j = st.conj.findIndex((q) => q.n === o.n); aberto = Math.max(0, j); if (j < 0) { vista = 'conjunto'; vistas.definir(vista); } } aviso('Esta forma saiu do conjunto.'); }
  mudou(); pintarBib();
}
function vZoom() {
  const o = st.conj[aberto]; if (!o) return irPara('conjunto'); const it = item(o), F = atual();
  const guia = construcao ? `<svg viewBox="0 0 24 24" fill="none" stroke="${st.cor}" stroke-width=".03" opacity=".4">${Array.from({ length: 25 }, (_, i) => `<path d="M${i} 0V24M0 ${i}H24" opacity="${i % 12 ? 0.35 : 1}"/>`).join('')}<circle cx="12" cy="12" r="10"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M0 0L24 24M24 0L0 24" opacity=".6"/></svg>` : '';
  const folha = h('div', { class: 'ic-folha' }); folha.innerHTML = guia + svgIc(o, F);
  const formas = h('div', { class: 'ic-formas' }, it.formas.length > 1 ? it.formas.map((_, i) => { const b = h('button', { type: 'button', class: i === (o.f || 0) ? 'on' : '', title: 'Usar esta forma', 'aria-label': `Forma ${i + 1} de ${it.nome}`, onclick: () => { o.f = i; mudou(); pintarBib(); } }); b.innerHTML = svgIc({ ...o, f: i }, F);
    const tem = st.conj.some((q) => q.n === o.n && (q.f || 0) === i); return h('div', {}, b, h('button', { type: 'button', class: 'mais' + (tem ? ' tem' : ''), 'aria-pressed': String(tem), title: tem ? 'Tirar esta forma do conjunto' : 'Levar esta forma também', 'aria-label': `Forma ${i + 1} no conjunto`, onclick: () => trocaForma(o, i) }, tem ? '✓' : '+')); }) : null);
  palco.replaceChildren(h('div', { class: 'ic-zoom' }, folha, formas));
  const N = st.conj.length, anda = (d) => { aberto = (aberto + d + N) % N; pintar(); };
  const tirar = () => { st.conj.splice(aberto, 1); aberto = Math.max(0, Math.min(aberto, st.conj.length - 1)); mudou(); pintarBib(); };
  barra2 = flutuante('sd', [{ texto: '✕', titulo: 'Tirar do conjunto', aoClicar: tirar }, 'sep', { texto: '‹', titulo: 'Anterior (←)', aoClicar: () => anda(-1) }, h('span', { class: 'k-texto' }, it.nome), { texto: '›', titulo: 'Próximo (→)', aoClicar: () => anda(1) }, 'sep', { icone: 'grade', titulo: 'Mostrar a construção', on: construcao, aoClicar: () => { construcao = !construcao; pintar(); } },
    { icone: 'copiar', titulo: 'Copiar o SVG com traço', aoClicar: () => copiaSVG(o, false) }, { texto: 'Contorno', titulo: 'Copiar o SVG com o traço expandido', aoClicar: () => copiaSVG(o, true) },
    { icone: 'baixar', titulo: 'Baixar só este ícone', aoClicar: async () => { const n = nomeArq(o) || 'icone', q = (t) => new TextEncoder().encode(t); baixar(await zipar([{ nome: n + '.svg', dados: q(arquivoSVG(o)) }, { nome: n + '-contorno.svg', dados: q(arquivoSVG(o, true)) }, { nome: n + '.png', dados: await png(o, 1024) }]), n + '.zip'); aviso('Baixado: SVG, contorno e PNG de 1024 px.'); } }]);
  cartao.append(barra2);
}

// ---------------- filme
let quadro = 0, tocando = !quieto, tempo = 0, repetir = true, tela = null;
const mov = () => ({ id: 'desenhar', prop: '16:9', quem: 'todos', aj: {}, ...st.mov });
const opc = (id = mov().id) => ajustesDe(id, mov().aj[id]);
// quem entra no filme; com um ícone só, "Um vira o outro" passa pelas formas dele
function elenco(id = mov().id) {
  const o1 = st.conj[Math.min(aberto, st.conj.length - 1)], um = mov().quem === 'um' && o1; let L = um ? [o1] : st.conj; if (um && id === 'virar' && o1.n) L = item(o1).formas.map((_, f) => ({ n: o1.n, f }));
  return { itens: L.map((o) => ({ forma: forma(o), nome: item(o).nome })), fam: atual(), P: paleta() };
}
function tocar(v) { tocando = v; if (v && tempo >= total(mov().id, opc()) - 0.02) tempo = 0; tela?.estado(); }
function vFilme() {
  const M = mov(), [W, H] = PROP[M.prop], k = 1 / 1.5, c = h('canvas', { width: W * k, height: H * k, 'aria-label': 'Prévia do filme', onclick: () => tocar(!tocando) }), g = c.getContext('2d');
  const bt = h('button', { type: 'button', class: 'pr', onclick: () => tocar(!tocando) }), lt = h('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': 'Linha do tempo', oninput: () => { tocar(false); tempo = lt.value / 1000 * total(mov().id, opc()); } }), tx = h('output'), mk = h('div', { class: 'ic-marcas' }), rp = botaoIcone('sortear', 'Repetir sem parar', () => { repetir = !repetir; tela.estado(); }); rp.replaceChildren(icoKit('restaurar'));
  const cheia = botaoIcone('ajustar', 'Ver em tela cheia', () => { document.fullscreenElement ? document.exitFullscreen() : cx.requestFullscreen?.(); });
  const cx = h('div', { class: 'ic-filme' }, h('div', { class: 'q' }, c), h('div', { class: 'ic-toca' }, bt, h('div', { class: 'lt' }, lt, mk), tx, rp, cheia)); palco.replaceChildren(cx); cancelAnimationFrame(quadro);
  const seg = (v) => v.toFixed(1).replace('.', ',');
  tela = { estado() { bt.innerHTML = tocando ? '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.500z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'; bt.title = tocando ? 'Pausar (espaço)' : 'Tocar (espaço)'; bt.setAttribute('aria-label', bt.title); rp.classList.toggle('on', repetir); mk.replaceChildren(...marcas(mov().id, opc(), elenco().itens.length).map(([p, t]) => h('button', { type: 'button', style: `left:${p * 100}%`, onclick: () => { tempo = p * total(mov().id, opc()); tocar(false); } }, t))); } }; tela.estado();
  let antes = performance.now(), custo = 4, chave = '', C = elenco();
  const roda = (agora) => { if (!c.isConnected) return; quadro = requestAnimationFrame(roda); const dt = Math.min(0.1, (agora - antes) / 1000 || 0); antes = agora; const id = mov().id, o = opc(), T = total(id, o); if (tocando) { tempo += dt; if (tempo >= T) { if (repetir) tempo %= T; else { tempo = T; tocar(false); } } } tempo = Math.min(tempo, T);
    C = elenco(); const nova = id + tempo.toFixed(4) + JSON.stringify([o, C.fam, C.P, C.itens.length, aberto]); if (nova !== chave) { chave = nova; const t0 = performance.now(), n = tocando ? Math.max(1, Math.min(6, Math.floor(9 / custo))) : 8; g.setTransform(k, 0, 0, k, 0, 0); cenaBorrada(g, W, H, tempo, id, C, o, { amostras: n, fps: 30 }); custo = custo * 0.8 + (performance.now() - t0) / n * 0.2; }
    if (document.activeElement !== lt || tocando) lt.value = tempo / T * 1000; lt.style.setProperty('--p', tempo / T * 100 + '%'); tx.textContent = `${seg(tempo)} de ${seg(T)} s`; miniaturas(); }; quadro = requestAnimationFrame(roda);
  const um = M.quem === 'um' && st.conj.length > 1, N = st.conj.length, anda = (d) => { aberto = (aberto + d + N) % N; pintar(); };
  barra2 = h('div', {}, flutuante('se', [...[['todos', 'A família'], ['um', 'Um ícone']].map(([v, t]) => ({ texto: t, on: M.quem === v, aoClicar: () => { mudaMov({ quem: v }); tempo = 0; } })), ...(um ? ['sep', { texto: '‹', titulo: 'Ícone anterior (←)', aoClicar: () => anda(-1) }, h('span', { class: 'k-texto' }, item(st.conj[aberto] || st.conj[0]).nome), { texto: '›', titulo: 'Próximo ícone (→)', aoClicar: () => anda(1) }] : [])]),
    flutuanteEscolha('sd', Object.keys(PROP).map((v) => [v, v]), M.prop, (v) => mudaMov({ prop: v }))); cartao.append(barra2);
}
const mudaMov = (x) => { st.mov = { ...mov(), ...x }; guardar(); pintar(); };
const ajMov = (k, v) => { const M = mov(); st.mov = { ...M, aj: { ...M.aj, [M.id]: { ...M.aj[M.id], [k]: v } } }; guardar(); tela?.estado(); };
// miniaturas vivas: três por quadro, para não pesar
let minis = [], vez = 0;
function miniaturas() { if (!minis.length || !minis[0].c.isConnected || minis[0].c.offsetParent === null) return; const agora = quieto ? 1.7 : performance.now() / 1000; const t0 = performance.now(); for (let i = 0; i < (quieto ? minis.length : 3) && (quieto || !i || performance.now() - t0 < 4); i++) { const m = minis[vez++ % minis.length], E = elenco(m.id), o = { ...ajustesDe(m.id), nome: false, escala: 125, intervalo: 70, fundo: opc(m.id).fundo }; if (m.id === 'um' || m.id === 'virar') o.dur = 8; const [W, H] = [480, 300]; m.g.setTransform(m.c.width / W, 0, 0, m.c.width / W, 0, 0); cena(m.g, W, H, agora % total(m.id, o), m.id, { ...E, itens: E.itens.slice(0, m.id === 'virar' ? 6 : 8) }, o); } }

// ---------------- painel
let pn, cxFam, cxAj, cxBib, cxCor, cxLogo, cxMov, busca = '';
function mudou() { guardar(); pintar(); if (cxAj) marcarSecoes(); }
function marcarFamilia() { document.querySelectorAll('.ic-fam').forEach((b) => { b.classList.toggle('on', b.dataset.f === st.fam); b.setAttribute('aria-pressed', b.dataset.f === st.fam); }); }
function pintarFamilias() {
  const L = lista(), g = gfam || L.find((x) => x.id === st.fam)?.g || 'linha';
  cxFam.replaceChildren(h('div', { class: 'ic-gr' }, segmentado({ meus: 'Meus', linha: 'Linha', cor: 'Cor', cheio: 'Cheio', caixa: 'Caixa' }, g, (v) => { gfam = v; mexendo = null; pintarFamilias(); }), botaoIcone('sortear', 'Sortear um estilo', sortear)),
    h('div', { class: 'ic-lista' }, L.filter((x) => x.g === g).map((x) => { const b = cartaoFam(x, 3); b.firstChild.style.gridTemplateColumns = 'repeat(3,1fr)';
    // passar o mouse já mostra no conjunto inteiro; o clique fixa
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && x.id !== st.fam && vista !== 'comparar') { espia = x.id; pintar(); } }); b.addEventListener('pointerleave', () => { if (espia) { espia = null; pintar(); } }); return g === 'meus' ? h('div', { class: 'ic-meu' }, b, acoesMeu(x)) : b; })), g === 'meus' ? peMeus() : null);
}
const refazMeus = () => { pintarFamilias(); pintarAjustes(); if (vista === 'comparar') pintar(); };
// embaixo de cada estilo meu: renomear e apagar, sem janela por cima
function acoesMeu(x) {
  if (mexendo?.id === x.id && mexendo.o === 'nome') { const i = h('input', { type: 'text', class: 'ic-nome', maxlength: 40, value: x.nome, 'aria-label': 'Novo nome' }); let fim = false;
    const ok = (vale) => { if (fim) return; fim = true; mexendo = null; const n = i.value.trim(); if (vale && n && n !== x.nome) gravarMeus(meusEst.map((e) => e.id === x.id ? { ...e, nome: n } : e)); refazMeus(); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(true); if (e.key === 'Escape') { e.stopPropagation(); ok(false); } }); i.addEventListener('blur', () => ok(true)); requestAnimationFrame(() => { i.focus(); i.select(); }); return i; }
  if (mexendo?.id === x.id) return h('div', { class: 'ic-meu-ac' }, h('span', {}, 'Apagar?'), h('button', { type: 'button', class: 'k-fino', onclick: () => apagarMeu(x.id) }, 'Sim'), h('button', { type: 'button', class: 'k-fino', onclick: () => { mexendo = null; pintarFamilias(); } }, 'Não'));
  const ab = (o) => () => { mexendo = { id: x.id, o }; espia = null; pintarFamilias(); }; return h('div', { class: 'ic-meu-ac' }, h('button', { type: 'button', class: 'k-fino', 'aria-label': 'Renomear ' + x.nome, onclick: ab('nome') }, 'Renomear'), h('button', { type: 'button', class: 'k-fino', 'aria-label': 'Apagar ' + x.nome, onclick: ab('apagar') }, 'Apagar'));
}
function apagarMeu(id) {   // se estiver em uso, o desenho na tela continua igual
  const e = meuDe(id); if (!e || !gravarMeus(meusEst.filter((x) => x.id !== id))) return; mexendo = null; espia = null; if (st.fam === id) { st.fam = 'fiel'; st.aj = { ...PADRAO, ...e.fam, ...st.aj }; gfam = 'meus'; mudou(); } refazMeus(); aviso(`${e.nome} foi apagado.`);
}
function peMeus() {
  const f = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const a = f.files[0]; f.value = ''; if (!a) return; try { const v = JSON.parse(await a.text()), L = (Array.isArray(v) ? v : v.estilos).map(limpo).filter(Boolean); if (!L.length) throw 0; const ids = new Set(L.map((x) => x.id)); if (gravarMeus([...L, ...meusEst.filter((x) => !ids.has(x.id))])) { refazMeus(); aviso(L.length === 1 ? '1 estilo trazido.' : L.length + ' estilos trazidos.'); } } catch { aviso('Este arquivo não tem estilos salvos daqui.'); } } });
  return h('div', { class: 'ic-pe-meus' }, meusEst.length ? null : h('p', { class: 'ic-sem' }, 'Você ainda não salvou nenhum estilo. Escolha um, mude o que quiser em Ajustar e toque em Salvar meu estilo.'),
    nota('Ficam guardados neste navegador. Para usar em outro computador, leve o arquivo.'), h('div', { class: 'ic-outros' }, meusEst.length ? h('button', { type: 'button', class: 'k-fino', onclick: () => baixar(new Blob([JSON.stringify({ ferramenta: 'icones', estilos: meusEst }, null, 1)], { type: 'application/json' }), 'meus-estilos-de-icones.json') }, 'Baixar arquivo') : null, h('button', { type: 'button', class: 'k-fino', onclick: () => f.click() }, 'Abrir arquivo'), f));
}
// o que está na tela agora, inteiro: não muda quando o logo muda
const fotoEstilo = (comCores) => { const F = atual(), fam = {}, cores = {}; for (const k of CHAVES_ME) if (F[k] != null) fam[k] = F[k]; for (const k of CORES_ME) if (st[k]) cores[k] = st[k]; return { fam, ...(comCores ? { cores } : {}) }; };
function salvarNovo(nome, comCores) {
  const id = novoId(); if (!gravarMeus([{ id, nome: nome.trim().slice(0, 40) || sugestao(), ...fotoEstilo(comCores) }, ...meusEst])) return; salvando = null; espia = null; gfam = null; st.fam = id; st.aj = {}; mudou(); refazMeus(); pintarCor(); aviso('Estilo salvo. Está em Estilo, na lista Meus.');
}
function atualizarMeu() { const e = meuDe(st.fam); if (!e || !gravarMeus(meusEst.map((x) => x.id === e.id ? { id: e.id, nome: e.nome, ...fotoEstilo(!!e.cores) } : x))) return; st.aj = {}; mudou(); refazMeus(); aviso(`${e.nome} foi atualizado.`); }
const sugestao = () => { let n = 1; while (meusEst.some((x) => x.nome === 'Meu estilo ' + n)) n++; return 'Meu estilo ' + n; };
const coresMudaram = (e) => !!e?.cores && CORES_ME.some((k) => (st[k] || '') !== (e.cores[k] || ''));
function barraSalvar() {
  const cx = h('div', { class: 'ic-salvar' }), meu = meuDe(st.fam), mudei = Object.keys(st.aj).length > 0 || coresMudaram(meu);
  if (salvando) {
    const i = h('input', { type: 'text', class: 'ic-nome', maxlength: 40, value: salvando.nome, 'aria-label': 'Nome do estilo', oninput: () => { salvando.nome = i.value; } }), sai = () => { salvando = null; pintarAjustes(); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarNovo(i.value, salvando.cores); if (e.key === 'Escape') { e.stopPropagation(); sai(); } }); if (salvando.novo) { salvando.novo = false; requestAnimationFrame(() => { i.focus(); i.select(); }); }
    cx.append(i, h('label', { class: 'liga' }, h('input', { type: 'checkbox', checked: salvando.cores, onchange: (e) => { salvando.cores = e.target.checked; } }), 'Guardar também as cores'), h('div', { class: 'ic-outros' }, pilula('Salvar', { prim: true, aoClicar: () => salvarNovo(i.value, salvando.cores) }), pilula('Cancelar', { aoClicar: sai }))); return cx;
  }
  const abre = () => { salvando = { nome: sugestao(), cores: true, novo: true }; pintarAjustes(); };
  cx.append(h('div', { class: 'ic-outros' }, meu && mudei ? pilula('Atualizar', { prim: true, titulo: 'Gravar as mudanças em ' + meu.nome, aoClicar: atualizarMeu }) : null, pilula(meu ? 'Salvar como novo' : 'Salvar meu estilo', { prim: !meu, aoClicar: abre }), Object.keys(st.aj).length ? h('button', { type: 'button', class: 'k-fino', title: 'Voltar tudo ao original', onclick: () => { st.aj = {}; mudou(); pintarAjustes(); pintarFamilias(); pintarCor(); } }, 'Desfazer ajustes') : null)); return cx;
}
addEventListener('storage', (e) => { if (e.key === CHAVE_ME) { meusEst = lerMeus(); refazMeus(); pintar(); } });   // outra aba aberta
function sortear() {
  const de = (a) => a[Math.floor(Math.random() * a.length)], x = de(familias(st.base).filter((v) => v.id !== st.fam)), aj = {}, cx = x.fam.caixa !== 'sem'; aj.raio = de([0, 1, 2, 3, 4]); aj.ponta = aj.raio < 1 ? 'butt' : 'round'; aj.esp = x.fam.dupla ? x.fam.esp : de([1.25, 1.5, 1.75, 2, 2.5]);
  if (cx) aj.caixa = de(Object.keys(CAIXAS).slice(1)); if (x.fam.volume) aj.giroVol = de([45, 135, 90]); if (Math.random() < 0.25) aj.quadra = 80; st.fam = x.id; st.aj = aj; gfam = null; espia = null; mudou(); pintarFamilias(); pintarAjustes(); pintarCor();
}
// mexer num controle que depende de outro já liga o outro: nada fica parado sem explicação
const raioVivo = (F, r) => F.raio < 0.5 ? r : F.raio, soLinha = (F) => F.estilo === 'cheio' ? { estilo: 'linha' } : {}, comTom = (F) => F.estilo === 'duotom' ? null : { estilo: 'duotom' }, comCaixa = (F) => F.caixa && F.caixa !== 'sem' ? null : { caixa: 'suave' };
const LIGA = {
  angulo: (F) => F.canto === 'cortado' && F.raio >= 0.5 ? null : { canto: 'cortado', raio: raioVivo(F, 2.5) },
  vao: (F) => F.estilo === 'cheio' ? soLinha(F) : null, lado: (F) => F.vao > 0 && F.estilo !== 'cheio' ? null : { vao: F.vao || 2.5, ...soLinha(F) },
  risco: (F) => F.corte === 'tracos' && F.estilo !== 'cheio' ? null : { corte: 'tracos', ...soLinha(F) }, folga: (F) => F.corte !== 'inteiro' && F.estilo !== 'cheio' ? null : { corte: F.corte === 'inteiro' ? 'tracos' : F.corte, ...soLinha(F) }, corte: (F) => F.estilo === 'cheio' ? soLinha(F) : null, dupla: (F) => F.estilo === 'cheio' ? soLinha(F) : null,
  trama: comTom, forca: comTom, desloca: comTom, giroVol: (F) => F.volume > 0 ? null : { volume: 3 }, volume: (F) => F.dupla > 0 ? { dupla: 0 } : null, giroCor: (F) => F.degrade && F.degrade !== 'nao' ? null : { degrade: 'sim' },
  respiro: comCaixa, tamCaixa: comCaixa, miolo: comCaixa, sombra: comCaixa, raioCaixa: (F) => F.caixa in RAIO_CAIXA ? null : { caixa: 'suave' }, espCaixa: (F) => F.miolo === 'moldura' && F.caixa && F.caixa !== 'sem' ? null : { ...comCaixa(F), miolo: 'moldura' },
};
function ajuste(k, v, refaz) { const mais = LIGA[k]?.(atual()); if (mais) Object.assign(st.aj, mais); st.aj[k] = v; mudou(); if (refaz) { pintarAjustes(); pintarCor(); } return !!mais; }
const px = (v) => String(v).replace('.', ','), pct = (v) => v + '%', grau = (v) => v + '°';
const campo = (rot, el) => h('div', { class: 'ic-campo' }, h('span', {}, rot), el);
const chips = (op, at, cb) => { const d = h('div', { class: 'chips', role: 'group' }, Object.entries(op).map(([k, n]) => h('button', { type: 'button', class: 'chip' + (k === String(at) ? ' on' : ''), 'aria-pressed': k === String(at), onclick: (e) => { d.querySelectorAll('.chip').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', b === e.currentTarget); }); cb(k); } }, n))); return d; };
// régua com número que dá para digitar e volta ao valor do estilo
function regua(nome, k, min, max, passo, { suf = '', valor, liga } = {}) {
  const F = atual(), casas = passo < 1 ? (passo < 0.1 ? 2 : 1) : 0, fmt = (v) => String(+(+v).toFixed(casas)).replace('.', ','), v0 = valor ?? F[k]; let sujo = false;
  const r = h('input', { type: 'range', min, max, step: passo, value: v0, 'aria-label': nome }), n = h('input', { type: 'text', inputmode: 'decimal', value: fmt(v0), 'aria-label': nome + ', valor' });
  const volta = h('button', { type: 'button', class: 'volta', title: 'Voltar ao valor do estilo', 'aria-label': 'Voltar ' + nome, hidden: !(k in st.aj), onclick: () => { delete st.aj[k]; mudou(); pintarAjustes(); pintarCor(); } }, icoKit('restaurar'));
  const por = (v) => { sujo = ajuste(k, v) || sujo; volta.hidden = false; preencherRange(r); marcarSecoes(); };
  r.addEventListener('input', () => { n.value = fmt(r.value); por(+r.value); }); r.addEventListener('change', () => { if (sujo || liga) { pintarAjustes(); pintarCor(); } });
  n.addEventListener('change', () => { const v = parseFloat(n.value.replace(',', '.')); if (Number.isFinite(v)) { r.value = Math.max(min, Math.min(max, v)); por(+r.value); if (sujo || liga) { pintarAjustes(); pintarCor(); } } n.value = fmt(r.value); }); n.addEventListener('focus', () => n.select());
  preencherRange(r); return h('div', { class: 'ic-regua' }, h('div', {}, h('span', {}, nome), volta, h('label', {}, n, suf ? h('i', {}, suf) : null)), r);
}
// opções com desenho: { valor: [nome, desenho] }
const desenhos = (op, at, cb, cols = 3) => h('div', { class: 'ic-curvas ic-des', role: 'group', style: `grid-template-columns:repeat(${cols},1fr)` }, Object.entries(op).map(([k, [n, d]]) => { const b = h('button', { type: 'button', 'aria-pressed': k === String(at), class: k === String(at) ? 'on' : '', onclick: () => cb(k) }); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">${d}</svg><span>${n}</span>`; return b; }));
const SECOES = {
  traco: ['Traço', '<path d="M4 20L20 4" stroke-width="4"/>', ['estilo', 'esp', 'ponta', 'detalhe', 'otico']],
  cantos: ['Cantos', '<path d="M5 21V11L11 5H21"/>', ['canto', 'raio', 'angulo', 'quadra', 'encontro']],
  aberto: ['Aberturas', '<path d="M16 5.100A8 8 0 1 0 19.500 9"/>', ['vao', 'lado', 'junta']],
  risco: ['Tracejado', '<path d="M3 8H21" stroke-dasharray="4 3"/><path d="M3 16H21" stroke-dasharray="0 4.500" stroke-linecap="round"/>', ['corte', 'risco', 'folga', 'dupla']],
  tom: ['2ª cor', '<rect x="8" y="8" width="13" height="13" fill="currentColor" stroke="none" opacity=".45"/><rect x="4" y="4" width="13" height="13"/>', ['trama', 'forca', 'desloca']],
  efeito: ['Efeitos', '<rect x="9" y="9" width="12" height="12" fill="currentColor" stroke="none" opacity=".45"/><rect x="3" y="3" width="13" height="13" fill="currentColor" stroke="none"/>', ['sombraX', 'sombraY', 'volume', 'giroVol', 'halo', 'degrade', 'giroCor']],
  caixa: ['Caixa', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="2.500"/>', ['caixa', 'miolo', 'sombra', 'respiro', 'raioCaixa', 'tamCaixa', 'espCaixa']],
  prop: ['Proporção', '<path d="M4 9V4h5M20 15v5h-5M4 4l16 16"/>', ['tamanho', 'largura', 'inclina', 'ponto']],
};
let secao = 'cantos'; try { const v = localStorage.getItem('icones.secao'); if (v in SECOES) secao = v; } catch {}
let cxSalvar; const marcarSecoes = () => { if (cxSalvar?.isConnected && !salvando) { const n = barraSalvar(); cxSalvar.replaceWith(n); cxSalvar = n; } cxAj.querySelectorAll('.ic-sec button').forEach((b) => b.classList.toggle('mudou', SECOES[b.dataset.s][2].some((k) => k in st.aj))); };
function pintarAjustes() {
  const foco = cxAj.contains(document.activeElement) && document.activeElement.matches('.ic-regua > input') ? document.activeElement.getAttribute('aria-label') : null;
  const F = atual(), em = F.caixa && F.caixa !== 'sem', cheio = F.estilo === 'cheio', R = (...a) => regua(...a), pon = (k) => (v) => ajuste(k, v, true);
  const partes = {
    traco: () => [campo('Estilo', segmentado({ linha: 'Linha', duotom: 'Dois tons', cheio: 'Cheio' }, F.estilo, pon('estilo'))), R('Espessura', 'esp', 0.75, 3.25, 0.05),
      campo('Ponta da linha', desenhos({ round: ['Redonda', '<path d="M6 12H25" stroke-width="9" stroke-linecap="round"/>'], butt: ['Reta', '<path d="M6 12H25" stroke-width="9"/>'], square: ['Quadrada', '<path d="M6 12H25" stroke-width="9" stroke-linecap="square"/><path d="M6 12H22" stroke="var(--k-card-2)" stroke-width="1.500"/>'] }, F.ponta, pon('ponta'))),
      R('Detalhes mais finos', 'detalhe', 0.4, 1, 0.05), nota('1 deixa tudo igual. Menos afina só as linhas de dentro.'), campo('Feito para', segmentado({ 16: '16 px', 24: '24 px', 48: '48 px' }, String(F.otico), (v) => ajuste('otico', +v, true)))],
    cantos: () => [campo('Canto', desenhos({ vivo: ['Vivo', '<path d="M6 25V6H25"/>'], curvo: ['Curvo', '<path d="M6 25V16A10 10 0 0 1 16 6H25"/>'], cortado: ['Cortado', '<path d="M6 25V15L15 6H25"/>'] }, F.raio < 0.05 ? 'vivo' : F.canto, (v) => { if (v === 'vivo') st.aj.raio = 0; else { st.aj.canto = v; st.aj.raio = raioVivo(F, 2.5); } mudou(); pintarAjustes(); })),
      R('Raio do canto', 'raio', 0, 5, 0.1, { liga: true }), R('Ângulo do corte', 'angulo', 15, 75, 1, { suf: '°' }), R('Círculo para quadrado', 'quadra', 0, 100, 1, { suf: '%' }),
      campo('Encontro das linhas', desenhos({ auto: ['Auto', '<path d="M4 18L12 6L20 18" stroke-width="2" stroke-dasharray="2 2"/>'], round: ['Redondo', '<path d="M3 20L12 8L21 20" stroke-width="6" stroke-linejoin="round"/>'], miter: ['Reto', '<path d="M3 20L12 8L21 20" stroke-width="6" stroke-linejoin="miter"/>'], bevel: ['Chanfro', '<path d="M3 20L12 8L21 20" stroke-width="6" stroke-linejoin="bevel"/>'] }, F.encontro, pon('encontro'), 4))],
    aberto: () => [R('Abertura no traço', 'vao', 0, 5, 0.1), R('Lado da abertura', 'lado', 0, 345, 15, { suf: '°' }), R('Vão na junção', 'junta', 0, 2.5, 0.1), nota('O vão solta a linha onde ela encosta em outra.')],
    risco: () => [campo('Interrupção', desenhos({ inteiro: ['Inteiro', '<path d="M2 12H22"/>'], tracos: ['Traços', '<path d="M2 12H22" stroke-dasharray="5 2.500"/>'], bolinhas: ['Bolinhas', '<path d="M4 12H22" stroke-width="4" stroke-dasharray="0 5.300" stroke-linecap="round"/>'] }, cheio ? 'inteiro' : F.corte, pon('corte'))),
      R('Comprimento do traço', 'risco', 40, 400, 5, { suf: '%' }), R('Intervalo', 'folga', 40, 400, 5, { suf: '%' }), R('Linha dupla', 'dupla', 0, 2.4, 0.1)],
    tom: () => [campo('Preenchimento', desenhos({ sem: ['Sem', '<path d="M6 6L18 18M18 6L6 18" stroke-width="2"/>'], chapado: ['Chapado', '<path d="M4 4H20V20H4Z" fill="currentColor" stroke="none"/>'], linhas: ['Hachura', '<path d="M4 10L10 4M4 16L16 4M4 22L22 4M10 22L22 10" stroke-width="1.500"/>'], listras: ['Listras', '<path d="M4 5H20M4 9.500H20M4 14H20M4 18.500H20" stroke-width="1.500"/>'], pontos: ['Pontos', '<path d="M5 6H21M5 12H21M5 18H21" stroke-width="3" stroke-dasharray="0 6.500" stroke-linecap="round"/>'] }, F.estilo === 'duotom' ? F.trama : 'sem', (v) => { if (v === 'sem') { if (F.estilo === 'duotom') ajuste('estilo', 'linha', true); } else ajuste('trama', v, true); }, 5)),
      R('Força da segunda cor', 'forca', 10, 100, 1, { suf: '%' }), R('Deslocar a segunda cor', 'desloca', 0, 3, 0.1), pilula('Mudar as cores', { icone: 'cor', aoClicar: () => irAba('cor') })],
    efeito: () => { const s = F.sombraX || F.sombraY; return [h('label', { class: 'liga' }, h('input', { type: 'checkbox', checked: !!s, onchange: (e) => { st.aj.sombraX = st.aj.sombraY = e.target.checked ? 1.2 : 0; mudou(); pintarAjustes(); pintarCor(); } }), 'Sombra'), R('Sombra para o lado', 'sombraX', -4, 4, 0.1, { liga: true }), R('Sombra para baixo', 'sombraY', -4, 4, 0.1, { liga: true }),
      R('Volume', 'volume', 0, 5, 0.1), R('Direção do volume', 'giroVol', 0, 345, 15, { suf: '°' }), em && F.miolo === 'vazado' ? null : R('Contorno de adesivo', 'halo', 0, 3, 0.1),
      campo('Degradê', segmentado(em ? { nao: 'Não', sim: 'No ícone', caixa: 'Na caixa' } : { nao: 'Não', sim: 'Sim' }, !em && F.degrade === 'caixa' ? 'sim' : F.degrade || 'nao', pon('degrade'))), R('Direção do degradê', 'giroCor', 0, 345, 15, { suf: '°' })]; },
    caixa: () => { const cxs = h('div', { class: 'ic-caixas', role: 'group', 'aria-label': 'Caixa' }, Object.entries(CAIXAS).map(([k, n]) => { const on = k === (F.caixa || 'sem'), b = h('button', { type: 'button', title: n, 'aria-label': 'Caixa: ' + n, 'aria-pressed': on, class: on ? 'on' : '', onclick: () => { delete st.aj.raioCaixa; delete st.aj.respiro; ajuste('caixa', k, true); } }); b.innerHTML = `<svg viewBox="-1 -1 26 26">${k === 'sem' ? '<path d="M4 4L20 20M20 4L4 20" stroke="currentColor" stroke-width="2" fill="none"/>' : `<path d="${caixaD(k)}" fill="currentColor"/>`}</svg>`; return b; }));
      return [campo('Forma', cxs), campo('Ícone', segmentado({ cheio: 'Por cima', vazado: 'Recortado', moldura: 'Só contorno' }, em ? F.miolo || 'cheio' : '', pon('miolo'))), R('Respiro na caixa', 'respiro', 4, 38, 1, { suf: '%', valor: F.respiro ?? D.encaixe(F.caixa) }), R('Raio da caixa', 'raioCaixa', 0, 12, 0.1, { valor: F.raioCaixa ?? RAIO_CAIXA[F.caixa] ?? RAIO_CAIXA.suave }), R('Tamanho da caixa', 'tamCaixa', 60, 100, 1, { suf: '%', valor: F.tamCaixa ?? 100 }), R('Espessura do contorno', 'espCaixa', 30, 300, 5, { suf: '%', valor: F.espCaixa ?? 100 }),
        F.miolo === 'moldura' ? null : campo('Sombra na caixa', segmentado(F.miolo === 'vazado' ? { sem: 'Sem', degrau: 'Degrau' } : { sem: 'Sem', longa: 'Longa', degrau: 'Degrau' }, F.sombra || 'sem', pon('sombra'))), pilula('Mudar as cores da caixa', { icone: 'cor', aoClicar: () => irAba('cor') })]; },
    prop: () => [R('Tamanho na grade', 'tamanho', 60, 105, 1, { suf: '%' }), R('Largura', 'largura', 70, 115, 1, { suf: '%' }), R('Inclinação', 'inclina', -20, 20, 1, { suf: '°' }), R('Tamanho dos pontos', 'ponto', 60, 200, 5, { suf: '%' })],
  };
  const nav = h('div', { class: 'ic-sec', role: 'tablist', 'aria-label': 'O que ajustar' }, Object.entries(SECOES).map(([k, [n, d]]) => { const b = h('button', { type: 'button', role: 'tab', 'data-s': k, 'aria-selected': k === secao, class: k === secao ? 'on' : '', onclick: () => { secao = k; try { localStorage.setItem('icones.secao', k); } catch {} pintarAjustes(); } }); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500">${d}</svg><span>${n}</span>`; return b; }));
  const mexeu = SECOES[secao][2].some((k) => k in st.aj), est = lista().find((x) => x.id === st.fam)?.nome || '';
  cxAj.replaceChildren(nav, h('div', { class: 'ic-secao', role: 'tabpanel' }, h('div', { class: 'ic-tit' }, h('b', {}, SECOES[secao][0]), mexeu ? h('button', { type: 'button', class: 'k-fino', onclick: () => { for (const k of SECOES[secao][2]) delete st.aj[k]; mudou(); pintarAjustes(); pintarCor(); } }, 'Restaurar') : null), ...partes[secao]().filter(Boolean)),
    nota(`Ajustando o estilo ${est}. O ponto marca onde você já mexeu.`), cxSalvar = barraSalvar());
  marcarSecoes(); if (foco) [...cxAj.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === foco)?.focus({ preventScroll: true });
}
const irAba = (k) => document.querySelector(`#painel .k-abas [data-k=${k}]`)?.click();
// ---------------- movimento
function pintarMov() {
  const M = mov(), f = FILME.get(M.id), o = opc(), tem = (k) => f.tem.includes(k), sl = (n, k, min, max, passo, fmt) => deslizante(n, { min, max, passo, valor: o[k], formato: fmt, aoMudar: (v) => ajMov(k, v) }), s = (v) => String(v).replace('.', ',') + ' s';
  minis = FILMES.map((x) => { const c = h('canvas', { width: 192, height: 120 }); return { id: x.id, c, g: c.getContext('2d') }; });
  const curvas = h('div', { class: 'ic-curvas', role: 'group', 'aria-label': 'Curva' }, Object.entries(CURVAS).map(([k, [n, fn]]) => { const b = h('button', { type: 'button', 'aria-pressed': k === o.curva, class: k === o.curva ? 'on' : '', onclick: () => { ajMov('curva', k); curvas.querySelectorAll('button').forEach((q) => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', q === b); }); } }); b.innerHTML = `<svg viewBox="-2 -5 34 32"><path d="M${Array.from({ length: 25 }, (_, i) => `${(i / 24 * 30).toFixed(1)} ${(22 - 20 * fn(i / 24)).toFixed(1)}`).join('L')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${n}</span>`; return b; }));
  cxMov.replaceChildren(grupo({ titulo: 'Escolha o filme', icone: 'movimento', chave: 'icones.filmes', basico: [h('div', { class: 'ic-minis' }, FILMES.map((x, i) => h('button', { type: 'button', class: x.id === M.id ? 'on' : '', 'aria-pressed': x.id === M.id, title: x.frase, onclick: () => { tempo = 0; tocando = true; st.mov = { ...mov(), id: x.id }; guardar(); pintarMov(); tela?.estado(); } }, minis[i].c, h('span', {}, x.nome)))), nota(f.frase + (f.laco ? '. Repete sem emenda.' : '.'))] }),
    grupo({ titulo: 'Ajustar o movimento', icone: 'tempo', chave: 'icones.mov', basico: [sl('Duração', 'dur', 1, 30, 0.5, s), sl('Tamanho do ícone', 'escala', 50, 150, 5, pct), tem('angulo') ? sl('Inclinação', 'angulo', -45, 45, 1, grau) : null, M.id === 'mosaico' ? null : campo('Fundo', chips(FUNDOS, o.fundo, (v) => ajMov('fundo', v))), tem('nome') ? campo('Nome do ícone', segmentado({ nao: 'Sem nome', sim: 'Com nome' }, o.nome ? 'sim' : 'nao', (v) => ajMov('nome', v === 'sim'))) : null].filter(Boolean),
      fino: [campo('Ritmo', curvas), tem('ordem') && M.quem !== 'um' ? campo('Ordem de entrada', chips(ORDENS, o.ordem, (v) => ajMov('ordem', v))) : null, tem('intervalo') && M.quem !== 'um' ? sl('Intervalo entre ícones', 'intervalo', 0, 400, 10, (v) => v + ' ms') : null, tem('pausa') ? sl('Pausa no fim', 'pausa', 0, 5, 0.25, s) : null, sl('Rastro de movimento', 'rastro', 0, 360, 10, (v) => v ? v + '°' : 'sem'),
        h('button', { type: 'button', class: 'k-fino', onclick: () => { const q = { ...mov().aj }; delete q[mov().id]; st.mov = { ...mov(), aj: q }; guardar(); pintarMov(); tela?.estado(); } }, 'Voltar ao original deste filme')].filter(Boolean) }),
    h('div', { style: 'padding-top:14px' }, pilula('Exportar este filme', { icone: 'baixar', aoClicar: () => exportar('filme') })));
}
const urlSVG = (t) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t);
async function usarLogo(id, nome, texto) {
  try {
    const r = lerLogo(texto); st.logo = { id, nome, svg: texto }; st.base = r.fam; st.leitura = r.leitura; st.doLogo = r.cores; st.aj = {}; semExtras(); const c = r.cores.find((x) => contraste(x, st.fundo) >= 3); if (c) st.cor = c; const d = r.cores.find((x) => x !== st.cor); if (d && contraste(d, st.fundo) > 1.15) st.cor2 = d;
    espia = null; mudou(); pintarLogo(); pintarFamilias(); pintarAjustes(); pintarCor();
  } catch (e) { aviso(e.message || 'Não consegui ler este logo.'); }
}
function pintarLogo() {
  const arq = h('input', { type: 'file', accept: '.svg,image/svg+xml', hidden: true, onchange: async () => { const a = arq.files[0]; if (a) receber(a); } });
  const todos = [...LOGOS.salvos(), ...LOGOS.EXEMPLOS.slice(0, 2)].slice(0, 6), fila = h('div', { class: 'ic-logos' });
  todos.forEach(async (l) => { const b = h('button', { type: 'button', title: l.nome, 'aria-label': 'Usar o logo ' + l.nome, class: st.logo?.id === l.id ? 'on' : '' }); fila.append(b); const t = await LOGOS.svgDe(l.id); if (t) { b.append(h('img', { src: urlSVG(t), alt: '' })); b.onclick = () => { LOGOS.definirAtual(l.id); usarLogo(l.id, l.nome, t); }; } });
  cxLogo.replaceChildren(grupo({ titulo: 'Logo', icone: 'logo', chave: 'icones.logo', basico: [
    h('div', { class: 'ic-logo' }, h('button', { type: 'button', title: 'Trocar o logo', 'aria-label': 'Subir o logo em SVG', onclick: () => arq.click() }, st.logo ? h('img', { src: urlSVG(st.logo.svg), alt: '' }) : h('span', { style: 'color:#111;font-size:22px' }, '+')), h('div', {}, h('b', {}, st.logo?.nome || 'Suba o logo em SVG'), nota(st.logo ? 'As famílias abaixo saem deste traço.' : 'A família nasce do traço dele. Pode soltar o arquivo aqui.')), arq), fila],
    fino: st.leitura ? [h('dl', { class: 'ic-leitura' }, st.leitura.map(([a, b, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, b, h('small', {}, c)))))] : [] }));
}
async function receber(a) { if (!/svg/i.test(a.type + a.name)) return aviso('O logo precisa ser um arquivo SVG.'); const t = await a.text(), nome = a.name.replace(/\.svg$/i, ''); try { lerLogo(t); } catch (e) { return aviso(e.message); } const l = LOGOS.adicionar(nome, t); usarLogo(l?.id, nome, t); }

const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const noConj = (n) => st.conj.findIndex((o) => o.n === n);
function pintarBib() {
  const q = sem(busca.trim()), F = { ...PADRAO, esp: 1.75 }, P = { cor: 'currentColor', fundo: 'none', cor2: 'currentColor' }, grupos = new Map();
  for (const i of ICONES) { if (tipo === 'No conjunto' ? noConj(i[0]) < 0 : tipo !== 'Todos' && i[1] !== tipo) continue; if (q && !sem(i.slice(0, 3).join(' ')).includes(q)) continue; if (!grupos.has(i[1])) grupos.set(i[1], []); grupos.get(i[1]).push(i); }
  const out = [];
  for (const [c, l] of grupos) out.push(h('p', { class: 'ic-cat' }, c, h('button', { type: 'button', class: 'k-fino', onclick: () => { const t = l.every((i) => noConj(i[0]) >= 0); for (const i of l) { const j = noConj(i[0]); if (t && j >= 0) st.conj.splice(j, 1); else if (!t && j < 0) st.conj.push({ n: i[0], f: 0 }); } mudou(); pintarBib(); } }, l.every((i) => noConj(i[0]) >= 0) ? 'Tirar todos' : 'Pôr todos')), h('div', { class: 'ic-bib' }, l.map((i) => { const k = noConj(i[0]), b = h('button', { type: 'button', class: k >= 0 ? 'on' : '', 'aria-pressed': k >= 0, title: (k >= 0 ? 'Tirar ' : 'Pôr ') + i[0], onclick: () => { const j = noConj(i[0]); if (j >= 0) st.conj.splice(j, 1); else st.conj.push({ n: i[0], f: 0 }); if (vista !== 'filme' && vista !== 'conjunto') { vista = 'conjunto'; vistas.definir(vista); } mudou(); clearTimeout(pintarBib.r); pintarBib.r = setTimeout(pintarFamilias, 200); b.classList.toggle('on', j < 0); b.setAttribute('aria-pressed', j < 0); contar(); } });
    b.innerHTML = `<i>${svgIc({ n: i[0], f: k >= 0 ? st.conj[k].f : 0 }, F, P)}</i><span>${i[0]}</span>`; return b; })));
  if (!out.length) out.push(nota('Nenhum ícone com essa palavra. Você pode trazer o seu em SVG, no fim da lista.')); cxBib.replaceChildren(...out); contar();
}
let contador; const contar = () => { if (contador) contador.textContent = st.conj.length + (st.conj.length === 1 ? ' ícone no conjunto' : ' ícones no conjunto'); };
function abaIcones() {
  const inp = h('input', { type: 'search', placeholder: 'Buscar: café, telefone, escudo…', 'aria-label': 'Buscar ícone', value: busca, oninput: () => { busca = inp.value; pintarBib(); } }); contador = h('span');
  const tipos = ['Todos', 'No conjunto', ...new Set(ICONES.map((i) => i[1]))], fx = h('div', { class: 'ic-tipos' }, tipos.map((t) => h('button', { type: 'button', class: 'chip' + (t === tipo ? ' on' : ''), onclick: (e) => { tipo = t; fx.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); pintarBib(); } }, t)));
  const arq = h('input', { type: 'file', accept: '.svg,image/svg+xml', multiple: true, hidden: true, onchange: () => trazer([...arq.files]) });
  return [h('div', { class: 'ic-busca' }, h('div', { class: 'k-busca' }, icoKit('busca'), inp), fx),
    grupo({ titulo: 'Conjuntos prontos', icone: 'estilo', chave: 'icones.pac', aberto: true, basico: [nota('Comece por um e troque o que quiser na lista.'), h('div', { class: 'chips' }, Object.keys(PACOTES).map((k) => h('button', { type: 'button', class: 'chip', onclick: () => { st.conj = doPacote(k); aberto = 0; if (vista === 'zoom') { vista = 'conjunto'; vistas.definir(vista); } mudou(); pintarBib(); pintarFamilias(); aviso(`Conjunto ${k} no palco. Desfazer volta ao anterior.`); } }, k)))] }),
    h('div', { style: 'display:flex;justify-content:space-between;align-items:center;color:var(--k-cinza);font-size:12px;padding-top:10px;border-top:1px solid var(--k-linha)' }, contador, h('button', { type: 'button', class: 'k-fino', onclick: () => { st.conj = []; mudou(); pintarBib(); } }, 'Esvaziar')),
    cxBib = h('div'), h('div', { style: 'margin-top:16px;display:grid;gap:8px' }, pilula('Trazer ícone em SVG', { aoClicar: () => arq.click() }), nota('Precisa ser desenhado em linha (traço). Ele entra na mesma família.'), arq)];
}
async function trazer(fs) {
  for (const a of fs) { try {
    const s = new DOMParser().parseFromString(await a.text(), 'image/svg+xml').querySelector('svg'), vb = (s.getAttribute('viewBox') || `0 0 ${parseFloat(s.getAttribute('width')) || 24} ${parseFloat(s.getAttribute('height')) || 24}`).split(/[\s,]+/).map(Number), k = 24 / Math.max(vb[2], vb[3]); const ds = [];
    for (const e of s.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line')) { if (e.closest('defs,clipPath,mask')) continue; const tr = [...(function* () { for (let x = e; x && x !== s; x = x.parentElement) yield x; })()].some((x) => x.hasAttribute('transform')); if (tr) throw Error('tem transformações; simplifique antes de exportar'); const w = e.closest('[stroke]') || (/stroke\s*:/.test(e.getAttribute('style') || '') ? e : null); if (!w || w.getAttribute('stroke') === 'none') continue;
      const d = e.tagName === 'line' ? `M${e.getAttribute('x1') || 0} ${e.getAttribute('y1') || 0}L${e.getAttribute('x2') || 0} ${e.getAttribute('y2') || 0}` : dDoElemento(e), X = (v) => (v - vb[0]) * k + (24 - vb[2] * k) / 2, Y = (v) => (v - vb[1]) * k + (24 - vb[3] * k) / 2;
      for (const u of lerD(d)) ds.push(`M${X(u.segs[0].x0)} ${Y(u.segs[0].y0)}` + u.segs.map((g) => g.reta ? `L${X(g.x3)} ${Y(g.y3)}` : `C${X(g.x1)} ${Y(g.y1)} ${X(g.x2)} ${Y(g.y2)} ${X(g.x3)} ${Y(g.y3)}`).join('') + (u.fechado ? 'Z' : '')); }
    if (!ds.length) throw Error('não tem linhas, só áreas preenchidas'); st.meus.push({ nome: a.name.replace(/\.svg$/i, ''), d: ds }); st.conj.push({ m: st.meus.length - 1, f: 0 });
  } catch (e) { aviso(`${a.name}: ${e.message}.`); } } mudou(); contar();
}
function campoCor(nome, k, auto) {
  const val = () => st[k] || auto(), livre = auto && st[k] ? h('button', { type: 'button', class: 'k-fino', onclick: () => { st[k] = undefined; mudou(); pintarCor(); pintarFamilias(); } }, 'Voltar ao automático') : null;
  const c = h('input', { type: 'color', value: val(), 'aria-label': nome }), t = h('input', { type: 'text', value: val().toUpperCase(), maxlength: 7, 'aria-label': nome + ' em HEX' }); const por = (v) => { st[k] = v.toLowerCase(); c.value = st[k]; t.value = v.toUpperCase(); pontos(); mudou(); selo(); clearTimeout(por.r); por.r = setTimeout(pintarFamilias, 120); };
  c.oninput = () => por(c.value); t.onchange = () => { const v = '#' + t.value.replace(/[^0-9a-f]/gi, ''); if (/^#[0-9a-f]{6}$/i.test(v)) por(v); else t.value = val().toUpperCase(); };
  const fx = h('div', { class: 'ic-cores' }), pontos = () => fx.replaceChildren(...[...new Set([...st.doLogo, ...CORES.lista(), '#ffffff', '#f4f1ea', '#111110'].map((v) => String(v.hex || v).toLowerCase()))].slice(0, 12).map((v) => h('button', { type: 'button', style: 'background:' + v, title: v.toUpperCase(), 'aria-label': `${nome} ${v}`, class: v === st[k] ? 'on' : '', onclick: () => por(v) }))); pontos();
  return h('div', { class: 'ic-cor' }, h('div', {}, nome, c, t), fx, livre);
}
let cxSelo; const selo = () => { if (!cxSelo) return; const F = atual(), cx = F.caixa && F.caixa !== 'sem' && F.miolo !== 'moldura', c = cx ? contraste((F.miolo || 'cheio') === 'cheio' && st.corDentro || st.fundo, st.corCaixa || st.cor) : contraste(st.cor, st.fundo); cxSelo.textContent = `Contraste ${cx ? 'dentro da caixa ' : ''}${c.toFixed(1).replace('.', ',')}: ` + (c >= 4.5 ? 'lê bem em qualquer tamanho.' : c >= 3 ? 'bom para ícones, fraco para textos.' : 'fraco, o ícone some no fundo.'); };
function combinacoes() {
  const m = [...new Set([...st.doLogo, ...CORES.lista().map((v) => String(v.hex || v).toLowerCase())])].filter((c) => /^#[0-9a-f]{6}$/.test(c)).slice(0, 6), out = [], poe = (a, b, c) => { if (a !== b && contraste(a, b) >= 3 && !out.some((x) => x[0] === a && x[1] === b)) out.push([a, b, c]); };
  for (const a of m) { const c = m.find((x) => x !== a && contraste(x, '#ffffff') > 1.3) || D.misturar(a, '#ffffff', 0.55); poe(a, '#ffffff', c); poe('#ffffff', a, c); poe(a, D.misturar(a, '#ffffff', 0.9), c); }
  for (const x of [['#111110', '#f4f1ea', '#ff6b5e'], ['#1d3b2a', '#dfe8c9', '#e8a13a'], ['#f5efe0', '#1f2a5c', '#ff8c69'], ['#5b2be0', '#f1edff', '#ff9a5c'], ['#7a1f2b', '#f7ded6', '#e0a100'], ['#c6ff4d', '#141414', '#8a8a86']]) poe(...x); return out.slice(0, 15);
}
const semExtras = () => { st.corCaixa = st.corDentro = st.corSombra = undefined; };
function extras() {   // só aparecem quando o estilo usa
  const F = atual(), em = F.caixa && F.caixa !== 'sem', out = []; if (em) { out.push(campoCor('Caixa', 'corCaixa', () => st.cor)); if ((F.miolo || 'cheio') === 'cheio') out.push(campoCor('Dentro da caixa', 'corDentro', () => st.fundo)); }
  if (F.sombraX || F.sombraY || (em && F.sombra && F.sombra !== 'sem')) out.push(campoCor('Sombra', 'corSombra', () => D.misturar(st.fundo, st.cor, 0.24))); return out;
}
function pintarCor() {
  cxSelo = nota(''); cxCor.replaceChildren(grupo({ titulo: 'Combinações', icone: 'estilo', chave: 'icones.comb', basico: [h('div', { class: 'ic-comb' }, combinacoes().map(([a, b, c]) => h('button', { type: 'button', title: 'Usar esta combinação', 'aria-label': `Ícone ${a}, fundo ${b}, segunda ${c}`, style: `background:${b}`, onclick: () => { st.cor = a; st.fundo = b; st.cor2 = c; semExtras(); mudou(); pintarCor(); pintarFamilias(); } }, h('i', { style: 'background:' + a }), h('i', { style: 'background:' + c }))))] }), grupo({ titulo: 'Cores', icone: 'cor', chave: 'icones.cor', basico: [campoCor('Ícone', 'cor'), campoCor('Fundo', 'fundo'), campoCor('Segunda cor', 'cor2'), ...extras(), cxSelo,
    pilula('Trocar ícone e fundo', { aoClicar: () => { [st.cor, st.fundo] = [st.fundo, st.cor]; mudou(); pintarCor(); pintarFamilias(); } })].filter(Boolean) }),
  grupo({ titulo: 'Palco', icone: 'grade', chave: 'icones.palco', basico: [h('label', { class: 'liga' }, h('input', { type: 'checkbox', checked: st.nomes, onchange: (e) => { st.nomes = e.target.checked; mudou(); } }), 'Mostrar os nomes')] })); selo();
}
function montarPainel() {
  pn = painel($('#painel'), { chave: 'icones2', busca: false, abas: [['icones', 'Ícones'], ['estilo', 'Estilo'], ['ajustar', 'Ajustar'], ['cor', 'Cor'], ['mov', 'Movimento']] });
  cxLogo = h('div'); cxFam = h('div', { class: 'ic-fams' }); cxAj = h('div'); cxCor = h('div'); cxMov = h('div');
  pn.aba('icones').append(...abaIcones()); pn.aba('estilo').append(cxLogo, grupo({ titulo: 'Escolha o estilo', icone: 'estilo', chave: 'icones.fam', basico: [cxFam, pilula('Ajustar este estilo', { icone: 'ajustar', aoClicar: () => irAba('ajustar') })] })); pn.aba('ajustar').append(cxAj); pn.aba('cor').append(cxCor); pn.aba('mov').append(cxMov);
  // a aba Movimento põe o palco em filme; as outras voltam ao conjunto; Cor deixa como está
  document.querySelectorAll('#painel .k-abas button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k; if (k === 'mov') { if (vista !== 'filme') { tempo = 0; irPara('filme'); } } else if (k !== 'cor' && vista === 'filme') irPara('conjunto'); }));
  if (document.querySelector('#painel .k-abas .on')?.dataset.k === 'mov') vista = 'filme'; else if (vista === 'filme' && document.querySelector('#painel .k-abas .on')?.dataset.k !== 'cor') vista = 'conjunto';
  pintarLogo(); pintarFamilias(); pintarAjustes(); pintarBib(); pintarCor(); pintarMov();
}

// ---------------- exportar
const enc = (s) => new TextEncoder().encode(s), nomeArq = (o) => sem(item(o).nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const png = (o, lado, m = 0, fundo = false) => new Promise((ok) => { const c = document.createElement('canvas'), g = c.getContext('2d'), k = lado / (24 + 2 * m); c.width = c.height = lado; if (fundo) { g.fillStyle = st.fundo; g.fillRect(0, 0, lado, lado); } D.noCanvas(g, forma(o), atual(), paleta(), m * k, m * k, 24 * k); c.toBlob(async (b) => ok(new Uint8Array(await b.arrayBuffer()))); });
// um arquivo com todos os ícones como componentes; a cor principal segue a prop color
function componenteReact(nomes) {
  const jsx = (t) => t.replace(/\b(stroke|fill|stop|clip)-([a-z])([a-z]*)=/g, (_, a, b, c) => a + b.toUpperCase() + c + '='), cor = st.cor.toLowerCase();
  return `// Ícones ${st.logo?.nome || ''}\n// Uso: <${nomes[0][1]} size={32} color="${cor}" />\n\n` + nomes.map(([o, n]) => `export function ${n}({ size = 24, color = '${cor}', ...props }) {\n  return (\n    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" color={color} {...props}>${jsx(miolo(o, atual())).replaceAll(`"${cor}"`, '"currentColor"')}</svg>\n  );\n}\n`).join('\n');
}
function posicoes() { const n = st.conj.length, c = Math.ceil(Math.sqrt(n * 1.4)), s = 72; return { W: c * s + 48, H: Math.ceil(n / c) * s + 48, L: 36, em: (i) => [24 + (i % c) * s + 18, 24 + Math.floor(i / c) * s + 18] }; }
const pranchaSVG = () => { const p = posicoes(); return `<svg xmlns="http://www.w3.org/2000/svg" width="${p.W}" height="${p.H}" viewBox="0 0 ${p.W} ${p.H}" fill="none"><rect id="fundo" width="${p.W}" height="${p.H}" fill="${st.fundo}"/>${st.conj.map((o, i) => { const [x, y] = p.em(i); return `<g id="${nomeArq(o)}" transform="translate(${x} ${y}) scale(${p.L / 24})">${miolo(o, atual(), paleta(), true)}</g>`; }).join('')}</svg>`; };
function pranchaPDF() {
  const p = posicoes(), n = (v) => v.toFixed(3), tri = (x) => [1, 3, 5].map((i) => (parseInt(x.slice(i, i + 2), 16) / 255).toFixed(4)).join(' '), rgb = (x) => tri(x) + ' rg\n', sh = new Map(), de = (d) => lerD(d).map((s) => s.segs.map((g, i) => (i ? '' : `${n(g.x0)} ${n(g.y0)} m\n`) + (g.reta ? `${n(g.x3)} ${n(g.y3)} l\n` : `${n(g.x1)} ${n(g.y1)} ${n(g.x2)} ${n(g.y2)} ${n(g.x3)} ${n(g.y3)} c\n`)).join('') + 'h\n').join('');
  let c = rgb(st.fundo) + `0 0 ${p.W} ${p.H} re f\n`; st.conj.forEach((o, i) => { const [x, y] = p.em(i), k = p.L / 24, r = D.pintado(forma(o), atual(), paleta(), true); c += `q ${n(k)} 0 0 ${n(-k)} ${n(x)} ${n(p.H - y)} cm\n`;
    for (const q of r.partes) { if (!q.d) continue; const z = q.fora ? q.enc : r.k * r.enc, m = 12 - 12 * z + (q.fora ? q.dx : r.dx); c += `q ${n(z)} 0 0 ${n(z)} ${n(m)} ${n(m)} cm\n`; if (typeof q.tinta === 'string') c += rgb(q.tinta) + de(q.d) + 'f\n'; else { const ch = JSON.stringify(q.tinta); if (!sh.has(ch)) { const g = D.degrade(q.tinta); sh.set(ch, `<</ShadingType 2/ColorSpace/DeviceRGB/Coords[${n(g.x1)} ${n(g.y1)} ${n(g.x2)} ${n(g.y2)}]/Function<</FunctionType 2/Domain[0 1]/C0[${tri(q.tinta.de)}]/C1[${tri(q.tinta.para)}]/N 1>>/Extend[true true]>>`); } c += de(q.d) + `W n /S${[...sh.keys()].indexOf(ch)} sh\n`; } c += 'Q\n'; } c += 'Q\n'; });
  const ob = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${p.W} ${p.H}]/Contents 4 0 R/Resources<</Shading<<${[...sh.values()].map((v, i) => `/S${i} ${v}`).join('')}>>>>>>`, `<</Length ${c.length}>>stream\n${c}endstream`]; let s = '%PDF-1.4\n'; const pos = ob.map((o, i) => { const a = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return a; }), x = s.length;
  return enc(s + `xref\n0 5\n0000000000 65535 f \n${pos.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 5/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
}
const cfgFilme = (lado = 1080, fps = 30, extra = {}) => { const M = mov(), [W, H] = PROP[M.prop], C = elenco(), o = opc(); return { W, H, duracao: total(M.id, o), fps, lado, desenhar: (g, t) => cenaBorrada(g.c, W, H, t, M.id, C, o, { fps, amostras: 12 }), ...extra }; };
export { cena, trazer, receber, cfgFilme, mov, st };
export async function pacote(op) {
  const out = [], usados = {}, nomes = [], m = +op.margem || 0; for (const o of st.conj) { let nome = nomeArq(o) || 'icone'; usados[nome] = (usados[nome] || 0) + 1; if (usados[nome] > 1) nome += '-' + usados[nome];
    nomes.push([o, nome.replace(/(^|-)([a-z0-9])/g, (_, a, b) => b.toUpperCase()).replace(/^(?=\d)/, 'Icone')]);
    if (op.traco) out.push({ nome: `svg-editavel/${nome}.svg`, dados: enc(arquivoSVG(o, false, m)) }); if (op.contorno) out.push({ nome: `svg-contorno/${nome}.svg`, dados: enc(arquivoSVG(o, true, m)) }); if (op.site) out.push({ nome: `svg-animado/${nome}.svg`, dados: enc(svgAnimado(forma(o), atual(), paleta(), miolo(o, atual()))) }); if (op.png) for (const t of [64, 256, 1024]) out.push({ nome: `png/${t}/${nome}.png`, dados: await png(o, t, m) }); if (op.pngFundo) for (const t of [256, 1024]) out.push({ nome: `png-com-fundo/${t}/${nome}.png`, dados: await png(o, t, m, true) }); }
  if (op.prancha) out.push({ nome: 'prancha.svg', dados: enc(pranchaSVG()) }, { nome: 'prancha.pdf', dados: pranchaPDF() }); if (op.react && nomes.length) out.push({ nome: 'icones.jsx', dados: enc(componenteReact(nomes)) }); return zipar(out);
}
function exportar(aba = vista === 'filme' ? 'filme' : 'arquivos') {
  if (!st.conj.length) return aviso('Escolha pelo menos um ícone.');
  const op = { traco: true, contorno: true, png: true, prancha: true, pngFundo: false, site: false, react: false, margem: 0 }, sai = { lado: '1080', fps: '30' }, nome = 'icones-' + (sem(st.logo?.nome || 'marca').replace(/[^a-z0-9]+/g, '-')), liga = (k, t, d) => h('label', { class: 'liga' }, h('input', { type: 'checkbox', checked: op[k], onchange: (e) => { op[k] = e.target.checked; } }), h('span', {}, t, h('br'), h('small', {}, d)));
  let parar = false, ocupado = false; const antes = tocando; if (vista === 'filme') tocar(false); const fechar = () => { parar = true; m.remove(); removeEventListener('keydown', esc); if (vista === 'filme' && antes) tocar(true); }, esc = (e) => { if (e.key === 'Escape') fechar(); }, bar = h('div', { class: 'progresso', hidden: true }, h('i')), msg = h('p', { class: 'nota exp-msg', role: 'status' }), prog = (v) => { bar.hidden = false; bar.firstChild.style.width = v * 100 + '%'; };
  const faz = (f) => async () => { if (ocupado) return; ocupado = true; msg.textContent = 'Preparando…'; try { await f(); msg.textContent = 'Pronto. O arquivo foi para Downloads.'; } catch (e) { console.error(e); msg.textContent = 'Não deu certo: ' + e.message; } ocupado = false; bar.hidden = true; };
  const cfg = () => cfgFilme(+sai.lado, +sai.fps, { aoProgresso: prog, cancelado: () => parar }), nf = nome + '-' + mov().id, corpo = h('div', { class: 'ic-exp' });
  const pinta = (a) => corpo.replaceChildren(...(a === 'arquivos' ? [h('div', { class: 'ic-ops' }, liga('traco', 'SVG editável', 'Linhas vivas: dá para mudar a espessura no Illustrator ou Figma'), liga('contorno', 'SVG em contorno', 'Traço já expandido, pronto para o cliente'), liga('png', 'PNG sem fundo', '64, 256 e 1024 px'), liga('pngFundo', 'PNG com fundo', 'Na cor de fundo escolhida, 256 e 1024 px'), liga('prancha', 'Prancha', 'Todos juntos em PDF e SVG'), liga('site', 'SVG animado', 'O ícone se desenha sozinho quando a página abre, para usar em site'), liga('react', 'Componente React', 'Um arquivo .jsx com todos, para o programador')), deslizante('Margem em volta', { min: 0, max: 8, passo: 0.5, valor: op.margem, formato: px, aoMudar: (v) => { op.margem = v; } }),
    pilula(`Baixar ${st.conj.length} ${st.conj.length === 1 ? 'ícone' : 'ícones'} (.zip)`, { prim: true, icone: 'baixar', aoClicar: faz(async () => { if (!Object.values(op).some((v) => v === true)) throw Error('marque um formato'); baixar(await pacote(op), nome + '.zip'); }) })]
    : [nota(`${FILME.get(mov().id).nome}, ${mov().prop}, ${total(mov().id, opc()).toFixed(1).replace('.', ',')} s. Para trocar, use a aba Movimento.`), campo('Tamanho', segmentado({ 1080: '1080', 2160: '4K' }, sai.lado, (v) => { sai.lado = v; })), campo('Quadros por segundo', segmentado({ 30: '30', 60: '60' }, sai.fps, (v) => { sai.fps = v; })), pilula('Baixar em MP4', { prim: true, icone: 'baixar', aoClicar: faz(async () => { const r = await video(cfg()); if (r) baixar(r.blob, `${nf}.${r.ext}`); }) }),
      h('div', { class: 'ic-outros' }, pilula('GIF', { titulo: '540 px, 15 quadros por segundo', aoClicar: faz(async () => { const b = await gif({ ...cfgFilme(540, 15), fps: 15, lado: 540, aoProgresso: prog, cancelado: () => parar }); if (b) baixar(b, nf + '.gif'); }) }), pilula('Quadro atual', { titulo: 'PNG do instante parado na linha do tempo', aoClicar: faz(async () => { const c = cfg(), k = c.lado / Math.min(c.W, c.H), q = document.createElement('canvas'); q.width = c.W * k; q.height = c.H * k; const g = q.getContext('2d'); g.scale(k, k); cena(g, c.W, c.H, tempo, mov().id, elenco(), opc()); baixar(await new Promise((ok) => q.toBlob(ok)), nf + '.png'); }) }),
        pilula('PNGs sem fundo', { titulo: 'Um PNG transparente por quadro, para After Effects ou Premiere', aoClicar: faz(async () => { const c = cfg(), C = elenco(), o = opc(), id = mov().id; const z = await sequencia({ ...c, nome: nf, desenharVazado: (g, t) => { g.c.save(); g.c.setTransform(1, 0, 0, 1, 0, 0); g.c.clearRect(0, 0, 9999, 9999); g.c.restore(); cena(g.c, c.W, c.H, t, id, C, o, true); } }); if (z) baixar(z, nf + '-quadros.zip'); }) }))]));
  const m = h('div', { class: 'modal', onclick: (e) => { if (e.target === m) fechar(); } }, h('div', { class: 'folha', role: 'dialog', 'aria-label': 'Exportar' }, h('h2', {}, 'Exportar', h('button', { type: 'button', 'aria-label': 'Fechar', onclick: fechar }, '✕')), segmentado({ arquivos: 'Ícones', filme: 'Filme' }, aba, pinta), corpo, bar, msg)); pinta(aba);
  document.body.append(m); addEventListener('keydown', esc);
}

btRefazer.classList.add('ic-largo'); $('#cab').append(btVoltar, btRefazer, pilula('Exportar', { prim: true, icone: 'baixar', aoClicar: () => exportar() })); pintarHist();
montarPainel(); pintar();
new ResizeObserver(() => { if (vista === 'conjunto') pintar(); }).observe(palco);
addEventListener('keydown', (e) => { if (e.target.closest?.('input[type=text],input[type=search],textarea')) return; const m = e.metaKey || e.ctrlKey; if (m && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? voltar(futuro, passado) : voltar(passado, futuro); } else if (vista === 'filme' && !m && !document.querySelector('.modal')) { if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); tocar(!tocando); } else if (mov().quem === 'um' && /^Arrow(Left|Right)$/.test(e.key) && e.target.type !== 'range') { const N = st.conj.length; aberto = (aberto + (e.key === 'ArrowRight' ? 1 : N - 1)) % N; pintar(); } } else if (vista === 'zoom' && !m) { const N = st.conj.length; if (e.key === 'ArrowRight') { aberto = (aberto + 1) % N; pintar(); } else if (e.key === 'ArrowLeft') { aberto = (aberto - 1 + N) % N; pintar(); } else if (e.key === 'Escape') irPara('conjunto'); } });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => { e.preventDefault(); const a = [...e.dataTransfer.files]; if (a[0]) receber(a[0]); });
if (!st.logo) { const id = LOGOS.atual() || LOGOS.EXEMPLOS[0].id, t = await LOGOS.svgDe(id); if (t) usarLogo(id, [...LOGOS.salvos(), ...LOGOS.EXEMPLOS].find((l) => l.id === id)?.nome || 'Logo', t); }
