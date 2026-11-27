// Efeitos 2D em WebGL aplicados por cima do grafismo. Todo movimento usa a fase u_t (0..1) e fecha o loop.

const HEAD = `precision highp float;
uniform sampler2D u_tex; uniform vec2 u_res; uniform float u_t, u_a, u_b; uniform vec3 u_c1, u_c2; varying vec2 v_uv;
#define TAU 6.28318530718
vec4 T(vec2 uv){ return texture2D(u_tex, vec2(uv.x, 1.-uv.y)); }
float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }
vec2 loopv(){ return vec2(cos(TAU*u_t), sin(TAU*u_t)); }
vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.); }
float ink(vec2 uv){ vec4 c = T(uv); vec4 b = T(vec2(.0015)); return b.a < .5 ? c.a : c.a*smoothstep(.04,.18,length(c.rgb-b.rgb)); }
vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)), d/(q.x+1e-10), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
vec4 over(vec4 top, vec4 bot){ float a = top.a + bot.a*(1.-top.a); return vec4((top.rgb*top.a + bot.rgb*bot.a*(1.-top.a))/max(a,1e-4), a); }
`;

// a = intensidade, b = escala; c1/c2 = cores
export const FX = {
  glitch: { nome: 'Deslocamento', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ float rows = mix(6.,70.,u_b); float r = floor(uv.y*rows); float st = mod(floor(u_t*12.),12.);
    float h = h21(vec2(r, st)); float on = step(.62, h21(vec2(r*1.7, st+3.)));
    float sh = (h-.5)*.25*u_a*on; vec2 q = uv + vec2(sh, 0.);
    vec4 c = T(q); c.r = T(q + vec2(.01*u_a*on,0.)).r; c.b = T(q - vec2(.01*u_a*on,0.)).b; return c; }` },
  rgb: { nome: 'RGB', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ vec2 o = loopv()*.02*u_a*(.4+u_b); vec4 r=T(uv+o), g=T(uv), b=T(uv-o);
    return vec4(r.r, g.g, b.b, max(max(r.a,g.a),b.a)); }` },
  tv: { nome: 'Linhas de TV', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ vec2 c = uv-.5; vec2 q = uv + c*dot(c,c)*.12*u_a; vec4 col = T(q);
    float lines = .5+.5*sin((q.y*u_res.y*mix(.25,1.,u_b) + u_t*8.)*3.14159); col.rgb *= 1. - u_a*.45*(1.-lines);
    col.rgb *= 1. - u_a*.6*dot(c,c)*2.; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) col = vec4(0,0,0,1); return col; }` },
  vhs: { nome: 'VHS', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ float band = fract(u_t); float d = smoothstep(.06,0.,abs(uv.y-band));
    float w = (vn(vec2(uv.y*30., 0.) + loopv()*2.)-.5)*.012*u_a + d*.03*u_a; vec2 q = uv+vec2(w,0.);
    vec4 c = T(q); c.r = T(q+vec2(.004*u_a*(1.+u_b*3.),0.)).r; c.b = T(q-vec2(.004*u_a*(1.+u_b*3.),0.)).b;
    float n = h21(uv*u_res + floor(u_t*24.)); c.rgb = mix(c.rgb, vec3(n), .12*u_a + d*.3*u_a); return c; }` },
  meiotom: { nome: 'Meio-tom', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ float s = mix(5.,32.,u_b); float a = .785398;
    mat2 R = mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 p = R*(uv*u_res); vec2 cell = (floor(p/s)+.5)*s; vec2 cuv = (transpose2(R)*cell)/u_res;
    vec4 c = T(cuv); float r = sqrt(clamp(c.a*(1.-lum(c.rgb)*.85),0.,1.))*s*.66;
    float m = smoothstep(r+.8, r-.8, length(p-cell)); vec3 ink = mix(c.rgb, u_c1, u_a); return vec4(mix(u_c2, ink, m), 1.); }` },
  dither: { nome: 'Dither 1-bit', grupo: 'Meio-tom e retícula', src: `float b2(vec2 p){ return mod(2.*p.x + 3.*p.y, 4.); }
    float bayer4(vec2 p){ p = mod(p,4.); return (4.*b2(mod(p,2.)) + b2(floor(p/2.)) + .5)/16.; }
    vec4 fx(vec2 uv){ float s = floor(mix(1.,6.,u_b)); vec2 p = floor(uv*u_res/s); vec4 c = T((p+.5)*s/u_res);
    float L = mix(1., lum(c.rgb), c.a); return vec4(L > mix(.5, bayer4(p), u_a) ? u_c2 : u_c1, 1.); }` },
  pixel: { nome: 'Pixelar', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ float s = mix(2.,48.,u_b); vec2 p = (floor(uv*u_res/s)+.5)*s/u_res; return mix(T(uv), T(p), u_a); }` },
  scanascii: { nome: 'Retícula de linhas', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ float s = mix(4.,24.,u_b); vec2 p = uv*u_res; float row = floor(p.y/s);
    vec4 c = T(vec2(uv.x, (row+.5)*s/u_res.y)); float th = (1.-lum(c.rgb))*c.a*s*.5*mix(1.,1.4,u_a); float m = smoothstep(th+.7, th-.7, abs(mod(p.y,s)-s*.5));
    return vec4(mix(u_c2, mix(c.rgb,u_c1,u_a), m), 1.); }` },
  ondas: { nome: 'Ondas', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float f = mix(2.,30.,u_b); vec2 q = uv + vec2(sin(uv.y*f + TAU*u_t), cos(uv.x*f + TAU*u_t))*.03*u_a; return T(q); }` },
  torcao: { nome: 'Torção', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ vec2 c = (uv-.5)*vec2(u_res.x/u_res.y,1.); float r = length(c); float R = mix(.2,.9,u_b);
    float a = u_a*5.*pow(max(0.,1.-r/R),2.)*sin(TAU*u_t); c = mat2(cos(a),-sin(a),sin(a),cos(a))*c; return T(c/vec2(u_res.x/u_res.y,1.)+.5); }` },
  liquido: { nome: 'Líquido', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float f = mix(1.5,10.,u_b); vec2 l = loopv()*.9;
    vec2 d = vec2(fbm(uv*f + l), fbm(uv*f + l + 7.3)) - .5; return T(uv + d*.12*u_a); }` },
  caleido: { nome: 'Caleidoscópio', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float n = floor(mix(3.,14.,u_b)); vec2 c = (uv-.5)*vec2(u_res.x/u_res.y,1.);
    float a = atan(c.y,c.x) + TAU*u_t/n; float r = length(c); float seg = TAU/n; a = abs(mod(a,seg)-seg*.5);
    vec2 q = vec2(cos(a),sin(a))*r/vec2(u_res.x/u_res.y,1.) + .5; return mix(T(uv), T(q), u_a); }` },
  canelado: { nome: 'Vidro canelado', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ float n = mix(8.,90.,u_b); float f = fract(uv.x*n + u_t); float off = (f-.5)*.09*u_a;
    vec4 c = T(uv + vec2(off, 0.)); float hl = pow(1.-abs(f-.35)*2.,8.)*.25*u_a; c.rgb += hl; c.rgb *= 1.-.12*u_a*smoothstep(.7,1.,f); return c; }` },
  prisma: { nome: 'Prisma', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ vec2 c = uv-.5; float k = .04*u_a*(.5+u_b); vec2 rot = loopv()*.004*u_a;
    vec4 r = T(.5+c*(1.-k)+rot), g = T(uv), b = T(.5+c*(1.+k)-rot); return vec4(r.r,g.g,b.b,max(max(r.a,g.a),b.a)); }` },
  lupa: { nome: 'Lupa', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ vec2 asp = vec2(u_res.x/u_res.y,1.); vec2 cen = .5 + loopv()*.22; float R = mix(.1,.4,u_b);
    vec2 d = (uv-cen)*asp; float r = length(d); if(r>R) return T(uv); float k = 1. + u_a*2.; float bar = 1. - .3*u_a*pow(r/R,2.);
    vec4 c = T(cen + d/asp/k*bar); float rim = smoothstep(R-.006, R, r); c.rgb = mix(c.rgb, vec3(1.), rim*.6); c.rgb += .08*u_a*(1.-r/R); return c; }` },
  neon: { nome: 'Brilho neon', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); float R=mix(10.,110.,u_b); float g=0., w=0.; vec3 col=vec3(0.);
    for(int i=0;i<64;i++){ float f=float(i)+.5; float r=sqrt(f/64.); float a=f*2.39996; vec2 q=uv+vec2(cos(a),sin(a))*r*R/u_res; float k=ink(q); float wt=exp(-r*r*3.); g+=k*wt; w+=wt; col+=T(q).rgb*k*wt; }
    vec3 gc=mix(col/max(g,1e-3), u_c1, .7); g/=w; float pulse=.88+.12*sin(TAU*u_t); float here=ink(uv);
    vec4 bg=T(vec2(.0015)); float dark=1.-lum(bg.rgb)*bg.a; float halo=clamp(g*3.2*u_a*pulse,0.,1.)*(1.-here);
    vec3 c=mix(mix(base.rgb, gc, halo*.85), base.rgb+gc*halo*1.5, dark);
    c=mix(c, mix(base.rgb, vec3(1.), .45), here*.35*u_a);
    return vec4(c, max(base.a, halo)); }` },
  sombra: { nome: 'Sombra longa', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base = T(uv); float ang = mix(0.,TAU,u_b); vec2 d = vec2(cos(ang), sin(ang))/u_res;
    float sh = 0.; float L = mix(10.,400.,u_a); for(int i=1;i<=64;i++){ float k = float(i)/64.*L; if(ink(uv - d*k) > .5){ sh = 1.-float(i)/64.*.6; break; } }
    float here = ink(uv); vec3 col = mix(base.rgb, u_c1, sh*(1.-here)); return vec4(col, max(base.a, sh)); }` },
  contorno: { nome: 'Contorno', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ float w = mix(1.,8.,u_b); vec2 px = w/u_res; float a = ink(uv); float m = 0.;
    for(int i=0;i<16;i++){ float t = float(i)/16.*TAU; m = max(m, ink(uv+vec2(cos(t),sin(t))*px)); } float edge = clamp(m - a, 0., 1.);
    vec4 base = T(uv); vec4 bg = T(vec2(.0015)); vec3 col = mix(base.rgb, bg.a<.5 ? base.rgb : bg.rgb, a*u_a); col = mix(col, u_c1, edge);
    return vec4(col, max(base.a*(1.-a*u_a*(bg.a<.5?1.:0.)), edge)); }` },
  termica: { nome: 'Térmica', grupo: 'Cor e textura', src: `vec3 heat(float x){ x = fract(x); return clamp(vec3(1.5*x+.0, 2.*x-.6, sin(x*TAU*.75)*.8+.2*x*x),0.,1.); }
    vec4 fx(vec2 uv){ vec4 c = T(uv); float L = lum(c.rgb)*c.a + (1.-c.a)*.05; float v = L*mix(.6,1.4,u_b) + u_t; vec3 h = heat(v);
    return vec4(mix(c.rgb, h, u_a), 1.); }` },
  holo: { nome: 'Holográfico', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); float L = lum(c.rgb); float h = fract(uv.x*.7 + uv.y*.5 + L*.6*u_b + u_t);
    vec3 rb = mix(hue(h), vec3(1.), .35); float sp = pow(vn(uv*u_res*.08 + loopv()*3.), 18.)*2.;
    return vec4(mix(c.rgb, rb*(.75+.5*L) + sp, u_a*c.a), c.a); }` },
  grao: { nome: 'Grão', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); float n = h21(floor(uv*u_res/mix(1.,3.,u_b)) + mod(floor(u_t*24.),24.)*7.13) - .5;
    c.rgb += n*.35*u_a; return c; }` },
  papel: { nome: 'Papel', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); vec2 p = uv*u_res/mix(200.,40.,u_b); float f = fbm(p*3.)*.6 + fbm(p*vec2(30.,1.5))*.4;
    vec3 paper = mix(vec3(.96,.94,.89), vec3(.86,.83,.76), f); vec3 inked = mix(paper, c.rgb*paper*1.08, c.a);
    return vec4(mix(c.rgb, inked, u_a), mix(c.a, 1., u_a)); }` },
  riso: { nome: 'Risografia', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec2 o = vec2(.004,.003)*u_a; vec4 a = T(uv+o), b = T(uv-o);
    float la = (1.-lum(a.rgb))*a.a, lb = (1.-lum(b.rgb))*b.a; float g = h21(floor(uv*u_res/1.5)+floor(u_t*12.))*.35;
    float m1 = step(.35+g*.6, la*mix(.6,1.4,u_b)+.1), m2 = step(.65+g*.4, lb*mix(.6,1.4,u_b)); vec3 paper = vec3(.97,.95,.9);
    vec3 col = paper; col = mix(col, col*u_c1, m1); col = mix(col, col*u_c2, m2); return vec4(col, 1.); }` },
  duotone: { nome: 'Duotone', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); float L = lum(c.rgb); L = pow(L, mix(.5,2.,u_b)); vec3 d = mix(u_c1, u_c2, L); return vec4(mix(c.rgb, d, u_a), c.a); }` },
  posterizar: { nome: 'Posterizar', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); float n = floor(mix(2.,8.,u_b)); vec3 p = floor(c.rgb*n+.5)/n; return vec4(mix(c.rgb,p,u_a), c.a); }` },
  vinheta: { nome: 'Vinheta', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 c = T(uv); vec2 d = uv-.5; float v = smoothstep(mix(.9,.3,u_b), .1, length(d)); c.rgb *= mix(1., v, u_a); return c; }` },
};


// ---- efeitos adicionais (28) ----
Object.assign(FX, {
  pixelsort: { nome: 'Pixel sort', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); if(ink(uv)>.5) return c; float row=floor(uv.y*u_res.y/mix(1.,6.,u_b)); float st=mod(floor(u_t*8.),8.);
    float Lr=u_a*320.*pow(h21(vec2(row,st)),2.5);
    for(int i=1;i<=48;i++){ float d=float(i)/48.*Lr; vec2 q=uv-vec2(d/u_res.x,0.); if(ink(q)>.5){ vec4 s=T(q); return vec4(s.rgb, max(c.a,s.a)); } }
    return c; }` },
  rasgo: { nome: 'Rasgo', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ float st=mod(floor(u_t*10.),10.); float n=floor(mix(3.,16.,u_b)); float band=floor(uv.y*n+h21(vec2(st,1.))*n);
    float on=step(.55,h21(vec2(band,st))); float sh=(h21(vec2(band*3.1,st))-.5)*.3*u_a*on; vec4 c=T(vec2(fract(uv.x+sh),uv.y));
    c.rgb=mix(c.rgb, c.gbr, on*.35*u_a); return c; }` },
  crt: { nome: 'Monitor CRT', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ vec2 c=uv-.5; vec2 q=uv+c*dot(c,c)*.2*u_a; vec4 col=T(q); vec2 p=uv*u_res; float s=mix(2.,7.,u_b);
    float tr=mod(floor(p.x/(s/3.)),3.); vec3 m=vec3(step(abs(tr),.5),step(abs(tr-1.),.5),step(abs(tr-2.),.5));
    col.rgb*=mix(vec3(1.), m*1.7+.2, u_a*.8); col.rgb*=mix(1.,.72+.28*sin(p.y/s*TAU),u_a); col.rgb*=1.+.12*u_a*smoothstep(.1,0.,abs(fract(uv.y-u_t)-.5)-.35);
    col.rgb*=1.-u_a*1.2*dot(c,c); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) col=vec4(0,0,0,1); return vec4(col.rgb,1.); }` },
  interferencia: { nome: 'Interferência', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ float y=uv.y; float b=sin(y*mix(10.,90.,u_b)+TAU*u_t*2.)*sin(y*7.-TAU*u_t); vec2 q=uv+vec2(b*.014*u_a,0.);
    vec4 c=T(q); c.r=T(q+vec2(.004*u_a,0.)).r; float line=step(.985,fract(y*40.+u_t*3.)); c.rgb+=line*.35*u_a; c.rgb+=(h21(uv*u_res+floor(u_t*24.))-.5)*.12*u_a; return c; }` },
  blocos: { nome: 'Blocos digitais', grupo: 'Glitch e VHS', src: `vec4 fx(vec2 uv){ float s=mix(8.,64.,u_b); vec2 cell=floor(uv*u_res/s); float st=mod(floor(u_t*8.),8.); float h=h21(cell+st*13.1);
    vec2 off=(vec2(h21(cell*1.7+st),h21(cell*2.3-st))-.5)*s*3./u_res*step(1.-u_a*.6,h);
    vec4 c=T(uv+off); float q=step(1.-u_a*.25,h21(cell*5.+st)); c.rgb=mix(c.rgb, floor(c.rgb*4.)/4., q); return c; }` },
  cmyk: { nome: 'Meio-tom CMYK', grupo: 'Meio-tom e retícula', src: `vec4 cmykAt(vec2 uv){ vec4 c=T(uv); vec3 rgb=mix(vec3(1.),c.rgb,c.a); float k=1.-max(max(rgb.r,rgb.g),rgb.b); return vec4((1.-rgb-k)/max(1.-k,1e-3),k); }
    float scr(vec2 p, float ang, float s, vec4 sel){ mat2 R=mat2(cos(ang),-sin(ang),sin(ang),cos(ang)); vec2 q=R*p; vec2 cell=(floor(q/s)+.5)*s;
      float v=dot(cmykAt((transpose2(R)*cell)/u_res),sel); float r=sqrt(clamp(v,0.,1.))*s*.72; return smoothstep(r+.8,r-.8,length(q-cell)); }
    vec4 fx(vec2 uv){ vec2 p=uv*u_res; float s=mix(4.,24.,u_b); vec4 c=T(uv); vec3 rgb=mix(vec3(1.),c.rgb,c.a);
    float C=scr(p,.26,s,vec4(1,0,0,0)), M=scr(p,1.31,s,vec4(0,1,0,0)), Y=scr(p,0.,s,vec4(0,0,1,0)), K=scr(p,.785,s,vec4(0,0,0,1));
    vec3 o=vec3(.98,.97,.94); o*=mix(vec3(1.),vec3(0.,.68,.94),C); o*=mix(vec3(1.),vec3(.93,0.,.55),M); o*=mix(vec3(1.),vec3(1.,.93,0.),Y); o*=mix(vec3(1.),vec3(.12),K);
    return vec4(mix(rgb,o,u_a),1.); }` },
  hachura: { nome: 'Hachura cruzada', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); float L=mix(1.,lum(c.rgb),c.a); vec2 p=uv*u_res; float s=mix(4.,18.,u_b); float w=1.1;
    float wob=sin(p.y*.05+TAU*u_t)*.0;
    float l1=smoothstep(w,0.,abs(mod(p.x+p.y+wob,s)-s*.5))*step(L,.82); float l2=smoothstep(w,0.,abs(mod(p.x-p.y,s)-s*.5))*step(L,.58);
    float l3=smoothstep(w,0.,abs(mod(p.y,s*.5)-s*.25))*step(L,.32); float m=max(max(l1,l2),l3);
    return vec4(mix(c.rgb, mix(u_c2,u_c1,m), u_a),1.); }` },
  asciifx: { nome: 'ASCII', grupo: 'Meio-tom e retícula', src: `float glyph(float n, vec2 p){ if(p.x<0.||p.y<0.||p.x>=1.||p.y>=1.) return 0.; p=floor(p*4.); return mod(floor(n/exp2(p.x+p.y*4.)),2.); }
    vec4 fx(vec2 uv){ float s=floor(mix(6.,26.,u_b)); vec2 p=uv*u_res; vec2 cell=floor(p/s); vec4 c=T((cell+.5)*s/u_res); float v=1.-mix(1.,lum(c.rgb),c.a);
    float st=mod(floor(u_t*6.),6.); v+= (h21(cell+st)-.5)*.06;
    float n = v<.08?0.:v<.22?512.:v<.38?514.:v<.55?626.:v<.75?62965.:28662.;
    vec2 g=((p-cell*s)/s-.12)/.76; float on=glyph(n,g); vec3 inkc=mix(c.rgb,u_c1,.5);
    return vec4(mix(c.rgb, mix(u_c2,inkc,on), u_a),1.); }` },
  mosaico: { nome: 'Mosaico hexagonal', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ float s=mix(6.,52.,u_b); vec2 p=uv*u_res/s; vec2 r=vec2(1.,1.732); vec2 h=r*.5;
    vec2 a=mod(p,r)-h; vec2 b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 cen=(p-g)*s/u_res; vec4 c=T(cen);
    c.rgb*=1.-.08*u_a*smoothstep(.38,.5,length(g)); return mix(T(uv), c, u_a); }` },
  pontilhado: { nome: 'Pontilhado', grupo: 'Meio-tom e retícula', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); float L=mix(1.,lum(c.rgb),c.a); float s=floor(mix(1.,4.,u_b)); vec2 p=floor(uv*u_res/s);
    float st=mod(floor(u_t*12.),12.); float on=step(h21(p+st*17.31), pow(1.-L,1.3)); return vec4(mix(c.rgb, mix(u_c2, mix(c.rgb,u_c1,.6), on), u_a),1.); }` },
  espelho: { nome: 'Espelho', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float ax=.5+.08*sin(TAU*u_t); vec2 q=uv; q.x=q.x>ax?2.*ax-q.x:q.x; if(u_b>.5) q.y=q.y>.5?1.-q.y:q.y; return mix(T(uv),T(q),u_a); }` },
  bolha: { nome: 'Bolha', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ vec2 asp=vec2(u_res.x/u_res.y,1.); vec2 d=(uv-.5)*asp; float r=length(d); float R=mix(.2,.8,u_b);
    float k=u_a*(.65+.35*sin(TAU*u_t)); float f=clamp(r/R,0.,1.); d*=1.-k*.6*(1.-f)*(1.-f); vec4 c=T(d/asp+.5); return c; }` },
  polar: { nome: 'Coordenadas polares', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ vec2 asp=vec2(u_res.x/u_res.y,1.); vec2 d=(uv-.5)*asp; float a=atan(d.y,d.x)/TAU+.5; float r=length(d)*2.;
    vec2 q=vec2(fract(a*floor(mix(1.,5.,u_b))), fract(r-u_t)); return mix(T(uv),T(q),u_a); }` },
  ladrilho: { nome: 'Ladrilho', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float n=floor(mix(2.,8.,u_b)); vec2 q=fract(uv*n+vec2(u_t,0.)); return mix(T(uv),T(q),u_a); }` },
  fatias: { nome: 'Fatias', grupo: 'Distorção', src: `vec4 fx(vec2 uv){ float n=floor(mix(4.,48.,u_b)); float i=floor(uv.x*n); float off=sin(TAU*u_t+i*.7)*.06*u_a; return T(vec2(uv.x,uv.y+off)); }` },
  fosco: { nome: 'Vidro fosco', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ float R=mix(2.,34.,u_b)*u_a; vec2 j=(vec2(h21(uv*u_res),h21(uv*u_res+3.1))-.5)*R/u_res; vec4 s=vec4(0.);
    for(int i=0;i<32;i++){ float f=float(i)+.5; float r=sqrt(f/32.)*R; float a=f*2.39996; s+=T(uv+j+vec2(cos(a),sin(a))*r/u_res); } s/=32.; s.rgb=mix(s.rgb,vec3(1.),.06*u_a); return s; }` },
  gotas: { nome: 'Gotas', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ float n=floor(mix(4.,18.,u_b)); vec2 p=uv*vec2(u_res.x/u_res.y,1.)*n; p.y-=u_t*n; vec2 id=floor(p); id.y=mod(id.y,n);
    vec2 f=fract(p)-.5; float h=h21(id); vec2 o=(vec2(h21(id+1.3),h21(id+2.7))-.5)*.5; float r=.12+.22*h; vec2 d=f-o; float m=smoothstep(r,r-.03,length(d))*step(.3,h);
    vec4 c=T(uv-d/max(r,1e-3)*.05*u_a*m); c.rgb*=1.-.25*u_a*m*smoothstep(r*.55,r,length(d)); c.rgb+=m*.7*u_a*pow(max(0.,1.-length(d+vec2(.35,.35)*r)/(r*.45)),3.); return c; }` },
  cristal: { nome: 'Cristal facetado', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ vec2 asp=vec2(u_res.x/u_res.y,1.); float n=mix(4.,30.,u_b); vec2 p=uv*asp*n; vec2 ip=floor(p); float md=8., md2=8.; vec2 mid=vec2(0.);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 cid=ip+g; vec2 o=vec2(h21(cid),h21(cid+5.2)); o=.5+.4*sin(TAU*(o+u_t)); vec2 r=g+o-fract(p); float d=dot(r,r); if(d<md){ md2=md; md=d; mid=cid; } else if(d<md2) md2=d; }
    vec2 off=(vec2(h21(mid+9.1),h21(mid+3.3))-.5)*.07*u_a; vec4 c=T(uv+off); float edge=smoothstep(.07,0.,sqrt(md2)-sqrt(md));
    c.rgb=mix(c.rgb,vec3(1.),edge*.4*u_a); c.rgb*=1.+(h21(mid)-.5)*.18*u_a; return c; }` },
  ondulado: { nome: 'Vidro ondulado', grupo: 'Vidro e lente', src: `vec4 fx(vec2 uv){ float f=mix(6.,40.,u_b); vec2 g=vec2(cos(uv.x*f+TAU*u_t)*cos(uv.y*f*.7), sin(uv.y*f-TAU*u_t)*sin(uv.x*f*.6));
    vec4 c=T(uv+g*.016*u_a); c.rgb+=max(0.,g.x*g.y)*.28*u_a; return c; }` },
  bloom: { nome: 'Bloom', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); float R=mix(4.,52.,u_b); vec3 s=vec3(0.); float w=0.;
    for(int i=0;i<48;i++){ float f=float(i)+.5; float r=sqrt(f/48.); float a=f*2.39996; vec4 q=T(uv+vec2(cos(a),sin(a))*r*R/u_res); float wt=exp(-r*r*2.5); float k=ink(uv+vec2(cos(a),sin(a))*r*R/u_res); s+=(q.rgb*k*.55+max(q.rgb-.82,0.)*2.)*q.a*wt; w+=wt; }
    s/=w; float p=.9+.1*sin(TAU*u_t); vec3 add=s*u_a*2.2*p; return vec4(1.-(1.-base.rgb)*(1.-clamp(add,0.,1.)), base.a); }` },
  raios: { nome: 'Raios de luz', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); vec2 cen=vec2(.5)+loopv()*.18*u_b; vec2 d=uv-cen; float acc=0.;
    for(int i=0;i<48;i++){ float k=float(i)/48.; acc+=ink(uv-d*k*.7)*(1.-k); } acc/=24.; float here=ink(uv);
    float m=clamp(acc*u_a*1.4,0.,1.)*(1.-here); return vec4(mix(base.rgb,u_c1,m), max(base.a,m)); }` },
  projetada: { nome: 'Sombra projetada', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); float R=mix(8.,80.,u_b); vec2 off=(vec2(.55,.85)*R*1.1+loopv()*R*.12)/u_res; float s=0.;
    for(int i=0;i<40;i++){ float f=float(i)+.5; float r=sqrt(f/40.)*R; float a=f*2.39996; s+=ink(uv-off+vec2(cos(a),sin(a))*r/u_res); } s/=40.;
    float here=ink(uv); float m=s*u_a*.85*(1.-here); return vec4(mix(base.rgb,u_c1,m), max(base.a,m)); }` },
  relevo: { nome: 'Relevo', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); float e=mix(3.,26.,u_b); vec2 px=vec2(e)/u_res; float l=0.,r=0.,t=0.,b=0.;
    for(int i=1;i<=4;i++){ float k=float(i)/4.; l+=ink(uv-vec2(px.x*k,0.)); r+=ink(uv+vec2(px.x*k,0.)); t+=ink(uv-vec2(0.,px.y*k)); b+=ink(uv+vec2(0.,px.y*k)); }
    vec2 n=vec2(l-r,t-b)/4.; float sh=dot(n,loopv()); return vec4(base.rgb+sh*1.1*u_a, base.a); }` },
  interno: { nome: 'Brilho interno', grupo: 'Luz e forma', src: `vec4 fx(vec2 uv){ vec4 base=T(uv); float here=ink(uv); float R=mix(6.,70.,u_b); float m=0.;
    for(int i=0;i<36;i++){ float f=float(i)+.5; float r=sqrt(f/36.)*R; float a=f*2.39996; m+=1.-ink(uv+vec2(cos(a),sin(a))*r/u_res); } m/=36.;
    float g=here*clamp(m*2.2,0.,1.)*u_a*(.85+.15*sin(TAU*u_t)); return vec4(mix(base.rgb,u_c1,g), base.a); }` },
  mapa: { nome: 'Mapa de gradiente', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); float L=lum(c.rgb); vec3 mid=mix(u_c1,u_c2,.5)+(hue(fract(u_t+L*.3))-.5)*.3*u_b;
    vec3 m=L<.5?mix(u_c1,mid,L*2.):mix(mid,u_c2,L*2.-1.); return vec4(mix(c.rgb,m,u_a),c.a); }` },
  matiz: { nome: 'Ciclo de cor', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); vec3 h=rgb2hsv(c.rgb); h.x=fract(h.x+u_t+uv.x*u_b*.5); h.y=min(1.,h.y*(1.+u_a*.4)); return vec4(mix(c.rgb,hsv2rgb(h),u_a),c.a); }` },
  luzvazada: { nome: 'Luz vazada', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); vec2 l=loopv(); float a=smoothstep(.9,0.,length(uv-vec2(.1+.2*l.x,.2+.15*l.y))); float b=smoothstep(.8,0.,length(uv-vec2(.95-.15*l.y,.8+.1*l.x)));
    vec3 leak=vec3(1.,.45,.15)*a+mix(u_c1,vec3(1.,.2,.5),.5)*b; vec3 o=1.-(1.-c.rgb)*(1.-leak*u_a*mix(.6,1.2,u_b)); return vec4(o,max(c.a,max(a,b)*u_a)); }` },
  tecido: { nome: 'Tecido', grupo: 'Cor e textura', src: `vec4 fx(vec2 uv){ vec4 c=T(uv); vec2 p=uv*u_res/mix(2.,9.,u_b); float t1=smoothstep(.1,.9,abs(sin(p.x*3.1416))), t2=smoothstep(.1,.9,abs(sin(p.y*3.1416)));
    float ck=mod(floor(p.x)+floor(p.y),2.); float w=mix(t1,t2,ck); float n=fbm(p*.25); vec3 o=c.rgb*(.8+.2*w-.12*n); return vec4(mix(c.rgb,o,u_a), c.a); }` },
});

// "transpose2" para WebGL1
const PRE = HEAD + `mat2 transpose2(mat2 m){ return mat2(m[0][0], m[1][0], m[0][1], m[1][1]); }\n`;

export const RECIPES = {
  'Holográfico': [['holo', 0.75, 0.6], ['grao', 0.25, 0.3]],
  'Glitch digital': [['glitch', 0.8, 0.5], ['rgb', 0.6, 0.4], ['tv', 0.35, 0.6]],
  'VHS': [['vhs', 0.8, 0.4], ['tv', 0.5, 0.8], ['grao', 0.3, 0.2]],
  'Risografia': [['riso', 0.8, 0.5], ['papel', 0.6, 0.5]],
  'Jornal': [['meiotom', 0.85, 0.35], ['papel', 0.7, 0.5]],
  'Neon': [['neon', 0.8, 0.45], ['vinheta', 0.5, 0.5]],
  'Vidro canelado': [['canelado', 0.7, 0.35]],
  'Sonho líquido': [['liquido', 0.6, 0.3], ['holo', 0.3, 0.5], ['grao', 0.2, 0.2]],
  'Caleidoscópio': [['caleido', 1, 0.3]],
  'Térmica': [['termica', 1, 0.5], ['grao', 0.25, 0.2]],
  'Lupa': [['lupa', 0.6, 0.45]],
  'Sombra longa': [['sombra', 0.5, 0.125]],
  'Dither 1-bit': [['dither', 1, 0.3]],
  'Prisma': [['prisma', 0.7, 0.6], ['grao', 0.2, 0.2]],
  'Retícula': [['scanascii', 0.6, 0.3]],
  'Pixel art': [['pixel', 1, 0.25], ['posterizar', 0.8, 0.3]],
  'TV antiga': [['tv', 0.8, 0.4], ['rgb', 0.3, 0.2], ['vinheta', 0.6, 0.6]],
  'Contorno neon': [['contorno', 0.0, 0.3], ['neon', 0.7, 0.4]],
  'Duotone': [['duotone', 1, 0.5]],
  'Onda': [['ondas', 0.6, 0.3]],
  'Torção': [['torcao', 0.8, 0.6]],
  'Pôster': [['posterizar', 1, 0.2], ['papel', 0.5, 0.5], ['grao', 0.3, 0.3]],
  'CMYK': [['cmyk', 1, 0.3], ['papel', 0.5, 0.5]],
  'Pixel sort': [['pixelsort', 0.7, 0.3], ['rgb', 0.25, 0.2]],
  'Monitor CRT': [['crt', 0.8, 0.35], ['bloom', 0.3, 0.4]],
  'Gotas de chuva': [['gotas', 0.7, 0.45]],
  'Cristal': [['cristal', 0.8, 0.35], ['bloom', 0.25, 0.3]],
  'Bloom': [['bloom', 0.6, 0.5], ['vinheta', 0.4, 0.5]],
  'Relevo': [['relevo', 0.7, 0.4], ['projetada', 0.4, 0.3]],
  'ASCII': [['asciifx', 1, 0.25]],
  'Hachura': [['hachura', 1, 0.3], ['papel', 0.6, 0.5]],
  'Mosaico': [['mosaico', 1, 0.3]],
  'Ciclo de cor': [['matiz', 0.9, 0.4]],
  'Luz vazada': [['luzvazada', 0.7, 0.6], ['grao', 0.25, 0.3]],
  'Raios': [['raios', 0.7, 0.4], ['bloom', 0.3, 0.3]],
  'Polar': [['polar', 1, 0.3]],
};

const VS = `attribute vec2 p; varying vec2 v_uv; void main(){ v_uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

export class FxRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, alpha: true });
    if (!gl) throw new Error('WebGL indisponível');
    this.gl = gl; this.progs = {};
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.src = this.tex(); this.fb = [this.target(), this.target()];
    this.copy = this.prog('copy', `vec4 fx(vec2 uv){ return T(uv); }`);
  }
  tex() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  target() { const gl = this.gl, t = this.tex(), f = gl.createFramebuffer(); return { t, f, w: 0, h: 0 }; }
  prog(id, body) {
    if (this.progs[id]) return this.progs[id];
    const gl = this.gl, sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(id + ': ' + gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, PRE + body + `\nvoid main(){ vec2 uv = vec2(v_uv.x, 1.-v_uv.y); gl_FragColor = fx(uv); }`));
    gl.linkProgram(p);
    const u = {}; for (const n of ['u_tex', 'u_res', 'u_t', 'u_a', 'u_b', 'u_c1', 'u_c2']) u[n] = gl.getUniformLocation(p, n);
    return (this.progs[id] = { p, u, a: gl.getAttribLocation(p, 'p') });
  }
  // aplica a pilha; source = canvas 2D; t = fase 0..1
  render(source, stack, t) {
    const gl = this.gl, W = source.width, H = source.height;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    for (const f of this.fb) if (f.w !== W || f.h !== H) {
      gl.bindTexture(gl.TEXTURE_2D, f.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); f.w = W; f.h = H;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const active = stack.filter((s) => s.on !== false && FX[s.id]);
    let input = this.src, flipIn = true, k = 0;
    const passes = active.length ? active : [{ id: 'copy' }];
    passes.forEach((s, i) => {
      const last = i === passes.length - 1, pr = s.id === 'copy' ? this.copy : this.prog(s.id, FX[s.id].src);
      gl.useProgram(pr.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : this.fb[k].f);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enableVertexAttribArray(pr.a); gl.vertexAttribPointer(pr.a, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, input); gl.uniform1i(pr.u.u_tex, 0);
      gl.uniform2f(pr.u.u_res, W, H); gl.uniform1f(pr.u.u_t, t); gl.uniform1f(pr.u.u_a, s.a ?? 0.6); gl.uniform1f(pr.u.u_b, s.b ?? 0.5);
      gl.uniform3fv(pr.u.u_c1, rgb01(s.c1 || '#ff2d7a')); gl.uniform3fv(pr.u.u_c2, rgb01(s.c2 || '#f4f0e8'));
      // texturas de framebuffer não estão viradas; a fonte foi enviada com FLIP_Y, então ambas ficam iguais
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!last) { input = this.fb[k].t; k = 1 - k; }
    });
    return this.canvas;
  }
}
function rgb01(h) { h = h.replace('#', ''); const n = parseInt(h, 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
