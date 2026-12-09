import { test, expect, chromium } from "@playwright/test";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import path from "node:path";

const channel =
  process.env.PINORA_TEST_CHANNEL === "msedge" ? "msedge" : "chromium";

// Checks the declaration and the browser's record of the tab's favicon. Headless
// runs draw no tab strip, so this does not show what the tab displays: Edge
// records this icon for its new tab page yet draws its own new-tab icon there.
test("the new tab declares its icon and the browser records it", async () => {
  await mkdir(".test-profiles", { recursive: true });
  const profile = await mkdtemp(
    path.join(process.cwd(), ".test-profiles", "page-icon-"),
  );
  const extension = path.join(process.cwd(), "dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel,
    headless: true,
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      // Lists each tab's favicon as the browser recorded it, at /json/list.
      "--remote-debugging-port=0",
    ],
  });
  try {
    const page = await context.newPage();
    await page.goto(
      channel === "msedge" ? "edge://newtab/" : "chrome://newtab/",
    );
    await expect(page.locator(".loading-ring")).toHaveCount(0);
    const hrefs = await page
      .locator('link[rel="icon"]')
      .evaluateAll((links) =>
        links.map((link) => (link as HTMLLinkElement).href),
      );
    expect(hrefs).toHaveLength(1);
    const [href] = hrefs;
    expect(href).toMatch(
      /^chrome-extension:\/\/[a-p]{32}\/icons\/favicon\.svg$/,
    );
    await page.evaluate(async (href) => {
      const image = new Image();
      image.src = href;
      await image.decode();
    }, href);
    // Extension pages get no favicon unless declared, and the extension itself
    // cannot read tab favicons without the tabs permission.
    const port = (
      await readFile(path.join(profile, "DevToolsActivePort"), "utf8")
    ).split("\n")[0];
    await expect
      .poll(async () => {
        const response = await fetch(`http://127.0.0.1:${port}/json/list`);
        const targets = (await response.json()) as {
          type: string;
          title: string;
          faviconUrl?: string;
        }[];
        return targets.find(
          (target) =>
            target.type === "page" && target.title === "Pinora · 新标签页",
        )?.faviconUrl;
      })
      .toBe(href);
  } finally {
    await context.close();
  }
});
