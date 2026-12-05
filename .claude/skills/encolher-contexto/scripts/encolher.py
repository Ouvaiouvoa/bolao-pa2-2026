#!/usr/bin/env python3
"""encolher.py: encolhe arquivos grandes (logs, JSON, CSV, texto) antes de o Claude ler.

Só usa a biblioteca padrão do Python 3. Nada sai da máquina.

O que faz, por tipo:
  log/texto  junta linhas repetidas, agrupa linhas "iguais a menos de números",
             resume stack traces (mantém começo e fim), mantém todas as linhas de
             erro/aviso e corta o meio com contagem do que foi omitido.
  json/jsonl mostra o esquema (chaves, tipos, tamanhos) e uma amostra: listas
             grandes viram primeiros itens + último item + contagem; textos
             longos são cortados.
  csv/tsv    cabeçalho, total de linhas, estatística por coluna e amostra de linhas.

Uso:
  python3 encolher.py ARQUIVO [--tipo auto|log|json|csv|texto] [--orcamento 300]
                      [--manter REGEX] [--itens 3] [--max-texto 300] [--saida ARQ]
  python3 encolher.py - < arquivo.log      (lê da entrada padrão)
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import statistics
import sys
from collections import Counter, OrderedDict

# ---------------------------------------------------------------- utilidades

RE_ERRO = re.compile(
    r"(?i)\b(error|erro|fatal|panic|exception|traceback|critical|crit|severe|failed|failure|falha|"
    r"falhou|segfault|killed|oom|denied|refused|timeout|timed out|caused by)\b"
)
RE_AVISO = re.compile(r"(?i)\b(warn|warning|aviso|deprecated)\b")

# Partes variáveis de uma linha (datas, horas, ids, números, hex, ips, uuids).
RE_VARIAVEIS = [
    (re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b", re.I), "<uuid>"),
    (re.compile(r"\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?"), "<data>"),
    (re.compile(r"\b\d{1,2}/\d{1,2}/\d{2,4}\b"), "<data>"),
    (re.compile(r"\b\d{2}:\d{2}:\d{2}(?:[.,]\d+)?\b"), "<hora>"),
    (re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b"), "<ip>"),
    (re.compile(r"\b0x[0-9a-f]+\b", re.I), "<hex>"),
    (re.compile(r"\b[0-9a-f]{12,}\b", re.I), "<hex>"),
    (re.compile(r"\d+(?:\.\d+)?"), "<n>"),
]

RE_TRACE_INICIO = re.compile(
    r"^(Traceback \(most recent call last\):|Exception in thread|Caused by:|\S+(?:Exception|Error)(?::|$)|panic:|goroutine \d+ \[)"
)
RE_TRACE_FRAME = re.compile(
    r"^(\s+at\s|\s+File \"|\s{2,}\S|\t|\s*\.\.\. \d+ more|\s+from\s|#\d+\s+0x|\s+[\w./-]+\.go:\d+)"
)


def molde(linha: str) -> str:
    """Troca as partes variáveis da linha por marcadores, para agrupar linhas parecidas."""
    m = linha.strip()
    for regex, marca in RE_VARIAVEIS:
        m = regex.sub(marca, m)
    return m


def fmt_n(n: int) -> str:
    return f"{n:,}".replace(",", ".")


def estimar_tokens(texto: str) -> int:
    return max(1, len(texto) // 4)


def ler_entrada(caminho: str) -> tuple[str, str]:
    if caminho == "-":
        dados = sys.stdin.buffer.read()
        nome = "<entrada padrão>"
    else:
        with open(caminho, "rb") as f:
            dados = f.read()
        nome = caminho
    for cod in ("utf-8", "latin-1"):
        try:
            return dados.decode(cod), nome
        except UnicodeDecodeError:
            continue
    return dados.decode("utf-8", errors="replace"), nome


def detectar_tipo(nome: str, texto: str) -> str:
    ext = os.path.splitext(nome.lower())[1]
    if ext in (".json", ".geojson", ".har"):
        return "json"
    if ext in (".jsonl", ".ndjson"):
        return "jsonl"
    if ext in (".csv", ".tsv"):
        return "csv"
    if ext in (".log", ".out", ".err", ".trace"):
        return "log"
    inicio = texto.lstrip()[:1]
    if inicio in ("{", "["):
        try:
            json.loads(texto)
            return "json"
        except ValueError:
            linhas = [l for l in texto.splitlines()[:20] if l.strip()]
            try:
                for l in linhas:
                    json.loads(l)
                if linhas:
                    return "jsonl"
            except ValueError:
                pass
    amostra = texto.splitlines()[:50]
    if amostra:
        com_nivel = sum(1 for l in amostra if RE_ERRO.search(l) or RE_AVISO.search(l) or re.search(r"\b(INFO|DEBUG|TRACE)\b", l))
        com_data = sum(1 for l in amostra if re.search(r"\d{2}:\d{2}:\d{2}", l))
        if com_nivel + com_data >= len(amostra) * 0.5:
            return "log"
        try:
            dialeto = csv.Sniffer().sniff("\n".join(amostra[:10]), delimiters=",;\t|")
            colunas = [len(l.split(dialeto.delimiter)) for l in amostra[:10]]
            if min(colunas) >= 2 and max(colunas) == min(colunas):
                return "csv"
        except csv.Error:
            pass
    return "texto"


# ---------------------------------------------------------------- log / texto


def agrupar_traces(linhas: list[str]) -> list[tuple[str, object]]:
    """Separa blocos de stack trace das linhas comuns.

    Devolve uma lista de ("linha", texto) ou ("trace", [linhas]).
    """
    blocos: list[tuple[str, object]] = []
    i = 0
    n = len(linhas)
    while i < n:
        l = linhas[i]
        if RE_TRACE_INICIO.match(l.strip()) or (RE_TRACE_FRAME.match(l) and i + 1 < n and RE_TRACE_FRAME.match(linhas[i + 1])):
            j = i + 1
            while j < n and (RE_TRACE_FRAME.match(linhas[j]) or RE_TRACE_INICIO.match(linhas[j].strip())):
                j += 1
            # linha final da exceção em Python ("ValueError: ...") logo depois dos frames
            if j < n and re.match(r"^[\w.]+(Error|Exception|Exit|Interrupt)\b", linhas[j]):
                j += 1
            if j - i >= 3:
                blocos.append(("trace", linhas[i:j]))
                i = j
                continue
        blocos.append(("linha", l))
        i += 1
    return blocos


def resumir_trace(trace: list[str], frames_borda: int = 3) -> list[str]:
    if len(trace) <= frames_borda * 2 + 2:
        return trace
    cab = trace[: frames_borda + 1]
    fim = trace[-frames_borda:]
    omitidos = len(trace) - len(cab) - len(fim)
    return cab + [f"    [... {omitidos} linhas do stack trace omitidas ...]"] + fim


def encolher_log(texto: str, orcamento: int, manter: re.Pattern | None) -> tuple[list[str], list[str]]:
    notas: list[str] = []
    linhas = texto.splitlines()
    blocos = agrupar_traces(linhas)

    # 1) traces: resume e deduplica
    vistos_trace: dict[str, int] = {}
    contagem_trace: Counter = Counter()
    saida: list[tuple[str, str, bool]] = []  # (texto, molde, importante)
    for tipo, conteudo in blocos:
        if tipo == "trace":
            chave = molde("\n".join(conteudo))  # type: ignore[arg-type]
            contagem_trace[chave] += 1
            if chave in vistos_trace:
                saida.append((f"[stack trace #{vistos_trace[chave]} de novo]", "trace-rep:" + chave, True))
                continue
            vistos_trace[chave] = len(vistos_trace) + 1
            num = vistos_trace[chave]
            resumo = resumir_trace(conteudo)  # type: ignore[arg-type]
            texto_trace = "\n".join([f"[stack trace #{num}]"] + resumo)
            saida.append((texto_trace, "trace:" + chave, True))
        else:
            l = conteudo  # type: ignore[assignment]
            saida.append((l, molde(l), bool(RE_ERRO.search(l) or RE_AVISO.search(l) or (manter and manter.search(l)))))
    repetidos = {k: v for k, v in contagem_trace.items() if v > 1}
    if repetidos:
        for chave, qtd in repetidos.items():
            notas.append(f"stack trace #{vistos_trace[chave]} apareceu {qtd} vezes (mostrado uma vez)")
    if vistos_trace:
        notas.append(f"{len(vistos_trace)} stack trace(s) distinto(s), resumido(s) a começo e fim")

    # 2) linhas iguais seguidas viram uma só com contador
    compactadas: list[tuple[str, str, bool]] = []
    for item in saida:
        if compactadas and compactadas[-1][0].split("  [repetida")[0] == item[0] and not item[1].startswith("trace:"):
            anterior = compactadas[-1]
            m = re.search(r"\[repetida (\d+)x\]$", anterior[0])
            vezes = int(m.group(1)) + 1 if m else 2
            base = anterior[0].split("  [repetida")[0]
            compactadas[-1] = (f"{base}  [repetida {vezes}x]", anterior[1], anterior[2])
        else:
            compactadas.append(item)
    if len(compactadas) < len(saida):
        notas.append(f"{len(saida) - len(compactadas)} linhas repetidas em sequência foram juntadas")

    # 3) moldes muito frequentes: mostra as 2 primeiras ocorrências e um resumo
    freq = Counter(m for _, m, imp in compactadas if m and not m.startswith("trace:"))
    limite_molde = 2
    mostrados: Counter = Counter()
    agrupadas: list[tuple[str, str, bool]] = []
    resumo_moldes: "OrderedDict[str, int]" = OrderedDict()
    for t, m, imp in compactadas:
        if m and not m.startswith("trace:") and freq[m] > 5:
            mostrados[m] += 1
            if mostrados[m] <= limite_molde:
                agrupadas.append((t, m, imp))
            elif mostrados[m] == limite_molde + 1:
                resumo_moldes[m] = freq[m]
                agrupadas.append((f"    [... mais {freq[m] - limite_molde} linhas com o mesmo formato: {m[:160]}]", m, imp))
            continue
        agrupadas.append((t, m, imp))
    if resumo_moldes:
        notas.append(f"{len(resumo_moldes)} formato(s) de linha muito repetido(s) foram agrupados")

    # 4) cabeça, cauda e linhas importantes do meio, até o orçamento
    total = sum(t.count("\n") + 1 for t, _, _ in agrupadas)
    if total <= orcamento:
        return [t for t, _, _ in agrupadas], notas

    cabeca_n = max(10, orcamento // 4)
    cauda_n = max(10, orcamento // 4)
    meio_n = max(0, orcamento - cabeca_n - cauda_n)
    cabeca = agrupadas[:cabeca_n]
    cauda = agrupadas[-cauda_n:] if len(agrupadas) > cabeca_n else []
    meio = agrupadas[cabeca_n: len(agrupadas) - len(cauda)]
    importantes = [x for x in meio if x[2] or x[1].startswith("trace:")]
    # dedupe de importantes pelo molde
    vistos: set[str] = set()
    imp_unicos = []
    for x in importantes:
        if x[1] in vistos:
            continue
        vistos.add(x[1])
        imp_unicos.append(x)
    escolhidos = imp_unicos[:meio_n] if meio_n else []
    omitidos = len(meio) - len(escolhidos)
    resultado = [t for t, _, _ in cabeca]
    resultado.append(
        f"[... {omitidos} linhas do meio omitidas; {len(escolhidos)} linhas de erro/aviso do meio mantidas abaixo"
        + (f", {len(imp_unicos) - len(escolhidos)} outras de erro/aviso cortadas pelo orçamento" if len(imp_unicos) > len(escolhidos) else "")
        + " ...]"
    )
    resultado += [t for t, _, _ in escolhidos]
    if escolhidos:
        resultado.append("[... fim das linhas do meio ...]")
    resultado += [t for t, _, _ in cauda]
    notas.append(f"mostrando começo ({len(cabeca)}), fim ({len(cauda)}) e erros/avisos do meio")
    return resultado, notas


def encolher_texto(texto: str, orcamento: int, manter: re.Pattern | None) -> tuple[list[str], list[str]]:
    notas: list[str] = []
    linhas = texto.splitlines()
    # junta brancos seguidos e linhas idênticas repetidas
    limpas: list[str] = []
    contagem = Counter(l.strip() for l in linhas if len(l.strip()) > 20)
    vistas: set[str] = set()
    dup = 0
    for l in linhas:
        s = l.strip()
        if not s and limpas and not limpas[-1].strip():
            continue
        if len(s) > 20 and contagem[s] > 1:
            if s in vistas:
                dup += 1
                continue
            vistas.add(s)
            l = f"{l}  [aparece {contagem[s]}x no arquivo]"
        limpas.append(l)
    if dup:
        notas.append(f"{dup} linhas duplicadas removidas")
    if len(limpas) <= orcamento:
        return limpas, notas
    cab = max(10, orcamento // 3)
    cau = max(10, orcamento // 4)
    meio = limpas[cab: len(limpas) - cau]
    titulos = [l for l in meio if re.match(r"^\s{0,3}(#{1,6}\s|[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][^a-z]{6,}$)", l) or (manter and manter.search(l)) or RE_ERRO.search(l)]
    vaga = max(0, orcamento - cab - cau)
    titulos = titulos[:vaga]
    resultado = limpas[:cab]
    resultado.append(f"[... {len(meio)} linhas do meio omitidas; abaixo, {len(titulos)} títulos/linhas marcantes do meio ...]")
    resultado += titulos
    resultado.append("[... fim do resumo do meio ...]")
    resultado += limpas[-cau:]
    notas.append("mostrando começo, fim e títulos (#, MAIÚSCULAS) ou linhas marcantes do meio")
    return resultado, notas


# ---------------------------------------------------------------- json


def tipo_json(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, int):
        return "int"
    if isinstance(v, float):
        return "float"
    if isinstance(v, str):
        return "str"
    if isinstance(v, list):
        return "lista"
    return "objeto"


def esquema(v, caminho: str = "$", linhas: list[str] | None = None, prof: int = 0, max_prof: int = 6) -> list[str]:
    if linhas is None:
        linhas = []
    pre = "  " * prof
    if isinstance(v, dict):
        linhas.append(f"{pre}{caminho}: objeto com {len(v)} chave(s)")
        if prof < max_prof:
            for k, filho in list(v.items())[:40]:
                esquema(filho, f"{caminho}.{k}", linhas, prof + 1, max_prof)
            if len(v) > 40:
                linhas.append(f"{pre}  [... mais {len(v) - 40} chaves]")
    elif isinstance(v, list):
        tipos = Counter(tipo_json(x) for x in v)
        desc = ", ".join(f"{t}×{q}" for t, q in tipos.most_common())
        linhas.append(f"{pre}{caminho}: lista com {len(v)} item(ns) ({desc or 'vazia'})")
        objetos = [x for x in v if isinstance(x, dict)]
        if objetos and prof < max_prof:
            chaves: Counter = Counter()
            tipos_chave: dict[str, Counter] = {}
            for o in objetos:
                for k, x in o.items():
                    chaves[k] += 1
                    tipos_chave.setdefault(k, Counter())[tipo_json(x)] += 1
            for k, q in list(chaves.items())[:40]:
                ts = "/".join(t for t, _ in tipos_chave[k].most_common())
                pres = "" if q == len(objetos) else f" (em {q} de {len(objetos)})"
                linhas.append(f"{pre}  {caminho}[].{k}: {ts}{pres}")
            if len(chaves) > 40:
                linhas.append(f"{pre}  [... mais {len(chaves) - 40} chaves nos itens]")
            # desce um nível nos filhos compostos do primeiro objeto
            for k, x in list(objetos[0].items())[:40]:
                if isinstance(x, (dict, list)) and prof + 1 < max_prof:
                    esquema(x, f"{caminho}[0].{k}", linhas, prof + 2, max_prof)
    return linhas


def amostrar(v, itens: int, max_texto: int, prof: int = 0, max_prof: int = 8):
    if isinstance(v, str):
        if len(v) > max_texto:
            return v[:max_texto] + f"...[+{len(v) - max_texto} caracteres]"
        return v
    if isinstance(v, dict):
        if prof >= max_prof:
            return f"[objeto com {len(v)} chaves omitido pela profundidade]"
        return {k: amostrar(x, itens, max_texto, prof + 1, max_prof) for k, x in v.items()}
    if isinstance(v, list):
        if prof >= max_prof:
            return f"[lista com {len(v)} itens omitida pela profundidade]"
        if len(v) <= itens + 2:
            return [amostrar(x, itens, max_texto, prof + 1, max_prof) for x in v]
        primeiros = [amostrar(x, itens, max_texto, prof + 1, max_prof) for x in v[:itens]]
        ultimo = amostrar(v[-1], itens, max_texto, prof + 1, max_prof)
        return primeiros + [f"[... {len(v) - itens - 1} itens omitidos de {len(v)} ...]", ultimo]
    return v


def resumo_numerico(lista: list) -> list[str]:
    """Para listas de objetos, mostra min/máx/média dos campos numéricos."""
    objetos = [x for x in lista if isinstance(x, dict)]
    if len(objetos) < 5:
        return []
    campos: dict[str, list[float]] = {}
    for o in objetos:
        for k, x in o.items():
            if isinstance(x, (int, float)) and not isinstance(x, bool):
                campos.setdefault(k, []).append(float(x))
    linhas = []
    for k, vals in list(campos.items())[:15]:
        if len(vals) >= 2:
            linhas.append(f"  {k}: mín {min(vals):g}, máx {max(vals):g}, média {statistics.fmean(vals):.6g} ({len(vals)} valores)")
    return linhas


def dump_compacto(v, nivel: int = 0, largura: int = 110) -> list[str]:
    """JSON legível: estruturas pequenas numa linha só, grandes quebradas por item."""
    pre = " " * nivel
    em_linha = json.dumps(v, ensure_ascii=False)
    if len(em_linha) + len(pre) <= largura or not isinstance(v, (dict, list)) or not v:
        return [pre + em_linha]
    linhas: list[str] = []
    if isinstance(v, dict):
        linhas.append(pre + "{")
        itens = list(v.items())
        for i, (k, x) in enumerate(itens):
            sub = dump_compacto(x, nivel + 1, largura)
            chave = json.dumps(k, ensure_ascii=False) + ": "
            sub[0] = " " * (nivel + 1) + chave + sub[0].lstrip()
            if i < len(itens) - 1:
                sub[-1] += ","
            linhas += sub
        linhas.append(pre + "}")
    else:
        linhas.append(pre + "[")
        for i, x in enumerate(v):
            sub = dump_compacto(x, nivel + 1, largura)
            if i < len(v) - 1:
                sub[-1] += ","
            linhas += sub
        linhas.append(pre + "]")
    return linhas


def encolher_json(texto: str, itens: int, max_texto: int, jsonl: bool, orcamento: int = 300) -> tuple[list[str], list[str]]:
    notas: list[str] = []
    if jsonl:
        dados = []
        ruins = 0
        for l in texto.splitlines():
            if not l.strip():
                continue
            try:
                dados.append(json.loads(l))
            except ValueError:
                ruins += 1
        if ruins:
            notas.append(f"{ruins} linha(s) JSONL inválida(s) ignorada(s)")
        notas.append(f"JSONL lido como lista de {len(dados)} registros")
    else:
        dados = json.loads(texto)
    saida = ["ESQUEMA:"] + esquema(dados)
    if isinstance(dados, list):
        num = resumo_numerico(dados)
        if num:
            saida += ["", "CAMPOS NUMÉRICOS (todos os itens):"] + num
    elif isinstance(dados, dict):
        for k, x in dados.items():
            if isinstance(x, list):
                num = resumo_numerico(x)
                if num:
                    saida += ["", f"CAMPOS NUMÉRICOS de $.{k}:"] + num
    saida += ["", f"AMOSTRA (listas com até {itens} primeiros itens + o último; textos cortados em {max_texto} caracteres):"]
    amostra = dump_compacto(amostrar(dados, itens, max_texto))
    if len(amostra) > orcamento:
        notas.append(f"amostra cortada em {orcamento} linhas (de {len(amostra)}); use --itens 1 ou --max-texto menor")
        amostra = amostra[:orcamento] + [f"[... mais {len(amostra) - orcamento} linhas da amostra ...]"]
    saida += amostra
    return saida, notas


# ---------------------------------------------------------------- csv


def encolher_csv(texto: str, nome: str, itens: int, max_texto: int) -> tuple[list[str], list[str]]:
    notas: list[str] = []
    amostra = "\n".join(texto.splitlines()[:20])
    try:
        dialeto = csv.Sniffer().sniff(amostra, delimiters=",;\t|")
        delim = dialeto.delimiter
    except csv.Error:
        delim = "\t" if nome.lower().endswith(".tsv") else ","
    leitor = csv.reader(io.StringIO(texto), delimiter=delim)
    linhas = list(leitor)
    if not linhas:
        return ["(arquivo vazio)"], notas
    cab = linhas[0]
    corpo = linhas[1:]
    ncol = len(cab)
    saida = [f"Separador: {delim!r} | colunas: {ncol} | linhas de dados: {len(corpo)}", "", "COLUNAS:"]
    irregulares = sum(1 for r in corpo if len(r) != ncol)
    if irregulares:
        notas.append(f"{irregulares} linha(s) com número de colunas diferente do cabeçalho")
    for i, nome_col in enumerate(cab[:60]):
        vals = [r[i].strip() for r in corpo if i < len(r)]
        cheios = [v for v in vals if v != ""]
        numeros = []
        for v in cheios:
            try:
                numeros.append(float(v.replace(",", ".")) if v.count(",") == 1 and "." not in v else float(v))
            except ValueError:
                pass
        unicos = Counter(cheios)
        desc = f"  {nome_col!s}: {len(cheios)} preenchidos, {len(unicos)} distintos"
        if cheios and len(numeros) >= 0.9 * len(cheios):
            desc += f", numérica (mín {min(numeros):g}, máx {max(numeros):g}, média {statistics.fmean(numeros):.6g})"
        else:
            top = ", ".join(f"{(v[:40] + '…') if len(v) > 40 else v} ({q})" for v, q in unicos.most_common(3))
            if top:
                desc += f", mais comuns: {top}"
        saida.append(desc)
    if ncol > 60:
        saida.append(f"  [... mais {ncol - 60} colunas]")

    def fmt(r: list[str]) -> str:
        cel = [(c[:max_texto] + "…") if len(c) > max_texto else c for c in r]
        return delim.join(cel)

    n_ini = max(itens, 5)
    saida += ["", "AMOSTRA:", fmt(cab)]
    if len(corpo) <= n_ini + 3:
        saida += [fmt(r) for r in corpo]
    else:
        saida += [fmt(r) for r in corpo[:n_ini]]
        meio = corpo[n_ini:-2]
        passo = max(1, len(meio) // 3)
        extras = meio[::passo][:3]
        saida.append(f"[... {len(corpo) - n_ini - 2 - len(extras)} linhas omitidas; {len(extras)} do meio, espaçadas, abaixo ...]")
        saida += [fmt(r) for r in extras]
        saida.append("[...]")
        saida += [fmt(r) for r in corpo[-2:]]
    return saida, notas


# ---------------------------------------------------------------- principal


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Encolhe arquivos grandes antes de ler (logs, JSON, CSV, texto).")
    ap.add_argument("arquivo", help="caminho do arquivo, ou - para ler da entrada padrão")
    ap.add_argument("--tipo", choices=["auto", "log", "json", "jsonl", "csv", "texto"], default="auto")
    ap.add_argument("--orcamento", type=int, default=300, help="máximo aproximado de linhas na saída (log/texto). Padrão 300")
    ap.add_argument("--manter", help="regex: linhas que casam sempre ficam (ex.: 'pedido 123|usuario=ana')")
    ap.add_argument("--itens", type=int, default=3, help="itens mostrados por lista JSON / linhas iniciais do CSV")
    ap.add_argument("--max-texto", type=int, default=300, help="corta textos maiores que isto (JSON/CSV)")
    ap.add_argument("--saida", help="grava o resultado neste arquivo em vez de imprimir")
    a = ap.parse_args(argv)

    texto, nome = ler_entrada(a.arquivo)
    tipo = a.tipo if a.tipo != "auto" else detectar_tipo(nome, texto)
    manter = re.compile(a.manter) if a.manter else None

    try:
        if tipo in ("json", "jsonl"):
            corpo, notas = encolher_json(texto, a.itens, a.max_texto, tipo == "jsonl", a.orcamento)
        elif tipo == "csv":
            corpo, notas = encolher_csv(texto, nome, a.itens, a.max_texto)
        elif tipo == "log":
            corpo, notas = encolher_log(texto, a.orcamento, manter)
        else:
            corpo, notas = encolher_texto(texto, a.orcamento, manter)
    except (ValueError, RecursionError) as e:
        corpo, notas = encolher_texto(texto, a.orcamento, manter)
        notas.insert(0, f"não deu para ler como {tipo} ({e.__class__.__name__}: {str(e)[:120]}); tratado como texto")
        tipo = "texto"

    resultado = "\n".join(corpo)
    n_linhas = texto.count("\n") + (0 if texto.endswith("\n") or not texto else 1)
    cab = [
        f"=== encolher-contexto: {nome} ===",
        f"tipo: {tipo} | original: {fmt_n(len(texto.encode('utf-8')))} bytes, {fmt_n(n_linhas)} linhas,"
        f" ~{fmt_n(estimar_tokens(texto))} tokens | resumo: {fmt_n(resultado.count(chr(10)) + 1)} linhas,"
        f" ~{fmt_n(estimar_tokens(resultado))} tokens",
    ]
    if notas:
        cab.append("feito: " + "; ".join(notas))
    cab.append("(para ver um trecho exato, leia o arquivo original com offset/limit ou use grep)")
    final = "\n".join(cab) + "\n\n" + resultado + "\n"
    if a.saida:
        with open(a.saida, "w", encoding="utf-8") as f:
            f.write(final)
        print(f"resumo gravado em {a.saida} (~{estimar_tokens(final)} tokens)")
    else:
        sys.stdout.write(final)
    return 0


if __name__ == "__main__":
    sys.exit(main())
