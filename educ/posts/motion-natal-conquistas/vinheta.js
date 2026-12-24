// Vinheta de Natal da Educ (slide 6 do carrossel "As conquistas de 2026").
// O logo oficial da Educ (assets/logo-educ-branca.png) aparece em dourado, o gorro de Natal (assets/gorro-natal.png,
// foto de veludo vinho com pelúcia e cordão dourado, gerada no Higgsfield e recortada) cai em cima do cérebro, sai uma chuva de confete dourado e entram "Feliz Natal" e "novos começos em 2027".
// O resto é desenhado aqui, quadro a quadro, sem IA: o logo fica exatamente como é.
// O som: dois sininhos sintetizados pelo ffmpeg, por cima do fim da trilha do carrossel (se ela já estiver em cenas/).
//
// Uso:
//   node vinheta.js previa  -> png/vinheta-2_2s.png e png/vinheta-4_5s.png (dois quadros, para revisar)
//   node vinheta.js         -> mp4/slide-6.mp4 (6 s, 1080x1350, 30 qps, com som)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(path.join(ASSETS, f)).toString('base64')}`;
const DUR = 6;
const QPS = 30;
const OURO = 'linear-gradient(100deg,#9A7535 0%,#E8CF92 30%,#C9A45C 52%,#F4E4B4 72%,#A8823F 100%)';

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Montserrat;src:url(${b64('montserrat-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:Cormorant;src:url(${b64('cormorant-italic-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 700;font-style:italic}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;color:#F5EFE3;font-family:Montserrat,sans-serif;
  background:radial-gradient(ellipse 80% 60% at 50% 44%,#3b2715 0%,#1d130a 48%,#0c0704 100%)}
canvas{position:absolute;inset:0}
#logo{position:absolute;left:180px;top:470px;width:720px;height:226px}
#ouro{position:absolute;inset:0;-webkit-mask:url(${b64('logo-educ-branca.png', 'image/png')}) center/contain no-repeat;
  mask:url(${b64('logo-educ-branca.png', 'image/png')}) center/contain no-repeat;
  background-image:linear-gradient(105deg,rgba(255,250,235,0) 40%,rgba(255,250,235,.85) 50%,rgba(255,250,235,0) 60%),${OURO};
  background-size:300% 100%,100% 100%;background-repeat:no-repeat}
#gorro{position:absolute;left:12px;top:-162px;width:248px;transform-origin:41% 94%;
  filter:drop-shadow(0 14px 16px rgba(8,4,2,.55)) drop-shadow(0 3px 4px rgba(8,4,2,.5)) saturate(.95) sepia(.08)}
#feliz{position:absolute;left:0;right:0;top:770px;text-align:center;font-family:Cormorant,serif;font-style:italic;font-weight:500;
  font-size:132px;line-height:1;background:${OURO};-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 4px 22px rgba(0,0,0,.45))}
#linha{position:absolute;left:510px;width:60px;top:948px;height:1px;background:${OURO}}
#sub{position:absolute;left:0;right:0;top:982px;text-align:center;font-size:24px;font-weight:300;letter-spacing:.42em;color:#EADCBF}
#arroba{position:absolute;left:0;right:0;bottom:64px;text-align:center;font-size:21px;font-weight:300;letter-spacing:.24em;opacity:.85}
</style></head><body>
<canvas id="c" width="1080" height="1350"></canvas>
<div id="logo"><div id="ouro"></div>
<img id="gorro" src="${b64('gorro-natal.png', 'image/png')}" alt=""></div>
<p id="feliz">Feliz Natal</p><i id="linha"></i>
<p id="sub">NOVOS COMEÇOS EM 2027</p>
<p id="arroba">@educ.academica</p>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1350,R=rng(2026);
const OUROS=['#F4E4B4','#E8CF92','#C9A45C','#B08A45','#FFF6DC'];
const bokeh=[...Array(24)].map(()=>({x:R()*W,y:R()*H,r:30+R()*90,a:.05+R()*.12,f:R()*6.28,v:4+R()*10}));
const brilho=[...Array(150)].map(()=>({x:R()*W,y:R()*H,v:35+R()*90,s:1.2+R()*3,f:R()*6.28,a:.35+R()*.55,c:OUROS[(R()*5)|0]}));
const BX=180+112,BY=470+40,T_POUSO=2.1;
const confete=[...Array(130)].map(()=>{const ang=R()*6.28,vel=320+R()*720;return{vx:Math.cos(ang)*vel,vy:Math.sin(ang)*vel-260,s:3+R()*7,rot:R()*6.28,vr:(R()-.5)*14,ret:R()<.55,c:OUROS[(R()*5)|0],vida:1.4+R()*.9}});
const cl=(x)=>Math.max(0,Math.min(1,x));
const sai=(x)=>1-Math.pow(1-x,3);
const volta=(x)=>{const c1=1.7,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
const ctx=document.getElementById('c').getContext('2d');
window.desenhar=function(t){
  ctx.clearRect(0,0,W,H);
  for(const b of bokeh){const y=((b.y-b.v*t)%H+H)%H;const a=b.a*(.75+.25*Math.sin(t*1.3+b.f));
    const g=ctx.createRadialGradient(b.x,y,0,b.x,y,b.r);g.addColorStop(0,'rgba(236,204,140,'+a+')');g.addColorStop(.7,'rgba(236,204,140,'+a*.5+')');g.addColorStop(1,'rgba(236,204,140,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,y,b.r,0,6.28);ctx.fill();}
  for(const p of brilho){const y=(p.y+p.v*t)%(H+20)-10,x=p.x+Math.sin(t*.8+p.f)*12;const a=p.a*(.55+.45*Math.sin(t*3+p.f));
    ctx.globalAlpha=a;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(x,y,p.s,0,6.28);ctx.fill();
    if(p.s>3.4){ctx.fillRect(x-p.s*2.2,y-.6,p.s*4.4,1.2);ctx.fillRect(x-.6,y-p.s*2.2,1.2,p.s*4.4);}}
  ctx.globalAlpha=1;
  const dt=t-T_POUSO;
  if(dt>0)for(const c of confete){if(dt>c.vida)continue;const x=BX+c.vx*dt,y=BY+c.vy*dt+380*dt*dt;
    ctx.globalAlpha=1-cl(dt/c.vida);ctx.fillStyle=c.c;ctx.save();ctx.translate(x,y);ctx.rotate(c.rot+c.vr*dt);
    if(c.ret)ctx.fillRect(-c.s,-c.s*.35,c.s*2,c.s*.7);else{ctx.beginPath();ctx.arc(0,0,c.s*.45,0,6.28);ctx.fill();}ctx.restore();}
  ctx.globalAlpha=1;
  const lg=document.getElementById('logo'),o=cl((t-.3)/.9);
  lg.style.opacity=sai(o);lg.style.transform='scale('+(0.94+0.06*sai(o))+')';lg.style.filter='blur('+(8*(1-sai(o)))+'px)';
  const sheen=(a,b)=>cl((t-a)/(b-a));const s1=sheen(1,2),s2=sheen(4.2,5.2);const s=s2>0?s2:s1;
  document.getElementById('ouro').style.backgroundPosition=(100-s*100)+'% 0, 0 0';
  // Gorro: cai de cima, achata um pouco ao pousar e balança até assentar, levemente inclinado.
  const gr=document.getElementById('gorro'),q=cl((t-1.45)/(T_POUSO-1.45));
  gr.style.opacity=cl((t-1.45)/.1);
  const queda=q*q;
  const amassa=dt>0?Math.sin(Math.min(dt,.18)/.18*Math.PI)*.07:0;
  const balanco=dt>0?4.5*Math.sin(dt*13)*Math.exp(-dt*4.2):0;
  const giro=dt>0?-6+balanco:-20+14*queda;
  gr.style.transform='translateY('+(-470*(1-queda))+'px) rotate('+giro+'deg) scale('+(1+amassa*.6)+','+(1-amassa)+')';
  const entra=(id,a,d,dy)=>{const k=sai(cl((t-a)/d));const el=document.getElementById(id);el.style.opacity=k;el.style.transform='translateY('+(dy*(1-k))+'px)';};
  entra('feliz',2.5,.9,26);entra('linha',3.0,.7,0);entra('sub',3.1,.8,16);entra('arroba',3.5,.7,10);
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
    for (const t of [2.2, 4.5]) {
      await pg.evaluate((x) => window.desenhar(x), t);
      await pg.screenshot({ path: path.join(DIR, 'png', `vinheta-${String(t).replace('.', '_')}s.png`) });
    }
    await b.close();
    console.log('ok: png/vinheta-2_2s.png e png/vinheta-4_5s.png');
    return;
  }
  const tmp = path.join(DIR, 'png', 'quadros-vinheta');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const quadros = DUR * QPS;
  for (let i = 0; i < quadros; i++) {
    await pg.evaluate((x) => window.desenhar(x), i / QPS);
    await pg.screenshot({ path: path.join(tmp, `q${String(i).padStart(4, '0')}.png`) });
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  // Som: um sininho quando o logo aparece e um arpejo quando o gorro pousa, com um eco curto.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-3.2*(t-${t0}))*gte(t,${t0})`;
  const som = [sino(0.45, 784, 0.16), sino(0.45, 1175, 0.09), sino(2.1, 1047, 0.15), sino(2.18, 1319, 0.14),
    sino(2.26, 1568, 0.13), sino(2.34, 2093, 0.07), sino(2.1, 3136, 0.03)].join('+');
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
