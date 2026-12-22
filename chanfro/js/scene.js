// Cena 3D: renderizador, câmera, controles de órbita, luzes, sombra, fundo e renderização offscreen/tiles.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { pose } from './animations.js';
import { U_ESTILO, codigoEstilo } from './materials.js';

// Luzes fotográficas: HDRIs do Poly Haven (CC0) em assets/hdri. Uma luz direcional fraca só para a sombra no chão.
const chave = (int = 0.55) => [{ cor: '#ffffff', int, pos: [3, 7, 4], sombra: true }];
const H = (arquivo, nome, amostra, env = 1, exposicao = 1, luz = 0.55) => ({ nome, amostra, hdri: arquivo, grupo: 'foto', env, exposicao, luzes: chave(luz) });
export const LUZES = {
  f_estudio: H('studio_small_03', 'Estúdio', 'radial-gradient(circle at 50% 28%, #ffffff, #a3a3a3 38%, #2a2a2a 75%)', 1, 1),
  f_amanhecer: H('kiara_1_dawn', 'Amanhecer', 'linear-gradient(180deg, #9fb4d8, #f3c9a6 55%, #6b6f5a)', 1, 1),
  f_cidade: H('potsdamer_platz', 'Cidade', 'linear-gradient(180deg, #c9d3df, #9aa3ad 55%, #4b4f55)', 1, 1),
  f_apartamento: H('lebombo', 'Apartamento', 'linear-gradient(180deg, #f4efe6, #d8cbb6 55%, #8a7a66)', 1, 1),
  f_floresta: H('forest_slope', 'Floresta', 'linear-gradient(180deg, #dfe8f0, #9db07a 50%, #3f4a2c)', 1, 1.05),
  f_saguao: H('st_fagans_interior', 'Saguão', 'linear-gradient(180deg, #e6d6bd, #a8865c 55%, #4a3726)', 1, 1.1),
  f_noite: H('dikhololo_night', 'Noite', 'linear-gradient(180deg, #0b1020, #2a3350 60%, #11131a)', 1.4, 1.3, 0.3),
  f_parque: H('rooitou_park', 'Parque', 'linear-gradient(180deg, #a9c8f0, #e8edf2 45%, #7b8a5a)', 1, 1),
  f_entardecer: H('venice_sunset', 'Entardecer', 'linear-gradient(180deg, #5b6c9c, #f0a868 55%, #3d3a3f)', 1, 1),
  f_industrial: H('empty_warehouse_01', 'Industrial', 'linear-gradient(180deg, #d8d0c0, #8f8676 55%, #3c3730)', 1, 1),
  estudio: { nome: 'Estúdio', amostra: 'radial-gradient(circle at 30% 20%, #ffffff, #d7dbe2 45%, #8d939d)', env: 1, exposicao: 1,
    luzes: [{ cor: '#ffffff', int: 2.4, pos: [3, 6, 4], sombra: true }, { cor: '#ffffff', int: 0.7, pos: [-5, 2, 3] }, { cor: '#ffffff', int: 1.3, pos: [0, 4, -6] }] },
  suave: { nome: 'Suave', amostra: 'linear-gradient(160deg, #fbf7f2, #e7e2dc 60%, #cfc8c0)', env: 1.3, exposicao: 1.05,
    luzes: [{ cor: '#ffffff', int: 1.1, pos: [1, 8, 3], sombra: true }, { cor: '#fff6ee', int: 0.6, pos: [-4, 3, 4] }] },
  dramatica: { nome: 'Dramática', amostra: 'radial-gradient(circle at 80% 30%, #ffffff 0 8%, #59606e 30%, #0d0f14 70%)', env: 1, exposicao: 1,
    ambiente: { fundo: '#040405', paineis: [{ cor: '#ffffff', i: 9, pos: [7, 3, 3], tam: [3, 6] }, { cor: '#b9c8ff', i: 3, pos: [-5, 2, -6], tam: [1.5, 6] }] },
    luzes: [{ cor: '#ffffff', int: 3.6, pos: [6, 3, 2], sombra: true }, { cor: '#a9bcff', int: 2.4, pos: [-4, 2, -5] }] },
  contraluz: { nome: 'Contraluz', amostra: 'radial-gradient(circle at 50% 50%, #1a1a1f 0 35%, #ffe9d6 55%, #2a2522 80%)', env: 1, exposicao: 1.05,
    ambiente: { fundo: '#0a0a0c', paineis: [{ cor: '#ffffff', i: 8, pos: [0, 3, -8], tam: [10, 6] }, { cor: '#ffd9b8', i: 4, pos: [-7, 2, -3], tam: [2, 6] }, { cor: '#ffffff', i: 0.6, pos: [0, 0, 8], tam: [6, 3] }] },
    luzes: [{ cor: '#ffffff', int: 4.2, pos: [0, 4, -6], sombra: true }, { cor: '#ffe3cc', int: 2.6, pos: [-5, 3, -3] }, { cor: '#ffffff', int: 0.35, pos: [0, 1, 6] }] },
  neon: { nome: 'Neon', amostra: 'linear-gradient(120deg, #ff2d7a, #8b5cff 50%, #22d3ff)', env: 1, exposicao: 1.1,
    ambiente: { fundo: '#07060c', paineis: [{ cor: '#ff2d7a', i: 7, pos: [-6, 1, 3], tam: [3, 9] }, { cor: '#22d3ff', i: 7, pos: [6, 1, 2], tam: [3, 9] }, { cor: '#8b5cff', i: 4, pos: [0, 7, -3], tam: [8, 2] }, { cor: '#ffffff', i: 1.5, pos: [0, 2, 8], tam: [4, 1] }] },
    luzes: [{ cor: '#ff2d7a', int: 4.5, pos: [-5, 2, 3] }, { cor: '#22d3ff', int: 4.5, pos: [5, 2, 2] }, { cor: '#8b5cff', int: 3, pos: [0, 5, -5] }, { cor: '#ffffff', int: 0.5, pos: [0, 8, 2], sombra: true }] },
  // Ambientes em gradiente vertical: [elevação em graus, cor, intensidade]
  grad_estudio: { nome: 'Gradiente estúdio', amostra: 'linear-gradient(180deg, #8a8a8a, #d0d0d0 35%, #fff 44% 49%, #111 51%, #3a3a3a)', env: 1, exposicao: 1,
    gradiente: [[90, '#7a7a7a', 0.9], [32, '#c4c4c4', 1.1], [14, '#ffffff', 1.7], [3, '#ffffff', 2.3], [-3, '#111111', 0.25], [-22, '#2a2a2a', 0.45], [-90, '#3a3a3a', 0.6]],
    luzes: [{ cor: '#ffffff', int: 1.5, pos: [1.5, 6, 6], sombra: true }, { cor: '#ffffff', int: 0.25, pos: [-4, 2, 3] }] },
  horizonte: { nome: 'Horizonte', amostra: 'linear-gradient(180deg, #050505 0 40%, #fffbea 44% 50%, #000 52% 60%, #8d8984)', env: 1, exposicao: 1,
    gradiente: [[90, '#050505', 0.1], [17, '#111111', 0.2], [12, '#fff8e6', 2.6], [1, '#fffbea', 3.2], [-1, '#000000', 0], [-6, '#000000', 0], [-25, '#8d8984', 0.9], [-90, '#bdb8b0', 1.1]],
    luzes: [{ cor: '#ffffff', int: 0.25, pos: [3, 7, 4], sombra: true }] },
  horizonte_azul: { nome: 'Horizonte azul', amostra: 'linear-gradient(180deg, #000 0 35%, #2b3cff 40%, #6f8dff 44%, #fff 47% 52%, #0b0c14 58%, #3a3d48)', env: 1, exposicao: 1,
    gradiente: [[90, '#000000', 0], [24, '#0b0b1a', 0.2], [15, '#2b3cff', 0.3], [12, '#a9b8ff', 1.2], [10, '#ffffff', 2.4], [0, '#ffffff', 3], [-10, '#0b0c14', 0.2], [-90, '#3a3d48', 0.6]],
    luzes: [{ cor: '#ffffff', int: 0.25, pos: [3, 7, 4], sombra: true }] },
  arco_iris: { nome: 'Arco-íris', amostra: 'linear-gradient(180deg, #1a1aa0, #ff1a1a 20%, #2aff2a 28%, #3a7bff 35%, #c04bff 42%, #fff 48%, #f0b49a 54%, #8a0f2a 70%, #000)', env: 1, exposicao: 1,
    gradiente: [[90, '#1a1aa0', 0.8], [55, '#ff1a1a', 1.2], [40, '#2aff2a', 1.3], [28, '#3a7bff', 1.3], [18, '#c04bff', 1.4], [10, '#ff9bf0', 1.6], [3, '#ffffff', 2.4],
      [-6, '#f0b49a', 1.4], [-20, '#9a5a40', 1], [-35, '#8a0f2a', 0.9], [-55, '#1a0a40', 0.5], [-90, '#000000', 0]],
    luzes: [{ cor: '#ffffff', int: 0.25, pos: [3, 7, 4], sombra: true }] },
  luz_alta: { nome: 'Luz de cima', amostra: 'linear-gradient(180deg, #fff, #9a9a9a 40%, #1a1a1a 60%, #000)', env: 0.35, exposicao: 1,
    gradiente: [[90, '#ffffff', 1.6], [40, '#d0d0d0', 1.1], [10, '#808080', 0.6], [-5, '#151515', 0.15], [-90, '#000000', 0]],
    luzes: [{ cor: '#ffffff', int: 2.6, pos: [0.6, 8, 2.2], sombra: true }] },
  listras_noite: { nome: 'Listras na noite', amostra: 'linear-gradient(180deg, #04040c 0 20%, #fff 22% 24%, #04040c 26% 38%, #5a7dff 40%, #fff 44% 47%, #04040c 50% 58%, #9aa0b0 60% 62%, #04040c 64%)', env: 1.6, exposicao: 1,
    gradiente: [[90, '#04040c', 0.2], [52, '#04040c', 0.2], [50, '#ffffff', 3], [46, '#ffffff', 3], [44, '#04040c', 0.2], [26, '#04040c', 0.2], [22, '#5a7dff', 2.6],
      [18, '#c8d4ff', 3], [12, '#ffffff', 3.6], [7, '#ffffff', 3.6], [4, '#04040c', 0.15], [-8, '#04040c', 0.1], [-10, '#a0a6b8', 1.6], [-14, '#a0a6b8', 1.6], [-16, '#04040c', 0.1], [-90, '#202028', 0.4]],
    luzes: [{ cor: '#ffffff', int: 0.2, pos: [3, 7, 4], sombra: true }] },
  faixas: { nome: 'Faixas de luz', amostra: 'linear-gradient(90deg, #000 0 14%, #fff 16% 20%, #000 23% 77%, #fff 80% 84%, #000 86%)', env: 1.2, exposicao: 1,
    ambiente: { fundo: '#000000', paineis: [{ cor: '#ffffff', i: 7, pos: [-6, 1, 2], tam: [0.7, 10] }, { cor: '#ffffff', i: 7, pos: [6, 1, 2.5], tam: [0.7, 10] },
      { cor: '#ffffff', i: 4, pos: [0, 7, 1], tam: [7, 0.6] }, { cor: '#ffffff', i: 2.5, pos: [-2, 2, -7], tam: [0.5, 8] }, { cor: '#ffffff', i: 2.5, pos: [3, 2, -7], tam: [0.5, 8] },
      { cor: '#ffffff', i: 1.2, pos: [0, -1, 7], tam: [5, 0.4] }, { cor: '#ffffff', i: 0.6, pos: [0, 8, 2], tam: [9, 5] }, { cor: '#ffffff', i: 3, pos: [-4, 3, 6], tam: [1, 6] }] },
    luzes: [{ cor: '#ffffff', int: 1.2, pos: [3, 7, 4], sombra: true }, { cor: '#ffffff', int: 0.8, pos: [-5, 1, -4] }] },
  champanhe: { nome: 'Faixas quentes', amostra: 'linear-gradient(90deg, #120c06 0 12%, #ffe1b0 15% 21%, #2a1a0c 24% 74%, #fff4e0 78% 83%, #120c06 86%)', env: 1.3, exposicao: 1.05,
    ambiente: { fundo: '#0b0805', paineis: [{ cor: '#ffd7a0', i: 7, pos: [-6, 1.5, 2], tam: [1.2, 10] }, { cor: '#fff3e2', i: 8, pos: [6, 1, 2], tam: [0.8, 10] },
      { cor: '#ffc27a', i: 4, pos: [0, 7, -1], tam: [8, 1] }, { cor: '#ff9e4a', i: 3, pos: [0, 0.5, -8], tam: [10, 3] }, { cor: '#ffffff', i: 1.5, pos: [0, -2, 7], tam: [6, 0.5] }] },
    luzes: [{ cor: '#ffe2bf', int: 1.4, pos: [3, 7, 4], sombra: true }, { cor: '#ffb070', int: 1.6, pos: [-4, 2, -5] }] },
  rasante: { nome: 'Luz rasante', amostra: 'radial-gradient(circle at 80% 15%, #ffffff, #8a8c90 35%, #2a2b2e 70%, #111 100%)', env: 1, exposicao: 1.05,
    ambiente: { fundo: '#3a3b40', paineis: [{ cor: '#ffffff', i: 3.2, pos: [5, 5, 7], tam: [7, 7] }, { cor: '#ffffff', i: 1.2, pos: [-3, 1, 8], tam: [5, 6] },
      { cor: '#ffffff', i: 6, pos: [8, 6, 0], tam: [2, 6] }, { cor: '#dfe6ff', i: 0.5, pos: [-7, -3, 2], tam: [4, 4] }] },
    luzes: [{ cor: '#ffffff', int: 2.6, pos: [6, 5, 2.5], sombra: true }, { cor: '#ffffff', int: 0.35, pos: [-5, -2, 4] }] },
  por_do_sol: { nome: 'Pôr do sol', amostra: 'linear-gradient(180deg, #ffb35c, #ff6f61 50%, #6a4cff)', env: 1, exposicao: 1,
    ambiente: { fundo: '#2a1733', chao: '#3b1f2a', paineis: [{ cor: '#ff8a3d', i: 6, pos: [7, 0.5, 3], tam: [8, 3] }, { cor: '#ff5c8a', i: 3, pos: [-2, 2, -8], tam: [10, 4] }, { cor: '#7a5cff', i: 2, pos: [-6, 6, 2], tam: [6, 3] }] },
    luzes: [{ cor: '#ff8a3d', int: 3.8, pos: [6, 1.6, 3], sombra: true }, { cor: '#7a5cff', int: 1.1, pos: [-5, 2, 2] }, { cor: '#ff5c8a', int: 2, pos: [-2, 3, -5] }] },
};

// Vistas prontas (as 9 primeiras têm tecla 1–9). z < 1 aproxima (Detalhe).
export const VISTAS = {
  frente: { nome: 'De frente', az: 0, el: 0 },
  acima: { nome: 'Pouco acima', az: 0, el: 22 },
  topo: { nome: 'De cima', az: 0, el: 88 },
  esquerda: { nome: 'Da esquerda', az: -38, el: 8 },
  direita: { nome: 'Da direita', az: 38, el: 8 },
  baixo: { nome: 'De baixo', az: 0, el: -60 },
  iso: { nome: 'Isométrica', az: 45, el: 35 },
  lateral: { nome: 'De lado', az: 90, el: 0 },
  detalhe: { nome: 'Detalhe', az: 24, el: 10, z: 0.55 },
  34: { nome: '3/4', az: 35, el: 16 },
};

// Desfoque de lente como numa câmera de verdade (mesma ideia do Metal 3D do Rafael):
// parado/exportando = a cena é fotografada várias vezes com a câmera andando dentro do disco da lente,
// sempre mirando o mesmo plano de foco, e as fotos são somadas; mexendo = um passe rápido pela profundidade
// com o MESMO tamanho de borrão (círculo de confusão de lente fina), para a prévia não pular.
const halton = (i, b) => { let f = 1, r = 0; for (let s = i; s > 0; s = Math.floor(s / b)) { f /= b; r += f * (s % b); } return r; };
const discoLente = (i) => { const r = Math.sqrt(halton(i + 1, 5)), a = 2 * Math.PI * halton(i + 1, 7); return [r * Math.cos(a), r * Math.sin(a)]; };
const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const SOMA_FRAG = 'uniform sampler2D tCor; uniform float uPeso; varying vec2 vUv; void main() { gl_FragColor = texture2D(tCor, vUv) * uPeso; }';
const SAIDA_FRAG = `uniform sampler2D tCor; varying vec2 vUv;
void main() { gl_FragColor = texture2D(tCor, vUv); }`;
const RAPIDO_FRAG = `
uniform sampler2D tCor; uniform sampler2D tProf; uniform vec2 uRes; uniform float uNear, uFar, uInvF, uRaio, uMax;
varying vec2 vUv;
float linear(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
float coc(vec2 uv) { return min(uMax, uRaio * abs(uInvF - 1.0 / linear(texture2D(tProf, uv).x))); }
void main() {
  float c0 = coc(vUv);
  vec4 soma = texture2D(tCor, vUv); float peso = 1.0;
  if (c0 > 0.6) {
    for (int i = 1; i < 64; i++) {
      float r = sqrt(float(i) / 64.0) * c0, a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
      float ci = coc(uv), w = clamp(ci - r + 1.0, 0.0, 1.0);   // só entra quem também está borrado até aqui
      soma += texture2D(tCor, uv) * w; peso += w;
    }
  }
  gl_FragColor = soma / peso;
}`;

const RAIO_ENQUADRE = 2.05;

// Equiretangular com gradiente só na vertical (a linha 0 é o chão, a última é o céu).
function texturaGradiente(paradas) {
  const p = [...paradas].sort((a, b) => a[0] - b[0]).map(([e, c, i]) => [e, new THREE.Color(c).multiplyScalar(i)]);
  const W = 1024, H = 512, d = new Float32Array(W * H * 4), c = new THREE.Color(); // o PMREM usa largura ÷ 4 como tamanho do cubo
  for (let y = 0; y < H; y++) {
    const el = -90 + (y + 0.5) / H * 180;
    let k = 0; while (k < p.length - 2 && el > p[k + 1][0]) k++;
    const [e0, c0] = p[k], [e1, c1] = p[Math.min(k + 1, p.length - 1)];
    const t = e1 === e0 ? 0 : Math.min(1, Math.max(0, (el - e0) / (e1 - e0)));
    c.copy(c0).lerp(c1, t);
    for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; d[o] = c.r; d[o + 1] = c.g; d[o + 2] = c.b; d[o + 3] = 1; }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function texturaBrilho() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 10; i++) { const t = i / 10, v = Math.pow(1 - t, 2.2); g.addColorStop(t, `rgba(${Math.round(255 * v)},${Math.round(255 * v)},${Math.round(255 * v)},1)`); }
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Estudio {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.pmrem = pmrem;
    this.ambientes = new Map();
    this.ambientes.set('sala', pmrem.fromScene(new RoomEnvironment(r), 0.04).texture);
    this.scene.environment = this.ambientes.get('sala');

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
    this.alvo = new THREE.Vector3(0, 0, 0);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.75, zoomSpeed: 0.6, minDistance: 1.5, maxDistance: 40 });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.target.copy(this.alvo);

    this.raiz = new THREE.Group();
    this.scene.add(this.raiz);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial());
    this.mesh.castShadow = true;
    this.mesh.layers.set(1);
    this.camera.layers.enable(1);
    this.raiz.add(this.mesh);

    // reflexo no chão: o mesmo objeto espelhado abaixo do chão; o shader esmaece pela profundidade
    this.espelho = new THREE.Mesh(this.mesh.geometry, this.mesh.material);
    this.espelho.matrixAutoUpdate = false;
    this.espelho.visible = false;
    this.espelho.frustumCulled = false;
    this.espelho.layers.set(1);
    this.scene.add(this.espelho);

    // passe pixelado (pontilhado 1-bit): objeto em baixa resolução, ampliado em blocos
    this.rtPixel = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.rtPixel.texture.colorSpace = THREE.SRGBColorSpace;
    this.camComp = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.cenaComp = new THREE.Scene();
    this.cenaComp.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: this.rtPixel.texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false })));
    this.reflexo = 0;
    this.estilo = { id: 'nenhum', clara: '#e4f55a', escura: '#1c1d18', tam: 4, contraste: 1, brilho: 1 };

    this.chao = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: 0.3, transparent: true, depthWrite: false }));
    this.chao.rotation.x = -Math.PI / 2;
    this.chao.receiveShadow = true;
    this.scene.add(this.chao);

    // Luz atrás do vidro: um cartão brilhante atrás do objeto que só aparece na refração
    // (desenhado no passe de transmissão; no quadro final ele não pinta nada).
    this.brilho = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: texturaBrilho(), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    this.brilho.visible = false;
    this.brilho.frustumCulled = false;
    this.brilho.renderOrder = -1;
    this.brilho.onBeforeRender = (renderer) => { this.brilho.material.colorWrite = renderer.getRenderTarget() !== null; };
    this.scene.add(this.brilho);
    // segundo cartão, largo e neutro: ilumina o vidro por dentro de forma geral
    this.preenchimento = new THREE.Mesh(this.brilho.geometry, this.brilho.material.clone());
    Object.assign(this.preenchimento, { visible: false, frustumCulled: false, renderOrder: -2 });
    this.preenchimento.onBeforeRender = (renderer) => { this.preenchimento.material.colorWrite = renderer.getRenderTarget() !== null; };
    this.scene.add(this.preenchimento);

    this.grupoLuzes = new THREE.Group();
    this.scene.add(this.grupoLuzes);

    this.altura = 2;
    this.escalaObj = 1;
    this.transicao = null;
    this.texFundo = null;
    this.fundo = { type: 'solido', color: '#ffffff' };
    this.tamanho = { w: 1, h: 1 };
    this.hdr = new Map();        // id -> { equi, env }
    this.carregandoHDR = new Map(); // id -> Promise
    this.luzAtual = null;
    this.aoMudar = null;         // chamado quando um HDRI termina de carregar
    this.aoCarregar = null;      // (id, carregando:boolean)
  }

  // ---------- objeto
  definirGeometria(geo) {
    const velha = this.mesh.geometry;
    this.mesh.geometry = geo;
    this.espelho.geometry = geo;
    if (velha) velha.dispose();
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    this.altura = bb.max.y - bb.min.y;
    this.profundidade = bb.max.z - bb.min.z;
    this.atualizarChao();
  }
  definirEscala(s) { this.escalaObj = s; this.mesh.scale.setScalar(s); this.atualizarChao(); }
  atualizarChao() { this.chao.position.y = -(this.altura / 2) * this.escalaObj - 0.03; }
  definirMaterial(mat) { this.mesh.material = mat; this.espelho.material = mat; }
  definirEstilo(e) { Object.assign(this.estilo, e); }
  definirReflexo(v) { this.reflexo = Math.max(0, v || 0); }

  // Antes de cada quadro: grava os uniforms de estilo (compartilhados) e atualiza o espelho.
  prepararQuadro(W, H, ox = 0, oy = 0) {
    const e = this.estilo, [, alt] = this.fundoDim || [1, H];
    U_ESTILO.uEstilo.value = codigoEstilo(e.id);
    U_ESTILO.uCorClara.value.set(e.clara); U_ESTILO.uCorEscura.value.set(e.escura);
    U_ESTILO.uTam.value = Math.max(e.id === 'pontilhado' ? 2 : 3, e.tam * H / (alt || H));
    U_ESTILO.uContraste.value = e.contraste; U_ESTILO.uBrilho.value = e.brilho;
    U_ESTILO.uOffset.value.set(ox, oy);
    const bg = this.fundo || {}, semFundo = bg.type === 'transparente' || (this.luzAtual?.bgMode && this.luzAtual.bgMode !== 'nao');
    const usar = this.reflexo > 0 && !semFundo;
    this.espelho.visible = usar;
    U_ESTILO.uReflexo.value = usar ? Math.min(1, this.reflexo) : 0;
    if (usar) {
      const c = new THREE.Color(bg.type === 'gradiente' ? bg.color2 : bg.color);
      const rgb = {}; c.getRGB(rgb, THREE.SRGBColorSpace); U_ESTILO.uCorFundo.value.set(rgb.r, rgb.g, rgb.b);
      const y = this.chao.position.y;
      U_ESTILO.uChaoY.value = y;
      this.mesh.updateMatrixWorld(true);
      const m = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * y, 0);
      this.espelho.matrix.multiplyMatrices(m, this.mesh.matrixWorld);
      this.espelho.matrixWorld.copy(this.espelho.matrix);
      this.espelho.matrixWorldNeedsUpdate = true;
    } else U_ESTILO.uChaoY.value = -1e4;
    this.posicionarBrilho();
  }

  // ---------- fundo
  definirFundo(bg, larg, alt) {
    this.fundo = bg; this.fundoDim = [larg, alt];
    this.aplicarFundo();
  }
  // Fundo final: o HDRI (nítido ou desfocado) quando ligado e carregado; senão o fundo da prancheta.
  aplicarFundo() {
    const l = this.luzAtual, def = l && LUZES[l.preset], h = def?.hdri && this.hdr.get(def.hdri);
    if (h && l.bgMode && l.bgMode !== 'nao') {
      if (this.texFundo) { this.texFundo.dispose(); this.texFundo = null; }
      this.scene.background = h.equi;
      this.scene.backgroundBlurriness = l.bgMode === 'desfocado' ? (l.bgBlur ?? 0.35) : 0;
      this.scene.backgroundIntensity = l.bgIntensity ?? 1;
      this.scene.backgroundRotation.set(0, THREE.MathUtils.degToRad(l.envRotation || 0), 0);
      this.renderer.setClearColor(0x000000, 1);
      return;
    }
    this.scene.backgroundBlurriness = 0; this.scene.backgroundIntensity = 1;
    const bg = this.fundo, [larg, alt] = this.fundoDim || [1, 1];
    if (this.texFundo) { this.texFundo.dispose(); this.texFundo = null; }
    if (bg.type === 'transparente') {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
    } else if (bg.type === 'gradiente') {
      const ar = larg / alt;
      const w = ar >= 1 ? 512 : Math.round(512 * ar), h = ar >= 1 ? Math.round(512 / ar) : 512;
      const c = document.createElement('canvas');
      c.width = Math.max(2, w); c.height = Math.max(2, h);
      const ctx = c.getContext('2d');
      const ang = (bg.angle - 90) * Math.PI / 180; // 0° = de cima para baixo como no CSS 180°
      const cx = c.width / 2, cy = c.height / 2;
      const raio = Math.abs(c.width / 2 * Math.cos(ang)) + Math.abs(c.height / 2 * Math.sin(ang));
      const g = ctx.createLinearGradient(cx - Math.cos(ang) * raio, cy - Math.sin(ang) * raio, cx + Math.cos(ang) * raio, cy + Math.sin(ang) * raio);
      g.addColorStop(0, bg.color); g.addColorStop(1, bg.color2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.texFundo = t;
      this.scene.background = t;
      this.renderer.setClearColor(new THREE.Color(bg.color).lerp(new THREE.Color(bg.color2), 0.5), 1);
    } else {
      this.scene.background = new THREE.Color(bg.color);
      this.renderer.setClearColor(new THREE.Color(bg.color), 1);
    }
  }

  // ---------- luz
  // Ambiente (reflexos) por predefinição: sala neutra ou uma sala escura com painéis de luz coloridos.
  // Carrega um HDRI (uma vez) e gera o mapa de reflexo pré-filtrado.
  carregarHDR(arquivo) {
    if (this.hdr.has(arquivo)) return Promise.resolve(this.hdr.get(arquivo));
    if (this.carregandoHDR.has(arquivo)) return this.carregandoHDR.get(arquivo);
    this.aoCarregar?.(arquivo, true);
    const p = new RGBELoader().loadAsync(`assets/hdri/${arquivo}_1k.hdr`).then((equi) => {
      equi.mapping = THREE.EquirectangularReflectionMapping;
      const env = this.pmrem.fromEquirectangular(equi).texture;
      const item = { equi, env };
      this.hdr.set(arquivo, item); this.carregandoHDR.delete(arquivo);
      this.aoCarregar?.(arquivo, false);
      return item;
    }).catch((e) => { this.carregandoHDR.delete(arquivo); this.aoCarregar?.(arquivo, false, e); throw e; });
    this.carregandoHDR.set(arquivo, p);
    return p;
  }
  // Pré-carrega um HDRI (ex.: ao abrir a exportação), sem trocar a luz.
  hdrPronto(id) { const d = LUZES[id]; return !d?.hdri || this.hdr.has(d.hdri); }
  esperarHDR(id) { const d = LUZES[id]; return d?.hdri ? this.carregarHDR(d.hdri).catch(() => null) : Promise.resolve(null); }

  ambiente(id) {
    const preset = LUZES[id] || LUZES.estudio;
    if (preset.hdri) {
      const h = this.hdr.get(preset.hdri);
      if (h) return h.env;
      this.carregarHDR(preset.hdri).then(() => {
        if (this.luzAtual?.preset === id) { this.scene.environment = this.ambiente(id); this.aplicarFundo(); this.aoMudar?.(); }
      }).catch(() => {});
      return this.scene.environment || this.ambientes.get('sala');
    }
    if (preset.gradiente) {
      if (!this.ambientes.has(id)) {
        const equi = texturaGradiente(preset.gradiente);
        this.ambientes.set(id, this.pmrem.fromEquirectangular(equi).texture);
        equi.dispose();
      }
      return this.ambientes.get(id);
    }
    const def = preset.ambiente;
    const chave = def ? id : 'sala';
    if (this.ambientes.has(chave)) return this.ambientes.get(chave);
    const cena = new THREE.Scene();
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: def.fundo, side: THREE.BackSide }));
    cena.add(caixa);
    if (def.chao) {
      const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: def.chao }));
      chao.rotation.x = -Math.PI / 2; chao.position.y = -9.9;
      cena.add(chao);
    }
    for (const p of def.paineis) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.tam[0], p.tam[1]),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(p.cor).multiplyScalar(p.i), side: THREE.DoubleSide }));
      m.position.set(...p.pos);
      m.lookAt(0, 0, 0);
      cena.add(m);
    }
    const tex = this.pmrem.fromScene(cena, 0.03).texture;
    cena.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    this.ambientes.set(chave, tex);
    return tex;
  }

  definirLuz(l) {
    this.luzAtual = l;
    this.scene.environment = this.ambiente(l.preset);
    const giro = THREE.MathUtils.degToRad(l.envRotation || 0);
    this.scene.environmentRotation.set(0, giro, 0);
    this.aplicarFundo();
    for (const luz of [...this.grupoLuzes.children]) { luz.shadow?.map?.dispose(); luz.dispose?.(); this.grupoLuzes.remove(luz); }
    const preset = LUZES[l.preset] || LUZES.estudio;
    for (const d of preset.luzes) {
      const luz = new THREE.DirectionalLight(d.cor, d.int);
      luz.position.set(...d.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro);
      if (d.sombra) {
        luz.castShadow = l.shadow;
        luz.shadow.camera.layers.enableAll();
        const s = luz.shadow;
        s.mapSize.set(1024, 1024);
        Object.assign(s.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
        s.radius = l.shadowSoftness * 1.6;
        s.blurSamples = 24;
        s.bias = -0.0004;
      }
      this.grupoLuzes.add(luz);
    }
    this.brilho.visible = !!l.glow;
    this.preenchimento.visible = !!l.glow && (l.glowFill ?? 0) > 0;
    if (l.glow) {
      this.brilho.material.color.set(l.glowColor || '#ffb36b').multiplyScalar(l.glowIntensity ?? 1.5);
      this.preenchimento.material.color.setRGB(1, 1, 1).multiplyScalar((l.glowFill ?? 0) * 0.9);
    }
    this.chao.visible = l.shadow;
    this.chao.material.opacity = l.shadowOpacity;
    this.renderer.toneMappingExposure = l.exposure;
  }

  // ---------- câmera
  distanciaEnquadre() {
    const v = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const h = Math.atan(Math.tan(v) * this.camera.aspect);
    return RAIO_ENQUADRE / Math.sin(Math.min(v, h));
  }
  posicaoVista(nome, dist) {
    const vista = VISTAS[nome] || VISTAS['34'];
    const az = THREE.MathUtils.degToRad(vista.az), el = THREE.MathUtils.degToRad(vista.el);
    return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(dist * (vista.z || 1)).add(this.alvo);
  }
  definirVista(nome, animar = true) {
    const destino = this.posicaoVista(nome, this.distanciaEnquadre());
    if (!animar) { this.transicao = null; this.camera.position.copy(destino); this.controls.update(); return; }
    const de = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.alvo));
    const para = new THREE.Spherical().setFromVector3(destino.clone().sub(this.alvo));
    // caminho mais curto no azimute
    let dt = para.theta - de.theta;
    while (dt > Math.PI) dt -= Math.PI * 2;
    while (dt < -Math.PI) dt += Math.PI * 2;
    para.theta = de.theta + dt;
    this.transicao = { de, para, t0: performance.now(), dur: 520 };
  }
  cancelarTransicao() { this.transicao = null; }
  reenquadrar() {
    // mantém a direção atual, ajusta a distância ao enquadre
    const dir = this.camera.position.clone().sub(this.alvo).normalize();
    this.camera.position.copy(dir.multiplyScalar(this.distanciaEnquadre()).add(this.alvo));
    this.controls.update();
  }
  definirFOV(fov) {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.reenquadrar();
  }
  atualizarCamera() {
    let moveu = false;
    if (this.transicao) {
      const { de, para, t0, dur } = this.transicao;
      let p = Math.min(1, (performance.now() - t0) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const s = new THREE.Spherical(
        de.radius + (para.radius - de.radius) * e,
        de.phi + (para.phi - de.phi) * e,
        de.theta + (para.theta - de.theta) * e,
      );
      this.camera.position.setFromSpherical(s).add(this.alvo);
      if (p >= 1) this.transicao = null;
      moveu = true;
    }
    if (this.controls.update()) moveu = true;
    return moveu;
  }

  // ---------- tamanho
  definirTamanho(w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    this.tamanho = { w, h };
    this.renderer.setSize(w, h, false);
    const novoAspecto = w / h;
    const mudouMuito = Math.abs(novoAspecto - this.camera.aspect) > 0.01 * novoAspecto;
    this.camera.aspect = novoAspecto;
    this.camera.updateProjectionMatrix();
    if (mudouMuito) this.reenquadrar();
  }

  // ---------- animação
  aplicarPose(anim, t) {
    const p = pose(anim.type, t, anim.intensity, { altura: this.altura * this.escalaObj }, anim.float);
    this.raiz.position.copy(p.pos);
    this.raiz.quaternion.copy(p.quat);
    this.raiz.scale.copy(p.escala);
  }

  // Mantém o cartão de luz atrás do objeto, de frente para a câmera, ocupando a mesma parte do quadro.
  posicionarBrilho() {
    const l = this.luzAtual;
    if (!this.brilho.visible || !l) return;
    const cam = this.camera, dir = new THREE.Vector3();
    cam.updateMatrixWorld();
    cam.getWorldDirection(dir);
    const dist = cam.position.distanceTo(this.alvo) + 4;
    const altura = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist, largura = altura * cam.aspect;
    const dir2 = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), cima = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    this.brilho.position.copy(cam.position).addScaledVector(dir, dist)
      .addScaledVector(dir2, (l.glowX ?? 0) * largura / 2).addScaledVector(cima, (l.glowY ?? 0) * altura / 2);
    this.brilho.quaternion.copy(cam.quaternion);
    const t = (l.glowSize ?? 1) * Math.max(altura, largura) * 0.75;
    this.brilho.scale.set(t, t, 1);
    this.preenchimento.position.copy(cam.position).addScaledVector(dir, dist + 0.5).addScaledVector(cima, altura * 0.08);
    this.preenchimento.quaternion.copy(cam.quaternion);
    const tp = Math.max(altura, largura) * 1.1;
    this.preenchimento.scale.set(tp, tp, 1);
  }

  render(amostras = 1) {
    this.prepararQuadro(this.tamanho.w, this.tamanho.h);
    if (this.estilo.id === 'pontilhado') this.renderPixelado(this.tamanho.w, this.tamanho.h, this.camera);
    else this.renderCena(this.camera, this.tamanho.w, this.tamanho.h, 1, amostras);
  }

  // ---------- desfoque de lente. dof: { forca 0–2, foco 0–1 (frente → fundo da peça) }
  definirDesfoque(dof) { this.dof = dof; }
  // plano de foco e raio da lente para esta câmera (null = tudo nítido)
  lente(camera) {
    const d = this.dof; if (!d || !(d.forca > 0.005)) return null;
    const caixa = new THREE.Box3().setFromObject(this.mesh); if (caixa.isEmpty()) return null;
    const esf = caixa.getBoundingSphere(new THREE.Sphere()), R = Math.max(0.05, esf.radius);
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const [perto, longe] = this.faixaFoco(camera, caixa, dir);
    const F = Math.max(camera.near * 2, perto + Math.min(1, Math.max(0, d.foco ?? 0.5)) * (longe - perto));
    // abertura normalizada: na borda de trás da peça o borrão tem forca × 3,5% da altura do quadro, em qualquer zoom
    const O = 1 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dif = Math.max(1e-4, 1 / F - 1 / (F + R));
    return { F, a: d.forca * 0.035 / (O * 0.5 * dif) };
  }
  // profundidade da frente e do fundo da peça vistos desta câmera (o "Distância do foco" vai de um ao outro)
  faixaFoco(camera, caixa = new THREE.Box3().setFromObject(this.mesh), dir = camera.getWorldDirection(new THREE.Vector3())) {
    let a = Infinity, b = -Infinity; const p = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z);
      const d = p.sub(camera.position).dot(dir); a = Math.min(a, d); b = Math.max(b, d);
    }
    const m = (a + b) / 2, meia = Math.max((b - a) / 2, caixa.getSize(p).length() * 0.06);
    return [m - meia, m + meia];
  }
  renderCena(camera, w, h, escala = 1, amostras = 1) {
    const r = this.renderer, L = this.lente(camera);
    if (!L) { r.render(this.scene, camera); return; }
    if (!this.rtLente) {
      this.rtLente = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.rtLente.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
      // cada foto sai já com tom e cor finais, idêntica ao render normal na tela (o three trata como a tela)
      this.rtLente.isXRRenderTarget = true; this.rtLente.texture.colorSpace = THREE.SRGBColorSpace;
      this.rtSoma = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
      const quad = (mat) => { const c = new THREE.Scene(); c.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return c; };
      this.matSoma = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: SOMA_FRAG, depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
        uniforms: { tCor: { value: null }, uPeso: { value: 1 } } });
      this.matSaida = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: SAIDA_FRAG, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tCor: { value: null } } });
      this.matRapido = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: RAPIDO_FRAG, depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { tCor: { value: null }, tProf: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0 }, uFar: { value: 1 }, uInvF: { value: 1 }, uRaio: { value: 0 }, uMax: { value: 0 } } });
      this.cenaSoma = quad(this.matSoma); this.cenaSaida = quad(this.matSaida); this.cenaRapido = quad(this.matRapido);
    }
    this.rtLente.setSize(w, h);
    const ac = r.autoClear;
    if (amostras <= 1) { // prévia em movimento
      r.setRenderTarget(this.rtLente); r.clear(); r.render(this.scene, camera); r.setRenderTarget(null);
      const u = this.matRapido.uniforms, P = camera.projectionMatrix.elements;
      u.tCor.value = this.rtLente.texture; u.tProf.value = this.rtLente.depthTexture; u.uRes.value.set(w, h);
      u.uNear.value = camera.near; u.uFar.value = camera.far; u.uInvF.value = 1 / L.F;
      u.uRaio.value = P[5] * 0.5 * h * L.a; u.uMax.value = 0.14 * h * escala;
      r.render(this.cenaRapido, this.camComp);
      return;
    }
    this.rtSoma.setSize(w, h);
    const P0 = camera.projectionMatrix.clone(), pos = camera.position.clone();
    camera.updateMatrixWorld();
    const dirX = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), dirY = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const cor = new THREE.Color(), alfa = r.getClearAlpha(); r.getClearColor(cor);
    r.setRenderTarget(this.rtSoma); r.setClearColor(0, 0); r.clear(); r.setClearColor(cor, alfa);
    const sombra = r.shadowMap.autoUpdate, E = camera.projectionMatrix.elements;
    try {
      for (let i = 0; i < amostras; i++) {
        const [q, s] = discoLente(i).map((v) => v * L.a), jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5;
        camera.position.copy(pos).addScaledVector(dirX, q).addScaledVector(dirY, s); camera.updateMatrixWorld();
        camera.projectionMatrix.copy(P0);
        E[8] += 2 * jx / w - P0.elements[0] * q / L.F;   // desloca o quadro para o plano de foco ficar parado
        E[9] += 2 * jy / h - P0.elements[5] * s / L.F;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        r.autoClear = true; r.setRenderTarget(this.rtLente); r.render(this.scene, camera);
        r.shadowMap.autoUpdate = false;
        this.matSoma.uniforms.tCor.value = this.rtLente.texture; this.matSoma.uniforms.uPeso.value = 1 / amostras;
        r.autoClear = false; r.setRenderTarget(this.rtSoma); r.render(this.cenaSoma, this.camComp);
      }
    } finally {
      r.shadowMap.autoUpdate = sombra; r.autoClear = ac;
      camera.position.copy(pos); camera.updateMatrixWorld();
      camera.projectionMatrix.copy(P0); camera.projectionMatrixInverse.copy(P0).invert();
    }
    r.setRenderTarget(null);
    this.matSaida.uniforms.tCor.value = this.rtSoma.texture;
    r.render(this.cenaSaida, this.camComp);
  }

  // Fundo em resolução cheia + objeto (e reflexo) renderizado em blocos de N px com pontilhado ordenado.
  renderPixelado(w, h, camera, ox = 0, oy = 0) {
    const r = this.renderer, px = Math.max(1, Math.round(U_ESTILO.uTam.value));
    const cor = new THREE.Color(), alfa = r.getClearAlpha(); r.getClearColor(cor);
    // 1) cena sem o objeto
    camera.layers.disable(1);
    r.render(this.scene, camera);
    camera.layers.enable(1);
    // 2) objeto em baixa resolução, fundo transparente
    const bg = this.scene.background, chao = this.chao.visible;
    this.scene.background = null; this.chao.visible = false;
    this.rtPixel.setSize(Math.ceil(w / px), Math.ceil(h / px));
    U_ESTILO.uTam.value = 1; U_ESTILO.uOffset.value.set(Math.floor(ox / px), Math.floor(oy / px));
    r.setRenderTarget(this.rtPixel); r.setClearColor(0x000000, 0); r.clear();
    r.render(this.scene, camera);
    r.setRenderTarget(null);
    this.scene.background = bg; this.chao.visible = chao; r.setClearColor(cor, alfa);
    // 3) amplia por cima, sem suavizar
    const ac = r.autoClear; r.autoClear = false;
    r.render(this.cenaComp, this.camComp);
    r.autoClear = ac;
  }

  // Miniatura JPEG (dataURL) a partir do quadro atual.
  miniatura(lado = 96) {
    this.render();
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e9e9ee';
    ctx.fillRect(0, 0, lado, lado);
    const src = this.canvas;
    const s = Math.min(src.width, src.height);
    ctx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, lado, lado);
    return c.toDataURL('image/jpeg', 0.72);
  }

  limiteTile() {
    const gl = this.renderer.getContext();
    const rb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
    const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    return Math.min(2048, rb, vp[0], vp[1], this.renderer.capabilities.maxTextureSize);
  }

  // Renderiza a cena no tamanho W×H (em blocos se necessário) para um canvas 2D.
  renderizarEm(W, H, destino) {
    const tile = this.limiteTile();
    const ctx = destino.getContext('2d');
    const anterior = { ...this.tamanho };
    const tex = this.scene.background && this.scene.background.isTexture ? this.scene.background : null;
    const camera = this.camera;
    const aspAnt = camera.aspect;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    for (let y = 0; y < H; y += tile) {
      for (let x = 0; x < W; x += tile) {
        const w = Math.min(tile, W - x), h = Math.min(tile, H - y);
        this.renderer.setSize(w, h, false);
        camera.setViewOffset(W, H, x, y, w, h);
        camera.updateProjectionMatrix();
        if (tex) { tex.repeat.set(w / W, h / H); tex.offset.set(x / W, 1 - (y + h) / H); }
        this.prepararQuadro(W, H, x, H - y - h);
        if (this.estilo.id === 'pontilhado') this.renderPixelado(w, h, camera, x, H - y - h);
        else this.renderCena(camera, w, h, Math.min(W, H) / Math.min(w, h), this.lente(camera) ? 64 : 1);
        ctx.drawImage(this.canvas, 0, 0, w, h, x, y, w, h);
      }
    }
    camera.clearViewOffset();
    camera.aspect = aspAnt;
    camera.updateProjectionMatrix();
    if (tex) { tex.repeat.set(1, 1); tex.offset.set(0, 0); }
    this.renderer.setSize(anterior.w, anterior.h, false);
    this.render();
  }
}
