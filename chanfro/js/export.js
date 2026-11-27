// Exportação: PNG/JPG no tamanho exato da prancheta, vídeo WebM/MP4 (MediaRecorder) e GIF (gifenc).

const LIMITE_LADO_CANVAS = 16384;
const LIMITE_AREA_CANVAS = 16384 * 16384 / 2;

export function nomeArquivo(nome, ext) {
  const base = (nome || 'chanfro').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'chanfro';
  return `${base}.${ext}`;
}

export function baixar(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function suportaMP4() {
  return typeof MediaRecorder !== 'undefined' &&
    (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1') || MediaRecorder.isTypeSupported('video/mp4'));
}

export function dimensoesImagem(board, mult) {
  let W = Math.round(board.width * mult), H = Math.round(board.height * mult);
  let aviso = '';
  const f = Math.min(1, LIMITE_LADO_CANVAS / Math.max(W, H), Math.sqrt(LIMITE_AREA_CANVAS / (W * H)));
  if (f < 1) {
    W = Math.floor(W * f); H = Math.floor(H * f);
    aviso = `Limitado a ${W} × ${H} px (máximo do navegador).`;
  }
  return { W, H, aviso };
}

export function dimensoesVideo(board, maxLado) {
  const f = Math.min(1, maxLado / Math.max(board.width, board.height));
  const par = (n) => Math.max(2, Math.round(n / 2) * 2);
  return { W: par(board.width * f), H: par(board.height * f) };
}

function canvasDe(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  return c;
}

/** Exporta PNG/JPG. Renderiza offscreen em blocos (≤2048 px) quando a prancheta passa do limite da GPU. */
export async function exportarImagem(estudio, estado, { formato = 'png', mult = 1, qualidade = 0.92 } = {}) {
  const { W, H } = dimensoesImagem(estado.board, mult);
  const destino = canvasDe(W, H);
  const ctx = destino.getContext('2d');
  if (formato === 'jpeg' && estado.board.bg.type === 'transparente') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
  }
  estudio.renderizarEm(W, H, destino);
  const tipo = formato === 'jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((ok, falha) => destino.toBlob(b => b ? ok(b) : falha(new Error('Falha ao gerar imagem.')), tipo, qualidade));
  return { blob, W, H };
}

const esperar = (ms) => new Promise(r => setTimeout(r, Math.max(0, ms)));

/** Grava vídeo renderizando quadro a quadro pela fase t (determinístico), cadenciado em tempo real a 30 fps. */
export async function exportarVideo(estudio, estado, { formato = 'webm', loops = 1, maxLado = 1080, fps = 30, aoProgresso, definirFase } = {}) {
  const { W, H } = dimensoesVideo(estado.board, maxLado);
  const gravacao = canvasDe(W, H);
  const ctx = gravacao.getContext('2d');
  const tipos = formato === 'mp4'
    ? ['video/mp4;codecs=avc1', 'video/mp4']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = tipos.find(t => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error(`Este navegador não grava ${formato.toUpperCase()}.`);

  const stream = gravacao.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 });
  const pedacos = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) pedacos.push(e.data); };
  const fim = new Promise(ok => { rec.onstop = ok; });

  const dur = estado.anim.duration;
  const porLoop = Math.round(dur * fps);
  const total = porLoop * loops;
  const opaco = estado.board.bg.type !== 'transparente' || formato === 'mp4';
  const anterior = { ...estudio.tamanho };
  estudio.definirTamanho(W, H);

  const desenhar = (i) => {
    definirFase((i % porLoop) / porLoop);
    estudio.render();
    ctx.clearRect(0, 0, W, H);
    if (opaco && estado.board.bg.type === 'transparente') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(estudio.canvas, 0, 0, W, H);
    track.requestFrame?.();
  };

  try {
    desenhar(0);
    rec.start();
    const t0 = performance.now();
    for (let i = 0; i < total; i++) {
      await esperar(t0 + i * (1000 / fps) - performance.now());
      desenhar(i);
      aoProgresso?.((i + 1) / total);
    }
    // repete o primeiro quadro para fechar o último intervalo
    await esperar(t0 + total * (1000 / fps) - performance.now());
    desenhar(total);
    await esperar(1000 / fps);
    rec.stop();
    await fim;
  } finally {
    track.stop();
    estudio.definirTamanho(anterior.w, anterior.h);
  }
  const blob = new Blob(pedacos, { type: mime.split(';')[0] });
  return { blob, W, H, mime };
}

let gifenc = null;
/** GIF animado (≤600 px, 20 fps) com gifenc; transparência de 1 bit quando o fundo é transparente. */
export async function exportarGIF(estudio, estado, { maxLado = 600, fps = 20, aoProgresso, definirFase } = {}) {
  if (!gifenc) gifenc = await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js');
  const { GIFEncoder, quantize, applyPalette } = gifenc;
  const { W, H } = dimensoesVideo(estado.board, maxLado);
  const quadro = canvasDe(W, H);
  const ctx = quadro.getContext('2d', { willReadFrequently: true });
  const transparente = estado.board.bg.type === 'transparente';
  const total = Math.max(1, Math.round(estado.anim.duration * fps));
  const gif = GIFEncoder();
  const anterior = { ...estudio.tamanho };
  estudio.definirTamanho(W, H);
  try {
    for (let i = 0; i < total; i++) {
      definirFase(i / total);
      estudio.render();
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(estudio.canvas, 0, 0, W, H);
      const { data } = ctx.getImageData(0, 0, W, H);
      const opcoes = { delay: Math.round(1000 / fps) };
      let paleta;
      if (transparente) {
        paleta = quantize(data, 256, { format: 'rgba4444', oneBitAlpha: true });
        const ti = paleta.findIndex(c => c[3] === 0);
        if (ti >= 0) { opcoes.transparent = true; opcoes.transparentIndex = ti; }
      } else {
        paleta = quantize(data, 256);
      }
      const indice = applyPalette(data, paleta, transparente ? 'rgba4444' : 'rgb565');
      if (i === 0) opcoes.repeat = 0;
      gif.writeFrame(indice, W, H, { palette: paleta, ...opcoes });
      aoProgresso?.((i + 1) / total);
      await esperar(0);
    }
  } finally {
    estudio.definirTamanho(anterior.w, anterior.h);
  }
  gif.finish();
  return { blob: new Blob([gif.bytes()], { type: 'image/gif' }), W, H };
}
