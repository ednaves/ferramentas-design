// Kit de interface das ferramentas (2026-12-15): painel único com abas, busca e grupos com "Ajuste fino".
// Uso: const p = painel(el, { chave, abas: [['ajustes','Ajustes'], …] });
//      p.aba('ajustes').append(grupo({ titulo, icone, chave, basico: [...], fino: [...] }));
// Também fica em window.KIT para ferramentas que não usam módulos.

const NS = 'http://www.w3.org/2000/svg';
export const ICONE = {
  busca: '<path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM21 21l-5.2-5.2"/>',
  seta: '<path d="M6 9l6 6 6-6"/>',
  logo: '<path d="M4 17c3-8 5-11 8-11 2 0 2 3 0 6s-2 6 1 6 4-2 7-4"/>',
  estilo: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>',
  cor: '<path d="M12 3c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0C6 10.4 8.5 7.2 12 3z"/>',
  grade: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  movimento: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  forma: '<rect x="4" y="4" width="16" height="16" rx="4"/>',
  tempo: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  ajuda: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 16.8v.2"/>',
  restaurar: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5M4 4v4.5h4.5"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  ajustar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  desfazer: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  refazer: '<path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>',
  sobe: '<path d="M6 15l6-6 6 6"/>', volta: '<path d="M15 6l-6 6 6 6"/>', avanca: '<path d="M9 6l6 6-6 6"/>',
  lixo: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 10.5v5.5M13.5 10.5v5.5"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  olhoFechado: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 20L20 4"/>',
  play: '<path d="M8 5.5v13l10-6.5z"/>',
  parado: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
  sortear: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.5 0 2.6-.9 3.5-2M14 9c.9-1.2 2-2 3-2h3M17 4l3 3-3 3M17 14l3 3-3 3"/>',
};
export function svg(nome) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.innerHTML = ICONE[nome] || ''; return s;
}
function el(tag, cls, ...filhos) {
  const e = document.createElement(tag); if (cls) e.className = cls;
  for (const f of filhos.flat()) if (f != null && f !== false) e.append(f.nodeType ? f : document.createTextNode(f));
  return e;
}
const lembrar = (k, d) => { try { const v = localStorage.getItem('kit.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem('kit.' + k, JSON.stringify(v)); } catch {} };

// botão redondo só com ícone (cabeçalho)
export function botaoIcone(icone, titulo, aoClicar) {
  const b = el('button', 'k-ico'); b.type = 'button'; b.title = titulo; b.setAttribute('aria-label', titulo);
  b.append(svg(icone)); if (aoClicar) b.addEventListener('click', aoClicar); return b;
}
// pílula (cabeçalho); prim = botão principal claro
export function pilula(texto, { icone, prim, titulo, aoClicar } = {}) {
  const b = el('button', 'k-pilula' + (prim ? ' k-prim' : '')); b.type = 'button';
  if (icone) b.append(svg(icone)); b.append(texto); if (titulo) b.title = titulo;
  if (aoClicar) b.addEventListener('click', aoClicar); return b;
}
// barrinha flutuante do palco: itens = [{ texto|icone, titulo, on, aoClicar }] ou 'sep'
export function flutuante(canto, itens = []) {
  const f = el('div', 'k-flutua k-' + canto);
  for (const it of itens) {
    if (it === 'sep') { f.append(el('span', 'k-sep')); continue; }
    if (it.nodeType) { f.append(it); continue; }
    const b = el('button', (it.icone && !it.texto ? 'k-so-ico' : '') + (it.on ? ' on' : '')); b.type = 'button';
    if (it.icone) b.append(svg(it.icone)); if (it.texto) b.append(it.texto); if (it.titulo) b.title = it.titulo;
    if (it.valor != null) b.dataset.v = it.valor;
    if (it.aoClicar) b.addEventListener('click', () => it.aoClicar(b)); f.append(b);
  }
  return f;
}
// grupo de escolha exclusiva dentro de uma barra flutuante (ex.: 1:1 · 4:5 · 9:16 · 16:9)
export function flutuanteEscolha(canto, opcoes, atual, aoMudar) {
  const f = flutuante(canto, opcoes.map(([v, t]) => ({ texto: t, valor: v, aoClicar: () => { pintar(v); aoMudar(v); } })));
  const pintar = (v) => f.querySelectorAll('button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
  pintar(atual); f.definir = pintar; return f;
}

// linha "rótulo | controle"
export const linha = (rotulo, controle) => el('div', 'k-linha', el('label', null, rotulo), controle);
export const nota = (texto) => el('p', 'k-nota', texto);

// grupo recolhível com "Ajuste fino" opcional
export function grupo({ titulo, icone, chave, basico = [], fino = [], aberto = true }) {
  const id = chave || titulo;
  const g = el('section', 'k-grupo'); g.dataset.titulo = titulo;
  const corpo = el('div', 'k-grupo-corpo', ...basico);
  const seta = svg('seta'); seta.classList.add('k-seta');
  const cab = el('div', 'k-grupo-cab', icone ? svg(icone) : null, el('b', null, titulo));
  let av = null, btFino = null;
  if (fino.length) {
    av = el('div', 'k-avancado', ...fino); av.hidden = !lembrar('fino.' + id, false);
    btFino = el('button', 'k-fino' + (av.hidden ? '' : ' on'), 'Ajuste fino', svg('seta')); btFino.type = 'button';
    btFino.addEventListener('click', (e) => { e.stopPropagation(); av.hidden = !av.hidden; btFino.classList.toggle('on', !av.hidden); guardar('fino.' + id, !av.hidden); if (!av.hidden) g.classList.remove('fechado'); });
    cab.append(btFino); corpo.append(av);
  }
  cab.append(seta);
  if (!lembrar('aberto.' + id, aberto)) g.classList.add('fechado');
  cab.addEventListener('click', () => { g.classList.toggle('fechado'); guardar('aberto.' + id, !g.classList.contains('fechado')); });
  g.append(cab, corpo);
  g.abrirFino = () => { if (av) { av.hidden = false; btFino.classList.add('on'); } g.classList.remove('fechado'); };
  g.corpo = corpo; g.avancado = av;
  return g;
}

// Dois lados (2026-12-24): à esquerda o que toda ferramenta tem, sempre na ordem Logo · Cores · Formato;
// à direita, o que só aquela ferramenta faz. Em tela estreita os mesmos cartões viram a aba "Base".
const LARGO = matchMedia('(min-width: 1180px)');
export function doisLados(aoMudar) { aoMudar(LARGO.matches); LARGO.addEventListener('change', () => aoMudar(LARGO.matches)); }

// painel: abas + busca + rolagem. Com `lado` (um elemento), p.lado recebe os cartões da esquerda.
export function painel(raiz, { chave = 'painel', abas = [['ajustes', 'Ajustes']], busca = true, lado = null } = {}) {
  if (lado) abas = [['base', 'Base'], ...abas];
  raiz.classList.add('k-painel');
  const barras = abas.length > 1 ? el('div', 'k-abas') : null;
  const rol = el('div', 'k-rolagem'), conteudos = {};
  const base = lado && el('div', 'k-base'), ladoRol = lado && el('div', 'k-rolagem');
  const inicial = lado && LARGO.matches ? abas[1][0] : abas[0][0];
  let atual = lembrar('aba.' + chave, inicial); if (!abas.some(([k]) => k === atual)) atual = inicial;
  const mostrar = (k) => {
    if (lado && k === 'base' && LARGO.matches) return; // já está à vista, na esquerda
    atual = k; guardar('aba.' + chave, k);
    for (const [kk, c] of Object.entries(conteudos)) c.hidden = kk !== k;
    barras?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  };
  for (const [k, nome] of abas) {
    conteudos[k] = el('div', 'k-aba'); rol.append(conteudos[k]);
    if (barras) { const b = el('button', null, nome); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { limparBusca(); mostrar(k); }); barras.append(b); }
  }
  const vazio = el('p', 'k-vazio-busca k-oculto', 'Nenhum ajuste com esse nome.'); rol.append(vazio);
  const entrada = el('input'); entrada.type = 'search'; entrada.placeholder = 'Buscar ajuste'; entrada.setAttribute('aria-label', 'Buscar ajuste');
  const caixaBusca = busca ? el('div', 'k-busca', svg('busca'), entrada) : el('div');
  raiz.replaceChildren(barras || el('div'), caixaBusca, rol);
  if (lado) { lado.classList.add('k-painel', 'k-esquerda'); lado.replaceChildren(ladoRol); }
  const todos = (s) => [rol, ladoRol].flatMap((r) => (r ? [...r.querySelectorAll(s)] : []));

  // busca: procura em todas as abas, abre grupos e ajustes finos que batem
  function limparBusca() { entrada.value = ''; filtrar(''); }
  function filtrar(q) {
    q = q.trim().toLowerCase();
    todos('.k-oculto').forEach((e) => { if (e !== vazio) e.classList.remove('k-oculto'); });
    todos('.k-grupo').forEach((g) => { if (g.dataset.fechadoAntes != null) { g.classList.toggle('fechado', g.dataset.fechadoAntes === '1'); delete g.dataset.fechadoAntes; } });
    todos('.k-avancado').forEach((a) => { if (a.dataset.antes != null) { a.hidden = a.dataset.antes === '1'; delete a.dataset.antes; } });
    vazio.classList.add('k-oculto');
    if (!q) { mostrar(atual); return; }
    for (const c of Object.values(conteudos)) c.hidden = false;
    let achou = 0;
    todos('.k-grupo').forEach((g) => {
      const noTitulo = g.dataset.titulo.toLowerCase().includes(q);
      let n = 0;
      g.querySelectorAll('.k-grupo-corpo > *:not(.k-avancado), .k-avancado > *').forEach((it) => {
        const bate = noTitulo || it.textContent.toLowerCase().includes(q) || [...it.querySelectorAll('[aria-label]')].some((x) => x.getAttribute('aria-label').toLowerCase().includes(q));
        it.classList.toggle('k-oculto', !bate); if (bate) n++;
      });
      g.classList.toggle('k-oculto', !n); if (!n) return;
      achou += n;
      g.dataset.fechadoAntes = g.classList.contains('fechado') ? '1' : '0'; g.classList.remove('fechado');
      const av = g.querySelector('.k-avancado');
      if (av && [...av.children].some((x) => !x.classList.contains('k-oculto'))) { av.dataset.antes = av.hidden ? '1' : '0'; av.hidden = false; }
    });
    vazio.classList.toggle('k-oculto', achou > 0);
  }
  entrada.addEventListener('input', () => filtrar(entrada.value));
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Escape') { limparBusca(); entrada.blur(); } });
  if (lado) {
    conteudos.base.classList.add('k-aba-base');
    doisLados((largo) => {
      (largo ? ladoRol : conteudos.base).append(base);
      barras.querySelector('[data-k=base]').hidden = largo; barras.hidden = largo && abas.length < 3;
      if (largo && atual === 'base') atual = abas[1][0];
      mostrar(atual);
    });
  } else mostrar(atual);
  return { lado: base, aba: (k) => conteudos[k], mostrar, buscar: (q) => { entrada.value = q; filtrar(q); } };
}

// botão "Animar": a ferramenta abre parada (só a composição); ligar mostra o movimento e a linha do tempo
export function botaoAnimar(ligado, aoMudar) {
  const b = pilula('', { titulo: 'Liga e desliga o movimento' });
  const pintar = () => { b.replaceChildren(svg(ligado ? 'parado' : 'play'), ligado ? 'Deixar parado' : 'Animar'); b.classList.toggle('on', ligado); };
  b.addEventListener('click', () => { ligado = !ligado; pintar(); aoMudar(ligado); });
  pintar(); b.definir = (v) => { ligado = !!v; pintar(); };
  return b;
}

window.KIT = { doisLados, botaoAnimar, ICONE, svg, botaoIcone, pilula, flutuante, flutuanteEscolha, linha, nota, grupo, painel };

// Janela de Modelos (2026-12-15): igual em todas as ferramentas de criação. Abre com TODOS os modelos;
// os chips só filtram. itens: [{ nome, tipo, desenhar(canvas) | img }]; o canvas tem 2× o tamanho do cartão.
export function abrirModelos({ titulo = 'Modelos', itens, aoEscolher, proporcao = 1, rodape = [] }) {
  const el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v); e.append(...f.flat().filter(Boolean)); return e; };
  const tipos = ['Todos', ...new Set(itens.map((i) => i.tipo).filter(Boolean))];
  let cat = 'Todos';
  const fechar = () => { fundo.remove(); removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') fechar(); };
  const chips = el('div', { class: 'k-mod-chips' }), grade = el('div', { class: 'k-mod-grade' });
  const fila = []; let rodando = false;
  const proximo = () => { const f = fila.shift(); if (!f) { rodando = false; return; } try { f(); } catch (e) { console.warn('modelo', e); } setTimeout(proximo, 0); };
  const pinta = () => {
    chips.replaceChildren(...(tipos.length > 2 ? tipos : []).map((t) => el('button', { type: 'button', class: t === cat ? 'on' : '', onclick: () => { cat = t; pinta(); } }, t)));
    grade.replaceChildren(); fila.length = 0;
    for (const it of itens.filter((i) => cat === 'Todos' || i.tipo === cat)) {
      const tela = el('span', { class: 'k-mod-tela', style: `aspect-ratio:${proporcao}` });
      if (it.img) tela.append(el('img', { src: it.img, alt: '' }));
      else if (it.desenhar) { const c = el('canvas', { width: 320, height: Math.round(320 / proporcao) }); tela.append(c); fila.push(() => it.desenhar(c)); }
      grade.append(el('button', { type: 'button', class: 'k-mod-item', title: it.nome, onclick: () => { fechar(); aoEscolher(it); } }, tela, el('span', { class: 'k-mod-nome' }, it.nome), it.tipo && cat === 'Todos' ? el('small', {}, it.tipo) : null));
    }
    if (!rodando) { rodando = true; setTimeout(proximo, 30); }
  };
  const fundo = el('div', { class: 'k-mod-fundo', onclick: (e) => { if (e.target === fundo) fechar(); } },
    el('div', { class: 'k-mod-janela', role: 'dialog', 'aria-label': titulo },
      el('div', { class: 'k-mod-topo' }, el('b', {}, titulo), el('button', { type: 'button', class: 'k-mod-x', 'aria-label': 'Fechar', onclick: fechar }, '✕')),
      chips, el('div', { class: 'k-mod-corpo' }, grade, rodape.length ? el('div', { class: 'k-mod-rodape' }, ...rodape) : null)));
  document.body.append(fundo); addEventListener('keydown', esc); pinta();
  return fechar;
}

// ---------------------------------------------------------------- câmera 2D (2026-12-15)
// Vistas prontas: grade de miniaturas (desenhadas de verdade) com tecla 1–9, como no Metal 3D do Rafael.
export function vistasProntas({ vistas, desenhar, aoEscolher, proporcao = 1, atual = () => null }) {
  const caixa = document.createElement('div'); caixa.className = 'k-vistas';
  const botoes = vistas.map((v, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = `${v.nome} (${i + 1})`;
    const c = document.createElement('canvas'); c.width = 168; c.height = Math.round(168 / proporcao);
    b.append(c, Object.assign(document.createElement('i'), { textContent: i + 1 }), Object.assign(document.createElement('span'), { textContent: v.nome }));
    b.addEventListener('click', () => { aoEscolher(v); pintarAtual(); });
    return b;
  });
  caixa.append(...botoes);
  const pintarAtual = () => { const a = atual(); botoes.forEach((b, i) => b.classList.toggle('on', a === vistas[i].id)); };
  caixa.redesenhar = (prop = proporcao) => { botoes.forEach((b, i) => { const c = b.querySelector('canvas'); c.height = Math.round(168 / prop); try { desenhar(c, vistas[i]); } catch (e) { console.warn(e); } }); pintarAtual(); };
  caixa.pintarAtual = pintarAtual;
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.k-mod-fundo, .fx-fundo, .fx-balao')) return;
    const n = Number(e.key); if (n >= 1 && n <= vistas.length) { e.preventDefault(); aoEscolher(vistas[n - 1]); pintarAtual(); }
  });
  return caixa;
}

// (o desfoque 2D antigo, um borrão radial, saiu em 2026-12-15: agora a lente fica em comum/folha.js)
