import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { edgesCarriedByResize, matchingEdgeIds } from "@/lib/edgeMatching";
import type { WorkplaneShape } from "@/types/layerling";

type P = [number, number, number];
const CUT = 5;

/** The 15 edges of a box `w` x `h` x `d` standing on y = 0 whose edge along z at the top right is chamfered by 5 mm, numbered from `first` on. */
function chamferedBox(w: number, h: number, d: number, place: (p: P) => P, order: (index: number) => number): CadModifierEdge[] {
  const outline: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0], [w / 2, h - CUT], [w / 2 - CUT, h], [-w / 2, h]];
  const lines: Array<[P, P]> = [];
  outline.forEach(([x, y], index) => {
    const [u, v] = outline[(index + 1) % outline.length];
    lines.push([[x, y, -d / 2], [u, v, -d / 2]], [[x, y, d / 2], [u, v, d / 2]], [[x, y, -d / 2], [x, y, d / 2]]);
  });
  return lines.map(([a, b], index) => ({
    id: order(index), points: [...place(a), ...place(b)], display: true, selectable: true, angle: 90, boundary: false, manifold: true,
  }));
}

function body(w: number, h: number, d: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box", name: "Box", kind: "mesh", color: "#3b82f6", x: 12, z: -7, elevation: 3, rotation: 0, locked: false, hidden: false,
    width: w, depth: d, height: h, size: Math.max(w, d), edgeResizeMode: "preserve",
    edgeTreatments: [{ kind: "chamfer", amount: CUT, edgeIds: [0] }],
    importedMesh: { positions: [0, 0, 0], normals: [0, 1, 0], indices: [0, 0, 0], baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: 1, vertexCount: 1 },
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp38-15: the edges of a stored step are found again on the resized body", () => {
  const at = (shape: WorkplaneShape, [x, y, z]: P): P => [x + shape.x, y + (shape.elevation ?? 0), z + shape.z];
  // Turned a quarter about the vertical, as a body with rotation 90 stands.
  const turned = (shape: WorkplaneShape, [x, y, z]: P): P => at(shape, [z, y, -x]);

  it.each([
    ["made larger", 100, 100, 100, 0],
    ["made larger on one side", 100, 20, 20, 0],
    ["made smaller", 11, 12, 14, 0],
    ["turned as well", 100, 60, 20, 90],
  ])("%s", (_label, w, h, d, rotation) => {
    const before = body(20, 20, 20);
    const restored = body(w, h, d, { rotation });
    const old = chamferedBox(20, 20, 20, (p) => at(before, p), (index) => index);
    const fresh = chamferedBox(w, h, d, (p) => (rotation ? turned(restored, p) : at(restored, p)), (index) => (index * 7 + 3) % 15);
    const carried = edgesCarriedByResize(old, before, restored)!;
    expect(carried).not.toBeNull();
    for (let index = 0; index < old.length; index += 1) {
      expect(matchingEdgeIds(carried, [index], fresh, fresh.map((edge) => edge.id)), `edge ${index}`).toEqual([(index * 7 + 3) % 15]);
    }
  });

  it("is what finds them: by their share of the body the edges of the chamfer count as gone", () => {
    const before = body(20, 20, 20);
    const old = chamferedBox(20, 20, 20, (p) => at(before, p), (index) => index);
    const restored = body(100, 100, 100);
    const fresh = chamferedBox(100, 100, 100, (p) => at(restored, p), (index) => index);
    const missing = old.filter((edge) => !matchingEdgeIds(old, [edge.id], fresh, fresh.map(({ id }) => id)));
    expect(missing.length).toBeGreaterThan(0);
  });

  it("finds the edges of a body turned by 30 degrees and stretched along its own side, without kept edge sizes too", () => {
    const leaning = (shape: WorkplaneShape, [x, y, z]: P): P => {
      const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
      return at(shape, [c * x + s * z, y, -s * x + c * z]);
    };
    const before = body(20, 20, 20, { rotation: 30, edgeResizeMode: "scale" });
    const restored = body(100, 20, 20, { rotation: 30, edgeResizeMode: "scale" });
    const old = chamferedBox(20, 20, 20, (p) => leaning(before, p), (index) => index);
    const fresh = chamferedBox(20, 20, 20, ([x, y, z]) => leaning(restored, [x * 5, y, z]), (index) => (index * 7 + 3) % 15);
    const all = fresh.map(({ id }) => id);
    expect(old.some((edge) => !matchingEdgeIds(old, [edge.id], fresh, all))).toBe(true);
    const carried = edgesCarriedByResize(old, before, restored)!;
    for (const edge of old) expect(matchingEdgeIds(carried, [edge.id], fresh, all), `edge ${edge.id}`).toEqual([(edge.id * 7 + 3) % 15]);
  });

  it("says nothing of a body with kept edge sizes that was resized before the step already", () => {
    expect(edgesCarriedByResize(chamferedBox(20, 20, 20, (p) => p, (index) => index), body(30, 20, 20), body(40, 20, 20))).toBeNull();
  });

  it("is used when a stored fillet or chamfer is edited", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf("const resolveEditedEdgeIds = useCallback(");
    const part = src.slice(start, src.indexOf("resolveEditedEdgeIdsRef.current = ", start));
    expect(part).toContain("edgesCarriedByResize(old.edges, entry.before, restored)");
  });
});
