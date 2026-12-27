"use client";
import { useMemo, useState } from "react";
import { dicts, type Lang } from "@/i18n";
import { fill, formatter } from "@/i18n/format";
import { projectTarget, type FcPoint, type ScenarioCurve } from "@/lib/scenarios";

type Props = {
  lang: Lang;
  day: number;
  baseCm: number;
  points: FcPoint[];
  curves: ScenarioCurve[];
  flood?: number;
  severeFlood?: number;
  drought?: number | null;
};

/** Simulador de dias até uma cota crítica (roça, cheia, seca ou calado operacional do porto). */
export function ScenarioTool({ lang, day, baseCm, points, curves, flood, severeFlood, drought }: Props) {
  const s = dicts[lang].forecast.scenario;
  const f = useMemo(() => formatter(lang), [lang]);

  // Cota inicial sugerida: o marco mais próximo da direção em que o rio está andando.
  const trend30 = (points[points.length - 1]?.cm ?? baseCm) - baseCm;
  const defaultCm = useMemo(() => {
    if (trend30 >= 0 && flood) return flood;
    if (trend30 < 0 && drought != null) return drought;
    return flood ?? drought ?? Math.round(baseCm + (trend30 >= 0 ? 100 : -100));
  }, [trend30, flood, drought, baseCm]);

  const [raw, setRaw] = useState(() => (defaultCm / 100).toFixed(2));
  const parsed = Number(raw.trim().replace(",", "."));
  const valid = Number.isFinite(parsed) && parsed >= -5 && parsed <= 40;
  const targetCm = valid ? Math.round(parsed * 100) : defaultCm;

  const forcedDir = targetCm === flood || targetCm === severeFlood
    ? "above"
    : targetCm === drought
      ? "below"
      : undefined;

  const result = useMemo(
    () => projectTarget(baseCm, targetCm, points, curves, forcedDir),
    [baseCm, targetCm, points, curves, forcedDir],
  );

  const presets = [
    flood ? { label: fill(s.floodBtn, { v: f.m(flood) }), cm: flood } : null,
    severeFlood ? { label: fill(s.severeBtn, { v: f.m(severeFlood) }), cm: severeFlood } : null,
    drought != null ? { label: fill(s.droughtBtn, { v: f.m(drought) }), cm: drought } : null,
    { label: "+1 m", cm: Math.round(baseCm + 100) },
    { label: "−1 m", cm: Math.round(baseCm - 100) },
  ].filter((x): x is { label: string; cm: number } => Boolean(x));

  const labelOf = (row: (typeof result.rows)[number]) => {
    if (row.id === "forecast") return s.sForecast;
    if (row.id === "median") return s.sMedian;
    if (row.id === "high") return fill(s.sHigh, { y: row.year ?? "" });
    if (row.id === "drought23") return s.sDrought23;
    return fill(s.sLow, { y: row.year ?? "" });
  };

  return (
    <section className="scenarios">
      <h2>{s.title}</h2>
      <p className="lead">{s.lead}</p>
      <div className="scenario-bar">
        <label className="scenario-input">
          <span>{s.targetLabel}</span>
          <input type="text" inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} />
        </label>
        <div className="scenario-presets">
          {presets.map((p) => (
            <button key={p.label} type="button" className={`chip-btn ${targetCm === p.cm ? "on" : ""}`} onClick={() => setRaw((p.cm / 100).toFixed(2))}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {result.already && (
        <p className="scenario-hit">{result.dir === "above" ? s.alreadyAbove : s.alreadyBelow}</p>
      )}

      <div className="table-scroll fit">
        <table>
          <thead>
            <tr>
              <th scope="col">{s.colScenario}</th>
              <th scope="col">{s.colWhen}</th>
              <th scope="col">{s.col30}</th>
              <th scope="col">{s.col60}</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.id} className={row.id === "forecast" ? "rank-top" : undefined}>
                <th scope="row">{labelOf(row)}</th>
                <td>
                  {row.already ? (
                    <b>{s.already}</b>
                  ) : row.days !== null ? (
                    <><b>{fill(s.inDays, { n: row.days })}</b> <span className="sub">({f.dayMon(day + row.days)})</span></>
                  ) : row.riskDays !== null ? (
                    <span className="scenario-risk">{fill(s.riskNote, { n: row.riskDays })} ({f.dayMon(day + row.riskDays)})</span>
                  ) : (
                    <span className="sub">{s.notReached}</span>
                  )}
                </td>
                <td>{row.cm30 !== null ? f.m(row.cm30) : "—"}</td>
                <td>{row.cm60 !== null ? f.m(row.cm60) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub">{s.note}</p>
    </section>
  );
}
