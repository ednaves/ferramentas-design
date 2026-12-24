// Utilitários compartilhados pelos estúdios do hub (Compasso, Virada): DOM, temas, formatos, player e exportação.

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false) el.append(f.nodeType ? f : document.createTextNode(f));
  return el;
}

// Temas da cena (o vídeo), independentes do tema claro/noturno da interface
export const TEMAS = {
  papel: { nome: 'Papel', fundo: '#ebebe7', logo: '#111110', linha: '#111110', ponto: '#ff5b2e' },
  noite: { nome: 'Noite', fundo: '#111110', logo: '#ebebe7', linha: '#ebebe7', ponto: '#7cc7ff' },
  limao: { nome: 'Limão', fundo: '#d8f400', logo: '#111110', linha: '#111110', ponto: '#111110' },
  planta: { nome: 'Planta', fundo: '#1d3fd6', logo: '#ffffff', linha: '#ffffff', ponto: '#ffffff' },
  contorno: { nome: 'Contorno', fundo: '#ffffff', logo: '#111110', linha: '#111110', ponto: '#ff5b2e', contorno: true },
  minimo: { nome: 'Mínimo', fundo: '#f4f4f1', logo: '#111110', linha: '#111110', ponto: '#111110', suave: true },
};

export const FORMATOS = {
  '4:5': { nome: '4:5 · 1080×1350', w: 1080, h: 1350 },
  '1:1': { nome: '1:1 · 1080×1080', w: 1080, h: 1080 },
  '16:9': { nome: '16:9 · 1920×1080', w: 1920, h: 1080 },
  '9:16': { nome: '9:16 · 1080×1920', w: 1080, h: 1920 },
  '16:10': { nome: '16:10 · 1920×1200', w: 1920, h: 1200 },
  '4:3': { nome: '4:3 · 1600×1200', w: 1600, h: 1200 },
  livre: { nome: 'Personalizado' },
};

// suavizações
export const suave = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const fase = (t, a, b) => clamp01((t - a) / (b - a));
export const mix = (a, b, t) => a + (b - a) * t;
export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function aviso(texto) {
  document.querySelector('.aviso')?.remove();
  const a = h('div', { class: 'aviso', role: 'status' }, texto);
  document.body.append(a); setTimeout(() => a.remove(), 2600);
}

export function baixar(blob, nome) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function preencherRange(el) {
  const min = +el.min || 0, max = +el.max || 100;
  el.style.setProperty('--p', ((+el.value - min) / (max - min)) * 100 + '%');
}

// números na tela com vírgula
export const virgula = (v) => String(v).replace(/(\d)\.(\d)/g, '$1,$2');

// Controle deslizante com rótulo e valor
export function deslizante(rotulo, { min, max, passo = 0.01, valor, formato = (v) => v, aoMudar }) {
  const out = h('output', {}, virgula(formato(valor)));
  const r = h('input', { type: 'range', min, max, step: passo, value: valor });
  preencherRange(r);
  r.addEventListener('input', () => { preencherRange(r); out.textContent = virgula(formato(+r.value)); aoMudar(+r.value); });
  return h('div', { class: 'campo' }, h('label', {}, rotulo, out), r);
}

export function segmentado(opcoes, atual, aoMudar) {
  const el = h('div', { class: 'seg' });
  for (const [v, rot] of Object.entries(opcoes)) {
    el.append(h('button', { type: 'button', class: v === atual ? 'on' : '', onclick: () => { el.querySelectorAll('button').forEach((b) => b.classList.remove('on')); el.querySelector(`[data-v="${v}"]`).classList.add('on'); aoMudar(v); }, 'data-v': v }, rot));
  }
  return el;
}

// Lê arquivos SVG de um <input type=file> ou de um drop
export function lerArquivos(lista) {
  return Promise.all([...lista].filter((f) => /svg/i.test(f.type) || /\.svg$/i.test(f.name)).map((f) => f.text().then((t) => ({ nome: f.name.replace(/\.svg$/i, ''), svg: t }))));
}

export function zonaDeSoltar(el, aoReceber) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('sobre'); });
  el.addEventListener('dragleave', () => el.classList.remove('sobre'));
  el.addEventListener('drop', async (e) => { e.preventDefault(); el.classList.remove('sobre'); aoReceber(await lerArquivos(e.dataTransfer.files)); });
}

export const suportaMP4 = () => typeof MediaRecorder !== 'undefined' && (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1') || MediaRecorder.isTypeSupported('video/mp4'));

// Grava a animação em tempo real a partir de uma função que desenha o instante t (segundos)
export async function gravarVideo({ largura, altura, duracao, desenhar, fps = 30, formato = 'mp4', aoProgresso }) {
  const cv = document.createElement('canvas'); cv.width = largura; cv.height = altura;
  const ctx = cv.getContext('2d');
  const stream = cv.captureStream(0), track = stream.getVideoTracks()[0];
  const mp4 = formato === 'mp4' && suportaMP4();
  const mime = mp4 ? (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1') ? 'video/mp4;codecs=avc1' : 'video/mp4')
    : (MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm');
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(largura * altura * fps * 0.22) });
  const partes = []; rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  const fim = new Promise((ok) => (rec.onstop = ok));
  desenhar(ctx, 0); track.requestFrame?.();
  rec.start();
  const n = Math.round(duracao * fps), espera = 1000 / fps;
  const t0 = performance.now();
  for (let i = 0; i <= n; i++) {
    desenhar(ctx, Math.min(duracao, i / fps));
    track.requestFrame?.();
    aoProgresso?.(i / n);
    const alvo = t0 + (i + 1) * espera, falta = alvo - performance.now();
    await new Promise((r) => setTimeout(r, Math.max(0, falta)));
  }
  rec.stop(); await fim;
  return { blob: new Blob(partes, { type: mime.split(';')[0] }), ext: mp4 ? 'mp4' : 'webm' };
}

export const ICONES = {
  play: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>',
  pausa: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>',
  inicio: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M3 2.5h2v11H3zM14 2.5v11L6 8z"/></svg>',
  loop: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V6a2 2 0 0 1 2-2h8l-2-2M13 9v1a2 2 0 0 1-2 2H3l2 2"/></svg>',
};

// Barra de reprodução: chama aoQuadro(t) a cada quadro; guarda estado de play/loop
export class Player {
  constructor(el, { duracao, aoQuadro }) {
    this.duracao = duracao; this.aoQuadro = aoQuadro; this.t = 0; this.tocando = true; this.loop = true;
    this.btPlay = h('button', { class: 'redondo prim', title: 'Tocar / pausar (Espaço)', onclick: () => this.alternar() });
    const btIni = h('button', { class: 'redondo', title: 'Voltar ao início', onclick: () => { this.t = 0; this.desenhar(); } }); btIni.innerHTML = ICONES.inicio;
    this.trilho = h('input', { type: 'range', min: 0, max: 1, step: 0.001, value: 0, 'aria-label': 'Linha do tempo' });
    this.trilho.addEventListener('input', () => { this.t = +this.trilho.value * this.duracao; this.tocando = false; this.desenhar(); this.icone(); });
    this.rotulo = h('span', { class: 'tempo' });
    this.btLoop = h('button', { class: 'redondo', title: 'Repetir', onclick: () => { this.loop = !this.loop; this.btLoop.style.background = this.loop ? 'var(--painel-3)' : 'transparent'; } });
    this.btLoop.innerHTML = ICONES.loop; this.btLoop.style.background = 'var(--painel-3)';
    el.append(this.btPlay, btIni, this.trilho, this.rotulo, this.btLoop);
    this.icone();
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      e.preventDefault(); this.alternar();
    });
    let ant = performance.now();
    const passo = (agora) => {
      const dt = Math.min(0.1, (agora - ant) / 1000); ant = agora;
      if (this.tocando) {
        this.t += dt;
        if (this.t >= this.duracao) { if (this.loop) this.t %= this.duracao; else { this.t = this.duracao; this.tocando = false; this.icone(); } }
        this.desenhar();
      }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
  icone() { this.btPlay.innerHTML = this.tocando ? ICONES.pausa : ICONES.play; }
  alternar() { if (!this.tocando && this.t >= this.duracao) this.t = 0; this.tocando = !this.tocando; this.icone(); }
  definirDuracao(d) { this.duracao = d; this.t = Math.min(this.t, d); this.desenhar(); }
  desenhar() {
    this.trilho.value = this.duracao ? this.t / this.duracao : 0; preencherRange(this.trilho);
    this.rotulo.textContent = virgula(`${this.t.toFixed(2)} / ${this.duracao.toFixed(2)} s`);
    this.aoQuadro(this.t);
  }
}
