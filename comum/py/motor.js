/* Roda o Python da ferramenta dentro do navegador (Pyodide), num processo à parte da tela.
 * A página manda pedidos iguais aos que mandaria ao servidor; nav.py responde com o mesmo código da versão do computador.
 * Nada do que o usuário abre sai do aparelho. */
const PY = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
let py, nav, pronto, cfg, rodando = false;
const vistos = new Map();                       // endereço interno -> blob: já entregue à página
const diz = (m) => postMessage(m);

async function preparar(c) {
  cfg = c;
  diz({ tipo: 'fase', texto: 'Baixando o motor', parte: 0.1 });
  const zip = fetch(cfg.zip).then((r) => { if (!r.ok) throw new Error('motor ' + r.status); return r.arrayBuffer(); });
  const { loadPyodide } = await import(PY + 'pyodide.mjs');
  py = await loadPyodide({ indexURL: PY });
  diz({ tipo: 'fase', texto: 'Baixando as bibliotecas', parte: 0.35 });
  await py.loadPackage(cfg.pacotes.map((a) => PY + a), { messageCallback() {} });
  py.unpackArchive(await zip, 'zip', { extractDir: '/app' });
  diz({ tipo: 'fase', texto: 'Ligando', parte: 0.8 });
  py.runPython("import sys; sys.path[:0] = ['/app', '/app/libs']");
  nav = py.pyimport('nav');
  diz({ tipo: 'pronto' });
}

function chamar(metodo, url, cab, corpo) {       // corpo: caminho no disco virtual, texto ou vazio
  const r = nav.pedido(metodo, url, JSON.stringify(cab || {}), corpo ?? '');
  const [status, tipo, dados] = r.toJs({ create_pyproxies: false }); r.destroy();
  return { status, tipo, dados };
}
// Endereços que só existem aqui dentro viram blob:, que a página consegue mostrar e baixar.
function trocar(v, usados) {
  if (Array.isArray(v)) return v.map((x) => trocar(x, usados));
  if (v && typeof v === 'object') { for (const k in v) v[k] = trocar(v[k], usados); return v; }
  if (typeof v !== 'string' || !/^\/(arquivo\/|api\/[^/]+\/baixar\/)/.test(v)) return v;
  if (!vistos.has(v)) { const a = chamar('GET', v); if (a.status !== 200) return v; vistos.set(v, URL.createObjectURL(new Blob([a.dados], { type: a.tipo }))); }
  usados.add(v); return vistos.get(v);
}
function responder(r, ehEstado) {
  if (!/json/.test(r.tipo)) return r;
  const usados = new Set(), j = trocar(JSON.parse(new TextDecoder().decode(r.dados)), usados);
  if (ehEstado) for (const [k, b] of vistos) if (!usados.has(k)) { URL.revokeObjectURL(b); vistos.delete(k); }
  return { status: r.status, tipo: r.tipo, json: j };
}
const ehEstado = (u) => /\/estado$/.test(u);

async function atender(m) {
  let corpo = m.corpo;
  if (m.arquivos) {                              // um arquivo por vez, para não dobrar a memória
    let ult; const soma = {};
    for (const [i, a] of m.arquivos.entries()) {
      diz({ tipo: 'envio', id: m.id, parte: i / m.arquivos.length });
      py.FS.writeFile('/tmp/chegou', new Uint8Array(await a.arquivo.arrayBuffer()));
      ult = responder(chamar(m.metodo, m.url, { ...m.cab, 'x-campo': a.campo, 'x-nome': a.nome }, '/tmp/chegou'));
      if (ult.status < 400) for (const k in ult.json) soma[k] = Array.isArray(ult.json[k]) ? [...(soma[k] || []), ...ult.json[k]] : ult.json[k];
      else soma.erro = ult.json?.erro;
    }
    try { py.FS.unlink('/tmp/chegou'); } catch {}
    const deu = Object.keys(soma).some((k) => k !== 'erro');
    return { status: deu ? 200 : ult.status, tipo: 'application/json', json: soma };
  }
  if (corpo instanceof Blob) { py.FS.writeFile('/tmp/chegou', new Uint8Array(await corpo.arrayBuffer())); corpo = '/tmp/chegou'; }
  return responder(chamar(m.metodo, m.url, m.cab, corpo), ehEstado(m.url));
}

// Fila de trabalho pesado (só a Cor de fotos usa): um item por vez, atendendo pedidos entre um e outro.
async function trabalhar() {
  if (rodando || !nav.proximo) return;
  rodando = true;
  try {
    for (let url; (url = nav.proximo()); ) {
      diz({ tipo: 'ocupado', estado: responder(chamar('GET', url), true).json });
      await new Promise((r) => setTimeout(r, 30));
      nav.passo();
      diz({ tipo: 'livre' });
      await new Promise((r) => setTimeout(r, 30));
    }
  } finally { rodando = false; diz({ tipo: 'livre' }); }
}

function falhou(e) {
  const t = String(e && e.message || e); console.error(t);
  diz({ tipo: 'morreu', memoria: /memory|alloc|unreachable|out of bounds/i.test(t), texto: t.slice(-300) });
}
let vez = Promise.resolve();                      // pedidos em ordem de chegada
onmessage = ({ data: m }) => {
  if (m.tipo === 'ligar') { pronto = preparar(m.cfg); pronto.catch(falhou); return; }
  vez = vez.then(async () => {
    try { await pronto; } catch { return; }
    try {
      const r = await atender(m);
      diz({ ...r, mime: r.tipo, tipo: 'resposta', id: m.id });
      trabalhar().catch(falhou);
    } catch (e) { diz({ tipo: 'resposta', id: m.id, status: 500, mime: 'application/json', json: { erro: String(e.message || e).trim().split('\n').pop() } }); if (e.name !== 'PythonError') falhou(e); }
  });
};
