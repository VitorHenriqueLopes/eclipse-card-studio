# Limitações e defeitos conhecidos

## Defeitos herdados da v2.0 (mantidos na recuperação)

1. **Marcação de impacto.** Reproduzido no navegador:
   - A tela abre em "Entrada", que não tem dano: o botão fica desabilitado e o clique na timeline não faz nada, sem
     explicação.
   - A timeline usa a duração _configurada_, não a do vídeo. Se o vídeo for maior, a barra não alcança o trecho final e
     "Marcar impacto aqui" grava um tempo além do fim, recusado só na exportação.
   - "Usar duração do vídeo" não reajusta um impacto que ficou fora do novo limite.
2. **Colisão de IDs.** A view da Active Skill do personagem N (C×10+31) é igual à view de 12 Ki do personagem N+2. Dois
   cards assim no mesmo banco entram em conflito. Contorno: não use N+2 quando N tiver Active Skill. A correção muda um
   ID exportado e precisa de decisão do mantenedor.
3. **Volume da prévia** não entra em "Baixar JSON"; só no projeto salvo e no backup.
4. **Importação permissiva.** Efeito, condição ou alvo desconhecido no JSON é trocado por um padrão sem aviso, e só as
   duas primeiras categorias adicionais do líder são lidas.
5. Reimportar o mesmo arquivo JSON ou backup em seguida pode não disparar a leitura.
6. Textos personalizados não são comparados com os valores exportados.

## Limites técnicos

- 803 condições de equipe, 387 repetindo o mesmo par categoria/quantidade. Vale a primeira; a diferença entre elas é
  desconhecida.
- O conflito de IDs só é verificado contra a pequena lista de reservados, não contra o banco do jogo.
- USM: verifica assinatura e blocos, não codec nem reprodução. LWF: verifica só a assinatura.
- ACB: apenas identifica `@UTF`. Não gera nem vincula.
- ADX: 32 kHz mono. Um decodificador de teste confirma o sinal; o jogo, não.
- ZIP sem compressão nem ZIP64 (até 4 GB). Áudio de até 3 minutos.
- Simulador: estimativa para comparar builds, não o motor do jogo.
- Atributos iniciais são 30% dos máximos; posição do rosto, data de abertura e recompensa são fixos.

## Segurança

Textos são escapados no SQL e no HTML, e ZIPs com caminho `..` são recusados. A leitura de ZIP não confere CRC nem
limita o tamanho descompactado: abra só arquivos de origem confiável.

## Compatibilidade com o jogo

| Recurso | Testado no jogo nesta base |
| ------- | -------------------------- |
| Todos   | Não                        |
