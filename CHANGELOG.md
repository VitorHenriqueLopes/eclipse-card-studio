# Changelog

Formato baseado em Keep a Changelog; versões seguem SemVer.

## [2.1.0-alpha.1] - não lançada

### Adicionado (experimental)

- Conversor USM: transforma MP4 ou WebM em USM no próprio navegador, com corte, taxa de bits, progresso e cancelamento.
  Segue os vídeos do jogo: VP9 ou AV1, 852×1136 ou 852×1536, 30 FPS e sem áudio. H.264, outros tamanhos e áudio ADX
  são opcionais. O resultado vai direto para o card. O VP9 já rodou no jogo em um
  card de teste.
- Enquadramento por cena, com zoom, posição, fundo desfocado ou preto e prévia igual ao resultado.
- Reforço do volume do áudio incluído no USM.
- Revisão dos vídeos: muda o nome das quatro cinemáticas no card, para o jogo não reaproveitar vídeos antigos. Com 0, os
  nomes são os da v2.0.
- Active Skill de ataque: causa dano (550% mais ATK temporário), com momento do dano marcado no Animation Studio. A de
  suporte continua exportando o mesmo SQL e Lua da v2.0. Ainda não testada no jogo.
- Retrato circular separado da miniatura (opcional) e orientação na tela sobre recorte e buff de ATK no golpe da Active.
- Arte animada do card, como nos LR do jogo: um USM em `character/card_bg/<id>/`, ligado por `cards.bg_effect_id`. Sem o
  arquivo, o SQL continua igual ao da v2.0. Ainda não testada no jogo.
- Camadas opcionais de LR: efeito, recorte triangular do rosto e faixa inclinada do Super Attack.
- A inspeção de USM mostra codec, resolução, FPS, duração e áudio.

### Corrigido

- Caixas de seleção aparecem ao lado do texto.

## [2.0.1] - não lançada

### Corrigido

- Marcação de impacto: a barra cobre o vídeo inteiro, mesmo quando a duração configurada é menor, e indica o fim
  exportado.
- Marcar além da duração configurada estende a duração até a do vídeo, com aviso. O impacto fica sempre ao menos um
  quadro antes do fim.
- "Usar duração do vídeo" reposiciona um impacto que ficaria fora e mantém milésimos.
- Sem vídeo, ou com um que o navegador não abre, a barra continua posicionando e marcando.

### Alterado

- O Animation Studio abre no Super Attack de 12 Ki e explica por que Entrada e Active Skill não têm impacto.
- Campo para digitar o impacto na própria timeline.

SQL, Lua e ZIP de um mesmo projeto continuam idênticos aos da v2.0.

## [2.0.0] - 2026-12-30

Tag `v2.0.0-recovered`. Recuperação da versão 2.0, sem mudança de comportamento.

### Adicionado

- Versão independente em `recovered/v2.0`, com scripts originais intactos.
- Módulos ES, build Vite, testes unitários, de regressão e em navegador, CI e configuração da Vercel.
- Cabeçalhos de segurança, incluindo CSP sem acesso a rede externa.
- Documentação técnica e ícone da página.

### Removido

- Widget e barra de ferramentas da hospedagem original.
