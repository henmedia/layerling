import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection, buildHullShapeFromSelection, buildIntersectionShapeFromSelection, exportColorOrder, expandBundles,
  groupedShape, splitShapeIfCrossed, splitShapesByPlane, type RebuildStretchedGroup,
} from "@/lib/editorBooleans";
import { meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 17, point 5: a solid bundle's holes cut nothing of it (the export writes its parts on their own),
 * but its body for a cut, a hull or an intersection took them for solid; a bundle in one colour exported its parts'
 * paint and the colours of a Multicolor bundle inside it; a group in one colour split into one part per side gave that
 * part its own colour back.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function part(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0,
    ...extra,
  } as unknown as WorkplaneShape;
}

function bundle(id: string, parts: WorkplaneShape[], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { ...groupedShape(parts)!, id, name: id, groupOperation: "bundle", ...extra } as WorkplaneShape;
}

function meshVolume(mesh: { vertices: number[][]; faces: number[][] }) {
  let total = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

function importedVolume(shape: WorkplaneShape) {
  const p = shape.importedMesh!.positions;
  const indices = shape.importedMesh!.indices ?? Array.from({ length: p.length / 3 }, (_, index) => index);
  let total = 0;
  for (let offset = 0; offset + 2 < indices.length; offset += 3) {
    const [a, b, c] = [indices[offset], indices[offset + 1], indices[offset + 2]].map((index) => [p[index * 3], p[index * 3 + 1], p[index * 3 + 2]]);
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

// A 10 mm peg at x -5 and a 10 mm hole beside it at x 5, bundled.
const pegAndHole = () => bundle("b", [part("peg", { x: -5 }), part("hole", { x: 5, hole: true })]);

describe("a solid bundle's holes are not part of its body", () => {
  it("leaves the hole out of the body, but not out of its box", () => {
    const b = pegAndHole();
    expect(meshVolume(meshForShape(b))).toBeCloseTo(1000, 6);
    // Aligning and dropping still measure the whole bundle, the hole included, as its frame shows it.
    expect(meshAabb(b)).toMatchObject({ minX: -10, maxX: 10, minY: 0, maxY: 10 });
  });

  it("leaves out the holes of a bundle inside it, and keeps them in the box", () => {
    const inner = pegAndHole();
    const outer = bundle("outer", [inner, part("collar", { x: -30 })]);
    expect(meshVolume(meshForShape(outer))).toBeCloseTo(2000, 6);
    expect(meshAabb(outer)).toMatchObject({ minX: -35, maxX: 10 });
  });

  it("keeps the holes of a bundle that is a hole, or holds holes only", () => {
    expect(meshVolume(meshForShape({ ...pegAndHole(), hole: true }))).toBeCloseTo(2000, 6);
    const holesOnly = bundle("holes", [part("a", { x: -5, hole: true }), part("b", { x: 5, hole: true })]);
    expect(meshVolume(meshForShape(holesOnly))).toBeCloseTo(2000, 6);
  });

  it("has nothing in common with a body that only sits in its hole", async () => {
    const probe = part("probe", { x: 5, width: 4, depth: 4, size: 4, height: 4, elevation: 3 });
    const result = await buildIntersectionShapeFromSelection([pegAndHole(), probe], 200_000);
    expect(result).toMatchObject({ empty: true, group: null });
  });

  it("wraps the hull round its solids only", async () => {
    // The peg (x -10..0) and a neighbour 20 mm behind it; the hole at x 0..10 used to widen the hull to 5000 mm³.
    const result = await buildHullShapeFromSelection([pegAndHole(), part("n", { z: 20 })], 200_000);
    expect(importedVolume(result.group!)).toBeCloseTo(3500, 3);
  });
});

describe("a bundle in one colour exports one colour", () => {
  it("drops its parts' paint and the colours of a Multicolor bundle inside", () => {
    const painted = part("painted", { color: "#0000ff", paint: [{ color: "#ff0000" }] as never });
    const inner = bundle("inner", [part("y", { color: "#ffff00", x: 20 }), part("g", { color: "#00ff00", x: 30 })], { multicolor: true });
    const green = bundle("green", [painted, inner], { color: "#00aa00", multicolor: false });
    expect(exportColorOrder([green])).toEqual(["#00AA00"]);
    const parts = expandBundles([green]);
    expect(parts.every((shape) => shape.color === "#00aa00" && !shape.paint)).toBe(true);
  });

  it("leaves a Multicolor bundle's colours and paint as they are", () => {
    const painted = part("painted", { color: "#0000ff", paint: [{ color: "#ff0000" }] as never });
    const colourful = bundle("colourful", [painted, part("y", { color: "#ffff00", x: 20 })]);
    expect(exportColorOrder([colourful])).toEqual(["#0000FF", "#FF0000", "#FFFF00"]);
  });
});

describe("a group in one colour split into one part per side", () => {
  const rebuild: RebuildStretchedGroup = async (original, parts) => {
    const built = await buildGroupedShapeFromSelection(parts, 200_000);
    return built.group ? { ...built.group, id: original.id, name: original.name } : { error: "not built" };
  };

  it("gives each side's part the colour the group was shown in", async () => {
    // A blue and a yellow box with a hole in the blue one: cut into one mesh, the group shows one colour.
    const blue = part("blue", { color: "#0000ff", x: -20, width: 20, size: 20, depth: 20 });
    const yellow = part("yellow", { color: "#ffff00", x: 20, width: 20, size: 20, depth: 20 });
    const hole = part("hole", { x: -20, width: 4, depth: 4, size: 4, height: 30, hole: true });
    const built = await buildGroupedShapeFromSelection([blue, yellow, hole], 200_000);
    const group = { ...built.group!, id: "case", name: "Case" };
    const outcome = await splitShapesByPlane([group], { axis: "x", normal: [1, 0, 0], position: 0 }, () => true, splitShapeIfCrossed, undefined, undefined, rebuild);
    if (outcome.status !== "done") throw new Error(outcome.status);
    const [positive] = outcome.replacements.get("case")!;
    expect(positive.groupedShapes?.length ?? 0).toBe(0);
    expect(positive.color).toBe(group.color);
    expect(positive.color).not.toBe("#ffff00");
  });
});
