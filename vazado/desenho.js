/* Vazado · contorno de cada furo (comandos de caminho), desenho no canvas, área e exportações (SVG, DXF, PNG, STL, STEP). */
(function () {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, RAD = PI / 180, K = 0.5522847498;
  const M = () => window.Motor;

  // ------------------------------------------------------------------ nós Bézier das formas básicas
  const no = (x, y) => ({ x, y, hIn: { x, y }, hOut: { x, y } });
  function circ4(r) { const k = r * K; return [{ x: 0, y: -r, hIn: { x: -k, y: -r }, hOut: { x: k, y: -r } }, { x: r, y: 0, hIn: { x: r, y: -k }, hOut: { x: r, y: k } }, { x: 0, y: r, hIn: { x: k, y: r }, hOut: { x: -k, y: r } }, { x: -r, y: 0, hIn: { x: -r, y: k }, hOut: { x: -r, y: -k } }]; }
  function circ8(r) { const out = [], k = 4 / 3 * Math.tan(PI / 16) * r; for (let i = 0; i < 8; i++) { const a = -PI / 2 + i * PI / 4, x = Math.cos(a) * r, y = Math.sin(a) * r, tx = -Math.sin(a), ty = Math.cos(a); out.push({ x, y, hIn: { x: x - tx * k, y: y - ty * k }, hOut: { x: x + tx * k, y: y + ty * k } }); } return out; }
  function retNos(w, h, raio = 0) {
    const r = w / 2, o = h / 2, i = Math.min(raio, Math.min(r, o));
    if (i < 0.01) return [no(-r, -o), no(r, -o), no(r, o), no(-r, o)];
    const a = Math.min(r, o);
    if (i >= a - 0.01) { const m = a * K; if (r >= o) { const f = r - o; return [{ x: 0, y: -o, hIn: { x: -f, y: -o }, hOut: { x: f, y: -o } }, { x: r, y: 0, hIn: { x: r, y: -m }, hOut: { x: r, y: m } }, { x: 0, y: o, hIn: { x: f, y: o }, hOut: { x: -f, y: o } }, { x: -r, y: 0, hIn: { x: -r, y: m }, hOut: { x: -r, y: -m } }]; }
      const f = o - r; return [{ x: 0, y: -o, hIn: { x: -m, y: -o }, hOut: { x: m, y: -o } }, { x: r, y: 0, hIn: { x: r, y: -f }, hOut: { x: r, y: f } }, { x: 0, y: o, hIn: { x: m, y: o }, hOut: { x: -m, y: o } }, { x: -r, y: 0, hIn: { x: -r, y: f }, hOut: { x: -r, y: -f } }]; }
    const l = i * K, d = l * 0.33;
    return [
      { x: r - i, y: -o, hIn: { x: r - i - d, y: -o }, hOut: { x: r - i + l, y: -o } }, { x: r, y: -o + i, hIn: { x: r, y: -o + i - l }, hOut: { x: r, y: -o + i + d } },
      { x: r, y: o - i, hIn: { x: r, y: o - i - d }, hOut: { x: r, y: o - i + l } }, { x: r - i, y: o, hIn: { x: r - i + l, y: o }, hOut: { x: r - i - d, y: o } },
      { x: -r + i, y: o, hIn: { x: -r + i + d, y: o }, hOut: { x: -r + i - l, y: o } }, { x: -r, y: o - i, hIn: { x: -r, y: o - i + l }, hOut: { x: -r, y: o - i - d } },
      { x: -r, y: -o + i, hIn: { x: -r, y: -o + i + d }, hOut: { x: -r, y: -o + i - l } }, { x: -r + i, y: -o, hIn: { x: -r + i - l, y: -o }, hOut: { x: -r + i + d, y: -o } }];
  }
  function poliNos(e, t, n = 0) {
    t < 3 && (t = 3); const r = [], o = TAU / t, i0 = -PI / 2;
    if (n < 0.01) { for (let a = 0; a < t; a++) { const l = i0 + a * o; r.push(no(Math.cos(l) * e, Math.sin(l) * e)); } return r; }
    const a = Math.min(n, e * Math.sin(o / 2) * 0.9), d = a * (4 / 3) * Math.tan(o / 4), u = d * 0.33;
    for (let m = 0; m < t; m++) {
      const f = i0 + m * o, g = Math.cos(f) * e, y = Math.sin(f) * e, k = { x: Math.cos(f - o) - Math.cos(f), y: Math.sin(f - o) - Math.sin(f) }, C = { x: Math.cos(f + o) - Math.cos(f), y: Math.sin(f + o) - Math.sin(f) }, _ = Math.hypot(k.x, k.y), A = Math.hypot(C.x, C.y);
      k.x /= _; k.y /= _; C.x /= A; C.y /= A;
      const E = g + k.x * a, Mm = y + k.y * a, T = g + C.x * a, R = y + C.y * a;
      r.push({ x: E, y: Mm, hIn: { x: E + k.x * u, y: Mm + k.y * u }, hOut: { x: E - k.x * d, y: Mm - k.y * d } });
      r.push({ x: T, y: R, hIn: { x: T - C.x * d, y: R - C.y * d }, hOut: { x: T + C.x * u, y: R + C.y * u } });
    }
    return r;
  }
  function estrelaNos(e, t, n, r = 0) {
    n < 3 && (n = 3); const o = [], i = PI / n, a = -PI / 2, l = n * 2;
    if (r < 0.01) { for (let d = 0; d < l; d++) { const u = a + d * i, m = d % 2 === 0 ? e : t; o.push(no(Math.cos(u) * m, Math.sin(u) * m)); } return o; }
    for (let u = 0; u < l; u++) {
      const m = a + u * i, f = u % 2 === 0 ? e : t, g = Math.cos(m) * f, y = Math.sin(m) * f, k = (u - 1 + l) % 2 === 0 ? e : t, C = (u + 1) % 2 === 0 ? e : t;
      const _ = Math.cos(m - i) * k, A = Math.sin(m - i) * k, E = Math.cos(m + i) * C, Mm = Math.sin(m + i) * C, T = Math.min(Math.hypot(g - _, y - A), Math.hypot(E - g, Mm - y)), R = Math.min(r, T * 0.4);
      const j = { x: _ - g, y: A - y }, B = { x: E - g, y: Mm - y }, H = Math.hypot(j.x, j.y), X = Math.hypot(B.x, B.y);
      if (H < 1e-9 || X < 1e-9) { o.push(no(g, y), no(g, y)); continue; }
      const W = Math.acos(Math.max(-1, Math.min(1, (j.x * B.x + j.y * B.y) / (H * X)))), oe = R * (4 / 3) * Math.tan((PI - W) / 4), G = oe * 0.33;
      j.x /= H; j.y /= H; B.x /= X; B.y /= X;
      const ne = g + j.x * R, Se = y + j.y * R, ee = g + B.x * R, be = y + B.y * R;
      o.push({ x: ne, y: Se, hIn: { x: ne + j.x * G, y: Se + j.y * G }, hOut: { x: ne - j.x * oe, y: Se - j.y * oe } });
      o.push({ x: ee, y: be, hIn: { x: ee - B.x * oe, y: be - B.y * oe }, hOut: { x: ee + B.x * G, y: be + B.y * G } });
    }
    return o;
  }
  const bz = (e, t, n, r, o) => { const i = 1 - o, a = i * i, l = a * i, d = o * o, u = d * o; return { x: l * e.x + 3 * a * o * t.x + 3 * i * d * n.x + u * r.x, y: l * e.y + 3 * a * o * t.y + 3 * i * d * n.y + u * r.y }; };
  const bzD = (e, t, n, r, o) => { const i = 1 - o, a = i * i, l = o * o; return { x: 3 * a * (t.x - e.x) + 6 * i * o * (n.x - t.x) + 3 * l * (r.x - n.x), y: 3 * a * (t.y - e.y) + 6 * i * o * (n.y - t.y) + 3 * l * (r.y - n.y) }; };
  function reamostra(e, t) {
    if (e.length === 0 || e.length === t) return e;
    const n = e.length, r = [];
    for (let o = 0; o < t; o++) {
      const i = o / t * n, a = Math.floor(i) % n, l = i - Math.floor(i), d = e[a], u = e[(a + 1) % n], m = bz(d, d.hOut, u.hIn, u, l), f = bzD(d, d.hOut, u.hIn, u, l), g = Math.hypot(f.x, f.y), y = g > 0.001 ? 1 / t * n * 0.33 : 0, w = g > 0.001 ? f.x / g : 0, x = g > 0.001 ? f.y / g : 0;
      r.push({ x: m.x, y: m.y, hIn: { x: m.x - w * y * g, y: m.y - x * y * g }, hOut: { x: m.x + w * y * g, y: m.y + x * y * g } });
    }
    return r;
  }
  function alisa(e) { return e.map((t) => { const n = t.x - t.hIn.x, r = t.y - t.hIn.y, o = Math.hypot(n, r), i = t.hOut.x - t.x, a = t.hOut.y - t.y, l = Math.hypot(i, a); if (o < 1e-4 || l < 1e-4) return t; let g = n / o + i / l, y = r / o + a / l; const w = Math.hypot(g, y); if (w < 1e-4) return t; g /= w; y /= w; return { x: t.x, y: t.y, hIn: { x: t.x - g * o, y: t.y - y * o }, hOut: { x: t.x + g * l, y: t.y + y * l } }; }); }
  function interpola(a, b, t) {
    if (t <= 0.05) return a; if (t >= 0.95) return b;
    const n = Math.max(a.length, b.length), A = reamostra(a, n), B = reamostra(b, n), L = (p, q) => p + (q - p) * t;
    return alisa(A.map((p, i) => ({ x: L(p.x, B[i].x), y: L(p.y, B[i].y), hIn: { x: L(p.hIn.x, B[i].hIn.x), y: L(p.hIn.y, B[i].hIn.y) }, hOut: { x: L(p.hOut.x, B[i].hOut.x), y: L(p.hOut.y, B[i].hOut.y) } })));
  }
  const giraNos = (e, g) => { const a = g * RAD, c = Math.cos(a), s = Math.sin(a), f = (p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }); return e.map((p) => ({ ...f(p), hIn: f(p.hIn), hOut: f(p.hOut) })); };
  function nosDaForma(s, t, n) {
    const r = t / 2;
    switch (s.pointShape) {
      case 'circle': return n === 8 ? circ8(r) : circ4(r);
      case 'rectangle': { const k = t / s.pointSize, w = s.lockWidth ? s.pointWidth : s.pointWidth * k, h = s.lockHeight ? s.pointHeight : s.pointHeight * k, cr = s.lockRadius ? s.pointCornerRadius : Math.max(0, Math.min(s.pointCornerRadius * k, Math.min(w, h) / 2)); return retNos(w, h, cr); }
      case 'polygon': return poliNos(r, s.polygonSides, Math.max(0, s.polygonCornerRadius * (t / s.pointSize)));
      case 'star': return estrelaNos(r, r * (s.starInnerRatio / 100), s.starPoints, s.lockStarRadius ? s.starRadius : s.starRadius * (t / s.pointSize));
      default: return circ4(r);
    }
  }
  function nosDestino(def, t) {
    const p = def.params || {}, o = t / 2;
    switch (def.shapeType) {
      case 'rectangle': { const a = p.rounding ?? 0, ar = p.aspectRatio ?? 1, fit = (p.fitHeight ?? 0) >= 0.5, w = fit ? o * 2 * ar : o * 2, h = fit ? o * 2 : o * 2 / ar; return retNos(w, h, a * Math.min(w, h) / 2 * 0.81); }
      case 'polygon': { const a = p.sides ?? 6; return poliNos(o, a, (p.rounding ?? 0) * o * Math.sin(PI / a) * 0.63); }
      case 'star': { const a = p.points ?? 5, l = (p.innerRatio ?? 50) / 100, u = o * l, m = PI / a, g = Math.hypot(o - u * Math.cos(m), u * Math.sin(m)) * 0.28; return estrelaNos(o, u, a, (p.rounding ?? 0) * g); }
      default: return circ4(o);
    }
  }

  // ------------------------------------------------------------------ comandos de caminho
  // um contorno = lista de comandos ['M',x,y] ['L',x,y] ['Q',cx,cy,x,y] ['C',c1x,c1y,c2x,c2y,x,y] ['Z']
  function cmdNos(nos, tf) {
    const c = [], p0 = tf(nos[0].x, nos[0].y); c.push(['M', p0.x, p0.y]);
    for (let i = 1; i <= nos.length; i++) { const a = nos[i - 1], b = nos[i % nos.length], h1 = tf(a.hOut.x, a.hOut.y), h2 = tf(b.hIn.x, b.hIn.y), q = tf(b.x, b.y); c.push(['C', h1.x, h1.y, h2.x, h2.y, q.x, q.y]); }
    c.push(['Z']); return c;
  }
  function cmdCantos(pts, r, tf) { return M().cantos(pts, r, true).map((c) => { if (c[0] === 'Z') return c; if (c[0] === 'Q') { const a = tf(c[1], c[2]), b = tf(c[3], c[4]); return ['Q', a.x, a.y, b.x, b.y]; } const a = tf(c[1], c[2]); return [c[0], a.x, a.y]; }); }
  // retângulo arredondado exato (como ctx.roundRect: raio grande demais é reduzido proporcionalmente)
  function cmdRet(w, h, cr, tf) {
    w = Math.max(0, w); h = Math.max(0, h); let r = Math.max(0, cr);
    if (r > 0 && (2 * r > w || 2 * r > h)) r *= Math.min(w / (2 * r), h / (2 * r));
    const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, P = (x, y) => tf(x, y), c = [], k = r * K;
    const M = (x, y) => { const p = P(x, y); c.push(['M', p.x, p.y]); }, Ln = (x, y) => { const p = P(x, y); c.push(['L', p.x, p.y]); };
    const Cc = (ax, ay, bx, by, x, y) => { const a = P(ax, ay), b = P(bx, by), q = P(x, y); c.push(['C', a.x, a.y, b.x, b.y, q.x, q.y]); };
    if (r < 1e-6) { M(x0, y0); Ln(x1, y0); Ln(x1, y1); Ln(x0, y1); c.push(['Z']); return c; }
    M(x0 + r, y0); Ln(x1 - r, y0); Cc(x1 - r + k, y0, x1, y0 + r - k, x1, y0 + r);
    Ln(x1, y1 - r); Cc(x1, y1 - r + k, x1 - r + k, y1, x1 - r, y1);
    Ln(x0 + r, y1); Cc(x0 + r - k, y1, x0, y1 - r + k, x0, y1 - r);
    Ln(x0, y0 + r); Cc(x0, y0 + r - k, x0 + r - k, y0, x0 + r, y0); c.push(['Z']);
    return c;
  }
  const tfPadrao = (x0, z0, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return (x, y) => ({ x: x0 + x * c - y * s, y: z0 + x * s + y * c }); };
  const ladoNos = (nos) => { let a = 0; for (let i = 0; i < nos.length; i++) { const p = nos[i], q = nos[(i + 1) % nos.length]; a += p.x * q.y - q.x * p.y; } return a; };

  let cacheCustom = null;
  function camadasCustom(s) {
    if (cacheCustom && cacheCustom.ref === s.customShape) return cacheCustom.v;
    const v = M().expande(s.customShape).filter((c) => !c.isHidden && c.nodes && c.nodes.length > 0);
    cacheCustom = { ref: s.customShape, v }; return v;
  }
  const fo = (e) => (e > 0.05 ? (e >= 0.95 ? 1 : (e - 0.05) / 0.9) : 0);
  function morfCustomAtivo(s) { return s.pointShape === 'custom' && s.morphEnabled && (((s.morphControls?.length ?? 0) > 0) || (!!s.shapeImageEnabled && !!s.bgImageSrc) || (s.morphNoise ?? 0) > 0); }

  // contornos de um furo em coordenadas do mundo
  function contornos(s, p) {
    const k = p.scale ?? 1;
    if (p.cellNodes && p.cellNodes.length >= 2) {
      if (k <= 0.001) return [];
      const tf = (x, y) => ({ x: p.x + x * k, y: p.z + y * k }), out = [cmdNos(p.cellNodes, tf)];
      for (const h of p.cellHoles ?? []) if (h.length >= 3) out.push(cmdNos(h, tf));
      return out;
    }
    const t = s.pointSize * k;
    if (t <= 0.1 && !(s.pointShape === 'custom' || (s.pointShape === 'rectangle' && (s.lockWidth || s.lockHeight)))) return [];
    let rot = s.pointRotation; if (s.pointShape !== 'custom') rot += p.rotation || 0;
    const d = p.morphFactor ?? 0, alvo = p.morphTargetOverride ?? s.morphTarget;
    if (s.morphEnabled && d > 0 && alvo && s.pointShape !== 'custom') {
      let base = t; if (s.pointShape === 'rectangle') base = s.lockWidth ? s.pointWidth : s.pointWidth * k;
      const dest = nosDestino(alvo, base * (s.morphTargetScale ?? 1)), ini = nosDaForma(s, t, dest.length);
      let nos = interpola(ini, dest, d); const ang = s.morphTargetAngle ?? 0; if (ang !== 0) nos = giraNos(nos, ang * d);
      return [cmdNos(nos, tfPadrao(p.x, p.z, rot * RAD))];
    }
    const tf = tfPadrao(p.x, p.z, rot * RAD);
    switch (s.pointShape) {
      case 'circle': return [{ circulo: true, x: p.x, y: p.z, r: Math.max(0, t / 2) }];
      case 'rectangle': { const w = s.lockWidth ? s.pointWidth : s.pointWidth * k, h = s.lockHeight ? s.pointHeight : s.pointHeight * k, cr = s.lockRadius ? s.pointCornerRadius : Math.max(0, Math.min(s.pointCornerRadius * k, Math.min(w, h) / 2)); return [cmdRet(w, h, cr, tf)]; }
      case 'polygon': { const r = t / 2, n = s.polygonSides, pts = []; for (let i = 0; i < n; i++) { const a = i * TAU / n - PI / 2; pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) }); } return [cmdCantos(pts, Math.max(0, s.polygonCornerRadius * (t / s.pointSize)), tf)]; }
      case 'star': { const r = t / 2, ri = r * (s.starInnerRatio / 100), n = s.starPoints, pts = []; for (let i = 0; i < 2 * n; i++) { const a = -PI / 2 + i * PI / n, m = i % 2 === 0 ? r : ri; pts.push({ x: Math.cos(a) * m, y: Math.sin(a) * m }); } const L = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), rr = Math.min(s.lockStarRadius ? s.starRadius : s.starRadius * (t / s.pointSize), L * 0.45); return [cmdCantos(pts, rr, tf)]; }
      case 'diamond': { const r = t / 2; return [cmdCantos([{ x: 0, y: -r }, { x: r, y: 0 }, { x: 0, y: r }, { x: -r, y: 0 }], 0, tf)]; }
      case 'custom': return contornosCustom(s, p);
      default: return [{ circulo: true, x: p.x, y: p.z, r: t / 2 }];
    }
  }
  function contornosCustom(s, p) {
    const ls = camadasCustom(s); if (ls.length === 0) return [];
    const k = p.scale ?? 1, ps = s.pointSize, sx = p.scaleX ?? k, sy = p.scaleY ?? k, rot = (p.rotation || 0) * RAD, prot = (p.patternRotation || 0) * RAD, pr = s.pointRotation * RAD, cp = Math.cos(pr), sp = Math.sin(pr), morfOn = morfCustomAtivo(s), out = [];
    const mundo = (x, y) => ({ x: p.x + x * cp - y * sp, y: p.z + x * sp + y * cp });
    const morfa = (c, f) => { let nos = c.nodes; if (morfOn && c.morphNodes && c.morphNodes.length === nos.length && f > 0) { nos = nos.map((a, i) => { const b = c.morphNodes[i], L = (u, v) => u + (v - u) * f; return { x: L(a.x, b.x), y: L(a.y, b.y), hIn: { x: L(a.hIn.x, b.hIn.x), y: L(a.hIn.y, b.hIn.y) }, hOut: { x: L(a.hOut.x, b.hOut.x), y: L(a.hOut.y, b.hOut.y) } }; }); if (c.morphRotation) nos = giraNos(nos, c.morphRotation / RAD * f); } return nos; };
    const empurra = (c, nos, tf, sinal) => { const fl = sinal < 0 ? -1 : 1, sentido = Math.sign(ladoNos(nos)) * fl, quer = c.booleanRole === 'subtract' ? -1 : 1; out.push(cmdNos(sentido === quer || sentido === 0 ? nos : [].concat(nos.map((q) => ({ x: q.x, y: q.y, hIn: { ...q.hOut }, hOut: { ...q.hIn } })).reverse()), tf)); };
    ls.forEach((c, j) => {
      const beh = c.gradientBehavior || 'default';
      if (beh === 'independent') {
        // mesma conta da referência: tamanho medido no pivô da camada, giro em torno do pivô, deslocamento de espaçamento no pivô
        const L = p.ind?.[j]; if (!L || L.dr) return;
        let C = L.sc, Y = L.sc; if (c.lockWidth) C = s.controlBaseScale; if (c.lockHeight) Y = s.controlBaseScale; if (sx < 0 && C >= 0) C = -C;
        const R = C * ps, W = Y * ps; if (Math.abs(R) < 1e-9 || Math.abs(W) < 1e-9) return;
        const piv = M().pivoCamada(c.nodes, c.gradientPivot || 'c', c.rotation || 0), Se = c.rotation || 0, ce = Math.cos(Se), se = Math.sin(Se), A = rot - prot, cA = Math.cos(A), sA = Math.sin(A), cg = Math.cos(prot), sg = Math.sin(prot);
        const tf = (u, v) => { const a = u - piv.x, b = v - piv.y, K = (a * ce + b * se) * R, U = (-a * se + b * ce) * W, tt = K * ce - U * se, le = K * se + U * ce; const x1 = tt * cA - le * sA + piv.x * ps, y1 = tt * sA + le * cA + piv.y * ps; return mundo(x1 * cg - y1 * sg + L.dx, x1 * sg + y1 * cg + L.dy); };
        empurra(c, morfa(c, fo(L.mf)), tf, R * W); return;
      }
      if (p.dropped) return;
      const nos = morfa(c, fo(p.morphFactor ?? 0));
      if (beh === 'fixed') {
        // camada fixa: tamanho base, presa à posição original da grade (sem deslocamento nem giro do gradiente)
        const B = (p.originX ?? p.x) - p.x, H = (p.originZ ?? p.z) - p.z, q = cp * B + sp * H, o = -sp * B + cp * H, cg = Math.cos(prot), sg = Math.sin(prot);
        empurra(c, nos, (u, v) => { const a = u * ps, b = v * ps; return mundo(a * cg - b * sg + q, a * sg + b * cg + o); }, 1); return;
      }
      let X = sx, Y = sy; if (s.customLockWidth) X = s.controlBaseScale * Math.sign(sx || 1); if (s.customLockHeight) Y = s.controlBaseScale;
      const cf = Math.cos(rot), sf = Math.sin(rot), V = X * ps, W = Y * ps;
      empurra(c, nos, (u, v) => { const a = u * V, b = v * W; return mundo(a * cf - b * sf, a * sf + b * cf); }, V * W);
    });
    return out;
  }

  // ------------------------------------------------------------------ canvas
  function tracaCmds(ctx, cmds) {
    for (const c of cmds) {
      if (c.circulo) { ctx.moveTo(c.x + c.r, c.y); ctx.arc(c.x, c.y, c.r, 0, TAU); continue; }
      for (const k of c) { const o = k[0]; if (o === 'M') ctx.moveTo(k[1], k[2]); else if (o === 'L') ctx.lineTo(k[1], k[2]); else if (o === 'Q') ctx.quadraticCurveTo(k[1], k[2], k[3], k[4]); else if (o === 'C') ctx.bezierCurveTo(k[1], k[2], k[3], k[4], k[5], k[6]); else if (o === 'Z') ctx.closePath(); }
    }
  }
  function tracaPoli(ctx, pts) { ctx.moveTo(pts[0].x, pts[0].z); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].z); ctx.closePath(); }
  // recorta os furos na borda: método "recorte" do contorno, borda da tela em modo recorte, ou fluxo com pontas no contorno
  function recorta(s) { return s.shape === 'none' ? (s.canvasEdgeMethod === 'clip' && s.pattern !== 'flow_lines') : (s.boundaryMethod === 'clip' || (s.pattern === 'flow_lines' && s.flowLineCapStyle === 'boundary')); }
  function caminhoContorno(ctx, s) {
    const C = M().contorno(s); if (s.shape === 'none') { ctx.rect(-s.width / 2, -s.height / 2, s.width, s.height); return C; }
    if (C.vazio) return C;
    if (s.shape === 'circle') ctx.ellipse(0, 0, C.hw, C.hh, 0, 0, TAU);
    else if (s.shape === 'custom') for (const p of C.polis) tracaPoli(ctx, p.map((q) => ({ x: q.x * C.k, z: q.z * C.k })));
    else { ctx.save(); ctx.rotate(-C.rot * RAD * -1); if (ctx.roundRect) ctx.roundRect(-C.hw, -C.hh, C.hw * 2, C.hh * 2, C.cr); else ctx.rect(-C.hw, -C.hh, C.hw * 2, C.hh * 2); ctx.restore(); }
    return C;
  }
  // unidade do desenho: mm por unidade (pixels a 96 ppp)
  const MMU = { px: 25.4 / 96, mm: 1, cm: 10, in: 25.4 }, mmPor = (s) => MMU[s.unidade] ?? 1;
  const aneisT = (t) => t.holes ? [t.outer, ...t.holes] : t.hole ? [t.outer, t.hole] : [t.outer];
  function desenhaPadrao(ctx, s, res, cor) {
    ctx.fillStyle = cor ?? s.color;
    const clip = recorta(s);
    ctx.save();
    if (clip) { ctx.beginPath(); caminhoContorno(ctx, s); ctx.clip(); }
    if (res.tracos) {
      if (s.flowLineInvert) { ctx.beginPath(); caminhoContorno(ctx, s); for (const t of res.tracos) for (const a of aneisT(t)) tracaPoli(ctx, a); ctx.fill('evenodd'); }
      else { ctx.beginPath(); for (const t of res.tracos) for (const a of aneisT(t)) tracaPoli(ctx, a); ctx.fill('evenodd'); }
    } else {
      const circ = s.pointShape === 'circle' && !(s.morphEnabled && (s.morphControls?.length || s.morphNoise > 0 || (s.shapeImageEnabled && s.bgImageSrc)));
      if (circ) { ctx.beginPath(); for (const p of res.furos) { if (p.cellNodes) continue; const r = s.pointSize * (p.scale ?? 1) / 2; if (r <= 0.05) continue; ctx.moveTo(p.x + r, p.z); ctx.arc(p.x, p.z, r, 0, TAU); } ctx.fill(); }
      for (const p of res.furos) {
        if (circ && !p.cellNodes) continue;
        if (!p.cellNodes && s.pointShape === 'rectangle' && !(s.morphEnabled && (p.morphFactor ?? 0) > 0 && (p.morphTargetOverride ?? s.morphTarget)) && ctx.roundRect) {
          const k = p.scale ?? 1, t = s.pointSize * k; if (t <= 0.1 && !s.lockWidth && !s.lockHeight) continue;
          const w = s.lockWidth ? s.pointWidth : s.pointWidth * k, h = s.lockHeight ? s.pointHeight : s.pointHeight * k, cr = s.lockRadius ? s.pointCornerRadius : Math.max(0, Math.min(s.pointCornerRadius * k, Math.min(w, h) / 2));
          ctx.save(); ctx.translate(p.x, p.z); ctx.rotate((s.pointRotation + (p.rotation || 0)) * RAD); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, Math.max(0, w), Math.max(0, h), cr); ctx.fill(); ctx.restore(); continue;
        }
        const c = contornos(s, p); if (c.length === 0) continue;
        ctx.beginPath(); tracaCmds(ctx, c); ctx.fill(p.cellHoles ? 'evenodd' : 'nonzero');
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ geometria plana (achatar, área)
  // passo = número fixo de segmentos por curva; passo = 0 → adaptativo (fórmula de Wang, tolerância TOL mm)
  const TOL = 0.02;
  const nCub = (x0, y0, a, b, c, d, e, f) => Math.max(1, Math.min(64, Math.ceil(Math.sqrt(0.75 * Math.max(Math.hypot(x0 - 2 * a + c, y0 - 2 * b + d), Math.hypot(a - 2 * c + e, b - 2 * d + f)) / TOL))));
  const nQuad = (x0, y0, a, b, c, d) => Math.max(1, Math.min(64, Math.ceil(Math.sqrt(0.25 * Math.hypot(x0 - 2 * a + c, y0 - 2 * b + d) / TOL))));
  function achata(cmds, passo = 8) {
    const out = [];
    for (const c of cmds) {
      if (c.circulo) { const n = passo ? Math.max(24, Math.min(96, Math.ceil(c.r * 4))) : Math.max(12, Math.min(180, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - TOL / Math.max(c.r, 1e-6)))))), p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push({ x: c.x + c.r * Math.cos(a), z: c.y + c.r * Math.sin(a) }); } out.push(p); continue; }
      let atual = null, x = 0, y = 0, x0 = 0, y0 = 0;
      for (const k of c) {
        const o = k[0];
        if (o === 'M') { if (atual && atual.length > 2) out.push(atual); atual = [{ x: k[1], z: k[2] }]; x = x0 = k[1]; y = y0 = k[2]; }
        else if (o === 'L') { atual.push({ x: k[1], z: k[2] }); x = k[1]; y = k[2]; }
        else if (o === 'Q') { const N = passo || nQuad(x, y, k[1], k[2], k[3], k[4]); for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; atual.push({ x: u * u * x + 2 * u * t * k[1] + t * t * k[3], z: u * u * y + 2 * u * t * k[2] + t * t * k[4] }); } x = k[3]; y = k[4]; }
        else if (o === 'C') { const N = passo || nCub(x, y, k[1], k[2], k[3], k[4], k[5], k[6]); for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; atual.push({ x: u * u * u * x + 3 * u * u * t * k[1] + 3 * u * t * t * k[3] + t * t * t * k[5], z: u * u * u * y + 3 * u * u * t * k[2] + 3 * u * t * t * k[4] + t * t * t * k[6] }); } x = k[5]; y = k[6]; }
        else if (o === 'Z') { if (atual) { const f = atual[atual.length - 1]; if (Math.hypot(f.x - x0, f.z - y0) < 1e-9) atual.pop(); } }
      }
      if (atual && atual.length > 2) out.push(atual);
    }
    return out;
  }
  const areaPoli = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q.x * r.z - r.x * q.z; } return a / 2; };
  function areaFuro(s, p) {
    const c = contornos(s, p); let a = 0;
    for (const k of c) { if (k.circulo) { a += PI * k.r * k.r; continue; } for (const q of achata([k], 6)) a += areaPoli(q); }
    return Math.abs(a);
  }
  function areaContorno(s) {
    const C = M().contorno(s);
    if (s.shape === 'none') return s.width * s.height;
    if (C.vazio) return 0;
    if (s.shape === 'circle') return PI * C.hw * C.hh;
    if (s.shape === 'custom') { let a = 0; for (const p of C.polis) a += Math.abs(areaPoli(p)); return a * C.k * C.k; }
    return 4 * C.hw * C.hh - (4 - PI) * C.cr * C.cr;
  }
  // Proporção de furos como na referência: rasteriza contorno e furos (1024 px no lado maior), une sobreposições e recorta no contorno
  let rc = null;
  function caixaContorno(s) {
    if (s.shape === 'none') return { x0: -s.width / 2, z0: -s.height / 2, x1: s.width / 2, z1: s.height / 2 };
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of poligonosContorno(s)) for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    return { x0, z0, x1, z1 };
  }
  function somaAlfa(c, W, H) { const d = c.getImageData(0, 0, W, H).data; let o = 0; for (let i = 3; i < d.length; i += 4) o += d[i]; return o / 255; }
  function proporcaoRaster(s, res) {
    if (typeof document === 'undefined') return null;
    const B = caixaContorno(s), w = B.x1 - B.x0, h = B.z1 - B.z0; if (!(w > 0) || !(h > 0)) return 0;
    const k = 1024 / Math.max(w, h), W = Math.max(1, Math.ceil(w * k)), H = Math.max(1, Math.ceil(h * k));
    rc ||= document.createElement('canvas'); if (rc.width !== W) rc.width = W; if (rc.height !== H) rc.height = H;
    const c = rc.getContext('2d', { willReadFrequently: true }), T = () => c.setTransform(k, 0, 0, k, -B.x0 * k, -B.z0 * k);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); T(); c.fillStyle = '#fff'; c.beginPath(); caminhoContorno(c, s); c.fill('evenodd');
    const a0 = somaAlfa(c, W, H); if (a0 <= 0) return 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); T(); c.save(); c.beginPath(); caminhoContorno(c, s); c.clip('evenodd');
    desenhaPadrao(c, s, res, '#000'); c.restore();
    return somaAlfa(c, W, H) / a0;
  }
  function metricas(s, res) {
    const n = res.tracos ? (res.linhas ?? new Set(res.tracos.map((q, i) => q.linha ?? 'i' + i)).size) : res.furos.length, r = proporcaoRaster(s, res);
    if (r !== null) return { pontos: n, proporcao: r };
    const A = areaContorno(s); let furos = 0;
    if (res.tracos) { for (const t of res.tracos) furos += Math.abs(areaPoli(t.outer)) - aneisT(t).slice(1).reduce((v, h) => v + Math.abs(areaPoli(h)), 0); if (s.flowLineInvert) furos = Math.max(0, A - furos); }
    else for (const p of res.furos) furos += areaFuro(s, p);
    return { pontos: n, proporcao: A > 0 ? furos / A : 0 };
  }


  // ------------------------------------------------------------------ SVG
  const f3 = (v) => +v.toFixed(3);
  function dSvg(cmds) {
    let d = '';
    for (const c of cmds) {
      if (c.circulo) { const r = f3(c.r); d += `M${f3(c.x + c.r)} ${f3(c.y)}A${r} ${r} 0 1 0 ${f3(c.x - c.r)} ${f3(c.y)}A${r} ${r} 0 1 0 ${f3(c.x + c.r)} ${f3(c.y)}Z`; continue; }
      for (const k of c) d += k[0] + (k.length > 1 ? k.slice(1).map(f3).join(' ') : '');
    }
    return d;
  }
  const dPoli = (p) => 'M' + p.map((q) => f3(q.x) + ' ' + f3(q.z)).join('L') + 'Z';
  function dContorno(s) {
    const C = M().contorno(s), hw = s.shape === 'none' ? s.width / 2 : C.hw, hh = s.shape === 'none' ? s.height / 2 : C.hh;
    if (s.shape === 'none') return `M${-hw} ${-hh}H${hw}V${hh}H${-hw}Z`;
    if (C.vazio) return '';
    if (s.shape === 'circle') return `M${f3(hw)} 0A${f3(hw)} ${f3(hh)} 0 1 0 ${f3(-hw)} 0A${f3(hw)} ${f3(hh)} 0 1 0 ${f3(hw)} 0Z`;
    if (s.shape === 'custom') return C.polis.map((p) => dPoli(p.map((q) => ({ x: q.x * C.k, z: q.z * C.k })))).join('');
    const a = C.rot * RAD, c = Math.cos(a), sn = Math.sin(a);
    return dSvg([cmdRet(hw * 2, hh * 2, C.cr, (x, y) => ({ x: x * c - y * sn, y: x * sn + y * c }))]);
  }
  function svg(s, res, opc = {}) {
    const W = s.width, Hh = s.height, partes = [], sufixo = { px: 'px', mm: 'mm', cm: 'cm', in: 'in' }[s.unidade] ?? 'mm';
    const clip = recorta(s);
    let corpo = '';
    if (res.tracos) {
      const d = res.tracos.map((t) => aneisT(t).map(dPoli).join('')).join('');
      corpo = s.flowLineInvert ? `<path fill-rule="evenodd" d="${dContorno(s)}${d}"/>` : `<path fill-rule="evenodd" d="${d}"/>`;
    } else {
      const ds = []; for (const p of res.furos) { const c = contornos(s, p); if (c.length) ds.push(`<path${p.cellHoles ? ' fill-rule="evenodd"' : ''} d="${dSvg(c)}"/>`); }
      corpo = ds.join('\n');
    }
    partes.push(`<?xml version="1.0" encoding="UTF-8"?>`);
    partes.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${f3(W)}${sufixo}" height="${f3(Hh)}${sufixo}" viewBox="${f3(-W / 2)} ${f3(-Hh / 2)} ${f3(W)} ${f3(Hh)}">`);
    if (clip) partes.push(`<defs><clipPath id="contorno"><path d="${dContorno(s)}"/></clipPath></defs>`);
    if (!opc.fundo && s.fundo && s.pattern === 'faixas') opc = { ...opc, fundo: s.fundo };
    if (opc.fundo) partes.push(`<rect x="${-W / 2}" y="${-Hh / 2}" width="${W}" height="${Hh}" fill="${opc.fundo}"/>`);
    if (opc.contorno !== false) partes.push(`<path id="contorno-peca" d="${dContorno(s)}" fill="none" stroke="#888" stroke-width="0.2"/>`);
    partes.push(`<g id="furos" fill="${s.color}"${clip ? ' clip-path="url(#contorno)"' : ''}>`, corpo, `</g>`, `</svg>`);
    return partes.join('\n');
  }

  // ------------------------------------------------------------------ DXF (R12, mm, eixo Y para cima)
  function dxf(s, res) {
    const L = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', String({ px: 0, mm: 4, cm: 5, in: 1 }[s.unidade] ?? 4), '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    const poli = (p, camada) => { L.push('0', 'POLYLINE', '8', camada, '66', '1', '70', '1'); for (const q of p) L.push('0', 'VERTEX', '8', camada, '10', f3(q.x), '20', f3(-q.z), '30', '0'); L.push('0', 'SEQEND', '8', camada); };
    // contorno da peça
    for (const p of poligonosContorno(s)) poli(p, 'CONTORNO');
    if (res.tracos) { for (const t of res.tracos) for (const a of aneisT(t)) poli(a, 'FUROS'); }
    else for (const p of res.furos) {
      const c = contornos(s, p);
      for (const k of c) { if (k.circulo) { L.push('0', 'CIRCLE', '8', 'FUROS', '10', f3(k.x), '20', f3(-k.y), '30', '0', '40', f3(k.r)); continue; } for (const q of achata([k], 0)) poli(q, 'FUROS'); }
    }
    L.push('0', 'ENDSEC', '0', 'EOF');
    return L.join('\n');
  }
  function poligonosContorno(s) {
    const C = M().contorno(s);
    if (s.shape === 'none') { const w = s.width / 2, h = s.height / 2; return [[{ x: -w, z: -h }, { x: w, z: -h }, { x: w, z: h }, { x: -w, z: h }]]; }
    if (C.vazio) return [];
    if (s.shape === 'circle') { const p = []; for (let i = 0; i < 180; i++) { const a = i / 180 * TAU; p.push({ x: C.hw * Math.cos(a), z: C.hh * Math.sin(a) }); } return [p]; }
    if (s.shape === 'custom') return C.polis.map((p) => p.map((q) => ({ x: q.x * C.k, z: q.z * C.k })));
    const a = C.rot * RAD, c = Math.cos(a), sn = Math.sin(a);
    return achata([cmdRet(C.hw * 2, C.hh * 2, C.cr, (x, y) => ({ x: x * c - y * sn, y: x * sn + y * c }))], 0);
  }

  // ------------------------------------------------------------------ 3D: chapa com furos (STL e STEP)
  const carrega = (url) => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + url)); document.head.appendChild(s); });
  async function bibliotecas3D() {
    if (!window.ClipperLib) await carrega('https://cdn.jsdelivr.net/npm/clipper-lib@6.4.2/clipper.js');
    if (!window.earcut) await carrega('https://cdn.jsdelivr.net/npm/earcut@2.2.4/dist/earcut.min.js');
  }
  // chapa = contorno − furos  → lista de {outer, holes}
  function chapa(s, res, rect) {
    // sempre em mm: converte da unidade da tela
    const CL = window.ClipperLib, E = 1000, f = mmPor(s), conv = (p) => p.map((q) => ({ X: Math.round(q.x * E * f), Y: Math.round(q.z * E * f) }));
    const pecas = poligonosContorno(s).map(conv);
    let furos = [];
    if (res.tracos) for (const t of res.tracos) for (const a of aneisT(t)) furos.push(conv(a));
    else for (const p of res.furos) for (const q of achata(contornos(s, p), 0)) furos.push(conv(q));
    // furos recortados pelo contorno (método "recorte") ficam dentro da peça; o resto já foi filtrado pelo motor
    const c = new CL.Clipper(), sol = new CL.Paths();
    c.AddPaths(pecas, CL.PolyType.ptSubject, true); c.AddPaths(furos, CL.PolyType.ptClip, true);
    const tipo = res.tracos && s.flowLineInvert ? CL.ClipType.ctIntersection : CL.ClipType.ctDifference;
    c.Execute(tipo, sol, CL.PolyFillType.pftNonZero, res.tracos ? CL.PolyFillType.pftEvenOdd : CL.PolyFillType.pftNonZero);
    const c2 = new CL.Clipper(), tree = new CL.PolyTree();
    c2.AddPaths(sol, CL.PolyType.ptSubject, true);
    if (rect) { c2.AddPath(conv([{ x: rect.x0, z: rect.z0 }, { x: rect.x1, z: rect.z0 }, { x: rect.x1, z: rect.z1 }, { x: rect.x0, z: rect.z1 }]), CL.PolyType.ptClip, true); c2.Execute(CL.ClipType.ctIntersection, tree, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero); }
    else c2.Execute(CL.ClipType.ctUnion, tree, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
    return { polis: CL.JS.PolyTreeToExPolygons(tree), E };
  }
  // orientação nas coordenadas finais (x, -y): contorno externo anti-horário, furos horários
  function orienta(polis, E) {
    const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p.X / E) * (-q.Y / E) - (q.X / E) * (-p.Y / E); } return a; };
    for (const ex of polis) { if (area(ex.outer) < 0) ex.outer.reverse(); for (const h of ex.holes) if (area(h) > 0) h.reverse(); }
    return polis;
  }
  function triangula(ex, E) {
    const flat = [], holes = []; const add = (p) => { for (const q of p) flat.push(q.X / E, q.Y / E); };
    add(ex.outer); for (const h of ex.holes) { holes.push(flat.length / 2); add(h); }
    return { flat, tri: window.earcut(flat, holes, 2) };
  }
  async function stl(s, res, espessura, rect) {
    await bibliotecas3D();
    const { polis, E } = chapa(s, res, rect), tris = []; orienta(polis, E);
    const T = (a, b, c) => tris.push([a, b, c]);
    for (const ex of polis) {
      const { flat, tri } = triangula(ex, E), P = (i, z) => [flat[i * 2], -flat[i * 2 + 1], z];
      for (let i = 0; i < tri.length; i += 3) { let a = tri[i], b = tri[i + 1], c = tri[i + 2]; const A = P(a, 0), B = P(b, 0), C = P(c, 0); if ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]) < 0) { const x = b; b = c; c = x; } T(P(a, espessura), P(b, espessura), P(c, espessura)); T(P(a, 0), P(c, 0), P(b, 0)); }
      for (const anel of [ex.outer, ...ex.holes]) for (let i = 0; i < anel.length; i++) { const a = anel[i], b = anel[(i + 1) % anel.length], A0 = [a.X / E, -a.Y / E, 0], B0 = [b.X / E, -b.Y / E, 0], A1 = [A0[0], A0[1], espessura], B1 = [B0[0], B0[1], espessura]; T(A0, B0, B1); T(A0, B1, A1); }
    }
    // STL binário
    const buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf); dv.setUint32(80, tris.length, true); let o = 84;
    for (const [a, b, c] of tris) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      for (const x of [n[0] / l, n[1] / l, n[2] / l, ...a, ...b, ...c]) { dv.setFloat32(o, x, true); o += 4; } o += 2; }
    return new Blob([buf], { type: 'model/stl' });
  }
  // STEP AP214: cada contorno vira uma B-spline de grau 1 (polilinha exata); faces laterais = extrusão linear do contorno
  async function step(s, res, espessura, tipo, rect) {
    await bibliotecas3D();
    const { polis, E } = chapa(s, res, rect); orienta(polis, E);
    const L = []; let id = 0; const ent = (x) => { id++; L.push('#' + id + '=' + x + ';'); return id; };
    const solido = tipo === 'solid', T = solido ? espessura : 0;
    const dirs = new Map(), dir = (x, y, z) => { const k = x + ',' + y + ',' + z; if (!dirs.has(k)) dirs.set(k, ent(`DIRECTION('',(${x},${y},${z}))`)); return dirs.get(k); };
    const pt = (x, y, z) => ent(`CARTESIAN_POINT('',(${f3(x)},${f3(y)},${f3(z)}))`);
    const planos = new Map(), plano = (z, nz) => { const k = z + ':' + nz; if (!planos.has(k)) planos.set(k, ent(`PLANE('',#${ent(`AXIS2_PLACEMENT_3D('',#${pt(0, 0, z)},#${dir(0, 0, nz)},#${dir(1, 0, 0)})`)})`)); return planos.get(k); };
    const vz = solido ? ent(`VECTOR('',#${dir(0, 0, 1)},${f3(espessura)})`) : 0;
    // anel → curva fechada (B-spline grau 1), vértice inicial e aresta fechada
    const anel = (r, z) => {
      const ps = r.map((q) => pt(q.X / E, -q.Y / E, z)); ps.push(ps[0]);
      const n = ps.length, mult = ps.map((_, k) => (k === 0 || k === n - 1 ? 2 : 1)), nos = mult.map((_, k) => k);
      const curva = ent(`B_SPLINE_CURVE_WITH_KNOTS('',1,(${ps.map((x) => '#' + x).join(',')}),.POLYLINE_FORM.,.T.,.F.,(${mult.join(',')}),(${nos.join(',')}),.UNSPECIFIED.)`);
      const v = ent(`VERTEX_POINT('',#${ps[0]})`), e = ent(`EDGE_CURVE('',#${v},#${v},#${curva},.T.)`);
      return { curva, v, e, p0: r[0] };
    };
    const laco = (e, sentido) => ent(`EDGE_LOOP('',(#${ent(`ORIENTED_EDGE('',*,*,#${e},${sentido})`)}))`);
    const faces = [];
    for (const ex of polis) {
      const aneis = [ex.outer, ...ex.holes].filter((r) => r.length >= 3); if (!aneis.length) continue;
      const topo = aneis.map((r) => anel(r, T));
      faces.push(ent(`ADVANCED_FACE('',(${topo.map((a, k) => '#' + ent(`${k === 0 ? 'FACE_OUTER_BOUND' : 'FACE_BOUND'}('',#${laco(a.e, '.T.')},.T.)`)).join(',')}),#${plano(T, 1)},.T.)`));
      if (!solido) continue;
      const base = aneis.map((r) => anel(r, 0));
      faces.push(ent(`ADVANCED_FACE('',(${base.map((a, k) => '#' + ent(`${k === 0 ? 'FACE_OUTER_BOUND' : 'FACE_BOUND'}('',#${laco(a.e, '.F.')},.T.)`)).join(',')}),#${plano(0, -1)},.T.)`));
      base.forEach((b, k) => {
        const tp = topo[k], seam = ent(`EDGE_CURVE('',#${b.v},#${tp.v},#${ent(`LINE('',#${pt(b.p0.X / E, -b.p0.Y / E, 0)},#${vz})`)},.T.)`);
        const sup = ent(`SURFACE_OF_LINEAR_EXTRUSION('',#${b.curva},#${vz})`);
        const oe = [ent(`ORIENTED_EDGE('',*,*,#${b.e},.T.)`), ent(`ORIENTED_EDGE('',*,*,#${seam},.T.)`), ent(`ORIENTED_EDGE('',*,*,#${tp.e},.F.)`), ent(`ORIENTED_EDGE('',*,*,#${seam},.F.)`)];
        faces.push(ent(`ADVANCED_FACE('',(#${ent(`FACE_OUTER_BOUND('',#${ent(`EDGE_LOOP('',(${oe.map((x) => '#' + x).join(',')}))`)},.T.)`)}),#${sup},.T.)`));
      });
    }
    const uLen = ent(`(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))`), uAng = ent(`(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))`), uSol = ent(`(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())`);
    const inc = ent(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-04),#${uLen},'distance_accuracy_value','')`);
    const ctx = ent(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${inc})) GLOBAL_UNIT_ASSIGNED_CONTEXT((#${uLen},#${uAng},#${uSol})) REPRESENTATION_CONTEXT('',''))`);
    const item = solido ? ent(`MANIFOLD_SOLID_BREP('placa',#${ent(`CLOSED_SHELL('',(${faces.map((f) => '#' + f).join(',')}))`)})`)
      : ent(`SHELL_BASED_SURFACE_MODEL('superficie',(#${ent(`OPEN_SHELL('',(${faces.map((f) => '#' + f).join(',')}))`)}))`);
    const orig = ent(`AXIS2_PLACEMENT_3D('',#${pt(0, 0, 0)},#${dir(0, 0, 1)},#${dir(1, 0, 0)})`);
    const rep = ent(`${solido ? 'ADVANCED_BREP_SHAPE_REPRESENTATION' : 'MANIFOLD_SURFACE_SHAPE_REPRESENTATION'}('',(#${orig},#${item}),#${ctx})`);
    const appc = ent(`APPLICATION_CONTEXT('automotive_design')`), prod = ent(`PRODUCT('vazado','vazado','',(#${ent(`PRODUCT_CONTEXT('',#${appc},'mechanical')`)}))`);
    const pd = ent(`PRODUCT_DEFINITION('design','',#${ent(`PRODUCT_DEFINITION_FORMATION('','',#${prod})`)},#${ent(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appc},'design')`)})`);
    ent(`SHAPE_DEFINITION_REPRESENTATION(#${ent(`PRODUCT_DEFINITION_SHAPE('','',#${pd})`)},#${rep})`);
    ent(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${appc})`);
    const cab = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Vazado'),'2;1');\nFILE_NAME('vazado.stp','${new Date().toISOString().slice(0, 19)}',(''),(''),'Vazado','Vazado','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n`;
    return new Blob([cab, L.join('\n'), '\nENDSEC;\nEND-ISO-10303-21;\n'], { type: 'application/step' });
  }

  window.Desenho = { contornos, desenhaPadrao, caminhoContorno, metricas, svg, dxf, stl, step, areaContorno, nosDaForma, nosDestino, tracaCmds, dContorno, cmdNos };
})();
