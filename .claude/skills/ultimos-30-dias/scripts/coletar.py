#!/usr/bin/env python3
"""coletar.py: junta o que se falou de um tema nos últimos N dias, só com fontes grátis.

Fontes (nenhuma pede chave):
  reddit    busca pública em JSON (www.reddit.com/search.json), mais os melhores comentários
  hn        Hacker News pela API pública da Algolia (hn.algolia.com)
  youtube   yt-dlp na busca do YouTube filtrada por data de envio (hoje/semana/mês/ano),
            com data, views e curtidas dos primeiros vídeos
  noticias  Google Notícias por RSS (news.google.com/rss), com idioma e país

Saída: um JSON único (padrão) ou um resumo em Markdown (--formato md).
Só usa a biblioteca padrão do Python 3; o YouTube precisa do comando yt-dlp.

Exemplos:
  python3 coletar.py "Casas Bahia"
  python3 coletar.py "Pão de Açúcar" --dias 30 --idioma pt-BR --subreddits brasil,investimentos
  python3 coletar.py "claude code" --idioma en --fontes reddit,hn,youtube --formato md
"""

from __future__ import annotations

import argparse
import email.utils
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

UA = "ultimos-30-dias/1.0 (pesquisa de tendencias; uso pessoal)"
TIMEOUT = 20
TODAS = ("reddit", "hn", "youtube", "noticias")

IDIOMAS = {
    # idioma -> (hl, gl, ceid) do Google Notícias
    "pt-BR": ("pt-BR", "BR", "BR:pt-419"),
    "pt": ("pt-BR", "BR", "BR:pt-419"),
    "pt-PT": ("pt-PT", "PT", "PT:pt-150"),
    "en": ("en-US", "US", "US:en"),
    "es": ("es-419", "MX", "MX:es-419"),
}


# ---------------------------------------------------------------- rede


class ErroFonte(Exception):
    pass


def baixar(url: str, tentativas: int = 2) -> bytes:
    ultimo = None
    for i in range(tentativas):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json, application/xml, */*"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            ultimo = e
            if e.code == 429 and i + 1 < tentativas:
                time.sleep(3)
                continue
            raise ErroFonte(f"HTTP {e.code} em {urllib.parse.urlsplit(url).netloc}") from None
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            ultimo = e
            motivo = getattr(e, "reason", e)
            host = urllib.parse.urlsplit(url).netloc
            texto = str(motivo)
            if "403" in texto or "Tunnel" in texto or "Forbidden" in texto:
                raise ErroFonte(f"host bloqueado pela rede/proxy: {host} ({texto[:120]})") from None
            if i + 1 < tentativas:
                time.sleep(1.5)
                continue
            raise ErroFonte(f"sem conexão com {host}: {texto[:160]}") from None
    raise ErroFonte(str(ultimo))


def baixar_json(url: str):
    return json.loads(baixar(url).decode("utf-8", errors="replace"))


# ---------------------------------------------------------------- utilidades


def iso(ts: float | None) -> str | None:
    if ts is None:
        return None
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def trecho(texto: str | None, n: int = 300) -> str:
    if not texto:
        return ""
    t = re.sub(r"<[^>]+>", " ", html.unescape(texto))
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= n else t[: n - 1] + "…"


def item(fonte: str, **campos) -> dict:
    base = {
        "fonte": fonte,
        "titulo": "",
        "url": "",
        "discussao": None,
        "autor": None,
        "comunidade": None,
        "data": None,
        "pontos": None,
        "comentarios": None,
        "visualizacoes": None,
        "trecho": "",
    }
    base.update(campos)
    return base


def ler_arquivo(pasta: str, nome: str) -> bytes:
    caminho = os.path.join(pasta, nome)
    if not os.path.exists(caminho):
        raise ErroFonte(f"arquivo de teste ausente: {caminho}")
    with open(caminho, "rb") as f:
        return f.read()


# ---------------------------------------------------------------- reddit


def reddit(tema: str, desde: float, limite: int, subreddits: list[str], n_coment: int, pasta_teste: str | None) -> list[dict]:
    if pasta_teste:
        respostas = [json.loads(ler_arquivo(pasta_teste, "reddit.json"))]
    else:
        q = urllib.parse.quote(tema)
        dias = (time.time() - desde) / 86400
        t = "day" if dias <= 1.01 else "week" if dias <= 7.01 else "month" if dias <= 31.01 else "year" if dias <= 366 else "all"
        urls = [f"https://www.reddit.com/search.json?q={q}&t={t}&sort=relevance&limit={min(limite, 100)}&raw_json=1"]
        for sub in subreddits:
            sub = sub.strip().removeprefix("r/")
            if sub:
                urls.append(
                    f"https://www.reddit.com/r/{urllib.parse.quote(sub)}/search.json?q={q}&restrict_sr=1&t={t}&sort=relevance&limit={min(limite, 100)}&raw_json=1"
                )
        respostas = []
        for i, u in enumerate(urls):
            if i:
                time.sleep(1.1)  # o Reddit limita pedidos anônimos a ~1 por segundo
            respostas.append(baixar_json(u))
    vistos: set[str] = set()
    itens: list[dict] = []
    for resp in respostas:
        for filho in (resp.get("data") or {}).get("children", []):
            d = filho.get("data") or {}
            pid = d.get("id") or d.get("name")
            if not pid or pid in vistos:
                continue
            vistos.add(pid)
            criado = d.get("created_utc")
            if criado and criado < desde:
                continue
            link = "https://www.reddit.com" + d.get("permalink", "")
            itens.append(
                item(
                    "reddit",
                    id=pid,
                    titulo=d.get("title", ""),
                    url=d.get("url_overridden_by_dest") or link,
                    discussao=link,
                    autor=d.get("author"),
                    comunidade=d.get("subreddit_name_prefixed") or (f"r/{d['subreddit']}" if d.get("subreddit") else None),
                    data=iso(criado),
                    pontos=d.get("score"),
                    comentarios=d.get("num_comments"),
                    trecho=trecho(d.get("selftext")),
                )
            )
    itens.sort(key=lambda x: (x["pontos"] or 0) + 2 * (x["comentarios"] or 0), reverse=True)
    itens = itens[:limite]
    # melhores comentários dos posts mais engajados
    for k, it in enumerate(itens[:n_coment]):
        try:
            if pasta_teste:
                nome = f"reddit_comentarios_{it['id']}.json"
                if not os.path.exists(os.path.join(pasta_teste, nome)):
                    continue
                dados = json.loads(ler_arquivo(pasta_teste, nome))
            else:
                time.sleep(1.1)
                dados = baixar_json(it["discussao"].rstrip("/") + ".json?limit=8&sort=top&depth=1&raw_json=1")
            lista = dados[1]["data"]["children"] if isinstance(dados, list) and len(dados) > 1 else []
            coment = []
            for c in lista:
                if c.get("kind") != "t1":
                    continue
                cd = c.get("data") or {}
                if cd.get("stickied") or cd.get("author") == "AutoModerator":
                    continue
                coment.append(
                    {
                        "autor": cd.get("author"),
                        "pontos": cd.get("score"),
                        "texto": trecho(cd.get("body"), 400),
                        "url": "https://www.reddit.com" + cd.get("permalink", ""),
                    }
                )
            it["melhores_comentarios"] = coment[:5]
        except (ErroFonte, KeyError, ValueError, TypeError) as e:
            it["melhores_comentarios_erro"] = str(e)[:200]
    return itens


# ---------------------------------------------------------------- hacker news


def hn(tema: str, desde: float, limite: int, n_coment: int, pasta_teste: str | None) -> list[dict]:
    if pasta_teste:
        dados = json.loads(ler_arquivo(pasta_teste, "hn.json"))
    else:
        q = urllib.parse.quote(tema)
        dados = baixar_json(
            f"https://hn.algolia.com/api/v1/search?query={q}&tags=story&numericFilters=created_at_i%3E{int(desde)}&hitsPerPage={min(limite, 100)}"
        )
    itens = []
    for h in dados.get("hits", []):
        ts = h.get("created_at_i")
        if ts and ts < desde:
            continue
        oid = h.get("objectID")
        disc = f"https://news.ycombinator.com/item?id={oid}"
        itens.append(
            item(
                "hn",
                id=oid,
                titulo=h.get("title") or h.get("story_title") or "",
                url=h.get("url") or disc,
                discussao=disc,
                autor=h.get("author"),
                comunidade="Hacker News",
                data=iso(ts) if ts else h.get("created_at"),
                pontos=h.get("points"),
                comentarios=h.get("num_comments"),
                trecho=trecho(h.get("story_text")),
            )
        )
    itens.sort(key=lambda x: (x["pontos"] or 0) + (x["comentarios"] or 0), reverse=True)
    itens = itens[:limite]
    for it in itens[:n_coment]:
        if not it["comentarios"]:
            continue
        try:
            if pasta_teste:
                nome = f"hn_item_{it['id']}.json"
                if not os.path.exists(os.path.join(pasta_teste, nome)):
                    continue
                d = json.loads(ler_arquivo(pasta_teste, nome))
            else:
                d = baixar_json(f"https://hn.algolia.com/api/v1/items/{it['id']}")
            coment = []
            for c in d.get("children", [])[:8]:
                if c.get("text"):
                    coment.append(
                        {
                            "autor": c.get("author"),
                            "texto": trecho(c.get("text"), 400),
                            "url": f"https://news.ycombinator.com/item?id={c.get('id')}",
                        }
                    )
            it["melhores_comentarios"] = coment[:5]
        except (ErroFonte, ValueError, TypeError) as e:
            it["melhores_comentarios_erro"] = str(e)[:200]
    return itens


# ---------------------------------------------------------------- youtube


def _yt_data(d: dict) -> float | None:
    if d.get("timestamp"):
        return float(d["timestamp"])
    if d.get("release_timestamp"):
        return float(d["release_timestamp"])
    ud = d.get("upload_date")
    if ud and re.fullmatch(r"\d{8}", str(ud)):
        return datetime.strptime(str(ud), "%Y%m%d").replace(tzinfo=timezone.utc).timestamp()
    return None


def _yt_item(d: dict) -> dict:
    vid = d.get("id")
    url = d.get("webpage_url") or (f"https://www.youtube.com/watch?v={vid}" if vid else d.get("url", ""))
    ts = _yt_data(d)
    return item(
        "youtube",
        id=vid,
        titulo=d.get("title", ""),
        url=url,
        discussao=url,
        autor=d.get("channel") or d.get("uploader"),
        comunidade=d.get("channel") or d.get("uploader"),
        data=iso(ts),
        pontos=d.get("like_count"),
        comentarios=d.get("comment_count"),
        visualizacoes=d.get("view_count"),
        duracao_s=d.get("duration"),
        trecho=trecho(d.get("description"), 300),
    )


def _rodar_ytdlp(args: list[str], tempo: int) -> list[dict]:
    exe = shutil.which("yt-dlp")
    if not exe:
        raise ErroFonte("yt-dlp não está instalado (bash .claude/squad/instalar.sh yt-dlp)")
    try:
        proc = subprocess.run([exe, "--no-warnings", "--ignore-errors", *args], capture_output=True, text=True, timeout=tempo)
    except subprocess.TimeoutExpired:
        raise ErroFonte(f"yt-dlp passou de {tempo}s") from None
    saida = []
    for linha in proc.stdout.splitlines():
        linha = linha.strip()
        if linha.startswith("{"):
            try:
                saida.append(json.loads(linha))
            except ValueError:
                pass
    if not saida and proc.returncode != 0:
        err = proc.stderr.strip().splitlines()
        msg = err[-1] if err else f"código {proc.returncode}"
        if "403" in proc.stderr and ("proxy" in proc.stderr.lower() or "tunnel" in proc.stderr.lower()):
            msg = "host bloqueado pela rede/proxy: www.youtube.com"
        raise ErroFonte(f"yt-dlp falhou: {msg[:240]}")
    return saida


def youtube(tema: str, desde: float, limite: int, detalhar: int, pasta_teste: str | None) -> list[dict]:
    if pasta_teste:
        brutos = [json.loads(l) for l in ler_arquivo(pasta_teste, "youtube.jsonl").decode().splitlines() if l.strip()]
    else:
        # O yt-dlp atual não tem mais "ytsearchdate" (o YouTube tirou a ordenação por data).
        # Usamos a URL de busca com o filtro "data de envio" + "só vídeos" (parâmetro sp).
        dias = (time.time() - desde) / 86400
        sp = "EgQIAhAB" if dias <= 1.01 else "EgQIAxAB" if dias <= 7.01 else "EgQIBBAB" if dias <= 31.01 else "EgQIBRAB"
        url = f"https://www.youtube.com/results?search_query={urllib.parse.quote_plus(tema)}&sp={sp}"
        brutos = _rodar_ytdlp(["--flat-playlist", "--dump-json", "--playlist-end", str(limite), url], 120)
    itens = [_yt_item(d) for d in brutos]
    # a busca "plana" quase nunca traz data e curtidas: detalha os primeiros
    if detalhar and itens:
        alvos = [it["url"] for it in itens[:detalhar] if it["url"]]
        try:
            if pasta_teste:
                nome = os.path.join(pasta_teste, "youtube_detalhes.jsonl")
                det = [json.loads(l) for l in open(nome, encoding="utf-8") if l.strip()] if os.path.exists(nome) else []
            else:
                det = _rodar_ytdlp(["--skip-download", "--dump-json", "--no-playlist", *alvos], 60 + 15 * len(alvos))
            por_id = {d.get("id"): _yt_item(d) for d in det}
            itens = [por_id.get(it["id"], it) for it in itens]
        except ErroFonte as e:
            for it in itens[:detalhar]:
                it["detalhes_erro"] = str(e)[:200]
    fora = [it for it in itens if it["data"] and datetime.strptime(it["data"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() < desde]
    itens = [it for it in itens if it not in fora]
    return itens[:limite]


# ---------------------------------------------------------------- notícias


def noticias(tema: str, dias: int, desde: float, limite: int, idioma: str, pasta_teste: str | None) -> list[dict]:
    hl, gl, ceid = IDIOMAS.get(idioma, IDIOMAS["pt-BR"])
    if pasta_teste:
        bruto = ler_arquivo(pasta_teste, "noticias.xml")
    else:
        q = urllib.parse.quote(f"{tema} when:{dias}d")
        bruto = baixar(f"https://news.google.com/rss/search?q={q}&hl={hl}&gl={gl}&ceid={urllib.parse.quote(ceid)}")
    try:
        raiz = ET.fromstring(bruto)
    except ET.ParseError as e:
        raise ErroFonte(f"RSS inválido: {e}") from None
    itens = []
    for it in raiz.iter("item"):
        titulo = (it.findtext("title") or "").strip()
        link = (it.findtext("link") or "").strip()
        pub = it.findtext("pubDate")
        ts = None
        if pub:
            try:
                ts = email.utils.parsedate_to_datetime(pub).timestamp()
            except (TypeError, ValueError):
                ts = None
        if ts and ts < desde:
            continue
        fonte_el = it.find("source")
        veiculo = fonte_el.text.strip() if fonte_el is not None and fonte_el.text else None
        itens.append(
            item(
                "noticias",
                titulo=titulo,
                url=link,
                discussao=None,
                autor=veiculo,
                comunidade=veiculo,
                data=iso(ts),
                trecho=trecho(it.findtext("description"), 240),
            )
        )
    itens.sort(key=lambda x: x["data"] or "", reverse=True)
    return itens[:limite]


# ---------------------------------------------------------------- saída


def em_markdown(res: dict) -> str:
    L = [
        f"# Coleta: {res['tema']} (últimos {res['janela']['dias']} dias, desde {res['janela']['desde'][:10]})",
        "",
        f"Gerado em {res['gerado_em']}. Total: {res['resumo']['total']} itens. "
        + ", ".join(f"{f}: {n}" for f, n in res["resumo"]["por_fonte"].items()),
        "",
    ]
    for nome, f in res["fontes"].items():
        L.append(f"## {nome}" + ("" if f["ok"] else f" (FALHOU: {f['erro']})"))
        if f["ok"] and not f["itens"]:
            L.append("(nenhum resultado na janela)")
        for it in f["itens"]:
            met = []
            if it.get("pontos") is not None:
                met.append(f"{it['pontos']} " + ("curtidas" if it["fonte"] == "youtube" else "pts"))
            if it.get("comentarios") is not None:
                met.append(f"{it['comentarios']} coment.")
            if it.get("visualizacoes") is not None:
                met.append(f"{it['visualizacoes']} views")
            data = (it.get("data") or "sem data")[:10]
            onde = it.get("comunidade") or ""
            L.append(f"- [{it['titulo'] or '(sem título)'}]({it['url']}) | {data} | {onde} | {', '.join(met) or '-'}")
            if it.get("discussao") and it["discussao"] != it["url"]:
                L.append(f"  discussão: {it['discussao']}")
            if it.get("trecho"):
                L.append(f"  > {it['trecho'][:220]}")
            for c in it.get("melhores_comentarios", [])[:3]:
                pts = f" ({c['pontos']} pts)" if c.get("pontos") is not None else ""
                L.append(f"  - comentário de {c.get('autor')}{pts}: {c['texto'][:220]}")
        L.append("")
    if res["falhas"]:
        L.append("## Fontes que falharam")
        for f in res["falhas"]:
            L.append(f"- {f}")
    return "\n".join(L) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Coleta grátis do que se falou de um tema nos últimos N dias.")
    ap.add_argument("tema", help='tema da pesquisa, ex.: "Casas Bahia"')
    ap.add_argument("--dias", type=int, default=30, help="janela em dias (padrão 30; Reddit busca no último mês)")
    ap.add_argument("--limite", type=int, default=15, help="máximo de itens por fonte (padrão 15)")
    ap.add_argument("--fontes", default=",".join(TODAS), help=f"lista separada por vírgula: {','.join(TODAS)}")
    ap.add_argument("--idioma", default="pt-BR", help="pt-BR (padrão), pt-PT, en, es: idioma/país das notícias")
    ap.add_argument("--subreddits", default="", help="busca extra dentro destes subreddits, ex.: brasil,investimentos")
    ap.add_argument("--comentarios", type=int, default=3, help="buscar melhores comentários dos N posts mais engajados (Reddit/HN)")
    ap.add_argument("--yt-detalhar", type=int, default=6, help="pegar data/curtidas dos N primeiros vídeos (0 desliga)")
    ap.add_argument("--formato", choices=["json", "md"], default="json")
    ap.add_argument("--saida", help="grava neste arquivo em vez de imprimir")
    ap.add_argument("--de-arquivos", metavar="PASTA", help="modo de teste: lê respostas salvas desta pasta em vez da rede")
    a = ap.parse_args(argv)

    agora = datetime.now(timezone.utc)
    desde_dt = agora - timedelta(days=a.dias)
    desde = desde_dt.timestamp()
    pedidas = [f.strip() for f in a.fontes.split(",") if f.strip()]
    subs = [s for s in a.subreddits.split(",") if s.strip()]

    res: dict = {
        "tema": a.tema,
        "gerado_em": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "janela": {"dias": a.dias, "desde": desde_dt.strftime("%Y-%m-%dT%H:%M:%SZ")},
        "parametros": {"fontes": pedidas, "idioma": a.idioma, "subreddits": subs, "limite": a.limite},
        "fontes": {},
        "falhas": [],
    }
    for fonte in pedidas:
        inicio = time.monotonic()
        try:
            if fonte == "reddit":
                itens = reddit(a.tema, desde, a.limite, subs, a.comentarios, a.de_arquivos)
            elif fonte == "hn":
                itens = hn(a.tema, desde, a.limite, a.comentarios, a.de_arquivos)
            elif fonte == "youtube":
                itens = youtube(a.tema, desde, a.limite, a.yt_detalhar, a.de_arquivos)
            elif fonte == "noticias":
                itens = noticias(a.tema, a.dias, desde, a.limite, a.idioma, a.de_arquivos)
            else:
                raise ErroFonte(f"fonte desconhecida (use {', '.join(TODAS)})")
            res["fontes"][fonte] = {"ok": True, "erro": None, "itens": itens, "segundos": round(time.monotonic() - inicio, 1)}
        except ErroFonte as e:
            res["fontes"][fonte] = {"ok": False, "erro": str(e), "itens": [], "segundos": round(time.monotonic() - inicio, 1)}
            res["falhas"].append(f"{fonte}: {e}")
        except Exception as e:  # uma fonte quebrada não derruba as outras
            res["fontes"][fonte] = {"ok": False, "erro": f"{e.__class__.__name__}: {e}"[:300], "itens": [], "segundos": round(time.monotonic() - inicio, 1)}
            res["falhas"].append(f"{fonte}: erro inesperado {e.__class__.__name__}: {str(e)[:200]}")
    por_fonte = {f: len(v["itens"]) for f, v in res["fontes"].items()}
    res["resumo"] = {"total": sum(por_fonte.values()), "por_fonte": por_fonte}

    texto = em_markdown(res) if a.formato == "md" else json.dumps(res, ensure_ascii=False, indent=1)
    if a.saida:
        with open(a.saida, "w", encoding="utf-8") as f:
            f.write(texto)
        print(f"gravado em {a.saida}: {res['resumo']['total']} itens; " + (f"falhas: {'; '.join(res['falhas'])}" if res["falhas"] else "todas as fontes ok"))
    else:
        sys.stdout.write(texto if texto.endswith("\n") else texto + "\n")
    return 0 if len(res["falhas"]) < len(pedidas) else 2


if __name__ == "__main__":
    sys.exit(main())
