// Formas prontas geradas em código como SVG (viewBox -100..100) e fontes para texto.

const f = (n) => (Math.round(n * 100) / 100).toString();

function caminhoPolar(raioFn, passos = 360) {
  let d = '';
  for (let i = 0; i < passos; i++) {
    const a = (i / passos) * Math.PI * 2 - Math.PI / 2;
    const r = raioFn(a);
    d += (i ? 'L' : 'M') + f(Math.cos(a) * r) + ' ' + f(Math.sin(a) * r);
  }
  return d + 'Z';
}

function caminhoPontos(pts) {
  return pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('') + 'Z';
}

function circulo(r, cx = 0, cy = 0, horario = true) {
  // dois arcos; o sentido define furo em fill-rule nonzero
  const s = horario ? 1 : 0;
  return `M${f(cx - r)} ${f(cy)}A${r} ${r} 0 1 ${s} ${f(cx + r)} ${f(cy)}A${r} ${r} 0 1 ${s} ${f(cx - r)} ${f(cy)}Z`;
}

const FORMAS = {
  flor: {
    nome: 'Flor',
    d: () => caminhoPolar(a => {
      // 6 pétalas arredondadas (blob)
      const p = Math.cos(6 * a);
      return 70 + 20 * Math.sign(p) * Math.pow(Math.abs(p), 0.7);
    }, 480),
  },
  estrela: {
    nome: 'Estrela',
    d: () => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 40 : 92;
        pts.push([Math.cos(a) * r, Math.sin(a) * r + 6]);
      }
      return caminhoPontos(pts);
    },
  },
  coracao: {
    nome: 'Coração',
    d: () => {
      const pts = [];
      for (let i = 0; i < 360; i++) {
        const t = (i / 360) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        pts.push([x * 5.4, -y * 5.4 - 8]);
      }
      return caminhoPontos(pts);
    },
  },
  circulo: { nome: 'Círculo', d: () => circulo(85) },
  gota: {
    nome: 'Gota',
    d: () => {
      const pts = [];
      for (let i = 0; i < 360; i++) {
        const t = (i / 360) * Math.PI * 2;
        const x = Math.sin(t) * Math.pow(Math.sin(t / 2), 1.2);
        const y = Math.cos(t);
        pts.push([x * 72, -y * 92]);
      }
      return caminhoPontos(pts);
    },
  },
  raio: {
    nome: 'Raio',
    d: () => caminhoPontos([[22, -95], [-52, 12], [-6, 12], [-26, 95], [54, -16], [8, -16], [34, -95]]),
  },
  anel: {
    nome: 'Anel',
    d: () => circulo(88, 0, 0, true) + circulo(48, 0, 0, false),
  },
  trevo: {
    nome: 'Trevo',
    d: () => caminhoPolar(a => 48 + 44 * Math.abs(Math.cos(2 * a + Math.PI / 4)) ** 0.6, 480),
  },
};

export const LISTA_FORMAS = Object.entries(FORMAS).map(([id, v]) => ({ id, nome: v.nome }));

export function nomeForma(id) { return FORMAS[id]?.nome || 'Forma'; }

export function caminhoForma(id) { return (FORMAS[id] || FORMAS.flor).d(); }

export function svgForma(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><path fill="#000" d="${caminhoForma(id)}"/></svg>`;
}

// Ícone para a interface (mesmo caminho da geometria)
export function iconeForma(id) {
  return `<svg viewBox="-100 -100 200 200"><path fill="currentColor" fill-rule="nonzero" d="${caminhoForma(id)}"/></svg>`;
}

const FS = 'https://cdn.jsdelivr.net/npm/@fontsource/';
export const FONTES = [
  { id: 'archivo', nome: 'Archivo Black', css: '"Archivo Black"', url: FS + 'archivo-black@5.0.0/files/archivo-black-latin-400-normal.woff' },
  { id: 'inter', nome: 'Inter Black', css: '"Inter"', peso: 900, url: FS + 'inter@5.0.0/files/inter-latin-900-normal.woff' },
  { id: 'playfair', nome: 'Playfair Display Black', css: '"Playfair Display"', peso: 900, url: FS + 'playfair-display@5.0.0/files/playfair-display-latin-900-normal.woff' },
  { id: 'pacifico', nome: 'Pacifico', css: '"Pacifico"', url: FS + 'pacifico@5.0.0/files/pacifico-latin-400-normal.woff' },
  { id: 'bungee', nome: 'Bungee', css: '"Bungee"', url: FS + 'bungee@5.0.0/files/bungee-latin-400-normal.woff' },
  { id: 'fredoka', nome: 'Fredoka Bold', css: '"Fredoka"', peso: 700, url: FS + 'fredoka@5.0.0/files/fredoka-latin-700-normal.woff' },
];
