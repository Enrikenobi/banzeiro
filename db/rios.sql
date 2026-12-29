-- Estações do Madeira, do Purus, do Juruá, do Japurá e do Javari. Rodar no Neon antes de publicar a versão que as mostra; pode repetir.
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
 ('10500000','estirao-do-repouso','Estirão do Repouso','javari',-4.3408,-70.9056,32)
ON CONFLICT (code) DO NOTHING;
