import { todayBr } from "./late";
import { toDay } from "./series";
import { NEGRO, SOLIMOES, STATIONS } from "./stations";

export type Job = { key: string; last_success: Date | string | null };
export type Last = { code: string; day: string };
export type Health = { ok: boolean; problems: string[]; stations: { name: string; lastDay: string | null; daysBehind: number | null }[] };

const HOUR = 3_600_000;
// Folga em horas até uma tarefa parada virar aviso. Leituras rodam a cada hora; o histórico, a cada 7 dias.
const LIMIT = { porto: 12, live: 6, history: 10 * 24, sgb: 48, weather: 12, oni: 10 * 24 } as const;
/** Dias sem cota nova até avisar. Só nas duas estações principais: as outras podem parar por meses na própria ANA. */
const MAX_BEHIND = 2;

/** Diz se a coleta está em dia. Sem dados do banco, tudo conta como problema. */
export function health(jobs: Job[], last: Last[], now = Date.now()): Health {
  const problems: string[] = [];
  const done = new Map(jobs.map((j) => [j.key, j.last_success ? new Date(j.last_success).getTime() : null]));
  const late = (key: keyof typeof LIMIT, code: string) => {
    const t = done.get(`${key}:${code}`);
    return !t || now - t > LIMIT[key] * HOUR;
  };
  if (late("porto", NEGRO.code)) problems.push(`Porto de Manaus: nenhuma coleta deu certo nas últimas ${LIMIT.porto} horas`);
  for (const key of ["live", "history"] as const) {
    const names = STATIONS.filter((s) => !(key === "live" && s.manual) && late(key, s.code)).map((s) => s.name);
    const what = key === "live" ? `ANA, leituras automáticas: sem coleta há mais de ${LIMIT.live} horas` : `ANA, série histórica: sem coleta há mais de ${LIMIT.history / 24} dias`;
    if (names.length) problems.push(`${what} em ${names.join(", ")}`);
  }
  if (late("sgb", "amazonas")) problems.push(`Boletim do SGB: nenhuma consulta deu certo nas últimas ${LIMIT.sgb} horas`);
  if (late("weather", "manaus")) problems.push(`Tempo em Manaus (MET Norway): nenhuma consulta deu certo nas últimas ${LIMIT.weather} horas`);
  if (late("oni", "noaa")) problems.push(`Índice do El Niño (NOAA): nenhuma consulta deu certo nos últimos ${LIMIT.oni / 24} dias`);
  const today = todayBr(now);
  const days = new Map(last.map((l) => [l.code, l.day]));
  const stations = STATIONS.map((s) => {
    const day = days.get(s.code) ?? null;
    return { name: s.name, lastDay: day, daysBehind: day ? today - toDay(day) : null };
  });
  for (const s of [NEGRO, SOLIMOES]) {
    const x = stations[STATIONS.indexOf(s)];
    if (x.daysBehind === null) problems.push(`${s.name}: nenhuma cota no banco`);
    else if (x.daysBehind > MAX_BEHIND) problems.push(`${s.name}: última cota é de ${x.lastDay}, há ${x.daysBehind} dias`);
  }
  return { ok: problems.length === 0, problems, stations };
}
