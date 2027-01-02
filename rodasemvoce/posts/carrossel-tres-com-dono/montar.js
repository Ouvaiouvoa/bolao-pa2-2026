// Carrossel de 2 slides "Janeiro chegou. As tuas 3 já têm dono?" (02/01/2027), só tipografia, sem crédito de IA.
// Continua o post de 29/12 ("escolhe 3 coisas que o time pode assumir em janeiro").
// Estilo dos carrosséis do @rodasemvoce: grafite #1E201F e creme #F4F1EA alternados, verde #00C87A no escuro e #006B41 no claro,
// linha de topo pequena com contador "N/2" e "› ARRASTA PRO LADO" no primeiro slide.
// Slide 1: a pergunta. Slide 2: ficha com 3 linhas em branco (tarefa, dono, prazo) para salvar e preencher.
// Uso: node montar.js -> png/slide-1.png e png/slide-2.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const CREME = '#f4f1ea', VERDE = '#00c87a', TINTA = '#006b41', GRAFITE = '#1e201f';

const base = `
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:Anton;src:url(${b64(path.join(FONTES, 'anton-latin.woff2'), 'font/woff2')}) format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif}
.topo{position:absolute;top:96px;left:96px;right:96px;display:flex;justify-content:space-between;font-size:24px;font-weight:700;letter-spacing:.32em}
.faixa{position:absolute;left:0;right:0;bottom:0;height:26px}`;

const slide1 = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${base}
body{background:${GRAFITE};color:${CREME}}
body:before{content:"";position:absolute;inset:0;background:radial-gradient(900px 800px at 88% 12%,rgba(0,200,122,.12),rgba(0,200,122,0) 70%)}
.topo{color:${VERDE}} .topo span:last-child{color:rgba(244,241,234,.55)}
.frase{position:absolute;left:96px;right:96px;top:250px;font-size:112px;line-height:1.04;font-weight:300;letter-spacing:-3px}
.frase b{font-weight:800}
.frase .num{font-family:Anton,sans-serif;font-weight:400;color:${VERDE};font-size:150px;letter-spacing:0;line-height:.8}
.frase i{font-style:normal;font-weight:800;color:${VERDE}}
.contexto{position:absolute;left:96px;right:96px;top:800px;font-size:38px;line-height:1.35;font-weight:300;color:rgba(244,241,234,.82)}
.contexto b{font-weight:700;color:${CREME}}
.seta{position:absolute;left:96px;bottom:110px;font-size:26px;font-weight:700;letter-spacing:.28em;color:${VERDE}}
.faixa{background:${VERDE}}
</style></head><body>
<p class="topo"><span>JANEIRO · 2027</span><span>1/2</span></p>
<p class="frase">Janeiro chegou.<br>As tuas <span class="num">3</span><br>já têm <b>dono</b><i>?</i></p>
<p class="contexto">No último post de 2026, tu escolheste <b>3 tarefas que só passavam por ti</b> para o time assumir em janeiro. Agora é hora de conferir se cada uma tem alguém responsável por ela.</p>
<p class="seta">› ARRASTA PRO LADO</p>
<div class="faixa"></div></body></html>`;

const linha = (n) => `<div class="linha"><span class="n">${n}</span>
  <div class="campo tarefa"><small>tarefa</small><span></span></div>
  <div class="campo dono"><small>dono</small><span></span></div>
  <div class="campo prazo"><small>prazo</small><span></span></div></div>`;

const slide2 = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${base}
body{background:${CREME};color:${GRAFITE}}
.topo{color:${TINTA}} .topo span:last-child{color:rgba(30,32,31,.5)}
.titulo{position:absolute;left:96px;right:96px;top:170px;font-size:62px;line-height:1.08;font-weight:300;letter-spacing:-1.5px}
.guia{position:absolute;left:96px;right:96px;top:350px;display:flex;flex-direction:column;gap:22px}
.guia div{display:flex;gap:24px;align-items:baseline}
.guia small{flex:0 0 150px;font-size:22px;font-weight:800;letter-spacing:.24em;color:${TINTA}}
.guia p{font-size:32px;line-height:1.3;font-weight:400}
.guia p b{font-weight:800}
.titulo b{font-weight:800}
.ficha{position:absolute;left:96px;right:96px;top:690px}
.linha{display:flex;align-items:flex-end;gap:28px;padding:26px 0 24px;border-top:2px solid rgba(30,32,31,.14)}
.linha:last-child{border-bottom:2px solid rgba(30,32,31,.14)}
.n{font-family:Anton,sans-serif;font-size:76px;line-height:.82;color:${TINTA};width:52px}
.campo{display:flex;flex-direction:column;gap:16px}
.campo small{font-size:20px;font-weight:700;letter-spacing:.26em;text-transform:uppercase;color:rgba(30,32,31,.5)}
.campo span{display:block;height:2px;background:rgba(30,32,31,.55)}
.tarefa{flex:2.2}.dono{flex:1.3}.prazo{flex:1}
.fecho{position:absolute;left:96px;right:96px;bottom:96px;font-size:40px;line-height:1.18;font-weight:300;letter-spacing:-.5px}
.fecho b{font-weight:800;color:${TINTA}}
.faixa{background:${TINTA}}
</style></head><body>
<p class="topo"><span>JANEIRO · 2027</span><span>2/2</span></p>
<p class="titulo"><b>Salva</b> e completa<br>com o teu time:</p>
<div class="guia">
  <div><small>TAREFA</small><p>O que só passava por ti. Ex.: <b>aprovar troca</b>, fechar o caixa, fazer a escala.</p></div>
  <div><small>DONO</small><p><b>Uma pessoa, com nome.</b> “O time” não é dono.</p></div>
  <div><small>PRAZO</small><p>O dia em que ela passa a fazer <b>sem te chamar</b>.</p></div>
</div>
<div class="ficha">${linha(1)}${linha(2)}${linha(3)}</div>
<p class="fecho">Tarefa sem dono<br><b>volta para a tua mesa.</b></p>
<div class="faixa"></div></body></html>`;

(async () => {
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  for (const [n, html] of [[1, slide1], [2, slide2]]) {
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(`slide ${n}: ${e.message}`));
    await pg.setContent(html);
    await pg.evaluate(() => document.fonts.ready);
    // nenhum bloco de texto pode encostar no outro nem sair da margem
    const sobra = await pg.evaluate(() => {
      const r = [...document.querySelectorAll('.topo,.frase,.contexto,.seta,.titulo,.guia,.ficha,.fecho')].map((e) => ({ c: e.className, t: e.getBoundingClientRect().top, b: e.getBoundingClientRect().bottom, l: e.scrollWidth > e.clientWidth + 1 }));
      r.sort((x, y) => x.t - y.t);
      const p = [];
      for (let i = 1; i < r.length; i++) if (r[i].t < r[i - 1].b + 24) p.push(`${r[i - 1].c} encosta em ${r[i].c}`);
      r.filter((x) => x.l || x.b > 1300).forEach((x) => p.push(`${x.c} fora da margem`));
      return p;
    });
    sobra.forEach((s) => erros.push(`slide ${n}: ${s}`));
    await pg.screenshot({ path: path.join(DIR, 'png', `slide-${n}.png`) });
    await pg.close();
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log('ok: png/slide-1.png, png/slide-2.png');
})();
