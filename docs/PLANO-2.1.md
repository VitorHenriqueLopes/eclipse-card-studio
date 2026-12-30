# Plano da versão 2.1

Cada etapa é um PR com testes e pode ser entregue sozinha.

## 1. Correções (2.0.1)

- [x] Marcação de impacto: marcar em qualquer ponto do vídeo resulta em valor que a validação aceita.
- [ ] Avisar perdas na importação de JSON.
- [ ] Decidir o ID da view da Active Skill (muda um ID exportado).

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

- [x] Conversão real no navegador: Mediabunny lê o vídeo, WebCodecs reencoda sem B-frames e `exporters/usm.js` monta o
      contêiner, com base no WannaCRI (MIT). FFmpeg e COOP/COEP não foram necessários.
- [x] Corte, resolução, FPS, taxa de bits, áudio, progresso, cancelamento e conferência da estrutura.
- [x] Codec, tamanho e FPS iguais aos dos vídeos do jogo, com escolha do enquadramento.
- [x] VP9 testado no jogo, com enquadramento por cena.
- [ ] Confirmar se o jogo toca o áudio ADX do USM.

O CriCodecs serviu só para conferência local: não tem licença declarada, então seu código não pode ser usado aqui.

## 7. Card Art Studio

A exportação da arte animada em USM já existe; falta o editor que a cria. Camadas em canvas com parallax, partículas e loop; exporta PNG e WebM, e MP4 onde o navegador permitir. É prévia:
converter para o jogo depende das etapas 5 e 6.

## 8. Habilidades avançadas

A Active de ataque já é exportada e aguarda teste no jogo. As demais, uma por vez. Cada uma precisa de um exemplo real do banco, exportador com teste de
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
