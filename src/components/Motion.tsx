"use client";
import { useEffect, useRef, useState } from "react";

/** Mantém o céu na hora certa e para a cena quando ela sai da tela. */
export function SceneClock() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // A barra de status do celular acompanha a cor do céu.
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), before = bar?.content;
    const paint = (c?: string) => { if (bar && c) bar.content = c; };
    const tick = () => { const h = (new Date().getUTCHours() + 20) % 24; document.documentElement.dataset.sky = h < 5 || h >= 19 ? "night" : h < 7 ? "dawn" : h < 17 ? "day" : "dusk"; paint(getComputedStyle(document.documentElement).getPropertyValue("--ceu-1").trim()); };
    tick();
    const id = setInterval(tick, 60_000);
    const box = ref.current!.parentElement!;
    const io = new IntersectionObserver(([e]) => { box.dataset.still = String(!e.isIntersecting); });
    io.observe(box);
    return () => { clearInterval(id); io.disconnect(); paint(before); };
  }, []);
  return <span ref={ref} hidden />;
}

/** O número sai da cota de 7 dias atrás e chega na de hoje, junto com a água. */
export function CountUp({ from, to, texts }: { from: number; to: number; texts: string[] }) {
  const [i, setI] = useState(texts.length - 1);
  useEffect(() => {
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    const t0 = performance.now(), n = texts.length - 1;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1700);
      setI(Math.round((1 - (1 - p) ** 3) * n));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [from, to, texts.length]);
  return <span aria-hidden>{texts[i]}</span>;
}

/** "wait" antes de o gráfico aparecer na tela, "draw" quando ele entra. Sem JavaScript o gráfico já nasce pronto. */
export function useDraw<T extends Element>(ref: React.RefObject<T | null>) {
  const [phase, set] = useState<"wait" | "draw" | undefined>();
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top > innerHeight) set("wait");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set("draw"); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return phase;
}

/** Fica verdadeiro quando o elemento chega perto da tela. Deixa o trabalho pesado para quem rola até ele. */
export function useNear<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, set] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return [ref, near] as const;
}
