// Peças de interface dos estúdios: seções, chips, miniaturas de logo, biblioteca (exemplos + logos salvos) e cores.
import { h, aviso, lerArquivos, zonaDeSoltar, preencherRange } from './estudio.js';
import { lerGeo, TelaGfx } from './motor.js';

export const guardado = (prefixo) => ({
  get: (k, d) => { try { const v = localStorage.getItem(prefixo + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(prefixo + k, JSON.stringify(v)); } catch { aviso('Sem espaço para salvar no navegador.'); } },
});

export const secao = (titulo, dir, ...filhos) => h('section', { class: 'sec' }, h('h3', {}, titulo, dir ? h('small', {}, dir) : null), ...filhos);

export function deslizar(rot, { min, max, passo = 0.01, valor, formato = (v) => v, aoMudar }) {
  const out = h('output', {}, formato(valor)), r = h('input', { type: 'range', min, max, step: passo, value: valor, 'aria-label': rot });
  preencherRange(r);
  r.addEventListener('input', () => { preencherRange(r); out.textContent = formato(+r.value); aoMudar(+r.value); });
  const el = h('div', { class: 'campo' }, h('label', {}, rot, out), r);
  el.definir = (v) => { r.value = v; preencherRange(r); out.textContent = formato(+v); };
  return el;
}

// grupo de opções exclusivas (segmentado)
export function escolha(opcoes, atual, aoMudar) {
  const el = h('div', { class: 'seg' });
  const pintar = (v) => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
  for (const [v, rot] of opcoes) el.append(h('button', { type: 'button', 'data-v': v, onclick: () => { pintar(v); aoMudar(v); } }, rot));
  pintar(atual); el.definir = pintar;
  return el;
}

// chips que ligam e desligam chaves de um objeto
export function chipsLiga(itens, obj, aoMudar) {
  const el = h('div', { class: 'chips' });
  for (const [k, rot] of itens) {
    const b = h('button', { type: 'button', class: 'chip' + (obj[k] ? ' on' : ''), 'aria-pressed': !!obj[k], onclick: () => { obj[k] = !obj[k]; b.classList.toggle('on', obj[k]); b.setAttribute('aria-pressed', obj[k]); aoMudar(k); } }, h('i'), rot);
    el.append(b);
  }
  return el;
}

export const ligar = (rot, valor, aoMudar) => {
  const c = h('input', { type: 'checkbox' }); c.checked = !!valor;
  c.addEventListener('change', () => aoMudar(c.checked));
  return h('label', { class: 'liga' }, c, rot);
};

// desenha o logo preenchido num canvas pequeno
export function miniatura(geo, { fundo = 'transparent', logo = '#111110' } = {}, lado = 120) {
  const cv = h('canvas', { width: lado, height: lado }), ctx = cv.getContext('2d');
  if (!geo) return cv;
  const g = new TelaGfx(ctx, lado, lado, 1), s = Math.min(lado * 0.72 / geo.bw, lado * 0.72 / geo.bh);
  const ox = lado / 2 - (geo.bx + geo.bw / 2) * s, oy = lado / 2 - (geo.by + geo.bh / 2) * s, T = (p) => [ox + p[0] * s, oy + p[1] * s];
  if (fundo !== 'transparent') g.begin(fundo); else g.cam(lado / 2, lado / 2, 1);
  for (const sh of geo.shapes) {
    const cmds = sh.subs.map((sp) => ({ start: T(sp.start), closed: sp.closed, segs: sp.segs.map((q) => { const a = T(q.c1), b = T(q.c2), c = T(q.p); return [a[0], a[1], b[0], b[1], c[0], c[1]]; }) }));
    g.fill(cmds, sh.knock ? (fundo === 'transparent' ? '#ffffff' : fundo) : logo, 1, sh.rule);
  }
  return cv;
}

// Biblioteca de logos: exemplos fixos + logos enviados (salvos no navegador)
export class Biblioteca {
  constructor({ el, chave, exemplos, aoEscolher, max = 24 }) {
    this.el = el; this.chave = chave; this.exemplos = exemplos; this.aoEscolher = aoEscolher; this.max = max;
    this.salvos = guardado('').get(chave, []); this.geos = new Map(); this.atual = null;
  }
  async carregar() {
    for (const ex of this.exemplos) if (!ex.svg) { try { ex.svg = await (await fetch(ex.arquivo)).text(); } catch { ex.svg = ''; } }
  }
  todos() { return [...this.exemplos.map((e) => ({ ...e, ex: true })), ...this.salvos]; }
  geo(item) {
    if (!this.geos.has(item.id)) { try { this.geos.set(item.id, lerGeo(item.svg)); } catch (e) { this.geos.set(item.id, null); } }
    return this.geos.get(item.id);
  }
  item(id) { return this.todos().find((i) => i.id === id); }
  escolher(id) { const it = this.item(id) || this.todos()[0]; if (!it) return; this.atual = it.id; this.desenhar(); this.aoEscolher(it, this.geo(it)); }
  adicionar(nome, svg) {
    let geo; try { geo = lerGeo(svg); } catch (e) { aviso(e.message); return null; }
    const it = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nome: nome || 'Logo', svg };
    this.geos.set(it.id, geo); this.salvos.unshift(it); this.salvos = this.salvos.slice(0, this.max);
    guardado('').set(this.chave, this.salvos); this.escolher(it.id);
    return it;
  }
  remover(id) {
    this.salvos = this.salvos.filter((s) => s.id !== id); guardado('').set(this.chave, this.salvos);
    if (this.atual === id) this.escolher(this.todos()[0]?.id); else this.desenhar();
  }
  desenhar() {
    this.el.replaceChildren(...this.todos().map((it) => {
      const b = h('button', { type: 'button', class: 'logo-item' + (it.id === this.atual ? ' on' : ''), title: it.nome, onclick: () => this.escolher(it.id) },
        miniatura(this.geo(it), { logo: getComputedStyle(document.documentElement).getPropertyValue('--texto').trim() || '#111110', fundo: 'transparent' }, 120), h('span', { class: 'nome' }, it.nome));
      if (!it.ex) b.append(h('span', { class: 'x', role: 'button', title: 'Remover da biblioteca', onclick: (e) => { e.stopPropagation(); this.remover(it.id); } }, '✕'));
      return b;
    }));
  }
  // botões de enviar/colar e área de soltar
  controles({ area } = {}) {
    const arq = h('input', { type: 'file', accept: '.svg,image/svg+xml', multiple: true, hidden: true });
    const receber = (lista) => { if (!lista.length) { aviso('Envie arquivos .svg'); return; } lista.forEach((f) => this.adicionar(f.nome, f.svg)); };
    arq.addEventListener('change', async () => { receber(await lerArquivos(arq.files)); arq.value = ''; });
    const txt = h('textarea', { class: 'entrada', placeholder: 'Cole aqui o código <svg>…</svg>' });
    const caixaCola = h('div', { class: 'campo', hidden: true }, txt, h('div', { class: 'par' },
      h('button', { class: 'btn peq', onclick: () => { if (this.adicionar('Colado', txt.value.trim())) { txt.value = ''; caixaCola.hidden = true; } } }, 'Aplicar'),
      h('button', { class: 'btn peq', onclick: () => { txt.value = ''; caixaCola.hidden = true; } }, 'Cancelar')));
    const solta = h('button', { type: 'button', class: 'soltar', onclick: () => arq.click() }, h('b', {}, 'Subir SVG'), h('span', {}, 'ou arraste aqui · vários de uma vez'));
    zonaDeSoltar(solta, receber);
    if (area) zonaDeSoltar(area, receber);
    return h('div', { class: 'campo' }, solta, h('button', { type: 'button', class: 'btn peq bloco', onclick: () => { caixaCola.hidden = !caixaCola.hidden; if (!caixaCola.hidden) txt.focus(); } }, 'Colar código SVG'), caixaCola, arq);
  }
}

// quadradinhos de paletas prontas
export function gradePaletas(paletas, atual, aoEscolher) {
  const el = h('div', { class: 'temas' });
  const pintar = (k) => el.querySelectorAll('.tema').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  for (const [k, p] of Object.entries(paletas)) {
    el.append(h('button', { type: 'button', class: 'tema', 'data-k': k, title: p.nome, onclick: () => { pintar(k); aoEscolher(k); } },
      h('i', { style: { background: p.fundo, '--logo': p.logo, '--ponto': p.pontos || p.destaque } }), h('span', {}, p.nome)));
  }
  pintar(atual); el.definir = pintar;
  return el;
}

// editor de cores por "vaga" (Fundo, Logo, Traço…) com campo hex e cores da marca
export function editorCores({ vagas, cores, marca, aoMudar, aoMarca }) {
  let sel = vagas[0][0];
  const slots = h('div', { class: 'slots' }), cor = h('input', { type: 'color', 'aria-label': 'Cor' }), hex = h('input', { class: 'entrada', maxlength: 7, 'aria-label': 'Código da cor' });
  const btMarca = h('button', { class: 'btn peq', title: 'Guardar esta cor nas cores da marca', onclick: () => { if (marca.length >= 15) { aviso('Até 15 cores da marca.'); return; } if (!marca.includes(cores[sel])) { marca.push(cores[sel]); aoMarca(); el.atualizar(); } } }, '+ Marca');
  const sw = h('div', { class: 'amostras' });
  const desenharSlots = () => slots.replaceChildren(...vagas.map(([k, rot]) => h('button', { type: 'button', class: 'slot' + (k === sel ? ' on' : ''), onclick: () => { sel = k; sincronizar(); } }, h('i', { style: { background: cores[k] } }), rot)));
  const desenharMarca = () => {
    sw.replaceChildren(...marca.map((c, i) => h('button', { type: 'button', class: 'amostra', style: { background: c }, title: c + ' · clique para usar, botão direito remove', onclick: () => definir(c),
      oncontextmenu: (e) => { e.preventDefault(); marca.splice(i, 1); aoMarca(); el.atualizar(); } })));
  };
  const definir = (c) => { if (!/^#[0-9a-f]{6}$/i.test(c)) return; cores[sel] = c.toLowerCase(); sincronizar(); aoMudar(sel); };
  const sincronizar = () => { cor.value = cores[sel]; hex.value = cores[sel].toUpperCase(); desenharSlots(); };
  cor.addEventListener('input', () => definir(cor.value));
  hex.addEventListener('change', () => { let v = hex.value.trim(); if (!v.startsWith('#')) v = '#' + v; definir(v); });
  sincronizar(); desenharMarca();
  const el = h('div', { class: 'campo' }, slots, h('div', { class: 'editor-cor' }, cor, hex, btMarca),
    h('label', {}, 'cores da marca', h('output', {}, '')), sw);
  el.atualizar = () => { sincronizar(); desenharMarca(); el.querySelector('output').textContent = `${marca.length} / 15`; };
  el.atualizar();
  return el;
}
