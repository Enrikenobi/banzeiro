# Banzeiro

Site público com o nível dos rios Negro e Solimões: cota de hoje, histórico desde 1902, comparação entre anos, estatísticas, previsão com o cálculo aberto e mapa. Em português, inglês, espanhol e chinês. No ar em https://banzeiro-am.vercel.app

## Como funciona

- **Coleta** (`src/lib/ana.ts`, `src/lib/sync.ts`): lê a série histórica e a telemetria da ANA e a régua do Porto de Manaus (`src/lib/porto.ts`) e grava no Neon. Roda por `/api/refresh`, chamado por cron diário (`vercel.json`) e por quem abre o site, no máximo a cada 20 minutos por estação.
- **Contas** (`src/lib/analysis.ts`): faixa normal, recordes, previsão por anos análogos com teste em datas passadas, e pico ou mínima da estação do rio.
- **Páginas** (`src/app/[lang]`): Next.js, refeitas a cada 15 minutos ou quando chegam dados novos.
- **Textos** (`src/i18n`): um arquivo por idioma.

## Rodar localmente

```sh
npm install
node scripts/dev-db.mjs   # banco local com cotas inventadas
DATABASE_URL=postgres://u:p@localhost/db NEON_FETCH_ENDPOINT=http://localhost:4444/sql npm run dev
npm test
```

Em produção basta `DATABASE_URL`, a string de conexão do Neon. O esquema está em `db/schema.sql`.

Os campos `flood`, `severeFlood` e `since` em `src/lib/stations.ts` guardam as referências de cada estação; `since` ignora anos em que o zero da régua era outro.

## Fontes

Cotas: Agência Nacional de Águas e Saneamento Básico (ANA) e Porto de Manaus. Cotas de inundação: boletins da ANA e do SGB. Contorno dos rios: EC JRC/Google, Global Surface Water (Landsat, 1984 a 2021). Relevo: Terrain Tiles na AWS. Fronteiras: Natural Earth (domínio público).

As imagens em `public/mapa` já vêm prontas. Para refazê-las: `cd scripts/mapa`, baixe `ne_10m_rivers_lake_centerlines.json` (Natural Earth) em `ne/` e rode `python3 get.py && python3 out.py` (precisa de numpy e Pillow). `fix.json` corrige à mão onde passa cada tipo de água perto de Manaus.

O logo usa contornos da fonte Rye (licença OFL), guardados em `src/components/letters.ts` e gerados por `scripts/logo.py`.

O site pode ser instalado como app: `public/manifest.webmanifest` traz nome e ícones, e `public/sw.js` guarda as páginas principais para abrir sem internet. Ao mudar o `sw.js`, suba o número dos nomes de cache.
