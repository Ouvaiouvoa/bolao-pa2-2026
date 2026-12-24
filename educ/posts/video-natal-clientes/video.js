// Vídeo de Natal da Educ para mandar aos clientes pelo WhatsApp (24/12/2026).
// A Andréa mandou um vídeo de referência (árvore de Natal feita de fitas de luz dourada, símbolo da marca como estrela,
// frase curta e logo com "Feliz Natal.") e pediu "um nesse modelo para Educ". Só o estilo veio da referência; nada da marca dela.
// O que acontece (vertical 1080x1920, 13,5 s):
//   0,0 s   fundo marrom-escuro quente com poeira dourada; um traço de luz desenha o check do símbolo da Educ;
//   1,2 s   o traço continua e sobe em espiral, formando a árvore de fitas de luz com pérolas;
//   4,7 s   o cérebro da Educ acende no topo como estrela (o símbolo embaixo virou o check e o de cima o cérebro, como no logo);
//   5,4 s   "Todo Natal é feito de conquistas.";
//   9,3 s   a árvore se desfaz em luz subindo; a estrela desce e vira o cérebro do logo, que se completa com um brilho;
//   11,4 s  "Feliz Natal." e "NOVOS COMEÇOS EM 2027".
// Logo oficial da Educ (educ/assets/logo-educ-branca.png, do Drive), sem IA: só pintado de dourado, como na vinheta do carrossel.
// assets/educ-cerebro-recorte.png é o símbolo recortado do mesmo arquivo (x 0 a 764, y 39 a 752).
// Música: cenas/trilha.mp3 (ElevenLabs Music v2.5, instrumental de Natal com caixinha de música, celesta e sinos), com sininhos
// sintetizados no acender da estrela e na entrada do logo.
//
// Uso:
//   node video.js previa [tempos]  -> png/q-<t>s.png
//   node video.js                  -> mp4/educ-natal-clientes.mp4 (1080x1920, 30 qps, com som)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(path.join(ASSETS, f)).toString('base64')}`;
const DUR = 13.5;
const QPS = 30;

// Logo inteiro: 2400x752; o cérebro ocupa x 0 a 764 e y 39 a 752 do arquivo.
const LW = 760, LH = LW * 752 / 2400, LX = (1080 - LW) / 2, LY = 880 - LH / 2;
const KL = LW / 2400;
const CER = { x: LX + 382 * KL, y: LY + (39 + 713 / 2) * KL, w: 764 * KL }; // cérebro dentro do logo (centro e largura)

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Montserrat;src:url(${b64('montserrat-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:Cormorant;src:url(${b64('cormorant-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 700}
@font-face{font-family:Cormorant;src:url(${b64('cormorant-italic-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 700;font-style:italic}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;overflow:hidden;position:relative;background:#0c0704;color:#F5EFE3;font-family:Montserrat,sans-serif}
#camera{position:absolute;inset:0;transform-origin:50% 48%}
canvas{position:absolute;inset:0}
.ouro{background:linear-gradient(100deg,#9A7535 0%,#E8CF92 30%,#C9A45C 52%,#F4E4B4 72%,#A8823F 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
#frase{position:absolute;left:0;right:0;top:1575px;text-align:center;font-family:Cormorant,serif;font-weight:400;font-size:86px;line-height:1.08;letter-spacing:-.5px}
#frase i{font-style:italic;font-weight:500}
#feliz{position:absolute;left:0;right:0;top:${LY + LH + 96}px;text-align:center;font-family:Cormorant,serif;font-style:italic;font-weight:500;font-size:112px;line-height:1.1}
#sub{position:absolute;left:0;right:0;top:${LY + LH + 250}px;text-align:center;font-size:30px;font-weight:400;letter-spacing:.46em;color:#E9DCC0}
</style></head><body>
<div id="camera">
<canvas id="cena" width="1080" height="1920"></canvas>
<p id="frase">Todo Natal é feito<br>de <i class="ouro">conquistas.</i></p>
<p id="feliz"><span class="ouro">Feliz Natal.</span></p>
<p id="sub">NOVOS COMEÇOS EM 2027</p>
</div>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1920,R=rng(2412);
const cl=x=>Math.max(0,Math.min(1,x)), sai=x=>1-Math.pow(1-x,3), vaivem=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const volta=x=>{const c1=1.5,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2);};
const T_CHECK0=.12,T_CHECK1=1.2,T_ARV=4.6,T_ESTRELA=4.7,T_FRASE=5.4,T_DESFAZ=9.3,T_VOO0=9.85,T_VOO1=10.8,T_LOGO1=11.6,T_FELIZ=11.4,T_SUB=11.85;
// Árvore: espiral cônica vista de leve de cima (cada volta vira uma fita); começa na ponta do check.
const CX=540,YB=1290,YT=450,RB=372,TI=.2,VOLTAS=6.5,F0=.35,GOMOS=6; // GOMOS: quantas guirlandas por volta (a fita cai entre as pérolas)
const pts=[];
function helice(u){const th=F0+u*VOLTAS*Math.PI*2,r=RB*Math.pow(1-u,.95)+16*u,yc=YB-u*(YB-YT),fr=((th-F0)/(Math.PI*2/GOMOS))%1,cai=(30*r/RB)*Math.sin(Math.PI*fr)*Math.pow(Math.abs(Math.cos(th)),.7)*(Math.cos(th)>0?1:.5);return{x:CX+r*Math.sin(th),y:yc+r*TI*Math.cos(th)+cai,z:Math.cos(th),u};}
const P0=helice(0),V={x:P0.x-96,y:P0.y+96},S={x:V.x-46,y:V.y-56};
for(let i=0;i<=24;i++){const k=i/24;pts.push({x:S.x+(V.x-S.x)*k,y:S.y+(V.y-S.y)*k,z:1,u:-1});}
for(let i=1;i<=40;i++){const k=i/40;pts.push({x:V.x+(P0.x-V.x)*k,y:V.y+(P0.y-V.y)*k,z:1,u:-1});}
const NCHECK=pts.length;
for(let i=1;i<=2400;i++)pts.push(helice(i/2400));
let s=0;pts.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.s=s;});
const LCHECK=pts[NCHECK-1].s,LTOT=s;
function alcance(t){ // comprimento já desenhado
  if(t<T_CHECK0)return 6;
  if(t<T_CHECK1)return 6+(LCHECK-6)*sai(cl((t-T_CHECK0)/(T_CHECK1-T_CHECK0)))*.999;
  const k=cl((t-T_CHECK1)/(T_ARV-T_CHECK1));return LCHECK+(LTOT-LCHECK)*(1-Math.pow(1-k,1.7));}
function indice(sv){let lo=0,hi=pts.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(pts[m].s<=sv)lo=m;else hi=m-1;}return lo;}
// Pérolas de luz ao longo da fita (mais na frente).
const perolas=[],NG=Math.round(VOLTAS*GOMOS);for(let k=1;k<=NG;k++){const u=k/NG;const p=helice(u);if(p.z>-.55)perolas.push({...p,f:R()*6.28,i:NCHECK+Math.round(u*2400),g:1});}
for(let k=0;k<150;k++){const u=.02+R()*.96;const p=helice(u);if(p.z>-.2)perolas.push({...p,y:p.y+(R()-.5)*10,f:R()*6.28,i:NCHECK+Math.round(u*2400),g:.6});}
perolas.forEach(p=>p.s=pts[p.i].s);
// Faíscas que saem da ponta enquanto ela desenha.
const faiscas=[...Array(260)].map(()=>{const tb=T_CHECK0+R()*(T_ARV-T_CHECK0),a=R()*6.28,v=60+R()*220;return{tb,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,vida:.35+R()*.6};});
faiscas.forEach(f=>{const p=pts[indice(alcance(f.tb))];f.x=p.x;f.y=p.y;});
// Luz que sobe quando a árvore se desfaz.
const sobe=[...Array(420)].map(()=>{const i=Math.floor(R()*pts.length),p=pts[i],uu=p.u<0?-.05:p.u;return{x:p.x,y:p.y,tb:T_DESFAZ+(uu+.05)/1.05*1.0,vx:(R()-.5)*60,vy:-(90+R()*220),vida:.7+R()*.9,r:1+R()*2.4};});
const poeira=[...Array(150)].map(()=>({x:R()*W,y:R()*H,z:.25+R()*.75,f:R()*6.28,v:8+R()*22}));
const bokeh=[...Array(18)].map(()=>({x:R()*W,y:R()*H,r:50+R()*140,a:.02+R()*.05,f:R()*6.28}));
// Logo e cérebro pintados de dourado (o desenho do arquivo oficial não muda).
function ouro(img,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(img,0,0,w,h);g.globalCompositeOperation='source-in';
  const gr=g.createLinearGradient(0,0,w,h*.4);[[0,'#9A7535'],[.3,'#E8CF92'],[.52,'#C9A45C'],[.72,'#F4E4B4'],[1,'#A8823F']].forEach(([o,c])=>gr.addColorStop(o,c));g.fillStyle=gr;g.fillRect(0,0,w,h);return c;}
let LOGO,CEREBRO;
const cena=document.getElementById('cena').getContext('2d');
const brilho=document.createElement('canvas');brilho.width=W;brilho.height=H;const bc=brilho.getContext('2d');
window.preparar=async function(){const ld=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s;});
  const [l,c]=await Promise.all([ld('${b64('logo-educ-branca.png', 'image/png')}'),ld('${b64('educ-cerebro-recorte.png', 'image/png')}')]);
  LOGO=ouro(l,${Math.round(LW * 2)},${Math.round(LH * 2)});CEREBRO=ouro(c,764,713);};
function fita(c,ate,corte,t){
  const camadas=[[22,'205,150,70',.07],[9,'238,196,128',.28],[3.6,'255,246,226',.95]];
  c.lineCap='round';
  for(const [lw,cor,al] of camadas){
    for(let i=1;i<=ate;i++){const a=pts[i-1],b=pts[i];const z=(a.z+b.z)/2,frente=.5+.5*z;
      let f=1;if(corte!==null){const uu=b.u<0?-.05:b.u;f=cl((uu-corte)/.06);if(f<=0)continue;}
      const onda=b.u<0?0:Math.exp(-Math.pow((b.u-((t-T_ARV)*.32%1.3-.15))/.05,2))*(t>T_ARV?1:0);
      c.strokeStyle='rgba('+cor+','+Math.min(1,al*(.16+.84*frente)*(1+.9*onda)*f)+')';c.lineWidth=lw*(.55+.45*frente);
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}}}
function luzRedonda(c,x,y,r,cor,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+cor+','+a+')');g.addColorStop(1,'rgba('+cor+',0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,6.28);c.fill();}
window.desenhar=function(t){
  document.getElementById('camera').style.transform='scale('+(1+.035*t/DUR_)+')';
  const c=cena;c.globalCompositeOperation='source-over';
  let g=c.createRadialGradient(540,900,0,540,900,1250);g.addColorStop(0,'#3b2715');g.addColorStop(.45,'#1d130a');g.addColorStop(1,'#0a0603');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';
  for(const b of bokeh){luzRedonda(c,b.x+Math.sin(t*.3+b.f)*12,b.y,b.r,'230,180,110',b.a*(.7+.3*Math.sin(t+b.f)));}
  // Brilho quente atrás da árvore, que cresce enquanto ela se forma.
  const formada=cl((t-T_CHECK1)/(T_ARV-T_CHECK1)),desfeita=cl((t-T_DESFAZ)/1.3);
  luzRedonda(c,540,960,760,'200,140,70',.16*formada*(1-desfeita)+.05);
  for(const p of poeira){const x=p.x+Math.sin(t*.4+p.f)*18*p.z,y=((p.y-p.v*t*p.z)%H+H)%H;
    c.fillStyle='rgba(255,226,170,'+((.18+.35*p.z)*(.55+.45*Math.sin(t*2.2+p.f)))+')';c.beginPath();c.arc(x,y,.7+1.8*p.z,0,6.28);c.fill();}
  // Fita de luz: check e árvore.
  bc.clearRect(0,0,W,H);bc.globalCompositeOperation='lighter';
  const ate=indice(alcance(t)),corte=t>T_DESFAZ?-.06+1.12*cl((t-T_DESFAZ)/1.0):null;
  if(!(corte!==null&&corte>1.05))fita(bc,ate,corte,t);
  // Pérolas.
  for(const p of perolas){if(p.i>ate)continue;let f=cl((alcance(t)-p.s)/60);if(corte!==null)f*=cl((p.u-corte)/.06);if(f<=0)continue;
    const tw=.6+.4*Math.sin(t*4+p.f),fr=(.5+.5*p.z)*p.g;luzRedonda(bc,p.x,p.y,34*fr,'255,214,150',.6*f*tw);luzRedonda(bc,p.x,p.y,10*fr,'255,252,240',(p.g<1?.75*tw:.95)*f);}
  // Ponta que desenha.
  if(t<T_ARV+.05){const h=pts[ate];luzRedonda(bc,h.x,h.y,70,'255,220,160',.55);luzRedonda(bc,h.x,h.y,16,'255,255,250',1);}
  for(const f of faiscas){const d=t-f.tb;if(d<0||d>f.vida)continue;const k=d/f.vida,x=f.x+f.vx*d,y=f.y+f.vy*d+260*d*d;
    bc.strokeStyle='rgba(255,230,180,'+(1-k)+')';bc.lineWidth=1.6;bc.beginPath();bc.moveTo(x,y);bc.lineTo(x-f.vx*.035,y-(f.vy+520*d)*.035);bc.stroke();}
  for(const p of sobe){const d=t-p.tb;if(d<0||d>p.vida)continue;const k=d/p.vida;luzRedonda(bc,p.x+p.vx*d+Math.sin(d*5+p.x)*6,p.y+p.vy*d,p.r*4,'255,220,160',.5*(1-k));}
  c.drawImage(brilho,0,0);
  // Estrela: o cérebro da Educ no topo da árvore; depois desce e vira o cérebro do logo.
  const SX=540,SY=YT-92,SW=150;
  if(t>=T_ESTRELA&&t<T_VOO1+.02){
    const k=volta(cl((t-T_ESTRELA)/.55)),v=vaivem(cl((t-T_VOO0)/(T_VOO1-T_VOO0)));
    const x=SX+(${CER.x}-SX)*v,y=SY+(${CER.y}-SY)*v,w=(SW+(${CER.w}-SW)*v)*Math.max(.01,k),h=w*713/764;
    const fl=Math.exp(-Math.pow((t-T_ESTRELA-.12)/.18,2));
    luzRedonda(c,x,y,w*1.5,'255,210,140',.32+.5*fl);
    if(fl>.02){c.save();c.translate(x,y);for(let i=0;i<12;i++){c.rotate(Math.PI/6);const gg=c.createLinearGradient(0,0,0,-w*2.2);gg.addColorStop(0,'rgba(255,236,200,'+.45*fl+')');gg.addColorStop(1,'rgba(255,236,200,0)');c.fillStyle=gg;c.fillRect(-2,-w*2.2,4,w*2.2);}c.restore();}
    c.globalCompositeOperation='source-over';c.drawImage(CEREBRO,x-w/2,y-h/2,w,h);c.globalCompositeOperation='lighter';
    c.globalAlpha=.35+.4*fl;c.drawImage(CEREBRO,x-w/2,y-h/2,w,h);c.globalAlpha=1;}
  // Logo: o cérebro já está no lugar; o resto aparece com uma varredura de luz.
  if(t>=T_VOO1){const k=sai(cl((t-T_VOO1)/(T_LOGO1-T_VOO1))),x0=${LX + CER.w},x1=${LX + LW + 10},xe=x0+(x1-x0)*k;
    luzRedonda(c,540,${LY + LH / 2},620,'220,165,90',.14*k);
    c.globalCompositeOperation='source-over';c.save();c.beginPath();c.rect(0,0,xe,H);c.clip();c.drawImage(LOGO,${LX},${LY},${LW},${LH});c.restore();
    c.globalCompositeOperation='lighter';
    if(k<1){const gg=c.createLinearGradient(xe-70,0,xe+20,0);gg.addColorStop(0,'rgba(255,236,200,0)');gg.addColorStop(.8,'rgba(255,240,210,.85)');gg.addColorStop(1,'rgba(255,240,210,0)');c.fillStyle=gg;c.fillRect(xe-70,${LY - 30},90,${LH + 60});}
    const sh=cl((t-12.3)/1.0);if(sh>0&&sh<1){c.save();c.beginPath();c.rect(${LX},${LY},${LW},${LH});c.clip();const xs=${LX - 200}+(${LW + 400})*sh;const gs=c.createLinearGradient(xs-90,0,xs+90,0);gs.addColorStop(0,'rgba(255,245,220,0)');gs.addColorStop(.5,'rgba(255,245,220,.28)');gs.addColorStop(1,'rgba(255,245,220,0)');c.fillStyle=gs;c.fillRect(xs-90,${LY},180,${LH});c.restore();}}
  c.globalCompositeOperation='source-over';
  // Vinheta nas bordas.
  g=c.createRadialGradient(540,960,520,540,960,1250);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=g;c.fillRect(0,0,W,H);
  const entra=(id,a,d,dy,sai_=null)=>{let k=sai(cl((t-a)/d));if(sai_!==null)k*=1-cl((t-sai_)/.6);const el=document.getElementById(id);el.style.opacity=k;el.style.transform='translateY('+(dy*(1-Math.min(1,sai(cl((t-a)/d)))))+'px)';el.style.filter='blur('+(8*(1-sai(cl((t-a)/d))))+'px)';};
  entra('frase',T_FRASE,1.0,24,T_DESFAZ);entra('feliz',T_FELIZ,1.0,22);entra('sub',T_SUB,.9,14);
};
const DUR_=${DUR};
</script></body></html>`;

(async () => {
  const previa = process.argv[2] === 'previa';
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  await pg.setContent(html);
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate(() => window.preparar());
  if (erros.length) { console.error(erros.join('\n')); await b.close(); process.exit(1); }
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  if (previa) {
    const tempos = (process.argv[3] || '0,0.8,2.2,3.6,5.2,7,9.8,10.6,11.4,13.4').split(',').map(Number);
    for (const t of tempos) {
      await pg.evaluate((x) => window.desenhar(x), t);
      await pg.screenshot({ path: path.join(DIR, 'png', `q-${String(t).replace('.', '_')}s.png`) });
    }
    await b.close();
    if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
    console.log('ok:', tempos.join(' '));
    return;
  }
  const tmp = path.join(DIR, 'png', 'quadros');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  for (let i = 0; i < Math.round(DUR * QPS); i++) {
    await pg.evaluate((x) => window.desenhar(x), i / QPS);
    await pg.screenshot({ path: path.join(tmp, `q${String(i).padStart(4, '0')}.png`) });
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  // Som: a trilha de Natal, com sininhos quando a estrela acende e quando o logo se completa.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-2.6*(t-${t0}))*gte(t,${t0})`;
  const sinos = [sino(4.75, 1568, 0.07), sino(4.82, 2093, 0.05), sino(10.8, 1047, 0.06), sino(10.86, 1319, 0.05), sino(10.92, 1568, 0.05)].join('+');
  const trilha = path.join(DIR, 'cenas', 'trilha.mp3');
  const entradas = ['-framerate', String(QPS), '-i', path.join(tmp, 'q%04d.png'), '-f', 'lavfi', '-i', `aevalsrc='${sinos}|${sinos}':s=48000:d=${DUR}`];
  let mistura = '[1:a]aecho=0.8:0.6:60|120:0.25|0.15[a]';
  if (fs.existsSync(trilha)) {
    entradas.push('-i', trilha);
    mistura = `[1:a]aecho=0.8:0.6:60|120:0.25|0.15[s];[2:a]aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=11,apad[m];[s][m]amix=inputs=2:normalize=0,afade=t=out:st=${DUR - 0.8}:d=0.8[a]`;
  } else console.warn('sem cenas/trilha.mp3: o vídeo sai só com os sininhos');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const saida = path.join(DIR, 'mp4', 'educ-natal-clientes.mp4');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...entradas, '-filter_complex', `[0:v]format=yuv420p[v];${mistura}`,
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', '-t', String(DUR), saida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('ok:', saida);
})();
