// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/* Wrapping around a cylinder (Discussion #2976) builds a group's mesh once: to count its triangles and to wrap it. */

const built: string[] = [];

vi.mock("@/lib/editorMeshCore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/editorMeshCore")>();
  return { ...actual, meshForShape: (shape: WorkplaneShape) => { built.push(shape.id); return actual.meshForShape(shape); } };
});

import { cylinderWrappedShapes, trianglesToWrap } from "@/components/LayerlingEditor";
import { groupedShape } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { sceneShape } from "@/lib/shapeCatalog";

const body = (id: string, kind: WorkplaneShape["kind"], x: number) => sceneShape({ id, name: id, kind, color: "#5f6b76", x, z: 0, elevation: 0, width: 10, depth: 10, height: 4, rotation: 0 });
const group = { ...groupedShape([body("a", "box", 0), body("b", "cylinder", 14)])!, id: "group" };
const single = body("single", "box", 40);

beforeEach(() => {
  built.length = 0;
});

describe("wrapping around a cylinder (audit gp33-05)", () => {
  it.each([["a group alone", [group]], ["a group and a body together", [group, single]]])("builds %s once, with the same result", (_, shapes) => {
    const fresh = cylinderWrappedShapes(shapes, 80, false);
    expect(typeof fresh).not.toBe("string");
    const triangles = shapes.reduce((sum, shape) => sum + meshForShape(shape).faces.length, 0);
    built.length = 0;
    const counted = trianglesToWrap(shapes);
    expect(counted.triangles).toBe(triangles);
    expect(cylinderWrappedShapes(shapes, 80, false, false, false, counted.built)).toEqual(fresh);
    expect(built).toEqual(shapes.map((shape) => shape.id));
  });

  it("counts an imported mesh without building it, so the notice comes first", () => {
    const imported = (cylinderWrappedShapes([single], 80, false) as WorkplaneShape[])[0];
    built.length = 0;
    expect(trianglesToWrap([imported]).triangles).toBe(imported.importedMesh!.triangleCount);
    expect(built).toEqual([]);
  });

  it("hands the counted meshes on in the editor", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("const wrapSelectionAroundCylinder = useCallback(");
    const block = editor.slice(start, editor.indexOf("const commitRotationAsZero = useCallback(", start));
    expect(block).toContain("trianglesToWrap(selectedShapes)");
    expect(block).not.toContain("meshForShape(");
    expect(block).toMatch(/cylinderWrappedShapes\(.*, built\)/);
  });
});
