# Guia para agentes

Leia também `docs/LIMITACOES.md` antes de mexer em exportação e `ROADMAP.md` antes de começar algo novo.

## Arquitetura

Aplicação estática, JavaScript em módulos ES, sem framework. Única dependência de execução: Mediabunny (MPL-2.0), carregada só ao
converter vídeo. Detalhes em
`docs/ARQUITETURA.md`.

- `src/core`: banco de referência, efeitos e estado de sessão.
- `src/exporters`: SQL, Lua e ZIP. `src/importers`: leitura de ZIP.
- `src/audio`: ADX, AWB, WAV e inspeção de binários.
- `src/validation`: `project.js` é puro; `files.js` lê os campos de arquivo.
- `src/animation`, `src/ui`: interface (DOM).
- `recovered/v2.0`: **congelada**. É a referência das regressões; nunca edite nem formate.

## Comandos

`npm run dev`, `npm run build`, `npm test`, `npm run test:e2e`, `npm run format`, `npm run check` (tudo).

## Convenções

- Interface e mensagens em português; textos que vão para o jogo, em inglês.
- Lógica de formato ou cálculo fica em função pura, fora do DOM, com teste.
- Dados do usuário entram no DOM por `textContent` ou `escapeHtml`.
- Nada de rede em execução: a CSP de `vercel.json` bloqueia e o e2e verifica.
- Commits pequenos, descritivos, em português. Versionamento semântico.

## Regras de exportação

1. Não altere IDs derivados, colunas, ordem ou formato do SQL sem decisão explícita do mantenedor.
2. Os testes exigem saída **idêntica byte a byte** à v2.0. Se uma mudança for intencional, registre-a no CHANGELOG,
   documente o motivo e ajuste só o teste afetado.
3. `DB.teamConditions` depende da ordem: a primeira linha compatível é a exportada.
4. Nunca gere arquivo falso trocando a extensão. USM, LWF, ACB e AWB exigem estrutura real.
5. "Compatível com o jogo" só depois de teste no jogo, registrado em `docs/LIMITACOES.md`. Até lá, é experimental.

## Restrições

- Não versione mídia protegida, projetos reais, credenciais ou dados pessoais. Fixtures públicas são sintéticas;
  as reais ficam em `tests/fixtures/local/` (ignorada pelo Git).
- Mudou o formato do projeto? Mantenha a leitura de `eclipse-card-studio-v1` e `-v2`.
- Não renomeie o banco IndexedDB `EclipseCardStudio2` sem migração.

## Critérios de aceitação

`npm run check` passa; funcionalidade nova tem teste; saída da v2.0 preservada ou divergência documentada; ROADMAP,
CHANGELOG e limitações atualizados; o que é só prévia está identificado como tal na interface.

## Procedimento

1. Crie uma branch a partir de `main`. 2. Escreva ou ajuste o teste. 3. Implemente. 4. Rode `npm run check`.
2. Atualize os documentos. 6. Abra um PR.
