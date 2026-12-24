"use strict";
/* color-match — interface local. Conversa com app.py; todo o processamento é feito no Python. */

const $ = (s, el = document) => el.querySelector(s);
const PADRAO = { intensidade: 100, int_tom: 100, int_cor: 100, int_refino: 50, int_grao: 100, int_nitidez: 100,
                 tolerancia: 5, sem_grao: false, sem_nitidez: false, cores: [] };
const CONTROLES = [
  ["intensidade", "Intensidade geral", "multiplica todas as etapas"],
  ["int_tom", "Tom", "exposição, pretos/brancos, contraste"],
  ["int_cor", "Cor", "temperatura, tint, saturação, sombras/altas"],
  ["int_refino", "Refino de cor", "color-matcher · acima de 50% tende a exagerar"],
  ["int_grao", "Grão", "adiciona ou suaviza o granulado"],
  ["int_nitidez", "Nitidez", "só realça, nunca desfoca"],
];
const ABAS = [["comparar", "Comparar"], ["zoom", "100%"], ["antes", "Antes"], ["depois", "Depois"], ["ref", "Referência × depois"], ["protecao", "Proteção"]];

let sid = null;
let estado = null;
let cfg = carregarCfg();
const cards = new Map();            // nome -> elemento
const vistas = new Map();           // nome -> {modo, pos}
let timer = null;
let enviando = false;

// ---------------- utilidades ----------------
function carregarCfg() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem("cm_cfg") || "{}") }; } catch { return { ...PADRAO }; }
}
function salvarCfg() { try { localStorage.setItem("cm_cfg", JSON.stringify(cfg)); } catch {} }
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function num(v, casas = 1) { return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }); }
function enc(n) { return encodeURIComponent(n); }

let avisoTimer;
function aviso(msg, erro = false) {
  const a = $("#aviso");
  a.textContent = msg; a.classList.toggle("erro", erro); a.hidden = false;
  clearTimeout(avisoTimer); avisoTimer = setTimeout(() => (a.hidden = true), erro ? 6000 : 3200);
}

async function api(caminho, opts = {}) {
  const r = await fetch(caminho, opts);
  let dados = null;
  try { dados = await r.json(); } catch {}
  if (!r.ok) throw new Error((dados && dados.erro) || `erro ${r.status}`);
  return dados;
}
const post = (c, corpo) => api(c, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });

function opcoesAtuais() {
  return {
    intensidade: cfg.intensidade / 100, int_tom: cfg.int_tom / 100, int_cor: cfg.int_cor / 100,
    int_refino: cfg.int_refino / 100, int_grao: cfg.int_grao / 100, int_nitidez: cfg.int_nitidez / 100,
    tolerancia: Number(cfg.tolerancia), sem_grao: !!cfg.sem_grao, sem_nitidez: !!cfg.sem_nitidez, cores: cfg.cores,
  };
}
function mesmasOpcoes(a, b) {
  if (!a || !b) return false;
  for (const k of ["intensidade", "int_tom", "int_cor", "int_refino", "int_grao", "int_nitidez", "tolerancia"])
    if (Math.abs(Number(a[k]) - Number(b[k])) > 1e-6) return false;
  if (!!a.sem_grao !== !!b.sem_grao || !!a.sem_nitidez !== !!b.sem_nitidez) return false;
  const ca = (a.cores || []).map(c => c.toUpperCase()).sort().join(), cb = (b.cores || []).map(c => c.toUpperCase()).sort().join();
  return ca === cb;
}

// ---------------- sessão ----------------
async function iniciarSessao() {
  sid = null;   // no navegador cada visita começa do zero
  if (sid) {
    try { estado = await api(`/api/${sid}/estado`); render(); agendar(); return; } catch {}
  }
  await novaSessao();
  agendar();
}
async function novaSessao() {
  const r = await post("/api/sessao");
  sid = r.sid; localStorage.setItem("cm_sid", sid);
  cards.forEach(c => c.remove()); cards.clear(); vistas.clear();
  await atualizar();
}

async function atualizar() {
  if (!sid) return;
  try { estado = await api(`/api/${sid}/estado`); render(); }
  catch (e) { console.warn(e); }
}
function agendar() {
  clearTimeout(timer);
  const rapido = enviando || (estado && estado.ocupado > 0);
  timer = setTimeout(async () => { await atualizar(); agendar(); }, rapido ? 900 : 3500);
}

// ---------------- painel lateral ----------------
function montarControles() {
  const box = $("#controles");
  box.innerHTML = "";
  for (const [k, rot, ajuda] of CONTROLES) {
    const c = el("div", "controle");
    const topo = el("div", "controle-topo");
    const lab = el("label", null, rot); lab.htmlFor = k;
    const out = el("output"); out.id = `${k}-v`;
    topo.append(lab, out);
    const r = el("input"); r.type = "range"; r.id = k; r.min = 0; r.max = 100; r.step = 5;
    r.addEventListener("input", () => { cfg[k] = Number(r.value); pintarRange(r); out.textContent = `${r.value}%`; salvarCfg(); render(); });
    c.append(topo, el("small", null, ajuda), r);
    box.append(c);
  }
  for (const k of ["sem_grao", "sem_nitidez"]) $(`#${k}`).addEventListener("change", e => { cfg[k] = e.target.checked; salvarCfg(); render(); });
  const tol = $("#tolerancia");
  tol.addEventListener("input", () => { cfg.tolerancia = Number(tol.value); $("#tolerancia-v").textContent = num(tol.value, 1); pintarRange(tol); salvarCfg(); render(); });
  aplicarCfgNaTela();
}
function pintarRange(r) { r.style.setProperty("--p", `${((r.value - r.min) / (r.max - r.min)) * 100}%`); }
function aplicarCfgNaTela() {
  for (const [k] of CONTROLES) { const r = $(`#${k}`); r.value = cfg[k]; pintarRange(r); $(`#${k}-v`).textContent = `${cfg[k]}%`; }
  $("#sem_grao").checked = cfg.sem_grao; $("#sem_nitidez").checked = cfg.sem_nitidez;
  const tol = $("#tolerancia"); tol.value = cfg.tolerancia; pintarRange(tol); $("#tolerancia-v").textContent = num(cfg.tolerancia, 1);
  renderCores();
}
function renderCores() {
  const box = $("#cores"); box.innerHTML = "";
  for (const c of cfg.cores) {
    const chip = el("span", "chip"); const bola = el("i"); bola.style.background = c;
    const x = el("button", null, "×"); x.title = `Remover ${c}`; x.setAttribute("aria-label", `Remover ${c}`);
    x.onclick = () => { cfg.cores = cfg.cores.filter(v => v !== c); salvarCfg(); renderCores(); render(); };
    chip.append(bola, document.createTextNode(c), x); box.append(chip);
  }
}
function adicionarCor(v) {
  v = (v || "").trim().toUpperCase(); if (!v.startsWith("#")) v = "#" + v;
  if (!/^#[0-9A-F]{6}$/.test(v)) { aviso("Use o formato #RRGGBB", true); return; }
  if (!cfg.cores.includes(v)) cfg.cores.push(v);
  salvarCfg(); renderCores(); render(); $("#cor-texto").value = "";
}

// ---------------- envio de arquivos ----------------
function enviar(arquivos, destino) {
  const lista = [...arquivos].filter(f => /\.(jpe?g|png|tiff?)$/i.test(f.name));
  if (!lista.length) { aviso("Envie arquivos JPG, PNG ou TIFF", true); return Promise.resolve(); }
  const fd = new FormData(); lista.forEach(f => fd.append("arquivos", f, f.name));
  const barra = $("#envio"), txt = $("#envio span"), prog = $("#envio i");
  barra.hidden = false; enviando = true; agendar();
  const total = lista.reduce((s, f) => s + f.size, 0);
  txt.textContent = `Enviando ${lista.length} arquivo${lista.length > 1 ? "s" : ""} (${(total / 1048576).toFixed(0)} MB)…`;
  return new Promise(res => {
    const x = new XMLHttpRequest();
    x.open("POST", `/api/${sid}/${destino}`);
    x.upload.onprogress = e => { if (e.lengthComputable) prog.style.width = `${(e.loaded / e.total) * 100}%`; };
    x.onload = async () => {
      enviando = false; barra.hidden = true; prog.style.width = "0";
      if (x.status >= 400) { let m = "falha no envio"; try { m = JSON.parse(x.responseText).erro; } catch {} aviso(m, true); }
      else if (destino === "referencia") aviso("Referência carregada. Clique em Igualar todas para usar a nova referência.");
      await atualizar(); res();
    };
    x.onerror = () => { enviando = false; barra.hidden = true; aviso("Falha no envio", true); res(); };
    x.send(fd);
  });
}

function prepararZona(zona, input, destino) {
  zona.addEventListener("click", e => { if (!e.target.closest("button")) input.click(); });
  zona.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", () => { enviar(input.files, destino); input.value = ""; });
  zona.addEventListener("dragover", e => { e.preventDefault(); e.stopPropagation(); zona.classList.add("sobre"); });
  zona.addEventListener("dragleave", () => zona.classList.remove("sobre"));
  zona.addEventListener("drop", e => { e.preventDefault(); e.stopPropagation(); zona.classList.remove("sobre"); enviar(e.dataTransfer.files, destino); });
}
// soltar em qualquer outro lugar da janela = fotos
window.addEventListener("dragover", e => e.preventDefault());
window.addEventListener("drop", e => { e.preventDefault(); if (e.dataTransfer.files.length) enviar(e.dataTransfer.files, "fotos"); });

// ---------------- render ----------------
function render() {
  if (!estado) return;
  // referência
  const zr = $("#zona-ref"), refs = $("#refs");
  zr.classList.toggle("tem", estado.referencias.length > 0);
  const chaveRefs = estado.referencias.map(r => r.url).join("|");
  if (refs.dataset.k !== chaveRefs) {
    refs.dataset.k = chaveRefs; refs.innerHTML = "";
    for (const r of estado.referencias) {
      const it = el("div", "ref-item"); const im = el("img"); im.src = r.url; im.alt = r.nome;
      const x = el("button", "icone", "×"); x.title = "Remover referência"; x.setAttribute("aria-label", "Remover referência");
      x.onclick = async e => { e.stopPropagation(); await api(`/api/${sid}/referencia/${enc(r.nome)}`, { method: "DELETE" }); atualizar(); };
      it.append(im, el("span", null, r.nome), x); refs.append(it);
    }
    if (estado.referencias.length) refs.append(el("div", "ref-mais", "clique ou solte para adicionar outra"));
  }
  // fila
  const trab = estado.fotos.filter(f => f.tarefa && f.tarefa.estado === "processando").length;
  const naFila = estado.fotos.filter(f => f.tarefa && f.tarefa.estado === "fila").length;
  const sf = $("#status-fila");
  sf.hidden = !(trab || naFila);
  sf.textContent = [trab ? `processando ${trab}` : "", naFila ? `${naFila} na fila` : ""].filter(Boolean).join(" · ");
  // zip
  const aprovadas = estado.fotos.filter(f => f.resultado && f.resultado.aprovada).length;
  const zip = $("#btn-zip");
  zip.classList.toggle("desativado", !aprovadas); zip.setAttribute("aria-disabled", String(!aprovadas));
  zip.href = aprovadas ? `/api/${sid}/zip` : "#";
  zip.textContent = aprovadas ? `Baixar aprovadas (${aprovadas}) .zip` : "Baixar aprovadas (.zip)";
  $("#btn-igualar").disabled = !estado.fotos.length;
  $("#vazio").hidden = estado.fotos.length > 0;
  // guia da tela vazia: marca o passo feito e destaca o próximo
  const temRef = estado.referencias.length > 0, temFotos = estado.fotos.length > 0;
  $("#passo-ref").className = temRef ? "feito" : "agora";
  $("#passo-fotos").className = temFotos ? "feito" : (temRef ? "agora" : "");
  $("#passo-igualar").className = temRef && temFotos ? "agora" : "";
  document.body.classList.toggle("sem-ref", !temRef);
  // cards
  const nomes = new Set(estado.fotos.map(f => f.nome));
  for (const [n, c] of cards) if (!nomes.has(n)) { c.remove(); cards.delete(n); }
  const lista = $("#lista");
  estado.fotos.forEach((f, i) => {
    let c = cards.get(f.nome);
    if (!c) { c = criarCard(f.nome); cards.set(f.nome, c); }
    if (lista.children[i] !== c) lista.insertBefore(c, lista.children[i] || null);
    atualizarCard(c, f);
  });
}

function criarCard(nome) {
  const c = $("#tpl-card").content.firstElementChild.cloneNode(true);
  c.dataset.nome = nome;
  $(".card-nome", c).textContent = nome; $(".card-nome", c).title = nome;
  vistas.set(nome, { modo: "comparar", pos: 50 });
  const abas = $(".card-abas", c);
  for (const [m, rot] of ABAS) {
    const b = el("button", "aba", rot); b.dataset.modo = m; b.setAttribute("role", "tab");
    b.onclick = () => { vistas.get(nome).modo = m; atualizarCard(c, fotoPorNome(nome)); };
    abas.append(b);
  }
  $(".remover", c).onclick = async () => {
    if (!confirm(`Remover ${nome} desta sessão?`)) return;
    await api(`/api/${sid}/fotos/${enc(nome)}`, { method: "DELETE" }); atualizar();
  };
  $(".refazer", c).onclick = () => processarFotos([nome]);
  $(".aprovar", c).onclick = async () => {
    const f = fotoPorNome(nome);
    if (!f || !f.resultado) return;
    try { await post(`/api/${sid}/aprovar`, { nomes: [nome] }); }
    catch (e) { aviso(e.message, true); return; }
    baixar(f.resultado.urls.baixar, nome);
    aviso(`${nome} aprovada: download iniciado.`);
    atualizar();
  };
  $(".desaprovar", c).onclick = async () => { await post(`/api/${sid}/aprovar`, { nomes: [nome], desfazer: true }); atualizar(); };
  const inp = $(".mascara-btn input", c);
  inp.onchange = async () => {
    if (!inp.files[0]) return;
    const fd = new FormData(); fd.append("arquivo", inp.files[0]); inp.value = "";
    try { await api(`/api/${sid}/fotos/${enc(nome)}/mascara`, { method: "POST", body: fd }); aviso("Máscara salva. Clique em Refazer para aplicar."); }
    catch (e) { aviso(e.message, true); }
    atualizar();
  };
  $(".remover-mascara", c).onclick = async () => { await api(`/api/${sid}/fotos/${enc(nome)}/mascara`, { method: "DELETE" }); atualizar(); };
  $(".ampliar", c).onclick = () => abrirVisor(nome);
  return c;
}
function fotoPorNome(n) { return estado.fotos.find(f => f.nome === n); }
function baixar(href, nome) { const a = document.createElement("a"); a.href = href; a.download = nome; document.body.append(a); a.click(); a.remove(); }

function atualizarCard(c, f) {
  if (!f) return;
  const p = f.resultado, t = f.tarefa, v = vistas.get(f.nome);
  const ocupado = t && (t.estado === "fila" || t.estado === "processando");
  c.classList.toggle("trabalhando", !!ocupado);
  c.classList.toggle("tem-previa", !!p);
  // pílula
  const pil = $(".pilula", c); pil.className = "pilula";
  const finalOk = p && p.aprovada;
  if (t && t.estado === "processando") { pil.classList.add("trab"); pil.textContent = `Igualando… ${t.segundos}s`; }
  else if (t && t.estado === "fila") { pil.classList.add("trab"); pil.textContent = "Na fila"; }
  else if (t && t.estado === "erro") { pil.classList.add("erro"); pil.textContent = "Erro"; }
  else if (finalOk) { pil.classList.add("aprov"); pil.textContent = "Aprovada"; }
  else if (p) { pil.classList.add("ok"); pil.textContent = "Pronta para avaliar"; }
  else pil.textContent = "Aguardando";
  $(".ocupado-txt", c).textContent = !t ? "" : t.estado === "fila" ? "Na fila…" : `Igualando em resolução total… ${t.segundos}s`;
  // abas
  for (const b of $(".card-abas", c).children) {
    const m = b.dataset.modo;
    b.disabled = !p || (m === "protecao" && !p.urls.protecao) || (m === "ref" && !estado.referencias.length);
    b.setAttribute("aria-selected", String(!!p && v.modo === m));
  }
  $(".card-abas", c).hidden = !p;
  // imagem
  if (p && v.modo === "protecao" && !p.urls.protecao) v.modo = "comparar";
  const chave = p ? `${v.modo}|${p.versao}|${estado.referencias[0] ? estado.referencias[0].url : ""}` : `orig|${f.miniatura}`;
  const vista = $(".vista", c);
  if (vista.dataset.k !== chave) {
    vista.dataset.k = chave;
    desenharVista(vista, f, v.modo, n => (v.pos = n));
  }
  // textos
  $(".ajustes", c).textContent = p ? p.ajustes : "";
  const met = $(".metricas", c); met.innerHTML = "";
  if (p) {
    const a = p.metricas_antes, d = p.metricas_depois;
    const melhora = Math.round((1 - d.de_faixas / a.de_faixas) * 100);
    met.append(metrica("Distância de cor (ΔE)", `${num(a.de_faixas)} → `, num(d.de_faixas), melhora > 0 ? `−${melhora}%` : ""));
    met.append(metrica("Grão", `${num(p.grao.antes * 1000)} → `, num(p.grao.depois * 1000), `ref ${num(p.grao.referencia * 1000)}`));
    if (p.protegido != null) met.append(metrica("Protegido", "", `${num(p.protegido * 100)}%`, ""));
  }
  const al = [];
  if (t && t.estado === "erro") al.push(`Erro: ${t.erro}`);
  if (p) {
    if (p.ref_desatualizada) al.push("A referência mudou depois deste resultado: clique em Refazer.");
    else if (p.mascara_desatualizada) al.push("A máscara mudou depois deste resultado: clique em Refazer.");
    else if (!mesmasOpcoes(p.opcoes, opcoesAtuais())) al.push("Os ajustes da barra lateral mudaram: Refazer aplica os novos.");
    if (p.limitados && p.limitados.length) al.push(`Chegou ao limite de segurança em ${p.limitados.join(", ")} (segurei para não exagerar).`);
    (p.avisos || []).forEach(a => al.push(a));
  }
  $(".alertas", c).textContent = al.join(" ");
  const pre = $(".relatorio pre", c); if (p && pre.textContent !== p.relatorio) pre.textContent = p.relatorio;
  // máscara
  const mb = $(".mascara-btn", c);
  mb.classList.toggle("tem", f.mascara); $("span", mb).textContent = f.mascara ? "Máscara ✓" : "Máscara";
  mb.title = f.mascara ? "Trocar a máscara (PNG, branco = protegido)" : "Enviar máscara PNG (branco = protegido)";
  $(".remover-mascara", c).hidden = !f.mascara;
  // ações
  const semRef = !estado.referencias.length;
  const refazer = $(".refazer", c);
  refazer.textContent = p ? "Refazer" : "Igualar";
  refazer.disabled = !!ocupado || semRef;
  const aprovar = $(".aprovar", c);
  aprovar.hidden = !!finalOk;
  aprovar.disabled = !p || !!ocupado;
  const dl = $(".downloads", c); dl.hidden = !finalOk;
  if (finalOk) {
    $(".baixar-img", c).href = p.urls.baixar; $(".baixar-img", c).download = f.nome;
    $(".baixar-cube", c).href = p.urls.cube; $(".baixar-cube", c).download = p.arquivos.cube;
    $(".baixar-rel", c).href = p.urls.relatorio; $(".baixar-rel", c).download = p.arquivos.relatorio;
  }
}

function metrica(rotulo, antes, depois, extra) {
  const m = el("span", "met");
  m.append(document.createTextNode(`${rotulo} ${antes}`), el("b", null, depois));
  if (extra) m.append(el("span", extra.startsWith("−") ? "bom" : "", extra));
  return m;
}

// ---------------- vistas (comparador, lado a lado) ----------------
function imagem(src, cls) { const i = el("img", cls); i.src = src; i.alt = ""; i.draggable = false; return i; }

function desenharVista(vista, f, modo, aoMover, posInicial) {
  vista.innerHTML = "";
  if (vista._obs) { vista._obs.disconnect(); vista._obs = null; }
  const p = f.resultado;
  if (!p) { vista.append(imagem(f.miniatura)); return; }
  const u = p.urls;
  if (modo === "comparar" || modo === "zoom") {
    const comp = el("div", "comp"); comp.tabIndex = 0; comp.setAttribute("aria-label", "Comparar antes e depois (arraste ou use as setas)");
    const pos = posInicial ?? vistas.get(f.nome).pos;
    comp.style.setProperty("--pos", `${pos}%`);
    const z = modo === "zoom";
    const depois = imagem(z ? u.zoom_depois : u.depois), antes = imagem(z ? u.zoom_antes : u.antes, "comp-antes");
    comp.append(depois, antes, el("div", "divisor"), el("span", "rotulo esq", z ? "Antes · 100%" : "Antes"),
                el("span", "rotulo dir", z ? "Depois · 100%" : "Depois"));
    vista.append(comp);
    const mover = x => {
      const r = comp.getBoundingClientRect();
      const n = Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100));
      comp.style.setProperty("--pos", `${n}%`); aoMover(n);
    };
    comp.addEventListener("pointerdown", e => { e.preventDefault(); comp.focus({ preventScroll: true }); comp.setPointerCapture(e.pointerId); mover(e.clientX); });
    comp.addEventListener("pointermove", e => { if (comp.hasPointerCapture(e.pointerId)) mover(e.clientX); });
    comp.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const atual = parseFloat(comp.style.getPropertyValue("--pos")) || 50;
      const n = Math.min(100, Math.max(0, atual + (e.key === "ArrowRight" ? 5 : -5)));
      comp.style.setProperty("--pos", `${n}%`); aoMover(n);
    });
    const encaixar = () => {
      if (!depois.naturalWidth) return;
      const r = depois.naturalWidth / depois.naturalHeight, W = vista.clientWidth, H = vista.clientHeight;
      const w = W / H > r ? H * r : W, h = W / H > r ? H : W / r;
      comp.style.width = `${w}px`; comp.style.height = `${h}px`;
      depois.style.width = antes.style.width = "100%"; depois.style.height = antes.style.height = "100%";
    };
    depois.onload = encaixar;
    vista._obs = new ResizeObserver(encaixar); vista._obs.observe(vista);
  } else if (modo === "ref") {
    const lado = el("div", "lado");
    const a = el("figure"); a.append(imagem(estado.referencias[0].url), el("span", "rotulo esq", "Referência"));
    const b = el("figure"); b.append(imagem(u.depois), el("span", "rotulo esq", "Depois"));
    lado.append(a, b); vista.append(lado);
  } else {
    const src = modo === "antes" ? u.antes : modo === "protecao" ? u.protecao : u.depois;
    const fig = el("div", "lado"); fig.style.gridTemplateColumns = "1fr";
    const fg = el("figure"); fg.append(imagem(src), el("span", "rotulo esq", modo === "antes" ? "Antes" : modo === "protecao" ? "Proteção (magenta)" : "Depois"));
    fig.append(fg); vista.append(fig);
  }
}

// visor ampliado
let visorNome = null;
function abrirVisor(nome) {
  const f = fotoPorNome(nome); if (!f) return;
  visorNome = nome;
  $("#visor").hidden = false; $("#visor-nome").textContent = nome;
  document.body.style.overflow = "hidden";
  desenharVisor();
}
function desenharVisor() {
  const f = fotoPorNome(visorNome); if (!f) return fecharVisor();
  const v = vistas.get(visorNome);
  const abas = $("#visor-abas"); abas.innerHTML = "";
  if (f.resultado) for (const [m, rot] of ABAS) {
    if (m === "protecao" && !f.resultado.urls.protecao) continue;
    const b = el("button", "aba", rot); b.setAttribute("aria-selected", String(v.modo === m));
    b.onclick = () => { v.modo = m; desenharVisor(); const c = cards.get(visorNome); if (c) atualizarCard(c, f); };
    abas.append(b);
  }
  const corpo = $("#visor-corpo");
  corpo.innerHTML = "";
  const caixa = el("div", "vista"); caixa.style.position = "relative"; caixa.style.width = "100%"; caixa.style.height = "100%";
  corpo.append(caixa);
  desenharVista(caixa, f, v.modo, n => {
    v.pos = n;
    const c = cards.get(visorNome); const comp = c && $(".comp", c); if (comp) comp.style.setProperty("--pos", `${n}%`);
  });
}
function fecharVisor() { $("#visor").hidden = true; visorNome = null; document.body.style.overflow = ""; $("#visor-corpo").innerHTML = ""; }
$("#visor-fechar").onclick = fecharVisor;
document.addEventListener("keydown", e => { if (e.key === "Escape" && visorNome) fecharVisor(); });

// ---------------- ações ----------------
async function processarFotos(nomes) {
  if (!estado.referencias.length) { aviso("Envie a imagem de referência primeiro", true); return; }
  try { await post(`/api/${sid}/processar`, { nomes, opcoes: opcoesAtuais() }); }
  catch (e) { aviso(e.message, true); return; }
  await atualizar(); agendar();
}

$("#btn-igualar").onclick = () => {
  if (!estado.fotos.length) { aviso("Arraste fotos para a área principal", true); return; }
  processarFotos(null);
};
$("#btn-padrao").onclick = () => { cfg = { ...PADRAO, cores: cfg.cores }; salvarCfg(); aplicarCfgNaTela(); render(); };
$("#btn-nova").onclick = async () => {
  if (!confirm("Começar do zero? As fotos desta sessão saem da tela. Baixe antes o que quiser guardar.")) return;
  await novaSessao(); aviso("Sessão nova criada.");
};
$("#cor-add").onclick = () => adicionarCor($("#cor-texto").value || $("#cor-picker").value);
$("#cor-texto").addEventListener("keydown", e => { if (e.key === "Enter") adicionarCor(e.target.value); });
$("#cor-picker").addEventListener("change", e => adicionarCor(e.target.value));

prepararZona($("#zona-ref"), $("#input-ref"), "referencia");
prepararZona($("#zona-fotos"), $("#input-fotos"), "fotos");
montarControles();
iniciarSessao();

// "Baixar aprovadas" fica sempre na cor da ferramenta; sem foto aprovada, explica o que falta
$("#btn-zip").addEventListener("click", e => { if (e.currentTarget.classList.contains("desativado")) { e.preventDefault(); aviso("Aprove ao menos uma foto para baixar."); } });

// ---------- só na internet: o .zip vem do motor local e fechar a página perde o que não foi baixado
$("#btn-zip").addEventListener("click", e => { e.preventDefault(); if (sid && !e.currentTarget.classList.contains("desativado"))
  MOTOR.baixar(`/api/${sid}/zip`, `cor-de-fotos-${new Date().toISOString().slice(0, 10)}.zip`).catch(x => aviso(x.message, true)); });
window.onbeforeunload = e => { if (estado && estado.fotos.length) e.preventDefault(); };
