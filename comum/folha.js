// Câmera de folha para as ferramentas 2D (Construção do logo, Antes e depois).
// O quadro pronto (canvas 2D) vira uma folha num espaço 3D: dá para inclinar para trás, de lado, girar,
// mudar a perspectiva da lente e desfocar por faixa de foco na folha — como o "Antes e depois" do Rafael.
// Roda em WebGL: vale na prévia, na imagem e em cada quadro do vídeo. O zoom e o mover continuam na própria
// ferramenta (vetorial, nítido); aqui fica só o que precisa de perspectiva e lente.

export const FOLHA_NEUTRA = { inclinarX: 0, inclinarY: 0, rotacao: 0, lente: 50, desfoque: 0, foco: 0.5, largura: 0.3, zoom: 1 };

// vistas prontas: ângulo da folha + zoom (z, aplicado pela ferramenta)
export const VISTAS_FOLHA = [
  { id: 'plano', nome: 'Plano', folha: { inclinarX: 0, inclinarY: 0, rotacao: 0, lente: 50 }, z: 1 },
  { id: 'mesa', nome: 'Mesa', folha: { inclinarX: 52, inclinarY: 0, rotacao: 0, lente: 35 }, z: 1.15 },
  { id: 'parede', nome: 'Parede', folha: { inclinarX: 0, inclinarY: -38, rotacao: 0, lente: 40 }, z: 1.1 },
  { id: 'diagonal', nome: 'Diagonal', folha: { inclinarX: 30, inclinarY: -24, rotacao: -12, lente: 50 }, z: 1.2 },
  { id: 'detalhe', nome: 'Detalhe', folha: { inclinarX: 0, inclinarY: 0, rotacao: 0, lente: 50, desfoque: 0.5, foco: 0.5, largura: 0.18 }, z: 2.4 },
  { id: 'miniatura', nome: 'Miniatura', folha: { inclinarX: 40, inclinarY: 0, rotacao: 0, lente: 50, desfoque: 0.7, foco: 0.55, largura: 0.12 }, z: 1.3 },
];
export const LENTES_FOLHA = { nitido: { desfoque: 0 }, produto: { desfoque: 0.4, largura: 0.45 }, close: { desfoque: 0.75, largura: 0.12 } };

// perspectiva 0–1 ↔ lente em mm (0 = tele 200 mm, quase plana; 1 = grande-angular 14 mm, bem marcada)
export const mmDePerspectiva = (p) => 200 * Math.pow(14 / 200, p);
export const perspectivaDeMm = (mm) => Math.log(mm / 200) / Math.log(14 / 200);

const n = (v, p) => (Number.isFinite(v) ? v : p);
export function folhaAtiva(f) {
  if (!f) return false;
  return Math.abs(n(f.inclinarX, 0)) > 0.01 || Math.abs(n(f.inclinarY, 0)) > 0.01 || Math.abs(n(f.rotacao, 0)) > 0.01 || n(f.desfoque, 0) > 0.005 || Math.abs(n(f.zoom, 1) - 1) > 0.001;
}

// ---------------------------------------------------------------- matrizes 4×4 (coluna principal, como no WebGL)
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const trans = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const persp = (fov, asp, pe, lo) => { const f = 1 / Math.tan(fov / 2), nf = 1 / (pe - lo); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (lo + pe) * nf, -1, 0, 0, 2 * lo * pe * nf, 0]); };
function inverter(m) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return null; d = 1 / d;
  return new Float32Array([
    (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
    (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
    (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
    (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d]);
}
const RAD = Math.PI / 180;
// folha de altura 1 e largura = proporção; a câmera fica na distância em que a folha reta enche o quadro
function mvp(f, asp) {
  const fov = 2 * Math.atan(12 / n(f.lente, 50)), d = 0.5 / Math.tan(fov / 2) / Math.max(0.1, n(f.zoom, 1));
  const modelo = mul(rotY(n(f.inclinarY, 0) * RAD), mul(rotX(-n(f.inclinarX, 0) * RAD), rotZ(-n(f.rotacao, 0) * RAD)));
  return mul(persp(fov, asp, d * 0.02, d * 20), mul(trans(0, 0, -d), modelo));
}

// ---------------------------------------------------------------- WebGL
const VERT = `#version 300 es
in vec2 aPos; in vec2 aUv; uniform mat4 uMVP; out vec2 vUv;
void main() { vUv = aUv; gl_Position = uMVP * vec4(aPos, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D tTex; uniform vec4 uFundo; uniform float uRaio, uFoco, uLarg, uAsp, uBorda;
in vec2 vUv; out vec4 cor;
// perto da borda a folha some suave no fundo: inclinada, não aparece o fim do papel nem o fim das linhas
vec4 amostra(vec2 uv) {
  float e = min(min(uv.x, 1.0 - uv.x) * uAsp, min(uv.y, 1.0 - uv.y));
  if (e <= 0.0) return uFundo;
  float k = uBorda > 0.0 ? smoothstep(0.0, uBorda, e) : 1.0;
  return mix(uFundo, texture(tTex, uv), k);
}
void main() {
  // faixa nítida na altura do foco; fora dela o borrão cresce suave (como lente basculante)
  float k = clamp((abs(vUv.y - uFoco) - uLarg * 0.5) / 0.3, 0.0, 1.0);
  float r = uRaio * k * k * (3.0 - 2.0 * k);
  if (r < 0.5) { cor = amostra(vUv); return; }
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  vec4 s = vec4(0.0);
  for (int i = 0; i < 64; i++) {
    float t = (float(i) + 0.5) / 64.0, rr = sqrt(t) * r, a = float(i) * 2.39996323;
    vec2 o = vec2(cos(a), sin(a)) * rr;
    s += amostra(vUv + dx * o.x + dy * o.y);
  }
  cor = s / 64.0;
}`;
let G = null;
function contexto() {
  if (G) return G;
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
  const buf = gl.createBuffer(), tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const u = (k) => gl.getUniformLocation(p, k);
  G = { cv, gl, p, buf, tex, aPos: gl.getAttribLocation(p, 'aPos'), aUv: gl.getAttribLocation(p, 'aUv'),
    uMVP: u('uMVP'), uFundo: u('uFundo'), uRaio: u('uRaio'), uFoco: u('uFoco'), uLarg: u('uLarg'), uAsp: u('uAsp'), uBorda: u('uBorda'), tTex: u('tTex') };
  return G;
}

// cor do fundo em volta da folha: a da ferramenta (fundo da paleta) ou, sem ela, a mais comum entre os 4 cantos
function corCss(css) {
  const c = document.createElement('canvas').getContext('2d'); c.fillStyle = css; c.fillRect(0, 0, 1, 1);
  const d = c.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255, 1];
}
function corDoFundo(cv, css) {
  if (css) return corCss(css);
  const c = cv.getContext('2d', { willReadFrequently: true }); if (!c) return [0, 0, 0, 0];
  const W = cv.width, H = cv.height, px = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data]);
  const chave = (p) => p.join(','), cont = {}; for (const p of px) cont[chave(p)] = (cont[chave(p)] || 0) + 1;
  const d = px.sort((a, b) => cont[chave(b)] - cont[chave(a)])[0], a = d[3] / 255;
  return [d[0] / 255 * a, d[1] / 255 * a, d[2] / 255 * a, a]; // pré-multiplicado
}

// Aplica a câmera de folha no próprio canvas 2D (substitui o conteúdo).
export function aplicarFolha(cv, f, fundoCss) {
  if (!folhaAtiva(f)) return;
  const g = contexto(); if (!g) return;
  const { gl } = g, W = cv.width, H = cv.height, asp = W / H;
  if (g.cv.width !== W || g.cv.height !== H) { g.cv.width = W; g.cv.height = H; }
  const fundo = corDoFundo(cv, fundoCss);
  gl.viewport(0, 0, W, H);
  gl.clearColor(...fundo); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(g.p);
  gl.bindTexture(gl.TEXTURE_2D, g.tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  const a = asp / 2;
  gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-a, 0.5, 0, 0, -a, -0.5, 0, 1, a, 0.5, 1, 0, a, -0.5, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(g.aPos); gl.vertexAttribPointer(g.aPos, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(g.aUv); gl.vertexAttribPointer(g.aUv, 2, gl.FLOAT, false, 16, 8);
  gl.uniformMatrix4fv(g.uMVP, false, mvp(f, asp));
  gl.uniform4f(g.uFundo, ...fundo);
  gl.uniform1f(g.uRaio, n(f.desfoque, 0) * 0.045 * H);
  gl.uniform1f(g.uFoco, n(f.foco, 0.5)); gl.uniform1f(g.uLarg, n(f.largura, 0.3));
  // quanto mais inclinada, mais larga a passagem para o fundo (reta, nenhuma)
  const incl = Math.min(1, (Math.abs(n(f.inclinarX, 0)) + Math.abs(n(f.inclinarY, 0)) + Math.abs(n(f.rotacao, 0)) * 0.5) / 20);
  gl.uniform1f(g.uAsp, asp); gl.uniform1f(g.uBorda, 0.16 * incl);
  gl.uniform1i(g.tTex, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const c = cv.getContext('2d');
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'copy'; c.filter = 'none';
  c.drawImage(g.cv, 0, 0); c.restore();
}

// Ponto da tela → ponto na folha (u, v de 0 a 1), para "Focar num ponto". null se cair fora da folha.
export function pontoNaFolha(f, nx, ny, asp) {
  const inv = inverter(mvp(f || FOLHA_NEUTRA, asp)); if (!inv) return null;
  const des = (z) => { const x = nx * 2 - 1, y = 1 - ny * 2; const v = [0, 1, 2, 3].map((r) => inv[r] * x + inv[4 + r] * y + inv[8 + r] * z + inv[12 + r]); return [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; };
  const p0 = des(-1), p1 = des(1), dz = p1[2] - p0[2]; if (Math.abs(dz) < 1e-9) return null;
  const t = -p0[2] / dz, x = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t;
  const u = x / asp + 0.5, v = 0.5 - y;
  return u < 0 || u > 1 || v < 0 || v > 1 ? null : { u, v };
}

// ---------------------------------------------------------------- painel e ferramentas na prévia (iguais nas ferramentas 2D)
import { deslizar, escolha } from './painel.js';
import { grupo, nota, vistasProntas, flutuanteEscolha } from './kit.js?v=2';

// opções:
//   obter()           → objeto da folha no estado da ferramenta (é alterado no lugar)
//   zoom: { ler(), definir(z) }  zoom nítido da própria ferramenta
//   mudou()           → redesenhar e salvar
//   miniatura(c, z)   → desenha o quadro reto no canvas c com zoom z (as vistas aplicam a folha por cima)
//   canvas            → canvas da prévia (para inclinar/girar/focar arrastando)
//   chave             → prefixo para lembrar grupos abertos
export function cameraFolha({ obter, zoom, mudou, miniatura, canvas, chave = 'folha', proporcao = 1, canto = 'se', pausado = () => false, fundo = () => null }) {
  // sem zoom próprio da ferramenta, a folha aproxima sozinha (a câmera chega mais perto)
  const externo = !!zoom;
  zoom ||= { ler: () => F().zoom, definir: (z) => { F().zoom = z; } };
  const F = () => { const f = obter(); for (const k in FOLHA_NEUTRA) if (!Number.isFinite(f[k])) f[k] = FOLHA_NEUTRA[k]; return f; };
  const mexeu = () => { sincronizar(); mudou(); };
  const pct = (v) => Math.round(v * 100) + '%', grau = (v) => Math.round(v) + '°';
  const sl = {
    inclinarX: deslizar('Inclinar para trás', { min: -75, max: 75, passo: 1, valor: F().inclinarX, formato: grau, aoMudar: (v) => { F().inclinarX = v; mexeu(); } }),
    inclinarY: deslizar('Inclinar de lado', { min: -75, max: 75, passo: 1, valor: F().inclinarY, formato: grau, aoMudar: (v) => { F().inclinarY = v; mexeu(); } }),
    rotacao: deslizar('Girar a folha', { min: -180, max: 180, passo: 1, valor: F().rotacao, formato: grau, aoMudar: (v) => { F().rotacao = v; mexeu(); } }),
    persp: deslizar('Perspectiva', { min: 0, max: 1, valor: perspectivaDeMm(F().lente), formato: pct, aoMudar: (v) => { F().lente = mmDePerspectiva(v); mexeu(); } }),
    zoom: deslizar('Aproximar', { min: 0.4, max: 6, valor: zoom.ler(), formato: (v) => v.toFixed(2).replace('.', ',') + '×', aoMudar: (v) => { zoom.definir(v); mexeu(); } }),
    desfoque: deslizar('Desfoque de lente', { min: 0, max: 1, valor: F().desfoque, formato: (v) => (v < 0.005 ? 'nítido' : pct(v)), aoMudar: (v) => { F().desfoque = v; mexeu(); } }),
    foco: deslizar('Altura do foco', { min: 0, max: 1, valor: F().foco, formato: pct, aoMudar: (v) => { F().foco = v; mexeu(); } }),
    largura: deslizar('Área nítida', { min: 0, max: 1, valor: F().largura, formato: pct, aoMudar: (v) => { F().largura = v; mexeu(); } }),
  };
  const ponta = (a, b) => { const d = document.createElement('div'); d.className = 'k-pontas'; d.innerHTML = `<span>${a}</span><span>${b}</span>`; return d; };
  sl.persp.append(ponta('Plana', 'Marcada')); sl.desfoque.append(ponta('Tudo nítido', 'Muito')); sl.foco.append(ponta('Em cima', 'Embaixo'));
  sl.largura.append(ponta('Só uma faixa', 'Quase tudo'));

  const igual = (a, b) => Math.abs(a - b) < 0.6;
  const vistaAtual = () => {
    const f = F(), z = zoom.ler();
    return VISTAS_FOLHA.find((v) => igual(f.inclinarX, v.folha.inclinarX) && igual(f.inclinarY, v.folha.inclinarY) && igual(f.rotacao, v.folha.rotacao) && Math.abs(z - v.z) < 0.02)?.id;
  };
  const vistas = vistasProntas({ vistas: VISTAS_FOLHA, atual: vistaAtual, proporcao,
    desenhar: (c, v) => { miniatura(c, externo ? v.z : 1); aplicarFolha(c, { ...FOLHA_NEUTRA, ...v.folha, zoom: externo ? 1 : v.z }, fundo()); },
    aoEscolher: (v) => { Object.assign(F(), { ...FOLHA_NEUTRA, foco: F().foco, zoom: F().zoom, ...v.folha }); zoom.definir(v.z); mexeu(); } });

  const lenteAtual = () => { const f = F(); if (f.desfoque < 0.005) return 'nitido'; for (const [k, l] of Object.entries(LENTES_FOLHA)) if (Math.abs(f.desfoque - l.desfoque) < 0.01 && Math.abs(f.largura - (l.largura ?? f.largura)) < 0.01) return k; return ''; };
  const prontas = escolha([['nitido', 'Tudo nítido'], ['produto', 'Produto'], ['close', 'Close']], lenteAtual(), (k) => { Object.assign(F(), LENTES_FOLHA[k]); mexeu(); });

  // ferramenta da prévia: mover (a da própria ferramenta), inclinar, girar, focar
  let modo = 'mover';
  const ferr = flutuanteEscolha(canto, [['mover', 'Mover'], ['inclinar', 'Inclinar'], ['girar', 'Girar'], ['focar', 'Focar']], modo, (v) => { modo = v; canvas.style.cursor = v === 'mover' ? '' : v === 'focar' ? 'crosshair' : 'grab'; });
  ferr.title = 'Ferramenta da câmera na prévia (H mover · G inclinar · R girar · N focar)';
  const botaoFocar = document.createElement('button'); botaoFocar.type = 'button'; botaoFocar.className = 'k-bt-largo';
  botaoFocar.textContent = 'Focar num ponto (N)'; botaoFocar.addEventListener('click', () => { modo = 'focar'; ferr.definir('focar'); canvas.style.cursor = 'crosshair'; });
  const focarEm = (e) => {
    const r = canvas.getBoundingClientRect(), p = pontoNaFolha(F(), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width / r.height);
    if (!p) return;
    const f = F(); f.foco = p.v; if (f.desfoque < 0.005) Object.assign(f, LENTES_FOLHA.produto);
    mexeu();
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (modo === 'mover' || pausado()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (modo === 'focar') { focarEm(e); return; }
    canvas.setPointerCapture(e.pointerId);
    let ult = [e.clientX, e.clientY];
    const mv = (ev) => {
      const dx = ev.clientX - ult[0], dy = ev.clientY - ult[1], f = F(); ult = [ev.clientX, ev.clientY];
      if (modo === 'inclinar') { f.inclinarY = Math.max(-75, Math.min(75, f.inclinarY + dx * 0.3)); f.inclinarX = Math.max(-75, Math.min(75, f.inclinarX + dy * 0.3)); }
      else { f.rotacao = ((f.rotacao + dx * 0.4 + 540) % 360) - 180; }
      sincronizar(); mudou();
    };
    const up = () => { canvas.removeEventListener('pointermove', mv); canvas.removeEventListener('pointerup', up); };
    canvas.addEventListener('pointermove', mv); canvas.addEventListener('pointerup', up);
  }, true);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const m = { h: 'mover', g: 'inclinar', r: 'girar', n: 'focar' }[e.key.toLowerCase()];
    if (m) { modo = m; ferr.definir(m); canvas.style.cursor = m === 'mover' ? '' : m === 'focar' ? 'crosshair' : 'grab'; }
    if (e.key === 'Escape' && modo !== 'mover') { modo = 'mover'; ferr.definir('mover'); canvas.style.cursor = ''; }
  });

  function sincronizar() {
    const f = F();
    sl.inclinarX.definir(f.inclinarX); sl.inclinarY.definir(f.inclinarY); sl.rotacao.definir(f.rotacao); sl.persp.definir(perspectivaDeMm(f.lente));
    sl.zoom.definir(zoom.ler()); sl.desfoque.definir(f.desfoque); sl.foco.definir(f.foco); sl.largura.definir(f.largura);
    prontas.definir(lenteAtual()); vistas.pintarAtual();
  }
  const voltar = document.createElement('button'); voltar.type = 'button'; voltar.className = 'k-bt-largo';
  voltar.textContent = 'Voltar à folha reta'; voltar.addEventListener('click', () => { Object.assign(F(), { inclinarX: 0, inclinarY: 0, rotacao: 0, lente: 50, zoom: 1 }); if (externo) zoom.definir(1); mexeu(); });

  const grupos = [
    grupo({ titulo: 'Vistas prontas', icone: 'camera', chave: chave + '.vistas', basico: [vistas, nota('Teclas 1–6. A folha pode inclinar e girar como uma foto de verdade.')] }),
    grupo({ titulo: 'Ângulo e perspectiva', icone: 'camera', chave: chave + '.angulo', basico: [sl.inclinarX, sl.inclinarY, sl.zoom], fino: [sl.rotacao, sl.persp, voltar] }),
    grupo({ titulo: 'Foco e desfoque', icone: 'ajustar', chave: chave + '.foco', basico: [prontas, sl.desfoque, sl.foco], fino: [sl.largura, botaoFocar,
      nota('Uma faixa da folha fica nítida e o resto desfoca, como numa lente basculante. Sai igual na imagem e no vídeo; o SVG sai reto e nítido.')] }),
  ];
  return { grupos, ferramenta: ferr, sincronizar, redesenhar: (prop) => vistas.redesenhar(prop) };
}
