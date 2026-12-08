import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
// Rasterize our own SVGs once. This script is a development tool, never shipped.
// 16 px uses a simplified drawing that stays legible; other sizes use the full logo.
const logo = await readFile("public/logo.svg", "utf8");
const small = await readFile("public/icons/favicon.svg", "utf8");
const icons = [
  { size: 16, svg: small, inset: 0 },
  { size: 32, svg: logo, inset: 0 },
  { size: 48, svg: logo, inset: 0 },
  // Store guidance: 96 px artwork inside 16 px of transparent padding.
  { size: 128, svg: logo, inset: 16 },
];
const browser = await chromium.launch({ channel: "chromium", headless: true });
try {
  const page = await browser.newPage();
  await mkdir("public/icons", { recursive: true });
  for (const { size, svg, inset } of icons) {
    const png = await page.evaluate(
      async ({ svg, size, inset }) => {
        const img = new Image();
        img.src = `data:image/svg+xml;base64,${btoa(svg)}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const side = size - inset * 2;
        canvas.getContext("2d").drawImage(img, inset, inset, side, side);
        return canvas.toDataURL("image/png").split(",")[1];
      },
      { svg, size, inset },
    );
    await writeFile(
      `public/icons/icon-${size}.png`,
      Buffer.from(png, "base64"),
    );
  }
} finally {
  await browser.close();
}
