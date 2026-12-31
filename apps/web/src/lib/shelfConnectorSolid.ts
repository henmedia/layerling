import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import {
  shelfConnectorChannelLoop,
  shelfConnectorCorner3dPlateLoop,
  shelfConnectorOuterLoop,
  shelfConnectorPlan,
  type ShelfConnectorFields,
  type ShelfConnectorPlan,
} from "@/lib/shelfConnector";

/*
 * Exact B-Rep solid for the shelf connector (Discussion #3181), built from the exact same plan as its display mesh.
 * - Outer body: extruded exact profile (planes + true vertical quarter-cylinders for rounded corner braces).
 * - Channel cavity: single planar extrusion cut from y = base upward past the open ends and top.
 * - Base screw holes: vertical cylinders / 90-degree countersunk cones on the underside (y = 0).
 * - Side screw holes: horizontal cylinders / 90-degree countersunk cones through both walls of each arm.
 */

const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
// Proper cyclic permutations (det = +1) mapping extruded Y-up plate (x_ext in [0,eU], y_ext in [0,w], z_ext in [0,eV])
// into local corner coordinates (x, y, z):
// - Y-plate (Bottom): identity -> x = x_ext in [0, ex], y = y_ext in [0, w], z = z_ext in [0, ez]
// - X-plate (Side):   (x_ext, y_ext, z_ext) -> (y_ext, z_ext, x_ext) -> x in [0,w], y in [0,ey], z in [0,ez]
// - Z-plate (Back):   (x_ext, y_ext, z_ext) -> (z_ext, x_ext, y_ext) -> x in [0,ex], y in [0,ey], z in [0,w]
const EXT_TO_X_PLATE = [0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0];
const EXT_TO_Z_PLATE = [0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0];
const CUTTER_REACH = 1;

/**
 * The profile of a screw hole through one wall as [radius, along the axis], 0 on the outer face and -wall on the slot
 * face: countersunk on the outer face, or on the slot face when the heads sit inside (Discussion #3263).
 */
function wallScrewSection(rHole: number, rHead: number, depth: number, wall: number, sInner: number, sOuter: number, inside: boolean): Array<[number, number]> {
  if (depth <= 1e-6) return [[0, sInner], [rHole, sInner], [rHole, sOuter], [0, sOuter]];
  if (inside) return [[0, sInner], [rHead, sInner], [rHead, -wall], [rHole, -wall + depth], [rHole, sOuter], [0, sOuter]];
  return [[0, sInner], [rHole, sInner], [rHole, -depth], [rHead + sOuter, sOuter], [0, sOuter]];
}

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

function corner3dSolid(cad: OcctKernel, own: OwnShape, plan: ShelfConnectorPlan, options?: ProfileSolidOptions): ShapeHandle {
  const c3 = plan.corner3d!;
  const { wall: w, brace, braceSize } = plan;
  const { sx, sy, sz, ax, ay, az, bx, by, bz, ex, ey, ez, footD, standOnCorner, matrix12, screws } = c3;

  const makeThickPlate = (eU: number, eV: number, thickness: number, perm?: number[]) => {
    const loop = shelfConnectorCorner3dPlateLoop(eU, eV, brace, braceSize);
    const ext = own(profileExtrusionSolid(cad, { kind: "extrusion", loops: [loop], height: thickness }, options));
    return perm ? own(cad.transform(ext, perm)) : ext;
  };

  // 1. Fuse three solid thick plates (covering the solid node cube, all three solid edge blocks, and the shaped plate corners),
  // then cut out only the three open board pockets [w, a_i] x [b_u, E_u+reach] x [b_v, E_v+reach].
  // Result: one solid with a single outer shell and zero internal voids or edge hollows.
  const pxThick = makeThickPlate(ez, ey, bx, EXT_TO_X_PLATE);
  const pyThick = makeThickPlate(ex, ez, by);
  const pzThick = makeThickPlate(ey, ex, bz, EXT_TO_Z_PLATE);

  let body = oneSolid(cad, own, own(cad.fuse(pxThick, pyThick)), "shelf connector 3D corner thick XY");
  body = oneSolid(cad, own, own(cad.fuse(body, pzThick)), "shelf connector 3D corner thick XYZ");

  const cutPocket = (min: { x: number; y: number; z: number }, max: { x: number; y: number; z: number }, label: string) => {
    const box = own(cad.makeBoxFromCorners(min, max));
    body = oneSolid(cad, own, own(cad.cut(body, box)), label);
  };
  cutPocket({ x: w, y: by, z: bz }, { x: ax, y: ey + CUTTER_REACH, z: ez + CUTTER_REACH }, "shelf connector 3D corner side pocket");
  cutPocket({ x: bx, y: w, z: bz }, { x: ex + CUTTER_REACH, y: ay, z: ez + CUTTER_REACH }, "shelf connector 3D corner bottom pocket");
  cutPocket({ x: bx, y: by, z: w }, { x: ex + CUTTER_REACH, y: ey + CUTTER_REACH, z: az }, "shelf connector 3D corner back pocket");

  // 2. Cut board face screw holes in local axis-aligned coordinates:
  // outer plate (0..w, countersunk on 0) and inner plate (a_i..b_i, countersunk on b_i).
  for (const screw of screws) {
    const rHole = screw.holeDiameter / 2;
    const rHead = screw.effectiveHead / 2;
    const csDepth = screw.countersinkDepth;
    const slotWidth = screw.axis === "x" ? sx : screw.axis === "y" ? sy : sz;
    const bCoord = screw.axis === "x" ? bx : screw.axis === "y" ? by : bz;
    const inwardReach = Math.min(CUTTER_REACH, slotWidth / 4);
    const sInner = -w - inwardReach;
    const sOuter = CUTTER_REACH;

    const section = wallScrewSection(rHole, rHead, csDepth, w, sInner, sOuter, plan.countersinkInside);

    const pointOf = (nCoord: number) =>
      screw.axis === "x"
        ? { x: nCoord, y: screw.u, z: screw.v }
        : screw.axis === "y"
        ? { x: screw.v, y: nCoord, z: screw.u }
        : { x: screw.u, y: screw.v, z: nCoord };

    const axisPlus = screw.axis === "x"
      ? { x: 1, y: 0, z: 0 }
      : screw.axis === "y"
      ? { x: 0, y: 1, z: 0 }
      : { x: 0, y: 0, z: 1 };
    const axisMinus = { x: -axisPlus.x, y: -axisPlus.y, z: -axisPlus.z };
    const radial = screw.axis === "x"
      ? { x: 0, y: 1, z: 0 }
      : { x: 1, y: 0, z: 0 };

    const outerCutter = makeRevolvedCutter(cad, own, pointOf(0), axisMinus, radial, section);
    body = oneSolid(cad, own, own(cad.cut(body, outerCutter)), "shelf connector 3D corner outer screw hole");

    const innerCutter = makeRevolvedCutter(cad, own, pointOf(bCoord), axisPlus, radial, section);
    body = oneSolid(cad, own, own(cad.cut(body, innerCutter)), "shelf connector 3D corner inner screw hole");
  }

  // 3. Apply the rigid transform into centred world coordinates (Y-up, build plate at Y = 0).
  body = own(cad.transform(body, [...matrix12]));

  // 4. When standing on the corner, slice off everything below Y = 0 to leave the wide flat foot at exact Y = 0.
  if (standOnCorner) {
    const pad = footD + 8;
    const cutW = plan.width + pad * 2;
    const cutD = plan.depth + pad * 2;
    const cutH = footD + 8;
    const rawBox = own(cad.makeBox(cutW, cutH, cutD));
    const footCutter = own(cad.translate(rawBox, -cutW / 2, -cutH, -cutD / 2));
    body = oneSolid(cad, own, own(cad.cut(body, footCutter)), "shelf connector 3D corner foot cut");
  }

  return oneSolid(cad, own, own(cad.unifySameDomain(body)), "shelf connector 3D corner");
}

export function shelfConnectorSolid(cad: OcctKernel, fields: ShelfConnectorFields = {}, options?: ProfileSolidOptions): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = shelfConnectorPlan(fields);
    if (plan.type === "corner3d") return corner3dSolid(cad, own, plan, options);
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
      if (csDepth > 1e-6 && plan.countersinkInside) {
        // The cone opens on the channel floor; above it the cutter stays as wide as the head, clear of the walls.
        const section: Array<[number, number]> = [
          [0, -CUTTER_REACH],
          [rHole, -CUTTER_REACH],
          [rHole, plan.base - csDepth],
          [rHead, plan.base],
          [rHead, plan.base + 0.1],
          [0, plan.base + 0.1],
        ];
        cutter = makeRevolvedCutter(cad, own, { x: screw.x, y: 0, z: screw.z }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, section);
      } else if (csDepth > 1e-6) {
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
        const section = wallScrewSection(rHole, rHead, csDepth, wallHole.wallThickness, sInner, sOuter, plan.countersinkInside);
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
