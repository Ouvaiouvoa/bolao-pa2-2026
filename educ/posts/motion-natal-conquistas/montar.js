// Carrossel de Natal da Educ "As conquistas de 2026" (6 slides em vídeo).
// Slides 1 a 5: cada um com a sua cena (Higgsfield), com gente sorrindo e brindando: o brinde da turma,
// a banca que aprovou, o capítulo que destravou, a família brindando, as taças de 2027.
// Slide 6: a vinheta da Educ com gorro e celebração, feita aqui mesmo (vinheta.js), sem gastar crédito.
// Arte em tom quente e refinado: véu escuro quente, título em Cormorant Garamond com o destaque em itálico
// dourado metálico, selo fino e espaçado no topo (EDUC, um fio dourado e NATAL 2026), texto em Montserrat
// leve, @educ.academica e N/6 no rodapé.
// O título diminui sozinho (até 80 px) quando uma linha não cabe na margem.
// Nenhum slide tem fade de entrada: o primeiro quadro do slide 1 é a capa no feed, e o dos outros é o que aparece
// enquanto a pessoa arrasta. Todos precisam abrir já na cena com o texto, nunca no preto.
//
// Cenas: cenas/quadro-N.png (primeiro quadro) e cenas/video-N.mp4 (vídeo), N de 1 a 5.
// Som: cenas/trilha.mp3, trilha instrumental gerada no Higgsfield. Ela é normalizada (cenas/trilha-norm.wav) e
// cada slide leva o trecho seguinte dela (slide 1 de 0 a 6 s, slide 2 de 6 a 12 s...), então quem passa os slides
// no ritmo ouve a música seguindo. A vinheta (slide 6) leva os últimos 6 s, que fecham no acorde final.
//
// Uso:
//   node montar.js previa   -> png/previa-N.png (texto sobre o primeiro quadro, para revisar rápido)
//   node montar.js          -> mp4/slide-N.mp4 (texto sobre o vídeo, 1080x1350, pronto para postar)
//   node vinheta.js         -> mp4/slide-6.mp4 (a vinheta)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ASSETS = path.join(DIR, '..', '..', 'assets');
const quadro = (n) => path.join(DIR, 'cenas', `quadro-${n}.png`);
const video = (n) => path.join(DIR, 'cenas', `video-${n}.mp4`);
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const TOTAL = 6;
const TRILHA = path.join(DIR, 'cenas', 'trilha.mp3');
const TRILHA_NORM = path.join(DIR, 'cenas', 'trilha-norm.wav');

// <c> marca a parte do título em itálico dourado.
const SLIDES = [
  { titulo: 'Este Natal tem<br><c>brinde de quem<br>conquistou.</c>', texto: 'E 2026 foi ano de conquista.' },
  { titulo: 'Teve banca<br><c>que aprovou.</c>', texto: 'E sorriso que não<br>saiu mais do rosto.' },
  { titulo: 'Teve capítulo<br><c>que destravou.</c>', texto: 'E noite de sono<br>que voltou.' },
  { titulo: 'Teve família<br><c>brindando junto.</c>', texto: 'E a Educ com a honra<br>de caminhar do seu lado.' },
  { titulo: 'Em 2027,<br><c>novos começos.<br>Novas conquistas.</c>', texto: 'E a Educ do seu lado<br>em cada uma delas.' },
];

const fonte = (f) => b64(path.join(ASSETS, f), 'font/woff2');
const FONTES = `
@font-face{font-family:Montserrat;src:url(${fonte('montserrat-latin.woff2')}) format('woff2');font-weight:300 900}
@font-face{font-family:Cormorant;src:url(${fonte('cormorant-latin.woff2')}) format('woff2');font-weight:300 700;font-style:normal}
@font-face{font-family:Cormorant;src:url(${fonte('cormorant-italic-latin.woff2')}) format('woff2');font-weight:300 700;font-style:italic}`;
const OURO = 'linear-gradient(100deg,#9A7535 0%,#E8CF92 30%,#C9A45C 52%,#F4E4B4 72%,#A8823F 100%)';

const pagina = (n, comFundo) => {
  const s = SLIDES[n - 1];
  const titulo = s.titulo.replace(/<c>/g, '<span class="c">').replace(/<\/c>/g, '</span>');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${FONTES}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:transparent}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Montserrat,sans-serif;color:#F5EFE3}
.cena{position:absolute;inset:0;background:url(${comFundo ? b64(quadro(n), 'image/png') : ''}) center/cover no-repeat}
.veu{position:absolute;inset:0;background:
  linear-gradient(180deg,rgba(22,12,6,.82) 0%,rgba(22,12,6,.64) 26%,rgba(22,12,6,.26) 44%,rgba(22,12,6,0) 56%),
  linear-gradient(0deg,rgba(22,12,6,.62) 0%,rgba(22,12,6,0) 14%)}
.selo{position:absolute;top:74px;left:84px;display:flex;align-items:center;gap:20px;text-shadow:0 1px 10px rgba(0,0,0,.4)}
.selo b{font-size:22px;font-weight:500;letter-spacing:.48em}
.selo i{width:48px;height:1px;background:${OURO}}
.selo span{font-size:19px;font-weight:300;letter-spacing:.42em;color:#E3C88A}
.bloco{position:absolute;top:156px;left:84px;right:84px}
.titulo{font-family:Cormorant,serif;font-size:104px;line-height:.98;font-weight:500;letter-spacing:-.005em;white-space:nowrap;filter:drop-shadow(0 2px 16px rgba(20,10,4,.65))}
.titulo .c{font-style:italic;background:${OURO};-webkit-background-clip:text;background-clip:text;color:transparent}
.texto{margin-top:30px;font-size:33px;line-height:1.38;font-weight:300;letter-spacing:.01em;opacity:.93;white-space:nowrap;text-shadow:0 2px 16px rgba(20,10,4,.8)}
.rodape{position:absolute;bottom:60px;left:84px;right:84px;display:flex;justify-content:space-between;font-size:21px;font-weight:300;letter-spacing:.2em;opacity:.9;text-shadow:0 1px 10px rgba(0,0,0,.5)}
</style></head><body>${comFundo ? '<div class="cena"></div>' : ''}<div class="veu"></div>
<div class="selo"><b>EDUC</b><i></i><span>NATAL 2026</span></div>
<div class="bloco"><p class="titulo">${titulo}</p><p class="texto">${s.texto}</p></div>
<div class="rodape"><span>@educ.academica</span><span>${n}/${TOTAL}</span></div></body></html>`;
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
    await pg.evaluate(() => {
      const t = document.querySelector('.titulo');
      const largura = document.querySelector('.bloco').clientWidth;
      for (let px = 104; t.scrollWidth > largura + 1 && px > 80; ) { px -= 2; t.style.fontSize = `${px}px`; }
    });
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
  const trilha = fs.existsSync(TRILHA);
  if (trilha) {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', TRILHA, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', TRILHA_NORM]);
  } else console.warn('sem cenas/trilha.mp3: os slides saem sem música');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  camadas.forEach((camada, i) => {
    const v = video(i + 1);
    const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).toString());
    const temAudio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', v]).toString().trim() !== '';
    const saida = path.join(DIR, 'mp4', `slide-${i + 1}.mp4`);
    // Fundo: preenche 1080x1350 e sai com um fade curto para o loop não dar pulo seco. Sem fade de entrada.
    const entra = '';
    const filtro = `[0:v]scale=1080:1350:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1350,setsar=1,`
      + `${entra}fade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45[f];[f][1:v]overlay=0:0,format=yuv420p[v]`;
    const args = ['-y', '-v', 'error', '-i', v, '-i', camada];
    const somSai = `afade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45`;
    if (trilha) {
      // A música entra rápido (0,3 s) e sai junto com a imagem. O som do vídeo, se houver, fica de fora.
      args.push('-ss', String(i * 6), '-t', dur.toFixed(3), '-i', TRILHA_NORM,
        '-filter_complex', `${filtro};[2:a]afade=t=in:d=0.3,${somSai}[a]`, '-map', '[v]', '-map', '[a]', '-c:a', 'aac', '-b:a', '192k');
    } else {
      args.push('-filter_complex', filtro, '-map', '[v]');
      const somEntra = i === 0 ? '' : 'afade=t=in:d=0.35,';
      if (temAudio) args.push('-map', '0:a', '-c:a', 'aac', '-b:a', '160k', '-af', `${somEntra}${somSai}`);
    }
    args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-shortest', saida);
    execFileSync('ffmpeg', args, { stdio: 'inherit' });
    console.log('ok:', saida);
  });
})();
