# Arquitetura

`index.html` traz a estrutura das telas; `src/main.js` carrega os módulos, que preenchem os campos e ligam os eventos.

## Fluxo

```
campos ──getProject()──▶ projeto (JSON) ──projectErrors()──▶ makeSQL() ──▶ SQL + nomes e IDs
                                                                             │
arquivos (USM, LWF, PNG, artes) ──imgCanvas()/asBytes()──▶ zipStore() ◀── movieLua()
```

## Módulos

| Módulo                                                        | Papel                                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------------- |
| `core/database.js`                                            | 99 categorias, 133 links, 803 condições de equipe e IDs reservados   |
| `core/effects.js`                                             | Efeitos passivos (nome, `efficacy_type`, `calc_option`) e condições  |
| `core/state.js`                                               | Eventos sonoros, vídeos, áudios e volumes da sessão                  |
| `exporters/sql.js`, `lua.js`, `zip.js`                        | Geração de saída (funções puras)                                     |
| `importers/zip.js`                                            | Leitor de ZIP (sem compressão ou deflate)                            |
| `audio/*`                                                     | ADX tipo 3 mono, AWB (AFS2), WAV PCM, inspeção de CRID/AFS2/@UTF/ADX |
| `validation/*`                                                | Regras do projeto e assinaturas dos arquivos                         |
| `ui/editor.js`                                                | Formulário, `getProject`, `applyProject`, prévia                     |
| `ui/projects.js`                                              | IndexedDB `EclipseCardStudio2`, backup e restauração                 |
| `ui/export-panel.js`                                          | Verificação, SQL e ZIP                                               |
| `animation/timeline.js`, `ui/simulator.js`, `ui/audio-lab.js` | Telas de produção                                                    |

## Projeto (`eclipse-card-studio-v2`)

Identidade e atributos, `categories[]`, `links[7]`, `leader`, `passives[]` (`effect`, `when`, `target`, `value`,
`value2`, `turns`, `category`, `count`, `allyCat`), `intro`, `sa`, `ultra`, `active`, `notes` (nunca exportadas) e
`cues` por cinemática. Projetos locais e backups também guardam `volumes`. A leitura aceita o formato `-v1`.

## IDs derivados (C = ID do personagem)

| Entidade                                  | ID                          |
| ----------------------------------------- | --------------------------- |
| Personagem, conjuntos de habilidade       | C                           |
| Card / arte base                          | C×10+1 / C×10               |
| Ataques 12 / 18 Ki                        | C×10+1 / C×10+2             |
| Views 12 / 18 Ki / Active                 | C×10+11 / +12 / +31         |
| Passivas / relações / líder               | C×1000+101… / +201… / +301… |
| Alvos / linhas de alvo                    | C×1000+501… / +701…         |
| `effect_packs` 12 / 18 / entrada / Active | C×100+2 / +3 / +4 / +5      |

Tempos viram quadros a 60 FPS nos scripts Lua. `animation/convert.js` converte vídeo e `exporters/usm.js` monta o USM.
`animation/timing.js` concentra as regras de impacto e duração.
