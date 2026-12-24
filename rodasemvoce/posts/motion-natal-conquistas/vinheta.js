// Vinheta do Grupo Vértice (slide 6 do carrossel de Natal "Conquistas de 2026" do @rodasemvoce).
// O logo oficial do Grupo Vértice (assets/vertice-lockup-vertical.png, do Drive "Vertice-Lockup-Vertical.png",
// só com a margem vazia recortada em assets/vertice-lockup-vertical-recorte.png) entra do jeito que é, sem IA e sem mudar a cor.
// Ideia: as duas setas do símbolo lembram uma árvore, e o ponto no alto acende como a estrela dela;
// sai uma chuva de confete prata e dourado, e entram "Feliz Natal" e "Que 2027 seja de conquistas".
// Tudo desenhado aqui, quadro a quadro. Som: sininhos sintetizados pelo ffmpeg sobre o fim da trilha do carrossel.
//
// Uso:
//   node vinheta.js previa  -> png/vinheta-1_9s.png e png/vinheta-4_5s.png (dois quadros, para revisar)
//   node vinheta.js         -> mp4/slide-6.mp4 (6 s, 1080x1350, 30 qps, com som)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const LOGO = path.join(DIR, 'assets', 'vertice-lockup-vertical-recorte.png');
const FONTE = path.join(DIR, '..', '..', 'previas', 'assets', 'inter-latin.woff2');
const DUR = 6;
const QPS = 30;
// Logo recortado: 1038x1424; mostrado com 440 px de largura. O ponto do símbolo fica em (521,5; 45) no recorte.
const LW = 440, LH = Math.round(1424 * LW / 1038), LX = (1080 - LW) / 2, LY = 300;
const PX = LX + 521.5 * LW / 1038, PY = LY + 45 * LW / 1038;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(FONTE, 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;color:#fff;font-family:Inter,sans-serif;
  background:radial-gradient(ellipse 85% 62% at 50% 40%,#1f2840 0%,#111727 46%,#06080e 100%)}
canvas{position:absolute;inset:0}
#logo{position:absolute;left:${LX}px;top:${LY}px;width:${LW}px;height:${LH}px;background:url(${b64(LOGO, 'image/png')}) center/contain no-repeat}
#brilho{position:absolute;inset:0;-webkit-mask:url(${b64(LOGO, 'image/png')}) center/contain no-repeat;mask:url(${b64(LOGO, 'image/png')}) center/contain no-repeat;
  background:linear-gradient(105deg,rgba(255,255,255,0) 42%,rgba(255,255,255,.55) 50%,rgba(255,255,255,0) 58%);background-size:300% 100%;background-repeat:no-repeat}
.arroba{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;letter-spacing:.2px;opacity:.92}
.arroba .x{font-weight:300;opacity:.75;margin:0 12px}
.conta{position:absolute;top:32px;right:40px;font-size:27px;font-weight:600;padding:11px 20px;border-radius:999px;background:rgba(255,255,255,.1)}
#feliz{position:absolute;left:0;right:0;top:${LY + LH + 70}px;text-align:center;font-size:104px;line-height:1;font-weight:300;letter-spacing:-2px;
  text-shadow:0 4px 30px rgba(0,0,0,.5)}
#feliz b{font-weight:800}
#feliz i{font-style:normal;color:#00c87a}
#sub{position:absolute;left:0;right:0;top:${LY + LH + 214}px;text-align:center;font-size:25px;font-weight:400;letter-spacing:.36em;color:#C6CEDF}
</style></head><body>
<canvas id="c" width="1080" height="1350"></canvas>
<div id="logo"><div id="brilho"></div></div>
<canvas id="luz" width="1080" height="1350"></canvas>
<p class="arroba">@rodasemvoce<span class="x">×</span>@grupo.verticegestao</p><span class="conta">6/6</span>
<p id="feliz">Feliz <b>Natal</b><i>.</i></p>
<p id="sub">QUE 2027 SEJA DE CONQUISTAS</p>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1350,R=rng(2027);
const CORES=['#F7F9FD','#C6CEDF','#AEB7CE','#F4E4B4','#E8CF92'];
const PX=${PX},PY=${PY},T_ACENDE=1.75;
const bokeh=[...Array(22)].map(()=>({x:R()*W,y:R()*H,r:30+R()*90,a:.04+R()*.09,f:R()*6.28,v:4+R()*10,q:R()<.5}));
const neve=[...Array(140)].map(()=>({x:R()*W,y:R()*H,v:30+R()*80,s:1+R()*2.8,f:R()*6.28,a:.3+R()*.5,c:CORES[(R()*5)|0]}));
const confete=[...Array(140)].map(()=>{const ang=R()*6.28,vel=300+R()*700;return{vx:Math.cos(ang)*vel,vy:Math.sin(ang)*vel-240,s:3+R()*6.5,rot:R()*6.28,vr:(R()-.5)*14,ret:R()<.55,c:CORES[(R()*5)|0],vida:1.4+R()*.9}});
const cl=(x)=>Math.max(0,Math.min(1,x));
const sai=(x)=>1-Math.pow(1-x,3);
const ctx=document.getElementById('c').getContext('2d');
const luz=document.getElementById('luz').getContext('2d');
function estrela(c,x,y,r,a,giro){c.save();c.translate(x,y);c.rotate(giro);c.globalAlpha=a;
  for(const [l,w] of [[r,r*.07],[r*.55,r*.05]]){for(let k=0;k<4;k++){c.rotate(Math.PI/2*(k?1:0)+(l<r?Math.PI/4:0)*(k?0:1));
    const g=c.createLinearGradient(0,0,l,0);g.addColorStop(0,'rgba(255,248,226,1)');g.addColorStop(1,'rgba(255,248,226,0)');
    c.fillStyle=g;c.beginPath();c.moveTo(0,-w);c.lineTo(l,0);c.lineTo(0,w);c.fill();}}
  c.restore();c.globalAlpha=1;}
window.desenhar=function(t){
  ctx.clearRect(0,0,W,H);luz.clearRect(0,0,W,H);
  for(const b of bokeh){const y=((b.y-b.v*t)%H+H)%H;const a=b.a*(.75+.25*Math.sin(t*1.3+b.f));const cor=b.q?'240,214,160':'198,206,223';
    const g=ctx.createRadialGradient(b.x,y,0,b.x,y,b.r);g.addColorStop(0,'rgba('+cor+','+a+')');g.addColorStop(.7,'rgba('+cor+','+a*.5+')');g.addColorStop(1,'rgba('+cor+',0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,y,b.r,0,6.28);ctx.fill();}
  for(const p of neve){const y=(p.y+p.v*t)%(H+20)-10,x=p.x+Math.sin(t*.8+p.f)*12;const a=p.a*(.55+.45*Math.sin(t*3+p.f));
    ctx.globalAlpha=a;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(x,y,p.s,0,6.28);ctx.fill();}
  ctx.globalAlpha=1;
  // Logo: entra com um leve zoom e desfoque; depois passa um brilho branco por cima.
  const lg=document.getElementById('logo'),o=cl((t-.2)/.9);
  lg.style.opacity=sai(o);lg.style.transform='scale('+(0.94+0.06*sai(o))+')';lg.style.filter='blur('+(8*(1-sai(o)))+'px)';
  const s=cl((t-2.3)/1.0);document.getElementById('brilho').style.backgroundPosition=(100-s*100)+'% 0';
  // Estrela: o ponto do símbolo acende (halo quente e raios em cruz) e solta o confete.
  const dt=t-T_ACENDE,k=cl(dt/.35);
  if(dt>0){const pulso=1+.12*Math.sin(dt*5);
    const g=luz.createRadialGradient(PX,PY,0,PX,PY,120*pulso);g.addColorStop(0,'rgba(255,244,214,'+(.9*k)+')');g.addColorStop(.25,'rgba(244,214,150,'+(.45*k)+')');g.addColorStop(1,'rgba(244,214,150,0)');
    luz.fillStyle=g;luz.beginPath();luz.arc(PX,PY,130*pulso,0,6.28);luz.fill();
    const flash=dt<.5?Math.sin(dt/.5*Math.PI):0;
    estrela(luz,PX,PY,(70+90*flash)*k*pulso,.95*k,dt*.35);
    for(const c of confete){if(dt>c.vida)continue;const x=PX+c.vx*dt,y=PY+c.vy*dt+380*dt*dt;
      ctx.globalAlpha=1-cl(dt/c.vida);ctx.fillStyle=c.c;ctx.save();ctx.translate(x,y);ctx.rotate(c.rot+c.vr*dt);
      if(c.ret)ctx.fillRect(-c.s,-c.s*.35,c.s*2,c.s*.7);else{ctx.beginPath();ctx.arc(0,0,c.s*.45,0,6.28);ctx.fill();}ctx.restore();}
    ctx.globalAlpha=1;}
  const entra=(id,a,d,dy)=>{const q=sai(cl((t-a)/d));const el=document.getElementById(id);el.style.opacity=q;el.style.transform='translateY('+(dy*(1-q))+'px)';};
  entra('feliz',2.4,.9,26);entra('sub',3.0,.8,16);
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
    for (const t of [1.9, 4.5]) {
      await pg.evaluate((x) => window.desenhar(x), t);
      await pg.screenshot({ path: path.join(DIR, 'png', `vinheta-${String(t).replace('.', '_')}s.png`) });
    }
    await b.close();
    if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
    console.log('ok: png/vinheta-1_9s.png e png/vinheta-4_5s.png');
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
  // Som: um sininho quando o logo aparece e um arpejo quando a estrela acende, com um eco curto.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-3.2*(t-${t0}))*gte(t,${t0})`;
  const som = [sino(0.35, 784, 0.16), sino(0.35, 1175, 0.09), sino(1.75, 1047, 0.15), sino(1.83, 1319, 0.14),
    sino(1.91, 1568, 0.13), sino(1.99, 2093, 0.07), sino(1.75, 3136, 0.03)].join('+');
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
