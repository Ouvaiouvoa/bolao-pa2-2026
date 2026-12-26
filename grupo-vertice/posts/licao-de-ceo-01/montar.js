// Grupo Vértice, série "Lição de CEO" (base: livro Manual do CEO, de Josh Kaufman). Lição Nº 01: ponto único de falha.
// Post estático 1080x1350 no layout dos estáticos do @rodasemvoce (cena realista com contradição + pergunta embaixo),
// com as cores do Grupo Vértice: azul-noite, prata e lavanda do símbolo. Collab com @rodasemvoce.
// Símbolo: recorte do logo oficial (../../assets/vertice-simbolo-recorte.png), sem IA e sem mudar a cor.
// Cena: cenas/<n>.png (Higgsfield). Uso: node montar.js [n] -> png/post.png (n=1) ou png/post-<n>.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const RAIZ = path.join(DIR, '..', '..', '..');
const FONTES = path.join(RAIZ, 'rodasemvoce', 'previas', 'assets');
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const nome = process.argv[2] || '1';
const cena = path.join(DIR, 'cenas', `${nome}.png`);
if (!fs.existsSync(cena)) { console.error(`falta ${cena}`); process.exit(1); }

const PRATA = '#c3c9dd';
const LAVANDA = '#aab2cc';

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;background:#05080f;font-family:Inter,sans-serif;color:#fff}
.cena{position:absolute;inset:0;background:url(${b64(cena, 'image/png')}) center top/110% auto no-repeat}
.topo{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,8,15,.72) 0%,rgba(5,8,15,.35) 9%,rgba(5,8,15,0) 17%)}
.veu{position:absolute;inset:0;background:linear-gradient(0deg,rgba(5,8,15,.95) 0%,rgba(5,8,15,.88) 20%,rgba(5,8,15,.62) 32%,rgba(5,8,15,.22) 42%,rgba(5,8,15,0) 52%)}
.marca{position:absolute;top:44px;left:56px;display:flex;align-items:center;gap:16px}
.marca img{height:64px}
.marca span{font-size:21px;font-weight:600;letter-spacing:.34em;color:${PRATA}}
.selo{position:absolute;top:58px;right:56px;font-size:20px;font-weight:600;letter-spacing:.3em;color:#fff;
  padding:12px 20px;border:1.5px solid rgba(195,201,221,.7);border-radius:40px;background:rgba(5,8,15,.35)}
.selo b{color:${LAVANDA};font-weight:800}
.frase{position:absolute;left:60px;right:60px;bottom:170px;text-align:center;font-size:78px;line-height:1.12;font-weight:300;letter-spacing:-1px;text-shadow:0 2px 18px rgba(0,0,0,.5)}
.frase b{font-weight:800}
.frase i{font-style:normal;font-weight:800;color:${LAVANDA}}
.rodape{position:absolute;left:0;right:0;bottom:70px;text-align:center;font-size:22px;font-weight:500;letter-spacing:.12em;color:${PRATA}}
.faixa{position:absolute;left:0;right:0;bottom:0;height:22px;background:linear-gradient(90deg,#6f7896,${LAVANDA} 50%,#6f7896)}
</style></head><body><div class="cena"></div><div class="topo"></div><div class="veu"></div>
<div class="marca"><img src="${b64(path.join(ASSETS, 'vertice-simbolo-recorte.png'), 'image/png')}"><span>GRUPO VÉRTICE</span></div>
<p class="selo">LIÇÃO DE CEO <b>Nº 01</b></p>
<p class="frase">Se você <b>faltar amanhã</b>,<br>o que <b>para</b> na sua<br><b>empresa</b><i>?</i></p>
<p class="rodape">@grupo.verticegestao  ·  @rodasemvoce</p>
<div class="faixa"></div></body></html>`;

(async () => {
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.setContent(html);
  await pg.evaluate(() => document.fonts.ready);
  const largo = await pg.evaluate(() => { const f = document.querySelector('.frase'); return f.scrollWidth > f.clientWidth + 1; });
  if (largo) erros.push('frase mais larga que a margem');
  const saida = path.join(DIR, 'png', nome === '1' ? 'post.png' : `post-${nome}.png`);
  await pg.screenshot({ path: saida });
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log('ok:', saida);
})();
