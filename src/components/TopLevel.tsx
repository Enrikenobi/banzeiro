"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { paintBar } from "./theme";

/** Leva a cota para a barra de cima quando o número grande sai da tela. "watch" é o elemento que precisa sair. */
export function TopLevel({ watch, items }: { watch: string; items: [name: string, level: string][] }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [past, setPast] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    setSlot(document.getElementById("top-level"));
    const el = document.querySelector(watch);
    if (!el) return;
    const set = (v: boolean) => { if (v !== shown.current) { shown.current = v; setPast(v); } if (v) document.documentElement.dataset.past = ""; else delete document.documentElement.dataset.past; if (watch === ".encontro") paintBar(v ? "--ceu" : "--ceu-1"); };
    const io = new IntersectionObserver(([e]) => set(!e.isIntersecting && e.boundingClientRect.bottom < 80), { rootMargin: "-60px 0px 0px" });
    io.observe(el);
    return () => { io.disconnect(); delete document.documentElement.dataset.past; };
  }, [watch]);
  return slot && createPortal(<p className="top-now" data-on={past || undefined} aria-hidden>{items.map(([name, level]) => <span key={name}>{name} <b>{level}</b></span>)}</p>, slot);
}
