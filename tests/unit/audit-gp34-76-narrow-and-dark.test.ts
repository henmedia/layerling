import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES_EN as en } from "@/lib/messages.en";
import { setLanguage } from "@/lib/i18n";
import { libraryShapeAssets, shapeAssetLabel } from "@/lib/shapeCatalog";

const css = (file: string) => readFileSync(resolve(process.cwd(), "apps/web/src/app", file), "utf8").replace(/\r\n/g, "\n");
/** The WCAG contrast of two #rrggbb colours. */
const contrast = (a: string, b: string) => {
  const light = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    .reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);
  const [high, low] = [light(a), light(b)].sort((one, two) => two - one);
  return (high + 0.05) / (low + 0.05);
};

/** What a walk through the app in a browser found: a phone's narrow windows, the dark theme, one outline called several. */
describe("audit gp34-68: narrow windows and the dark theme", () => {
  it("the labels of the edge, hollow and lid panels can be read in the dark theme", () => {
    const colour = /html\[data-theme="dark"\] :is\(\.edge-modifier-field, \.edge-modifier-check, \.shape-state-card button:not\(\.active\)\) \{\n {2}color: (#[0-9a-f]{6});/.exec(css("globals.css"))?.[1];
    expect(contrast(colour!, "#2a2015")).toBeGreaterThan(4.5);
  });
  it("in focus mode the settings window begins below the bar that reaches the panels", () => {
    expect(css("focusMode.css")).toMatch(/html\[data-focus-bar="over-panels"\] \.workplane-stage > \.workspace-modal \{\n {2}padding-top: 56px;/);
  });
  it("the name and description can be opened from the command search in a sketch too, as a phone hides their button in focus mode", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    expect(source.match(/\.\.\.detailsCommand,/g)).toHaveLength(3);
    expect(css("focusMode.css")).toContain(`.focus-mode-bar:has([aria-haspopup="dialog"]) .toolbar-project-details.action-icon-button {`);
  });
  it("the message of a sketch from a face or an outline reads right with one outline too", () => {
    for (const key of ["status.faceSketchStarted", "status.outlineSketchStarted"] as const) expect(en[key]).not.toMatch(/\{count\} outlines/);
  });
  it("every shape of the library whose name is translated shows it: the egg was called Egg in every language", async () => {
    await setLanguage("de", false);
    try {
      const left = libraryShapeAssets.filter((asset) => `shape.${asset.id}` in en && shapeAssetLabel({ id: asset.id, name: "?" }) === "?");
      expect(left.map((asset) => asset.id)).toEqual([]);
      expect(shapeAssetLabel({ id: "egg", name: "Egg" })).toBe("Ei");
    } finally {
      await setLanguage("en", false);
    }
  });
});
