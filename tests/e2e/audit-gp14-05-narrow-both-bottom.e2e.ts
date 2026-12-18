import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { OUTWARD_EDGE_FLAT_FACE_MESSAGE, outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { shellSolid, shellSolidOutward } from "@/lib/cadShell";

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `s-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 40, height: 20, rotation: 0, color: "#ff8800",
    ...extra,
  } as WorkplaneShape;
}

describe("Audit gp14-05: narrowBoth roundRoof and wedge accept outward edges and open-bottom hollowing without renumbering base edges", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function build(source: WorkplaneShape) {
    const part = cadModifierProfileForShape(source)!;
    const local = profileExtrusionSolid(cad, part);
    const t = part.transform;
    return !t ? local : cadTransformRequiresGeneralTransform(t) ? cad.generalTransform(local, t) : cad.transform(local, t);
  }

  function bottomOuterEdges(solid: ShapeHandle) {
    const box = cad.getBoundingBox(solid, false);
    const faces = cad.getSubShapes(solid, "face");
    return cad.getSubShapes(solid, "edge").filter((edge) => {
      const b = cad.getBoundingBox(edge, false);
      if (Math.abs(b.ymin - box.ymin) > 1e-4 || Math.abs(b.ymax - box.ymin) > 1e-4) return false;
      const touching = faces.filter((face) => cad.getSubShapes(face, "edge").some((c) => cad.isSame(c, edge)));
      return touching.some((face) => {
        const fb = cad.getBoundingBox(face, false);
        return !(Math.abs(fb.ymin - box.ymin) < 1e-4 && Math.abs(fb.ymax - box.ymin) < 1e-4);
      });
    });
  }

  function bottomFacesOf(solid: ShapeHandle) {
    const box = cad.getBoundingBox(solid, false);
    return cad.getSubShapes(solid, "face").filter((face) => {
      const b = cad.getBoundingBox(face, false);
      return Math.abs(b.ymin - box.ymin) < 1e-4 && Math.abs(b.ymax - box.ymin) < 1e-4;
    });
  }

  function edgeSignature(solid: ShapeHandle) {
    const edges = cad.getSubShapes(solid, "edge");
    try {
      return edges.map((edge, index) => {
        const { first, last } = cad.curveParameters(edge);
        const start = cad.curvePointAtParam(edge, first);
        const mid = cad.curvePointAtParam(edge, (first + last) / 2);
        const end = cad.curvePointAtParam(edge, last);
        const round = (n: number) => Math.round(n * 1e4) / 1e4;
        return {
          index,
          kind: cad.curveType(edge),
          pts: [start, mid, end].map((p) => [round(p.x), round(p.y), round(p.z)]),
        };
      });
    } finally {
      for (const edge of edges) cad.release(edge);
    }
  }

  it("outward-fillets and outward-chamfers a narrowBoth roundRoof while keeping its 3 split bspline bottom faces intact", () => {
    for (const [extra, doChamfer] of [
      [{ narrowBoth: true, narrowEnd: 12, narrowStart: 0.3 }, true],
      [{ narrowBoth: true, narrowEnd: 12, narrowStart: 0.3, narrowCurve: 0.6 }, true],
      [{ narrowBoth: true, narrowEnd: 12, narrowStart: 0.3, narrowCurve: -0.6 }, false],
    ] as Array<[Partial<WorkplaneShape>, boolean]>) {
      const mark = cad.checkpoint();
      try {
        const solid = build(shape("roundRoof", extra));
        const bottomFaces = bottomFacesOf(solid);
        // Base solid keeps its exact 1.206.0 topology (3 split bspline bottom faces, no edge renumbering).
        expect(bottomFaces).toHaveLength(3);
        expect(bottomFaces.every((face) => cad.surfaceType(face) === "bspline")).toBe(true);

        const edges = bottomOuterEdges(solid);
        expect(edges.length).toBeGreaterThanOrEqual(6);

        const filleted = outwardEdgeSolid(cad, solid, edges, 2, false);
        expect(cad.isValid(filleted)).toBe(true);
        expect(cad.getVolume(filleted)).toBeGreaterThan(cad.getVolume(solid));

        if (doChamfer) {
          const chamfered = outwardEdgeSolid(cad, solid, edges, 2, true);
          expect(cad.isValid(chamfered)).toBe(true);
          expect(cad.getVolume(chamfered)).toBeGreaterThan(cad.getVolume(solid));
        }
      } finally {
        cad.releaseSince(mark);
      }
    }
  });

  it("outward-chamfers a vertical-wall bottom edge on a narrowBoth wedge", () => {
    const mark = cad.checkpoint();
    try {
      const solid = build(shape("wedge", { narrowBoth: true, narrowEnd: 12, narrowStart: 0.3 }));
      const bottomFaces = bottomFacesOf(solid);
      expect(bottomFaces).toHaveLength(3);
      expect(bottomFaces.every((face) => cad.surfaceType(face) === "bspline")).toBe(true);

      // Pick the flat back-wall bottom edge (at x = xmax, away from the acute front knife edge).
      const box = cad.getBoundingBox(solid, false);
      const backBottomEdges = bottomOuterEdges(solid).filter((edge) => {
        const b = cad.getBoundingBox(edge, false);
        return Math.abs(b.xmax - box.xmax) < 1e-3 && Math.abs(b.xmin - box.xmax) < 1e-3;
      });
      expect(backBottomEdges.length).toBeGreaterThan(0);

      const chamfered = outwardEdgeSolid(cad, solid, backBottomEdges, 1.5, true);
      expect(cad.isValid(chamfered)).toBe(true);
      expect(cad.getVolume(chamfered)).toBeGreaterThan(cad.getVolume(solid));
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("hollows narrowBoth roundRoof and wedge with the bottom left open without shifting base edges or leaking handles", () => {
    for (const kind of ["roundRoof", "wedge"] as const) {
      const mark = cad.checkpoint();
      try {
        const solid = build(shape(kind, { narrowBoth: true, narrowEnd: 12, narrowStart: 0.3 }));
        const facesBefore = bottomFacesOf(solid);
        expect(facesBefore).toHaveLength(3);
        for (const face of facesBefore) cad.release(face);

        const edgesBefore = edgeSignature(solid);
        expect(edgesBefore.length).toBeGreaterThan(0);

        const handlesBeforeInward = cad.shapeCount;
        const inward = shellSolid(cad, solid, 1.5, "bottom");
        expect(cad.isValid(inward)).toBe(true);
        expect(cad.getVolume(inward)).toBeLessThan(cad.getVolume(solid));
        cad.release(inward);
        expect(cad.shapeCount).toBe(handlesBeforeInward);
        expect(edgeSignature(solid)).toEqual(edgesBefore);

        if (kind === "roundRoof") {
          const handlesBeforeOutward = cad.shapeCount;
          const outward = shellSolidOutward(cad, solid, 1.5, "bottom");
          expect(cad.isValid(outward)).toBe(true);
          expect(cad.getVolume(outward)).toBeGreaterThan(0);
          cad.release(outward);
          expect(cad.shapeCount).toBe(handlesBeforeOutward);
          expect(edgeSignature(solid)).toEqual(edgesBefore);
        }
      } finally {
        cad.releaseSince(mark);
      }
    }
  });

  it("still refuses curved bspline faces for outward edges and open-bottom hollowing", () => {
    const mark = cad.checkpoint();
    try {
      const roof = build(shape("roundRoof", { narrowBoth: true, narrowEnd: 12, narrowStart: 0.3, narrowCurve: 0.6 }));
      // An arch seam edge on the curved roof sits strictly inside Z and rises above the bottom, touching only curved bspline faces.
      const box = cad.getBoundingBox(roof, false);
      const roofArchEdge = cad.getSubShapes(roof, "edge").find((edge) => {
        const b = cad.getBoundingBox(edge, false);
        return b.ymax > box.ymin + 5 && Math.abs(b.zmin - b.zmax) < 1e-3 && b.zmin > box.zmin + 1 && b.zmax < box.zmax - 1;
      });
      expect(roofArchEdge).toBeDefined();
      expect(() => outwardEdgeSolid(cad, roof, [roofArchEdge!], 1, false)).toThrow(OUTWARD_EDGE_FLAT_FACE_MESSAGE);

      const sphere = cad.makeSphere(15);
      expect(() => shellSolid(cad, sphere, 1.5, "bottom")).toThrow("This body has no flat bottom face to leave open");
    } finally {
      cad.releaseSince(mark);
    }
  });
});
