"use client";
import { useRef } from "react";

/** Abre a gaveta na posição certa, mesmo que ela tenha sido fechada com o dedo no meio do caminho. */
export const openSheet = (d: HTMLDialogElement | null) => { if (!d || d.open) return; d.style.translate = ""; d.showModal(); };

/** Gaveta que sobe de baixo. Fecha ao tocar fora, ao arrastar a alça para baixo e com o botão Voltar do Android. */
export function Sheet({ ref: sheet, label, className = "", onClose, children }: { ref: React.RefObject<HTMLDialogElement | null>; label: string; className?: string; onClose?: () => void; children: React.ReactNode }) {
  const drag = useRef<{ y: number; d: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { drag.current = { y: e.clientY, d: 0 }; sheet.current!.style.transition = "none"; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    drag.current.d = Math.max(0, e.clientY - drag.current.y);
    sheet.current.style.translate = `0 ${drag.current.d}px`;
  };
  const onUp = () => {
    if (!drag.current || !sheet.current) return;
    sheet.current.style.transition = "";
    // Se fechou, o menu continua descendo de onde o dedo soltou.
    if (drag.current.d > 90) sheet.current.close(); else sheet.current.style.translate = "";
    drag.current = null;
  };
  return (
    <dialog ref={sheet} className={`sheet ${className}`} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
      <div className="sheet-in">
        <div className="grip" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}><i /></div>
        {children}
      </div>
    </dialog>
  );
}
