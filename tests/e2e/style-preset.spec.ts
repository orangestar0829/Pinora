import { test, expect, chromium } from "@playwright/test";
import { mkdir, mkdtemp } from "node:fs/promises";
import path from "node:path";

const channel =
  process.env.PINORA_TEST_CHANNEL === "msedge" ? "msedge" : "chromium";

test("the bento style switches from settings, persists and keeps arrow keys spatial", async () => {
  await mkdir(".test-profiles", { recursive: true });
  const profile = await mkdtemp(
    path.join(process.cwd(), ".test-profiles", "style-preset-"),
  );
  const extension = path.join(process.cwd(), "dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  });
  try {
    const page = await context.newPage();
    await page.goto(
      channel === "msedge" ? "edge://newtab/" : "chrome://newtab/",
    );
    await expect(page.locator(".loading-ring")).toHaveCount(0);
    await page.evaluate(async () => {
      const [root] = await chrome.bookmarks.getTree();
      const parent =
        root.children!.find((node) => node.folderType === "bookmarks-bar") ??
        root.children![0];
      const folder = await chrome.bookmarks.create({
        parentId: parent.id,
        title: "Preset folder",
      });
      await chrome.bookmarks.create({
        parentId: folder.id,
        title: "Inside",
        url: "https://inside.example.test/",
      });
      for (let index = 0; index < 8; index++)
        await chrome.bookmarks.create({
          parentId: parent.id,
          title: `Preset link ${index}`,
          url: `https://preset-${index}.example.test/`,
        });
    });
    const tile = (title: string) =>
      page.locator(".bookmark-tile").filter({
        has: page.locator(".tile-title").getByText(title, { exact: true }),
      });
    const stored = () =>
      page.evaluate(
        async () =>
          (await chrome.storage.local.get("pinora.settings"))["pinora.settings"]
            ?.preset,
      );
    const settings = async (style: string) => {
      await page
        .getByRole("button", { name: "外观与设置", exact: true })
        .click();
      await page.getByRole("button", { name: style, exact: true }).click();
      await expect(
        page.getByRole("button", { name: style, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "关闭", exact: true }).click();
    };

    await expect(page.locator("html")).toHaveAttribute(
      "data-preset",
      "classic",
    );
    await expect(tile("Preset link 7")).toBeVisible();
    await expect(page.locator(".folder-tile")).toHaveCount(0);

    await settings("撞色拼贴");
    await expect(page.locator("html")).toHaveAttribute("data-preset", "bento");
    await expect.poll(stored).toBe("bento");
    // Folders become wide colored blocks; links keep a single track.
    const folder = tile("Preset folder");
    await expect(folder).toHaveClass(/folder-tile/);
    await expect(folder).toHaveClass(/wide/);
    await expect(folder.locator(".tile-stack .monogram")).toHaveCount(1);
    const folderBox = await folder.boundingBox();
    const linkBox = await tile("Preset link 0").boundingBox();
    expect(folderBox!.width).toBeGreaterThan(linkBox!.width * 1.8);

    // Up and Down follow the layout, even with tiles of different widths.
    const focused = () =>
      page.evaluate(() => {
        const rect = document.activeElement!.getBoundingClientRect();
        return {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
        };
      });
    await tile("Preset link 0").locator(".tile-main").focus();
    const start = await focused();
    await page.keyboard.press("ArrowDown");
    const below = await focused();
    const center = (start.left + start.right) / 2;
    expect(below.top).toBeGreaterThanOrEqual(start.bottom);
    expect(below.left).toBeLessThanOrEqual(center);
    expect(below.right).toBeGreaterThanOrEqual(center);
    await page.keyboard.press("ArrowUp");
    await expect(tile("Preset link 0").locator(".tile-main")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(folder.locator(".tile-main")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    expect((await focused()).top).toBeGreaterThanOrEqual(
      folderBox!.y + folderBox!.height,
    );
    await page.keyboard.press("ArrowUp");
    await expect(folder.locator(".tile-main")).toBeFocused();
    await page.screenshot({
      path: test.info().outputPath("bento.png"),
      fullPage: true,
      animations: "disabled",
    });

    // At night the style keeps its rules: warm gray outlines, black hard
    // shadows, and folders as deep fills of their hue with bright accents.
    const link = tile("Preset link 0");
    await page.mouse.move(0, 0);
    await expect(folder).toHaveCSS("background-color", "rgb(255, 212, 71)");
    await expect(link).toHaveCSS("box-shadow", /rgb\(20, 20, 20\) 5px 5px 0px/);
    await settings("深色");
    await page.mouse.move(0, 0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(folder).toHaveCSS("background-color", "rgb(74, 59, 18)");
    await expect(folder.locator(".tile-meta")).toHaveCSS(
      "color",
      "rgb(255, 212, 71)",
    );
    await expect(link).toHaveCSS("border-top-color", "rgb(107, 101, 91)");
    await expect(link).toHaveCSS("box-shadow", /rgb\(0, 0, 0\) 5px 5px 0px/);
    await page.screenshot({
      path: test.info().outputPath("bento-dark.png"),
      fullPage: true,
      animations: "disabled",
    });
    await settings("浅色");
    await expect(folder).toHaveCSS("background-color", "rgb(255, 212, 71)");

    // The startup hint applies the style before settings load on a new page.
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-preset", "bento");
    await expect(tile("Preset folder")).toHaveClass(/wide/);

    await settings("经典");
    await expect(page.locator("html")).toHaveAttribute(
      "data-preset",
      "classic",
    );
    await expect.poll(stored).toBe("classic");
    await expect(page.locator(".folder-tile")).toHaveCount(0);
    // Classic is warm paper; its canvas follows the theme.
    const canvas = page.locator(".wallpaper-layer");
    await expect(canvas).toHaveCSS("background-color", "rgb(242, 237, 228)");

    // Glass keeps the classic layout with frosted cards over an aurora.
    await settings("雾面玻璃");
    await page.mouse.move(0, 0);
    await expect(page.locator("html")).toHaveAttribute("data-preset", "glass");
    await expect.poll(stored).toBe("glass");
    await expect(page.locator(".folder-tile")).toHaveCount(0);
    await expect(canvas).toHaveCSS("background-image", /radial-gradient/);
    await expect(link).toHaveCSS("backdrop-filter", /blur\(20px\)/);
    await expect(link).toHaveCSS(
      "background-color",
      "rgba(255, 255, 255, 0.55)",
    );

    // The theme stays independent of the style: a dark system turns glass dark.
    await page.emulateMedia({ colorScheme: "dark" });
    await settings("跟随系统");
    await page.mouse.move(0, 0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("data-preset", "glass");
    await expect(link).toHaveCSS(
      "background-color",
      "rgba(255, 255, 255, 0.06)",
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-preset", "glass");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await settings("经典");
    await expect(canvas).toHaveCSS("background-color", "rgb(27, 25, 22)");
  } finally {
    await context.close();
  }
});
