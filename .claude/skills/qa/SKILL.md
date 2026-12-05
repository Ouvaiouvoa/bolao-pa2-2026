---
name: qa
description: "GStack: QA de verdade num site, página HTML, API ou CLI: testa, acha bugs, corrige a causa com teste de regressão e verifica de novo. Usa um navegador headless grátis (Playwright + Chromium). Use para: 'testa o site', 'faz QA disso', 'acha bugs na página', 'só reporta os bugs' (modo relatório)."
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - AskUserQuestion
---

# QA: testar, corrigir, verificar (GStack, versão do squad)

Adaptado de `garrytan/gstack` (MIT), skills `/qa` e `/qa-only`. O original usa o navegador compilado
do gstack (`browse`, feito com Bun) e scripts próprios. **Réplica grátis:** aqui o navegador é o
script `scripts/navegar.mjs`, que usa o Playwright com o Chromium do container (em
`/opt/pw-browsers`). Se faltar, rode `bash .claude/squad/instalar.sh navegador`.

## Modos

| Pedido | Modo |
|---|---|
| "testa e corrige", padrão | **completo**: acha, corrige, verifica |
| "só reporta", "não corrige" | **relatório** (equivale ao `/qa-only`): não edita nada |
| `--quick` | corrige só crítico e alto |
| `--exhaustive` | corrige até baixo/cosmético |

## Preparação

1. Alvo: URL, arquivo HTML local, API, CLI. Para HTML local, abra o arquivo direto ou sirva a pasta com
   `npx --yes http-server -p 8080 -s .` em segundo plano e use `http://localhost:8080/...`.
2. Árvore limpa (`git status --porcelain`). Se suja e o modo é completo, **PARE** e pergunte:
   A) commitar as mudanças atuais (recomendado), B) guardar num commit temporário de WIP, C) abortar.
3. Plano de testes: use, nesta ordem, o que o usuário passou, `docs/designs/*-plano-de-testes.md` (de
   `plan-eng-review`), o plano em `docs/superpowers/plans/` ou `.planning/`, e por fim o `git diff`.
4. Pasta de evidências: `.qa/run-<AAAAMMDDTHHMMSSZ>/` (nunca sobrescreva uma rodada anterior; não
   commite essa pasta, a não ser que o usuário peça).

## Navegador (réplica do `browse`)

```bash
node .claude/skills/qa/scripts/navegar.mjs <url|arquivo.html> --shot <pasta>/home.png --full
node .claude/skills/qa/scripts/navegar.mjs <url> --mobile --shot <pasta>/home-mobile.png
node .claude/skills/qa/scripts/navegar.mjs <url> --passos <pasta>/fluxo.json --texto
```

A saída é JSON: status HTTP, título, erros de console, erros de JavaScript da página, requisições que
falharam, checagens simples de acessibilidade e o resultado de cada passo (`click`, `fill`, `press`,
`wait`, `goto`, `shot`, `eval`). Olhe os screenshots com a ferramenta Read (ela mostra imagens).

## Fases 1 a 6: linha de base

1. Abra cada página ou rota afetada em desktop e celular; guarde screenshot e o JSON.
2. Exercite as interações-chave do plano com `--passos` (formulários, filtros, abas, botões).
3. Teste casos de borda com dados piores: veja `referencias/worst-case-values.md` (vazio, enorme,
   unicode, emoji, números negativos, datas estranhas).
4. Para API/CLI: chame com entradas boas e ruins e confira códigos de saída e mensagens.
5. Classifique cada problema com `referencias/issue-taxonomy.md` (severidade e categoria).
6. Reporte a linha de base antes de corrigir qualquer coisa.

## Fase 7: triagem

Ordene por severidade, aplique o nível (quick, padrão, exhaustive) e marque o resto como "adiado".
No modo relatório, pule para a Fase 10.

## Fase 8: ciclo de correção (modo completo)

Para cada problema, nesta ordem:

- **8a Diagnóstico:** hipótese e reprodução mínima. Edite só os arquivos responsáveis. Falha de
  ambiente ou contrato pouco claro não autorizam conserto: pergunte.
- **8a.5 Teste de regressão antes:** siga o padrão dos testes vizinhos e rode o comando de teste antes
  do conserto, para provar que o teste falha pelo defeito (e não por import ou fixture).
- **8b Conserto mínimo.**
- **8c Reteste:** rode o teste, a reprodução e o caminho feliz de novo. Falhou: uma nova tentativa,
  senão reverta só o seu conserto.
- **8d Commit:** `fix(qa): ISSUE-NNN - <resumo>` com o conserto e o teste. Nunca misture consertos.
- **8e Classifique:** verificado, melhor esforço, ou revertido (fica "adiado" com a evidência).
- **8f Autocontrole:** a cada 5 consertos ou depois de uma reversão, pare e avalie. Pare de vez depois
  de 2 reversões. Limite rígido: 50 consertos.

## Fase 9: QA final

Rode de novo as páginas e fluxos afetados. Reverificação bloqueada ou inconclusiva não conta como
verificada. Avise sobre qualquer regressão.

## Fase 10: relatório

Escreva `<pasta>/qa-report-<alvo>-<data>.md` seguindo `referencias/qa-report-template.md` (para
API/CLI, `referencias/functional-report-template.md`): linha de base, problemas com severidade e
evidência, o que foi corrigido (com commit), o que foi adiado e por quê.

## Fase 11: TODOS.md

Se existir `TODOS.md`, adicione os adiados e marque os corrigidos.

## Regras

- Nunca enfraqueça nem apague testes existentes; nunca mexa em CI sem pedido.
- Nunca use credenciais reais; para login, use dados sintéticos ou pergunte.
- Neste repositório, os HTML do bolão (`index.html`, `dashboard-bolao.html`, `bolao-copa-2026.html`)
  são do projeto principal: no modo completo, só corrija neles se o usuário pedir.
