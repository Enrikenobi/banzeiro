"use client";
import { useEffect, useRef, useState } from "react";
import { placeSky } from "./sky";
import { paintBar } from "./theme";

/** Mantém o céu na hora certa e para a cena quando ela sai da tela. */
export function SceneClock() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // A barra de status do celular acompanha a cor do céu.
    const tick = () => { placeSky(); if (document.documentElement.dataset.past === undefined) paintBar("--ceu-1"); };
    tick();
    const id = setInterval(tick, 60_000);
    const box = ref.current!.parentElement!;
    const io = new IntersectionObserver(([e]) => { box.dataset.still = String(!e.isIntersecting); });
    io.observe(box);
    const mo = new MutationObserver(() => { if (!document.documentElement.dataset.sky) tick(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sky", "lang"] });
    return () => { clearInterval(id); io.disconnect(); mo.disconnect(); paintBar("--ceu"); };
  }, []);
  return <span ref={ref} hidden />;
}

/** Tocar no rio levanta um banzeiro: a onda se abre no ponto do toque e balança o que está boiando. */
export function RiverTouch() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const box = ref.current!.parentElement!;
    const tap = (e: PointerEvent) => {
      if (e.button || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const side = [...box.querySelectorAll<HTMLElement>(".water")].find((w) => { const r = w.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
      const flow = side?.querySelector<HTMLElement>(".flow"), r = flow?.getBoundingClientRect();
      if (!side || !flow || !r || e.clientY < r.top) return;
      for (const wait of [0, 140, 280]) {
        const ring = flow.appendChild(document.createElement("i"));
        ring.style.left = `${e.clientX - r.left}px`; ring.style.top = `${e.clientY - r.top}px`;
        ring.animate([{ transform: "translate(-50%, -50%) scale(.12)", opacity: 0.9 }, { transform: "translate(-50%, -50%) scale(1)", opacity: 0 }], { duration: 1100, delay: wait, easing: "cubic-bezier(.23, 1, .32, 1)", fill: "both" }).finished.finally(() => ring.remove()).catch(() => { /* a página mudou */ });
      }
      // Um toque novo recomeça o balanço em vez de somar, inclusive para quem estiver atravessando esse rio.
      const sr = side.getBoundingClientRect();
      const play = (el: Element, id: string, frames: Keyframe[], ms: number) => { el.getAnimations().filter((a) => a.id === id).forEach((a) => a.cancel()); el.animate(frames, { id, duration: ms, easing: "ease-in-out" }); };
      box.querySelectorAll(".boat, .boat-sm, .canoe, .house").forEach((el) => {
        const er = el.getBoundingClientRect(), mid = (er.left + er.right) / 2;
        if (mid >= sr.left && mid <= sr.right) play(el, "toque", [0, -3.4, 2.6, -1.7, 1, 0].map((d) => ({ rotate: `${d}deg` })), 2400);
      });
      side.querySelectorAll(".wave-clip").forEach((el) => play(el, "toque", [1, 2.3, 1.2, 1.6, 1].map((y) => ({ transform: `scaleY(${y})` })), 1900));
    };
    box.addEventListener("pointerdown", tap);
    return () => box.removeEventListener("pointerdown", tap);
  }, []);
  return <span ref={ref} hidden />;
}

/** O número sobe junto com a água, no mesmo tempo e na mesma curva da animação "encher" do CSS. */
export function CountUp({ texts }: { texts: string[] }) {
  const [i, setI] = useState(texts.length - 1);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    const t0 = performance.now(), n = texts.length - 1;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1800);
      setI(Math.round((1 - (1 - p) ** 3) * n));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [texts.length]);
  return <span aria-hidden>{texts[i]}</span>;
}

/** "wait" antes de o gráfico aparecer na tela, "draw" quando ele entra. Vale só para o primeiro da página: os outros já nascem prontos. Sem JavaScript ele também. */
export function useDraw<T extends Element>(ref: React.RefObject<T | null>) {
  const [phase, set] = useState<"wait" | "draw" | undefined>();
  useEffect(() => {
    const el = ref.current;
    if (!el || el !== document.querySelector(".chart-box") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); io.disconnect(); } }, { rootMargin: "900px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return [ref, near] as const;
}
