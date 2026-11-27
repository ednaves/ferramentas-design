// Biblioteca de materiais (MeshPhysicalMaterial) e texturas procedurais em canvas.
import * as THREE from 'three';

// ---------------------------------------------------------------- utilitários de ruído
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const suaviza = (t) => t * t * (3 - 2 * t);

// Ruído de valor periódico (tileável) com períodos independentes em x e y.
function ruido(size, px, py, seed) {
  const r = rng(seed);
  const grade = new Float32Array(px * py);
  for (let i = 0; i < grade.length; i++) grade[i] = r();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y / size) * py;
    const j0 = Math.floor(v) % py, j1 = (j0 + 1) % py, fy = suaviza(v - Math.floor(v));
    for (let x = 0; x < size; x++) {
      const u = (x / size) * px;
      const i0 = Math.floor(u) % px, i1 = (i0 + 1) % px, fx = suaviza(u - Math.floor(u));
      const a = grade[j0 * px + i0], b = grade[j0 * px + i1], c = grade[j1 * px + i0], d = grade[j1 * px + i1];
      out[y * size + x] = (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
    }
  }
  return out;
}

function fbm(size, px, py, oitavas, seed, ganho = 0.5) {
  const out = new Float32Array(size * size);
  let amp = 1, soma = 0;
  for (let o = 0; o < oitavas; o++) {
    const n = ruido(size, px << o, py << o, seed + o * 101);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    soma += amp; amp *= ganho;
  }
  for (let i = 0; i < out.length; i++) out[i] /= soma;
  return out;
}

function novoCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function pintar(size, fn) {
  const c = novoCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const [r, g, b] = fn(x, y, y * size + x);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function normalDeAltura(h, size, forca) {
  return pintar(size, (x, y) => {
    const xl = (x - 1 + size) % size, xr = (x + 1) % size, yu = (y - 1 + size) % size, yd = (y + 1) % size;
    const dx = (h[y * size + xr] - h[y * size + xl]) * forca;
    const dy = (h[yd * size + x] - h[yu * size + x]) * forca;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  });
}

const misturar = (a, b, t) => a + (b - a) * t;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixCor = (a, b, t) => [misturar(a[0], b[0], t), misturar(a[1], b[1], t), misturar(a[2], b[2], t)];
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

function textura(canvas, cor = false, repeticao = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.userData.base = repeticao;
  t.repeat.set(repeticao, repeticao);
  return t;
}

// ---------------------------------------------------------------- texturas procedurais (sob demanda, em cache)
const S = 512;
const cache = new Map();
function tex(nome) {
  if (!cache.has(nome)) cache.set(nome, GERADORES[nome]());
  return cache.get(nome);
}

const GERADORES = {
  marmore() {
    const n = fbm(S, 4, 4, 5, 11);
    const n2 = fbm(S, 8, 8, 4, 29);
    const base = hex('#f3f1ec'), nuvem = hex('#dcdad6'), veio = hex('#5b606b'), veio2 = hex('#9a9086');
    return textura(pintar(S, (x, y, i) => {
      const u = x / S, v = y / S;
      const s1 = Math.sin((u * 2 + v * 1) * Math.PI * 2 + n[i] * 9);
      const s2 = Math.sin((u * 1 - v * 3) * Math.PI * 2 + n2[i] * 12);
      const v1 = Math.pow(1 - Math.abs(s1), 7) * 0.8;
      const v2 = Math.pow(1 - Math.abs(s2), 16) * 0.5;
      let c = mixCor(base, nuvem, smooth(0.35, 0.8, n2[i]));
      c = mixCor(c, veio2, v2);
      c = mixCor(c, veio, v1);
      return c;
    }), true, 1);
  },
  carbono() {
    const n = ruido(S, 64, 64, 7);
    const celulas = 16, tam = S / celulas;
    const alt = new Float32Array(S * S);
    const c = pintar(S, (x, y, i) => {
      const cx = Math.floor(x / tam), cy = Math.floor(y / tam);
      const horiz = ((cx + cy) % 4) < 2; // sarja 2x2
      const lx = (x % tam) / tam, ly = (y % tam) / tam;
      const atravessa = horiz ? ly : lx;
      const ao = horiz ? lx : ly;
      const bojo = Math.sin(Math.PI * atravessa);
      const fibra = 0.85 + 0.15 * Math.sin(atravessa * Math.PI * 2 * 9 + n[i] * 2);
      const borda = smooth(0, 0.12, ao) * smooth(1, 0.88, ao);
      const h = bojo * (0.6 + 0.4 * borda);
      alt[i] = h;
      const brilho = (horiz ? 0.11 : 0.07) + 0.12 * h * fibra;
      const v = Math.min(1, brilho) * 255;
      return [v, v, v * 1.04];
    });
    const mapa = textura(c, true, 2);
    const normal = textura(normalDeAltura(alt, S, 6), false, 2);
    return { mapa, normal };
  },
  madeira() {
    const n = fbm(S, 2, 6, 4, 5);
    const grao = fbm(S, 3, 96, 3, 9);
    const claro = hex('#d7a46b'), escuro = hex('#8d5a31');
    const alt = new Float32Array(S * S);
    const c = pintar(S, (x, y, i) => {
      const g = (y / S) * 7 + n[i] * 2.2;
      const anel = g - Math.floor(g);
      const t = smooth(0.0, 0.85, anel) * 0.75 + grao[i] * 0.35;
      alt[i] = t;
      return mixCor(claro, escuro, Math.min(1, t));
    });
    return { mapa: textura(c, true, 1), relevo: textura(normalDeAltura(alt, S, 3), false, 1) };
  },
  kraft() {
    const n = fbm(S, 16, 16, 4, 3);
    const fino = ruido(S, 256, 256, 8);
    const r = rng(42);
    const manchas = new Float32Array(S * S);
    for (let k = 0; k < 2600; k++) manchas[Math.floor(r() * S * S)] = r() > 0.5 ? 1 : -1;
    const base = hex('#b88a59'), escuro = hex('#8f6a42'), claro = hex('#d2a978');
    const alt = new Float32Array(S * S);
    const c = pintar(S, (x, y, i) => {
      const t = n[i] * 0.7 + fino[i] * 0.3;
      alt[i] = t + manchas[i] * 0.3;
      let cor = mixCor(escuro, claro, smooth(0.25, 0.75, t));
      cor = mixCor(base, cor, 0.6);
      if (manchas[i] > 0) cor = mixCor(cor, [235, 205, 160], 0.6);
      if (manchas[i] < 0) cor = mixCor(cor, [90, 62, 38], 0.6);
      return cor;
    });
    const altura = pintar(S, (x, y, i) => { const v = Math.max(0, Math.min(255, alt[i] * 200 + 30)); return [v, v, v]; });
    return { mapa: textura(c, true, 1.5), altura: textura(altura, false, 1.5) };
  },
  concreto() {
    const n = fbm(S, 8, 8, 5, 21);
    const fino = ruido(S, 200, 200, 4);
    const r = rng(7);
    const alt = new Float32Array(S * S);
    const poros = new Float32Array(S * S);
    for (let k = 0; k < 900; k++) {
      const cx = Math.floor(r() * S), cy = Math.floor(r() * S), raio = 1 + r() * 2.5;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy <= raio * raio) poros[((cy + dy + S) % S) * S + ((cx + dx + S) % S)] = 1;
      }
    }
    const c = pintar(S, (x, y, i) => {
      const t = n[i] * 0.75 + fino[i] * 0.25;
      alt[i] = t - poros[i] * 0.5;
      const v = 120 + t * 80 - poros[i] * 45;
      return [v, v * 0.99, v * 0.96];
    });
    return { mapa: textura(c, true, 1.2), relevo: textura(normalDeAltura(alt, S, 6), false, 1.2) };
  },
  martelado() {
    const r = rng(99);
    const N = 46;
    const pts = Array.from({ length: N }, () => [r(), r()]);
    const alt = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let d1 = 9;
      for (const p of pts) {
        let dx = Math.abs(u - p[0]); dx = Math.min(dx, 1 - dx);
        let dy = Math.abs(v - p[1]); dy = Math.min(dy, 1 - dy);
        const d = dx * dx + dy * dy;
        if (d < d1) d1 = d;
      }
      alt[y * S + x] = Math.sqrt(d1) * 6;
    }
    return textura(normalDeAltura(alt, S, 14), false, 1.5);
  },
  flocos() {
    const r = rng(1234);
    const cel = 4;
    const nc = Math.ceil(S / cel);
    const normais = Array.from({ length: nc * nc }, () => {
      const nx = (r() - 0.5) * 1.3, ny = (r() - 0.5) * 1.3;
      const l = Math.hypot(nx, ny, 1);
      return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
    });
    return textura(pintar(S, (x, y) => normais[Math.floor(y / cel) * nc + Math.floor(x / cel)]), false, 3);
  },
  escovado() {
    const n = fbm(S, 2, 160, 3, 77);
    const rough = pintar(S, (x, y, i) => { const v = 90 + n[i] * 120; return [v, v, v]; });
    return { rugosidade: textura(rough, false, 1), normal: textura(normalDeAltura(n, S, 2.5), false, 1) };
  },
  jateado() {
    const fino = ruido(S, 256, 256, 313), r = rng(77);
    const alt = new Float32Array(S * S);
    for (let i = 0; i < alt.length; i++) alt[i] = fino[i] * 0.6 + r() * 0.4;
    return textura(normalDeAltura(alt, S, 2.2), false, 4);
  },
  arcoiris() {
    const n = fbm(S, 2, 2, 3, 91, 0.45);
    const c = new THREE.Color();
    return textura(pintar(S, (x, y, i) => {
      const h = (((n[i] * 1.3 + 0.2 * Math.sin(Math.PI * 2 * x / S)) % 1) + 1) % 1; // matiz periódico
      c.setHSL(h, 0.42, 0.84, THREE.LinearSRGBColorSpace); // valores crus (sem conversão)
      return [c.r * 255, c.g * 255, c.b * 255];
    }), true, 1);
  },
  pelicula() {
    const n = fbm(S, 2, 2, 4, 55, 0.45);
    return textura(pintar(S, (x, y, i) => { const v = smooth(0.2, 0.8, n[i]) * 255; return [v, v, v]; }), false, 1);
  },
};

// ---------------------------------------------------------------- biblioteca
const fis = (p) => new THREE.MeshPhysicalMaterial(p);
const clarear = (cor, t) => new THREE.Color(cor).lerp(new THREE.Color('#ffffff'), t);
const escurecer = (cor, t) => new THREE.Color(cor).lerp(new THREE.Color('#000000'), t);

export const CATEGORIAS = ['Metais', 'Vidros', 'Plásticos', 'Pedras', 'Orgânicos', 'Papelão', 'Pins de esmalte', 'Adesivos'];

const ouroLateral = () => fis({ color: '#f2c062', metalness: 1, roughness: 0.16 });

export const MATERIAIS = [
  // Metais
  { id: 'cromo', nome: 'Cromo', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #fff 0 10%, #c3c9d2 24%, #3f454e 55%, #e9ecf0 78%, #1b1d22)',
    criar: () => fis({ color: '#ffffff', metalness: 1, roughness: 0.04 }), env: 1.2 },
  { id: 'ouro', nome: 'Ouro', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #fff6d6 0 8%, #f2c25c 26%, #8a5a12 62%, #ffd77a 82%, #4a2f06)',
    criar: () => fis({ color: '#f5c15a', metalness: 1, roughness: 0.12 }) },
  { id: 'ouro_rose', nome: 'Ouro rosé', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #fff0ea 0 8%, #f0b4a0 28%, #8c4f42 62%, #ffc9b8 82%, #4d2a22)',
    criar: () => fis({ color: '#f0b29b', metalness: 1, roughness: 0.14 }) },
  { id: 'prata_escovada', nome: 'Prata escovada', cat: 'Metais', amostra: 'repeating-linear-gradient(0deg, rgba(255,255,255,.18) 0 1px, transparent 1px 3px), radial-gradient(circle at 35% 30%, #f4f5f7, #a7acb4 50%, #5d636b)',
    criar: () => { const t = tex('escovado'); return fis({ color: '#e4e6ea', metalness: 1, roughness: 0.34, roughnessMap: t.rugosidade, normalMap: t.normal, normalScale: new THREE.Vector2(0.3, 0.3), anisotropy: 0.85 }); } },
  { id: 'cobre', nome: 'Cobre', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #ffe2cf 0 8%, #e5875a 28%, #7a3418 62%, #ffad84 82%, #3b170a)',
    criar: () => fis({ color: '#ea9269', metalness: 1, roughness: 0.2 }) },
  { id: 'martelado', nome: 'Metal martelado', cat: 'Metais', amostra: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,.7) 0 6%, transparent 7%), radial-gradient(circle at 65% 60%, rgba(255,255,255,.5) 0 5%, transparent 6%), radial-gradient(circle at 40% 35%, #dfe2e6, #7c838c 55%, #2b2f35)',
    criar: () => fis({ color: '#d8dbe0', metalness: 1, roughness: 0.2, normalMap: tex('martelado'), normalScale: new THREE.Vector2(0.9, 0.9) }) },
  { id: 'metal_grafite', nome: 'Metal grafite', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #b9bcc2 0 8%, #55585f 32%, #26272b 70%, #6d7078 88%, #141417)',
    criar: () => fis({ color: '#5a5d63', metalness: 1, roughness: 0.42, normalMap: tex('jateado'), normalScale: new THREE.Vector2(0.18, 0.18) }), env: 1.1 },
  { id: 'aluminio_jateado', nome: 'Alumínio jateado', cat: 'Metais', amostra: 'radial-gradient(circle at 30% 25%, #ffffff 0 6%, #d5d8dc 30%, #8c9096 70%, #c7cace)',
    criar: () => fis({ color: '#dfe1e4', metalness: 1, roughness: 0.38, normalMap: tex('jateado'), normalScale: new THREE.Vector2(0.3, 0.3) }) },
  { id: 'metal_colorido', nome: 'Metal colorido', cat: 'Metais', usaCor: true, amostra: (c) => `radial-gradient(circle at 35% 28%, #fff 0 7%, ${c} 30%, #111 70%, ${c} 88%)`,
    criar: (c) => fis({ color: c, metalness: 1, roughness: 0.24 }) },
  { id: 'cromo_negro', nome: 'Cromo negro', cat: 'Metais', amostra: 'radial-gradient(circle at 35% 28%, #e6e8ec 0 7%, #3a3c41 26%, #0d0e10 60%, #8a8d94 80%, #050506)',
    criar: () => fis({ color: '#3b3d42', metalness: 1, roughness: 0.07 }), env: 1.3 },
  { id: 'automotiva', nome: 'Pintura automotiva', cat: 'Metais', usaCor: true, amostra: (c) => `radial-gradient(circle at 35% 28%, #fff 0 7%, ${c} 30%, #111 85%)`,
    criar: (c) => fis({ color: c, metalness: 0.55, roughness: 0.4, normalMap: tex('flocos'), normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 1, clearcoatRoughness: 0.02 }) },
  { id: 'holografico', nome: 'Holográfico', cat: 'Metais', amostra: 'conic-gradient(from 30deg, #ff9de2, #9be7ff, #b8ffb0, #fff59b, #ffb38a, #d6a2ff, #ff9de2)',
    criar: () => fis({ color: '#ffffff', map: tex('arcoiris'), metalness: 1, roughness: 0.12, iridescence: 1, iridescenceIOR: 2.2, iridescenceThicknessRange: [260, 780], iridescenceThicknessMap: tex('pelicula') }), env: 1.2 },
  { id: 'titanio', nome: 'Titânio anodizado', cat: 'Metais', amostra: 'linear-gradient(135deg, #6c7dff, #b26bff 40%, #4bd1c6 75%, #2d3550)',
    criar: () => fis({ color: '#9aa0b4', metalness: 1, roughness: 0.24, iridescence: 0.9, iridescenceIOR: 2.2, iridescenceThicknessRange: [260, 480] }) },

  // Vidros
  { id: 'vidro_espesso', nome: 'Vidro espesso', cat: 'Vidros', duplo: true, amostra: 'radial-gradient(circle at 35% 30%, #fff 0 9%, rgba(255,255,255,.15) 26%, rgba(255,190,120,.45) 62%, rgba(255,255,255,.9) 84%, rgba(20,20,20,.6))',
    criar: () => fis({ color: '#ffffff', roughness: 0, transmission: 1, ior: 1.52, thickness: 1.1, dispersion: 0.35, attenuationColor: new THREE.Color('#eef6f2'), attenuationDistance: 2.6, specularIntensity: 1 }), env: 1.8, borda: 0.6 },
  { id: 'vidro_champanhe', nome: 'Vidro champanhe', cat: 'Vidros', duplo: true, amostra: 'radial-gradient(circle at 35% 30%, #fff8ec 0 8%, rgba(230,190,140,.5) 30%, rgba(120,80,40,.75) 62%, #f6dcb4 82%, #2a1d10)',
    criar: () => fis({ color: '#ffffff', roughness: 0.015, transmission: 1, ior: 1.6, thickness: 1.1, dispersion: 0.18, attenuationColor: new THREE.Color('#ecc9a0'), attenuationDistance: 2.8, specularColor: new THREE.Color('#ffc98a'), specularIntensity: 1 }), env: 2.4, borda: 0.45 },
  { id: 'vidro_fume', nome: 'Vidro fumê', cat: 'Vidros', duplo: true, amostra: 'radial-gradient(circle at 35% 30%, #fff 0 8%, rgba(120,125,135,.6) 32%, rgba(30,32,36,.85) 70%, #d9dce2 86%, #0b0c0e)',
    criar: () => fis({ color: '#ffffff', roughness: 0.02, transmission: 1, ior: 1.52, thickness: 1.1, dispersion: 0.12, attenuationColor: new THREE.Color('#4a5058'), attenuationDistance: 0.75, specularIntensity: 1 }), env: 1.8, borda: 0.6 },
  { id: 'vidro_prisma', nome: 'Vidro prisma', cat: 'Vidros', duplo: true, amostra: 'radial-gradient(circle at 35% 30%, #fff 0 8%, rgba(120,140,255,.35) 28%, rgba(10,10,40,.9) 60%, #ff6bd5 72%, #6bffb0 78%, #fff 86%, #0a0a20)',
    criar: () => fis({ color: '#ffffff', roughness: 0, transmission: 1, ior: 1.9, thickness: 0.6, dispersion: 6, specularIntensity: 1 }), env: 1.6, borda: 0.25 },
  { id: 'cristal', nome: 'Cristal', cat: 'Vidros', usaCor: true, duplo: true, amostra: 'radial-gradient(circle at 35% 30%, #fff 0 10%, rgba(220,235,255,.55) 30%, rgba(120,150,190,.35) 70%, rgba(255,255,255,.8))',
    criar: (c) => fis({ color: '#ffffff', metalness: 0, roughness: 0, transmission: 1, ior: 2.0, thickness: 2.4, attenuationColor: clarear(c, 0.7), attenuationDistance: 3.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0 }), env: 2.6 },
  { id: 'vidro_fosco', nome: 'Vidro fosco', cat: 'Vidros', usaCor: true, amostra: 'radial-gradient(circle at 40% 35%, rgba(255,255,255,.85), rgba(200,210,225,.6) 55%, rgba(140,150,170,.6))',
    criar: (c) => fis({ color: '#ffffff', roughness: 0.42, transmission: 1, ior: 1.45, thickness: 1, attenuationColor: clarear(c, 0.6), attenuationDistance: 3 }) },
  { id: 'vidro_iridescente', nome: 'Glass iridescente', cat: 'Vidros', amostra: 'conic-gradient(from 120deg, rgba(160,220,255,.8), rgba(255,170,230,.8), rgba(190,255,200,.8), rgba(160,220,255,.8))',
    criar: () => fis({ color: '#ffffff', roughness: 0.04, transmission: 1, thickness: 0.8, ior: 1.5, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700], iridescenceThicknessMap: tex('pelicula') }), env: 1.2 },
  { id: 'bolha', nome: 'Bolha de sabão', cat: 'Vidros', amostra: 'radial-gradient(circle at 35% 30%, #fff 0 6%, rgba(255,255,255,.1) 30%, rgba(150,220,255,.35) 60%, rgba(255,150,220,.5) 80%, rgba(255,255,180,.7))',
    criar: () => fis({ color: '#ffffff', roughness: 0, transmission: 1, thickness: 0.04, ior: 1.04, iridescence: 1, iridescenceIOR: 1.33, iridescenceThicknessRange: [150, 1100], iridescenceThicknessMap: tex('pelicula'), specularIntensity: 1 }), env: 1.3 },
  { id: 'vidro_colorido', nome: 'Vidro colorido', cat: 'Vidros', usaCor: true, duplo: true, amostra: (c) => `radial-gradient(circle at 35% 30%, #fff 0 8%, ${c}aa 40%, ${c})`,
    criar: (c) => fis({ color: '#ffffff', roughness: 0.02, transmission: 1, thickness: 1.5, ior: 1.52, attenuationColor: new THREE.Color(c), attenuationDistance: 0.6 }) },

  // Plásticos
  { id: 'candy', nome: 'Candy brilhante', cat: 'Plásticos', usaCor: true, amostra: (c) => `radial-gradient(circle at 35% 28%, #fff 0 9%, ${c} 32%, ${c} 60%, #00000066)`,
    criar: (c) => fis({ color: c, metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 0.8, sheen: 0.25, sheenColor: clarear(c, 0.5), sheenRoughness: 0.5 }) },
  { id: 'plastico_fosco', nome: 'Plástico fosco', cat: 'Plásticos', usaCor: true, amostra: (c) => `radial-gradient(circle at 40% 35%, ${c}, ${c} 50%, #00000080)`,
    criar: (c) => fis({ color: c, roughness: 0.72 }) },
  { id: 'borracha', nome: 'Borracha', cat: 'Plásticos', usaCor: true, amostra: (c) => `radial-gradient(circle at 45% 40%, ${c}, #000000aa)`,
    criar: (c) => fis({ color: escurecer(c, 0.15), roughness: 0.92, sheen: 0.6, sheenRoughness: 0.8, sheenColor: clarear(c, 0.3) }) },
  { id: 'acrilico', nome: 'Acrílico translúcido', cat: 'Plásticos', usaCor: true, amostra: (c) => `radial-gradient(circle at 35% 30%, #fff 0 8%, ${c}88 40%, ${c}cc)`,
    criar: (c) => fis({ color: clarear(c, 0.6), roughness: 0.14, transmission: 0.88, thickness: 1.4, ior: 1.49, attenuationColor: new THREE.Color(c), attenuationDistance: 0.9, clearcoat: 1, clearcoatRoughness: 0.05 }) },
  { id: 'neon', nome: 'Neon', cat: 'Plásticos', usaCor: true, amostra: (c) => `radial-gradient(circle, #fff 0 15%, ${c} 45%, ${c}33 80%)`,
    criar: (c) => fis({ color: c, emissive: new THREE.Color(c), emissiveIntensity: 1.6, roughness: 0.35 }) },

  // Pedras
  { id: 'marmore', nome: 'Mármore', cat: 'Pedras', amostra: 'linear-gradient(115deg, transparent 40%, #7c8290 42%, transparent 45%), linear-gradient(60deg, transparent 62%, #a19b92 63%, transparent 65%), radial-gradient(circle at 35% 30%, #fff, #e3e0da 60%, #b9b5ae)',
    criar: () => fis({ color: '#ffffff', map: tex('marmore'), roughness: 0.14, clearcoat: 0.5, clearcoatRoughness: 0.08 }) },
  { id: 'obsidiana', nome: 'Obsidiana', cat: 'Pedras', amostra: 'radial-gradient(circle at 35% 28%, #8a8aa0 0 6%, #1b1a24 30%, #050508 80%)',
    criar: () => fis({ color: '#0e0d13', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.25, iridescenceIOR: 1.5, iridescenceThicknessRange: [300, 500], normalMap: tex('martelado'), normalScale: new THREE.Vector2(0.12, 0.12) }) },
  { id: 'concreto', nome: 'Concreto', cat: 'Pedras', amostra: 'radial-gradient(circle at 30% 40%, #00000030 0 2px, transparent 3px), radial-gradient(circle at 65% 65%, #00000030 0 2px, transparent 3px), radial-gradient(circle at 40% 35%, #b5b2ad, #7e7b77 60%, #4e4c49)',
    criar: () => { const t = tex('concreto'); return fis({ color: '#ffffff', map: t.mapa, normalMap: t.relevo, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95 }); } },

  // Orgânicos
  { id: 'carbono', nome: 'Fibra de carbono', cat: 'Orgânicos', amostra: 'repeating-linear-gradient(45deg, #2a2a2e 0 4px, #141416 4px 8px), #1a1a1d',
    criar: () => { const t = tex('carbono'); return fis({ color: '#ffffff', map: t.mapa, normalMap: t.normal, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.36, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 }); } },
  { id: 'madeira', nome: 'Madeira', cat: 'Orgânicos', amostra: 'repeating-linear-gradient(170deg, #c99560 0 5px, #9a6438 5px 7px, #d4a26c 7px 12px)',
    criar: () => { const t = tex('madeira'); return fis({ color: '#ffffff', map: t.mapa, normalMap: t.relevo, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.3 }); } },
  { id: 'veludo', nome: 'Veludo', cat: 'Orgânicos', usaCor: true, amostra: (c) => `radial-gradient(circle at 50% 50%, #00000055, ${c} 60%, #ffffff66)`,
    criar: (c) => fis({ color: escurecer(c, 0.45), roughness: 1, sheen: 1, sheenColor: clarear(c, 0.15), sheenRoughness: 0.35 }) },

  // Papelão
  { id: 'kraft', nome: 'Papelão kraft', cat: 'Papelão', amostra: 'radial-gradient(circle at 30% 30%, #e0bb8a 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #7d5a37 0 2px, transparent 3px), radial-gradient(circle at 40% 35%, #c69a68, #9d7346 70%)',
    criar: () => { const t = tex('kraft'); return fis({ color: '#ffffff', map: t.mapa, bumpMap: t.altura, bumpScale: 2, roughness: 0.93 }); } },

  // Pins de esmalte (grupo 0 = faces, grupo 1 = laterais)
  { id: 'pin_ouro', nome: 'Pin esmalte · ouro', cat: 'Pins de esmalte', usaCor: true, amostra: (c) => `radial-gradient(circle, ${c} 0 52%, #f7d27a 56%, #a3741c 72%, #ffe29a 86%, #6b4a10)`,
    criar: (c) => [fis({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }), ouroLateral()] },
  { id: 'pin_prata', nome: 'Pin esmalte · prata', cat: 'Pins de esmalte', usaCor: true, amostra: (c) => `radial-gradient(circle, ${c} 0 52%, #f1f3f6 56%, #7d838c 72%, #ffffff 86%, #4a4f57)`,
    criar: (c) => [fis({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }), fis({ color: '#e7e9ee', metalness: 1, roughness: 0.12 })] },
  { id: 'pin_niquel', nome: 'Pin esmalte · níquel negro', cat: 'Pins de esmalte', usaCor: true, amostra: (c) => `radial-gradient(circle, ${c} 0 52%, #7b7d84 56%, #26272b 72%, #9a9ca3 86%, #111)`,
    criar: (c) => [fis({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }), fis({ color: '#45474d', metalness: 1, roughness: 0.18 })] },

  // Adesivos
  { id: 'adesivo_vinil', nome: 'Adesivo vinil', cat: 'Adesivos', usaCor: true, amostra: (c) => `radial-gradient(circle, #f7f7f4 0 60%, ${c} 64%, ${c})`,
    criar: (c) => [fis({ color: '#f6f6f3', roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 }), fis({ color: c, roughness: 0.5 })] },
  { id: 'adesivo_holo', nome: 'Adesivo holográfico', cat: 'Adesivos', amostra: 'radial-gradient(circle, transparent 0 60%, #f4f4f2 63%), conic-gradient(from 0deg, #ffa6e6, #a6f0ff, #c7ffb3, #fff3a6, #ffb3a6, #d3a6ff, #ffa6e6)',
    criar: () => [fis({ color: '#ffffff', map: tex('arcoiris'), metalness: 1, roughness: 0.2, iridescence: 1, iridescenceIOR: 2.2, iridescenceThicknessRange: [260, 780], iridescenceThicknessMap: tex('pelicula'), normalMap: tex('flocos'), normalScale: new THREE.Vector2(0.15, 0.15) }),
      fis({ color: '#f4f4f2', roughness: 0.6 })], env: 1.2 },
];

export function definicao(id) { return MATERIAIS.find(m => m.id === id) || MATERIAIS.find(m => m.id === 'candy'); }

export function amostraCSS(def, cor) { return typeof def.amostra === 'function' ? def.amostra(cor) : def.amostra; }

// Cria o material (ou array de 2) aplicando cor base e ajustes da aba Textura.
export function criarMaterial(estadoMat, intensidadeAmbiente = 1) {
  const def = definicao(estadoMat.id);
  const resultado = def.criar(estadoMat.color);
  const lista = Array.isArray(resultado) ? resultado : [resultado];
  lista.forEach((m, i) => { prepararMaterial(m, def.env ?? 1, i === 0, def.duplo); m.userData.bordaPadrao = def.borda ?? 0.25; });
  ajustarMaterial(lista, estadoMat, intensidadeAmbiente);
  return Array.isArray(resultado) ? lista : lista[0];
}

function prepararMaterial(m, env = 1, principal = true, duplo = false) {
  m.userData.env = env;
  m.userData.normalBase = m.normalMap ? m.normalScale.x : 0;
  m.userData.bumpBase = m.bumpMap ? m.bumpScale : 0;
  m.userData.padrao = { roughness: m.roughness, metalness: m.metalness, clearcoat: m.clearcoat, ior: m.ior, dispersion: m.dispersion ?? 0, thickness: m.thickness };
  m.userData.principal = principal;
  m.userData.orig = { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, ccNormal: m.clearcoatNormalMap, color: m.color.clone() };
  // vidros grossos: as faces de trás também refratam (bordas internas visíveis)
  m.side = duplo && m.transmission > 0 ? THREE.DoubleSide : THREE.FrontSide;
  ligarShader(m);
  return m;
}

// ---------------------------------------------------------------- estilos gráficos (no shader de todos os materiais)
// Uniforms compartilhados: cada Estudio grava os seus valores logo antes de renderizar.
export const ESTILOS = { nenhum: 'Nenhum', pontilhado: 'Pontilhado 1-bit', reticula: 'Retícula', linhas: 'Linhas', chapado: 'Chapado', arcoiris: 'Arco-íris' };
const CODIGO_ESTILO = { nenhum: 0, pontilhado: 1, reticula: 2, linhas: 3, arcoiris: 4, chapado: 5 };
export const U_ESTILO = {
  uEstilo: { value: 0 }, uCorClara: { value: new THREE.Color('#e4f55a') }, uCorEscura: { value: new THREE.Color('#1c1d18') },
  uTam: { value: 4 }, uContraste: { value: 1 }, uBrilho: { value: 1 }, uOffset: { value: new THREE.Vector2() },
  uChaoY: { value: -100 }, uReflexo: { value: 0 }, uCorFundo: { value: new THREE.Vector3(1, 1, 1) },
};
export const codigoEstilo = (id) => CODIGO_ESTILO[id] ?? 0;
const estiloPinta = (id) => ['pontilhado', 'linhas', 'chapado'].includes(id);

const GLSL_TOPO = `
uniform float uBorda; uniform int uEstilo; uniform vec3 uCorClara; uniform vec3 uCorEscura;
uniform float uTam; uniform float uContraste; uniform float uBrilho; uniform vec2 uOffset;
uniform float uChaoY; uniform float uReflexo; uniform vec3 uCorFundo;
varying vec3 vPosMundo;
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer8(vec2 a) { return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a); }
vec3 hsv2rgbE(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
`;
const GLSL_ESTILO = `
{
  float frente = 1.0;
  #ifdef FLIP_SIDED
    frente = 0.0;
  #endif
  #ifdef DOUBLE_SIDED
    frente = gl_FrontFacing ? 1.0 : 0.0;
  #endif
  float fr = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  outgoingLight += frente * uBorda * (pow(fr, 4.0) * 0.5 + pow(fr, 12.0) * 1.6) * vec3(1.0);

  if (uEstilo > 0) {
    float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
    l = pow(clamp(l * uBrilho, 0.0, 1.0), 0.4545); // curva perceptual (como sRGB)
    l = clamp((l - 0.5) * uContraste + 0.5, 0.0, 1.0);
    vec2 fc = (gl_FragCoord.xy + uOffset) / uTam;
    if (uEstilo == 1) {
      outgoingLight = l > bayer8(floor(fc)) * 0.96 + 0.02 ? uCorClara : uCorEscura;
    } else if (uEstilo == 2) {
      vec2 r = mat2(0.7071, -0.7071, 0.7071, 0.7071) * fc;
      float d = length(fract(r) - 0.5);
      float raio = sqrt(1.0 - l) * 0.56;
      float aa = max(fwidth(d), 0.02);
      outgoingLight = mix(uCorEscura, outgoingLight, smoothstep(raio - aa, raio + aa, d));
    } else if (uEstilo == 3) {
      float y = fract((fc.x + fc.y) * 0.7071);
      float meia = (1.0 - l) * 0.5;
      float dd = abs(y - 0.5);
      float aa = max(fwidth(y), 0.02);
      outgoingLight = mix(uCorEscura, uCorClara, smoothstep(meia - aa, meia + aa, dd));
    } else if (uEstilo == 4) {
      vec3 n = normalize(normal);
      // matiz pela direção da face na tela: de frente = verde; laterais giram por azul, roxo e vermelho
      float h = fract(atan(n.y, n.x) / 6.2832 + 0.40 + vPosMundo.x * 0.05);
      vec3 rb = hsv2rgbE(vec3(h, 1.0, 1.0));
      rb = mix(rb, vec3(0.12, 1.0, 0.1), smoothstep(0.5, 0.92, n.z));
      float lin = pow(l, 2.2);
      outgoingLight = rb * rb * (0.05 + 0.9 * lin) + vec3(pow(lin, 9.0)) * 0.3;
    } else {
      float q = l < 0.33 ? 0.0 : (l < 0.7 ? 0.55 : 1.0);
      outgoingLight = mix(uCorEscura, uCorClara, q);
    }
  }
}
#include <opaque_fragment>`;
const GLSL_REFLEXO = `
{
  float prof = uChaoY - vPosMundo.y;
  if (prof > 0.0) gl_FragColor.rgb = mix(uCorFundo, gl_FragColor.rgb, uReflexo * exp(-prof * 1.8));
}
#include <dithering_fragment>`;

// Liga brilho de borda (vidros), estilos gráficos e o esmaecimento do reflexo no chão.
function ligarShader(m) {
  const u = (m.userData.uBorda = { value: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBorda = u;
    Object.assign(sh.uniforms, U_ESTILO);
    sh.vertexShader = 'varying vec3 vPosMundo;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = GLSL_TOPO + sh.fragmentShader
      .replace('#include <opaque_fragment>', GLSL_ESTILO)
      .replace('#include <dithering_fragment>', GLSL_REFLEXO);
  };
  m.customProgramCacheKey = () => 'chanfro-estilo';
}

// Acabamento do logo no modo relevo (a chapa usa o material escolhido).
export const ACABAMENTOS = { mesmo: 'Igual à chapa', polido: 'Polido', fosco: 'Fosco', cromo: 'Cromo', ouro: 'Ouro', preto: 'Preto brilhante', cor: 'Cor' };
function acabamentoLogo(f, cor, chapa) {
  const base = chapa.userData.orig?.color || new THREE.Color('#ffffff');
  const m = f === 'polido' ? fis({ color: base.clone().lerp(new THREE.Color('#ffffff'), 0.15), metalness: chapa.metalness, roughness: chapa.metalness > 0.5 ? 0.14 : 0.05, clearcoat: chapa.metalness > 0.5 ? 0 : 1, clearcoatRoughness: 0.02 })
    : f === 'fosco' ? fis({ color: base.clone(), metalness: chapa.metalness, roughness: 0.62 })
    : f === 'cromo' ? fis({ color: '#ffffff', metalness: 1, roughness: 0.04 })
    : f === 'ouro' ? fis({ color: '#f5c15a', metalness: 1, roughness: 0.1 })
    : f === 'preto' ? fis({ color: '#0b0b0d', metalness: 0.3, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 })
    : fis({ color: cor || '#ff3d8b', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 });
  prepararMaterial(m, f === 'cromo' ? 1.2 : 1, false);
  m.userData.semSup = true;
  return m;
}

// Material para a cena: no modo relevo devolve [chapa, logo] (grupos 0 e 1 da geometria).
export function criarMaterialCena(estadoMat, intensidadeAmbiente = 1, modo = 'extrusao') {
  const r = criarMaterial(estadoMat, intensidadeAmbiente);
  if (modo !== 'relevo') return r;
  let chapa, logo = null;
  if (Array.isArray(r)) { chapa = r[1]; logo = r[0]; } else chapa = r;
  chapa.userData.principal = true; chapa.side = THREE.FrontSide;
  if (logo) { logo.userData.principal = false; logo.side = THREE.FrontSide; }
  const f = estadoMat.logoFinish || 'mesmo';
  if (f !== 'mesmo') { logo?.dispose(); logo = acabamentoLogo(f, estadoMat.logoColor, chapa); }
  const lista = [chapa, logo || chapa];
  ajustarMaterial(lista, estadoMat, intensidadeAmbiente);
  return lista;
}

// Aplica sem recriar: escala, relevo, overrides e intensidade do ambiente.
export function ajustarMaterial(material, estadoMat, intensidadeAmbiente = 1, sup = null) {
  const lista = Array.isArray(material) ? material : [material];
  for (const m of lista) {
    // camada de textura: troca/restaura mapas antes dos ajustes normais
    const o = m.userData.orig || {};
    const usar = !!sup && estadoMat.surf && estadoMat.surf !== 'nenhuma' && !m.userData.semSup;
    const novoMap = usar && sup.cor && estadoMat.surfColor > 0 ? sup.cor : o.map;
    const novoNormal = usar && sup.normal ? sup.normal : o.normalMap;
    const novoRough = usar && sup.rough && estadoMat.surfRough > 0 ? sup.rough : o.roughnessMap;
    const novoCC = usar && sup.normal ? sup.normal : o.ccNormal;
    if (m.map !== novoMap || m.normalMap !== novoNormal || m.roughnessMap !== novoRough || m.clearcoatNormalMap !== novoCC) {
      m.map = novoMap ?? null; m.normalMap = novoNormal ?? null; m.roughnessMap = novoRough ?? null; m.clearcoatNormalMap = novoCC ?? null;
    }
    for (const k of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'iridescenceThicknessMap', 'clearcoatNormalMap']) {
      const t = m[k];
      if (t && t.userData.base !== undefined) t.repeat.set(t.userData.base * estadoMat.texScale, t.userData.base * estadoMat.texScale);
    }
    if (m.normalMap) m.normalScale.set(m.userData.normalBase * estadoMat.relief, m.userData.normalBase * estadoMat.relief);
    if (m.bumpMap) m.bumpScale = m.userData.bumpBase * estadoMat.relief;
    const p = m.userData.padrao;
    if (m.userData.principal) {
      m.roughness = estadoMat.roughness ?? p.roughness;
      m.metalness = estadoMat.metalness ?? p.metalness;
      m.clearcoat = estadoMat.clearcoat ?? p.clearcoat;
      if (m.transmission > 0) {
        m.ior = estadoMat.ior ?? p.ior;
        m.dispersion = estadoMat.dispersion ?? p.dispersion;
        m.thickness = p.thickness * (estadoMat.thickness ?? 1);
      }
      if (m.userData.uBorda) m.userData.uBorda.value = m.transmission > 0 ? (estadoMat.rim ?? m.userData.bordaPadrao ?? 0.25) : 0;
    }
    if (o.color) m.color.copy(o.color);
    if (usar) {
      const rep = 2 * (estadoMat.surfScale || 1) * (sup.base || 1);
      for (const t of [sup.normal, sup.rough, sup.cor]) if (t) t.repeat.set(rep, rep);
      const f = estadoMat.surfRelief * (sup.forca || 1);
      if (sup.normal && m.normalMap === sup.normal) m.normalScale.set(f, f);
      if (m.roughnessMap === sup.rough) m.roughness = m.roughness + (1 - m.roughness) * estadoMat.surfRough * 0.85;
      // o verniz acompanha o relevo e some em superfícies ásperas (tecido, concreto)
      if (m.clearcoatNormalMap === sup.normal) m.clearcoatNormalScale.set(f * 0.6, f * 0.6);
      m.clearcoat = m.clearcoat * (1 - 0.85 * estadoMat.surfRough);
      if (m.map === sup.cor) m.color.lerp(new THREE.Color('#ffffff'), estadoMat.surfColor);
    }
    m.envMapIntensity = m.userData.env * intensidadeAmbiente;
    // estilos que pintam com duas cores saem sem tone mapping, para as cores baterem com o escolhido
    m.toneMapped = !estiloPinta(estadoMat.style);
    m.needsUpdate = true;
  }
}

export function valoresPadrao(estadoMat) {
  const def = definicao(estadoMat.id);
  const r = def.criar(estadoMat.color);
  const m = Array.isArray(r) ? r[0] : r;
  const v = { roughness: m.roughness, metalness: m.metalness, clearcoat: m.clearcoat, ior: m.ior, dispersion: m.dispersion ?? 0, thickness: 1, rim: def.borda ?? 0.25, vidro: m.transmission > 0 };
  (Array.isArray(r) ? r : [r]).forEach(x => x.dispose());
  return v;
}

export function descartarMaterial(material) {
  (Array.isArray(material) ? material : [material]).forEach(m => m && m.dispose());
}

// ---------------------------------------------------------------- camada de textura (fotográfica ou procedural)
// Fotos: Poly Haven (CC0), 1k, em assets/texturas/<pasta>/{cor,normal,rough}.jpg
export const SUPERFICIES = [
  { id: 'nenhuma', nome: 'Nenhuma', cat: 'Nenhuma' },
  { id: 'metal_plate', nome: 'Chapa de metal', cat: 'Metais' },
  { id: 'corrugated_iron', nome: 'Metal ondulado', cat: 'Metais' },
  { id: 'rusty_metal_02', nome: 'Ferrugem', cat: 'Metais' },
  { id: 'p_martelado', nome: 'Martelado', cat: 'Metais', proc: 'martelado' },
  { id: 'p_escovado', nome: 'Escovado', cat: 'Metais', proc: 'escovado' },
  { id: 'p_flocos', nome: 'Glitter', cat: 'Metais', proc: 'flocos' },
  { id: 'peeling_painted_wall', nome: 'Tinta descascando', cat: 'Superfícies' },
  { id: 'brushed_concrete', nome: 'Concreto', cat: 'Superfícies' },
  { id: 'terrazzo_tiles', nome: 'Granilite', cat: 'Superfícies' },
  { id: 'marble_01', nome: 'Mármore', cat: 'Superfícies' },
  { id: 'fine_grained_wood', nome: 'Madeira', cat: 'Superfícies' },
  { id: 'p_carbono', nome: 'Fibra de carbono', cat: 'Superfícies', proc: 'carbono' },
  { id: 'leather_white', nome: 'Couro', cat: 'Tecidos' },
  { id: 'denim_fabric', nome: 'Jeans', cat: 'Tecidos' },
  { id: 'velour_velvet', nome: 'Veludo', cat: 'Tecidos' },
  { id: 'knitted_fleece', nome: 'Tricô', cat: 'Tecidos' },
];
export function amostraSuperficie(def) {
  if (def.id === 'nenhuma') return 'repeating-linear-gradient(45deg, #2a2a30 0 6px, #232328 6px 12px)';
  if (def.proc === 'martelado') return 'radial-gradient(circle at 30% 30%, #f4f6fa, #9aa0aa 60%, #5d626b)';
  if (def.proc === 'escovado') return 'repeating-linear-gradient(90deg, #c9ccd2 0 1px, #e6e8ec 1px 3px)';
  if (def.proc === 'flocos') return 'radial-gradient(circle at 20% 30%, #fff 0 1px, transparent 2px) 0 0/6px 6px, linear-gradient(135deg, #c9a7ff, #7ad7ff)';
  if (def.proc === 'carbono') return 'repeating-linear-gradient(45deg, #1c1c20 0 3px, #33343a 3px 6px)';
  return `url(assets/texturas/${def.id}/mini.jpg) center/cover`;
}
const loaderTex = new THREE.TextureLoader();
const cacheSup = new Map();
function carregarImg(url, cor) {
  return loaderTex.loadAsync(url).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  });
}
// Mede o quanto o mapa de normal se afasta do plano e devolve um multiplicador
// para que "Relevo 1" tenha força parecida em todas as fotos.
function forcaDoRelevo(img) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 128, 128);
    const d = x.getImageData(0, 0, 128, 128).data; const S = [0, 0], S2 = [0, 0]; let n = 0;
    for (let i = 0; i < d.length; i += 4) { for (let k = 0; k < 2; k++) { S[k] += d[i + k]; S2[k] += d[i + k] ** 2; } n++; }
    const sd = Math.max(...[0, 1].map((k) => Math.sqrt(Math.max(0, S2[k] / n - (S[k] / n) ** 2))));
    return Math.min(3, Math.max(0.7, 9 / Math.max(sd, 1)));
  } catch { return 1; }
}
export function carregarSuperficie(id) {
  if (cacheSup.has(id)) return cacheSup.get(id);
  const def = SUPERFICIES.find((d) => d.id === id);
  let p;
  if (!def || id === 'nenhuma') p = Promise.resolve(null);
  else if (def.proc) {
    // procedural: clona as texturas para ter repetição própria
    const t = tex(def.proc), cl = (x) => { if (!x) return null; const c = x.clone(); c.needsUpdate = true; return c; };
    const set = def.proc === 'carbono' ? { normal: cl(t.normal), cor: cl(t.mapa) }
      : def.proc === 'escovado' ? { normal: cl(t.normal), rough: cl(t.rugosidade) }
      : { normal: cl(t) };
    set.base = 0.5;
    p = Promise.resolve(set);
  } else {
    const base = `assets/texturas/${id}/`;
    p = Promise.all([carregarImg(base + 'normal.jpg', false), carregarImg(base + 'rough.jpg', false), carregarImg(base + 'cor.jpg', true)])
      .then(([normal, rough, cor]) => ({ normal, rough, cor, base: 1, forca: forcaDoRelevo(normal.image) }));
  }
  p = p.catch((e) => { cacheSup.delete(id); throw e; });
  cacheSup.set(id, p);
  return p;
}
