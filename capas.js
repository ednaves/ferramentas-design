/* Capas da página inicial: cada uma mostra o que a ferramenta faz, com o símbolo do Edson como exemplo.
 * CAPAS.html(id, cor) devolve o desenho; CAPAS.ligar(cartao, id) liga as que se redesenham com o cursor em cima.
 * Quadro de 420 × 280. Ferramenta sem capa própria recebe o símbolo sobre a cor dela. */
(function () {
  const W = 420, H = 280, PRETO = '#0a0a0a', ESCURO = '#040404';
  const RAIOS = 'M506.59 192.808H175.148V228.922H506.59ZM175.148 192.808L506.515 36.1144V0L175.148 156.694ZM175.148 228.849V264.963L506.515 421.657V385.617Z';
  const ARO = 'M175.159 34.698C78.402 34.698 0 112.934 0 209.412S78.402 384.2 175.159 384.2 350.318 305.964 350.318 209.412 271.842 34.698 175.159 34.698ZM175.159 348.085C98.392 348.085 36.191 286.016 36.191 209.412S98.392 70.739 175.159 70.739 314.127 132.808 314.127 209.412 251.925 348.085 175.159 348.085Z';
  // símbolo com a altura pedida, centrado em (x, y)
  const marca = (x, y, alt, at = '') => { const e = alt / 422; return `<g transform="translate(${x - 253.5 * e} ${y - 211 * e}) scale(${e})"><g ${at}><path d="${ARO}"/><path d="${RAIOS}"/></g></g>`; };
  const svg = (dentro, at = '') => `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" ${at}>${dentro}</svg>`;
  const fundo = (c) => `<rect width="${W}" height="${H}" fill="${c}"/>`;
  const f1 = (n) => n.toFixed(1), suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  // distância até o símbolo (negativa dentro), para saber que módulos entram nele
  function dist(x, y, alt) {
    const e = alt / 422, u = (x - W / 2) / e + 253.5, v = (y - H / 2) / e + 211, dx = u - 175.2, dy = v - 209.4;
    let d = Math.abs(Math.hypot(dx, dy) - 156.8) - 18;
    if (dx > 0 && u < 507) for (const [k, c] of [[0, 210.9], [-.473, 174.7], [.473, 246.9]]) d = Math.min(d, (Math.abs(v - c - k * dx) - 18) * (k ? .9 : 1));
    return d * e;
  }

  // Grafismos: o efeito Módulos da ferramenta, quartos de círculo em grade, cada um num sentido
  function modulos() {
    const L = 12, h = 5.76, sorte = (i, j) => { let n = i * 374761393 + j * 668265263; n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) >>> 30; };
    let s = '';
    for (let j = 0; j < H / L; j++) for (let i = 0; i < W / L; i++) {
      const x = i * L + 6, y = j * L + 8; if (dist(x, y, 240) > 3) continue;
      const o = sorte(i, j), a = o === 0 || o === 3 ? -h : h, b = o < 2 ? -h : h;
      s += `<path class="modulo" style="--i:${i}" d="M${f1(x + a)} ${f1(y + b)}V${f1(y - b)}A${2 * h} ${2 * h} 0 0 ${a * b > 0 ? 0 : 1} ${f1(x - a)} ${f1(y + b)}Z"/>`;
    }
    return s;
  }
  // Padrão: furos que crescem ao longo de uma onda
  function furos(t) {
    let s = '';
    for (let j = 0, y = 7; y < H + 8; j++, y += 14) for (let x = j % 2 ? 7 : 14; x < W + 8; x += 14) {
      const o = .5 + .5 * Math.sin((x * .8 + y * 1.25) / 62 - t * 2 + Math.sin(x / 90) * .9), r = .9 + 5.7 * o * o;
      s += `M${f1(x - r)} ${y}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
    }
    return s;
  }

  const ICONES = [
    'M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6', 'M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 15 12 20.5 12 20.5Z',
    'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5', 'M13 2L4 14h7l-1 8 9-12h-7Z', 'M5 11h14v10H5ZM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
    'M12 21s7-6.3 7-11.5a7 7 0 0 0-14 0C5 14.7 12 21 12 21ZM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z', 'M4 4h16v12h-9l-5 4v-4H4ZM8 8.5h8M8 12h5',
    'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8Z', 'M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 2.5V5M12 2.5V5', 'M4 7h4l1.5-3h5L16 7h4v13H4ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
    'M6 16V10a6 6 0 0 1 12 0v6l2 2H4ZM10 21h4', 'M4 6h16v15H4ZM4 10.5h16M8.5 3v5M15.5 3v5', 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15ZM5 21c1-6 4-9 8-11', 'M3 6h18v13H3ZM3 7l9 7 9-7', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3.5 2'];

  const cena = (i) => { const x = 27 + i * 126; return `<g class="cena c${i}" transform="translate(${x} 44)"><clipPath id="cp-cena${i}"><rect width="114" height="192" rx="9"/></clipPath><g clip-path="url(#cp-cena${i})">
      <rect class="ceu" width="114" height="192"/><circle class="sol" cx="${[78, 57, 34][i]}" cy="${[58, 72, 52][i]}" r="17"/>
      <path class="m1" d="${['M0 118L38 84 72 116 114 92V192H0Z', 'M0 96L44 126 80 90 114 122V192H0Z', 'M0 126L52 88 86 118 114 100V192H0Z'][i]}"/>
      <path class="m2" d="${['M0 152C34 128 66 158 114 134V192H0Z', 'M0 138C40 160 70 132 114 154V192H0Z', 'M0 150C30 134 78 160 114 140V192H0Z'][i]}"/></g></g>`; };


  const FEITAS = {
    grafo: (c) => svg(`${fundo(ESCURO)}<g fill="${c}">${modulos()}</g>`),
    vazado: (c) => svg(`${fundo(ESCURO)}<path class="vivo" fill="${c}" d="${furos(0)}"/>`),
    icones: (c) => svg(fundo(ESCURO) + ICONES.map((d, i) => { const x = 44 + (i % 5) * 72, y = 48 + (i / 5 | 0) * 72, on = i === 7;
      return `<g transform="translate(${x} ${y}) scale(1.7)" style="--i:${i % 5 + (i / 5 | 0)}">${on ? `<rect x="-6" y="-6" width="36" height="36" rx="10" fill="${c}"/>` : ''}<path class="risco" pathLength="1" d="${d}" fill="none" stroke="${on ? PRETO : '#f2f2f2'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>`; }).join('')),
    // render de verdade da ferramenta: símbolo em alumínio, com a câmera passeando de perto
    chanfro: () => `<img src="hub-img/logo-3d.jpg?v=1" alt="" width="840" height="560"><video muted loop playsinline preload="none" src="hub-img/logo-3d.mp4?v=1"></video>`,
    // desenhados quadro a quadro em capas-filmes.js
    compasso: () => '<canvas></canvas>',
    virada: () => '<canvas></canvas>',
    'color-match': () => svg(fundo(ESCURO) + cena(0) + cena(1) + cena(2)),
    // o nome entre os parecidos
    verifica: (c) => { const nomes = ['Valora', 'Velara', 'Velora', 'Veloria', 'Belora'];
      return svg(fundo(ESCURO) + `<g class="nomes">${nomes.map((n, i) => { const f = Math.abs(i - 2), y = 162 + (i - 2) * 64;
        return `<text x="54" y="${y}" font-size="62" font-weight="500" letter-spacing="-2.5" fill="${f ? '#f2f2f2' : '#fff'}" fill-opacity="${[1, .26, .1][f]}">${n}</text>`; }).join('')}</g>
        <g class="selo"><circle cx="334" cy="141" r="25" fill="${c}"/><path d="M323 141.5l7.5 7.5 14.5-15.5" fill="none" stroke="${PRETO}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`); },
    // uma variable e as estáticas dela, da mais fina à mais pesada
    fontes: (c) => svg(`${fundo(ESCURO)}<g fill="${c}" font-size="146" text-anchor="middle">${[100, 300, 500, 700, 1000].map((p, i) => `<text class="peso" style="--p:${p};--q:${[1000, 700, 500, 300, 100][i]}" x="${[67, 133, 204, 278, 353][i]}" y="178">a</text>`).join('')}</g>`),
    // a pasta que vai para o cliente, só em cor chapada: paleta, letra e foto saem de dentro
    brandox: (c) => { const folha = (cl, x, y, g, cor, dentro) => `<g class="folha ${cl}"><g transform="translate(${x} ${y}) rotate(${g})"><rect x="-49" y="-66" width="98" height="150" rx="5" fill="${cor}"/>${dentro}</g></g>`;
      const paleta = [c, '#5d2f96', PRETO, '#ff8a5c'].map((f, i) => `<rect x="${-40 + (i % 2) * 41}" y="${-57 + (i / 2 | 0) * 41}" width="39" height="39" fill="${f}"/>`).join('');
      const letra = `<text y="4" text-anchor="middle" font-size="62" font-weight="500" letter-spacing="-3" fill="${PRETO}">Aa</text>`;
      const foto = `<path d="M-40 -57H40V23H-40Z" fill="#ff8a5c"/><circle cx="14" cy="-31" r="11" fill="#f2f2f2"/><path d="M-40 -4L-14 -28 8 -4 22 -15 40 0V23H-40Z" fill="${c}"/><path d="M-40 10C-18 -2 10 16 40 2V23H-40Z" fill="#5d2f96"/>`;
      return svg(`${fundo(ESCURO)}<path d="M84 86a8 8 0 0 1 8-8h66a8 8 0 0 1 6 2.7L178 96h150a8 8 0 0 1 8 8v120H84Z" fill="#5d2f96"/>
        ${folha('f1', 146, 116, -7, '#f2f2f2', paleta)}${folha('f3', 274, 116, 7, '#f2f2f2', foto)}${folha('f2', 210, 104, 0, '#fff', letra)}
        <path class="frente" d="M76 150a8 8 0 0 1 8-8h252a8 8 0 0 1 8 8.8l-7 82a8 8 0 0 1-8 7.2H91a8 8 0 0 1-8-7.2Z" fill="${c}"/>`); },
  };
  const DESENHO = { vazado: furos }, PARADO = matchMedia('(prefers-reduced-motion: reduce)');

  // os três filmes rodam sozinhos enquanto a capa está na tela; fora dela (ou com movimento reduzido) ficam parados
  const naTela = (el, muda) => new IntersectionObserver((e) => muda(e[e.length - 1].isIntersecting), { threshold: .25 }).observe(el);
  function filmar(tela, id, cor) {
    const x = tela.getContext('2d'), dur = FILMES.dur[id]; let t = PARADO.matches ? FILMES.parado[id] : 0, vez = 0, antes = 0;
    const pintar = () => {
      const d = Math.min(2, devicePixelRatio || 1), l = Math.round(tela.clientWidth * d); if (!l) return;
      if (tela.width !== l) { tela.width = l; tela.height = Math.round(l * H / W); }
      const e = tela.width / W; x.setTransform(e, 0, 0, e, 0, 0); x.globalAlpha = 1; x.fillStyle = ESCURO; x.fillRect(0, 0, W, H); FILMES[id](x, t, cor);
    };
    const passo = (agora) => { t = (t + Math.min(.05, (agora - antes) / 1000)) % dur; antes = agora; pintar(); vez = requestAnimationFrame(passo); };
    naTela(tela, (v) => { cancelAnimationFrame(vez); if (!v) return; if (PARADO.matches) return pintar(); antes = performance.now(); vez = requestAnimationFrame(passo); });
    new ResizeObserver(pintar).observe(tela);
    tela.ir = (s) => { cancelAnimationFrame(vez); t = s; pintar(); };      // para conferir um instante
  }
  function ligar(cartao, id, cor) {
    const filme = cartao.querySelector('video'), tela = cartao.querySelector('canvas');
    if (tela && FILMES[id]) return filmar(tela, id, cor);
    if (filme) return naTela(filme, (v) => { if (v && !PARADO.matches) filme.play().then(() => cartao.classList.add('tocando')).catch(() => {}); else filme.pause(); });
    const f = DESENHO[id], p = cartao.querySelector('.vivo'); if (!f || !p) return;
    let t = 0, v = 0, alvo = 0, antes = 0, vez = 0;
    const passo = (agora) => {
      const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
      v += (alvo - v) * Math.min(1, dt * 5); t += v * dt;      // acelera e freia, sem voltar de repente
      p.setAttribute('d', f(t));
      vez = alvo || v > .02 ? requestAnimationFrame(passo) : 0;
    };
    const ir = (a) => () => { alvo = a; if (a && !vez && !PARADO.matches) { antes = performance.now(); vez = requestAnimationFrame(passo); } };
    cartao.addEventListener('pointerenter', ir(1)); cartao.addEventListener('pointerleave', ir(0));
    cartao.addEventListener('focus', ir(1)); cartao.addEventListener('blur', ir(0));
  }
  window.CAPAS = { SIMBOLO: [ARO, RAIOS], html: (id, cor) => (FEITAS[id] || ((c) => svg(fundo(c) + marca(210, 140, 150, `fill="${PRETO}"`))))(cor), ligar };
})();
