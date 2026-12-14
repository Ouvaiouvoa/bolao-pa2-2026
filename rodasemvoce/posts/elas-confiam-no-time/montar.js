// Carrossel "Elas confiam no time" (casos Nordstrom, Ritz-Carlton, Toyota, Semco).
// Monta os 8 slides em 1080x1350 com as fontes da marca sobre as cenas 3D do Higgsfield.
// Cenas: cenas/1.png ... cenas/8.png (o slide 7 não usa cena). Sem a cena, sai um fundo de espera.
// Uso: node rodasemvoce/posts/elas-confiam-no-time/montar.js   -> png/slide-01.png ... slide-08.png

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const C = { preto: '#030403', creme: '#f4f1ea', apoio: '#d7d3ca', verde: '#00c87a', borda: '#232825', caixa: '#101211' };

function cena(n) {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    const f = path.join(DIR, 'cenas', `${n}.${ext}`);
    if (fs.existsSync(f)) return b64(f, ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`);
  }
  return null;
}

// <em> marca o trecho em verde.
const slides = [
  { tipo: 'topo', t: 140, titulo: 'Elas confiam<br>no time.<br><em>Tu conferes<br>tudo.</em>',
    apoio: ['4 empresas que deram a decisão para quem está na ponta. E o que dá para copiar na tua loja amanhã.'], canto: 'Arrasta →' },
  { tipo: 'topo', t: 124, titulo: 'Na tua loja,<br>tudo passa pelo<br><em>teu carimbo.</em>',
    apoio: ['Desconto, troca, escala, fechamento de caixa. Se tu não estás, a fila espera.'] },
  { tipo: 'caso', etiqueta: 'Caso 01 · Nordstrom · Lojas, EUA', titulo: 'Uma regra só.<br><em>E mais nenhuma.</em>',
    apoio: '“Use o bom senso em todas as situações.” É a regra que a Nordstrom, rede de lojas dos EUA, ficou famosa por entregar a quem começa.',
    loja: 'Menos aviso no mural. Mais exemplo real do que é bom senso aqui dentro.' },
  { tipo: 'caso', etiqueta: 'Caso 02 · Ritz-Carlton · Hotéis', titulo: 'US$ 2.000 por hóspede.<br><em>Sem pedir ao gerente.</em>',
    apoio: 'A Ritz-Carlton ficou famosa por deixar cada funcionário gastar até esse valor para resolver na hora o problema de um hóspede.',
    loja: 'Define até quanto quem atende pode resolver sozinho: um desconto, uma troca, uma cortesia.' },
  { tipo: 'caso', etiqueta: 'Caso 03 · Toyota · Fábrica', titulo: 'Quem vê o problema<br><em>puxa a corda.</em>',
    apoio: 'Na Toyota, quem está na linha puxa uma corda quando vê um defeito. O líder vem ajudar na hora. Se não resolve a tempo, a linha para.',
    loja: 'Combina um sinal de “preciso de ajuda”. Tu vais quando chamam, em vez de rondar a loja o dia inteiro.' },
  { tipo: 'caso', etiqueta: 'Caso 04 · Semco · Brasil', titulo: 'O time definia<br><em>o próprio horário.</em>',
    apoio: 'Na Semco, Ricardo Semler passou ao time a decisão sobre horários. Ele conta isso no livro Virando a Própria Mesa, de 1988.',
    loja: 'Deixa o time montar a escala da semana. Tu dás a regra: cobertura mínima em cada turno. Eles fecham os nomes.' },
  { tipo: 'verde', rotulo: 'O padrão', titulo: 'O que as 4<br>têm em comum',
    itens: ['A decisão fica com<br>quem está na ponta.', 'A regra vem antes,<br>curta e clara.', 'O líder aparece para<br>ajudar, não para conferir.'] },
  { tipo: 'topo', t: 116, titulo: 'E na tua loja?<br><em>O que o time decide<br>sem te chamar?</em>',
    apoio: ['Escreve uma decisão nos comentários.', 'Salva para a próxima reunião e manda para o gestor que ainda carimba tudo.'], icones: true },
];

const icones = `<div class="icones">
<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>
<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>
<svg viewBox="0 0 24 24"><path d="M21 3L3 10.5l7 2.5 2.5 7z M10 13l11-10"/></svg>
</div>`;

const css = `
@font-face{font-family:Anton;src:url(${b64(path.join(FONTES, 'anton-latin.woff2'), 'font/woff2')}) format('woff2')}
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:${C.creme};background:${C.preto}}
.cena{position:absolute;inset:0;background-size:cover;background-position:center}
.espera{position:absolute;inset:0;background:radial-gradient(90% 60% at 50% 50%,#1b2420 0%,${C.preto} 75%);display:grid;place-items:center;font:600 30px Inter;color:rgba(244,241,234,.35)}
.veu{position:absolute;inset:0}
.topo .veu{background:linear-gradient(180deg,rgba(3,4,3,.92) 0%,rgba(3,4,3,.75) 38%,rgba(3,4,3,0) 62%),linear-gradient(0deg,rgba(3,4,3,.92) 0%,rgba(3,4,3,.6) 10%,rgba(3,4,3,0) 22%)}
.caso .veu{background:linear-gradient(0deg,rgba(3,4,3,1) 0%,rgba(3,4,3,.96) 40%,rgba(3,4,3,.55) 54%,rgba(3,4,3,0) 66%),linear-gradient(180deg,rgba(3,4,3,.55) 0%,rgba(3,4,3,0) 14%)}
.grao{position:absolute;inset:0;opacity:.07;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='240' height='240' filter='url(%23g)'/></svg>")}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:.98;letter-spacing:.5px}
h1 em{font-style:normal;color:${C.verde}}
.txt{position:absolute;left:72px;right:72px}
.topo .txt{top:80px}
.topo .apoio{font-size:36px;line-height:1.35;font-weight:500;color:${C.apoio};margin-top:28px;max-width:900px}
.topo .apoio + .apoio{margin-top:14px}
.etiqueta{position:absolute;top:80px;left:72px;background:${C.creme};color:${C.preto};font:800 22px Inter;letter-spacing:2px;text-transform:uppercase;padding:12px 18px}
.caso .txt{bottom:150px}
.caso h1{font-size:96px}
.caso .apoio{font-size:31px;line-height:1.38;font-weight:500;color:${C.apoio};margin-top:22px}
.loja{margin-top:28px;background:${C.caixa};border-left:6px solid ${C.verde};padding:22px 26px}
.loja b{display:block;font:800 22px Inter;letter-spacing:2px;color:${C.verde};margin-bottom:10px}
.loja p{font-size:31px;line-height:1.36;font-weight:500;color:${C.creme}}
.verde{background:${C.verde};color:${C.preto}}
.verde .txt{top:80px}
.rotulo{font:800 24px Inter;letter-spacing:3px;text-transform:uppercase;margin-bottom:22px}
.verde h1{font-size:150px;color:${C.preto}}
.lista{margin-top:64px;border-top:3px solid ${C.preto}}
.item{display:flex;align-items:center;gap:40px;padding:36px 0;border-bottom:3px solid ${C.preto}}
.item span{font-family:Anton,sans-serif;font-size:140px;line-height:.9;color:transparent;-webkit-text-stroke:3px ${C.preto};width:92px;flex:none;text-align:center}
.item p{font-family:Anton,sans-serif;text-transform:uppercase;font-size:60px;line-height:1.04}
.icones{display:flex;gap:34px;margin-top:40px}
.icones svg{width:56px;height:56px;fill:none;stroke:${C.verde};stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round}
.rodape{position:absolute;left:72px;right:72px;bottom:82px;display:flex;justify-content:space-between;font-size:26px;font-weight:600}
.barra{position:absolute;left:72px;right:72px;bottom:48px;display:flex;gap:10px}
.barra i{flex:1;height:6px;background:${C.borda}}
.barra i.on{background:${C.verde}}
.verde .barra i{background:rgba(3,4,3,.25)}
.verde .barra i.on{background:${C.preto}}
`;

(async () => {
  const saida = path.join(DIR, 'png');
  fs.mkdirSync(saida, { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  const faltam = [];
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i];
    const n = i + 1;
    let fundo = '';
    if (s.tipo !== 'verde') {
      const img = cena(n);
      if (img) fundo = `<div class="cena" style="background-image:url(${img})"></div>`;
      else { faltam.push(n); fundo = `<div class="espera">cena ${n}</div>`; }
    }
    let corpo = '';
    if (s.tipo === 'topo') {
      corpo = `<div class="txt"><h1 style="font-size:${s.t}px">${s.titulo}</h1>
        ${s.apoio.map((a) => `<p class="apoio">${a}</p>`).join('')}${s.icones ? icones : ''}</div>`;
    } else if (s.tipo === 'caso') {
      corpo = `<div class="etiqueta">${s.etiqueta}</div>
      <div class="txt"><h1>${s.titulo}</h1><p class="apoio">${s.apoio}</p>
        <div class="loja"><b>NA TUA LOJA</b><p>${s.loja}</p></div></div>`;
    } else {
      corpo = `<div class="txt"><p class="rotulo">${s.rotulo}</p><h1>${s.titulo}</h1>
        <div class="lista">${s.itens.map((t, k) => `<div class="item"><span>${k + 1}</span><p>${t}</p></div>`).join('')}</div></div>`;
    }
    const barra = Array.from({ length: 8 }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body class="${s.tipo}">${fundo}<div class="veu"></div>${s.tipo !== 'verde' ? '<div class="grao"></div>' : ''}
${corpo}
<div class="rodape"><span>@rodasemvoce</span><span>${s.canto || ''}</span></div>
<div class="barra">${barra}</div>
</body></html>`;
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(`slide ${n}: ${e.message}`));
    await pg.setContent(html);
    await pg.evaluate(() => document.fonts.ready);
    // Confere se o texto cabe: largura dentro das margens e sem encostar no rodapé.
    const medida = await pg.evaluate(() => {
      const t = document.querySelector('.txt').getBoundingClientRect();
      const h = document.querySelector('h1');
      const etq = document.querySelector('.etiqueta');
      return { top: Math.round(t.top), bottom: Math.round(t.bottom), largo: h.scrollWidth > h.clientWidth + 1,
        etqBottom: etq ? Math.round(etq.getBoundingClientRect().bottom) : 0 };
    });
    if (medida.largo) erros.push(`slide ${n}: título mais largo que a margem`);
    if (medida.bottom > 1350 - 130) erros.push(`slide ${n}: texto encosta no rodapé (${medida.bottom}px)`);
    console.log(`slide ${n}: texto de ${medida.top} a ${medida.bottom}px`);
    await pg.screenshot({ path: path.join(saida, `slide-0${n}.png`) });
    await pg.close();
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  console.log('ok: 8 slides em', saida, faltam.length ? `| sem cena ainda: ${faltam.join(', ')}` : '| todas as cenas presentes');
})();
