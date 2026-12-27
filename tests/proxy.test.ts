import { describe, expect, it } from "vitest";
import { allowRequest, clientIp, resetRateLimit, sameOrigin } from "../src/lib/rateLimit";
import { pickLang } from "../src/proxy";

describe("proxy.pickLang", () => {
  it("prioriza cookie válido, respeita pesos q= no Accept-Language e ignora q=0", () => {
    expect(pickLang("en", "pt-BR,pt;q=0.9")).toBe("en");
    expect(pickLang("xx", "fr-FR;q=0.9,en-US;q=0.5,es-AR;q=0.8")).toBe("es");
    expect(pickLang(undefined, "pt;q=0,zh-Hans-CN;q=0.7")).toBe("zh");
    expect(pickLang(undefined, "de-DE,fr;q=0.8")).toBe("pt");
    expect(pickLang(undefined, null)).toBe("pt");
  });
});

describe("rateLimit e sameOrigin", () => {
  it("limita requisições por janela deslizante e libera após expirar", () => {
    resetRateLimit();
    expect(allowRequest("k", 2, 1000, 100)).toBe(true);
    expect(allowRequest("k", 2, 1000, 200)).toBe(true);
    expect(allowRequest("k", 2, 1000, 300)).toBe(false);
    expect(allowRequest("k", 2, 1000, 1101)).toBe(true);
  });

  it("valida Origin e extrai IP de cabeçalhos de proxy", () => {
    expect(sameOrigin(new Request("https://banzeiro-am.vercel.app/api/alerts", { headers: { origin: "https://banzeiro-am.vercel.app" } }))).toBe(true);
    expect(sameOrigin(new Request("https://banzeiro-am.vercel.app/api/alerts", { headers: { origin: "https://evil.example" } }))).toBe(false);
    expect(sameOrigin(new Request("https://banzeiro-am.vercel.app/api/alerts"))).toBe(true);
    expect(clientIp(new Request("https://banzeiro-am.vercel.app/api/alerts", { headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" } }))).toBe("203.0.113.5");
  });
});
