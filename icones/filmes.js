// Ícones em movimento. Cada filme é uma função do tempo: o mesmo t dá sempre o mesmo quadro (prévia, MP4, GIF e PNG iguais).
import { caixaDe, noCanvas, tracar, base, tintar, P2, degrade } from './desenho.js?v=10';
import { linhas, amostrar, caixaD, PADRAO } from './motor.js?v=14';
import { clamp01, mix, suave } from '../comum/estudio.js';

const TAU = Math.PI * 2, pot = (t, n) => 1 - (1 - t) ** n;
export const CURVAS = {
  assentar: ['Assentar', (t) => pot(t, 3)], sair: ['Sair', (t) => t ** 3], trocar: ['Trocar', suave], revelar: ['Revelar', (t) => t >= 1 ? 1 : 1 - 2 ** (-10 * t)],
  camera: ['Câmera', (t) => t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2], chicote: ['Chicote', (t) => t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2],
  encaixe: ['Encaixe', (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2], quique: ['Quique', (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; }],
  continua: ['Contínua', (t) => t],
};
export const ORDENS = { diagonal: 'Diagonal', linha: 'Linha a linha', centro: 'Do centro', fora: 'De fora para dentro', sorteio: 'Sorteada' };
export const FUNDOS = { familia: 'Da família', invertido: 'Invertido', segunda: 'Segunda cor', degrade: 'Degradê' };
export const PROP = { '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350], '9:16': [1080, 1920] };
const comum = { escala: 100, fundo: 'familia', nome: false, intervalo: 120, ordem: 'diagonal', rastro: 180, pausa: 1.25, angulo: -8, curva: 'trocar', dur: 4 };
// tem: controles que fazem diferença naquele filme
export const FILMES = [
  { id: 'desenhar', nome: 'Desenhar', frase: 'O traço de cada ícone corre até fechar', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 4.5 } },
  { id: 'surgir', nome: 'Surgir', frase: 'Os ícones pulam para a tela, um atrás do outro', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 2, intervalo: 80, curva: 'encaixe' } },
  { id: 'montar', nome: 'Montar as peças', frase: 'As linhas chegam de fora e se encaixam', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 3.5, curva: 'revelar', ordem: 'centro' } },
  { id: 'grade', nome: 'Com a construção', frase: 'A grade aparece, o ícone nasce dela e a grade sai', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 6 } },
  { id: 'encher', nome: 'Da linha ao cheio', frase: 'A cor sobe por dentro do traço', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 5, curva: 'camera' } },
  { id: 'caixa', nome: 'Entrar na caixa', frase: 'A caixa abre e o ícone entra nela', tem: ['intervalo', 'nome', 'ordem', 'pausa'], de: { dur: 3, curva: 'encaixe' } },
  { id: 'um', nome: 'Um por vez', frase: 'Cada ícone com o nome, e a família no fim', tem: ['nome', 'pausa'], de: { dur: 12, nome: true, curva: 'assentar' } },
  { id: 'virar', nome: 'Um vira o outro', frase: 'O traço de um se refaz no desenho do seguinte', laco: true, tem: ['nome'], de: { dur: 12 } },
  { id: 'camera', nome: 'Do detalhe ao todo', frase: 'A câmera sai de dentro do traço e mostra tudo', tem: ['nome', 'pausa'], de: { dur: 5, curva: 'trocar' } },
  { id: 'onda', nome: 'Do fino ao forte', frase: 'Uma onda de espessura passa pela família', laco: true, tem: ['ordem', 'nome'], de: { dur: 5, curva: 'continua' } },
  { id: 'esteira', nome: 'Esteira', frase: 'Filas que correm sem parar, para usar de fundo', laco: true, tem: ['angulo'], de: { dur: 14, curva: 'continua' } },
  { id: 'orbita', nome: 'Órbita', frase: 'Os ícones giram em anéis, com profundidade', laco: true, tem: ['angulo'], de: { dur: 12, curva: 'continua', angulo: -12 } },
  { id: 'estilos', nome: 'Troca de estilo', frase: 'A família passa por seis estilos e volta', laco: true, tem: ['intervalo', 'ordem', 'nome'], de: { dur: 12, intervalo: 60 } },
  { id: 'mosaico', nome: 'Mosaico', frase: 'Blocos nas cores da marca trocam de ícone', laco: true, tem: ['intervalo', 'ordem'], de: { dur: 8, curva: 'chicote' } },
];
export const FILME = new Map(FILMES.map((f) => [f.id, f]));
export const ajustesDe = (id, aj = {}) => ({ ...comum, ...FILME.get(id).de, ...aj });
export const total = (id, o) => FILME.get(id).laco ? o.dur : o.dur + o.pausa;

const luz = (x) => { const v = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; };
const ctr = (a, b) => { const p = luz(a), q = luz(b); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
function sobre(bg, P) { const L = [P.cor, P.fundo, P.cor2, '#111110', '#ffffff'].filter((c) => c !== bg), boa = L.slice(0, 2).sort((a, b) => ctr(b, bg) - ctr(a, bg))[0], cor = ctr(boa, bg) >= 2.2 ? boa : L.sort((a, b) => ctr(b, bg) - ctr(a, bg))[0]; return { cor, fundo: bg, cor2: [P.cor2, P.cor, P.fundo].find((c) => c !== bg && c !== cor) || cor }; }
function cores(f, P) { return f === 'invertido' ? { P: { cor: P.fundo, fundo: P.cor, cor2: P.cor2 }, bg: P.cor } : f === 'segunda' ? { P: sobre(P.cor2, P), bg: P.cor2 } : f === 'degrade' ? { P: { cor: P.fundo, fundo: P.cor, cor2: P.cor2 }, bg: null } : { P, bg: P.fundo }; }

function lugares(n, W, H, o) {
  const m = o.nome ? 1.16 : 1; let s = 0, c = 1; for (let k = 1; k <= n; k++) { const v = Math.min(W * 0.9 / k, H * 0.9 / Math.ceil(n / k) / m); if (v > s * 1.001) { s = v; c = k; } } s = Math.min(s, Math.min(W, H) * 0.62);
  const li = Math.ceil(n / c), L = s * 0.6 * o.escala / 100, out = [];
  for (let i = 0; i < n; i++) { const y = Math.floor(i / c), nl = y === li - 1 ? n - y * c : c, x = i % c; out.push({ i, l: x + (c - nl) / 2, r: y, x: W / 2 + (x - nl / 2 + 0.5) * s, y: H / 2 + (y - li / 2 + 0.5) * s * m - (o.nome ? L * 0.1 : 0), L }); }
  const d = (p) => Math.hypot(p.x - W / 2, p.y - H / 2); let rk;
  if (o.ordem === 'linha') rk = out.map((p) => p.i); else if (o.ordem === 'centro' || o.ordem === 'fora') { const M = Math.max(...out.map(d)) || 1; rk = out.map((p) => (o.ordem === 'centro' ? d(p) : M - d(p)) / s * 1.4); }
  else if (o.ordem === 'sorteio') { const e = out.map((p) => [Math.sin(p.i * 78.233 + 4.1) * 43758.5453 % 1, p.i]).sort((a, b) => a[0] - b[0]); rk = []; e.forEach((q, i) => { rk[q[1]] = i; }); } else rk = out.map((p) => p.l + p.r);
  const mi = Math.min(...rk); out.forEach((p, i) => { p.k = rk[i] - mi; }); out.max = Math.max(...out.map((p) => p.k)) || 0; out.s = s; return out;
}
// momento de cada ícone (0 a 1): o intervalo separa as entradas, sem nunca passar da duração
const passo = (l, o, t) => { const g = l.max ? Math.min(o.intervalo / 1000, o.dur * 0.72 / l.max) : 0, cada = o.dur - g * l.max; return (p) => clamp01((t - p.k * g) / cada); };
const FONTE = '"DM Sans", system-ui, sans-serif';
function rotulo(g, txt, x, y, px, cor, a = 1) { if (a <= 0) return; g.save(); g.globalAlpha *= a; g.fillStyle = cor; g.font = `500 ${px}px ${FONTE}`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(txt, x, y); g.restore(); }
const nomear = (g, o, P, it, p, a) => { if (!o.nome) return; const px = Math.max(12, Math.min(34, p.L * 0.15)); rotulo(g, it.nome, p.x, p.y + p.L / 2 + px * 0.95, px, P.cor, a * 0.75); };

// uma linha vira outra: pares por proximidade; o que sobra se junta à vizinha
const mPar = new Map();
function pares(A, B, F) {
  const k = A.join('|') + '>' + B.join('|') + JSON.stringify(F); if (mPar.has(k)) return mPar.get(k); if (mPar.size > 200) mPar.clear(); const a = linhas(A, F), b = linhas(B, F), N = 72, d = (p, q) => Math.hypot(p.c[0] - q.c[0], p.c[1] - q.c[1]) + Math.abs((p.L || 0) - (q.L || 0)) * 0.25, usoA = new Set(), usoB = new Set(), L = [];
  const tudo = a.flatMap((x, i) => b.map((y, j) => [d(x, y), i, j])).sort((p, q) => p[0] - q[0]); for (const [, i, j] of tudo) if (!usoA.has(i) && !usoB.has(j)) { usoA.add(i); usoB.add(j); L.push([i, j]); }
  a.forEach((x, i) => { if (!usoA.has(i)) L.push([i, b.map((y, j) => [d(x, y), j]).sort((p, q) => p[0] - q[0])[0][1]]); }); b.forEach((y, j) => { if (!usoB.has(j)) L.push([a.map((x, i) => [d(x, y), i]).sort((p, q) => p[0] - q[0])[0][1], j]); });
  const soma = (P, Q) => P.reduce((s, p, i) => s + (p[0] - Q[i][0]) ** 2 + (p[1] - Q[i][1]) ** 2, 0);
  const r = L.map(([i, j]) => { const x = a[i], y = b[j], P = amostrar(x, N); let Q = amostrar(y, N), m = Q, v = soma(P, Q); const testa = (R) => { const e = soma(P, R); if (e < v) { v = e; m = R; } }; const inv = Q.slice().reverse(); testa(inv);
    if (y.fechado) for (const R of [Q, inv]) { const c = R.slice(0, -1); for (let s = 3; s < c.length; s += 3) { const w = c.slice(s).concat(c.slice(0, s)); w.push(w[0]); testa(w); } }
    return { P, Q: m, a: x.ponto ? x.sw * 1.24 : x.sw, b: y.ponto ? y.sw * 1.24 : y.sw, ponta: x.ponto || y.ponto ? 'round' : x.ponta || 'round', junta: x.junta || y.junta || 'round', fecha: (x.fechado || x.ponto) && (y.fechado || y.ponto) }; });
  mPar.set(k, r); return r;
}
function entre(g, A, B, fam, P, x, y, lado, u) {
  if (u <= 0) return noCanvas(g, A, fam, P, x, y, lado); if (u >= 1) return noCanvas(g, B, fam, P, x, y, lado); const b = base(fam, P), z = b.simples ? 0.02 : 0.2;
  if (b.em) noCanvas(g, A, fam, P, x, y, lado, 1, 'caixa'); const so = b.em ? 'icone' : undefined; if (u < z) noCanvas(g, A, fam, P, x, y, lado, 1 - u / z, so); if (u > 1 - z) noCanvas(g, B, fam, P, x, y, lado, (u - 1 + z) / z, so);
  g.save(); g.translate(x, y); g.scale(lado / 24, lado / 24); g.translate(12 - 12 * b.k + b.dx, 12 - 12 * b.k + b.dx); g.scale(b.k, b.k); g.strokeStyle = tintar(g, b.tinta); if (!b.simples) g.globalAlpha *= clamp01(Math.min(u, 1 - u) / z);
  for (const l of pares(A, B, b.F)) { g.lineWidth = mix(l.a, l.b, u); g.lineCap = l.ponta; g.lineJoin = l.junta; g.beginPath(); l.P.forEach((p, i) => { const q = l.Q[i], X = mix(p[0], q[0], u), Y = mix(p[1], q[1], u); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); if (l.fecha) g.closePath(); g.stroke(); } g.restore();
}
const tampa = (F) => { const cx = F.caixa && F.caixa !== 'sem' ? F.caixa : 'suave'; return { ...F, caixa: cx, miolo: F.miolo === 'moldura' ? 'cheio' : F.miolo || 'cheio' }; };
const outroEstilo = (F, i) => { const b = { ...F, caixa: 'sem', miolo: 'cheio', sombra: 'sem', degrade: 'nao', estilo: 'linha', volume: 0, halo: 0, dupla: 0, desloca: 0, trama: 'chapado', corte: 'inteiro', tamanho: 100, sombraX: 0, sombraY: 0 }, e = Math.min(b.esp || 2, 1.75); return [F, { ...b, estilo: 'cheio' }, { ...b, esp: e, estilo: 'duotom' }, { ...b, estilo: 'cheio', caixa: 'app' }, { ...b, esp: e, dupla: 1.1 }, { ...b, estilo: 'cheio', volume: 3, tamanho: 84 }][i]; };

/** C = { itens: [{ forma, nome }], fam, P }; o = ajustesDe(...) ; vazado = sem pintar o fundo */
export function cena(g, W, H, t, id, C, o, vazado = false) {
  const n = C.itens.length, F = C.fam, { P, bg } = cores(o.fundo, C.P), E = CURVAS[o.curva][1], T = o.dur, laco = FILME.get(id).laco;
  if (!vazado) { if (bg) g.fillStyle = bg; else { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, C.P.cor); l.addColorStop(1, C.P.cor2); g.fillStyle = l; } g.fillRect(0, 0, W, H); } if (!n) return;
  t = laco ? ((t % T) + T) % T : Math.max(0, Math.min(T, t));
  const poe = (it, p, a = 1, fam = F) => noCanvas(g, it.forma, fam, P, p.x - p.L / 2, p.y - p.L / 2, p.L, a), traca = (it, p, u, fam = F) => tracar(g, it.forma, fam, P, p.x - p.L / 2, p.y - p.L / 2, p.L, clamp01(u), E);
  // ícone escalado a partir do centro, com o nome entrando junto
  const pula = (it, p, u) => { if (u <= 0) return; const l = p.L * Math.max(0, E(u)); noCanvas(g, it.forma, F, P, p.x - l / 2, p.y - l / 2, l, clamp01(u * 4)); nomear(g, o, P, it, p, clamp01(u * 2 - 0.6)); };
  if (['desenhar', 'surgir', 'montar', 'grade', 'encher', 'caixa'].includes(id)) {
    const l = lugares(n, W, H, o), q = passo(l, o, t);
    l.forEach((p) => { const it = C.itens[p.i], u = q(p); if (id === 'surgir') return pula(it, p, u); if (u <= 0) return; const x = p.x - p.L / 2, y = p.y - p.L / 2;
      if (id === 'desenhar') traca(it, p, u);
      if (id === 'montar') { if (u >= 1) poe(it, p); else { const b = base(F, P), e = E(clamp01(u / 0.85)), a = b.simples ? clamp01((u - 0.92) / 0.08) : clamp01((u - 0.72) / 0.28); if (b.em) { const z = p.L * suave(clamp01(u * 3)); noCanvas(g, it.forma, F, P, p.x - z / 2, p.y - z / 2, z, 1, 'caixa'); }
        g.save(); g.translate(x, y); g.scale(p.L / 24, p.L / 24); g.translate(12 - 12 * b.k + b.dx, 12 - 12 * b.k + b.dx); g.scale(b.k, b.k); g.strokeStyle = g.fillStyle = tintar(g, b.tinta); g.globalAlpha *= clamp01(u * 5) * (b.simples ? 1 : 1 - a);
        linhas(it.forma, b.F).forEach((r, i) => { const an = Math.atan2(r.c[1] - 12, r.c[0] - 12) + (Math.hypot(r.c[1] - 12, r.c[0] - 12) < 1.5 ? i * 2.4 + 0.8 : 0), d = (1 - e) * (15 + 5 * (i % 3)); g.save(); g.translate(Math.cos(an) * d + r.c[0], Math.sin(an) * d + r.c[1]); g.rotate((1 - e) * (i % 2 ? 1.5 : -1.5)); g.translate(-r.c[0], -r.c[1]); if (r.ponto) g.fill(P2(r.d)); else { g.lineWidth = r.sw; g.miterLimit = 4; g.lineCap = r.ponta; g.lineJoin = r.junta; g.stroke(P2(r.d)); } g.restore(); }); g.restore();
        if (!b.simples && a > 0) noCanvas(g, it.forma, F, P, x, y, p.L, a, b.em ? 'icone' : undefined); } }
      if (id === 'grade') { const e = suave(clamp01(u / 0.28)), s = 1 - suave(clamp01((u - 0.78) / 0.22)), z = p.L / 24; if (e * s > 0) { g.save(); g.translate(x, y); g.scale(z, z); g.strokeStyle = P.cor; g.lineWidth = Math.max(0.05, 1.1 / z);
          for (let i = 0; i <= 24; i += 2) { const a = clamp01(e * 1.7 - Math.abs(i - 12) / 12 * 0.7); g.globalAlpha = s * (i % 12 ? 0.16 : 0.42); g.beginPath(); g.moveTo(i, 12 - 12 * a); g.lineTo(i, 12 + 12 * a); g.moveTo(12 - 12 * a, i); g.lineTo(12 + 12 * a, i); g.stroke(); }
          g.globalAlpha = s * 0.45; g.beginPath(); g.arc(12, 12, 10, -Math.PI / 2, -Math.PI / 2 + TAU * e); g.stroke(); g.globalAlpha = s * 0.3; g.beginPath(); g.moveTo(12 - 12 * e, 12 - 12 * e); g.lineTo(12 + 12 * e, 12 + 12 * e); g.moveTo(12 + 12 * e, 12 - 12 * e); g.lineTo(12 - 12 * e, 12 + 12 * e); g.stroke(); g.restore(); }
        traca(it, p, clamp01((u - 0.2) / 0.55)); }
      if (id === 'encher') { const lin = { ...F, estilo: 'linha', volume: 0, halo: 0, dupla: 0 }, chg = { ...F, estilo: F.estilo === 'linha' || !F.estilo ? 'cheio' : F.estilo, dupla: 0, corte: 'inteiro' }, a = clamp01(u / 0.4), b = E(clamp01((u - 0.4) / 0.6)); if (a < 1) traca(it, p, a, lin); else if (b >= 1) poe(it, p, 1, chg); else {
          const m = p.L * 0.12, topo = y - m + (p.L + 2 * m) * (1 - b), on = p.L * 0.035 * Math.sin(Math.PI * b), borda = (c) => { g.beginPath(); for (let i = 0; i <= 16; i++) { const X = x - m + (p.L + 2 * m) * i / 16; g.lineTo(X, topo + Math.sin(i / 16 * TAU * 1.2 + u * 14) * on); } g.lineTo(x + p.L + m, c); g.lineTo(x - m, c); g.closePath(); g.clip(); };
          g.save(); borda(y - p.L); poe(it, p, 1, lin); g.restore(); g.save(); borda(y + p.L * 2); poe(it, p, 1, chg); g.restore(); } }
      if (id === 'caixa') { const f = tampa(F), a = E(clamp01(u / 0.6)), b = E(clamp01((u - 0.3) / 0.7)), z = p.L * Math.max(0, a), vaz = f.miolo === 'vazado'; if (u >= 1) poe(it, p, 1, f); else { noCanvas(g, it.forma, f, P, p.x - z / 2, p.y - z / 2, z, 1, 'caixa'); if (!vaz && u > 0.3) { g.save(); g.translate(p.x - z / 2, p.y - z / 2); g.scale(z / 24, z / 24); const q = caixaDe(f), m = 12 - 12 * q.enc + q.dx; g.translate(m, m); g.scale(q.enc, q.enc); g.clip(P2(caixaD(q.caixa))); g.scale(1 / q.enc, 1 / q.enc); g.translate(-m, -m); g.scale(24 / z, 24 / z); g.translate(z / 2 - p.L / 2, z / 2 - p.L / 2); noCanvas(g, it.forma, f, P, 0, (1 - b) * p.L * 0.85, p.L, 1, 'icone'); g.restore(); } } }
      nomear(g, o, P, it, p, clamp01((u - 0.55) / 0.35)); });
    return;
  }
  if (id === 'um') {
    const m = Math.min(n, Math.max(1, Math.floor(T / 0.45))), fim = n > 1 ? Math.min(2.2, T * 0.24) : 0, c = (T - fim) / m, i = Math.floor(t / c); if (n > 1 && t >= T - fim) { const l = lugares(n, W, H, o), q = passo(l, { ...o, dur: fim, intervalo: 60, ordem: 'centro' }, t - (T - fim)); l.forEach((p) => pula(C.itens[p.i], p, q(p))); return; }
    const k = Math.min(m - 1, i), u = clamp01(t / c - k), L = Math.min(W, H) * 0.42 * o.escala / 100, e = E(clamp01(u / 0.45)), s = n > 1 ? E(clamp01((u - 0.86) / 0.14)) : 0, p = { x: W / 2, y: H / 2 - (o.nome ? L * 0.1 : 0) + (1 - e) * L * 0.16 - s * L * 0.16, L }; g.save(); g.globalAlpha = 1 - s; traca(C.itens[k], p, clamp01(u / 0.6)); if (o.nome) { const px = Math.min(W, H) * 0.045; rotulo(g, C.itens[k].nome, W / 2, p.y + L / 2 + px * 1.1, px, P.cor, clamp01(u * 4 - 0.5)); } g.restore(); return;
  }
  if (id === 'virar') {
    const m = Math.max(1, Math.min(n, Math.floor(T / 0.7))), c = T / m, i = Math.min(m - 1, Math.floor(t / c)), u = t / c - i, A = C.itens[i], B = C.itens[(i + 1) % m], L = Math.min(W, H) * 0.5 * o.escala / 100, x = W / 2 - L / 2, y = H / 2 - L / 2 - (o.nome ? L * 0.08 : 0), z = clamp01((u - 0.4) / 0.6);
    m > 1 ? entre(g, A.forma, B.forma, F, P, x, y, L, clamp01(E(z))) : noCanvas(g, A.forma, F, P, x, y, L); if (o.nome) { const px = Math.min(W, H) * 0.045, Y = y + L + px * 0.9; rotulo(g, A.nome, W / 2, Y, px, P.cor, m > 1 ? 1 - clamp01(z * 3) : 1); if (m > 1) rotulo(g, B.nome, W / 2, Y, px, P.cor, clamp01(z * 3 - 2)); } return;
  }
  if (id === 'camera') {
    const l = lugares(n, W, H, o), c = l.slice().sort((a, b) => Math.hypot(a.x - W / 2, a.y - H / 2) - Math.hypot(b.x - W / 2, b.y - H / 2))[0], b = base(F, P), L0 = linhas(C.itens[c.i].forma, b.F).filter((r) => !r.ponto).sort((p, q) => q.L - p.L)[0], k = c.L / 24 * b.k, m = L0 ? amostrar(L0, 9)[4] : [12, 12], fx = c.x + (m[0] - 12) * k, fy = c.y + (m[1] - 12) * k, Z = Math.max(3, Math.hypot(W, H) * 1.05 / ((L0?.sw || 2) * k)), z = Math.exp(Math.log(Z) * (1 - clamp01(E(clamp01(t / T))))), qx = (fx * Z - W / 2) / (Z - 1), qy = (fy * Z - H / 2) / (Z - 1);
    g.save(); g.translate(qx, qy); g.scale(z, z); g.translate(-qx, -qy); const v = [qx - qx / z, qy - qy / z, qx + (W - qx) / z, qy + (H - qy) / z]; l.forEach((p) => { if (p.x + p.L < v[0] || p.x - p.L > v[2] || p.y + p.L < v[1] || p.y - p.L > v[3]) return; poe(C.itens[p.i], p); nomear(g, o, P, C.itens[p.i], p, 1); }); g.restore(); return;
  }
  if (id === 'onda') { const l = lugares(n, W, H, o); l.forEach((p) => { const f = t / T - p.k / Math.max(6, l.max + 1), v = E(0.5 - 0.5 * Math.cos(((f % 1) + 1) % 1 * TAU)), q = base(F, P).simples ? 16 : 6, esp = Math.round(mix(0.75, 3.25, v) * q) / q; poe(C.itens[p.i], p, 1, { ...F, esp }); nomear(g, o, P, C.itens[p.i], p, 1); }); return; }
  if (id === 'esteira') {
    const s = Math.min(W, H) / 4.2 * o.escala / 100, L = s * 0.5, D = Math.hypot(W, H), cols = Math.ceil(D / s) + 2, lin = Math.ceil(D / s) + 1, k = Math.max(3, Math.min(5, Math.ceil(n / 3))), m = (v, q) => ((v % q) + q) % q; g.save(); g.translate(W / 2, H / 2); g.rotate(o.angulo * Math.PI / 180);
    for (let y = 0; y < lin; y++) for (let x = -k; x <= cols + k; x++) { const X = (x - cols / 2) * s + (y % 2 ? -1 : 1) * E(t / T) * k * s + (s - L) / 2; if (Math.abs(X) < D / 2 + s) noCanvas(g, C.itens[(m(x, k) + y * k) % n].forma, F, P, X, (y - lin / 2) * s + (s - L) / 2, L); } g.restore(); return;
  }
  if (id === 'orbita') {
    const an = n > 14 ? 3 : n > 6 ? 2 : 1, R = Math.min(W * 0.4, H * 0.7), S = Math.min(W, H) * 0.15 * o.escala / 100, tudo = [], base2 = Array.from({ length: an }, (_, a) => C.itens.filter((_, i) => i % an === a)); g.save(); g.translate(W / 2, H / 2); g.rotate(o.angulo * Math.PI / 180);
    base2.forEach((q, a) => { const r = R * (1 - a * 0.43), rep = q.length < 5 ? Math.ceil(5 / q.length) : 1, m = Math.min(q.length * rep, [12, 7, 4][a]); for (let i = 0; i < m; i++) { const th = i / m * TAU + E(t / T) * TAU + a; tudo.push({ it: q[i % q.length], x: Math.cos(th) * r, y: Math.sin(th) * r * 0.5, z: Math.sin(th) }); } });
    tudo.sort((a, b) => a.z - b.z).forEach((q) => { const e = mix(0.5, 1.12, (q.z + 1) / 2), L = S * e; noCanvas(g, q.it.forma, F, P, q.x - L / 2, q.y - L / 2, L, mix(0.28, 1, (q.z + 1) / 2)); }); g.restore(); return;
  }
  if (id === 'estilos') { const l = lugares(n, W, H, o), N = 6, c = T / N, g2 = l.max ? Math.min(o.intervalo / 1000, c * 0.45 / l.max) : 0; l.forEach((p) => { const f = (((t - p.k * g2) / c) % N + N) % N, i = Math.floor(f), u = E(clamp01((f - i - 0.62) / 0.38)), vira = Math.cos(u * Math.PI), it = C.itens[p.i]; g.save(); g.translate(p.x, p.y); g.scale(Math.max(0.02, Math.abs(vira)), 1); noCanvas(g, it.forma, outroEstilo(F, vira >= 0 ? i : (i + 1) % N), P, -p.L / 2, -p.L / 2, p.L); g.restore(); nomear(g, o, P, it, p, 1); }); return; }
  if (id === 'mosaico') {
    const c = W > H ? 5 : W === H ? 4 : 3, s = W / c, li = Math.ceil(H / s), y0 = (H - li * s) / 2, L = s * 0.5 * o.escala / 100, N = 3, ce = T / N, cel = Array.from({ length: c * li }, (_, i) => ({ i, l: i % c, r: Math.floor(i / c) })), pal = [C.P.cor, C.P.fundo, C.P.cor2];
    const dd = (q) => Math.hypot(q.l - (c - 1) / 2, q.r - (li - 1) / 2), M = Math.max(...cel.map(dd)); cel.forEach((q) => { q.k = o.ordem === 'linha' ? q.i * 0.5 : o.ordem === 'centro' ? dd(q) : o.ordem === 'fora' ? M - dd(q) : o.ordem === 'sorteio' ? Math.abs(Math.sin(q.i * 78.233) * 43758.5453) % 6 : q.l + q.r; }); const mx = Math.max(...cel.map((q) => q.k)), g2 = Math.min(o.intervalo / 1000, ce * 0.5 / mx);
    cel.forEach((q) => { const f = (((t - q.k * g2) / ce) % N + N) % N, j = Math.floor(f), u = E(clamp01((f - j - 0.55) / 0.45)), x = q.l * s, y = y0 + q.r * s; g.save(); g.beginPath(); g.rect(x - 0.5, y - 0.5, s + 1, s + 1); g.clip();
      const face = (jj, d) => { const k = jj % N, b = pal[(q.l + q.r * 2 + k) % 3], Q = sobre(b, C.P), v = (q.l + q.r) % 2, X = v ? d * s : 0, Y = v ? 0 : d * s; g.fillStyle = b; g.fillRect(x + X - 0.5, y + Y - 0.5, s + 1, s + 1); noCanvas(g, C.itens[(q.i + k * 5) % n].forma, F, Q, x + X + (s - L) / 2, y + Y + (s - L) / 2, L); }; face(j, -u); if (u > 0) face(j + 1, 1 - u); g.restore(); });
  }
}
// rastro de movimento: média de vários instantes dentro da abertura do obturador (180° = metade do quadro)
let folha = null;
export function cenaBorrada(g, W, H, t, id, C, o, { fps = 30, amostras = 10, vazado = false } = {}) {
  const parado = !FILME.get(id).laco && t >= o.dur; if (!o.rastro || amostras < 2 || parado || vazado) return cena(g, W, H, t, id, C, o, vazado);
  const c = g.canvas; if (!folha) folha = document.createElement('canvas'); if (folha.width !== c.width || folha.height !== c.height) { folha.width = c.width; folha.height = c.height; } const f = folha.getContext('2d'), ab = o.rastro / 360 / fps, m = g.getTransform();
  cena(g, W, H, t, id, C, o); for (let i = 1; i < amostras; i++) { f.setTransform(m); cena(f, W, H, t + ab * i / amostras, id, C, o); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 / (i + 1); g.drawImage(folha, 0, 0); g.restore(); }
}
/** pontos com nome na linha do tempo */
export function marcas(id, o, n) { const T = total(id, o); if (id === 'um' && n > 1) return [[(o.dur - Math.min(2.2, o.dur * 0.24)) / T, 'Juntos']]; return FILME.get(id).laco || !o.pausa ? [] : [[o.dur / T, 'Pronto']]; }

/** SVG que se desenha sozinho, para site (CSS dentro do arquivo; respeita quem desliga animações) */
export function svgAnimado(forma, fam, P, miolo, seg = 1.4) {
  const b = base(fam, P), L = linhas(forma, b.F), n = (v) => +v.toFixed(3), cor = typeof b.tinta === 'string' ? b.tinta : 'url(#t)', dg = typeof b.tinta === 'string' ? '' : (() => { const q = degrade(b.tinta); return `<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="${n(q.x1)}" y1="${n(q.y1)}" x2="${n(q.x2)}" y2="${n(q.y2)}"><stop stop-color="${b.tinta.de}"/><stop offset="1" stop-color="${b.tinta.para}"/></linearGradient>`; })(), cada = seg / (1 + (L.length - 1) * 0.35);
  const p = L.map((l, i) => { const a = n(i * 0.35 * cada); return l.ponto ? `<path class="p" style="animation-delay:${n(a + cada * 0.5)}s" d="${l.d}" fill="${cor}"/>` : `<path class="l" style="animation-delay:${a}s" pathLength="1" d="${l.d}" stroke="${cor}" stroke-width="${n(l.sw)}" stroke-linecap="${l.ponta}" stroke-linejoin="${l.junta}"/>`; }).join('');
  const cx = b.em ? `<g transform="translate(${n(12 - 12 * b.enc + b.dx)} ${n(12 - 12 * b.enc + b.dx)}) scale(${n(b.enc)})"><path class="c" d="${caixaD(b.caixa)}" ${fam.miolo === 'moldura' ? `fill="none" stroke="${P.caixa || P.cor}" stroke-width="1"` : `fill="${P.caixa || P.cor}"`}/></g>` : '';
  const g = `<g transform="translate(${n(12 - 12 * b.k + b.dx)} ${n(12 - 12 * b.k + b.dx)}) scale(${n(b.k)})">${p}</g>`, css = `.l{stroke-dasharray:1 2;stroke-dashoffset:1.02;animation:d ${n(cada)}s cubic-bezier(.65,0,.35,1) forwards}.p{opacity:0;animation:a .15s forwards}@keyframes d{to{stroke-dashoffset:0}}@keyframes a{to{opacity:1}}@keyframes s{to{opacity:0}}.c{transform-origin:12px 12px;animation:c .45s cubic-bezier(.2,.9,.3,1.2) both}@keyframes c{from{transform:scale(0)}}.f{opacity:0;animation:a .35s ${n(seg * 0.85)}s forwards}.e{animation:s .35s ${n(seg * 0.85)}s forwards}@media(prefers-reduced-motion:reduce){*{animation-duration:.01s!important;animation-delay:0s!important}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><style>${css}</style>${dg ? `<defs>${dg}</defs>` : ''}${b.simples && !b.em ? g : `<g class="e">${b.em ? cx : ''}${b.em && fam.miolo === 'vazado' ? '' : g}</g><g class="f">${miolo}</g>`}</svg>\n`;
}
