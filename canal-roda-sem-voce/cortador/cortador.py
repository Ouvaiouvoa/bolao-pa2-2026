#!/usr/bin/env python3
"""Cortador do canal Roda Sem Você.

Transforma um vídeo longo do YouTube (16:9, narrado) em cortes verticais 1080x1920 para
Reels e Shorts, no visual do canal: azul cobalto e branco, Nunito Black e Caveat.

Precisa de: Python 3.10+, Pillow e ffmpeg. Opcional: faster-whisper (para --legendas auto).

Comandos:
  sugerir  lê o SRT (ou o JSON de tempo por palavra) e propõe cortes de 30 a 60 s
  cortar   gera os cortes de um cortes.json: MP4, capa PNG e textos para postar
  teste    cria um vídeo de teste, sugere cortes e produz 1 corte (confere a instalação)

Rode `python3 cortador.py <comando> --help`.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
except ImportError:  # pragma: no cover
    sys.exit("Falta o Pillow. Instale com: python3 -m pip install Pillow")

AQUI = Path(__file__).resolve().parent
FONTES = AQUI / "fontes"

W, H = 1080, 1920
FPS = 30
FIM_CARTELA = 2.5      # segundos da cartela final
TRANSICAO = 0.3        # fusão entre o corte e a cartela
MAX_TOTAL = 90.0       # Reels e Shorts: até 90 s no total
GANCHO_GRANDE = 3.0    # gancho grande no topo nos primeiros segundos

# Paleta do DNA v3
COBALTO = (42, 69, 214)
COBALTO_CLARO = (54, 83, 228)
COBALTO_PROFUNDO = (27, 46, 160)
CEU = (221, 228, 255)
TINTA = (15, 22, 64)
BRANCO = (255, 255, 255)

ARROBA = "@rodasemvoce"
HASHTAGS_FIXAS = ["#RodaSemVocê", "#HistóriasDeNegócios"]

# Geometria da área do vídeo no layout padrão (vídeo 16:9 no meio)
VID_X, VID_Y, VID_W = 40, 600, 1000
RAIO_VIDEO = 30
LEG_Y = 1225           # topo da faixa de legendas
LEG_H = 320


# ----------------------------------------------------------------------------------------
# utilidades


def log(msg: str) -> None:
    print(f"[cortador] {msg}", file=sys.stderr, flush=True)


def falhar(msg: str) -> None:
    sys.exit(f"[cortador] erro: {msg}")


def rodar(cmd: list, cwd: Path | None = None) -> str:
    cmd = [str(c) for c in cmd]
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if p.returncode != 0:
        falhar(f"comando falhou: {' '.join(cmd[:6])} ...\n{p.stderr[-2500:]}")
    return p.stdout


def ffmpeg(*args, cwd: Path | None = None) -> None:
    if not shutil.which("ffmpeg"):
        falhar("ffmpeg não encontrado. Instale (ex.: sudo apt install ffmpeg ou brew install ffmpeg).")
    rodar(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], cwd=cwd)


def sonda(path: Path) -> dict:
    out = rodar(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path])
    return json.loads(out)


def duracao(path: Path) -> float:
    return float(sonda(path)["format"]["duration"])


def tem_audio(path: Path) -> bool:
    return any(s.get("codec_type") == "audio" for s in sonda(path)["streams"])


def dimensoes(path: Path) -> tuple[int, int]:
    for s in sonda(path)["streams"]:
        if s.get("codec_type") == "video":
            w, h = int(s["width"]), int(s["height"])
            rot = str(s.get("tags", {}).get("rotate", "0"))
            for sd in s.get("side_data_list", []) or []:
                if "rotation" in sd:
                    rot = str(sd["rotation"])
            if rot.strip("-") in ("90", "270"):
                w, h = h, w
            return w, h
    falhar(f"sem trilha de vídeo em {path}")
    return 0, 0


def slug(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:40] or "corte"


def tempo(v) -> float:
    """Aceita 252.5, "252.5", "04:12.5" ou "00:04:12,5"."""
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().replace(",", ".")
    partes = s.split(":")
    seg = 0.0
    for p in partes:
        seg = seg * 60 + float(p)
    return seg


def fmt_tempo(s: float) -> str:
    m, r = divmod(max(0.0, s), 60)
    return f"{int(m):02d}:{r:04.1f}"


# ----------------------------------------------------------------------------------------
# legendas com tempo: SRT, JSON de palavras (inclui o formato do ElevenLabs) ou Whisper


def _seg_srt(x: str) -> float:
    h, m, s = x.strip().replace(",", ".").split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def ler_srt_cues(path: Path) -> list[dict]:
    txt = path.read_text(encoding="utf-8-sig")
    cues = []
    for bloco in re.split(r"\n\s*\n", txt.strip()):
        linhas = [l for l in bloco.strip().splitlines() if l.strip()]
        tl = next((l for l in linhas if "-->" in l), None)
        if not tl:
            continue
        a, b = tl.split("-->")
        corpo = " ".join(linhas[linhas.index(tl) + 1:])
        corpo = re.sub(r"<[^>]+>", "", corpo).strip()
        if corpo:
            cues.append({"ini": _seg_srt(a), "fim": _seg_srt(b.split()[0]), "texto": corpo})
    return cues


def _peso(w: str) -> float:
    return max(1.0, len(re.sub(r"\W", "", w))) + (2.0 if re.search(r"[,;:.!?]$", w) else 0.0)


def distribuir(tokens: list[str], ini: float, fim: float) -> list[dict]:
    if not tokens:
        return []
    pesos = [_peso(t) for t in tokens]
    total = sum(pesos)
    out, t = [], ini
    for tok, p in zip(tokens, pesos):
        d = (fim - ini) * p / total
        out.append({"texto": tok, "ini": round(t, 3), "fim": round(t + d, 3)})
        t += d
    return out


def palavras_de_srt(path: Path) -> list[dict]:
    out = []
    for c in ler_srt_cues(path):
        out += distribuir(c["texto"].split(), c["ini"], c["fim"])
    return out


def palavras_de_json(path: Path) -> list[dict]:
    dados = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(dados, dict):
        al = dados.get("alignment") or dados.get("normalized_alignment") or dados
        if "characters" in al:
            return _palavras_elevenlabs(al)
        dados = dados.get("palavras") or dados.get("words") or dados.get("segments") or []
    out = []
    for p in dados:
        txt = p.get("texto") or p.get("word") or p.get("text") or ""
        ini = p.get("ini", p.get("start"))
        fim = p.get("fim", p.get("end"))
        if txt.strip() and ini is not None and fim is not None:
            out.append({"texto": txt.strip(), "ini": float(ini), "fim": float(fim)})
    return out


def _palavras_elevenlabs(al: dict) -> list[dict]:
    chars = al["characters"]
    ini = al["character_start_times_seconds"]
    fim = al["character_end_times_seconds"]
    out, atual, t0, t1 = [], "", None, None
    for c, a, b in zip(chars, ini, fim):
        if c.isspace():
            if atual:
                out.append({"texto": atual, "ini": t0, "fim": t1})
            atual, t0 = "", None
            continue
        if t0 is None:
            t0 = a
        atual += c
        t1 = b
    if atual:
        out.append({"texto": atual, "ini": t0, "fim": t1})
    return out


def palavras_whisper(video: Path, ini: float, fim: float, modelo: str) -> list[dict]:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        falhar("--legendas auto precisa do faster-whisper (python3 -m pip install faster-whisper) e de acesso "
               "ao huggingface.co para baixar o modelo. Sem isso, passe um .srt ou o JSON de tempo por palavra.")
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "a.wav"
        ffmpeg("-ss", f"{ini}", "-t", f"{fim - ini}", "-i", video, "-ac", 1, "-ar", 16000, wav)
        log(f"transcrevendo com faster-whisper ({modelo})...")
        m = WhisperModel(modelo, device="cpu", compute_type="int8")
        segs, _ = m.transcribe(str(wav), language="pt", word_timestamps=True, vad_filter=True)
        out = []
        for s in segs:
            for wd in s.words or []:
                t = wd.word.strip()
                if t:
                    out.append({"texto": t, "ini": ini + wd.start, "fim": ini + wd.end})
        return out


def carregar_palavras(fonte: str | None, video: Path | None = None, ini=0.0, fim=0.0, modelo="small") -> list[dict]:
    if not fonte or fonte == "nenhuma":
        return []
    if fonte == "auto":
        if video is None:
            falhar("--legendas auto precisa do vídeo")
        return palavras_whisper(video, ini, fim, modelo)
    p = Path(fonte)
    if not p.exists():
        falhar(f"arquivo de legendas não encontrado: {p}")
    if p.suffix.lower() == ".srt":
        return palavras_de_srt(p)
    if p.suffix.lower() == ".json":
        return palavras_de_json(p)
    falhar("legendas: use .srt, .json (tempo por palavra) ou 'auto'")
    return []


def frases_de_palavras(palavras: list[dict]) -> list[dict]:
    frases, atual = [], []
    for p in palavras:
        atual.append(p)
        if re.search(r"[.!?…][\"”')]*$", p["texto"]):
            frases.append(atual)
            atual = []
    if atual:
        frases.append(atual)
    return [{"ini": f[0]["ini"], "fim": f[-1]["fim"], "texto": " ".join(x["texto"] for x in f)} for f in frases]


# ----------------------------------------------------------------------------------------
# sugerir cortes

NUM_PALAVRAS = r"\b(mil|milh[ãa]o|milh[õo]es|bilh[ãa]o|bilh[õo]es|trilh[ãa]o|cem|cento|metade|dobro|triplo|primeir[oa]|[úu]ltim[oa]|d[ée]cada)\b"
VIRADA = r"\b(mas|s[óo] que|por[ée]m|at[ée] que|de repente|virou|quebrou|faliu|fal[êe]ncia|perdeu|errou|erro|recusou|ningu[ée]m|nunca|segredo|maior|pior|crise|d[íi]vida|demiss|fechou|sumiu|voltou|apostou)\b"
LICAO = r"\b(li[çc][ãa]o|aprend|por isso|no fim|moral|ensina|o que (isso|fica)|pensa comigo)\b"
CONECTOR_INICIO = r"^(e|mas|ent[ãa]o|porque|isso|esse|essa|ela|ele|eles|elas|a[ií]|tamb[ée]m|da[ií])\b"


def pontuar_frase(t: str) -> tuple[float, list[str]]:
    s, motivos = 0.0, []
    tl = t.lower()
    if re.search(r"\d", t) or re.search(NUM_PALAVRAS, tl):
        s += 2.0
        motivos.append("número")
    if "?" in t:
        s += 2.0
        motivos.append("pergunta")
    v = len(re.findall(VIRADA, tl))
    if v:
        s += min(3.0, 1.5 * v)
        motivos.append("virada")
    if len(t.split()) <= 12:
        s += 0.5
    return s, motivos


def sugerir_cortes(frases: list[dict], n=5, dmin=30.0, dmax=60.0) -> list[dict]:
    pts = [pontuar_frase(f["texto"]) for f in frases]
    cands = []
    for i, fi in enumerate(frases):
        s_ini, mot_ini = pts[i]
        if re.match(CONECTOR_INICIO, fi["texto"].strip().lower()):
            continue
        for j in range(i, len(frases)):
            dur = frases[j]["fim"] - fi["ini"]
            if dur > dmax:
                break
            if dur < dmin:
                continue
            corpo = sum(pts[k][0] for k in range(i, j + 1)) / math.sqrt(j - i + 1)
            fim_txt = frases[j]["texto"].strip()
            fecha = 1.0 if re.search(r"[.!]$", fim_txt) else -1.5
            licao = 1.0 if re.search(LICAO, " ".join(frases[k]["texto"] for k in range(i, j + 1)).lower()) else 0.0
            score = 1.5 * s_ini + corpo + fecha + licao
            motivos = list(dict.fromkeys(mot_ini + [m for k in range(i + 1, j + 1) for m in pts[k][1]]))
            if licao:
                motivos.append("lição")
            cands.append({"i": i, "j": j, "score": round(score, 2), "motivos": motivos})
    cands.sort(key=lambda c: -c["score"])
    escolhidos = []
    for c in cands:
        a, b = frases[c["i"]]["ini"], frases[c["j"]]["fim"]
        if all(b <= frases[e["i"]]["ini"] - 2 or a >= frases[e["j"]]["fim"] + 2 for e in escolhidos):
            escolhidos.append(c)
        if len(escolhidos) >= n:
            break
    escolhidos.sort(key=lambda c: frases[c["i"]]["ini"])
    cortes = []
    for k, c in enumerate(escolhidos, 1):
        janela = frases[c["i"]: c["j"] + 1]
        gancho = escolher_gancho(janela)
        cortes.append({
            "id": f"{k:02d}",
            "inicio": round(janela[0]["ini"], 2),
            "fim": round(janela[-1]["fim"] + 0.25, 2),
            "gancho": gancho,
            "destaques": destaques_de(gancho),
            "nota": f"pontuação {c['score']}: " + (", ".join(c["motivos"]) or "ritmo"),
            "comeca_com": encurtar(janela[0]["texto"], 70),
        })
    return cortes


def escolher_gancho(janela: list[dict]) -> str:
    """Escolhe a frase do trecho que funciona melhor como gancho escrito no topo:
    pergunta e número pesam mais, frase que começa com conectivo perde, frase longa perde."""
    def candidata(t: str) -> str:
        t = t.strip()
        if ":" in t:
            depois = t.split(":", 1)[1].strip()
            if len(depois.split()) >= 4:
                t = depois[0].upper() + depois[1:]
        return t

    def nota(t: str) -> float:
        s, _ = pontuar_frase(t)
        if "?" in t:
            s += 1.5
        if re.search(r"\d", t):
            s += 1.0
        if re.match(CONECTOR_INICIO, t.lower()):
            s -= 1.5
        if len(t) > 60:
            s -= 2.0
        return s

    opcoes = [candidata(f["texto"]) for f in janela]
    return encurtar(max(opcoes, key=nota), 60)


def encurtar(t: str, limite: int) -> str:
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) <= limite:
        return t
    corte = t[:limite].rsplit(" ", 1)[0]
    return corte.rstrip(",;:") + "..."


CONECTIVOS = {"mas", "porém", "porem", "só", "so", "que", "até", "ate", "e", "de", "repente", "o", "a", "os", "as",
              "um", "uma", "no", "na", "em", "do", "da", "pra", "para", "com", "por", "isso", "você", "voce"}


def destaques_de(t: str) -> list[str]:
    """Até 2 palavras para a faixa branca do gancho: números primeiro, depois palavras de virada,
    e por último a última palavra forte da frase (o fecho)."""
    toks = re.findall(r"[\wÀ-ÿ$%]+", t)
    out = [x for x in toks if re.search(r"\d", x) or re.match(NUM_PALAVRAS, x.lower())]
    out += [x for x in toks if re.match(VIRADA, x.lower()) and x.lower() not in CONECTIVOS and x not in out]
    if not out:
        fortes = [x for x in toks if len(x) >= 5 and x.lower() not in CONECTIVOS]
        out = fortes[-1:]
    return out[:2]


# ----------------------------------------------------------------------------------------
# desenho (Pillow)

_fontes: dict = {}


def fonte(nome: str, tam: int) -> ImageFont.FreeTypeFont:
    chave = (nome, tam)
    if chave not in _fontes:
        arq = FONTES / f"{nome}.ttf"
        if not arq.exists():
            falhar(f"fonte não encontrada: {arq}")
        _fontes[chave] = ImageFont.truetype(str(arq), tam)
    return _fontes[chave]


def fundo_marca(com_circulos=True) -> Image.Image:
    S = 2
    im = Image.new("RGB", (W * S, H * S), COBALTO)
    if com_circulos:
        d = ImageDraw.Draw(im)
        for cx, cy, r in ((-120, 180, 380), (1200, 1760, 430)):
            d.ellipse([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S], fill=COBALTO_CLARO)
    return im.resize((W, H), Image.Resampling.LANCZOS)


def icone_roda(tam: int, cor=BRANCO) -> Image.Image:
    """Ícone do canal: roda girando (seta circular com centro), igual ao avatar."""
    S = 4
    n = tam * S
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    k = n / 800
    cx = cy = 400 * k
    r, w = 200 * k, 64 * k
    d.arc([cx - r - w / 2, cy - r - w / 2, cx + r + w / 2, cy + r + w / 2], start=-50, end=260, fill=cor, width=round(w))
    a = math.radians(-50)
    px, py = cx + r * math.cos(a), cy + r * math.sin(a)
    d.ellipse([px - w / 2, py - w / 2, px + w / 2, py + w / 2], fill=cor)
    tri = [(434.3 * k, 190.8 * k), (368.2 * k, 265.5 * k), (346.6 * k, 143.3 * k)]
    d.polygon(tri, fill=cor)
    d.line(tri + [tri[0]], fill=cor, width=round(22 * k), joint="curve")
    for x, y in tri:
        d.ellipse([x - 11 * k, y - 11 * k, x + 11 * k, y + 11 * k], fill=cor)
    d.ellipse([cx - 46 * k, cy - 46 * k, cx + 46 * k, cy + 46 * k], fill=cor)
    return im.resize((tam, tam), Image.Resampling.LANCZOS)


def _norm(w: str) -> str:
    return re.sub(r"[^\wÀ-ÿ]", "", w.lower())


def tokens_com_estilo(texto: str, destaques: list[str]) -> list[tuple[str, str]]:
    alvo = {_norm(x) for x in destaques for x in x.split()}
    return [(t, "faixa" if _norm(t) in alvo else "n") for t in texto.split()]


def desenhar_bloco(camada: Image.Image, tokens: list[tuple[str, str]], fnt: ImageFont.FreeTypeFont, cx: int,
                   topo: int, largura_max: int, cor_texto=BRANCO, faixa_fundo=BRANCO, faixa_texto=COBALTO,
                   contorno: int = 0, cor_contorno=TINTA, alinhar_base: int | None = None, sombra: bool = True) -> tuple[int, int]:
    """Desenha palavras centralizadas, quebrando linhas. Estilos: n (normal), faixa (faixa com texto
    invertido), dest (sublinhado céu). Retorna (topo, base) do bloco desenhado."""
    tam = fnt.size
    esp = fnt.getlength(" ")
    pad_x = round(tam * 0.16)
    medidas = [(tok, fnt.getlength(tok[0]) + (2 * pad_x if tok[1] == "faixa" else 0)) for tok in tokens]

    def quebrar(limite: float) -> list:
        linhas, atual, larg = [], [], 0.0
        for tok, lw in medidas:
            if atual and larg + esp + lw > limite:
                linhas.append((atual, larg))
                atual, larg = [], 0.0
            larg = larg + (esp if atual else 0) + lw
            atual.append((tok, lw))
        if atual:
            linhas.append((atual, larg))
        return linhas

    linhas = quebrar(largura_max)
    if len(linhas) > 1:  # equilibra as linhas para não sobrar uma palavra sozinha embaixo
        lo, hi = max(lw for _, lw in medidas), float(largura_max)
        for _ in range(20):
            meio = (lo + hi) / 2
            if len(quebrar(meio)) > len(linhas):
                lo = meio
            else:
                hi = meio
        linhas = quebrar(hi)
    alt_linha = round(tam * 1.22)
    cap = -fnt.getbbox("H", anchor="ls")[1]
    total = alt_linha * len(linhas)
    if alinhar_base is not None:
        topo = alinhar_base - total
    d = ImageDraw.Draw(camada)
    sombra_l = Image.new("RGBA", camada.size, (0, 0, 0, 0)) if sombra else None
    ds = ImageDraw.Draw(sombra_l) if sombra else None
    for li, (itens, lw_total) in enumerate(linhas):
        base = topo + li * alt_linha + round((alt_linha + cap) / 2)
        x = cx - lw_total / 2
        for (txt, estilo), lw in itens:
            if estilo == "faixa":
                box = [x, base - cap - round(tam * 0.24), x + lw, base + round(tam * 0.2)]
                if ds:
                    ds.rounded_rectangle([box[0], box[1] + 8, box[2], box[3] + 8], radius=round(tam * 0.22), fill=(15, 22, 64, 90))
                d.rounded_rectangle(box, radius=round(tam * 0.22), fill=faixa_fundo)
                d.text((x + pad_x, base), txt, font=fnt, fill=faixa_texto, anchor="ls")
            else:
                if ds and not contorno:
                    ds.text((x, base + 6), txt, font=fnt, fill=(15, 22, 64, 110), anchor="ls")
                d.text((x, base), txt, font=fnt, fill=cor_texto, anchor="ls",
                       stroke_width=contorno, stroke_fill=cor_contorno)
                if estilo == "dest":
                    y = base + round(tam * 0.12)
                    d.rounded_rectangle([x, y, x + lw, y + max(5, round(tam * 0.08))], radius=4, fill=CEU)
            x += lw + esp
    if sombra_l is not None:
        sombra_l = sombra_l.filter(ImageFilter.GaussianBlur(8))
        base_img = Image.alpha_composite(sombra_l, camada)
        camada.paste(base_img, (0, 0))
    return topo, topo + total


def camada_gancho(gancho: str, destaques: list[str], grande: bool, modo: str) -> Image.Image:
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    tam = 86 if grande else 58
    fnt = fonte("Nunito-Black", tam)
    toks = tokens_com_estilo(gancho, destaques)
    base = VID_Y - 36 if modo != "cheio" else 560
    contorno = 0 if modo == "azul" else 5
    desenhar_bloco(im, toks, fnt, W // 2, 0, 960 if grande else 900, contorno=contorno, alinhar_base=base)
    return im


def camada_marca_dagua(modo: str, alt_video: int) -> Image.Image:
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fnt = fonte("Nunito-ExtraBold", 30)
    ic = icone_roda(38)
    lw = round(fnt.getlength(ARROBA))
    pw, ph = 38 + 12 + lw + 36, 58
    if modo == "cheio":
        x, y = 40, 1180
    else:
        x, y = VID_X + 22, VID_Y + alt_video - ph - 22
    S = 3
    pil = Image.new("RGBA", (pw * S, ph * S), (0, 0, 0, 0))
    ImageDraw.Draw(pil).rounded_rectangle([0, 0, pw * S - 1, ph * S - 1], radius=ph * S // 2, fill=COBALTO + (235,))
    pil = pil.resize((pw, ph), Image.Resampling.LANCZOS)
    im.alpha_composite(pil, (x, y))
    im.alpha_composite(ic, (x + 16, y + (ph - 38) // 2))
    ImageDraw.Draw(im).text((x + 16 + 38 + 12, y + ph // 2), ARROBA, font=fnt, fill=BRANCO, anchor="lm")
    return im


def camada_cantos(alt_video: int) -> Image.Image:
    """Cantos arredondados da janela de vídeo: cobre só os cantos com o azul do fundo."""
    S = 3
    im = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = VID_X * S, VID_Y * S, (VID_X + VID_W) * S, (VID_Y + alt_video) * S
    d.rectangle([x0 - S, y0 - S, x1 + S, y1 + S], fill=COBALTO + (255,))
    d.rounded_rectangle([x0, y0, x1, y1], radius=RAIO_VIDEO * S, fill=(0, 0, 0, 0))
    return im.resize((W, H), Image.Resampling.LANCZOS)


def blocos_legenda(palavras: list[dict], max_palavras=3, max_chars=16) -> list[list[dict]]:
    blocos, atual = [], []
    for p in palavras:
        cand = " ".join(x["texto"] for x in atual + [p])
        if atual and (len(atual) >= max_palavras or len(cand) > max_chars):
            blocos.append(atual)
            atual = []
        atual.append(p)
        if re.search(r"[,;:.!?…][\"”')]*$", p["texto"]):
            blocos.append(atual)
            atual = []
    if atual:
        blocos.append(atual)
    return blocos


def render_legendas(palavras: list[dict], dur: float, destaques: list[str], modo: str, pasta: Path) -> Path:
    """Gera um PNG por momento da legenda e um roteiro do concat do ffmpeg com as durações."""
    fnt = fonte("Nunito-Black", 74)
    alvo = {_norm(x) for x in destaques for x in x.split()}
    vazio = pasta / "leg_vazio.png"
    Image.new("RGBA", (W, LEG_H), (0, 0, 0, 0)).save(vazio)
    eventos = []
    blocos = blocos_legenda(palavras)
    for bi, b in enumerate(blocos):
        prox = blocos[bi + 1][0]["ini"] if bi + 1 < len(blocos) else dur
        fim_bloco = min(b[-1]["fim"] + 0.35, prox, dur)
        for k, p in enumerate(b):
            ini = max(0.0, p["ini"])
            fim = b[k + 1]["ini"] if k + 1 < len(b) else fim_bloco
            fim = min(fim, dur)
            if fim - ini < 0.02:
                continue
            toks = []
            for i, x in enumerate(b):
                t = x["texto"].upper()
                if i == k:
                    toks.append((t, "faixa"))
                elif _norm(x["texto"]) in alvo:
                    toks.append((t, "dest"))
                else:
                    toks.append((t, "n"))
            eventos.append((ini, fim, toks))
    if modo == "azul":
        faixa_fundo, faixa_texto, contorno = BRANCO, COBALTO, 0
    else:
        faixa_fundo, faixa_texto, contorno = COBALTO, BRANCO, 6
    linhas = ["ffconcat version 1.0"]
    t = 0.0
    for n, (ini, fim, toks) in enumerate(eventos):
        if ini > t + 0.01:
            linhas += [f"file '{vazio.name}'", f"duration {ini - t:.3f}"]
            t = ini
        im = Image.new("RGBA", (W, LEG_H), (0, 0, 0, 0))
        desenhar_bloco(im, toks, fnt, W // 2, 24, 900, faixa_fundo=faixa_fundo, faixa_texto=faixa_texto, contorno=contorno)
        arq = pasta / f"leg_{n:04d}.png"
        im.save(arq)
        linhas += [f"file '{arq.name}'", f"duration {max(0.034, fim - t):.3f}"]
        t = fim
    if t < dur:
        linhas += [f"file '{vazio.name}'", f"duration {dur - t:.3f}"]
    linhas.append(f"file '{vazio.name}'")
    roteiro = pasta / "legendas.ffconcat"
    roteiro.write_text("\n".join(linhas) + "\n", encoding="utf-8")
    return roteiro


def seta_baixo(d: ImageDraw.ImageDraw, cx: int, y: int, cor, tam=46, largura=9) -> None:
    d.line([(cx, y), (cx, y + tam)], fill=cor, width=largura)
    d.line([(cx - tam * 0.45, y + tam * 0.55), (cx, y + tam), (cx + tam * 0.45, y + tam * 0.55)], fill=cor, width=largura, joint="curve")


def cartela_final() -> Image.Image:
    im = fundo_marca().convert("RGBA")
    im.alpha_composite(icone_roda(230), ((W - 230) // 2, 470))
    d = ImageDraw.Draw(im)
    f1 = fonte("Nunito-Black", 100)
    d.text((W // 2, 860), "história completa", font=f1, fill=BRANCO, anchor="ms")
    d.text((W // 2, 980), "no YouTube", font=f1, fill=BRANCO, anchor="ms")
    f2 = fonte("Nunito-Black", 62)
    lw = round(f2.getlength(ARROBA))
    pw, ph = lw + 84, 104
    x0, y0 = (W - pw) // 2, 1040
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=ph // 2, fill=BRANCO)
    d.text((W // 2, y0 + ph // 2 + 2), ARROBA, font=f2, fill=COBALTO, anchor="mm")
    f3 = fonte("Caveat-Bold", 96)
    d.text((W // 2, 1300), "link na bio", font=f3, fill=CEU, anchor="ms")
    seta_baixo(d, W // 2, 1340, CEU, tam=78, largura=12)
    return im


def capa(quadro: Path, gancho: str, destaques: list[str], alt_video: int) -> Image.Image:
    im = fundo_marca().convert("RGBA")
    fr = Image.open(quadro).convert("RGB").resize((VID_W, alt_video), Image.Resampling.LANCZOS)
    S = 3
    mask = Image.new("L", (VID_W * S, alt_video * S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, VID_W * S - 1, alt_video * S - 1], radius=RAIO_VIDEO * S, fill=255)
    mask = mask.resize((VID_W, alt_video), Image.Resampling.LANCZOS)
    y_fr = 760
    im.paste(fr, (VID_X, y_fr), mask)
    camada = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    desenhar_bloco(camada, tokens_com_estilo(gancho, destaques), fonte("Nunito-Black", 100), W // 2, 0, 960, alinhar_base=y_fr - 40)
    im.alpha_composite(camada)
    d = ImageDraw.Draw(im)
    y = y_fr + alt_video + 110
    d.text((W // 2, y), "história completa no YouTube", font=fonte("Caveat-Bold", 76), fill=CEU, anchor="ms")
    f = fonte("Nunito-Black", 44)
    lw = round(f.getlength(ARROBA))
    x = (W - (56 + 16 + lw)) // 2
    im.alpha_composite(icone_roda(56), (x, y + 50))
    d.text((x + 72, y + 78), ARROBA, font=f, fill=BRANCO, anchor="lm")
    return im


# ----------------------------------------------------------------------------------------
# textos para postar


def texto_instagram(c: dict, tema: str | None) -> str:
    tags = list(HASHTAGS_FIXAS)
    for t in ([tema] if tema else []) + list(c.get("hashtags") or []):
        h = "#" + re.sub(r"\W", "", t.title().replace(" ", ""))
        if len(h) > 1 and h not in tags:
            tags.append(h)
    tags += ["#negócios", "#empreendedorismo"]
    return (
        f"{c['gancho']}\n\n"
        "A história completa está no YouTube. Link na bio, no @rodasemvoce.\n\n"
        "Salva este vídeo e manda para alguém que precisa ouvir isso.\n\n"
        + " ".join(tags) + "\n"
    )


def texto_short(c: dict, tema: str | None, link: str | None) -> str:
    titulo = c.get("titulo_short") or c["gancho"]
    if len(titulo) > 90:
        titulo = encurtar(titulo, 90)
    linhas = [
        f"TÍTULO (até 100 caracteres):\n{titulo} #shorts\n",
        "DESCRIÇÃO:",
        f"{c['gancho']} A história completa está no canal.",
        " ".join(HASHTAGS_FIXAS + ([f"#{re.sub(r'\W', '', tema.title())}"] if tema else [])),
        "",
        "AO PUBLICAR: em 'Vídeo relacionado', escolha o vídeo longo"
        + (f" ({link})." if link else " de onde saiu este corte."),
        "Marque 'conteúdo alterado ou sintético' se a narração for voz de IA.",
    ]
    return "\n".join(linhas) + "\n"


# ----------------------------------------------------------------------------------------
# montagem de um corte


def produzir_corte(video: Path, c: dict, palavras_todas: list[dict], saida: Path, modo: str, foco: float,
                   tema: str | None, link: str | None, rascunho: bool, legendas_fonte: str | None, modelo: str) -> Path:
    video, saida = video.resolve(), saida.resolve()
    ini, fim = tempo(c["inicio"]), tempo(c["fim"])
    dur_video = duracao(video)
    fim = min(fim, dur_video)
    if fim - ini > MAX_TOTAL - FIM_CARTELA + TRANSICAO:
        novo = ini + MAX_TOTAL - FIM_CARTELA + TRANSICAO
        log(f"corte {c.get('id')}: passou de 90 s com a cartela; cortado em {fmt_tempo(novo)}")
        fim = novo
    if fim - ini < 3:
        falhar(f"corte {c.get('id')}: trecho curto demais ({fim - ini:.1f} s)")
    dur = round(fim - ini, 3)
    nome = f"corte-{c.get('id', '01')}-{slug(c['gancho'])}"
    pasta_saida = saida / nome
    pasta_saida.mkdir(parents=True, exist_ok=True)
    destaques = c.get("destaques") or []

    if legendas_fonte == "auto":
        palavras = carregar_palavras("auto", video, ini, fim, modelo)
    else:
        palavras = palavras_todas
    pal = [{"texto": p["texto"], "ini": p["ini"] - ini, "fim": p["fim"] - ini}
           for p in palavras if p["fim"] > ini + 0.05 and p["ini"] < fim - 0.05]

    vw, vh = dimensoes(video)
    alt_video = round(VID_W * vh / vw / 2) * 2
    if modo != "cheio" and alt_video > 760:
        falhar("vídeo de entrada já é vertical ou quase quadrado: use --enquadramento cheio")

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        fundo_marca().save(tmp / "fundo.png")
        camada_gancho(c["gancho"], destaques, True, modo).save(tmp / "gancho_g.png")
        camada_gancho(c["gancho"], destaques, False, modo).save(tmp / "gancho_p.png")
        camada_marca_dagua(modo, alt_video).save(tmp / "marca.png")
        camada_cantos(alt_video).save(tmp / "cantos.png")
        cartela_final().convert("RGB").save(tmp / "cartela.png")
        roteiro_leg = render_legendas(pal, dur, destaques, modo, tmp)

        ent = ["-ss", f"{ini:.3f}", "-t", f"{dur:.3f}", "-i", str(video)]
        imgs = []
        for nome_img in ("fundo.png", "cantos.png", "gancho_g.png", "gancho_p.png", "marca.png"):
            imgs += ["-loop", "1", "-framerate", str(FPS), "-i", nome_img]
        imgs += ["-f", "concat", "-safe", "0", "-i", roteiro_leg.name]
        imgs += ["-loop", "1", "-framerate", str(FPS), "-t", f"{FIM_CARTELA}", "-i", "cartela.png"]
        imgs += ["-f", "lavfi", "-t", f"{FIM_CARTELA}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
        # índices: 0 vídeo, 1 fundo, 2 cantos, 3 gancho grande, 4 gancho pequeno, 5 marca, 6 legendas, 7 cartela, 8 silêncio

        if modo == "cheio":
            alvo_w = round(vh * 9 / 16 / 2) * 2
            x = f"(iw-{alvo_w})*{foco:.3f}"
            fc = [f"[0:v]fps={FPS},crop={alvo_w}:ih:{x}:0,scale={W}:{H},setsar=1[base]"]
        elif modo == "desfocado":
            fc = [f"[0:v]fps={FPS},split[a][b]",
                  f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=sigma=40,eq=brightness=-0.12,"
                  f"drawbox=c=0x2A45D6@0.35:t=fill,setsar=1[bg]",
                  f"[b]scale={VID_W}:{alt_video},setsar=1[v]",
                  f"[bg][v]overlay={VID_X}:{VID_Y}[base]"]
        else:
            fc = [f"[0:v]fps={FPS},scale={VID_W}:{alt_video},setsar=1[v]",
                  f"[1:v][v]overlay={VID_X}:{VID_Y}:shortest=1[b1]",
                  "[b1][2:v]overlay=0:0:shortest=1[base]"]
        fc += [
            f"[base][3:v]overlay=0:0:shortest=1:enable='lt(t,{GANCHO_GRANDE})'[g1]",
            f"[g1][4:v]overlay=0:0:shortest=1:enable='gte(t,{GANCHO_GRANDE})'[g2]",
            f"[6:v]fps={FPS},format=rgba[leg]",
            f"[g2][leg]overlay=0:{LEG_Y}:eof_action=pass[g3]",
            "[g3][5:v]overlay=0:0:shortest=1,format=yuv420p,setsar=1[main]",
            f"[7:v]fps={FPS},format=yuv420p,setsar=1[fim]",
            f"[main][fim]xfade=transition=fade:duration={TRANSICAO}:offset={dur - TRANSICAO:.3f}[vout]",
        ]
        if tem_audio(video):
            fc += [f"[0:a]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo,"
                   f"afade=t=out:st={max(0, dur - 0.5):.3f}:d=0.5,apad=whole_dur={dur:.3f}[ma]"]
        else:
            fc += [f"anullsrc=channel_layout=stereo:sample_rate=48000,atrim=0:{dur:.3f}[ma]"]
        fc += [f"[ma][8:a]acrossfade=d={TRANSICAO}[aout]"]

        qualidade = ["-preset", "ultrafast", "-crf", "28"] if rascunho else ["-preset", "medium", "-crf", "20"]
        mp4 = pasta_saida / f"{nome}.mp4"
        log(f"corte {c.get('id')}: {fmt_tempo(ini)} a {fmt_tempo(fim)} ({dur:.1f} s) -> {mp4.name}")
        ffmpeg(*ent, *imgs, "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
               "-c:v", "libx264", *qualidade, "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", mp4, cwd=tmp)

        quadro = tmp / "quadro.png"
        ffmpeg("-ss", f"{ini + min(dur * 0.4, dur - 0.1):.3f}", "-i", video, "-frames:v", "1", quadro)
        capa(quadro, c["gancho"], destaques, alt_video).convert("RGB").save(pasta_saida / "capa.png", optimize=True)

    (pasta_saida / "legenda-instagram.txt").write_text(texto_instagram(c, tema), encoding="utf-8")
    (pasta_saida / "short-youtube.txt").write_text(texto_short(c, tema, link), encoding="utf-8")
    return mp4


# ----------------------------------------------------------------------------------------
# comandos


def cmd_sugerir(a) -> None:
    palavras = carregar_palavras(a.legendas)
    if not palavras:
        falhar("sem legendas para analisar")
    frases = frases_de_palavras(palavras) if not a.legendas.lower().endswith(".srt") else _frases_srt(Path(a.legendas))
    cortes = sugerir_cortes(frases, a.n, a.min, a.max)
    if not cortes:
        falhar(f"nenhum trecho de {a.min:.0f} a {a.max:.0f} s com frase completa; tente --min menor")
    dados = {"video": a.video or "", "tema": a.tema or "", "link_youtube": "", "cortes": cortes}
    destino = Path(a.saida)
    destino.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for c in cortes:
        print(f"{c['id']}  {fmt_tempo(c['inicio'])} a {fmt_tempo(c['fim'])}  ({c['fim'] - c['inicio']:.0f} s)  {c['gancho']}  [{c['nota']}]")
    print(f"\nSalvo em {destino}. Revise ganchos e destaques antes de cortar.")


def _frases_srt(path: Path) -> list[dict]:
    """Junta as legendas do SRT em frases completas (terminadas em . ! ?)."""
    frases, atual = [], None
    for c in ler_srt_cues(path):
        if atual is None:
            atual = dict(c)
        else:
            atual["fim"] = c["fim"]
            atual["texto"] += " " + c["texto"]
        if re.search(r"[.!?…][\"”')]*$", c["texto"].strip()):
            frases.append(atual)
            atual = None
    if atual:
        frases.append(atual)
    return frases


def cmd_cortar(a) -> None:
    cfg = json.loads(Path(a.cortes).read_text(encoding="utf-8"))
    video = Path(a.video or cfg.get("video") or "")
    if not video.is_file():
        falhar("informe o vídeo longo com --video (ou o campo 'video' do cortes.json)")
    leg = a.legendas
    palavras = carregar_palavras(leg) if leg and leg != "auto" else []
    if leg and leg not in ("auto", "nenhuma") and not palavras:
        falhar("as legendas vieram vazias")
    saida = Path(a.saida)
    saida.mkdir(parents=True, exist_ok=True)
    cortes = cfg["cortes"]
    if a.so:
        cortes = [c for c in cortes if str(c.get("id")) in a.so.split(",")]
    feitos = []
    for c in cortes:
        feitos.append(produzir_corte(video, c, palavras, saida, a.enquadramento, a.foco, cfg.get("tema"),
                                     cfg.get("link_youtube"), a.rascunho, leg, a.modelo))
    for f in feitos:
        print(f)


SRT_TESTE = [
    "Em 2012, a Kodak pediu recuperação judicial nos Estados Unidos.",
    "Parece estranho, porque foi um engenheiro da própria Kodak que criou a primeira câmera digital, em 1975.",
    "Pensa comigo: você inventa o futuro e guarda na gaveta?",
    "Foi exatamente isso que aconteceu.",
    "A empresa ganhava muito dinheiro vendendo filme fotográfico.",
    "E a câmera digital ameaçava esse negócio.",
    "Mas o pior ainda estava por vir.",
    "Em poucos anos, o celular virou a câmera de todo mundo.",
    "A Kodak tinha a tecnologia, tinha a marca e tinha o dinheiro.",
    "O que faltou foi coragem de mudar o próprio negócio.",
    "Essa é a lição: o que te trouxe até aqui não é o que vai te levar adiante.",
    "Guarda essa frase, porque ela vale para empresa e para carreira.",
    "Agora presta atenção nesta parte, porque é aqui que tudo muda.",
    "Outras empresas olharam para o mesmo problema e fizeram o contrário.",
    "Elas aceitaram perder uma parte do que ganhavam para não perder tudo.",
    "No fim, quem não muda sozinho é mudado pelo mercado.",
]


def cmd_teste(a) -> None:
    pasta = Path(a.saida)
    pasta.mkdir(parents=True, exist_ok=True)
    video = pasta / "teste-longo.mp4"
    srt = pasta / "teste-longo.srt"
    dur = 0.0
    blocos = []
    for i, frase in enumerate(SRT_TESTE, 1):
        d = max(2.5, len(frase.split()) / 2.6)
        blocos.append(f"{i}\n{_t_srt(dur)} --> {_t_srt(dur + d)}\n{frase}\n")
        dur += d + 0.4
    srt.write_text("\n".join(blocos), encoding="utf-8")
    log(f"gerando vídeo de teste 16:9 ({dur:.0f} s)...")
    ffmpeg("-f", "lavfi", "-i", f"testsrc2=size=1920x1080:rate=30:duration={dur:.2f}",
           "-f", "lavfi", "-i", f"sine=frequency=220:sample_rate=48000:duration={dur:.2f}",
           "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", video)
    cortes = sugerir_cortes(_frases_srt(srt), n=1, dmin=20, dmax=40)
    if not cortes:
        falhar("o sugeridor não achou trecho no SRT de teste")
    cfg = {"video": str(video), "tema": "Kodak", "link_youtube": "", "cortes": cortes}
    (pasta / "cortes.json").write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    log(f"sugestão: {cortes[0]['gancho']} ({cortes[0]['nota']})")
    mp4 = produzir_corte(video, cortes[0], palavras_de_srt(srt), pasta, "azul", 0.5, "Kodak", None, a.rascunho, str(srt), "small")
    print(mp4)


def _t_srt(s: float) -> str:
    ms = round(s * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    sec, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{sec:02d},{ms:03d}"


def main(argv=None) -> None:
    p = argparse.ArgumentParser(prog="cortador", description="Cortes verticais do canal Roda Sem Você")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("sugerir", help="propõe cortes de 30 a 60 s a partir das legendas")
    s.add_argument("--legendas", required=True, help=".srt ou .json com tempo por palavra")
    s.add_argument("--video", help="caminho do vídeo longo (só para anotar no cortes.json)")
    s.add_argument("--tema", help="tema para as hashtags (ex.: Kodak)")
    s.add_argument("--n", type=int, default=5, help="quantos cortes (padrão 5)")
    s.add_argument("--min", type=float, default=30.0)
    s.add_argument("--max", type=float, default=60.0)
    s.add_argument("--saida", default="cortes.json")
    s.set_defaults(fn=cmd_sugerir)

    c = sub.add_parser("cortar", help="gera os cortes do cortes.json")
    c.add_argument("--cortes", required=True, help="arquivo cortes.json")
    c.add_argument("--video", help="vídeo longo (se não estiver no cortes.json)")
    c.add_argument("--legendas", default=None, help=".srt, .json de palavras, 'auto' (faster-whisper) ou 'nenhuma'")
    c.add_argument("--saida", default="cortes")
    c.add_argument("--enquadramento", default="azul", choices=["azul", "desfocado", "cheio"],
                   help="azul: vídeo 16:9 no meio sobre o azul do canal (padrão); desfocado: fundo do próprio vídeo; "
                        "cheio: recorta o vídeo em 9:16")
    c.add_argument("--foco", type=float, default=0.5, help="no modo cheio, posição horizontal do recorte (0 a 1)")
    c.add_argument("--so", help="ids separados por vírgula, ex.: 01,03")
    c.add_argument("--modelo", default="small", help="modelo do faster-whisper para --legendas auto")
    c.add_argument("--rascunho", action="store_true", help="codificação rápida para conferir")
    c.set_defaults(fn=cmd_cortar)

    t = sub.add_parser("teste", help="gera um vídeo de teste e produz 1 corte")
    t.add_argument("--saida", default="teste-cortador")
    t.add_argument("--rascunho", action="store_true")
    t.set_defaults(fn=cmd_teste)

    a = p.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
