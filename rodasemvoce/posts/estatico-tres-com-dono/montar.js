// Post estático tipográfico "Janeiro chegou. As tuas 3 já têm dono?" (02/01/2027), sem crédito de IA.
// Continua o post de 29/12 ("escolhe 3 coisas que o time pode assumir em janeiro").
// Fundo grafite #1E201F, creme #F4F1EA, verde #00C87A só no destaque, faixa verde na base (identidade do @rodasemvoce).
// Embaixo, uma ficha com 3 linhas em branco (tarefa, dono, prazo) para o leitor salvar e preencher.
// Uso: node montar.js -> png/post.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const CREME = '#f4f1ea', VERDE = '#00c87a', GRAFITE = '#1e201f';

const linha = (n) => `<div class="linha"><span class="n">${n}</span>
  <div class="campo tarefa"><small>tarefa</small><span></span></div>
  <div class="campo dono"><small>dono</small><span></span></div>
  <div class="campo prazo"><small>prazo</small><span></span></div></div>`;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:Anton;src:url(${b64(path.join(FONTES, 'anton-latin.woff2'), 'font/woff2')}) format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;background:${GRAFITE};font-family:Inter,sans-serif;color:${CREME}}
body:before{content:"";position:absolute;inset:0;background:radial-gradient(900px 700px at 85% 8%,rgba(0,200,122,.10),rgba(0,200,122,0) 70%)}
.topo{position:absolute;top:110px;left:96px;font-size:24px;font-weight:700;letter-spacing:.32em;color:${VERDE}}
.frase{position:absolute;top:170px;left:96px;right:96px;font-size:92px;line-height:1.06;font-weight:300;letter-spacing:-2.5px}
.frase b{font-weight:800}
.frase .num{font-family:Anton,sans-serif;font-weight:400;color:${VERDE};font-size:118px;letter-spacing:0;line-height:.8}
.frase i{font-style:normal;font-weight:800;color:${VERDE}}
.ficha{position:absolute;left:96px;right:96px;top:600px}
.linha{display:flex;align-items:flex-end;gap:28px;padding:34px 0 30px;border-top:2px solid rgba(244,241,234,.16)}
.linha:last-child{border-bottom:2px solid rgba(244,241,234,.16)}
.n{font-family:Anton,sans-serif;font-size:96px;line-height:.82;color:${VERDE};width:64px}
.campo{display:flex;flex-direction:column;gap:20px}
.campo small{font-size:20px;font-weight:700;letter-spacing:.26em;text-transform:uppercase;color:rgba(244,241,234,.55)}
.campo span{display:block;height:2px;background:rgba(244,241,234,.5)}
.tarefa{flex:2.2}.dono{flex:1.3}.prazo{flex:1}
.rodape{position:absolute;left:96px;right:96px;bottom:92px;font-size:30px;font-weight:400;color:rgba(244,241,234,.78)}
.rodape b{font-weight:800;color:${CREME}}
.faixa{position:absolute;left:0;right:0;bottom:0;height:26px;background:${VERDE}}
</style></head><body>
<p class="topo">JANEIRO · 2027</p>
<p class="frase">Janeiro chegou.<br>As tuas <span class="num">3</span><br>já têm <b>dono</b><i>?</i></p>
<div class="ficha">${linha(1)}${linha(2)}${linha(3)}</div>
<p class="rodape"><b>Salva</b> e preenche com o teu time esta semana.</p>
<div class="faixa"></div></body></html>`;

(async () => {
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.setContent(html);
  await pg.evaluate(() => document.fonts.ready);
  const caixa = await pg.evaluate(() => {
    const f = document.querySelector('.frase').getBoundingClientRect();
    const h = document.querySelector('.ficha').getBoundingClientRect();
    const r = document.querySelector('.rodape').getBoundingClientRect();
    return { fraseFim: f.bottom, fichaIni: h.top, fichaFim: h.bottom, rodapeIni: r.top, largo: document.querySelector('.frase').scrollWidth > document.querySelector('.frase').clientWidth + 1 };
  });
  if (caixa.largo) erros.push('frase mais larga que a margem');
  if (caixa.fraseFim > caixa.fichaIni - 30) erros.push(`frase encosta na ficha (${Math.round(caixa.fraseFim)} > ${Math.round(caixa.fichaIni)})`);
  if (caixa.fichaFim > caixa.rodapeIni - 30) erros.push(`ficha encosta no rodapé (${Math.round(caixa.fichaFim)} > ${Math.round(caixa.rodapeIni)})`);
  const saida = path.join(DIR, 'png', 'post.png');
  await pg.screenshot({ path: saida });
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log('ok:', saida, JSON.stringify(caixa));
})();
