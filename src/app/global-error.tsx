"use client";
import "./globals.css";
import { useSyncExternalStore } from "react";
import { Broken } from "@/components/Broken";

const never = () => () => {};
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const lang = useSyncExternalStore(never, () => location.pathname.slice(1, 3), () => "pt");
  return <html lang={lang}><body><Broken error={error} lang={lang} retry={() => location.reload()} /></body></html>;
}
