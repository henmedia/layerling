import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { OUTWARD_EDGE_FLAT_FACE_MESSAGE, outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

/*
 * Audit gp14-09: outward fillet and chamfer on bodies whose flat faces are B-splines —
 * lofted narrowed wedges and round roofs (#2764) and mirrored or non-uniformly stretched
 * bodies placed via generalTransform.
 */

describe("outwardEdgeSolid on flat B-spline faces (Audit gp14-09)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  }, 60_000);

  function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
    const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
    return { ...base, id: `audit-${kind}`, ...extra } as WorkplaneShape;
  }

  function buildPlacedSolid(shape: WorkplaneShape): ShapeHandle {
    const mesh = meshForShape(shape);
    const profile = cadModifierProfileForShape(shape)!;
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...profile, expected };
    const local = profileExtrusionSolid(cad, part)!;
    const placed = applyCadTransform(cad, local, part.transform);
    if (placed !== local) cad.release(local);
    return placed;
  }

  function bottomEdgesOf(solid: ShapeHandle) {
    const box = cad.getBoundingBox(solid, false);
    const faces = cad.getSubShapes(solid, "face");
    const isBottomFace = (face: ShapeHandle) => {
      const fb = cad.getBoundingBox(face, false);
      return Math.abs(fb.ymin - box.ymin) < 1e-4 && Math.abs(fb.ymax - box.ymin) < 1e-4;
    };
    return cad.getSubShapes(solid, "edge").filter((edge) => {
      const b = cad.getBoundingBox(edge, false);
      if (!(Math.abs(b.ymin - box.ymin) < 1e-4 && Math.abs(b.ymax - box.ymin) < 1e-4)) return false;
      // Exclude coplanar internal seam edges shared by two bottom faces (not selectable in the edge tool).
      const bottomAdjacent = faces.filter((face) => isBottomFace(face) && cad.getSubShapes(face, "edge").some((c) => cad.isSame(c, edge)));
      return bottomAdjacent.length === 1;
    });
  }

  it("runs bottom edges outward on a narrowBoth wedge (fillet all bottom edges, chamfer on flat vertical wall)", () => {
    const shape = makeShape("wedge", {
      width: 30,
      depth: 50,
      height: 20,
      narrowEnd: 10,
      narrowSide: "back",
      narrowBoth: true,
    });
    const solid = buildPlacedSolid(shape);
    try {
      const origVol = cad.getVolume(solid);
      const origBox = cad.getBoundingBox(solid, false);
      const edges = bottomEdgesOf(solid);
      expect(edges.length).toBeGreaterThan(0);

      const filleted = outwardEdgeSolid(cad, solid, edges, 2, false);
      try {
        expect(cad.isValid(filleted)).toBe(true);
        expect(cad.getSubShapes(filleted, "solid")).toHaveLength(1);
        expect(cad.getVolume(filleted)).toBeGreaterThan(origVol);
        const outBox = cad.getBoundingBox(filleted, false);
        expect(outBox.ymin).toBeCloseTo(origBox.ymin, 3);
        expect(outBox.xmin).toBeLessThan(origBox.xmin - 0.5);
        expect(outBox.xmax).toBeGreaterThan(origBox.xmax + 1.5);
      } finally {
        cad.release(filleted);
      }

      // Outward chamfer along the vertical right wall's bottom edges.
      const rightEdges = edges.filter((edge) => {
        const b = cad.getBoundingBox(edge, false);
        return b.xmin > 0;
      });
      expect(rightEdges.length).toBeGreaterThan(0);
      const chamfered = outwardEdgeSolid(cad, solid, rightEdges, 2, true);
      try {
        expect(cad.isValid(chamfered)).toBe(true);
        expect(cad.getSubShapes(chamfered, "solid")).toHaveLength(1);
        expect(cad.getVolume(chamfered)).toBeGreaterThan(origVol);
        const outBox = cad.getBoundingBox(chamfered, false);
        expect(outBox.ymin).toBeCloseTo(origBox.ymin, 3);
        expect(outBox.xmax).toBeGreaterThan(origBox.xmax + 1.5);
      } finally {
        cad.release(chamfered);
      }
    } finally {
      cad.release(solid);
    }
  });

  it("runs bottom edges outward on a narrowBoth roundRoof (fillet and chamfer)", () => {
    const shape = makeShape("roundRoof", {
      width: 30,
      depth: 50,
      height: 20,
      narrowEnd: 10,
      narrowSide: "back",
      narrowBoth: true,
    });
    const solid = buildPlacedSolid(shape);
    try {
      const origVol = cad.getVolume(solid);
      const origBox = cad.getBoundingBox(solid, false);
      const edges = bottomEdgesOf(solid);
      expect(edges.length).toBeGreaterThan(0);
      for (const isChamfer of [false, true]) {
        const out = outwardEdgeSolid(cad, solid, edges, 2, isChamfer);
        try {
          expect(cad.isValid(out)).toBe(true);
          expect(cad.getSubShapes(out, "solid")).toHaveLength(1);
          expect(cad.getVolume(out)).toBeGreaterThan(origVol);
          const outBox = cad.getBoundingBox(out, false);
          expect(outBox.ymin).toBeCloseTo(origBox.ymin, 3);
          expect(outBox.xmin).toBeLessThan(origBox.xmin - 1.5);
          expect(outBox.xmax).toBeGreaterThan(origBox.xmax + 1.5);
        } finally {
          cad.release(out);
        }
      }
    } finally {
      cad.release(solid);
    }
  });

  it("runs bottom edges outward on a mirrored and non-uniformly stretched box (B-spline faces from generalTransform)", () => {
    const raw = cad.makeBox(30, 20, 30);
    // Non-uniform scale + mirror forces cad.generalTransform, turning every analytic plane into a B-spline.
    const stretched = applyCadTransform(cad, raw, [-1.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    if (stretched !== raw) cad.release(raw);
    try {
      expect(cad.getSubShapes(stretched, "face").every((face) => cad.surfaceType(face) === "bspline")).toBe(true);
      const origVol = cad.getVolume(stretched);
      const edges = bottomEdgesOf(stretched);
      expect(edges.length).toBe(4);
      const out = outwardEdgeSolid(cad, stretched, edges, 3, true);
      try {
        expect(cad.isValid(out)).toBe(true);
        expect(cad.getSubShapes(out, "solid")).toHaveLength(1);
        expect(cad.getVolume(out)).toBeGreaterThan(origVol);
        const outBox = cad.getBoundingBox(out, false);
        expect(outBox.xmin).toBeCloseTo(-48, 2);
        expect(outBox.xmax).toBeCloseTo(3, 2);
        expect(outBox.zmin).toBeCloseTo(-3, 2);
        expect(outBox.zmax).toBeCloseTo(33, 2);
        expect(outBox.ymin).toBeCloseTo(0, 4);
      } finally {
        cad.release(out);
      }
    } finally {
      cad.release(stretched);
    }
  });

  it("still refuses edges with no flat adjacent face (curved B-spline seam of a narrowed roundRoof)", () => {
    const shape = makeShape("roundRoof", {
      width: 30,
      depth: 50,
      height: 20,
      narrowEnd: 10,
      narrowSide: "back",
      narrowBoth: true,
    });
    const solid = buildPlacedSolid(shape);
    try {
      const box = cad.getBoundingBox(solid, false);
      const midZ = (box.zmin + box.zmax) / 2;
      // The middle arch edge where the two curved roof halves meet lies at z = midZ and spans y from 0 to height.
      const curvedEdges = cad.getSubShapes(solid, "edge").filter((edge) => {
        const b = cad.getBoundingBox(edge, false);
        return Math.abs(b.zmin - midZ) < 1e-3 && Math.abs(b.zmax - midZ) < 1e-3 && b.ymax > box.ymax - 1;
      });
      expect(curvedEdges.length).toBeGreaterThan(0);
      expect(() => outwardEdgeSolid(cad, solid, [curvedEdges[0]], 2, false)).toThrow(OUTWARD_EDGE_FLAT_FACE_MESSAGE);
    } finally {
      cad.release(solid);
    }
  });
});
