import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dragRange, openSample, setNumber, settled, snap } from "./helpers";

const SAMPLE = (n: string) => join(process.cwd(), "public/samples", n);

test.describe("image input", () => {
  test("shows the empty state with the privacy note", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("drop-zone")).toBeVisible();
    await expect(page.getByText("Your image never leaves your device").first()).toBeVisible();
  });

  test("opens an image through the file input and traces it", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("file-input").setInputFiles(SAMPLE("logo.png"));
    await expect(page.getByTestId("traced-img")).toBeVisible();
    await settled(page);
    expect((await snap(page)).paths).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId("stat-paths")).toBeVisible();
  });

  test("opens an image from a clipboard paste", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      const blob = await (await fetch("/samples/logo.png")).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "pasted.png", { type: "image/png" }));
      window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await expect(page.getByTestId("traced-img")).toBeVisible();
  });

  test("opens an image dropped onto the page", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      const blob = await (await fetch("/samples/line-art.png")).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "dropped.png", { type: "image/png" }));
      window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await expect(page.getByTestId("traced-img")).toBeVisible();
  });

  test("rejects SVG input with an error alert", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("file-input").setInputFiles({ name: "vector.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") });
    await expect(page.getByText(/SVG files can't be traced/).first()).toBeVisible();
    await expect(page.getByTestId("traced-img")).toHaveCount(0);
  });

  test("rejects unsupported file types and oversize files", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("file-input").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
    await expect(page.getByText(/Unsupported file type/).first()).toBeVisible();
    await page.getByTestId("file-input").setInputFiles({ name: "huge.png", mimeType: "image/png", buffer: Buffer.alloc(26 * 1024 * 1024) });
    await expect(page.getByText(/larger than 25 MB/).first()).toBeVisible();
  });

  test("reports a corrupt image", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("file-input").setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not really a png") });
    await expect(page.getByText(/couldn't be decoded/).first()).toBeVisible();
  });

  test("asks for confirmation before replacing an image that has undo history", async ({ page }) => {
    await openSample(page);
    await setNumber(page, "threshold", 90);
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    await page.getByTestId("sidebar-file").setInputFiles(SAMPLE("line-art.png"));
    await expect(page.getByText("Your undo history for the current image will be cleared.")).toBeVisible();
    await page.getByRole("button", { name: "Open image", exact: true }).last().click();
    await expect.poll(async () => (await snap(page)).past).toBe(0);
    expect((await snap(page)).threshold).toBe(90); // settings are kept
  });
});

test.describe("tracing modes", () => {
  for (const mode of ["brightness-cutoff", "edge-detection", "quantize-single"]) {
    test(`single scan: ${mode} yields a valid SVG`, async ({ page }) => {
      await openSample(page, "illustration");
      await page.getByTestId(`mode-${mode}`).click({ force: true });
      await expect.poll(async () => (await snap(page)).mode).toBe(mode);
      await settled(page);
      const svg = await page.evaluate(() => document.querySelector<HTMLImageElement>('[data-testid="traced-img"]')?.src ?? "");
      expect(svg.startsWith("blob:")).toBe(true);
    });
  }

  test("multiple scans show a layer list; colours ≤ N and remove-background drops one", async ({ page }) => {
    await openSample(page, "illustration");
    await page.getByTestId("group-multiple").click({ force: true });
    await page.getByTestId("mode-colors").click({ force: true });
    await setNumber(page, "colors", 8);
    await expect.poll(async () => (await snap(page)).colors).toBe(8);
    await settled(page);
    const before = (await snap(page)).layers;
    expect(before).toBeGreaterThan(1);
    expect(before).toBeLessThanOrEqual(8);
    await expect(page.getByTestId("layer-list")).toBeVisible();
    await page.getByTestId("opt-remove-bg").check({ force: true });
    await expect.poll(async () => (await snap(page)).layers).toBe(before - 1);
  });
});

test.describe("undo / redo", () => {
  test("acceptance: threshold → mode → preset → hide layer, 4× undo then 4× redo", async ({ page }) => {
    await openSample(page, "illustration");
    const start = await snap(page);
    await setNumber(page, "threshold", 90);
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    await page.waitForTimeout(600); // exceed the 500 ms merge window
    await page.getByTestId("group-multiple").click({ force: true });
    await expect.poll(async () => (await snap(page)).past).toBe(2);
    await page.getByTestId("preset-select-trigger").click();
    await page.getByTestId("preset-select-option-colour").click();
    await expect.poll(async () => (await snap(page)).past).toBe(3);
    await settled(page);
    await page.getByTestId("layer-toggle-0").click({ force: true });
    await expect.poll(async () => (await snap(page)).past).toBe(4);
    const end = await snap(page);
    expect(end.hidden).toHaveLength(1);

    for (let i = 0; i < 4; i++) await page.getByTestId("undo-button").click();
    await settled(page);
    const undone = await snap(page);
    expect(undone.mode).toBe(start.mode);
    expect(undone.threshold).toBe(start.threshold);
    expect(undone.hidden).toEqual([]);
    expect(undone.resultKey).toBe(start.resultKey); // identical trace → served from the cache
    await expect(page.getByTestId("undo-button")).toBeDisabled();

    for (let i = 0; i < 4; i++) await page.getByTestId("redo-button").click();
    await settled(page);
    const redone = await snap(page);
    expect(redone.mode).toBe(end.mode);
    expect(redone.hidden).toEqual(end.hidden);
    expect(redone.resultKey).toBe(end.resultKey);
    await expect(page.getByTestId("redo-button")).toBeDisabled();
  });

  test("one slider drag across the full range creates exactly one history entry", async ({ page }) => {
    await openSample(page);
    expect((await snap(page)).past).toBe(0);
    await dragRange(page, "threshold");
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    await settled(page);
    expect((await snap(page)).threshold).toBeGreaterThan(200);
    await page.getByTestId("undo-button").click();
    expect((await snap(page)).threshold).toBe(128);
  });

  test("keyboard shortcuts work and are ignored while typing in a text input", async ({ page }) => {
    await openSample(page);
    await setNumber(page, "threshold", 70);
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    // Focus is in the numeric text field → the app must not hijack Ctrl+Z.
    await page.getByTestId("threshold-number").focus();
    await page.keyboard.press("Control+z");
    expect((await snap(page)).past).toBe(1);
    // Move focus to the page body → shortcut applies.
    await page.getByTestId("threshold-number").blur();
    await page.locator("#main").click({ position: { x: 5, y: 5 } });
    await page.keyboard.press("Control+z");
    await expect.poll(async () => (await snap(page)).past).toBe(0);
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+y");
    await expect.poll(async () => (await snap(page)).past).toBe(1);
  });

  test("rapid threshold changes settle on the last value with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await openSample(page, "illustration");
    for (let v = 100; v < 120; v++) await page.getByTestId("threshold-number").fill(String(v));
    await expect.poll(async () => (await snap(page)).threshold).toBe(119);
    await settled(page);
    expect((await snap(page)).threshold).toBe(119);
    expect(errors).toEqual([]);
  });

  test("announces undo/redo for assistive tech", async ({ page }) => {
    await openSample(page);
    await setNumber(page, "threshold", 60);
    await expect.poll(async () => (await snap(page)).past).toBe(1);
    await page.getByTestId("undo-button").click();
    await expect(page.getByTestId("live-region")).toContainText("Undone: Threshold 128 → 60");
  });

  test("view changes (zoom, outlines, compare) are not undoable", async ({ page }) => {
    await openSample(page);
    await page.getByTestId("zoom-in").click();
    await page.getByTestId("outlines-toggle-label").click();
    await page.getByText("Compare", { exact: true }).click();
    expect((await snap(page)).past).toBe(0);
    await expect(page.getByTestId("compare-handle")).toBeVisible();
  });
});

test.describe("persistence", () => {
  test("restores image, settings, view and undo history after a reload", async ({ page }) => {
    await openSample(page, "illustration");
    await page.getByTestId("group-multiple").click({ force: true });
    await page.waitForTimeout(600); // two mode changes inside the 500 ms window would merge into one entry
    await page.getByTestId("mode-colors").click({ force: true });
    await settled(page);
    await page.getByTestId("layer-toggle-0").click({ force: true });
    await page.getByText("Compare", { exact: true }).click();
    await expect.poll(async () => (await snap(page)).past).toBe(3);
    await page.reload();
    await expect(page.getByTestId("traced-img")).toBeVisible();
    await settled(page);
    const s = await snap(page);
    expect(s.mode).toBe("colors");
    expect(s.hidden).toHaveLength(1);
    expect(s.past).toBe(3);
    await expect(page.getByTestId("compare-handle")).toBeVisible();
    await page.getByTestId("undo-button").click();
    await expect.poll(async () => (await snap(page)).hidden).toEqual([]);
    await page.getByTestId("undo-button").click();
    await expect.poll(async () => (await snap(page)).mode).toBe("brightness-steps");
  });

  test("does not restore the image when the preference is off", async ({ page }) => {
    await openSample(page);
    await page.evaluate(() => localStorage.setItem("bit:v1:prefs", JSON.stringify({ version: 1, data: { maxTraceSize: 2000, transparencyAs: "white", optimizeSvg: true, restoreLastImage: false, persistHistory: true } })));
    await page.reload();
    await expect(page.getByTestId("drop-zone")).toBeVisible();
  });

  test("a full localStorage doesn't crash the app and shows the warning toast", async ({ page }) => {
    await page.addInitScript(() => {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string) {
        if ((window as unknown as { __full?: boolean }).__full) throw new DOMException("full", "QuotaExceededError");
        return real.call(this, k, v);
      };
    });
    await openSample(page);
    await page.evaluate(() => { (window as unknown as { __full: boolean }).__full = true; });
    await setNumber(page, "threshold", 99);
    await expect(page.getByText("Storage is full — your image won't be restored next time.")).toBeVisible();
    await settled(page);
    expect((await snap(page)).threshold).toBe(99);
  });

  test("'Clear saved data' removes every bit:v1:* key", async ({ page }) => {
    await openSample(page);
    await setNumber(page, "threshold", 80);
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bit:v1:")).length)).toBeGreaterThan(0);
    await page.getByText("Advanced", { exact: true }).click();
    await page.getByTestId("clear-saved").click();
    await page.getByRole("button", { name: "Clear data" }).click();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bit:v1:")))).toEqual([]);
    await expect(page.getByTestId("drop-zone")).toBeVisible();
  });
});

test.describe("export", () => {
  test("downloads <name>-traced.svg with a viewBox at the original size", async ({ page }) => {
    await openSample(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-svg").click()]);
    expect(download.suggestedFilename()).toBe("logo-traced.svg");
    const path = await download.path();
    const text = readFileSync(path, "utf8");
    expect(text).toContain('viewBox="0 0 480 480"');
    expect(text).toContain("<path");
    expect(text).not.toMatch(/<script|href=|stroke=/);
  });

  test("copies the SVG to the clipboard", async ({ page }) => {
    await openSample(page);
    await page.getByTestId("export-menu").click();
    await page.getByText("Copy SVG", { exact: true }).click();
    await expect(page.getByText("SVG copied")).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip.startsWith("<svg")).toBe(true);
  });

  test("downloads a PNG at 2×", async ({ page }) => {
    await openSample(page);
    await page.getByTestId("export-menu").click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByText("Download PNG 2×").click()]);
    expect(download.suggestedFilename()).toBe("logo-traced@2x.png");
  });

  test("hidden layers are excluded from the exported SVG", async ({ page }) => {
    await openSample(page, "illustration");
    await page.getByTestId("group-multiple").click({ force: true });
    await page.getByTestId("mode-colors").click({ force: true });
    await settled(page);
    const total = (await snap(page)).layers;
    await page.getByTestId("layer-toggle-0").click({ force: true });
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-svg").click()]);
    const text = readFileSync((await download.path()) as string, "utf8");
    expect((text.match(/<path/g) ?? []).length).toBe(total - 1);
  });
});

test.describe("privacy and a11y", () => {
  test("makes no requests to other origins and sends no image data", async ({ page }) => {
    const origins = new Set<string>();
    const posts: string[] = [];
    page.on("request", (r) => {
      origins.add(new URL(r.url()).origin);
      if (r.method() !== "GET" && r.method() !== "HEAD") posts.push(r.url());
    });
    await openSample(page, "illustration");
    await setNumber(page, "threshold", 100);
    await settled(page);
    expect([...origins].filter((o) => o !== "http://localhost:4173" && !o.startsWith("blob:") && !o.startsWith("data:"))).toEqual([]);
    expect(posts).toEqual([]);
  });

  test("shows no CSP violations", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (m) => { if (/content security policy/i.test(m.text())) violations.push(m.text()); });
    await openSample(page);
    await page.getByTestId("export-menu").click();
    expect(violations).toEqual([]);
  });

  test("keyboard-only flow: open → mode → slider → undo → redo → download", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("drop-button").focus();
    await page.getByTestId("file-input").setInputFiles(SAMPLE("logo.png")); // native picker is not scriptable; the rest is keyboard-driven
    await settled(page);
    await page.getByTestId("mode-edge-detection").focus();
    await page.keyboard.press("Space");
    await expect.poll(async () => (await snap(page)).mode).toBe("edge-detection");
    await page.getByTestId("edge-threshold-range").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await snap(page)).past).toBeGreaterThanOrEqual(2);
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+Shift+z");
    await settled(page);
    await page.getByTestId("download-svg").focus();
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
    expect(download.suggestedFilename()).toBe("logo-traced.svg");
  });

  test("shortcuts dialog opens with ?", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("?");
    await expect(page.getByText("Keyboard shortcuts").first()).toBeVisible();
  });

  test("licenses dialog lists Potrace", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("licenses-link").click();
    await expect(page.getByText(/esm-potrace-wasm/)).toBeVisible();
  });

  test("mobile layout uses a drawer for settings", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("sidebar")).toHaveCount(0);
    await page.getByTestId("open-settings").click();
    await expect(page.getByTestId("sidebar")).toBeVisible();
  });
});

test("determinism: tracing the same image twice yields a byte-identical SVG", async ({ page }) => {
  await openSample(page, "illustration");
  const grab = async () => {
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-svg").click()]);
    return readFileSync((await d.path()) as string, "utf8");
  };
  const a = await grab();
  // Force a re-trace with different settings, then back via a fresh page load of the same image.
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.getByTestId("sample-illustration").first().click();
  await settled(page);
  expect(await grab()).toBe(a);
});
