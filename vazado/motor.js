/* Vazado · motor de geração de padrões de furos.
 * Funções puras: recebe o estado (mesmos parâmetros da ferramenta de referência) e devolve a lista de furos.
 * Roda num Web Worker (motor-worker) e também na página (exportação).
 * Coordenadas em mm, origem no centro da tela, x para a direita, z para baixo.
 */
(function (raiz) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;

  // ------------------------------------------------------------------ utilidades
  const mulberry = (s) => () => { let t = (s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const frac = (v) => v - Math.floor(v);

  // camadas: aceita lista de nós solta ou lista de camadas {nodes,isClosed}
  const camadas = (e) => !e ? [] : Array.isArray(e) ? (e.length === 0 ? [] : ('x' in e[0] ? [{ nodes: e, isClosed: true }] : e)) : [];

  // ------------------------------------------------------------------ Bézier
  function cubic(t, p0, c1, c2, p1) {
    const u = 1 - t, uu = u * u, uuu = uu * u, tt = t * t, ttt = tt * t;
    return { x: uuu * p0.x + 3 * uu * t * c1.x + 3 * u * tt * c2.x + ttt * p1.x, y: uuu * p0.y + 3 * uu * t * c1.y + 3 * u * tt * c2.y + ttt * p1.y };
  }
  function cubicD(t, p0, c1, c2, p1) {
    const u = 1 - t;
    return { x: 3 * u * u * (c1.x - p0.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (p1.x - c2.x), y: 3 * u * u * (c1.y - p0.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (p1.y - c2.y) };
  }
  function lut(p0, c1, c2, p1, n = 40) {
    const out = [{ t: 0, len: 0 }]; let L = 0, prev = p0;
    for (let i = 1; i <= n; i++) { const t = i / n, q = cubic(t, p0, c1, c2, p1); L += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; out.push({ t, len: L }); }
    return { len: L, lut: out };
  }
  const CIRC_K = 0.5522847498;
  const circuloPadrao = (r) => { const k = r * CIRC_K; return [{ isClosed: true, isHidden: false, nodes: [
    { x: 0, y: -r, hIn: { x: -k, y: -r }, hOut: { x: k, y: -r } }, { x: r, y: 0, hIn: { x: r, y: -k }, hOut: { x: r, y: k } },
    { x: 0, y: r, hIn: { x: k, y: r }, hOut: { x: -k, y: r } }, { x: -r, y: 0, hIn: { x: -r, y: k }, hOut: { x: -r, y: -k } }] }]; };

  function comprimento(ls) {
    let total = 0, fechadas = 0;
    if (!ls || ls.length === 0) return { totalLength: TAU * 150, closedCount: 1 };
    for (const a of ls) {
      if (a.isHidden || a.nodes.length < 2) continue;
      if (a.isClosed) fechadas++;
      const n = a.nodes;
      for (let i = 0; i < n.length && !(!a.isClosed && i === n.length - 1); i++) { const p = n[i], q = n[(i + 1) % n.length]; total += lut(p, p.hOut, q.hIn, q).len; }
    }
    return { totalLength: total, closedCount: fechadas };
  }

  // distribui pontos ao longo das camadas (modo 'count' ou 'spacing'), com deslocamento e rotação pela tangente
  function amostrar(ls, count, modo, espac, desloc, girar = false) {
    let segs = [], total = 0, h = ls;
    if (!ls || ls.length === 0) h = circuloPadrao(150);
    for (const a of h) {
      if (a.isHidden || a.nodes.length < 2) continue;
      const n = a.nodes;
      for (let i = 0; i < n.length && !(!a.isClosed && i === n.length - 1); i++) {
        const p = n[i], q = n[(i + 1) % n.length], { len, lut: L } = lut(p, p.hOut, q.hIn, q);
        segs.push({ len, p0: p, p1: q, c1: p.hOut, c2: q.hIn, ini: total, fim: total + len, lut: L }); total += len;
      }
    }
    if (total === 0) return [];
    const out = []; let passo;
    if (modo === 'count') passo = total / Math.max(1, count); else passo = Math.max(0.1, espac);
    let d = desloc % total; if (d < 0) d += total;
    const n = modo === 'count' ? count : Math.floor(total / passo);
    for (let k = 0; k < n; k++) {
      let s = segs.find((g) => d >= g.ini && d < g.fim);
      if (!s && d >= total - 0.01) s = segs[segs.length - 1];
      if (!s) s = segs[0];
      const loc = Math.max(0, d - s.ini); let t = 0; const L = s.lut;
      for (let i = 0; i < L.length - 1; i++) if (loc >= L[i].len && loc <= L[i + 1].len) { const dl = L[i + 1].len - L[i].len; t = L[i].t + (L[i + 1].t - L[i].t) * (dl === 0 ? 0 : (loc - L[i].len) / dl); break; }
      if (loc > L[L.length - 1].len) t = 1;
      const q = cubic(t, s.p0, s.c1, s.c2, s.p1); let rot = 0;
      if (girar) {
        let dv = cubicD(t, s.p0, s.c1, s.c2, s.p1);
        if (Math.hypot(dv.x, dv.y) <= 1e-9 * Math.max(1, s.len)) { const a = cubic(Math.max(0, t - 0.001), s.p0, s.c1, s.c2, s.p1), b = cubic(Math.min(1, t + 0.001), s.p0, s.c1, s.c2, s.p1); dv = { x: b.x - a.x, y: b.y - a.y }; }
        rot = Math.atan2(dv.y, dv.x) / RAD;
      }
      out.push({ x: q.x, z: q.y, rotation: rot }); d += passo; if (d >= total) d -= total;
    }
    return out;
  }

  // cantos arredondados de uma polilinha (curvas quadráticas): lista de comandos M/L/Q/Z
  function cantos(pts, r, fechado) {
    const a = [], n = pts.length; if (n < 2) return a;
    const lim = fechado ? n : n - 1, lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    for (let i = 0; i < lim; i++) {
      const pv = pts[(i - 1 + n) % n], p = pts[i], nx = pts[(i + 1) % n], d1 = Math.hypot(p.x - pv.x, p.y - pv.y), d2 = Math.hypot(nx.x - p.x, nx.y - p.y), rr = Math.min(r, d1 * 0.5, d2 * 0.5);
      if (rr < 0.01) a.push([i === 0 ? 'M' : 'L', p.x, p.y]);
      else {
        const A = lerp(pv, p, 1 - rr / d1), B = lerp(p, nx, rr / d2);
        if (i === 0) a.push(fechado ? ['M', A.x, A.y] : ['M', p.x, p.y]); else a.push(['L', A.x, A.y]);
        a.push(['Q', p.x, p.y, B.x, B.y]);
      }
    }
    if (fechado) a.push(['Z']); else { const c = pts[n - 1]; a.push(['L', c.x, c.y]); }
    return a;
  }

  // ------------------------------------------------------------------ espelhamento / rotação de camadas
  function transfNos(nos, centro, escalaPct, angGraus) {
    const s = escalaPct / 100, a = angGraus * RAD, c = Math.cos(a), sn = Math.sin(a);
    const f = (p) => { let x = (p.x - centro.x) * s, y = (p.y - centro.y) * s; if (a !== 0) { const X = x * c - y * sn, Y = x * sn + y * c; x = X; y = Y; } return { x: x + centro.x, y: y + centro.y }; };
    return nos.map((p) => ({ ...f(p), hIn: f(p.hIn), hOut: f(p.hOut) }));
  }
  const espelhaNo = (p) => ({ x: -p.x, y: p.y, hIn: { x: -p.hIn.x, y: p.hIn.y }, hOut: { x: -p.hOut.x, y: p.hOut.y } });
  const inverteNos = (nos) => nos.map((p) => ({ x: p.x, y: p.y, hIn: { ...p.hOut }, hOut: { ...p.hIn } })).reverse();
  function expandeCamada(e) {
    const out = [];
    if (e.isHidden || e.nodes.length === 0) return out;
    const m = e.mirrorMode || 1;
    if (m <= 1) { out.push(e); return out; }
    if (m === 2) {
      const esp = e.nodes.map(espelhaNo); let junta = false;
      if (!e.isClosed) { const a = e.nodes[0], b = e.nodes[e.nodes.length - 1], c = esp[esp.length - 1]; if (dist(b, c) < 5 || (Math.abs(a.x) < 5 && Math.abs(b.x) < 5)) junta = true; }
      if (junta) {
        const orig = e.nodes.map((p) => ({ x: p.x, y: p.y, hIn: { ...p.hIn }, hOut: { ...p.hOut } })), inv = inverteNos(esp), primeiro = inv[0], ult = orig[orig.length - 1];
        let resto = inv; if (dist(ult, primeiro) < 5) { ult.hOut = { ...primeiro.hOut }; resto = inv.slice(1); }
        if (resto.length > 0) { const z = resto[resto.length - 1], o = orig[0]; if (dist(z, o) < 5) { o.hIn = { ...z.hIn }; resto.pop(); } }
        out.push({ ...e, nodes: [...orig, ...resto], isClosed: true });
      } else {
        out.push(e); out.push({ ...e, nodes: esp, rotation: -(e.rotation || 0), groupId: e.groupId ? e.groupId + '_mir' : undefined });
      }
      return out;
    }
    const passo = 360 / m, r = TAU / m; let junta = false, nos = e.nodes;
    if (!e.isClosed && e.nodes.length > 0) {
      const a = e.nodes[0], b = e.nodes[e.nodes.length - 1], ra = transfNos([a], { x: 0, y: 0 }, 100, passo)[0], rb = transfNos([b], { x: 0, y: 0 }, 100, passo)[0];
      if (dist(b, ra) < 5) junta = true; else if (dist(a, rb) < 5) { junta = true; nos = inverteNos(e.nodes); }
    }
    if (junta) {
      const c = [];
      for (let k = 0; k < m; k++) {
        const t = transfNos(nos, { x: 0, y: 0 }, 100, k * passo);
        if (c.length > 0) { const u = c[c.length - 1]; if (dist(u, t[0]) < 5) { u.hOut = { ...t[0].hOut }; c.push(...t.slice(1)); } else c.push(...t); } else c.push(...t);
      }
      if (c.length > 1) { const u = c[c.length - 1], p = c[0]; if (dist(u, p) < 5) { p.hIn = { ...u.hIn }; c.pop(); } }
      out.push({ ...e, nodes: c, isClosed: true });
    } else for (let k = 0; k < m; k++) out.push({ ...e, nodes: transfNos(e.nodes, { x: 0, y: 0 }, 100, k * passo), rotation: (e.rotation || 0) + k * r, groupId: e.groupId && k > 0 ? `${e.groupId}_rot_${k}` : e.groupId });
    return out;
  }
  const expande = (ls) => camadas(ls).flatMap(expandeCamada);

  // deslocamento paralelo de uma camada Bézier (cópias do modo Caminho)
  const unit = (v) => { const l = Math.hypot(v.x, v.y); return l === 0 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l }; };
  const perp = (v) => ({ x: -v.y, y: v.x });
  const tangente = (a, b, lado) => lado === 'start' ? (dist(a, a.hOut) > 0.01 ? unit({ x: a.hOut.x - a.x, y: a.hOut.y - a.y }) : unit({ x: b.x - a.x, y: b.y - a.y })) : (dist(b, b.hIn) > 0.01 ? unit({ x: b.x - b.hIn.x, y: b.y - b.hIn.y }) : unit({ x: b.x - a.x, y: b.y - a.y }));
  function fatorAlca(a, b, off) {
    const ts = tangente(a, b, 'start'), te = tangente(a, b, 'end'), ns = perp(ts), ne = perp(te), dx = b.x - a.x, dy = b.y - a.y, det = ns.x * -ne.y - ns.y * -ne.x;
    if (Math.abs(det) < 1e-4) return 1;
    const R = (dx * -ne.y - dy * -ne.x) / det, aR = Math.abs(R); if (aR < 1e-4) return 1;
    const d = Math.abs(off - R); return d < 0.01 ? 0.01 : d / aR;
  }
  function deslocaCamada(e, off) {
    if (Math.abs(off) < 0.001 || e.nodes.length < 2) return e;
    const n = e.nodes, N = n.length, out = [];
    for (let i = 0; i < N; i++) {
      if (!e.isClosed) {
        if (i === 0) { const b = n[0], c = n[1], nn = perp(tangente(b, c, 'start')), ax = nn.x * off, ay = nn.y * off, k = fatorAlca(b, c, off);
          out.push({ x: b.x + ax, y: b.y + ay, hIn: { x: b.hIn.x + ax, y: b.hIn.y + ay }, hOut: { x: b.x + ax + (b.hOut.x - b.x) * k, y: b.y + ay + (b.hOut.y - b.y) * k } }); continue; }
        if (i === N - 1) { const b = n[i], a = n[i - 1], nn = perp(tangente(a, b, 'end')), ax = nn.x * off, ay = nn.y * off, k = fatorAlca(a, b, off);
          out.push({ x: b.x + ax, y: b.y + ay, hIn: { x: b.x + ax + (b.hIn.x - b.x) * k, y: b.y + ay + (b.hIn.y - b.y) * k }, hOut: { x: b.hOut.x + ax, y: b.hOut.y + ay } }); continue; }
      }
      const p = n[i], a = n[(i - 1 + N) % N], c = n[(i + 1) % N], m1 = perp(tangente(a, p, 'end')), m2 = perp(tangente(p, c, 'start')), s = { x: m1.x + m2.x, y: m1.y + m2.y }, sl = Math.hypot(s.x, s.y);
      let D;
      if (sl < 0.001) D = { x: m1.x * off, y: m1.y * off };
      else { const b = { x: s.x / sl, y: s.y / sl }, cosv = b.x * m1.x + b.y * m1.y, w = off / cosv, lim = Math.abs(off) * 5, ww = Math.abs(w) > lim ? Math.sign(w) * lim : w; D = { x: b.x * ww, y: b.y * ww }; }
      const k1 = fatorAlca(a, p, off), k2 = fatorAlca(p, c, off), X = p.x + D.x, Y = p.y + D.y;
      out.push({ x: X, y: Y, hIn: { x: X + (p.hIn.x - p.x) * k1, y: Y + (p.hIn.y - p.y) * k1 }, hOut: { x: X + (p.hOut.x - p.x) * k2, y: Y + (p.hOut.y - p.y) * k2 } });
    }
    return { ...e, nodes: out };
  }
  const areaXZ = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; a += pts[i].x * pts[j].z - pts[j].x * pts[i].z; } return a / 2; };

  // ------------------------------------------------------------------ distâncias até elementos de controle
  function distSeg(px, pz, ax, az, bx, bz) {
    const l = (bx - ax) ** 2 + (bz - az) ** 2; if (l === 0) return Math.hypot(px - ax, pz - az);
    let t = ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / l; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * (bx - ax)), pz - (az + t * (bz - az)));
  }
  function distQuad(px, pz, x0, z0, cx, cz, x1, z1) {
    let best = Infinity, vx = 0, vz = 0, dx = 1, dz = 0, P = x0, M = z0;
    for (let g = 1; g <= 10; g++) {
      const t = g / 10, u = 1 - t, X = u * u * x0 + 2 * u * t * cx + t * t * x1, Z = u * u * z0 + 2 * u * t * cz + t * t * z1, L = (X - P) ** 2 + (Z - M) ** 2;
      let w = 0; if (L !== 0) { w = ((px - P) * (X - P) + (pz - M) * (Z - M)) / L; w = Math.max(0, Math.min(1, w)); }
      const qx = P + w * (X - P), qz = M + w * (Z - M), d = (px - qx) ** 2 + (pz - qz) ** 2;
      if (d < best) { best = d; vx = px - qx; vz = pz - qz; dx = X - P; dz = Z - M; }
      P = X; M = Z;
    }
    return { dist: Math.sqrt(best), vecX: vx, vecZ: vz, dirX: dx, dirZ: dz };
  }
  function projSeg(px, pz, ax, az, bx, bz) {
    const l = (bx - ax) ** 2 + (bz - az) ** 2; if (l === 0) return { d2: (px - ax) ** 2 + (pz - az) ** 2, t: 0 };
    let t = ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / l; t = Math.max(0, Math.min(1, t));
    return { d2: (px - (ax + t * (bx - ax))) ** 2 + (pz - (az + t * (bz - az))) ** 2, t };
  }
  // controles de Catmull-Rom → Bézier (mesma tensão 1/6)
  function ctrlSpline(ax, ay, bx, by, cx, cy, dx, dy, k, ini, fim) {
    if (ini && fim) return { c1x: bx + (cx - bx) / 3, c1y: by + (cy - by) / 3, c2x: bx + 2 * (cx - bx) / 3, c2y: by + 2 * (cy - by) / 3 };
    let c1x = bx + (cx - ax) / 6 * k, c1y = by + (cy - ay) / 6 * k, c2x = cx - (dx - bx) / 6 * k, c2y = cy - (dy - by) / 6 * k;
    if (ini) { c1x = (bx + c2x) / 2; c1y = (by + c2y) / 2; } else if (fim) { c2x = (c1x + cx) / 2; c2y = (c1y + cy) / 2; }
    return { c1x, c1y, c2x, c2y };
  }
  function distPolilinha(px, pz, pts, interp = 'spline', fechado = false, raio = 0) {
    if (!pts || pts.length < 2) return { dist: Infinity, vecX: 0, vecZ: 0, side: 1 };
    let best = Infinity, vx = 0, vz = 0, lado = 0;
    const m = pts.length, nseg = fechado ? m : m - 1;
    const reg = (d2, ux, uz, dx, dz) => {
      const L = Math.hypot(dx, dz), s = L > 0 ? (dx * uz - dz * ux) / L : 0;
      if (best === Infinity) { best = d2; vx = ux; vz = uz; lado = s; return; }
      const eps = 1e-9 * (d2 + best) + 1e-12;
      if (d2 < best - eps) { best = d2; vx = ux; vz = uz; lado = s; } else if (d2 <= best + eps && Math.abs(s) > Math.abs(lado)) { if (d2 < best) best = d2; vx = ux; vz = uz; lado = s; }
    };
    if (interp === 'linear') {
      if (raio > 0.1) {
        const cmds = cantos(pts.map((p) => ({ x: p.x, y: p.z })), raio, fechado); let M0 = 0, M1 = 0, X = 0, Z = 0;
        for (const c of cmds) {
          if (c[0] === 'M') { M0 = c[1]; M1 = c[2]; X = M0; Z = M1; }
          else if (c[0] === 'L') { const { d2, t } = projSeg(px, pz, X, Z, c[1], c[2]); reg(d2, px - (X + t * (c[1] - X)), pz - (Z + t * (c[2] - Z)), c[1] - X, c[2] - Z); X = c[1]; Z = c[2]; }
          else if (c[0] === 'Q') { const q = distQuad(px, pz, X, Z, c[1], c[2], c[3], c[4]); reg(q.dist * q.dist, q.vecX, q.vecZ, q.dirX, q.dirZ); X = c[3]; Z = c[4]; }
          else if (c[0] === 'Z') { const { d2, t } = projSeg(px, pz, X, Z, M0, M1); reg(d2, px - (X + t * (M0 - X)), pz - (Z + t * (M1 - Z)), M0 - X, M1 - Z); X = M0; Z = M1; }
        }
      } else for (let i = 0; i < nseg; i++) { const a = pts[i], b = pts[(i + 1) % m], { d2, t } = projSeg(px, pz, a.x, a.z, b.x, b.z); reg(d2, px - (a.x + t * (b.x - a.x)), pz - (a.z + t * (b.z - a.z)), b.x - a.x, b.z - a.z); }
    } else {
      for (let i = 0; i < nseg; i++) {
        const A = fechado ? pts[(i - 1 + m) % m] : i > 0 ? pts[i - 1] : pts[0], B = pts[i % m], C = pts[(i + 1) % m], D = fechado ? pts[(i + 2) % m] : i !== m - 2 ? pts[i + 2] : C;
        const k = ctrlSpline(A.x, A.z, B.x, B.z, C.x, C.z, D.x, D.z, 1, !fechado && i === 0, !fechado && i === m - 2);
        let X = B.x, Z = B.z;
        for (let s = 1; s <= 5; s++) {
          const t = s / 5, u = 1 - t, q = { x: u * u * u * B.x + 3 * u * u * t * k.c1x + 3 * u * t * t * k.c2x + t * t * t * C.x, z: u * u * u * B.z + 3 * u * u * t * k.c1y + 3 * u * t * t * k.c2y + t * t * t * C.z };
          const { d2, t: tt } = projSeg(px, pz, X, Z, q.x, q.z); reg(d2, px - (X + tt * (q.x - X)), pz - (Z + tt * (q.z - Z)), q.x - X, q.z - Z); X = q.x; Z = q.z;
        }
      }
    }
    return { dist: Math.sqrt(best), vecX: vx, vecZ: vz, side: lado >= 0 ? 1 : -1 };
  }
  // polígono amostrado de um elemento fechado (para "preencher fechado")
  function poligonoControle(e) {
    if (!e.points || e.points.length < 3) return e.points || [];
    if (e.interpolation !== 'spline' && e.cornerRadius && e.cornerRadius > 0.1) {
      const cmds = cantos(e.points.map((p) => ({ x: p.x, y: p.z })), e.cornerRadius, true), out = []; let X = 0, Z = 0;
      for (const c of cmds) {
        if (c[0] === 'M' || c[0] === 'L') { X = c[1]; Z = c[2]; out.push({ x: X, z: Z }); }
        else if (c[0] === 'Q') { for (let s = 1; s <= 6; s++) { const t = s / 6, u = 1 - t; out.push({ x: u * u * X + 2 * u * t * c[1] + t * t * c[3], z: u * u * Z + 2 * u * t * c[2] + t * t * c[4] }); } X = c[3]; Z = c[4]; }
      }
      return out;
    }
    if (e.interpolation === 'spline') {
      const p = e.points, n = p.length, out = [];
      for (let i = 0; i < n; i++) {
        const A = p[(i - 1 + n) % n], B = p[i], C = p[(i + 1) % n], D = p[(i + 2) % n];
        const c1x = B.x + (C.x - A.x) / 6, c1z = B.z + (C.z - A.z) / 6, c2x = C.x - (D.x - B.x) / 6, c2z = C.z - (D.z - B.z) / 6;
        for (let s = 0; s < 5; s++) { const t = s / 5, u = 1 - t; out.push({ x: u * u * u * B.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * C.x, z: u * u * u * B.z + 3 * u * u * t * c1z + 3 * u * t * t * c2z + t * t * t * C.z }); }
      }
      return out;
    }
    return e.points;
  }
  function dentroPoli(x, z, pol) { let d = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const a = pol[i], b = pol[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) d = !d; } return d; }
  const dentroFechado = (x, z, e) => !(!e.isClosed || !e.points || e.points.length < 3) && dentroPoli(x, z, (e.interpolation === 'spline' || (e.cornerRadius ?? 0) > 0.1) ? poligonoControle(e) : e.points);

  function ladoDe(x, z, e) {
    if (e.type === 'line' && e.x2 !== undefined) return (e.x2 - e.x) * (z - e.z) - (e.z2 - e.z) * (x - e.x) >= 0 ? 1 : -1;
    if (e.type === 'curve' && e.x2 !== undefined && e.c1x !== undefined) {
      let b = Infinity, tx = 0, tz = 0, qx = 0, qz = 0;
      for (let s = 0; s <= 10; s++) { const t = s / 10, u = 1 - t, X = u * u * e.x + 2 * u * t * e.c1x + t * t * e.x2, Z = u * u * e.z + 2 * u * t * e.c1z + t * t * e.z2, d = (x - X) ** 2 + (z - Z) ** 2;
        if (d < b) { b = d; qx = X; qz = Z; tx = 2 * (1 - t) * (e.c1x - e.x) + 2 * t * (e.x2 - e.c1x); tz = 2 * (1 - t) * (e.c1z - e.z) + 2 * t * (e.z2 - e.c1z); } }
      return tx * (z - qz) - tz * (x - qx) >= 0 ? 1 : -1;
    }
    return e.type === 'polyline' && e.points && e.points.length >= 2 ? distPolilinha(x, z, e.points, e.interpolation, e.isClosed, e.cornerRadius).side : 1;
  }
  // raios de prolongamento infinito nas pontas de linhas abertas
  function raiosPontas(e) {
    const aberto = e.type === 'point' ? false : e.type === 'polyline' ? (!e.isClosed && !!e.points && e.points.length >= 2) : (e.x2 !== undefined);
    if (!aberto) return [];
    const ray = (ox, oz, dx, dz) => { const l = Math.hypot(dx, dz); return l < 1e-9 ? null : { ox, oz, dx: dx / l, dz: dz / l }; };
    const out = [];
    if (e.type === 'polyline') {
      const p = []; for (const c of e.points) { const u = p[p.length - 1]; if (!(u && Math.hypot(c.x - u.x, c.z - u.y) < 1e-9)) p.push({ x: c.x, y: c.z }); }
      const n = p.length; if (n < 2) return out;
      let r;
      if (e.interpolation === 'linear') r = { sx: p[0].x - p[1].x, sy: p[0].y - p[1].y, ex: p[n - 1].x - p[n - 2].x, ey: p[n - 1].y - p[n - 2].y };
      else if (n === 2) r = { sx: p[0].x - p[1].x, sy: p[0].y - p[1].y, ex: p[1].x - p[0].x, ey: p[1].y - p[0].y };
      else { const a = ctrlSpline(p[0].x, p[0].y, p[0].x, p[0].y, p[1].x, p[1].y, p[2].x, p[2].y, 1, true, false), b = ctrlSpline(p[n - 3].x, p[n - 3].y, p[n - 2].x, p[n - 2].y, p[n - 1].x, p[n - 1].y, p[n - 1].x, p[n - 1].y, 1, false, true);
        r = { sx: p[0].x - a.c1x, sy: p[0].y - a.c1y, ex: p[n - 1].x - b.c2x, ey: p[n - 1].y - b.c2y }; }
      const s = ray(p[0].x, p[0].y, r.sx, r.sy), f = ray(p[n - 1].x, p[n - 1].y, r.ex, r.ey); s && out.push(s); f && out.push(f); return out;
    }
    if (e.type === 'curve') { const s = ray(e.x, e.z, e.x - e.c1x, e.z - e.c1z) || ray(e.x, e.z, e.x - e.x2, e.z - e.z2), f = ray(e.x2, e.z2, e.x2 - e.c1x, e.z2 - e.c1z) || ray(e.x2, e.z2, e.x2 - e.x, e.z2 - e.z); s && out.push(s); f && out.push(f); return out; }
    const s = ray(e.x, e.z, e.x - e.x2, e.z - e.z2), f = ray(e.x2, e.z2, e.x2 - e.x, e.z2 - e.z); s && out.push(s); f && out.push(f); return out;
  }
  function prolonga(x, z, e, d, vx = 0, vz = 0) {
    for (const r of raiosPontas(e)) { const t = Math.max(0, (x - r.ox) * r.dx + (z - r.oz) * r.dz), ux = x - (r.ox + t * r.dx), uz = z - (r.oz + t * r.dz), m = Math.hypot(ux, uz); if (m < d) { d = m; vx = ux; vz = uz; } }
    return { dist: d, vecX: vx, vecZ: vz };
  }
  const umLado = (x, z, e, lado, d) => lado === 0 || e.type === 'point' || ladoDe(x, z, e) === lado ? d : Infinity;

  function distElem(x, z, g) {
    if (g.type === 'point') return Math.hypot(x - g.x, z - g.z);
    if (g.type === 'line' && g.x2 !== undefined) return distSeg(x, z, g.x, g.z, g.x2, g.z2);
    if (g.type === 'curve' && g.x2 !== undefined && g.c1x !== undefined) return distQuad(x, z, g.x, g.z, g.c1x, g.c1z, g.x2, g.z2).dist;
    if (g.type === 'polyline' && g.points) return distPolilinha(x, z, g.points, g.interpolation, g.isClosed, g.cornerRadius).dist;
    return Infinity;
  }

  // ------------------------------------------------------------------ imagem como controle (mapa de luminância)
  let LUM = null; // {w,h,data,naturalW,naturalH}
  function amostraLum(m, u, v) {
    const x = Math.min(Math.max(u, 0), 1) * (m.w - 1), y = Math.min(Math.max(v, 0), 1) * (m.h - 1), x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, m.w - 1), y1 = Math.min(y0 + 1, m.h - 1), fx = x - x0, fy = y - y0;
    const a = m.data[y0 * m.w + x0] * (1 - fx) + m.data[y0 * m.w + x1] * fx, b = m.data[y1 * m.w + x0] * (1 - fx) + m.data[y1 * m.w + x1] * fx;
    return a * (1 - fy) + b * fy;
  }
  function valorImagem(m, x, z, ox, oz, esc, inv, contraste) {
    const w = m.naturalW * esc, h = m.naturalH * esc; if (w <= 0 || h <= 0) return null;
    const u = (x - ox) / w + 0.5, v = (z - oz) / h + 0.5; if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const l = amostraLum(m, u, v); let r = inv ? l : 1 - l; if (contraste !== 1) r = Math.pow(r, contraste); return r;
  }
  const lumDe = (s) => (s.bgImageSrc && LUM ? LUM : null);

  // ------------------------------------------------------------------ gradiente de TAMANHO
  const escalaRuido = (v, s) => { const k = s.noiseScale; return typeof k === 'number' && isFinite(k) && k > 0 ? v / k : v; };
  function forcaTamanho(x, z, el, s) {
    let d = distElem(x, z, el);
    if (s.unifyControlValue ? s.sizeInfiniteExtend : el.infiniteExtend ?? false) d = prolonga(x, z, el, d).dist;
    const lado = s.unifyControlValue ? s.sizeSingleSide : el.singleSide ?? 0; if (lado !== 0) d = umLado(x, z, el, lado, d);
    const fecha = s.unifyControlValue ? s.sizeFillClosed : el.fillClosed;
    if (el.type === 'polyline' && el.isClosed && fecha && el.points && dentroFechado(x, z, el)) d = 0;
    const inf = s.unifyControlInfluence ? s.controlInfluence : el.influence ?? s.controlInfluence;
    if (!(inf > 0)) return { factor: 0, soft: 0, hard: false };
    const duro = s.unifyControlValue ? s.sizeHardEdge : el.hardEdge ?? false, suave = 1 - Math.min(1, d / inf);
    return { factor: duro ? (d < inf ? 1 : 0) : suave, soft: suave, hard: duro && d < inf };
  }
  function fatorTamanho(x, z, s) {
    const els = s.controlElements; let f = 0, soft = 0, hard = false, alvo = s.controlTargetScale;
    if (!els || els.length === 0) return { factor: 0, target: alvo, soft: 0, hardInRange: false };
    for (const el of els) { const m = forcaTamanho(x, z, el, s); if (m.soft > soft) soft = m.soft; if (m.hard) hard = true; if (m.factor > f) { f = m.factor; if (!s.unifyControlValue) alvo = el.targetValue ?? s.controlTargetScale; } }
    return { factor: f, target: alvo, soft, hardInRange: hard };
  }
  function escalaEm(x, z, s, semente, ox, oz) {
    const base = s.controlBaseScale, alvoG = s.controlTargetScale; let b = base;
    const m = s.sizeImageEnabled ? lumDe(s) : null;
    if (m) { const v = valorImagem(m, x, z, s.imgOffX, s.imgOffY, s.imgScale ?? 1, !!s.sizeImageInvert, s.sizeImageContrast ?? 1); if (v !== null) b = base + (alvoG - base) * v; }
    const { factor, target } = fatorTamanho(x, z, s); let r = b + (target - b) * factor;
    if (s.sizeNoise > 0) {
      const p = escalaRuido(ox, s), q = escalaRuido(oz, s);
      if (s.sizeNoiseMode === 'random') { const h = Math.sin(p * 12.9898 + q * 78.233 + semente) * 43758.5453; r *= 1 + (h - Math.floor(h) - 0.5) * (s.sizeNoise / 100); }
      else r *= 1 + Math.sin(Math.abs(p * 12.9 + q * 78.2 + semente)) * 0.5 * (s.sizeNoise / 100);
    }
    return Math.max(0, r);
  }

  // ------------------------------------------------------------------ gradiente de FORMA (metamorfose)
  function fatorForma(x, z, s, semente, ox, oz) {
    if (!s.morphEnabled) return { factor: 0 };
    const ctrls = s.morphControls, alvoBase = s.pointShape === 'custom' ? 1 : s.morphTargetScale; let img = 0;
    const m = s.shapeImageEnabled ? lumDe(s) : null;
    if (m) { const v = valorImagem(m, x, z, s.imgOffX, s.imgOffY, s.imgScale ?? 1, !!s.shapeImageInvert, s.shapeImageContrast ?? 1); if (v !== null) img = v * alvoBase; }
    let r = img, def;
    if (ctrls && ctrls.length > 0) {
      let P = 0, alvo = alvoBase;
      for (const g of ctrls) {
        let d = distElem(x, z, g);
        if (s.unifyMorphControlValue ? s.shapeInfiniteExtend : g.infiniteExtend ?? false) d = prolonga(x, z, g, d).dist;
        const lado = s.unifyMorphControlValue ? s.shapeSingleSide : g.singleSide ?? 0; if (lado !== 0) d = umLado(x, z, g, lado, d);
        const fecha = s.unifyMorphControlValue ? s.shapeFillClosed : g.fillClosed;
        if (g.type === 'polyline' && g.isClosed && fecha && g.points && dentroFechado(x, z, g)) d = 0;
        const inf = s.morphUnifyStrength ? s.morphStrength : g.influence ?? s.morphStrength;
        if (inf > 0) {
          const duro = s.unifyMorphControlValue ? s.shapeHardEdge : g.hardEdge ?? false, L = duro ? (d < inf ? 1 : 0) : 1 - Math.min(1, d / inf);
          if (L > P) { P = L; if (!s.unifyMorphControlValue) { alvo = s.pointShape === 'custom' ? 1 : g.targetValue ?? s.morphTargetScale; if (g.morphTargetDef) def = g.morphTargetDef; } }
        }
      }
      r = img + (alvo - img) * P;
    }
    if (s.morphNoise > 0) { const p = escalaRuido(ox, s), q = escalaRuido(oz, s), h = Math.sin(p * 23.456 + q * 67.891 + semente) * 43758.5453; r += (h - Math.floor(h) - 0.5) * 2.2 * (s.morphNoise / 100); }
    return { factor: clamp01(r), targetDef: def };
  }

  // ------------------------------------------------------------------ gradiente de ÂNGULO
  function aplicaAngulo(pts, s) {
    const els = s.angleControlElements, ruido = s.angleNoise, m = s.angleImageEnabled ? lumDe(s) : null;
    if ((!els || els.length === 0) && ruido <= 0 && !m) return pts;
    const sem = s.angleNoiseSeed ?? 0, base = s.angleControlBase, alvoG = s.angleControlTarget;
    return pts.map((p) => {
      let a = 0, b = base;
      if (m) { const v = valorImagem(m, p.x, p.z, s.imgOffX, s.imgOffY, s.imgScale ?? 1, !!s.angleImageInvert, s.angleImageContrast ?? 1); if (v !== null) { b = base + (alvoG - base) * v; a = b; } }
      if (els && els.length > 0) {
        let P = 0, alvo = alvoG, sinal = 1;
        for (const v of els) {
          const inf = s.unifyAngleControlInfluence ? s.angleControlInfluence : v.influence ?? s.angleControlInfluence;
          let d = 0, lado = 1;
          const sim = s.unifyAngleControlValue ? s.defaultSymmetricAngle : v.symmetricAngle, fecha = s.unifyAngleControlValue ? s.angleFillClosed : v.fillClosed;
          d = distElem(p.x, p.z, v); if (sim && v.type !== 'point') lado = ladoDe(p.x, p.z, v);
          if (s.unifyAngleControlValue ? s.angleInfiniteExtend : v.infiniteExtend ?? false) d = prolonga(p.x, p.z, v, d).dist;
          const sl = s.unifyAngleControlValue ? s.angleSingleSide : v.singleSide ?? 0; if (sl !== 0) d = umLado(p.x, p.z, v, sl, d);
          if (v.type === 'polyline' && v.isClosed && fecha && v.points && dentroFechado(p.x, p.z, v)) d = 0;
          if (d < inf) { const R = (s.unifyAngleControlValue ? s.angleHardEdge : v.hardEdge ?? false) ? 1 : 1 - d / inf; if (R > P) { P = R; if (!s.unifyAngleControlValue) alvo = v.targetValue ?? alvoG; sinal = sim ? lado : 1; } }
        }
        a = b + (alvo * sinal - b) * P;
      }
      if (s.angleGradientIncrement > 0) a = b + Math.round((a - b) / s.angleGradientIncrement) * s.angleGradientIncrement;
      if (ruido > 0) {
        const q = escalaRuido(p.originX ?? p.x, s), w = escalaRuido(p.originZ ?? p.z, s), h = Math.sin(q * 45.123 + w * 91.532 + sem) * 43758.5453;
        let v = (h - Math.floor(h) - 0.5) * 2 * 180 * (ruido / 100);
        if (s.angleNoiseSnapIncrement && s.angleGradientIncrement > 0) v = Math.round(v / s.angleGradientIncrement) * s.angleGradientIncrement;
        a += v;
      }
      return { ...p, rotation: (p.rotation || 0) + a };
    });
  }

  // ------------------------------------------------------------------ gradiente de ESPAÇAMENTO (deslocamento)
  function deslocEsp(x, z, s) {
    const els = s.spacingControlElements || [], base = s.spacingControlBase, fluxo = s.pattern === 'flow_lines'; let dx = 0, dz = 0, alc = 0;
    for (const p of els) {
      const inf = s.unifySpacingControlInfluence ? s.spacingControlInfluence : p.influence ?? s.spacingControlInfluence, alvo = s.unifySpacingControlValue ? s.spacingControlTarget : p.targetValue ?? s.spacingControlTarget;
      let d = 0, ux = 0, uz = 0;
      if (p.type === 'point') { ux = x - p.x; uz = z - p.z; d = Math.hypot(ux, uz); }
      else if (p.type === 'line' && p.x2 !== undefined) { const L = (p.x2 - p.x) ** 2 + (p.z2 - p.z) ** 2; if (L === 0) { ux = x - p.x; uz = z - p.z; } else { let t = ((x - p.x) * (p.x2 - p.x) + (z - p.z) * (p.z2 - p.z)) / L; t = Math.max(0, Math.min(1, t)); ux = x - (p.x + t * (p.x2 - p.x)); uz = z - (p.z + t * (p.z2 - p.z)); } d = Math.hypot(ux, uz); }
      else if (p.type === 'curve' && p.x2 !== undefined) { const q = distQuad(x, z, p.x, p.z, p.c1x, p.c1z, p.x2, p.z2); d = q.dist; ux = q.vecX; uz = q.vecZ; }
      else if (p.type === 'polyline' && p.points) { const q = distPolilinha(x, z, p.points, p.interpolation, p.isClosed, p.cornerRadius); d = q.dist; ux = q.vecX; uz = q.vecZ; }
      if (s.unifySpacingControlValue ? s.spacingInfiniteExtend : p.infiniteExtend ?? false) { const q = prolonga(x, z, p, d, ux, uz); d = q.dist; ux = q.vecX; uz = q.vecZ; }
      const lado = fluxo ? 0 : s.unifySpacingControlValue ? s.spacingSingleSide : p.singleSide ?? 0; if (lado !== 0) d = umLado(x, z, p, lado, d);
      const fecha = !fluxo && (s.unifySpacingControlValue ? s.spacingFillClosed : p.fillClosed);
      if (!(p.type === 'polyline' && p.isClosed && fecha && p.points && dentroFechado(x, z, p)) && d < inf && d > 0.001) {
        const duro = !fluxo && (s.unifySpacingControlValue ? s.spacingHardEdge : p.hardEdge ?? false); let w;
        if (duro) w = alvo; else { const N = 1 - d / inf, R = N * N * (3 - 2 * N); w = base + (alvo - base) * R; }
        const L = d * (w - 1); dx += ux / d * L; dz += uz / d * L; alc += Math.abs(1 - w);
      }
    }
    return { dx, dy: dz, reach: alc };
  }
  const U = 0.1, H = 0.001;
  function deslocamento(x, z, s) {
    let { dx, dy, reach } = deslocEsp(x, z, s);
    if (reach > 1 - U) {
      const a = deslocEsp(x + H, z, s), b = deslocEsp(x, z + H, s), d = 1 + (a.dx - dx) / H, p = 1 + (b.dy - dy) / H, c = (b.dx - dx + (a.dy - dy)) / (2 * H), P = (d + p) / 2 - Math.sqrt(((d - p) / 2) ** 2 + c * c);
      if (P < U) { const g = (1 - U * U / (2 * U - P)) / (1 - P); dx *= g; dy *= g; }
    }
    const m = s.spacingImageEnabled ? lumDe(s) : null;
    if (m) {
      const f = (X, Z) => valorImagem(m, X, Z, s.imgOffX, s.imgOffY, s.imgScale ?? 1, !!s.spacingImageInvert, s.spacingImageContrast ?? 1), v = f(x, z);
      if (v !== null) { const M = s.spacingControlInfluence, g = Math.max(1, M * 0.5), gx = (f(x + g, z) ?? 0) - (f(x - g, z) ?? 0), gz = (f(x, z + g) ?? 0) - (f(x, z - g) ?? 0), S = Math.hypot(gx, gz);
        if (S > 1e-4) { const b = s.spacingControlBase + (s.spacingControlTarget - s.spacingControlBase) * v, I = M * (1 - b) * Math.min(1, S); dx += gx / S * I; dy += gz / S * I; } }
    }
    return { dx, dy };
  }
  const aplicaEspacamento = (pts, s) => ((!s.spacingControlElements || s.spacingControlElements.length === 0) && !(s.spacingImageEnabled && lumDe(s))) ? pts : pts.map((p) => { const d = deslocamento(p.x, p.z, s); return { ...p, x: p.x + d.dx, z: p.z + d.dy }; });

  function ruidoEspacamento(pts, s) {
    if (s.spacingNoise <= 0) return pts;
    const k = s.spacingNoise / 100, sem = s.spacingNoiseSeed ?? 0; let r = 20;
    if (s.pattern === 'random') r = s.minDistance; else if (s.pattern.includes('array')) r = (s.spacingX + s.spacingZ) / 2; else if (s.pattern === 'cross_lines') r = (s.crossLeftSpacing + s.crossRightSpacing) / 2;
    else if (s.pattern === 'voronoi') r = s.voronoiCellSize; else if (s.pattern === 'spiral') r = s.spiralRadius / (s.spiralLoops || 1); else if (s.pattern === 'concentric') r = s.concentricRingSpacing; else if (s.pattern === 'path') r = s.pathSpacing;
    r = Math.max(5, r);
    return pts.map((p) => {
      const a = escalaRuido(p.originX ?? p.x, s), b = escalaRuido(p.originZ ?? p.z, s), h = Math.sin(a * 12.9898 + b * 78.233 + sem) * 43758.5453, g = Math.sin(a * 39.7867 + b * 27.9876 + sem) * 43758.5453;
      return { ...p, x: p.x + (h - Math.floor(h) - 0.5) * 2 * r * k * 0.8, z: p.z + (g - Math.floor(g) - 0.5) * 2 * r * k * 0.8 };
    });
  }

  // ------------------------------------------------------------------ remoção (dropout)
  function temDropout(s) {
    if (s.pattern === 'flow_lines') return false;
    const els = s.controlElements ?? []; if (els.length === 0) return false;
    return s.unifyControlValue ? (s.sizeDropout ?? 0) > 0 : els.some((e) => (e.dropout ?? 0) > 0);
  }
  function testeDropout(s) {
    if (!temDropout(s)) return null;
    const pc = (v) => Math.min(1, Math.max(0, v ?? 0) / 100), geral = pc(s.sizeDropout), semG = s.sizeDropoutSeed ?? 0, dirG = s.sizeDropoutDir ?? 'flat', els = s.controlElements ?? [], individual = !s.unifyControlValue;
    const peso = (f, soft, duro, dir) => (duro || soft > 0) ? (dir === 'flat' || duro ? 1 : dir === 'far' ? 1 - soft : f) : 0;
    return (x, z, ox, oz) => {
      let p = 0, sem = semG;
      if (individual) { for (const g of els) { const q = pc(g.dropout); if (!(q > 0)) continue; const m = forcaTamanho(x, z, g, s), w = peso(m.factor, m.soft, m.hard, g.dropoutDir ?? 'flat') * q; if (w > p) { p = w; sem = g.dropoutSeed ?? 0; } } }
      else { const g = fatorTamanho(x, z, s); p = peso(g.factor, g.soft, g.hardInRange, dirG) * geral; }
      if (p <= 0) return false;
      const h = Math.sin(escalaRuido(ox, s) * 37.719 + escalaRuido(oz, s) * 61.317 + sem) * 43758.5453;
      return h - Math.floor(h) < p;
    };
  }

  // ------------------------------------------------------------------ contorno
  const escalaContorno = (s) => (s.shape === 'none' || s.shape === 'custom' ? 1 : s.scale);
  function raioContorno(s) { const w = Math.max(0, s.width * s.scale - s.offset * 2), h = Math.max(0, s.height * s.scale - s.offset * 2); return Math.max(0, Math.min(s.boundaryCornerRadius, w / 2, h / 2)); }
  function achataBezier(e) {
    const n = e.nodes, N = n.length, out = [];
    const sub = (a, b, c, d, tol, lst, nivel = 0) => {
      const vx = d.x - a.x, vz = d.z - a.z, L = Math.hypot(vx, vz), dd = (p) => L < 1e-9 ? Math.hypot(p.x - a.x, p.z - a.z) : Math.abs((p.x - a.x) * vz - (p.z - a.z) * vx) / L;
      if (nivel >= 12 || (dd(b) <= tol && dd(c) <= tol)) return;
      const m = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }), ab = m(a, b), bc = m(b, c), cd = m(c, d), abc = m(ab, bc), bcd = m(bc, cd), mid = m(abc, bcd);
      sub(a, ab, abc, mid, tol, lst, nivel + 1); lst.push(mid); sub(mid, bcd, cd, d, tol, lst, nivel + 1);
    };
    for (let i = 0; i < N; i++) {
      const p = n[i], q = n[(i + 1) % N]; out.push({ x: p.x, z: p.y });
      if (!(Math.hypot(p.hOut.x - p.x, p.hOut.y - p.y) < 1e-6 && Math.hypot(q.hIn.x - q.x, q.hIn.y - q.y) < 1e-6)) sub({ x: p.x, z: p.y }, { x: p.hOut.x, z: p.hOut.y }, { x: q.hIn.x, z: q.hIn.y }, { x: q.x, z: q.y }, 0.02, out);
    }
    return out;
  }
  function contorno(s) {
    const forma = s.shape, metodo = forma === 'none' ? (s.canvasEdgeMethod || 'strict') : s.boundaryMethod, k = escalaContorno(s), off = forma === 'none' ? 0 : s.offset;
    const hw = Math.max(0, s.width * k - off * 2) / 2, hh = Math.max(0, s.height * k - off * 2) / 2, vazio = forma !== 'none' && forma !== 'custom' && (hw <= 0 || hh <= 0);
    const polis = [];
    if (forma === 'custom' && s.customBoundaryShape && s.customBoundaryShape.length > 0) expande(s.customBoundaryShape).forEach((c) => { if (c.isHidden) return; const p = achataBezier(c); if (p.length >= 3) polis.push(p); });
    const cr = forma === 'rounded_rectangle' ? raioContorno(s) : 0, rot = forma === 'rounded_rectangle' ? s.boundaryRotation : 0, P = -rot * RAD, c = Math.cos(P), sn = Math.sin(P);
    const dentro = (b) => {
      if (vazio) return false;
      if (forma === 'circle') return (b.x / hw) ** 2 + (b.z / hh) ** 2 <= 1;
      if (forma === 'custom') { if (polis.length === 0) return false; let d = false; for (const p of polis) if (dentroPoli(b.x / k, b.z / k, p)) d = !d; return d; }
      let x = b.x, z = b.z; if (Math.abs(rot) > 0.01) { x = b.x * c - b.z * sn; z = b.x * sn + b.z * c; }
      if (Math.abs(x) > hw || Math.abs(z) > hh) return false;
      if (cr > 0) { const L = hw - cr, A = hh - cr, O = Math.abs(x), N = Math.abs(z); if (O > L && N > A) return (O - L) ** 2 + (N - A) ** 2 <= cr * cr; }
      return true;
    };
    const discoDentro = (x, z, r) => {
      if (vazio || !(r >= 0) || !isFinite(r) || forma === 'custom') return false;
      if (forma === 'circle') return Math.hypot(x, z) + r <= Math.min(hw, hh) - 1e-6;
      let X = x, Z = z; if (Math.abs(rot) > 0.01) { X = x * c - z * sn; Z = x * sn + z * c; }
      const O = Math.abs(X), N = Math.abs(Z); if (O + r > hw - 1e-6 || N + r > hh - 1e-6) return false;
      if (cr > 0 && r < cr) { const L = hw - cr, A = hh - cr; if (O > L && N > A) return Math.hypot(O - L, N - A) + r <= cr - 1e-6; }
      return true;
    };
    return { dentro, discoDentro, metodo, forma, vazio, hw, hh, k, polis, cr, rot };
  }

  // contorno aproximado de um furo (para os testes de contorno e para a área)
  function cantosDoFuro(p, s) {
    const out = [], k = p.scale ?? 1, a = (s.pointRotation + (p.rotation || 0)) * RAD, x = p.x, z = p.z;
    if (p.cellNodes && p.cellNodes.length > 0) { for (const c of p.cellNodes) out.push({ x: x + c.x * k, z: z + c.y * k }); return out; }
    if (s.pointShape === 'rectangle') {
      const w = (s.lockWidth ? s.pointWidth : s.pointWidth * k) / 2, h = (s.lockHeight ? s.pointHeight : s.pointHeight * k) / 2, c = Math.cos(a), sn = Math.sin(a);
      for (const [u, v] of [[w, h], [-w, h], [-w, -h], [w, -h]]) out.push({ x: x + (u * c - v * sn), z: z + (u * sn + v * c) });
    } else if (s.pointShape === 'polygon') { const n = s.polygonSides, r = s.pointSize * k / 2; for (let i = 0; i < n; i++) { const t = i * TAU / n - PI / 2 + a; out.push({ x: x + r * Math.cos(t), z: z + r * Math.sin(t) }); } }
    else if (s.pointShape === 'star') { const r = s.pointSize * k / 2, ri = r * (s.starInnerRatio / 100), n = s.starPoints, st = PI / n, a0 = -PI / 2 + a; for (let i = 0; i < 2 * n; i++) { const rr = i % 2 === 0 ? r : ri, t = a0 + i * st; out.push({ x: x + rr * Math.cos(t), z: z + rr * Math.sin(t) }); } }
    else if (s.pointShape === 'custom') {
      const sx = p.scaleX ?? k, sz = p.scaleY ?? k, ps = s.pointSize, rot = (p.rotation || 0) * RAD, pr = s.pointRotation * RAD;
      for (const c of expande(s.customShape)) { if (c.isHidden || c.booleanRole === 'subtract') continue; for (const n of c.nodes) { let u = n.x * ps * sx, v = n.y * ps * sz; const t = c.gradientBehavior === 'fixed' ? (p.patternRotation || 0) * RAD : rot; let U2 = u * Math.cos(t) - v * Math.sin(t), V2 = u * Math.sin(t) + v * Math.cos(t); if (c.gradientBehavior === 'fixed') { U2 = n.x * ps * Math.cos(t) - n.y * ps * Math.sin(t); V2 = n.x * ps * Math.sin(t) + n.y * ps * Math.cos(t); } out.push({ x: x + U2 * Math.cos(pr) - V2 * Math.sin(pr), z: z + U2 * Math.sin(pr) + V2 * Math.cos(pr) }); } }
    }
    return out;
  }
  function raioDoFuro(p, s) {
    if (p.cellNodes && p.cellNodes.length > 0) return Infinity;
    const k = p.scale ?? 1;
    if (s.pointShape === 'rectangle') return Math.hypot(s.lockWidth ? s.pointWidth : s.pointWidth * k, s.lockHeight ? s.pointHeight : s.pointHeight * k) / 2;
    if (s.pointShape === 'polygon') return Math.abs(s.pointSize * k) / 2;
    if (s.pointShape === 'star') return Math.abs(s.pointSize * k) / 2;
    if (s.pointShape === 'custom') { let r = 0; for (const c of expande(s.customShape)) { if (c.isHidden || c.booleanRole === 'subtract') continue; if ((c.gradientBehavior || 'default') !== 'default') return Infinity; for (const n of c.nodes) r = Math.max(r, Math.hypot(n.x, n.y), Math.hypot(n.hIn.x, n.hIn.y), Math.hypot(n.hOut.x, n.hOut.y)); } return r * Math.max(Math.abs(p.scaleX ?? k), Math.abs(p.scaleY ?? k)) * Math.abs(s.pointSize); }
    return Infinity;
  }
  function filtraContorno(pts, s) {
    const C = contorno(s); if (C.vazio) return [];
    const { dentro, discoDentro, metodo, forma, hw, hh, k, polis } = C;
    const livre = s.pointShape === 'custom' && expande(s.customShape).some((c) => !c.isHidden && c.nodes.length && ['independent', 'fixed'].includes(c.gradientBehavior || 'default'));
    return pts.filter((p) => {
      if (livre) return true;
      if (metodo === 'center') return dentro(p);
      const cel = !!(p.cellNodes && p.cellNodes.length > 0);
      if (metodo === 'clip') {
        if (dentro(p)) return true;
        let M = [];
        if (s.pointShape === 'circle' && !cel) { const L = s.pointSize * (p.scale ?? 1) / 2; M.push(p, { x: p.x + L, z: p.z }, { x: p.x - L, z: p.z }, { x: p.x, z: p.z + L }, { x: p.x, z: p.z - L }); }
        else { const L = cantosDoFuro(p, s); M = L.slice(); M.push({ x: p.x, z: p.z }); if (M.length >= 3) for (let i = 0; i < L.length; i++) { const n = L[(i + 1) % L.length]; M.push({ x: (L[i].x + n.x) / 2, z: (L[i].z + n.z) / 2 }); } }
        if (M.length === 0 || M.some(dentro)) return true;
        const xs = M.map((q) => q.x), zs = M.map((q) => q.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), w = [];
        if (forma === 'circle') for (let i = 0; i < 8; i++) { const t = i * TAU / 8; w.push({ x: hw * Math.cos(t), z: hh * Math.sin(t) }); }
        else if (forma === 'custom') for (const L of polis) for (const q of L) w.push({ x: q.x * k, z: q.z * k });
        else { const R = forma === 'rounded_rectangle' ? s.boundaryRotation : 0, A = -R * RAD; let O = [{ x: hw, z: hh }, { x: -hw, z: hh }, { x: -hw, z: -hh }, { x: hw, z: -hh }, { x: 0, z: hh }, { x: 0, z: -hh }, { x: hw, z: 0 }, { x: -hw, z: 0 }];
          if (Math.abs(R) > 0.01) { const c = Math.cos(-A), sn = Math.sin(-A); O = O.map((q) => ({ x: q.x * c - q.z * sn, z: q.x * sn + q.z * c })); } w.push(...O); }
        return w.some((q) => q.x >= x0 && q.x <= x1 && q.z >= z0 && q.z <= z1);
      }
      let P = [];
      if (s.pointShape === 'circle' && !cel) {
        const M = s.pointSize * (p.scale ?? 1) / 2; if (discoDentro(p.x, p.z, Math.abs(M))) return true;
        const g = M * 0.7071; P.push(p, { x: p.x + M, z: p.z }, { x: p.x - M, z: p.z }, { x: p.x, z: p.z + M }, { x: p.x, z: p.z - M }, { x: p.x + g, z: p.z + g }, { x: p.x - g, z: p.z + g }, { x: p.x + g, z: p.z - g }, { x: p.x - g, z: p.z - g });
      } else { if (discoDentro(p.x, p.z, raioDoFuro(p, s))) return true; P = cantosDoFuro(p, s); }
      return P.length === 0 ? true : P.every(dentro);
    });
  }

  // ------------------------------------------------------------------ geradores de cada modo
  function gerAleatorio(s) {
    const { width: W, height: Hh, pointsCount: n, minDistance: r } = s, out = [], rnd = mulberry(s.seed ?? 12345), r2 = r * r, tent = n * 100, usa = Math.abs(r) > 0, cel = Math.max(Math.abs(r), Math.max(W, Hh) / 1e6), grade = new Map;
    let t = 0;
    while (out.length < n && t < tent) {
      const x = (rnd() - 0.5) * W, z = (rnd() - 0.5) * Hh; let bate = false;
      if (usa) { const cx = Math.floor(x / cel), cz = Math.floor(z / cel); fora: for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const l = grade.get(i + ',' + j); if (l) for (const q of l) if ((x - q.x) ** 2 + (z - q.z) ** 2 < r2) { bate = true; break fora; } } }
      if (!bate) { const v = { x, z }; out.push(v); if (usa) { const k = Math.floor(x / cel) + ',' + Math.floor(z / cel), l = grade.get(k); l ? l.push(v) : grade.set(k, [v]); } }
      t++;
    }
    return out;
  }
  function giro(s, eixo) {
    const passo = s.gridSpinStep || 0, ciclo = Math.round(s.gridSpinCycle || 0), alterna = !!s.gridFlipAlternate;
    return { ativo: passo !== 0 || alterna, aplica(pt, k) { if (passo !== 0) { const v = (ciclo >= 2 ? ((k % ciclo) + ciclo) % ciclo : k) * passo; if (v !== 0) { pt.rotation = v; pt.patternRotation = v; } } if (alterna && Math.abs(k % 2) === 1) pt.flipX = true; } };
  }
  function gerMatriz(s) {
    const { width: W, height: Hh, arrangement: arr, angle } = s, out = [], sx = Math.max(0.1, s.spacingX), sz = Math.max(0.1, s.spacingZ), ox = isFinite(s.gridOffsetX) ? s.gridOffsetX : 0, oz = isFinite(s.gridOffsetZ) ? s.gridOffsetZ : 0;
    let w = W, h = Hh; if (Math.abs(angle % 180) > 0.01) { const d = Math.hypot(W, Hh); w = d; h = d; }
    const nx = Math.min(1000, Math.ceil((w + 2 * Math.abs(ox)) / sx)), nz = Math.min(1000, Math.ceil((h + 2 * Math.abs(oz)) / sz)), hx = Math.floor(nx / 2), hz = Math.floor(nz / 2);
    const eixo = s.gridSpinAxis || 'row', diag = eixo === 'both' && arr === 'diamond', G = giro(s), chave = (i, j) => eixo === 'col' ? i : eixo === 'both' ? (diag ? (i + j) / 2 : i + j) : j;
    for (let i = -hx; i <= Math.ceil(nx / 2); i++) for (let j = -hz; j <= Math.ceil(nz / 2); j++) {
      const x = i * sx + ox; let z = j * sz + oz, ok = false;
      if (arr === 'square') ok = true; else if (arr === 'diamond') ok = (i + j) % 2 === 0; else if (arr === 'hexagonal') { if (i % 2 !== 0) z += sz / 2; ok = true; }
      if (!ok) continue;
      const p = { x, z }; if (G.ativo) G.aplica(p, chave(i, j)); out.push(p);
    }
    return out;
  }
  const espiralEm = (t, c) => { const a = t * c.loopsRad, r = c.inner + (c.outer - c.inner) * (c.bias === 1 ? t : Math.pow(t, c.bias)); return { x: r * Math.cos(a), z: r * Math.sin(a) }; };
  const angEspiral = (t, c) => { const a = espiralEm(Math.max(0, t - 1e-4), c), b = espiralEm(Math.min(1, t + 1e-4), c), dx = b.x - a.x, dz = b.z - a.z; return dx === 0 && dz === 0 ? 0 : Math.atan2(dz, dx) / RAD; };
  const tEspiral = (i, n, interno) => interno ? (n > 1 ? i / (n - 1) : 0) : (i + 1) / n;
  function gerEspiral(s) {
    const n = s.spiralPoints, R = s.spiralRadius, inner = Math.min(Math.max(s.spiralInnerRadius ?? 0, 0), R), bias = Math.max(s.spiralRadialBias ?? 1, 0.05), c = { loopsRad: s.spiralLoops * TAU, inner, outer: R, bias }, interno = inner > 0, gira = !!s.spiralRotateToPath, out = [];
    if (!s.spiralEvenSpacing) { for (let i = 0; i < n; i++) { const t = tEspiral(i, n, interno), p = espiralEm(t, c); if (gira) p.rotation = angEspiral(t, c); out.push(p); } return out; }
    const N = Math.max(512, n * 8), acc = new Float64Array(N + 1); let prev = espiralEm(0, c);
    for (let i = 1; i <= N; i++) { const q = espiralEm(i / N, c); acc[i] = acc[i - 1] + Math.hypot(q.x - prev.x, q.z - prev.z); prev = q; }
    const L = acc[N]; let k = 0;
    for (let i = 0; i < n; i++) {
      const d = tEspiral(i, n, interno) * L; while (k < N - 1 && acc[k + 1] < d) k++;
      const seg = acc[k + 1] - acc[k], f = seg > 0 ? (d - acc[k]) / seg : 0, t = (k + f) / N, p = espiralEm(t, c); if (gira) p.rotation = angEspiral(t, c); out.push(p);
    }
    return out;
  }
  function gerConcentrico(s) {
    const out = [], gira = !!s.concentricRotateToPath, esp = Math.max(0.1, s.concentricSpacing);
    for (let i = 1; i <= s.concentricRings; i++) {
      const r = i * s.concentricRingSpacing, n = Math.floor(TAU * r / esp); if (out.length + n > 2e5) return out;
      for (let j = 0; j < n; j++) { const a = j / n * TAU, p = { x: r * Math.cos(a), z: r * Math.sin(a) }; if (gira) p.rotation = a / RAD + 90; out.push(p); }
    }
    return out;
  }
  function gerFibonacci(s) { const out = [], a = s.fibAngle * RAD; for (let i = 1; i <= s.fibPoints; i++) { const r = Math.sqrt(i) * s.fibDensity, t = i * a; out.push({ x: r * Math.cos(t), z: r * Math.sin(t) }); } return out; }
  function gerCruzadas(s) {
    const { width: W, height: Hh } = s, out = [], a = s.crossLeftAngle * RAD, b = s.crossRightAngle * RAD, ta = Math.tan(a), tb = Math.tan(b), ca = Math.cos(a), cb = Math.cos(b), va = Math.abs(ca) < 1e-6, vb = Math.abs(cb) < 1e-6;
    if ((va && vb) || (!va && !vb && Math.abs(ta - tb) <= 1e-4)) return out;
    const eixo = s.gridSpinAxis || 'row', G = giro(s), chave = (i, j) => eixo === 'col' ? i : eixo === 'both' ? i + j : j;
    const D = Math.hypot(W, Hh), cont = (e) => Math.min(500, Math.ceil(D / Math.max(0.1, e))), nL = cont(s.crossLeftSpacing), nR = cont(s.crossRightSpacing);
    if (va || vb) {
      const passo = va ? s.crossLeftSpacing : s.crossRightSpacing, incl = va ? tb : ta, interv = va ? s.crossRightSpacing / cb : s.crossLeftSpacing / ca, A = va ? nL : nR, B = va ? nR : nL;
      for (let i = -A; i <= A; i++) { const x = i * passo, z0 = incl * x; for (let j = -B; j <= B; j++) { const p = { x, z: z0 + j * interv }; if (G.ativo) G.aplica(p, chave(va ? i : j, va ? j : i)); out.push(p); } }
      return out;
    }
    const ia = s.crossLeftSpacing / ca, ib = s.crossRightSpacing / cb;
    for (let i = -nL; i <= nL; i++) for (let j = -nR; j <= nR; j++) { const c1 = i * ia, x = (j * ib - c1) / (ta - tb), p = { x, z: ta * x + c1 }; if (G.ativo) G.aplica(p, chave(i, j)); out.push(p); }
    return out;
  }
  function gerCaminho(s) {
    let ls = expande(s.pathPatternShape);
    if (ls.length === 0) { const r = 0.3 * Math.min(s.width, s.height); ls = circuloPadrao(r).map((c) => ({ ...c, mirrorMode: 1 })); }
    let area = 0;
    for (const h of ls) { if (h.isHidden || h.nodes.length < 3) continue; const { totalLength: L } = comprimento([h]), m = L >= 160 ? amostrar([h], 0, 'spacing', 10, 0) : amostrar([h], 16, 'count', 0, 0); area += areaXZ(m); }
    const sentido = area >= 0 ? -1 : 1, out = [], copias = Math.max(1, s.pathCopies || 1), { totalLength: total } = comprimento(ls);
    for (const h of ls) {
      if (h.isHidden || h.nodes.length < 2) continue;
      const { totalLength: L, closedCount: fechadas } = comprimento([h]); if (L <= 0.001) continue;
      let n = 0, passo = 0;
      if (s.pathMode === 'count') { n = Math.max(1, Math.round(s.pathPointCount * (L / (total || 1)))); passo = L / n; } else { passo = s.pathSpacing; n = Math.round(L / Math.max(0.1, passo)); }
      for (let c = 0; c < copias && out.length < 2e5; c++) {
        let P = c; const dir = s.pathOffsetDirection || 'out';
        if (dir === 'in') P = -c; else if (dir === 'both') P = c === 0 ? 0 : c % 2 !== 0 ? Math.ceil(c / 2) : -(c / 2);
        const desl = s.pathOffset + Math.abs(P) * (s.pathCopyShift || 0), off = P * (s.pathCopyOffset || 0), inc = Math.abs(P) * (s.pathSpacingIncrement || 0), sOff = off * sentido;
        let b = h; if (Math.abs(sOff) > 0.001) b = deslocaCamada(h, sOff);
        const { totalLength: I } = comprimento([b]); if (I <= 0.001) continue;
        let w = n, Lp = passo + inc, modo = s.pathMode;
        if ((s.pathLayerMode || 'density') === 'count') { w = n; if (Math.abs(inc) > 0.001) { const R = I / n, B = Math.max(0.1, R + inc); w = Math.max(1, Math.round(I / B)); } }
        else { const R = Math.max(0.1, passo + inc); if (fechadas > 0) { w = Math.max(1, Math.round(I / R)); modo = 'count'; } else { Lp = R; modo = 'spacing'; } }
        const pts = amostrar([b], w, modo, Lp, desl, true); if (!s.pathRotateToPath) pts.forEach((p) => (p.rotation = 0));
        out.push(...pts);
      }
    }
    return out;
  }
  const hash3 = (a, b, c) => frac(Math.sin(a * 127.1 + b * 311.7 + c * 0.9737) * 43758.5453);
  function gerVoronoi(s) {
    const { width: W, height: Hh, seed } = s, r = Math.max(2, s.voronoiCellSize), irr = Math.max(0, Math.min(100, s.voronoiIrregularity ?? 0)) / 100 * r * 0.5, a = (s.angle || 0) * RAD, c = Math.cos(a), sn = Math.sin(a), marg = r * 2, R = Math.hypot(W, Hh) / 2 + marg, dz = r * 0.8660254037844386;
    const nx = Math.min(1000, Math.ceil(R / r) + 1), nz = Math.min(1000, Math.ceil(R / dz) + 1), out = [];
    for (let j = -nz; j <= nz && out.length < 2e5; j++) {
      const sh = (j & 1) !== 0 ? r * 0.5 : 0;
      for (let i = -nx; i <= nx; i++) {
        let x = i * r + sh, z = j * dz;
        if (irr > 0) { x += (hash3(i, j, seed) - 0.5) * 2 * irr; z += (hash3(i + 613, j - 271, seed) - 0.5) * 2 * irr; }
        const X = x * c - z * sn, Z = x * sn + z * c; if (Math.abs(X) > W / 2 + marg || Math.abs(Z) > Hh / 2 + marg) continue; out.push({ x: X, z: Z });
      }
    }
    return out;
  }
  function cortaMeio(pol, px, pz, nx, nz) {
    const out = [], n = pol.length;
    for (let i = 0; i < n; i++) {
      const a = pol[i], b = pol[(i + 1) % n], da = (a.x - px) * nx + (a.z - pz) * nz, db = (b.x - px) * nx + (b.z - pz) * nz;
      if (da >= 0) { out.push(a); if (db < 0) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); } }
      else if (db >= 0) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); }
    }
    return out;
  }
  function limpaPoli(e) {
    let t = [];
    for (const r of e) { const u = t[t.length - 1]; if (!(u && Math.abs(u.x - r.x) < 1e-6 && Math.abs(u.z - r.z) < 1e-6)) t.push(r); }
    if (t.length >= 2) { const a = t[0], b = t[t.length - 1]; if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6) t.pop(); }
    if (t.length < 3) return t;
    const out = [], n = t.length;
    for (let i = 0; i < n; i++) { const a = t[(i - 1 + n) % n], b = t[i], c = t[(i + 1) % n]; if (Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) > 1e-6) out.push(b); }
    return out;
  }
  const areaSin = (e) => { let a = 0; for (let i = 0; i < e.length; i++) { const p = e[i], q = e[(i + 1) % e.length]; a += p.x * q.z - q.x * p.z; } return a * 0.5; };
  function centroide(e) { let a = 0, x = 0, z = 0; for (let i = 0; i < e.length; i++) { const p = e[i], q = e[(i + 1) % e.length], c = p.x * q.z - q.x * p.z; a += c; x += (p.x + q.x) * c; z += (p.z + q.z) * c; } a *= 0.5; return Math.abs(a) < 1e-9 ? { area: 0, cx: e[0].x, cz: e[0].z } : { area: Math.abs(a), cx: x / (6 * a), cz: z / (6 * a) }; }
  function encolhe(e, d) { let p = e; const n = e.length; for (let i = 0; i < n && p.length >= 3; i++) { const a = e[i], b = e[(i + 1) % n], vx = b.x - a.x, vz = b.z - a.z, L = Math.hypot(vx, vz); if (L < 1e-9) continue; const nx = -vz / L, nz = vx / L; p = cortaMeio(p, a.x + nx * d, a.z + nz * d, nx, nz); } return p.length >= 3 ? p : null; }
  function arredondaCelula(e, r, cx, cz) {
    const n = e.length, out = [];
    if (r <= 0.01) { for (const p of e) { const x = p.x - cx, y = p.z - cz; out.push({ x, y, hIn: { x, y }, hOut: { x, y } }); } return out; }
    for (let i = 0; i < n; i++) {
      const a = e[(i - 1 + n) % n], b = e[i], c = e[(i + 1) % n], m = b.x - cx, d = b.z - cz, px = a.x - b.x, pz = a.z - b.z, qx = c.x - b.x, qz = c.z - b.z, g = Math.hypot(px, pz), h = Math.hypot(qx, qz);
      if (g < 1e-6 || h < 1e-6) { out.push({ x: m, y: d, hIn: { x: m, y: d }, hOut: { x: m, y: d } }); continue; }
      const v = Math.min(r, g * 0.49, h * 0.49), S = m + px / g * v, B = d + pz / g * v, I = m + qx / h * v, w = d + qz / h * v;
      out.push({ x: S, y: B, hIn: { x: S, y: B }, hOut: { x: S + (m - S) * (2 / 3), y: B + (d - B) * (2 / 3) } });
      out.push({ x: I, y: w, hIn: { x: I + (m - I) * (2 / 3), y: w + (d - w) * (2 / 3) }, hOut: { x: I, y: w } });
    }
    return out;
  }
  function celulasVoronoi(pts, s) {
    const r = Math.max(2, s.voronoiCellSize), gap = Math.max(0, s.voronoiGap ?? 0), cr = Math.max(0, s.voronoiCornerRadius ?? 0), hw = s.width / 2, hh = s.height / 2, tam = r * 1.25, grade = new Map;
    for (let i = 0; i < pts.length; i++) { const k = `${Math.floor(pts[i].x / tam)},${Math.floor(pts[i].z / tam)}`, l = grade.get(k); l ? l.push(i) : grade.set(k, [i]); }
    const vizinhos = (i) => { const p = pts[i], gx = Math.floor(p.x / tam), gz = Math.floor(p.z / tam); let v = 3, l = [];
      for (;;) { l = []; for (let z = gz - v; z <= gz + v; z++) for (let x = gx - v; x <= gx + v; x++) { const c = grade.get(`${x},${z}`); if (c) for (const j of c) { if (j === i) continue; const q = pts[j], dx = q.x - p.x, dz = q.z - p.z; l.push({ idx: j, d2: dx * dx + dz * dz }); } } if (l.length >= 10 || v >= 9) break; v += 2; }
      l.sort((a, b) => a.d2 - b.d2); return l; };
    const quadro = [{ x: -hw, z: -hh }, { x: hw, z: -hh }, { x: hw, z: hh }, { x: -hw, z: hh }], out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]; let pol = quadro, fora = false;
      for (const v of vizinhos(i)) {
        const q = pts[v.idx], d = Math.sqrt(v.d2); if (d < 0.05) { if (v.idx < i) { fora = true; break; } continue; }
        let R = 0; for (const b of pol) { const dx = b.x - p.x, dz = b.z - p.z, w = dx * dx + dz * dz; if (w > R) R = w; }
        if (d * d * 0.25 > R) break;
        pol = cortaMeio(pol, (p.x + q.x) / 2, (p.z + q.z) / 2, p.x - q.x, p.z - q.z); if (pol.length < 3) { fora = true; break; }
      }
      if (fora || pol.length < 3) continue; pol = limpaPoli(pol); if (pol.length < 3 || areaSin(pol) <= 0) continue;
      if (gap > 0) { const A = encolhe(pol, gap / 2); if (!A) continue; pol = limpaPoli(A); if (pol.length < 3) continue; }
      const { area, cx, cz } = centroide(pol); if (area < 0.5) continue;
      const nos = arredondaCelula(pol, cr, cx, cz); if (nos.length < 3) continue;
      let R = 0; for (const a of nos) R = Math.max(R, a.x * a.x + a.y * a.y);
      out.push({ x: cx, z: cz, originX: p.originX ?? p.x, originZ: p.originZ ?? p.z, cellNodes: nos, cellRadius: Math.sqrt(R) });
    }
    return out;
  }
  // Tela livre: cada forma fechada desenhada vira um furo; formas dentro de formas viram ilhas
  function gerTelaLivre(s) {
    const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    const poli = (nos) => { const o = []; for (let i = 0; i < nos.length; i++) { const a = nos[i], b = nos[(i + 1) % nos.length]; for (let k = 0; k < 12; k++) { const t = k / 12; o.push({ x: bez(a.x, a.hOut.x, b.hIn.x, b.x, t), z: bez(a.y, a.hOut.y, b.hIn.y, b.y, t) }); } } return o; };
    const cent = (e) => { let a = 0, x = 0, z = 0; for (let i = 0; i < e.length; i++) { const p = e[i], q = e[(i + 1) % e.length], c = p.x * q.z - q.x * p.z; a += c; x += (p.x + q.x) * c; z += (p.z + q.z) * c; } if (Math.abs(a) < 1e-9) { const n = e.length || 1; return { x: e.reduce((s, p) => s + p.x, 0) / n, z: e.reduce((s, p) => s + p.z, 0) / n }; } return { x: x / (3 * a), z: z / (3 * a) }; };
    const relativo = (nos, area, cx, cz) => { let r = nos.map((p) => ({ x: p.x, y: p.y, hIn: { x: p.hIn?.x ?? p.x, y: p.hIn?.y ?? p.y }, hOut: { x: p.hOut?.x ?? p.x, y: p.hOut?.y ?? p.y } })); if (area < 0) r = inverteNos(r); return r.map((p) => ({ x: p.x - cx, y: p.y - cz, hIn: { x: p.hIn.x - cx, y: p.hIn.y - cz }, hOut: { x: p.hOut.x - cx, y: p.hOut.y - cz } })); };
    const t = expande(s.freeCanvasShape ?? []).filter((f) => !f.isHidden && f.isClosed && f.nodes.length > 0).map((f) => { const p = poli(f.nodes), a = areaSin(p); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of p) { if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.z < z0) z0 = q.z; if (q.z > z1) z1 = q.z; } return { nodes: f.nodes, poly: p, area: a, abs: Math.abs(a), x0, x1, z0, z1 }; }).filter((f) => f.abs > 1e-6);
    t.sort((a, b) => b.abs - a.abs);
    const pai = t.map(() => -1), nivel = t.map(() => 0);
    for (let i = 0; i < t.length; i++) { const am = t[i].poly.filter((_, k) => k % 3 === 0); for (let j = i - 1; j >= 0; j--) { if (t[j].abs <= t[i].abs) continue; const A = t[i], B = t[j]; if (A.x1 < B.x0 || A.x0 > B.x1 || A.z1 < B.z0 || A.z0 > B.z1) continue; if (am.reduce((n, p) => n + (dentroPoli(p.x, p.z, t[j].poly) ? 1 : 0), 0) * 2 > am.length) { pai[i] = j; nivel[i] = nivel[j] + 1; break; } } }
    const mapa = new Map;
    for (let i = 0; i < t.length; i++) { if (nivel[i] % 2 !== 0) continue; const c = cent(t[i].poly), n = relativo(t[i].nodes, t[i].area, c.x, c.z); let R = 0; for (const m of n) for (const d of [m, m.hIn, m.hOut]) R = Math.max(R, d.x * d.x + d.y * d.y); mapa.set(i, { x: c.x, z: c.z, cellNodes: n, cellRadius: Math.sqrt(R) }); }
    for (let i = 0; i < t.length; i++) { if (nivel[i] % 2 === 0) continue; const p = mapa.get(pai[i]); if (!p) continue; (p.cellHoles ??= []).push(relativo(t[i].nodes, t[i].area, p.x, p.z)); }
    return [...mapa.values()];
  }

  // ------------------------------------------------------------------ Linhas de fluxo
  // guia (último controle de forma que seja linha/curva/polilinha) → linhas paralelas = curvas de nível da distância
  // guia = último controle de forma com comprimento (mesma regra da ferramenta de referência)
  function guiaUtil(e) {
    if (e.type === 'point') return false;
    if (e.type === 'polyline') return !!e.points && e.points.length >= 2 && e.points.some((t) => !iguaisZ(t, e.points[0]));
    if (e.type === 'curve') return e.x2 !== undefined && e.z2 !== undefined && e.c1x !== undefined && e.c1z !== undefined;
    return e.x2 !== undefined && e.z2 !== undefined;
  }
  function guiaFluxo(s) { const c = s.morphControls; if (!c || c.length === 0) return null; for (let i = c.length - 1; i >= 0; i--) if (guiaUtil(c[i])) return c[i]; return null; }

  // ---- linhas guiadas: ofsets sucessivos da guia (ClipperOffset), como no original
  const iguaisZ = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;
  const empZ = (arr, p) => { const u = arr[arr.length - 1]; if (!(u && iguaisZ(u, p))) arr.push(p); };
  const dZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const areaZ = (e) => { let t = 0; const n = e.length; for (let r = 0; r < n; r++) { const o = e[r], i = e[(r + 1) % n]; t += o.x * i.z - i.x * o.z; } return t * 0.5; };
  const COS5 = Math.cos(5 * RAD), COS20 = Math.cos(20 * RAD), COS150 = Math.cos(150 * RAD), HN = 1e3;
  function limpaGuia(e, fechado) {
    let n = []; for (const r of e) if (!(n.length > 0 && iguaisZ(n[n.length - 1], r))) n.push(r);
    if (fechado && n.length > 1 && iguaisZ(n[0], n[n.length - 1])) n.pop();
    if (n.length > 2) {
      const r = [n[0]];
      for (let o = 1; o < n.length; o++) { const i = r[r.length - 1], a = n[o], l = r.length >= 2 ? dZ(r[r.length - 2], i) : 0, d = o + 1 < n.length ? o + 1 : fechado ? 0 : -1, u = d >= 0 ? dZ(a, n[d]) : 0, m = Math.max(l, u); if (!(m > 0 && dZ(i, a) < 0.05 * m)) r.push(a); }
      if (fechado && r.length > 2) { const o = r[r.length - 1], i = Math.max(dZ(r[r.length - 2], o), dZ(r[0], r[1])); if (dZ(o, r[0]) < 0.05 * i) r.pop(); }
      n = r;
    }
    return n;
  }
  function semRetorno(e, t) {
    const n = e.slice(), r = t ? 3 : 2, o = t ? 0 : 1; let i = true;
    while (i && n.length > r) {
      i = false; let a = o;
      while (n.length > r) { const l = n.length; if (a >= (t ? l : l - 1)) break; const d = n[(a - 1 + l) % l], u = n[a], m = n[(a + 1) % l]; if ((u.x - d.x) * (m.x - u.x) + (u.z - d.z) * (m.z - u.z) < 0) { n.splice(a, 1); i = true; if (a > o) a--; } else a++; }
      if (!t) break;
    }
    return n;
  }
  function quadAdapt(e, t, n, r, o, i, a) {
    const l = Math.hypot(r - t, o - n) + Math.hypot(i - r, a - o), d = Math.min(64, Math.max(12, Math.ceil(l)));
    const u = (g) => { const y = 1 - g; return { x: y * y * t + 2 * y * g * r + g * g * i, z: y * y * n + 2 * y * g * o + g * g * a }; };
    const m = (g) => ({ x: (1 - g) * (r - t) + g * (i - r), z: (1 - g) * (o - n) + g * (a - o) });
    const f = (g, y, w) => { if (w < 5) { const x = m(g), k = m(y), C = Math.hypot(x.x, x.z), D = Math.hypot(k.x, k.z); if (C < 1e-9 || D < 1e-9 || x.x * k.x + x.z * k.z < COS5 * C * D) { const A = (g + y) / 2; f(g, A, w + 1); f(A, y, w + 1); return; } } empZ(e, u(y)); };
    for (let g = 1; g <= d; g++) f((g - 1) / d, g / d, 0);
  }
  const cubZ = (e, t) => { const n = 1 - t; return { x: n * n * n * e.p1.x + 3 * n * n * t * e.c1.x + 3 * n * t * t * e.c2.x + t * t * t * e.p2.x, z: n * n * n * e.p1.z + 3 * n * n * t * e.c1.z + 3 * n * t * t * e.c2.z + t * t * t * e.p2.z }; };
  const cubZD = (e, t) => { const n = 1 - t; return { x: 3 * n * n * (e.c1.x - e.p1.x) + 6 * n * t * (e.c2.x - e.c1.x) + 3 * t * t * (e.p2.x - e.c2.x), z: 3 * n * n * (e.c1.z - e.p1.z) + 6 * n * t * (e.c2.z - e.c1.z) + 3 * t * t * (e.p2.z - e.c2.z) }; };
  function guiaPolilinha(e) {
    const t = []; let n = false, r = false;
    if (e.type === 'polyline' && e.points) {
      const i = limpaGuia(e.points, !!e.isClosed); if (i.length < 2) return null;
      n = !!e.isClosed && i.length >= 3;
      if (e.interpolation === 'linear') {
        if ((e.cornerRadius ?? 0) > 0.1) {
          r = true; const a = cantos(i.map((u) => ({ x: u.x, y: u.z })), e.cornerRadius, n); let l = 0, d = 0;
          for (const u of a) { if (u[0] === 'M' || u[0] === 'L') { l = u[1]; d = u[2]; empZ(t, { x: l, z: d }); } else if (u[0] === 'Q') { quadAdapt(t, l, d, u[1], u[2], u[3], u[4]); l = u[3]; d = u[4]; } }
        } else for (const a of i) empZ(t, { x: a.x, z: a.z });
      } else {
        r = true; const a = i.length, l = n ? a : a - 1, d = [], u = [{ x: i[0].x, z: i[0].z, span: 0, j: 0, n: 1 }];
        for (let g = 0; g < l; g++) {
          const y = n ? i[(g - 1 + a) % a] : g > 0 ? i[g - 1] : i[0], w = i[g % a], x = i[(g + 1) % a], k = n ? i[(g + 2) % a] : g !== a - 2 ? i[g + 2] : x;
          const c = ctrlSpline(y.x, y.z, w.x, w.z, x.x, x.z, k.x, k.z, 1, !n && g === 0, !n && g === a - 2);
          const M = { p1: { x: w.x, z: w.z }, c1: { x: c.c1x, z: c.c1y }, c2: { x: c.c2x, z: c.c2y }, p2: { x: x.x, z: x.z } }; d.push(M);
          const T = Math.hypot(x.x - w.x, x.z - w.z), R = Math.min(64, Math.max(12, Math.ceil(T / 1.5)));
          for (let j = 1; j <= R; j++) { const B = cubZ(M, j / R); if (!iguaisZ(u[u.length - 1], B)) u.push({ x: B.x, z: B.z, span: g, j, n: R }); }
        }
        const m = semRetorno(u, n); empZ(t, { x: m[0].x, z: m[0].z });
        const f = (g, y, w, x) => { if (x < 5) { const k = cubZD(g, y), C = cubZD(g, w), D = Math.hypot(k.x, k.z), A = Math.hypot(C.x, C.z); if (D < 1e-9 || A < 1e-9 || k.x * C.x + k.z * C.z < COS5 * D * A) { const E = (y + w) / 2; f(g, y, E, x + 1); f(g, E, w, x + 1); return; } } empZ(t, cubZ(g, w)); };
        for (let g = 1; g < m.length; g++) {
          const y = m[g - 1], w = m[g];
          if (w.span === y.span && w.j === y.j + 1) f(d[w.span], y.j / w.n, w.j / w.n, 0);
          else if (w.span === y.span + 1 && w.j === 1 && y.j === y.n) f(d[w.span], 0, 1 / w.n, 0);
          else empZ(t, { x: w.x, z: w.z });
        }
      }
    } else if (e.type === 'curve' && e.x2 !== undefined && e.z2 !== undefined && e.c1x !== undefined && e.c1z !== undefined) { r = true; empZ(t, { x: e.x, z: e.z }); quadAdapt(t, e.x, e.z, e.c1x, e.c1z, e.x2, e.z2); }
    else if (e.x2 !== undefined && e.z2 !== undefined) { empZ(t, { x: e.x, z: e.z }); empZ(t, { x: e.x2, z: e.z2 }); }
    if (n && t.length > 1 && iguaisZ(t[0], t[t.length - 1])) t.pop();
    if (t.length < 2 || (n && t.length < 3)) return null;
    const o = n ? areaZ(t) : 0;
    return { pts: t, isClosed: n, orient: o < 0 ? -1 : 1, soft: r };
  }
  function raioCruza(e, t, n, r, o, i) {
    for (let a = 0; a < e.length - 1; a++) {
      if (a === i) continue; const l = e[a], d = e[a + 1], u = d.x - l.x, m = d.z - l.z, f = r * m - o * u;
      if (Math.abs(f) < 1e-9 * Math.hypot(u, m)) continue;
      const g = l.x - t, y = l.z - n, w = (g * m - y * u) / f, x = (g * o - y * r) / f; if (w > 1e-6 && x >= 0 && x <= 1) return true;
    }
    return false;
  }
  // lado da guia (sinal da distância) para a chave da linha
  function ladoGuia(l, x, z) {
    const P = l.pts, n = P.length, ns = l.isClosed ? n : n - 1; let best = Infinity, sg = 1;
    for (let i = 0; i < ns; i++) { const a = P[i], b = P[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 1e-12) continue; const ux = dx / L, uz = dz / L, px = x - a.x, pz = z - a.z, t = Math.max(0, Math.min(L, px * ux + pz * uz)), qx = px - ux * t, qz = pz - uz * t, d = qx * qx + qz * qz; if (d < best) { best = d; sg = (-uz * px + ux * pz) >= 0 ? 1 : -1; } }
    return l.isClosed ? (sg === l.orient ? -1 : 1) : sg;
  }
  const cosZ = (e, t, n) => { const r = t.x - e.x, o = t.z - e.z, i = n.x - t.x, a = n.z - t.z, l = Math.hypot(r, o) * Math.hypot(i, a); return l < 1e-12 ? 1 : (r * i + o * a) / l; };
  function curvasFortes(e, t) {
    const n = e.length, r = new Array(n).fill(false);
    for (let o = t ? 0 : 1; o < (t ? n : n - 1); o++) { const i = e[(o - 1 + n) % n], a = e[o], l = e[(o + 1) % n], d = Math.acos(Math.max(-1, Math.min(1, cosZ(i, a, l)))), u = (Math.hypot(a.x - i.x, a.z - i.z) + Math.hypot(l.x - a.x, l.z - a.z)) / 2; if (d * 8 > u) r[o] = true; }
    return r;
  }
  function limpaAnel(e) {
    let t = e;
    for (let n = 0; n < 8; n++) {
      const r = t.length; if (r < 3) break; const o = [];
      for (let i = 0; i < r; i++) { const a = t[i]; if (o.length > 0 && dZ(o[o.length - 1], a) < 0.05) continue; const l = t[(i - 1 + r) % r], d = t[(i + 1) % r]; if (!(cosZ(l, a, d) < COS150 && dZ(l, a) < 0.1 && dZ(a, d) < 0.1)) o.push(a); }
      if (o.length >= 2 && dZ(o[0], o[o.length - 1]) < 0.05) o.pop();
      if (o.length === r) break; t = o;
    }
    return t;
  }
  function cortaSegRet(e, t, n, r) {
    const o = t.x - e.x, i = t.z - e.z; let a = 0, l = 1;
    const d = (u, m) => { if (u === 0) return m >= 0; const f = m / u; if (u < 0) { if (f > l) return false; if (f > a) a = f; } else { if (f < a) return false; if (f < l) l = f; } return true; };
    if (!d(-o, e.x + n) || !d(o, n - e.x) || !d(-i, e.z + r) || !d(i, r - e.z)) return null;
    return [a === 0 ? e : { x: e.x + o * a, z: e.z + i * a }, l === 1 ? t : { x: e.x + o * l, z: e.z + i * l }];
  }
  function cortaAnel(e, t, n) {
    const r = e.length, o = (d) => Math.abs(d.x) <= t && Math.abs(d.z) <= n; let i = -1;
    for (let d = 0; d < r; d++) if (!o(e[d])) { i = d; break; }
    if (i < 0) return [{ pts: e, closed: true }];
    const a = []; let l = null;
    for (let d = 0; d < r; d++) { const u = e[(i + d) % r], m = e[(i + d + 1) % r], f = cortaSegRet(u, m, t, n); if (!f) { if (l) { a.push({ pts: l, closed: false }); l = null; } continue; } if (!l) l = [f[0]]; l.push(f[1]); if (!o(m)) { a.push({ pts: l, closed: false }); l = null; } }
    if (l) a.push({ pts: l, closed: false });
    return a;
  }
  const compZ = (e, t = false) => { let n = 0; for (let r = 1; r < e.length; r++) n += Math.hypot(e[r].x - e[r - 1].x, e[r].z - e[r - 1].z); if (t && e.length > 1) { const r = e[e.length - 1], o = e[0]; n += Math.hypot(o.x - r.x, o.z - r.z); } return n; };
  function reamostraZ(e, t, n = false) {
    const r = [{ ...e[0] }];
    if (n) { const l = compZ(e); if (l > 1e-9) t = l / Math.max(1, Math.round(l / t)); }
    let o = 0;
    for (let l = 1; l < e.length; l++) { const d = e[l - 1], u = e[l], m = Math.hypot(u.x - d.x, u.z - d.z); if (m < 1e-9) continue; let f = t - o; while (f <= m) { const g = f / m; r.push({ x: d.x + (u.x - d.x) * g, z: d.z + (u.z - d.z) * g }); f += t; } o = m - (f - t); }
    const i = e[e.length - 1], a = r[r.length - 1];
    if (r.length > 1 && Math.hypot(i.x - a.x, i.z - a.z) <= t * 0.05) r[r.length - 1] = { ...i }; else r.push({ ...i });
    return r;
  }
  function reamostraQuinas(e, t, n, r, o = false) {
    const i = e.length, a = [], l = []; let d = 0;
    for (let u = 1; u < i; u++) {
      if (u !== i - 1 && !n[u] && !(r && r[u])) continue;
      const m = reamostraZ(e.slice(d, u + 1), t, o && u === i - 1);
      for (let f = a.length === 0 ? 0 : 1; f < m.length; f++) { a.push(m[f]); l.push(f === m.length - 1 && n[u]); }
      d = u;
    }
    if (l.length > 0) l[0] = n[0];
    return { pts: a, corner: l };
  }
  // divide a guia nos pontos onde ela cruza a si mesma
  function divideCruzamentos(e, t) {
    const n = e.length, r = t ? n : n - 1, o = Array.from({ length: r }, () => []), i = [];
    for (let m = 0; m < r; m++) {
      const f = e[m], g = e[(m + 1) % n];
      for (let y = m + 2; y < r; y++) {
        if (t && m === 0 && y === r - 1) continue;
        const w = e[y], x = e[(y + 1) % n], k = (g.x - f.x) * (x.z - w.z) - (g.z - f.z) * (x.x - w.x);
        if (Math.abs(k) < 1e-9 * Math.hypot(g.x - f.x, g.z - f.z) * Math.hypot(x.x - w.x, x.z - w.z)) continue;
        const C = ((w.x - f.x) * (x.z - w.z) - (w.z - f.z) * (x.x - w.x)) / k, D = ((w.x - f.x) * (g.z - f.z) - (w.z - f.z) * (g.x - f.x)) / k;
        if (C < -1e-9 || C >= 1 - 1e-9 || D < -1e-9 || D >= 1 - 1e-9) continue;
        const A = i.length; i.push({ x: f.x + (g.x - f.x) * C, z: f.z + (g.z - f.z) * C }); o[m].push({ t: C, id: A }); o[y].push({ t: D, id: A });
      }
    }
    if (i.length === 0) return [{ pts: e, closed: t }];
    const a = [];
    for (let m = 0; m < r; m++) { const f = { p: e[m], node: -1 }; a.push(f); o[m].sort((g, y) => g.t - y.t); for (const g of o[m]) { if (g.t < 1e-9) { if (f.node < 0) f.node = g.id; continue; } a.push({ p: i[g.id], node: g.id }); } }
    if (!t) a.push({ p: e[n - 1], node: -1 });
    let l = a;
    if (t) { const m = a.findIndex((f) => f.node >= 0); l = [...a.slice(m), ...a.slice(0, m), a[m]]; }
    const d = []; let u = [l[0]];
    for (let m = 1; m < l.length; m++) {
      u.push(l[m]); if (l[m].node < 0 && m !== l.length - 1) continue;
      const f = u.length >= 4 && u[0].node >= 0 && u[0].node === u[u.length - 1].node, g = u.map((y) => y.p);
      if (f) d.push({ pts: g.slice(0, -1), closed: true }); else if (g.length >= 2) d.push({ pts: g, closed: false });
      u = [l[m]];
    }
    return d;
  }
  function linhasDeGuia(s, guia, n, r, o, i) {
    const CL = (typeof self !== 'undefined' && self.ClipperLib) || (typeof window !== 'undefined' && window.ClipperLib); if (!CL) return null;
    const l = guiaPolilinha(guia); if (!l) return null;
    const quad = (s.flowLineCapStyle || 'flat') !== 'round', f = 1200, g = 4e5, y = Math.min(6, Math.max(1, n * 0.4)), w = [];
    let extIni = false, extFim = false;
    if (!l.isClosed) { const P = l.pts, k = P.length, u0x = P[1].x - P[0].x, u0z = P[1].z - P[0].z, L0 = Math.hypot(u0x, u0z) || 1, u1x = P[k - 1].x - P[k - 2].x, u1z = P[k - 1].z - P[k - 2].z, L1 = Math.hypot(u1x, u1z) || 1;
      extIni = !raioCruza(P, P[0].x, P[0].z, -u0x / L0, -u0z / L0, 0); extFim = !raioCruza(P, P[k - 1].x, P[k - 1].z, u1x / L1, u1z / L1, k - 2); }
    let x = l.pts[0]; for (const q of l.pts) if (q.x * q.x + q.z * q.z < x.x * x.x + x.z * x.z) x = q;
    let k = 0; for (const q of [-r, r]) for (const oe of [-o, o]) k = Math.max(k, Math.hypot(q - x.x, oe - x.z));
    const C = Math.min(Math.floor((f - 1) / 2), Math.floor(k / n)), nP = l.pts.length, A = Math.max(Math.hypot(l.pts[0].x, l.pts[0].z), Math.hypot(l.pts[nP - 1].x, l.pts[nP - 1].z)), E = 2 * (k + A + Math.hypot(r, o)), M = l.pts.map((q) => ({ x: q.x, z: q.z }));
    if (!l.isClosed) {
      const q = M.length;
      if (extFim) { const a = M[q - 1].x - M[q - 2].x, b = M[q - 1].z - M[q - 2].z, h = Math.hypot(a, b); M.push({ x: M[q - 1].x + a / h * E, z: M[q - 1].z + b / h * E }); }
      if (extIni) { const a = M[0].x - M[1].x, b = M[0].z - M[1].z, h = Math.hypot(a, b); M.unshift({ x: M[0].x + a / h * E, z: M[0].z + b / h * E }); }
    }
    divideCruzamentos(M, l.isClosed).forEach((q, oe) => {
      const G = q.pts, ne = G.length, Se = new Array(ne).fill(false);
      if (!l.soft) for (let ee = q.closed ? 0 : 1; ee < (q.closed ? ne : ne - 1); ee++) { const be = G[(ee - 1 + ne) % ne], J = G[ee], re = G[(ee + 1) % ne], a = J.x - be.x, b = J.z - be.z, c = re.x - J.x, d = re.z - J.z, h1 = Math.hypot(a, b), h2 = Math.hypot(c, d); if (h1 > 1e-9 && h2 > 1e-9 && (a * c + b * d) / (h1 * h2) < COS20) Se[ee] = true; }
      if (compZ(G, q.closed) >= y) w.push({ key: Math.min(oe, 63), pts: G, corner: Se, closed: q.closed });
    });
    const T = M.map((q) => ({ X: Math.round(q.x * HN), Y: Math.round(q.z * HN) })), R = l.isClosed ? CL.EndType.etClosedLine : quad ? CL.EndType.etOpenSquare : CL.EndType.etOpenRound, j = l.soft;
    let B = null, H = false;
    for (let q = 1; q <= C && w.length < f; q++) {
      const off = new CL.ClipperOffset(64, (j ? 0.001 : 0.02) * HN), G = [];
      if (j && B) { off.AddPaths(B, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon); off.Execute(G, n * HN); }
      else { off.AddPath(T, CL.JoinType.jtMiter, R); off.Execute(G, q * n * HN); }
      B = j ? CL.Clipper.CleanPolygons(G, 0.002 * HN) : null;
      const ne = [];
      for (const Se of G) { const ee = limpaAnel(Se.map((be) => ({ x: be.X / HN, z: be.Y / HN }))); for (const be of cortaAnel(ee, r, o)) { let J = 0, re = 0; for (const me of be.pts) { J += me.x; re += me.z; } ne.push({ pts: be.pts, closed: be.closed, cx: J / be.pts.length, cz: re / be.pts.length }); } }
      if (ne.length === 0) { if (H) break; continue; }
      H = true; ne.sort((a, b) => a.cx - b.cx || a.cz - b.cz);
      ne.forEach((Se, ee) => {
        if (w.length >= f) return; const be = Se.pts, J = be.length; if (J < (Se.closed ? 3 : 2) || compZ(be, Se.closed) < y) return;
        const re = new Array(J).fill(false); for (let I = Se.closed ? 0 : 1; I < (Se.closed ? J : J - 1); I++) if (cosZ(be[(I - 1 + J) % J], be[I], be[(I + 1) % J]) < COS20) re[I] = true;
        let me = be, ae = re; const ye = be.filter((_, O) => re[O]);
        if (ye.length > 0) { me = []; ae = []; for (let I = 0; I < J; I++) { if (!re[I] && (Se.closed || (I > 0 && I < J - 1)) && ye.some((O) => dZ(O, be[I]) < 1)) continue; me.push(be[I]); ae.push(re[I]); } }
        const ke = ladoGuia(l, me[0].x, me[0].z) < 0 ? -1 : 1;
        w.push({ key: (ke < 0 ? -q : q) * 64 + Math.min(ee, 63), pts: me, corner: ae, closed: Se.closed });
      });
    }
    let X = 0; for (const q of w) X += compZ(q.pts, q.closed);
    const F = Math.max(i, X / g), W = [];
    for (const q of w) {
      let oe = q.pts, G = q.corner, ne = curvasFortes(q.pts, q.closed);
      if (q.closed) { oe = [...oe, oe[0]]; G = [...G, G[0]]; ne = [...ne, ne[0]]; }
      const Se = reamostraQuinas(oe, F, G, ne, q.closed); let ee = Se.pts, be = Se.corner;
      if (q.closed) { ee = ee.slice(0, -1); be = be.slice(0, -1); }
      if (ee.length < (q.closed ? 3 : 2)) continue;
      for (let J = 0; J < ee.length; J++) { const re = { x: ee[J].x, z: ee[J].z, lineKey: q.key }; if (be[J]) re.corner = true; if (q.closed) re.closedLoop = true; W.push(re); }
    }
    return W;
  }
  function gerFluxo(s) {
    const r = Math.max(0.5, s.flowLineSpacing || 12), diag = Math.hypot(s.width, s.height), extra = Math.min(alcanceExtra(s), diag * 2), l = diag / 2 + r + extra;
    let c = Math.min(6, Math.max(1, r * 0.4));
    const g = guiaFluxo(s); if (g) { const x = r + extra, k = linhasDeGuia(s, g, r, s.width / 2 + x, s.height / 2 + x, c); if (k) return k; }
    const d = Math.min(Math.floor(1199 / 2), Math.ceil(l / r)), p = 2 * d + 1; let z = Math.ceil(l / c);
    if (p * (2 * z + 1) > 4e5) { z = Math.max(1, Math.floor((4e5 / p - 1) / 2)); c = l / z; }
    const out = []; for (let M = -d; M <= d; M++) for (let k = -z; k <= z; k++) out.push({ x: k * c, z: M * r, lineKey: M });
    return out;
  }
  function alcanceExtra(s) {
    let t = 0; const a = s.angleControlElements;
    if (a && a.length) { let f = 0; for (const e of a) { const c = s.unifyAngleControlInfluence ? s.angleControlInfluence : e.influence ?? s.angleControlInfluence; if (c > f) f = c; } t += Math.max(0, f) * 2; }
    const b = s.spacingControlElements;
    if ((b && b.length) || (s.spacingImageEnabled && s.bgImageSrc)) { let f = Math.max(0, s.spacingControlInfluence), l = Math.max(Math.abs((s.spacingControlTarget ?? 1) - 1), Math.abs((s.spacingControlBase ?? 1) - 1)); if (b) for (const e of b) { const h = s.unifySpacingControlInfluence ? s.spacingControlInfluence : e.influence ?? s.spacingControlInfluence; if (h > f) f = h; if (!s.unifySpacingControlValue && e.targetValue !== undefined) l = Math.max(l, Math.abs(e.targetValue - 1)); } t += f * l; }
    return t;
  }
  const hashL = (a, b) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);
  function ondasFluxo(linha, chave, s) {
    const f = (s.spacingNoise ?? 0) / 100; if (f <= 0) return;
    const sem = s.spacingNoiseSeed ?? 0, amp = Math.max(0.5, s.flowLineSpacing || 12) * 0.8 * f, base = Math.min(s.width, s.height), m = Math.max(40, base / 3), d = m * 0.53;
    const a = (s.angle || 0) * RAD, c = Math.cos(a), sn = Math.sin(a), nx = -sn, nz = c, f1 = hashL(chave * 3 + 1, sem) * TAU, f2 = hashL(chave * 7 + 3, sem) * TAU;
    for (const p of linha) { const I = p.ox * c + p.oz * sn, w = amp * (0.65 * Math.sin(I / m * TAU + f1) + 0.35 * Math.sin(I / d * TAU + f2)); p.x += nx * w; p.z += nz * w; }
  }
  function dobraFluxo(linha, s) {
    const els = s.angleControlElements; if (!els || els.length === 0) return;
    for (const l of linha) {
      let c = 0, alvo = s.angleControlTarget, ax = 0, az = 0;
      for (const d of els) {
        const p = s.unifyAngleControlInfluence ? s.angleControlInfluence : d.influence ?? s.angleControlInfluence; if (p <= 0) continue;
        let dd = Infinity, X = d.x, Z = d.z;
        if (d.type === 'point') dd = Math.hypot(l.x - d.x, l.z - d.z);
        else if (d.type === 'line' && d.x2 !== undefined) { const L = (d.x2 - d.x) ** 2 + (d.z2 - d.z) ** 2; let t = L === 0 ? 0 : ((l.x - d.x) * (d.x2 - d.x) + (l.z - d.z) * (d.z2 - d.z)) / L; t = Math.max(0, Math.min(1, t)); X = d.x + t * (d.x2 - d.x); Z = d.z + t * (d.z2 - d.z); dd = Math.hypot(l.x - X, l.z - Z); }
        else if (d.type === 'curve' && d.x2 !== undefined) { const q = distQuad(l.x, l.z, d.x, d.z, d.c1x, d.c1z, d.x2, d.z2); dd = q.dist; X = l.x - q.vecX; Z = l.z - q.vecZ; }
        else if (d.type === 'polyline' && d.points) { const q = distPolilinha(l.x, l.z, d.points, d.interpolation, d.isClosed, d.cornerRadius); dd = q.dist; X = l.x - q.vecX; Z = l.z - q.vecZ; }
        else continue;
        if (s.unifyAngleControlValue ? s.angleInfiniteExtend : d.infiniteExtend ?? false) { const q = prolonga(l.x, l.z, d, dd, l.x - X, l.z - Z); dd = q.dist; X = l.x - q.vecX; Z = l.z - q.vecZ; }
        if (dd < p) { const t = 1 - dd / p, v = t * t * (3 - 2 * t); if (v > c) { c = v; if (!s.unifyAngleControlValue) alvo = d.targetValue ?? s.angleControlTarget; ax = X; az = Z; } }
      }
      if (c > 0) { const a = alvo * c * RAD, co = Math.cos(a), sn = Math.sin(a), px = l.x - ax, pz = l.z - az; l.x = ax + px * co - pz * sn; l.z = az + px * sn + pz * co; }
    }
  }
  // transforma as linhas amostradas em contornos de traço com largura variável
  function tracosFluxo(pts, s) {
    const hw = s.width / 2, hh = s.height / 2, esp = Math.max(0.1, s.flowLineThickness || 4), tampa = s.flowLineCapStyle || 'flat', C = s.shape !== 'none' ? contorno(s) : null;
    const CLb = clipperLib(), dentroTela = (x, z, m = 0) => Math.abs(x) <= hw + m && Math.abs(z) <= hh + m;
    // com Clipper o traço passa um pouco da borda e é recortado exatamente nela (como no original)
    const aceita = tampa === 'boundary' ? null : C ? (x, z) => dentroTela(x, z) && C.dentro({ x, z }) : CLb ? dentroTela : (x, z) => dentroTela(x, z);
    const ruidoT = (s.sizeNoise ?? 0) / 100, sNo = ruidoT > 0 ? { ...s, sizeNoise: 0 } : s, sem = s.sizeNoiseSeed ?? 0, B = Math.max(60, Math.min(s.width, s.height) / 4), Z2 = B * 0.43, ang = (s.angle || 0) * RAD, ca = Math.cos(ang), sa = Math.sin(ang);
    const grupos = []; let g = null, k;
    for (const p of pts) { if (!g || p.lineKey !== k) { g = []; k = p.lineKey; grupos.push(g); } g.push(p); }
    const raio = Math.max(0, s.flowLineCornerRadius ?? 0), polis = [], pecas = [], pontas = [], linhas = new Set;
    for (const grupo of grupos) {
      if (grupo.length < 2) continue;
      let L = grupo.map((p) => ({ x: p.x, z: p.z, ox: p.originX ?? p.x, oz: p.originZ ?? p.z, corner: !!p.corner }));
      const chave = grupo[0].lineKey ?? 0, laco = !!grupo[0].closedLoop && L.length >= 3, passo = Math.max(0.5, Math.hypot(L[1].ox - L[0].ox, L[1].oz - L[0].oz));
      ondasFluxo(L, chave, s); dobraFluxo(L, s);
      // linhas com quinas viram união de peças (sem dobras); o raio vai no contorno final
      const quinas = !!CLb && (L.some((p) => p.corner) || curvaForte(L, laco));
      if (raio > 0 && !quinas) L = suaviza(L, raio, laco);
      for (const p of L) {
        let w = esp * escalaEm(p.x, p.z, sNo, sem, p.ox, p.oz);
        if (ruidoT > 0) { const o = p.ox * ca + p.oz * sa, n = 0.7 * Math.sin(o / B * TAU + hashL(chave + 1, sem) * TAU) + 0.3 * Math.sin(o / Z2 * TAU + 7.31 + hashL(chave + 977, sem) * TAU); w *= Math.max(0, 1 + n * ruidoT); }
        p.w = w;
      }
      // quebra onde a largura some ou sai da área
      const runs = []; let atual = [];
      const fecha = () => { if (atual.length >= 2) runs.push(atual); atual = []; };
      const seq = laco ? [...L, L[0]] : L;
      for (const p of seq) { const ok = p.w >= 0.1 && (!aceita || aceita(p.x, p.z, C ? 0 : p.w / 2 + passo * 2) || tampa === 'boundary'); if (ok) atual.push(p); else fecha(); }
      fecha();
      const inteiro = laco && runs.length === 1 && runs[0].length === seq.length;
      for (let r of runs) {
        if (tampa === 'boundary' && C && !r.some((q) => dentroTela(q.x, q.z) && C.dentro({ x: q.x, z: q.z }))) continue;
        if (inteiro) r = r.slice(0, -1);
        if (!C && tampa !== 'boundary' && !r.some((q) => Math.abs(q.x) <= hw + q.w / 2 - 0.1 && Math.abs(q.z) <= hh + q.w / 2 - 0.1)) continue;
        linhas.add(chave);
        if (!inteiro) pontas.push(r[0], r[r.length - 1]);
        if (quinas) { pecasTraco(r, tampa === 'round', inteiro, pecas); continue; }
        const pol = contornoTraco(inteiro ? [...r, r[0]] : r, tampa === 'round', inteiro); if (pol) { pol.linha = chave; polis.push(pol); }
      }
    }
    for (const p of polis) { if (areaZ(p.outer) < 0) p.outer.reverse(); if (p.hole) { if (areaZ(p.hole) > 0) p.hole.reverse(); p.holes = [p.hole]; delete p.hole; } }
    if (!CLb) return { polis, linhas: linhas.size };
    // une tudo (peças + traços simples) para não haver sobreposição, arredonda as quinas e recorta na tela
    for (const p of polis) { pecas.push(p.outer); if (p.holes) pecas.push(...p.holes); }
    const rect = tampa === 'boundary' || C ? null : [{ x: -hw, z: -hh }, { x: hw, z: -hh }, { x: hw, z: hh }, { x: -hw, z: hh }];
    let res;
    if (raio > 0 && pecas.length && polis.length < pecas.length) {
      const perto = pertoDe(pontas, esp * 0.75);
      res = uniaoPecas(pecas, CLb, null, 0.03).map((ex) => ({ outer: arredondaAnel(ex.outer, raio, perto), holes: ex.holes.map((h) => arredondaAnel(h, raio, perto)) }));
      if (rect) { const an = []; for (const ex of res) an.push(ex.outer, ...ex.holes); res = uniaoPecas(an, CLb, rect); }
    } else res = uniaoPecas(pecas, CLb, rect);
    return { polis: res, linhas: linhas.size };
  }
  function clipperLib() { return (typeof self !== 'undefined' && self.ClipperLib) || (typeof window !== 'undefined' && window.ClipperLib) || null; }
  function curvaForte(L, laco) {
    const n = L.length, c30 = Math.cos(30 * RAD);
    for (let i = laco ? 0 : 1; i < (laco ? n : n - 1); i++) if (cosZ(L[(i - 1 + n) % n], L[i], L[(i + 1) % n]) < c30) return true;
    return false;
  }
  // peças convexas de um traço: um quadrilátero por segmento, uma cunha em esquadria por quina e discos nas pontas redondas
  function pecasTraco(r0, redondo, laco, out) {
    const r = []; for (const p of r0) if (!r.length || dZ(r[r.length - 1], p) > 1e-6) r.push(p);
    if (laco && r.length > 2 && dZ(r[0], r[r.length - 1]) <= 1e-6) r.pop();
    const n = r.length; if (n < 2) return;
    const add = (poly) => { if (Math.abs(areaZ(poly)) < 1e-9) return; if (areaZ(poly) < 0) poly.reverse(); out.push(poly); };
    const ns = laco ? n : n - 1, seg = [];
    for (let i = 0; i < ns; i++) { const a = r[i], b = r[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); seg.push({ a, b, ux: dx / L, uz: dz / L, nx: -dz / L, nz: dx / L }); }
    for (const g of seg) { const ha = g.a.w / 2, hb = g.b.w / 2; if (ha + hb < 1e-6) continue; add([{ x: g.a.x + g.nx * ha, z: g.a.z + g.nz * ha }, { x: g.b.x + g.nx * hb, z: g.b.z + g.nz * hb }, { x: g.b.x - g.nx * hb, z: g.b.z - g.nz * hb }, { x: g.a.x - g.nx * ha, z: g.a.z - g.nz * ha }]); }
    for (let i = laco ? 0 : 1; i < (laco ? n : n - 1); i++) {
      const A = seg[(i - 1 + ns) % ns], Bs = seg[i], v = r[i], h = v.w / 2; if (h <= 1e-6) continue;
      const cr = A.ux * Bs.uz - A.uz * Bs.ux; if (Math.abs(cr) < 1e-9 && A.ux * Bs.ux + A.uz * Bs.uz > 0) continue;
      const sg = cr > 0 ? -1 : 1, pA = { x: v.x + sg * A.nx * h, z: v.z + sg * A.nz * h }, pB = { x: v.x + sg * Bs.nx * h, z: v.z + sg * Bs.nz * h };
      let bx = sg * (A.nx + Bs.nx), bz = sg * (A.nz + Bs.nz); const bl = Math.hypot(bx, bz);
      if (bl < 1e-9) { add([pA, { x: pA.x + A.ux * h, z: pA.z + A.uz * h }, { x: pB.x + A.ux * h, z: pB.z + A.uz * h }, pB]); continue; }
      bx /= bl; bz /= bl;
      const ch = Math.sqrt(Math.max(0, (1 + A.nx * Bs.nx + A.nz * Bs.nz) / 2)), ml = ch > 1e-9 ? 1 / ch : Infinity;
      if (ml <= (v.corner ? 64 : 4)) add([v, pA, { x: v.x + bx * h * ml, z: v.z + bz * h * ml }, pB]); else add([v, pA, pB]);
    }
    if (redondo && !laco) for (const p of [r[0], r[n - 1]]) { const h = p.w / 2; if (h <= 0.05) continue; const c = []; for (let q = 0; q < 24; q++) { const t = q / 24 * TAU; c.push({ x: p.x + Math.cos(t) * h, z: p.z + Math.sin(t) * h }); } add(c); }
  }
  function uniaoPecas(pecas, CL, rect, limpa = 0) {
    const E = 1000, c = new CL.Clipper(), cv = (p) => p.map((q) => ({ X: Math.round(q.x * E), Y: Math.round(q.z * E) }));
    for (const p of pecas) if (p.length >= 3) c.AddPath(cv(p), CL.PolyType.ptSubject, true);
    if (rect) c.AddPath(cv(rect), CL.PolyType.ptClip, true);
    const tree = new CL.PolyTree(); c.Execute(rect ? CL.ClipType.ctIntersection : CL.ClipType.ctUnion, tree, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
    const conv = (a) => (limpa ? CL.Clipper.CleanPolygon(a, limpa * E) : a).map((q) => ({ x: q.X / E, z: q.Y / E }));
    return CL.JS.PolyTreeToExPolygons(tree).map((ex) => ({ outer: conv(ex.outer), holes: ex.holes.map(conv) })).filter((ex) => ex.outer.length >= 3);
  }
  // teste "perto de alguma ponta de linha" (grade simples)
  function pertoDe(pontos, raio) {
    const cel = Math.max(raio, 1e-3), m = new Map, ch = (i, j) => i + ',' + j;
    for (const p of pontos) { const i = Math.floor(p.x / cel), j = Math.floor(p.z / cel), k = ch(i, j); (m.get(k) ?? m.set(k, []).get(k)).push(p); }
    return (q) => { const i = Math.floor(q.x / cel), j = Math.floor(q.z / cel); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = m.get(ch(i + a, j + b)); if (l) for (const p of l) if (dZ(p, q) <= raio + (p.w ?? 0) / 2) return true; } return false; };
  }
  // arredonda só as quinas vivas (> 20°) de um anel fechado, com arco circular de raio r
  function arredondaAnel(ring, r, pular) {
    const n = ring.length; if (n < 3) return ring; const out = [];
    for (let i = 0; i < n; i++) {
      const p = ring[i], a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n];
      if (cosZ(a, p, b) >= COS20 || pular(p)) { out.push(p); continue; }
      const d1 = dZ(a, p), d2 = dZ(p, b); if (d1 < 1e-6 || d2 < 1e-6) { out.push(p); continue; }
      const ux1 = (a.x - p.x) / d1, uz1 = (a.z - p.z) / d1, ux2 = (b.x - p.x) / d2, uz2 = (b.z - p.z) / d2, A = Math.acos(Math.max(-1, Math.min(1, ux1 * ux2 + uz1 * uz2)));
      const tg = Math.tan(A / 2); if (tg < 1e-6) { out.push(p); continue; }
      const t = Math.min(r / tg, d1 * 0.5, d2 * 0.5), R = t * tg; if (R < 1e-3) { out.push(p); continue; }
      let bx = ux1 + ux2, bz = uz1 + uz2; const bl = Math.hypot(bx, bz); if (bl < 1e-9) { out.push(p); continue; } bx /= bl; bz /= bl;
      const h = R / Math.sin(A / 2), cx = p.x + bx * h, cz = p.z + bz * h, p1x = p.x + ux1 * t, p1z = p.z + uz1 * t, p2x = p.x + ux2 * t, p2z = p.z + uz2 * t;
      const a1 = Math.atan2(p1z - cz, p1x - cx); let da = Math.atan2(p2z - cz, p2x - cx) - a1; while (da > PI) da -= TAU; while (da < -PI) da += TAU;
      const m = Math.max(2, Math.ceil(Math.abs(da) / (PI / 18)));
      for (let q = 0; q <= m; q++) { const ang = a1 + da * q / m; out.push({ x: cx + Math.cos(ang) * R, z: cz + Math.sin(ang) * R }); }
    }
    return out;
  }

  function suaviza(L, r, laco) {
    const cmds = cantos(L.map((p) => ({ x: p.x, y: p.z, ox: p.ox, oz: p.oz })), r, laco), out = []; let X = L[0].x, Z = L[0].z;
    const orig = (x, z) => { let b = L[0], bd = Infinity; for (const p of L) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = p; } } return b; };
    for (const c of cmds) {
      if (c[0] === 'M' || c[0] === 'L') { X = c[1]; Z = c[2]; const o = orig(X, Z); out.push({ x: X, z: Z, ox: o.ox, oz: o.oz }); }
      else if (c[0] === 'Q') { for (let s = 1; s <= 6; s++) { const t = s / 6, u = 1 - t, x = u * u * X + 2 * u * t * c[1] + t * t * c[3], z = u * u * Z + 2 * u * t * c[2] + t * t * c[4], o = orig(x, z); out.push({ x, z, ox: o.ox, oz: o.oz }); } X = c[3]; Z = c[4]; }
    }
    return out.length >= 2 ? out : L;
  }
  function contornoTraco(r, redondo, laco) {
    const n = r.length, esq = [], dir = [];
    for (let i = 0; i < n; i++) {
      const a = r[laco ? (i - 1 + n) % n : Math.max(0, i - 1)], b = r[laco ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const h = r[i].w / 2; esq.push({ x: r[i].x - tz * h, z: r[i].z + tx * h }); dir.push({ x: r[i].x + tz * h, z: r[i].z - tx * h });
    }
    if (laco) return { outer: esq, hole: dir.reverse() };
    const pts = [...esq];
    if (redondo) { const p = r[n - 1], q = r[n - 2], a0 = Math.atan2(esq[n - 1].z - p.z, esq[n - 1].x - p.x), h = p.w / 2; for (let k = 1; k < 8; k++) { const t = a0 - k / 8 * PI; pts.push({ x: p.x + Math.cos(t) * h, z: p.z + Math.sin(t) * h }); } }
    pts.push(...dir.reverse());
    if (redondo) { const p = r[0], a0 = Math.atan2(dir[n - 1].z - p.z, dir[n - 1].x - p.x), h = p.w / 2; for (let k = 1; k < 8; k++) { const t = a0 - k / 8 * PI; pts.push({ x: p.x + Math.cos(t) * h, z: p.z + Math.sin(t) * h }); } }
    return { outer: pts };
  }

  // ------------------------------------------------------------------ "IA sob medida": interpretador de regras
  const regras = (() => {
    const mn = RAD, num = (e) => typeof e == 'number' ? e : NaN, lista = (e) => Array.isArray(e) ? e : [e];
    const rnd = (sem, args) => { let i = (sem | 0) ^ 2654435769; for (const a of args) { const r = Math.round(a * 1e3) | 0; i = Math.imul(i ^ r, 2246822507); i ^= i >>> 13; } i = Math.imul(i ^ (i >>> 16), 739982445); i = Math.imul(i ^ (i >>> 12), 695872825); i ^= i >>> 15; return (i >>> 0) / 4294967296; };
    const F = { sin: ([e]) => Math.sin(num(e) * mn), cos: ([e]) => Math.cos(num(e) * mn), tan: ([e]) => Math.tan(num(e) * mn), asin: ([e]) => Math.asin(num(e)) / mn, acos: ([e]) => Math.acos(num(e)) / mn, atan: ([e]) => Math.atan(num(e)) / mn, atan2: ([e, t]) => Math.atan2(num(e), num(t)) / mn,
      sqrt: ([e]) => Math.sqrt(num(e)), abs: ([e]) => Math.abs(num(e)), floor: ([e]) => Math.floor(num(e)), ceil: ([e]) => Math.ceil(num(e)), round: ([e]) => Math.round(num(e)), sign: ([e]) => Math.sign(num(e)), exp: ([e]) => Math.exp(num(e)), log: ([e]) => Math.log(num(e)), pow: ([e, t]) => Math.pow(num(e), num(t)),
      hypot: (e) => Math.hypot(...e.map(num)), min: (e) => Math.min(...e.flatMap(lista)), max: (e) => Math.max(...e.flatMap(lista)), mod: ([e, t]) => { const i = num(t); return ((num(e) % i) + i) % i; }, clamp: ([e, t, i]) => Math.min(num(i), Math.max(num(t), num(e))), lerp: ([e, t, i]) => num(e) + (num(t) - num(e)) * num(i),
      at: ([e, t]) => { const i = lista(e); return i.length ? i[Math.max(0, Math.min(i.length - 1, Math.floor(num(t))))] : NaN; }, len: ([e]) => lista(e).length, rand: (e, ctx) => rnd(num(ctx.seed), e.map(num)) };
    const RE = /\s*(?:(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*/%^(),?:<>[\]!]))/y;
    const OPS = { '||': [2, (a, b) => +(!!a || !!b)], '&&': [3, (a, b) => +(!!a && !!b)], '==': [4, (a, b) => +(a === b)], '!=': [4, (a, b) => +(a !== b)], '<': [5, (a, b) => +(a < b)], '>': [5, (a, b) => +(a > b)], '<=': [5, (a, b) => +(a <= b)], '>=': [5, (a, b) => +(a >= b)], '+': [6, (a, b) => a + b], '-': [6, (a, b) => a - b], '*': [7, (a, b) => a * b], '/': [7, (a, b) => a / b], '%': [7, (a, b) => a % b], '^': [9, (a, b) => Math.pow(a, b)] };
    function expr(e) {
      if (typeof e === 'number') return () => e; if (typeof e !== 'string') throw new Error('expressão inválida');
      const tk = [], s = e.trim(); let a = 0; while (a < s.length) { RE.lastIndex = a; const r = RE.exec(s); if (!r) throw new Error('não entendi "' + s.slice(a, a + 12) + '"'); tk.push(r[1] ?? r[2] ?? r[3]); a = RE.lastIndex; }
      let i = 0; const ver = () => tk[i], pega = () => tk[i++], espera = (d) => { if (pega() !== d) throw new Error('esperava "' + d + '"'); };
      const args = (fim) => { const p = []; if (ver() !== fim) do p.push(ex(0)); while (ver() === ',' && pega()); espera(fim); return p; };
      const prim = (d) => {
        if (d === undefined) throw new Error('fim inesperado');
        if (/^[\d.]/.test(d)) { const v = Number(d); return () => v; }
        if (d === '-') { const p = ex(8); return (c) => -num(p(c)); } if (d === '+') { const p = ex(8); return (c) => num(p(c)); } if (d === '!') { const p = ex(8); return (c) => +!num(p(c)); }
        if (d === '(') { const p = ex(0); espera(')'); return p; }
        if (d === '[') { const p = args(']'); return (c) => p.map((f) => num(f(c))); }
        if (/^[A-Za-z_]/.test(d)) { if (ver() === '(') { pega(); if (!F[d]) throw new Error('função desconhecida ' + d); const p = args(')'), fn = F[d]; return (c) => fn(p.map((g) => g(c)), c); } return d === 'pi' ? () => PI : (c) => { const v = c[d]; if (v === undefined) throw new Error('"' + d + '" não definido'); return v; }; }
        throw new Error('inesperado "' + d + '"');
      };
      const ex = (bp) => { let p = prim(pega()); for (;;) { const t = ver(); if (t === '?' && 1 > bp) { pega(); const a2 = ex(0); espera(':'); const b2 = ex(0), c0 = p; p = (c) => num(c0(c)) ? a2(c) : b2(c); continue; } const o = t !== undefined ? OPS[t] : undefined; if (!o || o[0] <= bp) break; pega(); const dir = ex(t === '^' ? o[0] - 1 : o[0]), esq = p; p = (c) => o[1](num(esq(c)), num(dir(c))); } return p; };
      const f = ex(0); if (i < tk.length) throw new Error('inesperado "' + tk[i] + '"'); return f;
    }
    const passo = (st) => { if (++st.steps > 1e6) throw new Error('laço longo demais'); };
    function bloco(l) { const fs = l.map(no); return (c, st) => { for (const f of fs) f(c, st); }; }
    function no(e) {
      if ('let' in e) { const l = Object.entries(e.let).map(([k, v]) => [k, expr(v)]); return (c, st) => { passo(st); for (const [k, f] of l) c[k] = f(c); }; }
      if ('for' in e) { const v = e.for, a = expr(e.from ?? 0), b = expr(e.to), p = expr(e.step ?? 1), corpo = bloco(e.do); return (c, st) => { passo(st); const A = num(a(c)), B = num(b(c)), P = num(p(c)); if (!(P > 0)) throw new Error('step deve ser positivo'); for (let g = A; g < B - 1e-9; g += P) { passo(st); c[v] = g; corpo(c, st); } }; }
      if ('if' in e) { const t = expr(e.if), a = bloco(e.then), b = e.else ? bloco(e.else) : null; return (c, st) => { passo(st); num(t(c)) ? a(c, st) : b && b(c, st); }; }
      const h = e.hole, rot = h.rotation !== undefined ? expr(h.rotation) : null, tam = h.size !== undefined ? expr(h.size) : null;
      const add = (st, x, z, r, sz) => { if (!isFinite(x) || !isFinite(z)) return; if (sz !== undefined && sz <= 0) return; if (st.pts.length >= 5e4) throw new Error('limite de furos'); const p = { x, z }; if (r !== undefined && isFinite(r)) { p.rotation = r; p.patternRotation = r; } if (sz !== undefined && sz !== 1) p.sizeMul = Math.min(sz, 20); st.pts.push(p); };
      if (h.r !== undefined) { const R = expr(h.r), A = expr(h.a); return (c, st) => { passo(st); const r = num(R(c)), a = num(A(c)) * mn; add(st, r * Math.cos(a), r * Math.sin(a), rot ? num(rot(c)) : undefined, tam ? num(tam(c)) : undefined); }; }
      const X = expr(h.x), Z = expr(h.z); return (c, st) => { passo(st); add(st, num(X(c)), num(Z(c)), rot ? num(rot(c)) : undefined, tam ? num(tam(c)) : undefined); };
    }
    function roda(regra, valores, s) {
      const k = s.aiRuleScale && isFinite(s.aiRuleScale) && s.aiRuleScale > 0 ? s.aiRuleScale : 1, c = Object.create(null);
      c.width = s.width / k; c.height = s.height / k; c.seed = s.seed;
      for (const p of regra.params || []) { const f = p.unit === 'mm' ? k : 1; let v = typeof valores?.[p.key] === 'number' ? valores[p.key] : p.default * f; if (p.min !== undefined) v = Math.max(p.min * f, v); if (p.max !== undefined) v = Math.min(p.max * f, v); if (p.unit === 'count') v = Math.round(v); c[p.key] = v / f; }
      const st = { pts: [], steps: 0 }; let erro;
      try { bloco(regra.body)(c, st); } catch (e) { erro = e.message; }
      if (k !== 1) for (const p of st.pts) { p.x *= k; p.z *= k; }
      return { points: st.pts, error: erro };
    }
    return { roda };
  })();


  // ------------------------------------------------------------------ Faixas (vindo da Trama): fileiras de paralelogramos
  // cada fileira tem peças em pé; espessura e inclinação mudam num campo linear que cruza a chapa
  const FORMA_CIRC = (f) => Array.from({ length: 28 }, (_, q) => f(q / 28 * TAU));
  const FORMAS_FAIXA = {
    faixa: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    arredondada: FORMA_CIRC((t) => { const c = Math.cos(t), n = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** 0.4, Math.sign(n) * Math.abs(n) ** 0.4]; }),
    elipse: FORMA_CIRC((t) => [Math.cos(t), Math.sin(t)]),
    losango: [[0, -1], [1, 0], [0, 1], [-1, 0]],
    triangulo: [[-1, 1], [1, 1], [0, -1]],
    chevron: [[-1, -0.15], [0, -1], [1, -0.15], [1, 0.55], [0, -0.3], [-1, 0.55]],
  };
  function gerFaixas(s) {
    const cu = Math.max(1, s.faixaLargura ?? 100), cv = Math.max(1, s.faixaPasso ?? 98), W = s.width, H = s.height, R = Math.min(W, H) / 2;
    const peca = FORMAS_FAIXA[s.faixaPeca] ? s.faixaPeca : 'faixa', esp0 = s.faixaEsp ?? 0.5, comp = Math.max(0.02, Math.min(1.6, s.faixaComp ?? 1)), inc0 = s.faixaInc ?? 20, desl = s.faixaDesl ?? 0.25;
    const mEsp = s.faixaVarEsp ?? -0.82, mInc = s.faixaVarInc ?? -34, al = Math.max(0.1, s.faixaCampoAlc ?? 1.1), cPos = s.faixaCampoPos ?? 0;
    const ca = Math.cos((s.faixaCampoAng ?? 35) * RAD), sa = Math.sin((s.faixaCampoAng ?? 35) * RAD), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const F = (x, z) => { let v = cl(0.5 + ((x / R) * ca + (z / R) * sa - cPos) / (2 * al), 0, 1); return v * v * (3 - 2 * v); };
    const ang = (s.angle || 0) * RAD, c = Math.cos(ang), sn = Math.sin(ang), gira = (x, z) => ({ x: x * c - z * sn, z: x * sn + z * c });
    const alc = Math.hypot(W, H) / 2 + Math.max(cu, cv) * 2, hl = comp / 2, polis = [];
    const j0 = Math.floor(-alc / cv) - 1, j1 = Math.ceil(alc / cv) + 1, i0 = Math.floor(-alc / cu) - 2, i1 = Math.ceil(alc / cu) + 2;
    for (let j = j0; j <= j1; j++) {
      const fr = ((j * desl) % 1 + 1) % 1;
      for (let i = i0; i <= i1; i++) {
        const a = (i + 0.5 + fr) * cu, b = (j + 0.5) * cv, P0 = gira(a, b), f = F(P0.x, P0.z);
        const esp = cl(esp0 + mEsp * (f - 0.5), 0, 1); if (esp < 0.006) continue;
        const sh = Math.tan(cl(inc0 + mInc * (f - 0.5), -75, 75) * RAD);
        const ponta = (p) => { const q = gira(a, b + p * cv); return cl(esp0 + mEsp * (F(q.x, q.z) - 0.5), 0.004, 1) / 2; };
        const e0 = mEsp ? ponta(-hl) : esp / 2, e1 = mEsp ? ponta(hl) : esp / 2;
        // u atravessa a peça (−1…1, vezes a espessura), v corre ao longo dela (−1…1, vezes o comprimento)
        const inv = peca === 'triangulo' && ((i + j) % 2 + 2) % 2 === 1 ? -1 : 1;
        const pt = (u, v) => { v *= inv; const e = e0 + (e1 - e0) * (v + 1) / 2; return gira(a + u * e * cu + v * hl * cv * sh, b + v * hl * cv); };
        polis.push({ outer: FORMAS_FAIXA[peca].map(([u, v]) => pt(u, v)), linha: j });
        if (polis.length > 40000) return polis;
      }
    }
    return polis;
  }
  // ------------------------------------------------------------------ pipeline principal
  function rotaciona(pts, ang) { if (ang === 0) return pts; const a = ang * RAD, c = Math.cos(a), sn = Math.sin(a); return pts.map((p) => ({ ...p, x: p.x * c - p.z * sn, z: p.x * sn + p.z * c, rotation: (p.rotation || 0) + ang, patternRotation: (p.patternRotation || 0) + ang })); }
  function escalas(pts, s) {
    const sem = s.sizeNoiseSeed ?? 0, semF = s.morphNoiseSeed ?? s.sizeNoiseSeed ?? 0;
    return pts.map((p) => {
      const f = escalaEm(p.x, p.z, s, sem, p.originX ?? p.x, p.originZ ?? p.z) * (p.sizeMul ?? 1), m = fatorForma(p.x, p.z, s, semF, p.originX ?? p.x, p.originZ ?? p.z);
      let sx = f, sz = f;
      if (s.pointShape === 'custom') { if (s.customLockWidth) sx = s.controlBaseScale; if (s.customLockHeight) sz = s.controlBaseScale; }
      if (p.flipX && s.pointShape === 'custom') sx = -sx;
      return { x: p.x, z: p.z, scale: f, scaleX: sx, scaleY: sz, rotation: p.rotation, patternRotation: p.patternRotation, sizeMul: p.sizeMul, morphFactor: m.factor, morphTargetOverride: m.targetDef, cellNodes: p.cellNodes, cellRadius: p.cellRadius, cellHoles: p.cellHoles, originX: p.originX, originZ: p.originZ };
    });
  }
  // camadas "independentes" da forma personalizada: cada camada mede o gradiente no próprio pivô e encolhe em torno dele
  function pivoCamada(nos, piv = 'c', rot = 0) {
    if (!nos || nos.length === 0) return { x: 0, y: 0 };
    let mx = 0, my = 0; for (const q of nos) { mx += q.x; my += q.y; } mx /= nos.length; my /= nos.length;
    const c = Math.cos(-rot), sn = Math.sin(-rot); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of nos) { const u = q.x - mx, v = q.y - my, a = u * c - v * sn, b = u * sn + v * c; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, X = { tl: x0, l: x0, bl: x0, tr: x1, r: x1, br: x1 }[piv] ?? cx, Y = { tl: y0, t: y0, tr: y0, bl: y1, b: y1, br: y1 }[piv] ?? cy;
    return { x: mx + (X * Math.cos(rot) - Y * Math.sin(rot)), y: my + (X * Math.sin(rot) + Y * Math.cos(rot)) };
  }
  function infoCamadas(s) {
    if (s.pointShape !== 'custom' || !s.customShape) return null;
    const ls = expande(s.customShape).filter((c) => !c.isHidden && c.nodes && c.nodes.length > 0);
    if (!ls.some((c) => (c.gradientBehavior || 'default') === 'independent')) return null;
    const g = {}; for (const c of ls) if (c.groupId) (g[c.groupId] ||= { nos: [], piv: c.gradientPivot || 'c', rot: c.rotation || 0 }).nos.push(...c.nodes);
    const pg = {}; for (const k in g) pg[k] = pivoCamada(g[k].nos, g[k].piv, g[k].rot);
    return ls.map((c) => ({ ind: (c.gradientBehavior || 'default') === 'independent', sub: c.booleanRole === 'subtract', piv: c.groupId ? pg[c.groupId] : pivoCamada(c.nodes, c.gradientPivot || 'c', c.rotation || 0) }));
  }
  function aplicaIndependentes(a, s, info, drop) {
    const ps = s.pointSize, sem = s.sizeNoiseSeed ?? 0, semF = s.morphNoiseSeed ?? s.sizeNoiseSeed ?? 0, out = [];
    const desl = (s.spacingControlElements && s.spacingControlElements.length > 0) || (s.spacingImageEnabled && lumDe(s));
    for (const p of a) {
      const F = (s.pointRotation + (p.rotation || 0)) * RAD, cF = Math.cos(F), sF = Math.sin(F), ox = p.originX ?? p.x, oz = p.originZ ?? p.z;
      const L = info.map((c) => {
        if (!c.ind) return null;
        const H = c.piv.x * ps, X = c.piv.y * ps, u = H * cF - X * sF, v = H * sF + X * cF, wx = p.x + u, wz = p.z + v, lx = ox + u, lz = oz + v;
        const d = desl ? deslocamento(wx, wz, s) : { dx: 0, dy: 0 };
        return { sc: escalaEm(wx, wz, s, sem, lx, lz) * (p.sizeMul ?? 1), dx: d.dx, dy: d.dy, mf: s.morphEnabled ? fatorForma(wx, wz, s, semF, lx, lz).factor : 0, dr: drop ? drop(wx, wz, lx, lz) : false };
      });
      if (drop && !info.some((c, j) => !c.sub && (c.ind ? !L[j].dr : !p.dropped))) continue;
      out.push({ ...p, ind: L });
    }
    return out;
  }
  function gerar(s) {
    let pts = [], aviso;
    if (s.pattern === 'faixas') { const t = gerFaixas(s); return { furos: [], tracos: t, linhas: new Set(t.map((q) => q.linha)).size }; }
    switch (s.pattern) {
      case 'random': pts = gerAleatorio(s); break;
      case 'array': pts = gerMatriz(s); break;
      case 'path': pts = gerCaminho(s); break;
      case 'spiral': pts = gerEspiral(s); break;
      case 'concentric': pts = gerConcentrico(s); break;
      case 'fibonacci': pts = gerFibonacci(s); break;
      case 'cross_lines': pts = gerCruzadas(s); break;
      case 'voronoi': pts = gerVoronoi(s); break;
      case 'flow_lines': pts = gerFluxo(s); break;
      case 'ai_custom': if (s.aiRule && Array.isArray(s.aiRule.body)) { const r = regras.roda(s.aiRule, s.aiRuleValues, s); pts = r.points; aviso = r.error; } break;
      case 'free_canvas': pts = gerTelaLivre(s); break;
      default: pts = gerAleatorio(s);
    }
    const fluxoGuiado = s.pattern === 'flow_lines' && guiaFluxo(s) !== null;
    if (s.pattern !== 'voronoi' && s.pattern !== 'free_canvas' && !fluxoGuiado) pts = rotaciona(pts, s.angle);
    pts = pts.map((p) => ({ ...p, originX: p.x, originZ: p.z }));
    pts = aplicaEspacamento(pts, s);
    if (s.pattern !== 'flow_lines') pts = ruidoEspacamento(pts, s);
    if (s.pattern !== 'voronoi' && s.pattern !== 'flow_lines' && s.pattern !== 'free_canvas') pts = aplicaAngulo(pts, s);
    if (s.pattern === 'voronoi') pts = celulasVoronoi(pts, s);
    if (s.pattern === 'flow_lines') { const t = tracosFluxo(pts, s); return { furos: [], tracos: t.polis, linhas: t.linhas, aviso }; }
    let a = escalas(pts, s);
    const drop = testeDropout(s), info = infoCamadas(s);
    if (drop) a = info ? a.map((p) => (drop(p.x, p.z, p.originX ?? p.x, p.originZ ?? p.z) ? { ...p, dropped: true } : p)) : a.filter((p) => !drop(p.x, p.z, p.originX ?? p.x, p.originZ ?? p.z));
    if (info) a = aplicaIndependentes(a, s, info, drop);
    a = filtraContorno(a, s);
    return { furos: a, tracos: null, aviso };
  }

  const Motor = { _fluxo: (s) => gerFluxo(s), gerar, contorno, expande, pivoCamada, camadas, cantos, achataBezier, comprimento, amostrar, distPolilinha, poligonoControle, raioContorno, escalaContorno,
    definirLuminancia(m) { LUM = m; }, temLuminancia: () => !!LUM };
  raiz.Motor = Motor;

  // modo worker
  if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof postMessage === 'function') {
    try { if (!self.ClipperLib) importScripts('lib/clipper.js'); } catch (e) { /* sem Clipper: linhas guiadas caem no modo simples */ }
    self.onmessage = (e) => {
      const { id, estado, lum } = e.data;
      try { if (lum !== undefined) LUM = lum; const t = performance.now(), r = gerar(estado); postMessage({ id, ...r, ms: performance.now() - t }); }
      catch (err) { postMessage({ id, erro: String(err && err.message || err) }); }
    };
  }
})(typeof self !== 'undefined' ? self : this);
