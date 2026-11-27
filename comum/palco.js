// Palco dos estúdios: canvas que sempre cabe inteiro na área (nunca cobre o player) e player com marcas de tempo.
import { h, ICONES } from './estudio.js';

// Ajusta o canvas ao espaço livre da área, mantendo a proporção W×H. Devolve k = pixels do canvas por unidade da cena.
export class Palco {
  constructor(area, canvas, { margem = 28, aoMudar } = {}) {
    this.area = area; this.cv = canvas; this.ctx = canvas.getContext('2d'); this.margem = margem; this.aoMudar = aoMudar;
    this.W = 1; this.H = 1; this.k = 1;
    new ResizeObserver(() => this.ajustar()).observe(area);
  }
  definir(W, H) { this.W = W; this.H = H; this.ajustar(); }
  ajustar() {
    const r = this.area.getBoundingClientRect(), m = this.margem;
    const aw = Math.max(40, r.width - 2 * m), ah = Math.max(40, r.height - 2 * m);
    const e = Math.min(aw / this.W, ah / this.H), w = Math.floor(this.W * e), hh = Math.floor(this.H * e), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.style.width = w + 'px'; this.cv.style.height = hh + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(hh * dpr);
    if (this.cv.width !== pw || this.cv.height !== ph) { this.cv.width = pw; this.cv.height = ph; }
    this.k = pw / this.W; this.escalaCss = w / this.W;
    this.aoMudar?.();
  }
  // ponto do mouse → coordenadas da cena
  ponto(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * this.W, (e.clientY - r.top) / r.height * this.H]; }
}

// Player: play/pausa, voltar, trilho com marcas, tempo. Chama aoQuadro(t) sempre que precisa redesenhar.
export class Player {
  constructor(el, { duracao = 8, aoQuadro, extra } = {}) {
    this.duracao = duracao; this.aoQuadro = aoQuadro; this.t = 0; this.tocando = true; this.loop = true; this.marcas = []; this.sel = -1;
    this.btPlay = h('button', { class: 'redondo prim', title: 'Tocar / pausar (Espaço)', onclick: () => this.alternar() });
    const btIni = h('button', { class: 'redondo', title: 'Voltar ao início (Home)', onclick: () => this.ir(0) }); btIni.innerHTML = ICONES.inicio;
    this.preench = h('i', { class: 'trilho-cheio' }); this.cabeca = h('b', { class: 'trilho-cabeca' });
    this.camadaMarcas = h('div', { class: 'trilho-marcas' });
    this.trilho = h('div', { class: 'trilho', role: 'slider', 'aria-label': 'Linha do tempo', tabindex: 0 }, h('span', { class: 'trilho-base' }), this.preench, this.camadaMarcas, this.cabeca);
    this.rotulo = h('span', { class: 'tempo' });
    this.btLoop = h('button', { class: 'redondo on', title: 'Repetir', onclick: () => { this.loop = !this.loop; this.btLoop.classList.toggle('on', this.loop); } });
    this.btLoop.innerHTML = ICONES.loop;
    const linha1 = h('div', { class: 'player-linha' }, this.btPlay, btIni, this.trilho, this.rotulo, this.btLoop);
    el.append(linha1); if (extra) el.append(extra);
    const arrastar = (e) => { const r = this.trilho.getBoundingClientRect(); this.ir(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * this.duracao); };
    this.trilho.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.marca-t')) return;
      this.tocando = false; this.icone(); arrastar(e); this.trilho.setPointerCapture(e.pointerId);
      const mv = (ev) => arrastar(ev), up = () => { this.trilho.removeEventListener('pointermove', mv); this.trilho.removeEventListener('pointerup', up); };
      this.trilho.addEventListener('pointermove', mv); this.trilho.addEventListener('pointerup', up);
    });
    document.addEventListener('keydown', (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.querySelector('.modal')) return;
      if (e.code === 'Space') { e.preventDefault(); this.alternar(); }
      else if (e.code === 'Home') { e.preventDefault(); this.ir(0); }
      else if (e.code === 'ArrowRight' && document.activeElement === this.trilho) this.ir(Math.min(this.duracao, this.t + 1 / 30));
      else if (e.code === 'ArrowLeft' && document.activeElement === this.trilho) this.ir(Math.max(0, this.t - 1 / 30));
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
    this.icone(); requestAnimationFrame(passo);
  }
  icone() { this.btPlay.innerHTML = this.tocando ? ICONES.pausa : ICONES.play; }
  alternar() { if (!this.tocando && this.t >= this.duracao) this.t = 0; this.tocando = !this.tocando; this.icone(); }
  ir(t) { this.t = t; this.desenhar(); }
  pausar() { this.tocando = false; this.icone(); }
  definirDuracao(d) { this.duracao = Math.max(0.1, d); this.t = Math.min(this.t, this.duracao); this.desenharMarcas(); this.desenhar(); }
  // marcas: [{ f (0–1), tipo: 'chave'|'cena'|'linha', rot, aoClicar }]
  definirMarcas(lista, sel = -1) { this.marcas = lista || []; this.sel = sel; this.desenharMarcas(); }
  desenharMarcas() {
    this.camadaMarcas.replaceChildren(...this.marcas.map((m, i) => {
      const el = h(m.aoClicar ? 'button' : 'span', { class: `marca-t ${m.tipo || 'linha'}${i === this.sel ? ' on' : ''}`, style: { left: (m.f * 100) + '%' }, title: m.rot || '' });
      if (m.aoClicar) el.addEventListener('click', (e) => { e.stopPropagation(); m.aoClicar(i); });
      return el;
    }));
  }
  desenhar() {
    const f = this.duracao ? this.t / this.duracao : 0;
    this.preench.style.width = (f * 100) + '%'; this.cabeca.style.left = (f * 100) + '%';
    this.rotulo.textContent = `${this.t.toFixed(2)} / ${this.duracao.toFixed(2)} s`;
    this.aoQuadro?.(this.t);
  }
}

// tempo do player → progresso da animação (pausa no início/fim e vai e volta)
export function progresso(t, { anim, pausa = 0, vaiVolta = false }) {
  const total = pausa * 2 + anim;
  if (!vaiVolta) return Math.max(0, Math.min(1, (t - pausa) / anim));
  const u = t % (2 * total);
  const ida = Math.max(0, Math.min(1, (u - pausa) / anim));
  return u < total ? ida : 1 - Math.max(0, Math.min(1, (u - total - pausa) / anim));
}
export const duracaoTotal = ({ anim, pausa = 0, vaiVolta = false }) => (pausa * 2 + anim) * (vaiVolta ? 2 : 1);
// fração do player onde cai o progresso p (para posicionar marcas)
export const fracaoDe = (p, { anim, pausa = 0, vaiVolta = false }) => (pausa + p * anim) / duracaoTotal({ anim, pausa, vaiVolta });
