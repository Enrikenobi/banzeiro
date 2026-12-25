import type { Dict } from "@/i18n";
export function Loading({ t, error, retry, of }: { t: Dict; error: boolean; retry: () => void; /** O que vai entrar no lugar: guarda a altura, para a página não pular. */ of: "history" | "compare" | "heat" }) {
  return error
    ? <div className="note" role="alert"><p>{t.loadError}</p><button type="button" className="btn" onClick={retry}>{t.retry}</button></div>
    : <p className={`loading loading-${of}`} role="status">{t.loading}</p>;
}
