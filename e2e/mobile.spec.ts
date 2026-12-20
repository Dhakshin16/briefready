import { expect, test } from "@playwright/test";

test("mobile: the whole review fits a 390 px screen without sideways scrolling", async ({ page }) => {
  await page.goto("/?demo=chat&stage=review");
  await expect(page.getByText(/changed during the chat/).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
