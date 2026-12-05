# Créditos e licenças

Tudo o que foi copiado mantém a licença original ao lado (`LICENSE` ou `LICENSE.txt` dentro da pasta da skill).
Os commits abaixo são os usados na cópia e no instalador.

## Projetos copiados

| Repositório | Commit | Licença | O que foi copiado | O que mudou |
| --- | --- | --- | --- | --- |
| [anthropics/skills](https://github.com/anthropics/skills) | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 (`LICENSE.txt` em cada skill) | `docx`, `xlsx`, `pdf`, `pptx`, `canvas-design`, `theme-factory`, com scripts | Nada no conteúdo. As fontes `.ttf` da canvas-design (e os textos OFL de cada uma) saíram do git: `instalar.sh fontes` baixa do mesmo commit. Adicionados `canvas-fonts/.gitignore` e `canvas-fonts/LEIA-ME.md`. |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | `e40861cbb219ba6c93e7a190a871566a41be5913` | Apache-2.0 (`LICENSE` em cada skill) | `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, com scripts e referências | Removidos 40 arquivos de teste (`*.test.mjs`, `*.test.ts`, `*.fixture.*`, `test_*.py`). Adicionada a licença do repositório em cada skill. Texto das skills sem alteração. |
| [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | `ba0f204eabf9e9e7ecbc7ad2f14a0c4988e39745` | AGPL-3.0 (`estudio-video-gratis/referencias/openmontage/LICENSE`) | 8 guias de `skills/creative/`: `storytelling.md`, `long-form.md`, `short-form.md`, `broll-planning.md`, `stock-sourcing-usage.md`, `sound-design.md`, `video-editing.md`, `typography.md` | Copiados sem alteração, com `LEIA-ME.md` indicando a origem. Nenhum código do OpenMontage foi copiado: a skill `estudio-video-gratis` (SKILL.md, `scripts/`, `modelos/`, `referencias/roteiro.md`) e os comandos `/video-longo` e `/video-short` foram escritos do zero, inspirados no fluxo do projeto. |
| [hugohe3/ppt-master](https://github.com/hugohe3/ppt-master) | `834bbdf93b61262ef3d0db1289c3b6e1227a1634` | MIT (`ppt-master/LICENSE`, com `SPONSORS.md`) | skill `ppt-master` completa: SKILL.md, fluxos, referências, modelos e scripts | Removidos `scripts/tests` e `references/ai-image-comparison`. As bibliotecas de ícones e de sons saíram do git: `instalar.sh slides` baixa do mesmo commit. Adicionados três `.gitignore`. SKILL.md e verificação de integridade (`attribution_guard.py`) intactos. |
| [blader/humanizer](https://github.com/blader/humanizer) | `a32f24407364c74c812b43c15926d638bee1e072` | MIT (`humanizer/LICENSE`) | `humanizer/SKILL.md` | Nada. A skill `humanizar-ptbr` é texto novo em português, inspirado na estrutura do original. |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | `7f27586ad939437a79600c5643278073cdbc089d` | MIT (`LICENSE` em cada skill) | `copywriting`, `copy-editing`, `social`, `content-strategy`, `marketing-psychology`, `marketing-ideas`, `launch`, `ad-creative`, `reverse-engineer-marketing`, `product-marketing` | Removidas as pastas `evals/`. Adicionada a licença do repositório em cada skill. Texto sem alteração. |

## Baixados pelo instalador (não ficam no git)

| Item | Origem | Licença |
| --- | --- | --- |
| Fontes da canvas-design | anthropics/skills, commit acima | SIL Open Font License 1.1 (texto OFL baixado junto, ao lado de cada fonte) |
| Ícones do PPT Master | hugohe3/ppt-master, commit acima | Tabler e Phosphor: MIT. Simple Icons: CC0 (marcas continuam protegidas). CHUNK: CC BY 4.0. Detalhes em `ppt-master/templates/icons/THIRD_PARTY_NOTICES.md` |
| Sons do PPT Master | hugohe3/ppt-master, commit acima | CC0 (Kenney e BigSoundBank). Detalhes em `ppt-master/templates/sounds/THIRD_PARTY_NOTICES.md` |
| Imagens de comparação de estilos | hugohe3/ppt-master, commit acima | MIT, do próprio projeto |
| CLI `hyperframes` | npm | Apache-2.0 |
| GSAP 3 (`gsap.min.js`) | npm | licença padrão gratuita do GSAP (gsap.com/standard-license); não é open source, mas o uso é grátis |
| edge-tts | PyPI | LGPL-3.0 e MIT |
| kokoro-onnx e modelo Kokoro v1.0 | PyPI e releases do GitHub de thewh1teagle/kokoro-onnx | MIT (pacote); o modelo Kokoro-82M é Apache-2.0 |
| piper-tts e voz `pt_BR-faber-medium` (opcional) | PyPI e huggingface.co | licenças do pacote e da voz, indicadas no próprio download |
| faster-whisper (opcional) | PyPI | MIT |
| Dependências Python e npm das skills de documentos e do PPT Master | PyPI e npm | licença de cada pacote |

## Mídia usada nos vídeos

O estúdio grava autor, fonte e licença de cada arquivo baixado com `midia` em `midia/creditos.txt`.
Créditos exigidos (CC BY e parecidas) vão na descrição do vídeo.
