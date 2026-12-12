// Testes da leitura de planilha (.xlsx e .csv), sem navegador.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const RP = require('../assets/planilha.js');

const arquivo = (nome) => fs.readFileSync(path.join(__dirname, 'planilhas', nome));

test('xlsx do Excel: primeira aba, texto compartilhado, número como número e linha de título', async () => {
  const r = await RP.lerArquivo('lojas.xlsx', arquivo('lojas.xlsx'));
  assert.equal(r.nome, 'lojas.xlsx');
  assert.deepEqual(r.linhas[0], ['Painel de dezembro']);
  assert.deepEqual(r.linhas[1], ['Loja', 'Gerente', 'Conversão %', 'Venda (R$)', 'Ruptura %']);
  assert.deepEqual(r.linhas[2], ['Loja 101', 'Ana', 0.142, 182000.5, 0.021]);
  assert.deepEqual(r.linhas[6], ['Loja 105', 'Elisa & Cia', 0.109, 133700, 0.041]);
  assert.equal(r.linhas.length, 8, 'a linha vazia some; a aba "Rascunho" não entra');
});

test('xlsx sem compressão, com texto na célula e prefixo nas tags', async () => {
  const r = await RP.lerArquivo('equipe.xlsx', arquivo('equipe-sem-compressao.xlsx'));
  assert.deepEqual(r.linhas, [
    ['Vendedor', 'Atendimentos', 'Itens por venda'],
    ['João', 42, 2.15],
    ['Márcia', 51, 2.8],
    ['Zé & Lu', 37, 1.9]
  ]);
});

test('csv do Excel no Brasil: ponto e vírgula, aspas e acento em Windows-1252', async () => {
  const r = await RP.lerArquivo('ruptura.csv', arquivo('ruptura-windows.csv'));
  assert.deepEqual(r.linhas, [
    ['Vendedor', 'Ruptura %', 'Itens'],
    ['João', '3,5%', '1.200'],
    ['Márcia', '2,1%', '980'],
    ['Zé', '5,0%', '1.450']
  ]);
});

test('csv com vírgula, aspas com vírgula dentro e tab', () => {
  assert.deepEqual(RP.lerCSV('Loja,Venda\n"Centro, 1",100\nBairro,"1,5"\n'), [['Loja', 'Venda'], ['Centro, 1', '100'], ['Bairro', '1,5']]);
  assert.deepEqual(RP.lerCSV('Loja\tVenda\nA\t10\n\nB\t20'), [['Loja', 'Venda'], ['A', '10'], ['B', '20']]);
  assert.deepEqual(RP.lerCSV('Nome;Fala\nAna;"disse ""oi"""\n'), [['Nome', 'Fala'], ['Ana', 'disse "oi"']]);
});

test('arquivos que não dá pra ler viram um código, não um erro solto', async () => {
  const codigo = (p) => p.then(() => 'leu', (e) => e.codigo);
  assert.equal(await codigo(RP.lerArquivo('antigo.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))), 'xls');
  assert.equal(await codigo(RP.lerArquivo('quebrado.xlsx', new TextEncoder().encode('PK isso não é zip'))), 'formato');
  assert.equal(await codigo(RP.lerArquivo('vazio.csv', new Uint8Array([]))), 'vazia');
  assert.equal(await codigo(RP.lerArquivo('so-espaco.csv', new TextEncoder().encode(' \n ;; \n'))), 'vazia');
  assert.equal(await codigo(RP.lerArquivo('grande.csv', new Uint8Array(RP.LIMITE_BYTES + 1))), 'grande');
});
