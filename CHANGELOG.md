# Changelog

Formato baseado em Keep a Changelog; versões seguem SemVer.

## [2.1.0-alpha.1] - não lançada

### Adicionado (experimental)

- Conversor USM: transforma MP4 ou WebM em USM no próprio navegador, em H.264 ou VP9, com áudio ADX estéreo, corte,
  resolução, FPS, taxa de bits, progresso e cancelamento. O resultado vai direto para o card. Falta validar no jogo.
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
