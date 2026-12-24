// Vinheta do Grupo Vértice (slide 6 do carrossel de Natal "Conquistas de 2026" do @rodasemvoce).
// Logo oficial do Grupo Vértice (assets/vertice-lockup-vertical.png, do Drive "Vertice-Lockup-Vertical.png"), sem IA e sem mudar a cor:
// o símbolo (assets/vertice-simbolo-recorte.png) e o nome (assets/vertice-nome-recorte.png) são só recortes dele, na mesma posição do lockup.
// Pedido da Andréa (24/12): nada de tela escura no começo, o logo girando em 3D e um gorro como o da vinheta da Educ.
// Então: o logo já aparece no primeiro quadro, o símbolo dá uma volta inteira em 3D (com espessura de metal, feita de camadas),
// o gorro da Educ (assets/gorro-natal.png) cai no ponto do alto do símbolo, sai confete prata e dourado,
// e entram "Feliz Natal." e "Que 2027 seja de conquistas". Tudo desenhado aqui, quadro a quadro.
// Som: sininhos sintetizados pelo ffmpeg sobre o fim da trilha do carrossel.
//
// Uso:
//   node vinheta.js previa  -> png/vinheta-0s.png, png/vinheta-0_8s.png, png/vinheta-2_6s.png e png/vinheta-4_5s.png
//   node vinheta.js         -> mp4/slide-6.mp4 (6 s, 1080x1350, 30 qps, com som)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const A = (f) => path.join(DIR, 'assets', f);
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const FONTE = path.join(DIR, '..', '..', 'previas', 'assets', 'inter-latin.woff2');
const DUR = 6;
const QPS = 30;
const SIMB = b64(A('vertice-simbolo-recorte.png'), 'image/png');
const SOLIDO = b64(A('vertice-simbolo-solido.png'), 'image/png'); // o mesmo símbolo sem a sombra suave, para as camadas da espessura
const NOME = b64(A('vertice-nome-recorte.png'), 'image/png');
const GORRO = b64(A('gorro-natal.png'), 'image/png');

// Escala do lockup: o símbolo ocupa 680x859 (o recorte tem 50 px de folga em volta, 780x959, para não cortar a sombra),
// o nome 1038x289; no lockup o nome começa 264 px abaixo do símbolo.
const K = 340 / 680;
const SW = 680 * K, SH = 859 * K, SX = (1080 - SW) / 2, SY = 262;
const NW = 1038 * K, NH = 289 * K, NX = (1080 - NW) / 2, NY = SY + SH + 264 * K;
const PAD = 50 * K, IW = 780 * K, IH = 959 * K, IX = SX - PAD, IY = SY - PAD;
// Ponto do alto do símbolo: centro (339,5; 32,5) e raio 33 no símbolo (mais a folga, no recorte).
const PX = PAD + 339.5 * K, PY = PAD + 32.5 * K, PR = 33 * K;
// Gorro: 560x497; a aba fica a 41,5% da largura e 95% da altura. Largura escolhida para a aba cobrir o ponto com folga.
const GW = 185, GH = GW * 497 / 560;
const CAMADAS = 18; // espessura do metal, 1 px por camada

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(FONTE, 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;color:#fff;font-family:Inter,sans-serif;
  background:radial-gradient(ellipse 85% 62% at 50% 38%,#24304d 0%,#121a2c 46%,#070910 100%)}
canvas{position:absolute;inset:0}
#palco{position:absolute;left:${IX}px;top:${IY}px;width:${IW}px;height:${IH}px;perspective:1500px;perspective-origin:50% 40%}
#sim{position:absolute;inset:0;transform-style:preserve-3d}
#sim .camada,#sim .face{position:absolute;left:0;top:0;width:${IW}px;height:${IH}px;backface-visibility:visible}
#sim .face{-webkit-mask:url(${SIMB}) center/contain no-repeat;mask:url(${SIMB}) center/contain no-repeat;
  background:linear-gradient(105deg,rgba(255,255,255,0) 40%,rgba(255,255,255,.6) 50%,rgba(255,255,255,0) 60%);background-size:300% 100%;background-repeat:no-repeat}
#gorro{position:absolute;width:${GW}px;height:${GH}px;left:${PX - 0.415 * GW}px;top:${PY + 0.55 * PR - 0.95 * GH}px;transform-origin:41.5% 95%;
  filter:drop-shadow(0 10px 12px rgba(4,6,12,.55)) drop-shadow(0 2px 3px rgba(4,6,12,.5))}
#nome{position:absolute;left:${NX}px;top:${NY}px;width:${NW}px;height:${NH}px;background:url(${NOME}) center/contain no-repeat}
.arroba{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;letter-spacing:.2px;opacity:.92}
.conta{position:absolute;top:32px;right:40px;font-size:27px;font-weight:600;padding:11px 20px;border-radius:999px;background:rgba(255,255,255,.1)}
#feliz{position:absolute;left:0;right:0;top:${NY + NH + 58}px;text-align:center;font-size:100px;line-height:1;font-weight:300;letter-spacing:-2px;
  text-shadow:0 4px 30px rgba(0,0,0,.5)}
#feliz b{font-weight:800}
#feliz i{font-style:normal;color:#00c87a}
#sub{position:absolute;left:0;right:0;top:${NY + NH + 196}px;text-align:center;font-size:25px;font-weight:400;letter-spacing:.36em;color:#C6CEDF}
</style></head><body>
<canvas id="c" width="1080" height="1350"></canvas>
<div id="palco"><div id="sim">
${Array.from({ length: CAMADAS }, (_, i) => `<img class="camada lado" data-z="${-(i + 1)}" src="${SOLIDO}" alt="">`).join('')}
<img class="camada" id="frente" src="${SIMB}" alt=""><div class="face" id="sheen"></div>
<img id="gorro" src="${GORRO}" alt="">
</div></div>
<div id="nome"></div>
<p class="arroba">@grupo.verticegestao</p><span class="conta">6/6</span>
<p id="feliz">Feliz <b>Natal</b><i>.</i></p>
<p id="sub">QUE 2027 SEJA DE CONQUISTAS</p>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1350,R=rng(2027);
const CORES=['#F7F9FD','#C6CEDF','#AEB7CE','#F4E4B4','#E8CF92'];
const T_GIRO=1.8,T_POUSO=2.45;
const BX=${IX + PX},BY=${IY + PY};
const bokeh=[...Array(22)].map(()=>({x:R()*W,y:R()*H,r:30+R()*90,a:.04+R()*.09,f:R()*6.28,v:4+R()*10,q:R()<.5}));
const neve=[...Array(140)].map(()=>({x:R()*W,y:R()*H,v:30+R()*80,s:1+R()*2.8,f:R()*6.28,a:.3+R()*.5,c:CORES[(R()*5)|0]}));
const confete=[...Array(140)].map(()=>{const ang=R()*6.28,vel=300+R()*700;return{vx:Math.cos(ang)*vel,vy:Math.sin(ang)*vel-260,s:3+R()*6.5,rot:R()*6.28,vr:(R()-.5)*14,ret:R()<.55,c:CORES[(R()*5)|0],vida:1.4+R()*.9}});
const cl=(x)=>Math.max(0,Math.min(1,x));
const sai=(x)=>1-Math.pow(1-x,3);
const vaivem=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const ctx=document.getElementById('c').getContext('2d');
const lados=[...document.querySelectorAll('.lado')];
lados.forEach((l,i)=>{l.style.transform='translateZ('+l.dataset.z+'px)';});
document.getElementById('sheen').style.transform='translateZ(.6px)';
window.desenhar=function(t){
  ctx.clearRect(0,0,W,H);
  for(const b of bokeh){const y=((b.y-b.v*t)%H+H)%H;const a=b.a*(.75+.25*Math.sin(t*1.3+b.f));const cor=b.q?'240,214,160':'198,206,223';
    const g=ctx.createRadialGradient(b.x,y,0,b.x,y,b.r);g.addColorStop(0,'rgba('+cor+','+a+')');g.addColorStop(.7,'rgba('+cor+','+a*.5+')');g.addColorStop(1,'rgba('+cor+',0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,y,b.r,0,6.28);ctx.fill();}
  // Halo suave atrás do símbolo, para ele se destacar do fundo.
  const hx=${SX + SW / 2},hy=${SY + SH * 0.55};const h=ctx.createRadialGradient(hx,hy,0,hx,hy,330);
  h.addColorStop(0,'rgba(170,186,226,.20)');h.addColorStop(1,'rgba(170,186,226,0)');ctx.fillStyle=h;ctx.beginPath();ctx.arc(hx,hy,330,0,6.28);ctx.fill();
  for(const p of neve){const y=(p.y+p.v*t)%(H+20)-10,x=p.x+Math.sin(t*.8+p.f)*12;const a=p.a*(.55+.45*Math.sin(t*3+p.f));
    ctx.globalAlpha=a;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(x,y,p.s,0,6.28);ctx.fill();}
  ctx.globalAlpha=1;
  // Giro 3D: começa já visível, um pouco de lado, dá uma volta inteira e para de frente; depois balança de leve.
  let ry,rx;
  if(t<T_GIRO){const k=vaivem(t/T_GIRO);ry=-32+(360+32)*k;rx=8*(1-k);}
  else{const d=t-T_POUSO;ry=d>0?7*Math.sin(d*1.8)*(1-Math.exp(-d*2.5)):0;rx=d>0?2*Math.sin(d*1.3):0;}
  document.getElementById('sim').style.transform='rotateX('+rx+'deg) rotateY('+ry+'deg)';
  const luz=.72+.28*Math.abs(Math.cos(ry*Math.PI/180));
  document.getElementById('frente').style.filter='brightness('+luz+')';
  lados.forEach((l,i)=>{l.style.filter='brightness('+(0.58+0.14*(1-i/lados.length))+') saturate(.85)';});
  const s=cl((t-3.5)/1.1);document.getElementById('sheen').style.backgroundPosition=(100-s*100)+'% 0';
  // Gorro: cai de cima no ponto do alto, achata ao pousar e balança até assentar, levemente inclinado.
  const gr=document.getElementById('gorro'),q=cl((t-1.9)/(T_POUSO-1.9)),dt=t-T_POUSO;
  gr.style.opacity=cl((t-1.9)/.08);
  const queda=q*q;
  const amassa=dt>0?Math.sin(Math.min(dt,.18)/.18*Math.PI)*.08:0;
  const balanco=dt>0?5*Math.sin(dt*13)*Math.exp(-dt*4.2):0;
  const giro=dt>0?-9+balanco:-24+15*queda;
  gr.style.transform='translateZ(14px) translateY('+(-380*(1-queda))+'px) rotate('+giro+'deg) scale('+(1+amassa*.6)+','+(1-amassa)+')';
  if(dt>0)for(const c of confete){if(dt>c.vida)continue;const x=BX+c.vx*dt,y=BY+c.vy*dt+380*dt*dt;
    ctx.globalAlpha=1-cl(dt/c.vida);ctx.fillStyle=c.c;ctx.save();ctx.translate(x,y);ctx.rotate(c.rot+c.vr*dt);
    if(c.ret)ctx.fillRect(-c.s,-c.s*.35,c.s*2,c.s*.7);else{ctx.beginPath();ctx.arc(0,0,c.s*.45,0,6.28);ctx.fill();}ctx.restore();}
  ctx.globalAlpha=1;
  const entra=(id,a,d,dy)=>{const k=sai(cl((t-a)/d));const el=document.getElementById(id);el.style.opacity=k;el.style.transform='translateY('+(dy*(1-k))+'px)';};
  entra('feliz',2.85,.9,26);entra('sub',3.35,.8,16);
};
</script></body></html>`;

(async () => {
  const previa = process.argv[2] === 'previa';
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await pg.setContent(html);
  await pg.evaluate(() => document.fonts.ready);
  if (erros.length) { console.error(erros.join('\n')); await b.close(); process.exit(1); }
  if (previa) {
    fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
    const tempos = (process.argv[3] || '0,0.8,2.6,4.5').split(',').map(Number);
    for (const t of tempos) {
      await pg.evaluate((x) => window.desenhar(x), t);
      await pg.screenshot({ path: path.join(DIR, 'png', `vinheta-${String(t).replace('.', '_')}s.png`) });
    }
    await b.close();
    if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
    console.log('ok:', tempos.map((t) => `png/vinheta-${String(t).replace('.', '_')}s.png`).join(' '));
    return;
  }
  const tmp = path.join(DIR, 'png', 'quadros-vinheta');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  for (let i = 0; i < DUR * QPS; i++) {
    await pg.evaluate((x) => window.desenhar(x), i / QPS);
    await pg.screenshot({ path: path.join(tmp, `q${String(i).padStart(4, '0')}.png`) });
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  // Som: um sininho no começo do giro, outro quando ele para de frente e um arpejo quando o gorro pousa, com um eco curto.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-3.2*(t-${t0}))*gte(t,${t0})`;
  const som = [sino(0.05, 784, 0.12), sino(1.75, 1175, 0.1), sino(2.45, 1047, 0.15), sino(2.53, 1319, 0.14),
    sino(2.61, 1568, 0.13), sino(2.69, 2093, 0.07), sino(2.45, 3136, 0.03)].join('+');
  // Música: os últimos 6 s da trilha (cenas/trilha-norm.wav, que o montar.js prepara), por baixo dos sininhos.
  const trilha = path.join(DIR, 'cenas', 'trilha-norm.wav');
  let musica = [], mistura = '';
  if (fs.existsSync(trilha)) {
    const durTrilha = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', trilha]).toString());
    musica = ['-ss', Math.max(0, durTrilha - DUR).toFixed(3), '-t', String(DUR), '-i', trilha];
    mistura = '[s];[2:a]afade=t=in:d=0.3,volume=0.9[m];[s][m]amix=inputs=2:normalize=0';
  } else console.warn('sem cenas/trilha-norm.wav (rode node montar.js antes): a vinheta sai só com os sininhos');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const saida = path.join(DIR, 'mp4', 'slide-6.mp4');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(QPS), '-i', path.join(tmp, 'q%04d.png'),
    '-f', 'lavfi', '-i', `aevalsrc='${som}|${som}':s=48000:d=${DUR}`,
    ...musica,
    '-filter_complex', `[0:v]format=yuv420p[v];[1:a]aecho=0.8:0.6:70|140:0.25|0.15${mistura},afade=t=out:st=5.4:d=0.6,volume=1.9[a]`,
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-c:a', 'aac', '-b:a', '160k',
    '-movflags', '+faststart', '-t', String(DUR), saida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('ok:', saida);
})();
