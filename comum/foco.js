// Apresentar e Guia (2026-12-15): iguais em todas as ferramentas do hub.
// · Apresentar (tecla P): só a prévia na janela inteira, ainda dá para mexer (girar o 3D, arrastar). Esc sai.
// · Guia: janela de boas-vindas da ferramenta e depois um tour que destaca cada parte da tela.
// Basta incluir <script type="module" src="…/comum/foco.js">: ele acha o cabeçalho, o palco e os botões sozinho.

const $ = (s, r = document) => r.querySelector(s);
const ICO = {
  apresentar: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1.8" y="2.8" width="12.4" height="8.4" rx="1.6"/><path d="M5.5 14h5M8 11.2V14"/></svg>',
  guia: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.2"/><path d="M6.3 6.2a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1M8 11.3v.1"/></svg>',
  x: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  ponto: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5v2M8 11.5v2M2.5 8h2M11.5 8h2"/><circle cx="8" cy="8" r="2.2"/></svg>',
};

const ferr = $('nav.apps')?.dataset.atual || $('[data-hub]')?.dataset.hub || document.body.dataset.ferramenta || 'hub';

// ---------------------------------------------------------------- textos do guia de cada ferramenta
const COMUM = {
  apps: ['Troque de ferramenta', 'O nome no topo abre a lista de todas. Atalho: ⌥ + número.'],
  modelos: ['Comece por um modelo', 'Modelos mostra tudo pronto de uma vez, já com o seu logo. Clique e ajuste a partir dele.'],
  lado: ['Comece pela esquerda', 'Logo, cores e formato ficam sempre aqui, na mesma ordem em todas as ferramentas.'],
  painel: ['Ajuste à direita', 'Aqui fica o que é próprio desta ferramenta. As abas separam os assuntos e “Ajuste fino” abre o resto.'],
  palco: ['A prévia', 'O quadro fica sempre do tamanho da tela: o zoom só aproxima. O tamanho muda em Formato.'],
  animar: ['Parado ou em movimento', 'A ferramenta abre parada. Animar liga o movimento para exportar vídeo.'],
  apresentar: ['Apresentar', 'Só a prévia na janela inteira, para mostrar ao cliente. Tecla P; Esc sai.'],
  exportar: ['Baixe o resultado', 'Imagem, vídeo ou vetor, no tamanho que você escolher.'],
};
const LOGO = 'Suba o seu logo (SVG): ele fica na biblioteca e aparece em todas as ferramentas';
const CORES = 'As cores da marca que você guarda valem em todas';
const GUIAS = {
  chanfro: { nome: 'Efeito 3D', desc: 'O logo vira peça 3D: chanfro, relevo, vidro, metal e estilos gráficos.', pontos: [LOGO, 'Gire a peça arrastando na prévia; a câmera tem vistas prontas e desfoque', 'Exporte imagem ou vídeo'],
    passos: { painel: ['Forma, material e luz', 'À direita você muda o volume, o material, a luz, a câmera e a animação. Na câmera há vistas prontas.'], palco: ['Mexa na peça', 'Arraste para girar, roda do mouse aproxima. O quadro não encolhe além da tela.'] } },
  grafo: { nome: 'Grafismos', desc: 'Texto, SVG, imagem ou desenho viram listras, pontos, op art e mais efeitos.', pontos: [LOGO, CORES, 'Exporte SVG, PNG ou vídeo'] },
  icones: { nome: 'Ícones', desc: 'Uma família de ícones no traço da marca, parada ou em movimento.', pontos: ['Ícones: monte o conjunto pela lista ou comece por um conjunto pronto', 'Logo e cores ficam à esquerda. Em Estilo, passe o mouse nos estilos para ver o conjunto mudar e clique no que gostar', 'Ajustar: cantos, ângulo do corte, tracejado, sombra, caixa e tudo o mais, separado por assunto. Gostou? Toque em Salvar meu estilo', 'Movimento: escolha um dos 14 filmes e exporte em MP4, GIF ou PNG sem fundo'],
    passos: { lado: ['Logo e cores', 'O traço do logo dá origem aos estilos. Logo e cores ficam sempre aqui, na mesma ordem em todas as ferramentas.'], painel: ['Quatro etapas', 'Ícones, Estilo, Ajustar e Movimento, nessa ordem. Dá para voltar quando quiser.'], palco: ['O resultado', 'Clique num ícone para ampliar e trocar a forma dele. Em Movimento, a barra de espaço toca e pausa.'] } },
  compasso: { nome: 'Construção do logo', desc: 'O grid e a construção do logo, parados ou em movimento.', pontos: [LOGO, 'Escolha a aplicação e as cores; a câmera tem vistas prontas e desfoque', 'Exporte MP4, GIF ou SVG'] },
  virada: { nome: 'Antes e depois', desc: 'O logo antigo vira o novo, âncora por âncora.', pontos: ['Escolha o Antes e o Depois na biblioteca de logos', 'A câmera passa pelas letras que mudaram, com desfoque', 'Exporte MP4, GIF ou SVG'] },
  vazado: { nome: 'Padrão', desc: 'Faixas, furos e chapas: padrões para impressão, corte e fachada.', pontos: ['Comece por um modelo (todos de uma vez em Modelos)', 'Linha, ponto e curva controlam o padrão; Esc ou Mover param de desenhar', 'Exporte SVG, PNG, DXF ou STL'],
    passos: { lado: ['Comece pela esquerda', 'Cores, formato, contorno e imagem de fundo ficam aqui. O padrão em si fica à direita.'] } },
  brandox: { nome: 'Pacote de marca', desc: 'Seus SVGs viram um pacote de logos organizado e pronto para o cliente.', pontos: [LOGO, 'Escolha as cores clicando na imagem ou use as cores da marca do hub', 'Baixe o ZIP com SVG, PNG, PDF e guia'],
    passos: { palco: ['Passo a passo', 'Marca e arquivos, Cores e Exportar: siga os passos no topo do cartão.'], painel: ['Resumo', 'Aqui fica o que vai no pacote.'] } },
  'color-match': { nome: 'Cor de fotos', desc: 'Iguala fotos e mockups a uma referência sem mexer na cor da marca.', pontos: ['Suba a referência e as fotos', 'Ajuste a força e o grão', 'Baixe em resolução total'] },
  hub: { nome: 'Ferramentas do estúdio', desc: 'Ferramentas de design para marcas.', pontos: ['Escolha uma ferramenta: cada cartão abre a bancada dela', LOGO, 'Baixe o resultado: imagem, vídeo, SVG ou PDF'],
    tour: [['#filtros', 'Ache pela etapa', 'O filtro separa em Criar, Apresentar e Entregar. A busca encontra pelo nome ou pelo formato. Tecla /.'], ['.grade', 'Abra uma ferramenta', 'Clique no cartão. Dentro, ⌥ + número troca de ferramenta.'], ['.fx-bt[data-fx=guia]', 'O guia está em todas', 'Cada ferramenta tem este botão com o guia dela.']] },
  fontes: { nome: 'Fontes', desc: 'Converte formatos, normaliza nomes, unifica famílias e extrai estáticas.', pontos: ['Solte as fontes', 'Escolha o que fazer com elas', 'Baixe o resultado'] },
  verifica: { nome: 'Verificar nome', desc: 'Procura marcas parecidas no INPI e estima a chance de registro.', pontos: ['Escreva até 5 nomes e conte o que o negócio faz', 'Confira as classes sugeridas e clique em Verificar', 'Leia as marcas parecidas e exporte o PDF. A nota é uma estimativa, não uma garantia'],
    passos: { painel: ['Nomes e ramo', 'Escreva os nomes e o que o negócio faz. As classes do INPI são sugeridas a partir daí.'], palco: ['O resultado', 'Aqui aparecem a nota, de onde ela vem, as marcas parecidas e o domínio. As análises anteriores também ficam aqui.'] } },
};
const G = GUIAS[ferr] || { nome: document.title.split('·')[0].trim(), desc: '', pontos: [] };

// ---------------------------------------------------------------- estilos (próprios, para valer até fora do kit)
const css = document.createElement('style');
css.textContent = `
.fx-bt { height: 40px; min-width: 40px; padding: 0 14px; border-radius: 999px; border: 0; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  background: #121212; color: #f2f2f2; font: 500 14px "DM Sans", system-ui, sans-serif; cursor: pointer; white-space: nowrap; flex: none; }
.fx-bt:hover { background: #1f1f1f; } .fx-bt svg { width: 16px; height: 16px; } .fx-bt.so { padding: 0; width: 40px; }
body.k-apresentando .k-palco, body.k-apresentando #palco { position: fixed !important; inset: 0 !important; z-index: 900 !important; margin: 0 !important;
  width: auto !important; height: auto !important; max-width: none !important; border: 0 !important; border-radius: 0 !important; background: #040404 !important; }
body.k-apresentando .k-area { background: #040404 !important; }
body.k-apresentando .k-flutua, body.k-apresentando .k-tempo, body.k-apresentando .p-dica, body.k-apresentando #meio,
body.k-apresentando #palco .regua, body.k-apresentando #palco .regua-canto, body.k-apresentando #palco .barra, body.k-apresentando .stage-bar { display: none !important; }
body.k-apresentando #palco .palco-rolagem { inset: 0 !important; }
body.k-apresentando #rodape, body.k-apresentando #erro, body.k-apresentando .vz-ov { display: none !important; }
.fx-sair { position: fixed; top: 16px; right: 16px; z-index: 950; height: 36px; padding: 0 8px 0 14px; border-radius: 999px; border: 0; display: inline-flex; align-items: center; gap: 8px;
  background: rgba(22,22,22,.9); backdrop-filter: blur(10px); color: #f2f2f2; font: 500 13px "DM Sans", sans-serif; cursor: pointer; opacity: .55; transition: opacity .2s; }
.fx-sair:hover { opacity: 1; } .fx-sair svg { width: 13px; height: 13px; }
.fx-sair kbd { font: 500 11px "DM Sans", sans-serif; padding: 2px 7px; border-radius: 6px; background: #2a2a2a; color: #b5b5b5; }
.fx-fundo { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,.6); display: grid; place-items: center; font-family: "DM Sans", system-ui, sans-serif; }
.fx-intro { width: min(440px, 92vw); padding: 22px; border-radius: 18px; background: #0b0b0b; border: 1px solid #1f1f1f; color: #f2f2f2; }
.fx-intro .t { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 500; }
.fx-intro .t svg { width: 17px; height: 17px; color: #8d8d8d; } .fx-intro .t button { margin-left: auto; }
.fx-intro .d { margin: 8px 0 18px; color: rgba(242,242,242,.62); font-size: 14px; line-height: 1.5; padding-bottom: 18px; border-bottom: 1px solid #1f1f1f; }
.fx-intro ol { list-style: none; margin: 0 0 20px; padding: 0; display: grid; gap: 14px; counter-reset: p; }
.fx-intro li { counter-increment: p; display: grid; grid-template-columns: 24px 1fr; gap: 10px; font-size: 14px; line-height: 1.45; }
.fx-intro li::before { content: counter(p); width: 22px; height: 22px; border-radius: 50%; background: #161616; color: #8d8d8d; font-size: 12px; display: grid; place-items: center; }
.fx-acoes { display: flex; gap: 8px; } .fx-acoes button { flex: 1; height: 42px; border-radius: 999px; border: 0; font: 500 14px "DM Sans", sans-serif; cursor: pointer; }
.fx-acoes .sec { background: #161616; color: #f2f2f2; } .fx-acoes .sec:hover { background: #1f1f1f; }
.fx-acoes .pri { background: #f2f2f2; color: #040404; } .fx-acoes .pri:hover { background: #fe5536; }
.fx-x { width: 30px; height: 30px; border-radius: 50%; border: 0; background: #161616; color: #f2f2f2; display: grid; place-items: center; cursor: pointer; padding: 0; }
.fx-x svg { width: 12px; height: 12px; }
.fx-alvo { position: fixed; z-index: 1001; border-radius: 16px; box-shadow: 0 0 0 1.5px #f2f2f2, 0 0 0 9999px rgba(0,0,0,.62); pointer-events: none; transition: all .35s cubic-bezier(.2,.7,.2,1); }
.fx-balao { position: fixed; z-index: 1002; width: 300px; padding: 16px; border-radius: 16px; background: #0b0b0b; border: 1px solid #1f1f1f; color: #f2f2f2;
  font-family: "DM Sans", system-ui, sans-serif; transition: left .35s cubic-bezier(.2,.7,.2,1), top .35s cubic-bezier(.2,.7,.2,1); }
.fx-balao .n { display: flex; justify-content: space-between; align-items: center; color: #8d8d8d; font-size: 12px; }
.fx-balao b { display: block; margin: 8px 0 4px; font-size: 15px; font-weight: 500; }
.fx-balao p { margin: 0 0 14px; font-size: 13.5px; line-height: 1.5; color: rgba(242,242,242,.62); }
.fx-prog { display: flex; gap: 4px; margin-bottom: 14px; } .fx-prog i { flex: 1; height: 3px; border-radius: 3px; background: #1f1f1f; } .fx-prog i.on { background: #f2f2f2; }
`;
document.head.append(css);

// ---------------------------------------------------------------- onde ficam as coisas
const cab = () => $('.k-cab') || $('.topo-acoes') || $('header .flex.items-center.gap-2:last-child') || $('.cab .dir') || $('header');
const botaoPorTexto = (re) => [...document.querySelectorAll('header button, header a')].find((b) => re.test(b.textContent.trim()));
const palco = () => $('.k-palco') || $('#palco') || $('section.app-card') || $('main');
const lado = () => $('#lado');
const painel = () => $('#painel') || $('#painelDir') || $('aside.app-card') || $('aside');

// ---------------------------------------------------------------- Apresentar
let sair = null;
function apresentar(on = !document.body.classList.contains('k-apresentando')) {
  if (!palco()) return;
  document.body.classList.toggle('k-apresentando', on);
  if (on && !sair) {
    sair = Object.assign(document.createElement('button'), { type: 'button', className: 'fx-sair', innerHTML: `${ICO.x}Sair da apresentação <kbd>Esc</kbd>`, onclick: () => apresentar(false) });
    document.body.append(sair);
  } else if (!on && sair) { sair.remove(); sair = null; }
  dispatchEvent(new Event('resize'));
}
const editando = (e) => e.target.closest?.('input, textarea, select, [contenteditable]');
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('k-apresentando')) { e.preventDefault(); e.stopPropagation(); apresentar(false); return; }
  if ((e.key === 'p' || e.key === 'P') && !e.metaKey && !e.ctrlKey && !e.altKey && !editando(e) && !$('.fx-fundo, .fx-balao')) { e.preventDefault(); e.stopImmediatePropagation(); apresentar(); }
}, true);

// ---------------------------------------------------------------- Guia
function fecharGuia() { document.querySelectorAll('.fx-fundo, .fx-alvo, .fx-balao').forEach((n) => n.remove()); removeEventListener('resize', reposicionar); }
function intro() {
  fecharGuia(); localStorage.setItem('hub.guia.' + ferr, '1');
  const f = document.createElement('div'); f.className = 'fx-fundo';
  f.innerHTML = `<div class="fx-intro" role="dialog" aria-label="Guia">
    <div class="t">${ICO.ponto}${G.nome}<button class="fx-x" aria-label="Fechar">${ICO.x}</button></div>
    <p class="d">${G.desc}</p>
    <ol>${G.pontos.map((p) => `<li>${p}</li>`).join('')}</ol>
    <div class="fx-acoes"><button class="sec">Agora não</button><button class="pri">Ver o guia</button></div></div>`;
  f.onclick = (e) => { if (e.target === f || e.target.closest('.fx-x, .sec')) fecharGuia(); else if (e.target.closest('.pri')) tour(); };
  document.body.append(f);
}
let passos = [], i = 0;
function tour() {
  fecharGuia();
  const P = { ...COMUM, ...(G.passos || {}) };
  if (G.tour) passos = G.tour.map(([sel, t, p]) => ({ el: $(sel), t, p })).filter((x) => x.el && x.el.getClientRects().length);
  else passos = [['apps', $('nav.apps, [data-hub]')], ['modelos', botaoPorTexto(/^Modelos/)], ['lado', lado()], ['palco', palco()], ['painel', painel()],
    ['animar', botaoPorTexto(/^(Animar|Deixar parado)/)], ['apresentar', $('.fx-bt[data-fx=apresentar]')], ['exportar', botaoPorTexto(/Exportar|Baixar/)]]
    .filter(([, el]) => el && el.getClientRects().length).map(([k, el]) => ({ el, t: P[k][0], p: P[k][1] }));
  if (!passos.length) return;
  i = 0;
  const alvo = document.createElement('div'); alvo.className = 'fx-alvo';
  const bal = document.createElement('div'); bal.className = 'fx-balao'; bal.setAttribute('role', 'dialog');
  bal.onclick = (e) => {
    if (e.target.closest('.fx-x')) fecharGuia();
    else if (e.target.closest('.sec')) { if (i > 0) { i--; pintar(); } else { fecharGuia(); intro(); } }
    else if (e.target.closest('.pri')) { if (i < passos.length - 1) { i++; pintar(); } else fecharGuia(); }
  };
  document.body.append(alvo, bal); addEventListener('resize', reposicionar); pintar();
}
function pintar() {
  const s = passos[i], bal = $('.fx-balao');
  bal.innerHTML = `<div class="n"><span>${i + 1} de ${passos.length}</span><button class="fx-x" aria-label="Fechar guia">${ICO.x}</button></div>
    <b>${s.t}</b><p>${s.p}</p><div class="fx-prog">${passos.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="fx-acoes"><button class="sec">Voltar</button><button class="pri">${i === passos.length - 1 ? 'Concluir' : 'Próximo'}</button></div>`;
  // alvo fora da tela (home): rola até ele e reposiciona
  const r = s.el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) { s.el.scrollIntoView({ block: r.height > innerHeight * 0.8 ? 'start' : 'center', behavior: 'smooth' }); setTimeout(reposicionar, 450); }
  reposicionar();
}
function reposicionar() {
  const s = passos[i], alvo = $('.fx-alvo'), bal = $('.fx-balao'); if (!s || !alvo) return;
  const r = s.el.getBoundingClientRect(), m = 6, W = innerWidth, H = innerHeight;
  Object.assign(alvo.style, { left: r.left - m + 'px', top: r.top - m + 'px', width: r.width + 2 * m + 'px', height: r.height + 2 * m + 'px' });
  const bw = 300, bh = bal.offsetHeight || 190;
  let x, y;
  if (r.bottom + bh + 20 < H) { x = r.left + r.width / 2 - bw / 2; y = r.bottom + 14; }            // embaixo
  else if (r.top - bh - 20 > 0) { x = r.left + r.width / 2 - bw / 2; y = r.top - bh - 14; }       // em cima
  else if (r.right + bw + 20 < W) { x = r.right + 14; y = r.top + r.height / 2 - bh / 2; }          // à direita
  else if (r.left - bw - 20 > 0) { x = r.left - bw - 14; y = r.top + r.height / 2 - bh / 2; }     // à esquerda
  else { x = r.left + r.width / 2 - bw / 2; y = r.top + r.height / 2 - bh / 2; }                  // dentro (alvo grande)
  bal.style.left = Math.max(12, Math.min(W - bw - 12, x)) + 'px'; bal.style.top = Math.max(12, Math.min(H - bh - 12, y)) + 'px';
}

// ---------------------------------------------------------------- botões no cabeçalho
function montar() {
  const c = cab(); if (!c || $('.fx-bt')) return !!c;
  // os antigos "Como usar" saem: o guia novo cobre
  // (escondidos, não removidos: o código das ferramentas ainda os procura ao carregar)
  document.querySelectorAll('#helpBtn, #bAjuda, header [title="Como usar"]').forEach((b) => { b.style.display = 'none'; });
  const bGuia = Object.assign(document.createElement('button'), { type: 'button', className: 'fx-bt so', title: 'Guia desta ferramenta', innerHTML: ICO.guia, onclick: intro });
  bGuia.dataset.fx = 'guia';
  const bAp = Object.assign(document.createElement('button'), { type: 'button', className: 'fx-bt so', title: 'Apresentar: só a prévia na tela (P)', innerHTML: ICO.apresentar, onclick: () => apresentar() });
  bAp.dataset.fx = 'apresentar';
  const exp = botaoPorTexto(/Exportar/), antes = botaoPorTexto(/^Modelos/) || botaoPorTexto(/Copiar SVG/) || exp;
  if (antes && antes.parentElement) { antes.before(bGuia); (exp || antes).before(bAp); } else c.append(bGuia, bAp);
  if (!palco() || ferr === 'hub' || ferr === 'brandox' || ferr === 'fontes' || ferr === 'verifica' || ferr === 'color-match') bAp.remove();
  if (!localStorage.getItem('hub.guia.' + ferr)) setTimeout(intro, 900);
  return true;
}
// alguns cabeçalhos são montados depois (React, módulos): tenta até achar
let tentativas = 0;
const tentar = () => { if (!montar() && tentativas++ < 40) setTimeout(tentar, 150); };
// páginas em React (Pacote de marca): só depois de montadas, senão o React refaz a página e perde o tema
if (document.querySelector('#__next, script[src*="_next"]')) (document.readyState === 'complete' ? setTimeout(tentar, 1200) : addEventListener('load', () => setTimeout(tentar, 1200)));
else tentar();
window.FOCO = { apresentar, guia: intro, tour };
