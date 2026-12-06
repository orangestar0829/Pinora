import { expect, test } from "vitest";
import { moveSection, normalizeSectionOrder } from "./sections";

test("section order keeps known IDs once and appends missing ones", () => {
  expect(normalizeSectionOrder(undefined)).toEqual([
    "bookmarks",
    "recent",
    "top",
  ]);
  expect(normalizeSectionOrder(["top", "bookmarks", "recent"])).toEqual([
    "top",
    "bookmarks",
    "recent",
  ]);
  expect(normalizeSectionOrder(["top", "top", "x", 3, null])).toEqual([
    "top",
    "bookmarks",
    "recent",
  ]);
  expect(normalizeSectionOrder("top,recent")).toEqual([
    "bookmarks",
    "recent",
    "top",
  ]);
  expect(normalizeSectionOrder({ 0: "top" })).toEqual([
    "bookmarks",
    "recent",
    "top",
  ]);
});

test("moving a section reorders visible sections and keeps hidden slots", () => {
  const all = ["bookmarks", "recent", "top"] as const;
  expect(moveSection(all, all, "top", 0)).toEqual([
    "top",
    "bookmarks",
    "recent",
  ]);
  expect(moveSection(all, all, "bookmarks", 2)).toEqual([
    "recent",
    "top",
    "bookmarks",
  ]);
  expect(moveSection(all, all, "recent", 1)).toEqual(all);
  // Out-of-range targets clamp to the ends.
  expect(moveSection(all, all, "recent", -4)).toEqual([
    "recent",
    "bookmarks",
    "top",
  ]);
  expect(moveSection(all, all, "recent", 9)).toEqual([
    "bookmarks",
    "top",
    "recent",
  ]);
  // Top sites are hidden: they keep the last slot while the others swap.
  expect(moveSection(all, ["bookmarks", "recent"], "recent", 0)).toEqual([
    "recent",
    "bookmarks",
    "top",
  ]);
  // A hidden middle section stays in the middle.
  expect(
    moveSection(
      ["bookmarks", "top", "recent"],
      ["bookmarks", "recent"],
      "recent",
      0,
    ),
  ).toEqual(["recent", "top", "bookmarks"]);
  // A hidden section cannot be moved.
  expect(moveSection(all, ["bookmarks", "recent"], "top", 0)).toEqual(all);
});
