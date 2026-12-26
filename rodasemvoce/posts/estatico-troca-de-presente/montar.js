// Post estático "Tu vais passar a semana na troca de presente ou no plano de 2027?" (26/12/2026)
// Mesmo layout do estatico-caixa-mais-caro. Estilo da referência enviada pela Andréa em 14/12/2026: foto realista com uma contradição visual,
// uma pergunta curta embaixo (Inter fina + negrito), só o "?" na cor da marca e uma faixa verde na base.
// Cena: cenas/1.png (Higgsfield). Uso: node .../montar.js [cena] -> png/post.png (ou png/post-<cena>.png)

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const nome = process.argv[2] || '1';
const cena = path.join(DIR, 'cenas', `${nome}.png`);
if (!fs.existsSync(cena)) { console.error(`falta ${cena}`); process.exit(1); }

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;background:#030403;font-family:Inter,sans-serif;color:#fff}
.cena{position:absolute;inset:0;background:url(${b64(cena, "image/png")}) center top/110% auto no-repeat}
.veu{position:absolute;inset:0;background:linear-gradient(0deg,rgba(3,4,3,.94) 0%,rgba(3,4,3,.86) 18%,rgba(3,4,3,.6) 30%,rgba(3,4,3,.22) 40%,rgba(3,4,3,0) 50%)} /* um pouco mais escuro que o do caixa: o papel de presente branco fica atrás da frase */
.frase{position:absolute;left:60px;right:60px;bottom:150px;text-align:center;font-size:76px;line-height:1.12;font-weight:300;letter-spacing:-1px;text-shadow:0 2px 18px rgba(0,0,0,.45)}
.frase b{font-weight:800}
.frase i{font-style:normal;font-weight:800;color:#00c87a}
.faixa{position:absolute;left:0;right:0;bottom:0;height:26px;background:#00c87a}
</style></head><body><div class="cena"></div><div class="veu"></div>
<p class="frase">Tu vais passar a semana na<br><b>troca de presente</b> ou<br>no <b>plano de 2027</b><i>?</i></p>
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
