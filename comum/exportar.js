// Exportação dos estúdios: imagem (PNG/JPG/WebP), vídeo (MP4 quadro a quadro ou WebM), GIF e SVG.
import { h, baixar, aviso, gravarVideo } from './estudio.js';
import { TelaGfx } from './motor.js';

const par = (v) => Math.max(2, Math.round(v / 2) * 2);
export function dimensoes(W, H, lado) { const k = lado / Math.min(W, H); return [par(W * k), par(H * k)]; }

function carregarScript(src, global) {
  return new Promise((ok, erro) => {
    if (window[global]) return ok();
    const s = document.createElement('script'); s.src = src;
    s.onload = () => (window[global] ? ok() : erro(new Error('Biblioteca de vídeo não carregou.')));
    s.onerror = () => erro(new Error('Sem internet para carregar o codificador de MP4.'));
    document.head.append(s);
  });
}

function telaDe(W, H, w, hh) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const ctx = c.getContext('2d');
  return { c, ctx, g: () => new TelaGfx(ctx, W, H, w / W) };
}

export async function imagem({ W, H, desenhar, t, formato = 'png', lado = 1080 }) {
  const [w, hh] = dimensoes(W, H, lado), T = telaDe(W, H, w, hh);
  desenhar(T.g(), t);
  const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[formato];
  return new Promise((ok) => T.c.toBlob((b) => ok(b), mime, 0.95));
}

// MP4 H.264 quadro a quadro (WebCodecs + mp4-muxer); se o navegador não tiver, cai para WebM em tempo real
export async function video({ W, H, desenhar, duracao, fps = 30, lado = 1080, formato = 'mp4', aoProgresso, cancelado }) {
  const [w, hh] = dimensoes(W, H, lado), n = Math.max(1, Math.round(duracao * fps));
  if (formato === 'mp4' && 'VideoEncoder' in window) {
    try {
      await carregarScript('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.min.js', 'Mp4Muxer');
      const bitrate = Math.round(w * hh * fps * 0.16);
      let config = null;
      for (const codec of ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d0034', 'avc1.42003e']) {
        const c = { codec, width: w, height: hh, bitrate, framerate: fps, avc: { format: 'avc' } };
        try { if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch { /* tenta o próximo */ }
      }
      if (config) {
        const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
        const mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: hh, frameRate: fps }, fastStart: 'in-memory' });
        let falha = null;
        const enc = new VideoEncoder({ output: (ch, meta) => mux.addVideoChunk(ch, meta), error: (e) => { falha = e; } });
        enc.configure(config);
        const T = telaDe(W, H, w, hh);
        for (let i = 0; i < n; i++) {
          if (cancelado?.()) { enc.close(); return null; }
          if (falha) throw falha;
          desenhar(T.g(), (i / n) * duracao);
          const vf = new VideoFrame(T.c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
          enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
          aoProgresso?.(i / n);
          if (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
          else if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
        }
        await enc.flush(); mux.finalize();
        return { blob: new Blob([mux.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
      }
    } catch (e) { console.warn('MP4 quadro a quadro indisponível:', e); }
  }
  const r = await gravarVideo({ largura: w, altura: hh, duracao, fps, formato, aoProgresso,
    desenhar: (ctx, t) => desenhar(new TelaGfx(ctx, W, H, w / W), t) });
  return r;
}

// ---------------------------------------------------------------- GIF (codificador próprio)
function paleta(dados) {
  // cores agrupadas em 15 bits; fica com as 256 mais frequentes e mapeia cada grupo para a mais próxima
  const cont = new Uint32Array(32768);
  for (let i = 0; i < dados.length; i += 4 * 3) cont[((dados[i] >> 3) << 10) | ((dados[i + 1] >> 3) << 5) | (dados[i + 2] >> 3)]++;
  const usados = []; for (let k = 0; k < 32768; k++) if (cont[k]) usados.push(k);
  usados.sort((a, b) => cont[b] - cont[a]);
  const top = usados.slice(0, 256);
  const pal = top.map((k) => [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4]);
  while (pal.length < 2) pal.push([0, 0, 0]);
  const mapa = new Int16Array(32768).fill(-1);
  const indice = (k) => {
    if (mapa[k] >= 0) return mapa[k];
    const r = ((k >> 10) & 31) * 8 + 4, g = ((k >> 5) & 31) * 8 + 4, b = (k & 31) * 8 + 4; let bi = 0, bd = Infinity;
    for (let i = 0; i < pal.length; i++) { const d = (pal[i][0] - r) ** 2 + (pal[i][1] - g) ** 2 + (pal[i][2] - b) ** 2; if (d < bd) { bd = d; bi = i; } }
    return (mapa[k] = bi);
  };
  return { pal, indice };
}
function lzw(ind, minimo, out) {
  const limpar = 1 << minimo, fim = limpar + 1;
  let tam = minimo + 1, prox = fim + 1, buf = 0, nb = 0; const dic = new Map(), bloco = [];
  const emite = (c) => { buf |= c << nb; nb += tam; while (nb >= 8) { bloco.push(buf & 255); buf >>>= 8; nb -= 8; } };
  emite(limpar);
  let atual = ind[0];
  for (let i = 1; i < ind.length; i++) {
    const k = ind[i], chave = (atual << 8) | k, achou = dic.get(chave);
    if (achou !== undefined) { atual = achou; continue; }
    emite(atual);
    if (prox === 4096) { emite(limpar); dic.clear(); tam = minimo + 1; prox = fim + 1; }
    else { if (prox >= 1 << tam) tam++; dic.set(chave, prox++); }
    atual = k;
  }
  emite(atual); emite(fim); if (nb > 0) bloco.push(buf & 255);
  out.push(minimo);
  for (let i = 0; i < bloco.length; i += 255) { const p = bloco.slice(i, i + 255); out.push(p.length, ...p); }
  out.push(0);
}
export async function gif({ W, H, desenhar, duracao, fps = 15, lado = 540, aoProgresso, cancelado }) {
  const [w, hh] = dimensoes(W, H, lado), n = Math.max(1, Math.round(duracao * fps)), T = telaDe(W, H, w, hh);
  const out = [], b16 = (v) => out.push(v & 255, (v >> 8) & 255), atraso = Math.round(100 / fps);
  for (const ch of 'GIF89a') out.push(ch.charCodeAt(0));
  b16(w); b16(hh); out.push(0x70, 0, 0);
  out.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (let f = 0; f < n; f++) {
    if (cancelado?.()) return null;
    desenhar(T.g(), (f / n) * duracao);
    const px = T.ctx.getImageData(0, 0, w, hh).data, { pal, indice } = paleta(px);
    let bits = 1; while (1 << bits < pal.length) bits++;
    const ind = new Uint8Array(w * hh);
    for (let i = 0, j = 0; i < px.length; i += 4, j++) ind[j] = indice(((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3));
    out.push(0x21, 0xf9, 4, 0x04, atraso & 255, atraso >> 8, 0, 0);
    out.push(0x2c); b16(0); b16(0); b16(w); b16(hh); out.push(0x80 | (bits - 1));
    for (let i = 0; i < 1 << bits; i++) { const c = pal[i] || [0, 0, 0]; out.push(c[0], c[1], c[2]); }
    lzw(ind, Math.max(2, bits), out);
    aoProgresso?.(f / n);
    if (f % 2 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  out.push(0x3b);
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

// ---------------------------------------------------------------- sequência de PNGs com transparência (zip sem compressão)
const TAB = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = TAB[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zipar(arquivos) {
  const partes = [], central = []; let pos = 0;
  for (const { nome, dados } of arquivos) {
    const n = new TextEncoder().encode(nome), crc = crc32(dados), comum = (v) => { v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(8, 0x21, true); v.setUint32(10, crc, true); v.setUint32(14, dados.length, true); v.setUint32(18, dados.length, true); v.setUint16(22, n.length, true); };
    const a = new Uint8Array(30), va = new DataView(a.buffer); va.setUint32(0, 0x04034b50, true); comum(new DataView(a.buffer, 4));
    const c = new Uint8Array(46), vc = new DataView(c.buffer); vc.setUint32(0, 0x02014b50, true); vc.setUint16(4, 20, true); comum(new DataView(c.buffer, 6)); vc.setUint32(42, pos, true);
    partes.push(a, n, dados); central.push(c, n); pos += 30 + n.length + dados.length;
  }
  const tam = central.reduce((s, x) => s + x.length, 0), f = new Uint8Array(22), vf = new DataView(f.buffer);
  vf.setUint32(0, 0x06054b50, true); vf.setUint16(8, arquivos.length, true); vf.setUint16(10, arquivos.length, true); vf.setUint32(12, tam, true); vf.setUint32(16, pos, true);
  return new Blob([...partes, ...central, f], { type: 'application/zip' });
}
export async function sequencia({ W, H, nome, desenharVazado, duracao, fps = 30, lado = 1080, aoProgresso, cancelado }) {
  const [w, hh] = dimensoes(W, H, lado), n = Math.max(1, Math.round(duracao * fps)), T = telaDe(W, H, w, hh), arq = [];
  for (let f = 0; f < n; f++) {
    if (cancelado?.()) return null;
    desenharVazado(T.g(), (f / n) * duracao);
    const b = await new Promise((ok) => T.c.toBlob(ok, 'image/png'));
    arq.push({ nome: `${nome}_${String(f).padStart(4, '0')}.png`, dados: new Uint8Array(await b.arrayBuffer()) }); aoProgresso?.(f / n);
  }
  return zipar(arq);
}

// ---------------------------------------------------------------- janela de exportação
// cfg: { nome, W, H, duracao, t, desenhar(g, t), svgQuadro(t) → texto, svgLimpo?() → texto }
const LS = 'estudio.exportar';
export function abrirExportacao(cfg) {
  let pref = {}; try { pref = JSON.parse(localStorage.getItem(LS) || '{}'); } catch { /* sem preferência */ }
  const st = { aba: pref.aba || 'video', img: pref.img || 'png', imgLado: pref.imgLado || 1080, vid: pref.vid || 'mp4', vidLado: pref.vidLado || 1080, fps: pref.fps || 30, gifLado: pref.gifLado || 540, gifFps: pref.gifFps || 15, svg: pref.svg || 'quadro' };
  const salvar = () => { try { localStorage.setItem(LS, JSON.stringify(st)); } catch { /* ignora */ } };
  let ocupado = false, cancelar = false;
  const seg = (opcoes, chave, depois) => {
    const el = h('div', { class: 'seg' });
    for (const [v, rot] of opcoes) el.append(h('button', { type: 'button', class: String(st[chave]) === String(v) ? 'on' : '', onclick: () => { st[chave] = v; salvar(); montar(); depois?.(); } }, rot));
    return el;
  };
  const linha = (rot, el) => h('div', { class: 'campo' }, h('label', {}, rot), el);
  const corpo = h('div', { class: 'exp-corpo' }), resumo = h('div', { class: 'exp-resumo' });
  const barra = h('div', { class: 'progresso', hidden: true }, h('i')), msg = h('p', { class: 'nota exp-msg' });
  const btIr = h('button', { class: 'btn prim bloco', onclick: () => exportar() }, 'Exportar');
  const abas = h('div', { class: 'seg exp-abas' });
  const fechar = () => { if (ocupado) { cancelar = true; return; } modal.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') fechar(); };
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) fechar(); } },
    h('div', { class: 'folha', role: 'dialog', 'aria-label': 'Exportar' },
      h('h2', {}, 'Exportar', h('button', { title: 'Fechar (Esc)', onclick: fechar }, '✕')), abas, corpo, resumo, barra, msg, btIr));
  function montar() {
    // parado (sem animação): só imagem e SVG
    const ABAS = cfg.parado ? [['imagem', 'Imagem'], ['svg', 'SVG']] : [['imagem', 'Imagem'], ['video', 'Vídeo'], ['gif', 'GIF'], ['svg', 'SVG']];
    if (!ABAS.some(([v]) => v === st.aba)) st.aba = 'imagem';
    abas.replaceChildren(...ABAS.map(([v, r]) =>
      h('button', { type: 'button', class: st.aba === v ? 'on' : '', onclick: () => { st.aba = v; salvar(); montar(); } }, r)));
    corpo.replaceChildren();
    let dims = '';
    if (st.vid === 'seq' && !cfg.transparente) st.vid = 'mp4';
    if (st.aba === 'imagem') {
      corpo.append(linha('Formato', seg([['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']], 'img')), linha('Tamanho', seg([[1080, '1080'], [1440, '2K'], [2160, '4K']], 'imgLado')));
      dims = dimensoes(cfg.W, cfg.H, st.imgLado).join(' × ') + ' · ' + st.img.toUpperCase() + ' · quadro atual';
      btIr.textContent = 'Exportar ' + st.img.toUpperCase();
    } else if (st.aba === 'video') {
      corpo.append(linha('Formato', seg([['mp4', 'MP4 (H.264)'], ['webm', 'WebM'], ...(cfg.transparente ? [['seq', 'PNGs sem fundo']] : [])], 'vid')), linha('Tamanho', seg([[1080, '1080'], [1440, '2K']], 'vidLado')), linha('Quadros', seg([[30, '30 fps'], [60, '60 fps']], 'fps')));
      dims = dimensoes(cfg.W, cfg.H, st.vidLado).join(' × ') + ` · ${st.fps} fps · ${cfg.duracao.toFixed(1)} s`;
      btIr.textContent = 'Exportar vídeo';
    } else if (st.aba === 'gif') {
      corpo.append(linha('Tamanho', seg([[360, '360'], [540, '540'], [720, '720']], 'gifLado')), linha('Quadros', seg([[12, '12 fps'], [15, '15 fps'], [20, '20 fps']], 'gifFps')));
      dims = dimensoes(cfg.W, cfg.H, st.gifLado).join(' × ') + ` · ${st.gifFps} fps · ${cfg.duracao.toFixed(1)} s`;
      btIr.textContent = 'Exportar GIF';
    } else {
      const ops = [['quadro', 'Quadro atual']]; if (cfg.svgLimpo) ops.push(['limpo', cfg.svgRotulo || 'Vetor limpo']);
      if (!cfg.svgLimpo) st.svg = 'quadro';
      corpo.append(linha('Tipo', seg(ops, 'svg')), h('p', { class: 'nota' }, st.svg === 'limpo' ? cfg.svgNota || 'Logo com toda a construção (círculos, guias e âncoras) em camadas editáveis.' : 'Exatamente o que está na tela agora, em vetor.'));
      dims = `${cfg.W} × ${cfg.H} · SVG`;
      btIr.textContent = 'Exportar SVG';
    }
    resumo.textContent = dims + (cfg.transparente && ((st.aba === 'imagem' && st.img !== 'jpg' && cfg.vazado) || (st.aba === 'video' && st.vid === 'seq')) ? ' · sem fundo' : '');
  }
  async function exportar() {
    if (ocupado) return; ocupado = true; cancelar = false; btIr.disabled = true; barra.hidden = false; msg.textContent = '';
    const prog = (v) => { barra.firstChild.style.width = (v * 100).toFixed(1) + '%'; };
    try {
      if (st.aba === 'imagem') {
        const b = await imagem({ ...cfg, desenhar: st.img !== 'jpg' && cfg.desenharImagem ? cfg.desenharImagem : cfg.desenhar, t: cfg.t, formato: st.img, lado: st.imgLado }); prog(1);
        baixar(b, `${cfg.nome}.${st.img === 'jpg' ? 'jpg' : st.img}`);
      } else if (st.aba === 'video') {
        msg.textContent = 'Gerando o vídeo quadro a quadro…';
        if (st.vid === 'seq') {
          const z = await sequencia({ ...cfg, fps: st.fps, lado: st.vidLado, aoProgresso: prog, cancelado: () => cancelar });
          if (!z) { msg.textContent = 'Exportação cancelada.'; return; }
          baixar(z, `${cfg.nome}-quadros.zip`); msg.textContent = 'Pronto. O arquivo foi para a pasta de downloads.'; return;
        }
        const r = await video({ ...cfg, fps: st.fps, lado: st.vidLado, formato: st.vid, aoProgresso: prog, cancelado: () => cancelar });
        if (!r) { msg.textContent = 'Exportação cancelada.'; return; }
        baixar(r.blob, `${cfg.nome}.${r.ext}`);
        if (st.vid === 'mp4' && r.ext !== 'mp4') aviso('Este navegador não grava MP4: saiu em WebM.');
      } else if (st.aba === 'gif') {
        msg.textContent = 'Montando o GIF…';
        const b = await gif({ ...cfg, fps: st.gifFps, lado: st.gifLado, aoProgresso: prog, cancelado: () => cancelar });
        if (!b) { msg.textContent = 'Exportação cancelada.'; return; }
        baixar(b, `${cfg.nome}.gif`);
      } else {
        const texto = st.svg === 'limpo' && cfg.svgLimpo ? cfg.svgLimpo() : cfg.svgQuadro(cfg.t);
        baixar(new Blob([texto], { type: 'image/svg+xml' }), `${cfg.nome}${st.svg === 'limpo' ? '-limpo' : ''}.svg`); prog(1);
      }
      msg.textContent = 'Pronto. O arquivo foi para a pasta de downloads.';
    } catch (e) { console.error(e); msg.textContent = 'Não deu certo: ' + (e.message || e); }
    finally { ocupado = false; btIr.disabled = false; setTimeout(() => { barra.hidden = true; prog(0); }, 900); }
  }
  montar(); document.body.append(modal); document.addEventListener('keydown', esc);
  return modal;
}
