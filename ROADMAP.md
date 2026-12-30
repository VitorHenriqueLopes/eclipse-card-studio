# Roadmap

## Concluído (2.0.0)

Editor de card LR, categorias, links, líder, passiva, ataques de 12 e 18 Ki, animação de entrada, projetos locais,
JSON, SQL, ZIP, importação de recursos, Animation Studio básico, inspeção de mídia, WAV e simulador estimativo.

## Experimental (sem validação no jogo)

- Active Skill de suporte.
- Conversão MP4/WebM → USM (VP9, AV1 ou H.264).
- Arte animada do card em USM e camadas de LR (efeito, recorte e faixa).
- Codificador ADX e banco AWB (sem ACB vinculada).
- Eventos sonoros `playSe` nas cinemáticas.

## Planejado (2.1), nesta ordem

Detalhes em [docs/PLANO-2.1.md](docs/PLANO-2.1.md).

1. Correções herdadas (marcação de impacto concluída na 2.0.1)
2. Export Validator
3. Animation Studio Pro
4. Audio Studio Pro
5. LWF Studio (inspeção)
6. USM Converter Studio (VP9 validado no jogo; falta o som)
7. Card Art Studio (prévia)
8. Habilidades avançadas, uma por vez

## Bloqueado

| Item                                                             | O que falta                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------- |
| Som das cinemáticas no jogo                                      | Teste do áudio ADX dentro do USM; se não tocar, gerar ACB     |
| Geração de LWF                                                   | LWFs reais para comparação e entendimento completo do formato |
| Geração/vinculação de ACB                                        | ACB de referência e teste no jogo                             |
| Active ofensiva, transformação, Standby, Finish, Revival, Domain | Linhas reais do banco do jogo para cada habilidade            |
| Semântica das condições de equipe                                | Tabela de causalidades do banco do jogo                       |
