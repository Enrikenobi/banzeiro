/** Hoje no calendário de Brasília (UTC−3), como na ANA, em dias desde 1970. */
export const todayBr = (now = Date.now()) => Math.floor((now - 3 * 3_600_000) / 86_400_000);
/** Dias desde a última leitura, no calendário de Brasília, como na ANA. */
export const daysSince = (day: number, now = Date.now()) => todayBr(now) - day;
/** A partir de quantos dias a leitura aparece destacada como antiga. */
export const LATE = 3;
