// Estado do projeto, histórico (desfazer/refazer) e armazenamento de projetos.

export const VERSAO_ESTADO = 1;

export function estadoPadrao() {
  return {
    v: VERSAO_ESTADO,
    name: 'Sem título',
    board: {
      preset: 'post', width: 1080, height: 1080, unit: 'px', dpi: 72,
      bg: { type: 'solido', color: '#f2efe9', color2: '#d8cfe8', angle: 160 },
    },
    content: { type: 'preset', preset: 'flor', src: '', name: 'Flor', threshold: 128, text: 'Chanfro', font: 'archivo' },
    shape: {
      depth: 0.45, scale: 1, bevelEnabled: true, bevelProfile: 'arredondado',
      bevelSize: 0.09, bevelThickness: 0.12, bevelSegments: 8, curveSegments: 24,
      mode: 'extrusao', plateBase: 'chapa', plateRatio: 1.4, plateDepth: 0.2, plateBevel: 0.04,
      reliefDir: 'alto', reliefProfile: 'arredondado', reliefHeight: 0.07, reliefRound: 0.05, reliefSoft: 0.02, logoSize: 0.65,
    },
    material: { id: 'candy', color: '#ff3d8b', texScale: 1, relief: 1, roughness: null, metalness: null, clearcoat: null,
      surf: 'nenhuma', surfRelief: 1, surfScale: 1, surfRough: 0.4, surfColor: 0,
      ior: null, dispersion: null, thickness: null, rim: null,
      style: 'nenhum', styleLight: '#e4f55a', styleDark: '#1c1d18', styleSize: 4, styleContrast: 1.1, styleBright: 1,
      logoFinish: 'mesmo', logoColor: '#111214' },
    anim: { type: 'nenhuma', float: false, duration: 3, intensity: 1, playing: true },
    light: { preset: 'f_estudio', envIntensity: 1, exposure: 1, shadow: true, shadowOpacity: 0.32, shadowSoftness: 12,
      envRotation: 0, bgMode: 'nao', bgBlur: 0.35, bgIntensity: 1,
      glow: false, glowColor: '#ffb36b', glowIntensity: 1.6, glowSize: 0.8, glowX: 0, glowY: -0.15, glowFill: 0.3, reflection: 0 },
    camera: { view: '34', fov: 30, lente: { forca: 0, foco: 0.5 } },
  };
}

// Cópia profunda que compartilha strings (strings são imutáveis), barata para dataURLs grandes.
export function clonar(o) {
  if (Array.isArray(o)) return o.map(clonar);
  if (o && typeof o === 'object') {
    const r = {};
    for (const k in o) r[k] = clonar(o[k]);
    return r;
  }
  return o;
}

export function lerCaminho(obj, caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function gravarCaminho(obj, caminho, valor) {
  const partes = caminho.split('.');
  let o = obj;
  for (let i = 0; i < partes.length - 1; i++) o = o[partes[i]];
  o[partes[partes.length - 1]] = valor;
}

// Preenche campos ausentes (projetos antigos) com os padrões.
export function completar(estado) {
  const base = estadoPadrao();
  const mesclar = (b, e) => {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return b;
    const r = {};
    for (const k in b) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) r[k] = mesclar(b[k], e[k]);
      else r[k] = (k in e) ? e[k] : b[k];
    }
    return r;
  };
  return mesclar(base, estado);
}

export class Historico {
  constructor(limite = 100) {
    this.limite = limite;
    this.pilha = [];
    this.indice = -1;
    this.assinaturas = [];
  }
  reiniciar(estado) {
    this.pilha = [clonar(estado)];
    this.assinaturas = [JSON.stringify(estado)];
    this.indice = 0;
  }
  registrar(estado) {
    const assinatura = JSON.stringify(estado);
    if (this.assinaturas[this.indice] === assinatura) return false;
    this.pilha.splice(this.indice + 1);
    this.assinaturas.splice(this.indice + 1);
    this.pilha.push(clonar(estado));
    this.assinaturas.push(assinatura);
    while (this.pilha.length > this.limite) { this.pilha.shift(); this.assinaturas.shift(); }
    this.indice = this.pilha.length - 1;
    return true;
  }
  podeDesfazer() { return this.indice > 0; }
  podeRefazer() { return this.indice < this.pilha.length - 1; }
  desfazer() {
    if (!this.podeDesfazer()) return null;
    this.indice--;
    return clonar(this.pilha[this.indice]);
  }
  refazer() {
    if (!this.podeRefazer()) return null;
    this.indice++;
    return clonar(this.pilha[this.indice]);
  }
}

// ---------- Projetos (localStorage) ----------
const CHAVE_LISTA = 'chanfro:projetos';
const CHAVE_PROJ = 'chanfro:projeto:';
const CHAVE_ULTIMO = 'chanfro:ultimo';

function lerJSON(chave, padrao) {
  try { const s = localStorage.getItem(chave); return s ? JSON.parse(s) : padrao; } catch { return padrao; }
}

export const Projetos = {
  novoId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  listar() {
    const l = lerJSON(CHAVE_LISTA, []);
    return Array.isArray(l) ? l.sort((a, b) => b.atualizado - a.atualizado) : [];
  },
  gravarLista(lista) { localStorage.setItem(CHAVE_LISTA, JSON.stringify(lista)); },
  carregar(id) {
    const e = lerJSON(CHAVE_PROJ + id, null);
    return e ? completar(e) : null;
  },
  // Lança exceção se o armazenamento estiver cheio.
  salvar(id, estado, miniatura) {
    localStorage.setItem(CHAVE_PROJ + id, JSON.stringify(estado));
    const lista = Projetos.listar();
    let item = lista.find(p => p.id === id);
    if (!item) { item = { id, criado: Date.now() }; lista.push(item); }
    item.nome = estado.name;
    item.atualizado = Date.now();
    if (miniatura) item.mini = miniatura;
    Projetos.gravarLista(lista);
    localStorage.setItem(CHAVE_ULTIMO, id);
  },
  renomear(id, nome) {
    const e = Projetos.carregar(id);
    if (!e) return;
    e.name = nome;
    localStorage.setItem(CHAVE_PROJ + id, JSON.stringify(e));
    const lista = Projetos.listar();
    const item = lista.find(p => p.id === id);
    if (item) { item.nome = nome; item.atualizado = Date.now(); }
    Projetos.gravarLista(lista);
  },
  duplicar(id) {
    const e = Projetos.carregar(id);
    if (!e) return null;
    const lista = Projetos.listar();
    const orig = lista.find(p => p.id === id);
    const novo = Projetos.novoId();
    e.name = e.name + ' (cópia)';
    localStorage.setItem(CHAVE_PROJ + novo, JSON.stringify(e));
    lista.push({ id: novo, nome: e.name, criado: Date.now(), atualizado: Date.now(), mini: orig?.mini });
    Projetos.gravarLista(lista);
    return novo;
  },
  excluir(id) {
    localStorage.removeItem(CHAVE_PROJ + id);
    Projetos.gravarLista(Projetos.listar().filter(p => p.id !== id));
    if (localStorage.getItem(CHAVE_ULTIMO) === id) localStorage.removeItem(CHAVE_ULTIMO);
  },
  ultimo() { try { return localStorage.getItem(CHAVE_ULTIMO); } catch { return null; } },
  marcarUltimo(id) { try { localStorage.setItem(CHAVE_ULTIMO, id); } catch { /* ignora */ } },
};
