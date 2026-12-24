// Vinheta do Grupo Vértice (slide 6 do carrossel de Natal "Conquistas de 2026" do @rodasemvoce): "a luz de 2027".
// Pedidos da Andréa em 24/12: sem começo escuro, o logo girando em 3D, um gorro como o da vinheta da Educ,
// e depois "deixe cinematográfica e coloque algo de luz como se fosse 2027".
// O que acontece em 6 s, com a câmera se aproximando devagar o tempo todo:
//   0,0 s  abre no último quadro do slide 5 (continuidade, sem tela preta); um clarão dourado e um feixe de luz
//          horizontal (flare anamórfico) atravessam a tela e revelam a marca, grande e no centro, dando uma volta em 3D;
//   2,0 s  o gorro da Educ (assets/gorro-natal.png) cai no ponto do alto do símbolo, com faíscas douradas;
//   2,65 s a marca sobe para dar lugar ao "2027", escrito com luz grossa, como estrelinha de Ano Novo, soltando faíscas;
//   4,45 s o 2027 acende, o amanhecer sobe e entram "Feliz Natal." e "UM ANO DE CONQUISTAS".
// Ajustes da Andréa (24/12, 17h36): sem a pausa preta antes da vinheta, 2027 mais grosso e maior, marca maior e centralizada,
// e som com continuidade (a música do carrossel segue no mesmo volume).
// Logo oficial do Grupo Vértice (assets/vertice-lockup-vertical.png, do Drive), sem IA e sem mudar a cor: o símbolo
// (assets/vertice-simbolo-recorte.png, com folga para a sombra) e o nome (assets/vertice-nome-recorte.png) são recortes dele;
// assets/vertice-simbolo-solido.png é o mesmo símbolo sem a sombra suave, usado nas camadas da espessura do 3D.
// Tudo desenhado aqui, quadro a quadro. Som: whoosh, estalos de estrelinha e sininhos sintetizados pelo ffmpeg,
// sobre o fim da trilha do carrossel.
//
// Uso:
//   node vinheta.js previa [tempos]  -> png/vinheta-<t>s.png (padrão 0, 0.3, 0.6, 1.5, 2.4, 3, 3.8, 4.8, 5.9)
//   node vinheta.js                  -> mp4/slide-6.mp4 (6 s, 1080x1350, 30 qps, com som)
//   node vinheta.js som              -> troca só o som de mp4/slide-6.mp4 já pronto (depois de node montar.js som)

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
const INICIO_TRILHA = 1.3; // igual ao montar.js
const SIMB = b64(A('vertice-simbolo-recorte.png'), 'image/png');
const SOLIDO = b64(A('vertice-simbolo-solido.png'), 'image/png');
const NOME = b64(A('vertice-nome-recorte.png'), 'image/png');
const GORRO = b64(A('gorro-natal.png'), 'image/png');

// Lockup: o símbolo ocupa 680x859 do recorte (780x959, com 50 px de folga); o nome tem 1038x289 e começa 264 px abaixo do símbolo.
const K = 290 / 680;
const SW = 680 * K, SH = 859 * K, SX = (1080 - SW) / 2, SY = 212; // SY: posição final, depois que a marca sobe
const PAD = 50 * K, IW = 780 * K, IH = 959 * K, IX = SX - PAD, IY = SY - PAD;
const NW = 1038 * K, NH = 289 * K, NX = (1080 - NW) / 2, NY = SY + SH + 264 * K;
const PX = PAD + 339.5 * K, PY = PAD + 32.5 * K, PR = 33 * K; // ponto do alto do símbolo, no recorte
const GW = 370 * K, GH = GW * 497 / 560; // gorro 560x497, aba a 41,5% x 95%
const CAMADAS = 16;
// "2027" escrito com luz: cada algarismo é um traço contínuo numa caixa de 100x160, desenhado em escala E.
const E = 1.5, DX = 122, D0 = (1080 - (3 * DX + 100) * E) / 2, DY = NY + NH + 56;
const DIGITOS = [
  'M 12 44 C 12 18, 32 4, 54 4 C 77 4, 92 20, 92 42 C 92 62, 80 76, 62 92 L 10 156 L 94 156',
  'M 52 4 C 82 4, 96 36, 96 80 C 96 124, 82 156, 52 156 C 22 156, 8 124, 8 80 C 8 36, 22 4, 52 4',
  'M 12 44 C 12 18, 32 4, 54 4 C 77 4, 92 20, 92 42 C 92 62, 80 76, 62 92 L 10 156 L 94 156',
  'M 8 6 L 94 6 L 42 156',
];
const TXT_Y = DY + 160 * E + 44;
// A marca (símbolo, gorro e nome) começa 12% maior e no centro da tela, e sobe até a posição final para dar lugar ao 2027.
const TOPO = SY - 261 * K, BASE = NY + NH, OY = (TOPO + BASE) / 2, DY0 = 725 - OY, S0 = 1.12;
// Último quadro do slide 5 (mp4/slide-5.mp4, do montar.js): a vinheta começa nele, para a troca de slide não ter pausa.
const ULTIMO = path.join(DIR, 'png', 'ultimo-5.png');
const SLIDE5 = path.join(DIR, 'mp4', 'slide-5.mp4');
if (fs.existsSync(SLIDE5)) {
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-sseof', '-0.1', '-i', SLIDE5, '-update', '1', '-frames:v', '1', ULTIMO]);
} else console.warn('sem mp4/slide-5.mp4 (rode node montar.js antes): a vinheta começa direto na marca');
const ANTES = fs.existsSync(ULTIMO) ? b64(ULTIMO, 'image/png') : '';

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(FONTE, 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;color:#fff;font-family:Inter,sans-serif;background:#05080f}
#camera{position:absolute;inset:0;transform-origin:50% 42%}
#marca{position:absolute;inset:0;transform-origin:540px ${OY}px}
#antes{position:absolute;left:0;top:0;width:1080px;height:1350px}
canvas{position:absolute;inset:0}
#palco{position:absolute;left:${IX}px;top:${IY}px;width:${IW}px;height:${IH}px;perspective:1400px;perspective-origin:50% 40%}
#sim{position:absolute;inset:0;transform-style:preserve-3d}
#sim .camada,#sim .face{position:absolute;left:0;top:0;width:${IW}px;height:${IH}px;backface-visibility:visible}
#sim .face{-webkit-mask:url(${SIMB}) center/contain no-repeat;mask:url(${SIMB}) center/contain no-repeat;
  background:linear-gradient(100deg,rgba(255,255,255,0) 42%,rgba(255,250,235,.75) 50%,rgba(255,255,255,0) 58%);background-size:300% 100%;background-repeat:no-repeat}
#gorro{position:absolute;width:${GW}px;height:${GH}px;left:${PX - 0.415 * GW}px;top:${PY + 0.55 * PR - 0.95 * GH}px;transform-origin:41.5% 95%;
  filter:drop-shadow(0 8px 10px rgba(4,6,12,.6)) drop-shadow(0 2px 3px rgba(4,6,12,.5))}
#nome{position:absolute;left:${NX}px;top:${NY}px;width:${NW}px;height:${NH}px;background:url(${NOME}) center/contain no-repeat}
#feliz{position:absolute;left:0;right:0;top:${TXT_Y}px;text-align:center;font-size:80px;line-height:1;font-weight:300;letter-spacing:-1.6px;
  text-shadow:0 0 30px rgba(255,214,150,.35),0 4px 24px rgba(0,0,0,.6)}
#feliz b{font-weight:800}
#feliz i{font-style:normal;color:#00c87a}
#sub{position:absolute;left:0;right:0;top:${TXT_Y + 104}px;text-align:center;font-size:24px;font-weight:500;letter-spacing:.42em;color:#F1E2C2;
  text-shadow:0 2px 14px rgba(0,0,0,.6)}
.arroba{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;letter-spacing:.2px;opacity:.92;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.conta{position:absolute;top:32px;right:40px;font-size:27px;font-weight:600;padding:11px 20px;border-radius:999px;background:rgba(255,255,255,.1)}
</style></head><body>
<div id="camera">
<canvas id="fundo" width="1080" height="1350"></canvas>
<div id="marca"><div id="palco"><div id="sim">
${Array.from({ length: CAMADAS }, (_, i) => `<img class="camada lado" data-z="${-(i + 1)}" src="${SOLIDO}" alt="">`).join('')}
<img class="camada" id="frente" src="${SIMB}" alt=""><div class="face" id="sheen"></div>
<img id="gorro" src="${GORRO}" alt="">
</div></div>
<div id="nome"></div></div>
<canvas id="luz" width="1080" height="1350"></canvas>
<p id="feliz">Feliz <b>Natal</b><i>.</i></p>
<p id="sub">UM ANO DE CONQUISTAS</p>
</div>
<canvas id="grao" width="1080" height="1350"></canvas>
<p class="arroba">@grupo.verticegestao</p><span class="conta">6/6</span>
${ANTES ? `<img id="antes" src="${ANTES}" alt="">` : ''}<canvas id="flash" width="1080" height="1350"></canvas>
<svg width="0" height="0" style="position:absolute">${DIGITOS.map((d, i) => `<path id="d${i}" d="${d}"/>`).join('')}</svg>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const W=1080,H=1350,R=rng(2027);
const cl=(x)=>Math.max(0,Math.min(1,x));
const sai=(x)=>1-Math.pow(1-x,3);
const vaivem=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const T_GIRO=2.0,T_QUEDA=2.0,T_POUSO=2.5,T_SOBE=2.65,DUR_SOBE=.8,T_ESC=3.15,DUR_ESC=1.25,T_ACENDE=4.45;
const LX0=${SX + SW / 2},LY0=${SY + SH * 0.45};let LX=LX0,LY=LY0; // fonte de luz atrás do símbolo (acompanha a marca)
const BX0=${IX + PX},BY0=${IY + PY};let BX=BX0,BY=BY0;   // ponto do alto (pouso do gorro)
const OY=${OY},DY0=${DY0},S0=${S0};
const NUM_CX=540,NUM_CY=${DY + 80 * E};
// Amostra os 4 algarismos em pontos de tela, na ordem em que são escritos.
const pts=[];let total=0;
for(let i=0;i<4;i++){const p=document.getElementById('d'+i),L=p.getTotalLength(),n=Math.ceil(L/2.5);
  for(let k=0;k<=n;k++){const q=p.getPointAtLength(L*k/n);const x=${D0}+i*${DX * E}+q.x*${E},y=${DY}+q.y*${E};
    const ant=pts[pts.length-1];if(ant&&k>0)total+=Math.hypot(x-ant.x,y-ant.y);pts.push({x,y,s:total,dig:i,ini:k===0});}}
function cabeca(p){const alvo=p*total;let lo=0,hi=pts.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(pts[m].s<=alvo)lo=m;else hi=m-1;}return lo;}
const progresso=(t)=>vaivem(cl((t-T_ESC)/DUR_ESC))*.15+cl((t-T_ESC)/DUR_ESC)*.85;
// Faíscas da estrelinha: nascem na ponta do traço enquanto o 2027 é escrito.
const faiscas=[...Array(320)].map(()=>{const tb=T_ESC+R()*DUR_ESC,ang=R()*6.28,v=120+R()*420;return{tb,vx:Math.cos(ang)*v,vy:Math.sin(ang)*v-60,vida:.25+R()*.45,c:R()<.5?'255,236,190':'255,250,240'}});
faiscas.forEach(f=>{const h=pts[cabeca(progresso(f.tb))];f.x=h.x;f.y=h.y;});
const pouso=[...Array(70)].map(()=>{const ang=-Math.PI*(.1+.8*R()),v=160+R()*380;return{vx:Math.cos(ang)*v*(R()<.5?-1:1),vy:Math.sin(ang)*v,vida:.5+R()*.6}});
const poeira=[...Array(90)].map(()=>({x:R()*W,y:R()*H,z:.3+R()*.7,f:R()*6.28,v:6+R()*16}));
const bokeh=[...Array(16)].map(()=>({x:R()*W,y:H*.45+R()*H*.55,r:40+R()*110,a:.03+R()*.07,f:R()*6.28,q:R()<.6}));
const raios=[...Array(26)].map(()=>({a:R()*6.28,w:.02+R()*.06,l:520+R()*520,al:.05+R()*.1,v:(R()-.5)*.12}));
const graos=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=540;c.height=675;const g=c.getContext('2d'),im=g.createImageData(540,675);
  for(let i=0;i<im.data.length;i+=4){const v=R()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}g.putImageData(im,0,0);return c;});
const flashC=document.getElementById('flash').getContext('2d'),antes=document.getElementById('antes');
const fundo=document.getElementById('fundo').getContext('2d'),luz=document.getElementById('luz').getContext('2d'),grao=document.getElementById('grao').getContext('2d');
const raioC=document.createElement('canvas');raioC.width=W;raioC.height=H;const rc=raioC.getContext('2d');
const lados=[...document.querySelectorAll('.lado')];
lados.forEach((l,i)=>{l.style.transform='translateZ('+l.dataset.z+'px)';l.style.filter='brightness('+(0.6+0.14*(1-i/lados.length))+') saturate(.85)';});
document.getElementById('sheen').style.transform='translateZ(.6px)';
function flare(c,x,y,forca,cor){
  c.save();c.globalCompositeOperation='lighter';
  let g=c.createRadialGradient(x,y,0,x,y,90);g.addColorStop(0,'rgba(255,255,255,'+.9*forca+')');g.addColorStop(.3,'rgba('+cor+','+.35*forca+')');g.addColorStop(1,'rgba('+cor+',0)');
  c.fillStyle=g;c.beginPath();c.arc(x,y,90,0,6.28);c.fill();
  c.translate(x,y);c.scale(1,.028);g=c.createRadialGradient(0,0,0,0,0,760);g.addColorStop(0,'rgba(235,245,255,'+.95*forca+')');g.addColorStop(.25,'rgba(150,190,255,'+.4*forca+')');g.addColorStop(1,'rgba(120,160,255,0)');
  c.fillStyle=g;c.beginPath();c.arc(0,0,760,0,6.28);c.fill();c.restore();
  c.save();c.globalCompositeOperation='lighter';
  [[.45,26,.10],[.75,14,.14],[1.35,44,.06],[1.7,9,.18]].forEach(([k,r,a])=>{const gx=x+(540-x)*k*2,gy=y+(LY-y)*k*2;
    const gg=c.createRadialGradient(gx,gy,0,gx,gy,r);gg.addColorStop(0,'rgba(190,215,255,'+a*forca+')');gg.addColorStop(.7,'rgba(190,215,255,'+a*.6*forca+')');gg.addColorStop(1,'rgba(190,215,255,0)');
    c.fillStyle=gg;c.beginPath();c.arc(gx,gy,r,0,6.28);c.fill();});
  c.restore();}
window.desenhar=function(t){
  const acende=sai(cl((t-T_ACENDE)/.5)),flash=t>T_ACENDE?Math.exp(-(t-T_ACENDE)*4.5):0;
  // Marca: grande no centro e depois sobe; os pontos de luz acompanham.
  const sk=vaivem(cl((t-T_SOBE)/DUR_SOBE)),ms=S0+(1-S0)*sk,mdy=DY0*(1-sk);
  document.getElementById('marca').style.transform='translateY('+mdy+'px) scale('+ms+')';
  const M=(x,y)=>[540+(x-540)*ms,OY+(y-OY)*ms+mdy];[LX,LY]=M(LX0,LY0);[BX,BY]=M(BX0,BY0);
  // Abertura: o último quadro do slide 5 se desfaz num clarão dourado.
  if(antes)antes.style.opacity=1-sai(cl((t-.16)/.3));
  flashC.clearRect(0,0,W,H);
  const fl=Math.exp(-Math.pow((t-.32)/.17,2));
  if(fl>.003){flashC.globalCompositeOperation='lighter';
    let gf=flashC.createRadialGradient(540,640,0,540,640,900);gf.addColorStop(0,'rgba(255,246,225,'+.95*fl+')');gf.addColorStop(.5,'rgba(255,214,150,'+.6*fl+')');gf.addColorStop(1,'rgba(255,190,120,'+.35*fl+')');
    flashC.fillStyle=gf;flashC.fillRect(0,0,W,H);}
  if(t<1.3)flare(flashC,-300+t*1900,LY,.95*(1-cl((t-.9)/.4)),'255,220,170');
  // Câmera: aproximação lenta e contínua, com uma leve deriva.
  document.getElementById('camera').style.transform='scale('+(1+.055*t/6)+') translateY('+(-6*t/6)+'px)';
  // Céu: azul profundo em cima e um amanhecer dourado embaixo, que sobe quando o 2027 acende.
  const f=fundo;f.globalCompositeOperation='source-over';
  let g=f.createLinearGradient(0,0,0,H);g.addColorStop(0,'#060a14');g.addColorStop(.45,'#0d1a30');g.addColorStop(.78,'#1d2238');g.addColorStop(1,'#2a1f22');f.fillStyle=g;f.fillRect(0,0,W,H);
  const nasc=.55+.45*acende+.04*Math.sin(t*2);
  f.globalCompositeOperation='lighter';
  g=f.createRadialGradient(540,H+140,0,540,H+140,980);g.addColorStop(0,'rgba(255,196,120,'+.55*nasc+')');g.addColorStop(.35,'rgba(240,150,80,'+.22*nasc+')');g.addColorStop(1,'rgba(240,150,80,0)');
  f.fillStyle=g;f.fillRect(0,0,W,H);
  for(const b of bokeh){const a=b.a*(.7+.3*Math.sin(t*1.1+b.f))*(.8+.6*acende);const cor=b.q?'255,206,140':'180,200,240';const x=b.x+Math.sin(t*.3+b.f)*14;
    const gg=f.createRadialGradient(x,b.y,0,x,b.y,b.r);gg.addColorStop(0,'rgba('+cor+','+a+')');gg.addColorStop(.75,'rgba('+cor+','+a*.55+')');gg.addColorStop(1,'rgba('+cor+',0)');
    f.fillStyle=gg;f.beginPath();f.arc(x,b.y,b.r,0,6.28);f.fill();}
  // Raios de luz atrás do símbolo, girando devagar, com desfoque de volume.
  rc.clearRect(0,0,W,H);rc.globalCompositeOperation='lighter';
  for(const r of raios){const a=r.a+r.v*t;const al=r.al*(.75+.25*Math.sin(t*1.7+r.a*3))*(1+.6*acende);
    const gg=rc.createRadialGradient(LX,LY,0,LX,LY,r.l);gg.addColorStop(0,'rgba(220,232,255,'+al+')');gg.addColorStop(1,'rgba(220,232,255,0)');rc.fillStyle=gg;
    rc.beginPath();rc.moveTo(LX,LY);rc.arc(LX,LY,r.l,a-r.w/2,a+r.w/2);rc.closePath();rc.fill();}
  g=rc.createRadialGradient(LX,LY,0,LX,LY,260);g.addColorStop(0,'rgba(200,220,255,.30)');g.addColorStop(1,'rgba(200,220,255,0)');rc.fillStyle=g;rc.beginPath();rc.arc(LX,LY,260,0,6.28);rc.fill();
  f.filter='blur(7px)';f.drawImage(raioC,0,0);f.filter='none';
  f.globalCompositeOperation='source-over';
  // Símbolo: uma volta inteira em 3D, já visível no primeiro quadro; depois um balanço lento.
  let ry,rx;
  if(t<T_GIRO){const k=vaivem(t/T_GIRO);ry=-24+(360+24)*k;rx=7*(1-k);}
  else{const d=t-T_GIRO;ry=6*Math.sin(d*1.5)*(1-Math.exp(-d*2));rx=1.5*Math.sin(d*1.1);}
  document.getElementById('sim').style.transform='rotateX('+rx+'deg) rotateY('+ry+'deg)';
  document.getElementById('frente').style.filter='brightness('+(.74+.26*Math.abs(Math.cos(ry*Math.PI/180))+.12*flash)+')';
  const s1=cl((t-.25)/.8),s2=cl((t-T_ACENDE)/.9);document.getElementById('sheen').style.backgroundPosition=(100-(s2>0?s2:s1)*100)+'% 0';
  // Gorro: cai no ponto do alto, achata ao pousar e balança até assentar.
  const gr=document.getElementById('gorro'),q=cl((t-T_QUEDA)/(T_POUSO-T_QUEDA)),dt=t-T_POUSO;
  gr.style.opacity=cl((t-T_QUEDA)/.08);
  const amassa=dt>0?Math.sin(Math.min(dt,.18)/.18*Math.PI)*.08:0,balanco=dt>0?5*Math.sin(dt*13)*Math.exp(-dt*4.2):0;
  gr.style.transform='translateZ(12px) translateY('+(-330*(1-q*q))+'px) rotate('+(dt>0?-9+balanco:-24+15*q*q)+'deg) scale('+(1+amassa*.6)+','+(1-amassa)+')';
  // Camada de luz: poeira no ar, flare, 2027 escrito com luz, faíscas.
  const c=luz;c.clearRect(0,0,W,H);c.globalCompositeOperation='lighter';
  for(const p of poeira){const x=p.x+Math.sin(t*.5+p.f)*20*p.z,y=((p.y-p.v*t*p.z)%H+H)%H;const perto=Math.exp(-Math.hypot(x-LX,y-LY)/420);
    const a=(.12+.5*perto)*p.z*(.6+.4*Math.sin(t*2+p.f));c.fillStyle='rgba(255,240,215,'+a+')';c.beginPath();c.arc(x,y,.8+2.2*p.z,0,6.28);c.fill();}
  // Flare anamórfico: atravessa a tela no começo e volta mais forte quando o 2027 acende.
  if(t>T_ACENDE-.05)flare(c,NUM_CX,NUM_CY,.25+.75*flash+.15*acende,'255,200,130');
  // Faíscas do gorro.
  if(dt>0)for(const p of pouso){if(dt>p.vida)continue;const k=dt/p.vida,x=BX+p.vx*dt,y=BY+p.vy*dt+420*dt*dt;
    c.strokeStyle='rgba(255,226,160,'+(1-k)+')';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x-p.vx*.025,y-(p.vy+840*dt)*.025);c.stroke();}
  // 2027 com luz.
  const pr=progresso(t);
  if(pr>0){const fim=cabeca(pr);const brilho=1+.7*flash+.25*acende*(.8+.2*Math.sin(t*5));
    const camadas=[[66,'255,180,100',.08],[36,'255,198,128',.2],[17,'255,222,170',.62],[8.5,'255,252,244',1]];
    c.lineCap='round';c.lineJoin='round';
    for(const [lw,cor,al] of camadas){c.lineWidth=lw*(lw>20?1+.25*acende:1);c.strokeStyle='rgba('+cor+','+Math.min(1,al*brilho)+')';c.beginPath();
      for(let i=0;i<=fim;i++){const p=pts[i];if(p.ini)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);}c.stroke();}
    if(pr<1){const h=pts[fim];const gg=c.createRadialGradient(h.x,h.y,0,h.x,h.y,64);gg.addColorStop(0,'rgba(255,255,255,1)');gg.addColorStop(.25,'rgba(255,230,170,.7)');gg.addColorStop(1,'rgba(255,200,120,0)');
      c.fillStyle=gg;c.beginPath();c.arc(h.x,h.y,64,0,6.28);c.fill();}}
  for(const fa of faiscas){const d=t-fa.tb;if(d<0||d>fa.vida)continue;const k=d/fa.vida,x=fa.x+fa.vx*d,y=fa.y+fa.vy*d+500*d*d;
    c.strokeStyle='rgba('+fa.c+','+(1-k)+')';c.lineWidth=2.4;c.beginPath();c.moveTo(x,y);c.lineTo(x-fa.vx*.03,y-(fa.vy+1000*d)*.03);c.stroke();}
  if(flash>0){const gg=c.createRadialGradient(NUM_CX,NUM_CY,0,NUM_CX,NUM_CY,520);gg.addColorStop(0,'rgba(255,236,200,'+.45*flash+')');gg.addColorStop(1,'rgba(255,236,200,0)');c.fillStyle=gg;c.fillRect(0,0,W,H);}
  c.globalCompositeOperation='source-over';
  const entra=(id,a,d,dy)=>{const k=sai(cl((t-a)/d));const el=document.getElementById(id);el.style.opacity=k;el.style.transform='translateY('+(dy*(1-k))+'px)';el.style.filter='blur('+(6*(1-k))+'px)';};
  entra('feliz',T_ACENDE-.1,.9,22);entra('sub',T_ACENDE+.4,.8,14);
  // Acabamento de cinema: grão de filme e vinheta nas bordas.
  grao.clearRect(0,0,W,H);grao.globalAlpha=.07;grao.globalCompositeOperation='source-over';grao.imageSmoothingEnabled=false;
  grao.drawImage(graos[Math.floor(t*24)%4],0,0,W,H);grao.globalAlpha=1;
  g=grao.createRadialGradient(540,600,300,540,640,980);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');grao.fillStyle=g;grao.fillRect(0,0,W,H);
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
    const tempos = (process.argv[3] || '0,0.3,0.6,1.5,2.4,3.0,3.8,4.8,5.9').split(',').map(Number);
    for (const t of tempos) {
      await pg.evaluate((x) => window.desenhar(x), t);
      await pg.screenshot({ path: path.join(DIR, 'png', `vinheta-${String(t).replace('.', '_')}s.png`) });
    }
    await b.close();
    if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
    console.log('ok:', tempos.map((t) => `png/vinheta-${String(t).replace('.', '_')}s.png`).join(' '));
    return;
  }
  const soSom = process.argv[2] === 'som';
  const tmp = path.join(DIR, 'png', 'quadros-vinheta');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  for (let i = 0; i < (soSom ? 0 : DUR * QPS); i++) {
    await pg.evaluate((x) => window.desenhar(x), i / QPS);
    await pg.screenshot({ path: path.join(tmp, `q${String(i).padStart(4, '0')}.png`) });
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  // Som: sininhos no fim do giro, no pouso do gorro e um acorde quando o 2027 acende (com eco curto);
  // um whoosh de ruído no flare do começo e estalos de estrelinha enquanto o 2027 é escrito.
  const sino = (t0, f, g) => `${g}*sin(2*PI*${f}*t)*exp(-3.0*(t-${t0}))*gte(t,${t0})`;
  const som = [sino(1.9, 1175, 0.08), sino(2.5, 1047, 0.12), sino(2.58, 1319, 0.1),
    sino(4.45, 523, 0.12), sino(4.45, 1047, 0.12), sino(4.51, 1319, 0.11), sino(4.57, 1568, 0.11), sino(4.63, 2093, 0.07), sino(4.45, 3136, 0.03)].join('+');
  const whoosh = "volume='0.5*exp(-pow((t-0.32)/0.22,2))':eval=frame";
  const estalo = "volume='if(between(t,3.15,4.4),0.10*pow(0.5+0.5*sin(2*PI*31*t),6)*(0.6+0.4*sin(2*PI*7*t)),0)':eval=frame";
  // Música: continua a trilha exatamente de onde o slide 5 parou (mesma conta do montar.js), sem fade de entrada;
  // o fim da trilha de Natal cai aqui e fecha a música.
  const trilha = path.join(DIR, 'cenas', 'trilha-norm.wav');
  let musica = [], mistura = '[s][w][e]amix=inputs=3:normalize=0';
  if (fs.existsSync(trilha)) {
    const duracao = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
    const inicio = INICIO_TRILHA + [1, 2, 3, 4, 5].reduce((a, n) => a + duracao(path.join(DIR, 'cenas', `video-${n}.mp4`)), 0);
    musica = ['-ss', inicio.toFixed(3), '-t', String(DUR), '-i', trilha];
    mistura = '[4:a]afade=t=in:d=0.02,volume=0.74[m];[s][w][e][m]amix=inputs=4:normalize=0';
  } else console.warn('sem cenas/trilha-norm.wav (rode node montar.js antes): a vinheta sai sem a música');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const saida = path.join(DIR, 'mp4', 'slide-6.mp4');
  const pronto = saida.replace(/\.mp4$/, '-imagem.mp4');
  if (soSom) fs.copyFileSync(saida, pronto);
  const imagem = soSom ? ['-i', pronto] : ['-framerate', String(QPS), '-i', path.join(tmp, 'q%04d.png')];
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...imagem,
    '-f', 'lavfi', '-i', `aevalsrc='${som}|${som}':s=48000:d=${DUR}`,
    '-f', 'lavfi', '-i', `anoisesrc=color=pink:amplitude=0.6:sample_rate=48000:duration=${DUR}`,
    '-f', 'lavfi', '-i', `anoisesrc=color=white:amplitude=0.6:sample_rate=48000:duration=${DUR}`,
    ...musica,
    '-filter_complex', `${soSom ? '' : '[0:v]format=yuv420p[v];'}[1:a]aecho=0.8:0.6:70|140:0.25|0.15[s];`
      + `[2:a]bandpass=f=900:width_type=o:w=2,${whoosh},pan=stereo|c0=c0|c1=c0[w];`
      + `[3:a]highpass=f=3500,${estalo},pan=stereo|c0=c0|c1=c0[e];`
      + `${mistura},afade=t=out:st=5.4:d=0.6,volume=1.35[a]`,
    '-map', soSom ? '0:v' : '[v]', '-map', '[a]', ...(soSom ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17']), '-c:a', 'aac', '-b:a', '160k',
    '-movflags', '+faststart', '-t', String(DUR), saida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(pronto, { force: true });
  console.log('ok:', saida);
})();
