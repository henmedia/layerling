import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";

/** What release 2.0.0 added to tools the list already had: the chapters told it, the list did not. */
const KEYS = [
  "thread.counterpart",
  "toolInsert.test",
  "toolInsert.gripDepth",
  "toolInsert.presets",
  "toolInsert.fromSelection",
  "prop.gridfinityHalfGrid",
  "prop.gridfinityLabelCatch",
  "prop.skadisPieceScrews",
  "latticeTower.faceTop",
  "brick.playBore",
  "lid.type.bayonetIn",
  "vase.profileShadeEnds",
  "vaseDraw.groupShapes",
  "panelScale.rotation",
  "paint.bandFrom",
  "shortcuts.ribbonGroupMenu",
  "fitPiece.make",
];

describe("Audit gp55-06: the guide's feature list tells what 2.0.0 added", () => {
  it.each([...LANGUAGES])("%s", (language) => {
    const list = readFileSync(join(process.cwd(), `docs/guide/${language}/19-features.md`), "utf8");
    expect(KEYS.filter((key) => !list.includes(`{{ui:${key}}}`))).toEqual([]);
  });
});
