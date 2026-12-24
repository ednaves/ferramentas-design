/* Hub de ferramentas — registro único, tema (claro/noturno) e cor de destaque de cada ferramenta.
 *
 * Para ADICIONAR uma ferramenta: acrescente um item em FERRAMENTAS (a ordem é a da lista).
 * A página inicial e o seletor no topo de cada app se montam a partir daqui.
 *
 *   id     identificador curto (o app carrega <script src=".../hub.js" data-ferramenta="id">)
 *   nome   nome no seletor e no cartão
 *   tag    etiqueta curta (2D, 3D…)
 *   tipo   categoria do cartão
 *   cor    cor de destaque da ferramenta (texto por cima dela é sempre preto, então use cores claras).
 *          Cada uma tem um matiz bem diferente: vermelho, laranja, amarelo, limão, verde, verde-água, ciano, azul, violeta, magenta.
 *   url    caminho dentro do hub (ex.: '/grafo/') ou endereço completo, se roda em outro servidor
 *   local  no computador, usa este endereço no lugar de url (ex.: o servidor próprio da ferramenta); opcional
 *   desc   uma frase para o cartão da página inicial
 *          (a etapa, a frase curta e os formatos do cartão ficam em INFO, no index.html; o desenho, em capas.js)
 *   capa   sem uso desde 2026-12-24 (era a imagem do cartão): { tipo: 'imagem', src } · { tipo: 'antes-depois', antes, depois } · { tipo: 'pasta' }; opcional
 *   servidor  aviso de que a ferramenta precisa de um servidor próprio; opcional
 *   aviso     frase curta no cartão, em qualquer endereço; opcional
 *   soLocal   true = só aparece no hub do computador (ex.: usa o logo de um cliente)
 *   externa   true = ferramenta de outro site: abre em outra aba, sem o nosso seletor dentro
 */
(function () {
  const FERRAMENTAS = [
    { id: 'grafo', nome: 'Grafismos', tag: '2D', tipo: 'Listras, pontos e op art', cor: '#ff8a1f', url: '/grafo/', capa: { tipo: 'imagem', src: '/hub-img/grafo-textura.jpg', alt: 'Textura topográfica laranja gerada no Grafo' },
      desc: 'Texto, SVG, imagem ou desenho viram listras, pontos, op art e mais efeitos, com movimento. Exporta SVG, PNG e vídeo.' },
    { id: 'chanfro', nome: 'Efeito 3D', tag: '3D', tipo: 'Chanfro, vidro e metal', cor: '#d8f400', url: '/chanfro/', capa: { tipo: 'imagem', src: '/hub-img/chanfro-vidro.jpg', alt: 'Logo 051 em vidro com dispersão, renderizado no Chanfro', escuro: true },
      desc: 'O logo vira peça 3D com chanfro, relevo em chapa, vidro, metal e estilos gráficos como pontilhado e retícula. Exporta imagem e vídeo.' },
    { id: 'brandox', nome: 'Pacote de marca', tag: 'PACK', tipo: 'Logos prontos para o cliente', cor: '#b06cff', url: '/brandox/', capa: { tipo: 'pasta' },
      desc: 'Seus SVGs viram um pacote de logos organizado: variações de cor, formatos (SVG, PNG, PDF) e guia de uso, prontos para o cliente.' },
    { id: 'color-match', nome: 'Cor de fotos', tag: 'COR', tipo: 'Iguala fotos e mockups', cor: '#22e5c4', url: '/cor-de-fotos/', local: 'http://127.0.0.1:4840/', capa: { tipo: 'antes-depois', antes: '/hub-img/colormatch-antes.jpg', depois: '/hub-img/colormatch-depois.jpg', alt: 'Mockup antes e depois do Color match' },
      desc: 'Iguala fotos e mockups a uma referência (cor, tom e grão) sem mexer na cor da marca. Processa em resolução total.',
      aviso: 'As fotos não saem do seu aparelho.' },
    { id: 'compasso', nome: 'Construção do logo', tag: 'GRID', tipo: 'Grid e guias em movimento', cor: '#2fb8ff', url: '/compasso/', 
      capa: { tipo: 'imagem', src: '/hub-img/compasso.jpg', alt: 'Linhas de construção animadas sobre o logo 051' },
      desc: 'O grid e a construção do logo em movimento: 6 aplicações, guias, medidas, cores da marca e câmera. Exporta MP4, GIF e SVG.' },
    { id: 'virada', nome: 'Antes e depois', tag: 'A→B', tipo: 'O logo antigo vira o novo', cor: '#ffd60a', url: '/virada/', 
      capa: { tipo: 'imagem', src: '/hub-img/virada.jpg', alt: 'Logo antigo virando o novo' },
      desc: 'O logo antigo vira o novo âncora por âncora, com a câmera entrando em cada letra que mudou.' },
    { id: 'vazado', nome: 'Padrão', tag: 'PATTERN', tipo: 'Faixas, furos e chapas', cor: '#3ddc68', url: '/vazado/',
      capa: { tipo: 'imagem', src: '/hub-img/vazado.jpg', alt: 'Chapa vazada com furos que mudam de tamanho perto de uma linha de controle' },
      desc: 'Padrões de faixas inclinadas e de furos: modelos prontos, degradês de espessura e inclinação, 12 modos. Exporta SVG, PNG, DXF, STL e STEP.' },
    { id: 'fontes', nome: 'Fontes', tag: 'TYPE', tipo: 'Converter e organizar fontes', cor: '#5c7cff', url: 'https://verifica-nome.edsonnaves09.workers.dev/fontes/', local: 'http://127.0.0.1:4880/',
      desc: 'Converte formatos (TTF, OTF, WOFF, WOFF2), normaliza nomes, unifica famílias e extrai as estáticas de uma variable.',
      aviso: 'As fontes não saem do seu aparelho.' },
    { id: 'verifica', nome: 'Verificar nome', tag: 'INPI', tipo: 'Chance de registro da marca', cor: '#ff4fd8', url: 'https://verifica-nome.edsonnaves09.workers.dev/',
      desc: 'Procura marcas iguais e parecidas no INPI, estima a chance de registro e confere o domínio. Exporta o relatório em PDF.',
      aviso: 'Seu histórico só aparece no seu aparelho.' },
    { id: 'icones', nome: 'Ícones', tag: 'ICON', tipo: 'Família no traço da marca', cor: '#ff6b5e', url: '/icones/',
      desc: 'O logo define o traço e nasce uma família de ícones inteira: escolha a família, os ícones e exporte SVG, PNG, PDF e vídeo.' },
  ].filter((f) => !f.soLocal || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname));

  const script = document.currentScript;
  // raiz do hub = pasta do hub.js (localhost:4830 no computador, /ferramentas-design no GitHub Pages)
  const ORIGEM = script ? new URL('.', new URL(script.src, location.href)).href.replace(/\/$/, '') : location.origin;
  const caminho = (p) => (p && p[0] === '/' ? ORIGEM + p : p);
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const raiz = document.documentElement;
  if (LOCAL) for (const f of FERRAMENTAS) if (f.local) f.url = f.local;

  // ---------------- tema (claro / noturno)
  // Guardado no navegador; entre servidores diferentes (color-match) segue pelo link do seletor (?tema=).
  const CHAVE = 'hub-tema';
  function temaInicial() {
    const q = new URLSearchParams(location.search).get('tema');
    if (q === 'claro' || q === 'escuro') { try { localStorage.setItem(CHAVE, q); } catch (e) {} return q; }
    try { const s = localStorage.getItem(CHAVE); if (s === 'claro' || s === 'escuro') return s; } catch (e) {}
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  }
  // Desde 2026-12-08 o hub segue a estética do site (escuro, DM Sans): sem tema claro.
  let tema = 'escuro';
  function aplicarTema(t) {
    tema = t;
    raiz.dataset.tema = t;
    raiz.style.colorScheme = t === 'escuro' ? 'dark' : 'light';
    document.querySelectorAll('.tema-btn').forEach(atualizarBotao);
    document.querySelectorAll('nav.apps a, .hub-link').forEach(ajustarLink);
    window.dispatchEvent(new CustomEvent('hub-tema', { detail: t }));
  }
  function definirTema() { aplicarTema('escuro'); }
  function alternarTema() {}

  // ---------------- cor de destaque da ferramenta atual
  const atual = script?.dataset.ferramenta || '';
  const def = FERRAMENTAS.find((f) => f.id === atual);
  if (def) { raiz.style.setProperty('--hub-acento', def.cor); raiz.dataset.ferramenta = atual; }

  // ---------------- uso recente: a home mostra primeiro a ferramenta usada por último
  const USO = 'hub.usadas';
  const usadas = () => { try { return JSON.parse(localStorage.getItem(USO)) || {}; } catch { return {}; } };
  function marcarUso(id) { if (!id) return; const u = usadas(); u[id] = Date.now(); try { localStorage.setItem(USO, JSON.stringify(u)); } catch {} }
  if (def) marcarUso(atual);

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
  // sem chave de tema: devolve um marcador invisível (quem chamava continua funcionando)
  function botaoTema() {
    const b = document.createElement('span');
    b.className = 'tema-btn'; b.hidden = true;
    return b;
  }

  // favicon do hub nas ferramentas que não têm um próprio
  if (!document.querySelector('link[rel~="icon"]')) {
    const l = document.createElement('link');
    l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = ORIGEM + '/hub-img/favicon.svg';
    (document.head || raiz).appendChild(l);
  }

  // ajustes de tela estreita (celular), iguais para todas
  if (def) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.media = '(max-width: 760px)'; l.href = ORIGEM + '/comum/celular.css?v=2';
    const por = () => document.head.appendChild(l);          // por último, para valer sobre o estilo de cada uma
    por(); document.addEventListener('DOMContentLoaded', por);
  }

  // fonte do site (DM Sans) em todas as ferramentas
  if (!document.querySelector('link[data-hub-fonte]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.dataset.hubFonte = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&display=swap';
    (document.head || raiz).appendChild(l);
  }

  // Seletor compacto: um botão com a ferramenta atual que abre o menu com todas (atalhos ⌥1…⌥9)
  const SETA = '<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5l3 3 3-3"/></svg>';
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const NOSSAS = () => FERRAMENTAS.filter((f) => !f.externa);
  function montarSeletor(nav, id = nav.dataset.atual) {
    const f0 = FERRAMENTAS.find((f) => f.id === id) || { nome: 'Ferramentas', tag: '', cor: '#999' };
    nav.setAttribute('aria-label', 'Ferramentas');
    nav.innerHTML = `<button type="button" class="apps-atual" aria-haspopup="true" aria-expanded="false" title="Trocar de ferramenta (${mac ? '⌥' : 'Alt+'}1…${Math.min(9, NOSSAS().length)}${NOSSAS().length > 9 ? ', 0' : ''})" style="--cor:${f0.cor}">
        <i></i><b>${f0.nome}</b><small>${f0.tag}</small>${SETA}</button>
      <div class="apps-menu" role="menu" hidden>
        <div class="apps-menu-t">Ferramentas</div>
        ${NOSSAS().map((f, i) => `<a role="menuitem" href="${endereco(f)}" style="--cor:${f.cor}"${f.externa ? ' data-externa="1" title="Abre no site de origem, em outra aba"' : ''}${f.id === id ? ' class="on" aria-current="page"' : ''}>
          <i></i><span><b>${f.nome}</b><em>${f.tipo}</em></span>${f.externa ? '<span class="apps-ext">↗</span>' : ''}${i < 10 ? `<kbd>${mac ? '⌥' : 'Alt+'}${(i + 1) % 10}</kbd>` : ''}</a>`).join('')}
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

  // ⌥1…⌥9 abre a ferramenta correspondente e ⌥0 a décima (fora de campos de texto)
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.metaKey || e.ctrlKey) return;
    const m = /^Digit([0-9])$/.exec(e.code); if (!m) return;
    const alvo = document.activeElement;
    if (alvo && (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) || alvo.isContentEditable)) return;
    const f = NOSSAS()[(+m[1] + 9) % 10]; if (!f) return;
    e.preventDefault();
    if (f.externa) { window.open(f.url, '_blank', 'noopener'); return; }
    const a = document.createElement('a'); a.href = endereco(f); ajustarLink(a); location.href = a.href;
  });

  // Padrão único de layout (padrao.css, por último no <head>) + símbolo do Edson antes do seletor
  function aplicarPadrao() {
    if (!def) return;
    // páginas no kit novo (body.kit, comum/kit.css) já seguem o padrão: não carregam o padrao.css antigo
    if (!document.body?.classList.contains('kit') && !document.querySelector('link[data-hub-padrao]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.dataset.hubPadrao = '1'; l.href = ORIGEM + '/padrao.css';
      l.onload = () => window.dispatchEvent(new CustomEvent('hub-tema', { detail: tema }));
      document.head.appendChild(l);
    }
    raiz.style.setProperty('--hub-simbolo-url', `url("data:image/svg+xml,%3Csvg viewBox='0 0 507 422' fill='%23000' xmlns='http://www.w3.org/2000/svg'%3E%3Cg%3E%3Cg%3E%3Cpath d='M506.59 192.808H175.148V228.922H506.59V192.808Z' /%3E%3Cpath d='M175.148 192.808L506.515 36.1144V0L175.148 156.694V192.808Z' /%3E%3Cpath d='M175.148 228.849L506.515 385.617V421.657L175.148 264.963V228.849Z' /%3E%3Cpath d='M175.159 34.6982C78.4016 34.6982 0 112.934 0 209.412C0 305.89 78.4016 384.2 175.159 384.2C271.916 384.2 350.318 305.964 350.318 209.412C350.318 112.86 271.842 34.6982 175.159 34.6982ZM175.159 348.085C98.3921 348.085 36.1911 286.016 36.1911 209.412C36.1911 132.808 98.3921 70.7385 175.159 70.7385C251.925 70.7385 314.127 132.808 314.127 209.412C314.127 286.016 251.925 348.085 175.159 348.085Z' /%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`); // embutido: máscara de outra porta seria bloqueada
    // só em páginas comuns: no Brandox (React) mexer no DOM quebra a hidratação; lá o CSS vira o .hub-marca no símbolo
    const nav = document.querySelector('nav.apps[data-atual]');
    if (nav && !document.querySelector('.hub-simbolo')) {
      const a = document.createElement('a');
      a.className = 'hub-simbolo'; a.href = ORIGEM + '/'; a.title = 'Todas as ferramentas'; a.setAttribute('aria-label', a.title);
      const sep = document.createElement('span'); sep.className = 'hub-sep';
      nav.before(a, sep);
    }
  }

  function iniciar() {
    aplicarPadrao();
    document.querySelectorAll('nav.apps[data-atual]').forEach((n) => montarSeletor(n));
    document.querySelectorAll('a.apps-inicio').forEach((a) => { a.href = ORIGEM + '/'; ajustarLink(a); });
    document.querySelectorAll('.hub-link').forEach(ajustarLink);
    document.querySelectorAll('[data-tema-btn]').forEach((el) => { if (!el.querySelector('.tema-btn')) el.append(botaoTema()); });
  }

  aplicarTema(tema); // já no <head>, antes de pintar a página
  window.HUB = { usadas, marcarUso, FERRAMENTAS, ORIGEM, LOCAL, caminho, endereco, iniciar, montarSeletor, get tema() { return tema; }, definirTema, alternarTema, botaoTema };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
