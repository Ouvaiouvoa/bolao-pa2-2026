/*
 * Roda Comigo: a tela da conversa.
 * - Guarda a memória e a conversa só neste aparelho (localStorage). Nada vai para a rede,
 *   a não ser quando a página roda dentro do Claude e a pessoa escreve livremente: aí a
 *   mensagem vai para a IA do Claude responder.
 * - Sem IA, o motor entende sozinho o que tem dia, hora, "feito", "pede pra" etc.; o resto vira anotação.
 * - Os lembretes tocam aqui, na hora marcada, enquanto a página está aberta.
 * - Todo texto entra com textContent: nada do que a pessoa ou a IA escreve vira HTML.
 */
(function (raiz) {
  'use strict';

  var RC = raiz.RodaComigo;
  var RP = raiz.RodaPlanilha; // lê .xlsx e .csv aqui no aparelho
  var doc = raiz.document;
  var CHAVE = 'roda-comigo:v1';
  var MAX_HISTORICO = 120;

  var area = doc.getElementById('conversa');
  var atalhos = doc.getElementById('atalhos');
  var form = doc.getElementById('compor');
  var campo = doc.getElementById('campo');
  var botaoEnviar = doc.getElementById('enviar');
  var botaoMic = doc.getElementById('microfone');
  var botaoMais = doc.getElementById('mais');
  var status = doc.getElementById('status');
  var botaoApagar = doc.getElementById('apagar');
  var voltar = doc.getElementById('voltar');

  // No site, o protótipo mora em /roda-comigo/app/ e a página do Roda Comigo fica um nível acima.
  var noSite = /\/roda-comigo\/app\/(index\.html)?$/.test(raiz.location.pathname);
  if (noSite) voltar.hidden = false;
  var ctx = {
    urlPlano: noSite ? '../../metodo-roda/' : 'https://andreaarrais.grupoverticee.com.br/metodo-roda/'
  };

  // ---------- Armazenamento ----------

  function ler() {
    try {
      var bruto = JSON.parse(raiz.localStorage.getItem(CHAVE) || 'null');
      return bruto && typeof bruto === 'object' ? bruto : null;
    } catch (e) {
      return null;
    }
  }

  var salvo = ler() || {};
  var memoria = RC.carregar(salvo.memoria);
  var sessao = RC.sessaoVazia();
  var historico = Array.isArray(salvo.historico) ? salvo.historico.filter(valida).slice(-MAX_HISTORICO) : [];

  function valida(h) {
    return h && (h.de === 'voce' || h.de === 'rc') && typeof h.hora === 'string';
  }

  function gravar() {
    try {
      raiz.localStorage.setItem(CHAVE, JSON.stringify({ memoria: memoria, historico: historico.slice(-MAX_HISTORICO) }));
    } catch (e) {
      /* Sem espaço ou navegação privada: a conversa segue, só não fica salva. */
    }
  }

  // ---------- Desenho ----------

  function hora(iso) {
    var d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function el(tag, classe, texto) {
    var e = doc.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  function desenharCartao(c) {
    var box = el('div', 'cartao' + (c.alertas ? ' cartao-atencao' : ''));
    box.appendChild(el('p', 'cartao-titulo', c.titulo));
    if (c.alertas) {
      // Cada aviso tem a palavra do nível, não só a cor.
      var ul = el('ul', 'alertas');
      c.alertas.forEach(function (a) {
        var li = el('li', 'alerta alerta-' + (a.nivel === 'alta' ? 'alta' : 'media'));
        li.appendChild(el('span', 'alerta-nivel', a.rotulo));
        li.appendChild(el('span', 'alerta-texto', a.texto));
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    if (c.linhas) {
      var dl = el('dl', 'cartao-linhas');
      c.linhas.forEach(function (l) {
        var linha = el('div', 'cartao-linha');
        linha.appendChild(el('dt', null, l.rotulo));
        var dd = el('dd', null, l.valor);
        if (l.contexto && l.contexto.texto) {
          var tom = /^(bom|ruim)$/.test(l.contexto.tom) ? l.contexto.tom : 'neutro';
          var ctx = el('span', 'contexto contexto-' + tom);
          ctx.appendChild(el('span', 'contexto-seta', l.contexto.seta || ''));
          ctx.lastChild.setAttribute('aria-hidden', 'true');
          ctx.appendChild(doc.createTextNode(l.contexto.texto));
          dd.appendChild(ctx);
        }
        linha.appendChild(dd);
        dl.appendChild(linha);
      });
      box.appendChild(dl);
    }
    // O painel da planilha: uma barra por nome, do melhor para o pior. A palavra (melhor ou pior que a média)
    // vai junto para o leitor de tela; a cor só reforça.
    if (c.barras) {
      var ol = el('ol', 'painel-barras');
      c.barras.forEach(function (b) {
        if (b.meio) {
          ol.appendChild(el('li', 'pb pb-meio', b.rotulo));
          return;
        }
        var li = el('li', 'pb pb-' + (/^(bom|ruim)$/.test(b.tom) ? b.tom : 'neutro'));
        var topo = el('div', 'pb-topo');
        topo.appendChild(el('span', 'pb-nome', b.rotulo));
        var valor = el('span', 'pb-valor', b.valor);
        if (b.leitor) valor.appendChild(el('span', 'so-leitor', ', ' + b.leitor));
        topo.appendChild(valor);
        li.appendChild(topo);
        var trilho = el('div', 'pb-trilho');
        trilho.setAttribute('aria-hidden', 'true');
        var cheia = el('div', 'pb-cheia');
        cheia.style.width = Math.max(2, Math.min(100, (Number(b.fracao) || 0) * 100)) + '%';
        trilho.appendChild(cheia);
        li.appendChild(trilho);
        ol.appendChild(li);
      });
      box.appendChild(ol);
    }
    (c.grupos || []).forEach(function (g) {
      if (g.titulo) box.appendChild(el('p', 'cartao-grupo', g.titulo));
      var ul = el('ul', 'cartao-itens');
      g.itens.forEach(function (t) { ul.appendChild(el('li', null, t)); });
      box.appendChild(ul);
    });
    return box;
  }

  // Separador de dia, como nos aplicativos de mensagem: Hoje, Ontem ou a data.
  var ultimoDia = null;

  function nomeDoDia(d) {
    var hoje = new Date();
    var zero = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var dif = Math.round((zero(hoje) - zero(d)) / 86400000);
    if (dif === 0) return 'Hoje';
    if (dif === 1) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  }

  function separarDia(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return;
    var chave = d.toDateString();
    if (chave === ultimoDia) return;
    ultimoDia = chave;
    var sep = el('p', 'dia');
    var t = el('time', null, nomeDoDia(d));
    t.dateTime = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    sep.appendChild(t);
    area.appendChild(sep);
  }

  function desenhar(h) {
    separarDia(h.hora);
    var linha = el('div', 'linha ' + (h.de === 'voce' ? 'linha-voce' : 'linha-rc'));
    var bolha = el('div', 'bolha' + (h.nota ? ' bolha-nota' : '') + (h.lembrete ? ' bolha-lembrete' : ''));
    if (h.de === 'rc') bolha.appendChild(el('span', 'so-leitor', 'Roda Comigo: '));
    else bolha.appendChild(el('span', 'so-leitor', 'Você: '));
    // O texto apresenta o cartão ("isto pede atenção:"), então vem antes dele.
    if (h.texto) bolha.appendChild(el('p', 'bolha-texto', h.texto));
    if (h.cartao) bolha.appendChild(desenharCartao(h.cartao));
    if (h.link && /^https:\/\/|^\.\.\//.test(h.link.url)) {
      var a = el('a', 'bolha-link', h.link.rotulo);
      a.href = h.link.url;
      if (/^https:/.test(h.link.url)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      bolha.appendChild(a);
    }
    var t = el('time', 'bolha-hora', hora(h.hora));
    t.dateTime = h.hora;
    bolha.appendChild(t);
    linha.appendChild(bolha);
    area.appendChild(linha);
  }

  function rolarProFim() {
    area.scrollTop = area.scrollHeight;
  }

  function mostrarOpcoes(opcoes, eMenu) {
    atalhos.textContent = '';
    atalhos.classList.toggle('atalhos-menu', !!eMenu);
    botaoMais.setAttribute('aria-expanded', eMenu ? 'true' : 'false');
    (opcoes || []).forEach(function (o) {
      if (o.arquivo) {
        if (RP) atalhos.appendChild(escolherArquivo(o));
        return;
      }
      var b = el('button', 'atalho', o.rotulo);
      b.type = 'button';
      b.addEventListener('click', function () {
        enviar({ tipo: 'opcao', id: o.id }, o.rotulo);
      });
      atalhos.appendChild(b);
    });
    atalhos.hidden = !atalhos.children.length;
  }

  // A planilha é lida aqui no aparelho; só as linhas lidas vão para o motor da conversa.
  function escolherArquivo(o) {
    var rotulo = el('label', 'atalho atalho-arquivo');
    rotulo.appendChild(el('span', null, o.rotulo));
    var input = doc.createElement('input');
    input.type = 'file';
    input.className = 'so-leitor';
    input.accept = '.xlsx,.xlsm,.csv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    input.addEventListener('change', function () {
      var arquivo = input.files && input.files[0];
      input.value = '';
      if (arquivo) receberArquivo(arquivo);
    });
    rotulo.appendChild(input);
    return rotulo;
  }

  function receberArquivo(arquivo) {
    if (ocupado) return;
    var rotulo = 'Planilha: ' + arquivo.name;
    if (arquivo.size > RP.LIMITE_BYTES) {
      enviar({ tipo: 'planilha', erro: 'grande' }, rotulo);
      return;
    }
    digitando(true);
    arquivo.arrayBuffer()
      .then(function (bytes) { return RP.lerArquivo(arquivo.name, bytes); })
      .then(function (lida) {
        return { tipo: 'planilha', nome: lida.nome, linhas: lida.linhas };
      }, function (erro) {
        return { tipo: 'planilha', erro: (erro && erro.codigo) || 'formato' };
      })
      .then(function (entrada) {
        digitando(false);
        enviar(entrada, rotulo);
      });
  }

  function registrar(saidas) {
    var agora = new Date().toISOString();
    var ultimasOpcoes = null;
    saidas.forEach(function (s) {
      var h = { de: 'rc', hora: agora, texto: s.texto || '' };
      if (s.cartao) h.cartao = s.cartao;
      if (s.link) h.link = s.link;
      if (s.nota) h.nota = true;
      if (s.lembrete) h.lembrete = true;
      historico.push(h);
      desenhar(h);
      if (s.opcoes) ultimasOpcoes = s.opcoes;
    });
    // Como numa conversa: botões só quando a resposta pede um toque. O menu fica no botão ao lado do campo.
    mostrarOpcoes(ultimasOpcoes || []);
    gravar();
    rolarProFim();
  }

  // ---------- Conversa ----------

  var ia = null; // função sample do Claude, quando a página roda lá dentro
  var ocupado = false;

  function digitando(sim) {
    ocupado = sim;
    botaoEnviar.disabled = sim;
    status.textContent = sim ? 'digitando…' : statusBase;
    var antigo = doc.getElementById('digitando');
    if (antigo) antigo.remove();
    if (sim) {
      var linha = el('div', 'linha linha-rc');
      linha.id = 'digitando';
      var bolha = el('div', 'bolha bolha-digitando');
      bolha.setAttribute('aria-label', 'Roda Comigo está escrevendo');
      bolha.appendChild(el('i'));
      bolha.appendChild(el('i'));
      bolha.appendChild(el('i'));
      linha.appendChild(bolha);
      area.appendChild(linha);
      rolarProFim();
    }
  }

  function enviar(entrada, rotulo) {
    if (ocupado) return;
    var texto = entrada.tipo === 'texto' ? entrada.texto : rotulo;
    var h = { de: 'voce', hora: new Date().toISOString(), texto: String(texto).replace(/\s+/g, ' ').trim() };
    if (!h.texto) return;
    historico.push(h);
    desenhar(h);
    atalhos.hidden = true;
    botaoMais.setAttribute('aria-expanded', 'false');
    rolarProFim();

    var agora = new Date();
    var r = RC.responder(memoria, sessao, entrada, agora, ctx);

    if (r.livre && ia) {
      perguntarIA(h.texto, agora, r);
      return;
    }
    digitando(true);
    setTimeout(function () {
      digitando(false);
      memoria = r.memoria;
      sessao = r.sessao;
      registrar(r.saidas);
    }, 380);
  }

  function perguntarIA(texto, agora, reserva) {
    digitando(true);
    var anteriores = historico.slice(0, -1).filter(function (h) { return h.texto; });
    var pergunta = RC.instrucoesIA(memoria, anteriores, texto, agora);
    ia(pergunta, { cache: false, modelTier: 'quick' }).then(function (res) {
      var lida = RC.lerRespostaIA(res && res.text);
      digitando(false);
      if (!lida) {
        usarReserva(reserva);
        return;
      }
      var r = RC.aplicarIA(memoria, lida, agora);
      memoria = r.memoria;
      sessao = r.sessao;
      registrar(r.saidas);
    }, function (erro) {
      digitando(false);
      var codigo = erro && erro.code;
      if (codigo === 'not_granted') desligarIA();
      usarReserva(reserva, codigo === 'rate_limited'
        ? 'Muita mensagem de uma vez: por alguns minutos eu só anoto.'
        : null);
    });
  }

  // Sem resposta da IA, o texto vira anotação, como no modo sem IA.
  function usarReserva(r, aviso) {
    memoria = r.memoria;
    sessao = r.sessao;
    registrar((aviso ? [{ texto: aviso, nota: true }] : []).concat(r.saidas));
  }

  var statusBase = status.textContent;

  function ligarIA(fn) {
    ia = fn;
    statusBase = 'assistente de IA · on-line';
    status.textContent = statusBase;
    campo.placeholder = 'Escreva ou pergunte do seu jeito';
  }

  function desligarIA() {
    ia = null;
    statusBase = 'assistente de IA · protótipo';
    status.textContent = statusBase;
    campo.placeholder = 'Escreva do seu jeito';
  }

  // ---------- Lembretes ----------

  var tituloBase = doc.title;
  var naoVistos = 0;

  function checarLembretes() {
    if (ocupado) return; // termina a resposta em curso; o próximo giro pega
    var r = RC.lembrar(memoria, new Date());
    if (!r.saidas.length) return;
    memoria = r.memoria;
    if (r.sessao && !sessao.fluxo) sessao = r.sessao;
    registrar(r.saidas);
    if (doc.hidden) {
      naoVistos += 1;
      doc.title = '(' + naoVistos + ') Lembrete · Roda Comigo';
    }
  }

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) return;
    naoVistos = 0;
    doc.title = tituloBase;
    checarLembretes();
  });

  // ---------- Entrada ----------

  // O campo cresce com o texto até 132px; a borda entra na conta, senão sobra uma barra de rolagem.
  function ajustarAltura() {
    campo.style.height = 'auto';
    var alvo = campo.scrollHeight + (campo.offsetHeight - campo.clientHeight);
    campo.style.height = Math.min(alvo, 132) + 'px';
    campo.style.overflowY = alvo > 132 ? 'auto' : 'hidden';
  }

  campo.addEventListener('input', ajustarAltura);
  campo.addEventListener('keydown', function (ev) {
    // Enter envia no computador; Shift+Enter pula linha. No celular, o Enter do teclado pula linha.
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && raiz.matchMedia('(hover: hover)').matches) {
      ev.preventDefault();
      form.requestSubmit();
    }
  });

  botaoMais.addEventListener('click', function () {
    if (!atalhos.hidden && atalhos.classList.contains('atalhos-menu')) {
      mostrarOpcoes([]);
      return;
    }
    mostrarOpcoes(RC.MENU.concat([{ id: 'ajuda', rotulo: 'Ver exemplos' }]), true);
    rolarProFim();
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var texto = campo.value;
    if (!texto.trim() || ocupado) return;
    campo.value = '';
    ajustarAltura();
    enviar({ tipo: 'texto', texto: texto });
    campo.focus();
  });

  botaoApagar.addEventListener('click', function () {
    if (!raiz.confirm('Apagar a conversa e a lista deste aparelho?')) return;
    try { raiz.localStorage.removeItem(CHAVE); } catch (e) { /* nada a fazer */ }
    memoria = RC.memoriaVazia();
    sessao = RC.sessaoVazia();
    historico = [];
    area.textContent = '';
    ultimoDia = null;
    comecar();
  });

  // ---------- Começo ----------

  function comecar() {
    historico.forEach(desenhar);
    var r = RC.saudacao(memoria, new Date());
    memoria = r.memoria;
    sessao = r.sessao;
    registrar(r.saidas);
    checarLembretes(); // o que tocou enquanto a página estava fechada
    // Quem chega pelo botão "Testar com a minha planilha" (endereço com #planilha) já cai no pedido do arquivo.
    if (raiz.location.hash === '#planilha' && RP) {
      try { raiz.history.replaceState(null, '', raiz.location.pathname + raiz.location.search); } catch (e) { /* segue */ }
      enviar({ tipo: 'opcao', id: 'planilha' }, 'Ler planilha');
    }
  }

  comecar();
  raiz.setInterval(checarLembretes, 15000);

  // ---------- Recursos do Claude (só quando a página roda lá dentro) ----------

  if (raiz.claude && typeof raiz.claude.use === 'function') {
    raiz.claude.use('sample').then(function (fn) {
      if (typeof fn === 'function') ligarIA(fn);
    }, function () { /* sem IA: segue no modo protótipo */ });

    raiz.claude.use('dictation').then(function (d) {
      if (!d) return;
      var ouvindo = false;
      var antes = '';
      botaoMic.hidden = false;
      d.onState(function (s) {
        ouvindo = s.state === 'listening';
        botaoMic.classList.toggle('ouvindo', ouvindo);
        botaoMic.setAttribute('aria-pressed', ouvindo ? 'true' : 'false');
        botaoMic.setAttribute('aria-label', ouvindo ? 'Parar de ouvir' : 'Falar a mensagem');
      });
      d.onPartial(function (p) {
        campo.value = (antes ? antes + ' ' : '') + p.text;
        ajustarAltura();
      });
      d.onFinal(function (f) {
        antes = ((antes ? antes + ' ' : '') + f.text).trim();
        campo.value = antes;
        ajustarAltura();
      });
      botaoMic.addEventListener('click', function () {
        if (ouvindo) {
          d.stop();
          return;
        }
        antes = campo.value.trim();
        d.start().catch(function (erro) {
          if (erro && erro.code === 'not_granted') botaoMic.hidden = true;
        });
      });
    }, function () { /* sem ditado: só teclado */ });
  }
})(window);
