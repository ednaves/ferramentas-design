// Biblioteca de logos do hub (2026-12-15): o logo que você sobe numa ferramenta aparece em todas.
// Fica no navegador (localStorage, chave "hub.logos"), então vale para todas as ferramentas do mesmo endereço.
// O primeiro exemplo é sempre o logo do Edson. Uso: import { LOGOS } from '../comum/logos.js' ou window.LOGOS.
const CHAVE = 'hub.logos', CHAVE_ATUAL = 'hub.logos.atual', MAX = 30;
const BASE = new URL('.', import.meta.url).href; // .../comum/
export const EXEMPLOS = [
  { id: 'ex-edson', nome: 'Edson Naves', arquivo: BASE + 'amostras/edson.svg' },
  { id: 'ex-edson-assinatura', nome: 'Edson Naves · assinatura', arquivo: BASE + 'amostras/edson-assinatura.svg' },
  // o logo de teste do Brandox, para estar em todas as ferramentas
  { id: 'ex-estudio051', nome: 'Estúdio 051 (teste)', arquivo: BASE + 'amostras/estudio051-logo.svg' },
  { id: 'ex-estudio051-simbolo', nome: 'Estúdio 051 · símbolo (teste)', arquivo: BASE + 'amostras/estudio051-simbolo.svg' },
];
const ler = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// traz uma vez os logos que estavam guardados só numa ferramenta
(function migrar() {
  if (ler('hub.logos.migrado', false)) return;
  const lista = (k) => { const v = ler(k, []); return Array.isArray(v) ? v : []; };
  const todos = lista(CHAVE);
  for (const k of ['compasso.logos', 'malha.logos', 'virada.logos']) for (const it of lista(k)) if (it?.svg && !todos.some((t) => t.svg === it.svg)) todos.push(it);
  gravar(CHAVE, todos.slice(0, MAX)); gravar('hub.logos.migrado', true);
})();

const ouvintes = new Set();
const avisar = () => ouvintes.forEach((f) => { try { f(); } catch {} });
window.addEventListener('storage', (e) => { if (e.key === CHAVE || e.key === CHAVE_ATUAL) avisar(); });

export const LOGOS = {
  EXEMPLOS,
  salvos: () => { const v = ler(CHAVE, []); return Array.isArray(v) ? v : []; },
  // adiciona (sem repetir o mesmo SVG) e já deixa como atual; devolve o item
  adicionar(nome, svg) {
    const lista = ler(CHAVE, []);
    let it = lista.find((t) => t.svg === svg);
    if (!it) { it = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nome: nome || 'Logo', svg }; lista.unshift(it); }
    if (!gravar(CHAVE, lista.slice(0, MAX))) return null;
    this.definirAtual(it.id); avisar(); return it;
  },
  remover(id) { gravar(CHAVE, ler(CHAVE, []).filter((t) => t.id !== id)); if (ler(CHAVE_ATUAL, null) === id) gravar(CHAVE_ATUAL, null); avisar(); },
  atual: () => ler(CHAVE_ATUAL, null),
  definirAtual(id) { gravar(CHAVE_ATUAL, id); },
  // texto do SVG de um exemplo ou salvo
  async svgDe(id) {
    const s = ler(CHAVE, []).find((t) => t.id === id); if (s) return s.svg;
    const ex = EXEMPLOS.find((e) => e.id === id); if (!ex) return null;
    if (!ex.svg) { try { ex.svg = await (await fetch(ex.arquivo)).text(); } catch { ex.svg = ''; } }
    return ex.svg;
  },
  ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
};
window.LOGOS = LOGOS;
