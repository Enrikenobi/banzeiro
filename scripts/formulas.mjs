// Desenha as fórmulas do README em docs/formulas e o diagrama em docs/fluxo.png.
// O app do GitHub não mostra LaTeX.
// O fundo claro faz parte da imagem para ela funcionar no tema claro e no escuro.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import katex from "katex";

const require = createRequire(process.env.PWROOT ? process.env.PWROOT + "/" : import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const formulas = JSON.parse(readFileSync(root + "scripts/formulas.json", "utf8"));
const html = root + "node_modules/katex/dist/formulas.html";
writeFileSync(html, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="katex.min.css"><style>
body { margin: 0; } div { width: 360px; box-sizing: border-box; padding: 14px 8px; border-radius: 10px; background: #EEF5F1; color: #10231E; text-align: center; margin-bottom: 8px; }
.katex { font-size: 18px; } .katex-display { margin: 0; }</style>
${Object.entries(formulas).map(([id, tex]) => `<div id="${id}">${katex.renderToString(tex, { displayMode: true, strict: "ignore" })}</div>`).join("\n")}`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 3 });
await page.goto("file://" + html);
await page.evaluate(() => document.fonts.ready);
for (const id of Object.keys(formulas)) {
  const box = page.locator("#" + id);
  const wide = await box.evaluate((e) => Math.round(Math.max(...[...e.querySelectorAll(".base")].map((b) => b.getBoundingClientRect().width))));
  if (wide > 344) console.warn(`${id}: ${wide}px, não cabe em 344px`);
  await box.screenshot({ path: `${root}docs/formulas/${id}.png`, omitBackground: true });
}
await page.goto("file://" + root + "scripts/fluxo.html");
await page.locator("#fluxo").screenshot({ path: root + "docs/fluxo.png", omitBackground: true });
await browser.close();
rmSync(html);
