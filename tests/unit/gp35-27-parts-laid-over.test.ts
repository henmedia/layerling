import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

const body = (id: string, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

describe("a box hollowed while its lid is made again leaves the other bodies as they are now (gp35-27)", () => {
  const box = body("box"), lid = body("lid", { x: 40 }), other = body("other", { x: 80 }), pin = body("pin", { x: 60 });
  const hollowed = { ...box, name: "hollowed" };
  const remadeLid = { ...lid, height: 3 };
  const clips = body("clips", { x: 50 });
  const before = [box, lid, pin, other];
  const after = [hollowed, remadeLid, other, clips];

  it("keeps a body moved, added or deleted meanwhile", () => {
    const moved = { ...other, x: 200 };
    const added = body("added", { x: 300 });
    const now = [box, lid, pin, moved, added];
    expect(partsLaidOver(now, before, after)).toEqual([hollowed, remadeLid, moved, added, clips]);
    expect(partsLaidOver([box, lid, pin], before, after)).toEqual([hollowed, remadeLid, clips]);
  });

  it("is what was worked out where nothing changed", () => {
    expect(partsLaidOver(before, before, after)).toEqual(after);
  });

  it("is what Apply, leaving Hollow and hollow_object lay in", () => {
    for (const [first, last] of [
      ["const applyShellTool = useCallback(", "const shellPreviewKeyNow = useMemo("],
      ["const keepHollowing = useCallback(", "const keepHollowingRef = useRef("],
      ["const hollowTargetUnchanged = () => {", 'if (command.action === "offset_object")'],
    ]) {
      const block = between(first, last);
      const taken = block.indexOf("const before = shapesRef.current;");
      const made = block.indexOf("await withPartsRemade(before.map(");
      const laid = block.indexOf("partsLaidOver(shapesRef.current, before, ");
      expect(taken, first).toBeGreaterThan(-1);
      expect(made, first).toBeGreaterThan(taken);
      expect(laid, first).toBeGreaterThan(made);
      expect(block, first).not.toMatch(/commitShapes\(\s*(next|lids)\.shapes/);
    }
  });
});
