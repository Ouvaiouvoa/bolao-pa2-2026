// Carrossel de Natal da AmparA "O amparo de 2026" (6 slides em vídeo, 1080x1350), no padrão do carrossel de Natal da Educ.
// Slides 1 a 5: cada um com a sua cena (Higgsfield, pessoas inventadas, famílias do Pará sorrindo na luz dourada de Natal).
//   O movimento é feito aqui, quadro a quadro: aproximação lenta da câmera, poeira dourada subindo e luzes piscando.
//   Cada slide tem 5,4 s.
// Slide 6: a vinheta de luz da AmparA (vinheta.js): a árvore inteira do vídeo para clientes, em 4:5.
// Arte: véu escuro quente, título em Cormorant Garamond com o destaque em itálico dourado (o dourado #EAB308 da AmparA),
// selo fino no topo (AMPARA com o A final dourado, um fio dourado e NATAL 2026), texto em Montserrat leve,
// @amparabeneficios.pa e N/6 no rodapé. Texto na metade de cima, cena na de baixo.
// Nenhum slide tem fade de entrada nem de saída: todos abrem já na cena com o texto (o slide 1 é a capa no feed).
// Som: cenas/trilha.mp3 normalizada; cada slide leva o trecho seguinte da música, então ela corre em sequência, sem pausa,
// e a vinheta leva o fim.
//
// Uso:
//   node montar.js previa   -> png/previa-N.png (primeiro quadro de cada slide)
//   node montar.js          -> mp4/slide-1.mp4 a slide-5.mp4
//   node vinheta.js         -> mp4/slide-6.mp4

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ASSETS = path.join(DIR, '..', '..', 'assets');
const quadro = (n) => path.join(DIR, 'cenas', `quadro-${n}.png`);
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const TOTAL = 6;
const DUR = 5.4; // 5 x 5,4 s = 27 s; a vinheta (13,2 s) leva o resto da música, que fecha no acorde final
const QPS = 30;
const TRILHA = path.join(DIR, 'cenas', 'trilha.mp3');
const TRILHA_NORM = path.join(DIR, 'cenas', 'trilha-norm.wav');

// <c> marca a parte do título em itálico dourado. foco: ponto (em fração da imagem) para onde a câmera se aproxima.
const SLIDES = [
  { titulo: 'Este Natal tem<br><c>o abraço de quem<br>não ficou sozinho.</c>', texto: 'E 2026 foi ano de caminhar junto.', foco: [0.5, 0.72] },
  { titulo: 'Teve mãe<br><c>com tempo para o colo.</c>', texto: 'E o primeiro Natal<br>do bebê em casa.', foco: [0.6, 0.72] },
  { titulo: 'Teve vida na roça<br><c>que virou descanso.</c>', texto: 'E Natal com tempo<br>para os netos.', foco: [0.5, 0.68] },
  { titulo: 'Teve resposta<br><c>que trouxe paz.</c>', texto: 'E a tranquilidade<br>de volta à mesa.', foco: [0.45, 0.66] },
  { titulo: 'Que 2027 venha<br><c>com paz e<br>boas notícias.</c>', texto: 'E a gente com você em cada etapa.', foco: [0.55, 0.62] },
];

const fonte = (f) => b64(path.join(ASSETS, f), 'font/woff2');
const FONTES = `
@font-face{font-family:Montserrat;src:url(${fonte('montserrat-latin.woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:Cormorant;src:url(${fonte('cormorant-latin.woff2')}) format('woff2');font-weight:300 700;font-style:normal}
@font-face{font-family:Cormorant;src:url(${fonte('cormorant-italic-latin.woff2')}) format('woff2');font-weight:300 700;font-style:italic}`;
const OURO = 'linear-gradient(100deg,#B8860B 0%,#F5D06A 30%,#EAB308 52%,#FBE7A1 72%,#C79206 100%)';

const pagina = (n) => {
  const s = SLIDES[n - 1];
  const titulo = s.titulo.replace(/<c>/g, '<span class="c">').replace(/<\/c>/g, '</span>');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONTES}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Montserrat,sans-serif;color:#F5F0E8;background:#0c0804}
#cena{position:absolute;inset:0}
.veu{position:absolute;inset:0;background:
  linear-gradient(180deg,rgba(20,12,4,.86) 0%,rgba(20,12,4,.72) 28%,rgba(20,12,4,.36) 46%,rgba(20,12,4,0) 58%),
  linear-gradient(0deg,rgba(20,12,4,.62) 0%,rgba(20,12,4,0) 14%)}
.selo{position:absolute;top:74px;left:84px;display:flex;align-items:center;gap:20px;text-shadow:0 1px 10px rgba(0,0,0,.4)}
.selo b{font-size:22px;font-weight:500;letter-spacing:.48em}
.selo b em{font-style:normal;color:#EAB308}
.selo i{width:48px;height:1px;background:${OURO}}
.selo span{font-size:19px;font-weight:300;letter-spacing:.42em;color:#EED38A}
.bloco{position:absolute;top:156px;left:84px;right:84px}
.titulo{font-family:Cormorant,serif;font-size:104px;line-height:.98;font-weight:500;letter-spacing:-.005em;white-space:nowrap;filter:drop-shadow(0 2px 16px rgba(20,10,4,.65))}
.titulo .c{font-style:italic;background:${OURO};-webkit-background-clip:text;background-clip:text;color:transparent}
.texto{margin-top:30px;font-size:33px;line-height:1.38;font-weight:300;letter-spacing:.01em;opacity:.94;white-space:nowrap;text-shadow:0 2px 16px rgba(20,10,4,.8)}
.rodape{position:absolute;bottom:60px;left:84px;right:84px;display:flex;justify-content:space-between;font-size:21px;font-weight:300;letter-spacing:.2em;opacity:.9;text-shadow:0 1px 10px rgba(0,0,0,.5)}
</style></head><body><canvas id="cena" width="1080" height="1350"></canvas><div class="veu"></div>
<div class="selo"><b>AMPAR<em>A</em></b><i></i><span>NATAL 2026</span></div>
<div class="bloco"><p class="titulo">${titulo}</p><p class="texto">${s.texto}</p></div>
<div class="rodape"><span>@amparabeneficios.pa</span><span>${n}/${TOTAL}</span></div>
<script>
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R=rng(${n * 97}),W=1080,H=1350,FOCO=${JSON.stringify(s.foco)};
const poeira=[...Array(90)].map(()=>({x:R()*W,y:R()*H,z:.25+R()*.75,f:R()*6.28,v:10+R()*26}));
const brilhos=[...Array(14)].map(()=>({x:R()*W,y:R()*H*.62,r:40+R()*110,f:R()*6.28,a:.03+R()*.05}));
let IMG;
window.preparar=()=>new Promise(r=>{IMG=new Image();IMG.onload=r;IMG.src='${b64(quadro(n), 'image/png')}';});
function luz(c,x,y,r,cor,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+cor+','+a+')');g.addColorStop(1,'rgba('+cor+',0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,6.28);c.fill();}
window.desenhar=function(t){
  const c=document.getElementById('cena').getContext('2d');c.globalCompositeOperation='source-over';
  // Aproximação lenta e contínua (sem pulo no começo): de 1,00 a 1,07 no slide inteiro, na direção do foco.
  const k=1+.07*(t/${DUR}),base=Math.max(W/IMG.width,H/IMG.height),w=IMG.width*base*k,h=IMG.height*base*k;
  const fx=FOCO[0]*IMG.width*base,fy=FOCO[1]*IMG.height*base,x=-(fx*k-fx)-(IMG.width*base-W)/2,y=-(fy*k-fy)-(IMG.height*base-H)/2;
  c.drawImage(IMG,x,y,w,h);
  c.globalCompositeOperation='lighter';
  for(const b of brilhos)luz(c,b.x,b.y,b.r,'255,200,110',b.a*(.5+.5*Math.sin(t*1.6+b.f)));
  for(const p of poeira){const px=p.x+Math.sin(t*.5+p.f)*16*p.z,py=((p.y-p.v*t*p.z)%H+H)%H;
    c.fillStyle='rgba(255,226,160,'+((.16+.36*p.z)*(.5+.5*Math.sin(t*2.4+p.f)))+')';c.beginPath();c.arc(px,py,.7+1.7*p.z,0,6.28);c.fill();}
};
</script></body></html>`;
};

(async () => {
  const previa = process.argv[2] === 'previa';
  const faltam = SLIDES.map((_, i) => quadro(i + 1)).filter((f) => !fs.existsSync(f));
  if (faltam.length) { console.error(`falta ${faltam.join(', ')}`); process.exit(1); }
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const trilha = fs.existsSync(TRILHA);
  if (!previa) {
    if (trilha) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', TRILHA, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', TRILHA_NORM]);
    else console.warn('sem cenas/trilha.mp3: os slides saem sem música');
  }
  const b = await chromium.launch();
  const erros = [];
  for (let n = 1; n <= SLIDES.length; n++) {
    // Uma página nova por slide: o script de cada uma declara as mesmas constantes.
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(e.message));
    await pg.setContent(pagina(n));
    await pg.evaluate(() => document.fonts.ready);
    await pg.evaluate(() => window.preparar());
    await pg.evaluate(() => {
      const t = document.querySelector('.titulo');
      const largura = document.querySelector('.bloco').clientWidth;
      for (let px = 104; t.scrollWidth > largura + 1 && px > 80; ) { px -= 2; t.style.fontSize = `${px}px`; }
    });
    const m = await pg.evaluate(() => {
      const bl = document.querySelector('.bloco');
      return { fundo: bl.getBoundingClientRect().bottom, largo: [...bl.children].some((p) => p.scrollWidth > bl.clientWidth + 1) };
    });
    if (m.fundo > 700) erros.push(`slide ${n}: texto desce até ${Math.round(m.fundo)}px`);
    if (m.largo) erros.push(`slide ${n}: linha mais larga que a margem`);
    if (erros.length) break;
    if (previa) {
      await pg.evaluate(() => window.desenhar(0));
      await pg.screenshot({ path: path.join(DIR, 'png', `previa-${n}.png`) });
      await pg.close();
      continue;
    }
    const tmp = path.join(DIR, 'png', 'quadros');
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    for (let i = 0; i < DUR * QPS; i++) {
      await pg.evaluate((x) => window.desenhar(x), i / QPS);
      await pg.screenshot({ path: path.join(tmp, `q${String(i).padStart(4, '0')}.png`) });
    }
    const saida = path.join(DIR, 'mp4', `slide-${n}.mp4`);
    const args = ['-y', '-v', 'error', '-framerate', String(QPS), '-i', path.join(tmp, 'q%04d.png')];
    if (trilha) {
      // O trecho seguinte da música, sem fade (só 20 ms nas pontas para não estalar): ela segue de um slide para o outro.
      args.push('-ss', String((n - 1) * DUR), '-t', String(DUR), '-i', TRILHA_NORM, '-map', '0:v', '-map', '1:a',
        '-af', `afade=t=in:d=0.02,afade=t=out:st=${DUR - 0.02}:d=0.02`, '-c:a', 'aac', '-b:a', '192k');
    }
    args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-t', String(DUR), saida);
    execFileSync('ffmpeg', args, { stdio: 'inherit' });
    fs.rmSync(tmp, { recursive: true, force: true });
    await pg.close();
    console.log('ok:', saida);
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  if (previa) console.log('ok: png/previa-1.png a previa-5.png');
})();
