import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, { type AtRule, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

/**
 * On a phone the view bar in two columns or more lay over the beginning of the labels in the properties. The edges are
 * counted here from the stylesheet as the browser would: the last rule that holds at a window size, per toolbar size.
 */
const css = postcss.parse(readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8"));
const TWO = '.camera-controls[data-two-columns="true"]';
const DOCKED = `.workplane-stage:has(> ${TWO}:not(.collapsed):not(.measure-bar):not([style*="left"])) > .shape-inspector:not(.floating)`;
const PANEL = ".workplane-stage > .shape-inspector";

function holds(media: string, width: number, height: number) {
  return media.split(" and ").every((part) => {
    const [, bound, side, value] = /^\((min|max)-(width|height): (\d+)px\)$/.exec(part.trim()) ?? [];
    if (!bound) return false;
    const size = side === "width" ? width : height;
    return bound === "max" ? size <= Number(value) : size >= Number(value);
  });
}

/** The value the last of `selectors` to hold gives a property at a window size. */
function valueOf(selectors: string[], prop: string, width: number, height: number) {
  let found = "";
  css.walkRules((rule: Rule) => {
    if (!rule.selectors.some((selector) => selectors.includes(selector))) return;
    const media = rule.parent?.type === "atrule" ? (rule.parent as AtRule).params : null;
    if (media !== null && !holds(media, width, height)) return;
    rule.walkDecls(prop, (declaration) => { found = declaration.value; });
  });
  return found;
}

const pixels = (value: string) => {
  expect(value).toMatch(/^\d+px$/);
  return Number.parseFloat(value);
};
/** `calc((Apx + Bpx * var(--bar-scale)) / var(--toolbar-scale))` on the screen: the panel's own zoom falls out of it. */
const onScreen = (value: string, barScale: number) => {
  const parts = /^calc\(\((\d+)px \+ (\d+)px \* var\(--bar-scale\)\) \/ var\(--toolbar-scale\)\)$/.exec(value);
  return parts ? Number(parts[1]) + Number(parts[2]) * barScale : Number.NaN;
};

/** Where the unfolded view bar in several columns ends. */
function barEnd(width: number, height: number, scale: number) {
  const columns = Number(/repeat\((\d), auto\)/.exec(valueOf([TWO], "grid-template-columns", width, height))![1]);
  const transform = valueOf([TWO], "transform", width, height);
  const shrink = transform === "none" ? 1 : Number(/scale\(([\d.]+)\)/.exec(transform)![1]);
  // The bar's own padding and border on both sides, those of a group, and the buttons beside each other.
  const frame = 2 * (pixels(valueOf([".camera-controls"], "padding", width, height)) + 1 + pixels(valueOf([".camera-controls > .camera-group"], "padding", width, height)) + 1);
  return pixels(valueOf([".camera-controls"], "left", width, height)) + (frame + columns * 44 * scale) * shrink;
}

const SCALES = [0.75, 1, 1.25];
const HEIGHTS = [500, 520, 600, 620, 700, 760, 844, 932];

describe("Audit gp33-42: on a phone the view bar no longer covers the labels of the properties", () => {
  it("counts the bar as it was measured: 102 px wide, from 7 to 109 px at 390 x 844", () => {
    expect(valueOf([".camera-controls > .camera-group > div > button"], "width", 390, 844)).toBe("calc(44px * var(--toolbar-scale))");
    expect(barEnd(390, 844, 1)).toBe(109);
  });

  it.each(SCALES)("begins the panel beside the bar at toolbar size %s, at every height, and no further off than needed", (scale) => {
    for (const height of HEIGHTS) {
      const gap = onScreen(valueOf([DOCKED], "left", 390, height), scale) - barEnd(390, height, scale);
      expect(gap, `${height} px`).toBeGreaterThanOrEqual(4);
      expect(gap, `${height} px`).toBeLessThanOrEqual(16);
    }
  });

  it("never draws the properties larger than at Medium on a phone, whatever makes the bar larger: Large or Simple Mode", () => {
    expect(valueOf([".workplane-stage"], "--bar-scale", 390, 844)).toBe("var(--toolbar-scale)");
    expect(valueOf([PANEL], "--toolbar-scale", 390, 844)).toBe("min(1, var(--bar-scale))");
    expect(valueOf([PANEL], "--toolbar-scale", 641, 844)).toBe("");
    // At 360 px, the narrowest phone, room for the two choices beside each other: 200 px as measured in German.
    for (const height of HEIGHTS) expect(360 - 4 - onScreen(valueOf([DOCKED], "left", 390, height), 1.25)).toBeGreaterThanOrEqual(height > 620 ? 219 : 199);
  });

  it("gives the docked and the moved panel the same size, or a moved one would come back at another spot", () => {
    const resizing: string[] = [];
    css.walkRules((rule: Rule) => {
      if (!/\.shape-inspector(?::not\(\.floating\)|\.floating)$/.test(rule.selector)) return;
      rule.walkDecls(/^(?:zoom|--toolbar-scale|--bar-scale)$/, (declaration) => { resizing.push(`${rule.selector} ${declaration}`); });
    });
    expect(resizing).toEqual([]);
  });

  it("puts the title's buttons and the snap step on a second line only in the panel docked beside the unfolded bar", () => {
    const header = `${DOCKED} > .shape-inspector-header.movable`;
    const dock = `${DOCKED} > .inspector-snap-dock .snap-row`;
    for (const selector of [header, dock]) {
      expect(valueOf([selector], "flex-wrap", 390, 844)).toBe("wrap");
      expect(valueOf([selector], "flex-wrap", 641, 844)).toBe("");
    }
    expect(valueOf([`${header} > .inspector-name`], "flex-basis", 390, 844)).toBe("110px");
    // Folded or moved bar, moved panel and the panels of a sketch: as ever.
    for (const selector of [".shape-inspector-header.movable", ".inspector-snap-dock .snap-row"]) expect(valueOf([selector], "flex-wrap", 390, 844)).toBe("");
  });

  it("leaves everything wider than a phone as it was, and the bar in one column too", () => {
    for (const height of HEIGHTS) {
      expect(valueOf([DOCKED], "left", 641, height)).toBe("");
      expect(valueOf([".shape-inspector"], "left", 390, height)).toBe("70px");
    }
    // One column, at most 0.88 of its size on a phone's heights, ends before the 70 px.
    for (const scale of SCALES) expect(7 + (14 + 44 * scale) * 0.88).toBeLessThan(70 * scale);
  });
});
