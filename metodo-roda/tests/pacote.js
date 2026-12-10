// Monta o pacote para subir na hospedagem do haxiscore: só os arquivos do site,
// sem testes, LEIA-ME nem a mensagem do direct.
// Uso: npm run pacote
//   1. copia os arquivos para dist/site/;
//   2. confere que todo arquivo citado nos HTMLs, no CSS e no config.js está no pacote;
//   3. roda todos os testes servindo dist/site/ (não a pasta do projeto);
//   4. só então gera dist/rodasemvoce-site.zip, com os arquivos na raiz do zip.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
const DIST = path.join(RAIZ, 'dist');
const SITE = path.join(DIST, 'site');
const ZIP = path.join(DIST, 'rodasemvoce-site.zip');

const ARQUIVOS = [
  'index.html',
  'oferta.html',
  'config.js',
  'assets/roda.css',
  'assets/retrato.jpg',
  'assets/cinema.js',
  'assets/landing.js',
  'assets/metricas.js',
  'assets/oferta.js',
  'assets/plano.js',
  'assets/fontes/anton-latin.woff2',
  'assets/fontes/inter-latin.woff2',
  'assets/fontes/LICENCA-Anton-OFL.txt',
  'assets/fontes/LICENCA-Inter-OFL.txt'
];

function falhar(msg) {
  console.error(`\nPacote não gerado: ${msg}`);
  fs.rmSync(ZIP, { force: true });
  process.exit(1);
}

// 1. Copia
fs.rmSync(DIST, { recursive: true, force: true });
for (const arq of ARQUIVOS) {
  const origem = path.join(RAIZ, arq);
  if (!fs.existsSync(origem)) falhar(`arquivo da lista não existe: ${arq}`);
  fs.mkdirSync(path.dirname(path.join(SITE, arq)), { recursive: true });
  fs.copyFileSync(origem, path.join(SITE, arq));
}

// 2. Referências: nada citado pode ficar de fora do pacote
const citados = new Set();
for (const html of ['index.html', 'oferta.html']) {
  const texto = fs.readFileSync(path.join(SITE, html), 'utf8');
  for (const [, ref] of texto.matchAll(/(?:src|href)="(?![a-z][a-z0-9+.-]*:)([^"#?]+)[^"]*"/gi)) citados.add(ref);
}
const css = fs.readFileSync(path.join(SITE, 'assets/roda.css'), 'utf8');
for (const [, ref] of css.matchAll(/url\("?(?!data:|#|%23)([^")?#]+)/g)) citados.add(path.posix.join('assets', ref));
for (const [, ref] of fs.readFileSync(path.join(SITE, 'config.js'), 'utf8').matchAll(/src:\s*'([^']+)'/g)) citados.add(ref);
const faltando = [...citados].filter((ref) => !ARQUIVOS.includes(ref));
if (faltando.length) falhar(`citado no site mas fora do pacote: ${faltando.join(', ')}`);

// Arquivo novo em assets/ que não entrou na lista: avisa, para não ser esquecido
const emAssets = [];
(function listar(dir) {
  for (const nome of fs.readdirSync(path.join(RAIZ, dir))) {
    const rel = path.posix.join(dir, nome);
    if (fs.statSync(path.join(RAIZ, rel)).isDirectory()) listar(rel);
    else emAssets.push(rel);
  }
})('assets');
const foraDaLista = emAssets.filter((a) => !ARQUIVOS.includes(a));
if (foraDaLista.length) console.warn(`Aviso: em assets/ mas fora do pacote: ${foraDaLista.join(', ')}`);

// 3. Testes servindo o pacote
const testes = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).map((f) => path.join(__dirname, f));
console.log(`Testando o pacote (${ARQUIVOS.length} arquivos em dist/site/)...`);
const r = spawnSync(process.execPath, ['--test', ...testes], {
  cwd: RAIZ,
  env: { ...process.env, RODA_RAIZ: SITE },
  encoding: 'utf8'
});
const resumo = (r.stdout || '').split('\n').filter((l) => /^# (tests|pass|fail)/.test(l));
console.log(resumo.join('\n'));
if (r.status !== 0) {
  console.error((r.stdout || '').split('\n').filter((l) => /^not ok/.test(l)).join('\n'));
  falhar('algum teste falhou com os arquivos do pacote');
}

// 4. Zip com os arquivos na raiz (ao extrair na pasta do subdomínio, index.html fica no lugar certo)
execFileSync('zip', ['-X', '-q', '-r', ZIP, '.'], { cwd: SITE });
const kb = Math.round(fs.statSync(ZIP).size / 1024);
console.log(`\nPacote pronto: dist/rodasemvoce-site.zip (${kb} KB, ${ARQUIVOS.length} arquivos)`);
