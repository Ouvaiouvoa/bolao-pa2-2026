// Testes no navegador (Chromium do Playwright) da tela do Roda Comigo.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { iniciar } = require('./servidor.js');

// RODA_PREFIXO: caminho do protótipo no servidor (o site montado serve em /roda-comigo/).
const PREFIXO = process.env.RODA_PREFIXO || '/';

let servidor;
let navegador;

test.before(async () => {
  servidor = await iniciar();
  navegador = await chromium.launch();
});

test.after(async () => {
  await navegador.close();
  await servidor.fechar();
});

function aparelho(nome) {
  const d = { ...devices[nome] };
  delete d.defaultBrowserType;
  return d;
}

// ia: imita o recurso "sample" do Claude. Recebe o texto da instrução e devolve { text } ou lança { code }.
// salvo: o que já estaria guardado no aparelho (vai para o localStorage antes de a página abrir).
// relogio: data e hora em que a página abre (o tempo corre normalmente a partir dela).
async function abrir({ dispositivo = 'iPhone 13', ia, salvo, relogio, ancora = '' } = {}) {
  const base = dispositivo ? aparelho(dispositivo) : { viewport: { width: 1280, height: 900 } };
  const contexto = await navegador.newContext({ ...base, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  const registro = { erros: [], requisicoes: [], perguntas: [] };
  if (relogio) await contexto.clock.install({ time: relogio });
  if (salvo) {
    await contexto.addInitScript(([chave, valor]) => {
      if (!localStorage.getItem(chave)) localStorage.setItem(chave, valor);
    }, ['roda-comigo:v1', JSON.stringify(salvo)]);
  }
  if (ia) {
    await contexto.exposeFunction('__ia', async (texto) => {
      registro.perguntas.push(texto);
      return ia(texto);
    });
    await contexto.addInitScript(() => {
      const sample = async (texto) => {
        const r = await window.__ia(texto);
        if (r && r.code) throw r;
        return r;
      };
      window.claude = { use: async (nome) => (nome === 'sample' ? sample : null) };
    });
  }
  contexto.on('request', (req) => registro.requisicoes.push(req.url()));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => registro.erros.push('pageerror: ' + e.message));
  pagina.on('console', (m) => {
    if (m.type() === 'error') registro.erros.push('console: ' + m.text());
  });
  pagina.on('dialog', (d) => d.accept());
  await pagina.goto(servidor.url + PREFIXO + ancora);
  await pagina.locator('.linha-rc .bolha').first().waitFor();
  return { contexto, pagina, registro };
}

async function abrirMenu(pagina) {
  await pagina.click('#mais');
  await pagina.locator('#atalhos.atalhos-menu button').first().waitFor();
}

async function escrever(pagina, texto) {
  await pagina.fill('#campo', texto);
  await pagina.click('#enviar');
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
}

async function tocar(pagina, nome) {
  await pagina.locator('#atalhos').getByRole('button', { name: nome, exact: true }).click();
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
}

const ultimaBolha = (pagina) => pagina.locator('.linha-rc .bolha').last();

test('abre no celular sem erro, se apresenta como IA e não cria rolagem lateral', async () => {
  const { contexto, pagina, registro } = await abrir();
  const conversa = await pagina.locator('#conversa').innerText();
  assert.match(conversa, /assistente de IA feito com o método da Andréa Arrais/);
  assert.match(conversa, /Isto é um protótipo/);
  assert.equal(await pagina.locator('#status').innerText(), 'assistente de IA · protótipo');
  assert.deepEqual(await pagina.locator('#atalhos button').allInnerTexts(), ['Abrir o turno', 'O que tenho hoje?', 'Ver exemplos']);
  assert.equal(await pagina.locator('.dia').first().innerText(), 'Hoje');
  // O menu completo fica no botão ao lado do campo.
  await abrirMenu(pagina);
  assert.equal(await pagina.locator('#atalhos button').count(), 9);
  assert.equal(await pagina.locator('#mais').getAttribute('aria-expanded'), 'true');
  await pagina.click('#mais');
  assert.equal(await pagina.locator('#atalhos').isVisible(), false);
  assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert.equal(await pagina.locator('#microfone').isVisible(), false, 'sem ditado fora do Claude');
  // Sozinho (prévia), não há para onde voltar; no site montado, volta para a página principal.
  if (PREFIXO === '/') assert.equal(await pagina.locator('#voltar').isVisible(), false);
  else assert.equal(await pagina.locator('#voltar').getAttribute('href'), '../');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('anota e solta, passa pra equipe e a lista continua depois de recarregar', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'conferir a sangria do caixa');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei pra hoje: conferir a sangria do caixa\./);
  await escrever(pagina, 'cobrar o fornecedor');
  await tocar(pagina, 'Passar pra alguém');
  await escrever(pagina, 'Carlos');
  const link = pagina.locator('.bolha-link').last();
  assert.equal(await link.innerText(), 'Avisar Carlos no WhatsApp');
  const href = new URL(await link.getAttribute('href'));
  assert.equal(href.searchParams.get('text'), 'Oi, Carlos! Fica com você: cobrar o fornecedor. Me avisa quando resolver?');

  await pagina.reload();
  await pagina.locator('.linha-rc .bolha', { hasText: 'Oi de novo!' }).waitFor();
  assert.match(await ultimaBolha(pagina).innerText(), /Oi de novo! Você tem 1 coisa pra hoje na lista\./);
  assert.equal(await pagina.locator('#atalhos').isVisible(), false, 'sem botões quando nada pede toque');
  await abrirMenu(pagina);
  await tocar(pagina, 'Minha lista');
  const cartao = await pagina.locator('.cartao').last().innerText();
  assert.match(cartao, /conferir a sangria do caixa/);
  assert.match(cartao, /cobrar o fornecedor · Carlos/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('abrir e fechar o turno pelos atalhos', async () => {
  const { contexto, pagina, registro } = await abrir({ relogio: new Date('2026-12-11T09:00:00-03:00') });
  await tocar(pagina, 'Abrir o turno');
  await escrever(pagina, 'inventário dos calçados');
  await escrever(pagina, 'Bia');
  await tocar(pagina, '14h');
  const turno = await pagina.locator('.cartao').last().innerText();
  assert.match(turno, /TURNO DE HOJE/i);
  assert.match(turno, /inventário dos calçados/);
  assert.match(turno, /Bia e você/);

  assert.match(await ultimaBolha(pagina).innerText(), /Às 14h eu te lembro de conferir/);

  await escrever(pagina, 'repor etiquetas');
  await escrever(pagina, 'fechar o turno');
  await tocar(pagina, 'repor etiquetas');
  await tocar(pagina, 'Pronto');
  await tocar(pagina, 'Nada novo');
  await escrever(pagina, 'A Joana segurou a fila');
  const fechamento = await pagina.locator('.cartao').last().innerText();
  assert.match(fechamento, /1 item da lista/);
  assert.match(fechamento, /A Joana segurou a fila/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('o que a pessoa escreve aparece como texto, nunca como HTML', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, '<img src=x onerror="window.__xss=1"><b>negrito</b>');
  assert.equal(await pagina.locator('#conversa img, #conversa b').count(), 0);
  assert.equal(await pagina.evaluate(() => window.__xss), undefined);
  assert.match(await pagina.locator('.linha-voce').last().innerText(), /<img src=x/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('sem IA, nada sai do aparelho: só carrega os arquivos da própria página', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'pedido de sacolas');
  await tocar(pagina, 'Essa semana');
  const fora = registro.requisicoes.filter((u) => !u.startsWith(servidor.url));
  assert.deepEqual(fora, []);
  await contexto.close();
});

test('apagar conversa limpa a lista e começa de novo', async () => {
  const { contexto, pagina } = await abrir();
  await escrever(pagina, 'algo pra apagar');
  await pagina.getByRole('button', { name: 'Apagar conversa' }).click();
  await pagina.getByRole('button', { name: 'Abrir o turno' }).waitFor();
  const texto = await pagina.locator('#conversa').innerText();
  assert.doesNotMatch(texto, /algo pra apagar/);
  assert.match(texto, /Isto é um protótipo/);
  await contexto.close();
});

test('com a IA do Claude: responde, anota o que veio na mensagem e marca on-line', async () => {
  const { contexto, pagina, registro } = await abrir({
    ia: () => ({ text: '{"resposta":"Chama a Bia pro caixa e confere às 14h.","anotar":[{"texto":"falar com a Bia sobre o caixa","quando":"hoje","quem":null}]}' })
  });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'a Bia chegou atrasada de novo, e agora?');
  assert.equal(registro.perguntas.length, 1);
  assert.match(registro.perguntas[0], /"a Bia chegou atrasada de novo, e agora\?"/);
  const bolhas = await pagina.locator('.linha-rc .bolha').allInnerTexts();
  assert.ok(bolhas.some((b) => b.includes('Chama a Bia pro caixa e confere às 14h.')));
  assert.match(bolhas[bolhas.length - 1], /Coloquei na lista: falar com a Bia sobre o caixa \(hoje\)\./);
  await tocar(pagina, 'Minha lista');
  assert.match(await pagina.locator('.cartao').last().innerText(), /falar com a Bia sobre o caixa/);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('com a IA recusada pela pessoa: volta ao modo protótipo e anota', async () => {
  const { contexto, pagina, registro } = await abrir({ ia: () => ({ code: 'not_granted', message: 'não' }) });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'trocar a lâmpada');
  assert.equal(await pagina.locator('#status').innerText(), 'assistente de IA · protótipo');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei pra hoje: trocar a lâmpada\./);
  await escrever(pagina, 'outra coisa');
  assert.equal(registro.perguntas.length, 1, 'depois da recusa, não pergunta de novo');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('com a IA respondendo fora do formato: o texto vira anotação', async () => {
  const { contexto, pagina, registro } = await abrir({ ia: () => ({ text: 'Desculpe, não entendi.' }) });
  await pagina.waitForFunction(() => document.getElementById('status').textContent.includes('on-line'));
  await escrever(pagina, 'ligar pro técnico');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei pra hoje: ligar pro técnico\./);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('no computador: coluna central, Enter envia', async () => {
  const { contexto, pagina, registro } = await abrir({ dispositivo: null });
  const largura = await pagina.locator('.app').evaluate((e) => e.getBoundingClientRect().width);
  assert.ok(largura <= 545, `coluna larga demais: ${largura}`);
  await pagina.fill('#campo', 'recado pelo Enter');
  await pagina.press('#campo', 'Enter');
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei pra hoje: recado pelo Enter\./);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('contraste: textos principais passam de 4,5:1', async () => {
  // Memória com o que faz aparecer os avisos, as setas da semana e o separador de dia.
  const ha = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
  const nota = (id, dias, extra) => ({ id, texto: 'nota ' + id, tipo: 'hoje', quem: null, feita: false, criada: ha(dias), feitaEm: null, ...extra });
  const salvo = {
    memoria: {
      versao: 1, visitas: 2, turnos: [], fechamentos: [], novatos: [], equipe: [],
      notas: [nota('a', 2), nota('b', 3, { tipo: 'equipe', quem: 'Ana' }), nota('c', 9, { feita: true, feitaEm: ha(9) }), nota('d', 1, { feita: true, feitaEm: ha(1) }), nota('e', 1, { feita: true, feitaEm: ha(1) })]
    },
    historico: [{ de: 'voce', hora: ha(1), texto: 'ontem' }]
  };
  const { contexto, pagina } = await abrir({ salvo });
  await tocar(pagina, 'Outra coisa');
  await tocar(pagina, 'Minha semana');
  await escrever(pagina, 'teste de contraste');
  assert.ok(await pagina.locator('.alerta-nivel').count() >= 2);
  assert.ok(await pagina.locator('.contexto-bom').count() >= 1);
  const falhas = await pagina.evaluate(() => {
    const rgb = (c) => c.match(/[\d.]+/g).slice(0, 4).map(Number);
    const lum = ([r, g, b]) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    // Cor de fundo efetiva: sobe até achar um fundo opaco, misturando os translúcidos.
    const fundo = (el) => {
      const camadas = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgb(getComputedStyle(e).backgroundColor);
        const a = c.length > 3 ? c[3] : 1;
        if (a > 0) camadas.push([c[0], c[1], c[2], a]);
        if (a >= 1) break;
      }
      let base = [5, 6, 5];
      for (const [r, g, b, a] of camadas.reverse()) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
      return base;
    };
    const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const alvos = ['.bolha-texto', '.bolha-hora', '.linha-voce .bolha-texto', '.linha-voce .bolha-hora', '.atalho', '.status', '.privacidade', '.quem h1',
      '.cartao-titulo', '.alerta-nivel', '.alerta-texto', '.contexto', '.cartao-linha dt', '.dia'];
    const ruins = [];
    for (const sel of alvos) {
      for (const el of document.querySelectorAll(sel)) {
        const c = rgb(getComputedStyle(el).color);
        const cor = c.length > 3 && c[3] < 1 ? (() => { const f = fundo(el); return [c[0] * c[3] + f[0] * (1 - c[3]), c[1] * c[3] + f[1] * (1 - c[3]), c[2] * c[3] + f[2] * (1 - c[3])]; })() : c;
        const r = razao(cor, fundo(el));
        if (r < 4.5) ruins.push(`${sel}: ${r.toFixed(2)}`);
      }
    }
    return ruins;
  });
  assert.deepEqual(falhas, []);
  await contexto.close();
});

test('campo de mensagem: sem barra de rolagem com uma linha, cresce com o texto', async () => {
  const { contexto, pagina } = await abrir({ dispositivo: null });
  const medir = () => pagina.locator('#campo').evaluate((c) => ({ h: c.offsetHeight, sobra: c.scrollHeight > c.clientHeight && getComputedStyle(c).overflowY !== 'hidden' }));
  await pagina.fill('#campo', 'uma linha');
  await pagina.locator('#campo').dispatchEvent('input');
  const uma = await medir();
  assert.equal(uma.sobra, false);
  await pagina.fill('#campo', 'linha\nlinha\nlinha');
  await pagina.locator('#campo').dispatchEvent('input');
  const tres = await medir();
  assert.ok(tres.h > uma.h, 'não cresceu');
  assert.equal(tres.sobra, false);
  await contexto.close();
});

// ---------- Padrões trazidos dos sistemas da HAXIS ----------

const DIA = 24 * 60 * 60 * 1000;
const haDias = (n) => new Date(Date.now() - n * DIA).toISOString();

test('equipe: salva o WhatsApp de quem recebeu a tarefa e o próximo aviso abre direto na conversa', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'repor o provador');
  await tocar(pagina, 'Passar pra alguém');
  await escrever(pagina, 'Ana');
  await tocar(pagina, 'Salvar WhatsApp de Ana');
  await escrever(pagina, '(91) 9888-7777');
  assert.match(await ultimaBolha(pagina).innerText(), /não parece um WhatsApp com DDD/);
  await escrever(pagina, '(91) 98888-7777');
  const cartao = await pagina.locator('.cartao').last().innerText();
  assert.match(cartao, /Ana · WhatsApp salvo/);
  assert.match(cartao, /1 aberta/);

  await escrever(pagina, 'trocar etiqueta');
  await tocar(pagina, 'Passar pra alguém');
  await tocar(pagina, 'Ana');
  const href = new URL(await pagina.locator('.bolha-link').last().getAttribute('href'));
  assert.equal(href.origin + href.pathname, 'https://wa.me/5591988887777');
  assert.equal(href.searchParams.get('text'), 'Oi, Ana! Fica com você: trocar etiqueta. Me avisa quando resolver?');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('volta depois de dias: separa os dias e mostra o que pede atenção, com o nível escrito', async () => {
  const salvo = {
    memoria: {
      versao: 1,
      visitas: 3,
      notas: [
        { id: 'a', texto: 'conferir a sangria', tipo: 'hoje', quem: null, feita: false, criada: haDias(2), feitaEm: null },
        { id: 'b', texto: 'pedido do fornecedor', tipo: 'equipe', quem: 'Ana', feita: false, criada: haDias(3), feitaEm: null }
      ],
      turnos: [],
      fechamentos: [],
      novatos: [],
      equipe: [{ id: 'p', nome: 'Ana', whats: '+5591988887777', criada: haDias(3) }]
    },
    historico: [{ de: 'voce', hora: haDias(3), texto: 'pedido do fornecedor' }]
  };
  const { contexto, pagina, registro } = await abrir({ salvo });
  const dias = await pagina.locator('.dia').allInnerTexts();
  assert.equal(dias.length, 2);
  assert.equal(dias[1], 'Hoje');
  assert.notEqual(dias[0], 'Hoje');

  const aviso = pagina.locator('.cartao-atencao').last();
  assert.match(await aviso.innerText(), /PEDE ATENÇÃO/i);
  assert.deepEqual(await aviso.locator('.alerta-nivel').allInnerTexts(), ['URGENTE', 'ATENÇÃO']);
  assert.match(await aviso.innerText(), /1 coisa de hoje vem de dias anteriores \(a mais antiga, há 2 dias\)\./);
  assert.match(await aviso.innerText(), /“pedido do fornecedor” está com Ana há 3 dias, sem retorno\./);

  await tocar(pagina, 'Cobrar Ana');
  const href = new URL(await pagina.locator('.bolha-link').last().getAttribute('href'));
  assert.equal(href.pathname, '/5591988887777');
  assert.match(href.searchParams.get('text'), /^Oi, Ana! Como ficou: pedido do fornecedor\?/);
  await tocar(pagina, 'Já resolveu');
  assert.match(await ultimaBolha(pagina).innerText(), /Feito: pedido do fornecedor\./);
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('minha semana: o número vem com o sentido escrito, não só com a cor', async () => {
  const feita = (id, dias) => ({ id, texto: 'x' + id, tipo: 'hoje', quem: null, feita: true, criada: haDias(dias), feitaEm: haDias(dias) });
  const salvo = {
    memoria: { versao: 1, visitas: 1, notas: [feita('a', 9), feita('b', 2), feita('c', 1)], turnos: [], fechamentos: [], novatos: [], equipe: [] },
    historico: []
  };
  const { contexto, pagina, registro } = await abrir({ salvo });
  await escrever(pagina, 'minha semana');
  const linha = pagina.locator('.cartao-linha', { hasText: 'Coisas resolvidas' });
  assert.match(await linha.innerText(), /2\s*↑\s*1 a mais que na semana anterior/);
  assert.equal(await linha.locator('.contexto').getAttribute('class'), 'contexto contexto-bom');
  assert.equal(await linha.locator('.contexto-seta').getAttribute('aria-hidden'), 'true');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('alvos de toque: atalhos e botões com pelo menos 44 px', async () => {
  const { contexto, pagina } = await abrir();
  const pequenos = await pagina.evaluate(() =>
    [...document.querySelectorAll('#atalhos button, #enviar, #apagar, #mais, #voltar:not([hidden])')]
      .map((b) => ({ nome: b.textContent.trim() || b.id, r: b.getBoundingClientRect() }))
      .filter((x) => x.r.height < 44 || x.r.width < 44)
      .map((x) => x.nome + ' ' + Math.round(x.r.width) + 'x' + Math.round(x.r.height))
  );
  assert.deepEqual(pequenos, []);
  await contexto.close();
});

// ---------- Conversa livre: agenda e lembretes ----------

test('escreve do seu jeito: marca na agenda, o lembrete toca na hora e "Feito" fecha', async () => {
  const { contexto, pagina, registro } = await abrir({ relogio: new Date('2026-12-11T09:00:00-03:00') });
  await escrever(pagina, 'reunião com o fornecedor às 9h30');
  const bolha = pagina.locator('.linha-rc .bolha', { hasText: 'Marquei:' }).last();
  assert.match(await bolha.innerText(), /Marquei: Reunião com o fornecedor, hoje às 9h30\. Te aviso aqui na hora\./);
  const agenda = new URL(await bolha.locator('.bolha-link').getAttribute('href'));
  assert.equal(agenda.hostname, 'calendar.google.com');
  assert.equal(agenda.searchParams.get('dates'), '20261211T093000/20261211T100000');
  assert.match(await ultimaBolha(pagina).innerText(), /só consigo avisar com esta página aberta/);

  await escrever(pagina, 'pede pra Ana conferir o estoque');
  assert.match(await ultimaBolha(pagina).innerText(), /Combinado: “conferir o estoque” fica com Ana\./);

  await pagina.clock.fastForward('00:31:00');
  const lembrete = pagina.locator('.bolha-lembrete').last();
  await lembrete.waitFor();
  assert.match(await lembrete.innerText(), /⏰ Agora, 9h30: Reunião com o fornecedor\./);
  await tocar(pagina, 'Feito');
  assert.match(await ultimaBolha(pagina).innerText(), /Feito: Reunião com o fornecedor\. Boa!/);

  await escrever(pagina, 'o que tenho hoje?');
  const dia = await pagina.locator('.cartao').last().innerText();
  assert.match(dia, /HOJE, SEX 11\/12/i);
  assert.match(dia, /conferir o estoque · Ana/);
  assert.doesNotMatch(dia, /Reunião com o fornecedor/);
  assert.deepEqual(registro.erros, []);
  assert.deepEqual(registro.requisicoes.filter((u) => !u.startsWith(servidor.url)), [], 'nada sai do aparelho');
  await contexto.close();
});

test('lembrete que passou com a página fechada aparece ao abrir, e dá pra adiar', async () => {
  const salvo = {
    memoria: {
      versao: 1, visitas: 2, notas: [], turnos: [], fechamentos: [], novatos: [], equipe: [],
      ultimaVisita: '2026-12-11T08:00:00-03:00',
      agenda: [{ id: 'a1', texto: 'Ligar pro banco', quando: '2026-12-11T10:00:00-03:00', avisado: false, feito: false, criado: '2026-12-11T08:00:00-03:00' }]
    },
    historico: []
  };
  const { contexto, pagina, registro } = await abrir({ salvo, relogio: new Date('2026-12-11T12:00:00-03:00') });
  const lembrete = pagina.locator('.bolha-lembrete').last();
  await lembrete.waitFor();
  assert.match(await lembrete.innerText(), /⏰ Passou da hora \(hoje às 10h\): Ligar pro banco\. Já foi\?/);
  await tocar(pagina, 'Daqui 15 min');
  assert.match(await ultimaBolha(pagina).innerText(), /te lembro de novo hoje às 12h15/);
  await pagina.clock.fastForward('00:16:00');
  await pagina.locator('.bolha-lembrete', { hasText: 'Agora, 12h15' }).waitFor();
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('planilha: escolhe o arquivo, vê o painel em segundos e a leitura vira tarefa, sem nada sair do aparelho', async () => {
  const path = require('node:path');
  const { contexto, pagina, registro } = await abrir({ relogio: new Date('2026-12-11T09:00:00-03:00') });
  await abrirMenu(pagina);
  await tocar(pagina, 'Ler planilha');
  const escolher = pagina.locator('#atalhos .atalho-arquivo');
  assert.equal(await escolher.innerText(), 'Escolher a planilha');
  const caixa = await escolher.boundingBox();
  assert.ok(caixa.height >= 44, 'alvo de toque de pelo menos 44 px');

  await pagina.locator('#atalhos input[type=file]').setInputFiles(path.join(__dirname, 'planilhas', 'lojas.xlsx'));
  await pagina.locator('.painel-barras').waitFor();
  await pagina.waitForFunction(() => !document.getElementById('digitando'));
  assert.match(await pagina.locator('.linha-voce .bolha-texto').last().innerText(), /^Planilha: lojas\.xlsx$/);
  const painel = pagina.locator('.cartao', { has: pagina.locator('.painel-barras') }).last();
  assert.match(await painel.innerText(), /Conversão % por Loja/i);
  assert.equal(await painel.locator('.pb').count(), 5);
  assert.equal(await painel.locator('.pb-bom').count(), 2);
  // A palavra vai junto da cor, para quem usa leitor de tela.
  assert.equal(await painel.locator('.pb').first().locator('.so-leitor').innerText(), ', melhor que a média');
  const largura = await painel.locator('.pb-cheia').first().evaluate((e) => e.style.width);
  assert.equal(largura, '100%');
  assert.match(await pagina.locator('.cartao').last().innerText(), /Loja 103 puxa o resultado para baixo/);

  await tocar(pagina, 'Acompanhar Loja 102');
  assert.match(await ultimaBolha(pagina).innerText(), /Anotei pra essa semana: Acompanhar Loja 102 em Conversão %/);
  await tocar(pagina, 'Passar pra alguém');
  await escrever(pagina, 'Bruno');
  assert.equal(await pagina.locator('.bolha-link').last().innerText(), 'Avisar Bruno no WhatsApp');

  // O resumo da leitura fica guardado; a planilha, não.
  const salvo = await pagina.evaluate(() => JSON.parse(localStorage.getItem('roda-comigo:v1')));
  assert.equal(salvo.memoria.leituras.length, 1);
  assert.doesNotMatch(JSON.stringify(salvo.memoria), /Gerente|Elisa|182000\.5/);
  assert.deepEqual(registro.erros, []);
  assert.deepEqual(registro.requisicoes.filter((u) => !u.startsWith(servidor.url)), [], 'nada sai do aparelho');
  await contexto.close();
});

test('planilha: arquivo do Excel antigo pede pra salvar em .xlsx', async () => {
  const { contexto, pagina, registro } = await abrir();
  await escrever(pagina, 'ler planilha');
  await pagina.locator('#atalhos input[type=file]').setInputFiles({ name: 'antigo.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]) });
  await pagina.locator('.linha-rc .bolha', { hasText: 'formato antigo do Excel' }).waitFor();
  assert.equal(await pagina.locator('#atalhos .atalho-arquivo').count(), 1, 'dá pra escolher de novo');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});

test('planilha: vindo do botão da página do Método (#planilha), já pede o arquivo', async () => {
  // Abre já com a âncora: mudar só a âncora de uma página aberta não recarrega o app.
  const { contexto, pagina, registro } = await abrir({ ancora: '#planilha' });
  await pagina.locator('#atalhos .atalho-arquivo').waitFor();
  assert.match(await ultimaBolha(pagina).innerText(), /Manda a planilha que você já acompanha/);
  assert.equal(await pagina.evaluate(() => location.hash), '', 'recarregar não pede de novo');
  assert.deepEqual(registro.erros, []);
  await contexto.close();
});
