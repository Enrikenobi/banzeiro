<p align="center">
  <a href="https://banzeiro-am.vercel.app"><img src="docs/capa.gif" width="880" alt="Página inicial: cena do Encontro das Águas com o Rio Negro e o Rio Solimões na altura real do dia, embarcações atravessando os dois rios, casa flutuante com pescador e a régua do porto entre os dois"></a>
</p>

<h1 align="center">Banzeiro</h1>

<p align="center">
  O nível dos rios Negro e Solimões, todo dia, desde 1902.<br>
  <a href="https://banzeiro-am.vercel.app"><b>banzeiro-am.vercel.app</b></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-1B513E"></a>
  <a href="https://github.com/Enrikenobi/banzeiro/actions/workflows/testes.yml"><img alt="Testes" src="https://github.com/Enrikenobi/banzeiro/actions/workflows/testes.yml/badge.svg"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-381C12">
  <img alt="Banco no Neon" src="https://img.shields.io/badge/Postgres-Neon-155863">
  <img alt="Português, inglês, espanhol e chinês" src="https://img.shields.io/badge/idiomas-PT%20EN%20ES%20ZH-C88E42">
</p>

Banzeiro é a onda que o barco deixa no rio. O site mostra a cota de hoje em Manaus, Manacapuru e outras 25 estações dos rios Negro, Solimões, Amazonas, Madeira, Purus e Juruá, compara com mais de um século de medições e estima os próximos 30 dias, com a conta aberta para quem quiser conferir.

*English: daily water levels of the Negro and Solimões rivers in the Amazon, with history since 1902, statistics, an open forecast method and an interactive map. The site is available in English.*

## No celular

<img align="right" src="docs/celular.gif" width="270" alt="Navegação no celular: Hoje, Histórico, Previsão, Mapa e o menu Mais">

O site funciona como um app:

- barra fixa embaixo com Hoje, Previsão, Mapa, Alertas e Mais;
- ao rolar, a cota da estação vai para a barra de cima;
- pode ser instalado na tela inicial, em **Mais → Instalar o app**;
- avisa quando o rio chega perto da inundação, entra em seca severa, sobe rápido demais ou cruza **cotas personalizadas** escolhidas por você (para a roça, o igarapé ou o calado do porto), em **Alertas**;
- gera **boletim pronto para WhatsApp e rádio comunitária** e oferece um **simulador de cenários & dias até cota crítica** (usando a previsão atual, a média histórica e o ritmo de anos marcantes como 2021, 2023 e 2024), em **Previsão**;
- oferece **API pública em JSON (`v1`)** com CORS aberto (`/api/v1/stations` e `/api/v1/forecast/:station`) para integração com Power BI, ERPs, Defesa Civil e pesquisas;
- mostra a **situação das cidades** do Amazonas (emergência ou alerta), com o boletim do estado e as portarias federais lado a lado, datas e documentos. As listas ficam em `src/lib/emergency.ts` e são conferidas à mão;
- os links de **Histórico** (`?p=…` ou `?de=…&ate=…`) e **Comparar** (`?anos=…`) guardam o recorte na URL para compartilhar;
- as páginas principais abrem sem internet, com as últimas leituras salvas;
- tem modo escuro (paleta amazônica *Areia de Rio & Tapajós*, contraste AA/AAA), que segue o aparelho ou fica fixo em **Mais → Aparência** e permanece preservado ao trocar de idioma;
- respeita quem desativa animações no aparelho (`prefers-reduced-motion`) e oferece skeletons suaves enquanto séries longas carregam;
- o link compartilhado leva uma imagem com a cota do dia.

No computador, as páginas usam a largura da tela, com as estações em abas no topo, cartões editoriais de resumo e previsão, gráficos e tabelas lado a lado.

### A cena viva do Encontro das Águas

A abertura da página inicial usa dados reais do dia e representa o encontro do Rio Negro com o Rio Solimões:

- **Água na altura real:** cada lado fica na cota de hoje, entre a mínima e a máxima históricas, subindo do recorde de seca ao abrir junto com os números e a régua central do porto;
- **Uma embarcação por vez:** o barco de recreio, a lancha expresso ("ajato") e o ribeirinho na canoa se revezam. O recreio vai do Negro ao Solimões; a lancha e a canoa fazem o caminho contrário. Todos passam por trás da régua e na frente da casa, que fica na margem. O ciclo fica mais curto quando os rios correm mais;
- **Vida ribeirinha:** um pescador e uma garça na varanda da casa flutuante; de vez em quando, o boto-cor-de-rosa salta no Solimões e garças cruzam o céu;
- **Interação direta:** tocar ou clicar na água levanta um banzeiro que balança a casa flutuante e as embarcações que estiverem passando naquele rio no momento.

<br clear="both">

### O céu acompanha a hora e o tempo de Manaus

O sol e a lua ficam no lugar certo da hora, e a pílula sob o letreiro mostra a hora local, a temperatura e a chance de chuva. Com nuvens, chuva ou trovoada na previsão, a cena também muda. Ao entardecer, a floresta e as embarcações ganham luz dourada; à noite, o cenário escurece e as janelas da casa, dos barcos, a lamparina da canoa e o farol da lancha acendem com reflexos acompanhando cada travessia sobre a água. A correnteza acelera quando o rio está subindo.

<img src="docs/ceu.png" alt="A mesma cena ao amanhecer, de dia, ao entardecer e à noite, com lua, estrelas e janelas acesas">

## Mapa

<img src="docs/mapa.gif" width="800" alt="Mapa da bacia com a linha do tempo rodando: as réguas de cada estação enchem e secam ao longo do ano">

O botão **Ver o pulso do rio** passa o último ano dia a dia. Cada marcador é uma régua que enche conforme a posição do rio entre a mínima e a máxima daquela estação. As cores separam rios de águas pretas, brancas e claras.

## Gráficos

| Histórico desde 1902 | Previsão de 30 dias |
| --- | --- |
| <img src="docs/historico.png" alt="Gráfico do histórico de Manaus nos últimos cinco anos"> | <img src="docs/previsao.png" alt="Previsão para 7, 15 e 30 dias com a faixa provável"> |
| **Comparação entre anos** | **125 anos em uma imagem** |
| <img src="docs/comparar.png" alt="Anos de 2021, 2024 e 2026 com o nome no fim de cada linha, sobre a faixa normal"> | <img src="docs/calor.png" alt="Mapa de calor: cada linha é um ano e cada coluna um dia, em vermelho abaixo do normal e em azul acima"> |

## Como a previsão é feita

A água que passa rio acima chega dias ou semanas depois. Por isso a conta olha para a própria estação e para as estações rio acima. Em Manaus, elas são Manacapuru, Coari, Fonte Boa, Tabatinga, Barcelos e São Gabriel. Quem está sem leitura há mais de 10 dias fica de fora naquele dia.

### 1. Os números que entram

De cada estação <i>i</i> saem três números: a cota e quanto ela mudou em 7 e em 20 dias.

<p align="center"><img src="docs/formulas/entradas.png" width="360" alt="Três números por estação: a cota do dia, a diferença para 7 dias antes e a diferença para 20 dias antes"></p>

Aqui, <i>t<sub>i</sub></i> é o dia da última leitura da estação <i>i</i>. Cada número é comparado com a média <i>μ<sub>ij</sub></i> e o desvio padrão <i>σ<sub>ij</sub></i> que ele tem nesta época do ano:

<p align="center"><img src="docs/formulas/padrao.png" width="360" alt="z = (x − μ) / σ"></p>

### 2. A previsão

Para cada prazo <i>h</i>, de 1 a 30 dias, a cota prevista é a de hoje, mais o que o rio costuma mudar nesta época, mais o que cada estação acrescenta ou tira:

<p align="center"><img src="docs/formulas/previsao.png" width="360" alt="Cota prevista = cota de hoje + mudança esperada na época + soma, em cada estação e em cada um dos três números, de peso × z"></p>

| Símbolo | O que é |
|---|---|
| <i>ĉ<sub>t+h</sub></i> | cota prevista para daqui a <i>h</i> dias |
| <i>c<sub>t</sub></i> | cota da última leitura |
| <i>α<sub>h</sub></i> | mudança esperada nesta época, com todas as estações na média |
| <i>β<sub>hij</sub></i> | peso do número <i>j</i> da estação <i>i</i> no prazo <i>h</i> |

### 3. De onde vêm os pesos

Os pesos são ajustados com o passado. De cada ano entram datas de 5 em 5 dias, até 45 dias antes e depois da data de hoje. Para cada data <i>k</i> do histórico, a conta tenta acertar a mudança que de fato aconteceu, <i>y<sub>kh</sub></i> = <i>c<sub>k+h</sub></i> − <i>c<sub>k</sub></i>. Como <i>k</i> pode cair <i>q<sub>k</sub></i> dias antes ou depois da data de hoje, dois termos descontam essa diferença:

<p align="center"><img src="docs/formulas/ajuste.png" width="360" alt="Mudança estimada = α + γ1 (q/45) + γ2 (q/45)² + soma de peso × z"></p>

Hoje <i>q</i> = 0, então esses dois termos somem e sobra a fórmula do passo 2. Os pesos escolhidos são os que deixam a menor soma de erros ao quadrado, com um freio contra pesos exagerados (regressão ridge):

<p align="center"><img src="docs/formulas/pesos.png" width="360" alt="Minimizar a soma dos erros ao quadrado mais λN vezes a soma dos pesos ao quadrado"></p>

A força do freio é <i>λ</i> = 0,03. Ele é necessário porque estações vizinhas sobem juntas. Sem ele, uma poderia ganhar um peso enorme e a outra um peso negativo só para compensar. A solução é direta, sem tentativa e erro:

<p align="center"><img src="docs/formulas/solucao.png" width="360" alt="w = (ZᵀZ + λND)⁻¹ Zᵀy, com D = diag(0, 1, …, 1)"></p>

Cada linha de <i>Z</i> é uma data do histórico, e <b>w</b><i><sub>h</sub></i> reúne <i>α<sub>h</sub></i>, <i>γ<sub>h</sub></i> e <i>β<sub>h</sub></i>. O zero em <i>D</i> deixa <i>α<sub>h</sub></i> livre do freio.

### 4. O tamanho do erro

A conta é refeita para os últimos 30 anos do histórico, em datas a até 15 dias da de hoje. O ano testado nunca entra no ajuste, e o atraso das leituras é igual ao de hoje. O erro de cada teste e o erro médio são:

<p align="center"><img src="docs/formulas/erro.png" width="360" alt="Erro = mudança real − mudança estimada; erro médio = média dos erros em valor absoluto"></p>

A faixa provável vai do percentil 10 ao 90 desses erros, portanto contém 80% dos casos testados:

<p align="center"><img src="docs/formulas/faixa-provavel.png" width="360" alt="De ĉ + min(0, percentil 10 dos erros) a ĉ + max(0, percentil 90 dos erros)"></p>

A faixa mais escura do gráfico usa os percentis 25 e 75, que contêm metade dos casos.

### Exemplo: Manaus, tarde de 25 de dezembro de 2026

Cotas e variações em metros. As leituras são de 25/12, menos as de Coari e São Gabriel, de 22/12. A última coluna é o que cada estação soma à previsão de 7 dias, ou seja, a soma dos três pesos × <i>z</i> dela.

| Estação | Cota | Em 7 dias | Em 20 dias | Soma |
|---|---:|---:|---:|---:|
| Manaus | 18,51 | +1,40 | +2,65 | +0,36 |
| Manacapuru | 9,88 | +1,32 | +3,16 | +0,19 |
| Coari | 8,61 | +1,78 | +3,41 | +0,08 |
| Fonte Boa | 17,82 | +0,88 | +5,27 | +0,15 |
| Tabatinga | 9,53 | +0,58 | +5,33 | −0,09 |
| Barcelos | 3,39 | −0,05 | +0,84 | −0,04 |
| São Gabriel | 6,90 | −0,88 | +0,43 | −0,05 |

O esperado nesta época é uma subida de <i>α</i><sub>7</sub> = 0,42 m. Então:

<p align="center"><img src="docs/formulas/exemplo.png" width="360" alt="18,51 + 0,42 + 0,36 + 0,19 + 0,08 + 0,15 − 0,09 − 0,04 − 0,05 = 19,53 m"></p>

Em 210 testes, o erro médio desse prazo foi de 10 cm, e a faixa provável ficou entre 19,38 e 19,68 m. Supor que o rio ficaria parado teria errado 53 cm. A página [Previsão](https://banzeiro-am.vercel.app/pt/previsao/manaus) mostra a mesma conta com os números do dia.

### Previsto e acontecido

O teste acima usa o passado. Desde 27 de dezembro de 2026, o site também guarda no banco a primeira previsão de cada dia, para 1, 3, 7, 15 e 30 dias, sem refazer depois. Quando o dia chega, a página [Previsão](https://banzeiro-am.vercel.app/pt/previsao/manaus) mostra o erro médio, quantas vezes a cota caiu dentro da faixa provável e o quanto erraria quem supusesse o rio parado. O código está em `src/lib/record.ts`.

### Vale a pena usar as estações rio acima?

Em testes de 1990 a 2025, em todas as épocas do ano, elas reduziram o erro médio em Manaus:

| Prazo | Só o histórico de Manaus (anos parecidos) | Com as estações rio acima | Redução |
|---|---:|---:|---:|
| 7 dias | 11 cm | 7 cm | 36% |
| 15 dias | 28 cm | 19 cm | 32% |
| 30 dias | 54 cm | 45 cm | 17% |

## O pico da próxima cheia

De novembro a meados de junho, o site estima o pico da cheia. No resto do ano, estima a mínima da vazante. É outra regressão, com um resultado por ano:

<p align="center"><img src="docs/formulas/pico.png" width="360" alt="ŷ = a + soma de b × x"></p>

Os <i>x<sub>i</sub></i> são a cota de hoje na estação, as cotas rio acima e o índice do El Niño ([ONI, da NOAA](https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt)). O site testa da conta mais simples à mais completa. Uma versão com mais variáveis só fica se errar ao menos 5% menos que a anterior nos mesmos anos:

<p align="center"><img src="docs/formulas/escolha.png" width="360" alt="Erro médio da conta nova &lt; 0,95 × erro médio da anterior"></p>

O ajuste também é ridge, com <i>λ</i> = 0,5 quando entram as estações rio acima e <i>λ</i> = 0 quando não entram. O resultado nunca fica abaixo da cota de hoje, na cheia, nem acima dela, na vazante.

No mesmo dia do exemplo acima, a conta de Manaus era esta, com cotas em metros e o ONI em °C:

| Entrada | Valor <i>x<sub>i</sub></i> | Peso <i>b<sub>i</sub></i> | <i>b<sub>i</sub> x<sub>i</sub></i> |
|---|---:|---:|---:|
| Manaus | 18,51 | +0,033 | +0,61 |
| Manacapuru | 9,88 | −0,028 | −0,28 |
| Coari | 8,61 | −0,020 | −0,17 |
| Fonte Boa | 17,82 | −0,007 | −0,12 |
| Tabatinga | 9,53 | +0,033 | +0,31 |
| Barcelos | 3,39 | +0,113 | +0,38 |
| São Gabriel | 6,90 | +0,287 | +1,98 |
| El Niño (ONI de outubro) | 2,73 | −0,285 | −0,78 |

<p align="center"><img src="docs/formulas/exemplo-pico.png" width="360" alt="ŷ = 25,56 + soma das oito parcelas ≈ 27,51 m"></p>

Os pesos da tabela estão arredondados, então a soma à mão pode diferir em alguns centímetros. A faixa provável ia de 26,36 a 28,50 m. O erro médio nos anos passados é de 65 cm, contra 78 cm de quem repetisse a média do passado. A vantagem é pequena: com tantos meses de antecedência, vale mais a faixa que o número.

## Outras contas

### Faixa normal e situação do rio

Para cada dia do ano <i>d</i>, junta as cotas de todos os outros anos, até 3 dias antes e depois, e toma os percentis 10 e 90:

<p align="center"><img src="docs/formulas/faixa-normal.png" width="360" alt="Faixa do dia d: do percentil 10 ao 90 das cotas dos outros anos, até 3 dias antes e depois"></p>

O rio esteve dentro dela em cerca de 8 de cada 10 anos. A situação de hoje compara a cota só com a mesma data dos outros anos, <i>S</i>, e exige ao menos 10 anos de medição:

<p align="center"><img src="docs/formulas/situacao.png" width="360" alt="Abaixo do normal se a cota é menor que o percentil 10; acima se é maior que o percentil 90; dentro do normal nos outros casos"></p>

### Anos parecidos

Compara três números de hoje (cota e variações em 7 e 30 dias) com os de cada ano <i>a</i>, em datas a até 15 dias da de hoje. Cada diferença é dividida pela variação típica <i>σ<sub>j</sub></i>:

<p align="center"><img src="docs/formulas/distancia.png" width="360" alt="d = raiz da soma de ((x de hoje − x do ano) / σ)² nos três números"></p>

Ficam os 12 anos de menor distância, e os mais próximos pesam mais:

<p align="center"><img src="docs/formulas/peso-dos-anos.png" width="360" alt="Peso do ano = (d + 0,25)⁻¹ dividido pela soma do mesmo valor nos 12 anos"></p>

Eles aparecem na página Previsão como comparação e não entram na conta principal.

### Alerta de subida rápida

Avisa quando a subida em 7 dias alcança o percentil 99 de todas as subidas já medidas na estação:

<p align="center"><img src="docs/formulas/subida.png" width="360" alt="Cota de hoje − cota de 7 dias antes ≥ percentil 99 de todas as subidas em 7 dias"></p>

Em Manaus, esse limite é de 97 cm. O aviso espera a leitura anterior também mostrar subida forte, de ao menos 80% do limite, para não disparar por defeito do sensor.

### Alerta de seca severa

Avisa quando a cota entra entre as 10% piores mínimas anuais já medidas na estação (considerando só anos completos, com pelo menos 10 anos de série), também exigindo confirmação da leitura anterior e só rearmando depois de subir 30 cm acima da referência.

### Leituras descartadas

Um dia isolado sai das contas quando fica mais de 1 m acima, ou mais de 1 m abaixo, das medianas <i>m</i> das medições vizinhas dos dois lados. As duas condições precisam valer:

<p align="center"><img src="docs/formulas/descarte.png" width="360" alt="A menor das distâncias às medianas de antes e de depois passa de 1 m, e as duas diferenças têm o mesmo sinal"></p>

Mudanças que duram ficam, porque aí os vizinhos acompanham.

As contas estão em [`forecast.ts`](src/lib/forecast.ts), [`outlook.ts`](src/lib/outlook.ts), [`analysis.ts`](src/lib/analysis.ts), [`alerts.ts`](src/lib/alerts.ts) e [`series.ts`](src/lib/series.ts), com testes em [`tests`](tests).

São estimativas estatísticas, sem previsão de chuva. **Não substituem os alertas da Defesa Civil e do Serviço Geológico do Brasil.**

## Como funciona

<p align="center"><img src="docs/fluxo.png" width="360" alt="ANA, SGB e Porto de Manaus alimentam a coleta, que grava no banco de dados no Neon. Dali saem as contas e, delas, as páginas em 4 idiomas na Vercel."></p>

| Parte | Onde | O que faz |
| --- | --- | --- |
| Coleta | `src/lib/ana.ts`, `porto.ts`, `sgb.ts`, `sync.ts` | Lê as fontes e grava no banco. Roda de hora em hora pela Vercel e quando alguém abre o site, no máximo a cada 20 minutos por estação. |
| Aviso de falha | `src/lib/health.ts`, `watch.ts`, `.github/workflows/coleta.yml` | A cada coleta, o site confere se está tudo em dia. Se não estiver, manda uma notificação só ao celular de quem cuida do site, e outra quando normalizar. Quando o agendamento do GitHub roda, ele também abre uma issue. |
| Tempo | `src/lib/weather.ts` | Previsão do tempo em Manaus, do MET Norway, buscada de hora em hora. Só aparece no site: não entra na previsão do rio. |
| Previsão | `src/lib/forecast.ts`, `outlook.ts` | Regressões com as estações rio acima (30 dias, e pico ou mínima da estação) e teste do erro no histórico. |
| Compartilhamento | `src/app/cartao/` | Desenha a imagem que aparece no WhatsApp e nas redes, com a cota do dia de cada estação. |
| Contas | `src/lib/analysis.ts` | Faixa normal, recordes e anos parecidos. |
| Alertas | `src/lib/alerts.ts`, `push.ts`, `src/app/api/alerts` | Depois de cada coleta, compara a cota com inundação, seca severa, subidas rápidas e limiares personalizados por aparelho (`custom_alerts`), enviando notificações (Web Push). |
| Boletim e cenários | `src/lib/bulletin.ts`, `scenarios.ts`, `BulletinShare.tsx`, `ScenarioTool.tsx` | Gera boletim pronto para WhatsApp e rádio comunitária e calcula dias estimados até cotas críticas sob a previsão de 30 dias e trajetórias históricas (média, 2021, 2023, 2024). |
| API pública v1 | `src/app/api/v1/stations`, `src/app/api/v1/forecast/[station]` | Endpoints JSON abertos com CORS e cache de 15 min para sistemas de logística/PIM, Defesa Civil, Power BI e pesquisas. |
| Segurança e rotas | `next.config.ts`, `src/proxy.ts`, `src/lib/rateLimit.ts`, `cron.ts` | Cabeçalhos de segurança (CSP), negociação de idioma (`Accept-Language` com pesos `q=`), proteção contra abuso em `/api/alerts` e autenticação opcional via `CRON_SECRET` em `/api/refresh`. |
| Privacidade | `src/app/[lang]/privacidade`, `src/components/Consent.tsx` | Política de privacidade e contagem de visitas (Vercel Web Analytics), carregada só depois que o visitante aceita. |
| Páginas | `src/app/[lang]` | Refeitas a cada 15 minutos ou quando chegam dados novos, com cache de leitura (`unstable_cache`) invalidado por tag após a coleta. |
| Desenhos e tema | `src/components` | Cena fluvial animada, letreiro amazônico, gráficos, mapa (Leaflet), skeletons de carregamento e tema claro/escuro persistente entre idiomas. |
| Textos | `src/i18n` | Um arquivo por idioma (`pt`, `en`, `es`, `zh`). |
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
# macOS / Linux
DATABASE_URL=postgres://u:p@localhost/db NEON_FETCH_ENDPOINT=http://localhost:4444/sql npm run dev

# Windows (PowerShell)
$env:DATABASE_URL="postgres://u:p@localhost/db"; $env:NEON_FETCH_ENDPOINT="http://localhost:4444/sql"; npm run dev
```

### Verificação e testes

```sh
npm run lint        # Biome (src e tests)
npm run typecheck   # TypeScript (tsc --noEmit)
npm test            # Vitest (unitários + integração Postgres em memória com PGlite)
npm run build       # Build de produção Next.js 16 (Turbopack)
```

Em produção basta `DATABASE_URL`, a string de conexão do Neon (o esquema e os índices estão em [`db/schema.sql`](db/schema.sql)). Opcionalmente, definir `CRON_SECRET` na Vercel e nos secrets do GitHub Actions protege `/api/refresh` com `Authorization: Bearer`.

<details>
<summary>Notas para quem for mexer</summary>

- `flood`, `severeFlood` e `since`, em `src/lib/stations.ts`, guardam as referências de cada estação. `since` ignora anos em que o zero da régua era outro.
- As imagens em `public/mapa` já vêm prontas. Para refazê-las: `cd scripts/mapa`, baixe `ne_10m_rivers_lake_centerlines.json` (Natural Earth) em `ne/` e rode `python3 get.py && python3 out.py` (precisa de numpy e Pillow). `fix.json` corrige à mão onde passa cada tipo de água perto de Manaus.
- O logo está em `src/components/letters.ts`, gerado por `scripts/logo.py`.
- As fórmulas deste README são imagens, porque o app do GitHub não desenha LaTeX. O texto delas está em `scripts/formulas.json`; `node scripts/formulas.mjs` refaz os arquivos de `docs/formulas` (precisa do Playwright).
- Ao mudar o `sw.js`, suba o número dos nomes de cache.

</details>

## Dados e créditos

- **Cotas:** [Agência Nacional de Águas e Saneamento Básico (ANA)](https://www.gov.br/ana) e [Porto de Manaus](https://www.portodemanaus.com.br). São Gabriel da Cachoeira, Santa Isabel, Coari e Careiro usam também o [boletim semanal do SGB](https://sace.sgb.gov.br), quando a ANA atrasa.
- **Tempo:** [MET Norway](https://api.met.no/), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Cotas de inundação:** boletins da ANA e do Serviço Geológico do Brasil (SGB).
- **Contorno dos rios:** fonte EC JRC/Google, Global Surface Water (Landsat, 1984 a 2021).
- **Relevo:** Terrain Tiles, na AWS. **Fronteiras:** Natural Earth, domínio público.
- **Letras:** o logo parte da fonte Rye, os títulos usam Fraunces (reduzida ao alfabeto latino, em `src/app/fontes`) e os textos e números usam Atkinson Hyperlegible Next, todas com licença OFL.

Cada estação mede a partir de um zero próprio, então cotas de cidades diferentes não se comparam diretamente. O site é independente e não tem vínculo com esses órgãos.

## Licença

O código e os desenhos são livres para usar, mudar e distribuir, com a [licença MIT](LICENSE). Os dados, as fontes e as imagens de satélite listados acima continuam com as condições de quem os publica.

Achou um erro ou tem uma ideia? [Abra uma issue](https://github.com/Enrikenobi/banzeiro/issues).
