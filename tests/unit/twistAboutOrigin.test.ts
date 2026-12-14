import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { taperGeometryForShape } from "@/components/workplane/viewportShapeObjects";
import { deformsAboutOrigin } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function shape(kind: string, extra: Record<string, unknown> = {}): WorkplaneShape {
  return { id: "s", name: "s", kind, color: "#d41721", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 120, rotation: 0, ...extra } as unknown as WorkplaneShape;
}

/** How far the corners of the body reach from the axis through its origin, for the rings of vertices at each height. */
function reachByHeight(mesh: ReturnType<typeof meshForShape>) {
  const reach = new Map<number, number>();
  for (const [x, y, z] of mesh.vertices) {
    const key = Math.round(y * 10) / 10;
    reach.set(key, Math.max(reach.get(key) ?? 0, Math.hypot(x, z)));
  }
  return [...reach.values()];
}

/** Vertex closest to the circle middle (0, 0) in XZ at a given height. */
function closestToOriginAtY(vertices: readonly [number, number, number][], targetY: number) {
  const atY = vertices.filter((v) => Math.abs(v[1] - targetY) < 1e-3);
  return atY.reduce((best, v) => (Math.hypot(v[0], v[2]) < Math.hypot(best[0], best[2]) ? v : best), atY[0]);
}

function geometryVertices(geometry: ReturnType<typeof taperGeometryForShape>): [number, number, number][] {
  const pos = geometry.getAttribute("position");
  const out: [number, number, number][] = [];
  let minY = Infinity;
  for (let i = 0; i < pos.count; i += 1) minY = Math.min(minY, pos.getY(i));
  for (let i = 0; i < pos.count; i += 1) out.push([pos.getX(i), pos.getY(i) - minY, pos.getZ(i)]);
  return out;
}

describe("a star twists about its own middle (#476)", () => {
  it("knows which shapes are drawn round their middle", () => {
    expect(deformsAboutOrigin("star")).toBe(true);
    expect(deformsAboutOrigin("sector")).toBe(true);
    expect(deformsAboutOrigin("heart")).toBe(false);
    expect(deformsAboutOrigin("box")).toBe(false);
    expect(deformsAboutOrigin(shape("cylinder", { cylinderAngle: 55 }))).toBe(true);
    expect(deformsAboutOrigin(shape("cylinder"))).toBe(false);
    expect(deformsAboutOrigin(shape("cylinder", { cylinderAngle: 360 }))).toBe(false);
    expect(deformsAboutOrigin(shape("torus", { torusRingAngle: 55 }))).toBe(true);
    expect(deformsAboutOrigin(shape("torus"))).toBe(false);
  });

  it("keeps the tips of a five-pointed star within the star's own radius at every height", () => {
    const plain = Math.max(...reachByHeight(meshForShape(shape("star"))));
    const twisted = Math.max(...reachByHeight(meshForShape(shape("star", { extrudeTwist: 360 }))));
    // About the middle of its box the tips came up to 35 mm from the axis, the star being 30 mm in radius.
    expect(twisted).toBeLessThan(plain + 0.05);
  });

  it("leaves an untwisted star as it was", () => {
    const plain = meshForShape(shape("star"));
    const reaches = reachByHeight(plain);
    expect(Math.max(...reaches)).toBeGreaterThan(29);
  });
});

describe("tapered sector, cylinder slice, and partial torus keep the circle middle (#2688)", () => {
  const angles = [360, 180, 55] as const;

  it.each(angles)("keeps a tapered sector's circle middle at the origin at %i degrees", (angle) => {
    const s = shape("sector", { width: 60, depth: 60, height: 20, sectorAngle: angle, taperTopWidth: 30, taperTopDepth: 30 });
    const mesh = meshForShape(s);
    const geom = taperGeometryForShape(createSectorGeometry({ width: 60, depth: 60, height: 20, sectorAngle: angle }), s);
    const viewVerts = geometryVertices(geom);

    if (angle < 360) {
      // Wedge apex lies on the circle middle (0, 0) on both bottom and top.
      for (const verts of [mesh.vertices, viewVerts]) {
        const bottomApex = closestToOriginAtY(verts, 0);
        const topApex = closestToOriginAtY(verts, 20);
        expect(Math.hypot(bottomApex[0], bottomApex[2])).toBeLessThan(1e-5);
        expect(Math.hypot(topApex[0], topApex[2])).toBeLessThan(1e-5);
        // Outer arc tapers from radius 30 at bottom to radius 15 at top around the origin.
        const maxBottomR = Math.max(...verts.filter((v) => Math.abs(v[1]) < 1e-3).map((v) => Math.hypot(v[0], v[2])));
        const maxTopR = Math.max(...verts.filter((v) => Math.abs(v[1] - 20) < 1e-3).map((v) => Math.hypot(v[0], v[2])));
        expect(maxBottomR).toBeCloseTo(30, 3);
        expect(maxTopR).toBeCloseTo(15, 3);
      }
    } else {
      // Full 360° sector stays centered on (0, 0) with radius 30 bottom and 15 top.
      const topVerts = mesh.vertices.filter((v) => Math.abs(v[1] - 20) < 1e-3);
      const cx = (Math.min(...topVerts.map((v) => v[0])) + Math.max(...topVerts.map((v) => v[0]))) / 2;
      const cz = (Math.min(...topVerts.map((v) => v[2])) + Math.max(...topVerts.map((v) => v[2]))) / 2;
      expect(Math.abs(cx)).toBeLessThan(1e-5);
      expect(Math.abs(cz)).toBeLessThan(1e-5);
      expect(Math.max(...topVerts.map((v) => Math.hypot(v[0], v[2])))).toBeCloseTo(15, 3);
    }
  });

  it.each(angles)("keeps a tapered cylinder slice's circle middle at the origin at %i degrees", (angle) => {
    const s = shape("cylinder", {
      width: 60,
      depth: 60,
      height: 20,
      cylinderAngle: angle < 360 ? angle : undefined,
      taperTopWidth: 30,
      taperTopDepth: 30,
    });
    const mesh = meshForShape(s);
    if (angle < 360) {
      const bottomApex = closestToOriginAtY(mesh.vertices, 0);
      const topApex = closestToOriginAtY(mesh.vertices, 20);
      expect(Math.hypot(bottomApex[0], bottomApex[2])).toBeLessThan(1e-5);
      expect(Math.hypot(topApex[0], topApex[2])).toBeLessThan(1e-5);

      const geom = taperGeometryForShape(createSectorGeometry({ width: 60, depth: 60, height: 20, sectorAngle: angle }), s);
      const viewTopApex = closestToOriginAtY(geometryVertices(geom), 20);
      expect(Math.hypot(viewTopApex[0], viewTopApex[2])).toBeLessThan(1e-5);

      // Exact CAD loft profile also tapers about the origin: the arc centre stays at (0, 0).
      const profile = cadModifierProfileForShape(s);
      expect(profile?.kind).toBe("loft");
      if (profile && profile.kind === "loft" && profile.topLoops) {
        const arc = profile.topLoops[0].segments.find((seg) => seg.kind === "arc");
        expect(arc).toBeDefined();
        if (arc && arc.kind === "arc") {
          expect(arc.cx).toBeCloseTo(0, 5);
          expect(arc.cz).toBeCloseTo(0, 5);
          expect(arc.rx).toBeCloseTo(15, 5);
          expect(arc.rz).toBeCloseTo(15, 5);
        }
      }
    } else {
      const topVerts = mesh.vertices.filter((v) => Math.abs(v[1] - 20) < 1e-3);
      const cx = (Math.min(...topVerts.map((v) => v[0])) + Math.max(...topVerts.map((v) => v[0]))) / 2;
      const cz = (Math.min(...topVerts.map((v) => v[2])) + Math.max(...topVerts.map((v) => v[2]))) / 2;
      expect(Math.abs(cx)).toBeLessThan(1e-5);
      expect(Math.abs(cz)).toBeLessThan(1e-5);
    }
  });

  it("keeps a tapered partial torus ring centred on the ring's middle", () => {
    const s = shape("torus", { width: 60, depth: 60, height: 20, torusRingAngle: 55, taperTopWidth: 30, taperTopDepth: 30 });
    const mesh = meshForShape(s);
    // At the top (y = 20) every point lies on the ring's centreline scaled by 0.5 around the origin, so max radius <= 15.
    const topVerts = mesh.vertices.filter((v) => v[1] > 19.5);
    expect(topVerts.length).toBeGreaterThan(0);
    const maxTopR = Math.max(...topVerts.map((v) => Math.hypot(v[0], v[2])));
    expect(maxTopR).toBeLessThanOrEqual(15.05);
  });

  it("does not stretch a twisted partial sector as a unit body in the viewport", () => {
    const s = shape("sector", { width: 60, depth: 60, height: 20, sectorAngle: 55, taperTopWidth: 30, taperTopDepth: 30, extrudeTwist: 45 });
    const mesh = meshForShape(s);
    const geom = taperGeometryForShape(createSectorGeometry({ width: 60, depth: 60, height: 20, sectorAngle: 55 }), s);
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    const meshMaxX = Math.max(...mesh.vertices.map((v) => v[0]));
    const meshMinZ = Math.min(...mesh.vertices.map((v) => v[2]));
    expect(box.max.x).toBeCloseTo(meshMaxX, 2);
    expect(box.min.z).toBeCloseTo(meshMinZ, 2);
  });
});
