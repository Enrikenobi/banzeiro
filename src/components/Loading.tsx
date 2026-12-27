import type { Dict } from "@/i18n";
export function Loading({ t, error, retry, of }: { t: Dict; error: boolean; retry: () => void; /** O que vai entrar no lugar: guarda a altura, para a página não pular. */ of: "history" | "compare" | "heat" }) {
  return error ? (
    <div className="note" role="alert"><p>{t.loadError}</p><button type="button" className="btn" onClick={retry}>{t.retry}</button></div>
  ) : (
    <div className={`loading loading-${of}`} role="status">
      <div className="sk-bar" aria-hidden><i /><i /><i /></div>
      <div className="sk-box" aria-hidden />
      <p className="sk-label">{t.loading}</p>
    </div>
  );
}
