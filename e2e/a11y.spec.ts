import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Every main screen is scanned with axe (WCAG 2.1 A and AA rules).
const PAGES = [
  ["home", "/"],
  ["worked example", "/?demo=en"],
  ["review with contradictions", "/?demo=conflicts-en&stage=review"],
  ["WhatsApp chat", "/?demo=chat-en&stage=review"],
  ["firewall", "/?demo=tanglish&stage=review&firewall=1"],
  ["tour", "/?tour=1"],
  ["how it works", "/how-it-works/"],
  ["client answer page", "/answer/#f=eyJ2IjoxLCJnIjoiSGkhIiwicSI6W3sidCI6IkhvdyBtYW55IHBhZ2VzPyIsIm8iOlsiNSIsIjgiXX1dLCJhIjpbIllvdSBidXkgdGhlIGRvbWFpbiJdfQ"],
] as const;

for (const [name, url] of PAGES) {
  test(`no accessibility violations: ${name}`, async ({ page }) => {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const summary = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× — ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    expect(summary, summary.join("\n")).toEqual([]);
  });
}
