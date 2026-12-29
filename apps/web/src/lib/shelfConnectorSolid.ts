import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import {
  shelfConnectorChannelLoop,
  shelfConnectorOuterLoop,
  shelfConnectorPlan,
  type ShelfConnectorFields,
} from "@/lib/shelfConnector";

/*
 * Exact B-Rep solid for the shelf connector (Discussion #3181), built from the exact same plan as its display mesh.
 * - Outer body: extruded exact profile (planes + true vertical quarter-cylinders for rounded corner braces).
 * - Channel cavity: single planar extrusion cut from y = base upward past the open ends and top.
 * - Base screw holes: vertical cylinders / 90-degree countersunk cones on the underside (y = 0).
 * - Side screw holes: horizontal cylinders / 90-degree countersunk cones through both walls of each arm.
 */

const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
const CUTTER_REACH = 1;

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  return solids[0];
}

function makeVerticalCylinder(cad: OcctKernel, own: OwnShape, cx: number, cz: number, radius: number, yBottom: number, yTop: number): ShapeHandle {
  const cyl = own(cad.makeCylinder(radius, yTop - yBottom));
  const upright = own(cad.transform(cyl, Z_TO_Y_UP));
  return own(cad.translate(upright, cx, yBottom, cz));
}

function makeRevolvedCutter(
  cad: OcctKernel,
  own: OwnShape,
  origin: { x: number; y: number; z: number },
  axisDir: { x: number; y: number; z: number },
  radialDir: { x: number; y: number; z: number },
  section: Array<[number, number]>,
): ShapeHandle {
  const pts = section.map(([r, s]) => ({
    x: origin.x + axisDir.x * s + radialDir.x * r,
    y: origin.y + axisDir.y * s + radialDir.y * r,
    z: origin.z + axisDir.z * s + radialDir.z * r,
  }));
  const edges = pts.map((p, i) => own(cad.makeLineEdge(p, pts[(i + 1) % pts.length])));
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.revolve(face, { point: origin, direction: axisDir }, 2 * Math.PI));
}

export function shelfConnectorSolid(cad: OcctKernel, fields: ShelfConnectorFields = {}, options?: ProfileSolidOptions): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = shelfConnectorPlan(fields);
    const outerLoop = shelfConnectorOuterLoop(plan);
    const channelLoop = shelfConnectorChannelLoop(plan, CUTTER_REACH);

    // 1. Extrude full outer body (base + walls + corner braces) from y = 0 to y = totalHeight.
    let body = own(
      profileExtrusionSolid(
        cad,
        { kind: "extrusion", loops: [outerLoop], height: plan.totalHeight },
        options,
      ),
    );

    // 2. Cut the open U-channel union from y = base upward past totalHeight and past the open arm ends.
    const rawChannel = own(
      profileExtrusionSolid(
        cad,
        { kind: "extrusion", loops: [channelLoop], height: plan.gripDepth + CUTTER_REACH },
        options,
      ),
    );
    const channelCutter = own(cad.translate(rawChannel, 0, plan.base, 0));
    body = oneSolid(cad, own, own(cad.cut(body, channelCutter)), "shelf connector channel");

    // 3. Cut base screw holes (vertical through base, optional 90-degree countersink on underside y = 0).
    for (const screw of plan.baseScrews) {
      const rHole = screw.holeDiameter / 2;
      const rHead = screw.effectiveHead / 2;
      const csDepth = screw.countersinkDepth;
      let cutter: ShapeHandle;
      if (csDepth > 1e-6) {
        // Extend the 45-degree cone straight past y = 0 to y = -CUTTER_REACH so it slices cleanly through y = 0.
        const section: Array<[number, number]> = [
          [0, -CUTTER_REACH],
          [rHead + CUTTER_REACH, -CUTTER_REACH],
          [rHole, csDepth],
          [rHole, plan.base + CUTTER_REACH],
          [0, plan.base + CUTTER_REACH],
        ];
        cutter = makeRevolvedCutter(
          cad,
          own,
          { x: screw.x, y: 0, z: screw.z },
          { x: 0, y: 1, z: 0 },
          { x: 1, y: 0, z: 0 },
          section,
        );
      } else {
        cutter = makeVerticalCylinder(cad, own, screw.x, screw.z, rHole, -CUTTER_REACH, plan.base + CUTTER_REACH);
      }
      body = oneSolid(cad, own, own(cad.cut(body, cutter)), "shelf connector base screw hole");
    }

    // 4. Cut side screw holes (horizontal through both walls of each arm, countersunk on the outer faces).
    for (const screw of plan.sideScrews) {
      const rHole = screw.holeDiameter / 2;
      const rHead = screw.effectiveHead / 2;
      const csDepth = screw.countersinkDepth;
      for (const wallHole of screw.walls) {
        const inwardReach = Math.min(CUTTER_REACH, wallHole.channelWidth / 4);
        const sInner = -wallHole.wallThickness - inwardReach;
        const sOuter = CUTTER_REACH;
        const section: Array<[number, number]> = csDepth > 1e-6
          ? [
              [0, sInner],
              [rHole, sInner],
              [rHole, -csDepth],
              [rHead + sOuter, sOuter],
              [0, sOuter],
            ]
          : [
              [0, sInner],
              [rHole, sInner],
              [rHole, sOuter],
              [0, sOuter],
            ];
        const cutter = makeRevolvedCutter(
          cad,
          own,
          { x: wallHole.outerX, y: screw.y, z: wallHole.outerZ },
          { x: wallHole.nx, y: 0, z: wallHole.nz },
          { x: 0, y: 1, z: 0 },
          section,
        );
        body = oneSolid(cad, own, own(cad.cut(body, cutter)), "shelf connector side screw hole");
      }
    }

    return oneSolid(cad, own, own(cad.unifySameDomain(body)), "shelf connector");
  });
}
