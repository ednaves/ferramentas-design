// Ícones: transforma forma + família + cores em SVG, canvas ou PDF. Uma conta só para todos os formatos.
import { camadas, linhas, caixaD, recorte, longa, anel, ENCAIXE, RAIO_CAIXA } from './motor.js?v=12';
import { clamp01, suave } from '../comum/estudio.js';
export const misturar = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const claro = (x) => [1, 3, 5].reduce((s, i, j) => s + parseInt(x.slice(i, i + 2), 16) / 255 * [0.3, 0.59, 0.11][j], 0);
const escura = (c) => claro(c) < 0.16 ? misturar(c, '#ffffff', 0.3) : misturar(c, '#000000', 0.32);
export const degrade = (g) => { const a = g.ang * Math.PI / 180, x = Math.cos(a), y = Math.sin(a), l = 12 * (Math.abs(x) + Math.abs(y)); return { x1: 12 - x * l, y1: 12 - y * l, x2: 12 + x * l, y2: 12 + y * l }; };
/** respiro (% de cada lado), raioCaixa, tamCaixa (%) e espCaixa (% do traço do ícone) só existem quando a pessoa mexe */
const partir = (fam) => { const { caixa: cx = 'sem', miolo = 'cheio', sombra = 'sem', degrade: dg = 'nao', giroCor = 45, respiro, raioCaixa, tamCaixa = 100, espCaixa = 100, ...F } = fam, em = cx !== 'sem', deg = em && sombra === 'degrau';
  return { caixa: raioCaixa != null && cx in RAIO_CAIXA ? cx + '@' + raioCaixa : cx, miolo, sombra, dg, giroCor, F, em, deg, k: em ? (respiro != null ? 1 - respiro / 50 : ENCAIXE[cx] || 0.58) : 1, enc: em ? (deg ? 0.92 : 1) * tamCaixa / 100 : 1, dx: deg ? -tamCaixa / 100 : 0, espCaixa: espCaixa / 100 }; };
export const encaixe = (cx) => Math.round((1 - (ENCAIXE[cx] || 0.58)) * 50), caixaDe = (fam) => partir(fam);
const mForma = new WeakMap();

/** partes em ordem de pintura: { d, tipo, tinta, sw… , fora } (fora = na escala da caixa, sem encolher) */
export function pintado(forma, fam, P, contorno = false) {
  const { caixa, miolo, sombra, dg, giroCor, F, em, deg, k, enc, dx, espCaixa } = partir(fam), mold = miolo === 'moldura', corCx = P.caixa || P.cor, dentro = P.dentro || P.fundo, vaz = em && miolo === 'vazado', G = { de: P.cor, para: P.cor2, ang: giroCor }, GC = { ...G, de: corCx };
  const tinta = dg === 'sim' || (dg === 'caixa' && !em) ? G : P.cor, tCaixa = dg === 'nao' || !dg ? corCx : GC, c1 = em && !mold ? dentro : tinta, atras = em && !mold ? corCx : P.fundo, out = [];
  const cor2 = F.forca < 100 ? misturar(atras, P.cor2, F.forca / 100) : P.cor2, corS = P.sombra || (em && !mold ? escura(corCx) : misturar(P.fundo, P.cor, 0.24));
  const fora = { fora: true, enc, dx };
  if (em) {
    if (deg) out.push({ d: caixaD(caixa), tipo: 'preenche', tinta: P.sombra || escura(corCx), fora: true, enc, dx: -dx });
    if (mold && contorno) out.push({ d: anel(caixa, Math.max(0.3, Math.max(0.8, (F.esp || 2) * k * 0.95) * espCaixa)), tipo: 'preenche', tinta: P.caixa || tinta, ...fora });
    else if (mold) { const w = Math.max(0.3, Math.max(0.8, (F.esp || 2) * k * 0.95) * espCaixa); out.push({ d: caixaD(caixa), tipo: 'traco', tinta: P.caixa || tinta, sw: w, ponta: 'butt', junta: 'round', ...fora, enc: enc * (24 - w) / 24 }); }
    else out.push({ d: vaz ? recorte(caixa, forma, F, k) : caixaD(caixa), tipo: 'preenche', tinta: tCaixa, ...fora });
    if (sombra === 'longa' && !mold && !vaz) out.push({ d: longa(caixa, forma, F, k), tipo: 'preenche', tinta: P.sombra || escura(corCx), ...fora });
  }
  if (!vaz) for (const c of camadas(forma, F, contorno)) out.push({ ...c, tinta: c.cor === 4 ? corS : c.cor === 2 ? cor2 : c.cor === 3 ? (em && !mold ? escura(corCx) : claro(P.cor) < 0.16 ? P.cor2 : escura(P.cor)) : c1 });
  return { partes: out, k, enc, dx, em };
}
const escala = (r, c) => { const k = c.fora ? c.enc : r.k * r.enc, d = c.fora ? c.dx : r.dx; return [k, 12 - 12 * k + d, 12 - 12 * k + d]; };
let serie = 0;
export function miolo(forma, fam, P, contorno) {
  const r = pintado(forma, fam, P, contorno), defs = new Map(), n = (v) => +v.toFixed(3);
  const cor = (t) => { if (typeof t === 'string') return t; const k = JSON.stringify(t); if (!defs.has(k)) { const g = degrade(t), id = 'dg' + (++serie).toString(36); defs.set(k, [id, `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(g.x1)}" y1="${n(g.y1)}" x2="${n(g.x2)}" y2="${n(g.y2)}"><stop stop-color="${t.de}"/><stop offset="1" stop-color="${t.para}"/></linearGradient>`]); } return `url(#${defs.get(k)[0]})`; };
  const LG = r.partes.map((c) => { const [k, x, y] = escala(r, c), p = c.tipo === 'traco' ? `<path d="${c.d}" fill="none" stroke="${cor(c.tinta)}" stroke-width="${n(c.sw)}" stroke-linecap="${c.ponta}" stroke-linejoin="${c.junta}"/>` : `<path d="${c.d}" fill="${cor(c.tinta)}"/>`; return [k === 1 && !x ? '' : `translate(${n(x)} ${n(y)}) scale(${n(k)})`, p]; });
  let s = '', ant = null; for (const [t, p] of LG) { if (t !== ant) { if (ant) s += '</g>'; if (t) s += `<g transform="${t}">`; ant = t; } s += p; } if (ant) s += '</g>';
  return (defs.size ? `<defs>${[...defs.values()].map((d) => d[1]).join('')}</defs>` : '') + s;
}
const caminhos = new Map(); export const P2 = (d) => { let p = caminhos.get(d); if (!p) { if (caminhos.size > 6000) caminhos.clear(); caminhos.set(d, p = new Path2D(d)); } return p; };
export const tintar = (g, t) => { if (typeof t === 'string') return t; const q = degrade(t), l = g.createLinearGradient(q.x1, q.y1, q.x2, q.y2); l.addColorStop(0, t.de); l.addColorStop(1, t.para); return l; };
function parte(g, r, c) { const [k, x, y] = escala(r, c); g.save(); g.translate(x, y); g.scale(k, k); if (c.tipo === 'traco') { g.strokeStyle = tintar(g, c.tinta); g.lineWidth = c.sw; g.miterLimit = 4; g.lineCap = c.ponta; g.lineJoin = c.junta; g.stroke(P2(c.d)); } else { g.fillStyle = tintar(g, c.tinta); g.fill(P2(c.d)); } g.restore(); }
/** so: 'caixa' ou 'icone' pinta só essa metade (o filme separa as duas) */
export function noCanvas(g, forma, fam, P, x, y, lado, alfa = 1, so) {
  if (alfa <= 0 || !(lado > 0)) return; const r = pintado(forma, fam, P); g.save(); g.globalAlpha *= alfa; g.translate(x, y); g.scale(lado / 24, lado / 24); for (const c of r.partes) if (!so || (so === 'caixa') === !!c.fora) parte(g, r, c); g.restore();
}
/** cor da linha simples deste ícone (o traço que corre antes de ele se completar) e se há mais do que linha */
export function base(fam, P) { const { caixa, miolo, dg, giroCor, F, em, k, enc, dx } = partir(fam); return { em, caixa, F, k: k * enc, enc, dx, tinta: em && miolo === 'cheio' ? P.dentro || P.fundo : dg === 'sim' ? { de: P.cor, para: P.cor2, ang: giroCor } : P.cor, simples: F.estilo === 'linha' && !F.dupla && !F.halo && !F.volume && !F.sombraX && !F.sombraY && (F.corte || 'inteiro') === 'inteiro' && miolo !== 'vazado' }; }
/** o ícone se desenhando: p de 0 a 1 */
export function tracar(g, forma, fam, P, x, y, lado, p, curva = suave) {
  if (p >= 1) return noCanvas(g, forma, fam, P, x, y, lado); if (p <= 0) return; const b = base(fam, P), a = b.simples ? 0 : clamp01((p - 0.72) / 0.28), q = clamp01(p / (b.simples ? 1 : 0.8));
  if (b.em) { const e = suave(clamp01(p * 2.6)), l = lado * e; noCanvas(g, forma, fam, P, x + (lado - l) / 2, y + (lado - l) / 2, l, 1, 'caixa'); }
  g.save(); g.translate(x, y); g.scale(lado / 24, lado / 24); g.translate(12 - 12 * b.k + b.dx, 12 - 12 * b.k + b.dx); g.scale(b.k, b.k); g.strokeStyle = g.fillStyle = tintar(g, b.tinta); g.globalAlpha *= 1 - a;
  const L = linhas(forma, b.F), n = L.length; L.forEach((l, i) => { const v = clamp01(curva(clamp01(q * (1 + (n - 1) * 0.35) - i * 0.35))); if (v <= 0) return; if (l.ponto) { if (v > 0.5) g.fill(P2(l.d)); return; } g.lineWidth = l.sw; g.miterLimit = 4; g.lineCap = l.ponta; g.lineJoin = l.junta; g.setLineDash([l.L * v, l.L + 9]); g.stroke(P2(l.d)); }); g.restore();
  if (a > 0) noCanvas(g, forma, fam, P, x, y, lado, a, b.em ? 'icone' : undefined);
}
