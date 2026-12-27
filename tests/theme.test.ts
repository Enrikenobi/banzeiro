import { afterEach, describe, expect, it, vi } from "vitest";

describe("theme persistence across language switches", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("restaura data-theme='dark' quando o Next.js reconcilia o <html> ao trocar de idioma", async () => {
    const store = new Map<string, string>();
    const dataset: Record<string, string | undefined> = {};
    let observerCb: (() => void) | null = null;
    let prefersDark = false;

    const documentMock = {
      documentElement: { dataset },
      querySelector: () => null,
    };
    const localStorageMock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
    class FakeMutationObserver {
      constructor(cb: () => void) { observerCb = cb; }
      observe() {}
      disconnect() {}
    }

    vi.stubGlobal("window", {});
    vi.stubGlobal("document", documentMock);
    vi.stubGlobal("localStorage", localStorageMock);
    vi.stubGlobal("matchMedia", () => ({ matches: prefersDark, addEventListener: () => {} }));
    vi.stubGlobal("addEventListener", () => {});
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
    vi.stubGlobal("MutationObserver", FakeMutationObserver);

    const { setTheme, syncTheme } = await import("@/components/theme");

    setTheme("dark");
    expect(dataset.theme).toBe("dark");
    expect(store.get("theme")).toBe("dark");

    // Simula troca de idioma (/pt -> /en): React limpa data-theme ao reconciliar <html>.
    delete dataset.theme;
    expect(dataset.theme).toBeUndefined();
    observerCb!();
    expect(dataset.theme).toBe("dark");

    // Também restaura ao chamar syncTheme() na nova rota.
    delete dataset.theme;
    syncTheme();
    expect(dataset.theme).toBe("dark");

    // Respeita modo claro explícito mesmo se o sistema estiver em dark mode.
    prefersDark = true;
    setTheme("light");
    delete dataset.theme;
    observerCb!();
    expect(dataset.theme).toBe("light");

    // Modo automático segue prefers-color-scheme.
    setTheme("auto");
    expect(dataset.theme).toBe("dark");
  });
});
