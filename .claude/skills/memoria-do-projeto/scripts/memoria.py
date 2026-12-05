#!/usr/bin/env python3
"""Memória do projeto: notas datadas, versionadas no git, em .claude/memoria/.

Réplica gratuita da ideia do Claude-Mem (thedotmack/claude-mem): em vez de um
worker em segundo plano com banco de dados na pasta home, a memória mora no
próprio repositório, em Markdown, e vai junto com cada commit.

Só usa a biblioteca padrão do Python 3. Uso:

    python3 .claude/skills/memoria-do-projeto/scripts/memoria.py <comando> [opções]

Comandos:
    salvar    grava uma entrada (decisão, pendência, próximo passo, lição...)
    buscar    procura termos nos títulos e textos (ignora acentos e maiúsculas)
    listar    lista as entradas, mais novas primeiro
    ver       mostra um tópico inteiro (ou as últimas N entradas dele)
    abertas   lista pendências e próximos passos ainda não resolvidos
    resolver  marca uma pendência ou próximo passo como resolvido
    topicos   lista os tópicos
    indice    regera o índice MEMORIA.md

A variável de ambiente MEMORIA_DIR troca a pasta da memória (útil em testes).
"""

from __future__ import annotations

import argparse
import datetime as _dt
import os
import re
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path

TIPOS = (
    "decisao",
    "pendencia",
    "proximo-passo",
    "descoberta",
    "bug",
    "licao",
    "estado",
    "contexto",
)
TIPOS_ABERTOS = ("pendencia", "proximo-passo")
INDICE = "MEMORIA.md"
CABECALHO_RE = re.compile(r"^## (\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?) · ([a-z][a-z-]*) · (.+?)\s*$")
RESOLVIDO_RE = re.compile(r"\s*\[resolvido (\d{4}-\d{2}-\d{2})\]$")

# Padrões de segredo: nada disso pode ir para um arquivo versionado.
SEGREDOS = [
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}"),
    re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
    re.compile(r"(?i)\b(?:password|senha|secret|token|api[_-]?key)\s*[:=]\s*\S{8,}"),
]
PRIVADO_RE = re.compile(r"<private>.*?</private>|<privado>.*?</privado>", re.S | re.I)


@dataclass
class Entrada:
    topico: str
    data: str
    tipo: str
    titulo: str
    resolvido: str | None
    corpo: str
    linha: int  # linha do cabeçalho no arquivo (1-based)

    @property
    def arquivo(self) -> str:
        return f"{self.topico}.md"

    def resumo(self) -> str:
        marca = f" [resolvido {self.resolvido}]" if self.resolvido else ""
        return f"{self.data} · {self.tipo} · {self.titulo}{marca}  ({self.arquivo}:{self.linha})"


def pasta_memoria() -> Path:
    env = os.environ.get("MEMORIA_DIR")
    if env:
        return Path(env).expanduser().resolve()
    # scripts/ -> memoria-do-projeto/ -> skills/ -> .claude/
    return Path(__file__).resolve().parents[3] / "memoria"


def sem_acento(texto: str) -> str:
    base = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in base if not unicodedata.combining(c)).lower()


def slug(texto: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", sem_acento(texto)).strip("-")
    s = re.sub(r"-{2,}", "-", s)
    return s[:60].strip("-")


def normaliza_tipo(tipo: str) -> str:
    t = slug(tipo)
    apelidos = {
        "decisoes": "decisao",
        "pendencias": "pendencia",
        "duvida": "pendencia",
        "pergunta": "pendencia",
        "questao-aberta": "pendencia",
        "proximo": "proximo-passo",
        "proximos-passos": "proximo-passo",
        "next": "proximo-passo",
        "licoes": "licao",
        "aprendizado": "licao",
        "erro": "bug",
    }
    t = apelidos.get(t, t)
    if t not in TIPOS:
        raise SystemExit(f"Tipo desconhecido: {tipo!r}. Use um destes: {', '.join(TIPOS)}")
    return t


def hoje() -> str:
    return _dt.date.today().isoformat()


def agora() -> str:
    return _dt.datetime.now().strftime("%Y-%m-%d %H:%M")


def ler_topico(caminho: Path) -> list[Entrada]:
    topico = caminho.stem
    linhas = caminho.read_text(encoding="utf-8").splitlines()
    entradas: list[Entrada] = []
    atual: dict | None = None
    corpo: list[str] = []

    def fecha():
        if atual is not None:
            atual["corpo"] = "\n".join(corpo).strip("\n")
            entradas.append(Entrada(**atual))

    for i, linha in enumerate(linhas, start=1):
        m = CABECALHO_RE.match(linha)
        if m:
            fecha()
            data, tipo, titulo = m.groups()
            r = RESOLVIDO_RE.search(titulo)
            resolvido = r.group(1) if r else None
            if r:
                titulo = titulo[: r.start()]
            atual = dict(topico=topico, data=data, tipo=tipo, titulo=titulo,
                         resolvido=resolvido, corpo="", linha=i)
            corpo = []
        elif atual is not None:
            corpo.append(linha)
    fecha()
    return entradas


def arquivos_topico(pasta: Path) -> list[Path]:
    if not pasta.is_dir():
        return []
    return sorted(p for p in pasta.glob("*.md") if p.name != INDICE)


def todas(pasta: Path) -> list[Entrada]:
    res: list[Entrada] = []
    for arq in arquivos_topico(pasta):
        res.extend(ler_topico(arq))
    # mais nova primeiro; empate: ordem de escrita no arquivo (linha maior = mais nova)
    res.sort(key=lambda e: (e.data, e.topico, e.linha), reverse=True)
    return res


def limpa_texto(texto: str) -> str:
    texto = PRIVADO_RE.sub("[trecho privado removido]", texto)
    for padrao in SEGREDOS:
        if padrao.search(texto):
            raise SystemExit(
                "Recusado: o texto parece conter um segredo (chave, token ou senha). "
                "A memória é versionada no git. Tire o segredo ou envolva-o em <private>...</private>."
            )
    return texto


def gera_indice(pasta: Path) -> Path:
    pasta.mkdir(parents=True, exist_ok=True)
    entradas = todas(pasta)
    abertas = [e for e in entradas if e.tipo in TIPOS_ABERTOS and not e.resolvido]
    por_topico: dict[str, list[Entrada]] = {}
    for e in entradas:
        por_topico.setdefault(e.topico, []).append(e)

    out = [
        "# Memória do projeto",
        "",
        f"> Índice gerado por `memoria.py indice` em {hoje()}. Não edite à mão: os detalhes ficam nos",
        "> arquivos de tópico desta pasta. Como usar: skill `memoria-do-projeto`.",
        "> Atalho: `python3 .claude/skills/memoria-do-projeto/scripts/memoria.py buscar <termo>`.",
        "",
        "## Em aberto (pendências e próximos passos)",
        "",
    ]
    if abertas:
        out += [f"- {e.data} · {e.tipo} · {e.titulo} (`{e.arquivo}`)" for e in abertas]
    else:
        out.append("- (nada em aberto)")
    out += ["", "## Tópicos", "", "| Tópico | Entradas | Última atualização |", "|---|---|---|"]
    for topico in sorted(por_topico):
        es = por_topico[topico]
        out.append(f"| [{topico}]({topico}.md) | {len(es)} | {max(e.data for e in es)[:10]} |")
    if not por_topico:
        out.append("| (nenhum ainda) | 0 | |")
    out += ["", "## Últimas 15 entradas", ""]
    if entradas:
        for e in entradas[:15]:
            marca = f" [resolvido {e.resolvido}]" if e.resolvido else ""
            out.append(f"- {e.data} · {e.tipo} · {e.titulo}{marca} (`{e.arquivo}`)")
    else:
        out.append("- (nenhuma ainda)")
    alvo = pasta / INDICE
    alvo.write_text("\n".join(out) + "\n", encoding="utf-8")
    return alvo


def cmd_salvar(a) -> int:
    pasta = pasta_memoria()
    tipo = normaliza_tipo(a.tipo)
    topico = slug(a.topico or "geral")
    if not topico or topico == slug(Path(INDICE).stem):
        raise SystemExit("Nome de tópico inválido.")
    titulo = " ".join((a.titulo or "").split())
    if not titulo:
        raise SystemExit("Informe --titulo.")
    texto = a.texto
    if texto == "-":
        texto = sys.stdin.read()
    texto = (texto or "").strip("\n")
    titulo = limpa_texto(titulo)
    texto = limpa_texto(texto)
    data = a.data or agora()
    try:
        _dt.datetime.strptime(data, "%Y-%m-%d %H:%M" if " " in data else "%Y-%m-%d")
    except ValueError:
        raise SystemExit("Data inválida: use AAAA-MM-DD ou 'AAAA-MM-DD HH:MM'.")

    pasta.mkdir(parents=True, exist_ok=True)
    arq = pasta / f"{topico}.md"
    if arq.exists():
        atual = arq.read_text(encoding="utf-8").rstrip("\n") + "\n"
    else:
        atual = (
            f"# Tópico: {topico}\n\n"
            "<!-- Memória do projeto. Uma entrada por bloco \"## data · tipo · título\", "
            "a mais nova no fim. Gerencie com memoria.py. -->\n"
        )
    bloco = f"\n## {data} · {tipo} · {titulo}\n"
    if texto:
        bloco += f"\n{texto}\n"
    arq.write_text(atual + bloco, encoding="utf-8")
    gera_indice(pasta)
    try:
        onde = arq.relative_to(Path.cwd())
    except ValueError:
        onde = arq
    print(f"Salvo em {onde}: {data} · {tipo} · {titulo}")
    print("Índice atualizado. Lembre de incluir .claude/memoria/ no commit.")
    return 0


def filtra(entradas, tipo=None, topico=None):
    if tipo:
        t = normaliza_tipo(tipo)
        entradas = [e for e in entradas if e.tipo == t]
    if topico:
        tp = slug(topico)
        entradas = [e for e in entradas if e.topico == tp]
    return entradas


def mostra(e: Entrada, completo: bool) -> None:
    print(e.resumo())
    if completo and e.corpo:
        for linha in e.corpo.splitlines():
            print(f"    {linha}")
        print()


def cmd_buscar(a) -> int:
    termos = [sem_acento(t) for t in a.termos]
    achou = 0
    for e in filtra(todas(pasta_memoria()), a.tipo, a.topico):
        alvo = sem_acento(f"{e.topico}\n{e.titulo}\n{e.corpo}")
        if all(t in alvo for t in termos):
            achou += 1
            mostra(e, a.completo)
            if not a.completo:
                for linha in e.corpo.splitlines():
                    if any(t in sem_acento(linha) for t in termos):
                        print(f"    … {linha.strip()[:160]}")
                        break
    if not achou:
        print("Nada encontrado.")
        return 1
    return 0


def cmd_listar(a) -> int:
    es = filtra(todas(pasta_memoria()), a.tipo, a.topico)
    if not es:
        print("Memória vazia (ou nada com esse filtro).")
        return 1
    for e in es[: a.n]:
        mostra(e, a.completo)
    if len(es) > a.n:
        print(f"(+{len(es) - a.n} entradas antigas; use -n para ver mais)")
    return 0


def cmd_ver(a) -> int:
    arq = pasta_memoria() / f"{slug(a.topico)}.md"
    if not arq.exists():
        print(f"Tópico não encontrado: {a.topico}. Use `topicos` para listar.")
        return 1
    es = ler_topico(arq)
    for e in es[-a.n:] if a.n else es:
        mostra(e, True)
    return 0


def cmd_abertas(a) -> int:
    es = [e for e in todas(pasta_memoria()) if e.tipo in TIPOS_ABERTOS and not e.resolvido]
    if not es:
        print("Nada em aberto.")
        return 0
    for e in es:
        mostra(e, a.completo)
    return 0


def cmd_resolver(a) -> int:
    pasta = pasta_memoria()
    alvo = sem_acento(a.trecho)
    cands = [e for e in todas(pasta)
             if e.tipo in TIPOS_ABERTOS and not e.resolvido and alvo in sem_acento(e.titulo)]
    if not cands:
        print("Nenhuma pendência ou próximo passo em aberto com esse trecho no título.")
        return 1
    if len(cands) > 1:
        print("Mais de uma entrada combina; use um trecho mais específico:")
        for e in cands:
            print(f"  {e.resumo()}")
        return 1
    e = cands[0]
    arq = pasta / e.arquivo
    linhas = arq.read_text(encoding="utf-8").splitlines()
    data = hoje()
    linhas[e.linha - 1] = linhas[e.linha - 1].rstrip() + f" [resolvido {data}]"
    if a.nota:
        nota = limpa_texto(" ".join(a.nota.split()))
        # insere a nota no fim do corpo desta entrada
        fim = len(linhas)
        for i in range(e.linha, len(linhas)):
            if CABECALHO_RE.match(linhas[i]):
                fim = i
                break
        while fim > e.linha and not linhas[fim - 1].strip():
            fim -= 1
        linhas[fim:fim] = ["", f"Resolvido em {data}: {nota}"]
    arq.write_text("\n".join(linhas).rstrip("\n") + "\n", encoding="utf-8")
    gera_indice(pasta)
    print(f"Resolvido: {e.titulo} ({e.arquivo})")
    return 0


def cmd_topicos(a) -> int:
    arqs = arquivos_topico(pasta_memoria())
    if not arqs:
        print("Nenhum tópico ainda.")
        return 1
    for arq in arqs:
        es = ler_topico(arq)
        ultima = max((e.data for e in es), default="-")
        print(f"{arq.stem}: {len(es)} entradas, última em {ultima}")
    return 0


def cmd_indice(a) -> int:
    alvo = gera_indice(pasta_memoria())
    print(f"Índice regerado: {alvo}")
    return 0


def main(argv=None) -> int:
    p = argparse.ArgumentParser(
        prog="memoria.py",
        description="Memória do projeto versionada no git (.claude/memoria/).",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("salvar", help="grava uma entrada")
    s.add_argument("--tipo", required=True, help="|".join(TIPOS))
    s.add_argument("--titulo", required=True, help="uma linha, o que alguém buscaria depois")
    s.add_argument("--topico", default="geral", help="arquivo de tópico (padrão: geral)")
    s.add_argument("--texto", help="detalhes; use '-' para ler da entrada padrão")
    s.add_argument("--data", help="AAAA-MM-DD ou 'AAAA-MM-DD HH:MM' (padrão: agora)")
    s.set_defaults(f=cmd_salvar)

    s = sub.add_parser("buscar", help="procura termos no tópico, título e texto (todos precisam aparecer)")
    s.add_argument("termos", nargs="+")
    s.add_argument("--tipo")
    s.add_argument("--topico")
    s.add_argument("--completo", action="store_true", help="mostra o texto inteiro")
    s.set_defaults(f=cmd_buscar)

    s = sub.add_parser("listar", help="lista entradas, mais novas primeiro")
    s.add_argument("--tipo")
    s.add_argument("--topico")
    s.add_argument("-n", type=int, default=20)
    s.add_argument("--completo", action="store_true")
    s.set_defaults(f=cmd_listar)

    s = sub.add_parser("ver", help="mostra um tópico")
    s.add_argument("topico")
    s.add_argument("-n", type=int, default=0, help="só as últimas N entradas")
    s.set_defaults(f=cmd_ver)

    s = sub.add_parser("abertas", help="pendências e próximos passos em aberto")
    s.add_argument("--completo", action="store_true")
    s.set_defaults(f=cmd_abertas)

    s = sub.add_parser("resolver", help="marca pendência/próximo passo como resolvido")
    s.add_argument("trecho", help="parte do título da entrada")
    s.add_argument("--nota", help="como foi resolvido (uma linha)")
    s.set_defaults(f=cmd_resolver)

    s = sub.add_parser("topicos", help="lista os tópicos")
    s.set_defaults(f=cmd_topicos)

    s = sub.add_parser("indice", help="regera MEMORIA.md")
    s.set_defaults(f=cmd_indice)

    a = p.parse_args(argv)
    return a.f(a)


if __name__ == "__main__":
    sys.exit(main())
