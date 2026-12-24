// Interface: painéis, ligações de controles, prancheta com réguas e zoom, barra flutuante, projetos e modal de exportação.
import { lerCaminho, Projetos } from './state.js';
import { MATERIAIS, CATEGORIAS, amostraCSS, definicao, SUPERFICIES, amostraSuperficie } from './materials.js';
import { ANIMACOES, nomeAnimacao } from './animations.js';
import { LUZES, VISTAS } from './scene.js';
import { LISTA_FORMAS, iconeForma, FONTES } from './shapes.js';
import { suportaMP4, dimensoesImagem, dimensoesVideo } from './export.js';
import { MODELOS } from './modelos.js';
import { ESTILOS } from './materials.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const num = (v, d = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export const FORMATOS = {
  post: { nome: 'Post 1:1', w: 1080, h: 1080 },
  story: { nome: 'Story 9:16', w: 1080, h: 1920 },
  paisagem: { nome: 'Paisagem 16:9', w: 1920, h: 1080 },
  a4: { nome: 'A4', w: 2480, h: 3508, dpi: 300, unit: 'mm' },
  personalizado: { nome: 'Personalizado' },
};

const UNIDADES = {
  px: { nome: 'px', dePx: (px) => px, paraPx: (v) => v, casas: 0 },
  mm: { nome: 'mm', dePx: (px, dpi) => px / dpi * 25.4, paraPx: (v, dpi) => v / 25.4 * dpi, casas: 1 },
  cm: { nome: 'cm', dePx: (px, dpi) => px / dpi * 2.54, paraPx: (v, dpi) => v / 2.54 * dpi, casas: 2 },
  pol: { nome: 'pol', dePx: (px, dpi) => px / dpi, paraPx: (v, dpi) => v * dpi, casas: 2 },
};

const FORMATO_SAIDA = {
  'camera.lente.forca': v => (v < 0.005 ? 'nítido' : Math.round(v * 50) + '%'), 'camera.lente.foco': v => Math.round(v * 100) + '%',
  'shape.depth': v => num(v), 'shape.scale': v => num(v) + '×', 'shape.bevelSize': v => num(v, 3), 'shape.bevelThickness': v => num(v, 3),
  'shape.bevelSegments': v => String(v), 'shape.curveSegments': v => String(v),
  'material.texScale': v => num(v) + '×', 'material.relief': v => num(v) + '×',
  'material.roughness': v => num(v), 'material.metalness': v => num(v), 'material.clearcoat': v => num(v),
  'material.color': v => v, 'board.bg.color': v => v, 'board.bg.color2': v => v, 'board.bg.angle': v => Math.round(v) + '°',
  'anim.duration': v => num(v, 1) + ' s', 'anim.intensity': v => num(v) + '×',
  'light.envIntensity': v => num(v), 'light.exposure': v => num(v), 'light.shadowOpacity': v => Math.round(v * 100) + '%', 'light.shadowSoftness': v => String(v),
  'camera.fov': v => Math.round(v) + '°', 'content.threshold': v => String(v),
  'shape.plateRatio': v => num(v), 'shape.plateDepth': v => num(v), 'shape.plateBevel': v => num(v, 3), 'shape.logoSize': v => Math.round(v * 100) + '%',
  'shape.reliefHeight': v => num(v, 3), 'shape.reliefRound': v => num(v, 3), 'shape.reliefSoft': v => num(v, 3),
  'material.ior': v => num(v), 'material.dispersion': v => num(v), 'material.thickness': v => num(v) + '×', 'material.rim': v => num(v), 'material.logoColor': v => v,
  'light.glowColor': v => v, 'light.glowIntensity': v => num(v), 'light.glowSize': v => num(v) + '×', 'light.glowX': v => num(v), 'light.glowY': v => num(v), 'light.glowFill': v => num(v), 'light.reflection': v => Math.round(v * 100) + '%', 'material.styleSize': v => num(v, 1) + ' px', 'material.styleContrast': v => num(v), 'material.styleBright': v => num(v), 'material.styleLight': v => v, 'material.styleDark': v => v,
};

export class UI {
  constructor(app) {
    this.app = app;
    this.zoom = 1;
    this.ajustar = true;
    this.camada = 'objeto';
    this.categoria = 'Todos';
    this.exportandoAgora = false;
    this.palco = $('#palco');
    this.rolagem = $('#palcoRolagem');
    this.prancheta = $('#prancheta');
    this.reguaH = $('#reguaH');
    this.reguaV = $('#reguaV');
  }

  get estado() { return this.app.estado; }

  iniciar() {
    this.montarListas();
    this.ligarControles();
    this.ligarPainelPrancheta();
    this.ligarBarra();
    this.ligarArquivos();
    this.ligarTeclado();
    this.ligarProjetos();
    this.ligarExportacao();
    new ResizeObserver(() => this.layout()).observe(this.rolagem);
    this.rolagem.addEventListener('scroll', () => this.desenharReguas(), { passive: true });
    window.addEventListener('hub-tema', () => this.desenharReguas());
  }

  // ---------------------------------------------------------------- construção das listas
  montarListas() {
    const formasHTML = LISTA_FORMAS.map(f => `<button data-forma="${f.id}" title="${f.nome}" aria-label="${f.nome}">${iconeForma(f.id)}</button>`).join('');
    $('#gradeFormas').innerHTML = formasHTML;
    $('#popFormas').innerHTML = formasHTML;

    const sel = $('#textoFonte');
    sel.innerHTML = FONTES.map(f => `<option value="${f.id}" style="font-family:${f.css.replace(/"/g, "'")};font-weight:${f.peso || 400}">${f.nome}</option>`).join('');

    $('#chipsCategorias').innerHTML = ['Todos', ...CATEGORIAS].map(c => `<button class="chip${c === 'Todos' ? ' ativo' : ''}" data-cat="${c}">${c}</button>`).join('');
    this.montarMateriais();

    $('#listaAnims').innerHTML = ANIMACOES.map(a =>
      `<button class="anim" data-anim="${a.id}"><svg viewBox="0 0 24 24"><path d="${a.icone}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${a.nome}</button>`).join('');

    const btnLuz = ([id, l]) => `<button class="luz" data-luz="${id}"><i style="background:${l.amostra}"></i><span>${l.nome}</span></button>`;
    $('#gradeLuzesFoto').innerHTML = Object.entries(LUZES).filter(([, l]) => l.grupo === 'foto').map(btnLuz).join('');
    $('#gradeLuzes').innerHTML = Object.entries(LUZES).filter(([, l]) => l.grupo !== 'foto').map(btnLuz).join('');
    $('#gradeSuperficies').innerHTML = SUPERFICIES.map((d) =>
      `<button class="sup" data-sup="${d.id}" title="${d.nome}${d.proc ? ' (procedural)' : ''}"><i style="background:${amostraSuperficie(d)}"></i><span>${d.nome}</span></button>`).join('');
  }

  montarMateriais() {
    const cor = this.estado.material.color;
    let html = '';
    const cats = this.categoria === 'Todos' ? CATEGORIAS : [this.categoria];
    for (const c of cats) {
      if (this.categoria === 'Todos') html += `<div class="mat-cat">${c}</div>`;
      for (const m of MATERIAIS.filter(x => x.cat === c)) {
        html += `<button class="mat" data-mat="${m.id}" title="${m.nome}"><i style="background:${amostraCSS(m, cor)}"></i>${m.nome}</button>`;
      }
    }
    $('#gradeMateriais').innerHTML = html;
    this.marcarAtivos();
  }

  // ---------------------------------------------------------------- controles genéricos
  ligarControles() {
    for (const el of $$('[data-bind]')) {
      const caminho = el.dataset.bind;
      const modo = el.dataset.commit === 'arrastar' ? 'arrastar' : 'agora';
      const ler = () => el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? Number(el.value) : el.value;
      el.addEventListener('input', () => {
        this.app.definir(caminho, ler(), modo);
        if (el.type === 'range') this.preencherRange(el);
      });
      el.addEventListener('change', () => this.app.registrar());
    }
    for (const seg of $$('[data-seg]')) {
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-v]');
        if (!b) return;
        const caminho = seg.dataset.seg;
        if (caminho === 'shape.bevelProfile') {
          this.app.definirVarios({ 'shape.bevelProfile': b.dataset.v, 'shape.bevelEnabled': b.dataset.v !== 'nenhum' });
        } else this.app.definir(caminho, b.dataset.v, 'agora');
      });
    }

    // abas
    for (const b of $$('[data-aba-esq]')) b.addEventListener('click', () => this.abaEsquerda(b.dataset.abaEsq));
    for (const b of $$('[data-ir]')) b.addEventListener('click', () => this.ir(b.dataset.ir));
    for (const b of $$('[data-tipo]')) b.addEventListener('click', () => this.tipoConteudo(b.dataset.tipo));
    for (const b of $$('[data-sub]')) b.addEventListener('click', () => this.subAba(b.dataset.sub));

    // camadas

    // formas
    const escolherForma = (e) => {
      const b = e.target.closest('[data-forma]');
      if (!b) return;
      this.app.usarForma(b.dataset.forma);
      $('#popFormas').hidden = true;
    };
    $('#gradeFormas').addEventListener('click', escolherForma);
    $('#popFormas').addEventListener('click', escolherForma);

    // materiais
    $('#chipsCategorias').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      this.categoria = b.dataset.cat;
      $$('.chip').forEach(c => c.classList.toggle('ativo', c === b));
      this.montarMateriais();
    });
    $('#gradeMateriais').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mat]');
      if (b) this.app.usarMaterial(b.dataset.mat);
    });
    $('#btnRestaurarTextura').addEventListener('click', () => this.app.definirVarios({
      'material.roughness': null, 'material.metalness': null, 'material.clearcoat': null, 'material.texScale': 1, 'material.relief': 1,
      'material.ior': null, 'material.dispersion': null, 'material.thickness': null, 'material.rim': null,
    }));

    // animações
    $('#listaAnims').addEventListener('click', (e) => {
      const b = e.target.closest('[data-anim]');
      if (b) this.app.usarAnimacao(b.dataset.anim);
    });
    $('#btnPlayAnim').addEventListener('click', () => this.app.alternarPlay());

    // luzes
    const AMOSTRA_ESTILO = {
      nenhum: 'radial-gradient(circle at 35% 30%, #fff 0 8%, #b9bab4 40%, #6c6d68)',
      pontilhado: 'conic-gradient(#1c1d18 25%, #e4f55a 0 50%, #1c1d18 0 75%, #e4f55a 0) 0 0/6px 6px',
      reticula: 'radial-gradient(circle, #1c1d18 38%, transparent 42%) 0 0/7px 7px, #c9cbb2',
      linhas: 'repeating-linear-gradient(45deg, #1c1d18 0 2px, #d7d9c4 2px 5px)',
      chapado: 'linear-gradient(135deg, #e4f55a 0 40%, #9aa83a 40% 70%, #1c1d18 70%)',
      arcoiris: 'conic-gradient(from 20deg, #ff3b7f, #ffb02e, #d7ff3a, #2ee6a6, #2ea8ff, #8f5bff, #ff3b7f)',
    };
    $('#gradeEstilos').innerHTML = Object.entries(ESTILOS).map(([id, nome]) =>
      `<button class="estilo" data-estilo="${id}"><i style="background:${AMOSTRA_ESTILO[id]}"></i><span>${nome}</span></button>`).join('');
    $('#gradeEstilos').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-estilo]');
      if (b) this.app.definir('material.style', b.dataset.estilo, 'agora');
    });
    for (const g of ['#gradeLuzes', '#gradeLuzesFoto']) $(g).addEventListener('click', (e) => {
      const b = e.target.closest('[data-luz]');
      if (b) this.app.usarLuz(b.dataset.luz);
    });
    $('#gradeSuperficies').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sup]');
      if (b) this.app.definir('material.surf', b.dataset.sup, 'agora');
    });

    // vistas
    for (const b of $$('[data-vista]')) b.addEventListener('click', () => this.app.usarVista(b.dataset.vista));

    // texto
    const aplicarTexto = () => {
      const t = $('#textoEntrada').value.trim();
      if (!t) { this.aviso('Digite um texto primeiro.'); return; }
      this.app.usarTexto(t, $('#textoFonte').value);
    };
    $('#btnAplicarTexto').addEventListener('click', aplicarTexto);
    $('#textoEntrada').addEventListener('keydown', (e) => { if (e.key === 'Enter') aplicarTexto(); });
    $('#textoFonte').addEventListener('change', () => {
      $('#textoEntrada').style.fontFamily = FONTES.find(f => f.id === $('#textoFonte').value)?.css || '';
      if (this.estado.content.type === 'text') aplicarTexto();
    });

    // nome do projeto
    const nome = $('#nomeProjeto');
    nome.addEventListener('change', () => this.app.renomearAtual(nome.value.trim() || 'Sem título'));
    nome.addEventListener('keydown', (e) => { if (e.key === 'Enter') nome.blur(); });

    $('#btnDesfazerTopo').addEventListener('click', () => this.app.desfazer());
    $('#btnRefazerTopo').addEventListener('click', () => this.app.refazer());
  }

  preencherRange(el) {
    const min = Number(el.min || 0), max = Number(el.max || 100);
    el.style.setProperty('--p', ((Number(el.value) - min) / (max - min) * 100) + '%');
  }

  abaEsquerda(id) {
    $$('[data-aba-esq]').forEach(b => b.classList.toggle('ativa', b.dataset.abaEsq === id));
    $$('[data-corpo-esq]').forEach(c => { c.hidden = c.dataset.corpoEsq !== id; });
    if (id === 'projetos') this.listarProjetos();
  }
  // abas da direita, num nível só: Forma, Material (com Textura), Luz, Câmera e Animação.
  // Logo, cores e formato ficam à esquerda; em tela estreita viram a aba Base.
  ir(id) {
    this.aba = id;
    const objeto = ['forma', 'material', 'animacao'].includes(id);
    $$('[data-ir]').forEach(b => b.classList.toggle('sel', b.dataset.ir === id));
    $$('[data-painel]').forEach(s => { s.hidden = s.dataset.painel !== (objeto ? 'objeto' : id); });
    $$('[data-corpo-dir]').forEach(c => { c.hidden = c.dataset.corpoDir !== (id === 'animacao' ? 'animacao' : 'design'); });
    if (id === 'forma') this.subAba('forma');
    if (id === 'material') this.subAba(this.subMaterial || 'material');
    $('#painelDir').scrollTop = 0;
  }
  subAba(id) {
    if (id !== 'forma') this.subMaterial = id;
    $('.ch-sub').hidden = id === 'forma';
    $$('[data-sub]').forEach(b => b.classList.toggle('ativo', b.dataset.sub === id));
    $$('[data-corpo-sub]').forEach(c => { c.hidden = c.dataset.corpoSub !== id; });
  }
  tipoConteudo(id) {
    $$('[data-tipo]').forEach(b => b.classList.toggle('ativo', b.dataset.tipo === id));
    $$('[data-corpo-tipo]').forEach(c => { c.hidden = c.dataset.corpoTipo !== id; });
  }

  // ---------------------------------------------------------------- prancheta (painel)
  ligarPainelPrancheta() {
    const b = () => this.estado.board;
    $('#formato').addEventListener('change', (e) => {
      const f = FORMATOS[e.target.value];
      const mud = { 'board.preset': e.target.value };
      if (f.w) { mud['board.width'] = f.w; mud['board.height'] = f.h; }
      if (f.dpi) mud['board.dpi'] = f.dpi;
      if (f.unit) mud['board.unit'] = f.unit;
      this.app.definirVarios(mud);
      this.ajustar = true;
    });
    const aoMudarDim = (eixo) => (e) => {
      const u = UNIDADES[b().unit];
      let px = Math.round(u.paraPx(Number(e.target.value), b().dpi));
      if (!isFinite(px) || px <= 0) { this.refletir(); return; }
      px = Math.max(16, Math.min(12000, px));
      const w = eixo === 'w' ? px : b().width, h = eixo === 'h' ? px : b().height;
      this.app.definirVarios({ 'board.width': w, 'board.height': h, 'board.preset': this.formatoDe(w, h, b().dpi) });
      this.ajustar = true;
    };
    $('#larguraIn').addEventListener('change', aoMudarDim('w'));
    $('#alturaIn').addEventListener('change', aoMudarDim('h'));
    $('#btnTrocarOrient').addEventListener('click', () => {
      const { width: w, height: h } = b();
      this.app.definirVarios({ 'board.width': h, 'board.height': w, 'board.preset': this.formatoDe(h, w, b().dpi) });
      this.ajustar = true;
    });
    $('#unidade').addEventListener('change', (e) => this.app.definir('board.unit', e.target.value, 'agora'));
    $('#dpiSel').addEventListener('change', (e) => {
      if (e.target.value === 'outro') {
        $('#dpiOutroWrap').hidden = false;
        $('#dpiOutro').value = b().dpi;
        $('#dpiOutro').focus();
      } else {
        $('#dpiOutroWrap').hidden = true;
        this.app.definirVarios({ 'board.dpi': Number(e.target.value), 'board.preset': this.formatoDe(b().width, b().height, Number(e.target.value)) });
      }
    });
    $('#dpiOutro').addEventListener('change', (e) => {
      const d = Math.max(10, Math.min(2400, Math.round(Number(e.target.value) || 72)));
      this.app.definir('board.dpi', d, 'agora');
    });
  }

  formatoDe(w, h, dpi) {
    for (const [id, f] of Object.entries(FORMATOS)) {
      if (f.w === w && f.h === h && (!f.dpi || f.dpi === dpi)) return id;
    }
    return 'personalizado';
  }

  // ---------------------------------------------------------------- barra flutuante
  ligarBarra() {
    $('#bbUpload').addEventListener('click', () => $('#arquivo').click());
    $('#bbTexto').addEventListener('click', () => {
      this.tipoConteudo('texto'); if (!$('#lado').offsetParent) this.ir('base');
      const t = $('#textoEntrada'); t.focus(); t.select();
    });
    $('#bbForma').addEventListener('click', (e) => { e.stopPropagation(); $('#popFormas').hidden = !$('#popFormas').hidden; });
    document.addEventListener('click', (e) => { if (!e.target.closest('.pop-ancora')) $('#popFormas').hidden = true; });
    $('#bbDesfazer').addEventListener('click', () => this.app.desfazer());
    $('#bbRefazer').addEventListener('click', () => this.app.refazer());
    $('#bbPlay').addEventListener('click', () => this.app.alternarPlay());
    $('#bbAnimNome').addEventListener('click', () => { this.ir('animacao'); });
    $('#bbZoomMenos').addEventListener('click', () => this.definirZoom(this.zoom / 1.25));
    $('#bbZoomMais').addEventListener('click', () => this.definirZoom(this.zoom * 1.25));
    $('#bbZoomAjustar').addEventListener('click', () => { this.ajustar = true; this.layout(); });
    let cliqueZoom = null;
    $('#bbZoomValor').addEventListener('click', () => {
      clearTimeout(cliqueZoom);
      cliqueZoom = setTimeout(() => { this.ajustar = true; this.layout(); }, 220);
    });
    $('#bbZoomValor').addEventListener('dblclick', () => { clearTimeout(cliqueZoom); this.definirZoom(1); });
    // ctrl + roda = zoom da prancheta
    this.rolagem.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      this.definirZoom(this.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
  }

  // o quadro nunca fica menor que a área (igual ao Compasso): o zoom só aproxima; voltar ao mínimo = ajustar à janela
  zoomAjuste() {
    const b = this.estado.board, r = this.rolagem;
    return Math.max(0.02, Math.min((r.clientWidth - 80) / b.width, (r.clientHeight - 160) / b.height));
  }
  definirZoom(z) {
    const min = this.zoomAjuste();
    if (z <= min * 1.001) { this.ajustar = true; this.layout(); return; }
    this.ajustar = false;
    this.zoom = Math.min(Math.max(4, min * 4), z);
    this.layout();
  }

  // ---------------------------------------------------------------- arquivos e arrastar/soltar
  ligarArquivos() {
    const input = $('#arquivo');
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (f) this.app.carregarArquivo(f);
      input.value = '';
    });
    const zona = $('#zonaSoltar');
    let cont = 0;
    const temArquivo = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    window.addEventListener('dragover', (e) => { if (temArquivo(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => { if (temArquivo(e)) e.preventDefault(); });
    this.palco.addEventListener('dragenter', (e) => { if (!temArquivo(e)) return; cont++; zona.classList.add('ativo'); });
    this.palco.addEventListener('dragleave', () => { cont = Math.max(0, cont - 1); if (!cont) zona.classList.remove('ativo'); });
    this.palco.addEventListener('drop', (e) => {
      e.preventDefault();
      cont = 0; zona.classList.remove('ativo');
      const f = e.dataTransfer.files?.[0];
      if (f) this.app.carregarArquivo(f);
    });
  }

  ligarTeclado() {
    window.addEventListener('keydown', (e) => {
      const alvo = e.target;
      const editando = alvo.closest?.('input[type=text], input[type=number], textarea, select, [contenteditable]');
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        if (editando) return;
        e.preventDefault();
        if (e.shiftKey) this.app.refazer(); else this.app.desfazer();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') { if (editando) return; e.preventDefault(); this.app.refazer(); return; }
      if (editando || mod || $('#modalExportar').open || $('#modalModelos').open) return;
      if (e.key.toLowerCase() === 'm') { this.abrirModelos(); return; }
      if (e.code === 'Space' && !alvo.closest('button')) { e.preventDefault(); this.app.alternarPlay(); }
      else if (e.key === '0') { this.ajustar = true; this.layout(); }
      else if (e.key === '+' || e.key === '=') this.definirZoom(this.zoom * 1.25);
      else if (e.key === '-') this.definirZoom(this.zoom / 1.25);
      else if (e.key === 'Escape') $('#popFormas').hidden = true;
    });
  }

  // ---------------------------------------------------------------- layout da prancheta e réguas
  layout() {
    const b = this.estado.board;
    const r = this.rolagem;
    if (!r.clientWidth) return;
    if (this.ajustar || this.zoom < this.zoomAjuste()) { this.ajustar = true; this.zoom = this.zoomAjuste(); }
    const cssW = Math.max(1, Math.round(b.width * this.zoom));
    const cssH = Math.max(1, Math.round(b.height * this.zoom));
    this.prancheta.style.width = cssW + 'px';
    this.prancheta.style.height = cssH + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pw = cssW * dpr, ph = cssH * dpr;
    const lim = 2048 / Math.max(pw, ph);
    if (lim < 1) { pw *= lim; ph *= lim; }
    // mantém a proporção exata da prancheta no buffer
    ph = Math.max(1, Math.round(pw * b.height / b.width));
    this.app.estudio.definirTamanho(pw, ph);
    this.app.estudio.render(); // evita um quadro vazio após redimensionar o buffer
    this.app.pedirRender();
    $('#bbZoomValor').textContent = Math.round(this.zoom * 100) + '%';
    requestAnimationFrame(() => this.desenharReguas());
  }

  desenharReguas() {
    const dpr = window.devicePixelRatio || 1;
    const pr = this.prancheta.getBoundingClientRect();
    const b = this.estado.board;
    const z = this.zoom;
    const passos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
    const passo = passos.find(p => p * z >= 56) || 5000;
    const sub = passo * z / 10 >= 5 ? passo / 10 : passo / 5;

    const desenhar = (cv, horizontal) => {
      const rr = cv.getBoundingClientRect();
      const W = Math.max(1, Math.round(rr.width * dpr)), H = Math.max(1, Math.round(rr.height * dpr));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rr.width, rr.height);
      const comp = horizontal ? rr.width : rr.height;
      const esp = horizontal ? rr.height : rr.width;
      const origem = horizontal ? pr.left - rr.left : pr.top - rr.top;
      const total = horizontal ? b.width : b.height;
      // faixa da prancheta
      const css = getComputedStyle(document.documentElement), corTema = (n, p) => css.getPropertyValue(n).trim() || p;
      ctx.fillStyle = corTema('--acento-suave', 'rgba(216,244,0,.45)');
      if (horizontal) ctx.fillRect(origem, 0, total * z, esp); else ctx.fillRect(0, origem, esp, total * z);
      ctx.fillStyle = corTema('--tinta', '#111110');
      if (horizontal) { ctx.fillRect(origem, esp - 2, 1, 2); ctx.fillRect(origem + total * z - 1, esp - 2, 1, 2); }
      else { ctx.fillRect(esp - 2, origem, 2, 1); ctx.fillRect(esp - 2, origem + total * z - 1, 2, 1); }
      const ini = Math.floor(-origem / z / sub) * sub;
      const fim = (comp - origem) / z;
      ctx.strokeStyle = corTema('--linha-2', '#8d8d86');
      ctx.fillStyle = corTema('--texto-3', '#55554f');
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let v = ini; v <= fim; v += sub) {
        const p = Math.round(origem + v * z) + 0.5;
        const maior = Math.abs(v / passo - Math.round(v / passo)) < 1e-6;
        const tam = maior ? esp * 0.5 : esp * 0.22;
        if (horizontal) { ctx.moveTo(p, esp); ctx.lineTo(p, esp - tam); }
        else { ctx.moveTo(esp, p); ctx.lineTo(esp - tam, p); }
        if (maior) {
          const txt = String(Math.round(v));
          if (horizontal) ctx.fillText(txt, p + 3, 10);
          else { ctx.save(); ctx.translate(10, p + 3); ctx.rotate(-Math.PI / 2); ctx.fillText(txt, 0, 0); ctx.restore(); }
        }
      }
      ctx.stroke();
    };
    desenhar(this.reguaH, true);
    desenhar(this.reguaV, false);
  }

  // ---------------------------------------------------------------- refletir estado na interface
  refletir() {
    const e = this.estado;
    for (const el of $$('[data-bind]')) {
      let v = lerCaminho(e, el.dataset.bind);
      const nulo = el.dataset.nulo;
      if (nulo) {
        const padrao = v == null;
        if (padrao) v = this.app.padroesMaterial?.[nulo] ?? 0;
        el.classList.toggle('padrao', padrao);
      }
      if (el.type === 'checkbox') el.checked = !!v;
      else if (document.activeElement !== el || el.type !== 'text') el.value = v;
      if (el.type === 'range') this.preencherRange(el);
    }
    for (const o of $$('[data-out]')) {
      const c = o.dataset.out;
      let v = lerCaminho(e, c);
      let padrao = false;
      if (v == null && c.startsWith('material.')) { v = this.app.padroesMaterial?.[c.split('.')[1]] ?? 0; padrao = true; }
      o.textContent = (FORMATO_SAIDA[c] || String)(v) + (padrao ? ' · padrão' : '');
      o.classList.toggle('padrao', padrao);
    }
    for (const seg of $$('[data-seg]')) {
      let v = lerCaminho(e, seg.dataset.seg);
      if (seg.dataset.seg === 'shape.bevelProfile' && !e.shape.bevelEnabled) v = 'nenhum';
      $$('button', seg).forEach(b => b.classList.toggle('ativo', b.dataset.v === v));
    }
    // fundo
    const pf = $('#app');
    pf.classList.toggle('fundo-gradiente', e.board.bg.type === 'gradiente');
    pf.classList.toggle('fundo-transparente', e.board.bg.type === 'transparente');
    this.prancheta.classList.toggle('transparente', e.board.bg.type === 'transparente');
    this.refletirPrancheta();

    // conteúdo
    $('#campoLimiar').hidden = !(e.content.type === 'image' || (e.content.type === 'svg' && this.app.svgRasterizado));
    const ca = $('#arquivoAtual');
    ca.textContent = (e.content.type === 'svg' || e.content.type === 'image') ? `Arquivo: ${e.content.name}` : '';
    if (document.activeElement !== $('#textoEntrada') && e.content.type === 'text') $('#textoEntrada').value = e.content.text;
    if (document.activeElement !== $('#textoFonte')) $('#textoFonte').value = e.content.font;
    $('#textoEntrada').style.fontFamily = FONTES.find(f => f.id === e.content.font)?.css || '';
    const def = definicao(e.material.id);
    $('#notaCor').textContent = def.usaCor
      ? (def.id.startsWith('pin_') ? 'Cor do esmalte (as laterais são de metal).' : def.id === 'adesivo_vinil' ? 'Cor da borda do adesivo (a face é vinil branco fosco).' : '')
      : `“${def.nome}” tem cor própria; a cor base não se aplica.`;
    $$('#gradeMateriais .mat').forEach(b => {
      const m = definicao(b.dataset.mat);
      if (m.usaCor) b.querySelector('i').style.background = amostraCSS(m, e.material.color);
    });

    // camadas / rodapé / barra
    $('#camadaPranchetaInfo').textContent = `${e.board.width} × ${e.board.height} px · ${FORMATOS[e.board.preset]?.nome || 'Personalizado'}`;
    $('#camadaObjetoInfo').textContent = `${e.content.name} · ${def.nome}`;
    $('#camadaLuzInfo').textContent = LUZES[e.light.preset]?.nome || '—';
    $('#camadaCameraInfo').textContent = `${VISTAS[e.camera.view]?.nome || 'Livre'} · ${Math.round(e.camera.fov)}°`;
    $('#rodapeEsq').textContent = `${e.content.name} · ${def.nome} · ${e.board.dpi} dpi`;
    const u = UNIDADES[e.board.unit];
    $('#rodapeDir').textContent = e.board.unit === 'px'
      ? `${e.board.width} × ${e.board.height} px`
      : `${num(u.dePx(e.board.width, e.board.dpi), u.casas)} × ${num(u.dePx(e.board.height, e.board.dpi), u.casas)} ${u.nome} · ${e.board.width} × ${e.board.height} px`;
    $('#bbAnimNome').textContent = nomeAnimacao(e.anim.type) + (e.anim.float ? ' + flutuar' : '');
    const playIco = e.anim.playing ? '#i-pause' : '#i-play';
    $('#bbPlay use').setAttribute('href', playIco);
    $('#btnPlayAnim use').setAttribute('href', playIco);
    if (document.activeElement !== $('#nomeProjeto')) $('#nomeProjeto').value = e.name;
    document.title = `${e.name} · Efeito 3D`;
    this.marcarAtivos();
    this.atualizarDesfazer();
  }

  refletirPrancheta() {
    const b = this.estado.board;
    const u = UNIDADES[b.unit];
    $('#formato').value = b.preset;
    if (document.activeElement !== $('#larguraIn')) $('#larguraIn').value = +u.dePx(b.width, b.dpi).toFixed(u.casas);
    if (document.activeElement !== $('#alturaIn')) $('#alturaIn').value = +u.dePx(b.height, b.dpi).toFixed(u.casas);
    $('#unidade').value = b.unit;
    const padrao = ['72', '150', '300', '600'].includes(String(b.dpi));
    if (document.activeElement !== $('#dpiSel')) $('#dpiSel').value = padrao ? String(b.dpi) : 'outro';
    $('#dpiOutroWrap').hidden = padrao;
    if (!padrao && document.activeElement !== $('#dpiOutro')) $('#dpiOutro').value = b.dpi;
    const cm = (px) => num(px / b.dpi * 2.54, 1);
    const pol = (px) => num(px / b.dpi, 2);
    $('#ajudaImpressao').innerHTML = `Impresso a <b>${b.dpi} dpi</b>: <b>${cm(b.width)} × ${cm(b.height)} cm</b> (${pol(b.width)} × ${pol(b.height)} pol).`;
  }

  marcarAtivos() {
    const e = this.estado;
    $$('[data-mat]').forEach(b => b.classList.toggle('ativo', b.dataset.mat === e.material.id));
    $$('[data-anim]').forEach(b => b.classList.toggle('ativo', b.dataset.anim === e.anim.type));
    $$('[data-luz]').forEach(b => b.classList.toggle('ativo', b.dataset.luz === e.light.preset));
    $$('[data-sup]').forEach(b => b.classList.toggle('ativo', b.dataset.sup === (e.material.surf || 'nenhuma')));
    $('#ajustesSuperficie').hidden = !e.material.surf || e.material.surf === 'nenhuma';
    $('#grupoFundoHDRI').classList.toggle('inativo', LUZES[e.light.preset]?.grupo !== 'foto');
    const relevo = e.shape.mode === 'relevo';
    $('#formaRelevo').hidden = !relevo; $('#formaVolume').hidden = relevo;
    $('#campoProporcao').hidden = !(e.shape.plateBase === 'chapa' || e.shape.plateBase === 'arredondada');
    $('#campoCorLogo').hidden = e.material.logoFinish !== 'cor';
    $('#grupoVidro').hidden = !this.app.padroesMaterial?.vidro;
    $('#ajustesBrilho').hidden = !e.light.glow;
    $$('[data-estilo]').forEach(b => b.classList.toggle('ativo', b.dataset.estilo === (e.material.style || 'nenhum')));
    $('#ajustesEstilo').hidden = !e.material.style || e.material.style === 'nenhum';
    $('#coresEstilo').hidden = e.material.style === 'arcoiris';
    $('#ajustesEstilo [data-bind="material.styleSize"]').closest('.campo').hidden = e.material.style === 'arcoiris' || e.material.style === 'chapado';
    $$('[data-vista]').forEach(b => b.classList.toggle('ativo', b.dataset.vista === e.camera.view));
    $$('[data-forma]').forEach(b => b.classList.toggle('ativo', e.content.type === 'preset' && b.dataset.forma === e.content.preset));
  }

  atualizarDesfazer() {
    const h = this.app.historico;
    for (const id of ['#bbDesfazer', '#btnDesfazerTopo']) $(id).disabled = !h.podeDesfazer();
    for (const id of ['#bbRefazer', '#btnRefazerTopo']) $(id).disabled = !h.podeRefazer();
  }

  tempo(fase) { $('#tempoBarra').style.width = (fase * 100).toFixed(1) + '%'; }

  carregando(sim) { $('#carregando').hidden = !sim; }

  status(estado, texto) {
    const s = $('#status');
    s.dataset.estado = estado;
    s.querySelector('span').textContent = texto;
  }

  async abrirModelos() {
    const modal = $('#modalModelos'), grade = $('#gradeModelos');
    const e = this.estado, bate = (m) => e.material.id === m.mat && e.light.preset === m.luz && (e.material.surf || 'nenhuma') === (m.sup?.id || 'nenhuma') && e.board.bg?.color === m.bg?.color
      && (e.material.style || 'nenhum') === (m.estilo?.id || 'nenhum') && (!m.forma || e.shape.mode === m.forma.mode);
    grade.innerHTML = MODELOS.map((m) => `<button type="button" class="modelo${bate(m) ? ' ativo' : ''}" data-modelo="${m.id}"><div class="tela vazia"></div><span>${m.nome}</span></button>`).join('');
    if (!modal.open) modal.showModal();
    const job = (this._jobModelos = (this._jobModelos || 0) + 1);
    for (const m of MODELOS) {
      if (job !== this._jobModelos || !modal.open) return;
      const tela = grade.querySelector(`[data-modelo="${m.id}"] .tela`);
      try {
        const c = await this.app.previaModelo(m.id);
        if (c && tela) { const cl = document.createElement('canvas'); cl.width = c.width; cl.height = c.height; cl.getContext('2d').drawImage(c, 0, 0); tela.replaceChildren(cl); tela.classList.remove('vazia'); }
      } catch (err) { console.error(err); }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  carregandoLuz(carregando) { const el = $('#luzCarregando'); if (el) el.hidden = !carregando; }

  aviso(texto, tipo = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + tipo;
    t.textContent = texto;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  // ---------------------------------------------------------------- projetos
  ligarProjetos() {
    $('#btnNovoProjeto').addEventListener('click', () => this.app.novoProjeto());
    $('#listaProjetos').addEventListener('click', (e) => {
      const li = e.target.closest('[data-proj]');
      if (!li) return;
      const id = li.dataset.proj;
      const acao = e.target.closest('[data-acao]')?.dataset.acao;
      if (acao === 'duplicar') this.app.duplicarProjeto(id);
      else if (acao === 'renomear') {
        const atual = Projetos.listar().find(p => p.id === id)?.nome || '';
        const novo = prompt('Novo nome do projeto:', atual);
        if (novo && novo.trim()) this.app.renomearProjeto(id, novo.trim());
      } else if (acao === 'excluir') {
        const nome = Projetos.listar().find(p => p.id === id)?.nome || 'este projeto';
        if (confirm(`Excluir “${nome}”? Esta ação não pode ser desfeita.`)) this.app.excluirProjeto(id);
      } else if (id !== this.app.projetoId) this.app.abrirProjeto(id);
    });
  }

  listarProjetos() {
    const lista = Projetos.listar();
    const fmt = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    $('#listaProjetos').innerHTML = lista.length ? lista.map(p => `
      <li class="projeto${p.id === this.app.projetoId ? ' atual' : ''}" data-proj="${p.id}" title="Abrir">
        ${p.mini ? `<img src="${p.mini}" alt="">` : '<span class="sem-mini"></span>'}
        <div class="projeto-info">
          <b>${esc(p.nome)}</b>
          <small>${fmt(p.atualizado)}</small>
          <div class="projeto-acoes">
            <button data-acao="duplicar" title="Duplicar"><svg><use href="#i-copy"/></svg></button>
            <button data-acao="renomear" title="Renomear"><svg><use href="#i-edit"/></svg></button>
            <button data-acao="excluir" class="perigo" title="Excluir"><svg><use href="#i-trash"/></svg></button>
          </div>
        </div>
      </li>`).join('') : '<li class="nota">Nenhum projeto salvo ainda.</li>';
  }

  // ---------------------------------------------------------------- exportação
  ligarExportacao() {
    const modal = $('#modalExportar');
    const mp4 = suportaMP4();
    if (!mp4) {
      const l = $('#expMp4');
      l.classList.add('indisponivel');
      l.title = 'MP4 não é suportado pela gravação deste navegador';
      l.querySelector('input').disabled = true;
    }
    $('#btnModelos').addEventListener('click', () => this.abrirModelos());
    $('#gradeModelos').addEventListener('click', (e) => {
      const b = e.target.closest('[data-modelo]'); if (!b) return;
      this.app.aplicarModelo(b.dataset.modelo);
      $('#modalModelos').close();
      this.aviso(`Modelo "${b.querySelector('span').textContent}" aplicado. Ctrl/⌘+Z desfaz.`);
    });
    $('#btnExportar').addEventListener('click', () => {
      this.atualizarResumo();
      $('#expProgresso').hidden = true;
      modal.showModal();
    });
    $('#expFormatos').addEventListener('change', () => this.atualizarResumo());
    for (const id of ['#expMult', '#expLoops', '#expRes']) {
      $(id).addEventListener('click', (e) => {
        const b = e.target.closest('button[data-v]');
        if (!b) return;
        $$('button', $(id)).forEach(x => x.classList.toggle('ativo', x === b));
        this.atualizarResumo();
      });
    }
    modal.addEventListener('cancel', (e) => { if (this.exportandoAgora) e.preventDefault(); });
    $('#formExportar').addEventListener('submit', (e) => { if (this.exportandoAgora) e.preventDefault(); });
    $('#btnExportarConfirmar').addEventListener('click', () => this.executarExportacao());
  }

  opcoesExportacao() {
    const fmt = $('input[name=fmt]:checked').value;
    const ativo = (id) => $(`${id} .ativo`)?.dataset.v;
    return {
      formato: fmt,
      mult: Number(ativo('#expMult') || 1),
      loops: Number(ativo('#expLoops') || 1),
      maxLado: Number(ativo('#expRes') || 1080),
      qualidade: Number($('#expQualidade').value),
    };
  }

  atualizarResumo() {
    const o = this.opcoesExportacao();
    const e = this.estado;
    const tipo = ['png', 'jpeg'].includes(o.formato) ? 'imagem' : o.formato === 'gif' ? 'gif' : 'video';
    $$('[data-exp]').forEach(d => { d.hidden = d.dataset.exp !== tipo; });
    $('#formExportar').classList.toggle('exp-jpeg', o.formato === 'jpeg');
    const ext = { png: 'png', jpeg: 'jpg', webm: 'webm', mp4: 'mp4', gif: 'gif' }[o.formato];
    const nome = this.app.nomeArquivo(ext);
    let linha;
    const semAnim = e.anim.type === 'nenhuma' && !e.anim.float;
    if (tipo === 'imagem') {
      const d = dimensoesImagem(e.board, o.mult);
      linha = `${nome} · ${d.W} × ${d.H} px${e.board.bg.type === 'transparente' && o.formato === 'png' ? ' · com alfa' : ''}`;
      const tile = this.app.estudio.limiteTile();
      let av = d.aviso;
      if (!av && Math.max(d.W, d.H) > tile) av = `Acima de ${tile} px: renderizado em blocos.`;
      if (av) linha += `<span class="aviso">${av}</span>`;
    } else {
      const d = dimensoesVideo(e.board, tipo === 'gif' ? 600 : o.maxLado);
      const dur = e.anim.duration * (tipo === 'gif' ? 1 : o.loops);
      linha = `${nome} · ${d.W} × ${d.H} px · ${num(dur, 1)} s`;
      if (semAnim) linha += '<span class="aviso">Nenhuma animação escolhida: o resultado ficará estático.</span>';
    }
    $('#expResumo').innerHTML = linha;
  }

  async executarExportacao() {
    if (this.exportandoAgora) return;
    const o = this.opcoesExportacao();
    const btn = $('#btnExportarConfirmar');
    const barra = $('#expProgresso');
    this.exportandoAgora = true;
    btn.disabled = true;
    barra.hidden = false;
    barra.firstElementChild.style.width = '0%';
    try {
      await this.app.exportar(o, (p) => { barra.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; }, true);
      $('#modalExportar').close();
      this.aviso('Exportação concluída.', 'ok');
    } catch (err) {
      console.warn(err);
      this.aviso(err.message || 'Falha na exportação.', 'erro');
    } finally {
      this.exportandoAgora = false;
      btn.disabled = false;
      barra.hidden = true;
    }
  }
}
