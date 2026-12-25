import { expect, type Page, test } from "@playwright/test";

/** Records every text the sim sends to its aria-live elements, which are cleared soon after. */
async function recordAnnouncements(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(globalThis, { heard });
    new MutationObserver((mutations) => {
      for (const { target } of mutations) {
        const element = target instanceof Element ? target : target.parentElement;
        const text = element?.closest("[aria-live]")?.textContent;
        if (text) {
          heard.push(text);
        }
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (globalThis as unknown as { heard: string[] }).heard);
}

async function chooseFunction(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "Function" }).press("Enter");
  await page.getByRole("option", { name, exact: true }).press("Enter");
}

type SceneNode = {
  children: SceneNode[];
  globalBounds: { minX: number; maxX: number; minY: number; maxY: number };
  inputType: string | null;
};
type PlotNode = SceneNode & { plotX: (x: number) => number };
type SimGlobal = {
  phet: { joist: { sim: { selectedScreenProperty: { value: { view: SceneNode & { plot: PlotNode } } } } } };
};

/** The page position of a model x on the graph, a little above its middle. */
function graphPoint(page: Page, x: number): Promise<{ x: number; y: number }> {
  return page.evaluate((modelX) => {
    const { plot } = (globalThis as unknown as SimGlobal).phet.joist.sim.selectedScreenProperty.value.view;
    const { minX, minY, maxY } = plot.globalBounds;
    return { x: minX + plot.plotX(modelX), y: minY + (maxY - minY) * 0.4 };
  }, x);
}

test("feedback quotes the sum it judged, and every commit is announced", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  await chooseFunction(page, "f(x) = x minus 1");
  await page.getByRole("checkbox", { name: /^Total area/ }).press("Space");
  const heard = await recordAnnouncements(page);
  const article = page.getByRole("article");
  await page.getByRole("button", { name: "Exact", exact: true }).press("Enter");
  const first = "Right. At n = 4, Left gave 1, exactly the integral.";
  await expect(article.getByText(first, { exact: true })).toBeAttached();
  await expect.poll(async () => (await heard()).at(-1)).toBe(first);

  await page.getByRole("slider", { name: "Subintervals" }).press("ArrowRight");
  await expect(article.getByText(first, { exact: true })).toBeAttached();
  await page.getByRole("button", { name: "Too big", exact: true }).press("Enter");
  const second = "Right. At n = 5, Left gave 1.04, above the integral 1.";
  await expect(article.getByText(second, { exact: true })).toBeAttached();
  await expect.poll(async () => (await heard()).at(-1)).toBe(second);
});

test("feedback gives the difference when the rounded numbers agree", async ({ page }) => {
  await page.goto("/?ea&screens=1&rule=simpson");
  await chooseFunction(page, "f(x) = e to the x");
  await page.getByRole("slider", { name: "Subintervals" }).press("End");
  await page.getByRole("button", { name: "Too big", exact: true }).press("Enter");
  await expect(
    page
      .getByRole("article")
      .getByText("Right. At n = 64, Simpson gave 6.38906, above the integral by 2.12 × 10⁻⁹.", { exact: true }),
  ).toBeAttached();
});

// A spoken value that repeats gets a trailing space, so that screen readers read it again.
test("the border slider's spoken value follows the bounds and the function", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  const border = page.getByRole("slider", { name: "Move selected border" });
  await expect(border).toHaveAttribute("aria-valuetext", /^0\.5\s*$/);
  const lower = page.getByText("Lower bound a", { exact: true });
  for (let i = 0; i < 4; i++) {
    await lower.press("ArrowRight");
  }
  await expect(border).toHaveAttribute("aria-valuetext", /^1\.25\s*$/);
  await chooseFunction(page, "f(x) = sine x");
  await expect(border).toHaveAttribute("aria-valuetext", /^0\.79\s*$/);
});

test("Shift+arrow never moves the border further than the arrow alone", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  const border = page.getByRole("slider", { name: "Move selected border" });
  await border.press("ArrowRight");
  await expect(border).toHaveAttribute("aria-valuetext", /^0\.51\s*$/);
  await border.press("Shift+ArrowRight");
  await expect(border).toHaveAttribute("aria-valuetext", /^0\.52\s*$/);
});

test("moved bounds and new counts are announced", async ({ page }) => {
  await page.goto("/?ea&screens=1");
  let heard = await recordAnnouncements(page);
  await page.getByText("Upper bound b", { exact: true }).focus();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("ArrowLeft");
  }
  await expect.poll(async () => (await heard()).at(-1)).toBe("b = 1. Left 0.21875.");

  await page.goto("/?ea&screens=2");
  heard = await recordAnnouncements(page);
  await page.getByRole("button", { name: "Double", exact: true }).press("Enter");
  await expect.poll(async () => (await heard()).at(-1)).toMatch(/^n = 2\. Absolute errors: Left 2\.67; Right 3\.72; /);
  await page.getByRole("button", { name: "Halve", exact: true }).press("Enter");
  await expect.poll(async () => (await heard()).at(-1)).toMatch(/^n = 1\. Absolute errors: Left 4\.39; /);
});

test("the description names the rule, its sum and the spoken function in each language", async ({ page }) => {
  for (const { locale, description } of [
    { locale: "en", description: /^f\(x\) = x squared\. .*Rule: Left 1\.75\./ },
    { locale: "fr", description: /^f\(x\) = x au carré\. .*\[a; b\] = \[0; 2\].*Règle: Gauche 1,75\./ },
    { locale: "es", description: /^f\(x\) = x al cuadrado\. .*\[a; b\] = \[0; 2\].*Regla: Izquierda 1,75\./ },
  ]) {
    await page.goto(`/?ea&screens=1&locale=${locale}`);
    await expect(page.getByText(description)).toBeAttached();
  }
});

test("a click in the middle of a narrow subinterval selects it", async ({ page }) => {
  // Tall enough that the layout is drawn at its own size.
  await page.setViewportSize({ width: 1024, height: 760 });
  await page.goto("/?ea&screens=1");
  const count = page.getByRole("slider", { name: "Subintervals" });
  for (let n = 4; n < 32; n++) {
    await count.press("ArrowRight");
  }
  await expect(count).toHaveAttribute("aria-valuetext", /^32\s*$/);
  const middle = await graphPoint(page, 16.5 / 16);
  await page.mouse.click(middle.x, middle.y);
  await expect(page.getByText(/Selected subinterval\s+17 /)).toBeAttached();
});

test("dragging near a border on the graph moves that border", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 760 });
  await page.goto("/?ea&screens=1");
  const equalWidths = page.getByRole("button", { name: "Equal widths", exact: true });
  await expect(equalWidths).toHaveAttribute("aria-disabled", "true");
  const from = await graphPoint(page, 1.01);
  const to = await graphPoint(page, 1.2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText(/Selected subinterval\s+2\s+\[0\.5, 1\.2\]/)).toBeAttached();
  await equalWidths.press("Enter");
  await expect(page.getByText(/Selected subinterval\s+2\s+\[0\.5, 1\]/)).toBeAttached();
  await expect(equalWidths).toHaveAttribute("aria-disabled", "true");
});

for (const locale of ["en", "fr", "es"]) {
  test(`the rule buttons stay under the graph in ${locale}`, async ({ page }) => {
    await page.goto(`/?ea&screens=1&locale=${locale}`);
    await expect(page.getByRole("radio")).toHaveCount(8);
    const { edges, graphRight } = await page.evaluate(() => {
      const { view } = (globalThis as unknown as SimGlobal).phet.joist.sim.selectedScreenProperty.value;
      const radios = (node: SceneNode): SceneNode[] =>
        node.inputType === "radio" ? [node] : node.children.flatMap(radios);
      return {
        edges: radios(view).map((node) => node.globalBounds.maxX),
        graphRight: view.plot.globalBounds.maxX,
      };
    });
    expect(edges).toHaveLength(8);
    expect(Math.max(...edges)).toBeLessThanOrEqual(graphRight + 1);
  });
}
