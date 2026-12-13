// Carrossel "5 sinais de que a operação só roda contigo" (13/12/2026, 20h30).
// Monta os 8 slides em 1080x1350 com as fontes da marca e a foto de cada cena.
// Fotos: cenas/1.jpg ... cenas/8.jpg (ou .png/.webp), vindas do Higgsfield. Sem a foto, sai um fundo de espera.
// Uso: node rodasemvoce/posts/2026-12-13-cinco-sinais/montar.js   -> png/slide-01.png ... slide-08.png
// Plano B, sem as fotos do Higgsfield: MODO=texto node .../montar.js -> png-plano-b/ (fotos reais nos slides 1 e 8, só tipografia nos outros)

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const MODO = process.env.MODO || 'fotos';
const REAIS = { 1: path.join(FONTES, 'retrato.jpg'), 8: path.join(FONTES, 'sobre.jpg') };
const C = { preto: '#030403', creme: '#f4f1ea', apoio: '#d7d3ca', verde: '#00c87a', borda: '#232825' };

function foto(n) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const f = path.join(DIR, 'cenas', `${n}.${ext}`);
    if (fs.existsSync(f)) return b64(f, ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`);
  }
  return null;
}

// Texto da Andréa, slide a slide. <em> marca a palavra em verde. "antes" vai acima do título.
const slides = [
  { selo: null, t: 132, titulo: 'A tua loja só funciona <em>contigo?</em>', corpo: '5 sinais de que a operação depende de ti.', canto: 'Arrasta →' },
  { selo: 'Sinal 1', titulo: 'Tudo passa <em>por ti.</em>', corpo: 'O caixa trava, o fornecedor liga, o cliente reclama —<br>e ninguém decide sem ti.' },
  { selo: 'Sinal 2', titulo: 'Tu sais um dia e o telefone <em>não para.</em>', corpo: 'Se um dia fora vira caos, não é falta de gente.<br>É falta de rotina.' },
  { selo: 'Sinal 3', titulo: 'A equipe pergunta o que <em>já foi combinado.</em>', corpo: 'Sem processo escrito, cada dia começa do zero —<br>e começa contigo.' },
  { selo: 'Sinal 4', titulo: 'Tu decides no <em>achismo.</em>', corpo: 'Sem dado na mão, tu resolves no feeling —<br>e depois apagas o incêndio que isso criou.' },
  { selo: 'Sinal 5', titulo: 'Ninguém sabe o <em>número do dia.</em>', corpo: 'Se a equipe não sabe o que precisa entregar hoje,<br>ela espera tu dizeres.' },
  { selo: null, titulo: 'Nenhum sinal sozinho te prende.', corpo: 'Juntos, eles dizem uma coisa: tu és a operação —<br>e a operação não roda sem ti.', fecho: 'Ainda.' },
  { selo: null, antes: 'No próximo post, eu te mostro o primeiro passo para soltar a operação da tua mão.', titulo: 'Segue o <em class="arroba">@rodasemvoce</em> para não perder.' },
];

const css = `
@font-face{font-family:Anton;src:url(${b64(path.join(FONTES, 'anton-latin.woff2'), 'font/woff2')}) format('woff2')}
@font-face{font-family:Inter;src:url(${b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2')}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:${C.creme};background:${C.preto}}
.foto{position:absolute;inset:0;background:center 30%/cover no-repeat}
.espera{position:absolute;inset:0;background:radial-gradient(120% 80% at 60% 75%,#6b4a2e 0%,#2a1d14 45%,${C.preto} 80%);display:grid;place-items:end center;padding-bottom:260px;font:600 30px Inter;color:rgba(244,241,234,.35);text-align:center}
.veu{position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,4,3,.92) 0%,rgba(3,4,3,.78) 30%,rgba(3,4,3,.25) 52%,rgba(3,4,3,0) 64%,rgba(3,4,3,0) 82%,rgba(3,4,3,.7) 100%)}
.txt{position:absolute;left:72px;right:72px;top:88px}
.selo{display:inline-flex;align-items:center;gap:12px;padding:10px 20px;border-radius:999px;background:rgba(16,18,17,.85);border:1px solid ${C.borda};font-size:24px;font-weight:700;margin-bottom:26px}
.selo i{width:12px;height:12px;border-radius:50%;background:${C.verde}}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:1;font-size:var(--t,104px)}
h1 em{font-style:normal;color:${C.verde}}
h1 em.arroba{text-transform:none}
.antes{font-size:36px;line-height:1.35;font-weight:500;color:${C.apoio};margin-bottom:28px;max-width:900px}
.corpo{font-size:36px;line-height:1.35;font-weight:500;color:${C.apoio};margin-top:26px;max-width:900px}
.fecho{font-family:Anton,sans-serif;text-transform:uppercase;font-size:150px;line-height:1;color:${C.verde};margin-top:18px}
.base .txt{top:auto;bottom:150px}
.base .veu{background:linear-gradient(180deg,rgba(3,4,3,0) 30%,rgba(3,4,3,.82) 58%,#030403 86%)}
.base .foto{background-position:center top}
.meio .txt{top:50%;transform:translateY(-55%)}
.meio .espera{background:radial-gradient(90% 60% at 50% 100%,#3a2a1c 0%,#140f0b 55%,#030403 85%)}
.meio .veu{display:none}
.meio h1{font-size:calc(var(--t,104px) * 1.1)}
.rodape{position:absolute;left:72px;right:72px;bottom:56px;display:flex;justify-content:space-between;font-size:26px;font-weight:600;color:${C.creme};text-shadow:0 1px 8px rgba(0,0,0,.6)}
`;

(async () => {
  const saida = path.join(DIR, MODO === 'texto' ? 'png-plano-b' : 'png');
  fs.mkdirSync(saida, { recursive: true });
  const b = await chromium.launch();
  const erros = [];
  let faltam = [];
  for (const [i, s] of slides.entries()) {
    const n = i + 1;
    const real = MODO === 'texto' && REAIS[n] ? b64(REAIS[n], 'image/jpeg') : null;
    const img = MODO === 'texto' ? real : foto(n);
    if (!img && MODO !== 'texto') faltam.push(n);
    const classe = MODO === 'texto' ? (real ? 'base' : 'meio') : '';
    const fundo = img ? `<div class="foto" style="background-image:url(${img})"></div>` : `<div class="espera">${MODO === 'texto' ? '' : `Cena ${n}<br>foto do Higgsfield`}</div>`;
    const tamanho = s.t || (s.titulo.replace(/<[^>]+>/g, '').length > 30 ? 92 : 112);
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>${css}</style></head><body class="${classe}">
${fundo}<div class="veu"></div>
<div class="txt">
  ${s.selo ? `<span class="selo"><i></i>${s.selo} de 5</span>` : ''}
  ${s.antes ? `<p class="antes">${s.antes}</p>` : ''}
  <h1 style="--t:${tamanho}px">${s.titulo}</h1>
  ${s.corpo ? `<p class="corpo">${s.corpo}</p>` : ''}
  ${s.fecho ? `<p class="fecho">${s.fecho}</p>` : ''}
</div>
<div class="rodape"><span>@rodasemvoce</span><span>${s.canto || `${n} / 8`}</span></div>
</body></html>`;
    const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => erros.push(`slide ${n}: ${e.message}`));
    await pg.setContent(html);
    await pg.evaluate(() => document.fonts.ready);
    const estouro = await pg.evaluate(() => {
      const t = document.querySelector('.txt').getBoundingClientRect();
      return document.body.className === '' && t.bottom > 1350 * 0.62 ? Math.round(t.bottom) : 0;
    });
    if (estouro) console.warn(`aviso: texto do slide ${n} desce até ${estouro}px (passa de 62% da altura)`);
    await pg.screenshot({ path: path.join(saida, `slide-0${n}.png`) });
    await pg.close();
  }
  await b.close();
  if (erros.length) { console.error(erros); process.exit(1); }
  console.log('ok: 8 slides em', saida, faltam.length ? `| sem foto ainda: cenas ${faltam.join(', ')}` : '| todas as fotos presentes');
})();
