/* Cor de fotos no navegador, em JavaScript puro: nada para baixar além destes três arquivos pequenos.
 * Responde aos mesmos pedidos do app.py (ver comum/py/ponte.js). Nada do que o usuário abre sai do aparelho. */
import { abrir, gravarJPEG, gravarPNG, gravarTIFF, crc32, juntar } from './imagem.js?v=26c28ade6e';
import * as C from './conta.js?v=26c28ade6e';
const diz = (m) => postMessage(m), AREA = 1.6e6, LADO = 1800, EXT = /\.(jpe?g|png|tiff?)$/i, MEMORIA = 'Esta foto é grande demais para a memória deste aparelho. Tente uma versão menor ou abra a ferramenta num computador.';
class Pedido extends Error { constructor(s, t) { super(t); this.status = s; } }
const semExt = (n) => n.replace(/\.[^.]*$/, ''), nomeSeguro = (n) => { n = String(n).replace(/\\/g, '/').split('/').pop().trim(); if (!n || n[0] === '.' || n.length > 200) throw new Pedido(400, 'nome de arquivo inválido'); return n; };

// ---------- texto do relatório
const num = (v, c = 2, s = true) => ((s && !(v < 0 || Object.is(v, -0)) ? '+' : '') + v.toFixed(c)).replace('.', ',').replace('-', '−');
const MATIZ = ['rosado', 'alaranjado', 'amarelado', 'esverdeado', 'verde-ciano', 'ciano', 'azulado', 'violeta'], matiz = ([a, b]) => MATIZ[Math.floor(((Math.atan2(b, a) * 180 / Math.PI + 382.5) % 360) / 45)];
function resumo(t, ac) {
  const p = [], [ev, pr, br, ct] = t.tom, b = t.branco, dk = b.T_destino - b.T_origem, ti = (b.duv_origem - b.duv_destino) * 1000;
  if (Math.abs(ev) >= 0.02) p.push(`${num(ev)} EV`); if (Math.abs(dk) >= 20) p.push(`${Math.abs(Math.round(dk / 10) * 10)}K mais ${dk > 0 ? 'fria' : 'quente'}`); if (Math.abs(ti) >= 0.5) p.push(`tint ${num(ti, 0)}`);
  if (Math.abs(ct) >= 0.01) p.push(`contraste ${num(ct * 100, 0)}%`); if (Math.abs(pr) >= 0.003) p.push(`pretos ${num(pr * 100, 1)}`); if (Math.abs(br) >= 0.003) p.push(`brancos ${num(br * 100, 1)}`); if (Math.abs(t.sat - 1) >= 0.01) p.push(`saturação ${num((t.sat - 1) * 100, 0)}%`);
  for (const [n, v] of [['sombras', t.ss], ['altas luzes', t.sa]]) { const m = Math.hypot(...v) * 100; if (m >= 0.3) p.push(`${n} ${num(m, 1, false)} ${matiz(v)}`); }
  if (t.fr > 0) p.push(`refino de cor ${(t.fr * 100).toFixed(0)}%`); const g = ac.grao, n = ac.nitidez;
  if (g) p.push(g[0] === 'adicionado' ? `grão adicionado (intensidade ${num(g[1], 4, false)}, tamanho ${num(g[2], 1, false)}px)` : `grão suavizado (força ${(g[1] * 100).toFixed(0)}%)`); if (n && n[0] === 'realçada') p.push(`nitidez +${(n[1] * 100).toFixed(0)}% (raio ${num(n[2], 1, false)}px)`);
  return p.join(' · ') || 'nenhum ajuste necessário';
}
function relatorio(f, t, ac, prot, ma, md, ta, td, tr) {
  const b = t.branco, [ev, pr, br, ct] = t.tom, n = ac.nitidez, L = [f.nome, '='.repeat(f.nome.length), '', 'AJUSTES: ' + resumo(t, ac), '', 'Detalhes', `  perfil: ${f.perfil} · ${f.bits} bits · ${f.w}×${f.h}px`,
    `  branco: neutros a ${b.T_origem.toFixed(0)}K → ${b.T_destino.toFixed(0)}K (Duv ${num(b.duv_origem * 1000, 1)} → ${num(b.duv_destino * 1000, 1)})` + (b.confianca > 0.95 ? '' : ` · confiança ${(b.confianca * 100).toFixed(0)}% (cena com poucos neutros; ajuste reduzido)`),
    `  tom: exposição ${num(ev)} EV · pretos ${num(pr * 100, 1)} · brancos ${num(br * 100, 1)} · contraste ${num(ct * 100, 0)}% (pivô L=${num(t.pivo, 2, false)})`,
    `  saturação ×${num(t.sat, 2, false)} (pele protegida) · split sombras a/b ${num(t.ss[0] * 100, 1)}/${num(t.ss[1] * 100, 1)} · altas ${num(t.sa[0] * 100, 1)}/${num(t.sa[1] * 100, 1)}`,
    `  grão (escala comum): foto σ=${num(ta.sigma, 4, false)} · referência σ=${num(tr.sigma, 4, false)} · depois σ=${num(td.sigma, 4, false)}`];
  if (n && n[0] === 'mantida') L.push(`  nitidez: foto mais nítida que a referência (acutância ${num(n[1], 2, false)} × ${num(n[2], 2, false)}); não suavizo de propósito`);
  if (prot) L.push(`  proteção da marca: ${prot[0].join('; ')} — ${num(prot[1] * 100, 1, false)}% da imagem protegida (nessas áreas só a luz muda, a cor fica original)`);
  if (t.limitados.length) L.push(`  ⚠ chegou ao limite de segurança em: ${[...new Set(t.limitados)].sort().join(', ')} (a referência pede mais; segurei para não exagerar)`); for (const a of f.avisos) L.push(`  ⚠ ${a}`);
  L.push('', 'Métricas (menor = mais perto da referência)', `  ΔE2000 médio por faixa tonal: ${num(ma.de_faixas, 1, false)} → ${num(md.de_faixas, 1, false)}`, `  distância das distribuições (Lab): ${num(ma.distribuicao, 1, false)} → ${num(md.distribuicao, 1, false)}`,
    `  diferença de grão (σ×1000): ${num(Math.abs(ta.sigma - tr.sigma) * 1000, 1, false)} → ${num(Math.abs(td.sigma - tr.sigma) * 1000, 1, false)}`, '  Obs.: como o conteúdo das fotos é diferente da referência, as métricas não chegam a zero — nem devem.', '',
    `Photoshop: Camada > Nova camada de ajuste > Pesquisa de cores > Arquivo 3DLUT > ${semExt(f.nome)}.cube (só cor e tom; sem grão, nitidez nem proteção da marca).`); return L.join('\n') + '\n';
}

// ---------- fotos
async function lerFoto(blob, nome) {
  const f = await abrir(blob, nome), [e, ok] = C.espacoDe(f.descricao); f.espaco = e; f.perfil = f.descricao || 'sem perfil (assumido sRGB)'; if (!ok) f.avisos.push(`perfil '${f.descricao}' não reconhecido; tratado como sRGB`);
  f.im = C.deFoto(f); f.alfa = f.alpha && { w: f.w, h: f.h, ch: 1, linha: (y, b) => { for (let x = 0, o = y * f.w; x < f.w; x++, o++) b[x] = f.alpha[o] / f.max; } }; return f;
}
const recorte = (im, x0, y0, w, h) => { const l = new Float32Array(im.w * im.ch); return { w, h, ch: im.ch, linha: (y, b) => { im.linha(y + y0, l); b.set(l.subarray(x0 * im.ch, (x0 + w) * im.ch)); } }; };
// versão para a tela: sRGB, já girada; tinta = máscara pintada de magenta
async function vista(f, im, lado, q = 0.9, tinta) {
  const [w, h] = lado ? C.tamLado(im.w, im.h, lado) : [im.w, im.h], p = C.reduzirPara(im, w, h), t = tinta && C.reduzirPara(tinta, w, h), d = new Uint8ClampedArray(w * h * 4), E = f.espaco, S = C.ESPACOS.s, v = [0, 0, 0], M = E.M, muda = E !== S;
  for (let i = 0, k = 0, j = 0; i < w * h; i++, k += 3, j += 4) { let a = p[k], b = p[k + 1], c = p[k + 2]; if (muda) { const r = E.dec(a), g = E.dec(b), u = E.dec(c); S.deXYZ(M[0] * r + M[1] * g + M[2] * u, M[3] * r + M[4] * g + M[5] * u, M[6] * r + M[7] * g + M[8] * u, v, 0); [a, b, c] = v; } a *= 255; b *= 255; c *= 255; if (t) { const x = 0.6 * t[i]; a += x * (255 - a); b -= x * b; c += x * (160 - c); } d[j] = a; d[j + 1] = b; d[j + 2] = c; d[j + 3] = 255; }
  let c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); const o = f.orientacao;
  if (o > 1 && o < 9) { const r = new OffscreenCanvas(o > 4 ? h : w, o > 4 ? w : h), g = r.getContext('2d'); g.setTransform(...{ 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o]); g.drawImage(c, 0, 0); c = r; }
  return c.convertToBlob({ type: 'image/jpeg', quality: q });
}
async function miniatura(blob, nome, lado) {
  if (!/\.tiff?$/i.test(nome)) try { const b = await createImageBitmap(blob), [w, h] = C.tamLado(b.width, b.height, lado), c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, w, h); b.close(); return await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 }); } catch {}
  const f = await lerFoto(blob, nome); return vista(f, f.im, lado, 0.85);
}
async function mascara(f, item, op) {
  if (item.mascara) {
    const m = await abrir(item.mascara, 'm'), g = new Float32Array(m.w * m.h), k = 1 / (m.max * 1000); for (let i = 0; i < g.length; i++) g[i] = (299 * m.px[i * 3] + 587 * m.px[i * 3 + 1] + 114 * m.px[i * 3 + 2]) * k;
    return [m.w === f.w && m.h === f.h ? C.deMapa(g, f.w, f.h) : C.ampliar(g, m.w, m.h, f.w, f.h), [`máscara ${semExt(f.nome)}_mask.png`, ...(op.cores.length ? ['cores HEX ignoradas nesta imagem (a máscara tem prioridade)'] : [])]];
  }
  if (!op.cores.length) return [null, []]; const [m, fora] = C.mascaraCores(f.im, f.espaco, op.cores, op.tolerancia), o = [], nt = op.cores.filter((c) => Math.hypot(...C.hexLab(c).slice(1)) < 10);
  if (nt.length) o.push(`atenção: ${nt.join(', ')} é quase neutra (creme/cinza) e se confunde com paredes e tecidos claros; para proteger essa cor com precisão, use uma máscara PNG`);
  o.push(`cores ${op.cores.join(', ')} (ΔE ≤ ${op.tolerancia})` + (fora ? `; ${fora} região(ões) sem contorno nítido ignoradas` : '')); return [m, o];
}
async function gravar(f, out) {
  const { w, h, bits, icc, exif, dpi, orientacao, alpha } = f, canais = alpha ? 4 : 3, r = C.sorteio(7), K = 1 / 4294967296, linha = (y, b) => { for (let x = 0, i = 0, o = y * w * 3; x < w; x++) { for (let c = 0; c < 3; c++, i++, o++) { if (bits === 16) b[i] = out[o]; else { const v = Math.round(out[o] / 257 + (r() - r()) * K); b[i] = v < 0 ? 0 : v > 255 ? 255 : v; } } if (alpha && f.formato !== 'JPEG') b[i++] = alpha[y * w + x]; } };
  return f.formato === 'JPEG' ? gravarJPEG({ w, h, linha, icc, exif, dpi }) : f.formato === 'TIFF' ? gravarTIFF({ w, h, canais, bits, linha, icc, dpi, orientacao }) : gravarPNG({ w, h, canais, bits, linha, icc, dpi });
}
export async function lerReferencia(itens) {
  const fs = []; let area = AREA; for (const r of itens) { const f = await lerFoto(r.blob, r.nome); area = Math.min(area, f.w * f.h); fs.push({ am: C.amostra(f.im, f.espaco, f.alfa), f: itens.length > 1 ? null : f, blob: r.blob, nome: r.nome }); }
  const tx = []; for (const r of fs) { const f = r.f || await lerFoto(r.blob, r.nome); tx.push(C.textura(f.im, f.espaco, area, f.alfa, f.max)); } return { area, amostra: C.combinar(fs.map((r) => r.am)), textura: C.mediaTexturas(tx) };
}
export async function processar(item, ref, op) {
  const I = op.intensidade, fT = I * op.int_tom, fC = I * op.int_cor, fR = I * op.int_refino, fG = I * op.int_grao, fN = I * op.int_nitidez, f = await lerFoto(item.blob, item.nome), E = f.espaco, st = semExt(f.nome), [wp, origem] = await mascara(f, item, op);
  const am = C.amostra(f.im, E, f.alfa, wp), t = new C.Transformacao(E).ajustar(am, ref.amostra, fT, fC, fR), ta = C.textura(f.im, E, ref.area, f.alfa, f.max), out = C.aplicarLut(f, t.lut(65), wp, wp && t.lut(65, true)), O = C.deFoto({ px: out, w: f.w, h: f.h, max: 65535 });
  const ac = C.acabamento(out, f.w, f.h, E, C.textura(O, E, ref.area, f.alfa, 65535), ref.textura, ref.area, fG, fN, op, crc32(new TextEncoder().encode(f.nome))), B = {}, A = {}, por = (k, n, b) => { B[k] = b; A[k] = n; };
  let pm = null; if (wp) { let s = 0; const l = new Float32Array(f.w); for (let y = 0; y < f.h; y++) { wp.linha(y, l); for (let x = 0; x < f.w; x++) s += l[x]; } pm = s / (f.w * f.h); por('protecao', `${st}_protecao.jpg`, await vista(f, f.im, 1200, 0.85, wp)); }
  por('imagem', f.nome, await gravar(f, out)); por('cube', `${st}.cube`, new Blob([C.cube(t, 33, st)], { type: 'text/plain' })); por('antes', 'antes.jpg', await vista(f, f.im, LADO)); por('depois', 'depois.jpg', await vista(f, O, LADO));
  const ch = Math.min(1100, f.h), cw = Math.min(1600, f.w), y0 = f.h - ch >> 1, x0 = f.w - cw >> 1; por('zoom_antes', 'zoom_antes.jpg', await vista(f, recorte(f.im, x0, y0, cw, ch), 0, 0.92)); por('zoom_depois', 'zoom_depois.jpg', await vista(f, recorte(O, x0, y0, cw, ch), 0, 0.92));
  const td = C.textura(O, E, ref.area, f.alfa, 65535), ma = C.metricas(am, ref.amostra), md = C.metricas(C.amostra(O, E, f.alfa, wp), ref.amostra), txt = relatorio(f, t, ac, wp && [origem, pm], ma, md, ta, td, ref.textura); por('relatorio', `${st}_relatorio.txt`, new Blob([txt], { type: 'text/plain;charset=utf-8' }));
  const [ev, pretos, brancos, contraste] = t.tom; return { blobs: B, r: { nome: f.nome, ajustes: resumo(t, ac), relatorio: txt, arquivos: A, tom: { ev, pretos, brancos, contraste }, pivo: t.pivo, saturacao: t.sat, branco: t.branco, split_sombras: t.ss, split_altas: t.sa, refino: t.fr, textura: ac, metricas_antes: ma, metricas_depois: md, grao: { antes: ta.sigma, depois: td.sigma, referencia: ref.textura.sigma }, limitados: [...new Set(t.limitados)].sort(), protegido: pm, avisos: f.avisos, tamanho: [f.w, f.h], perfil: f.perfil, bits: f.bits } };
}

// ---------- sessão (uma só, na memória): os mesmos endereços do app.py
let S = null, rodando = false; const url = (b) => URL.createObjectURL(b), solta = (...us) => us.forEach((u) => u && URL.revokeObjectURL(u)), soltaRes = (f) => { if (f.res) solta(...Object.values(f.res.r.urls)); f.res = null; };
const nova = () => { if (S) { for (const r of S.refs.values()) solta(r.url); for (const f of S.fotos.values()) { solta(f.mini); soltaRes(f); } } S = { sid: [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join(''), refs: new Map(), fotos: new Map(), soltas: new Map(), ass: 0, ref: null, fila: [] }; return { sid: S.sid }; };
function opcoes(d = {}) {
  const o = { intensidade: 1, int_tom: 1, int_cor: 1, int_refino: 0.5, int_grao: 1, int_nitidez: 1, cores: [], tolerancia: 5, sem_grao: false, sem_nitidez: false, lut_tamanho: 33 }, n = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0)); for (const k in o) if (k in d) { if (k === 'intensidade' || k.startsWith('int_')) o[k] = n(d[k], 0, 1); else if (k === 'tolerancia') o[k] = n(d[k], 1, 20); else if (k.startsWith('sem_')) o[k] = !!d[k]; }
  const c = Array.isArray(d.cores) ? d.cores.join(',') : d.cores || ''; if (!/^\s*(m[aá]scara|mask)?\s*$/i.test(c)) o.cores = c.split(',').map((x) => x.trim()).filter(Boolean); for (const x of o.cores) if (!/^#*[0-9a-f]{6}$/i.test(x)) throw new Pedido(400, `cor inválida: ${x} (use #RRGGBB)`); return o;
}
const estado = () => ({ ref_assinatura: String(S.ass), referencias: [...S.refs.values()].map((r) => ({ nome: r.nome, url: r.url })), ocupado: [...S.fotos.values()].filter((f) => f.tarefa && f.tarefa.estado !== 'erro').length, fotos: [...S.fotos.values()].map((f) => {
  const i = { nome: f.nome, miniatura: f.mini, mascara: !!f.mascara }; if (f.tarefa) i.tarefa = { estado: f.tarefa.estado, erro: f.tarefa.erro, segundos: Math.round((Date.now() - f.tarefa.inicio) / 1000) }; if (f.res) i.resultado = { ...f.res.r, ref_desatualizada: f.res.ass !== S.ass, mascara_desatualizada: f.res.vm !== f.vm, aprovada: f.aprovada === f.res.r.versao }; return i; }) });
async function porMascara(f, blob) { try { await abrir(blob, 'm'); } catch { throw new Pedido(400, 'a máscara precisa ser uma imagem (PNG, branco = protegido)'); } f.mascara = blob; f.vm = (f.vm || 0) + 1; }
async function zip() {
  const ps = [], cen = []; let pos = 0; const d = new Date(), hr = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), usados = new Set();
  const por = async (n, b) => { for (let i = 2, o = n; usados.has(n); i++) n = o.replace(/(\.[^.]*)$/, `-${i}$1`); usados.add(n); const nm = new TextEncoder().encode(n), c = crc32(new Uint8Array(await b.arrayBuffer())), h = new Uint8Array(30), v = new DataView(h.buffer); v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(10, hr, true); v.setUint16(12, dt, true); v.setUint32(14, c, true); v.setUint32(18, b.size, true); v.setUint32(22, b.size, true); v.setUint16(26, nm.length, true); ps.push(h, nm, b);
    const e = new Uint8Array(46), w = new DataView(e.buffer); w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); e.set(h.subarray(4, 30), 6); w.setUint32(42, pos, true); cen.push(e, nm); pos += 30 + nm.length + b.size; };
  let n = 0; for (const f of S.fotos.values()) if (f.res && f.aprovada === f.res.r.versao) { const { blobs: b, r } = f.res; await por(r.arquivos.imagem, b.imagem); await por('LUTs/' + r.arquivos.cube, b.cube); await por('relatorios/' + r.arquivos.relatorio, b.relatorio); n++; } if (!n) throw new Pedido(400, 'nenhuma foto aprovada ainda');
  const c = juntar(cen), f = new Uint8Array(22), v = new DataView(f.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, n * 3, true); v.setUint16(10, n * 3, true); v.setUint32(12, c.length, true); v.setUint32(16, pos, true); return new Blob([...ps, c, f], { type: 'application/zip' });
}
async function atender(m) {
  const [, , a, rota, ...resto] = m.url.split('?')[0].split('/').map(decodeURIComponent), M = m.metodo, arqs = m.arquivos || [], dados = typeof m.corpo === 'string' && m.corpo ? JSON.parse(m.corpo) : {}; if (a === 'sessao') return nova(); if (!S || a !== S.sid) throw new Pedido(404, 'sessão não encontrada');
  if (rota === 'estado') return estado(); if (rota === 'zip') return zip();
  if (rota === 'referencia' && M === 'DELETE') { const n = nomeSeguro(resto.join('/')); solta(S.refs.get(n)?.url); S.refs.delete(n); S.ass++; S.ref = null; return { ok: true }; }
  if (rota === 'referencia' || (rota === 'fotos' && M === 'POST' && !resto.length)) {
    const salvos = [], mascaras = [], ruins = []; for (const [i, { arquivo, nome: n0 }] of arqs.entries()) { diz({ tipo: 'envio', id: m.id, parte: i / arqs.length }); const n = nomeSeguro(n0 || arquivo.name); if (!EXT.test(n)) continue; const blob = arquivo;
      if (rota === 'fotos' && /_mask\.png$/i.test(n)) { const st = n.slice(0, -9), f = [...S.fotos.values()].find((x) => semExt(x.nome) === st); if (f) await porMascara(f, blob); else S.soltas.set(st, blob); mascaras.push(n); continue; }
      let mini; try { mini = url(await miniatura(blob, n, rota === 'fotos' ? 900 : 1200)); } catch (e) { ruins.push(`${n}: ${/alloc|memory/i.test(e.message) ? MEMORIA : e.message}`); continue; }
      if (rota === 'referencia') { solta(S.refs.get(n)?.url); S.refs.delete(n); S.refs.set(n, { nome: n, blob, url: mini }); S.ass++; S.ref = null; } else { const v = S.fotos.get(n); if (v) { solta(v.mini); soltaRes(v); S.fotos.delete(n); } S.fotos.set(n, { nome: n, blob, mini, mascara: v?.mascara, vm: v?.vm || 0 }); } salvos.push(n); }
    for (const [st, b] of S.soltas) { const f = [...S.fotos.values()].find((x) => semExt(x.nome) === st); if (f) { await porMascara(f, b); S.soltas.delete(st); } } if (!salvos.length && !mascaras.length) throw new Pedido(400, ruins.join(' · ') || 'envie JPG, PNG ou TIFF'); return { salvos, mascaras, ...(ruins.length ? { erro: ruins.join(' · ') } : {}) };
  }
  if (rota === 'fotos') { const ms = resto.at(-1) === 'mascara' && resto.length > 1; if (ms) resto.pop(); const n = nomeSeguro(resto.join('/')), f = S.fotos.get(n); if (!f) throw new Pedido(404, 'foto não encontrada'); if (ms) { if (M === 'POST') { if (!arqs[0]) throw new Pedido(400, 'envie um PNG'); await porMascara(f, arqs[0].arquivo); } else { f.mascara = null; f.vm++; } } else { solta(f.mini); soltaRes(f); S.fotos.delete(n); } return { ok: true }; }
  if (rota === 'processar') { if (!S.refs.size) throw new Pedido(400, 'envie a imagem de referência primeiro'); const op = opcoes(dados.opcoes); for (const n of dados.nomes?.length ? dados.nomes : S.fotos.keys()) { const f = S.fotos.get(n); if (f) { f.tarefa = { estado: 'fila', inicio: Date.now(), op }; S.fila = S.fila.filter((x) => x !== f); S.fila.push(f); } } return { ok: true }; }
  if (rota === 'aprovar') { for (const n of dados.nomes || []) { const f = S.fotos.get(n); if (!f?.res) throw new Pedido(400, `${n} ainda não foi processada`); f.aprovada = dados.desfazer ? null : f.res.r.versao; } return { ok: true }; }
  if (rota === 'baixar') { const f = S.fotos.get(resto.join('/')); if (f?.res) return f.res.blobs.imagem; } throw new Pedido(404, 'não encontrado');
}
async function trabalhar() {
  if (rodando) return; rodando = true;
  try { for (let f; S && (f = S.fila.shift());) { if (S.fotos.get(f.nome) !== f) continue; const s = S, t = f.tarefa, ass = S.ass, vm = f.vm; t.estado = 'processando'; t.inicio = Date.now(); diz({ tipo: 'ocupado', estado: estado() }); await new Promise((r) => setTimeout(r, 20));
    try { const ref = S.ref ||= await lerReferencia([...S.refs.values()]), { r, blobs } = await processar(f, ref, t.op); if (S !== s || f.tarefa !== t) continue; soltaRes(f); r.versao = Date.now(); r.opcoes = t.op; r.urls = Object.fromEntries(Object.entries(blobs).map(([k, b]) => [k, url(b)])); r.urls.baixar = r.urls.imagem; f.res = { r, blobs, ass, vm }; f.tarefa = null; }
    catch (e) { console.error(e.stack || e); if (f.tarefa === t) f.tarefa = { estado: 'erro', inicio: t.inicio, erro: /alloc|memory|Invalid typed array length/i.test(e.message) ? MEMORIA : e.message }; }
    diz({ tipo: 'livre' }); await new Promise((r) => setTimeout(r, 30)); } } finally { rodando = false; diz({ tipo: 'livre' }); }
}
let vez = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.tipo === 'ligar') { diz({ tipo: 'pronto' }); return; }
  vez = vez.then(async () => { const base = { tipo: 'resposta', id: m.id };
    try { const r = await atender(m); diz(r instanceof Blob ? { ...base, status: 200, mime: r.type, dados: r } : { ...base, status: 200, mime: 'application/json', json: r }); trabalhar(); }
    catch (e) { if (!e.status) console.error(e.stack || e); diz({ ...base, status: e.status || 500, mime: 'application/json', json: { erro: /alloc|memory/i.test(e.message) ? MEMORIA : e.message } }); } });
};
