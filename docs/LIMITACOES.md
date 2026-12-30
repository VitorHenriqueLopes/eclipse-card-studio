# Limitações e defeitos conhecidos

## Defeitos herdados da v2.0 (mantidos na recuperação)

1. **Marcação de impacto.** Corrigida na 2.0.1. Eventos sonoros que ficarem além de uma duração reduzida ainda são
   apontados só na verificação.
2. **Colisão de IDs.** A view da Active Skill do personagem N (C×10+31) é igual à view de 12 Ki do personagem N+2. Dois
   cards assim no mesmo banco entram em conflito. Contorno: não use N+2 quando N tiver Active Skill. A correção muda um
   ID exportado e precisa de decisão do mantenedor.
3. **Volume da prévia** não entra em "Baixar JSON"; só no projeto salvo e no backup.
4. **Importação permissiva.** Efeito, condição ou alvo desconhecido no JSON é trocado por um padrão sem aviso, e só as
   duas primeiras categorias adicionais do líder são lidas.
5. Reimportar o mesmo arquivo JSON ou backup em seguida pode não disparar a leitura.
6. Textos personalizados não são comparados com os valores exportados.

## Limites técnicos

- 803 condições de equipe, 387 repetindo o mesmo par categoria/quantidade. Vale a primeira; segundo o wiki do Dokkan Eclipse,
  a condição também distingue aliados no deck, inimigos e atacantes do turno, então a primeira linha pode não ser a
  pretendida. Confirmar no banco do jogo.
- O conflito de IDs só é verificado contra a pequena lista de reservados, não contra o banco do jogo.
- **USM convertido:** VP9 sem áudio rodou no jogo em um card de teste (entrada, 12 e 18 Ki); AV1 ainda não foi testado. Os cabeçalhos de 65 USM do jogo mostram AV1 (40) e VP9 (25), sempre a
  30 FPS e sem áudio, em 852×1136 (maioria dos Super Attacks) ou 852×1536 (entradas e Active Skills). O conversor segue
  esses valores. Nenhum H.264 foi visto, e o áudio ADX incluído pode não tocar. Requer Chrome ou Edge.
- **Active Skill de ataque:** segue o banco do jogo: `active_skill_sets.ultimate_special_id` aponta para `ultimate_specials`,
  cujo `increase_rate` é 550 mais o ATK temporário (396: +318% = 868; 397: +600% = 1150; 395: +1000% = 1550). O script fica em
  `lua/ab_script/ultimate_special/ut<ID>.lua`. Os 134 scripts do jogo consultados usam `dealDamage`, `_IS_DODGE_` e
  `_IS_SKIP_`. O nosso repete o do Super Attack, que já rodou no jogo; a Active em si ainda não foi testada. Só atinge um inimigo.
- **Vídeos antigos após atualizar:** num card de teste, os ataques de 12 e 18 Ki continuaram mostrando os vídeos da versão
  anterior, embora o pacote novo estivesse correto. A causa provável é o reaproveitamento de arquivos com o mesmo nome. Aumente
  a "Revisão dos vídeos" ao trocar cinemáticas. A arte animada não muda de nome: o jogo a procura pelo ID do card.
- **Ordem do buff da Active:** não há fonte que confirme se o ATK por turnos (`active_skills`) vale antes do `dealDamage` da
  própria Active. O garantido é o `increase_rate`. Para um buff de +100% valer no golpe, use (550 + temporário) × 2 − 550. Se o
  jogo também aplicar o buff antes, o golpe sai mais forte que o previsto.
- **Miniaturas do jogo** são recortes com fundo transparente em 250×250 (área de 46–203 × 15–213 nas duas medidas), e o retrato
  circular também.
- **Arte animada do card:** 53 cards do jogo têm só um USM em `character/card_bg/<id>/card_<id>.usm`: 852×1136, 30 FPS, AV1,
  sem áudio, de 10 a 25 s. Outros 225 usam LWF. Nos dois casos `cards.bg_effect_id` traz o ID da pasta. O estúdio aceita um
  USM pronto ou convertido; a versão em VP9 ainda não foi testada no jogo.
- As camadas `_effect`, `_piece` e `sp_cutin_1` usam os tamanhos do jogo (426×568, 74×88 e 1024×512). Como o jogo mistura a
  camada de efeito com o personagem ainda não foi verificado.
- As cenas do enquadramento não são salvas no projeto: ficam só até trocar de vídeo ou fechar a página.
- O FFmpeg não abre USM em VP9 ou AV1 diretamente; para conferir, extraia o IVF.
- USM importado: verifica assinatura e blocos na exportação; codec e tamanho aparecem na inspeção. LWF: verifica só a assinatura.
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
