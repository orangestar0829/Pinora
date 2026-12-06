import { expect, test } from "vitest";
import { defaults } from "../../storage/settings";
import { isDefaultCanvas } from "./Background";

test("only the untouched solid color counts as the default canvas", () => {
  const background = defaults.background;
  expect(isDefaultCanvas(background)).toBe(true);
  expect(isDefaultCanvas({ ...background, color: "#203040" })).toBe(false);
  expect(isDefaultCanvas({ ...background, type: "gradient" })).toBe(false);
  expect(
    isDefaultCanvas({ ...background, type: "image", assetId: "wallpaper" }),
  ).toBe(false);
});
