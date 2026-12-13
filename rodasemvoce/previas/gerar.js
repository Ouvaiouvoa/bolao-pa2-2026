// Prévias da direção de arte do @rodasemvoce (v1).
// Monta cada peça em HTML com as fontes da marca (Anton + Inter) e fotografa com Playwright.
// Uso: node rodasemvoce/previas/gerar.js   (gera os PNGs em rodasemvoce/previas/png/)
// A arte de fundo vem do Higgsfield, SEM texto. O texto é sempre aplicado aqui,
// para a tipografia sair igual em todas as peças.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const SAIDA = path.join(DIR, 'png');
const asset = (f) => 'data:' + (f.endsWith('.woff2') ? 'font/woff2' : 'image/jpeg') + ';base64,' +
  fs.readFileSync(path.join(DIR, 'assets', f)).toString('base64');

// Tokens da marca (iguais aos do site, metodo-roda/assets/roda.css)
const C = {
  preto: '#030403', superficie: '#101211', borda: '#232825',
  creme: '#f4f1ea', apoio: '#aeb2aa', verde: '#00c87a', verdeClaro: '#1fe293',
  verdeTinta: '#006b41', papel: '#faebc9',
};

const base = `
@font-face{font-family:Anton;src:url(${asset('anton-latin.woff2')}) format('woff2')}
@font-face{font-family:Inter;src:url(${asset('inter-latin.woff2')}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:var(--w);height:var(--h);overflow:hidden;font-family:Inter,sans-serif;position:relative}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:.98;letter-spacing:.005em}
.selo{display:inline-flex;align-items:center;gap:14px;padding:12px 22px;border-radius:999px;font-size:24px;font-weight:600}
.selo i{width:12px;height:12px;border-radius:50%;background:${C.verde}}
.selo b{letter-spacing:.12em;text-transform:uppercase;color:${C.verde};font-weight:800}
.selo s{width:1px;height:26px;background:currentColor;opacity:.35}
.rodape{position:absolute;left:72px;right:72px;bottom:64px;display:flex;justify-content:space-between;align-items:center;font-size:26px;font-weight:600}
`;

const pecas = [
  {
    nome: '01-carrossel-capa-gravura', w: 1080, h: 1350,
    html: `
<style>
body{background:${C.papel} url(${asset('gravura-balcao.jpg')}) center/cover;color:${C.preto}}
.txt{position:absolute;left:72px;right:90px;top:96px}
h1{font-size:132px;margin-top:40px}
h1 em{font-style:normal;color:${C.verdeTinta}}
.selo{background:${C.preto};color:${C.creme}}
p{font-size:34px;line-height:1.35;margin-top:34px;max-width:560px;font-weight:500}
.rodape{color:${C.preto};right:auto;gap:40px}
</style>
<div class="txt">
  <span class="selo"><i></i><b>Delegar</b><s></s>Método RODA</span>
  <h1>O balcão não pode depender de <em>você</em></h1>
  <p>Três sinais de que a loja só anda quando você está nela.</p>
</div>
<div class="rodape"><span>@rodasemvoce</span><span>Arraste →</span></div>`,
  },
  {
    nome: '02-carrossel-movimentos', w: 1080, h: 1350,
    html: `
<style>
body{background:${C.preto};color:${C.creme}}
.txt{position:absolute;inset:96px 72px 150px}
h1{font-size:104px}
h1 em{font-style:normal;color:${C.verde}}
ol{list-style:none;padding:0;margin-top:56px;display:grid;gap:22px}
li{display:grid;grid-template-columns:120px 1fr;gap:30px;align-items:center;padding:26px 28px;border:1px solid ${C.borda};border-radius:22px;background:${C.superficie}}
li b{font-family:Anton,sans-serif;font-weight:400;font-size:84px;line-height:1;color:${C.preto};background:${C.verde};border-radius:16px;text-align:center;padding:10px 0}
li strong{display:block;font-size:36px;font-weight:800}
li small{font-size:22px;color:${C.verde};font-weight:700;margin-left:12px}
li span{display:block;font-size:26px;line-height:1.35;color:${C.apoio};margin-top:6px}
.rodape{color:${C.apoio}}
</style>
<div class="txt">
  <h1>Os 4 movimentos do <em>RODA</em></h1>
  <ol>
    <li><b>R</b><div><strong>Reconhecer<small>dias 1 e 2</small></strong><span>Anote tudo o que chega até você e veja o que trava quando você não responde.</span></div></li>
    <li><b>O</b><div><strong>Organizar<small>dias 3 e 4</small></strong><span>Escreva como você decide hoje e transforme isso numa regra simples.</span></div></li>
    <li><b>D</b><div><strong>Delegar<small>dias 5 e 6</small></strong><span>Passe a decisão para uma pessoa, com a regra e o limite combinados.</span></div></li>
    <li><b>A</b><div><strong>Acompanhar<small>dia 7</small></strong><span>Revise o que ela decidiu, ajuste a regra e escolha a próxima decisão.</span></div></li>
  </ol>
</div>
<div class="rodape"><span>@rodasemvoce</span><span>2 / 6</span></div>`,
  },
  {
    nome: '03-carrossel-cta-retrato', w: 1080, h: 1350,
    html: `
<style>
body{background:${C.preto} url(${asset('retrato.jpg')}) center top/cover;color:${C.creme}}
body::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,4,3,0) 30%,rgba(3,4,3,.86) 62%,${C.preto} 88%)}
.txt{position:absolute;left:72px;right:72px;bottom:170px;z-index:1}
.selo{background:rgba(16,18,17,.85);border:1px solid ${C.borda};color:${C.creme}}
h1{font-size:112px;margin-top:30px}
h1 em{font-style:normal;color:${C.verde}}
p{font-size:32px;line-height:1.35;margin-top:26px;color:${C.apoio};max-width:900px}
.rodape{z-index:1;color:${C.apoio}}
</style>
<div class="txt">
  <span class="selo"><i></i><b>Andréa Arrais</b><s></s>Gestão sem achismo</span>
  <h1>Salva. Amanhã você testa o <em>primeiro</em> movimento.</h1>
  <p>E manda para o gerente que ainda fecha a loja todo dia.</p>
</div>
<div class="rodape"><span>@rodasemvoce</span><span>6 / 6</span></div>`,
  },
  {
    nome: '04-reels-capa-noite', w: 1080, h: 1920,
    html: `
<style>
body{background:${C.preto} url(${asset('noite-notebook.jpg')}) center/cover;color:${C.creme}}
body::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,${C.preto} 8%,rgba(3,4,3,.55) 38%,rgba(3,4,3,0) 60%)}
.txt{position:absolute;left:72px;right:150px;top:420px}
h1{font-size:150px}
h1 em{font-style:normal;color:${C.verde}}
.selo{background:rgba(16,18,17,.85);border:1px solid ${C.borda};color:${C.creme};margin-bottom:34px}
</style>
<div class="txt">
  <span class="selo"><i></i><b>Reconhecer</b><s></s>Método RODA</span>
  <h1>22h e a loja ainda espera <em>você</em> responder?</h1>
</div>`,
  },
];

// Guias de área segura do Reels (Instagram 9:16): topo 250 px, base 440 px, lateral direita 150 px.
const guia = `<div style="position:absolute;inset:0;pointer-events:none;z-index:9;font:600 24px Inter;color:#ff5a4f">
  <div style="position:absolute;left:0;right:0;top:0;height:250px;background:rgba(255,90,79,.22);border-bottom:3px dashed #ff5a4f;padding:20px 30px">Topo: nome e áudio</div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:440px;background:rgba(255,90,79,.22);border-top:3px dashed #ff5a4f;padding:20px 30px">Base: legenda e botões</div>
  <div style="position:absolute;right:0;top:250px;bottom:440px;width:150px;background:rgba(255,90,79,.14);border-left:3px dashed #ff5a4f"></div>
  <div style="position:absolute;left:0;right:0;top:${(1920 - 1350) / 2}px;height:1350px;border:3px solid #ffd24a"></div>
  <div style="position:absolute;left:30px;top:${(1920 - 1350) / 2 + 1350 - 44}px;color:#ffd24a">Corte 4:5 no feed</div></div>`;

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  for (const p of pecas) {
    for (const comGuia of p.h === 1920 ? [false, true] : [false]) {
      const pg = await b.newPage({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: 1 });
      pg.on('pageerror', (e) => erros.push(p.nome + ': ' + e.message));
      await pg.setContent(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>:root{--w:${p.w}px;--h:${p.h}px}${base}</style></head><body>${p.html}${comGuia ? guia : ''}</body></html>`);
      await pg.evaluate(() => document.fonts.ready);
      await pg.screenshot({ path: path.join(SAIDA, p.nome + (comGuia ? '-guias' : '') + '.png') });
      await pg.close();
    }
  }
  await b.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok:', fs.readdirSync(SAIDA).join(', '));
})();
