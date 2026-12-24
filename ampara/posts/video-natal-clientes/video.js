// Vídeo de Natal da AmparA para mandar aos clientes pelo WhatsApp (24/12/2026).
// Mesmo modelo do vídeo da Educ (educ/posts/video-natal-clientes), a partir da referência que a Andréa mandou:
// árvore de Natal de fitas de luz dourada, símbolo da marca como estrela, frase curta e logo com "Feliz Natal.".
// O que acontece (vertical 1080x1920, 13,5 s):
//   0,0 s   fundo escuro quente com poeira dourada; um ponto de luz desenha um "colo" (uma curva que sustenta) na base;
//   0,9 s   a luz sobe em espiral e forma a árvore de guirlandas com pérolas;
//   4,6 s   no topo, a luz desenha o símbolo da AmparA (o arco com a travessa), no traço exato do logo oficial;
//   5,8 s   "Todo Natal é feito de amparo.";
//   9,3 s   a árvore se desfaz em luz; o símbolo desce para o lugar dele no logo e o resto do logo se revela;
//   11,4 s  "Feliz Natal." e "AO SEU LADO EM 2027".
// Logo oficial da AmparA (ampara/assets/ampara.svg, do Drive), nas cores dele, sem IA e sem redesenho.
// O símbolo-estrela usa a mesma geometria do arquivo (caminho do arco e linha da travessa, mesmas espessuras e cor).
// Música: cenas/trilha.mp3 (ElevenLabs Music v2.5, Natal com harpa, celesta, piano e cordas), com sininhos sintetizados.
//
// Uso:
//   node video.js previa [tempos]  -> png/q-<t>s.png
//   node video.js                  -> mp4/ampara-natal-clientes.mp4 (1080x1920, 30 qps, com som)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(path.join(ASSETS, f)).toString('base64')}`;
const DUR = 13.5;
const QPS = 30;

// Logo: viewBox 15 80 1316 274. O símbolo (arco) ocupa x 66 a 194 e y 154 a 296 do viewBox; centro (130, 225).
const LW = 900, LH = LW * 274 / 1316, LX = (1080 - LW) / 2, LY = 860 - LH / 2;
const KL = LW / 1316;
const SIM = { x: LX + (130 - 15) * KL, y: LY + (225 - 80) * KL, s: KL };

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Montserrat;src:url(${b64('montserrat-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:Cormorant;src:url(${b64('cormorant-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 700}
@font-face{font-family:Cormorant;src:url(${b64('cormorant-italic-latin.woff2', 'font/woff2')}) format('woff2');font-weight:300 700;font-style:italic}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;overflow:hidden;position:relative;background:#0c0804;color:#F5F0E8;font-family:Montserrat,sans-serif}
#camera{position:absolute;inset:0;transform-origin:50% 48%}
canvas{position:absolute;inset:0}
.ouro{background:linear-gradient(100deg,#B8860B 0%,#F5D06A 30%,#EAB308 52%,#FBE7A1 72%,#C79206 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
#frase{position:absolute;left:0;right:0;top:1585px;text-align:center;font-family:Cormorant,serif;font-weight:400;font-size:88px;line-height:1.08;letter-spacing:-.5px}
#frase i{font-style:italic;font-weight:500}
#feliz{position:absolute;left:0;right:0;top:${LY + LH + 90}px;text-align:center;font-family:Cormorant,serif;font-style:italic;font-weight:500;font-size:112px;line-height:1.1}
#sub{position:absolute;left:0;right:0;top:${LY + LH + 244}px;text-align:center;font-size:30px;font-weight:400;letter-spacing:.46em;color:#E9DFC9}
</style></head><body>
<div id="camera">
<canvas id="cena" width="1080" height="1920"></canvas>
<p id="frase">Todo Natal é feito<br>de <i class="ouro">amparo.</i></p>
<p id="feliz"><span class="ouro">Feliz Natal.</span></p>
<p id="sub">AO SEU LADO EM 2027</p>
</div>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1920,R=rng(2512),DUR_=${DUR};
const cl=x=>Math.max(0,Math.min(1,x)), sai=x=>1-Math.pow(1-x,3), vaivem=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const T0=.12,T_COLO=.9,T_ARV=4.6,T_ARCO=5.25,T_BARRA=5.5,T_FRASE=5.8,T_DESFAZ=9.3,T_VOO0=9.85,T_VOO1=10.8,T_LOGO1=11.6,T_FELIZ=11.4,T_SUB=11.85;
// Árvore: espiral cônica de guirlandas (a fita cai entre as pérolas), sobre um "colo" de luz na base.
const CX=540,YB=1290,YT=470,RB=372,TI=.2,VOLTAS=6.5,F0=Math.PI/2,GOMOS=6;
function helice(u){const th=F0+u*VOLTAS*Math.PI*2,r=RB*Math.pow(1-u,.95)+16*u,yc=YB-u*(YB-YT),fr=((th-F0)/(Math.PI*2/GOMOS))%1,
  cai=(30*r/RB)*Math.sin(Math.PI*fr)*Math.pow(Math.abs(Math.cos(th)),.7)*(Math.cos(th)>0?1:.5);return{x:CX+r*Math.sin(th),y:yc+r*TI*Math.cos(th)+cai,z:Math.cos(th),u};}
// Símbolo da AmparA, na geometria do ampara.svg (coordenadas do viewBox, centro em 130,225).
function bez(p0,p1,p2,p3,t){const m=1-t;return m*m*m*p0+3*m*m*t*p1+3*m*t*t*p2+t*t*t*p3;}
const ARCO=[];for(let i=0;i<=20;i++)ARCO.push([73.3,288.75-84*i/20]);
for(let i=1;i<=40;i++){const t=i/40;ARCO.push([bez(73.3,73.3,186.7,186.7,t),bez(204.75,147,147,204.75,t)]);}
for(let i=1;i<=20;i++)ARCO.push([186.7,204.75+84*i/20]);
let la=0;ARCO.forEach((p,i)=>{if(i)la+=Math.hypot(p[0]-ARCO[i-1][0],p[1]-ARCO[i-1][1]);p[2]=la;});
const SS=1.15,SX=540,SY=YT-112; // estrela no topo
const pts=[];
for(let i=0;i<=60;i++){const k=i/60;pts.push({x:CX-RB*1.08+RB*2.08*k,y:YB+22+78*Math.sin(Math.PI*k)-22*k,z:1,u:-1});}
const NCOLO=pts.length;
for(let i=1;i<=2400;i++)pts.push(helice(i/2400));
const fim=pts[pts.length-1],ini={x:SX+(73.3-130)*SS,y:SY+(288.75-225)*SS};
for(let i=1;i<=20;i++){const k=i/20;pts.push({x:fim.x+(ini.x-fim.x)*k,y:fim.y+(ini.y-fim.y)*k,z:1,u:1});}
let s=0;pts.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.s=s;});
const LCOLO=pts[NCOLO-1].s,LTOT=s;
function alcance(t){
  if(t<T0)return 4;
  if(t<T_COLO)return 4+(LCOLO-4)*sai(cl((t-T0)/(T_COLO-T0)))*.999;
  const k=cl((t-T_COLO)/(T_ARV-T_COLO));return LCOLO+(LTOT-LCOLO)*(1-Math.pow(1-k,1.6));}
function indice(sv){let lo=0,hi=pts.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(pts[m].s<=sv)lo=m;else hi=m-1;}return lo;}
const perolas=[],NG=Math.round(VOLTAS*GOMOS);
for(let k=1;k<NG;k++){const u=k/NG;const p=helice(u);if(p.z>-.55)perolas.push({...p,f:R()*6.28,i:NCOLO+Math.round(u*2400),g:1});}
for(let k=0;k<150;k++){const u=.02+R()*.96;const p=helice(u);if(p.z>-.2)perolas.push({...p,y:p.y+(R()-.5)*10,f:R()*6.28,i:NCOLO+Math.round(u*2400),g:.6});}
for(let k=1;k<8;k++){const i=Math.round(NCOLO*k/8);perolas.push({...pts[i],f:R()*6.28,i,g:.8});}
perolas.forEach(p=>p.s=pts[p.i].s);
const faiscas=[...Array(260)].map(()=>{const tb=T0+R()*(T_ARV-T0),a=R()*6.28,v=60+R()*220;return{tb,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,vida:.35+R()*.6};});
faiscas.forEach(f=>{const p=pts[indice(alcance(f.tb))];f.x=p.x;f.y=p.y;});
const sobe=[...Array(420)].map(()=>{const i=Math.floor(R()*pts.length),p=pts[i],uu=p.u<0?-.05:p.u;return{x:p.x,y:p.y,tb:T_DESFAZ+(uu+.05)/1.05*1.0,vx:(R()-.5)*60,vy:-(90+R()*220),vida:.7+R()*.9,r:1+R()*2.4};});
const poeira=[...Array(150)].map(()=>({x:R()*W,y:R()*H,z:.25+R()*.75,f:R()*6.28,v:8+R()*22}));
const bokeh=[...Array(18)].map(()=>({x:R()*W,y:R()*H,r:50+R()*140,a:.02+R()*.05,f:R()*6.28}));
let LOGO;
const cena=document.getElementById('cena').getContext('2d');
const brilho=document.createElement('canvas');brilho.width=W;brilho.height=H;const bc=brilho.getContext('2d');
window.preparar=async function(){LOGO=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src='${b64('ampara.svg', 'image/svg+xml')}';});};
function luzRedonda(c,x,y,r,cor,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+cor+','+a+')');g.addColorStop(1,'rgba('+cor+',0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,6.28);c.fill();}
function fita(c,ate,corte,t){
  const camadas=[[22,'205,150,60',.07],[9,'238,196,110',.28],[3.6,'255,246,220',.95]];
  c.lineCap='round';
  for(const [lw,cor,al] of camadas){
    for(let i=1;i<=ate;i++){const a=pts[i-1],b=pts[i];const z=(a.z+b.z)/2,frente=.5+.5*z;
      let f=1;if(corte!==null){const uu=b.u<0?-.05:b.u;f=cl((uu-corte)/.06);if(f<=0)continue;}
      const onda=b.u<0?0:Math.exp(-Math.pow((b.u-((t-T_ARV)*.32%1.3-.15))/.05,2))*(t>T_ARV?1:0);
      c.strokeStyle='rgba('+cor+','+Math.min(1,al*(.16+.84*frente)*(1+.9*onda)*f)+')';c.lineWidth=lw*(.55+.45*frente);
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}}}
// Desenha o símbolo (arco até a fração pa, travessa até pb) com centro x,y e escala k; brilho g de 0 a 1.
function simbolo(c,x,y,k,pa,pb,g){
  c.save();c.translate(x,y);c.scale(k,k);c.translate(-130,-225);c.lineCap='round';c.lineJoin='round';
  const ate=pa*la,caminho=new Path2D();let cab=ARCO[0];caminho.moveTo(ARCO[0][0],ARCO[0][1]);
  for(let i=1;i<ARCO.length;i++){const a=ARCO[i-1],b=ARCO[i];if(b[2]<=ate){caminho.lineTo(b[0],b[1]);cab=b;}else{const f=(ate-a[2])/(b[2]-a[2]);if(f>0){cab=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];caminho.lineTo(cab[0],cab[1]);}break;}}
  const barra=new Path2D();barra.moveTo(96.4,243.6);barra.lineTo(96.4+67.2*pb,243.6);
  if(g>0){c.globalCompositeOperation='lighter';for(const [w,a] of [[60,.06],[34,.12],[22,.22]]){c.strokeStyle='rgba(250,200,70,'+a*g+')';c.lineWidth=w;c.stroke(caminho);if(pb>0)c.stroke(barra);}c.globalCompositeOperation='source-over';}
  c.strokeStyle='#EAB308';c.lineWidth=14.7;if(pa>0)c.stroke(caminho);c.lineWidth=11.55;if(pb>0)c.stroke(barra);
  if(g>0){c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,246,210,'+.55*g+')';c.lineWidth=4;if(pa>0)c.stroke(caminho);if(pb>0)c.stroke(barra);c.globalCompositeOperation='source-over';}
  c.restore();return [x+(cab[0]-130)*k,y+(cab[1]-225)*k];}
window.desenhar=function(t){
  document.getElementById('camera').style.transform='scale('+(1+.035*t/DUR_)+')';
  const c=cena;c.globalCompositeOperation='source-over';
  let g=c.createRadialGradient(540,900,0,540,900,1250);g.addColorStop(0,'#3a2812');g.addColorStop(.45,'#1c1309');g.addColorStop(1,'#0a0603');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';
  for(const b of bokeh){luzRedonda(c,b.x+Math.sin(t*.3+b.f)*12,b.y,b.r,'230,180,90',b.a*(.7+.3*Math.sin(t+b.f)));}
  const formada=cl((t-T_COLO)/(T_ARV-T_COLO)),desfeita=cl((t-T_DESFAZ)/1.3);
  luzRedonda(c,540,960,760,'200,140,55',.16*formada*(1-desfeita)+.05);
  for(const p of poeira){const x=p.x+Math.sin(t*.4+p.f)*18*p.z,y=((p.y-p.v*t*p.z)%H+H)%H;
    c.fillStyle='rgba(255,226,160,'+((.18+.35*p.z)*(.55+.45*Math.sin(t*2.2+p.f)))+')';c.beginPath();c.arc(x,y,.7+1.8*p.z,0,6.28);c.fill();}
  bc.clearRect(0,0,W,H);bc.globalCompositeOperation='lighter';
  const ate=indice(alcance(t)),corte=t>T_DESFAZ?-.06+1.12*cl((t-T_DESFAZ)/1.0):null;
  if(!(corte!==null&&corte>1.05))fita(bc,ate,corte,t);
  for(const p of perolas){if(p.i>ate)continue;let f=cl((alcance(t)-p.s)/60);if(corte!==null)f*=cl(((p.u<0?-.05:p.u)-corte)/.06);if(f<=0)continue;
    const tw=.6+.4*Math.sin(t*4+p.f),fr=(.5+.5*p.z)*p.g;luzRedonda(bc,p.x,p.y,34*fr,'255,214,140',.6*f*tw);luzRedonda(bc,p.x,p.y,10*fr,'255,252,240',(p.g<1?.75*tw:.95)*f);}
  if(t<T_ARV+.02){const h=pts[ate];luzRedonda(bc,h.x,h.y,70,'255,220,150',.55);luzRedonda(bc,h.x,h.y,16,'255,255,250',1);}
  for(const f of faiscas){const d=t-f.tb;if(d<0||d>f.vida)continue;const k=d/f.vida,x=f.x+f.vx*d,y=f.y+f.vy*d+260*d*d;
    bc.strokeStyle='rgba(255,230,170,'+(1-k)+')';bc.lineWidth=1.6;bc.beginPath();bc.moveTo(x,y);bc.lineTo(x-f.vx*.035,y-(f.vy+520*d)*.035);bc.stroke();}
  for(const p of sobe){const d=t-p.tb;if(d<0||d>p.vida)continue;const k=d/p.vida;luzRedonda(bc,p.x+p.vx*d+Math.sin(d*5+p.x)*6,p.y+p.vy*d,p.r*4,'255,220,150',.5*(1-k));}
  c.drawImage(brilho,0,0);
  // Estrela: a luz desenha o símbolo da AmparA no topo; depois ele desce para o lugar dele no logo.
  if(t>=T_ARV&&t<T_VOO1+.02){
    const pa=sai(cl((t-T_ARV)/(T_ARCO-T_ARV))),pb=sai(cl((t-T_ARCO)/(T_BARRA-T_ARCO))),v=vaivem(cl((t-T_VOO0)/(T_VOO1-T_VOO0)));
    const x=SX+(${SIM.x}-SX)*v,y=SY+(${SIM.y}-SY)*v,k=SS+(${SIM.s}-SS)*v;
    const fl=Math.exp(-Math.pow((t-T_BARRA-.08)/.2,2)),acesa=cl((t-T_ARV)/.3);
    c.globalCompositeOperation='lighter';luzRedonda(c,x,y,190*k,'255,205,110',(.22+.5*fl)*acesa);
    if(fl>.02){c.save();c.translate(x,y);for(let i=0;i<12;i++){c.rotate(Math.PI/6);const gg=c.createLinearGradient(0,0,0,-300*k);gg.addColorStop(0,'rgba(255,236,190,'+.45*fl+')');gg.addColorStop(1,'rgba(255,236,190,0)');c.fillStyle=gg;c.fillRect(-2,-300*k,4,300*k);}c.restore();}
    c.globalCompositeOperation='source-over';
    const cab=simbolo(c,x,y,k,pa,pb,1-.6*v);
    if(t<T_BARRA+.05){c.globalCompositeOperation='lighter';const hx=t<T_ARCO?cab[0]:x+(96.4+67.2*pb-130)*k,hy=t<T_ARCO?cab[1]:y+(243.6-225)*k;luzRedonda(c,hx,hy,60,'255,220,150',.6);luzRedonda(c,hx,hy,14,'255,255,250',1);c.globalCompositeOperation='source-over';}}
  // Logo oficial: o símbolo já está no lugar; o resto aparece com uma varredura de luz.
  if(t>=T_VOO1){const k=sai(cl((t-T_VOO1)/(T_LOGO1-T_VOO1))),x0=${LX + (200 - 15) * KL},x1=${LX + LW + 10},xe=x0+(x1-x0)*k;
    c.globalCompositeOperation='lighter';luzRedonda(c,540,${LY + LH / 2},640,'220,160,70',.13*k);c.globalCompositeOperation='source-over';
    c.save();c.beginPath();c.rect(0,0,xe,H);c.clip();c.drawImage(LOGO,${LX},${LY},${LW},${LH});c.restore();
    c.globalCompositeOperation='lighter';
    if(k<1){const gg=c.createLinearGradient(xe-70,0,xe+20,0);gg.addColorStop(0,'rgba(255,236,190,0)');gg.addColorStop(.8,'rgba(255,240,200,.85)');gg.addColorStop(1,'rgba(255,240,200,0)');c.fillStyle=gg;c.fillRect(xe-70,${LY - 20},90,${LH + 40});}
    const sh=cl((t-12.3)/1.0);if(sh>0&&sh<1){c.save();c.beginPath();c.rect(${LX},${LY},${LW},${LH});c.clip();const xs=${LX - 200}+(${LW + 400})*sh;const gs=c.createLinearGradient(xs-90,0,xs+90,0);gs.addColorStop(0,'rgba(255,245,215,0)');gs.addColorStop(.5,'rgba(255,245,215,.22)');gs.addColorStop(1,'rgba(255,245,215,0)');c.fillStyle=gs;c.fillRect(xs-90,${LY},180,${LH});c.restore();}
    c.globalCompositeOperation='source-over';}
  g=c.createRadialGradient(540,960,520,540,960,1250);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=g;c.fillRect(0,0,W,H);
  const entra=(id,a,d,dy,saida=null)=>{const e=sai(cl((t-a)/d));let k=e;if(saida!==null)k*=1-cl((t-saida)/.6);const el=document.getElementById(id);el.style.opacity=k;el.style.transform='translateY('+(dy*(1-e))+'px)';el.style.filter='blur('+(8*(1-e))+'px)';};
  entra('frase',T_FRASE,1.0,24,T_DESFAZ);entra('feliz',T_FELIZ,1.0,22);entra('sub',T_SUB,.9,14);
};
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
    const tempos = (process.argv[3] || '0.6,2.6,4.9,5.4,7,10.2,10.9,13.4').split(',').map(Number);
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
  // Som: a trilha de Natal, com sininhos quando o símbolo se completa no topo e quando o logo se completa.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-2.6*(t-${t0}))*gte(t,${t0})`;
  const sinos = [sino(5.5, 1568, 0.07), sino(5.57, 2093, 0.05), sino(10.8, 1047, 0.06), sino(10.86, 1319, 0.05), sino(10.92, 1568, 0.05)].join('+');
  const trilha = path.join(DIR, 'cenas', 'trilha.mp3');
  const entradas = ['-framerate', String(QPS), '-i', path.join(tmp, 'q%04d.png'), '-f', 'lavfi', '-i', `aevalsrc='${sinos}|${sinos}':s=48000:d=${DUR}`];
  let mistura = '[1:a]aecho=0.8:0.6:60|120:0.25|0.15[a]';
  if (fs.existsSync(trilha)) {
    entradas.push('-i', trilha);
    mistura = `[1:a]aecho=0.8:0.6:60|120:0.25|0.15[s];[2:a]aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=11,apad[m];[s][m]amix=inputs=2:normalize=0,afade=t=out:st=${DUR - 0.8}:d=0.8[a]`;
  } else console.warn('sem cenas/trilha.mp3: o vídeo sai só com os sininhos');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const saida = path.join(DIR, 'mp4', 'ampara-natal-clientes.mp4');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...entradas, '-filter_complex', `[0:v]format=yuv420p[v];${mistura}`,
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', '-t', String(DUR), saida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('ok:', saida);
})();
