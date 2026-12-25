import type { Dict } from "@/i18n";
export function Loading({ t, error, retry }: { t: Dict; error: boolean; retry: () => void }) {
  return error
    ? <div className="note" role="alert"><p>{t.loadError}</p><button type="button" className="btn" onClick={retry}>{t.retry}</button></div>
    : <p className="loading" role="status">{t.loading}</p>;
}
