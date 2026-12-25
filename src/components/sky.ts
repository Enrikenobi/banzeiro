/** Hora de Manaus (UTC−4, sem horário de verão) em período do dia. O mesmo cálculo roda no <head>, antes da pintura. */
export const SKY_JS = `(function(h){document.documentElement.dataset.sky=h<5||h>=19?"night":h<7?"dawn":h<17?"day":"dusk"})((new Date().getUTCHours()+20)%24)`;
