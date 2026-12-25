-- Leituras oficiais que não estão nos serviços usados pela coleta.
-- Mínima histórica de Manaus: a régua do Porto marcou 12,11 m de 10 a 12/10/2024 e o sensor automático não captou.
-- Fonte: https://portalamazonia.com/meio-ambiente/rio-negro-manaus-volta-a-encher-2024/
INSERT INTO daily_levels (station_code, day, level_cm, source) VALUES
 ('14990000','2024-10-10',1211,'porto'), ('14990000','2024-10-11',1211,'porto'), ('14990000','2024-10-12',1211,'porto')
ON CONFLICT (station_code, day) DO UPDATE SET level_cm = EXCLUDED.level_cm, source = EXCLUDED.source, updated_at = now();
