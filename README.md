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

A água que passa rio acima chega dias ou semanas depois. Por isso a conta olha para a própria estação e para as estações rio acima. Em Manaus, elas são Manacapuru, Coari, Fonte Boa, Tabatinga, Barcelos e São Gabriel. Quem está sem leitura há mais de 10 dias fica de fora naquele dia.

### 1. Os números que entram

De cada estação $`i`$ saem três números: a cota e quanto ela mudou em 7 e em 20 dias.

```math
\begin{aligned}
x_{i1} &= c_i(t_i) \\
x_{i2} &= c_i(t_i) - c_i(t_i - 7) \\
x_{i3} &= c_i(t_i) - c_i(t_i - 20)
\end{aligned}
```

Aqui, $`t_i`$ é o dia da última leitura da estação $`i`$. Cada número é comparado com a média $`\mu_{ij}`$ e o desvio padrão $`\sigma_{ij}`$ que ele tem nesta época do ano:

```math
z_{ij} = \frac{x_{ij} - \mu_{ij}}{\sigma_{ij}}
```

### 2. A previsão

Para cada prazo $`h`$, de 1 a 30 dias, a cota prevista é a de hoje, mais o que o rio costuma mudar nesta época, mais o que cada estação acrescenta ou tira:

```math
\hat{c}_{t+h} = c_t + \alpha_h + \sum_{i} \sum_{j=1}^{3} \beta_{hij}\, z_{ij}
```

| Símbolo | O que é |
|---|---|
| $`\hat{c}_{t+h}`$ | cota prevista para daqui a $`h`$ dias |
| $`c_t`$ | cota da última leitura |
| $`\alpha_h`$ | mudança esperada nesta época, com todas as estações na média |
| $`\beta_{hij}`$ | peso do número $`j`$ da estação $`i`$ no prazo $`h`$ |

### 3. De onde vêm os pesos

Os pesos são ajustados com o passado. De cada ano entram datas de 5 em 5 dias, até 45 dias antes e depois da data de hoje. Para cada data $`k`$ do histórico, a conta tenta acertar a mudança que de fato aconteceu, $`y_{kh} = c_{k+h} - c_k`$. Como $`k`$ pode cair $`q_k`$ dias antes ou depois da data de hoje, dois termos descontam essa diferença:

```math
\begin{aligned}
\hat{y}_{kh} = \alpha_h &+ \gamma_{h1}\,\frac{q_k}{45} + \gamma_{h2} \left( \frac{q_k}{45} \right)^{2} \\
&+ \sum_{i} \sum_{j=1}^{3} \beta_{hij}\, z_{kij}
\end{aligned}
```

Hoje $`q = 0`$, então esses dois termos somem e sobra a fórmula do passo 2. Os pesos escolhidos são os que deixam a menor soma de erros ao quadrado, com um freio contra pesos exagerados (regressão ridge):

```math
\begin{aligned}
\min_{\alpha,\,\beta,\,\gamma}\ &\sum_{k=1}^{N} \left( y_{kh} - \hat{y}_{kh} \right)^{2} \\
&+ \lambda N \left( \sum_{i,\,j} \beta_{hij}^{\,2} + \gamma_{h1}^{\,2} + \gamma_{h2}^{\,2} \right)
\end{aligned}
```

A força do freio é $`\lambda = 0{,}03`$. Ele é necessário porque estações vizinhas sobem juntas. Sem ele, uma poderia ganhar um peso enorme e a outra um peso negativo só para compensar. A solução é direta, sem tentativa e erro:

```math
\begin{gathered}
\mathbf{w}_h = \left( Z^{\top} Z + \lambda N D \right)^{-1} Z^{\top} \mathbf{y}_h \\
D = \mathrm{diag}(0, 1, \dots, 1)
\end{gathered}
```

Cada linha de $`Z`$ é uma data do histórico, e $`\mathbf{w}_h`$ reúne $`\alpha_h`$, $`\gamma_h`$ e $`\beta_h`$. O zero em $`D`$ deixa $`\alpha_h`$ livre do freio.

### 4. O tamanho do erro

A conta é refeita para os últimos 30 anos do histórico, em datas a até 15 dias da de hoje. O ano testado nunca entra no ajuste, e o atraso das leituras é igual ao de hoje. O erro de cada teste e o erro médio são:

```math
e_{kh} = y_{kh} - \hat{y}_{kh} \qquad \bar{e}_h = \frac{1}{M} \sum_{k=1}^{M} \left| e_{kh} \right|
```

A faixa provável vai do percentil 10 ao 90 desses erros, portanto contém 80% dos casos testados:

```math
\begin{aligned}
\text{de}\quad &\hat{c}_{t+h} + \min\left(0,\ Q_{10}(e_h)\right) \\
\text{a}\quad &\hat{c}_{t+h} + \max\left(0,\ Q_{90}(e_h)\right)
\end{aligned}
```

A faixa mais escura do gráfico usa os percentis 25 e 75, que contêm metade dos casos.

### Exemplo: Manaus, tarde de 25 de dezembro de 2026

Cotas e variações em metros. A última coluna é o que cada estação soma à previsão de 7 dias, ou seja, $`\sum_j \beta_{7ij}\, z_{ij}`$.

| Estação | Leitura | Cota | Em 7 dias | Em 20 dias | Soma |
|---|---|---:|---:|---:|---:|
| Manaus | 25/12 | 18,51 | +1,40 | +2,65 | +0,36 |
| Manacapuru | 25/12 | 9,88 | +1,32 | +3,16 | +0,19 |
| Coari | 22/12 | 8,61 | +1,78 | +3,41 | +0,08 |
| Fonte Boa | 25/12 | 17,82 | +0,88 | +5,27 | +0,15 |
| Tabatinga | 25/12 | 9,53 | +0,58 | +5,33 | −0,09 |
| Barcelos | 25/12 | 3,39 | −0,05 | +0,84 | −0,04 |
| São Gabriel | 22/12 | 6,90 | −0,88 | +0,43 | −0,05 |

O esperado nesta época é uma subida de $`\alpha_7 = 0{,}42`$ m. Então:

```math
\begin{aligned}
\hat{c}_{t+7} &= 18{,}51 + 0{,}42 + 0{,}36 + 0{,}19 \\
&\quad + 0{,}08 + 0{,}15 - 0{,}09 - 0{,}04 - 0{,}05 \\
&= 19{,}53\ \text{m}
\end{aligned}
```

Em 210 testes, o erro médio desse prazo foi de 10 cm, e a faixa provável ficou entre 19,38 e 19,68 m. Supor que o rio ficaria parado teria errado 53 cm. A página [Previsão](https://banzeiro-am.vercel.app/pt/previsao/manaus) mostra a mesma conta com os números do dia.

### Vale a pena usar as estações rio acima?

Em testes de 1990 a 2025, em todas as épocas do ano, elas reduziram o erro médio em Manaus:

| Prazo | Só o histórico de Manaus (anos parecidos) | Com as estações rio acima | Redução |
|---|---:|---:|---:|
| 7 dias | 11 cm | 7 cm | 36% |
| 15 dias | 28 cm | 19 cm | 32% |
| 30 dias | 54 cm | 45 cm | 17% |

## O pico da próxima cheia

De novembro a meados de junho, o site estima o pico da cheia. No resto do ano, estima a mínima da vazante. É outra regressão, com um resultado por ano:

```math
\hat{y} = a + \sum_{i} b_i\, x_i
```

Os $`x_i`$ são a cota de hoje na estação, as cotas rio acima e o índice do El Niño ([ONI, da NOAA](https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt)). O site testa da conta mais simples à mais completa. Uma versão com mais variáveis só fica se errar ao menos 5% menos que a anterior nos mesmos anos:

```math
\bar{e}_{\text{nova}} < 0{,}95\ \bar{e}_{\text{anterior}}
```

O ajuste também é ridge, com $`\lambda = 0{,}5`$ quando entram as estações rio acima e $`\lambda = 0`$ quando não entram. O resultado nunca fica abaixo da cota de hoje, na cheia, nem acima dela, na vazante.

No mesmo dia do exemplo acima, a conta de Manaus era esta, com cotas em metros e o ONI em °C:

| Entrada | Valor $`x_i`$ | Peso $`b_i`$ | $`b_i\, x_i`$ |
|---|---:|---:|---:|
| Manaus | 18,51 | +0,033 | +0,61 |
| Manacapuru | 9,88 | −0,028 | −0,28 |
| Coari | 8,61 | −0,020 | −0,17 |
| Fonte Boa | 17,82 | −0,007 | −0,12 |
| Tabatinga | 9,53 | +0,033 | +0,31 |
| Barcelos | 3,39 | +0,113 | +0,38 |
| São Gabriel | 6,90 | +0,287 | +1,98 |
| El Niño (ONI de outubro) | 2,73 | −0,285 | −0,78 |

```math
\hat{y} = 25{,}56 + \sum_{i=1}^{8} b_i\, x_i \approx 27{,}51\ \text{m}
```

Os pesos da tabela estão arredondados, então a soma à mão pode diferir em alguns centímetros. A faixa provável ia de 26,36 a 28,50 m. O erro médio nos anos passados é de 65 cm, contra 78 cm de quem repetisse a média do passado. A vantagem é pequena: com tantos meses de antecedência, vale mais a faixa que o número.

## Outras contas

<details>
<summary><b>Faixa normal e situação do rio</b></summary>

Para cada dia do ano $`d`$, junta as cotas de todos os outros anos, até 3 dias antes e depois, e toma os percentis 10 e 90:

```math
\begin{aligned}
\text{faixa}(d) &= \left[\ Q_{10}(C_d),\ Q_{90}(C_d)\ \right] \\
C_d &= \left\{\, c(a, d + s) \,\right\} \\
&\quad\ a \neq \text{ano atual},\ \ |s| \le 3
\end{aligned}
```

O rio esteve dentro dela em cerca de 8 de cada 10 anos. A situação de hoje compara a cota só com a mesma data dos outros anos, $`S`$, e exige ao menos 10 anos de medição:

```math
\begin{cases}
\text{abaixo do normal} & \text{se } c_t < Q_{10}(S) \\
\text{acima do normal} & \text{se } c_t > Q_{90}(S) \\
\text{dentro do normal} & \text{nos outros casos}
\end{cases}
```

</details>

<details>
<summary><b>Anos parecidos</b></summary>

Compara três números de hoje (cota e variações em 7 e 30 dias) com os de cada ano $`a`$, em datas a até 15 dias da de hoje. Cada diferença é dividida pela variação típica $`\sigma_j`$:

```math
d_a = \sqrt{\sum_{j=1}^{3} \left( \frac{x_j - x_{aj}}{\sigma_j} \right)^{2}}
```

Ficam os 12 anos de menor distância, e os mais próximos pesam mais:

```math
w_a = \frac{(d_a + 0{,}25)^{-1}}{\sum_{b=1}^{12} (d_b + 0{,}25)^{-1}}
```

Eles aparecem na página Previsão como comparação e não entram na conta principal.

</details>

<details>
<summary><b>Alerta de subida rápida</b></summary>

Avisa quando a subida em 7 dias alcança o percentil 99 de todas as subidas já medidas na estação:

```math
c_t - c_{t-7}\ \ge\ Q_{99}\left( \left\{\, c_k - c_{k-7} \,\right\} \right)
```

Em Manaus, esse limite é de 97 cm. O aviso espera a leitura anterior também mostrar subida forte, de ao menos 80% do limite, para não disparar por defeito do sensor.

</details>

<details>
<summary><b>Leituras descartadas</b></summary>

Um dia isolado sai das contas quando fica mais de 1 m acima, ou mais de 1 m abaixo, das medianas $`m`$ das medições vizinhas dos dois lados. As duas condições precisam valer:

```math
\begin{gathered}
\min\left( |c_t - m_{\text{antes}}|,\ |c_t - m_{\text{depois}}| \right) > 1\ \text{m} \\
(c_t - m_{\text{antes}})(c_t - m_{\text{depois}}) > 0
\end{gathered}
```

Mudanças que duram ficam, porque aí os vizinhos acompanham.

</details>

As contas estão em [`forecast.ts`](src/lib/forecast.ts), [`outlook.ts`](src/lib/outlook.ts), [`analysis.ts`](src/lib/analysis.ts), [`alerts.ts`](src/lib/alerts.ts) e [`series.ts`](src/lib/series.ts), com testes em [`tests`](tests).

São estimativas estatísticas, sem previsão de chuva. **Não substituem os alertas da Defesa Civil e do Serviço Geológico do Brasil.**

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
