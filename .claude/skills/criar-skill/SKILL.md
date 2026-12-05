---
name: criar-skill
description: Ensina a criar ou revisar uma skill (pasta com SKILL.md) seguindo o padrão aberto Agent Skills e as regras do Claude Code, com modelo pronto e validador. Use quando o usuário pedir "cria uma skill", "transforma isso em skill", "valida minhas skills", ou quando um processo repetido merece virar skill.
license: references/ sob CC-BY-4.0 (agentskills.io, ver references/LICENSE-CC-BY-4.0); o resto foi escrito para este repositório
---

# Criar skill

Guia em português para escrever skills no padrão aberto Agent Skills (agentskills.io), adaptado a
este repositório. A especificação oficial e os guias originais estão em `references/` (em inglês).

## Como uma skill funciona

Uma skill é uma pasta com um arquivo `SKILL.md`. O Claude carrega em três etapas:

1. **Listagem**: só `name` e `description` ficam no contexto, em todo turno, para todas as skills.
2. **Ativação**: quando o pedido combina com a descrição, o corpo do `SKILL.md` é lido.
3. **Execução**: arquivos de apoio (`scripts/`, `references/`, `assets/`) só são lidos se o corpo mandar.

Consequência prática: a descrição decide se a skill é usada, e cada skill na listagem custa contexto
o tempo todo. Poucas skills boas valem mais que muitas.

## Passo a passo

1. **Defina o gatilho.** Escreva 2 ou 3 pedidos reais que deveriam ativar a skill e 1 que não deveria.
2. **Crie a pasta a partir do modelo** (o nome da pasta tem que ser igual ao `name`):

   ```bash
   mkdir -p .claude/skills/<nome> && cp .claude/skills/criar-skill/assets/SKILL-modelo.md .claude/skills/<nome>/SKILL.md
   ```

3. **Preencha o frontmatter.**
   - `name`: até 64 caracteres, só minúsculas, números e hífen; sem hífen no começo, no fim ou duplo.
   - `description`: até 1024 caracteres. Diga o que faz e quando usar, com as palavras que o
     usuário diria (em português, e em inglês se ajudar). No Claude Code, `description` mais
     `when_to_use` são cortados em 1536 caracteres na listagem.
   - Opcionais do padrão: `license`, `compatibility`, `metadata`, `allowed-tools`.
4. **Escreva o corpo.** Passos numerados com comandos e caminhos exatos, um exemplo de entrada e
   saída, casos de borda. Até 500 linhas; o resto vai para `references/`, citado a um nível só
   (`references/x.md`, nunca uma cadeia de arquivos que citam arquivos).
5. **Scripts** vão em `scripts/`: autocontidos, de preferência só com a biblioteca padrão, com
   mensagens de erro claras. Cite o caminho a partir da raiz do repositório:
   `python3 .claude/skills/<nome>/scripts/<script>.py`. Nunca use `~/.claude/...` nem
   `${CLAUDE_PLUGIN_ROOT}`: na nuvem a pasta home é recriada e plugins não são instalados.
6. **Valide**:

   ```bash
   bash .claude/squad/instalar.sh skills-ref        # uma vez por sessão (instala o comando agentskills)
   python3 .claude/skills/criar-skill/scripts/validar.py .claude/skills/<nome>
   python3 .claude/skills/criar-skill/scripts/validar.py   # todas as skills do repositório
   ```

   Sem o `skills-ref` instalado o script faz uma validação básica equivalente. Ele também confere
   nome repetido entre skills e commands, o limite de 1536 caracteres e o tamanho do `SKILL.md`.
7. **Teste o gatilho.** Numa sessão nova, faça os pedidos do passo 1. Se a skill não ativar (ou ativar
   demais), reescreva a descrição. Guia: `references/optimizing-descriptions.mdx`.
8. **Commit** da pasta inteira, com a licença se o conteúdo veio de outro projeto.

## Extensões do Claude Code

Campos que o Claude Code entende mas o padrão aberto não (o validador mostra como aviso):

- `disable-model-invocation: true`: só o usuário invoca, digitando `/<nome>`. A skill sai da
  listagem e não custa contexto. Use para modos opcionais (como `caveman` e `i-have-adhd`).
- `user-invocable: false`: o contrário, só o Claude invoca.
- `when_to_use`, `argument-hint`, `model`, `allowed-tools`: veja a documentação do Claude Code.

Hooks e `settings.json` não rodam nas sessões na nuvem. Não faça uma skill depender deles.

## Nomes que não podem repetir

Além das skills e commands deste repositório, evite os nomes de comandos nativos do Claude Code,
como `code-review`, `security-review`, `init`, `simplify`, `loop`, `run`. Foi por isso que a revisão
de segurança do ECC virou `ecc-security-review` aqui.

## Copiando skills de outros projetos

- Com licença (MIT, Apache-2.0...): copie a pasta, ponha o `LICENSE` (e o `NOTICE`, se houver) ao lado,
  anote no fim do `SKILL.md` o que você mudou e registre em `.claude/squad/CREDITOS.md`.
- Sem licença: não copie o texto. Escreva a ideia com suas palavras e cite como inspiração.

## Referências (leia só quando precisar)

Copiadas de agentskills/agentskills (pasta `docs/`, licença CC-BY-4.0, arquivo
`references/LICENSE-CC-BY-4.0`; sem alterações de conteúdo):

- `references/specification.mdx`: a especificação completa do formato.
- `references/quickstart.mdx`: primeira skill em poucos minutos.
- `references/best-practices.mdx`: como escrever instruções que funcionam.
- `references/optimizing-descriptions.mdx`: como fazer a descrição ativar na hora certa.
- `references/using-scripts.mdx`: quando e como usar scripts.
- `references/evaluating-skills.mdx`: como testar se a skill melhora o resultado.

O validador oficial é o pacote `skills-ref` do mesmo projeto (Apache-2.0, instalado pelo PyPI, não
copiado para cá), que instala o comando `agentskills`. O `scripts/validar.py` foi escrito para este
repositório.
