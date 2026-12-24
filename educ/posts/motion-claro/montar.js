// Carrossel em motion da Educ "Se não está claro, não está pronto" (5 slides em vídeo).
// Cada slide tem a sua cena (Higgsfield): o nó, a ponta, linha por linha, a autoria, o ponto final.
// Arte no padrão do carrossel da Educ: azul-tinta, selo "EDUC · MÉTODO" no topo, título em
// Montserrat 800 caixa alta com o acento em ciano, texto curto embaixo, @educ.academica e N/5 no rodapé.
// O slide 1 não tem fade de entrada: o primeiro quadro dele é a capa no feed e precisa mostrar a cena e o texto.
//
// Cenas: cenas/quadro-N.png (primeiro quadro) e cenas/video-N.mp4 (vídeo), N de 1 a 5.
//
// Uso:
//   node montar.js previa   -> png/previa-N.png (texto sobre o primeiro quadro, para revisar rápido)
//   node montar.js          -> mp4/slide-N.mp4 (texto sobre o vídeo, 1080x1350, pronto para postar)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'assets');
const quadro = (n) => path.join(DIR, 'cenas', `quadro-${n}.png`);
const video = (n) => path.join(DIR, 'cenas', `video-${n}.mp4`);
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;

// <c> marca a parte do título em ciano.
const SLIDES = [
  { titulo: 'Seu texto<br>não está ruim.<br><c>Está embolado.</c>', texto: 'As ideias estão aí.<br>Só estão cruzadas.' },
  { titulo: 'Todo nó<br>tem <c>uma ponta.</c>', texto: 'O primeiro passo é achar a sua.<br>E a gente acha junto.' },
  { titulo: 'Método é<br><c>uma linha<br>de cada vez.</c>', texto: 'Sem atalho. Sem receita de bolo.' },
  { titulo: 'A autoria<br><c>é sua.</c>', texto: 'A gente fica do seu lado<br>até cada linha ficar clara.' },
  { titulo: 'Se não está<br>claro, <c>não<br>está pronto.</c>', texto: '9 anos e +1.200 pesquisadores<br>com a mesma regra.' },
];

const fonte = b64(path.join(FONTES, 'montserrat-latin.woff2'), 'font/woff2');
const pagina = (n, comFundo) => {
  const s = SLIDES[n - 1];
  const titulo = s.titulo.replace(/<c>/g, '<span class="c">').replace(/<\/c>/g, '</span>');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Montserrat;src:url(${fonte}) format('woff2');font-weight:300 900}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:transparent}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Montserrat,sans-serif;color:#F9F9F9}
.cena{position:absolute;inset:0;background:url(${comFundo ? b64(quadro(n), 'image/png') : ''}) center/cover no-repeat}
.veu{position:absolute;inset:0;background:
  linear-gradient(180deg,rgba(13,24,62,.86) 0%,rgba(13,24,62,.70) 26%,rgba(13,24,62,.30) 44%,rgba(13,24,62,0) 56%),
  linear-gradient(0deg,rgba(13,24,62,.62) 0%,rgba(13,24,62,0) 14%)}
.selo{position:absolute;top:70px;left:80px;display:flex;align-items:center;gap:14px;text-shadow:0 1px 10px rgba(0,0,0,.4)}
.selo b{font-size:27px;font-weight:800;letter-spacing:.12em}
.selo i{width:9px;height:9px;border-radius:50%;background:#04D9EC}
.selo span{font-size:21px;font-weight:500;letter-spacing:.28em;opacity:.9}
.bloco{position:absolute;top:170px;left:80px;right:80px}
.titulo{font-size:86px;line-height:1.04;font-weight:800;text-transform:uppercase;letter-spacing:-.01em;white-space:nowrap;text-shadow:0 2px 24px rgba(5,10,30,.55)}
.titulo .c{color:#04D9EC}
.texto{margin-top:30px;font-size:36px;line-height:1.34;font-weight:500;opacity:.92;white-space:nowrap;text-shadow:0 2px 18px rgba(5,10,30,.7)}
.rodape{position:absolute;bottom:58px;left:80px;right:80px;display:flex;justify-content:space-between;font-size:25px;font-weight:500;opacity:.9;text-shadow:0 1px 10px rgba(0,0,0,.5)}
</style></head><body>${comFundo ? '<div class="cena"></div>' : ''}<div class="veu"></div>
<div class="selo"><b>EDUC</b><i></i><span>MÉTODO</span></div>
<div class="bloco"><p class="titulo">${titulo}</p><p class="texto">${s.texto}</p></div>
<div class="rodape"><span>@educ.academica</span><span>${n}/5</span></div></body></html>`;
};

async function renderizar(comFundo, pasta, nomeArq) {
  fs.mkdirSync(path.join(DIR, pasta), { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  const saidas = [];
  for (let n = 1; n <= SLIDES.length; n++) {
    await pg.setContent(pagina(n, comFundo));
    await pg.evaluate(() => document.fonts.ready);
    const m = await pg.evaluate(() => {
      const bl = document.querySelector('.bloco');
      const largo = [...bl.children].some((p) => p.scrollWidth > bl.clientWidth + 1);
      return { fundo: bl.getBoundingClientRect().bottom, largo };
    });
    // O texto fica na metade de cima: a de baixo é da cena.
    if (m.fundo > 690) erros.push(`slide ${n}: texto desce até ${Math.round(m.fundo)}px`);
    if (m.largo) erros.push(`slide ${n}: linha mais larga que a margem`);
    const saida = path.join(DIR, pasta, nomeArq(n));
    await pg.screenshot({ path: saida, omitBackground: !comFundo });
    saidas.push(saida);
  }
  await b.close();
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  return saidas;
}

(async () => {
  if (process.argv[2] === 'previa') {
    const faltam = SLIDES.map((_, i) => quadro(i + 1)).filter((f) => !fs.existsSync(f));
    if (faltam.length) { console.error(`falta ${faltam.join(', ')}`); process.exit(1); }
    const s = await renderizar(true, 'png', (n) => `previa-${n}.png`);
    console.log('ok:', s.join('\n'));
    return;
  }
  const faltam = SLIDES.map((_, i) => video(i + 1)).filter((f) => !fs.existsSync(f));
  if (faltam.length) { console.error(`falta ${faltam.join(', ')}`); process.exit(1); }
  const camadas = await renderizar(false, 'png', (n) => `camada-${n}.png`);
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  camadas.forEach((camada, i) => {
    const v = video(i + 1);
    const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).toString());
    const temAudio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', v]).toString().trim() !== '';
    const saida = path.join(DIR, 'mp4', `slide-${i + 1}.mp4`);
    // Fundo: preenche 1080x1350 e sai com um fade curto para o loop não dar pulo seco.
    // Slides 2 a 5 também entram com fade; o slide 1 não, porque o primeiro quadro dele é a capa.
    const entra = i === 0 ? '' : 'fade=t=in:st=0:d=0.35,';
    const filtro = `[0:v]scale=1080:1350:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1350,setsar=1,`
      + `${entra}fade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45[f];[f][1:v]overlay=0:0,format=yuv420p[v]`;
    const args = ['-y', '-v', 'error', '-i', v, '-i', camada, '-filter_complex', filtro, '-map', '[v]'];
    const somEntra = i === 0 ? '' : 'afade=t=in:d=0.35,';
    if (temAudio) args.push('-map', '0:a', '-c:a', 'aac', '-b:a', '160k', '-af', `${somEntra}afade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45`);
    args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', saida);
    execFileSync('ffmpeg', args, { stdio: 'inherit' });
    console.log('ok:', saida);
  });
})();
