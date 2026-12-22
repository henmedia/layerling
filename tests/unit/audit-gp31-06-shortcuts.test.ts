import { describe, expect, it } from "vitest";
// @ts-expect-error build-guide is a plain .mjs module
import { readShortcutGroups } from "../../scripts/build-guide.mjs";

type ShortcutGroup = { title: string; entries: { combos: string[]; label: string }[] };

describe("Audit gp31-06: sketch shortcuts include Preview and Presentation (#2954)", () => {
  it("lists Ctrl+Alt+P and Ctrl+Alt+F in the sketch group of ShortcutsModal", async () => {
    const groups = (await readShortcutGroups()) as ShortcutGroup[];
    const sketch = groups.find((group) => group.title === "shortcuts.group.sketch");
    expect(sketch).toBeDefined();
    expect(sketch!.entries).toContainEqual({
      combos: ["Ctrl+Alt+P"],
      label: "shortcuts.viewPreview",
    });
    expect(sketch!.entries).toContainEqual({
      combos: ["Ctrl+Alt+F"],
      label: "shortcuts.viewPresentation",
    });
    // Turntable (T) is 3D-only, never in sketch mode.
    expect(sketch!.entries.some((entry) => entry.label === "shortcuts.turntable")).toBe(false);
  });
});
