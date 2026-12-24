// Chanfro no padrão do kit (2026-12-15): botão Animar, logos compartilhados do hub (o do Edson primeiro).
import { svg as icone, doisLados } from '../comum/kit.js?v=2';
import { LOGOS } from '../comum/logos.js';

const $ = (s) => document.querySelector(s);
const esperar = () => new Promise((ok) => { const t = () => (window.chanfro?.app?.ui?.refletir ? ok(window.chanfro) : setTimeout(t, 50)); t(); });
const ch = await esperar(), app = ch.app;

// ---- Animar: abre parado; o botão liga o movimento escolhido (ou o Giro)
const bt = $('#btnAnimar');
const animando = () => app.estado.anim.type !== 'nenhuma' || app.estado.anim.float;
let ultima = localStorage.getItem('chanfro.kit.anim') || 'giro';
function pintar() {
  const v = animando();
  bt.replaceChildren(icone(v ? 'parado' : 'play'), v ? 'Deixar parado' : 'Animar');
  bt.classList.toggle('on', v); document.body.classList.toggle('ch-parado', !v);
  if (app.estado.anim.type !== 'nenhuma') { ultima = app.estado.anim.type; localStorage.setItem('chanfro.kit.anim', ultima); }
}
bt.addEventListener('click', () => {
  if (animando()) app.definirVarios({ 'anim.type': 'nenhuma', 'anim.float': false });
  else { app.usarAnimacao(ultima); app.ui.ir('animacao'); }
  pintar();
});
const refletir = app.ui.refletir.bind(app.ui);
app.ui.refletir = (...a) => { const r = refletir(...a); pintar(); return r; };

// ---- Logos compartilhados
const grade = $('#gradeLogos');
let daBiblioteca = false;
const carregarSVG = app.carregarSVG.bind(app);
app.carregarSVG = async (texto, nome = 'logo.svg') => {
  const r = await carregarSVG(texto, nome);
  if (r !== false && !daBiblioteca) { const it = LOGOS.adicionar(nome.replace(/\.svg$/i, ''), texto); if (it) localStorage.setItem('chanfro.kit.logo', it.id); }
  return r;
};
async function usar(it) {
  const txt = it.svg || await LOGOS.svgDe(it.id); if (!txt) return;
  LOGOS.definirAtual(it.id); localStorage.setItem('chanfro.kit.logo', it.id); daBiblioteca = true;
  try { await app.carregarSVG(txt, it.nome + '.svg'); } finally { daBiblioteca = false; }
  desenhar();
}
function desenhar() {
  const nomeAtual = app.estado.content?.name || '';
  $('#arquivoAtual').hidden = [...LOGOS.EXEMPLOS, ...LOGOS.salvos()].some((it) => it.nome + '.svg' === nomeAtual); // já está marcado na grade
  grade.replaceChildren(...[...LOGOS.EXEMPLOS, ...LOGOS.salvos()].map((it) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = it.nome;
    b.className = nomeAtual === it.nome + '.svg' ? 'on' : '';
    const img = new Image(); img.alt = it.nome; img.src = it.arquivo || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(it.svg);
    b.append(img); b.addEventListener('click', () => usar(it)); return b;
  }));
}
LOGOS.ouvir(desenhar); desenhar();

// primeiro acesso: troca a forma padrão pelo logo atual (ou o do Edson)
// e, depois, sempre que você escolheu ou subiu outro logo em outra ferramenta, abre com ele
const idAtual = LOGOS.atual();
if ((!localStorage.getItem('chanfro.kit.inicial') && app.estado.content?.type === 'preset') || (idAtual && idAtual !== localStorage.getItem('chanfro.kit.logo'))) {
  localStorage.setItem('chanfro.kit.inicial', '1');
  const id = idAtual;
  await usar(LOGOS.salvos().find((x) => x.id === id) || LOGOS.EXEMPLOS.find((x) => x.id === id) || LOGOS.EXEMPLOS[0]);
}
app.ui.listarProjetos?.(); pintar();

document.querySelectorAll('#ladoCorpo > .grupo').forEach((g) => {
  const t = g.querySelector('h4'), id = 'chanfro.fechado.' + t.textContent.trim(), seta = icone('seta'); seta.classList.add('k-seta'); t.append(seta);
  const guardado = localStorage.getItem(id); g.classList.toggle('fechado', guardado ? guardado === '1' : g.id === 'grupoProjetos');
  t.addEventListener('click', () => localStorage.setItem(id, g.classList.toggle('fechado') ? '1' : '0'));
});

// ---- Dois lados: à esquerda Logo · Cores · Formato; em tela estreita, a aba Base
doisLados((largo) => {
  $(largo ? '#lado' : '#ladoEstreito').append($('#ladoCorpo'));
  $('[data-ir="base"]').hidden = largo;
  if (largo && app.ui.aba === 'base') app.ui.ir('forma');
});

// ---- Cores da marca do hub: aparecem na cor base e no fundo; clique usa no último campo de cor mexido
import('../comum/cores.js').then(({ faixaCores, usarNoCampo }) => {
  // uma faixa só: vale para o último campo mexido (objeto ou fundo); sem nenhum, para o objeto
  const campo = $('input[data-bind="material.color"]');
  const usar = (c) => { if (usarNoCampo(c)) return; campo.value = c; campo.dispatchEvent(new Event('input', { bubbles: true })); campo.dispatchEvent(new Event('change', { bubbles: true })); };
  $('#grupoCores').append(faixaCores({ aoUsar: usar, atual: () => campo.value }));
});

// ---- Câmera (2026-12-15): miniaturas das vistas prontas, teclas 1–9 e predefinições de foco
import('./js/scene.js').then(({ VISTAS }) => {
  // miniatura: uma placa (o logo) vista daquele ângulo
  const mini = (v) => {
    const az = v.az * Math.PI / 180, el = v.el * Math.PI / 180, k = (v.z ? 1.45 : 1);
    const P = (x, y, z) => { // gira em y (az) e em x (el), projeção simples
      const x1 = x * Math.cos(az) - z * Math.sin(az), z1 = x * Math.sin(az) + z * Math.cos(az);
      const y1 = y * Math.cos(el) - z1 * Math.sin(el), z2 = y * Math.sin(el) + z1 * Math.cos(el);
      return [32 + x1 * 17 * k, 24 - y1 * 17 * k, z2];
    };
    const w = 1, h = 1, d = 0.28, V = [[-w, -h, d], [w, -h, d], [w, h, d], [-w, h, d], [-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d]].map((p) => P(...p));
    const F = [[[0, 1, 2, 3], '#f2f2f2'], [[4, 5, 6, 7], '#9a9a9a'], [[1, 5, 6, 2], '#c4c4c4'], [[0, 4, 7, 3], '#c4c4c4'], [[3, 2, 6, 7], '#dedede'], [[0, 1, 5, 4], '#7a7a7a']];
    const prof = (f) => f[0].reduce((s, i) => s + V[i][2], 0) / 4;
    return `<svg viewBox="0 0 64 48">${F.sort((a, b) => prof(a) - prof(b)).map(([f, c]) => `<polygon points="${f.map((i) => V[i].slice(0, 2).join(',')).join(' ')}" fill="${c}" stroke="#0b0b0b" stroke-width=".6" stroke-linejoin="round"/>`).join('')}</svg>`;
  };
  document.querySelectorAll('#vistasPainel [data-vista]').forEach((b) => { const v = VISTAS[b.dataset.vista]; const s = b.querySelector('.vt'); if (v && s) s.innerHTML = mini(v); });
  const ordem = [...document.querySelectorAll('#vistasPainel [data-vista]')].map((b) => b.dataset.vista);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    const n = Number(e.key); if (n >= 1 && n <= 9 && ordem[n - 1]) { e.preventDefault(); app.usarVista(ordem[n - 1]); }
  });
});
// (foco e desfoque saíram do Efeito 3D em 2026-12-15, a pedido do Edson; o motor continua em js/scene.js)
