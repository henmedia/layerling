import { describe, expect, it } from "vitest";
// @ts-expect-error build-guide is a plain .mjs module
import { readShortcutGroups } from "../../scripts/build-guide.mjs";

type ShortcutGroup = { title: string; entries: { combos: string[]; label: string }[] };

describe("Audit gp8-05: ShortcutsModal and guide shortcuts list include Split T and History Up/Down", () => {
  it("lists T (see-through) under editor.tool.split", async () => {
    const groups = (await readShortcutGroups()) as ShortcutGroup[];
    const split = groups.find((g) => g.title === "editor.tool.split");
    expect(split).toBeDefined();
    expect(split!.entries).toContainEqual({ combos: ["T"], label: "split.seeThrough" });
  });

  it("lists Up/Down alongside Left/Right for shortcuts.historyView", async () => {
    const groups = (await readShortcutGroups()) as ShortcutGroup[];
    const history = groups.find((g) => g.title === "shortcuts.group.history");
    expect(history).toBeDefined();
    const entry = history!.entries.find((e) => e.label === "shortcuts.historyView");
    expect(entry).toBeDefined();
    expect(entry!.combos).toContain("← / → / ↑ / ↓");
  });
});
