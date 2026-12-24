// Carrossel em motion de Natal "Conquistas de 2026" do @rodasemvoce, em collab com o Grupo Vértice.
// Substitui "A pausa" (mesma ideia: a pausa como conquista de quem formou o time), agora com pessoas
// e uma cena por slide, no tom de conquista do carrossel de Natal da Educ.
// Estilo @rodasemvoce: frase branca no topo (Inter fina + negrito), só @grupo.verticegestao no topo (pedido da Andréa: a arte não leva o @rodasemvoce), contador N/6,
// ponto final verde #00C87A no último slide. Slide 6 é a vinheta do Grupo Vértice (vinheta.js).
// Nenhum slide entra nem sai com fade (sem tela preta na troca): o primeiro quadro de cada um já mostra a cena e o texto (o do slide 1 é a capa).
// Música: cenas/trilha.mp3 (instrumental de Natal), normalizada em cenas/trilha-norm.wav. A trilha corre em sequência, sem pausa
// (pedido da Andréa em 24/12): cada slide leva exatamente o trecho seguinte ao do slide anterior, a partir de INICIO_TRILHA,
// sem fade de entrada nem de saída (só 20 ms para não estalar), e a vinheta (vinheta.js) leva o trecho final, que fecha a música.
//
// Uso:
//   node montar.js previa   -> png/previa-N.png (texto sobre cenas/quadro-N.png, para revisar rápido)
//   node montar.js          -> mp4/slide-1..5.mp4 (texto sobre cenas/video-N.mp4, 1080x1350, com música)
//   node montar.js som      -> troca só a música de mp4/slide-1..5.mp4 já prontos (a imagem fica igual)

const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const FONTES = path.join(DIR, '..', '..', 'previas', 'assets');
const TOTAL = 6;
const quadro = (n) => path.join(DIR, 'cenas', `quadro-${n}.png`);
const video = (n) => path.join(DIR, 'cenas', `video-${n}.mp4`);
const TRILHA = path.join(DIR, 'cenas', 'trilha.mp3');
const TRILHA_NORM = path.join(DIR, 'cenas', 'trilha-norm.wav');
// A trilha de 38 s fecha sozinha por volta de 37,5 s: começando em 1,3 s, o fim dela cai no fim da vinheta.
const INICIO_TRILHA = 1.3;
const b64 = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;

const SLIDES = [
  ['Este Natal tem brinde<br>de quem <b>conquistou<br>a pausa.</b>', 'E 2026 foi ano de construir isso.'],
  ['Teve time<br><b>que aprendeu a decidir.</b>', 'E gestor que parou de apagar incêndio.'],
  ['Teve folga<br><b>sem o celular tocar.</b>', 'Porque a empresa rodou sem ti.'],
  ['Teve ceia<br><b>com a cabeça na mesa.</b>', 'E não no grupo da equipe.'],
  ['Em 2027,<br><b>que tu conquistes<br>essa liberdade<i>.</i></b>', 'Feliz Natal, de nós para ti.'],
];

const fonte = b64(path.join(FONTES, 'inter-latin.woff2'), 'font/woff2');
const pagina = (n, comFundo) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${fonte}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:transparent}
body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:Inter,sans-serif;color:#fff}
.cena{position:absolute;inset:0;background:url(${comFundo ? b64(quadro(n), 'image/png') : ''}) center/cover no-repeat}
.veu{position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,4,3,.7) 0%,rgba(3,4,3,.55) 22%,rgba(3,4,3,.22) 38%,rgba(3,4,3,0) 50%)}
.arroba{position:absolute;top:44px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;letter-spacing:.2px;opacity:.92;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.arroba .x{font-weight:300;opacity:.75;margin:0 12px}
.conta{position:absolute;top:32px;right:40px;font-size:27px;font-weight:600;padding:11px 20px;border-radius:999px;background:rgba(20,20,20,.55)}
.bloco{position:absolute;top:128px;left:70px;right:70px;text-align:center;text-shadow:0 2px 22px rgba(0,0,0,.8),0 0 2px rgba(0,0,0,.45)}
.frase{font-size:58px;line-height:1.16;font-weight:300;letter-spacing:-.6px;white-space:nowrap}
.frase b{font-weight:800}
.frase i{font-style:normal;color:#00c87a}
.sub{margin-top:24px;font-size:34px;line-height:1.3;font-weight:400;opacity:.94;white-space:nowrap}
</style></head><body>${comFundo ? '<div class="cena"></div>' : ''}<div class="veu"></div>
<p class="arroba">@grupo.verticegestao</p><span class="conta">${n}/${TOTAL}</span>
<div class="bloco"><p class="frase">${SLIDES[n - 1][0]}</p><p class="sub">${SLIDES[n - 1][1]}</p></div></body></html>`;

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
    const alto = await pg.evaluate(() => document.querySelector('.bloco').getBoundingClientRect().bottom);
    if (alto > 600) erros.push(`slide ${n}: texto desce até ${Math.round(alto)}px`);
    const largo = await pg.evaluate(() => [...document.querySelectorAll('.frase,.sub')].some((f) => f.scrollWidth > f.clientWidth + 1));
    if (largo) erros.push(`slide ${n}: linha mais larga que a margem`);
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
  const soSom = process.argv[2] === 'som';
  const camadas = soSom ? SLIDES.map(() => null) : await renderizar(false, 'png', (n) => `camada-${n}.png`);
  const trilha = fs.existsSync(TRILHA);
  if (trilha) {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', TRILHA, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', TRILHA_NORM]);
  } else if (soSom) { console.error('falta cenas/trilha.mp3'); process.exit(1); } else console.warn('sem cenas/trilha.mp3: os slides saem sem música');
  fs.mkdirSync(path.join(DIR, 'mp4'), { recursive: true });
  const duracao = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
  let inicio = INICIO_TRILHA;
  camadas.forEach((camada, i) => {
    const v = video(i + 1);
    const dur = duracao(v);
    const saida = path.join(DIR, 'mp4', `slide-${i + 1}.mp4`);
    // Música: o trecho seguinte da trilha, sem fade (só 20 ms nas pontas para não estalar).
    const som = `afade=t=in:d=0.02,afade=t=out:st=${(dur - 0.02).toFixed(3)}:d=0.02`;
    const trecho = ['-ss', inicio.toFixed(3), '-t', dur.toFixed(3), '-i', TRILHA_NORM];
    inicio += dur;
    if (soSom) {
      const tmp = saida.replace(/\.mp4$/, '-tmp.mp4');
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', saida, ...trecho, '-filter_complex', `[1:a]${som}[a]`, '-map', '0:v', '-map', '[a]',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', tmp], { stdio: 'inherit' });
      fs.renameSync(tmp, saida);
      console.log('ok (música trocada):', saida);
      return;
    }
    // Fundo: preenche 1080x1350. Sem fade de entrada nem de saída: nada de tela preta entre um slide e outro (pedido da Andréa em 24/12).
    const filtro = `[0:v]scale=1080:1350:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1350,setsar=1[f];`
      + `[f][1:v]overlay=0:0,format=yuv420p[v]`;
    const args = ['-y', '-v', 'error', '-i', v, '-i', camada];
    if (trilha) {
      args.push(...trecho, '-filter_complex', `${filtro};[2:a]${som}[a]`, '-map', '[v]', '-map', '[a]', '-c:a', 'aac', '-b:a', '192k');
    } else {
      args.push('-filter_complex', filtro, '-map', '[v]');
    }
    args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-shortest', saida);
    execFileSync('ffmpeg', args, { stdio: 'inherit' });
    console.log('ok:', saida);
  });
})();
