# Plano da versão 2.1

Cada etapa é um PR com testes e pode ser entregue sozinha.

## 1. Correções (2.0.1)

Explicar por que "Entrada" não aceita impacto e abrir em um ataque; usar a duração real do vídeo; limitar ou avisar
impacto fora do fim; entrada manual do tempo. Avisar perdas na importação de JSON. Decidir o ID da view da Active.

**Pronto quando:** marcar em qualquer ponto do vídeo resulta em valor que a validação aceita.

## 2. Export Validator

Resultados estruturados (`erro`, `aviso`, `informação`, `experimental`), com explicação e ação. Reaproveita
`projectErrors`, inclui integridade do SQL, estrutura do ZIP, dimensões, colisões entre projetos salvos e divergência
entre texto e valor. Vem antes porque os demais módulos dependem dele.

## 3. Animation Studio Pro

Modelo de timeline em quadros (60 FPS), testado fora do DOM; depois scrubbing, quadro a quadro, velocidade, zoom,
marcadores múltiplos e tela cheia. Flash, shake, fade e escala ficam em faixa "Somente prévia" até haver comando Lua
validado. Hoje só são exportados impacto, `playSe`, duração e escala da entrada.

## 4. Audio Studio Pro

Waveform, corte, fade, ganho, normalização e mixagem com `OfflineAudioContext`; marcadores ligados à timeline. ACB fica
em investigação.

## 5. LWF Studio

Inspeção, texturas, referências ausentes e troca de atlas com as mesmas dimensões. O runtime LWF da GREE é aberto
(licença zlib) e seu leitor serve de especificação. Geração só após ler e regravar arquivos reais sem diferença.

## 6. USM Converter Studio

O FFmpeg ganhou um _demuxer_ de USM em 2023; não encontramos _muxer_. Portanto ele prepara o vídeo, mas não cria o USM.
Candidatos para a etapa final, a avaliar: WannaCRI (MIT, comando `createusm`, exemplo com VP9), CriCodecs (licença a
confirmar) e cridecoder (MIT, Rust).

1. Inspecionar um USM aceito pelo jogo: codec, resolução, FPS, áudio e blocos.
2. Prova de conceito com ferramenta externa local, comparando a estrutura.
3. Teste no jogo. Só então integrar.

No navegador, a versão multithread do FFmpeg.wasm exige cabeçalhos COOP/COEP; a CSP também precisará permitir WASM.

## 7. Card Art Studio

Camadas em canvas com parallax, partículas e loop; exporta PNG e WebM, e MP4 onde o navegador permitir. É prévia:
converter para o jogo depende das etapas 5 e 6.

## 8. Habilidades avançadas

Uma por vez, começando pela Active ofensiva. Cada uma precisa de um exemplo real do banco, exportador com teste de
integridade e teste no jogo.

## Interface

Roxo como cor principal e dourado para LR, navegação por etapas e prévia sempre acessível (hoje some abaixo de
1150 px). Aplicar junto da etapa 3, sem trocar de framework.

## Material necessário

Um pacote que já funcione no jogo (USM, LWF com atlas, ACB/AWB) e as linhas do banco para cada habilidade avançada.
Ficam em pasta local, fora do Git.

## Fontes

- [Demuxer USM no FFmpeg](https://ffmpeg.org/pipermail/ffmpeg-cvslog/2023-September/138899.html)
- [WannaCRI](https://github.com/donmai-me/WannaCRI) · [CriCodecs](https://pypi.org/project/cricodecs/) ·
  [cridecoder](https://pypi.org/project/cridecoder/)
- [LWF da GREE](https://gree.github.io/lwf)
- [FFmpeg.wasm e SharedArrayBuffer](https://github.com/ffmpegwasm/ffmpeg.wasm/issues/263)
