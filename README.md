# Eclipse Card Studio

Editor local de cards LR personalizados para Dragon Ball Z: Dokkan Battle. Gera um ZIP para importar no
[ECLP Builder](https://dokkan-eclipse.com/tools/eclp-builder). Projeto de fãs, sem vínculo com os detentores da marca.

Tudo é processado no navegador: nenhum arquivo é enviado a servidor.

## Uso

Requer Node.js 22.13 ou mais recente.

```
npm install
npm run dev        # desenvolvimento
npm run build      # produção, em dist/
npm test           # testes unitários e de regressão
npm run test:e2e   # build + roteiro em navegador real (usa o Google Chrome instalado)
npm run check      # tudo, como no CI
```

Na Vercel, importe o repositório: `vercel.json` já define build, saída e cabeçalhos de segurança.

## Migrar projetos da hospedagem antiga

Projetos salvos ficam presos ao endereço do site. No site antigo, abra cada um e use **Projetos salvos → Exportar
projeto completo** (inclui mídias). Aqui, use **Importar projeto completo**. O JSON sozinho não leva mídias.

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Relatório de recuperação](docs/RECUPERACAO.md)
- [Limitações e defeitos conhecidos](docs/LIMITACOES.md)
- [Plano da versão 2.1](docs/PLANO-2.1.md)
- [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Guia para agentes](AGENTS.md)

Código sob licença MIT; a biblioteca Mediabunny usa MPL-2.0. Não publique aqui artes, vídeos ou áudios de terceiros.
