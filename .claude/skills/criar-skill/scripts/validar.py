#!/usr/bin/env python3
"""Valida skills deste repositório contra o padrão Agent Skills e as regras do Claude Code.

Uso (da raiz do repositório):
    python3 .claude/skills/criar-skill/scripts/validar.py                 # todas em .claude/skills/
    python3 .claude/skills/criar-skill/scripts/validar.py .claude/skills/minha-skill [...]

O que faz:
1. Validação oficial com o `agentskills validate` (pacote skills-ref do PyPI), se estiver instalado.
   Instale com: bash .claude/squad/instalar.sh skills-ref
   Sem ele, roda uma validação básica equivalente, só com a biblioteca padrão.
2. Campos extras que só o Claude Code entende (disable-model-invocation, when_to_use etc.) viram
   AVISO, não erro: o padrão aberto não os conhece, mas o Claude Code sim.
3. Regras do Claude Code: nome único entre skills e commands, description + when_to_use até 1536
   caracteres (o resto é cortado na listagem), SKILL.md com até 500 linhas.

Sai com código 1 se houver erro.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

CAMPOS_SPEC = {"name", "description", "license", "allowed-tools", "metadata", "compatibility"}
CAMPOS_CLAUDE_CODE = {
    "disable-model-invocation", "user-invocable", "when_to_use", "argument-hint", "arguments",
    "model", "effort", "context", "agent", "hooks", "paths", "shell", "version",
}
LIMITE_LISTAGEM = 1536


def raiz_repo() -> Path:
    # scripts/ -> criar-skill/ -> skills/ -> .claude/ -> raiz
    return Path(__file__).resolve().parents[4]


def frontmatter(texto: str) -> tuple[dict[str, str] | None, str]:
    """Parser mínimo de frontmatter YAML: só chaves de primeiro nível."""
    if not texto.startswith("---"):
        return None, "SKILL.md precisa começar com '---' (frontmatter YAML)"
    partes = texto.split("\n")
    try:
        fim = next(i for i in range(1, len(partes)) if partes[i].strip() == "---")
    except StopIteration:
        return None, "frontmatter sem o '---' de fechamento"
    campos: dict[str, str] = {}
    chave = None
    bloco: list[str] = []
    estilo = ""

    def fecha():
        if chave is None:
            return
        if estilo.startswith(">"):
            campos[chave] = " ".join(l.strip() for l in bloco if l.strip())
        elif estilo.startswith("|"):
            campos[chave] = "\n".join(l.strip() for l in bloco)
        elif estilo == "map":
            campos[chave] = "<map>"
        else:
            campos[chave] = " ".join([estilo] + [l.strip() for l in bloco]).strip()

    for linha in partes[1:fim]:
        m = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", linha)
        if m and not linha.startswith((" ", "\t")):
            fecha()
            chave, resto = m.group(1), m.group(2).strip()
            bloco = []
            if not resto:
                estilo = "map"
            elif resto[0] in ">|":
                estilo = resto
            else:
                if len(resto) >= 2 and resto[0] == resto[-1] and resto[0] in "'\"":
                    resto = resto[1:-1].replace("''", "'") if resto[0] == "'" else resto[1:-1]
                estilo = resto
        else:
            bloco.append(linha)
    fecha()
    return campos, ""


def valida_basico(pasta: Path, campos: dict[str, str]) -> list[str]:
    erros = []
    nome = unicodedata.normalize("NFKC", campos.get("name", "").strip())
    if not nome:
        erros.append("falta o campo obrigatório 'name'")
    else:
        if len(nome) > 64:
            erros.append(f"name com mais de 64 caracteres ({len(nome)})")
        if nome != nome.lower():
            erros.append("name precisa ser minúsculo")
        if nome.startswith("-") or nome.endswith("-") or "--" in nome:
            erros.append("name não pode começar/terminar com hífen nem ter '--'")
        if not all(c.isalnum() or c == "-" for c in nome):
            erros.append("name só aceita letras, números e hífen")
        if pasta.name != nome:
            erros.append(f"a pasta '{pasta.name}' precisa ter o mesmo nome da skill '{nome}'")
    desc = campos.get("description", "").strip()
    if not desc:
        erros.append("falta o campo obrigatório 'description'")
    elif len(desc) > 1024:
        erros.append(f"description com mais de 1024 caracteres ({len(desc)})")
    if len(campos.get("compatibility", "")) > 500:
        erros.append("compatibility com mais de 500 caracteres")
    return erros


def acha_oficial() -> str | None:
    """O pacote skills-ref do PyPI instala o comando 'agentskills'."""
    exe = shutil.which("agentskills") or shutil.which("skills-ref")
    if not exe:
        local = Path.home() / ".local/bin/agentskills"
        exe = str(local) if local.exists() else None
    return exe


def valida_oficial(pasta: Path) -> tuple[list[str], list[str]] | None:
    exe = acha_oficial()
    if not exe:
        return None
    r = subprocess.run([exe, "validate", str(pasta)], capture_output=True, text=True)
    if r.returncode == 0:
        return [], []
    erros, avisos = [], []
    for linha in (r.stderr + r.stdout).splitlines():
        linha = linha.strip()
        if not linha.startswith("- "):
            continue
        msg = linha[2:]
        m = re.match(r"Unexpected fields in frontmatter: (.+?)\. Only", msg)
        if m:
            extras = [c.strip() for c in m.group(1).split(",")]
            cc = [c for c in extras if c in CAMPOS_CLAUDE_CODE]
            outros = [c for c in extras if c not in CAMPOS_CLAUDE_CODE]
            if cc:
                avisos.append("campos só do Claude Code (fora do padrão aberto): " + ", ".join(cc))
            if outros:
                erros.append("campos desconhecidos no frontmatter: " + ", ".join(outros))
        else:
            erros.append(msg)
    return erros, avisos


def main(args: list[str]) -> int:
    raiz = raiz_repo()
    skills_dir = raiz / ".claude" / "skills"
    pastas = [Path(a).resolve() for a in args] if args else sorted(
        p for p in skills_dir.iterdir() if p.is_dir() and (p / "SKILL.md").exists()
    )
    print("Validador:", "agentskills (skills-ref oficial)" if acha_oficial()
          else "básico (instale o oficial: bash .claude/squad/instalar.sh skills-ref)")

    # nomes já usados por skills e commands do projeto (para checar duplicatas)
    nomes: dict[str, list[str]] = {}
    if skills_dir.is_dir():
        for p in skills_dir.iterdir():
            if (p / "SKILL.md").exists():
                nomes.setdefault(p.name, []).append(f"skill {p.name}")
    cmd_dir = raiz / ".claude" / "commands"
    if cmd_dir.is_dir():
        for c in cmd_dir.glob("*.md"):
            nomes.setdefault(c.stem, []).append(f"command {c.name}")

    total_erros = 0
    for pasta in pastas:
        skill_md = pasta / "SKILL.md"
        erros: list[str] = []
        avisos: list[str] = []
        if not skill_md.exists():
            erros.append("falta o arquivo SKILL.md")
        else:
            texto = skill_md.read_text(encoding="utf-8")
            campos, problema = frontmatter(texto)
            if campos is None:
                erros.append(problema)
            else:
                res = valida_oficial(pasta)
                if res is None:
                    erros += valida_basico(pasta, campos)
                    extras = set(campos) - CAMPOS_SPEC
                    cc = sorted(extras & CAMPOS_CLAUDE_CODE)
                    outros = sorted(extras - CAMPOS_CLAUDE_CODE)
                    if cc:
                        avisos.append("campos só do Claude Code (fora do padrão aberto): " + ", ".join(cc))
                    if outros:
                        erros.append("campos desconhecidos no frontmatter: " + ", ".join(outros))
                else:
                    erros += res[0]
                    avisos += res[1]
                listagem = len(campos.get("description", "")) + len(campos.get("when_to_use", ""))
                if listagem > LIMITE_LISTAGEM:
                    avisos.append(f"description + when_to_use = {listagem} caracteres; o Claude Code corta em {LIMITE_LISTAGEM}")
                linhas = texto.count("\n") + 1
                if linhas > 500:
                    avisos.append(f"SKILL.md com {linhas} linhas; o padrão recomenda até 500 (mova detalhes para references/)")
                nome = campos.get("name", pasta.name).strip()
                if len(nomes.get(nome, [])) > 1:
                    erros.append("nome repetido em: " + ", ".join(nomes[nome]))
        total_erros += len(erros)
        status = "ERRO " if erros else ("AVISO" if avisos else "OK   ")
        try:
            rel = pasta.relative_to(raiz)
        except ValueError:
            rel = pasta
        print(f"{status} {rel}")
        for e in erros:
            print(f"        erro:  {e}")
        for a in avisos:
            print(f"        aviso: {a}")

    print(f"\n{len(pastas)} skill(s) conferida(s), {total_erros} erro(s).")
    return 1 if total_erros else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
