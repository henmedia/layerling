import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { displayShapeNameIn, keepDefaultName } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("the name of a body while the window for hollowing it shows how it will be", () => {
  const box = { id: "a", kind: "box", name: "Box" } as WorkplaneShape;
  const hollowed = { id: "a", kind: "mesh", name: "Box" } as WorkplaneShape;

  it("is a box to the reader only with what says where the name comes from", () => {
    expect(displayShapeNameIn("de", hollowed)).toBe("Box");
    expect(displayShapeNameIn("de", keepDefaultName(box, hollowed))).toBe("Quader");
  });

  it("is kept in the preview as it is in the body that is made", () => {
    const shown = editor.split("\n").filter((line) => line.includes("setShellPreview({"));
    expect(shown).toHaveLength(1);
    const before = editor.slice(0, editor.indexOf(shown[0])).split("\n").slice(-4).join("\n");
    expect(before).toContain("const named = keepDefaultName(target, shape);");
    expect(shown[0]).toMatch(/\{ \.\.\.named, transparent: true \} : named \}\)/);
  });
});
