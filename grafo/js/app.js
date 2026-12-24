import { FONTS, SHAPES, DISTORTS, buildMask, normalizeSVG, loadImage, imageToInk } from './mask.js';
import { EFFECTS, STYLES, defaultParams, randomizeParams } from './effects.js';
import { Builder, drawItems, itemsToSVG, AESTHETICS, COLOR_MODES, BLENDS, rng } from './render.js';
import { FX, RECIPES, FxRenderer } from './fx2d.js';
import { painel, doisLados, svg as icone, abrirModelos } from '../../comum/kit.js?v=2';
import { LOGOS } from '../../comum/logos.js';
import { CORES, faixaCores } from '../../comum/cores.js';

const TAU = Math.PI * 2;
const $ = (s) => document.querySelector(s);
const LS = {
  get(k, d) { try { const v = localStorage.getItem('grafo.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('grafo.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

// ---------------- Estado ----------------
const PALETTES = {
  Tinta: ['#151515', '#f4f0e8', '#ff5b2e', '#2d5bff', '#ffc21a'],
  Riso: ['#0078bf', '#f4f0e8', '#ff48b0', '#ffe800', '#1a1a1a'],
  Terra: ['#3b2a20', '#efe6d8', '#c4572a', '#7a8b5a', '#e0a63b'],
  Noite: ['#0d0f1a', '#e8e6ff', '#7b5cff', '#00e0b8', '#ff5a7a'],
  Mono: ['#000000', '#ffffff', '#777777'],
  Candy: ['#2a1036', '#ffe9f3', '#ff4fa3', '#7bdcff', '#ffd23f'],
};
const BOARDS = { quad: ['Quadrado 1080×1080', 1080, 1080], ret: ['Retrato 1080×1350', 1080, 1350], story: ['Story 1080×1920', 1080, 1920], pais: ['Paisagem 1920×1080', 1920, 1080], banner: ['Banner 1500×500', 1500, 500], a4: ['A4 150 dpi 1240×1754', 1240, 1754] };

let uid = 1;
function mkLayer(effect = 'listras', extra = {}) {
  return { id: uid++, name: EFFECTS[effect].nome, visible: true, effect, params: defaultParams(effect), colors: [0], colorMode: 'unica', gradAngle: 90, aesthetic: 'circulo', opacity: 1, blend: 'source-over', invert: false, seed: 1 + Math.floor(Math.random() * 9999), ...extra };
}
function defaultState() {
  return {
    name: 'Meu grafismo', board: { w: 1080, h: 1080, bg: 1 }, palette: PALETTES.Tinta.slice(), paletteName: 'Tinta',
    src: { type: 'texto', text: 'grafo', font: 'Archivo Black', weight: 400, spacing: 0, lineHeight: 1, scale: 1, x: 0, y: 0, rot: 0, shape: 'flor', strokes: [], brush: 0.05, threshold: 0.5, lum: true, fileId: null, fileName: '' },
    distort: { type: 'nenhum', amount: 0.5, n: 3 }, tile: false, showTile: false,
    layers: [mkLayer('listras')], active: 0,
    motion: { type: 'nenhum', dur: 4, amt: 0.35 },
    fx: { on: false, stack: [] },
  };
}
let S = LS.get('projeto', null) || defaultState();
uid = Math.max(1, ...S.layers.map((l) => l.id)) + 1;
const assets = { ink: null, img: null };
const L = () => S.layers[Math.min(S.active, S.layers.length - 1)];

// ---------------- Histórico ----------------
const hist = { past: [], future: [] };
let lastSnap = JSON.stringify(S), commitTimer = 0;
function commit(now = false) {
  clearTimeout(commitTimer);
  const go = () => {
    const snap = JSON.stringify(S); if (snap === lastSnap) return;
    hist.past.push(lastSnap); if (hist.past.length > 100) hist.past.shift(); hist.future = []; lastSnap = snap; save(); updateUndo();
  };
  now ? go() : (commitTimer = setTimeout(go, 350));
}
function undo() { commit(true); if (!hist.past.length) return; hist.future.push(lastSnap); lastSnap = hist.past.pop(); S = JSON.parse(lastSnap); afterLoad(); }
function redo() { if (!hist.future.length) return; hist.past.push(lastSnap); lastSnap = hist.future.pop(); S = JSON.parse(lastSnap); afterLoad(); }
function updateUndo() { $('#undo').disabled = !hist.past.length; $('#redo').disabled = !hist.future.length; }
let saveTimer = 0;
function save() { $('#saved').textContent = 'Salvando…'; clearTimeout(saveTimer); saveTimer = setTimeout(() => { $('#saved').textContent = LS.set('projeto', S) ? 'Salvo' : 'Não salvo (arquivo grande)'; }, 400); }
async function afterLoad() { await loadAsset(); buildUI(); invalidate(); save(); updateUndo(); }

// ---------------- Arquivo enviado ----------------
async function loadAsset() {
  assets.ink = null; assets.img = null;
  if (!S.src.fileId) return;
  const f = LS.get('file.' + S.src.fileId, null) || memFiles[S.src.fileId];
  if (!f) return;
  try { assets.img = await loadImage(f.url); assets.ink = imageToInk(assets.img, S.src.threshold, f.svg ? false : S.src.lum); assets.isSvg = f.svg; } catch (e) { toast(e.message); }
}
const memFiles = {};
async function onFile(file) {
  if (!file) return;
  let url, svg = false;
  if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) { const bruto = await file.text(); if (!file.daBiblioteca) { const it = LOGOS.adicionar(file.name.replace(/\.svg$/i, ''), bruto); if (it) LS.set('logo', it.id); } const txt = normalizeSVG(bruto); url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt); svg = true; }
  else url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
  const id = 'f' + Date.now(); memFiles[id] = { url, svg };
  LS.set('file.' + id, { url, svg });
  S.src.fileId = id; S.src.fileName = file.name; S.src.type = 'arquivo';
  await loadAsset(); commit(true); buildUI(); invalidate();
}

// ---------------- Máscara + geração ----------------
let mask = null, maskKey = '';
const cache = new Map();
async function ensureMask() {
  const key = JSON.stringify([S.board.w, S.board.h, S.src, S.distort, S.tile, !!assets.ink]);
  if (key === maskKey && mask) return;
  if (S.src.type === 'texto') { try { await document.fonts.load(`${S.src.weight} 100px "${S.src.font}"`, S.src.text); } catch {} }
  mask = buildMask(S.board.w, S.board.h, S.src, assets, S.distort, S.tile);
  maskKey = key; cache.clear();
}
function animAt(t) {
  const m = S.motion, on = m.type !== 'nenhum';
  return { t, on, slide: m.type === 'deslizar' ? t : 0, breath: m.type === 'respirar' ? 1 + m.amt * Math.sin(TAU * t) : 1, wave: m.type === 'onda' ? TAU * t : 0, step: on ? Math.floor(t * 8) % 8 : 0, spin: m.type === 'girar', rot: m.type === 'girar' ? 180 * t : 0 };
}
function genLayer(layer, t, palette = S.palette) {
  const anim = animAt(t);
  const key = JSON.stringify([layer, palette, anim.on ? t : 0]);
  if (cache.has(key)) return cache.get(key);
  const W = S.board.w, H = S.board.h, b = new Builder(layer, palette, W, H), p = layer.params, inv = layer.invert;
  const soft = Math.max(0.5, p.suave ?? 1.5);
  const g = {
    W, H, m: mask, p, b, anim, inv, seed: layer.seed, text: S.src.text,
    D: (x, y) => mask.d(x, y) * (inv ? -1 : 1),
    f: (x, y) => { const d = mask.d(x, y) * (inv ? -1 : 1); const u = Math.min(1, Math.max(0, (soft - d) / (2 * soft))); return u * u * (3 - 2 * u); },
    ang: (a) => a + anim.rot,
    fit: (sp, ang) => {
      if (!S.tile) return sp;
      const a = ((ang % 180) + 180) % 180, len = Math.abs(a - 90) < 1 ? W : a < 1 || a > 179 ? H : null;
      const L2 = len || Math.min(W, H); return L2 / Math.max(1, Math.round(L2 / sp));
    },
  };
  try { EFFECTS[layer.effect].gen(g); } catch (e) { console.error(e); }
  if (cache.size > 300) cache.clear();
  cache.set(key, b.items);
  return b.items;
}
function genLayerAll(t) { for (const l of S.layers) if (l.visible) genLayer(l, t); }
let tmp = null;
function composite(ctx, t, scale = 1, layers = S.layers) {
  const W = S.board.w, H = S.board.h, cw = ctx.canvas.width, ch = ctx.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (S.board.bg >= 0) { ctx.fillStyle = S.palette[S.board.bg] || '#fff'; ctx.fillRect(0, 0, W, H); }
  for (const layer of layers) {
    if (!layer.visible) continue;
    const items = genLayer(layer, t);
    if (layer.opacity >= 1 && layer.blend === 'source-over') { drawItems(ctx, items); continue; }
    if (!tmp) tmp = document.createElement('canvas');
    if (tmp.width !== cw || tmp.height !== ch) { tmp.width = cw; tmp.height = ch; }
    const tc = tmp.getContext('2d'); tc.setTransform(1, 0, 0, 1, 0, 0); tc.clearRect(0, 0, cw, ch); tc.setTransform(scale, 0, 0, scale, 0, 0);
    drawItems(tc, items);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = layer.opacity; ctx.globalCompositeOperation = layer.blend; ctx.drawImage(tmp, 0, 0); ctx.restore();
  }
}

// ---------------- Tela ----------------
const c2d = $('#c2d'), cgl = $('#cgl'), drawC = $('#draw'), board = $('#board');
let fxr = null;
function getFx() { if (!fxr) { try { fxr = new FxRenderer(cgl); } catch (e) { toast('WebGL indisponível: efeitos 2D desligados'); } } return fxr; }
let playing = false, t0 = 0, curT = 0, rafId = 0, dirty = true;
function previewScale() { return Math.min(1, 1400 / Math.max(S.board.w, S.board.h)); }
let zoom = null; // null = ajustar à tela
function fitScale() { const vp = $('#viewport').getBoundingClientRect(); return Math.max(0.02, Math.min((vp.width - 48) / S.board.w, (vp.height - 48) / S.board.h)); }
function fitBoard() {
  const k = zoom ?? fitScale();
  board.style.width = S.board.w * k + 'px'; board.style.height = S.board.h * k + 'px';
  board.classList.toggle('tiled', !!(S.tile && S.showTile));
  $('#statusR').textContent = `${S.board.w} × ${S.board.h} px`;
  $('#zPct').textContent = zoom == null ? 'Ajustar' : Math.round(k * 100) + '%';
  $('#zPct').title = zoom == null ? `Ajustado à tela (${Math.round(k * 100)}%). Clique para 100%` : 'Ajustar à tela (F)';
}
function setZoom(z, anchor) {
  const vp = $('#viewport'), before = zoom ?? fitScale();
  // nunca menor que a tela: no mínimo volta a ajustar (igual ao Compasso)
  zoom = z == null || z <= fitScale() * 1.001 ? null : Math.min(8, z);
  const after = zoom ?? fitScale();
  // mantém o ponto sob o cursor (ou o centro) no lugar
  const r = vp.getBoundingClientRect(), ax = anchor ? anchor[0] - r.left : r.width / 2, ay = anchor ? anchor[1] - r.top : r.height / 2;
  const sx = (vp.scrollLeft + ax) / before, sy = (vp.scrollTop + ay) / before;
  fitBoard(); vp.scrollLeft = sx * after - ax; vp.scrollTop = sy * after - ay;
}
async function renderNow(t = curT) {
  await ensureMask();
  const ps = previewScale(), w = Math.round(S.board.w * ps), h = Math.round(S.board.h * ps);
  if (c2d.width !== w || c2d.height !== h) { c2d.width = w; c2d.height = h; drawC.width = w; drawC.height = h; }
  const ctx = c2d.getContext('2d');
  const t1 = performance.now();
  composite(ctx, t, ps);
  const useFx = S.fx.on && S.fx.stack.some((s) => s.on !== false) && getFx();
  if (useFx) { fxr.render(c2d, S.fx.stack, t); cgl.hidden = false; c2d.style.visibility = 'hidden'; }
  else { cgl.hidden = true; c2d.style.visibility = 'visible'; }
  const tileSrc = useFx ? cgl : c2d;
  if (S.tile && S.showTile) { board.style.backgroundImage = `url(${tileSrc.toDataURL()})`; board.style.backgroundSize = '33.333% 33.333%'; c2d.style.opacity = cgl.style.opacity = '0'; }
  else { board.style.backgroundImage = ''; board.style.backgroundSize = ''; c2d.style.opacity = cgl.style.opacity = ''; }
  const l = L();
  $('#statusL').textContent = `${S.layers.length} camada${S.layers.length > 1 ? 's' : ''} · ${l ? EFFECTS[l.effect].nome : ''} · ${Math.round(performance.now() - t1)} ms`;
}
function invalidate() { dirty = true; if (!playing) { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(() => { dirty = false; renderNow(); }); } }
function loop(now) {
  if (!playing) return;
  curT = (((now - t0) / (S.motion.dur * 1000)) % 1 + 1) % 1;
  renderNow(curT).then(() => { rafId = requestAnimationFrame(loop); });
}
function setPlaying(v) {
  playing = v; $('#play').replaceChildren(icone(v ? 'parado' : 'play'), v ? 'Deixar parado' : 'Animar'); $('#play').classList.toggle('on', v);
  if (v) { if (S.motion.type === 'nenhum' && !S.fx.on) { S.motion.type = 'deslizar'; buildRight(); } t0 = performance.now() - curT * S.motion.dur * 1000; rafId = requestAnimationFrame(loop); }
  else { cancelAnimationFrame(rafId); curT = 0; invalidate(); }
}
window.addEventListener('resize', () => { fitBoard(); });
new ResizeObserver(() => fitBoard()).observe(document.getElementById('viewport'));

// ---------------- UI helpers ----------------
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const closedSecs = new Set(LS.get('closed', ['transformar', 'distorcer']));
function sec(id, title, ...kids) {
  const s = h('div', { class: 'sec' + (closedSecs.has(id) ? ' closed' : ''), 'data-sec': id }, h('h3', { onclick: () => { s.classList.toggle('closed'); s.classList.contains('closed') ? closedSecs.add(id) : closedSecs.delete(id); LS.set('closed', [...closedSecs]); } }, title), h('div', { class: 'body' }, ...kids));
  const fino = s.querySelector('.g-recolhe > .k-fino'); if (fino) s.querySelector('h3').append(fino); // no topo do cartão, como nas outras ferramentas
  return s;
}
function recolhido(id, ...kids) {
  const aberto = LS.get('fino.' + id, false), corpo = h('div', { class: 'g-fino', hidden: !aberto }, ...kids);
  const b = h('button', { type: 'button', class: 'k-fino' + (aberto ? ' on' : ''), onclick: (e) => { e.stopPropagation(); corpo.hidden = !corpo.hidden; b.classList.toggle('on', !corpo.hidden); LS.set('fino.' + id, !corpo.hidden); } }, 'Ajuste fino', icone('seta'));
  return h('div', { class: 'g-recolhe' }, b, corpo);
}
function slider(label, get, set, min, max, step, after, def) {
  const r = h('input', { type: 'range', min, max, step, value: get() });
  const n = h('input', { type: 'number', min, max, step, value: get() });
  const cheio = () => r.style.setProperty('--p', ((r.value - min) / (max - min)) * 100 + '%'); cheio();
  const upd = (v) => { v = +v; if (Number.isNaN(v)) return; set(v); r.value = v; n.value = v; cheio(); invalidate(); commit(); after && after(v); };
  r.addEventListener('input', () => upd(r.value)); n.addEventListener('change', () => upd(n.value));
  const lb = h('label', { title: def != null ? `Duplo clique para voltar a ${def}` : '' }, label);
  if (def != null) { const reset = () => { upd(def); commit(true); }; r.addEventListener('dblclick', reset); lb.addEventListener('dblclick', reset); }
  return h('div', { class: 'row slider' }, lb, r, n);
}
function select(label, opts, get, set, after) {
  const s = h('select', { onchange: () => { set(s.value); invalidate(); commit(true); after && after(s.value); } }, Object.entries(opts).map(([k, v]) => h('option', { value: k, selected: String(get()) === String(k) }, v)));
  return label ? h('div', { class: 'row' }, h('label', {}, label), s) : s;
}
function check(label, get, set, after) {
  const c = h('input', { type: 'checkbox', checked: !!get(), onchange: () => { set(c.checked); invalidate(); commit(true); after && after(c.checked); } });
  return h('label', { class: 'chk' }, c, label);
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

// ---------------- Painel esquerdo ----------------
function buildLeft() {
  const el = $('#left'), keep = el.scrollTop; el.innerHTML = '';
  const src = S.src;
  const tabs = h('div', { class: 'tabs' }, Object.entries({ arquivo: 'Logo', texto: 'Texto', desenho: 'Desenho', forma: 'Forma' }).map(([k, v]) => h('button', { class: src.type === k ? 'on' : '', onclick: () => { src.type = k; commit(true); buildLeft(); invalidate(); updateDrawMode(); } }, v)));
  let body;
  if (src.type === 'texto') {
    const ta = h('textarea', { rows: 2, oninput: () => { src.text = ta.value; invalidate(); commit(); } }); ta.value = src.text;
    body = [h('div', { class: 'row full' }, ta),
      select('Fonte', Object.fromEntries(FONTS.map((f) => [f, f])), () => src.font, (v) => (src.font = v)),
      select('Peso', { 400: 'Regular', 700: 'Negrito', 900: 'Black' }, () => src.weight, (v) => (src.weight = +v)),
      slider('Espaçamento', () => src.spacing, (v) => (src.spacing = v), -0.2, 0.6, 0.01, null, 0),
      slider('Entrelinha', () => src.lineHeight, (v) => (src.lineHeight = v), 0.6, 2, 0.01, null, 1),
      h('p', { class: 'hint' }, 'Use Enter para quebrar linha.')];
  } else if (src.type === 'arquivo') {
    const inp = h('input', { type: 'file', accept: '.svg,image/svg+xml,image/png,image/jpeg,image/webp', hidden: true, onchange: () => onFile(inp.files[0]) });
    body = [gradeLogos(), h('button', { class: 'k-subir', title: 'Também dá para arrastar o arquivo até a prancheta', onclick: () => inp.click() }, 'Subir SVG ou imagem'), inp,
      !assets.isSvg && src.fileId ? check('Usar claro/escuro (imagem sem transparência)', () => src.lum, (v) => { src.lum = v; loadAsset().then(invalidate); }) : null,
      !assets.isSvg && src.fileId ? slider('Limiar', () => src.threshold, (v) => { src.threshold = v; clearTimeout(buildLeft.lt); buildLeft.lt = setTimeout(() => loadAsset().then(() => { maskKey = ''; invalidate(); }), 120); }, 0.05, 0.95, 0.01) : null];
  } else if (src.type === 'desenho') {
    body = [h('p', { class: 'hint' }, 'Desenhe direto na prancheta. Cada traço vira parte da forma.'),
      slider('Pincel', () => src.brush, (v) => (src.brush = v), 0.005, 0.25, 0.005, null, 0.05),
      h('div', { class: 'chips' }, h('button', { onclick: () => { src.strokes.pop(); commit(true); invalidate(); } }, 'Apagar último traço'), h('button', { onclick: () => { src.strokes = []; commit(true); invalidate(); } }, 'Limpar'))];
  } else {
    body = [h('div', { class: 'chips' }, Object.entries(SHAPES).map(([k, v]) => h('button', { class: src.shape === k ? 'on' : '', onclick: () => { src.shape = k; commit(true); buildLeft(); invalidate(); } }, v)))];
  }
  el.append(sec('conteudo', 'Logo', tabs, ...body));

  el.append(buildPalette());
  const preset = Object.entries(BOARDS).find(([, b]) => b[1] === S.board.w && b[2] === S.board.h)?.[0] || 'custom';
  el.append(sec('prancheta', 'Formato',
    select('Tamanho', { ...Object.fromEntries(Object.entries(BOARDS).map(([k, b]) => [k, b[0]])), custom: 'Personalizado' }, () => preset, (v) => { if (BOARDS[v]) { S.board.w = BOARDS[v][1]; S.board.h = BOARDS[v][2]; } }, () => { buildLeft(); fitBoard(); }),
    h('div', { class: 'row' }, h('label', { title: 'Largura × altura' }, 'Medidas'), h('div', { class: 'duplo' },
      h('input', { type: 'number', value: S.board.w, min: 64, max: 6000, onchange: (e) => { S.board.w = Math.max(64, Math.min(6000, +e.target.value)); commit(true); fitBoard(); invalidate(); buildLeft(); } }),
      h('input', { type: 'number', value: S.board.h, min: 64, max: 6000, onchange: (e) => { S.board.h = Math.max(64, Math.min(6000, +e.target.value)); commit(true); fitBoard(); invalidate(); buildLeft(); } })))));
  el.append(sec('transformar', 'Posição e escala',
    slider('Escala', () => src.scale, (v) => (src.scale = v), 0.1, 3, 0.01, null, 1),
    slider('Mover X', () => src.x, (v) => (src.x = v), -0.6, 0.6, 0.005, null, 0),
    slider('Mover Y', () => src.y, (v) => (src.y = v), -0.6, 0.6, 0.005, null, 0),
    slider('Rotação', () => src.rot, (v) => (src.rot = v), -180, 180, 1, null, 0)));
  el.scrollTop = keep;
}

function buildPalette() {
  const saved = LS.get('paletas', {});
  const all = { ...PALETTES, ...saved };
  const sw = h('div', { class: 'swatches' },
    S.palette.map((c, i) => {
      const inp = h('input', { type: 'color', value: c, oninput: () => { S.palette[i] = inp.value; d.style.background = inp.value; invalidate(); commit(); }, onchange: () => buildUI() });
      const d = h('div', { class: 'sw', style: `background:${c}`, title: c }, inp, 
        S.palette.length > 2 ? h('button', { class: 'del', title: 'Remover', onclick: (e) => { e.stopPropagation(); S.palette.splice(i, 1); fixColorRefs(); commit(true); buildUI(); invalidate(); } }, '✕') : null);
      return d;
    }),
    S.palette.length < 12 ? h('div', { class: 'sw add', title: 'Adicionar cor', onclick: () => { S.palette.push('#888888'); commit(true); buildUI(); } }, '+') : null);
  const usarLista = (l, nome) => { S.palette = l.slice(0, 12); S.paletteName = nome; fixColorRefs(); };
  const MARCA = 'Cores da marca';
  const ta = h('textarea', { rows: 2, 'aria-label': 'Códigos de cor do cliente', placeholder: 'Ex.: #1a1a1a #ff5b2e #f4f0e8' });
  return sec('paleta', 'Cores',
    sw,
    h('div', { class: 'row empilha' }, h('label', {}, 'Fundo'), h('div', { class: 'swatches' },
      h('div', { class: 'sw transp' + (S.board.bg < 0 ? ' sel' : ''), title: 'Transparente', onclick: () => { S.board.bg = -1; commit(true); invalidate(); buildLeft(); } }),
      S.palette.map((c, i) => h('div', { class: 'sw' + (S.board.bg === i ? ' sel' : ''), style: `background:${c}`, onclick: () => { S.board.bg = i; commit(true); invalidate(); buildLeft(); } })))),
    select('Trocar por', { '': 'Escolha uma paleta', ...(CORES.lista().length > 1 ? { [MARCA]: MARCA } : {}), ...Object.fromEntries(Object.keys(all).map((k) => [k, k])) }, () => '', (v) => { if (v === MARCA) usarLista(CORES.lista(), 'Marca'); else if (all[v]) usarLista(all[v], v); }, () => buildUI()),
    recolhido('cores',
    h('div', { class: 'chips iguais' },
      h('button', { title: 'Guarda esta paleta com um nome, para usar em outras artes', onclick: () => { const n = prompt('Nome da paleta', S.paletteName || 'Cliente'); if (!n) return; const sv = LS.get('paletas', {}); sv[n] = S.palette.slice(); LS.set('paletas', sv); S.paletteName = n; toast('Paleta salva'); buildUI(); } }, 'Salvar paleta'),
      h('button', { title: 'Estas cores passam a ser as cores da marca em todas as ferramentas', onclick: () => { CORES.definir(S.palette); toast('Cores da marca atualizadas em todas as ferramentas'); buildUI(); } }, 'Guardar na marca')),
    faixaCores({ mais: false, aoUsar: (c) => { if (S.palette.includes(c)) return toast('Essa cor já está na arte'); if (S.palette.length >= 12) return toast('Até 12 cores por arte'); S.palette.push(c); commit(true); buildUI(); invalidate(); } }),
    h('span', { class: 'sub-t' }, 'Colar códigos HEX do cliente'), ta,
    h('button', { onclick: () => { const m = ta.value.match(/#?[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi); if (!m) return toast('Nenhum HEX encontrado'); usarLista(m.map((x) => { x = x.replace('#', '').toLowerCase(); return '#' + (x.length === 3 ? [...x].map((c) => c + c).join('') : x); }), 'Cliente'); commit(true); buildUI(); invalidate(); } }, 'Usar estas cores')));
}
function fixColorRefs() {
  const n = S.palette.length;
  for (const l of S.layers) { l.colors = l.colors.filter((i) => i < n); if (!l.colors.length) l.colors = [0]; }
  if (S.board.bg >= n) S.board.bg = n - 1;
}

// ---------------- Painel direito ----------------
const EFFECT_DESC = {
  listras: 'Faixas paralelas que engrossam, deslocam ou rasgam dentro da forma', pontos: 'Retícula de pontos que cresce dentro da forma',
  linhas: 'Linhas que sobem em relevo sobre a forma', contornos: 'Ecos do contorno, por dentro e por fora', moire: 'Duas tramas sobrepostas que vibram',
  modulos: 'Grade de módulos geométricos', constelacao: 'Pontos ligados como constelação', pixels: 'A forma em blocos de pixel',
  malha: 'Grade deformada pela forma', aneis: 'Anéis concêntricos que engrossam na forma', pontilhismo: 'Pontos soltos com densidade pela forma',
  fluxo: 'Linhas que fluem em volta da forma', gravura: 'Hachuras de gravura com profundidade', guilloche: 'Rosetas de cédula e certificado',
  ascii: 'Caracteres de texto formando a imagem', blend: 'Cópias em sequência, como blend do Illustrator', solido: 'A forma lisa, para base ou contorno',
  liquido: 'Faixas que escorrem e ondulam', esticado: 'Parte da forma esticada em faixas', desalinhado: 'Fatias deslocadas da forma',
};
let rightTab = 'grafismo';
const thumbCache = new Map();
let thumbJob = 0, thumbQueue = [];
function thumbKey(extra) { return maskKey + '|' + S.palette.join() + '|' + S.board.bg + '|' + extra; }
function thumbImg(key, layerFn, size = 96) {
  const img = h('img', { alt: '' });
  if (thumbCache.has(key)) img.src = thumbCache.get(key);
  else thumbQueue.push({ key, layerFn, size, img });
  return img;
}
async function runThumbs() {
  const job = ++thumbJob; await ensureMask();
  while (thumbQueue.length) {
    if (job !== thumbJob) return;
    const t = thumbQueue.shift();
    if (!thumbCache.has(t.key)) {
      // prévia nítida: o dobro da resolução (telas Retina) e enquadrada na arte, não na prancheta inteira
      const W = S.board.w, H = S.board.h, lado = Math.round(t.size * Math.max(2, Math.min(3, devicePixelRatio || 1)));
      const [bx0, by0, bx1, by1] = mask?.bbox || [0, 0, W, H];
      const reg = Math.min(Math.max(W, H), Math.max(Math.max(bx1 - bx0, by1 - by0) * 1.3, Math.max(W, H) * 0.35));
      const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, k = lado / reg;
      const cv = document.createElement('canvas'); cv.width = cv.height = lado;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = S.board.bg >= 0 ? S.palette[S.board.bg] : '#fff'; ctx.fillRect(0, 0, lado, lado);
      ctx.setTransform(k, 0, 0, k, -(cx - reg / 2) * k, -(cy - reg / 2) * k);
      try { drawItems(ctx, genLayer(t.layerFn(), 0)); } catch (e) { console.error(e); }
      if (thumbCache.size > 600) thumbCache.clear();
      thumbCache.set(t.key, cv.toDataURL('image/png'));
    }
    if (t.img.isConnected) t.img.src = thumbCache.get(t.key);
    await new Promise((r) => setTimeout(r, 0));
  }
}
const look = (l) => JSON.stringify([l.colors, l.colorMode, l.aesthetic, l.invert, l.gradAngle, l.seed]);

function buildRight() {
  const el = $('#right'), keep = el.scrollTop; el.innerHTML = '';
  thumbQueue = [];
  const nfx = S.fx.on ? S.fx.stack.filter((s) => s.on !== false).length : 0;
  el.append(h('div', { class: 'rtabs' },
    h('button', { class: rightTab === 'grafismo' ? 'on' : '', onclick: () => { rightTab = 'grafismo'; buildRight(); $('#right').scrollTop = 0; } }, 'Grafismo'),
    h('button', { class: rightTab === 'mov' ? 'on' : '', onclick: () => { rightTab = 'mov'; buildRight(); $('#right').scrollTop = 0; } }, 'Movimento e 2D', nfx ? h('span', { class: 'badge' }, nfx) : null)));
  if (rightTab === 'grafismo') buildGrafismo(el); else buildMov(el);
  el.scrollTop = keep;
  runThumbs();
}

function buildGrafismo(el) {
  const layer = L();
  // Camadas
  const list = h('div', { class: 'layers' }, S.layers.map((l, i) => h('div', { class: 'layer' + (i === S.active ? ' on' : ''), onclick: () => { S.active = i; buildRight(); } },
    h('button', { title: l.visible ? 'Ocultar' : 'Mostrar', onclick: (e) => { e.stopPropagation(); l.visible = !l.visible; commit(true); buildRight(); invalidate(); } }, icone(l.visible ? 'olho' : 'olhoFechado')),
    h('span', { class: 'nm', title: 'Duplo clique para renomear', ondblclick: () => { const n = prompt('Nome da camada', l.name); if (n) { l.name = n; commit(true); buildRight(); } } }, l.name),
    h('span', { class: 'eff' }, EFFECTS[l.effect].nome))).reverse());
  const tools = h('div', { class: 'layer-tools' },
    h('button', { disabled: S.layers.length >= 8, title: 'Nova camada, até 8 (N)', onclick: addLayer }, 'Nova'),
    h('button', { disabled: S.layers.length >= 8, title: 'Duplicar (D)', onclick: dupLayer }, 'Duplicar'),
    h('button', { class: 'redondo', title: 'Subir', 'aria-label': 'Subir camada', disabled: S.active >= S.layers.length - 1, onclick: () => moveLayer(1) }, icone('sobe')),
    h('button', { class: 'redondo', title: 'Descer', 'aria-label': 'Descer camada', disabled: S.active <= 0, onclick: () => moveLayer(-1) }, icone('seta')),
    h('button', { class: 'redondo', 'aria-label': 'Excluir camada', title: 'Excluir (Delete)', disabled: S.layers.length <= 1, onclick: delLayer }, icone('lixo')));
  el.append(sec('camadas', 'Camadas', list, tools));

  // Efeito, com miniaturas
  const groups = {};
  for (const [k, e] of Object.entries(EFFECTS)) (groups[e.grupo] ||= []).push([k, e]);
  const lk = look(layer);
  const effs = h('div', { class: 'effects thumbs' }, Object.entries(groups).map(([g, arr]) => [h('div', { class: 'g' }, g), ...arr.map(([k, e]) =>
    h('button', { class: layer.effect === k ? 'on' : '', title: EFFECT_DESC[k] || e.nome, onclick: () => setEffect(k) },
      thumbImg(thumbKey('fx|' + k + '|' + lk), () => ({ ...layer, effect: k, params: defaultParams(k), opacity: 1, blend: 'source-over' }), 84),
      h('span', {}, e.nome)))]));
  el.append(sec('efeito', 'Efeito', effs));

  // Estilos prontos
  const mine = LS.get('estilos', []).filter((s) => s.e === layer.effect);
  const list2 = [...mine, ...STYLES.filter((s) => s.e === layer.effect)];
  const styles = h('div', { class: 'styles' }, list2.map((st) => h('button', { class: 'style' + (layer.styleName === st.n ? ' on' : ''), title: (st.mine ? 'Meu estilo: ' : EFFECTS[st.e].nome + ' ') + st.n, onclick: () => applyStyle(st) },
    thumbImg(thumbKey('st|' + st.e + '|' + JSON.stringify(st.p) + JSON.stringify(st.x || {}) + '|' + lk), () => ({ ...layer, params: { ...defaultParams(st.e), ...st.p }, ...(st.x || {}), opacity: 1, blend: 'source-over' }), 110),
    h('span', {}, st.n),
    st.mine ? h('button', { class: 'rm', title: 'Remover', onclick: (e) => { e.stopPropagation(); LS.set('estilos', LS.get('estilos', []).filter((x) => !(x.n === st.n && x.e === st.e))); buildRight(); } }, '✕') : null)));
  el.append(sec('estilos', `Estilos prontos · ${list2.length}`, styles, h('div', { class: 'chips' },
    h('button', { class: 'redondo', title: 'Estilo anterior ( [ )', 'aria-label': 'Estilo anterior', onclick: () => stepStyle(-1) }, icone('volta')), h('button', { class: 'redondo', title: 'Próximo estilo ( ] )', 'aria-label': 'Próximo estilo', onclick: () => stepStyle(1) }, icone('avanca')),
    h('button', { onclick: () => { const n = prompt('Nome do estilo', EFFECTS[layer.effect].nome + ' meu'); if (!n) return; const m = LS.get('estilos', []); m.push({ e: layer.effect, n, p: { ...layer.params }, x: { aesthetic: layer.aesthetic, colorMode: layer.colorMode }, mine: true }); LS.set('estilos', m); buildRight(); toast('Estilo salvo nos seus favoritos'); } }, 'Salvar como meu estilo'))));

  // Ajustes
  const E = EFFECTS[layer.effect];
  el.append(sec('ajustes', 'Ajustes · ' + E.nome, ...E.params.map((p) => p.opt
    ? select(p.l, p.opt, () => layer.params[p.k], (v) => (layer.params[p.k] = v))
    : slider(p.l, () => layer.params[p.k], (v) => (layer.params[p.k] = v), p.min, p.max, p.st, null, p.v)),
  h('div', { class: 'row full' }, check('Inverter (aplicar fora da forma)', () => layer.invert, (v) => (layer.invert = v))),
  slider('Semente', () => layer.seed, (v) => (layer.seed = v), 1, 9999, 1),
  h('div', { class: 'chips' }, h('button', { onclick: () => { layer.params = defaultParams(layer.effect); commit(true); buildRight(); invalidate(); } }, 'Restaurar ajustes'))));

  // Cores e estética
  el.append(sec('cores', 'Cores e acabamento',
    select('Modo', COLOR_MODES, () => layer.colorMode, (v) => (layer.colorMode = v), () => buildRight()),
    h('div', { class: 'row' }, h('label', {}, 'Cores'), h('div', { class: 'swatches' }, S.palette.map((c, i) => {
      const k = layer.colors.indexOf(i);
      return h('div', { class: 'sw' + (k >= 0 ? ' sel' : ''), style: `background:${c}`, title: layer.colorMode === 'unica' ? 'Usar esta cor' : 'Clique para usar/remover', onclick: () => {
        if (layer.colorMode === 'unica') layer.colors = [i];
        else if (k >= 0) { if (layer.colors.length > 1) layer.colors.splice(k, 1); } else layer.colors.push(i);
        commit(true); buildRight(); invalidate();
      } }, k >= 0 && layer.colorMode !== 'unica' ? h('span', { class: 'n' }, k + 1) : null);
    }))),
    layer.colorMode === 'gradiente' ? slider('Ângulo do gradiente', () => layer.gradAngle, (v) => (layer.gradAngle = v), 0, 360, 1, null, 90) : null,
    select('Estética', AESTHETICS, () => layer.aesthetic, (v) => (layer.aesthetic = v), () => buildRight()),
    slider('Opacidade', () => layer.opacity, (v) => (layer.opacity = v), 0, 1, 0.01, null, 1),
    select('Mistura', BLENDS, () => layer.blend, (v) => (layer.blend = v))));

  el.append(sec('distorcer', 'Distorcer e repetir',
    select('Tipo', DISTORTS, () => S.distort.type, (v) => (S.distort.type = v)),
    slider('Intensidade', () => S.distort.amount, (v) => (S.distort.amount = v), 0, 1, 0.01, null, 0.5),
    slider('Repetições', () => S.distort.n, (v) => (S.distort.n = v), 1, 12, 1, null, 3),
    h('div', { class: 'row full' }, check('Padrão contínuo, sem emenda', () => S.tile, (v) => (S.tile = v), () => buildRight())),
    S.tile ? h('div', { class: 'row full' }, check('Ver repetição 3×3', () => S.showTile, (v) => (S.showTile = v), () => fitBoard())) : null));
}

let recipeFx = null, recipeSrc = null, hoverAnim = 0;
// Fonte das prévias de receita: a arte em boa resolução, enquadrada (quadrada) no desenho
function recipeSource() {
  const W = S.board.w, H = S.board.h, k = 900 / Math.max(W, H);
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  composite(c.getContext('2d'), 0, k);
  const [bx0, by0, bx1, by1] = mask?.bbox || [0, 0, W, H];
  const reg = Math.min(Math.max(W, H), Math.max(Math.max(bx1 - bx0, by1 - by0) * 1.3, Math.max(W, H) * 0.35));
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, lado = 360;
  const q = document.createElement('canvas'); q.width = q.height = lado;
  const x = q.getContext('2d'); x.fillStyle = S.board.bg >= 0 ? S.palette[S.board.bg] : '#fff'; x.fillRect(0, 0, lado, lado);
  x.drawImage(c, (cx - reg / 2) * k, (cy - reg / 2) * k, reg * k, reg * k, 0, 0, lado, lado);
  return q;
}
function drawRecipe(cv, name, t) {
  if (!recipeSrc) return; // prévias ainda carregando
  try {
    if (!recipeFx) recipeFx = new FxRenderer(document.createElement('canvas'));
    recipeFx.render(recipeSrc, RECIPES[name].map(([id, a, b]) => newFx(id, a, b)), t);
    const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(recipeFx.canvas, 0, 0, cv.width, cv.height);
  } catch (e) { console.error(e); }
}
function buildMov(el) {
  el.append(sec('movimento', 'Movimento',
    select('Tipo', { nenhum: 'Parado', deslizar: 'Deslizar', respirar: 'Respirar', onda: 'Onda', girar: 'Girar' }, () => S.motion.type, (v) => (S.motion.type = v)),
    slider('Duração (s)', () => S.motion.dur, (v) => { S.motion.dur = v; if (playing) t0 = performance.now() - curT * v * 1000; }, 1, 12, 0.5, null, 4),
    slider('Intensidade', () => S.motion.amt, (v) => (S.motion.amt = v), 0, 1, 0.01, null, 0.35),
    h('div', { class: 'chips' }, h('button', { class: playing ? 'on' : '', onclick: () => setPlaying(!playing) }, playing ? 'Pausar' : 'Tocar')),
    h('p', { class: 'hint' }, 'Todo movimento fecha o loop: o último quadro emenda no primeiro.')));

  // Receitas com prévia
  recipeSrc = null;
  const cards = Object.keys(RECIPES).map((r) => {
    const cv = h('canvas', { width: 240, height: 240 });
    const card = h('button', { class: 'recipe' + (S.fx.recipe === r && S.fx.on ? ' on' : ''), title: r + ' (passe o mouse para ver o movimento)', onclick: () => { S.fx.stack = RECIPES[r].map(([id, a, b]) => newFx(id, a, b)); S.fx.on = true; S.fx.recipe = r; commit(true); buildRight(); invalidate(); },
      onmouseenter: () => { const t0h = performance.now(); cancelAnimationFrame(hoverAnim); const tick = (now) => { if (!cv.isConnected) return; drawRecipe(cv, r, ((now - t0h) / 2500) % 1); hoverAnim = requestAnimationFrame(tick); }; hoverAnim = requestAnimationFrame(tick); },
      onmouseleave: () => { cancelAnimationFrame(hoverAnim); drawRecipe(cv, r, 0.25); } }, cv, h('span', {}, r));
    return { cv, r, card };
  });
  setTimeout(async () => { await ensureMask(); recipeSrc = recipeSource(); for (const { cv, r } of cards) { if (!cv.isConnected) return; drawRecipe(cv, r, 0.25); await new Promise((z) => setTimeout(z, 0)); } }, 30);

  // Pilha
  const fxList = h('div', { class: 'fxlist' }, S.fx.stack.map((s, i) => {
    const F = FX[s.id];
    return h('div', { class: 'fxitem' },
      h('div', { class: 'hd' }, h('input', { type: 'checkbox', checked: s.on !== false, onchange: (e) => { s.on = e.target.checked; commit(true); invalidate(); buildRight(); } }), h('b', {}, F?.nome || s.id),
        h('button', { disabled: i === 0, title: 'Subir na pilha', onclick: () => { [S.fx.stack[i - 1], S.fx.stack[i]] = [S.fx.stack[i], S.fx.stack[i - 1]]; commit(true); buildRight(); invalidate(); } }, '↑'),
        h('button', { 'aria-label': 'Remover efeito', title: 'Remover', onclick: () => { S.fx.stack.splice(i, 1); S.fx.recipe = null; commit(true); buildRight(); invalidate(); } }, '✕')),
      slider('Intensidade', () => s.a, (v) => (s.a = v), 0, 1, 0.01, null, 0.6),
      slider('Escala', () => s.b, (v) => (s.b = v), 0, 1, 0.01, null, 0.5),
      h('div', { class: 'row' }, h('label', {}, 'Cores'), h('div', { class: 'swatches' },
        h('input', { type: 'color', value: s.c1, oninput: (e) => { s.c1 = e.target.value; invalidate(); commit(); } }),
        h('input', { type: 'color', value: s.c2, oninput: (e) => { s.c2 = e.target.value; invalidate(); commit(); } }))));
  }));
  const fxGroups = {}; for (const [k, f] of Object.entries(FX)) (fxGroups[f.grupo] ||= []).push([k, f]);
  const add = h('select', { onchange: () => { if (!add.value) return; S.fx.stack.push(newFx(add.value)); S.fx.on = true; S.fx.recipe = null; add.value = ''; commit(true); buildRight(); invalidate(); } },
    h('option', { value: '' }, `+ Adicionar efeito (${Object.keys(FX).length})…`), Object.entries(fxGroups).map(([g, arr]) => h('optgroup', { label: g }, arr.map(([k, f]) => h('option', { value: k }, f.nome)))));
  el.append(sec('fx', 'Efeitos 2D animados',
    h('div', { class: 'row full' }, check('Ligar efeitos 2D', () => S.fx.on, (v) => (S.fx.on = v), () => buildRight())),
    h('p', { class: 'hint' }, `${Object.keys(RECIPES).length} receitas prontas. Passe o mouse para ver o movimento.`),
    h('div', { class: 'recipes' }, cards.map((c) => c.card)),
    h('div', { class: 'row full' }, add), fxList,
    S.fx.stack.length ? h('div', { class: 'chips' }, h('button', { onclick: () => { S.fx.stack = []; S.fx.recipe = null; commit(true); buildRight(); invalidate(); } }, 'Limpar pilha')) : null));
}
function newFx(id, a = 0.6, b = 0.5) { return { id, on: true, a, b, c1: S.palette[2] || '#ff5b2e', c2: S.palette[1] || '#f4f0e8' }; }

function setEffect(k) {
  const l = L(); if (l.effect === k) return;
  l.effect = k; l.params = defaultParams(k); l.name = EFFECTS[k].nome; commit(true); buildRight(); invalidate();
}
function applyStyle(st) { const l = L(); l.params = { ...defaultParams(st.e), ...st.p }; Object.assign(l, st.x || {}); l.styleName = st.n; commit(true); buildRight(); invalidate(); }
function stepStyle(d) {
  const l = L(), list = [...LS.get('estilos', []).filter((s) => s.e === l.effect), ...STYLES.filter((s) => s.e === l.effect)];
  if (!list.length) return;
  const i = list.findIndex((s) => s.n === l.styleName);
  const st = list[(i + d + list.length) % list.length]; applyStyle(st); toast(`${EFFECTS[st.e].nome} ${st.n}`);
}
function addLayer() { if (S.layers.length >= 8) return toast('Máximo de 8 camadas'); S.layers.push(mkLayer('pontos', { colors: [Math.min(2, S.palette.length - 1)] })); S.active = S.layers.length - 1; commit(true); rightTab = 'grafismo'; buildRight(); invalidate(); }
function dupLayer() { if (S.layers.length >= 8) return toast('Máximo de 8 camadas'); const c = JSON.parse(JSON.stringify(L())); c.id = uid++; c.name += ' cópia'; S.layers.splice(S.active + 1, 0, c); S.active++; commit(true); buildRight(); invalidate(); }
function moveLayer(d) { const i = S.active, j = i + d; if (j < 0 || j >= S.layers.length) return; [S.layers[i], S.layers[j]] = [S.layers[j], S.layers[i]]; S.active = j; commit(true); buildRight(); invalidate(); }
function delLayer() { if (S.layers.length <= 1) return; S.layers.splice(S.active, 1); S.active = Math.max(0, S.active - 1); commit(true); buildRight(); invalidate(); }

// ---------------- Explorar ----------------
let variations = [];
async function explore() {
  await ensureMask();
  const grid = $('#exGrid'); grid.innerHTML = ''; $('#exploreModal').hidden = false;
  const base = L(), r = rng(Date.now() & 0xffffff), keys = Object.keys(EFFECTS), all = $('#exAll').checked;
  variations = [];
  const W = S.board.w, H = S.board.h, k = 280 / Math.max(W, H);
  for (let i = 0; i < 12; i++) {
    const v = JSON.parse(JSON.stringify(base));
    if (all && r() < 0.7) { v.effect = keys[Math.floor(r() * keys.length)]; v.name = EFFECTS[v.effect].nome; v.params = defaultParams(v.effect); }
    const pool = STYLES.filter((s) => s.e === v.effect);
    if (r() < 0.35 && pool.length) { const st = pool[Math.floor(r() * pool.length)]; v.params = { ...defaultParams(v.effect), ...st.p }; Object.assign(v, st.x || {}); }
    v.params = randomizeParams(v.effect, v.params, r);
    v.seed = 1 + Math.floor(r() * 9999);
    if (r() < 0.3) { const ak = Object.keys(AESTHETICS); v.aesthetic = ak[Math.floor(r() * ak.length)]; }
    if (r() < 0.25 && S.palette.length > 2) { v.colorMode = ['alternada', 'gradiente', 'aleatoria'][Math.floor(r() * 3)]; v.colors = [0, 2, 3].filter((x) => x < S.palette.length && x !== S.board.bg); if (!v.colors.length) v.colors = [0]; }
    const item = { layer: v, fav: false, canvas: null };
    variations.push(item);
    const cv = h('canvas', { width: Math.round(W * k), height: Math.round(H * k) });
    const star = h('button', { class: 'star', title: 'Favorita', onclick: (e) => { e.stopPropagation(); item.fav = !item.fav; star.classList.toggle('on', item.fav); star.textContent = item.fav ? '★' : '☆'; } }, '☆');
    grid.append(h('div', { class: 'ex-card', onclick: () => { S.layers[S.active] = { ...v, id: base.id }; commit(true); $('#exploreModal').hidden = true; buildRight(); invalidate(); } }, cv, star, h('span', { class: 'lb' }, `${EFFECTS[v.effect].nome} · ${i + 1}`)));
    const ctx = cv.getContext('2d'); const layers = S.layers.map((l, j) => (j === S.active ? v : l));
    composite(ctx, 0, k, layers); item.canvas = cv;
    await new Promise((res) => setTimeout(res, 0));
  }
}
async function downloadBoard() {
  const list = variations.filter((v) => v.fav).length ? variations.filter((v) => v.fav) : variations;
  if (!list.length) return;
  const cols = Math.min(4, list.length), rows = Math.ceil(list.length / cols), W = S.board.w, H = S.board.h;
  const cell = 520, k = cell / Math.max(W, H), cw = W * k, ch = H * k, pad = 40, lab = 34;
  const c = document.createElement('canvas'); c.width = cols * cw + (cols + 1) * pad; c.height = rows * (ch + lab) + (rows + 1) * pad + 60;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#f4f2ee'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#111'; ctx.font = '700 28px Inter'; ctx.fillText(S.name + ' · opções de grafismo', pad, pad + 22);
  const off = document.createElement('canvas'); off.width = Math.round(cw); off.height = Math.round(ch);
  list.forEach((v, i) => {
    const x = pad + (i % cols) * (cw + pad), y = 60 + pad + Math.floor(i / cols) * (ch + lab + pad);
    composite(off.getContext('2d'), 0, k, S.layers.map((l, j) => (j === S.active ? v.layer : l)));
    ctx.drawImage(off, x, y);
    ctx.fillStyle = '#555'; ctx.font = '500 18px Inter'; ctx.fillText(`Opção ${String(i + 1).padStart(2, '0')} · ${EFFECTS[v.layer.effect].nome}`, x, y + ch + 24);
  });
  c.toBlob((b) => download(b, slug(S.name) + '-prancha.png'));
}

// ---------------- Exportar ----------------
const slug = (s) => (s || 'grafo').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grafo';
function download(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
async function exportSVG() {
  await ensureMask();
  const W = S.board.w, H = S.board.h, out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`, `<defs><clipPath id="prancheta"><rect width="${W}" height="${H}"/></clipPath></defs>`];
  if (S.board.bg >= 0) out.push(`<rect id="fundo" width="${W}" height="${H}" fill="${S.palette[S.board.bg]}"/>`);
  out.push('<g clip-path="url(#prancheta)">');
  S.layers.forEach((l, i) => {
    if (!l.visible) return;
    const st = [l.opacity < 1 ? `opacity:${l.opacity}` : '', l.blend !== 'source-over' ? `mix-blend-mode:${l.blend}` : ''].filter(Boolean).join(';');
    out.push(`<g id="${slug(l.name)}-${i + 1}"${st ? ` style="${st}"` : ''}>`, itemsToSVG(genLayer(l, playing ? curT : 0)), '</g>');
  });
  out.push('</g></svg>');
  download(new Blob([out.join('\n')], { type: 'image/svg+xml' }), slug(S.name) + '.svg');
}
async function renderFull(scale, t) {
  await ensureMask();
  const c = document.createElement('canvas'); c.width = Math.round(S.board.w * scale); c.height = Math.round(S.board.h * scale);
  composite(c.getContext('2d'), t, scale);
  if (S.fx.on && S.fx.stack.some((s) => s.on !== false) && getFx()) {
    const max = fxr.gl.getParameter(fxr.gl.MAX_TEXTURE_SIZE);
    if (c.width > max || c.height > max) { toast(`Com efeitos 2D o máximo é ${max}px; reduza a escala.`); return null; }
    fxr.render(c, S.fx.stack, t);
    const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(cgl, 0, 0);
    invalidate(); return o;
  }
  return c;
}
async function exportPNG() {
  const k = +$('#expScale').value, c = await renderFull(k, playing ? curT : 0); if (!c) return;
  c.toBlob((b) => download(b, `${slug(S.name)}@${k}x.png`), 'image/png');
}
async function exportTile() {
  const c = await renderFull(1, 0); if (!c) return;
  const o = document.createElement('canvas'); o.width = c.width * 3; o.height = c.height * 3; const x = o.getContext('2d');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.drawImage(c, i * c.width, j * c.height);
  o.toBlob((b) => download(b, slug(S.name) + '-padrao-3x3.png'));
}
function videoFormats() {
  const f = [['video/mp4;codecs=avc1', 'MP4 (H.264)', 'mp4'], ['video/mp4', 'MP4', 'mp4'], ['video/webm;codecs=vp9', 'WebM (VP9)', 'webm'], ['video/webm', 'WebM', 'webm']];
  return f.filter(([m]) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
}
async function exportVideo() {
  const fmts = videoFormats(); if (!fmts.length) return toast('Este navegador não grava vídeo');
  const [mime, , ext] = fmts.find((f) => f[0] === $('#expFmt').value) || fmts[0];
  const wasPlaying = playing; if (playing) setPlaying(false);
  if (S.motion.type === 'nenhum' && !S.fx.on) toast('Dica: escolha um Movimento para o vídeo ter animação');
  await ensureMask();
  const sc = Math.min(1, 1920 / Math.max(S.board.w, S.board.h));
  const out = document.createElement('canvas'); out.width = Math.round(S.board.w * sc) & ~1; out.height = Math.round(S.board.h * sc) & ~1;
  const octx = out.getContext('2d'), stream = out.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6 }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  const fps = 30, loops = +$('#expLoops').value, N = Math.round(S.motion.dur * fps);
  const work = document.createElement('canvas'); work.width = out.width; work.height = out.height;
  const prog = $('#expProg'), bar = prog.querySelector('i'); prog.hidden = false;
  // aquece (gera o primeiro quadro e compila os shaders) antes de começar a gravar
  composite(work.getContext('2d'), 0, sc); if (S.fx.on && getFx()) fxr.render(work, S.fx.stack, 0);
  for (let f = 0; f < Math.min(N, 8); f++) genLayerAll(f / N);
  rec.start();
  const start = performance.now();
  for (let f = 0; f < N * loops; f++) {
    const t = (f % N) / N;
    composite(work.getContext('2d'), t, sc);
    if (S.fx.on && getFx()) { fxr.render(work, S.fx.stack, t); octx.drawImage(cgl, 0, 0); } else { octx.clearRect(0, 0, out.width, out.height); octx.drawImage(work, 0, 0); }
    track.requestFrame();
    bar.style.width = ((f + 1) / (N * loops)) * 100 + '%';
    const target = start + ((f + 1) * 1000) / fps, wait = target - performance.now();
    await new Promise((r) => setTimeout(r, Math.max(0, wait)));
  }
  rec.stop(); await done; prog.hidden = true;
  download(new Blob(chunks, { type: mime.split(';')[0] }), `${slug(S.name)}.${ext}`);
  invalidate(); if (wasPlaying) setPlaying(true);
}

// ---------------- Desenho na prancheta ----------------
function updateDrawMode() { board.classList.toggle('drawing', S.src.type === 'desenho'); }
let stroke = null;
function boardPoint(e) {
  const r = board.getBoundingClientRect(), W = S.board.w, H = S.board.h, m = Math.min(W, H);
  let x = ((e.clientX - r.left) / r.width) * W - W / 2 - S.src.x * W, y = ((e.clientY - r.top) / r.height) * H - H / 2 - S.src.y * H;
  const a = (-S.src.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x / S.src.scale / m, y / S.src.scale / m];
}
drawC.addEventListener('pointerdown', (e) => { drawC.setPointerCapture(e.pointerId); stroke = { w: S.src.brush, p: [boardPoint(e)] }; drawPreview(e); });
drawC.addEventListener('pointermove', (e) => { if (!stroke) return; stroke.p.push(boardPoint(e)); drawPreview(e); });
drawC.addEventListener('pointerup', () => { if (!stroke) return; stroke.p = stroke.p.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]); S.src.strokes.push(stroke); stroke = null; drawC.getContext('2d').clearRect(0, 0, drawC.width, drawC.height); commit(true); invalidate(); });
function drawPreview(e) {
  const ctx = drawC.getContext('2d'), r = board.getBoundingClientRect(), k = drawC.width / r.width;
  ctx.fillStyle = 'rgba(255,91,46,.7)';
  ctx.beginPath(); ctx.arc((e.clientX - r.left) * k, (e.clientY - r.top) * k, (S.src.brush * Math.min(S.board.w, S.board.h) * S.src.scale * previewScale()) / 2, 0, TAU); ctx.fill();
}
// arrastar e soltar arquivo
$('#stage').addEventListener('dragover', (e) => e.preventDefault());
$('#stage').addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); });

// ---------------- Barra superior ----------------
$('#undo').onclick = undo; $('#redo').onclick = redo;
$('#play').onclick = () => setPlaying(!playing);
$('#random').onclick = () => { const l = L(); l.params = randomizeParams(l.effect, l.params, rng(Date.now() & 0xffffff)); l.seed = 1 + Math.floor(Math.random() * 9999); commit(true); buildRight(); invalidate(); };
// Modelos: todos os estilos prontos de todos os efeitos, desenhados com o seu logo (mesma janela das outras ferramentas)
async function modelos() {
  await ensureMask();
  const base = L(), W = S.board.w, H = S.board.h;
  const mine = LS.get('estilos', []).map((x) => ({ ...x, tipo: 'Meus estilos' }));
  const itens = [...mine, ...STYLES.map((x) => ({ ...x, tipo: EFFECTS[x.e].nome }))].filter((x) => EFFECTS[x.e]).map((st) => {
    const v = { ...JSON.parse(JSON.stringify(base)), effect: st.e, name: EFFECTS[st.e].nome, params: { ...defaultParams(st.e), ...st.p }, styleName: st.n, ...(st.x || {}) };
    return { nome: EFFECTS[st.e].nome + ' ' + st.n, tipo: st.tipo, v, desenhar: (c) => composite(c.getContext('2d'), 0, c.width / W, S.layers.map((l, j) => (j === S.active ? v : l))) };
  });
  const varia = document.createElement('button'); varia.className = 'k-pilula'; varia.textContent = 'Gerar variações do atual';
  const fechar = abrirModelos({ itens, proporcao: W / H, rodape: [varia], aoEscolher: (it) => { S.layers[S.active] = { ...it.v, id: base.id }; commit(true); buildRight(); invalidate(); } });
  varia.onclick = () => { fechar(); explore(); };
}
$('#explore').onclick = modelos; $('#exMore').onclick = explore; $('#exBoard').onclick = downloadBoard;
$('#exportBtn').onclick = () => {
  $('#exportModal').hidden = false;
  const k = +$('#expScale').value; $('#expPngInfo').textContent = `${S.board.w * k} × ${S.board.h * k} px`;
  const fm = videoFormats(); $('#expFmt').innerHTML = ''; fm.forEach(([m, n]) => $('#expFmt').append(h('option', { value: m }, n)));
};
$('#expScale').onchange = () => { const k = +$('#expScale').value; $('#expPngInfo').textContent = `${S.board.w * k} × ${S.board.h * k} px`; };
$('#expSvg').onclick = exportSVG; $('#expPng').onclick = exportPNG; $('#expTile').onclick = exportTile;
$('#expVideo').onclick = async (e) => { e.target.disabled = true; try { await exportVideo(); } catch (err) { console.error(err); toast('Falha ao gravar: ' + err.message); } e.target.disabled = false; };
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (b.closest('.modal').hidden = true)));
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; }));
$('#projName').oninput = (e) => { S.name = e.target.value; commit(); };
const KEYS = [
  ['Espaço', 'Tocar / pausar animação'], ['Ctrl/⌘ Z', 'Desfazer'], ['Ctrl/⌘ Shift Z', 'Refazer'], ['R', 'Aleatório (sorteia ajustes)'],
  ['E', 'Explorar 12 variações'], ['Ctrl/⌘ E', 'Exportar'], ['[  ]', 'Estilo anterior / próximo'], ['← →', 'Efeito anterior / próximo'],
  ['N', 'Nova camada'], ['D', 'Duplicar camada'], ['Delete', 'Excluir camada'], ['H', 'Ocultar / mostrar camada'],
  ['↑ ↓', 'Camada de cima / de baixo'], ['1 – 9', 'Estilo pronto nº'], ['F', 'Ajustar à tela'], ['+  −', 'Zoom'], ['0', 'Zoom 100%'],
  ['T', 'Alternar abas do painel'], ['?', 'Esta ajuda'], ['Esc', 'Fechar janelas'],
];
$('#keys').append(...KEYS.map(([k, d]) => h('div', {}, h('span', {}, d), h('kbd', {}, k))));
$('#helpBtn').onclick = () => ($('#helpModal').hidden = false);
$('#guiaBtn').onclick = () => { $('#helpModal').hidden = true; guiaInicio(); };
$('#zIn').onclick = () => setZoom((zoom ?? fitScale()) * 1.25);
$('#zOut').onclick = () => setZoom((zoom ?? fitScale()) / 1.25);
$('#zPct').onclick = () => setZoom(zoom == null ? Math.max(1, fitScale() * 2) : null);
$('#viewport').addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom((zoom ?? fitScale()) * Math.exp(-e.deltaY * 0.0025), [e.clientX, e.clientY]); }, { passive: false });
document.addEventListener('keydown', (e) => {
  const ae = document.activeElement;
  const typing = (/INPUT|TEXTAREA|SELECT/.test(ae?.tagName) && ae.type !== 'range' && ae.type !== 'checkbox')
    || (ae?.type === 'range' && /^(Arrow|Home|End|Page|Delete|Backspace)/.test(e.key)); // setas mexem no controle deslizante
  const mod = e.metaKey || e.ctrlKey, k = e.key;
  if (k === 'Escape') { document.querySelectorAll('.modal').forEach((m) => (m.hidden = true)); return; }
  if (mod && k.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k.toLowerCase() === 'e') { e.preventDefault(); $('#exportBtn').click(); return; }
  if (typing || mod || e.altKey) return;
  const modalOpen = [...document.querySelectorAll('.modal')].some((m) => !m.hidden);
  if (modalOpen && k !== '?') return;
  const keys = Object.keys(EFFECTS), l = L();
  const act = {
    ' ': () => setPlaying(!playing), r: () => $('#random').click(), e: () => modelos(), '?': () => ($('#helpModal').hidden = !$('#helpModal').hidden),
    '[': () => stepStyle(-1), ']': () => stepStyle(1),
    ArrowRight: () => setEffect(keys[(keys.indexOf(l.effect) + 1) % keys.length]), ArrowLeft: () => setEffect(keys[(keys.indexOf(l.effect) - 1 + keys.length) % keys.length]),
    ArrowUp: () => { if (S.active < S.layers.length - 1) { S.active++; buildRight(); } }, ArrowDown: () => { if (S.active > 0) { S.active--; buildRight(); } },
    n: addLayer, d: dupLayer, Delete: delLayer, Backspace: delLayer, h: () => { l.visible = !l.visible; commit(true); buildRight(); invalidate(); },
    f: () => setZoom(null), '+': () => $('#zIn').click(), '=': () => $('#zIn').click(), '-': () => $('#zOut').click(), 0: () => setZoom(1),
    t: () => { const k = rightTab === 'grafismo' ? 'mov' : 'grafismo'; P.mostrar(k); irAba(k); },
  };
  const fn = act[k] || act[k.toLowerCase()];
  if (fn) { e.preventDefault(); fn(); return; }
  if (/^[1-9]$/.test(k)) { const list = [...LS.get('estilos', []).filter((s) => s.e === l.effect), ...STYLES.filter((s) => s.e === l.effect)]; const st = list[+k - 1]; if (st) { e.preventDefault(); applyStyle(st); toast(`${EFFECTS[st.e].nome} ${st.n}`); } }
});


// ---------------- Logos compartilhados (o do Edson vem primeiro) ----------------
async function usarLogo(it) {
  const txt = it.svg || await LOGOS.svgDe(it.id); if (!txt) return;
  const f = new File([txt], it.nome + '.svg', { type: 'image/svg+xml' }); f.daBiblioteca = true;
  LOGOS.definirAtual(it.id); LS.set('logo', it.id); await onFile(f);
}
function gradeLogos() {
  const itens = [...LOGOS.EXEMPLOS, ...LOGOS.salvos()];
  return h('div', { class: 'g-logos' }, itens.map((it) => {
    const src = it.arquivo || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(it.svg);
    return h('button', { class: S.src.fileName === it.nome + '.svg' ? 'on' : '', title: it.nome, onclick: () => usarLogo(it) }, h('img', { src, alt: it.nome }));
  }));
}
LOGOS.ouvir(() => { if (S.src.type === 'arquivo') buildLeft(); });

// ---------------- Cabeçalho e painel único ----------------
$('#undo').append(icone('desfazer')); $('#redo').append(icone('refazer')); $('#helpBtn').append(icone('ajuda'));
$('#random').append(icone('sortear'), 'Aleatório'); $('#explore').append(icone('grade'), 'Modelos'); $('#exportBtn').append(icone('baixar'), 'Exportar');
$('#play').append(icone('play'), 'Animar');
const elEsq = $('#left'), elDir = $('#right');
const P = painel($('#painel'), { chave: 'grafo', lado: $('#lado'), abas: [['grafismo', 'Grafismo'], ['mov', 'Movimento']], busca: false });
P.lado.append(elEsq); P.aba('grafismo').append(elDir);
function irAba(k) {
  if (k === 'base') return;
  P.aba(k).append(elDir);
  if (rightTab !== k) { rightTab = k; buildRight(); }
}
$('#painel .k-abas').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) irAba(b.dataset.k); });
const abaInicial = $('#painel .k-abas button.on')?.dataset.k; if (abaInicial && abaInicial !== 'base') { P.aba(abaInicial).append(elDir); rightTab = abaInicial; }
doisLados(() => setTimeout(() => irAba($('#painel .k-abas button.on')?.dataset.k || 'grafismo'))); // ao mudar a largura, o painel acompanha a aba

function buildUI() { $('#projName').value = S.name; buildLeft(); buildRight(); fitBoard(); updateDrawMode(); }

// expõe para depuração/teste
window.grafo = { get state() { return S; }, renderNow, exportSVG, genLayer, ensureMask, get mask() { return mask; }, setEffect, buildUI, invalidate, onFile };

// ---------- guia de primeiro acesso: 3 passos que levam ao lugar certo
function destacar(el) {
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('destaque'); void el.offsetWidth; el.classList.add('destaque');
  setTimeout(() => el.classList.remove('destaque'), 1800);
}
function abrirSec(id) {
  const el = document.querySelector(`[data-sec="${id}"]`);
  if (el?.classList.contains('closed')) el.querySelector('h3').click();
  return el;
}
function guiaInicio() {
  document.getElementById('guia')?.remove();
  const passo = (n, t, d, ir) => h('button', { class: 'guia-passo', onclick: ir }, h('i', {}, n), h('span', {}, h('b', {}, t), h('small', {}, d)));
  const g = h('div', { class: 'guia', id: 'guia', role: 'dialog', 'aria-label': 'Como começar' },
    h('div', { class: 'guia-t' }, h('b', {}, 'Comece por aqui'), h('button', { class: 'guia-x', title: 'Fechar', onclick: fechar }, '✕')),
    passo('1', 'Escolha o logo', 'Um dos seus, um texto, um desenho ou uma forma', () => { P.mostrar('base'); destacar(abrirSec('conteudo')); }),
    passo('2', 'Escolha um efeito', 'Na aba Grafismo, clique numa prévia', () => { P.mostrar('grafismo'); irAba('grafismo'); destacar(abrirSec('efeito')); }),
    passo('3', 'Exporte', 'SVG editável, PNG em alta ou vídeo', () => destacar($('#exportBtn'))),
    h('div', { class: 'guia-r' }, h('span', { class: 'hint' }, 'Dica: Aleatório e Modelos dão ideias prontas.'), h('button', { class: 'primary', onclick: fechar }, 'Entendi')));
  function fechar() { g.remove(); LS.set('guia', 1); }
  $('#stage').append(g);
}

(async () => {
  const novo = !LS.get('projeto', null);
  await loadAsset(); buildUI(); updateUndo(); invalidate();
  // abre com o logo escolhido ou subido por último em qualquer ferramenta do hub
  if (novo || (LOGOS.atual() && LOGOS.atual() !== LS.get('logo', null))) { const it = LOGOS.salvos().find((x) => x.id === LOGOS.atual()) || LOGOS.EXEMPLOS.find((x) => x.id === LOGOS.atual()) || LOGOS.EXEMPLOS[0]; await usarLogo(it); hist.past = []; updateUndo(); }
  if (!LS.get('guia', 0)) guiaInicio();
})();
