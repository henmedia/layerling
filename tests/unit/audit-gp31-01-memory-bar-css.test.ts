import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

function px(text: string, pattern: RegExp) {
  const match = text.match(pattern);
  expect(match, `expected pattern ${pattern} to match`).not.toBeNull();
  return Number(match![1]);
}

describe("memory bar and plate bar clearance with scrollbars and narrow viewports (Audit gp31-01)", () => {
  const narrowStart = css.indexOf("@media (max-width: 700px) {\n  .history-memory-meter.over-view {");
  const narrowEnd = css.indexOf("\n}\n", narrowStart);
  const narrow = narrowStart >= 0 && narrowEnd > narrowStart ? css.slice(narrowStart, narrowEnd + 3) : "";

  it("clears a 52 px scrolling plate bar at <= 700px with and without view scrollbars", () => {
    expect(narrow.length).toBeGreaterThan(0);
    const overPlate = px(narrow, /body:has\(\.plate-bar\) \.history-memory-meter\.over-view \{\s*bottom: (\d+)px;/);
    // At <= 700px .plate-bar sits at bottom: 8px and grows to 52px tall when its horizontal scrollbar shows (8 + 52 = 60px).
    expect(overPlate).toBeGreaterThanOrEqual(62);

    const overPlateScroll = px(
      narrow,
      /body:has\(\.plate-bar\) \.workplane-stage:has\(> \.view-scrollbars\) > \.history-memory-meter\.over-view \{\s*bottom: (\d+)px;/,
    );
    expect(overPlateScroll).toBe(overPlate + 15);
  });

  it("raises --plate-bar-room by 15px at <= 700px when both plate bar and view scrollbars are open", () => {
    expect(narrow).toMatch(/body:has\(\.history-memory-meter\.over-view\):has\(\.plate-bar\) \{\s*--plate-bar-room: 84px;/);
    expect(narrow).toMatch(/body:has\(\.history-memory-meter\.over-view\):has\(\.plate-bar\):has\(\.view-scrollbars\) \{\s*--plate-bar-room: 99px;/);
  });

  it("lifts .plate-bar clear of the bottom scrollbar (18px) both when meter is in the footer and at <= 700px", () => {
    const footerScrollPlate = px(
      css,
      /\.workplane-stage:has\(> \.view-scrollbars\):not\(:has\(> \.history-memory-meter\.over-view\)\) \.plate-bar \{\s*bottom: (\d+)px;/,
    );
    expect(footerScrollPlate).toBeGreaterThanOrEqual(22);

    const narrowPlateSection = css.slice(css.indexOf("@media (max-width: 700px) {\n  .plate-bar {"));
    const narrowScrollPlate = px(narrowPlateSection, /\.workplane-stage:has\(> \.view-scrollbars\) \.plate-bar \{\s*bottom: (\d+)px;/);
    expect(narrowScrollPlate).toBeGreaterThanOrEqual(22);

    // Focus mode lifts the bottom scrollbar by 10 px (to leave the 12 px footer reveal strip free) and lifts everything above it by 10 px too.
    expect(px(css, /html\[data-focus-mode="on"\] \.workplane-stage:has\(> \.view-scrollbars\):not\(:has\(> \.history-memory-meter\.over-view\)\) \.plate-bar \{\s*bottom: (\d+)px;/)).toBe(footerScrollPlate + 10);
    expect(px(narrowPlateSection, /html\[data-focus-mode="on"\] \.workplane-stage:has\(> \.view-scrollbars\) \.plate-bar \{\s*bottom: (\d+)px;/)).toBe(narrowScrollPlate + 10);
    expect(px(narrow, /html\[data-focus-mode="on"\] body:has\(\.plate-bar\) \.workplane-stage:has\(> \.view-scrollbars\) > \.history-memory-meter\.over-view \{\s*bottom: (\d+)px;/)).toBe(89);
    expect(narrow).toMatch(/html\[data-focus-mode="on"\] body:has\(\.history-memory-meter\.over-view\):has\(\.view-scrollbars\) \{\s*--memory-bar-room: 85px;\s*--plate-bar-room: 85px;/);
    expect(narrow).toMatch(/html\[data-focus-mode="on"\] body:has\(\.history-memory-meter\.over-view\):has\(\.plate-bar\):has\(\.view-scrollbars\) \{\s*--plate-bar-room: 109px;/);
  });
});
