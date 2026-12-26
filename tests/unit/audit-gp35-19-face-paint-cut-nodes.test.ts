import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { MeshData } from "@/lib/editorMeshCore";
import { cutAlongSolids } from "@/lib/facePaintCut";
import { meshIsClosed } from "@/lib/meshSeams";

const RED = "#e03131";
const GREEN = "#2f9e44";
const YELLOW = "#f2cf10";
const BLUE = "#1c7ed6";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function areasByColor(positions: readonly number[], faces: readonly number[], colors: readonly (string | null)[]) {
  const areas: Record<string, number> = {};
  for (let f = 0; f < colors.length; f += 1) {
    const color = colors[f];
    if (!color) continue;
    const i0 = faces[f * 3] * 3;
    const i1 = faces[f * 3 + 1] * 3;
    const i2 = faces[f * 3 + 2] * 3;
    const ux = positions[i1] - positions[i0], uy = positions[i1 + 1] - positions[i0 + 1], uz = positions[i1 + 2] - positions[i0 + 2];
    const vx = positions[i2] - positions[i0], vy = positions[i2 + 1] - positions[i0 + 1], vz = positions[i2 + 2] - positions[i0 + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    areas[color] = (areas[color] ?? 0) + area;
  }
  return areas;
}

describe("Audit gp35-19: FlatNodes snapping in facePaintCut", () => {
  const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);

  it("does not drop paint when a piece corner snaps to a triangle side while another piece has a corner just beyond SNAP", () => {
    const mesh: MeshData = {
      name: "tri",
      vertices: [[0, 0, 0], [20, 0, 0], [0, 20, 0], [0, 0, -5]],
      faces: [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]],
    };
    // Piece 1 (RED) has a corner at y = 0.0018 (0.9 * SNAP -> snaps onto side y = 0).
    // Piece 2 (GREEN) has a corner at y = 0.0028 (1.4 * SNAP -> does not snap to y = 0, but is 0.001 < SNAP from (5, 0.0018)).
    const on = new Map([
      [0, [
        { color: RED, loops: [[V(5, 0.0018), V(4, 8), V(1, 8)]] },
        { color: GREEN, loops: [[V(5, 0.0028), V(12, 5), V(7, 8)]] },
        { color: BLUE, loops: [[V(-1, -1), V(21, -1), V(21, 21), V(-1, 21)]] },
      ]],
    ]);
    const res = cutAlongSolids(runtime, mesh, on);
    expect(res).not.toBe("tooLong");
    if (res === "tooLong") return;
    expect(res.mesh).not.toBeNull();
    const cut = res.mesh!;
    expect(meshIsClosed(cut.faces, cut.positions.length / 3)).toBe(true);
    const areas = areasByColor(cut.positions, cut.faces, cut.colors);
    // Expected triangle areas: RED = 0.5 * 3 * 7.9982 ≈ 12.0, GREEN = 0.5 * |7*7.9972 - 2*4.9972| ≈ 22.993, total = 200.
    expect(areas[RED]).toBeCloseTo(12, 1);
    expect(areas[GREEN]).toBeCloseTo(22.993, 1);
    expect((areas[RED] ?? 0) + (areas[GREEN] ?? 0) + (areas[BLUE] ?? 0)).toBeCloseTo(200, 1);
  });

  it("stays consistent on an interior 3-point chain within SNAP and on ordinary multi-colour cuts", () => {
    const mesh: MeshData = {
      name: "tri",
      vertices: [[0, 0, 0], [20, 0, 0], [0, 20, 0], [0, 0, -5]],
      faces: [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]],
    };
    const on = new Map([
      [0, [
        { color: RED, loops: [[V(5, 5.0), V(1, 2), V(4, 1)]] },
        { color: GREEN, loops: [[V(5, 5.0018), V(1, 8), V(4, 9)]] },
        { color: YELLOW, loops: [[V(5, 5.0032), V(9, 8), V(7, 9)]] },
        { color: BLUE, loops: [[V(-1, -1), V(21, -1), V(21, 21), V(-1, 21)]] },
      ]],
    ]);
    const res = cutAlongSolids(runtime, mesh, on);
    expect(res).not.toBe("tooLong");
    if (res === "tooLong") return;
    expect(res.mesh).not.toBeNull();
    const cut = res.mesh!;
    expect(meshIsClosed(cut.faces, cut.positions.length / 3)).toBe(true);
    const areas = areasByColor(cut.positions, cut.faces, cut.colors);
    expect((areas[RED] ?? 0) + (areas[GREEN] ?? 0) + (areas[YELLOW] ?? 0) + (areas[BLUE] ?? 0)).toBeCloseTo(200, 1);

    // Control case: clean non-touching stripes on the same triangle.
    const control = cutAlongSolids(runtime, mesh, new Map([
      [0, [
        { color: RED, loops: [[V(-1, -1), V(6, -1), V(6, 21), V(-1, 21)]] },
        { color: BLUE, loops: [[V(6, -1), V(21, -1), V(21, 21), V(6, 21)]] },
      ]],
    ]));
    expect(control).not.toBe("tooLong");
    if (control === "tooLong") return;
    expect(control.mesh).not.toBeNull();
    expect(meshIsClosed(control.mesh!.faces, control.mesh!.positions.length / 3)).toBe(true);
    const cAreas = areasByColor(control.mesh!.positions, control.mesh!.faces, control.mesh!.colors);
    // Area to the left of x = 6 in triangle (0,0)-(20,0)-(0,20): 200 - 0.5*14*14 = 102.
    expect(cAreas[RED]).toBeCloseTo(102, 2);
    expect(cAreas[BLUE]).toBeCloseTo(98, 2);
  });
});
