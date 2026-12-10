import { beforeEach, describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import type { PaintStroke } from "@/lib/paint";
import { paintMeshWithStrokes } from "@/lib/paintMesh";
import { bodyOverhang, overhangCover, openShare, plateEdgeOverhang } from "@/lib/overhangFigures";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeEach(async () => {
  await setLanguage("en", false);
});

function shape(kind: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...patch });
}

/** An open sheet in the x-z plane, `cells` squares a side. */
function sheet(cells: number, span: number): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i <= cells; i += 1) for (let j = 0; j <= cells; j += 1) vertices.push([(i / cells - 0.5) * span, 0, (j / cells - 0.5) * span]);
  const at = (i: number, j: number) => i * (cells + 1) + j;
  for (let i = 0; i < cells; i += 1) for (let j = 0; j < cells; j += 1) {
    faces.push([at(i, j), at(i, j + 1), at(i + 1, j)]);
    faces.push([at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]);
  }
  return { name: "sheet", vertices, faces };
}

/** Seen from above: x across, -z up. */
function lasso(outline: Array<[number, number]>): PaintStroke {
  return { mode: "lasso", color: "#ff0000", size: [40, 1, 40], origin: [0, 50, 0], forward: [0, -1, 0], right: [1, 0, 0], up: [0, 0, -1], perspective: false, outline };
}

/** The winding count as the kernel fills it, worked out the plain way. */
function inside(outline: Array<[number, number]>, x: number, y: number) {
  let winding = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const [x1, y1] = outline[index];
    const [x2, y2] = outline[(index + 1) % outline.length];
    if (y1 <= y) {
      if (y2 > y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) > 0) winding += 1;
    } else if (y2 <= y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) < 0) winding -= 1;
  }
  return winding !== 0;
}

describe("round 34 F: lasso on an open mesh", () => {
  it("paints the faces whose middle lies in the outline, a star with a crossing loop too", () => {
    const mesh = sheet(40, 40);
    const star: Array<[number, number]> = [];
    for (let k = 0; k < 10; k += 1) {
      const turn = (k / 10) * Math.PI * 2;
      const r = k % 2 ? 6 : 15;
      star.push([3 + r * Math.cos(turn), -2 + r * Math.sin(turn)]);
    }
    // A figure eight crosses itself: both loops count, as the kernel fills it with NonZero.
    const eight: Array<[number, number]> = [[-18, -18], [-8, -8], [-18, -8], [-8, -18]];
    for (const outline of [star, eight]) {
      const painted = paintMeshWithStrokes(null, mesh, [lasso(outline)], [40, 1, 40]);
      expect(painted.skipped).toBe(0);
      painted.faces.forEach(([a, b, c], face) => {
        const x = (painted.vertices[a][0] + painted.vertices[b][0] + painted.vertices[c][0]) / 3;
        const z = (painted.vertices[a][2] + painted.vertices[b][2] + painted.vertices[c][2]) / 3;
        expect(painted.colors[face] === "#ff0000").toBe(inside(outline, x, -z));
      });
    }
  });

  it("skips a lasso drawn beside the body and paints nothing", () => {
    const painted = paintMeshWithStrokes(null, sheet(10, 40), [lasso([[60, 0], [80, 0], [70, 10]])], [40, 1, 40]);
    expect(painted.skipped).toBe(1);
    expect(painted.colors.every((color) => color === null)).toBe(true);
  });
});

describe("round 34 F: overhangs where a body meets the plate", () => {
  it("reads nothing for a body that hangs above the plate, and the same as before for one that stands on it", () => {
    const ball = shape("sphere", { width: 20, depth: 20, height: 20 });
    const raised = shape("sphere", { width: 20, depth: 20, height: 20, elevation: 3 });
    expect(bodyOverhang(raised, 45, 0.05)).toMatchObject({ areaMm2: 0, lowestY: null, steepestDegrees: null });
    // Without a limit on where faces begin, the raised ball is read in full.
    expect(bodyOverhang(raised, 45).areaMm2).toBeGreaterThan(0);
    expect(bodyOverhang(ball, 45, 0.05).steepestDegrees).not.toBeNull();
    expect(plateEdgeOverhang(raised, raised, 45)).toBeNull();
  });

  it("keeps the body before per body: two edge sessions in turn read each its own", () => {
    const box = shape("box", { width: 20, depth: 20, height: 20 });
    const otherBox = shape("box", { width: 20, depth: 20, height: 20, x: 50 });
    const ball = shape("sphere", { width: 20, depth: 20, height: 20 });
    const first = plateEdgeOverhang(box, ball, 45);
    expect(first).not.toBeNull();
    expect(plateEdgeOverhang(ball, ball, 45)).toBeNull();
    expect(plateEdgeOverhang(otherBox, ball, 45)).toEqual(first);
    expect(plateEdgeOverhang(box, ball, 45)).toEqual(first);
    expect(plateEdgeOverhang(box, ball, 30)?.angle).toBe(30);
  });

  it("a face inside another body is covered, one in the open is not, one partly in is open by its outer share", () => {
    const block = shape("box", { width: 20, depth: 20, height: 20 });
    const cover = overhangCover([block, shape("box", { width: 4, depth: 4, height: 4, x: 100 })]);
    const own = cover.parts[1].key;
    const down: [number, number, number] = [0, -1, 0];
    expect(openShare(cover, own, [[-2, 10, -2], [2, 10, -2], [-2, 10, 2]], down)).toBe(0);
    expect(openShare(cover, own, [[30, 10, -2], [34, 10, -2], [30, 10, 2]], down)).toBe(1);
    // The block ends at x = 10: a quarter of this triangle lies beyond it.
    expect(openShare(cover, own, [[0, 10, -4], [20, 10, -4], [0, 10, 4]], down)).toBeCloseTo(0.25, 1);
  });
});
