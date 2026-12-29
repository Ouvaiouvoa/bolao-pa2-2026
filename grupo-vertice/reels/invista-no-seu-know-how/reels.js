// Reels do Grupo Vértice: "Invista no seu know-how" (texto da Andréa, 29/12/2026, sem mudar nenhuma palavra).
// Um vídeo de 25 s, 1080x1920, 30 fps, só com Playwright + ffmpeg (sem crédito de IA). Áudio mudo: a música entra pelo Instagram.
// Roteiro:
//   0,0 a 3,2   "Invista no seu know-how." já visível no quadro 0 (é a capa do Reels).
//   3,2 a 10,4  "Aprenda a" fixo e a palavra de baixo trocando: vender, negociar, liderar, comunicar, gerir dinheiro,
//               utilizar inteligência artificial, transformar conhecimento em negócios.
//   10,4 a 15,4 "O dinheiro pode acabar. / O cargo pode mudar. / A empresa pode fechar." (a anterior escurece; a luz apaga no fim).
//   15,4 a 20,2 "Mas aquilo que você sabe fazer pode reconstruir tudo." (a luz volta mais forte).
//   20,2 a 25,0 logo oficial + "Torne-se o seu maior ativo." + @grupo.verticegestao.
// Zona segura do Reels: texto entre x 110 e 970 (botões à direita) e entre y 300 e 1400 (legenda embaixo).
// Uso: node reels.js -> mp4/reels.mp4, png/capa.png (quadro 0) e png/q-<s>.png (quadros de conferência).

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DIR = __dirname;
const RAIZ = path.join(DIR, '..', '..', '..');
const FONTES = path.join(RAIZ, 'rodasemvoce', 'previas', 'assets');
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const FPS = 30;
const DUR = 25;
const CONFERIR = [0, 2, 4, 6.5, 8.6, 9.8, 13.5, 15.2, 18.5, 24];

const PALAVRAS = [
  { em: 3.5, html: '<b>vender</b><i>.</i>' },
  { em: 4.4, html: '<b>negociar</b><i>.</i>' },
  { em: 5.3, html: '<b>liderar</b><i>.</i>' },
  { em: 6.2, html: '<b>comunicar</b><i>.</i>' },
  { em: 7.1, html: '<b>gerir dinheiro</b><i>.</i>' },
  { em: 8.0, cls: 'm', html: 'utilizar<br><b>inteligência artificial</b><i>.</i>' },
  { em: 9.1, cls: 'm', html: 'transformar<br><b>conhecimento</b><br><b>em negócios</b><i>.</i>' },
];
const FIM_B = 10.1;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff;
  background:linear-gradient(180deg,#05080f 0%,#0b1426 48%,#101a30 72%,#06090f 100%)}
#luz{position:absolute;width:1500px;height:1500px;border-radius:50%;left:-210px;top:150px;
  background:radial-gradient(closest-side,rgba(170,178,204,.32),rgba(170,178,204,.1) 55%,rgba(170,178,204,0) 100%);filter:blur(10px)}
#feixe{position:absolute;left:-400px;top:-300px;width:600px;height:2800px;transform:rotate(24deg);
  background:linear-gradient(90deg,rgba(195,201,221,0),rgba(195,201,221,.08) 50%,rgba(195,201,221,0))}
#grao{position:absolute;inset:0;opacity:.05;background-image:radial-gradient(rgba(255,255,255,.8) 1px,transparent 1px);background-size:5px 5px}
#marca{position:absolute;top:250px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:18px}
#marca .simb{height:64px}
#marca span{font-size:21px;font-weight:600;letter-spacing:.36em;color:#c3c9dd}
.cena{position:absolute;left:110px;right:110px;top:300px;height:1100px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
.el{will-change:transform,opacity}
b{font-weight:800} i{font-style:normal;font-weight:800;color:#aab2cc}
.kick{font-size:86px;font-weight:300;letter-spacing:-1.5px;color:#e6e9f2}
.giga{font-size:150px;line-height:1;letter-spacing:-4.5px;margin-top:-6px}
.traco{width:0;height:5px;border-radius:3px;background:linear-gradient(90deg,#6f7896,#c3c9dd,#6f7896);margin-top:34px}
#B .kick{position:absolute;top:330px;left:0;right:0;font-size:92px}
#slot{position:absolute;top:460px;left:-40px;right:-40px;height:420px}
.pal{position:absolute;top:0;left:0;right:0;text-align:center;font-size:132px;line-height:1.02;letter-spacing:-4px;font-weight:300;opacity:0}
.pal.m{font-size:86px;line-height:1.1;letter-spacing:-2px}
#C{gap:54px}
.cl{font-size:88px;line-height:1.08;font-weight:300;letter-spacing:-1.5px;opacity:0}
#D{gap:10px}
.d1{font-size:84px;font-weight:300;letter-spacing:-1.5px;color:#e6e9f2;opacity:0}
.d2{font-size:118px;line-height:1.05;letter-spacing:-3.5px;opacity:0}
.d3{font-size:96px;line-height:1.1;font-weight:300;letter-spacing:-2px;margin-top:34px;opacity:0}
#E{justify-content:flex-start;padding-top:30px}
#E .simb{height:250px;opacity:0}
#E .nome{height:84px;margin-top:30px;opacity:0}
#E .kick{margin-top:150px;opacity:0}
#E .giga{font-size:132px;letter-spacing:-4px;opacity:0}
#E .arroba{font-size:30px;font-weight:500;letter-spacing:.14em;color:#c3c9dd;margin-top:46px;opacity:0}
</style></head><body>
<div id="luz"></div><div id="feixe"></div><div id="grao"></div>
<div id="marca" class="el"><img class="simb" src="${b64(path.join(ASSETS, 'vertice-simbolo-recorte.png'), 'image/png')}"><span>GRUPO VÉRTICE</span></div>
<div class="cena" id="A"><div class="el kick" id="a1">Invista no seu</div><div class="el giga" id="a2"><b>know-how</b><i>.</i></div><div class="traco" id="a3"></div></div>
<div class="cena" id="B" style="display:block"><div class="el kick" id="b0">Aprenda a</div><div id="slot">${PALAVRAS.map((p, i) => `<div class="el pal ${p.cls || ''}" id="p${i}">${p.html}</div>`).join('')}</div></div>
<div class="cena" id="C"><div class="el cl" id="c0">O dinheiro<br><b>pode acabar</b>.</div><div class="el cl" id="c1">O cargo<br><b>pode mudar</b>.</div><div class="el cl" id="c2">A empresa<br><b>pode fechar</b>.</div></div>
<div class="cena" id="D"><div class="el d1" id="d1">Mas aquilo que</div><div class="el d2" id="d2"><b>você sabe fazer</b></div><div class="el d3" id="d3">pode <b>reconstruir</b><br><b>tudo</b><i>.</i></div></div>
<div class="cena" id="E"><img class="el simb" id="e0" src="${b64(path.join(ASSETS, 'vertice-simbolo-recorte.png'), 'image/png')}"><img class="el nome" id="e1" src="${b64(path.join(ASSETS, 'vertice-nome-recorte.png'), 'image/png')}"><div class="el kick" id="e2">Torne-se o seu</div><div class="el giga" id="e3"><b>maior ativo</b><i>.</i></div><div class="el arroba" id="e4">@grupo.verticegestao</div></div>
<script>
const PAL=${JSON.stringify(PALAVRAS.map((p) => p.em))}, FIM_B=${FIM_B};
const cl=x=>x<0?0:x>1?1:x;
const ease=x=>{x=cl(x);return 1-Math.pow(1-x,3)};
const $=id=>document.getElementById(id);
// entra em "em" (sobe 40 px e tira o desfoque) e sai em "sai" (sobe mais 40 px)
function mostra(el,t,em,sai,dIn=.45,dOut=.3,dy=40,opMax=1){
  const pi=em<0?1:ease((t-em)/dIn), po=sai==null?0:ease((t-sai)/dOut);
  el.style.opacity=(pi*(1-po)*opMax).toFixed(3);
  el.style.transform='translateY('+(dy*(1-pi)-dy*po).toFixed(1)+'px)';
  el.style.filter='blur('+(6*(1-pi)+6*po).toFixed(2)+'px)';
}
// curva da luz: normal, apaga no fim do "pode fechar", volta mais forte no "reconstruir"
function luzEm(t){
  const pts=[[0,1],[14.4,1],[15.3,.25],[15.8,.4],[17.6,1.5],[20.2,1.15],[25,1.15]];
  for(let k=1;k<pts.length;k++){const [t0,v0]=pts[k-1],[t1,v1]=pts[k]; if(t<=t1){const p=(t-t0)/(t1-t0);return v0+(v1-v0)*p;}}
  return 1;
}
window.quadro=function(t){
  const L=$('luz'), lv=luzEm(t);
  L.style.opacity=Math.min(1,lv).toFixed(3);
  L.style.transform='translate('+(Math.sin(t*.45)*120).toFixed(1)+'px,'+(Math.cos(t*.33)*90).toFixed(1)+'px) scale('+(1+.05*Math.sin(t*.6)+.18*Math.max(0,lv-1)).toFixed(3)+')';
  $('feixe').style.left=(-500+(t/${DUR})*1500).toFixed(1)+'px';
  $('feixe').style.opacity=Math.min(1,lv).toFixed(3);
  // marca pequena no topo em A a D; some quando entra o logo grande
  mostra($('marca'),t,-1,19.9,.4,.4,0,.85);
  // A: capa, visível desde o quadro 0
  const a=$('A'); a.style.transform='scale('+(1+.008*t).toFixed(4)+')';
  mostra($('a1'),t,-1,2.9); mostra($('a2'),t,-1,2.95);
  const tr=$('a3'); tr.style.width=(420*ease((t-.25)/.8)).toFixed(1)+'px'; tr.style.opacity=(1-ease((t-2.9)/.3)).toFixed(3);
  // B: "Aprenda a" fixo, palavra trocando
  mostra($('b0'),t,3.2,FIM_B,.35);
  PAL.forEach((em,i)=>{ const sai=i<PAL.length-1?PAL[i+1]:FIM_B; mostra($('p'+i),t,em,sai-.05,.28,.22,46); });
  // C: cada frase entra e as anteriores escurecem
  const tc=[10.5,11.7,12.9];
  tc.forEach((em,i)=>{ const el=$('c'+i); mostra(el,t,em,15.0,.45,.4);
    const prox=tc[i+1]; if(prox!=null){ const dim=ease((t-prox)/.35); el.style.opacity=(parseFloat(el.style.opacity)*(1-.62*dim)).toFixed(3);} });
  // D: virada
  mostra($('d1'),t,15.6,19.9,.5); mostra($('d2'),t,16.25,19.9,.55,.3,50); mostra($('d3'),t,17.4,19.95,.6,.3,50);
  // E: fecho com o logo oficial
  const k=ease((t-20.2)/.9); const s=$('e0'); s.style.opacity=k.toFixed(3); s.style.transform='translateY('+(40*(1-k)).toFixed(1)+'px) scale('+(.9+.1*k).toFixed(3)+')';
  mostra($('e1'),t,20.6,null,.6,0,20); mostra($('e2'),t,21.0,null,.5); mostra($('e3'),t,21.5,null,.55,0,50); mostra($('e4'),t,22.3,null,.5,0,20);
};
</script></body></html>`;

(async () => {
  for (const d of ['mp4', 'png']) fs.mkdirSync(path.join(DIR, d), { recursive: true });
  const pasta = path.join(DIR, 'quadros');
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta, { recursive: true });
  const browser = await chromium.launch();
  const pg = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.setContent(html);
  await pg.evaluate(() => document.fonts.ready);
  const total = Math.round(DUR * FPS);
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    await pg.evaluate((tt) => window.quadro(tt), t);
    await pg.screenshot({ path: path.join(pasta, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
    // zona segura: todo texto visível tem que caber em x 100..980 e y 240..1420
    if (f % 6 === 0) {
      // mede o texto (Range), não a caixa: a marca e as palavras do slot ocupam a largura toda mas o texto fica no centro
      const fora = await pg.evaluate(() => [...document.querySelectorAll('.el')].filter((el) => parseFloat(getComputedStyle(el).opacity) > .05)
        .map((el) => { let r; if (el.tagName === 'IMG') r = el.getBoundingClientRect(); else { const g = document.createRange(); g.selectNodeContents(el); r = g.getBoundingClientRect(); }
          return (r.left < 100 || r.right > 980 || r.top < 240 || r.bottom > 1420) ? `${el.id} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}` : null; })
        .filter(Boolean));
      if (fora.length) erros.push(`t=${t.toFixed(2)}: fora da zona segura: ${fora.join(' | ')}`);
    }
  }
  for (const s of CONFERIR) {
    await pg.evaluate((tt) => window.quadro(tt), s);
    await pg.screenshot({ path: path.join(DIR, 'png', s === 0 ? 'capa.png' : `q-${s}.png`) });
  }
  await browser.close();
  if (erros.length) { console.error([...new Set(erros)].slice(0, 12).join('\n')); process.exit(1); }
  const saida = path.join(DIR, 'mp4', 'reels.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(pasta, '%04d.jpg'),
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
    '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', saida]);
  fs.rmSync(pasta, { recursive: true, force: true });
  console.log('ok:', saida);
})().catch((e) => { console.error(e.message); process.exit(1); });
