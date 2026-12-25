<p align="center">
  <a href="https://banzeiro-am.vercel.app"><img src="docs/capa.gif" width="880" alt="Página inicial: um barco regional atraca no Rio Negro e uma casa flutuante balança no Solimões, cada rio na altura real do dia, com a régua do porto entre os dois"></a>
</p>

<h1 align="center">Banzeiro</h1>

<p align="center">
  O nível dos rios Negro e Solimões, todo dia, desde 1902.<br>
  <a href="https://banzeiro-am.vercel.app"><b>banzeiro-am.vercel.app</b></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-1C5743"></a>
  <a href="https://github.com/Enrikenobi/banzeiro/actions/workflows/testes.yml"><img alt="Testes" src="https://github.com/Enrikenobi/banzeiro/actions/workflows/testes.yml/badge.svg"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-3A1D14">
  <img alt="Banco no Neon" src="https://img.shields.io/badge/Postgres-Neon-174A86">
  <img alt="Português, inglês, espanhol e chinês" src="https://img.shields.io/badge/idiomas-PT%20EN%20ES%20ZH-C8924A">
</p>

Banzeiro é a onda que o barco deixa no rio. O site mostra a cota de hoje em Manaus, Manacapuru e outras dez estações da bacia, compara com mais de um século de medições e estima os próximos 30 dias, com a conta aberta para quem quiser conferir.

*English: daily water levels of the Negro and Solimões rivers in the Amazon, with history since 1902, statistics, an open forecast method and an interactive map. The site is available in English.*

## No celular

<img align="right" src="docs/celular.gif" width="270" alt="Navegação no celular: Hoje, Histórico, Previsão, Mapa e o menu Mais">

O site funciona como um app:

- barra fixa embaixo com Hoje, Histórico, Previsão, Mapa e Mais;
- pode ser instalado na tela inicial, em **Mais → Instalar o app**;
- avisa quando o rio chega perto da inundação ou sobe rápido demais, em **Mais → Alertas**;
- as páginas principais abrem sem internet, com as últimas leituras salvas;
- tem modo escuro, que segue o aparelho ou fica fixo em **Mais → Aparência**;
- respeita quem desativa animações no aparelho.

A cena da página inicial usa dados de verdade. A água de cada lado fica na altura do dia, entre a mínima e a máxima já registradas, e o número sobe ou desce a partir da cota de sete dias atrás.

<br clear="both">

### O céu acompanha a hora de Manaus

<img src="docs/ceu.png" alt="A mesma cena ao amanhecer, de dia, ao entardecer e à noite, com lua, estrelas e janelas acesas">

## Mapa

<img src="docs/mapa.gif" width="800" alt="Mapa da bacia com a linha do tempo rodando: as réguas de cada estação enchem e secam ao longo do ano">

O botão **Ver o pulso do rio** passa o último ano dia a dia. Cada marcador é uma régua que enche conforme a posição do rio entre a mínima e a máxima daquela estação. As cores separam rios de águas pretas, brancas e claras.

## Gráficos

| Histórico desde 1902 | Previsão de 30 dias |
| --- | --- |
| <img src="docs/historico.png" alt="Gráfico do histórico de Manaus nos últimos cinco anos"> | <img src="docs/previsao.png" alt="Previsão para 7, 15 e 30 dias com a faixa provável"> |
| **Comparação entre anos** | **125 anos em uma imagem** |
| <img src="docs/comparar.png" alt="Anos de 2021, 2024 e 2026 sobre a faixa normal"> | <img src="docs/calor.png" alt="Mapa de calor: cada linha é um ano e cada coluna um dia, em vermelho abaixo do normal e em azul acima"> |

## Como a previsão é feita

A água que passa rio acima chega dias ou semanas depois. Por isso a conta usa três números da própria estação e de cada estação rio acima: a cota e quanto ela mudou em 7 e em 20 dias. Para cada prazo $h$, de 1 a 30 dias:

$$\hat{c}_{t+h} = c_t + \alpha_h + \sum_{i} \sum_{j=1}^{3} \beta_{hij}\,\frac{x_{ij} - \mu_{ij}}{\sigma_{ij}}$$

Os pesos vêm de uma regressão ridge treinada só com datas da mesma época do ano:

$$\min_{\alpha,\,\beta}\ \sum_{k=1}^{N} \left( c_{k+h} - \hat{c}_{k+h} \right)^2 + \lambda N \sum_{i,\,j} \beta_{hij}^{\,2}, \qquad \lambda = 0{,}03$$

A conta é repetida em datas passadas, sem usar o próprio ano testado e com o mesmo atraso de leitura de hoje. O erro medido ali define a faixa provável, que contém 80% dos casos.

Em testes de 1990 a 2025, em todas as épocas do ano, usar as estações rio acima reduziu o erro médio em Manaus:

| Prazo | Só o histórico de Manaus (anos parecidos) | Com as estações rio acima |
|---|---|---|
| 7 dias | 11 cm | 7 cm |
| 15 dias | 28 cm | 19 cm |
| 30 dias | 54 cm | 45 cm |

O pico da próxima cheia (ou a mínima da vazante) sai de outra regressão, com as cotas de hoje, as estações rio acima e o índice do El Niño ([ONI, da NOAA](https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt)). Cada variável só entra se diminuir o erro nos anos passados, naquela época do ano.

É uma estimativa estatística, sem previsão de chuva. **Não substitui os alertas da Defesa Civil e do Serviço Geológico do Brasil.**

## Como funciona

```mermaid
flowchart LR
  ANA[ANA<br>série histórica e telemetria] --> R["/api/refresh"]
  SGB[SGB<br>boletim semanal] --> R
  PORTO[Porto de Manaus<br>régua diária] --> R
  R --> DB[(Neon Postgres)]
  DB --> A[Contas<br>analysis.ts]
  A --> S[Páginas em 4 idiomas<br>Next.js na Vercel]
```

| Parte | Onde | O que faz |
| --- | --- | --- |
| Coleta | `src/lib/ana.ts`, `porto.ts`, `sgb.ts`, `sync.ts` | Lê as fontes e grava no banco. Roda de hora em hora pelo GitHub Actions, uma vez por dia pelo cron da Vercel e por quem abre o site, no máximo a cada 20 minutos por estação. |
| Aviso de falha | `src/lib/health.ts`, `.github/workflows/coleta.yml` | `/api/status` diz se a coleta está em dia. Se não estiver, o GitHub abre uma issue e fecha quando normalizar. |
| Previsão | `src/lib/forecast.ts`, `outlook.ts` | Regressões com as estações rio acima (30 dias, e pico ou mínima da estação) e teste do erro no histórico. |
| Contas | `src/lib/analysis.ts` | Faixa normal, recordes e anos parecidos. |
| Alertas | `src/lib/alerts.ts`, `push.ts` | Depois de cada coleta, compara a cota com a de inundação e com as subidas do histórico, e envia notificações (Web Push) a quem se inscreveu. |
| Páginas | `src/app/[lang]` | Refeitas a cada 15 minutos ou quando chegam dados novos. |
| Desenhos | `src/components` | Cena, logo, gráficos e mapa, em SVG, CSS, canvas e Leaflet. |
| Textos | `src/i18n` | Um arquivo por idioma. |
| Modo sem internet | `public/sw.js` | Rede primeiro; o que foi salvo só entra quando ela falha. |

## Rodar no seu computador

Precisa do Node.js 22. O banco local já vem com cotas **inventadas**, só para desenvolvimento.

```sh
git clone https://github.com/Enrikenobi/banzeiro.git
cd banzeiro
npm install
node scripts/dev-db.mjs   # deixe rodando e abra outro terminal
```

```sh
DATABASE_URL=postgres://u:p@localhost/db NEON_FETCH_ENDPOINT=http://localhost:4444/sql npm run dev
npm test
```

Em produção basta `DATABASE_URL`, a string de conexão do Neon. O esquema está em [`db/schema.sql`](db/schema.sql).

<details>
<summary>Notas para quem for mexer</summary>

- `flood`, `severeFlood` e `since`, em `src/lib/stations.ts`, guardam as referências de cada estação. `since` ignora anos em que o zero da régua era outro.
- As imagens em `public/mapa` já vêm prontas. Para refazê-las: `cd scripts/mapa`, baixe `ne_10m_rivers_lake_centerlines.json` (Natural Earth) em `ne/` e rode `python3 get.py && python3 out.py` (precisa de numpy e Pillow). `fix.json` corrige à mão onde passa cada tipo de água perto de Manaus.
- O logo está em `src/components/letters.ts`, gerado por `scripts/logo.py`.
- Ao mudar o `sw.js`, suba o número dos nomes de cache.

</details>

## Dados e créditos

- **Cotas:** [Agência Nacional de Águas e Saneamento Básico (ANA)](https://www.gov.br/ana) e [Porto de Manaus](https://www.portodemanaus.com.br). São Gabriel da Cachoeira, Santa Isabel e Coari usam também o [boletim semanal do SGB](https://sace.sgb.gov.br), quando a ANA atrasa.
- **Cotas de inundação:** boletins da ANA e do Serviço Geológico do Brasil (SGB).
- **Contorno dos rios:** fonte EC JRC/Google, Global Surface Water (Landsat, 1984 a 2021).
- **Relevo:** Terrain Tiles, na AWS. **Fronteiras:** Natural Earth, domínio público.
- **Letras:** o logo parte da fonte Rye e os textos usam Atkinson Hyperlegible Next, as duas com licença OFL.

Cada estação mede a partir de um zero próprio, então cotas de cidades diferentes não se comparam diretamente. O site é independente e não tem vínculo com esses órgãos.

## Licença

O código e os desenhos são livres para usar, mudar e distribuir, com a [licença MIT](LICENSE). Os dados, as fontes e as imagens de satélite listados acima continuam com as condições de quem os publica.

Achou um erro ou tem uma ideia? [Abra uma issue](https://github.com/Enrikenobi/banzeiro/issues).
