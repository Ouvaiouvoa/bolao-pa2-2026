// Carrossel "O piloto mais rápido do mundo não troca o próprio pneu".
// Estilo da referência enviada pela Andréa em 14/12: uma frase por slide, fundos claro e escuro alternados,
// foto em preto e branco com uma só cor (o verde da marca) nos slides 1 e 2, slide final em cor cheia.
// Cenas: cenas/1.png, cenas/2.png e cenas/4.png (Higgsfield). Uso: node .../montar.js -> png/slide-01.png ... slide-08.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const C = {
  claro: '#f4f1ea', escuro: '#1e201f', verde: '#00c87a', tinta: '#006b41', preto: '#030403',
  textoClaro: '#2a2c2b', cinzaClaro: '#7d807e', textoEscuro: '#f4f1ea', cinzaEscuro: '#9a9d9b',
};
const TOPO = 'O piloto mais rápido do mundo não troca o próprio pneu.';

function cena(n) {
  const f = path.join(DIR, 'cenas', `${n}.png`);
  return fs.existsSync(f) ? b64(f, 'image/png') : null;
}

// <em> = destaque em verde. "segunda" = frase de apoio em cinza.
const slides = [
  { tipo: 'capa' },
  { tipo: 'foto', frase: 'Na Fórmula 1, trocar<br>os 4 pneus leva<br><em>uns 2 segundos.</em>' },
  { tipo: 'claro', frase: 'Cerca de 20 pessoas em volta do carro. <em>Cada uma sabe o&nbsp;que fazer.</em>' },
  { tipo: 'foto', frase: 'E o piloto <em>não<br>desce do carro.</em>',
    segunda: 'Não confere o pneu.<br>Não pergunta se apertaram.<br>Ele confia no time.' },
  { tipo: 'claro', frase: 'Agora pensa na tua loja. Quantos pneus só são trocados <em>quando tu desces do carro?</em>' },
  { tipo: 'escuro', frase: 'Se tu diriges e também trocas o&nbsp;pneu, a loja passa o&nbsp;dia <em>parada no box.</em>' },
  { tipo: 'claro', frase: 'Teu trabalho é montar o time que troca o&nbsp;pneu em&nbsp;2&nbsp;segundos <em>sem te chamar.</em>' },
  { tipo: 'fim' },
];

const css = `
@font-face{font-family:Anton;src:url(${b64(path.join(FONTES, 'anton-latin.woff2'), 'font/woff2')}) format('woff2')}
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif}
.claro,.capa{background:${C.claro};color:${C.textoClaro}}
.escuro,.foto{background:${C.escuro};color:${C.textoEscuro}}
.fim{background:${C.verde};color:${C.preto}}
.cena{position:absolute;inset:0;background-size:cover;background-position:center}
.topo{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:21px;font-weight:500;opacity:.6}
.conta{position:absolute;top:34px;right:44px;font-size:30px;font-weight:500;padding:12px 22px;border-radius:999px;background:rgba(0,0,0,.07)}
.escuro .conta,.foto .conta{background:rgba(255,255,255,.08)}
.fim .conta{background:rgba(3,4,3,.12)}
.bloco{position:absolute;left:96px;right:80px;top:50%;transform:translateY(-58%)}
.frase{font-weight:800;font-size:90px;line-height:1.1;letter-spacing:-1.5px;text-wrap:pretty}
.claro .frase em{font-style:normal;color:${C.tinta}}
.escuro .frase em,.foto .frase em{font-style:normal;color:${C.verde}}
.segunda{font-weight:800;font-size:50px;line-height:1.18;letter-spacing:-.8px;color:${C.cinzaEscuro};margin-top:30px}
.arrasta{margin-top:44px;font-size:28px;font-weight:600;letter-spacing:.5px;text-transform:uppercase;opacity:.75}
.arrasta b{color:${C.verde};font-weight:800;margin-right:12px}
.claro .arrasta b{color:${C.tinta}}
.foto .bloco{top:150px;transform:none;left:70px;right:70px;text-align:center}
.foto .frase{font-size:84px}
.capa .perfil{position:absolute;top:52px;left:0;right:0;text-align:center;font-size:26px;font-weight:700;color:${C.textoClaro}}
.capa .bloco{top:122px;transform:none}
.capa .cena{background-size:112%;background-position:right bottom}
.capa .veu{position:absolute;inset:0;background:linear-gradient(180deg,rgba(244,241,234,.62) 0%,rgba(244,241,234,.4) 38%,rgba(244,241,234,0) 55%)}
.capa .antes{font-weight:800;font-size:60px;letter-spacing:-1px;color:#3e403f;line-height:1.08}
.capa h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:128px;white-space:nowrap;line-height:.98;color:${C.tinta};margin-top:30px}
.capa .depois{margin-top:26px;font-size:31px;font-weight:600;line-height:1.3;color:#2a2c2b;white-space:nowrap}
.capa .depois b{color:${C.tinta};font-weight:800;margin-right:10px}
.fim .bloco{text-align:center;left:80px;right:80px}
.fim .grande{font-weight:800;font-size:96px;line-height:1.04;letter-spacing:-1.5px}
.fim .media{font-weight:800;font-size:60px;line-height:1.12;letter-spacing:-1px;margin-top:22px}
.fim .pergunta{font-size:36px;line-height:1.35;font-weight:500;margin-top:44px}
.fim .botao{display:inline-block;margin-top:44px;background:rgba(3,4,3,.12);font-size:34px;font-weight:800;padding:22px 40px;border-radius:12px}
`;

function corpo(s, n) {
  const arrasta = '<p class="arrasta"><b>›</b>Arrasta pro lado</p>';
  if (s.tipo === 'capa') {
    return `<p class="perfil">@rodasemvoce</p>
<div class="bloco"><p class="antes">O piloto mais rápido<br>do mundo</p>
<h1>Não troca o<br>próprio pneu.</h1>
<p class="depois"><b>›</b>O que a Fórmula 1 ensina a quem gerencia loja.</p></div>`;
  }
  if (s.tipo === 'fim') {
    return `<div class="bloco"><p class="grande">Pilotos ganham<br>corridas.</p>
<p class="media">Equipes ganham<br>campeonatos.</p>
<p class="pergunta">Na tua loja, qual pneu ainda só é trocado<br>quando tu desces do carro? Me conta aqui<br>nos comentários.</p>
<span class="botao">Salva e manda para outro gestor.</span></div>`;
  }
  return `<div class="bloco"><p class="frase">${s.frase}</p>${s.segunda ? `<p class="segunda">${s.segunda}</p>` : ''}${arrasta}</div>`;
}

(async () => {
  const saida = path.join(DIR, 'png');
  fs.mkdirSync(saida, { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i];
    const n = i + 1;
    const img = s.tipo === 'capa' || s.tipo === 'foto' ? cena(n) : null;
    if ((s.tipo === 'capa' || s.tipo === 'foto') && !img) erros.push(`slide ${n}: falta cenas/${n}.png`);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body class="${s.tipo}">${img ? `<div class="cena" style="background-image:url(${img})"></div>` : ''}${s.tipo === 'capa' ? '<div class="veu"></div>' : ''}
${s.tipo !== 'capa' ? `<p class="topo">${TOPO}</p><span class="conta">${n}/8</span>` : ''}
${corpo(s, n)}
</body></html>`;
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(`slide ${n}: ${e.message}`));
    await pg.setContent(html);
    await pg.evaluate(() => document.fonts.ready);
    const m = await pg.evaluate(() => {
      const bl = document.querySelector('.bloco').getBoundingClientRect();
      const largos = [...document.querySelectorAll('.bloco *')].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
      return { top: Math.round(bl.top), bottom: Math.round(bl.bottom), right: Math.round(bl.right), largos };
    });
    if (m.largos || m.right > 1080 - 60) erros.push(`slide ${n}: texto passa da margem`);
    if (m.bottom > 1350 - 60 || m.top < 90) erros.push(`slide ${n}: texto fora da área (${m.top} a ${m.bottom}px)`);
    console.log(`slide ${n}: texto de ${m.top} a ${m.bottom}px`);
    await pg.screenshot({ path: path.join(saida, `slide-0${n}.png`) });
    await pg.close();
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log('ok: 8 slides em', saida);
})();
