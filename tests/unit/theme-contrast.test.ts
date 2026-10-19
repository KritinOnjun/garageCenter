import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Reads the real tokens from globals.css so the theme can't drift out of compliance.
const css = readFileSync(join(import.meta.dirname, "../../src/app/globals.css"), "utf8");

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match?.[1]) throw new Error(`token --${name} not found`);
  const value = match[1].trim();
  const ref = /^var\(--([\w-]+)\)$/.exec(value);
  return ref?.[1] ? token(ref[1]) : value;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const WHITE = "#ffffff";
const SLATE_900 = "#0f172a";
const SLATE_50 = "#f8fafc";

describe("theme contrast (WCAG AA)", () => {
  it("brand-500 is exactly the brand colour", () => {
    expect(token("color-brand-500")).toBe("#27b7f5");
  });

  it.each([
    ["primary-foreground on primary", "primary-foreground", "primary"],
    ["foreground on background", "foreground", "background"],
    ["muted-foreground on muted", "muted-foreground", "muted"],
    ["muted-foreground on background", "muted-foreground", "background"],
    ["link on background", "link", "background"],
    ["accent-foreground on accent", "accent-foreground", "accent"],
    ["destructive on background", "destructive", "background"],
  ])("text: %s ≥ 4.5:1", (_label, fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("text on the brand header (slate-900 on brand-500) ≥ 4.5:1", () => {
    expect(contrast(SLATE_900, token("color-brand-500"))).toBeGreaterThanOrEqual(4.5);
  });

  it("white text on brand-500 fails, which is why it is never used", () => {
    expect(contrast(WHITE, token("color-brand-500"))).toBeLessThan(4.5);
  });

  it.each([
    ["focus ring on white", "ring", WHITE],
    ["focus ring on page background", "ring", SLATE_50],
    ["input border on white", "input", WHITE],
  ])("non-text: %s ≥ 3:1", (_label, fg, bg) => {
    expect(contrast(token(fg), bg)).toBeGreaterThanOrEqual(3);
  });
});
