import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { LANGS } from "../src/i18n";
import { authorizedCron } from "../src/lib/cron";
import { query } from "../src/lib/db";
import { deliver, message, parseSub } from "../src/lib/push";
import { NEGRO } from "../src/lib/stations";
import { saveDaily, saveReadings } from "../src/lib/sync";
import { claimOwner, moveOwner, watch } from "../src/lib/watch";

let db: PGlite;
let server: Server;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const raw = Object.fromEntries([16, 20, 21, 23, 25, 700, 701, 1082, 1184, 1700, 1009].map((o) => [o, (x: unknown) => x]));
  server = createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    try {
      const { query: sql, params } = JSON.parse(body);
      const r = await db.query(sql, params, { rowMode: "array", parsers: raw });
      res.end(JSON.stringify({ command: "", rowCount: r.rows.length, fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })), rows: r.rows }));
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ message: e instanceof Error ? e.message : String(e) }));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  process.env.DATABASE_URL = "postgres://u:p@localhost/test";
  process.env.NEON_FETCH_ENDPOINT = `http://127.0.0.1:${port}/sql`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.close();
});

beforeEach(async () => {
  await db.exec(`TRUNCATE daily_levels, readings, alerts, alert_state, push_subs, app_keys, sync_jobs RESTART IDENTITY CASCADE`);
});

describe("parseSub (validação anti-SSRF)", () => {
  const validKeys = { p256dh: "A".repeat(87), auth: "B".repeat(22) };
  it("aceita endpoints oficiais HTTPS e rejeita hosts/esquemas inválidos", () => {
    expect(parseSub({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: validKeys })).not.toBeNull();
    expect(parseSub({ endpoint: "https://wns2-bl2p.notify.windows.com/w/?token=x", keys: validKeys })).not.toBeNull();
    expect(parseSub({ endpoint: "http://fcm.googleapis.com/fcm/send/abc", keys: validKeys })).toBeNull();
    expect(parseSub({ endpoint: "https://fcm.googleapis.com:8443/fcm/send/abc", keys: validKeys })).toBeNull();
    expect(parseSub({ endpoint: "https://evil.example.com/push", keys: validKeys })).toBeNull();
    expect(parseSub({ endpoint: "https://user@fcm.googleapis.com/push", keys: validKeys })).toBeNull();
  });
});

describe("sync (Postgres / PGlite)", () => {
  it("respeita precedência de fontes e deduplica dias repetidos no mesmo lote", async () => {
    const written = await saveDaily("14990000", [
      { day: "2026-12-20", cm: 1800, source: "telemetria" },
      { day: "2026-12-20", cm: 1812, source: "porto" },
      { day: "2026-12-21", cm: 1820, source: "sgb" },
    ]);
    expect(written).toBe(2);
    // Telemetria não sobrescreve porto; consistida sobrescreve porto.
    await saveDaily("14990000", [
      { day: "2026-12-20", cm: 1790, source: "telemetria" },
      { day: "2026-12-21", cm: 1825, source: "consistida" },
    ]);
    const rows = await query<{ day: string; level_cm: number; source: string }>(`SELECT day::text, level_cm, source FROM daily_levels ORDER BY day`);
    expect(rows).toEqual([
      { day: "2026-12-20", level_cm: 1812, source: "porto" },
      { day: "2026-12-21", level_cm: 1825, source: "consistida" },
    ]);
  });

  it("saveReadings deduplica timestamps idênticos no mesmo lote sem erro", async () => {
    const nowIso = new Date().toISOString();
    await saveReadings("14990000", [
      { at: nowIso, cm: 1800 },
      { at: nowIso, cm: 1804 },
    ]);
    const rows = await query<{ level_cm: number }>(`SELECT level_cm FROM readings`);
    expect(rows).toEqual([{ level_cm: 1804 }]);
  });
});

describe("deliver (entrega de alertas sem duplicação em falhas parciais)", () => {
  it("isola falhas por aparelho, remove endpoints 410 e não reenvia alertas já entregues", async () => {
    await query(
      `INSERT INTO alerts (station_code, kind, day, level_cm, change_cm) VALUES
       ('14990000', 'flood', '2026-12-25', 2760, 40),
       ('14100000', 'flood', '2026-12-25', 1830, 30)`,
    );
    await query(
      `INSERT INTO push_subs (endpoint, p256dh, auth, lang, stations, last_alert) VALUES
       ('https://fcm.googleapis.com/a', 'p', 'a', 'pt', ARRAY['manaus','manacapuru'], 0),
       ('https://fcm.googleapis.com/b', 'p', 'a', 'pt', ARRAY['manaus','manacapuru'], 0),
       ('https://fcm.googleapis.com/c', 'p', 'a', 'pt', ARRAY['obidos'], 0),
       ('https://fcm.googleapis.com/d', 'p', 'a', 'pt', ARRAY['manaus'], 0)`,
    );

    const log1: string[] = [];
    const sent1 = await deliver(60_000, async (sub, msg) => {
      const id = sub.endpoint.slice(-1);
      log1.push(`${id}:${msg.tag}`);
      if (id === "a" && msg.tag === "manaus-flood") return "fail";
      if (id === "b" && msg.tag === "manacapuru-flood") return "fail";
      if (id === "d") return "gone";
      return "ok";
    });
    // B recebeu manaus-flood; A falhou em manaus-flood (e não recebeu manacapuru-flood fora de ordem); D foi removido.
    expect(sent1).toBe(1);
    expect(log1.sort()).toEqual(["a:manaus-flood", "b:manacapuru-flood", "b:manaus-flood", "d:manaus-flood"]);

    const remaining = await query<{ endpoint: string; last_alert: number }>(`SELECT endpoint, last_alert FROM push_subs ORDER BY endpoint`);
    expect(remaining).toEqual([
      { endpoint: "https://fcm.googleapis.com/a", last_alert: 0 },
      { endpoint: "https://fcm.googleapis.com/b", last_alert: 1 },
      { endpoint: "https://fcm.googleapis.com/c", last_alert: 0 },
    ]);

    // Na segunda rodada, A recebe ambos e B recebe APENAS manacapuru-flood (sem duplicar manaus-flood!).
    const log2: string[] = [];
    const sent2 = await deliver(60_000, async (sub, msg) => {
      log2.push(`${sub.endpoint.slice(-1)}:${msg.tag}`);
      return "ok";
    });
    expect(sent2).toBe(3);
    expect(log2.sort()).toEqual(["a:manacapuru-flood", "a:manaus-flood", "b:manacapuru-flood"]);
  });
});

describe("watch (dono e aviso de falha da coleta)", () => {
  it("autoriza código uma única vez, migra dono e reverte estado quando push falha", async () => {
    const ep1 = "https://fcm.googleapis.com/owner1", ep2 = "https://fcm.googleapis.com/owner2";
    await query(`INSERT INTO push_subs (endpoint, p256dh, auth, lang, stations) VALUES ($1, 'p', 'a', 'pt', ARRAY['manaus']), ($2, 'p', 'a', 'pt', ARRAY['manaus'])`, [ep1, ep2]);
    // SHA-256 de "codigo-secreto-teste"
    const { createHash } = await import("node:crypto");
    await query(`INSERT INTO app_keys (name, value) VALUES ('dono_codigo', $1)`, [createHash("sha256").update("codigo-secreto-teste").digest("hex")]);

    expect(await claimOwner("codigo-errado", ep1)).toBe(false);
    expect(await claimOwner("codigo-secreto-teste", ep1)).toBe(true);
    // Código consumido não vale duas vezes.
    expect(await claimOwner("codigo-secreto-teste", ep2)).toBe(false);

    await moveOwner(ep1, ep2);
    const bad = { ok: false, problems: ["Falha simulada"], stations: [] };
    const good = { ok: true, problems: [], stations: [] };

    // Falha no envio desfaz o registro para tentar de novo.
    expect(await watch(bad, async () => "fail")).toBeNull();
    expect(await watch(bad, async (sub) => { expect(sub.endpoint).toBe(ep2); return "ok"; })).toBe("falha");
    // Não repete enquanto segue com problema.
    expect(await watch(bad, async () => "ok")).toBeNull();
    // Avisa uma vez quando normaliza.
    expect(await watch(good, async () => "ok")).toBe("normal");
    expect(await watch(good, async () => "ok")).toBeNull();
  });
});

describe("seca severa no banco e CRON_SECRET", () => {
  it("persiste alerta drought no schema e formata mensagem nos 4 idiomas", async () => {
    await query(`INSERT INTO alerts (station_code, kind, day, level_cm, change_cm) VALUES ('14990000', 'drought', '2026-10-15', 1350, -45)`);
    for (const lang of LANGS) {
      const m = message(lang, NEGRO, { kind: "drought", day: 20741, cm: 1350, change: -45 });
      expect(m.title).toContain("Manaus");
      expect(m.body).not.toContain("{");
      expect(m.tag).toBe("manaus-drought");
    }
  });

  it("valida CRON_SECRET apenas quando configurado", () => {
    expect(authorizedCron(null, undefined)).toBe(true);
    expect(authorizedCron(null, "segredo-super-forte-123")).toBe(false);
    expect(authorizedCron("Bearer errado", "segredo-super-forte-123")).toBe(false);
    expect(authorizedCron("Bearer segredo-super-forte-124", "segredo-super-forte-123")).toBe(false);
    expect(authorizedCron("Bearer segredo-super-forte-123", "segredo-super-forte-123")).toBe(true);
  });
});
