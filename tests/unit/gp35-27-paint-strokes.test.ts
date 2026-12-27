import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sameButForPaint } from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

describe("two strokes painted before the kernel is there (gp35-27)", () => {
  it("does not take the first stroke for another body", () => {
    const add = between("const addPaintStroke = useCallback", "const paintAtPick = useCallback");
    const wait = add.indexOf("await getManifoldRuntime()");
    expect(wait).toBeGreaterThan(-1);
    expect(add.slice(wait)).toContain("sameButForPaint(before[index], source)");
  });

  it("still sees any other change of the body", () => {
    const box = sceneShape({ id: "box", name: "box", kind: "box", color: "#5f6b76", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });
    const painted = { ...box, paint: [{ mode: "fill" as const, color: "#ff0000", point: [0, 0, 0] as [number, number, number] }] } as unknown as typeof box;
    expect(sameButForPaint(box, painted)).toBe(true);
    expect(sameButForPaint(box, { ...painted, x: 5 })).toBe(false);
  });
});
