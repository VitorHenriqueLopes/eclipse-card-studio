# Relatório de recuperação da v2.0

## Origem

HTML salvo pelo navegador e cinco scripts. Os scripts estavam completos e legíveis e foram preservados byte a byte. O
HTML era a página já renderizada: foram retirados o conteúdo que os scripts recriam ao abrir, a lista de projetos do
usuário, o widget e a barra da hospedagem. Nada mais dependia dela: não há API, login ou fonte externa. O site original
exige login, então o HTML-fonte não pôde ser comparado.

## Validação

| Verificação                                                   | Resultado                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| SQL do projeto real local contra o arquivo de referência      | Idêntico byte a byte (13.342 B)                              |
| JSON do projeto real importado e baixado pela interface       | Idêntico byte a byte                                         |
| SQL e Lua modulares contra scripts originais                  | Idênticos em todas as combinações de efeito, condição e alvo |
| ZIP do build contra ZIP da versão recuperada, mesmo navegador | Idêntico byte a byte                                         |
| ZIP em extrator externo                                       | Sem erros                                                    |
| SQL em SQLite: IDs e referências entre tabelas                | Sem duplicatas ou órfãos                                     |
| Build com CSP de produção                                     | Sem erros e sem rede externa                                 |

USM e LWF dos testes são bytes sintéticos que só exercitam o fluxo. **Nenhum pacote foi testado no ECLP Builder ou no
jogo nesta etapa.** O esquema real do banco não está disponível, então tipos e restrições das colunas não foram
verificados.

## Configuração, descrição e valor exportado (projeto real local)

- Redução de dano de 65% é exportada como 35 (dano recebido). É intencional na v2.0.
- "Greatly raises" vem da descrição personalizada; o valor é 50%. Não há checagem entre texto e número.
- Active Skill configurada, mas desligada: não aparece no SQL nem no ZIP. O JSON preserva os dados.
- A condição "4 ou mais aliados" usa a causalidade 750, primeira de várias linhas para o mesmo par. O significado
  exato não pôde ser confirmado sem o banco do jogo.
