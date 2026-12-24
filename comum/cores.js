// Cores da marca do hub (2026-12-15): a paleta que você monta numa ferramenta aparece em todas.
// Fica no navegador (localStorage "hub.cores"), como os logos (logos.js). Uso: import { CORES } from '../comum/cores.js' ou window.CORES.
const CHAVE = 'hub.cores', MAX = 15;
const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.filter((c) => /^#[0-9a-f]{6}$/i.test(c)) : []; } catch { return []; } };
const gravar = (v) => { try { localStorage.setItem(CHAVE, JSON.stringify(v.slice(0, MAX))); } catch {} avisar(); };
const ouvintes = new Set();
const avisar = () => ouvintes.forEach((f) => { try { f(); } catch {} });
window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisar(); });

// traz uma vez as "cores da marca" que ficavam só no Compasso e na Virada
(function migrar() {
  if (localStorage.getItem('hub.cores.migrado')) return;
  const todas = ler();
  for (const k of ['compasso.estado2', 'virada.estado2', 'virada.estado']) { try { for (const c of JSON.parse(localStorage.getItem(k) || '{}').marca || []) if (!todas.includes(c.toLowerCase())) todas.push(c.toLowerCase()); } catch {} }
  try { localStorage.setItem(CHAVE, JSON.stringify(todas.slice(0, MAX))); localStorage.setItem('hub.cores.migrado', '1'); } catch {}
})();

export const CORES = {
  MAX,
  lista: ler,
  adicionar(hex) { hex = String(hex).toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(hex)) return false; const l = ler(); if (l.includes(hex)) return true; if (l.length >= MAX) return false; l.push(hex); gravar(l); return true; },
  remover(hex) { gravar(ler().filter((c) => c !== String(hex).toLowerCase())); },
  definir(lista) { gravar([...new Set(lista.map((c) => String(c).toLowerCase()).filter((c) => /^#[0-9a-f]{6}$/.test(c)))]); },
  ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
};
window.CORES = CORES;

// último campo de cor mexido na página: clicar numa cor da marca preenche ele
let ultimoCampo = null;
document.addEventListener('focusin', (e) => { if (e.target?.matches?.('input[type=color]')) ultimoCampo = e.target; });
document.addEventListener('input', (e) => { if (e.target?.matches?.('input[type=color]')) ultimoCampo = e.target; }, true);
export function usarNoCampo(hex) {
  const c = ultimoCampo && document.contains(ultimoCampo) ? ultimoCampo : null; if (!c) return false;
  c.value = hex; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); return true;
}
export const campoAtual = () => (ultimoCampo && document.contains(ultimoCampo) ? ultimoCampo.value : null);

// faixa de "Cores da marca" para qualquer ferramenta: clique usa a cor; + guarda a cor atual; botão direito remove
export function faixaCores({ aoUsar, atual, mais: comMais = true } = {}) {
  const el = document.createElement('div'); el.className = 'k-marca';
  const desenhar = () => {
    const l = ler();
    el.innerHTML = `<div class="k-marca-t"><span>Cores da marca</span><small>${l.length} de ${MAX}</small></div>`;
    const sw = document.createElement('div'); sw.className = 'k-marca-sw';
    for (const c of l) {
      const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.title = c.toUpperCase() + ' · clique para usar, botão direito remove';
      b.onclick = () => { if (aoUsar) aoUsar(c); else usarNoCampo(c); };
      b.oncontextmenu = (e) => { e.preventDefault(); CORES.remover(c); };
      sw.append(b);
    }
    const mais = document.createElement('button'); mais.type = 'button'; mais.className = 'mais'; mais.textContent = '+'; mais.title = 'Guardar a cor atual nas cores da marca';
    mais.onclick = () => { const c = (atual && atual()) || campoAtual(); if (c && !CORES.adicionar(c)) alert('Até ' + MAX + ' cores da marca.'); };
    if (comMais) sw.append(mais);
    if (!l.length) { const v = document.createElement('span'); v.className = 'vazia'; v.textContent = comMais ? 'Guarde a cor atual: ela aparece em todas as ferramentas.' : 'Nenhuma ainda. As que você guardar aparecem em todas as ferramentas.'; sw.append(v); }
    el.append(sw);
  };
  CORES.ouvir(desenhar); desenhar();
  return el;
}
