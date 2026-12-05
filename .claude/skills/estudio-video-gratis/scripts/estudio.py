#!/usr/bin/env python3
"""Estúdio de vídeo grátis: roteiro -> narração -> visuais -> legendas -> MP4 (16:9 e 9:16).

O núcleo usa só a biblioteca padrão do Python, o ffmpeg e (para cartelas) um Chromium.
Os motores de voz e de transcrição são opcionais e ficam num ambiente próprio, criado por
`bash .claude/squad/instalar.sh video`:

  edge    edge-tts (vozes neurais da Microsoft, grátis, precisa de internet)
  kokoro  kokoro-onnx (offline, vozes pf_dora / pm_alex / pm_santa)
  piper   piper-tts (offline, precisa de um modelo .onnx de voz pt_BR)
  espeak  espeak-ng (offline, robótico, último recurso)

Rode `estudio.sh ajuda` ou `estudio.sh <comando> --help`.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import html
import json
import os
import re
import shutil
import string
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.parse
import urllib.request
import wave
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SKILL = AQUI.parent
MODELOS = SKILL / "modelos"
FONTES_DIR = SKILL.parent / "canvas-design" / "canvas-fonts"
CACHE = Path(os.environ.get("ESTUDIO_CACHE") or (Path.home() / ".cache" / "estudio-video-gratis"))

FPS = 30
TAXA = 48000
FORMATOS = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080)}
USER_AGENT = "estudio-video-gratis/1.0 (uso pessoal; ferramenta de codigo aberto)"

VOZES_EDGE = {
    "pt-BR-AntonioNeural": "masculina",
    "pt-BR-FranciscaNeural": "feminina",
    "pt-BR-ThalitaMultilingualNeural": "feminina, multilíngue",
}
VOZES_KOKORO = {"pm_alex": "masculina", "pm_santa": "masculina", "pf_dora": "feminina"}
EDGE_PARA_KOKORO = {
    "pt-BR-AntonioNeural": "pm_alex",
    "pt-BR-FranciscaNeural": "pf_dora",
    "pt-BR-ThalitaMultilingualNeural": "pf_dora",
}
KOKORO_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
KOKORO_ARQS = {
    "kokoro-v1.0.int8.onnx": "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}
PIPER_PADRAO = "pt_BR-faber-medium"
MOTORES = ("edge", "kokoro", "piper", "espeak")

TEMAS = {
    "escuro": {"fundo": "#0e0f12", "fundo2": "#1b1d24", "texto": "#f5f5f0", "suave": "#a9abb3", "destaque": "#f5c518"},
    "claro": {"fundo": "#f4f1ea", "fundo2": "#e6e0d3", "texto": "#111111", "suave": "#555555", "destaque": "#d7263d"},
    "azul": {"fundo": "#0b1f3a", "fundo2": "#123463", "texto": "#ffffff", "suave": "#b8c7dd", "destaque": "#4cc9f0"},
    "vermelho": {"fundo": "#160808", "fundo2": "#2b0f0f", "texto": "#ffffff", "suave": "#d9b8b8", "destaque": "#ff3b3b"},
    "verde": {"fundo": "#0d1f17", "fundo2": "#16352a", "texto": "#ffffff", "suave": "#b6d3c4", "destaque": "#2bd67b"},
}

# --------------------------------------------------------------------------------------
# utilidades


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def falhar(msg: str) -> None:
    log("ERRO: " + msg)
    raise SystemExit(1)


def rodar(cmd, cwd=None) -> str:
    cmd = [str(c) for c in cmd]
    r = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        log("comando falhou: " + " ".join(cmd)[:500])
        log(r.stderr[-3000:])
        raise SystemExit(1)
    return r.stdout


def ffmpeg(*args, cwd=None) -> None:
    if not shutil.which("ffmpeg"):
        falhar("ffmpeg não encontrado. Instale (apt install ffmpeg / brew install ffmpeg).")
    rodar(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], cwd=cwd)


def duracao(path) -> float:
    out = rodar(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path])
    return float(out.strip() or 0)


def dimensoes(path) -> tuple[int, int]:
    out = rodar(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                 "-of", "csv=p=0:s=x", path])
    w, h = out.strip().split("\n")[0].split("x")[:2]
    return int(w), int(h)


def tem_audio(path) -> bool:
    out = rodar(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", path])
    return bool(out.strip())


def slug(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    t = re.sub(r"[^a-zA-Z0-9]+", "-", t).strip("-").lower()
    return t[:60] or "video"


def hash_curto(*partes) -> str:
    h = hashlib.sha1()
    for p in partes:
        h.update(str(p).encode("utf-8"))
        h.update(b"\x00")
    return h.hexdigest()[:14]


def baixar(url: str, destino: Path, sha256: str | None = None, headers: dict | None = None) -> Path:
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_suffix(destino.suffix + ".parcial")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
        shutil.copyfileobj(r, f, 1 << 20)
    if sha256:
        h = hashlib.sha256(tmp.read_bytes()).hexdigest()
        if h != sha256:
            tmp.unlink(missing_ok=True)
            falhar(f"arquivo baixado com hash inesperado: {url}")
    tmp.replace(destino)
    return destino


def get_json(url: str, headers: dict | None = None) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def t_ass(s: float) -> str:
    s = max(0.0, s)
    cs = int(round(s * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    sec, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{sec:02d}.{cs:02d}"


def t_srt(s: float) -> str:
    ms = int(round(max(0.0, s) * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    sec, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{sec:02d},{ms:03d}"


def t_cap(s: float) -> str:
    s = int(s)
    h, s = divmod(s, 3600)
    m, s = divmod(s, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"


# --------------------------------------------------------------------------------------
# texto

ABREVIACOES = r"(?:sr|sra|srta|dr|dra|prof|profa|eng|etc|ltda|cia|av|vs|jr|n[ºo]|p\.ex|s\.a|e\.g|i\.e|aprox)"


def frases(texto: str) -> list[str]:
    texto = re.sub(r"\s+", " ", texto.strip())
    if not texto:
        return []
    partes = re.split(r"(?<=[.!?…])\s+(?=[\"“'(\-\u2014A-ZÁÉÍÓÚÂÊÔÃÕÇÀ0-9])", texto)
    saida: list[str] = []
    for p in partes:
        if saida and re.search(r"(?:^|\s)" + ABREVIACOES + r"\.$", saida[-1], re.I):
            saida[-1] += " " + p
        else:
            saida.append(p)
    return [p for p in saida if p.strip()]


def norm(w: str) -> str:
    w = unicodedata.normalize("NFKD", w.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", w)


def peso(w: str) -> float:
    p = len(norm(w)) + 2.0
    if re.search(r"[,;:]$", w):
        p += 4
    elif re.search(r"[.!?…]$", w):
        p += 6
    return p


def distribuir(tokens: list[str], ini: float, fim: float) -> list[dict]:
    """Espalha as palavras no intervalo, proporcional ao tamanho de cada uma."""
    if not tokens:
        return []
    pesos = [peso(t) for t in tokens]
    total = sum(pesos) or 1.0
    dur = max(0.01, fim - ini)
    out, t = [], ini
    for tok, p in zip(tokens, pesos):
        d = dur * p / total
        out.append({"texto": tok, "ini": round(t, 3), "fim": round(t + d, 3)})
        t += d
    return out


def alinhar(tokens: list[str], eventos: list[tuple[str, float, float]], dur_total: float) -> list[dict]:
    """Casa as palavras do roteiro com os tempos que o motor de voz devolveu."""
    evs = [(norm(t), a, b) for t, a, b in eventos if norm(t)]
    out: list[dict] = []
    j = 0
    for tok in tokens:
        n = norm(tok)
        if not n:
            if out:
                out[-1]["texto"] += " " + tok
            continue
        achou = None
        for k in range(j, min(j + 6, len(evs))):
            e = evs[k][0]
            if e == n or e.startswith(n) or n.startswith(e):
                achou = k
                break
        if achou is None:
            out.append({"texto": tok, "ini": None, "fim": None})
        else:
            out.append({"texto": tok, "ini": evs[achou][1], "fim": evs[achou][2]})
            j = achou + 1
    # interpola as palavras sem tempo
    conhecidos = [i for i, p in enumerate(out) if p["ini"] is not None]
    if not conhecidos:
        return distribuir([p["texto"] for p in out], 0.0, dur_total)
    i = 0
    while i < len(out):
        if out[i]["ini"] is not None:
            i += 1
            continue
        k = i
        while k < len(out) and out[k]["ini"] is None:
            k += 1
        ini = out[i - 1]["fim"] if i > 0 else 0.0
        fim = out[k]["ini"] if k < len(out) else dur_total
        for idx, p in zip(range(i, k), distribuir([p["texto"] for p in out[i:k]], ini, max(fim, ini + 0.05))):
            out[idx]["ini"], out[idx]["fim"] = p["ini"], p["fim"]
        i = k
    for p in out:
        p["ini"], p["fim"] = round(p["ini"], 3), round(p["fim"], 3)
    return out


# --------------------------------------------------------------------------------------
# áudio


def escrever_wav_mono(path: Path, pcm16: bytes, taxa: int) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(taxa)
        w.writeframes(pcm16)


def ler_wav(path: Path) -> tuple[bytes, int]:
    with wave.open(str(path), "rb") as w:
        if w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise ValueError("esperado WAV mono 16 bits")
        return w.readframes(w.getnframes()), w.getframerate()


def para_wav48(origem: Path, destino: Path) -> None:
    ffmpeg("-i", origem, "-ar", TAXA, "-ac", 1, "-c:a", "pcm_s16le", destino)


def silencio(seg: float, taxa: int = TAXA) -> bytes:
    return b"\x00\x00" * int(round(seg * taxa))


def masterizar(entrada: Path, saida: Path) -> None:
    """Loudnorm em duas passadas (-14 LUFS, pico -1,5 dB) e AAC estéreo."""
    alvo = "I=-14:TP=-1.5:LRA=11"
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(entrada), "-af", f"loudnorm={alvo}:print_format=json", "-f", "null", "-"],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    filtro = f"loudnorm={alvo}"
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr, re.S)
    if m:
        d = json.loads(m.group(0))
        if not any("inf" in str(d.get(k, "")) for k in ("input_i", "input_tp", "input_lra", "input_thresh")):
            filtro = (f"loudnorm={alvo}:measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}"
                      f":measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true")
    ffmpeg("-i", entrada, "-af", filtro, "-ar", TAXA, "-ac", 2, "-c:a", "aac", "-b:a", "192k", saida)


def proxy_https() -> str | None:
    return os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or None


def narrar_edge(texto: str, voz: str, velocidade: float, saida: Path) -> list[dict]:
    import edge_tts  # noqa: import tardio, módulo opcional

    rate = f"{round((velocidade - 1) * 100):+d}%"

    async def gerar():
        com = edge_tts.Communicate(texto, voz, rate=rate, boundary="WordBoundary", proxy=proxy_https())
        audio, eventos = bytearray(), []
        async for ch in com.stream():
            if ch["type"] == "audio":
                audio += ch["data"]
            elif ch["type"] == "WordBoundary":
                ini = ch["offset"] / 1e7
                eventos.append((ch["text"], ini, ini + ch["duration"] / 1e7))
        return bytes(audio), eventos

    audio, eventos = asyncio.run(gerar())
    if not audio:
        raise RuntimeError("edge-tts não devolveu áudio")
    mp3 = saida.with_suffix(".edge.mp3")
    mp3.write_bytes(audio)
    para_wav48(mp3, saida)
    mp3.unlink(missing_ok=True)
    return alinhar(texto.split(), eventos, duracao(saida))


def pausa_depois(frase: str) -> float:
    return 0.32 if re.search(r"[.!?…][\"”')]*$", frase.strip()) else 0.18


def garantir_kokoro() -> tuple[Path, Path]:
    pasta = Path(os.environ.get("ESTUDIO_KOKORO_DIR") or (CACHE / "kokoro"))
    for nome, sha in KOKORO_ARQS.items():
        alvo = pasta / nome
        if not alvo.exists():
            log(f"baixando modelo de voz offline {nome} (uma vez só)...")
            baixar(KOKORO_URL + nome, alvo, sha)
    return pasta / "kokoro-v1.0.int8.onnx", pasta / "voices-v1.0.bin"


_KOKORO = None


def narrar_kokoro(texto: str, voz: str, velocidade: float, saida: Path) -> list[dict]:
    global _KOKORO
    import numpy as np
    from kokoro_onnx import Kokoro

    if _KOKORO is None:
        modelo, vozes = garantir_kokoro()
        _KOKORO = Kokoro(str(modelo), str(vozes))
    blocos, palavras, t, taxa = [], [], 0.0, 24000
    for fr in frases(texto):
        amostras, taxa = _KOKORO.create(fr, voice=voz, speed=velocidade, lang="pt-br")
        d = len(amostras) / taxa
        palavras += distribuir(fr.split(), t, t + d)
        pausa = pausa_depois(fr)
        blocos += [amostras, np.zeros(int(pausa * taxa), dtype=np.float32)]
        t += d + pausa
    if not blocos:
        raise RuntimeError("texto vazio")
    tudo = np.concatenate(blocos)
    pcm = (np.clip(tudo, -1.0, 1.0) * 32767).astype("<i2").tobytes()
    tmp = saida.with_suffix(".k24.wav")
    escrever_wav_mono(tmp, pcm, taxa)
    para_wav48(tmp, saida)
    tmp.unlink(missing_ok=True)
    return palavras


def narrar_piper(texto: str, voz: str, velocidade: float, saida: Path) -> list[dict]:
    from piper import PiperVoice  # piper-tts

    modelo = Path(voz) if voz.endswith(".onnx") else Path(os.environ.get("ESTUDIO_PIPER_DIR") or (CACHE / "piper")) / f"{voz}.onnx"
    if not modelo.exists():
        raise RuntimeError(f"modelo Piper não encontrado: {modelo} (rode instalar.sh voz-piper ou passe --voz caminho.onnx)")
    pv = PiperVoice.load(str(modelo))
    partes, palavras, t, taxa = [], [], 0.0, None
    with tempfile.TemporaryDirectory() as tmpd:
        for i, fr in enumerate(frases(texto)):
            arq = Path(tmpd) / f"{i}.wav"
            with wave.open(str(arq), "wb") as wf:
                try:
                    from piper import SynthesisConfig
                    pv.synthesize_wav(fr, wf, syn_config=SynthesisConfig(length_scale=1.0 / velocidade))
                except ImportError:
                    pv.synthesize(fr, wf, length_scale=1.0 / velocidade)
            pcm, taxa = ler_wav(arq)
            d = len(pcm) / 2 / taxa
            palavras += distribuir(fr.split(), t, t + d)
            pausa = pausa_depois(fr)
            partes += [pcm, silencio(pausa, taxa)]
            t += d + pausa
        tmp = Path(tmpd) / "tudo.wav"
        escrever_wav_mono(tmp, b"".join(partes), taxa or 22050)
        para_wav48(tmp, saida)
    return palavras


def narrar_espeak(texto: str, voz: str, velocidade: float, saida: Path) -> list[dict]:
    exe = shutil.which("espeak-ng") or shutil.which("espeak")
    if not exe:
        raise RuntimeError("espeak-ng não instalado")
    partes, palavras, t = [], [], 0.0
    with tempfile.TemporaryDirectory() as tmpd:
        for i, fr in enumerate(frases(texto)):
            bruto, arq = Path(tmpd) / f"{i}b.wav", Path(tmpd) / f"{i}.wav"
            rodar([exe, "-v", voz or "pt-br", "-s", int(165 * velocidade), "-w", bruto, fr])
            para_wav48(bruto, arq)
            pcm, _ = ler_wav(arq)
            d = len(pcm) / 2 / TAXA
            palavras += distribuir(fr.split(), t, t + d)
            pausa = pausa_depois(fr)
            partes += [pcm, silencio(pausa)]
            t += d + pausa
    escrever_wav_mono(saida, b"".join(partes), TAXA)
    return palavras


NARRADORES = {"edge": narrar_edge, "kokoro": narrar_kokoro, "piper": narrar_piper, "espeak": narrar_espeak}


def voz_para(motor: str, voz: str | None) -> str:
    voz = voz or ""
    if motor == "edge":
        if voz.startswith("pt-") or voz.endswith("Neural"):
            return voz
        if voz.startswith("pf_"):
            return "pt-BR-FranciscaNeural"
        return "pt-BR-AntonioNeural"
    if motor == "kokoro":
        if voz in VOZES_KOKORO or re.match(r"^[a-z]{2}_[a-z]+$", voz):
            return voz
        return EDGE_PARA_KOKORO.get(voz, "pf_dora" if "Francisca" in voz or "Thalita" in voz else "pm_alex")
    if motor == "piper":
        return voz if (voz.endswith(".onnx") or voz.startswith("pt_BR")) else PIPER_PADRAO
    return voz if voz.startswith("pt") and "-" in voz and "Neural" not in voz else "pt-br"


def motores_em_ordem(pedido: str) -> list[str]:
    if pedido in (None, "", "auto"):
        return list(MOTORES)
    if pedido not in MOTORES:
        falhar(f"motor de voz desconhecido: {pedido} (use auto, {', '.join(MOTORES)})")
    return [pedido]


class Narrador:
    """Escolhe o motor uma vez (o primeiro que funcionar) e usa o mesmo em todas as cenas."""

    def __init__(self, motor="auto", voz=None, velocidade=1.0, cache_dir: Path | None = None):
        self.candidatos = motores_em_ordem(motor)
        self.voz_pedida = voz
        self.velocidade = float(velocidade or 1.0)
        self.motor = None
        self.cache_dir = cache_dir or (CACHE / "narracoes")
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _uma(self, motor: str, texto: str, destino: Path) -> list[dict]:
        voz = voz_para(motor, self.voz_pedida)
        chave = hash_curto(motor, voz, self.velocidade, texto)
        wav, meta = self.cache_dir / f"{chave}.wav", self.cache_dir / f"{chave}.json"
        if not (wav.exists() and meta.exists()):
            palavras = NARRADORES[motor](texto, voz, self.velocidade, wav)
            meta.write_text(json.dumps({"motor": motor, "voz": voz, "palavras": palavras}, ensure_ascii=False))
        shutil.copyfile(wav, destino)
        return json.loads(meta.read_text())["palavras"]

    def narrar(self, texto: str, destino: Path) -> list[dict]:
        if self.motor:
            return self._uma(self.motor, texto, destino)
        erros = []
        for m in self.candidatos:
            try:
                palavras = self._uma(m, texto, destino)
                self.motor = m
                for e in erros:
                    log(f"aviso: motor {e}")
                log(f"voz: motor {m}, voz {voz_para(m, self.voz_pedida)}")
                return palavras
            except SystemExit:
                raise
            except Exception as e:  # tenta o próximo motor
                causa = e.__cause__ or e.__context__
                msg = str(e).split("\n")[0][:160] + (f" (causa: {str(causa).splitlines()[0][:160]})" if causa else "")
                if isinstance(e, ImportError):
                    msg = f"módulo não instalado ({e.name}); rode: bash .claude/squad/instalar.sh video"
                erros.append(f"{m}: {msg}")
        falhar("nenhum motor de voz funcionou:\n  " + "\n  ".join(erros))
        return []


# --------------------------------------------------------------------------------------
# legendas


def blocos_frase(palavras: list[dict], max_chars: int = 84) -> list[list[dict]]:
    """Agrupa palavras em legendas de até 2 linhas, quebrando de preferência em pontuação."""
    def tam(ws):
        return len(" ".join(x["texto"] for x in ws))

    blocos, atual = [], []
    for p in palavras:
        if atual and p["ini"] - atual[-1]["fim"] > 0.6:
            blocos.append(atual)
            atual = []
        if atual and tam(atual + [p]) > max_chars:
            corte = None
            for k in range(len(atual) - 1, max(0, len(atual) // 3) - 1, -1):
                if re.search(r"[,;:\u2014\u2013-]$", atual[k]["texto"]):
                    corte = k
                    break
            if corte is not None and corte < len(atual) - 1:
                blocos.append(atual[:corte + 1])
                atual = atual[corte + 1:]
            else:
                blocos.append(atual)
                atual = []
        atual.append(p)
        if re.search(r"[.!?…][\"”')]*$", p["texto"]) and tam(atual) > max_chars * 0.25:
            blocos.append(atual)
            atual = []
    if atual:
        if blocos and len(atual) <= 2 and tam(blocos[-1] + atual) <= max_chars + 14 and atual[0]["ini"] - blocos[-1][-1]["fim"] <= 0.6:
            blocos[-1] += atual
        else:
            blocos.append(atual)
    return blocos


def blocos_palavra(palavras: list[dict], max_palavras: int = 3, max_chars: int = 18) -> list[list[dict]]:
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


def quebrar_linha(texto: str, limite: int = 42) -> str:
    """Quebra em 2 linhas perto do meio, preferindo logo depois de uma pontuação."""
    if len(texto) <= limite:
        return texto
    meio = len(texto) // 2
    espacos = [m.start() for m in re.finditer(" ", texto)]
    if not espacos:
        return texto
    pontuados = [i for i in espacos if texto[i - 1] in ",;:.!?" and abs(i - meio) <= len(texto) * 0.22]
    corte = min(pontuados or espacos, key=lambda i: abs(i - meio))
    return texto[:corte] + "\n" + texto[corte + 1:]


def esc_ass(t: str) -> str:
    return t.replace("\\", "\\\\").replace("{", "(").replace("}", ")").replace("\n", "\\N")


def fonte_legenda() -> tuple[str, str | None]:
    if (FONTES_DIR / "Outfit-Bold.ttf").exists():
        return "Outfit", str(FONTES_DIR)
    return "Inter", None


def gerar_ass(palavras: list[dict], w: int, h: int, estilo: str, destino: Path, fim_total: float | None = None) -> None:
    vertical = h > w
    if estilo == "auto":
        estilo = "palavra" if vertical else "frase"
    fonte, _ = fonte_legenda()
    if vertical:
        tam, borda, margem = round(h * 0.043), 6, round(h * 0.28)
    else:
        tam, borda, margem = round(h * 0.048), 3, round(h * 0.065)
    cab = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Padrao,{fonte},{tam},&H00FFFFFF,&H0000D7FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,{borda},1,2,{round(w*0.08)},{round(w*0.08)},{margem},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    linhas = []
    if estilo == "palavra":
        blocos = blocos_palavra(palavras)
        for bi, b in enumerate(blocos):
            prox = blocos[bi + 1][0]["ini"] if bi + 1 < len(blocos) else (fim_total or b[-1]["fim"] + 0.4)
            fim_bloco = min(b[-1]["fim"] + 0.35, prox)
            for k, p in enumerate(b):
                ini = p["ini"]
                fim = b[k + 1]["ini"] if k + 1 < len(b) else fim_bloco
                if fim <= ini:
                    continue
                txt = " ".join(
                    ("{\\c&H0000D7FF&}" + esc_ass(x["texto"].upper()) + "{\\c&H00FFFFFF&}") if i == k else esc_ass(x["texto"].upper())
                    for i, x in enumerate(b)
                )
                linhas.append(f"Dialogue: 0,{t_ass(ini)},{t_ass(fim)},Padrao,,0,0,0,,{txt}")
    else:
        blocos = blocos_frase(palavras)
        for bi, b in enumerate(blocos):
            ini = b[0]["ini"]
            prox = blocos[bi + 1][0]["ini"] if bi + 1 < len(blocos) else (fim_total or b[-1]["fim"] + 0.6)
            fim = min(b[-1]["fim"] + 0.5, prox)
            txt = esc_ass(quebrar_linha(" ".join(x["texto"] for x in b)))
            linhas.append(f"Dialogue: 0,{t_ass(ini)},{t_ass(fim)},Padrao,,0,0,0,,{txt}")
    destino.write_text(cab + "\n".join(linhas) + "\n", encoding="utf-8")


def gerar_srt(palavras: list[dict], destino: Path) -> None:
    blocos = blocos_frase(palavras)
    out = []
    for i, b in enumerate(blocos, 1):
        prox = blocos[i][0]["ini"] if i < len(blocos) else b[-1]["fim"] + 0.6
        fim = min(b[-1]["fim"] + 0.5, prox)
        out.append(f"{i}\n{t_srt(b[0]['ini'])} --> {t_srt(fim)}\n{quebrar_linha(' '.join(x['texto'] for x in b))}\n")
    destino.write_text("\n".join(out), encoding="utf-8")


def transcrever_whisper(audio: Path, modelo: str = "small") -> list[dict]:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        falhar("faster-whisper não instalado. Rode: bash .claude/squad/instalar.sh legendas-whisper")
    log(f"transcrevendo com faster-whisper ({modelo}, CPU)... o modelo é baixado do huggingface.co na 1a vez")
    m = WhisperModel(modelo, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(str(audio), language="pt", word_timestamps=True, vad_filter=True)
    palavras = []
    for s in segs:
        for wd in s.words or []:
            t = wd.word.strip()
            if t:
                palavras.append({"texto": t, "ini": round(wd.start, 3), "fim": round(wd.end, 3)})
    return palavras


def ler_srt(path: Path) -> list[dict]:
    """Converte um SRT em 'palavras' (tempo espalhado dentro de cada legenda)."""
    txt = path.read_text(encoding="utf-8-sig")
    palavras = []
    for bloco in re.split(r"\n\s*\n", txt.strip()):
        linhas = bloco.strip().splitlines()
        tempo = next((l for l in linhas if "-->" in l), None)
        if not tempo:
            continue
        a, b = [x.strip().replace(",", ".") for x in tempo.split("-->")]

        def seg(x):
            h, m, s = x.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)

        corpo = " ".join(linhas[linhas.index(tempo) + 1:])
        palavras += distribuir(corpo.split(), seg(a), seg(b))
    return palavras


# --------------------------------------------------------------------------------------
# visuais


def achar_chromium() -> str | None:
    for var in ("ESTUDIO_CHROME", "CHROME_BIN", "CHROME_PATH", "PUPPETEER_EXECUTABLE_PATH", "HYPERFRAMES_BROWSER_PATH"):
        v = os.environ.get(var)
        if v and Path(v).exists():
            return v
    for nome in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "chrome"):
        p = shutil.which(nome)
        if p:
            return p
    padroes = ["/opt/pw-browsers/chromium-*/chrome-linux*/chrome",
               str(Path.home() / ".cache/ms-playwright/chromium-*/chrome-linux*/chrome"),
               str(Path.home() / "Library/Caches/ms-playwright/chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium")]
    import glob
    for pad in padroes:
        achados = sorted(glob.glob(pad))
        if achados:
            return achados[-1]
    mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    return mac if Path(mac).exists() else None


def css_fontes() -> str:
    regras = []
    for familia, arq, peso_css in [("Outfit", "Outfit-Bold.ttf", 800), ("Outfit", "Outfit-Regular.ttf", 400),
                                   ("Big Shoulders", "BigShoulders-Bold.ttf", 800),
                                   ("Work Sans", "WorkSans-Bold.ttf", 700), ("Work Sans", "WorkSans-Regular.ttf", 400),
                                   ("Lora", "Lora-Italic.ttf", 400), ("Young Serif", "YoungSerif-Regular.ttf", 400)]:
        p = FONTES_DIR / arq
        if p.exists():
            estilo = "italic" if "Italic" in arq else "normal"
            regras.append(f"@font-face{{font-family:'{familia}';src:url('{p.as_uri()}');font-weight:{peso_css};font-style:{estilo};}}")
    return "\n".join(regras)


def tema_css(nome: str, cores: dict | None = None) -> str:
    t = dict(TEMAS.get(nome or "escuro", TEMAS["escuro"]))
    t.update({k: v for k, v in (cores or {}).items() if k in t})
    return ";".join(f"--{k}:{v}" for k, v in t.items())


def screenshot_html(html_path: Path, w: int, h: int, saida: Path, escala: int = 2) -> bool:
    chrome = achar_chromium()
    if not chrome:
        return False
    with tempfile.TemporaryDirectory() as perfil:
        cmd = [chrome]
        if "headless_shell" not in chrome and "headless-shell" not in chrome:
            cmd.append("--headless=new")
        cmd += ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--disable-dev-shm-usage", "--no-first-run",
                "--mute-audio", "--allow-file-access-from-files", f"--user-data-dir={perfil}",
                f"--window-size={w},{h}", f"--force-device-scale-factor={escala}", "--virtual-time-budget=4000",
                f"--screenshot={saida}", html_path.resolve().as_uri()]
        r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=120)
    if r.returncode != 0 or not saida.exists():
        log("chromium falhou ao renderizar o HTML: " + r.stderr[-800:])
        return False
    rw, rh = dimensoes(saida)
    if (rw, rh) != (w * escala, h * escala):  # garante o tamanho exato
        tmp = saida.with_suffix(".tmp.png")
        ffmpeg("-i", saida, "-vf", f"scale={w * escala}:{h * escala}:force_original_aspect_ratio=increase,crop={w * escala}:{h * escala}", tmp)
        tmp.replace(saida)
    return True


def conteudo_cartela(v: dict) -> tuple[str, str]:
    e = lambda s: html.escape(str(s or ""))  # noqa: E731
    layout = v.get("layout") or ("lista" if v.get("itens") else "numero" if v.get("numero") else "titulo")
    kicker = f'<div class="kicker">{e(v.get("kicker"))}</div>' if v.get("kicker") else ""
    if layout == "numero":
        corpo = f'{kicker}<div class="numero">{e(v.get("numero") or v.get("titulo"))}</div><div class="rotulo">{e(v.get("texto"))}</div>'
    elif layout == "citacao":
        autor = f'<div class="autor">{e(v.get("texto"))}</div>' if v.get("texto") else ""
        corpo = f'<div class="aspas">“</div><div class="citacao">{e(v.get("titulo"))}</div>{autor}'
    elif layout == "lista":
        itens = "".join(f"<li>{e(i)}</li>" for i in (v.get("itens") or [])[:5])
        corpo = f'{kicker}<div class="titulo pequeno">{e(v.get("titulo"))}</div><ul class="itens">{itens}</ul>'
    elif layout == "capitulo":
        corpo = f'<div class="kicker">{e(v.get("kicker") or "CAPÍTULO")}</div><div class="barra"></div><div class="titulo">{e(v.get("titulo"))}</div>'
    else:
        layout = "titulo"
        sub = f'<div class="texto">{e(v.get("texto"))}</div>' if v.get("texto") else ""
        corpo = f'{kicker}<div class="titulo">{e(v.get("titulo"))}</div>{sub}'
    return layout, corpo


def montar_html(modelo: str, **campos) -> str:
    tpl = string.Template((MODELOS / modelo).read_text(encoding="utf-8"))
    return tpl.safe_substitute(fontes=css_fontes(), **campos)


def cartela_fallback(v: dict, w: int, h: int, saida: Path, tema: str) -> None:
    """Sem Chromium: fundo liso + texto com drawtext."""
    cores = TEMAS.get(tema, TEMAS["escuro"])
    with tempfile.TemporaryDirectory() as tmpd:
        txt = Path(tmpd) / "t.txt"
        txt.write_text(quebrar_linha(str(v.get("numero") or v.get("titulo") or ""), 24), encoding="utf-8")
        fonte = (rodar(["fc-match", "-f", "%{file}", "sans:bold"]) if shutil.which("fc-match") else "").strip()
        dt = f"drawtext=textfile={txt}:fontcolor={cores['texto']}:fontsize={round(min(w, h) * 0.18)}:x=(w-text_w)/2:y=(h-text_h)/2"
        if fonte:
            dt += f":fontfile={fonte}"
        ffmpeg("-f", "lavfi", "-i", f"color=c={cores['fundo']}:s={w * 2}x{h * 2}", "-vf", dt, "-frames:v", 1, saida)


def render_cartela(v: dict, w: int, h: int, saida: Path, tema: str = "escuro", cores: dict | None = None) -> None:
    layout, corpo = conteudo_cartela(v)
    vertical = "vertical" if h > w else "horizontal"
    doc = montar_html("cartela.html", tema=tema_css(v.get("tema") or tema, v.get("cores") or cores),
                      layout=layout, orientacao=vertical, conteudo=corpo)
    with tempfile.TemporaryDirectory() as tmpd:
        p = Path(tmpd) / "cartela.html"
        p.write_text(doc, encoding="utf-8")
        if not screenshot_html(p, w, h, saida):
            log("aviso: sem Chromium, usando cartela simples do ffmpeg")
            cartela_fallback(v, w, h, saida, v.get("tema") or tema)


def preparar_quadro(img: Path, w: int, h: int, modo: str, saida: Path, escala: int = 2) -> None:
    W, H = w * escala, h * escala
    if modo == "auto":
        iw, ih = dimensoes(img)
        modo = "cobrir" if abs((iw / ih) - (w / h)) / (w / h) < 0.2 else "desfoque"
    if modo == "cobrir":
        ffmpeg("-i", img, "-vf", f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1", "-frames:v", 1, saida)
    else:
        fc = (f"[0:v]split=2[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=sigma=40,"
              f"eq=brightness=-0.10[fundo];[b]scale={W}:{H}:force_original_aspect_ratio=decrease[frente];"
              f"[fundo][frente]overlay=(W-w)/2:(H-h)/2,setsar=1")
        ffmpeg("-i", img, "-filter_complex", fc, "-frames:v", 1, saida)


def filtro_fade(dur: float, fade: float) -> str:
    if fade <= 0 or dur < fade * 3:
        return ""
    return f",fade=t=in:st=0:d={fade:.2f},fade=t=out:st={dur - fade:.3f}:d={fade:.2f}"


ENCODE_INTER = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def clipe_imagem(quadro: Path, w: int, h: int, n: int, movimento: str, saida: Path, fade: float, intensidade: float = 0.12) -> None:
    z0, z1 = {"zoom-in": (1.0, 1 + intensidade), "zoom-out": (1 + intensidade, 1.0), "parado": (1.0, 1.0),
              "pan-direita": (1.1, 1.1), "pan-esquerda": (1.1, 1.1)}.get(movimento, (1.0, 1 + intensidade))
    x = "iw/2-(iw/zoom/2)"
    if movimento == "pan-direita":
        x = f"(iw-iw/zoom)*on/{n}"
    elif movimento == "pan-esquerda":
        x = f"(iw-iw/zoom)*(1-on/{n})"
    z = f"{z0}+({z1 - z0:.4f})*on/{n}"
    vf = f"zoompan=z='{z}':x='{x}':y='ih/2-(ih/zoom/2)':d={n}:s={w}x{h}:fps={FPS},setsar=1,format=yuv420p" + filtro_fade(n / FPS, fade)
    ffmpeg("-i", quadro, "-vf", vf, "-frames:v", n, *ENCODE_INTER, "-an", saida)


def clipe_video(src: Path, w: int, h: int, n: int, modo: str, inicio: float, saida: Path, fade: float) -> None:
    if modo == "auto":
        iw, ih = dimensoes(src)
        modo = "cobrir" if abs((iw / ih) - (w / h)) / (w / h) < 0.2 else "desfoque"
    if modo == "cobrir":
        fc = f"[0:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    else:
        fc = (f"[0:v]split=2[a][b];[a]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},gblur=sigma=30,"
              f"eq=brightness=-0.10[fundo];[b]scale={w}:{h}:force_original_aspect_ratio=decrease[frente];"
              f"[fundo][frente]overlay=(W-w)/2:(H-h)/2")
    fc += f",fps={FPS},setsar=1,format=yuv420p" + filtro_fade(n / FPS, fade) + "[v]"
    ffmpeg("-stream_loop", -1, "-ss", f"{inicio:.3f}", "-i", src, "-filter_complex", fc, "-map", "[v]",
           "-frames:v", n, *ENCODE_INTER, "-an", saida)


# --------------------------------------------------------------------------------------
# projeto


def carregar_projeto(path: Path) -> dict:
    try:
        p = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        falhar(f"projeto JSON inválido ({path}): {e}")
    if not p.get("cenas"):
        falhar("o projeto não tem 'cenas'")
    return p


def resolver(base: Path, arq: str | None) -> Path | None:
    if not arq:
        return None
    p = Path(os.path.expanduser(arq))
    return p if p.is_absolute() else (base / p)


def produzir(projeto_path: Path, formatos: list[str] | None, rascunho: bool, saida_dir: Path | None) -> list[Path]:
    projeto_path = projeto_path.resolve()
    base = projeto_path.parent
    proj = carregar_projeto(projeto_path)
    titulo = proj.get("titulo") or projeto_path.stem
    nome = slug(proj.get("arquivo") or titulo)
    formatos = formatos or proj.get("formatos") or ["16:9"]
    if isinstance(formatos, str):
        formatos = [formatos]
    for f in formatos:
        if f not in FORMATOS:
            falhar(f"formato desconhecido {f} (use {', '.join(FORMATOS)})")
    trab = base / ".estudio" / nome
    (trab / "audio").mkdir(parents=True, exist_ok=True)
    saida_dir = (saida_dir or (base / "saida")).resolve()
    saida_dir.mkdir(parents=True, exist_ok=True)
    tema = proj.get("tema", "escuro")
    cores = proj.get("cores")
    voz_cfg = proj.get("voz") or {}
    leg_cfg = proj.get("legendas") or {}
    pausa = float(proj.get("pausa_entre_cenas", 0.35))
    entrada = float(proj.get("respiro_inicial", 0.25))
    cauda = float(proj.get("respiro_final", 0.8))
    fade = float(proj.get("fade", 0.25)) if proj.get("transicao", "fade") == "fade" else 0.0
    cenas = proj["cenas"]

    # 1) narração, cena a cena (com cache)
    narr = Narrador(voz_cfg.get("motor", "auto"), voz_cfg.get("voz"), voz_cfg.get("velocidade", 1.0))
    t0 = time.time()
    pcm_total, palavras_total, tempos = [], [], []
    t = 0.0
    for i, c in enumerate(cenas):
        texto = (c.get("narracao") or "").strip()
        ini_cena = t
        lead = entrada if i == 0 else 0.0
        if texto:
            wav = trab / "audio" / f"cena{i:03d}.wav"
            palavras = narr.narrar(texto, wav)
            pcm, _ = ler_wav(wav)
            d_fala = len(pcm) / 2 / TAXA
        else:
            pcm, palavras, d_fala = b"", [], 0.0
        d = lead + d_fala + (pausa if texto else 0.0)
        if i == len(cenas) - 1:
            d += cauda
        d = max(d, float(c.get("duracao") or 0), 1.0)
        pcm_total.append(silencio(lead) + pcm + silencio(d - lead - d_fala))
        for p in palavras:
            palavras_total.append({"texto": p["texto"], "ini": round(ini_cena + lead + p["ini"], 3), "fim": round(ini_cena + lead + p["fim"], 3)})
        tempos.append((ini_cena, ini_cena + d))
        t += d
    total = t
    narracao_wav = trab / "narracao.wav"
    escrever_wav_mono(narracao_wav, b"".join(pcm_total), TAXA)
    (trab / "narracao.json").write_text(json.dumps({"motor": narr.motor, "palavras": palavras_total}, ensure_ascii=False), encoding="utf-8")
    log(f"narração pronta: {t_cap(total)} ({total:.1f}s) em {time.time() - t0:.0f}s")

    # 2) áudio final (trilha opcional com ducking + loudness de -14 LUFS, padrão do YouTube)
    audio_final = trab / "audio_final.m4a"
    musica = proj.get("musica") or {}
    trilha = resolver(base, musica.get("arquivo"))
    if trilha and trilha.exists():
        vol = float(musica.get("volume", 0.12))
        mix = trab / "mix.wav"
        fc = (f"[1:a]aresample={TAXA},volume={vol},afade=t=in:st=0:d=1.5,afade=t=out:st={max(0, total - 3):.2f}:d=3[m];"
              f"[0:a]asplit=2[n1][n2];[m][n1]sidechaincompress=threshold=0.04:ratio=8:attack=20:release=450[duck];"
              f"[n2][duck]amix=inputs=2:duration=first:normalize=0[a]")
        ffmpeg("-i", narracao_wav, "-stream_loop", -1, "-i", trilha, "-filter_complex", fc, "-map", "[a]",
               "-t", f"{total:.3f}", "-ar", TAXA, "-c:a", "pcm_s16le", mix)
        masterizar(mix, audio_final)
    else:
        if trilha:
            log(f"aviso: trilha não encontrada ({trilha}), seguindo sem música")
        masterizar(narracao_wav, audio_final)

    # 3) capítulos (YouTube) e SRT
    caps = [(tempos[i][0], c["capitulo"]) for i, c in enumerate(cenas) if c.get("capitulo")]
    saidas = []
    if caps:
        if caps[0][0] > 0.5:
            caps.insert(0, (0.0, "Introdução"))
        capf = saida_dir / f"{nome}_capitulos.txt"
        capf.write_text("\n".join(f"{t_cap(a)} {n}" for a, n in [(0.0, caps[0][1])] + caps[1:]) + "\n", encoding="utf-8")
        if len(caps) < 3:
            log("aviso: o YouTube só mostra capítulos com 3 ou mais marcações de pelo menos 10 s")
        saidas.append(capf)
    srt = saida_dir / f"{nome}.srt"
    gerar_srt(palavras_total, srt)
    saidas.append(srt)

    # 4) visuais e montagem por formato
    for fmt in formatos:
        w, h = FORMATOS[fmt]
        if rascunho:
            w, h = w // 2, h // 2
        tag = fmt.replace(":", "x") + ("_rascunho" if rascunho else "")
        pasta = trab / tag
        pasta.mkdir(exist_ok=True)
        lista = []
        quadros_acum = 0
        for i, c in enumerate(cenas):
            fim_q = round(tempos[i][1] * FPS)
            n = max(1, fim_q - quadros_acum)
            quadros_acum = fim_q
            v = dict(c.get("visual") or {"tipo": "cartela", "titulo": c.get("titulo") or ""})
            tipo = v.get("tipo", "cartela")
            src = resolver(base, v.get("arquivo"))
            if v.get(f"arquivo_{tag.split('_')[0]}"):
                src = resolver(base, v.get(f"arquivo_{tag.split('_')[0]}"))
            mtime = src.stat().st_mtime if src and src.exists() else 0
            if tipo == "cartela":
                mtime = (MODELOS / "cartela.html").stat().st_mtime
            chave = hash_curto(json.dumps(v, sort_keys=True, ensure_ascii=False), n, w, h, fade, tema, json.dumps(cores), mtime)
            clipe = pasta / f"cena{i:03d}_{chave}.mp4"
            lista.append(clipe)
            if clipe.exists():
                continue
            for velho in pasta.glob(f"cena{i:03d}_*.mp4"):
                velho.unlink()
            movimento = v.get("movimento") or ("zoom-in" if i % 2 == 0 else "zoom-out")
            if tipo in ("imagem", "html", "cartela"):
                with tempfile.TemporaryDirectory() as tmpd:
                    quadro = Path(tmpd) / "quadro.png"
                    if tipo == "imagem":
                        if not (src and src.exists()):
                            falhar(f"cena {i + 1}: imagem não encontrada: {v.get('arquivo')}")
                        preparar_quadro(src, w, h, v.get("enquadramento", "auto"), quadro)
                        intensidade = float(v.get("intensidade", 0.12))
                    elif tipo == "html":
                        if not (src and src.exists()):
                            falhar(f"cena {i + 1}: HTML não encontrado: {v.get('arquivo')}")
                        if not screenshot_html(src, w, h, quadro):
                            falhar("precisa de um Chromium para cenas HTML (instale o Chrome ou o Playwright)")
                        intensidade = float(v.get("intensidade", 0.04))
                    else:
                        render_cartela(v, w, h, quadro, tema, cores)
                        intensidade = float(v.get("intensidade", 0.04))
                        if not v.get("movimento"):
                            movimento = "zoom-in"
                    clipe_imagem(quadro, w, h, n, movimento, clipe, fade, intensidade)
            elif tipo == "video":
                if not (src and src.exists()):
                    falhar(f"cena {i + 1}: vídeo não encontrado: {v.get('arquivo')}")
                clipe_video(src, w, h, n, v.get("enquadramento", "auto"), float(v.get("inicio", 0)), clipe, fade)
            else:
                falhar(f"cena {i + 1}: tipo de visual desconhecido '{tipo}' (use cartela, imagem, video ou html)")
            log(f"[{fmt}] cena {i + 1}/{len(cenas)} pronta ({n / FPS:.1f}s, {tipo})")
        concat = pasta / "lista.txt"
        concat.write_text("".join(f"file '{p.name}'\n" for p in lista), encoding="utf-8")
        visual = pasta / "visual.mp4"
        ffmpeg("-f", "concat", "-safe", 0, "-i", concat.name, "-c", "copy", visual.name, cwd=pasta)
        final = saida_dir / f"{nome}_{tag}.mp4"
        queimar = leg_cfg.get("queimar", True)
        if queimar:
            ass = pasta / "legendas.ass"
            gerar_ass(palavras_total, w, h, leg_cfg.get("estilo", "auto"), ass, total)
            _, fontsdir = fonte_legenda()
            filtro = "ass=legendas.ass" + (f":fontsdir={fontsdir}" if fontsdir and ":" not in fontsdir else "")
            ffmpeg("-i", visual.name, "-i", audio_final, "-vf", filtro, "-map", "0:v", "-map", "1:a",
                   "-c:v", "libx264", "-preset", "ultrafast" if rascunho else "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                   "-c:a", "copy", "-shortest", "-movflags", "+faststart", final, cwd=pasta)
        else:
            ffmpeg("-i", visual.name, "-i", audio_final, "-map", "0:v", "-map", "1:a", "-c", "copy",
                   "-shortest", "-movflags", "+faststart", final, cwd=pasta)
        log(f"pronto: {final} ({t_cap(duracao(final))})")
        saidas.insert(0, final)
    creditos = base / "midia" / "creditos.txt"
    if creditos.exists():
        log(f"lembrete: copie os créditos de {creditos} para a descrição do vídeo")
    return saidas


# --------------------------------------------------------------------------------------
# busca de mídia livre (Wikimedia sem chave; Pexels e Pixabay com chave grátis)


def buscar_wikimedia(q: str, tipo: str, n: int) -> list[dict]:
    filtro = "filetype:bitmap" if tipo == "imagem" else "filetype:video"
    params = {"action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
              "gsrsearch": f"{q} {filtro}", "gsrlimit": max(n * 2, 6), "prop": "imageinfo",
              "iiprop": "url|extmetadata|mime|size", "iiurlwidth": 1920}
    d = get_json("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params))
    out = []
    for pg in sorted((d.get("query") or {}).get("pages", {}).values(), key=lambda x: x.get("index", 0)):
        info = (pg.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata") or {}
        lic = (meta.get("LicenseShortName") or {}).get("value", "?")
        autor = re.sub(r"<[^>]+>", "", (meta.get("Artist") or {}).get("value", "?")).strip()
        url = info.get("thumburl") if tipo == "imagem" else info.get("url")
        if url:
            out.append({"url": url, "fonte": "Wikimedia Commons", "autor": autor, "licenca": lic,
                        "pagina": info.get("descriptionurl", ""), "ext": Path(urllib.parse.urlparse(url).path).suffix or ".jpg"})
        if len(out) >= n:
            break
    return out


def buscar_pexels(q: str, tipo: str, n: int, orientacao: str) -> list[dict]:
    chave = os.environ.get("PEXELS_API_KEY")
    if not chave:
        falhar("defina PEXELS_API_KEY (chave grátis em pexels.com/api)")
    orient = "portrait" if orientacao == "vertical" else "landscape"
    if tipo == "imagem":
        d = get_json(f"https://api.pexels.com/v1/search?query={urllib.parse.quote(q)}&per_page={n}&orientation={orient}", {"Authorization": chave})
        return [{"url": f["src"]["large2x"], "fonte": "Pexels", "autor": f.get("photographer", "?"), "licenca": "Licença Pexels",
                 "pagina": f.get("url", ""), "ext": ".jpg"} for f in d.get("photos", [])[:n]]
    d = get_json(f"https://api.pexels.com/videos/search?query={urllib.parse.quote(q)}&per_page={n}&orientation={orient}", {"Authorization": chave})
    out = []
    for vdo in d.get("videos", [])[:n]:
        arqs = sorted([f for f in vdo.get("video_files", []) if f.get("width")], key=lambda f: abs(f["width"] - 1920))
        if arqs:
            out.append({"url": arqs[0]["link"], "fonte": "Pexels", "autor": (vdo.get("user") or {}).get("name", "?"),
                        "licenca": "Licença Pexels", "pagina": vdo.get("url", ""), "ext": ".mp4"})
    return out


def buscar_pixabay(q: str, tipo: str, n: int, orientacao: str) -> list[dict]:
    chave = os.environ.get("PIXABAY_API_KEY")
    if not chave:
        falhar("defina PIXABAY_API_KEY (chave grátis em pixabay.com/api/docs)")
    n2 = max(3, n)
    if tipo == "imagem":
        orient = "vertical" if orientacao == "vertical" else "horizontal"
        d = get_json(f"https://pixabay.com/api/?key={chave}&q={urllib.parse.quote(q)}&image_type=photo&orientation={orient}&per_page={n2}&lang=pt")
        return [{"url": h["largeImageURL"], "fonte": "Pixabay", "autor": h.get("user", "?"), "licenca": "Licença Pixabay",
                 "pagina": h.get("pageURL", ""), "ext": ".jpg"} for h in d.get("hits", [])[:n]]
    d = get_json(f"https://pixabay.com/api/videos/?key={chave}&q={urllib.parse.quote(q)}&per_page={n2}&lang=pt")
    out = []
    for h in d.get("hits", [])[:n]:
        vs = h.get("videos", {})
        melhor = vs.get("large") if (vs.get("large") or {}).get("url") else vs.get("medium", {})
        if melhor and melhor.get("url"):
            out.append({"url": melhor["url"], "fonte": "Pixabay", "autor": h.get("user", "?"), "licenca": "Licença Pixabay",
                        "pagina": h.get("pageURL", ""), "ext": ".mp4"})
    return out


def cmd_midia(a) -> None:
    pasta = Path(a.pasta)
    pasta.mkdir(parents=True, exist_ok=True)
    if a.fonte == "wikimedia":
        itens = buscar_wikimedia(a.busca, a.tipo, a.quantidade)
    elif a.fonte == "pexels":
        itens = buscar_pexels(a.busca, a.tipo, a.quantidade, a.orientacao)
    else:
        itens = buscar_pixabay(a.busca, a.tipo, a.quantidade, a.orientacao)
    if not itens:
        log("nada encontrado; tente outras palavras (em inglês costuma render mais resultados)")
        return
    creditos = pasta / "creditos.txt"
    with open(creditos, "a", encoding="utf-8") as cf:
        for i, it in enumerate(itens, 1):
            destino = pasta / f"{slug(a.busca)}-{a.fonte}-{i}{it['ext'][:5]}"
            baixar(it["url"], destino)
            cf.write(f"{destino.name} | {it['fonte']} | autor: {it['autor']} | licença: {it['licenca']} | {it['pagina']}\n")
            print(destino)
    log(f"créditos anotados em {creditos} (confira a licença de cada item antes de publicar)")


# --------------------------------------------------------------------------------------
# comandos


def cmd_verificar(_a) -> None:
    def ok(cond):
        return "ok " if cond else "-- "

    print(ok(shutil.which("ffmpeg")) + "ffmpeg")
    print(ok(shutil.which("ffprobe")) + "ffprobe")
    ch = achar_chromium()
    print(ok(ch) + f"chromium (cartelas e thumbnails): {ch or 'não encontrado, cartelas usam modo simples'}")
    for mod, desc in [("edge_tts", "edge-tts (voz online)"), ("kokoro_onnx", "kokoro-onnx (voz offline)"),
                      ("piper", "piper-tts (voz offline, opcional)"), ("faster_whisper", "faster-whisper (transcrição, opcional)")]:
        try:
            __import__(mod)
            print("ok " + desc)
        except Exception:
            print("-- " + desc)
    kdir = Path(os.environ.get("ESTUDIO_KOKORO_DIR") or (CACHE / "kokoro"))
    print(ok(all((kdir / n).exists() for n in KOKORO_ARQS)) + f"modelo Kokoro em {kdir}")
    print(ok(shutil.which("espeak-ng") or shutil.which("espeak")) + "espeak-ng (último recurso)")
    print(ok((FONTES_DIR / "Outfit-Bold.ttf").exists()) + "fontes extras (canvas-design/canvas-fonts)")
    print(f"python: {sys.executable}")


def cmd_vozes(_a) -> None:
    print("edge (online):")
    for v, d in VOZES_EDGE.items():
        print(f"  {v:34s} {d}")
    print("kokoro (offline):")
    for v, d in VOZES_KOKORO.items():
        print(f"  {v:34s} {d}")
    print(f"piper (offline): {PIPER_PADRAO} ou outro modelo pt_BR (.onnx)")
    print("espeak (offline, robótico): pt-br")


def cmd_narrar(a) -> None:
    texto = Path(a.arquivo).read_text(encoding="utf-8") if a.arquivo else (a.texto or "")
    if not texto.strip():
        falhar("passe --texto ou --arquivo")
    saida = Path(a.saida)
    saida.parent.mkdir(parents=True, exist_ok=True)
    narr = Narrador(a.motor, a.voz, a.velocidade)
    wav = saida.with_suffix(".wav")
    palavras = narr.narrar(texto, wav)
    if saida.suffix.lower() != ".wav":
        ffmpeg("-i", wav, saida)
        wav.unlink()
    meta = saida.with_suffix(".json")
    meta.write_text(json.dumps({"motor": narr.motor, "palavras": palavras}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(saida)
    print(meta)


def cmd_legendas(a) -> None:
    if a.tempos:
        palavras = json.loads(Path(a.tempos).read_text(encoding="utf-8"))["palavras"]
    elif a.srt:
        palavras = ler_srt(Path(a.srt))
    elif a.audio:
        palavras = transcrever_whisper(Path(a.audio), a.modelo)
    else:
        falhar("passe --tempos (json do narrar), --srt ou --audio (transcreve com faster-whisper)")
    w, h = FORMATOS[a.formato]
    saida = Path(a.saida)
    if saida.suffix.lower() == ".srt":
        gerar_srt(palavras, saida)
    else:
        gerar_ass(palavras, w, h, a.estilo, saida)
        gerar_srt(palavras, saida.with_suffix(".srt"))
        print(saida.with_suffix(".srt"))
    print(saida)


def cmd_cartela(a) -> None:
    w, h = FORMATOS[a.formato]
    v = {"titulo": a.titulo, "texto": a.texto, "kicker": a.kicker, "numero": a.numero, "layout": a.layout,
         "itens": a.item or None}
    saida = Path(a.saida)
    with tempfile.TemporaryDirectory() as tmpd:
        png = Path(tmpd) / "c.png"
        render_cartela(v, w, h, png, a.tema)
        ffmpeg("-i", png, "-vf", f"scale={w}:{h}", saida)
    print(saida)


def cmd_thumb(a) -> None:
    w, h = 1280, 720
    e = html.escape
    titulo = e(a.titulo)
    if a.destaque and a.destaque in a.titulo:
        titulo = titulo.replace(e(a.destaque), f'<span class="destaque">{e(a.destaque)}</span>', 1)
    fundo = ""
    if a.imagem:
        fundo = f'<img class="foto" src="{Path(a.imagem).resolve().as_uri()}">'
    doc = montar_html("thumbnail.html", tema=tema_css(a.tema), titulo=titulo, fundo=fundo,
                      selo=f'<div class="selo">{e(a.selo)}</div>' if a.selo else "",
                      lado="com-foto" if a.imagem else "sem-foto")
    saida = Path(a.saida)
    with tempfile.TemporaryDirectory() as tmpd:
        p, png = Path(tmpd) / "thumb.html", Path(tmpd) / "thumb.png"
        p.write_text(doc, encoding="utf-8")
        if not screenshot_html(p, w, h, png, escala=1):
            falhar("thumbnails precisam de um Chromium (Chrome, Chromium ou Playwright)")
        args = ["-q:v", 2] if saida.suffix.lower() in (".jpg", ".jpeg") else []
        ffmpeg("-i", png, *args, saida)
    tam = saida.stat().st_size / 1e6
    print(saida)
    if tam > 2:
        log(f"aviso: {tam:.1f} MB; o YouTube aceita até 2 MB (salve como .jpg)")


def cmd_produzir(a) -> None:
    formatos = a.formatos.split(",") if a.formatos else None
    for p in produzir(Path(a.projeto), formatos, a.rascunho, Path(a.saida) if a.saida else None):
        print(p)


def cmd_vertical(a) -> None:
    src = Path(a.entrada).resolve()
    saida = Path(a.saida).resolve()
    w, h = FORMATOS["9:16"]
    with tempfile.TemporaryDirectory() as tmpd:
        tmp = Path(tmpd)
        corte = tmp / "corte.mp4"
        rng = ["-ss", f"{a.inicio}"] + (["-to", f"{a.fim}"] if a.fim else [])
        ffmpeg(*rng, "-i", src, "-c:v", "libx264", "-preset", "veryfast", "-crf", 16, "-c:a", "aac", "-b:a", "192k", corte)
        n = round(duracao(corte) * FPS)
        base = tmp / "base.mp4"
        clipe_video(corte, w, h, n, a.modo, 0.0, base, 0.0)
        filtros = []
        if a.legendas and a.legendas != "nenhuma":
            if a.legendas == "auto":
                wav = tmp / "a.wav"
                ffmpeg("-i", corte, "-ac", 1, "-ar", 16000, wav)
                palavras = transcrever_whisper(wav, a.modelo)
            else:
                palavras = ler_srt(Path(a.legendas))
            gerar_ass(palavras, w, h, "palavra", tmp / "leg.ass")
            filtros.append("ass=leg.ass")
        if a.titulo:
            tt = tmp / "titulo.txt"
            tt.write_text(quebrar_linha(a.titulo, 22), encoding="utf-8")
            fonte = (rodar(["fc-match", "-f", "%{file}", "sans:bold"]) if shutil.which("fc-match") else "").strip()
            dt = f"drawtext=textfile=titulo.txt:fontcolor=white:fontsize=72:borderw=6:bordercolor=black:x=(w-text_w)/2:y=h*0.10:line_spacing=12"
            if fonte:
                dt += f":fontfile={fonte}"
            filtros.append(dt)
        vf = ["-vf", ",".join(filtros)] if filtros else []
        audio = ["-map", "1:a", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k"] if tem_audio(corte) else []
        ffmpeg("-i", base.name, "-i", corte.name, "-map", "0:v", *audio, *vf, "-c:v", "libx264", "-preset", "medium", "-crf", 20,
               "-pix_fmt", "yuv420p", "-shortest", "-movflags", "+faststart", saida, cwd=tmp)
    print(saida)


TEXTO_TESTE = "Olá! Este é o estúdio de vídeo grátis, com voz e legendas em português."


def cmd_teste(a) -> None:
    pasta = Path(a.pasta or tempfile.mkdtemp(prefix="estudio-teste-")).resolve()
    pasta.mkdir(parents=True, exist_ok=True)
    proj = {
        "titulo": "Teste do estúdio",
        "formatos": ["16:9", "9:16"],
        "voz": {"motor": a.motor, "voz": "pt-BR-AntonioNeural"},
        "tema": "escuro",
        "respiro_final": 0.3,
        "cenas": [
            {"narracao": TEXTO_TESTE,
             "visual": {"tipo": "cartela", "kicker": "TESTE", "titulo": "Estúdio de vídeo grátis", "texto": "Roteiro, voz, legendas e montagem"}},
        ],
    }
    pj = pasta / "projeto.json"
    pj.write_text(json.dumps(proj, ensure_ascii=False, indent=2), encoding="utf-8")
    saidas = produzir(pj, None, a.rascunho, None)
    for s in saidas:
        if s.suffix == ".mp4":
            d = duracao(s)
            w, h = dimensoes(s)
            print(f"{s}  {w}x{h}  {d:.1f}s  áudio={'sim' if tem_audio(s) else 'NÃO'}")
            if not (3.0 <= d <= 12.0 and tem_audio(s)):
                falhar("teste reprovado: duração ou áudio fora do esperado")
    print("teste ok")


PIPER_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/"


def cmd_baixar_modelos(a) -> None:
    modelo, vozes = garantir_kokoro()
    print(modelo)
    print(vozes)
    if a.piper:
        pasta = Path(os.environ.get("ESTUDIO_PIPER_DIR") or (CACHE / "piper"))
        for nome in (f"{PIPER_PADRAO}.onnx", f"{PIPER_PADRAO}.onnx.json"):
            alvo = pasta / nome
            if not alvo.exists():
                log(f"baixando {nome} do huggingface.co...")
                baixar(PIPER_URL + nome, alvo)
            print(alvo)


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="estudio", description="Estúdio de vídeo grátis em português (ffmpeg + vozes livres).")
    sub = ap.add_subparsers(dest="cmd", required=True)

    sub.add_parser("verificar", help="mostra o que está instalado").set_defaults(fn=cmd_verificar)
    sub.add_parser("vozes", help="lista as vozes pt-BR de cada motor").set_defaults(fn=cmd_vozes)

    p = sub.add_parser("narrar", help="texto -> áudio narrado + tempos de cada palavra (.json)")
    p.add_argument("--texto")
    p.add_argument("--arquivo", help="arquivo .txt com o texto")
    p.add_argument("--saida", required=True, help="narracao.wav ou .mp3")
    p.add_argument("--motor", default="auto", help="auto, edge, kokoro, piper ou espeak")
    p.add_argument("--voz")
    p.add_argument("--velocidade", type=float, default=1.0)
    p.set_defaults(fn=cmd_narrar)

    p = sub.add_parser("legendas", help="gera legendas .ass (queimar) e .srt (upload)")
    p.add_argument("--tempos", help="json gerado pelo narrar")
    p.add_argument("--srt", help="SRT existente")
    p.add_argument("--audio", help="transcreve este áudio com faster-whisper")
    p.add_argument("--modelo", default="small", help="modelo do whisper (tiny, base, small, medium)")
    p.add_argument("--formato", default="16:9", choices=list(FORMATOS))
    p.add_argument("--estilo", default="auto", choices=["auto", "frase", "palavra"])
    p.add_argument("--saida", required=True)
    p.set_defaults(fn=cmd_legendas)

    p = sub.add_parser("cartela", help="gera uma cartela PNG (título, número, citação, lista, capítulo)")
    p.add_argument("--titulo", default="")
    p.add_argument("--texto")
    p.add_argument("--kicker")
    p.add_argument("--numero")
    p.add_argument("--item", action="append", help="item de lista (repita)")
    p.add_argument("--layout", choices=["titulo", "numero", "citacao", "lista", "capitulo"])
    p.add_argument("--tema", default="escuro", choices=list(TEMAS))
    p.add_argument("--formato", default="16:9", choices=list(FORMATOS))
    p.add_argument("--saida", required=True)
    p.set_defaults(fn=cmd_cartela)

    p = sub.add_parser("thumb", help="thumbnail 1280x720 para o YouTube")
    p.add_argument("--titulo", required=True, help="3 a 5 palavras funcionam melhor")
    p.add_argument("--destaque", help="palavra do título que ganha a cor de destaque")
    p.add_argument("--imagem", help="foto de fundo (opcional)")
    p.add_argument("--selo", help="etiqueta pequena no canto (opcional)")
    p.add_argument("--tema", default="escuro", choices=list(TEMAS))
    p.add_argument("--saida", required=True, help=".jpg (recomendado) ou .png")
    p.set_defaults(fn=cmd_thumb)

    p = sub.add_parser("midia", help="baixa imagens ou vídeos livres e anota os créditos")
    p.add_argument("--busca", required=True)
    p.add_argument("--fonte", default="wikimedia", choices=["wikimedia", "pexels", "pixabay"])
    p.add_argument("--tipo", default="imagem", choices=["imagem", "video"])
    p.add_argument("--quantidade", type=int, default=3)
    p.add_argument("--orientacao", default="horizontal", choices=["horizontal", "vertical"])
    p.add_argument("--pasta", default="midia")
    p.set_defaults(fn=cmd_midia)

    p = sub.add_parser("produzir", help="projeto.json -> MP4 pronto (16:9 e/ou 9:16), SRT e capítulos")
    p.add_argument("projeto")
    p.add_argument("--formatos", help="ex.: 16:9,9:16 (padrão: o do projeto)")
    p.add_argument("--rascunho", action="store_true", help="metade da resolução, encode rápido")
    p.add_argument("--saida", help="pasta de saída (padrão: saida/ ao lado do projeto)")
    p.set_defaults(fn=cmd_produzir)

    p = sub.add_parser("vertical", help="corta um trecho de vídeo horizontal e vira Short 9:16")
    p.add_argument("--entrada", required=True)
    p.add_argument("--inicio", default="0", help="segundos ou hh:mm:ss")
    p.add_argument("--fim", help="segundos ou hh:mm:ss")
    p.add_argument("--modo", default="desfoque", choices=["desfoque", "cobrir"])
    p.add_argument("--titulo", help="texto fixo no topo")
    p.add_argument("--legendas", default="nenhuma", help="nenhuma, auto (faster-whisper) ou caminho de um .srt")
    p.add_argument("--modelo", default="small")
    p.add_argument("--saida", required=True)
    p.set_defaults(fn=cmd_vertical)

    p = sub.add_parser("baixar-modelos", help="baixa o modelo de voz offline Kokoro (e Piper com --piper)")
    p.add_argument("--piper", action="store_true")
    p.set_defaults(fn=cmd_baixar_modelos)

    p = sub.add_parser("teste", help="gera um vídeo de ~5 s com narração em português nos dois formatos")
    p.add_argument("--pasta")
    p.add_argument("--motor", default="auto")
    p.add_argument("--rascunho", action="store_true")
    p.set_defaults(fn=cmd_teste)

    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
