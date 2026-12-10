import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { visibleShapeUnderPoint } from "@/lib/noteAnchoring";
import type { WorkplaneShape } from "@/types/layerling";

const page = readFileSync("apps/web/src/app/page.tsx", "utf8");

function box(id: string, x: number): WorkplaneShape {
  return { id, name: id, kind: "box", x, z: 0, width: 10, depth: 10, height: 10, rotation: 0, color: "#888888" } as WorkplaneShape;
}

describe("round 31, fork G2", () => {
  it("9.1: the start page keeps one date formatter per language and style", () => {
    expect(page).toContain("const dateFormatters = new Map<string, Intl.DateTimeFormat>()");
    const formatUpdated = page.slice(page.indexOf("function formatUpdated("), page.indexOf("/** A backup's ZIP code"));
    expect(formatUpdated).not.toContain("new Intl.DateTimeFormat");
  });

  it("4.3: the idle warm-up of the editor respects saveData", () => {
    const warm = page.slice(page.indexOf("// Warm the editor chunk"), page.indexOf("const startEditorTransition"));
    expect(warm).toMatch(/connection\?\.saveData\) return;/);
  });

  it("9.4: a note finds the body under it, and none far away", () => {
    const near = box("near", 0);
    const far = box("far", 100);
    expect(visibleShapeUnderPoint([far, near], { x: 5, y: 5, z: 0 })?.id).toBe("near");
    expect(visibleShapeUnderPoint([far, near], { x: 50, y: 5, z: 0 })).toBeNull();
  });
});
