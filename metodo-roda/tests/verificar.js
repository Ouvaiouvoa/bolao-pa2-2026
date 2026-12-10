// Verificação estática (o site não tem build): sintaxe dos scripts, arquivos
// referenciados nos HTMLs e estado da oferta segundo o config.js.
// Uso: node tests/verificar.js
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const Oferta = require('../assets/oferta.js');

const RAIZ = path.resolve(__dirname, '..');
const problemas = [];

// 1. Sintaxe de todos os .js
const scripts = ['config.js', ...fs.readdirSync(path.join(RAIZ, 'assets')).filter((f) => f.endsWith('.js')).map((f) => `assets/${f}`)];
for (const s of scripts) {
  try {
    execFileSync(process.execPath, ['--check', path.join(RAIZ, s)], { stdio: 'pipe' });
  } catch (e) {
    problemas.push(`sintaxe: ${s}: ${e.stderr.toString().split('\n').slice(0, 4).join(' ')}`);
  }
}

// 2. Arquivos locais citados em src/href existem; script inline também é checado
for (const html of ['index.html', 'oferta.html']) {
  const texto = fs.readFileSync(path.join(RAIZ, html), 'utf8');
  // Endereços com esquema (https:, mailto:...) são externos e ficam de fora.
  for (const [, ref] of texto.matchAll(/(?:src|href)="(?![a-z][a-z0-9+.-]*:)([^"#?]+)[^"]*"/gi)) {
    if (!fs.existsSync(path.join(RAIZ, ref))) problemas.push(`${html}: arquivo não existe: ${ref}`);
  }
  for (const [, codigo] of texto.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    try {
      new Function(codigo); // eslint-disable-line no-new-func
    } catch (e) {
      problemas.push(`${html}: script inline com erro: ${e.message}`);
    }
  }
}

// 3. Estado da oferta
global.window = {};
require('../config.js');
const cfg = global.window.RODA_CONFIG;
const modo = Oferta.modo(cfg);
const falta = Oferta.faltaParaVender(cfg);
const ESTADO = {
  venda: 'pronto para vender (confira o checkout em modo de teste antes de divulgar)',
  interesse: 'pronto para captar interesse',
  fechado: 'nem venda nem lista de interesse: a página diz que as inscrições não abriram'
};

console.log(`Scripts conferidos: ${scripts.length}`);
console.log(`Oferta: ${ESTADO[modo]}`);
if (falta.length) console.log(`Falta para vender (config.js > oferta): ${falta.join(', ')}`);
if (modo !== 'interesse' && !(cfg.captura && cfg.captura.endpoint)) console.log('Lista de interesse: sem destino conectado (config.js > captura)');

if (problemas.length) {
  console.error('\nProblemas:\n- ' + problemas.join('\n- '));
  process.exit(1);
}
console.log('Verificação sem problemas.');
