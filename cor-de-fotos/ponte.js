/* Liga a tela ao Python que roda no navegador (motor.js): os pedidos que iriam ao servidor vão para ele.
 * A página define window.MOTOR = { zip, pacotes, peso } antes deste arquivo; sem zip, o motor é só JavaScript (Cor de fotos). */
(function () {
  const cfg = window.MOTOR, base = new URL('.', document.currentScript.src), esperas = new Map();
  const nosso = (u) => { const x = new URL(u, location.href); return x.origin === location.origin && x.pathname.startsWith('/api/') ? x.pathname + x.search : null; };
  let n = 0, ultimo = null, ocupadoDesde = 0, morto = false;

  // ---------- aviso de preparo
  const css = document.createElement('style');
  css.textContent = `.py-aviso{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:rgba(4,4,4,.72);backdrop-filter:blur(6px);font-family:'DM Sans',system-ui,sans-serif;color:#f2f2f2;padding:20px}
  .py-aviso[hidden]{display:none}.py-caixa{width:min(380px,100%);background:#0b0b0b;border:1px solid #2a2a2a;border-radius:16px;padding:24px;box-sizing:border-box}
  .py-caixa b{display:block;font-weight:500;font-size:18px;margin-bottom:6px}.py-caixa p{margin:0;font-size:14px;line-height:1.5;color:#a3a3a3}
  .py-barra{height:4px;border-radius:4px;background:#1d1d1d;margin:18px 0 0;overflow:hidden}.py-barra i{display:block;height:100%;width:4%;background:var(--hub-acento,#f2f2f2);transition:width 1.2s ease}
  .py-caixa button{margin-top:18px;height:42px;padding:0 20px;border:0;border-radius:99px;background:#f2f2f2;color:#040404;font:500 14px 'DM Sans',system-ui,sans-serif;cursor:pointer}`;
  document.head.append(css);
  const cx = document.createElement('div'); cx.className = 'py-aviso'; cx.setAttribute('role', 'status');
  cx.innerHTML = `<div class="py-caixa"><b>Preparando a ferramenta</b><p></p><div class="py-barra"><i></i></div></div>`;
  const texto = (t) => (cx.querySelector('p').textContent = t);
  texto(`Na primeira vez baixa cerca de ${cfg.peso} MB. Depois abre bem mais rápido. Seus arquivos não saem deste aparelho.`);
  if (!cfg.zip) cx.hidden = true;                 // Cor de fotos: motor em JavaScript, abre na hora
  document.body.append(cx);
  function parou(titulo, t) {
    morto = true; cx.hidden = false; cx.querySelector('b').textContent = titulo; texto(t); cx.querySelector('.py-barra').hidden = true;
    if (!cx.querySelector('button')) { const b = document.createElement('button'); b.textContent = 'Recarregar'; b.onclick = () => { window.onbeforeunload = null; location.reload(); }; cx.firstChild.append(b); }
  }

  // ---------- conversa com o motor
  const w = new Worker(new URL('motor.js' + (cfg.v ? '?v=' + cfg.v : ''), base), { type: 'module' });
  w.onerror = () => parou('Não consegui ligar a ferramenta', 'Confira a internet e recarregue a página.');
  w.onmessage = ({ data: m }) => {
    if (m.tipo === 'fase') cx.querySelector('i').style.width = m.parte * 100 + '%';
    else if (m.tipo === 'pronto') { cx.hidden = true; window.MOTOR.pronto = true; }
    else if (m.tipo === 'ocupado') { ultimo = m.estado; ocupadoDesde = Date.now(); }
    else if (m.tipo === 'livre') ocupadoDesde = 0;
    else if (m.tipo === 'envio') esperas.get(m.id)?.andou?.(m.parte);
    else if (m.tipo === 'morreu') {
      if (!window.MOTOR.pronto) parou('Não consegui ligar a ferramenta', 'Confira a internet e recarregue. Se continuar, atualize o navegador deste aparelho.');
      else parou(m.memoria ? 'Faltou memória neste aparelho' : 'A ferramenta parou', m.memoria ? 'O arquivo é grande demais para ele. Recarregue e tente um arquivo menor, ou abra num computador.' : 'Recarregue a página para continuar.');
    }
    else if (m.tipo === 'resposta') { const e = esperas.get(m.id); esperas.delete(m.id); e?.ok(m); }
  };
  w.postMessage({ tipo: 'ligar', cfg: cfg.zip ? { zip: new URL(cfg.zip, location.href).href, pacotes: cfg.pacotes } : {} });

  function pedir(metodo, url, cab, corpo, andou) {
    if (morto) return Promise.reject(new Error('Recarregue a página.'));
    // enquanto uma foto é processada, a tela continua recebendo o último estado, com o tempo correndo
    if (ocupadoDesde && ultimo && /\/estado$/.test(url)) {
      const e = structuredClone(ultimo); for (const f of e.fotos || []) if (f.tarefa) f.tarefa.segundos = Math.round((Date.now() - ocupadoDesde) / 1000);
      return Promise.resolve({ status: 200, mime: 'application/json', json: e });
    }
    const m = { id: ++n, metodo, url, cab };
    if (corpo instanceof FormData) m.arquivos = [...corpo].map(([campo, arquivo]) => ({ campo, arquivo, nome: arquivo.name }));
    else m.corpo = corpo;
    return new Promise((ok) => { esperas.set(m.id, { ok, andou }); w.postMessage(m); });
  }
  const bruto = (r) => (r.json !== undefined ? JSON.stringify(r.json) : r.dados);

  const fetchReal = window.fetch.bind(window);
  window.fetch = async (u, o = {}) => {
    const p = nosso(typeof u === 'string' ? u : u.url || u); if (!p) return fetchReal(u, o);
    const r = await pedir(o.method || 'GET', p, o.headers, o.body);
    return new Response(bruto(r), { status: r.status, headers: { 'Content-Type': r.mime } });
  };
  // só o que a tela usa do XMLHttpRequest: envio com barra de progresso
  window.XMLHttpRequest = function () {
    let alvo; const up = {};
    const eu = { upload: up, status: 0, responseText: '',
      open(m, u) { const p = nosso(u); if (!p) throw new Error('endereço externo'); alvo = [m, p]; },
      async send(c) { try { const r = await pedir(alvo[0], alvo[1], {}, c, (x) => up.onprogress?.({ lengthComputable: true, loaded: x, total: 1 })); eu.status = r.status; eu.responseText = bruto(r); eu.onload?.(); } catch (e) { eu.onerror?.(e); } } };
    return eu;
  };
  window.MOTOR.baixar = async (url, nome) => {
    const r = await pedir('GET', nosso(url)); if (r.status !== 200) throw new Error(r.json?.erro || 'Arquivo não encontrado.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.dados], { type: r.mime })); a.download = nome; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  window.MOTOR.pedir = pedir;
})();
