// Modelos prontos: combinações de material, textura, luz e fundo aplicadas ao logo atual (a forma não muda).
import { Estudio, LUZES } from './scene.js';
import { criarMaterialCena, ajustarMaterial, carregarSuperficie, descartarMaterial } from './materials.js';
import { clonar, gravarCaminho } from './state.js';

const solido = (color) => ({ type: 'solido', color, color2: '#d8cfe8', angle: 160 });
const grad = (color, color2, angle = 180) => ({ type: 'gradiente', color, color2, angle });

// sup: { id, relevo, escala, rug, cor } — camada de textura por cima do material
export const MODELOS = [
  // Referências (vídeos): gradiente de ambiente + fundo #cccccc + espelho no chão
  { id: 'ref_lima', nome: 'Lima fosco', mat: 'plastico_fosco', cor: '#b9d53a', luz: 'grad_estudio', env: 0.4, bg: solido('#cccccc'), reflexo: 0.6, sombraOp: 0.3, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 } },
  { id: 'ref_pontilhado', nome: 'Pontilhado lima', mat: 'plastico_fosco', cor: '#e8f86e', luz: 'luz_alta', env: 0.35, bg: solido('#cccccc'), reflexo: 0.6, sombraOp: 0.3, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 },
    estilo: { id: 'pontilhado', clara: '#f3fa8a', escura: '#262626', tam: 6, contraste: 2.2, brilho: 0.65 } },
  { id: 'ref_reticula', nome: 'Retícula oliva', mat: 'plastico_fosco', cor: '#a2a483', luz: 'grad_estudio', env: 0.4, bg: solido('#cccccc'), reflexo: 0.6, sombraOp: 0.3, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 },
    estilo: { id: 'reticula', escura: '#1d1e19', tam: 5.5, contraste: 1.3, brilho: 0.7 } },
  { id: 'ref_arcoiris', nome: 'Arco-íris', mat: 'cromo', luz: 'grad_estudio', estilo: { id: 'arcoiris' }, bg: solido('#cccccc'), reflexo: 0.6, sombraOp: 0.3, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 } },
  { id: 'ref_cromo', nome: 'Cromo horizonte', mat: 'cromo', luz: 'horizonte', bg: solido('#222222'), sombra: false, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 } },
  { id: 'ref_azul', nome: 'Vidro azul-noite', mat: 'vidro_prisma', luz: 'listras_noite', bg: solido('#02021a'), sombra: false, forma: { mode: 'extrusao', depth: 0.9, bevelEnabled: true, bevelProfile: 'arredondado', bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 6 } },
  { id: 'linhas_grafite', nome: 'Linhas grafite', mat: 'plastico_fosco', cor: '#cccccc', luz: 'estudio', bg: solido('#e6e6e2'), reflexo: 0.35, sombraOp: 0.2,
    estilo: { id: 'linhas', clara: '#e6e6e2', escura: '#141414', tam: 7, contraste: 1.4 } },
  { id: 'vidro_espesso', nome: 'Vidro espesso', mat: 'vidro_espesso', luz: 'faixas', brilho: { cor: '#ff9a45', int: 3.4, tam: 0.6, x: 0.12, y: -0.12, fill: 0.32 }, env: 2, bg: solido('#000000'), sombra: false },
  { id: 'champanhe', nome: 'Vidro champanhe', mat: 'vidro_champanhe', luz: 'champanhe', brilho: { cor: '#ffc27a', int: 1.4, tam: 0.6, x: 0.05, y: -0.1, fill: 0.55 }, bg: grad('#3a3a3c', '#0c0c0d'), sombra: false },
  { id: 'parafuso', nome: 'Sextavado grafite', mat: 'metal_grafite', luz: 'rasante', exp: 1.1, bg: grad('#4a4b4f', '#111113'), sombraOp: 0.5,
    forma: { mode: 'relevo', plateBase: 'sextavado', plateDepth: 0.55, plateBevel: 0.14, reliefDir: 'alto', reliefProfile: 'arredondado', reliefHeight: 0.07, reliefRound: 0.05, reliefSoft: 0.012, logoSize: 0.78, scale: 1 },
    logo: 'polido' },
  { id: 'chapa_gravada', nome: 'Chapa estampada', mat: 'aluminio_jateado', luz: 'rasante', bg: solido('#2b2c2f'), sombra: false,
    forma: { mode: 'relevo', plateBase: 'chapa', plateRatio: 0.78, plateDepth: 0.1, plateBevel: 0.02, reliefDir: 'alto', reliefProfile: 'suave', reliefHeight: 0.08, reliefRound: 0.045, reliefSoft: 0.022, logoSize: 0.8, scale: 1.3 },
    logo: 'mesmo' },
  { id: 'moeda_ouro', nome: 'Moeda de ouro', mat: 'ouro', luz: 'f_saguao', bg: grad('#2b2118', '#0d0a07'),
    forma: { mode: 'relevo', plateBase: 'moeda', plateDepth: 0.16, plateBevel: 0.05, reliefDir: 'alto', reliefProfile: 'arredondado', reliefHeight: 0.05, reliefRound: 0.03, reliefSoft: 0.01, logoSize: 0.7 },
    logo: 'polido', sup: { id: 'p_escovado', relevo: 0.5, rug: 0.3 } },
  { id: 'cromo_urbano', nome: 'Cromo urbano', mat: 'cromo', luz: 'f_cidade', fundoHDRI: 'desfocado', desfoque: 0.55, bg: solido('#1b1d22') },
  { id: 'candy_pastel', nome: 'Candy pastel', mat: 'candy', cor: '#ff5fa8', luz: 'f_apartamento', bg: grad('#ffe3f0', '#ffc2dc') },
  { id: 'argila', nome: 'Argila branca', mat: 'plastico_fosco', cor: '#f1efec', luz: 'f_estudio', bg: solido('#e6e3de'), sombraOp: 0.45 },
  { id: 'ouro_martelado', nome: 'Ouro martelado', mat: 'ouro', luz: 'f_industrial', sup: { id: 'p_martelado', relevo: 0.7, rug: 0 }, bg: solido('#0c0b0a') },
  { id: 'vidro_iris', nome: 'Vidro iridescente', mat: 'vidro_iridescente', luz: 'f_amanhecer', exp: 1.1, bg: grad('#f4f0ff', '#cfdcff') },
  { id: 'holo', nome: 'Holográfico', mat: 'holografico', luz: 'f_estudio', bg: grad('#efeaff', '#c8eeff', 135) },
  { id: 'azul_eletrico', nome: 'Azul elétrico', mat: 'candy', cor: '#3d45ff', luz: 'f_amanhecer', bg: grad('#cfd4ff', '#8f99ff') },
  { id: 'verde_gel', nome: 'Verde gel', mat: 'acrilico', cor: '#22c55e', luz: 'f_parque', bg: grad('#effff0', '#b9f5c3') },
  { id: 'cobre_industrial', nome: 'Cobre industrial', mat: 'cobre', luz: 'f_industrial', sup: { id: 'corrugated_iron', relevo: 0.9, escala: 0.6, rug: 0.25 }, fundoHDRI: 'desfocado', desfoque: 0.6, bg: solido('#222') },
  { id: 'jeans', nome: 'Jeans', mat: 'plastico_fosco', cor: '#3b5b8c', luz: 'f_parque', sup: { id: 'denim_fabric', relevo: 1.2, escala: 2, rug: 0.7, cor: 0.85 }, bg: solido('#dde5ee') },
  { id: 'veludo_vinho', nome: 'Veludo vinho', mat: 'veludo', cor: '#7a1030', luz: 'f_saguao', sup: { id: 'velour_velvet', relevo: 1, escala: 1.5, rug: 0.8 }, bg: solido('#2a0c16') },
  { id: 'marmore', nome: 'Mármore', mat: 'marmore', luz: 'f_apartamento', bg: solido('#ece6dd') },
  { id: 'granilite', nome: 'Granilite', mat: 'plastico_fosco', cor: '#f4efe8', luz: 'f_apartamento', sup: { id: 'terrazzo_tiles', relevo: 0.6, escala: 1, rug: 0.3, cor: 1 }, bg: solido('#d8cec1') },
  { id: 'ferrugem', nome: 'Ferrugem', mat: 'cromo', luz: 'f_entardecer', sup: { id: 'rusty_metal_02', relevo: 1.1, escala: 1, rug: 0.85, cor: 1 }, fundoHDRI: 'desfocado', desfoque: 0.5, bg: solido('#222') },
  { id: 'neon_noite', nome: 'Neon noturno', mat: 'neon', cor: '#ff2d7a', luz: 'neon', bg: solido('#07060c'), sombra: false },
  { id: 'pin', nome: 'Pin esmaltado', mat: 'pin_ouro', cor: '#ff3d6e', luz: 'f_estudio', bg: solido('#fff3df') },
  { id: 'carbono', nome: 'Fibra de carbono', mat: 'carbono', luz: 'f_estudio', env: 1.4, exp: 1.15, bg: grad('#eef0f3', '#b8bfca') },
  { id: 'glitter_noite', nome: 'Glitter violeta', mat: 'automotiva', cor: '#7b5cff', luz: 'f_saguao', env: 1.3, exp: 1.25, sup: { id: 'p_flocos', relevo: 0.8, rug: 0 }, bg: grad('#3a2a7a', '#0e0a24') },
  { id: 'bolha_ceu', nome: 'Bolha de sabão', mat: 'bolha', luz: 'f_parque', exp: 1.2, bg: grad('#3f86ff', '#0b2b70') },
  { id: 'entardecer_cromo', nome: 'Entardecer cromado', mat: 'cromo', luz: 'f_entardecer', fundoHDRI: 'nitido', giro: 200, bg: solido('#222') },
];

// Mudanças (caminho -> valor) que o modelo aplica no estado.
export function mudancasDoModelo(m, estado) {
  const L = LUZES[m.luz] || {};
  const s = m.sup || {};
  const mud = {
    'material.id': m.mat,
    'material.roughness': null, 'material.metalness': null, 'material.clearcoat': null,
    'material.texScale': 1, 'material.relief': 1,
    'material.surf': s.id || 'nenhuma', 'material.surfRelief': s.relevo ?? 1, 'material.surfScale': s.escala ?? 1,
    'material.surfRough': s.rug ?? 0.4, 'material.surfColor': s.cor ?? 0,
    'light.preset': m.luz, 'light.envIntensity': m.env ?? L.env ?? 1, 'light.exposure': m.exp ?? L.exposicao ?? 1,
    'light.envRotation': m.giro ?? 0, 'light.bgMode': m.fundoHDRI ?? 'nao', 'light.bgBlur': m.desfoque ?? 0.35, 'light.bgIntensity': 1,
    'light.shadow': m.sombra ?? true, 'light.shadowOpacity': m.sombraOp ?? 0.32,
    'board.bg': clonar(m.bg),
  };
  const g = m.brilho;
  Object.assign(mud, { 'light.glow': !!g, 'material.ior': null, 'material.dispersion': null, 'material.thickness': null, 'material.rim': null });
  if (g) Object.assign(mud, { 'light.glowColor': g.cor, 'light.glowIntensity': g.int, 'light.glowSize': g.tam, 'light.glowX': g.x, 'light.glowY': g.y, 'light.glowFill': g.fill ?? 0.3 });
  if (m.forma) for (const [k, v] of Object.entries(m.forma)) mud['shape.' + k] = v;
  mud['material.logoFinish'] = m.logo || 'mesmo';
  const st = m.estilo || {};
  Object.assign(mud, { 'material.style': st.id || 'nenhum', 'light.reflection': m.reflexo ?? 0 });
  if (st.clara) mud['material.styleLight'] = st.clara;
  if (st.escura) mud['material.styleDark'] = st.escura;
  if (st.tam) mud['material.styleSize'] = st.tam;
  mud['material.styleContrast'] = st.contraste ?? 1.1;
  mud['material.styleBright'] = st.brilho ?? 1;
  if (m.cor) mud['material.color'] = m.cor;
  return mud;
}
export function estadoDoModelo(estado, m) {
  const e = clonar(estado);
  for (const [c, v] of Object.entries(mudancasDoModelo(m, estado))) gravarCaminho(e, c, v);
  return e;
}

// Renderizador de prévias num canvas fora da tela (não mexe na prancheta).
export class Previa {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.est = new Estudio(this.canvas);
    this.est.controls.enabled = false;
    this.geoUuid = null;
  }
  usarGeometria(geo, escala) {
    if (this.geoUuid !== geo.uuid) { this.est.definirGeometria(geo.clone()); this.geoUuid = geo.uuid; }
    this.est.definirEscala(escala);
  }
  async render(e, w, h) {
    const est = this.est;
    est.definirTamanho(w, h);
    est.definirFundo(e.board.bg, e.board.width, e.board.height);
    await est.esperarHDR(e.light.preset);
    est.definirLuz(e.light);
    const mat = criarMaterialCena(e.material, e.light.envIntensity, e.shape.mode);
    let sup = null;
    if (e.material.surf && e.material.surf !== 'nenhuma') sup = await carregarSuperficie(e.material.surf).catch(() => null);
    ajustarMaterial(mat, e.material, e.light.envIntensity, sup);
    est.definirMaterial(mat);
    est.definirEstilo({ id: e.material.style, clara: e.material.styleLight, escura: e.material.styleDark, tam: e.material.styleSize, contraste: e.material.styleContrast, brilho: e.material.styleBright });
    est.definirReflexo(e.light.reflection);

    est.definirFOV(e.camera.fov);
    est.definirVista(VISTA_OK.has(e.camera.view) ? e.camera.view : '34', false);
    est.raiz.position.set(0, 0, 0); est.raiz.quaternion.identity(); est.raiz.scale.setScalar(1);
    est.render();
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    out.getContext('2d').drawImage(this.canvas, 0, 0);
    descartarMaterial(mat);
    return out;
  }
}
const VISTA_OK = new Set(['frente', '34', 'lateral', 'topo', 'baixo', 'acima', 'esquerda', 'direita', 'iso', 'detalhe']);
