// Chanfro — estúdio 3D de logos no navegador. Ponto de entrada.
import { estadoPadrao, clonar, gravarCaminho, Historico, Projetos, completar } from './js/state.js';
import { Estudio, LUZES } from './js/scene.js';
import { formasDoSVG, rasterizarSVG, carregarImagem, tracarImagem, textoParaSVG, construirGeometria } from './js/geometry.js';
import { construirRelevo } from './js/relevo.js';
import { criarMaterialCena, ajustarMaterial, descartarMaterial, valoresPadrao, definicao, carregarSuperficie } from './js/materials.js';
import { svgForma, nomeForma, FONTES } from './js/shapes.js';
import { exportarImagem, exportarVideo, exportarGIF, baixar, nomeArquivo } from './js/export.js';
import { MODELOS, mudancasDoModelo, estadoDoModelo, Previa } from './js/modelos.js';
import { UI } from './js/ui.js?v=2';

const AUTOSAVE_MS = 800;
const COMMIT_ARRASTE_MS = 400;

class App {
  constructor() {
    this.estado = estadoPadrao();
    this.historico = new Historico(100);
    this.estudio = new Estudio(document.getElementById('cena'));
    this.ui = new UI(this);
    this.aplicado = {};
    this.cacheFontes = new Map();
    this.tokenConteudo = 0;
    this.conteudoPronto = Promise.resolve();
    this.fase = 0;
    this.sujo = true;
    this.exportando = false;
    this.material = null;
    this.padroesMaterial = {};
    this.svgRasterizado = false;
    this.projetoId = null;
    this.superficie = null;
    this.estudio.aoMudar = () => { this.sujo = true; };
    this.estudio.aoCarregar = (id, carregando, erro) => {
      this.ui.carregandoLuz?.(carregando, erro);
      if (erro) this.ui.aviso?.('Não foi possível carregar o ambiente de luz.');
    };
  }

  async iniciar() {
    // projeto inicial: o último aberto, ou um novo com a forma padrão
    const ultimo = Projetos.ultimo();
    const salvo = ultimo ? Projetos.carregar(ultimo) : null;
    if (salvo) { this.projetoId = ultimo; this.substituirEstado(salvo); }
    else { this.projetoId = Projetos.novoId(); }
    this.historico.reiniciar(this.estado);

    this.ui.iniciar();
    this.estudio.controls.addEventListener('start', () => this.estudio.cancelarTransicao());
    this.estudio.controls.addEventListener('change', () => { this.sujo = true; });
    this.estudio.controls.addEventListener('end', () => {
      if (this.estado.camera.view !== 'livre') { this.estado.camera.view = 'livre'; this.aplicado.vista = 'livre'; this.ui.refletir(); }
    });

    this.sincronizar({ vistaSemAnimacao: true });
    this.ui.layout();
    await this.conteudoPronto.catch(() => {});
    this.ui.refletir();
    requestAnimationFrame((t) => this.quadro(t));
    if (!salvo) this.salvarAgora();
  }

  substituirEstado(novo) {
    const completo = completar(novo);
    for (const k of Object.keys(this.estado)) delete this.estado[k];
    Object.assign(this.estado, completo);
  }

  pedirRender() { this.sujo = true; }

  // ---------------------------------------------------------------- mudanças de estado
  definir(caminho, valor, modo = 'agora') {
    gravarCaminho(this.estado, caminho, valor);
    this.aposMudanca(modo);
  }
  definirVarios(mudancas, modo = 'agora') {
    for (const [c, v] of Object.entries(mudancas)) gravarCaminho(this.estado, c, v);
    this.aposMudanca(modo);
  }
  aposMudanca(modo) {
    this.sincronizar();
    this.ui.refletir();
    if (modo === 'agora') this.registrar();
    else if (modo === 'arrastar') {
      clearTimeout(this._tCommit);
      this._tCommit = setTimeout(() => this.registrar(), COMMIT_ARRASTE_MS);
    }
    this.agendarSalvar();
  }
  registrar() {
    clearTimeout(this._tCommit);
    if (this.historico.registrar(this.estado)) this.ui.atualizarDesfazer();
  }
  desfazer() { this.registrar(); const s = this.historico.desfazer(); if (s) this.restaurar(s); }
  refazer() { const s = this.historico.refazer(); if (s) this.restaurar(s); }
  restaurar(snapshot) {
    this.substituirEstado(snapshot);
    this.sincronizar();
    this.ui.refletir();
    this.agendarSalvar();
  }

  // ---------------------------------------------------------------- aplicar estado na cena
  sincronizar({ vistaSemAnimacao = false } = {}) {
    const e = this.estado, a = this.aplicado, est = this.estudio;

    const kPrancheta = `${e.board.width}x${e.board.height}`;
    if (a.prancheta !== kPrancheta) { a.prancheta = kPrancheta; this.ui.ajustar = true; this.ui.layout(); }
    const kFundo = JSON.stringify(e.board.bg) + kPrancheta;
    if (a.fundo !== kFundo) { a.fundo = kFundo; est.definirFundo(e.board.bg, e.board.width, e.board.height); }

    const c = e.content;
    const kConteudo = c.type === 'preset' ? `p:${c.preset}` : c.type === 'text' ? `t:${c.font}:${c.text}`
      : c.type === 'image' ? `i:${c.threshold}:${c.src.length}:${c.src.slice(-64)}` : `s:${c.threshold}:${c.src.length}:${c.src.slice(-64)}`;
    const kForma = JSON.stringify({ ...e.shape, scale: 0 });
    if (a.conteudo !== kConteudo) {
      a.conteudo = kConteudo; a.forma = kForma;
      this.conteudoPronto = this.aplicarConteudo();
      this.conteudoPronto.catch(() => {});
    } else if (a.forma !== kForma) {
      a.forma = kForma;
      if (this.fonteAtual) this.reconstruirGeometria();
    }
    if (a.escala !== e.shape.scale) { a.escala = e.shape.scale; est.definirEscala(e.shape.scale); }

    const relevo = e.shape.mode === 'relevo';
    const kMat = `${e.material.id}|${e.material.color}|${relevo ? `r|${e.material.logoFinish}|${e.material.logoColor}` : 'e'}`;
    if (a.material !== kMat) {
      a.material = kMat;
      if (this.material) descartarMaterial(this.material);
      this.material = criarMaterialCena(e.material, e.light.envIntensity, e.shape.mode);
      this.padroesMaterial = valoresPadrao(e.material);
      est.definirMaterial(this.material);
      a.ajusteMat = null;
    }
    // camada de textura: carrega sob demanda e reaplica quando ficar pronta
    if (a.sup !== e.material.surf) {
      a.sup = e.material.surf; this.superficie = null; a.ajusteMat = null;
      const id = e.material.surf;
      if (id && id !== 'nenhuma') carregarSuperficie(id).then((set) => {
        if (this.estado.material.surf !== id) return;
        this.superficie = set; this.aplicado.ajusteMat = null; this.sincronizar();
      }).catch(() => this.ui.aviso?.('Não foi possível carregar a textura.'));
    }
    const kAjuste = JSON.stringify(e.material) + e.light.envIntensity + (this.superficie ? '+' : '-');
    if (a.ajusteMat !== kAjuste) { a.ajusteMat = kAjuste; ajustarMaterial(this.material, e.material, e.light.envIntensity, this.superficie); }

    est.definirEstilo({ id: e.material.style, clara: e.material.styleLight, escura: e.material.styleDark, tam: e.material.styleSize, contraste: e.material.styleContrast, brilho: e.material.styleBright });
    est.definirReflexo(e.light.reflection);
    const kLuz = JSON.stringify(e.light);
    if (a.luz !== kLuz) { a.luz = kLuz; est.definirLuz(e.light); }

    if (a.fov !== e.camera.fov) { a.fov = e.camera.fov; est.definirFOV(e.camera.fov); }
    est.definirDesfoque({ forca: 0 }); // sem desfoque no Efeito 3D
    if (a.vista !== e.camera.view) {
      a.vista = e.camera.view;
      if (e.camera.view !== 'livre') est.definirVista(e.camera.view, !vistaSemAnimacao);
    }
    this.sujo = true;
  }

  async obterFonte(c) {
    const chave = c.type === 'preset' ? `p:${c.preset}` : c.type === 'text' ? `t:${c.font}:${c.text}`
      : `${c.type}:${c.threshold}:${c.src}`;
    if (this.cacheFontes.has(chave)) return this.cacheFontes.get(chave);
    let fonte;
    this.svgRasterizado = false;
    if (c.type === 'preset') fonte = formasDoSVG(svgForma(c.preset));
    else if (c.type === 'text') {
      const def = FONTES.find(f => f.id === c.font) || FONTES[0];
      fonte = formasDoSVG(await textoParaSVG(c.text, def));
    } else if (c.type === 'svg') {
      fonte = formasDoSVG(c.src);
      if (!fonte) {
        // SVG sem preenchimentos (só traçados): rasteriza e contorna
        const img = await rasterizarSVG(c.src);
        fonte = tracarImagem(img, c.threshold, { ampliar: true });
        this.svgRasterizado = true;
      }
    } else if (c.type === 'image') {
      fonte = tracarImagem(await carregarImagem(c.src), c.threshold);
    }
    if (!fonte || (fonte.tipo === 'polis' && !fonte.polis.length)) throw new Error('Nenhuma forma encontrada neste conteúdo. Ajuste o limiar ou use outro arquivo.');
    fonte.rasterizado = this.svgRasterizado;
    if (this.cacheFontes.size > 16) this.cacheFontes.delete(this.cacheFontes.keys().next().value);
    this.cacheFontes.set(chave, fonte);
    return fonte;
  }

  async aplicarConteudo() {
    const token = ++this.tokenConteudo;
    const t = setTimeout(() => this.ui.carregando(true), 120);
    try {
      const fonte = await this.obterFonte(this.estado.content);
      if (token !== this.tokenConteudo) return;
      this.fonteAtual = fonte;
      this.svgRasterizado = !!fonte.rasterizado;
      this.conteudoBom = clonar(this.estado.content);
      this.montarGeometria();
    } catch (err) {
      if (token !== this.tokenConteudo) return;
      this.ui.aviso(err.message || 'Não foi possível gerar o volume.', 'erro');
      // volta ao último conteúdo válido (ou à forma padrão)
      this.estado.content = this.conteudoBom ? clonar(this.conteudoBom) : estadoPadrao().content;
      this.aplicado.conteudo = null;
      this.sincronizar();
      throw err;
    } finally {
      clearTimeout(t);
      if (token === this.tokenConteudo) { this.ui.carregando(false); this.ui.refletir(); }
    }
  }

  reconstruirGeometria() {
    // o relevo é mais pesado: junta mudanças seguidas (arrastar sliders) num único cálculo por quadro
    if (this.estado.shape.mode === 'relevo') {
      if (this._tRelevo) return;
      this._tRelevo = setTimeout(() => { this._tRelevo = 0; this.montarGeometria(); }, 0);
      return;
    }
    this.montarGeometria();
  }
  // conclui na hora um relevo que estava agendado (antes de exportar ou gerar prévias)
  geometriaEmDia() { if (this._tRelevo) { clearTimeout(this._tRelevo); this._tRelevo = 0; this.montarGeometria(); } }
  geometriaPara(shape, fonte = this.fonteAtual) {
    return shape.mode === 'relevo' ? construirRelevo(fonte, shape) : construirGeometria(fonte, shape);
  }
  montarGeometria() {
    if (!this.fonteAtual) return;
    let geo = null;
    try { geo = this.geometriaPara(this.estado.shape); } catch (err) { console.error(err); }
    if (!geo) { this.ui.aviso('A forma ficou vazia com esses parâmetros.', 'erro'); return; }
    this.estudio.definirGeometria(geo);
    this.sujo = true;
  }

  // ---------------------------------------------------------------- ações de conteúdo
  async definirConteudo(mudancas) {
    Object.assign(this.estado.content, mudancas);
    this.sincronizar();
    this.ui.refletir();
    try {
      await this.conteudoPronto;
      this.registrar();
      this.agendarSalvar();
      return true;
    } catch {
      this.ui.refletir();
      return false;
    }
  }

  usarForma(id) {
    return this.definirConteudo({ type: 'preset', preset: id, src: '', name: nomeForma(id) });
  }
  usarTexto(texto, fonte) {
    return this.definirConteudo({ type: 'text', text: texto, font: fonte, src: '', name: `Texto “${texto}”` });
  }
  carregarSVG(texto, nome = 'logo.svg') {
    if (!/<svg[\s>]/i.test(texto)) { this.ui.aviso('Este arquivo não parece ser um SVG.', 'erro'); return Promise.resolve(false); }
    return this.definirConteudo({ type: 'svg', src: texto, name: nome });
  }
  async carregarImagemArquivo(dataURL, nome) {
    // reduz para no máximo 1024 px (PNG) para caber no armazenamento do projeto
    const img = await carregarImagem(dataURL);
    const f = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * f));
    c.height = Math.max(1, Math.round(img.naturalHeight * f));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return this.definirConteudo({ type: 'image', src: c.toDataURL('image/png'), name: nome, threshold: 128 });
  }
  async carregarArquivo(arquivo) {
    const nome = arquivo.name || 'arquivo';
    const tipo = arquivo.type || '';
    try {
      if (tipo === 'image/svg+xml' || /\.svg$/i.test(nome)) return await this.carregarSVG(await arquivo.text(), nome);
      if (/^image\/(png|jpeg|webp)$/.test(tipo) || /\.(png|jpe?g|webp)$/i.test(nome)) {
        const dataURL = await new Promise((ok, falha) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = () => falha(new Error('Não foi possível ler o arquivo.'));
          r.readAsDataURL(arquivo);
        });
        return await this.carregarImagemArquivo(dataURL, nome);
      }
      this.ui.aviso('Formato não suportado. Use SVG, PNG, JPG ou WebP.', 'erro');
    } catch (err) {
      this.ui.aviso(err.message || 'Falha ao carregar o arquivo.', 'erro');
    }
    return false;
  }

  usarMaterial(id) {
    this.definirVarios({ 'material.id': id, 'material.roughness': null, 'material.metalness': null, 'material.clearcoat': null });
  }
  aplicarModelo(id) {
    const m = MODELOS.find((x) => x.id === id); if (!m) return;
    this.definirVarios(mudancasDoModelo(m, this.estado));
    this.modeloAtual = id;
  }
  // Gera a prévia de um modelo com o logo atual (canvas fora da tela, em cache).
  async previaModelo(id, lado = 220) {
    const m = MODELOS.find((x) => x.id === id); if (!m) return null;
    await this.conteudoPronto.catch(() => {});
    this.geometriaEmDia();
    let geo = this.estudio.mesh.geometry; if (!geo?.attributes?.position) return null;
    if (m.forma && this.fonteAtual) {
      this.cacheGeoModelos ??= new Map();
      const kg = JSON.stringify(m.forma);
      const g = this.cacheGeoModelos.get(kg);
      if (g && g.fonte === this.fonteAtual) geo = g.geo;
      else { geo = this.geometriaPara({ ...this.estado.shape, ...m.forma }); g?.geo.dispose(); this.cacheGeoModelos.set(kg, { fonte: this.fonteAtual, geo }); }
    }
    const e = this.estado, ar = e.board.width / e.board.height;
    const w = ar >= 1 ? lado : Math.round(lado * ar), h = ar >= 1 ? Math.round(lado / ar) : lado;
    const chave = `${id}|${geo.uuid}|${e.shape.scale}|${e.material.color}|${w}x${h}|${e.camera.view}|${e.camera.fov}`;
    this.cachePrevias ??= new Map();
    if (this.cachePrevias.has(chave)) return this.cachePrevias.get(chave);
    this.previa ??= new Previa();
    this.previa.usarGeometria(geo, e.shape.scale);
    const c = await this.previa.render(estadoDoModelo(e, m), w, h);
    // a prévia mexe na repetição das texturas compartilhadas: reaplica na prancheta
    this.aplicado.ajusteMat = null; this.sincronizar();
    if (this.cachePrevias.size > 80) this.cachePrevias.clear();
    this.cachePrevias.set(chave, c);
    return c;
  }
  usarAnimacao(id) {
    this.fase = 0;
    this.definirVarios({ 'anim.type': id, 'anim.playing': true });
  }
  alternarPlay() { this.definir('anim.playing', !this.estado.anim.playing, 'nenhum'); }
  usarLuz(id) {
    const p = LUZES[id];
    this.definirVarios({ 'light.preset': id, 'light.envIntensity': p.env, 'light.exposure': p.exposicao });
  }
  usarVista(v) {
    if (this.estado.camera.view === v) this.estudio.definirVista(v, true);
    this.definir('camera.view', v, 'agora');
  }

  // ---------------------------------------------------------------- laço de renderização
  quadro(agora) {
    requestAnimationFrame((t) => this.quadro(t));
    const dt = Math.min(0.1, (agora - (this._ultimo ?? agora)) / 1000);
    this._ultimo = agora;
    if (this.exportando) return;
    const an = this.estado.anim;
    const animado = an.type !== 'nenhuma' || an.float;
    if (an.playing && animado) {
      this.fase = (this.fase + dt / an.duration) % 1;
      this.sujo = true;
      this.ui.tempo(this.fase);
    }
    if (this.estudio.atualizarCamera()) this.sujo = true;
    if (this.sujo) {
      this.estudio.aplicarPose(an, this.fase);
      this.estudio.render();
      this.sujo = false; this._mudou = agora; this._refinado = false;
    } else if (!this._refinado && agora - (this._mudou ?? 0) > 200 && this.estudio.lente(this.estudio.camera)) {
      // parou de mexer: a mesma vista com o desfoque de lente de verdade (várias fotos somadas)
      this._refinado = true;
      this.estudio.aplicarPose(an, this.fase);
      this.estudio.render(24);
    }
  }

  // ---------------------------------------------------------------- projetos
  agendarSalvar() {
    this.ui.status('salvando', 'Salvando…');
    clearTimeout(this._tSalvar);
    this._tSalvar = setTimeout(() => this.salvarAgora(), AUTOSAVE_MS);
  }
  salvarAgora() {
    clearTimeout(this._tSalvar);
    if (this.exportando) { this.agendarSalvar(); return true; }
    try {
      this.estudio.aplicarPose(this.estado.anim, this.fase);
      const mini = this.estudio.miniatura(96);
      Projetos.salvar(this.projetoId, this.estado, mini);
      this.ui.status('salvo', 'Salvo');
      this.ui.listarProjetos(); // a lista agora fica na Prancheta
      return true;
    } catch (err) {
      console.warn(err);
      this.ui.status('erro', 'Não salvo');
      this.ui.aviso('Não foi possível salvar: armazenamento do navegador cheio.', 'erro');
      return false;
    }
  }
  abrirEstado(id, estado) {
    this.projetoId = id;
    Projetos.marcarUltimo(id);
    this.substituirEstado(estado);
    this.historico.reiniciar(this.estado);
    this.aplicado = {};
    this.fase = 0;
    this.sincronizar({ vistaSemAnimacao: true });
    this.ui.refletir();
    this.ui.listarProjetos();
  }
  abrirProjeto(id) {
    this.salvarAgora();
    const e = Projetos.carregar(id);
    if (!e) { this.ui.aviso('Projeto não encontrado.', 'erro'); return; }
    this.abrirEstado(id, e);
    this.ui.status('salvo', 'Salvo');
  }
  novoProjeto() {
    this.salvarAgora();
    const e = estadoPadrao();
    const n = Projetos.listar().length + 1;
    e.name = `Projeto ${n}`;
    this.abrirEstado(Projetos.novoId(), e);
    this.conteudoPronto.then(() => this.salvarAgora()).catch(() => {});
  }
  duplicarProjeto(id) {
    if (id === this.projetoId) this.salvarAgora();
    const novo = Projetos.duplicar(id);
    if (novo) { this.ui.listarProjetos(); this.ui.aviso('Projeto duplicado.', 'ok'); }
  }
  renomearProjeto(id, nome) {
    if (id === this.projetoId) { this.renomearAtual(nome); return; }
    Projetos.renomear(id, nome);
    this.ui.listarProjetos();
  }
  renomearAtual(nome) { this.definir('name', nome, 'agora'); }
  excluirProjeto(id) {
    Projetos.excluir(id);
    if (id === this.projetoId) {
      const resto = Projetos.listar();
      if (resto.length) { const e = Projetos.carregar(resto[0].id); if (e) { this.abrirEstado(resto[0].id, e); return; } }
      const e = estadoPadrao();
      this.abrirEstado(Projetos.novoId(), e);
      this.conteudoPronto.then(() => this.salvarAgora()).catch(() => {});
    } else this.ui.listarProjetos();
  }

  // ---------------------------------------------------------------- exportação
  nomeArquivo(ext) { return nomeArquivo(this.estado.name, ext); }

  /** Exporta; com baixarArquivo=false só devolve { blob, W, H } (útil para testes). */
  async exportar(opcoes, aoProgresso, baixarArquivo = false) {
    const e = this.estado;
    const definirFase = (t) => this.estudio.aplicarPose(e.anim, t);
    // garante que o ambiente de luz e a textura já carregaram antes de renderizar o arquivo
    await this.estudio.esperarHDR(e.light.preset);
    if (e.material.surf && e.material.surf !== 'nenhuma' && !this.superficie) {
      try { this.superficie = await carregarSuperficie(e.material.surf); this.aplicado.ajusteMat = null; } catch {}
    }
    this.aplicado.luz = null;
    this.sincronizar();
    this.geometriaEmDia();
    this.exportando = true;
    let r;
    try {
      if (opcoes.formato === 'png' || opcoes.formato === 'jpeg') {
        this.estudio.aplicarPose(e.anim, this.fase);
        r = await exportarImagem(this.estudio, e, opcoes);
        aoProgresso?.(1);
      } else if (opcoes.formato === 'gif') {
        r = await exportarGIF(this.estudio, e, { aoProgresso, definirFase });
      } else {
        r = await exportarVideo(this.estudio, e, { formato: opcoes.formato, loops: opcoes.loops, maxLado: opcoes.maxLado, aoProgresso, definirFase });
      }
    } finally {
      this.exportando = false;
      this.sujo = true;
    }
    if (baixarArquivo) {
      const ext = { png: 'png', jpeg: 'jpg', webm: 'webm', mp4: 'mp4', gif: 'gif' }[opcoes.formato];
      baixar(r.blob, this.nomeArquivo(ext));
    }
    return r;
  }
}

const app = new App();
window.chanfro = {
  app,
  get estado() { return app.estado; },
  carregarSVG: (texto, nome) => app.carregarSVG(texto, nome),
  carregarArquivo: (f) => app.carregarArquivo(f),
  usarForma: (id) => app.usarForma(id),
  usarTexto: (t, f) => app.usarTexto(t, f),
  usarMaterial: (id) => app.usarMaterial(id),
  usarAnimacao: (id) => app.usarAnimacao(id),
  usarLuz: (id) => app.usarLuz(id),
  usarVista: (v) => app.usarVista(v),
  desfazer: () => app.desfazer(),
  refazer: () => app.refazer(),
  exportar: (opcoes) => app.exportar(opcoes, null, false),
  aplicarModelo: (id) => app.aplicarModelo(id),
  previaModelo: (id) => app.previaModelo(id),
  materialAtual: () => definicao(app.estado.material.id).nome,
};
app.iniciar().catch(err => {
  console.warn(err);
});
