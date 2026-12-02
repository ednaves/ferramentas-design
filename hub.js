/* Hub de ferramentas — registro único, tema (claro/noturno) e cor de destaque de cada ferramenta.
 *
 * Para ADICIONAR uma ferramenta: acrescente um item em FERRAMENTAS (a ordem é a da lista).
 * A página inicial e o seletor no topo de cada app se montam a partir daqui.
 *
 *   id     identificador curto (o app carrega <script src=".../hub.js" data-ferramenta="id">)
 *   nome   nome no seletor e no cartão
 *   tag    etiqueta curta (2D, 3D…)
 *   tipo   categoria do cartão
 *   cor    cor de destaque da ferramenta (texto por cima dela é sempre preto, então use cores claras)
 *   url    caminho dentro do hub (ex.: '/grafo/') ou endereço completo, se roda em outro servidor
 *   desc   uma frase para o cartão da página inicial
 *   capa   imagem do cartão no hub: { tipo: 'imagem', src } · { tipo: 'antes-depois', antes, depois } · { tipo: 'pasta' }; opcional
 *   servidor  aviso de que a ferramenta precisa de um servidor próprio; opcional
 *   soLocal   true = só aparece no hub do computador (ex.: usa o logo de um cliente)
 *   externa   true = ferramenta de outro site: abre em outra aba, sem o nosso seletor dentro
 */
(function () {
  const FERRAMENTAS = [
    { id: 'grafo', nome: 'Grafo', tag: '2D', tipo: 'Grafismos', cor: '#ff6a2b', url: '/grafo/', capa: { tipo: 'imagem', src: '/hub-img/grafo-textura.jpg', alt: 'Textura topográfica laranja gerada no Grafo' },
      desc: 'Texto, SVG, imagem ou desenho viram listras, pontos, op art e mais efeitos, com movimento. Exporta SVG, PNG e vídeo.' },
    { id: 'chanfro', nome: 'Chanfro', tag: '3D', tipo: 'Logos 3D', cor: '#d8f400', url: '/chanfro/', capa: { tipo: 'imagem', src: '/hub-img/chanfro-vidro.jpg', alt: 'Logo 051 em vidro com dispersão, renderizado no Chanfro', escuro: true },
      desc: 'O logo vira peça 3D com chanfro, relevo em chapa, vidro, metal e estilos gráficos como pontilhado e retícula. Exporta imagem e vídeo.' },
    { id: 'brandox', nome: 'Brandox', tag: 'PACK', tipo: 'Pacote de marca', cor: '#b9a6ff', url: '/brandox/', capa: { tipo: 'pasta' },
      desc: 'Seus SVGs viram um pacote de logos organizado: variações de cor, formatos (SVG, PNG, PDF) e guia de uso, prontos para o cliente.' },
    { id: 'color-match', nome: 'Color match', tag: 'COR', tipo: 'Cor de fotos', cor: '#4fe3c1', url: 'http://127.0.0.1:4840/', capa: { tipo: 'antes-depois', antes: '/hub-img/colormatch-antes.jpg', depois: '/hub-img/colormatch-depois.jpg', alt: 'Mockup antes e depois do Color match' },
      desc: 'Iguala fotos e mockups a uma referência (cor, tom e grão) sem mexer na cor da marca. Processa em resolução total.',
      servidor: 'Precisa do servidor do color-match (porta 4840).' },
    { id: 'compasso', nome: 'Compasso', tag: 'GRID', tipo: 'Construção do logo', cor: '#7cc7ff', url: '/compasso/', 
      capa: { tipo: 'imagem', src: '/hub-img/compasso.jpg', alt: 'Linhas de construção animadas sobre o logo 051' },
      desc: 'Estúdio completo da construção do logo: 6 estilos, guias, alças, medidas, cores da marca e câmera. Exporta MP4, GIF e SVG.' },
    { id: 'malha', nome: 'Malha', tag: 'LOGO', tipo: 'Grid rápido do logo', cor: '#ff8fc7', url: '/malha/',
      capa: { tipo: 'imagem', src: '/hub-img/malha.jpg', alt: 'Grid de construção sobre um logo' },
      desc: 'O jeito rápido de animar o grid do logo: biblioteca de logos, estilos prontos e vídeo, GIF ou SVG.' },
    { id: 'virada', nome: 'Virada', tag: 'A→B', tipo: 'Antes e depois do logo', cor: '#ffc76b', url: '/virada/', 
      capa: { tipo: 'imagem', src: '/hub-img/virada.jpg', alt: 'Logo antigo virando o novo' },
      desc: 'O logo antigo vira o novo âncora por âncora, com a câmera entrando em cada letra que mudou.' },
    { id: 'trama', nome: 'Trama', tag: 'PATTERN', tipo: 'Padrões do logo', cor: '#ff9f8a', url: '/trama/', soLocal: true,
      capa: { tipo: 'imagem', src: '/hub-img/trama.jpg', alt: 'Padrão de traços que segue a curva do A do logo' },
      desc: 'Padrões dinâmicos com as curvas, o ângulo e a espessura do logo. Exporta SVG e PNG sem fundo, e vídeo em ciclo.' },
    { id: 'vazado', nome: 'Vazado', tag: 'CNC', tipo: 'Chapas perfuradas', cor: '#f7bb3b', url: '/vazado/',
      capa: { tipo: 'imagem', src: '/hub-img/vazado.jpg', alt: 'Chapa vazada com furos que mudam de tamanho perto de uma linha de controle' },
      desc: 'Padrões de furos para chapas, brises e painéis: 11 modos, gradientes de tamanho, espaçamento, ângulo e forma. Exporta SVG, DXF, PNG, STL e STEP.' },
  ].filter((f) => !f.soLocal || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname));

  const script = document.currentScript;
  // raiz do hub = pasta do hub.js (localhost:4830 no computador, /ferramentas-design no GitHub Pages)
  const ORIGEM = script ? new URL('.', new URL(script.src, location.href)).href.replace(/\/$/, '') : location.origin;
  const caminho = (p) => (p && p[0] === '/' ? ORIGEM + p : p);
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const raiz = document.documentElement;

  // ---------------- tema (claro / noturno)
  // Guardado no navegador; entre servidores diferentes (color-match) segue pelo link do seletor (?tema=).
  const CHAVE = 'hub-tema';
  function temaInicial() {
    const q = new URLSearchParams(location.search).get('tema');
    if (q === 'claro' || q === 'escuro') { try { localStorage.setItem(CHAVE, q); } catch (e) {} return q; }
    try { const s = localStorage.getItem(CHAVE); if (s === 'claro' || s === 'escuro') return s; } catch (e) {}
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  }
  let tema = temaInicial();
  function aplicarTema(t) {
    tema = t;
    raiz.dataset.tema = t;
    raiz.style.colorScheme = t === 'escuro' ? 'dark' : 'light';
    document.querySelectorAll('.tema-btn').forEach(atualizarBotao);
    document.querySelectorAll('nav.apps a, .hub-link').forEach(ajustarLink);
    window.dispatchEvent(new CustomEvent('hub-tema', { detail: t }));
  }
  function definirTema(t) { try { localStorage.setItem(CHAVE, t); } catch (e) {} aplicarTema(t); }
  function alternarTema() { definirTema(tema === 'escuro' ? 'claro' : 'escuro'); }

  // ---------------- cor de destaque da ferramenta atual
  const atual = script?.dataset.ferramenta || '';
  const def = FERRAMENTAS.find((f) => f.id === atual);
  if (def) { raiz.style.setProperty('--hub-acento', def.cor); raiz.dataset.ferramenta = atual; }

  const endereco = (f) => /^https?:/.test(f.url) ? f.url : ORIGEM + f.url;
  // links para outro servidor levam o tema junto (o navegador separa o armazenamento por endereço)
  function ajustarLink(a) {
    const base = a.dataset.base || a.getAttribute('href'); if (!base) return;
    a.dataset.base = base;
    const u = new URL(base, location.href);
    if (a.dataset.externa) { a.target = '_blank'; a.rel = 'noopener'; return; }
    if (u.origin !== location.origin) { u.searchParams.set('tema', tema); a.href = u.href; }
  }

  const SOL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  const LUA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>';
  function atualizarBotao(b) {
    const noturno = tema === 'escuro';
    b.innerHTML = noturno ? SOL : LUA;
    b.title = noturno ? 'Voltar ao tema claro' : 'Versão noturna';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(noturno));
  }
  function botaoTema() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tema-btn';
    b.addEventListener('click', alternarTema);
    atualizarBotao(b);
    return b;
  }

  // Seletor compacto: um botão com a ferramenta atual que abre o menu com todas (atalhos ⌥1…⌥9)
  const SETA = '<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5l3 3 3-3"/></svg>';
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const NOSSAS = () => FERRAMENTAS.filter((f) => !f.externa);
  function montarSeletor(nav, id = nav.dataset.atual) {
    const f0 = FERRAMENTAS.find((f) => f.id === id) || { nome: 'Ferramentas', tag: '', cor: '#999' };
    nav.setAttribute('aria-label', 'Ferramentas');
    nav.innerHTML = `<button type="button" class="apps-atual" aria-haspopup="true" aria-expanded="false" title="Trocar de ferramenta (${mac ? '⌥' : 'Alt+'}1…${NOSSAS().length})" style="--cor:${f0.cor}">
        <i></i><b>${f0.nome}</b><small>${f0.tag}</small>${SETA}</button>
      <div class="apps-menu" role="menu" hidden>
        <div class="apps-menu-t">Ferramentas</div>
        ${NOSSAS().map((f, i) => `<a role="menuitem" href="${endereco(f)}" style="--cor:${f.cor}"${f.externa ? ' data-externa="1" title="Abre no site de origem, em outra aba"' : ''}${f.id === id ? ' class="on" aria-current="page"' : ''}>
          <i></i><span><b>${f.nome}</b><em>${f.tipo}</em></span>${f.externa ? '<span class="apps-ext">↗</span>' : ''}<kbd>${mac ? '⌥' : 'Alt+'}${i + 1}</kbd></a>`).join('')}
        <a class="apps-todas" role="menuitem" href="${ORIGEM}/">Todas as ferramentas <span>→</span></a>
      </div>`;
    const btn = nav.querySelector('.apps-atual'), menu = nav.querySelector('.apps-menu');
    const abrir = (sim) => {
      if (sim) { const r = btn.getBoundingClientRect(); menu.style.left = r.left + 'px'; menu.style.top = (r.bottom + 6) + 'px'; }
      menu.hidden = !sim; btn.setAttribute('aria-expanded', String(sim)); nav.classList.toggle('aberto', sim);
      if (sim) menu.querySelector('a.on, a')?.focus({ preventScroll: true });
    };
    window.addEventListener('resize', () => abrir(false));
    btn.addEventListener('click', (e) => { e.stopPropagation(); abrir(menu.hidden); });
    document.addEventListener('click', (e) => { if (!nav.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrir(false); });
    nav.querySelectorAll('a').forEach(ajustarLink);
    if (!nav.nextElementSibling?.classList.contains('tema-btn')) nav.after(botaoTema());
  }

  // ⌥1…⌥9 abre a ferramenta correspondente (fora de campos de texto)
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.metaKey || e.ctrlKey) return;
    const m = /^Digit([1-9])$/.exec(e.code); if (!m) return;
    const alvo = document.activeElement;
    if (alvo && (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) || alvo.isContentEditable)) return;
    const f = NOSSAS()[+m[1] - 1]; if (!f) return;
    e.preventDefault();
    if (f.externa) { window.open(f.url, '_blank', 'noopener'); return; }
    const a = document.createElement('a'); a.href = endereco(f); ajustarLink(a); location.href = a.href;
  });

  function iniciar() {
    document.querySelectorAll('nav.apps[data-atual]').forEach((n) => montarSeletor(n));
    document.querySelectorAll('a.apps-inicio').forEach((a) => { a.href = ORIGEM + '/'; ajustarLink(a); });
    document.querySelectorAll('.hub-link').forEach(ajustarLink);
    document.querySelectorAll('[data-tema-btn]').forEach((el) => { if (!el.querySelector('.tema-btn')) el.append(botaoTema()); });
  }

  aplicarTema(tema); // já no <head>, antes de pintar a página
  window.HUB = { FERRAMENTAS, ORIGEM, LOCAL, caminho, endereco, iniciar, montarSeletor, get tema() { return tema; }, definirTema, alternarTema, botaoTema };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
