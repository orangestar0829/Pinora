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
    viewport: { width: 1280, height: 1100 },
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  });
  // The page reads top sites once when it opens, so the controlled list must
  // be in place before the app starts on every load.
  await context.addInitScript(() => {
    if (!globalThis.chrome?.topSites) return;
    chrome.topSites.get = async () =>
      ["One", "Two", "Three"].map((title) => ({
        title: `Popular ${title}`,
        url: `https://${title.toLowerCase()}.popular.test/`,
      }));
  });
  return context;
}

// Bookmarks, a few real history entries and a controlled top-sites list.
async function seed(context: BrowserContext, page: Page) {
  await page.goto(newtab);
  await expect(page.locator(".loading-ring")).toHaveCount(0);
  await page.evaluate(async () => {
    await chrome.history.deleteAll();
    const [root] = await chrome.bookmarks.getTree();
    const bar =
      root.children!.find((node) => node.folderType === "bookmarks-bar") ??
      root.children![0];
    for (const title of ["Alpha", "Beta", "Gamma"])
      await chrome.bookmarks.create({
        parentId: bar.id,
        title,
        url: `https://${title.toLowerCase()}.example.test/`,
      });
    const folder = await chrome.bookmarks.create({
      parentId: bar.id,
      title: "Sub",
    });
    await chrome.bookmarks.create({
      parentId: folder.id,
      title: "Inside",
      url: "https://inside.example.test/",
    });
    await chrome.storage.local.set({
      "pinora.settings": {
        schemaVersion: 1,
        showRecentVisits: true,
        showTopSites: true,
        recentVisitsRows: 1,
        topSitesRows: 1,
      },
    });
  });
  await context.route("https://order.example.test/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<title>Visited ${new URL(route.request().url()).pathname}</title>`,
    }),
  );
  const visited = await context.newPage();
  for (let index = 0; index < 4; index++)
    await visited.goto(`https://order.example.test/${index}`);
  await visited.close();
  await page.bringToFront();
  // Reopen so the page reads the visits made above.
  await refresh(page, true);
}

async function refresh(page: Page, reload = false) {
  if (reload) await page.reload();
  await expect(page.locator(".loading-ring")).toHaveCount(0);
  await expect(page.locator(".top-sites .tile-main").first()).toBeVisible();
}

const sectionOrder = (page: Page) =>
  page
    .locator("[data-section]")
    .evaluateAll((sections) =>
      sections.map((section) => section.getAttribute("data-section")),
    );
const storedOrder = (page: Page) =>
  page.evaluate(
    async () =>
      (
        (await chrome.storage.local.get("pinora.settings"))[
          "pinora.settings"
        ] as { sectionOrder?: string[] }
      ).sectionOrder,
  );
const grip = (page: Page, name: string) =>
  page.getByRole("button", { name: `调整「${name}」的位置`, exact: true });
const section = (page: Page, id: string) =>
  page.locator(`[data-section="${id}"]`);

// Press a section's grip and move to a page position; `during` runs while
// the button is still held.
async function dragSection(
  page: Page,
  name: string,
  to: () => Promise<number>,
  during?: () => Promise<void>,
) {
  const box = (await grip(page, name).boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height / 2 + 6, { steps: 2 });
  await page.mouse.move(x, await to(), { steps: 10 });
  await during?.();
  await page.mouse.up();
}
const top =
  (page: Page, id: string, offset = 8) =>
  async () =>
    (await section(page, id).boundingBox())!.y + offset;
const bottom =
  (page: Page, id: string, offset = 8) =>
  async () => {
    const box = (await section(page, id).boundingBox())!;
    return box.y + box.height - offset;
  };

test("home sections reorder by dragging, persist, and keep hidden slots", async () => {
  const context = await launch("section-order-");
  try {
    const page = await context.newPage();
    await seed(context, page);
    const tile = (title: string) =>
      page.locator(".bookmark-tile").filter({
        has: page.locator(".tile-title").getByText(title, { exact: true }),
      });
    const heading = page.locator("#bookmarks-title");

    await test.step("default order, heading in the top bar, grips hidden at rest", async () => {
      expect(await sectionOrder(page)).toEqual(["bookmarks", "recent", "top"]);
      await expect(page.locator(".topbar #bookmarks-title")).toHaveCount(1);
      await page.mouse.move(5, 5);
      await expect(grip(page, "最近访问")).toHaveCSS("opacity", "0");
      await section(page, "recent").hover();
      await expect(grip(page, "最近访问")).toHaveCSS("opacity", "1");
      // Hovering the bookmark grid reveals the grip that sits in the top bar.
      await tile("Beta").hover();
      await expect(grip(page, "书签")).toHaveCSS("opacity", "1");
    });

    await test.step("drag top sites above bookmarks; tiles ignore the section drag", async () => {
      await dragSection(page, "热门网站", top(page, "bookmarks"), async () => {
        await expect(section(page, "top")).toHaveClass(/section-dragging/);
        await expect(section(page, "bookmarks")).toHaveClass(
          /section-drop-before/,
        );
        await expect(page.locator("html")).toHaveClass(/section-sorting/);
        await expect(
          page.locator(".bookmark-tile[class*='drop-']"),
        ).toHaveCount(0);
      });
      await expect(page.locator("html")).not.toHaveClass(/section-sorting/);
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["top", "bookmarks", "recent"]);
      await expect
        .poll(() => storedOrder(page))
        .toEqual(["top", "bookmarks", "recent"]);
      // The heading travels with the bookmarks; the top bar keeps the search.
      await expect(page.locator(".topbar #bookmarks-title")).toHaveCount(0);
      await expect(section(page, "bookmarks").locator(heading)).toHaveCount(1);
      await expect(page.locator(".topbar > *")).toHaveCount(1);
      await expect(
        page.getByRole("textbox", { name: "搜索书签与文件夹" }),
      ).toBeVisible();
    });

    await test.step("the order survives a reload", async () => {
      await refresh(page, true);
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["top", "bookmarks", "recent"]);
    });

    const toggle = async (label: string, checked: boolean) => {
      await page
        .getByRole("button", { name: "外观与设置", exact: true })
        .click();
      await page.getByRole("button", { name: "布局", exact: true }).click();
      const box = page
        .locator(".content-setting")
        .filter({ hasText: label })
        .getByRole("checkbox");
      // The checkbox follows the saved setting, so click and wait for it.
      await box.click();
      await expect(box).toBeChecked({ checked });
      await page.getByRole("button", { name: "关闭", exact: true }).click();
    };

    await test.step("a hidden section keeps its slot and returns there", async () => {
      await toggle("最近访问", false);
      await expect.poll(() => sectionOrder(page)).toEqual(["top", "bookmarks"]);
      await dragSection(page, "书签", top(page, "top"));
      await expect.poll(() => sectionOrder(page)).toEqual(["bookmarks", "top"]);
      await expect
        .poll(() => storedOrder(page))
        .toEqual(["bookmarks", "top", "recent"]);
      await expect(page.locator(".topbar #bookmarks-title")).toHaveCount(1);
      await expect(page.locator(".topbar > *")).toHaveCount(2);
      await toggle("最近访问", true);
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["bookmarks", "top", "recent"]);
    });

    await test.step("drop below the last section, and Escape cancels", async () => {
      await dragSection(page, "书签", bottom(page, "recent"), async () => {
        await expect(section(page, "recent")).toHaveClass(/section-drop-after/);
      });
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["top", "recent", "bookmarks"]);
      const box = (await grip(page, "最近访问").boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 2, (await top(page, "top")()) - 4, {
        steps: 8,
      });
      await expect(section(page, "top")).toHaveClass(/section-drop-before/);
      await page.keyboard.press("Escape");
      await expect(page.locator(".section-dragging")).toHaveCount(0);
      await page.mouse.up();
      expect(await sectionOrder(page)).toEqual(["top", "recent", "bookmarks"]);
      expect(await storedOrder(page)).toEqual(["top", "recent", "bookmarks"]);
    });

    await test.step("arrow keys on a grip move the section and keep focus", async () => {
      await grip(page, "书签").focus();
      await page.keyboard.press("ArrowUp");
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["top", "bookmarks", "recent"]);
      await expect(grip(page, "书签")).toBeFocused();
      // Moving to the top remounts the grip in the top bar; focus follows it.
      await page.keyboard.press("ArrowUp");
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["bookmarks", "top", "recent"]);
      await expect(
        page.locator(".topbar").locator(grip(page, "书签")),
      ).toBeFocused();
      await page.keyboard.press("ArrowUp");
      expect(await sectionOrder(page)).toEqual(["bookmarks", "top", "recent"]);
      await grip(page, "最近访问").focus();
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowUp");
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["recent", "bookmarks", "top"]);
      await expect(grip(page, "最近访问")).toBeFocused();
      await expect(page.locator("main > p.sr-only[role=status]")).toHaveText(
        "「最近访问」已移到第 1 个位置",
      );
    });

    await test.step("bookmark tile drag still works with bookmarks in the middle", async () => {
      const titles = () =>
        page.evaluate(async () => {
          const [root] = await chrome.bookmarks.getTree();
          const bar =
            root.children!.find(
              (node) => node.folderType === "bookmarks-bar",
            ) ?? root.children![0];
          return (await chrome.bookmarks.getChildren(bar.id)).map(
            (n) => n.title,
          );
        });
      const box = (await tile("Beta").boundingBox())!;
      await tile("Alpha").dragTo(tile("Beta"), {
        targetPosition: { x: box.width * 0.75, y: 40 },
      });
      await expect.poll(titles).toEqual(["Beta", "Alpha", "Gamma", "Sub"]);
      await tile("Gamma").dragTo(tile("Sub"));
      await expect.poll(titles).toEqual(["Beta", "Alpha", "Sub"]);
      await expect(page.getByText("不能移动到此处")).toHaveCount(0);
      expect(await sectionOrder(page)).toEqual(["recent", "bookmarks", "top"]);
    });

    await test.step("folders and search show only bookmarks, without grips", async () => {
      await tile("Sub").locator(".tile-main").click();
      await expect(tile("Inside")).toBeVisible();
      expect(await sectionOrder(page)).toEqual(["bookmarks"]);
      await expect(page.locator(".section-handle")).toHaveCount(0);
      await expect(page.locator(".topbar #bookmarks-title")).toHaveCount(1);
      await expect(
        page.getByRole("button", { name: "返回上级" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "返回上级" }).click();
      await page
        .getByRole("textbox", { name: "搜索书签与文件夹" })
        .fill("Alpha");
      await expect(tile("Alpha")).toBeVisible();
      expect(await sectionOrder(page)).toEqual(["bookmarks"]);
      await expect(page.locator(".section-handle")).toHaveCount(0);
      await page.getByRole("button", { name: "清除搜索" }).click();
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["recent", "bookmarks", "top"]);
    });

    await test.step("the final order survives another reload", async () => {
      await refresh(page, true);
      await expect
        .poll(() => sectionOrder(page))
        .toEqual(["recent", "bookmarks", "top"]);
      await expect(section(page, "bookmarks").locator(heading)).toHaveCount(1);
    });
  } finally {
    await context.close();
  }
});

test("reordered sections keep each style in light and dark", async () => {
  const context = await launch("section-order-styles-");
  try {
    const page = await context.newPage();
    await seed(context, page);
    const headingSize = { classic: "21px", glass: "22px", bento: "30px" };
    for (const preset of ["classic", "glass", "bento"] as const)
      for (const theme of ["light", "dark"] as const) {
        await page.evaluate(
          async ({ preset, theme }) => {
            const key = "pinora.settings";
            const settings = (await chrome.storage.local.get(key))[key];
            await chrome.storage.local.set({
              [key]: {
                ...settings,
                preset,
                theme,
                sectionOrder: ["recent", "bookmarks", "top"],
              },
            });
          },
          { preset, theme },
        );
        await expect(page.locator("html")).toHaveAttribute(
          "data-preset",
          preset,
        );
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect
          .poll(() => sectionOrder(page))
          .toEqual(["recent", "bookmarks", "top"]);
        // The moved bookmarks keep their own heading style.
        await expect(page.locator("#bookmarks-title")).toHaveCSS(
          "font-size",
          headingSize[preset],
        );
        // A leading section drops the divider or gap that separates it from
        // the bookmarks in the default order.
        const lead = page.locator(".recent-visits");
        await expect(lead).toHaveCSS(
          "margin-top",
          preset === "bento" ? "4px" : "0px",
        );
        if (preset !== "bento")
          await expect(lead).toHaveCSS("border-top-width", "0px");
        await section(page, "top").hover();
        await expect(grip(page, "热门网站")).toHaveCSS("opacity", "1");
        const box = (await grip(page, "热门网站").boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 4, (await top(page, "bookmarks")()) + 4, {
          steps: 8,
        });
        await expect(section(page, "bookmarks")).toHaveClass(
          /section-drop-before/,
        );
        const bar = await section(page, "bookmarks").evaluate(
          (element) => getComputedStyle(element, "::before").backgroundColor,
        );
        expect(bar).not.toBe("rgba(0, 0, 0, 0)");
        await page.screenshot({
          path: test.info().outputPath(`${preset}-${theme}-dragging.png`),
          animations: "disabled",
        });
        await page.keyboard.press("Escape");
        await page.mouse.up();
        await page.mouse.move(5, 5);
        await page.screenshot({
          path: test.info().outputPath(`${preset}-${theme}-reordered.png`),
          animations: "disabled",
        });
      }
  } finally {
    await context.close();
  }
});
