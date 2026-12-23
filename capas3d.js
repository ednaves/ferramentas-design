/* Capas 3D do hub: cada ferramenta desenhada só pelas arestas, em traço claro sobre o preto,
   na mesma linguagem do símbolo 3D do site. Sem rótulos (pedido do usuário, 2026-12-08).
   As linhas de trás ficam mais fracas (como num desenho técnico); a cor da ferramenta aparece
   num único elemento de cada desenho.
   Gira devagar sozinho e acompanha o mouse em cima do cartão.

   Uso: CAPAS3D.montar(canvas, 'grafo', '#ff8a1f')  → false se a ferramenta não tem capa 3D. */
(function () {
  const TAU = Math.PI * 2;

  /* ---------- peças ---------- */
  const L = (pts, o = {}) => ({ pts, fechado: !!o.fechado, acento: !!o.acento, fraca: !!o.fraca });
  const circulo = (cx, cy, cz, r, plano = 'xy', n = 72, a0 = 0, a1 = TAU) => {
    const pts = [];
    const passos = Math.max(2, Math.round(n * Math.abs(a1 - a0) / TAU));
    for (let i = 0; i <= passos; i++) {
      const a = a0 + (a1 - a0) * i / passos, c = Math.cos(a) * r, s = Math.sin(a) * r;
      pts.push(plano === 'xy' ? [cx + c, cy + s, cz] : plano === 'xz' ? [cx + c, cy, cz + s] : [cx, cy + c, cz + s]);
    }
    return pts;
  };
  function caixa(cx, cy, cz, w, h, d, o) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    return [
      L([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], { ...o, fechado: true }),
      L([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], { ...o, fechado: true }),
      L([[x0, y0, z0], [x0, y0, z1]], o), L([[x1, y0, z0], [x1, y0, z1]], o),
      L([[x1, y1, z0], [x1, y1, z1]], o), L([[x0, y1, z0], [x0, y1, z1]], o),
    ];
  }
  // polígono 2D (x, y) extrudado entre z0 e z1, com arestas verticais em cada vértice
  function extrudar(poly, z0, z1, o = {}) {
    const f = poly.map(([x, y]) => [x, y, z1]), t = poly.map(([x, y]) => [x, y, z0]);
    const r = [L(f, { ...o, fechado: true, acento: o.acentoFrente }), L(t, { fechado: true })];
    poly.forEach(([x, y]) => r.push(L([[x, y, z0], [x, y, z1]])));
    return r;
  }
  // gira pontos de um conjunto de linhas em torno do eixo Y (para inclinar peças)
  const girarY = (linhas, a, ox = 0, oz = 0) => linhas.map((l) => ({ ...l, pts: l.pts.map(([x, y, z]) => {
    const dx = x - ox, dz = z - oz; return [ox + dx * Math.cos(a) + dz * Math.sin(a), y, oz - dx * Math.sin(a) + dz * Math.cos(a)];
  }) }));

  // vetores
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
  const base = (d) => { const u = unit(cruz(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return [u, unit(cruz(d, u))]; };
  const anel = (c, d, r, n = 40) => { const [u, v] = base(d); const p = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push(soma(c, soma(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r)))); } return p; };
  // barra de seção quadrada entre dois pontos
  function prisma(a, b, w, o = {}) {
    const [u, v] = base(unit(sub(b, a))), h = w / 2;
    const cs = [soma(mul(u, h), mul(v, h)), soma(mul(u, h), mul(v, -h)), soma(mul(u, -h), mul(v, -h)), soma(mul(u, -h), mul(v, h))];
    const r = [L(cs.map((c) => soma(a, c)), { ...o, fechado: true }), L(cs.map((c) => soma(b, c)), { ...o, fechado: true })];
    cs.forEach((c) => r.push(L([soma(a, c), soma(b, c)], o)));
    return r;
  }
  // cilindro com centro c, eixo d e altura h
  function cilindro(c, d, r, h, o = {}) {
    d = unit(d); const a = soma(c, mul(d, -h / 2)), b = soma(c, mul(d, h / 2)), [u, v] = base(d);
    const res = [L(anel(a, d, r), o), L(anel(b, d, r), o)];
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = soma(mul(u, x * r), mul(v, y * r)); res.push(L([soma(a, k), soma(b, k)], { ...o, fraca: true })); }
    return res;
  }
  // cone da base (centro a) até a ponta
  function cone(a, ponta, r, o = {}) {
    const d = unit(sub(ponta, a)), [u, v] = base(d), res = [L(anel(a, d, r, 24), o)];
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) res.push(L([soma(a, soma(mul(u, x * r), mul(v, y * r))), ponta], o));
    return res;
  }

  /* ---------- desenhos ---------- */
  const CAPAS = {
    // listras que saltam em relevo onde passa a letra: o "grafo" em op art
    grafo() {
      const linhas = [];
      const dentro = (x, y) => {
        const r = Math.hypot(x, y), a = Math.atan2(y, x);
        const anel = r > 0.36 && r < 0.66 && !(a > -0.02 && a < 0.82);
        const barra = x > 0.02 && x < 0.66 && y > -0.11 && y < 0.07;
        return anel || barra;
      };
      const N = 25;
      for (let k = 0; k < N; k++) {
        const y = -0.72 + k * (1.44 / (N - 1)), pts = [];
        for (let x = -1.1; x <= 1.1001; x += 0.01) pts.push([x, y, dentro(x, y) ? 0.3 : 0]);
        linhas.push(L(pts, { acento: k === 12 }));
      }
      linhas.push(L([[-1.1, -0.8, 0], [1.1, -0.8, 0], [1.1, 0.8, 0], [-1.1, 0.8, 0]], { fechado: true, fraca: true }));
      return { linhas, pitch: 0.22, yaw: -0.72 };
    },

    chanfro() {
      const R = 1, r = 0.56, d = 0.36, c = 0.1, linhas = [];
      const anelPerfil = [[R - c, d / 2], [R, d / 2 - c], [R, -d / 2 + c], [R - c, -d / 2]];
      const inPerfil = [[r + c, d / 2], [r, d / 2 - c], [r, -d / 2 + c], [r + c, -d / 2]];
      for (const [rr, z] of [...anelPerfil, ...inPerfil]) {
        linhas.push(L(circulo(0, 0, z, rr), { acento: rr === R - c && z > 0 }));
      }
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU, cs = Math.cos(a), sn = Math.sin(a);
        linhas.push(L(anelPerfil.map(([rr, z]) => [cs * rr, sn * rr, z]), { fraca: i % 2 === 1 }));
        linhas.push(L(inPerfil.map(([rr, z]) => [cs * rr, sn * rr, z]), { fraca: true }));
      }
      return { linhas, pitch: 0.28, yaw: 0.65, escala: 0.95 };
    },

    // uma pasta entreaberta com as folhas dentro
    brandox() {
      const linhas = [];
      const costas = [[-1, -0.7], [1, -0.7], [1, 0.55], [-0.15, 0.55], [-0.3, 0.72], [-1, 0.72]];
      linhas.push(...extrudar(costas, -0.18, -0.14));
      linhas.push(L([[-0.92, -0.66, -0.1], [0.92, -0.66, -0.1], [0.92, 0.68, -0.1], [-0.92, 0.68, -0.1]], { fechado: true, fraca: true }));
      linhas.push(L([[-0.88, -0.66, -0.04], [0.88, -0.66, -0.04], [0.88, 0.62, -0.04], [-0.88, 0.62, -0.04]], { fechado: true, acento: true }));
      // frente aberta para a frente, presa embaixo
      const ab = 0.32, h = 1.12, z0 = 0.02;
      const P = (x, t) => [x, -0.7 + t * Math.cos(ab), z0 + t * Math.sin(ab)];
      const frente = [P(-1, 0), P(1, 0), P(1, h), P(-1, h)];
      linhas.push(L(frente, { fechado: true }));
      linhas.push(L(frente.map(([x, y, z]) => [x, y, z + 0.04]), { fechado: true }));
      frente.forEach(([x, y, z]) => linhas.push(L([[x, y, z], [x, y, z + 0.04]])));
      linhas.push(L([[-1, -0.7, -0.14], [-1, -0.7, z0]], { fraca: true }), L([[1, -0.7, -0.14], [1, -0.7, z0]], { fraca: true }));
      return { linhas, pitch: 0.2, yaw: 0.62, escala: 0.98 };
    },

    // uma foto impressa: paisagem com sol
    'color-match'() {
      const linhas = [...caixa(0, 0, 0, 2.2, 1.56, 0.03)];
      const z = 0.016, w = 1.02, h = 0.7;
      linhas.push(L([[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]], { fechado: true }));
      linhas.push(L([[-w, -0.18, z], [-0.62, 0.24, z], [-0.38, 0.04, z], [0.02, 0.44, z], [0.42, 0.02, z], [0.68, 0.17, z], [w, -0.1, z]]));
      linhas.push(L([[-w, -0.32, z], [-0.5, -0.06, z], [-0.1, -0.24, z], [0.3, -0.08, z], [w, -0.3, z]], { fraca: true }));
      linhas.push(L(circulo(0.56, 0.42, z, 0.12), { acento: true }));
      for (let i = 0; i < 4; i++) {
        const y = -0.44 - i * 0.07, a = -0.8 + i * 0.12;
        linhas.push(L([[a, y, z], [a + 0.5 - i * 0.06, y, z]], { fraca: true }), L([[a + 0.75, y, z], [a + 1.25 - i * 0.08, y, z]], { fraca: true }));
      }
      return { linhas, pitch: 0.16, yaw: 0.55 };
    },

    // um compasso de desenho traçando o arco
    compasso() {
      const linhas = [];
      const topo = [0, 1.02, 0];
      linhas.push(...cilindro([0, 1.02, 0], [0, 0, 1], 0.14, 0.12));
      linhas.push(...cilindro([0, 1.32, 0], [0, 1, 0], 0.05, 0.32));
      const agulha = [-0.56, -0.86, 0], lapis = [0.64, -0.86, 0];
      linhas.push(...prisma([-0.06, 0.94, 0], [-0.52, -0.56, 0], 0.09));
      linhas.push(L([[-0.52, -0.56, 0], agulha]));
      linhas.push(...prisma([0.06, 0.94, 0], [0.5, -0.3, 0], 0.09));
      linhas.push(...prisma([0.5, -0.3, 0], [0.6, -0.66, 0], 0.075));
      linhas.push(...cone([0.6, -0.66, 0], lapis, 0.04));
      linhas.push(...prisma([-0.3, 0.2, 0], [0.3, 0.2, 0], 0.03).map((l) => ({ ...l, fraca: true })));
      const R = lapis[0] - agulha[0];
      const arco = (a0, a1) => circulo(0, 0, 0, R, 'xz', 96, a0, a1).map(([x, , zz]) => [agulha[0] + x, agulha[1], agulha[2] + zz]);
      linhas.push(L(arco(-0.05, 0.75), { acento: true }), L(arco(-0.6, -0.05), { fraca: true }));
      void topo;
      return { linhas, pitch: 0.34, yaw: 0.45, escala: 0.86 };
    },

    malha() {
      const linhas = [], n = 8;
      for (let i = 0; i <= n; i++) {
        const v = -1 + i * 2 / n;
        linhas.push(L([[v, 0, -1], [v, 0, 1]], { fraca: i % 4 !== 0 }), L([[-1, 0, v], [1, 0, v]], { fraca: i % 4 !== 0 }));
      }
      linhas.push(L(circulo(0, 0, 0, 1, 'xz')), L(circulo(0, 0, 0, 0.5, 'xz')));
      linhas.push(L([[-1, 0, -1], [1, 0, 1]], { acento: true }), L([[1, 0, -1], [-1, 0, 1]], { acento: true }));
      linhas.push(...caixa(0.625, 0.12, -0.625, 0.25, 0.24, 0.25));
      return { linhas, pitch: 0.62, yaw: 0.5 };
    },

    // o quadrado vira o círculo, quadro a quadro, com o rastro dos cantos
    virada() {
      const N = 64, Q = 3, linhas = [], quadros = [];
      const suave = (t) => t * t * (3 - 2 * t);
      for (let k = 0; k < Q; k++) {
        const t = k / (Q - 1), m = suave(t), cx = -0.86 + 1.72 * t, cz = -0.25 + 0.5 * t, pts = [];
        for (let i = 0; i < N; i++) {
          const u = i / N, a = u * TAU - Math.PI / 4;
          const lado = Math.floor(u * 4), v = u * 4 - lado, s = 0.3;
          const cantos = [[s, -s], [s, s], [-s, s], [-s, -s], [s, -s]];
          const [x0, y0] = cantos[lado], [x1, y1] = cantos[lado + 1];
          const qx = x0 + (x1 - x0) * v, qy = y0 + (y1 - y0) * v, ox = Math.cos(a) * 0.34, oy = Math.sin(a) * 0.34;
          pts.push([cx + qx + (ox - qx) * m, qy + (oy - qy) * m, cz]);
        }
        quadros.push(pts);
        const o = { fechado: true, acento: k === Q - 1, fraca: k > 0 && k < Q - 1 };
        linhas.push(L(pts, o));
        linhas.push(L(pts.map(([x, y, z]) => [x, y, z - 0.1]), { fechado: true, fraca: true }));
        for (const i of [0, 16, 32, 48]) linhas.push(L([pts[i], [pts[i][0], pts[i][1], cz - 0.1]], { fraca: true }));
      }
      for (const i of [0, 16, 32, 48]) linhas.push(L(quadros.map((p) => p[i]), { fraca: true }));
      return { linhas, pitch: 0.2, yaw: 0.3, escala: 1.15 };
    },

    trama() {
      const linhas = [], guia = (x) => 0.45 * Math.sin(x * 1.6) - 0.1 * x;
      for (let k = -7; k <= 7; k++) {
        const pts = [];
        for (let x = -1.2; x <= 1.2001; x += 0.04) pts.push([x, 0, guia(x) + k * 0.13]);
        linhas.push(L(pts, { acento: k === 0, fraca: Math.abs(k) > 5 }));
      }
      linhas.push(L([[-1.2, 0, -1.2], [1.2, 0, -1.2], [1.2, 0, 1.2], [-1.2, 0, 1.2]], { fechado: true, fraca: true }));
      return { linhas, pitch: 0.58, yaw: -0.4 };
    },

    // painel perfurado em pé: furos que crescem da esquerda para a direita
    vazado() {
      const linhas = [], W = 2.1, H = 1.45, e = 0.14;
      linhas.push(...caixa(0, 0, 0, W, H, e));
      const cx = 7, cy = 5;
      for (let i = 0; i < cx; i++) for (let j = 0; j < cy; j++) {
        const x = -W / 2 + (i + 0.5) * W / cx, y = -H / 2 + (j + 0.5) * H / cy;
        const r = (0.03 + 0.1 * i / (cx - 1)) * (1 - 0.18 * Math.abs(j - 2) / 2);
        const maior = i === cx - 1 && j === 2;
        linhas.push(L(circulo(x, y, e / 2, r, 'xy', 32), { acento: maior }));
        linhas.push(L(circulo(x, y, -e / 2, r, 'xy', 32), { fraca: true }));
        if (i >= cx - 3) for (const a of [0.8, 3.9]) linhas.push(L([[x + Math.cos(a) * r, y + Math.sin(a) * r, e / 2], [x + Math.cos(a) * r, y + Math.sin(a) * r, -e / 2]], { fraca: true }));
      }
      return { linhas, pitch: 0.2, yaw: 0.68 };
    },

    fontes() {
      const A = [[-0.78, -0.9], [-0.2, 0.9], [0.2, 0.9], [0.78, -0.9], [0.46, -0.9], [0.33, -0.48], [-0.33, -0.48], [-0.46, -0.9]];
      const furo = [[-0.22, -0.2], [0, 0.5], [0.22, -0.2]];
      const linhas = [...extrudar(A, -0.17, 0.17), ...extrudar(furo, -0.17, 0.17)];
      linhas.push(L([[-1.35, -0.9, 0.17], [1.35, -0.9, 0.17]], { acento: true }));
      linhas.push(L([[-1.35, 0.9, 0.17], [1.35, 0.9, 0.17]], { fraca: true }));
      linhas.push(L([[-1.35, 0.25, 0.17], [1.35, 0.25, 0.17]], { fraca: true }));
      return { linhas, pitch: 0.12, yaw: 0.6, escala: 0.95 };
    },
    // quatro ícones em placas: casa, coração, lupa e raio, todos no mesmo traço
    icones() {
      const linhas = [], s = 0.56, z = 0.09, placa = (cx, cy, ac) => { linhas.push(...caixa(cx, cy, 0, 1.02, 1.02, z * 2)); return (pts, o = {}) => linhas.push(L(pts.map(([x, y]) => [cx + x * s, cy + y * s, z]), { acento: ac, ...o })); };
      const casa = placa(-0.6, 0.6); casa([[-0.5, -0.5], [-0.5, 0.1], [0, 0.55], [0.5, 0.1], [0.5, -0.5]], { fechado: true }); casa([[-0.16, -0.5], [-0.16, -0.08], [0.16, -0.08], [0.16, -0.5]]);
      const cor = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; cor.push([0.034 * 16 * Math.sin(a) ** 3, 0.034 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]); } placa(0.6, 0.6, true)(cor);
      const lupa = placa(-0.6, -0.6), c = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * TAU; c.push([-0.1 + 0.36 * Math.cos(a), 0.1 + 0.36 * Math.sin(a)]); } lupa(c); lupa([[0.16, -0.16], [0.52, -0.52]]);
      placa(0.6, -0.6)([[0.1, 0.55], [-0.4, -0.08], [-0.02, -0.08], [-0.1, -0.55], [0.4, 0.08], [0.02, 0.08]], { fechado: true });
      return { linhas, pitch: 0.2, yaw: 0.55, escala: 0.95 };
    },
    // uma lupa com o visto dentro
    verifica() {
      const cx = -0.28, cy = 0.28, k = Math.SQRT1_2, linhas = [];
      for (const z of [-0.12, 0.12]) linhas.push(L(circulo(cx, cy, z, 0.86)), L(circulo(cx, cy, z, 0.7)));
      linhas.push(...prisma([cx + 0.86 * k, cy - 0.86 * k, 0], [1.18, -1.18, 0], 0.24));
      linhas.push(L([[cx - 0.34, cy + 0.02, 0], [cx - 0.08, cy - 0.25, 0], [cx + 0.38, cy + 0.27, 0]], { acento: true }));
      return { linhas, pitch: 0.12, yaw: 0.5, escala: 0.95 };
    },
  };

  /* ---------- desenho ---------- */
  const semMov = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function montar(canvas, id, cor) {
    if (!CAPAS[id]) return false;
    const cena = CAPAS[id]();
    const ctx = canvas.getContext('2d');
    const caixaEl = canvas.parentElement;
    let W = 0, H = 0, dpr = 1, visivel = false, alvoX = 0, alvoY = 0, mx = 0, my = 0, t0 = performance.now(), ultimo = 0;
    const R = 1.6; // raio aproximado da cena, para a sombra por profundidade

    function medir() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    }

    function quadro(agora) {
      const t = (agora - t0) / 1000;
      mx += (alvoX - mx) * 0.06; my += (alvoY - my) * 0.06;
      const yaw = cena.yaw + (semMov ? 0 : Math.sin(t * 0.32) * 0.28) + mx * 0.5;
      const pitch = cena.pitch + (semMov ? 0 : Math.sin(t * 0.21) * 0.05) + my * 0.25;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const esc = Math.min(W, H) * 0.31 * (cena.escala || 1), dist = 5.5, ox = W / 2, oy = H / 2 + H * 0.02;
      const proj = ([x, y, z]) => {
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
        const f = dist / (dist - z2);
        return [ox + x1 * f * esc, oy - y2 * f * esc, z2];
      };

      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // agrupa os trechos em faixas de profundidade: poucas chamadas de stroke por quadro
      const FAIXAS = 7, grupos = { claro: [], acento: [] };
      for (let i = 0; i < FAIXAS; i++) { grupos.claro.push(new Path2D()); grupos.acento.push(new Path2D()); }
      for (const l of cena.linhas) {
        const p = l.pts.map(proj), n = p.length, segs = l.fechado ? n : n - 1;
        for (let i = 0; i < segs; i++) {
          const a = p[i], b = p[(i + 1) % n];
          let prof = ((a[2] + b[2]) / 2 + R) / (2 * R);
          if (l.fraca) prof *= 0.55;
          const k = Math.max(0, Math.min(FAIXAS - 1, Math.floor(prof * FAIXAS)));
          const g = (l.acento ? grupos.acento : grupos.claro)[k];
          g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
        }
      }
      ctx.lineWidth = 1.1 * dpr;
      for (let k = 0; k < FAIXAS; k++) {
        const alfa = 0.14 + 0.76 * (k / (FAIXAS - 1));
        ctx.strokeStyle = `rgba(242,242,242,${alfa.toFixed(3)})`; ctx.stroke(grupos.claro[k]);
      }
      ctx.lineWidth = 1.6 * dpr; ctx.strokeStyle = cor;
      for (let k = 0; k < FAIXAS; k++) { ctx.globalAlpha = 0.45 + 0.55 * (k / (FAIXAS - 1)); ctx.stroke(grupos.acento[k]); }
      ctx.globalAlpha = 1;
    }

    function laco(agora) {
      if (!visivel) { ultimo = 0; return; }
      quadro(agora);
      ultimo = requestAnimationFrame(laco);
    }
    function ligar() { if (!ultimo && visivel && !semMov) ultimo = requestAnimationFrame(laco); }

    medir(); quadro(performance.now());
    new ResizeObserver(() => { medir(); quadro(performance.now()); }).observe(canvas);
    new IntersectionObserver((es) => { visivel = es[0].isIntersecting; ligar(); }).observe(canvas);
    caixaEl.addEventListener('pointermove', (e) => {
      const r = caixaEl.getBoundingClientRect();
      alvoX = ((e.clientX - r.left) / r.width - 0.5) * 2; alvoY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (semMov) quadro(performance.now());
    });
    caixaEl.addEventListener('pointerleave', () => { alvoX = 0; alvoY = 0; });
    document.fonts?.ready.then(() => quadro(performance.now()));
    return true;
  }

  window.CAPAS3D = { montar, ids: Object.keys(CAPAS) };
})();
