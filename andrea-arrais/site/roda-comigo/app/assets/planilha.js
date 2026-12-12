/*
 * Roda Comigo: lê a planilha que o gerente escolhe (.xlsx ou .csv) e devolve as linhas, como texto e número.
 * É a porta de entrada da leitura no estilo do HAXIS Grid: a análise fica no motor da conversa (conversa.js).
 * Tudo acontece no aparelho: o arquivo não vai para a rede e não fica salvo.
 * Sem biblioteca: o .xlsx é um zip de XML, aberto com o DecompressionStream do próprio navegador.
 * Funciona no navegador (window.RodaPlanilha) e no Node (require), para os testes.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.RodaPlanilha = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LIMITE_BYTES = 8 * 1024 * 1024;
  var LIMITE_LINHAS = 2000;
  var LIMITE_COLUNAS = 40;
  var BOM = String.fromCharCode(0xfeff);

  function erro(codigo) {
    var e = new Error('planilha: ' + codigo);
    e.codigo = codigo;
    return e;
  }

  // ---------- Texto ----------

  // UTF-8 quando é UTF-8 de verdade; senão Windows-1252, o jeito que o Excel salva CSV no Brasil.
  function decodificar(bytes) {
    var texto;
    try {
      texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      texto = new TextDecoder('windows-1252').decode(bytes);
    }
    return texto.charAt(0) === BOM ? texto.slice(1) : texto;
  }

  // Linhas sem nada somem; cada célula de texto chega sem espaço nas pontas.
  function arrumar(linhas) {
    var saida = [];
    for (var i = 0; i < linhas.length && saida.length < LIMITE_LINHAS + 1; i++) {
      var l = linhas[i].slice(0, LIMITE_COLUNAS).map(function (c) {
        return typeof c === 'string' ? c.replace(/\s+/g, ' ').trim() : c;
      });
      while (l.length && (l[l.length - 1] === '' || l[l.length - 1] == null)) l.pop();
      if (l.some(function (c) { return c !== '' && c != null; })) saida.push(l);
    }
    return saida;
  }

  // ---------- CSV ----------

  // O separador mais frequente na primeira linha, fora de aspas: ponto e vírgula, vírgula ou tab.
  function separador(linha) {
    var conta = { ';': 0, ',': 0, '\t': 0 };
    var dentro = false;
    for (var i = 0; i < linha.length; i++) {
      var c = linha.charAt(i);
      if (c === '"') dentro = !dentro;
      else if (!dentro && Object.prototype.hasOwnProperty.call(conta, c)) conta[c]++;
    }
    if (conta['\t'] > conta[';'] && conta['\t'] > conta[',']) return '\t';
    return conta[','] > conta[';'] ? ',' : ';';
  }

  function lerCSV(texto) {
    texto = String(texto || '');
    if (texto.charAt(0) === BOM) texto = texto.slice(1);
    var primeira = texto.split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || '';
    var sep = separador(primeira);
    var linhas = [];
    var linha = [];
    var campo = '';
    var dentro = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto.charAt(i);
      if (dentro) {
        if (c === '"') {
          if (texto.charAt(i + 1) === '"') { campo += '"'; i++; } else dentro = false;
        } else campo += c;
      } else if (c === '"') {
        dentro = true;
      } else if (c === sep) {
        linha.push(campo);
        campo = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto.charAt(i + 1) === '\n') i++;
        linha.push(campo);
        linhas.push(linha);
        linha = [];
        campo = '';
        if (linhas.length > LIMITE_LINHAS * 2) break;
      } else {
        campo += c;
      }
    }
    if (campo || linha.length) {
      linha.push(campo);
      linhas.push(linha);
    }
    return arrumar(linhas);
  }

  // ---------- XLSX ----------

  function u16(b, i) { return b[i] | (b[i + 1] << 8); }
  function u32(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }

  // O índice do zip (diretório central): nome do arquivo, método, tamanho e onde começa.
  function indiceZip(b) {
    var fim = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (u32(b, i) === 0x06054b50) { fim = i; break; }
    }
    if (fim < 0) throw erro('formato');
    var total = u16(b, fim + 10);
    var pos = u32(b, fim + 16);
    var nomes = new TextDecoder('utf-8');
    var lista = {};
    for (var k = 0; k < total; k++) {
      if (pos + 46 > b.length || u32(b, pos) !== 0x02014b50) throw erro('formato');
      var tamNome = u16(b, pos + 28);
      var nome = nomes.decode(b.subarray(pos + 46, pos + 46 + tamNome));
      lista[nome] = { metodo: u16(b, pos + 10), tamanho: u32(b, pos + 20), local: u32(b, pos + 42) };
      pos += 46 + tamNome + u16(b, pos + 30) + u16(b, pos + 32);
    }
    return lista;
  }

  function extrair(b, ent) {
    if (!ent || u32(b, ent.local) !== 0x04034b50) return Promise.reject(erro('formato'));
    var ini = ent.local + 30 + u16(b, ent.local + 26) + u16(b, ent.local + 28);
    var dados = b.subarray(ini, ini + ent.tamanho);
    if (ent.metodo === 0) return Promise.resolve(dados);
    if (ent.metodo !== 8 || typeof DecompressionStream !== 'function') return Promise.reject(erro('formato'));
    var fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(fluxo).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }

  function lerTextoZip(b, indice, nome) {
    return extrair(b, indice[nome]).then(function (bytes) { return new TextDecoder('utf-8').decode(bytes); });
  }

  var ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function entidades(t) {
    return t.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (_, k) {
      if (k.charAt(0) === '#') {
        var n = k.charAt(1).toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      }
      return ENTIDADES[k.toLowerCase()];
    });
  }

  // O texto de um <si> ou <is>: junta todos os <t>, inclusive os de trechos com formatação.
  function textoDe(xml) {
    var partes = [];
    var re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g;
    var x;
    while ((x = re.exec(xml))) partes.push(entidades(x[1]));
    return partes.join('');
  }

  function textosCompartilhados(xml) {
    var lista = [];
    var re = /<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>|<(?:\w+:)?si\s*\/>/g;
    var x;
    while ((x = re.exec(xml))) lista.push(x[1] ? textoDe(x[1]) : '');
    return lista;
  }

  function colunaDe(ref) {
    var letras = /^([A-Z]+)/i.exec(ref || '');
    if (!letras) return -1;
    var n = 0;
    for (var i = 0; i < letras[1].length; i++) n = n * 26 + (letras[1].toUpperCase().charCodeAt(i) - 64);
    return n - 1;
  }

  function atributo(attrs, nome) {
    var x = new RegExp('\\b' + nome + '="([^"]*)"').exec(attrs);
    return x ? x[1] : null;
  }

  // As linhas de uma aba: texto vira texto, número vira número (sem passar por vírgula ou ponto).
  function linhasDaAba(xml, compartilhados) {
    var linhas = [];
    var reLinha = /<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g;
    var reCelula = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
    var reValor = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/;
    var reInline = /<(?:\w+:)?is>([\s\S]*?)<\/(?:\w+:)?is>/;
    var x;
    while ((x = reLinha.exec(xml)) && linhas.length < LIMITE_LINHAS * 2) {
      var linha = [];
      var seguinte = 0;
      var c;
      reCelula.lastIndex = 0;
      while ((c = reCelula.exec(x[1]))) {
        var attrs = c[1] || '';
        var dentro = c[2] || '';
        var col = colunaDe(atributo(attrs, 'r'));
        if (col < 0) col = seguinte;
        seguinte = col + 1;
        if (col >= LIMITE_COLUNAS) continue;
        var tipo = atributo(attrs, 't');
        var v = reValor.exec(dentro);
        var bruto = v ? entidades(v[1]) : '';
        var valor = '';
        if (tipo === 's') valor = compartilhados[Number(bruto)] || '';
        else if (tipo === 'inlineStr') { var is = reInline.exec(dentro); valor = is ? textoDe(is[1]) : ''; }
        else if (tipo === 'str') valor = bruto;
        else if (tipo === 'b') valor = bruto === '1' ? 'VERDADEIRO' : 'FALSO';
        else if (tipo === 'e') valor = '';
        else if (bruto.trim() !== '' && isFinite(Number(bruto))) valor = Number(bruto);
        else valor = bruto;
        while (linha.length < col) linha.push('');
        linha[col] = valor;
      }
      linhas.push(linha);
    }
    return linhas;
  }

  // A primeira aba do livro, na ordem em que o Excel mostra.
  function primeiraAba(indice, workbook, rels) {
    var aba = /<(?:\w+:)?sheet\b[^>]*?\br:id="([^"]+)"/.exec(workbook || '') || /<(?:\w+:)?sheet\b[^>]*?\bid="([^"]+)"/.exec(workbook || '');
    if (aba && rels) {
      var re = /<Relationship\b([^>]*)\/?>/g;
      var x;
      while ((x = re.exec(rels))) {
        if (atributo(x[1], 'Id') !== aba[1]) continue;
        var alvo = (atributo(x[1], 'Target') || '').replace(/^\//, '');
        var caminho = /^xl\//.test(alvo) ? alvo : 'xl/' + alvo.replace(/^\.\//, '');
        if (indice[caminho]) return caminho;
      }
    }
    var abas = Object.keys(indice).filter(function (n) { return /^xl\/worksheets\/[^/]+\.xml$/.test(n); });
    abas.sort(function (a, b) {
      var na = Number((/(\d+)\.xml$/.exec(a) || [])[1] || 0);
      var nb = Number((/(\d+)\.xml$/.exec(b) || [])[1] || 0);
      return na - nb;
    });
    return abas[0] || null;
  }

  function lerXLSX(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var indice;
    try {
      indice = indiceZip(b);
    } catch (e) {
      return Promise.reject(e);
    }
    var talvez = function (nome) {
      return indice[nome] ? lerTextoZip(b, indice, nome) : Promise.resolve('');
    };
    return Promise.all([talvez('xl/workbook.xml'), talvez('xl/_rels/workbook.xml.rels'), talvez('xl/sharedStrings.xml')])
      .then(function (r) {
        var aba = primeiraAba(indice, r[0], r[1]);
        if (!aba) throw erro('formato');
        var compartilhados = textosCompartilhados(r[2]);
        return lerTextoZip(b, indice, aba).then(function (xml) { return arrumar(linhasDaAba(xml, compartilhados)); });
      });
  }

  // ---------- Arquivo ----------

  // nome: o nome do arquivo; bytes: Uint8Array ou ArrayBuffer. Devolve { nome, linhas } ou rejeita com erro.codigo:
  // 'xls' (Excel antigo), 'grande', 'formato' (não deu pra ler) ou 'vazia'.
  function lerArquivo(nome, bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    var ext = (/\.([a-z0-9]+)$/i.exec(nome || '') || [])[1];
    ext = ext ? ext.toLowerCase() : '';
    if (b.length > LIMITE_BYTES) return Promise.reject(erro('grande'));
    if (!b.length) return Promise.reject(erro('vazia'));
    var zip = b[0] === 0x50 && b[1] === 0x4b;
    var ole = b[0] === 0xd0 && b[1] === 0xcf;
    if (ext === 'xls' || ext === 'xlsb' || ole) return Promise.reject(erro('xls'));
    var leitura = zip ? lerXLSX(b) : (ext === 'xlsx' || ext === 'xlsm' || ext === 'ods')
      ? Promise.reject(erro('formato'))
      : Promise.resolve(lerCSV(decodificar(b)));
    return leitura.then(function (linhas) {
      if (!linhas.length) throw erro('vazia');
      return { nome: String(nome || 'planilha'), linhas: linhas };
    }, function (e) {
      throw e && e.codigo ? e : erro('formato');
    });
  }

  return {
    LIMITE_BYTES: LIMITE_BYTES,
    LIMITE_LINHAS: LIMITE_LINHAS,
    decodificar: decodificar,
    lerCSV: lerCSV,
    lerXLSX: lerXLSX,
    lerArquivo: lerArquivo
  };
});
