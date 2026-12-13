import { expect, type Page } from "@playwright/test";

export type Snap = {
  past: number; future: number; mode: string; threshold: number; colors: number;
  hidden: string[]; status: string; layers: number; paths: number | null; resultKey: string | null;
};

declare global { interface Window { __store: { getState(): Record<string, any> } } } // eslint-disable-line @typescript-eslint/no-explicit-any

export async function snap(page: Page): Promise<Snap> {
  return page.evaluate(() => {
    const s = window.__store.getState();
    return {
      past: s.document.past.length, future: s.document.future.length,
      mode: s.document.present.settings.mode, threshold: s.document.present.settings.threshold,
      colors: s.document.present.settings.colors, hidden: s.document.present.hiddenLayerIds,
      status: s.trace.status, layers: s.trace.layers.length, paths: s.trace.stats?.paths ?? null, resultKey: s.trace.resultKey,
    };
  });
}

export async function openSample(page: Page, name = "logo") {
  await page.goto("/");
  await page.getByTestId(`sample-${name}`).first().click();
  await expect(page.getByTestId("traced-img")).toBeVisible();
  await settled(page);
}

/**
 * Waits until tracing has finished for the current settings. Traces are debounced by 250 ms, during which
 * the previous result is still reported as "done", so wait past the debounce before polling.
 */
export async function settled(page: Page) {
  await page.waitForTimeout(400);
  await expect.poll(async () => (await snap(page)).status, { timeout: 20_000 }).toBe("done");
}

export async function setNumber(page: Page, testId: string, value: number) {
  const input = page.getByTestId(`${testId}-number`);
  await input.fill(String(value));
}

export async function dragRange(page: Page, testId: string) {
  const r = page.getByTestId(`${testId}-range`);
  await r.scrollIntoViewIfNeeded();
  const box = await r.boundingBox();
  if (!box) throw new Error("range not visible");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 4, y);
  await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(box.x + 4 + ((box.width - 8) * i) / 20, y);
  await page.mouse.up();
}
