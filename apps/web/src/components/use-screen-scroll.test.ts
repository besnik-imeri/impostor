import { describe, expect, it } from "vitest";
import { readingPosition, wheelPixels } from "./use-screen-scroll";

describe("cabinet scrolling", () => {
  const panels = () => [0, 288, 577, 865].map((offsetTop) => ({ offsetTop, offsetHeight: 288 }));

  it("keeps a section aligned when subpixel rounding puts it just below the top", () => {
    const pages = panels();
    expect(readingPosition(pages, 576)).toEqual({ page: pages[2], fraction: 0 });
  });

  it("keeps the same part of a section when switching to a taller display", () => {
    const pages = panels();
    const reading = readingPosition(pages, 360);
    expect(reading?.page).toBe(pages[1]);
    expect(reading?.fraction).toBe(0.25);
    if (!reading) throw new Error("Missing panel");
    Object.assign(reading.page, { offsetTop: 440, offsetHeight: 480 });
    expect(reading.page.offsetTop + reading.fraction * reading.page.offsetHeight).toBe(560);
  });

  it("uses the glass height for page scrolling and handles lines and trackpad pixels", () => {
    expect(wheelPixels(52.5, 0, 440)).toBe(52.5);
    expect(wheelPixels(-3, 1, 440)).toBe(-48);
    expect(wheelPixels(1, 2, 440)).toBe(440);
  });
});
