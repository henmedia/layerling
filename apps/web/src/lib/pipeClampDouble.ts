import { freeManifold } from "@/lib/manifoldHandle";
import * as THREE from "three";
import type { Manifold as ManifoldSolid, ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { pipeClampEarOutline, pipeClampHexPoints, type PipeClampPlan } from "@/lib/pipeClampPlan";

/*
 * The display body of a clamp for two pipes (Discussion #2613), built by Manifold from the same plan the exact body
 * is: the two rings side by side with one wall between their bores, each with its own ears at the end of the body.
 * One piece: each ring has its own gap and screw at its end. Two halves: one gap right through, a screw at each end.
 *
 * Cross-sections lie in (x, -z), are extruded along the pipe axis and turned up, so that the body stands on y = 0.
 */

type Handle = { delete: () => void };

/** The double clamp's mesh, or null when Manifold cannot build it. */
export function pipeClampDoubleGeometry(runtime: ManifoldToplevel, plan: PipeClampPlan, sides = 64): THREE.BufferGeometry | null {
  const { Manifold, CrossSection } = runtime;
  const made: Handle[] = [];
  const keep = <T extends Handle>(value: T) => {
    made.push(value);
    return value;
  };
  const segments = Math.max(24, Math.round(sides));
  const { halfGap, earOuterX, zShift, height: H, fastener, sinkHead, nutPocket, headDepth, nutDepth, rings, screwYs, parts } = plan;
  const flat = (x: number, z: number): [number, number] => [x, -(z + zShift)];
  const polygon = (points: Array<[number, number]>) => keep(new CrossSection([points.map(([x, z]) => flat(x, z))], "NonZero"));
  const circle = (r: number, z: number) => keep(keep(CrossSection.circle(r, segments)).translate(flat(0, z)));
  try {
    const outer = keep(CrossSection.union([
      ...rings.map((ring) => circle(ring.rOut, ring.centerZ)),
      ...rings.map((ring) => polygon(pipeClampEarOutline(plan, ring))),
    ].map((section) => keep(section))));
    const bores = keep(CrossSection.union(rings.map((ring) => circle(ring.rIn, ring.centerZ))));
    const slots = parts === "twoHalves"
      ? [polygon([[-halfGap, rings[0].centerZ - rings[0].earOuterZ - 1], [halfGap, rings[0].centerZ - rings[0].earOuterZ - 1], [halfGap, rings[1].centerZ + rings[1].earOuterZ + 1], [-halfGap, rings[1].centerZ + rings[1].earOuterZ + 1]])]
      : rings.map((ring) => {
          const far = ring.centerZ + ring.direction * (ring.earOuterZ + 1);
          return polygon([[-halfGap, ring.centerZ], [halfGap, ring.centerZ], [halfGap, far], [-halfGap, far]]);
        });
    let section = keep(outer.subtract(bores));
    for (const slot of slots) section = keep(section.subtract(slot));
    let body = keep(keep(Manifold.extrude(section, H)).rotate([-90, 0, 0]));

    const reach = 1;
    const alongX = (r: number, x0: number, x1: number, y: number, z: number) =>
      keep(keep(keep(Manifold.cylinder(x1 - x0, r, r, Math.max(16, Math.round(segments / 2)))).rotate([0, 90, 0])).translate([x0, y, z + zShift]));
    const hex = (x0: number, x1: number, y: number, z: number) => {
      const ring = pipeClampHexPoints(y, z + zShift, fastener.nutAcrossFlats, fastener.nutAcrossCorners).map(([py, pz]) => [-pz, py] as [number, number]);
      return keep(keep(keep(Manifold.extrude(keep(new CrossSection([ring], "NonZero")), x1 - x0)).rotate([0, 90, 0])).translate([x0, 0, 0]));
    };
    const cutters: ManifoldSolid[] = [];
    for (const ring of rings) {
      const z = ring.centerZ + ring.direction * ring.zScrew;
      for (const y of screwYs) {
        cutters.push(alongX(fastener.shaft / 2, -earOuterX - reach, earOuterX + reach, y, z));
        if (sinkHead && headDepth > 0) cutters.push(alongX(fastener.headDiameter / 2, -earOuterX - reach, -earOuterX + headDepth, y, z));
        if (nutPocket && nutDepth > 0) cutters.push(hex(earOuterX - nutDepth, earOuterX + reach, y, z));
      }
    }
    body = keep(body.subtract(keep(Manifold.union(cutters))));
    if (body.status() !== "NoError" || body.isEmpty()) return null;

    const mesh = body.getMesh();
    const positions: number[] = [];
    for (let t = 0; t < mesh.triVerts.length; t += 1) {
      const i = mesh.triVerts[t] * mesh.numProp;
      positions.push(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]);
    }
    const raw = new THREE.BufferGeometry();
    raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
    raw.dispose();
    geometry.computeBoundingBox();
    return geometry;
  } catch {
    return null;
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}
