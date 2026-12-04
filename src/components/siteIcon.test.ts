import { describe, expect, it } from "vitest";
import { MONOGRAM_TONES, monogram, samePixels } from "./siteIcon";

describe("monogram", () => {
  it("uses the host's first letter and ignores www", () => {
    expect(monogram("www.github.com", "GitHub").letter).toBe("G");
    expect(monogram("zh.wikipedia.org", "维基百科").letter).toBe("Z");
  });

  it("gives a host the same tone everywhere, www or not", () => {
    const tone = monogram("github.com", "GitHub").tone;
    expect(monogram("www.github.com", "Another title").tone).toBe(tone);
    expect(tone).toBeGreaterThanOrEqual(0);
    expect(tone).toBeLessThan(MONOGRAM_TONES);
  });

  it("spreads common hosts over most tones", () => {
    const hosts = [
      "github.com",
      "developer.mozilla.org",
      "figma.com",
      "notion.so",
      "wikipedia.org",
      "dribbble.com",
      "vercel.com",
      "bilibili.com",
    ];
    const tones = new Set(hosts.map((host) => monogram(host, "").tone));
    expect(tones.size).toBeGreaterThanOrEqual(4);
  });

  it("falls back to the title, then to a question mark", () => {
    expect(monogram("", "  知乎  ").letter).toBe("知");
    expect(monogram("", "").letter).toBe("?");
  });
});

describe("samePixels", () => {
  const image = (data: number[], width = 1, height = 1) => ({
    width,
    height,
    data,
  });

  it("matches identical and nearly identical images", () => {
    expect(samePixels(image([10, 20, 30, 255]), image([10, 20, 30, 255]))).toBe(
      true,
    );
    expect(samePixels(image([10, 20, 30, 255]), image([12, 18, 30, 255]))).toBe(
      true,
    );
  });

  it("rejects different pixels or sizes", () => {
    expect(samePixels(image([10, 20, 30, 255]), image([90, 20, 30, 255]))).toBe(
      false,
    );
    expect(
      samePixels(
        image([0, 0, 0, 0, 0, 0, 0, 0], 2, 1),
        image([0, 0, 0, 0, 0, 0, 0, 0], 1, 2),
      ),
    ).toBe(false);
  });
});
