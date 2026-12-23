// Cor de fotos: lê e grava JPG, PNG e TIFF sem perder perfil de cor, EXIF, DPI nem os 16 bits. Sem bibliotecas.
const u16 = (b, i, le) => le ? b[i] | b[i + 1] << 8 : b[i] << 8 | b[i + 1];
const u32 = (b, i, le) => (le ? b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24 : b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0;
const asc = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
const lat = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
export const juntar = (ps) => { const r = new Uint8Array(ps.reduce((a, p) => a + p.length, 0)); let i = 0; for (const p of ps) { r.set(p, i); i += p.length; } return r; };
const passar = async (dados, fluxo) => new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(fluxo)).arrayBuffer());
const inflar = (d) => passar(d, new DecompressionStream('deflate')), comprimir = (d) => passar(d, new CompressionStream('deflate'));
const LE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
function trocar16(b) { for (let i = 0; i + 1 < b.length; i += 2) { const t = b[i]; b[i] = b[i + 1]; b[i + 1] = t; } }

let T8;
export function crc32(b, c = 0) {
  if (!T8) { T8 = Array.from({ length: 8 }, () => new Uint32Array(256)); for (let n = 0; n < 256; n++) { let k = n; for (let j = 0; j < 8; j++) k = k & 1 ? 0xEDB88320 ^ (k >>> 1) : k >>> 1; T8[0][n] = k >>> 0; } for (let n = 0; n < 256; n++) for (let j = 1; j < 8; j++) T8[j][n] = T8[0][T8[j - 1][n] & 255] ^ (T8[j - 1][n] >>> 8); }
  const [a0, a1, a2, a3, a4, a5, a6, a7] = T8; c = ~c; let i = 0; const n = b.length;
  for (; i + 8 <= n; i += 8) { c ^= b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24; c = a7[c & 255] ^ a6[c >>> 8 & 255] ^ a5[c >>> 16 & 255] ^ a4[c >>> 24] ^ a3[b[i + 4]] ^ a2[b[i + 5]] ^ a1[b[i + 6]] ^ a0[b[i + 7]]; }
  for (; i < n; i++) c = a0[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

// nome do perfil ICC (é ele que decide sRGB, Display P3 ou Adobe RGB)
function nomePerfil(icc) {
  try {
    const n = u32(icc, 128);
    for (let i = 0; i < n; i++) {
      const p = 132 + 12 * i; if (asc(icc, p, 4) !== 'desc') continue;
      const d = icc.subarray(u32(icc, p + 4), u32(icc, p + 4) + u32(icc, p + 8));
      if (asc(d, 0, 4) === 'desc') return asc(d, 12, u32(d, 8)).split('\0')[0].trim();
      if (asc(d, 0, 4) === 'mluc') {
        const q = u32(d, 8), s = u32(d, 12), regs = Array.from({ length: q }, (_, j) => ({ l: asc(d, 16 + j * s, 2), p: asc(d, 18 + j * s, 2), t: u32(d, 20 + j * s), o: u32(d, 24 + j * s) }));
        const r = regs.find((x) => x.l === 'en' && x.p === 'US') || regs.find((x) => x.l === 'en') || regs[0];
        return new TextDecoder('utf-16be').decode(d.subarray(r.o, r.o + r.t)).replace(/\0+$/, '').trim();
      }
    }
    return '';
  } catch { return '?'; }
}

function exifInfo(e) {       // orientação e DPI (e começa em "II" ou "MM")
  const r = { orientacao: 1 }; try {
    const le = e[0] === 0x49, p = u32(e, 4, le), n = u16(e, p, le); let xr, yr, un = 2; const raz = (i) => { const o = u32(e, i + 8, le); return u32(e, o, le) / (u32(e, o + 4, le) || 1); };
    for (let i = 0; i < n; i++) { const q = p + 2 + 12 * i, t = u16(e, q, le); if (t === 0x112) r.orientacao = u16(e, q + 8, le); else if (t === 0x11A) xr = raz(q); else if (t === 0x11B) yr = raz(q); else if (t === 0x128) un = u16(e, q + 8, le); }
    if (xr && (un === 2 || un === 3)) { const k = un === 3 ? 2.54 : 1; r.dpi = [xr * k, (yr || xr) * k]; }
  } catch {} return r;
}

// ---------------------------------------------------------------- JPEG
async function lerJPEG(b) {
  // separa EXIF e ICC: sem eles o navegador entrega os números originais, sem girar nem converter a cor
  const partes = [b.subarray(0, 2)], icc = []; let i = 2, exif = null, dpi = null, comp = 3;
  while (i + 4 <= b.length) {
    if (b[i] !== 255) { i++; continue; } const m = b[i + 1]; if (m === 255) { i++; continue; } if (m === 0xDA || m === 0xD9) break; if (m === 1 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    const n = u16(b, i + 2), s = b.subarray(i, i + 2 + n), d = s.subarray(4); let fica = true;
    if (m === 0xE1) { fica = false; if (asc(d, 0, 6) === 'Exif\0\0' && !exif) exif = d.slice(6); }
    else if (m === 0xE2) { fica = false; if (asc(d, 0, 12) === 'ICC_PROFILE\0') icc.push([d[12], d.slice(14)]); }
    else if (m === 0xE0 && asc(d, 0, 5) === 'JFIF\0') { const x = u16(d, 8), y = u16(d, 10); if (x > 1) dpi = d[7] === 1 ? [x, y] : d[7] === 2 ? [x * 2.54, y * 2.54] : null; }
    else if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) comp = d[5];
    if (fica) partes.push(s); i += 2 + n;
  }
  partes.push(b.subarray(i));
  let bm; try { bm = await createImageBitmap(new Blob(partes, { type: 'image/jpeg' }), { colorSpaceConversion: 'none' }); } catch { throw new Error('não consegui ler este JPG (arquivo danificado?)'); }
  const w = bm.width, h = bm.height, px = new Uint8Array(w * h * 3), L = 2048, c = new OffscreenCanvas(Math.min(L, w), Math.min(L, h)), g = c.getContext('2d', { willReadFrequently: true });
  for (let y0 = 0; y0 < h; y0 += L) for (let x0 = 0; x0 < w; x0 += L) {
    const lw = Math.min(L, w - x0), lh = Math.min(L, h - y0); g.drawImage(bm, x0, y0, lw, lh, 0, 0, lw, lh); const d = g.getImageData(0, 0, lw, lh).data;
    for (let y = 0, k = 0; y < lh; y++) for (let o = ((y0 + y) * w + x0) * 3, f = o + lw * 3; o < f; o += 3, k += 4) { px[o] = d[k]; px[o + 1] = d[k + 1]; px[o + 2] = d[k + 2]; }
  }
  bm.close(); const e = exif ? exifInfo(exif) : { orientacao: 1 };
  icc.sort((a, c2) => a[0] - c2[0]);
  return { formato: 'JPEG', w, h, px, max: 255, bits: 8, alpha: null, exif, icc: icc.length && comp !== 4 ? juntar(icc.map((x) => x[1])) : null, dpi: dpi || e.dpi, orientacao: e.orientacao, avisos: comp === 4 ? ['JPEG em modo CMYK convertido para RGB'] : [] };
}

const QL = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99].concat(Array(32).fill(99));
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const hx = (s) => s.match(/../g).map((x) => parseInt(x, 16));
const DCL = [[0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], [...Array(12).keys()]], DCC = [[0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], [...Array(12).keys()]];
const ACL = [[0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125], hx('01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa')];
const ACC = [[0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 119], hx('0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa'.replace(/ /g, ''))];
const huff = ([ns, vs]) => { const c = new Uint32Array(256), t = new Uint8Array(256); let k = 0, v = 0; for (let l = 0; l < 16; l++) { for (let i = 0; i < ns[l]; i++) { c[vs[k]] = v++; t[vs[k++]] = l + 1; } v <<= 1; } return [c, t]; };

/** JPEG de qualidade alta sem reduzir a cor (4:4:4): o do navegador reduz. linha(y, buf) entrega RGB de 8 bits. */
export function gravarJPEG({ w, h, linha, q = 95, icc, exif, dpi }) {
  let o = new Uint8Array(Math.max(1 << 16, Math.round(w * h * 0.7))), n = 0; const cabe = (x) => { if (n + x > o.length) { const m = new Uint8Array(Math.round((o.length + x) * 1.5)); m.set(o.subarray(0, n)); o = m; } };
  const por = (a) => { cabe(a.length); o.set(a, n); n += a.length; }, seg = (m, d) => { por([255, m, d.length + 2 >> 8, d.length + 2 & 255]); por(d); };
  const es = q < 50 ? 5000 / q : 200 - q * 2, tab = (t) => t.map((v) => Math.max(1, Math.min(255, Math.floor((v * es + 50) / 100)))), tl = tab(QL), tc = tab(QC);
  por([255, 0xD8]); const dx = Math.round(dpi?.[0] || 0), dy = Math.round(dpi?.[1] || 0);
  seg(0xE0, [74, 70, 73, 70, 0, 1, 1, dx ? 1 : 0, (dx || 1) >> 8, (dx || 1) & 255, (dy || dx || 1) >> 8, (dy || dx || 1) & 255, 0, 0]);
  if (exif && exif.length < 65527) seg(0xE1, juntar([lat('Exif\0\0'), exif]));
  if (icc) { const M = 65519, k = Math.ceil(icc.length / M); for (let i = 0; i < k; i++) seg(0xE2, juntar([lat('ICC_PROFILE\0'), [i + 1, k], icc.subarray(i * M, (i + 1) * M)])); }
  seg(0xDB, [0, ...ZZ.map((i) => tl[i])]); seg(0xDB, [1, ...ZZ.map((i) => tc[i])]);
  seg(0xC0, [8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]);
  for (const [i, t] of [[0, DCL], [0x10, ACL], [1, DCC], [0x11, ACC]]) seg(0xC4, [i, ...t[0], ...t[1]]);
  seg(0xDA, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]);
  const A = [1, 1.387039845, 1.306562965, 1.175875602, 1, 0.785694958, 0.541196100, 0.275899379], inv = (t) => Float32Array.from(t, (v, i) => 1 / (v * A[i >> 3] * A[i & 7] * 8)), il = inv(tl), ic = inv(tc);
  const H = [huff(DCL), huff(ACL), huff(DCC), huff(ACC)], B = new Float64Array(64), Z = new Int32Array(64), dc = [0, 0, 0]; let ac = 0, nb = 0;
  const bits = (v, k) => { ac = (ac << k) | v; nb += k; while (nb >= 8) { const x = ac >>> (nb - 8) & 255; o[n++] = x; if (x === 255) o[n++] = 0; nb -= 8; } ac &= (1 << nb) - 1; };
  const dct = (d, p, s) => {
    const t0 = d[p] + d[p + 7 * s], t7 = d[p] - d[p + 7 * s], t1 = d[p + s] + d[p + 6 * s], t6 = d[p + s] - d[p + 6 * s], t2 = d[p + 2 * s] + d[p + 5 * s], t5 = d[p + 2 * s] - d[p + 5 * s], t3 = d[p + 3 * s] + d[p + 4 * s], t4 = d[p + 3 * s] - d[p + 4 * s];
    const a0 = t0 + t3, a3 = t0 - t3, a1 = t1 + t2, a2 = t1 - t2, z1 = (a2 + a3) * 0.7071067811865476; d[p] = a0 + a1; d[p + 4 * s] = a0 - a1; d[p + 2 * s] = a3 + z1; d[p + 6 * s] = a3 - z1;
    const b0 = t4 + t5, b1 = t5 + t6, b2 = t6 + t7, z5 = (b0 - b2) * 0.3826834323650898, z2 = 0.5411961001461969 * b0 + z5, z4 = 1.3065629648763766 * b2 + z5, z3 = b1 * 0.7071067811865476, z11 = t7 + z3, z13 = t7 - z3;
    d[p + 5 * s] = z13 + z2; d[p + 3 * s] = z13 - z2; d[p + s] = z11 + z4; d[p + 7 * s] = z11 - z4;
  };
  const W = Math.ceil(w / 8) * 8, P = [0, 1, 2].map(() => new Float32Array(W * 8)), lin = new Uint8Array(w * 3);
  for (let y0 = 0; y0 < h; y0 += 8) {
    for (let j = 0; j < 8; j++) {
      if (y0 + j < h) linha(y0 + j, lin);
      for (let x = 0, k = j * W; x < W; x++, k++) { const i = Math.min(x, w - 1) * 3, r = lin[i], g = lin[i + 1], b = lin[i + 2]; P[0][k] = Math.round(0.299 * r + 0.587 * g + 0.114 * b) - 128; P[1][k] = Math.round(-0.168735892 * r - 0.331264108 * g + 0.5 * b); P[2][k] = Math.round(0.5 * r - 0.418687589 * g - 0.081312411 * b); if (P[1][k] > 127) P[1][k] = 127; if (P[2][k] > 127) P[2][k] = 127; }
    }
    cabe(W / 8 * 3 * 420);
    for (let x0 = 0; x0 < W; x0 += 8) for (let c = 0; c < 3; c++) {
      const p = P[c], iq = c ? ic : il, [DV, DT] = H[c ? 2 : 0], [AV, AT] = H[c ? 3 : 1];
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) B[j * 8 + i] = p[j * W + x0 + i];
      for (let j = 0; j < 8; j++) dct(B, j * 8, 1); for (let i = 0; i < 8; i++) dct(B, i, 8);
      let fim = 0; for (let k = 0; k < 64; k++) { const z = ZZ[k], v = B[z] * iq[z]; if ((Z[k] = v < 0 ? -Math.floor(0.5 - v) : Math.floor(v + 0.5)) !== 0) fim = k; }
      let d = Z[0] - dc[c]; dc[c] = Z[0]; let a = Math.abs(d), s = 32 - Math.clz32(a); bits(DV[s], DT[s]); if (s) bits(d < 0 ? d + (1 << s) - 1 : d, s);
      let z = 0; for (let k = 1; k <= fim; k++) { d = Z[k]; if (!d) { z++; continue; } while (z > 15) { bits(AV[0xF0], AT[0xF0]); z -= 16; } s = 32 - Math.clz32(d < 0 ? -d : d); const u = z << 4 | s; bits(AV[u], AT[u]); bits(d < 0 ? d + (1 << s) - 1 : d, s); z = 0; }
      if (fim < 63) bits(AV[0], AT[0]);
    }
  }
  if (nb) bits((1 << (8 - nb)) - 1, 8 - nb); por([255, 0xD9]); return new Blob([o.subarray(0, n)], { type: 'image/jpeg' });
}

// ---------------------------------------------------------------- PNG
function desfiltrar(r, a, f, bpp) {     // r: linha atual, a: anterior
  const n = r.length; let i;
  if (f === 1) for (i = bpp; i < n; i++) r[i] += r[i - bpp];
  else if (f === 2) for (i = 0; i < n; i++) r[i] += a[i];
  else if (f === 3) for (i = 0; i < n; i++) r[i] += ((i >= bpp ? r[i - bpp] : 0) + a[i]) >> 1;
  else if (f === 4) for (i = 0; i < n; i++) { const x = i >= bpp ? r[i - bpp] : 0, y = a[i], z = i >= bpp ? a[i - bpp] : 0, p = x + y - z, q = Math.abs(p - x), s = Math.abs(p - y), t = Math.abs(p - z); r[i] += q <= s && q <= t ? x : s <= t ? y : z; }
}
async function lerPNG(b) {
  let i = 8, w, h, prof, tipo, entre, pal, trns, icc = null, dpi = null; const id = [];
  while (i + 8 <= b.length) { const n = u32(b, i), t = asc(b, i + 4, 4), d = b.subarray(i + 8, i + 8 + n); i += 12 + n;
    if (t === 'IHDR') { w = u32(d, 0); h = u32(d, 4); prof = d[8]; tipo = d[9]; entre = d[12]; } else if (t === 'IDAT') id.push(d); else if (t === 'PLTE') pal = d; else if (t === 'tRNS') trns = d;
    else if (t === 'iCCP') { try { icc = await inflar(d.subarray(d.indexOf(0) + 2)); } catch {} } else if (t === 'pHYs' && d[8] === 1) dpi = [u32(d, 0) * 0.0254, u32(d, 4) * 0.0254]; else if (t === 'IEND') break; }
  if (!w) throw new Error('não consegui ler este PNG');
  const can = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo], N = prof === 16 ? Uint16Array : Uint8Array, M = prof === 16 ? 65535 : 255, px = new N(w * h * 3), temA = tipo === 4 || tipo === 6 || !!trns, alpha = temA ? new N(w * h) : null;
  const bppB = Math.max(1, can * prof >> 3), kGray = prof < 8 ? 255 / ((1 << prof) - 1) : 1, tv = trns && tipo !== 3 ? [0, 1, 2].map((k) => u16(trns, k * 2)) : null;
  const por = (r, y, xs, dx, n) => { for (let k = 0; k < n; k++) { const o = y * w + xs + k * dx, v = (c) => { if (prof === 8) return r[k * can + c]; if (prof === 16) { const p = (k * can + c) * 2; return r[p] << 8 | r[p + 1]; } const bit = k * prof; return r[bit >> 3] >> (8 - prof - (bit & 7)) & ((1 << prof) - 1); }; let R, G, B, A = M;
    if (tipo === 3) { const q = v(0); R = pal[q * 3]; G = pal[q * 3 + 1]; B = pal[q * 3 + 2]; A = trns ? trns[q] ?? 255 : 255; } else if (tipo === 0 || tipo === 4) { const g = v(0); if (tv && g === tv[0]) A = 0; R = G = B = g * kGray; if (tipo === 4) A = v(1); } else { R = v(0); G = v(1); B = v(2); if (tipo === 6) A = v(3); else if (tv && R === tv[0] && G === tv[1] && B === tv[2]) A = 0; }
    px[o * 3] = R; px[o * 3 + 1] = G; px[o * 3 + 2] = B; if (alpha) alpha[o] = A; } };
  const passes = entre ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]], linhas = [];
  for (const [x, y, dx, dy] of passes) { const n = Math.ceil((w - x) / dx); if (n > 0) for (let yy = y; yy < h; yy += dy) linhas.push(entre ? [yy, x, dx, n, yy === y] : null); if (!entre) break; }
  const tamDe = (n) => Math.ceil(n * can * prof / 8); let li = 0, falta = -1, buf = null, ant = null, f = 0, pos = 0;
  const leitor = new Blob(id).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  try { for (;;) { const { done, value: c } = await leitor.read(); if (done) break; let k = 0;
    while (k < c.length && li < linhas.length) { const [y, x, dx, n, nova] = linhas[li] || [li, 0, 1, w, li === 0];
      if (falta < 0) { f = c[k++]; falta = tamDe(n); pos = 0; const v = nova || !ant ? new Uint8Array(falta) : ant; ant = nova ? v : buf || v; buf = nova || v === ant ? new Uint8Array(falta) : v; }
      const q = Math.min(falta, c.length - k); if (q > 0) { buf.set(c.subarray(k, k + q), pos); pos += q; k += q; falta -= q; }
      if (falta === 0) { desfiltrar(buf, ant, f, bppB); por(buf, y, x, dx, n); li++; falta = -1; } } } } catch (e) { if (li < linhas.length * 0.5) throw new Error('PNG danificado'); }
  return { formato: 'PNG', w, h, px, max: M, bits: prof === 16 ? 16 : 8, alpha, icc, dpi, exif: null, orientacao: 1, avisos: [] };
}
const bloco = (t, d) => { const r = new Uint8Array(d.length + 12), v = new DataView(r.buffer); v.setUint32(0, d.length); r.set(lat(t), 4); r.set(d, 8); v.setUint32(d.length + 8, crc32(r.subarray(4, d.length + 8))); return r; };
/** linha(y, buf) entrega os canais intercalados, em 8 ou 16 bits. */
export async function gravarPNG({ w, h, canais, bits, linha, icc, dpi }) {
  const bpp = canais * bits / 8, n = w * bpp, amostras = bits === 16 ? new Uint16Array(w * canais) : new Uint8Array(w * canais), cru = new Uint8Array(amostras.buffer); let ant = new Uint8Array(n), at = new Uint8Array(n), y = 0;
  const T = [1, 2, 4].map((f) => { const r = new Uint8Array(n + 1); r[0] = f; return r; });
  const fonte = new ReadableStream({ pull(c) { if (y >= h) { c.close(); return; } const P = [], ate = Math.min(h, y + Math.max(1, Math.ceil(400000 / n)));
    for (; y < ate; y++) { linha(y, amostras); at.set(cru); if (bits === 16 && LE) trocar16(at); let s0 = 0, s1 = 0, s2 = 0; const [a, b, p] = T;
      for (let i = 0; i < n; i++) { const v = at[i], x = i >= bpp ? at[i - bpp] : 0, u = ant[i], z = i >= bpp ? ant[i - bpp] : 0, q = x + u - z, d1 = Math.abs(q - x), d2 = Math.abs(q - u), d3 = Math.abs(q - z); let e = a[i + 1] = v - x; s0 += e > 127 || e < -128 ? 0 : 0; e = a[i + 1]; s0 += e > 127 ? 256 - e : e; b[i + 1] = v - u; e = b[i + 1]; s1 += e > 127 ? 256 - e : e; p[i + 1] = v - (d1 <= d2 && d1 <= d3 ? x : d2 <= d3 ? u : z); e = p[i + 1]; s2 += e > 127 ? 256 - e : e; }
      P.push((s0 <= s1 && s0 <= s2 ? a : s1 <= s2 ? b : p).slice()); const t = ant; ant = at; at = t; } c.enqueue(juntar(P)); } });
  const cab = new Uint8Array(13), v = new DataView(cab.buffer); v.setUint32(0, w); v.setUint32(4, h); cab[8] = bits; cab[9] = canais === 4 ? 6 : 2;
  const S = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab)]; if (icc) S.push(bloco('iCCP', juntar([lat('ICC Profile\0\0'), await comprimir(icc)])));
  if (dpi) { const d = new Uint8Array(9), q = new DataView(d.buffer); q.setUint32(0, Math.round(dpi[0] / 0.0254)); q.setUint32(4, Math.round(dpi[1] / 0.0254)); d[8] = 1; S.push(bloco('pHYs', d)); }
  const l = fonte.pipeThrough(new CompressionStream('deflate')).getReader(); let ac = [], t = 0; const solta = () => { if (t) S.push(bloco('IDAT', juntar(ac))); ac = []; t = 0; };
  for (;;) { const { done, value } = await l.read(); if (done) break; ac.push(value); t += value.length; if (t > 1 << 20) solta(); } solta(); S.push(bloco('IEND', new Uint8Array(0)));
  return new Blob(S, { type: 'image/png' });
}

// ---------------------------------------------------------------- TIFF
function lzw(b, tam) {
  const o = new Uint8Array(tam), ini = new Int32Array(4097), len = new Int32Array(4097); let n = 0, prox = 258, k = 9, ac = 0, nb = 0, ant = -1, pa = 0, la = 0;
  for (let i = 0; n < tam;) { while (nb < k && i < b.length) { ac = (ac << 8 | b[i++]) & 0xFFFFFFF; nb += 8; } if (nb < k) break; const c = ac >>> (nb - k) & ((1 << k) - 1); nb -= k; if (c === 257) break; if (c === 256) { prox = 258; k = 9; ant = -1; continue; }
    const p = n; if (c < 256) o[n++] = c; else if (c < prox) { const s = ini[c]; for (let j = 0; j < len[c] && n < tam; j++) o[n++] = o[s + j]; } else { for (let j = 0; j < la && n < tam; j++) o[n++] = o[pa + j]; if (n < tam) o[n++] = o[pa]; }
    if (ant >= 0 && prox < 4096) { ini[prox] = pa; len[prox++] = la + 1; } ant = c; pa = p; la = n - p; if (prox >= (1 << k) - 1 && k < 12) k++; }
  return o;
}
function packbits(b, tam) { const o = new Uint8Array(tam); let n = 0, i = 0; while (n < tam && i < b.length) { const c = b[i++]; if (c < 128) { o.set(b.subarray(i, Math.min(i + c + 1, i + tam - n)), n); n += c + 1; i += c + 1; } else if (c > 128) { o.fill(b[i++], n, n + 257 - c); n += 257 - c; } } return o; }
async function lerTIFF(b) {
  const le = b[0] === 0x49; if (u16(b, 2, le) !== 42) throw new Error('este tipo de TIFF (BigTIFF) não é aceito; salve como TIFF comum');
  const p = u32(b, 4, le), n = u16(b, p, le), T = {}, TAM = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
  for (let i = 0; i < n; i++) { const q = p + 2 + 12 * i, t = u16(b, q, le), ty = u16(b, q + 2, le), c = u32(b, q + 4, le), tt = (TAM[ty] || 1) * c, o = tt <= 4 ? q + 8 : u32(b, q + 8, le); T[t] = ty === 1 || ty === 7 || ty === 2 ? b.subarray(o, o + c) : Array.from({ length: c }, (_, j) => ty === 3 ? u16(b, o + 2 * j, le) : ty === 5 ? u32(b, o + 8 * j, le) / (u32(b, o + 8 * j + 4, le) || 1) : u32(b, o + 4 * j, le)); }
  const g = (t, d) => T[t]?.[0] ?? d, w = g(256), h = g(257), prof = g(258, 1), comp = g(259, 1), foto = g(262, 2), can = g(277, 1), sep = g(284, 1) === 2, pred = g(317, 1), fmt = g(339, 1);
  if (![8, 16, 32].includes(prof) || (prof === 32 && fmt !== 3)) throw new Error(`TIFF de ${prof} bits por canal não é aceito (use 8 ou 16)`);
  if (![0, 1, 2, 3].includes(foto)) throw new Error('TIFF em CMYK ou Lab não é aceito; converta para RGB'); if (![1, 5, 8, 32946, 32773].includes(comp)) throw new Error('compactação de TIFF não aceita; salve com LZW, ZIP ou sem compactação');
  const bl = !!T[322], bw = bl ? g(322) : w, bh = bl ? g(323) : Math.min(g(278, h), h), of = T[bl ? 324 : 273], tm = T[bl ? 325 : 279], nx = Math.ceil(w / bw), ny = Math.ceil(h / bh), cb = sep ? 1 : can, by = prof / 8;
  const N = prof === 8 ? Uint8Array : Uint16Array, M = prof === 8 ? 255 : 65535, px = new N(w * h * 3), temA = can === 4 || can === 2, alpha = temA ? new N(w * h) : null, cinza = can < 3, pal = foto === 3 ? T[320] : null, F = prof === 32 ? new Float32Array(w * h * 3) : null; let fmax = 0;
  for (let k = 0; k < of.length; k++) { const pl = sep ? Math.floor(k / (nx * ny)) : 0, kk = sep ? k % (nx * ny) : k, x0 = kk % nx * bw, y0 = Math.floor(kk / nx) * bh, lh = bl ? bh : Math.min(bh, h - y0), tam = bw * lh * cb * by, cr = b.subarray(of[k], of[k] + tm[k]);
    const d = comp === 1 ? cr.slice() : comp === 5 ? lzw(cr, tam) : comp === 32773 ? packbits(cr, tam) : await inflar(cr), rb = bw * cb * by;
    if (prof > 8 && le !== LE && !(prof === 32 && pred === 3)) { if (prof === 16) trocar16(d); else for (let i = 0; i + 3 < d.length; i += 4) { let t = d[i]; d[i] = d[i + 3]; d[i + 3] = t; t = d[i + 1]; d[i + 1] = d[i + 2]; d[i + 2] = t; } }
    if (pred === 3 && prof === 32) throw new Error('TIFF de 32 bits com este preditor não é aceito; salve em 16 bits');
    const v = prof === 8 ? d : prof === 16 ? new Uint16Array(d.buffer, d.byteOffset, d.length >> 1) : new Float32Array(d.buffer, d.byteOffset, d.length >> 2);
    if (pred === 2) for (let y = 0; y < lh; y++) for (let i = y * bw * cb + cb, f = (y + 1) * bw * cb; i < f; i++) v[i] += v[i - cb];
    for (let y = 0; y < lh && y0 + y < h; y++) for (let x = 0; x < bw && x0 + x < w; x++) { const i = (y * bw + x) * cb, o = (y0 + y) * w + x0 + x;
      if (F) { for (let c = 0; c < 3; c++) if (!sep || pl === c) { const q = v[i + (sep || cinza ? 0 : c)]; F[o * 3 + c] = q; if (q > fmax) fmax = q; } continue; }
      if (pal) { const q = v[i]; for (let c = 0; c < 3; c++) px[o * 3 + c] = prof === 8 ? pal[q + c * 256] >> 8 : pal[q + c * 65536]; }
      else if (cinza) { if (pl === 0) px[o * 3] = px[o * 3 + 1] = px[o * 3 + 2] = foto === 0 ? M - v[i] : v[i]; if (temA && (sep ? pl === 1 : true)) alpha[o] = v[i + (sep ? 0 : 1)]; }
      else if (sep) { if (pl < 3) px[o * 3 + pl] = v[i]; else if (pl === 3 && alpha) alpha[o] = v[i]; } else { px[o * 3] = v[i]; px[o * 3 + 1] = v[i + 1]; px[o * 3 + 2] = v[i + 2]; if (alpha) alpha[o] = v[i + 3]; } } }
  if (F) for (let i = 0; i < F.length; i++) px[i] = Math.max(0, Math.min(1, F[i] / (fmax || 1))) * 65535;
  const un = g(296, 2), k = un === 3 ? 2.54 : 1, dpi = T[282] && un > 1 ? [g(282) * k, g(283, g(282)) * k] : null;
  return { formato: 'TIFF', w, h, px, max: M, bits: prof === 8 ? 8 : 16, alpha, icc: T[34675] ? Uint8Array.from(T[34675]) : null, dpi, exif: null, orientacao: g(274, 1), avisos: F ? ['tipo float32 salvo como 16 bits'] : [] };
}
export async function gravarTIFF({ w, h, canais, bits, linha, icc, dpi, orientacao = 1 }) {
  const lp = Math.max(1, Math.ceil(4e6 / (w * canais * bits / 8))), S = [], N = bits === 16 ? Uint16Array : Uint8Array; let pos = 8; const of = [], tm = [];
  for (let y0 = 0; y0 < h; y0 += lp) { const n = Math.min(lp, h - y0), d = new N(w * n * canais), L = w * canais; for (let y = 0; y < n; y++) { const r = d.subarray(y * L, (y + 1) * L); linha(y0 + y, r); for (let i = L - 1; i >= canais; i--) r[i] -= r[i - canais]; } let c = await comprimir(new Uint8Array(d.buffer)); of.push(pos); tm.push(c.length); if (c.length & 1) c = juntar([c, [0]]); pos += c.length; S.push(c); }
  const E = [], ex = []; let xp; const add = (t, ty, v) => E.push([t, ty, v]); // tipos: 3 curto, 4 longo, 5 razão, 7 bytes
  add(256, 4, [w]); add(257, 4, [h]); add(258, 3, Array(canais).fill(bits)); add(259, 3, [8]); add(262, 3, [2]); add(273, 4, of); add(274, 3, [orientacao]); add(277, 3, [canais]); add(278, 4, [lp]); add(279, 4, tm);
  if (dpi) { add(282, 5, [dpi[0]]); add(283, 5, [dpi[1]]); } add(284, 3, [1]); if (dpi) add(296, 3, [2]); add(317, 3, [2]); if (canais === 4) add(338, 3, [2]); if (icc) add(34675, 7, icc);
  xp = pos + 2 + E.length * 12 + 4; const ifd = new Uint8Array(2 + E.length * 12 + 4), v = new DataView(ifd.buffer); v.setUint16(0, E.length, LE);
  E.forEach(([t, ty, a], i) => { const q = 2 + i * 12, tb = { 3: 2, 4: 4, 5: 8, 7: 1 }[ty] * a.length, d = tb <= 4 ? null : new Uint8Array(tb + (tb & 1)), dv = d ? new DataView(d.buffer) : v, o = d ? 0 : q + 8; v.setUint16(q, t, LE); v.setUint16(q + 2, ty, LE); v.setUint32(q + 4, a.length, LE);
    if (ty === 7) d.set(a); else a.forEach((x, j) => { if (ty === 3) dv.setUint16(o + 2 * j, x, LE); else if (ty === 4) dv.setUint32(o + 4 * j, x, LE); else { dv.setUint32(o + 8 * j, Math.round(x * 1000), LE); dv.setUint32(o + 8 * j + 4, 1000, LE); } }); if (d) { v.setUint32(q + 8, xp, LE); xp += d.length; ex.push(d); } });
  const cab = new Uint8Array(8), cv = new DataView(cab.buffer); cab[0] = cab[1] = LE ? 0x49 : 0x4D; cv.setUint16(2, 42, LE); cv.setUint32(4, pos, LE);
  return new Blob([cab, ...S, ifd, ...ex], { type: 'image/tiff' });
}

export async function abrir(blob, nome) {
  const b = new Uint8Array(await blob.arrayBuffer()); let r;
  if (b[0] === 0xFF && b[1] === 0xD8) r = await lerJPEG(b); else if (u32(b, 0) === 0x89504E47) r = await lerPNG(b); else if (/^(II|MM)$/.test(asc(b, 0, 2))) r = await lerTIFF(b); else throw new Error('formato não suportado (use JPG, PNG ou TIFF)');
  r.nome = nome; r.descricao = r.icc ? nomePerfil(r.icc) : ''; return r;
}
