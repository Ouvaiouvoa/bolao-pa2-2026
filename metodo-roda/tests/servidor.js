// Servidor estático mínimo para testar a pasta metodo-roda/ no navegador.
// Uso direto: node tests/servidor.js [porta]  (abre em http://127.0.0.1:PORTA/)
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// RODA_RAIZ troca a pasta servida: o npm run pacote usa isso para testar dist/site/.
const RAIZ = process.env.RODA_RAIZ ? path.resolve(process.env.RODA_RAIZ) : path.resolve(__dirname, '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

function iniciar(porta = 0) {
  const servidor = http.createServer((req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let arquivo = path.normalize(path.join(RAIZ, caminho));
    if (!arquivo.startsWith(RAIZ)) {
      res.writeHead(403).end();
      return;
    }
    if (caminho.endsWith('/')) arquivo = path.join(arquivo, 'index.html');
    fs.readFile(arquivo, (erro, dados) => {
      if (erro) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('não encontrado');
        return;
      }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
      res.end(dados);
    });
  });
  return new Promise((ok) => {
    servidor.listen(porta, '127.0.0.1', () => {
      const { port } = servidor.address();
      ok({ url: `http://127.0.0.1:${port}`, fechar: () => new Promise((f) => servidor.close(f)) });
    });
  });
}

module.exports = { iniciar };

if (require.main === module) {
  iniciar(Number(process.argv[2]) || 8080).then(({ url }) => console.log(`Servindo metodo-roda/ em ${url}/`));
}
