import { beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ringArea, skadisPatternCells } from "@/lib/skadisBoardPattern";
import { createSkadisGeometry, skadisBoardLayout } from "@/lib/skadisGeometry";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const loaded = await manifoldModule();
  loaded.setup();
  rememberManifoldRuntime(loaded);
});

describe("audit gp23-09: Wall-System pattern cells and board geometry", () => {
  it("produces valid counter-clockwise cells for mesh, octagon, and voronoi up to 1000x500 mm", () => {
    for (const [width, height] of [[200, 200], [600, 600], [1000, 500]] as const) {
      const layout = skadisBoardLayout(width, height, 0.2, true, { left: false, right: false, top: false, bottom: false }, 160);
      for (const pattern of ["mesh", "octagon", "voronoi"] as const) {
        const cells = skadisPatternCells({
          pattern,
          rib: 3,
          width,
          height,
          slots: layout.slots,
          slotWidth: 5.4,
          slotHeight: 15.4,
        });
        expect(cells.length).toBeGreaterThan(0);
        for (const cell of cells) {
          expect(cell.length).toBeGreaterThanOrEqual(3);
          expect(ringArea(cell)).toBeGreaterThan(1e-6);
        }
      }
    }
  });

  it("disposes only temporary intermediate geometry on the Manifold path, never the returned BufferGeometry", () => {
    const disposed = new Set<THREE.BufferGeometry>();
    const spy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose").mockImplementation(function (this: THREE.BufferGeometry) {
      disposed.add(this);
    });
    try {
      const geo = createSkadisGeometry({
        width: 120,
        height: 120,
        depth: 13,
        skadisPart: "board",
        skadisBoard: 5,
        skadisClearance: 0.2,
        skadisScrewHoles: true,
        skadisCornerRadius: 5,
        skadisBoardPattern: "mesh",
        skadisPatternRib: 3,
      } as WorkplaneShape);
      expect(disposed.has(geo)).toBe(false);
      expect(disposed.size).toBeGreaterThanOrEqual(1);
      expect(geo.getAttribute("position").count).toBeGreaterThan(0);
      expect(geo.getAttribute("normal").count).toBe(geo.getAttribute("position").count);
    } finally {
      spy.mockRestore();
    }
  });
});
