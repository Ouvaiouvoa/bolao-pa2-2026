// Monta o site completo de andreaarrais.grupoverticee.com.br para subir na hospedagem.
// Uso: npm run montar   (ou: node montar.js)
//   1. junta as três pastas em dist/site/:
//        /              → esta pasta (página principal)
//        /metodo-roda/  → ../metodo-roda (landing do plano de 7 dias e oferta)
//        /roda-comigo/      → ../roda-comigo/landing (página do Roda Comigo, com os mockups)
//        /roda-comigo/app/  → ../roda-comigo (protótipo do assistente)
//   2. confere que todo arquivo citado nos HTMLs, nos CSS e no config.js está no site;
//   3. roda os testes das três pastas servindo dist/site/ (não as pastas do projeto);
//   4. só então gera dist/andreaarrais-site.zip, com os arquivos na raiz do zip,
//      e copia o site para andrea-arrais/site/, a pasta que o Coolify publica.
// Com --sem-testes, só faz os passos 1 e 2 (os testes da página principal usam isso).
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const AQUI = __dirname;
const REPO = path.resolve(AQUI, '..');
const DIST = path.join(AQUI, 'dist');
const ZIP = path.join(DIST, 'andreaarrais-site.zip');
// Pasta versionada no git que o Coolify publica (build pack Static, diretório base /andrea-arrais/site).
// Só este script escreve nela: não edite os arquivos de lá à mão.
const NO_AR = path.join(AQUI, 'site');

const PARTES = [
  { origem: AQUI, destino: '', arquivos: ['index.html', 'assets/hub.css', 'assets/sobre.jpg'] },
  { origem: path.join(REPO, 'metodo-roda'), destino: 'metodo-roda', arquivos: require('../metodo-roda/tests/arquivos.js') },
  { origem: path.join(REPO, 'roda-comigo', 'landing'), destino: 'roda-comigo', arquivos: require('../roda-comigo/landing/arquivos.js') },
  { origem: path.join(REPO, 'roda-comigo'), destino: 'roda-comigo/app', arquivos: require('../roda-comigo/tests/arquivos.js') }
];

class FalhaMontagem extends Error {}

// Copia e confere as referências. Devolve a lista de arquivos do site.
function montar(site) {
  fs.rmSync(site, { recursive: true, force: true });
  const noSite = [];
  for (const parte of PARTES) {
    for (const arq of parte.arquivos) {
      const origem = path.join(parte.origem, arq);
      if (!fs.existsSync(origem)) throw new FalhaMontagem(`arquivo da lista não existe: ${path.relative(REPO, origem)}`);
      const rel = path.posix.join(parte.destino, arq);
      fs.mkdirSync(path.dirname(path.join(site, rel)), { recursive: true });
      fs.copyFileSync(origem, path.join(site, rel));
      noSite.push(rel);
    }
  }

  // Cada referência local, resolvida a partir do arquivo que a cita.
  const faltando = [];
  const conferir = (deArquivo, ref) => {
    let alvo = path.posix.normalize(path.posix.join(path.posix.dirname(deArquivo), ref));
    if (alvo === '.' || ref.endsWith('/')) alvo = path.posix.join(alvo === '.' ? '' : alvo, 'index.html');
    if (!noSite.includes(alvo)) faltando.push(`${deArquivo} → ${ref}`);
  };
  for (const rel of noSite) {
    const texto = rel.endsWith('.html') || rel.endsWith('.css') || rel.endsWith('config.js') ? fs.readFileSync(path.join(site, rel), 'utf8') : '';
    if (rel.endsWith('.html')) {
      for (const [, ref] of texto.matchAll(/(?:src|href)="(?![a-z][a-z0-9+.-]*:)(?!#)([^"#?]+)[^"]*"/gi)) conferir(rel, ref);
    } else if (rel.endsWith('.css')) {
      for (const [, ref] of texto.matchAll(/url\("?(?!data:|#|%23)([^")?#]+)/g)) conferir(rel, ref);
    } else if (rel.endsWith('config.js')) {
      // O retrato do config é usado a partir da página que carrega o config.
      for (const [, ref] of texto.matchAll(/src:\s*'([^']+)'/g)) conferir(path.posix.join(path.posix.dirname(rel), 'index.html'), ref);
    }
  }
  if (faltando.length) throw new FalhaMontagem(`citado no site mas fora dele:\n  ${faltando.join('\n  ')}`);
  return noSite;
}

module.exports = { montar, FalhaMontagem };

if (require.main === module) {
  const site = path.join(DIST, 'site');
  const falhar = (msg) => {
    console.error(`\nSite não montado: ${msg}`);
    fs.rmSync(ZIP, { force: true });
    process.exit(1);
  };

  let arquivos;
  try {
    fs.rmSync(DIST, { recursive: true, force: true });
    arquivos = montar(site);
  } catch (e) {
    if (e instanceof FalhaMontagem) falhar(e.message);
    throw e;
  }
  console.log(`Montado: ${arquivos.length} arquivos em dist/site/.`);
  if (process.argv.includes('--sem-testes')) process.exit(0);

  // Testes de cada pasta, servindo o site montado.
  const suites = [
    { nome: 'Página principal', pasta: AQUI, env: { RODA_SITE_PRONTO: site } },
    { nome: 'Método RODA', pasta: path.join(REPO, 'metodo-roda'), env: { RODA_RAIZ: path.join(site, 'metodo-roda') } },
    { nome: 'Roda Comigo', pasta: path.join(REPO, 'roda-comigo'), env: { RODA_RAIZ: site, RODA_PREFIXO: '/roda-comigo/app/' } }
  ];
  for (const s of suites) {
    const dirTestes = path.join(s.pasta, 'tests');
    const testes = fs.readdirSync(dirTestes).filter((f) => f.endsWith('.test.js')).map((f) => path.join(dirTestes, f));
    const r = spawnSync(process.execPath, ['--test', ...testes], { cwd: s.pasta, env: { ...process.env, ...s.env }, encoding: 'utf8' });
    const linhas = (r.stdout || '').split('\n');
    const num = (k) => (linhas.find((l) => l.startsWith(`# ${k} `)) || '').split(' ')[2];
    console.log(`${s.nome}: ${num('pass')} de ${num('tests')} testes passaram`);
    if (r.status !== 0) {
      console.error(linhas.filter((l) => /^not ok/.test(l)).join('\n') || r.stderr);
      falhar(`algum teste de ${s.nome} falhou com os arquivos do site`);
    }
  }

  execFileSync('zip', ['-X', '-q', '-r', ZIP, '.'], { cwd: site });
  const kb = Math.round(fs.statSync(ZIP).size / 1024);
  console.log(`\nSite pronto: dist/andreaarrais-site.zip (${kb} KB, ${arquivos.length} arquivos)`);

  fs.rmSync(NO_AR, { recursive: true, force: true });
  fs.cpSync(site, NO_AR, { recursive: true });
  console.log('Copiado para andrea-arrais/site/: faça commit e push. Depois publique de novo (Netlify: suba o zip em Deploys; Coolify: Redeploy).');
}
