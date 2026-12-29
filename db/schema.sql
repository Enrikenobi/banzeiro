-- Já aplicado no Neon. Use este arquivo para recriar o banco do zero.
CREATE TABLE IF NOT EXISTS stations (
  code text PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL, river text NOT NULL,
  lat double precision NOT NULL, lng double precision NOT NULL, sort int NOT NULL
);
-- Uma cota por dia. "source" é consistida | porto | bruta | telemetria | sgb (da mais para a menos confiável).
CREATE TABLE IF NOT EXISTS daily_levels (
  station_code text NOT NULL REFERENCES stations(code), day date NOT NULL, level_cm real NOT NULL,
  source text NOT NULL CHECK (source IN ('sgb', 'telemetria', 'bruta', 'porto', 'consistida')),
  updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (station_code, day)
);
-- Leituras automáticas recentes, com hora.
CREATE TABLE IF NOT EXISTS readings (
  station_code text NOT NULL REFERENCES stations(code), measured_at timestamptz NOT NULL,
  level_cm real NOT NULL, PRIMARY KEY (station_code, measured_at)
);
-- Trava e registro de cada sincronização.
CREATE TABLE IF NOT EXISTS sync_jobs (
  key text PRIMARY KEY, last_started timestamptz, last_success timestamptz, last_error text,
  rows_written int NOT NULL DEFAULT 0, cursor_day date
);
INSERT INTO stations (code, slug, name, river, lat, lng, sort) VALUES
 ('14990000','manaus','Manaus','negro',-3.1383,-60.0272,1),
 ('14100000','manacapuru','Manacapuru','solimoes',-3.3106,-60.6094,2),
 ('14480002','barcelos','Barcelos','negro',-0.9658,-62.9314,3),
 ('14400000','tapuruquara','Santa Isabel do Rio Negro','negro',-0.4219,-65.0192,4),
 ('14320001','sao-gabriel','São Gabriel da Cachoeira','negro',-0.1361,-67.0847,5),
 ('10100000','tabatinga','Tabatinga','solimoes',-4.2347,-69.9447,6),
 ('12351000','fonte-boa','Fonte Boa','solimoes',-2.4914,-66.0619,7),
 ('13150000','itapeua','Coari (Itapéua)','solimoes',-4.0580,-63.0278,8),
 ('15040000','careiro','Careiro','amazonas',-3.1964,-59.8347,9),
 ('16030000','itacoatiara','Itacoatiara','amazonas',-3.1536,-58.4114,10),
 ('16350002','parintins','Parintins','amazonas',-2.6306,-56.7517,11),
 ('17050001','obidos','Óbidos','amazonas',-1.9192,-55.5131,12)
ON CONFLICT (code) DO NOTHING;
-- Madeira, Purus e Juruá (db/rios.sql).
INSERT INTO stations (code, slug, name, river, lat, lng, sort) VALUES
 ('15400000','porto-velho','Porto Velho (RO)','madeira',-8.7483,-63.9169,13),
 ('15630000','humaita','Humaitá','madeira',-7.5028,-63.0183,14),
 ('15700000','manicore','Manicoré','madeira',-5.8167,-61.3019,15),
 ('15860000','novo-aripuana','Novo Aripuanã (Vista Alegre)','madeira',-4.8972,-60.0253,16),
 ('15900000','borba','Borba','madeira',-4.3892,-59.5986,17),
 ('13710001','boca-do-acre','Boca do Acre (Valparaíso)','purus',-8.6533,-67.375,18),
 ('13870000','labrea','Lábrea','purus',-7.2581,-64.7975,19),
 ('13880000','canutama','Canutama','purus',-6.5389,-64.3858,20),
 ('13962000','aruma','Arumã (Beruri)','purus',-4.7286,-62.1453,21),
 ('13990000','beruri','Beruri','purus',-3.8989,-61.3742,22),
 ('12520000','ipixuna','Ipixuna','jurua',-7.0556,-71.6892,23),
 ('12550000','eirunepe','Eirunepé','jurua',-6.6844,-69.8811,24),
 ('12700000','itamarati','Itamarati (Santos Dumont)','jurua',-6.4403,-68.2461,25),
 ('12840000','carauari','Carauari (Gavião)','jurua',-4.8392,-66.8506,26),
 ('12842000','jurua','Juruá (Forte das Graças)','jurua',-3.6414,-66.1031,27),
 ('12845000','vila-bittencourt','Vila Bittencourt','japura',-1.3947,-69.4283,28),
 ('12850000','acanaui','Acanauí','japura',-1.8211,-66.6092,29),
 ('12872000','maraa','Maraã','japura',-1.8611,-65.5989,30),
 ('10200000','palmeiras-do-javari','Palmeiras do Javari','javari',-5.1389,-72.8136,31),
 ('10500000','estirao-do-repouso','Estirão do Repouso','javari',-4.3408,-70.9056,32),
 ('12900001','tefe','Tefé (Missões)','solimoes',-3.3758,-64.6547,33),
 ('13150003','coari','Coari','solimoes',-4.0856,-63.0833,34),
 ('14260000','uaracu','Uaraçu','uaupes',0.4769,-69.1281,35),
 ('14280001','taraqua','Taraquá','uaupes',0.1303,-68.5386,36),
 ('15910000','sucunduri','Sucunduri (Apuí)','sucunduri',-6.7956,-59.0422,37),
 ('12240000','porto-seguro','Porto Seguro (Jutaí)','jutai',-3.3372,-67.4917,38),
 ('11444900','ipiranga-novo','Ipiranga Novo','ica',-2.9297,-69.6931,39),
 ('14230000','missao-icana','Missão Içana','icana',1.0744,-67.5947,40),
 ('12680000','envira','Envira','tarauaca',-7.4281,-70.0225,41),
 ('16100000','cachoeira-morena','Cachoeira Morena','uatuma',-2.1061,-59.3442,42)
ON CONFLICT (code) DO NOTHING;
-- Alertas no celular. "app_keys" guarda o par de chaves das notificações, criado pelo próprio site.
CREATE TABLE IF NOT EXISTS app_keys (name text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS alerts (
  id serial PRIMARY KEY, station_code text NOT NULL REFERENCES stations(code),
  kind text NOT NULL CHECK (kind IN ('near', 'flood', 'severe', 'rise', 'drought')),
  day date NOT NULL, level_cm real NOT NULL, change_cm real, created_at timestamptz NOT NULL DEFAULT now()
);
-- Avisos já dados e ainda valendo; a linha sai quando o rio baixa.
CREATE TABLE IF NOT EXISTS alert_state (station_code text NOT NULL REFERENCES stations(code), kind text NOT NULL, PRIMARY KEY (station_code, kind));
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint text PRIMARY KEY, p256dh text NOT NULL, auth text NOT NULL,
  lang text NOT NULL CHECK (lang IN ('pt', 'en', 'es', 'zh')), stations text[] NOT NULL,
  last_alert int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
-- Limiares escolhidos por cada aparelho (ex.: cota da roça, do igarapé ou do calado operacional).
CREATE TABLE IF NOT EXISTS custom_alerts (
  id serial PRIMARY KEY,
  endpoint text NOT NULL REFERENCES push_subs(endpoint) ON DELETE CASCADE,
  station_code text NOT NULL REFERENCES stations(code),
  dir text NOT NULL CHECK (dir IN ('above', 'below')),
  target_cm real NOT NULL,
  armed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (endpoint, station_code, dir, target_cm)
);
CREATE INDEX IF NOT EXISTS alerts_created_at_idx ON alerts (created_at DESC);
CREATE INDEX IF NOT EXISTS push_subs_last_alert_idx ON push_subs (last_alert);
CREATE INDEX IF NOT EXISTS push_subs_stations_idx ON push_subs USING gin (stations);
CREATE INDEX IF NOT EXISTS custom_alerts_station_idx ON custom_alerts (station_code);
-- A primeira previsão de cada dia, como foi publicada, para medir o acerto depois. "base_cm" é a cota do dia em que foi feita.
CREATE TABLE IF NOT EXISTS forecasts (
  station_code text NOT NULL REFERENCES stations(code), made_day date NOT NULL, horizon int NOT NULL,
  base_cm real NOT NULL, cm real NOT NULL, lo real NOT NULL, hi real NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (station_code, made_day, horizon)
);
-- Índice do El Niño (ONI, NOAA). "month" é o mês central do trimestre: ano × 12 + mês (0 a 11).
CREATE TABLE IF NOT EXISTS oni (month int PRIMARY KEY, value real NOT NULL);
-- Previsão do tempo em Manaus (MET Norway), hora a hora. "span" é quantas horas a chuva da linha cobre.
CREATE TABLE IF NOT EXISTS weather (
  at timestamptz PRIMARY KEY, span int NOT NULL, temp real NOT NULL, lo real NOT NULL, hi real NOT NULL,
  rain real NOT NULL, kind text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
