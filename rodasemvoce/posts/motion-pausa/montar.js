// Carrossel em motion "A pausa" (5 slides em vídeo), para a véspera de Natal de 2026.
// Mesmo estilo de "A porta sobe": a mesma cena em loop em todos os slides, frase curta branca
// no topo (Inter fina + negrito), @ no topo e contador N/5.
// Cena: cenas/video.mp4 (Higgsfield, brinde na ceia com o celular virado). Primeiro quadro: cenas/quadro.png.
// Collab com o Grupo Vértice: o topo traz os dois perfis.
// O slide 1 não tem fade de entrada: o primeiro quadro dele é a capa no feed e precisa mostrar a cena e o texto.
//
// Uso:
//   node montar.js previa   -> png/previa-N.png (texto sobre o primeiro quadro, para revisar rápido)
//   node montar.js          -> mp4/slide-N.mp4 (texto sobre o vídeo, 1080x1350, pronto para postar)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const QUADRO = path.join(DIR, 'cenas', 'quadro.png');
const VIDEO = path.join(DIR, 'cenas', 'video.mp4');
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;

const FRASES = [
  'Hoje o celular ficou<br>virado na mesa.<br><b>E a empresa rodou.</b>',
  'Não foi sorte.<br><b>Foi o time<br>que eu treinei.</b>',
  'Cada decisão ensinada<br><b>virou esta pausa.</b>',
  'Descansar sem culpa<br><b>também é resultado.</b>',
  'Que em 2027 tu conquistes<br><b>essa liberdade.<br>Feliz Natal<i>.</i></b>',
];

const fonte = b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2');
const pagina = (n, comFundo) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${fonte}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:transparent}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff}
.cena{position:absolute;inset:0;background:url(${comFundo ? b64(QUADRO, 'image/png') : ''}) center/cover no-repeat}
.veu{position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,4,3,.62) 0%,rgba(3,4,3,.45) 20%,rgba(3,4,3,.12) 34%,rgba(3,4,3,0) 42%)}
.arroba{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;letter-spacing:.2px;opacity:.92;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.arroba .x{font-weight:300;opacity:.75;margin:0 12px}
.conta{position:absolute;top:32px;right:40px;font-size:27px;font-weight:600;padding:11px 20px;border-radius:999px;background:rgba(20,20,20,.55)}
.frase{position:absolute;top:128px;left:76px;right:76px;text-align:center;font-size:56px;line-height:1.2;font-weight:300;letter-spacing:-.6px;white-space:nowrap;text-shadow:0 2px 22px rgba(0,0,0,.75),0 0 2px rgba(0,0,0,.4)}
.frase b{font-weight:800}
.frase i{font-style:normal;color:#00c87a}
</style></head><body>${comFundo ? '<div class="cena"></div>' : ''}<div class="veu"></div>
<p class="arroba">@rodasemvoce<span class="x">×</span>@grupo.verticegestao</p><span class="conta">${n}/5</span>
<p class="frase">${FRASES[n - 1]}</p></body></html>`;

async function renderizar(comFundo, pasta, nomeArq) {
  fs.mkdirSync(path.join(DIR, pasta), { recursive: true });
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const erros = [];
  pg.on('pageerror', (e) => erros.push(e.message));
  const saidas = [];
  for (let n = 1; n <= FRASES.length; n++) {
    await pg.setContent(pagina(n, comFundo));
    await pg.evaluate(() => document.fonts.ready);
    const alto = await pg.evaluate(() => document.querySelector('.frase').getBoundingClientRect().bottom);
    if (alto > 470) erros.push(`slide ${n}: frase desce até ${Math.round(alto)}px`);
    const largo = await pg.evaluate(() => { const f = document.querySelector('.frase'); return f.scrollWidth > f.clientWidth + 1; });
    if (largo) erros.push(`slide ${n}: frase mais larga que a margem`);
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
    if (!fs.existsSync(QUADRO)) { console.error(`falta ${QUADRO}`); process.exit(1); }
    const s = await renderizar(true, 'png', (n) => `previa-${n}.png`);
    console.log('ok:', s.join('\n'));
    return;
  }
  if (!fs.existsSync(VIDEO)) { console.error(`falta ${VIDEO}`); process.exit(1); }
  const camadas = await renderizar(false, 'png', (n) => `camada-${n}.png`);
  const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VIDEO]).toString());
  const temAudio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', VIDEO]).toString().trim() !== '';
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  camadas.forEach((camada, i) => {
    const saida = path.join(DIR, 'mp4', `slide-${i + 1}.mp4`);
    // Fundo: preenche 1080x1350 e sai com um fade curto para o loop não dar pulo seco.
    // Slides 2 a 5 também entram com fade; o slide 1 não, porque o primeiro quadro dele é a capa.
    // O texto fica por cima o tempo todo.
    const entra = i === 0 ? '' : 'fade=t=in:st=0:d=0.35,';
    const filtro = `[0:v]scale=1080:1350:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1350,setsar=1,`
      + `${entra}fade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45[f];[f][1:v]overlay=0:0,format=yuv420p[v]`;
    const args = ['-y', '-v', 'error', '-i', VIDEO, '-i', camada, '-filter_complex', filtro, '-map', '[v]'];
    const somEntra = i === 0 ? '' : 'afade=t=in:d=0.35,';
    if (temAudio) args.push('-map', '0:a', '-c:a', 'aac', '-b:a', '160k', '-af', `${somEntra}afade=t=out:st=${(dur - 0.45).toFixed(2)}:d=0.45`);
    args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', saida);
    execFileSync('ffmpeg', args, { stdio: 'inherit' });
    console.log('ok:', saida);
  });
})();
