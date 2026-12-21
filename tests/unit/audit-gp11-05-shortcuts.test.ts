import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { expandShortcutCombo } from "@/lib/customShortcuts";
import { LANGUAGES } from "@/lib/i18n";
// @ts-expect-error build-guide is a plain .mjs module
import { readShortcutGroups } from "../../scripts/build-guide.mjs";

type ShortcutGroup = { title: string; entries: { combos: string[]; label: string }[] };

const root = join(__dirname, "..", "..");

describe("Audit gp11-05: sketch Alt+Click and Alt+Drag shortcut", () => {
  it("lists Alt+Click and Alt+Drag in the sketch group of ShortcutsModal", async () => {
    const groups = (await readShortcutGroups()) as ShortcutGroup[];
    const sketch = groups.find((g) => g.title === "shortcuts.group.sketch");
    expect(sketch).toBeDefined();
    expect(sketch!.entries).toContainEqual({
      combos: ["Alt+Click", "Alt+Drag"],
      label: "shortcuts.sketchAltPointHandle",
    });
  });

  it("keeps Alt+Click and Alt+Drag out of taken keyboard combos in customShortcuts", () => {
    expect(expandShortcutCombo("Alt+Click")).toEqual([]);
    expect(expandShortcutCombo("Alt+Drag")).toEqual([]);
  });

  it("documents Alt+Click / Alt+Drag in chapter 7 key table in all 27 languages", () => {
    for (const lang of LANGUAGES) {
      const dir = join(root, "docs", "guide", lang);
      const ch7 = readdirSync(dir).find((name) => name.startsWith("07-") && name.endsWith(".md"));
      expect(ch7, `${lang}: chapter 7`).toBeDefined();
      const body = readFileSync(join(dir, ch7!), "utf8");
      const altRow = body.split(/\r?\n/).find((line) => line.startsWith("| [[Alt]] |"));
      expect(altRow, `${lang}: | [[Alt]] | row`).toBeDefined();
      expect(altRow, `${lang}: Alt row mentions sketch.select`).toContain("{{ui:sketch.select}}");
    }
  });
});
