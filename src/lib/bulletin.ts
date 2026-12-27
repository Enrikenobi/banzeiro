import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import type { River } from "./stations";

export type BulletinInput = {
  lang: Lang;
  slug: string;
  name: string;
  river: River;
  day: number;
  cm: number;
  d7: number | null;
  vsMean: number | null;
  flood?: number;
  drought?: number | null;
  fc7?: number;
  fc15?: number;
  fc30?: { cm: number; lo: number; hi: number };
  url: string;
};

/** Gera boletim pronto para grupos de WhatsApp e nota falada para rádio comunitária. */
export function buildBulletins(x: BulletinInput): { whatsapp: string; radio: string } {
  const t = dicts[x.lang];
  const b = t.forecast.bulletin;
  const f = formatter(x.lang);
  const river = t.river[x.river];

  const trend = x.d7 === null
    ? ""
    : Math.abs(x.d7) < 2
      ? t.home.steady
      : fill(x.d7 > 0 ? t.home.rose : t.home.fell, { v: f.diff(x.d7) });

  const vsMeanText = x.vsMean === null
    ? ""
    : Math.abs(x.vsMean) < 3
      ? t.home.onMean
      : fill(x.vsMean > 0 ? t.home.aboveMean : t.home.belowMean, { v: f.diff(x.vsMean) });

  const alertLine = x.flood && x.cm >= x.flood
    ? fill(b.waAlertFlood, { ref: f.m(x.flood) })
    : x.drought != null && x.cm <= x.drought
      ? fill(b.waAlertDrought, { ref: f.m(x.drought) })
      : "";

  const waLines = [
    `*${fill(b.waHead, { r: river, s: x.name })}*`,
    fill(b.waNow, { date: f.dayMonth(x.day), cm: `*${f.m(x.cm)}*`, trend: trend ? ` (${trend.toLowerCase()})` : "" }),
    vsMeanText ? `${vsMeanText}.` : "",
    alertLine,
    x.fc7 !== undefined && x.fc15 !== undefined && x.fc30
      ? fill(b.waForecast, { d7: f.m(x.fc7), d15: f.m(x.fc15), d30: f.m(x.fc30.cm), lo: f.mNum(x.fc30.lo), hi: f.m(x.fc30.hi) })
      : "",
    x.url,
  ].filter(Boolean);

  const cmSpoken = `${f.mNum(x.cm)} ${t.chart.meters}`;
  const radioParts = [
    b.radioIntro,
    fill(b.radioNow, { s: x.name, r: river, cm: cmSpoken, date: f.dayMonth(x.day) }),
    trend ? `${trend}.` : "",
    vsMeanText ? `${vsMeanText}.` : "",
    alertLine,
    x.fc7 !== undefined && x.fc30
      ? fill(b.radioForecast, { d7: `${f.mNum(x.fc7)} ${t.chart.meters}`, d30: `${f.mNum(x.fc30.cm)} ${t.chart.meters}` })
      : "",
    b.radioOutro,
  ].filter(Boolean);

  return { whatsapp: waLines.join("\n"), radio: radioParts.join(" ") };
}
