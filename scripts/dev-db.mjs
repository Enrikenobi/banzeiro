// Banco local para desenvolvimento, com cotas INVENTADAS. Nunca aponte produção para cá.
// Uso: node scripts/dev-db.mjs
//      DATABASE_URL=postgres://u:p@localhost/db NEON_FETCH_ENDPOINT=http://localhost:4444/sql npm run dev
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
await db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
await db.exec(`
  INSERT INTO daily_levels SELECT s.code, d::date,
    round((s.lo + s.amp * (0.5 - 0.5*cos(2*pi()*(extract(doy from d)-(CASE s.river WHEN 'solimoes' THEN 285 ELSE 300 END))/365.25))
      + s.amp*0.13*sin(extract(epoch from d)/86400/611 + s.sort) + s.amp*0.07*sin(extract(epoch from d)/86400/97))::numeric), 'bruta'
  FROM (SELECT *, 1600 - sort*60 AS lo, 1050 - sort*20 AS amp FROM stations WHERE slug <> 'tapuruquara') s,
       generate_series((CASE WHEN s.sort = 1 THEN '1903-01-01' ELSE '1975-01-01' END)::timestamp, now()::date - 1, '1 day') d;
  INSERT INTO sync_jobs (key, last_started, last_success)
  SELECT k||':'||code, now() + interval '1 day', now() + interval '1 day' FROM stations, unnest(ARRAY['live','history','gap']) k
  UNION ALL
  SELECT k, now() + interval '1 day', now() + interval '1 day' FROM unnest(ARRAY['porto:14990000','sgb:amazonas','oni:noaa','weather:manaus']) k;
  INSERT INTO readings SELECT '14990000', date_trunc('day', now()) - interval '10 hours', 1600;
  INSERT INTO oni SELECT m, round((1.4 * sin(m / 8.5))::numeric, 2)
  FROM generate_series(1950 * 12, extract(year from now())::int * 12 + extract(month from now())::int - 2) m;
  INSERT INTO weather (at, span, temp, lo, hi, rain, kind)
  SELECT date_trunc('hour', now()) + (h || ' hours')::interval, CASE WHEN h < 48 THEN 1 ELSE 6 END,
    round((28 + 4 * sin(h / 3.8))::numeric, 1), round((25 + 2 * sin(h / 3.8))::numeric, 1), round((32 + 2 * sin(h / 3.8))::numeric, 1),
    CASE WHEN h % 9 = 0 THEN 2.4 ELSE 0 END, CASE WHEN h % 18 = 0 THEN 'storm' WHEN h % 9 = 0 THEN 'rain' WHEN h % 3 = 0 THEN 'partly' ELSE 'clear' END
  FROM generate_series(-6, 120) h WHERE h < 48 OR h % 6 = 0;
  INSERT INTO forecasts (station_code, made_day, horizon, base_cm, cm, lo, hi)
  SELECT '14990000', d.day, h, d.level_cm, d.level_cm + h * 4, d.level_cm + h * 4 - 25, d.level_cm + h * 4 + 25
  FROM daily_levels d, unnest(ARRAY[1, 3, 7, 15, 30]) h
  WHERE d.station_code = '14990000' AND d.day >= now()::date - 20 AND d.day <= now()::date - 2;`);
const raw = Object.fromEntries([16, 20, 21, 23, 25, 700, 701, 1082, 1184, 1700, 1009].map((o) => [o, (x) => x]));
createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  try {
    const { query, params } = JSON.parse(body);
    const r = await db.query(query, params, { rowMode: "array", parsers: raw });
    res.end(JSON.stringify({ command: "", rowCount: r.rows.length, fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })), rows: r.rows }));
  } catch (e) { res.statusCode = 400; res.end(JSON.stringify({ message: e.message })); }
}).listen(4444, () => console.log("banco de desenvolvimento em http://localhost:4444/sql"));
