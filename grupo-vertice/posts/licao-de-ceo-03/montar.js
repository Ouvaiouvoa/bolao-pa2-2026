// Grupo Vértice, série "Lição de CEO" (releitura do livro Manual do CEO, de Josh Kaufman). Lição Nº 03: as 5 partes de toda empresa.
// Carrossel de 8 slides 1080x1350, só tipografia (não gasta crédito). Collab com @rodasemvoce.
// Cores do Grupo Vértice: azul-noite #05080F, prata #C3C9DD, lavanda #AAB2CC; slides claros em gelo #ECEEF4 com tinta azul-noite.
// Os logos oficiais (../../assets) são prateados: só entram nos slides escuros, sem mudar cor nem forma.
// Uso: node montar.js -> png/slide-1.png ... png/slide-8.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const RAIZ = path.join(DIR, '..', '..', '..');
const FONTES = path.join(RAIZ, 'rodasemvoce', 'previas', 'assets');
const ASSETS = path.join(DIR, '..', '..', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const SIMBOLO = b64(path.join(ASSETS, 'vertice-simbolo-recorte.png'), 'image/png');
const LOCKUP = b64(path.join(ASSETS, 'vertice-lockup-vertical.png'), 'image/png');

const NOITE = '#05080f', PRATA = '#c3c9dd', LAVANDA = '#aab2cc', GELO = '#eceef4', TINTA = '#0b1020', INDIGO = '#4b5580';
const TOTAL = 8;

const css = `
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif}
body.escuro{background:${NOITE};color:#fff}
body.escuro:before{content:"";position:absolute;inset:0;background:
  radial-gradient(900px 760px at 92% 6%,rgba(170,178,204,.17),rgba(170,178,204,0) 70%),
  radial-gradient(700px 600px at 0% 100%,rgba(111,120,150,.14),rgba(111,120,150,0) 70%)}
body.claro{background:${GELO};color:${TINTA}}
.topo{position:absolute;top:60px;left:96px;right:96px;height:56px;display:flex;align-items:center;justify-content:space-between}
.marca{display:flex;align-items:center;gap:16px;font-size:20px;font-weight:600;letter-spacing:.34em}
.marca img{height:52px}
.escuro .marca{color:${PRATA}} .claro .marca{color:${INDIGO}}
.conta{font-size:22px;font-weight:700;letter-spacing:.28em}
.escuro .conta{color:rgba(195,201,221,.6)} .claro .conta{color:rgba(11,16,32,.45)}
.selo{font-size:19px;font-weight:600;letter-spacing:.3em;color:#fff;padding:12px 20px;border:1.5px solid rgba(195,201,221,.7);border-radius:40px}
.selo b{color:${LAVANDA};font-weight:800}
.faixa{position:absolute;left:0;right:0;bottom:0;height:22px;background:linear-gradient(90deg,#6f7896,${LAVANDA} 50%,#6f7896)}
.bloco{position:absolute;left:96px;right:96px}
b{font-weight:800}
.escuro i{font-style:normal;font-weight:800;color:${LAVANDA}}
.claro i{font-style:normal;font-weight:800;color:${INDIGO}}
.rotulo{font-size:21px;font-weight:700;letter-spacing:.3em}
.escuro .rotulo{color:${LAVANDA}} .claro .rotulo{color:${INDIGO}}
/* capa */
.cinco{position:absolute;right:-70px;top:40px;font-size:1240px;line-height:1;font-weight:100;color:rgba(170,178,204,.10);letter-spacing:-40px}
.capa{top:330px;font-size:104px;line-height:1.06;font-weight:300;letter-spacing:-3px}
.partes{top:920px;font-size:27px;line-height:1.6;font-weight:400;color:${PRATA}}
.partes span{color:rgba(195,201,221,.4);padding:0 10px}
.seta{bottom:96px;font-size:24px;font-weight:700;letter-spacing:.28em;color:${LAVANDA}}
/* slide 2 */
.titulo{top:190px;font-size:66px;line-height:1.1;font-weight:300;letter-spacing:-1.5px}
.lista{top:480px}
.lista div{display:flex;align-items:baseline;gap:34px;padding:26px 0;border-top:2px solid rgba(11,16,32,.12)}
.lista div:last-child{border-bottom:2px solid rgba(11,16,32,.12)}
.lista small{font-size:54px;font-weight:200;color:${INDIGO};width:70px;letter-spacing:-1px}
.lista p{font-size:48px;font-weight:700;letter-spacing:-1px}
.fecho{bottom:100px;font-size:44px;line-height:1.2;font-weight:300}
/* partes */
.progresso{top:176px;display:flex;align-items:center;gap:12px}
.progresso span{width:64px;height:6px;border-radius:3px}
.escuro .progresso span{background:rgba(195,201,221,.2)} .escuro .progresso span.on{background:${LAVANDA}}
.claro .progresso span{background:rgba(11,16,32,.13)} .claro .progresso span.on{background:${INDIGO}}
.progresso em{font-style:normal;margin-left:14px;font-size:20px;font-weight:700;letter-spacing:.28em}
.escuro .progresso em{color:rgba(195,201,221,.6)} .claro .progresso em{color:rgba(11,16,32,.45)}
.num{top:236px;font-size:300px;line-height:1;font-weight:100;letter-spacing:-12px}
.escuro .num{color:${LAVANDA}} .claro .num{color:${INDIGO}}
.nome{top:560px;font-size:96px;line-height:1;font-weight:800;letter-spacing:-3px}
.def{top:696px;font-size:44px;line-height:1.25;font-weight:300}
.pergunta{bottom:110px;padding:42px 48px 46px;border-radius:26px}
.escuro .pergunta{background:rgba(170,178,204,.09);border-left:6px solid ${LAVANDA}} .claro .pergunta{background:rgba(75,85,128,.08);border-left:6px solid ${INDIGO}}
.pergunta .rotulo{font-size:21px}
.pergunta .texto{margin-top:20px;font-size:44px;line-height:1.22;font-weight:600;letter-spacing:-.5px}
/* final */
.final{top:200px;font-size:76px;line-height:1.1;font-weight:300;letter-spacing:-2px}
.cta{top:640px}
.cta p{font-size:34px;line-height:1.3;font-weight:300;color:${PRATA}}
.cta h2{margin-top:14px;font-size:50px;line-height:1.15;font-weight:800;letter-spacing:-1px}
.assina{bottom:80px;display:flex;flex-direction:column;align-items:center;gap:22px}
.assina img{height:250px}
.assina span{font-size:24px;font-weight:600;letter-spacing:.14em;color:${PRATA}}
`;

const topo = (n, tom) => `<div class="topo"><div class="marca">${n === TOTAL ? '' : `${tom === 'escuro' ? `<img src="${SIMBOLO}">` : ''}<span>GRUPO VÉRTICE</span>`}</div>
  ${n === 1 ? '<p class="selo">LIÇÃO DE CEO <b>Nº 03</b></p>' : `<p class="conta">${n}/${TOTAL}</p>`}</div>`;
const pagina = (n, tom, corpo) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body class="${tom}">${topo(n, tom)}${corpo}<div class="faixa"></div></body></html>`;

const PARTES = [
  ['Criar valor', 'Descobrir do que as pessoas precisam e oferecer algo que resolva de verdade.', 'Você sabe por que o cliente escolhe a sua empresa, e não a do lado?'],
  ['Atrair atenção', 'Fazer as pessoas certas saberem que você existe e quererem saber mais.', 'Quem ainda não conhece a sua empresa, como ficaria sabendo dela hoje?'],
  ['Vender', 'Transformar o interesse em compra, com confiança dos dois lados.', 'Quantas pessoas chegam interessadas e vão embora sem comprar?'],
  ['Entregar', 'Cumprir o que foi prometido, do jeito combinado, todas as vezes.', 'O cliente recebe o mesmo atendimento quando você não está?'],
  ['Cuidar do dinheiro', 'Fazer entrar mais do que sai e saber para onde vai cada real.', 'Você sabe, hoje, quanto sobra no fim do mês?'],
];

const slides = [];
slides.push(pagina(1, 'escuro', `<p class="cinco">5</p>
<p class="bloco capa">Toda empresa<br>tem <b>5 partes</b>.<br>Você passa<br>o dia em <b>qual</b><i>?</i></p>
<p class="bloco partes">Criar valor<span>·</span>Atrair atenção<span>·</span>Vender<span>·</span>Entregar<span>·</span>Cuidar do dinheiro</p>
<p class="bloco seta">› ARRASTA PRO LADO</p>`));
slides.push(pagina(2, 'claro', `<p class="bloco titulo">Toda empresa, da pequena à gigante, se resume a <b>5 partes</b> que dependem uma da outra.</p>
<div class="bloco lista">${PARTES.map((p, i) => `<div><small>0${i + 1}</small><p>${p[0]}</p></div>`).join('')}</div>
<p class="bloco fecho">Se falta uma delas,<br><b>o negócio não para de pé.</b></p>`));
PARTES.forEach(([nome, def, perg], i) => {
  const tom = i % 2 === 0 ? 'escuro' : 'claro';
  slides.push(pagina(i + 3, tom, `<div class="bloco progresso">${[0, 1, 2, 3, 4].map((k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}<em>PARTE ${i + 1} DE 5</em></div>
<p class="bloco num">0${i + 1}</p>
<p class="bloco nome">${nome}</p>
<p class="bloco def">${def}</p>
<div class="bloco pergunta"><p class="rotulo">PERGUNTA DE LÍDER</p><p class="texto">${perg}</p></div>`));
});
slides.push(pagina(8, 'escuro', `<p class="bloco final">O líder que passa o dia inteiro em <b>uma parte só</b> deixa as outras <b>quatro sem dono</b>.</p>
<div class="bloco cta"><p>Salve e responda aqui embaixo:</p><h2>Em qual parte você passou o seu dia ontem<i>?</i></h2></div>
<div class="bloco assina"><img src="${LOCKUP}"><span>@grupo.verticegestao</span></div>`));

(async () => {
  fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  for (let n = 1; n <= slides.length; n++) {
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(`slide ${n}: ${e.message}`));
    await pg.setContent(slides[n - 1]);
    await pg.evaluate(() => document.fonts.ready);
    const p = await pg.evaluate(() => {
      const r = [...document.querySelectorAll('.topo,.bloco')].map((e) => {
        const q = e.getBoundingClientRect();
        return { c: e.className, t: q.top, b: q.bottom, largo: e.scrollWidth > e.clientWidth + 1 };
      });
      r.sort((x, y) => x.t - y.t);
      const out = [];
      for (let i = 1; i < r.length; i++) if (r[i].t < r[i - 1].b + 20) out.push(`${r[i - 1].c} encosta em ${r[i].c}`);
      r.filter((x) => x.largo || x.b > 1300).forEach((x) => out.push(`${x.c} fora da margem`));
      return out;
    });
    p.forEach((s) => erros.push(`slide ${n}: ${s}`));
    await pg.screenshot({ path: path.join(DIR, 'png', `slide-${n}.png`) });
    await pg.close();
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log(`ok: ${slides.length} slides em png/`);
})();
