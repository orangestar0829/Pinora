import {
  test,
  expect,
  chromium,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const channel =
  process.env.PINORA_TEST_CHANNEL === "msedge" ? "msedge" : "chromium";
const newtab = channel === "msedge" ? "edge://newtab/" : "chrome://newtab/";

// A stand-in for a real photo: a deep blue night sky, a bright glow and
// orange-brown mountains, so page text lands on dark, bright and mid tones.
const wallpaper = {
  name: "night-mountains.svg",
  mimeType: "image/svg+xml",
  buffer:
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1a36"/><stop offset="0.38" stop-color="#22406f"/>
      <stop offset="0.52" stop-color="#d9a978"/><stop offset="0.6" stop-color="#f6ecdc"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.8" cy="0.45" r="0.3">
      <stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#fffaf0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#sky)"/>
  <rect width="1920" height="1080" fill="url(#sun)"/>
  <path d="M0 520 L200 400 L400 490 L620 330 L840 470 L1060 350 L1280 500 L1500 380 L1700 460 L1920 400 L1920 1080 L0 1080Z" fill="#b5733c"/>
  <path d="M0 680 L260 540 L520 660 L780 520 L1040 670 L1300 550 L1560 680 L1920 570 L1920 1080 L0 1080Z" fill="#8a5a2b"/>
  <path d="M0 840 L300 740 L640 860 L980 750 L1320 880 L1660 770 L1920 840 L1920 1080 L0 1080Z" fill="#4e3018"/>
</svg>`),
};

type Color = [number, number, number, number];
function parse(css: string): Color {
  const match = css.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Unexpected color ${css}`);
  const [r, g, b, a = 1] = match[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return [r, g, b, a];
}
function luminance([r, g, b]: Color) {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
// WCAG contrast of `text` over the `layers` (bottom first), taking the worse
// of a black and a white picture underneath: the plate must carry the text
// whatever the image looks like.
function worstContrast(text: string, ...layers: string[]) {
  return Math.min(
    ...[0, 255].map((base) => {
      const under = layers
        .map(parse)
        .reduce<Color>(
          (below, [r, g, b, a]) => [
            r * a + below[0] * (1 - a),
            g * a + below[1] * (1 - a),
            b * a + below[2] * (1 - a),
            1,
          ],
          [base, base, base, 1],
        );
      const [hi, lo] = [luminance(parse(text)), luminance(under)].sort(
        (x, y) => y - x,
      );
      return (hi + 0.05) / (lo + 0.05);
    }),
  );
}
const css = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate(
      (element, property) =>
        getComputedStyle(element).getPropertyValue(property),
      property,
    );
const alpha = async (page: Page, selector: string) =>
  parse(await css(page, selector, "background-color"))[3];

// Only this isolated copy has the history grants; production keeps them optional.
async function launch(name: string) {
  await mkdir(".test-profiles", { recursive: true });
  const profile = await mkdtemp(
    path.join(process.cwd(), ".test-profiles", name),
  );
  const extension = path.join(profile, "granted-test-extension");
  await cp(path.join(process.cwd(), "dist"), extension, { recursive: true });
  const manifestPath = path.join(extension, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.permissions.push("history", "topSites");
  delete manifest.optional_permissions;
  await writeFile(manifestPath, JSON.stringify(manifest));
  const context = await chromium.launchPersistentContext(profile, {
    channel,
    headless: true,
    viewport: { width: 1280, height: 1000 },
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  });
  // Swap in the list chosen by topSites() before the app starts on each load.
  await context.addInitScript(() => {
    const saved = sessionStorage.getItem("pinora.test.topSites");
    if (!saved || !globalThis.chrome?.topSites) return;
    const titles = JSON.parse(saved) as string[];
    chrome.topSites.get = async () =>
      titles.map((title) => ({
        title: `Popular ${title}`,
        url: `https://${title.toLowerCase()}.popular.test/`,
      }));
  });
  return context;
}

async function seed(context: BrowserContext, page: Page) {
  await page.goto(newtab);
  await expect(page.locator(".loading-ring")).toHaveCount(0);
  await page.evaluate(async () => {
    await chrome.history.deleteAll();
    const [root] = await chrome.bookmarks.getTree();
    const bar =
      root.children!.find((node) => node.folderType === "bookmarks-bar") ??
      root.children![0];
    for (const title of ["Alpha", "Beta", "Gamma", "Delta"])
      await chrome.bookmarks.create({
        parentId: bar.id,
        title,
        url: `https://${title.toLowerCase()}.example.test/`,
      });
    await chrome.bookmarks.create({ parentId: bar.id, title: "Empty" });
    // More than one page of links, to show the pagination text.
    const many = await chrome.bookmarks.create({
      parentId: bar.id,
      title: "Many",
    });
    for (let index = 0; index < 201; index++)
      await chrome.bookmarks.create({
        parentId: many.id,
        title: `Link ${index}`,
        url: `https://link-${index}.example.test/`,
      });
  });
  await merge(page, {});
  await context.route("https://backdrop.example.test/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<title>Visited ${new URL(route.request().url()).pathname}</title>`,
    }),
  );
  const visited = await context.newPage();
  for (let index = 0; index < 3; index++)
    await visited.goto(`https://backdrop.example.test/${index}`);
  await visited.close();
  await page.bringToFront();
  await topSites(page, ["One", "Two", "Three"]);
}

// Stored settings with a patch; history sections stay on.
const merge = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate(async (patch) => {
    const old =
      (await chrome.storage.local.get("pinora.settings"))["pinora.settings"] ??
      {};
    await chrome.storage.local.set({
      "pinora.settings": {
        schemaVersion: 1,
        ...old,
        showRecentVisits: true,
        showTopSites: true,
        recentVisitsRows: 1,
        topSitesRows: 1,
        ...patch,
      },
    });
  }, patch);
// The page reads top sites once when it opens: pick the list, then reopen.
async function topSites(page: Page, titles: string[]) {
  await page.evaluate(
    (titles) =>
      sessionStorage.setItem("pinora.test.topSites", JSON.stringify(titles)),
    titles,
  );
  await page.reload();
  await expect(page.locator(".loading-ring")).toHaveCount(0);
  await expect(
    page.locator(
      titles.length
        ? ".top-sites .tile-main"
        : ".top-sites .recent-visits-state",
    ),
  ).not.toHaveCount(0);
}
const html = (page: Page) => page.locator("html");
const rest = (page: Page) => page.mouse.move(1270, 990);

test("custom backgrounds get readable plates in every style and theme", async () => {
  const context = await launch("custom-backdrop-");
  try {
    const page = await context.newPage();
    await seed(context, page);
    const settings = () =>
      page.getByRole("button", { name: "外观与设置", exact: true }).click();
    const close = () =>
      page.getByRole("button", { name: "关闭", exact: true }).click();

    await test.step("The default canvas keeps the open headings, and the settings button rests on a plate", async () => {
      await expect(html(page)).toHaveAttribute("data-backdrop", "default");
      for (const preset of ["classic", "glass", "bento"]) {
        await merge(page, { preset });
        await expect(html(page)).toHaveAttribute("data-preset", preset);
        await rest(page);
        expect(await alpha(page, ".topbar .bookmarks-heading")).toBe(0);
        expect(await alpha(page, ".recent-visits .recent-visits-heading")).toBe(
          0,
        );
        expect(await alpha(page, ".settings-trigger")).toBeGreaterThan(0);
        // The round button matches the search field's height.
        const search = (await page.locator(".search").boundingBox())!;
        const gear = (await page.locator(".settings-trigger").boundingBox())!;
        expect(gear.height).toBe(search.height);
        expect(gear.width).toBe(gear.height);
      }
      // Classic keeps its hairline dividers on the default canvas.
      await merge(page, { preset: "classic" });
      await expect(page.locator(".recent-visits")).toHaveCSS(
        "border-top-color",
        "rgb(230, 223, 210)",
      );
    });

    await test.step("Uploading a wallpaper switches to the custom backdrop", async () => {
      await settings();
      await page.getByRole("button", { name: "背景", exact: true }).click();
      await page.getByLabel("背景类型").selectOption("image");
      await page.getByLabel("上传壁纸").setInputFiles(wallpaper);
      await expect(
        page.getByText("已保存本地壁纸", { exact: true }),
      ).toBeVisible();
      await close();
      await expect(html(page)).toHaveAttribute("data-backdrop", "custom");
      await expect(page.locator(".wallpaper-layer")).toHaveCSS(
        "background-image",
        /blob:/,
      );
      // The dimming overlay keeps its color; only its strength is a setting.
      await expect(page.locator(".wallpaper-overlay")).toHaveCSS(
        "background-color",
        "rgb(16, 25, 18)",
      );
    });

    for (const preset of ["classic", "glass", "bento"])
      for (const theme of ["light", "dark"])
        await test.step(`${preset} ${theme}: headings, hints and cards stay readable`, async () => {
          await merge(page, { preset, theme });
          await expect(html(page)).toHaveAttribute("data-preset", preset);
          await expect(html(page)).toHaveAttribute("data-theme", theme);
          await topSites(page, ["One", "Two", "Three"]);
          await rest(page);
          const bento = preset === "bento";
          // Top bar heading: a plate in every style.
          expect(
            worstContrast(
              await css(page, "#bookmarks-title", "color"),
              await css(page, ".topbar .bookmarks-heading", "background-color"),
            ),
          ).toBeGreaterThanOrEqual(7);
          // History headings: a plate, or bento's opaque panels.
          for (const id of ["recent-visits", "top-sites"]) {
            const layer = bento ? `.${id}` : `.${id} .recent-visits-heading`;
            expect(await alpha(page, layer)).toBeGreaterThanOrEqual(0.85);
            expect(
              worstContrast(
                await css(page, `#${id}-title`, "color"),
                await css(page, layer, "background-color"),
              ),
            ).toBeGreaterThanOrEqual(7);
          }
          // Hairlines give way to spacing outside bento's panels.
          if (!bento)
            await expect(page.locator(".recent-visits")).toHaveCSS(
              "border-top-color",
              "rgba(0, 0, 0, 0)",
            );
          // Card titles: glass frosts thicker over a custom background.
          expect(
            worstContrast(
              await css(page, ".bookmark-grid .tile-title", "color"),
              await css(
                page,
                ".bookmark-grid .bookmark-tile",
                "background-color",
              ),
            ),
          ).toBeGreaterThanOrEqual(7);
          expect(await alpha(page, ".settings-trigger")).toBeGreaterThan(0.75);
          expect(
            worstContrast(
              await css(page, ".search input", "color"),
              await css(page, ".search", "background-color"),
            ),
          ).toBeGreaterThanOrEqual(7);

          // The grip appears on hover just right of the heading plate.
          await page
            .locator('[data-section="recent"] .bookmark-tile')
            .first()
            .hover();
          const grip = page.getByRole("button", {
            name: "调整「最近访问」的位置",
            exact: true,
          });
          await expect(grip).toHaveCSS("opacity", "1");
          const heading = (await page
            .locator(".recent-visits .recent-visits-heading")
            .boundingBox())!;
          const handle = (await grip.boundingBox())!;
          if (!bento) {
            expect(handle.x).toBeGreaterThanOrEqual(heading.x + heading.width);
            expect(
              Math.abs(
                handle.y + handle.height / 2 - (heading.y + heading.height / 2),
              ),
            ).toBeLessThan(1.5);
          }
          expect(
            await alpha(page, ".recent-visits .section-handle"),
          ).toBeGreaterThan(0.85);
          await page.screenshot({
            path: test.info().outputPath(`${preset}-${theme}.png`),
          });

          // A hint inside a history section.
          await topSites(page, []);
          await rest(page);
          const hint = ".top-sites .recent-visits-state";
          const backing = bento ? ".top-sites" : hint;
          expect(await alpha(page, backing)).toBeGreaterThanOrEqual(0.85);
          // Muted hint text: at least as clear as on the default canvases.
          expect(
            worstContrast(
              await css(page, `${hint} p`, "color"),
              await css(page, backing, "background-color"),
            ),
          ).toBeGreaterThanOrEqual(3.5);
          await page.screenshot({
            path: test.info().outputPath(`${preset}-${theme}-hint.png`),
          });
        });

    await test.step("Bookmarks below another section, pagination and an empty folder", async () => {
      await merge(page, {
        preset: "classic",
        theme: "light",
        sectionOrder: ["top", "bookmarks", "recent"],
      });
      await topSites(page, ["One", "Two", "Three"]);
      await expect(page.locator(".topbar .bookmarks-heading")).toHaveCount(0);
      const inline = '[data-section="bookmarks"] .bookmarks-heading';
      expect(await alpha(page, inline)).toBeGreaterThanOrEqual(0.88);
      await rest(page);
      await page.screenshot({
        path: test.info().outputPath("classic-light-reordered.png"),
      });
      await merge(page, { sectionOrder: ["bookmarks", "recent", "top"] });

      for (const preset of ["classic", "glass", "bento"]) {
        await merge(page, { preset });
        await page.locator(".tile-main").filter({ hasText: "Many" }).click();
        const pages = ".pagination > span";
        await expect(page.locator(pages)).toHaveText("第 1 / 2 页");
        expect(await alpha(page, pages)).toBeGreaterThanOrEqual(0.85);
        expect(
          worstContrast(
            await css(page, pages, "color"),
            await css(page, pages, "background-color"),
          ),
        ).toBeGreaterThanOrEqual(7);
        // The heading plate also holds the back button.
        await expect(
          page.locator(".topbar .bookmarks-heading .parent-folder"),
        ).toBeVisible();
        await page.getByRole("button", { name: "返回上级" }).click();
        await page.locator(".tile-main").filter({ hasText: "Empty" }).click();
        await expect(page.locator(".empty-state h2")).toHaveText(
          "为下一次灵感留个位置",
        );
        expect(await alpha(page, ".empty-state")).toBeGreaterThanOrEqual(
          preset === "classic" ? 0.88 : 0.75,
        );
        if (preset === "classic")
          await page.screenshot({
            path: test.info().outputPath("classic-light-empty.png"),
          });
        await page.getByRole("button", { name: "返回上级" }).click();
        await expect(page.locator(".recent-visits")).toBeVisible();
      }
    });

    await test.step("Gradients and chosen colors count as custom; the default color does not", async () => {
      const background = await page.evaluate(
        async () =>
          (await chrome.storage.local.get("pinora.settings"))["pinora.settings"]
            .background,
      );
      await merge(page, { background: { ...background, type: "gradient" } });
      await expect(html(page)).toHaveAttribute("data-backdrop", "custom");
      await merge(page, {
        background: { ...background, type: "solid", color: "#203040" },
      });
      await expect(html(page)).toHaveAttribute("data-backdrop", "custom");
      await merge(page, {
        background: { ...background, type: "solid", color: "#f5f4ee" },
      });
      await expect(html(page)).toHaveAttribute("data-backdrop", "default");
      // Back to the wallpaper, which was never deleted.
      await merge(page, { background });
      await expect(html(page)).toHaveAttribute("data-backdrop", "custom");
      await expect(page.locator(".wallpaper-layer")).toHaveCSS(
        "background-image",
        /blob:/,
      );
    });

    await test.step("Restoring the default background removes the plates", async () => {
      await settings();
      await page.getByRole("button", { name: "背景", exact: true }).click();
      await page.getByRole("button", { name: "恢复默认背景" }).click();
      await close();
      await expect(html(page)).toHaveAttribute("data-backdrop", "default");
      await merge(page, { preset: "classic", theme: "light" });
      await expect(html(page)).toHaveAttribute("data-preset", "classic");
      await rest(page);
      expect(await alpha(page, ".topbar .bookmarks-heading")).toBe(0);
      expect(await alpha(page, ".recent-visits .recent-visits-heading")).toBe(
        0,
      );
      await expect(page.locator(".recent-visits")).toHaveCSS(
        "border-top-color",
        "rgb(230, 223, 210)",
      );
      await page.reload();
      await expect(html(page)).toHaveAttribute("data-backdrop", "default");
    });
    await expect(page.getByRole("alert")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
