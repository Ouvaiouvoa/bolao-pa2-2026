// Stories do Grupo Vértice: "Invista no seu know-how" (texto da Andréa, 29/12/2026, sem mudar nenhuma palavra).
// 6 stories em vídeo, 1080x1920, 30 fps, feitos só com Playwright + ffmpeg (sem crédito de IA).
// Cada linha entra com fade e subida curta; o fundo azul-noite tem uma luz lavanda que se move devagar.
// Zona segura dos stories: nada de texto nos 260 px de cima nem nos 360 px de baixo (barra e resposta do Instagram).
// Logo: símbolo e lockup oficiais (../../assets), só recortados, sem IA e sem mudar a cor.
// Uso: node stories.js [n]  -> mp4/story-<n>.mp4 e png/story-<n>.png (quadro final, para conferir). Sem n, faz os 6.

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

const SIMB = b64(path.join(ASSETS, 'vertice-simbolo-recorte.png'), 'image/png');
const NOME = b64(path.join(ASSETS, 'vertice-nome-recorte.png'), 'image/png');

// Cada story: duração e linhas. em = segundo em que a linha entra. cls = estilo.
const STORIES = [
  { dur: 5, linhas: [
    { em: 0.15, cls: 'kick', html: 'Invista no seu' },
    { em: 0.7, cls: 'giga', html: '<b>know-how</b><i>.</i>' },
    { em: 1.4, cls: 'traco', html: '' },
  ] },
  { dur: 6.5, linhas: [
    { em: 0.2, cls: 'lista', html: 'Aprenda a <b>vender</b>.' },
    { em: 1.0, cls: 'lista', html: 'Aprenda a <b>negociar</b>.' },
    { em: 1.8, cls: 'lista', html: 'Aprenda a <b>liderar</b>.' },
    { em: 2.6, cls: 'lista', html: 'Aprenda a <b>comunicar</b>.' },
  ] },
  { dur: 7.5, linhas: [
    { em: 0.2, cls: 'lista m', html: 'Aprenda a <b>gerir dinheiro</b>.' },
    { em: 1.2, cls: 'lista m', html: 'Aprenda a utilizar<br><b>inteligência artificial</b>.' },
    { em: 2.4, cls: 'lista m', html: 'Aprenda a transformar<br><b>conhecimento</b><br><b>em negócios</b>.' },
  ] },
  { dur: 6.5, linhas: [
    { em: 0.2, cls: 'lista', html: 'O dinheiro<br><b>pode acabar</b>.' },
    { em: 1.2, cls: 'lista', html: 'O cargo<br><b>pode mudar</b>.' },
    { em: 2.2, cls: 'lista', html: 'A empresa<br><b>pode fechar</b>.' },
  ] },
  { dur: 6, linhas: [
    { em: 0.2, cls: 'grande', html: 'Mas aquilo que<br><b>você sabe fazer</b>' },
    { em: 1.3, cls: 'grande', html: 'pode <b>reconstruir</b><br><b>tudo</b><i>.</i>' },
  ] },
  { dur: 6, final: true, linhas: [
    { em: 0.15, cls: 'kick', html: 'Torne-se o seu' },
    { em: 0.75, cls: 'giga2', html: '<b>maior ativo</b><i>.</i>' },
    { em: 1.6, cls: 'arroba', html: '@grupo.verticegestao' },
  ] },
];

function pagina(s) {
  const linhas = s.linhas.map((l, i) => `<div class="ln ${l.cls}" data-em="${l.em}" id="l${i}">${l.html}</div>`).join('');
  const marca = s.final
    ? `<div id="marca" class="final"><img class="simb" src="${SIMB}"><img class="nome" src="${NOME}"></div>`
    : `<div id="marca"><img class="simb" src="${SIMB}"><span>GRUPO VÉRTICE</span></div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff;
  background:linear-gradient(180deg,#05080f 0%,#0b1426 48%,#101a30 72%,#06090f 100%)}
#luz{position:absolute;width:1500px;height:1500px;border-radius:50%;left:-210px;top:200px;
  background:radial-gradient(closest-side,rgba(170,178,204,.32),rgba(170,178,204,.1) 55%,rgba(170,178,204,0) 100%);filter:blur(10px)}
#feixe{position:absolute;left:-400px;top:-300px;width:600px;height:2800px;transform:rotate(24deg);
  background:linear-gradient(90deg,rgba(195,201,221,0),rgba(195,201,221,.07) 50%,rgba(195,201,221,0))}
#grao{position:absolute;inset:0;opacity:.05;background-image:radial-gradient(rgba(255,255,255,.8) 1px,transparent 1px);background-size:5px 5px}
#marca{position:absolute;top:290px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:18px}
#marca .simb{height:70px}
#marca span{font-size:22px;font-weight:600;letter-spacing:.36em;color:#c3c9dd}
#marca.final{top:330px;flex-direction:column;gap:30px}
#marca.final .simb{height:250px}
#marca.final .nome{height:84px}
#texto{position:absolute;left:80px;right:80px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:34px;padding-top:${s.final ? 560 : 40}px}
.ln{opacity:0;will-change:transform,opacity}
.ln b{font-weight:800}
.ln i{font-style:normal;font-weight:800;color:#aab2cc}
.kick{font-size:84px;font-weight:300;letter-spacing:-1px;color:#e6e9f2}
.giga{font-size:168px;line-height:1;letter-spacing:-5px;margin-top:-16px}
.giga2{font-size:132px;line-height:1;letter-spacing:-4px;margin-top:-16px}
.traco{width:0;height:5px;border-radius:3px;background:linear-gradient(90deg,#6f7896,#c3c9dd,#6f7896);margin-top:18px}
.lista{font-size:86px;line-height:1.1;font-weight:300;letter-spacing:-1.5px;color:#dfe3ee}
.lista.m{font-size:74px;line-height:1.14}
.lista b{color:#fff}
.grande{font-size:96px;line-height:1.1;font-weight:300;letter-spacing:-2px}
.arroba{font-size:30px;font-weight:500;letter-spacing:.14em;color:#c3c9dd;margin-top:40px}
</style></head><body>
<div id="luz"></div><div id="feixe"></div><div id="grao"></div>${marca}<div id="texto">${linhas}</div>
<script>
const DUR=${s.dur};
const ease=x=>x<0?0:x>1?1:1-Math.pow(1-x,3);
window.quadro=function(t){
  // luz e feixe se movem devagar o tempo todo (nunca um quadro parado)
  const L=document.getElementById('luz');
  L.style.transform='translate('+(Math.sin(t*.45)*120)+'px,'+(Math.cos(t*.33)*90)+'px) scale('+(1+.05*Math.sin(t*.6))+')';
  document.getElementById('feixe').style.left=(-500+ (t/DUR)*1500)+'px';
  const m=document.getElementById('marca');
  const em=ease((t-0)/.5); m.style.opacity=.35+.65*em;
  if(${s.final ? 'true' : 'false'}){const k=ease(t/1.1); m.style.opacity=k; m.style.transform='translateY('+(30*(1-k))+'px) scale('+(.92+.08*k)+')';}
  document.querySelectorAll('.ln').forEach(el=>{
    const p=ease((t-parseFloat(el.dataset.em))/.6);
    if(el.classList.contains('traco')){el.style.opacity=p>0?1:0; el.style.width=(420*p)+'px'; return;}
    el.style.opacity=p; el.style.transform='translateY('+(42*(1-p))+'px)';
    el.style.filter='blur('+(8*(1-p))+'px)';
  });
};
</script></body></html>`;
}

async function fazer(n, browser) {
  const s = STORIES[n - 1];
  const pasta = path.join(DIR, 'quadros', String(n));
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta, { recursive: true });
  const pg = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.setContent(pagina(s));
  await pg.evaluate(() => document.fonts.ready);
  const total = Math.round(s.dur * FPS);
  for (let f = 0; f < total; f++) {
    await pg.evaluate((t) => window.quadro(t), f / FPS);
    await pg.screenshot({ path: path.join(pasta, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
  }
  // texto fora da margem?
  const fora = await pg.evaluate(() => [...document.querySelectorAll('.ln')].some((el) => {
    const r = el.getBoundingClientRect(); return r.left < 60 || r.right > 1020 || r.top < 260 || r.bottom > 1560;
  }));
  if (fora) erros.push(`story ${n}: texto fora da zona segura`);
  await pg.screenshot({ path: path.join(DIR, 'png', `story-${n}.png`) });
  await pg.close();
  if (erros.length) throw new Error(erros.join('\n'));
  const saida = path.join(DIR, 'mp4', `story-${n}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(pasta, '%04d.jpg'),
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
    '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', saida]);
  console.log('ok:', saida);
}

(async () => {
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  const alvo = process.argv[2] ? [parseInt(process.argv[2], 10)] : STORIES.map((_, i) => i + 1);
  const browser = await chromium.launch();
  try { for (const n of alvo) await fazer(n, browser); } finally { await browser.close(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
