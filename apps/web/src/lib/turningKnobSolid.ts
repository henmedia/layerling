import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import { hexPocketRing, turningKnobOutlineLoop, turningKnobPlan, type TurningKnobFields } from "@/lib/turningKnob";

/*
 * Exact B-Rep solid for the turning knob (Discussion #3116), built from the same plan as its display mesh.
 * All outer arcs become true cylinders/cones (via OCCT extrusion + 45-degree chamfer on G1-continuous wires),
 * the collar is a revolved cylinder/cone, and the centre cavity uses true cylinders, prisms and `shaftBoreCutter`.
 */

const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
const CUTTER_REACH = 1;

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  return solids[0];
}

function edgesOnYPlane(cad: OcctKernel, own: OwnShape, solid: ShapeHandle, targetY: number): ShapeHandle[] {
  const edges = cad.getSubShapes(solid, "edge").map(own);
  const matched: ShapeHandle[] = [];
  for (const edge of edges) {
    const box = cad.getBoundingBox(edge);
    if (Math.abs(box.ymin - targetY) < 1e-3 && Math.abs(box.ymax - targetY) < 1e-3) {
      matched.push(edge);
    }
  }
  return matched;
}

function makeVerticalCylinder(cad: OcctKernel, own: OwnShape, cx: number, cz: number, radius: number, yBottom: number, yTop: number): ShapeHandle {
  const cyl = own(cad.makeCylinder(radius, yTop - yBottom));
  const upright = own(cad.transform(cyl, Z_TO_Y_UP));
  return own(cad.translate(upright, cx, yBottom, cz));
}

function makeHexPrism(cad: OcctKernel, own: OwnShape, cx: number, cz: number, acrossFlats: number, yBottom: number, yTop: number): ShapeHandle {
  const pts = hexPocketRing(cx, cz, acrossFlats).map((p) => ({ x: p.x, y: yBottom, z: p.z }));
  const edges = pts.map((p, i) => own(cad.makeLineEdge(p, pts[(i + 1) % pts.length])));
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.extrude(face, 0, yTop - yBottom, 0));
}

function makeCollarSolid(
  cad: OcctKernel,
  own: OwnShape,
  cx: number,
  cz: number,
  radius: number,
  yBottom: number,
  yTop: number,
  rimChamfer: number,
): ShapeHandle {
  const section: Array<[number, number]> = [
    [0, yBottom],
    [radius, yBottom],
  ];
  if (rimChamfer > 1e-6) {
    section.push([radius, yTop - rimChamfer], [Math.max(0.05, radius - rimChamfer), yTop]);
  } else {
    section.push([radius, yTop]);
  }
  section.push([0, yTop]);
  const pts = section.map(([r, y]) => ({ x: cx + r, y, z: cz }));
  const edges = pts.map((p, i) => own(cad.makeLineEdge(p, pts[(i + 1) % pts.length])));
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  return own(cad.revolve(face, { point: { x: cx, y: 0, z: cz }, direction: { x: 0, y: 1, z: 0 } }, 2 * Math.PI));
}

export function turningKnobSolid(cad: OcctKernel, fields: TurningKnobFields = {}, options?: ProfileSolidOptions): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = turningKnobPlan(fields);
    const outerLoop = turningKnobOutlineLoop(plan, 0);

    // 1. Extrude grip outer outline from y = 0 to y = gripHeight.
    let body = own(
      profileExtrusionSolid(
        cad,
        { kind: "extrusion", loops: [outerLoop], height: plan.gripHeight },
        options,
      ),
    );

    // 2. Apply true 45-degree chamfers along bottom and top outer wires.
    if (plan.chamfer > 1e-6 && Math.abs(plan.chamfer - plan.gripTopChamfer) < 1e-6) {
      const botEdges = edgesOnYPlane(cad, own, body, 0);
      const topEdges = edgesOnYPlane(cad, own, body, plan.gripHeight);
      if (botEdges.length > 0 || topEdges.length > 0) {
        body = oneSolid(cad, own, own(cad.chamfer(body, [...botEdges, ...topEdges], plan.chamfer)), "chamfered turning knob grip");
      }
    } else {
      if (plan.chamfer > 1e-6) {
        const botEdges = edgesOnYPlane(cad, own, body, 0);
        if (botEdges.length > 0) {
          body = oneSolid(cad, own, own(cad.chamfer(body, botEdges, plan.chamfer)), "bottom-chamfered turning knob grip");
        }
      }
      if (plan.gripTopChamfer > 1e-6) {
        const topEdges = edgesOnYPlane(cad, own, body, plan.gripHeight);
        if (topEdges.length > 0) {
          body = oneSolid(cad, own, own(cad.chamfer(body, topEdges, plan.gripTopChamfer)), "top-chamfered turning knob grip");
        }
      }
    }

    // 3. Fuse collar (revolved cylinder + optional top rim chamfer) if collarHeight > 0.
    if (plan.collarHeight > 1e-6) {
      // When the collar is strictly narrower than the grip, overlap slightly into the grip so fuse is robust;
      // when equal to the grip's narrowest diameter (e.g. collar == wing hub), start at y = gripHeight to avoid co-cylindrical overlap.
      const collarFlushWithGrip = plan.collarDiameter >= plan.gripNarrowestDiameter - 1e-3;
      const collarBottom = collarFlushWithGrip
        ? plan.gripHeight
        : Math.min(plan.gripHeight - 0.1, Math.max(plan.chamfer + 0.1, plan.gripHeight - Math.max(plan.gripTopChamfer, 0.5)));
      const collar = makeCollarSolid(
        cad,
        own,
        plan.axisX,
        plan.axisZ,
        plan.collarDiameter / 2,
        collarBottom,
        plan.totalHeight,
        plan.collarChamfer,
      );
      body = oneSolid(cad, own, own(cad.unifySameDomain(own(cad.fuse(body, collar)))), "turning knob with collar");
    }

    // 4. Cut centre cavity.
    if (plan.center === "hex") {
      const clearCyl = makeVerticalCylinder(cad, own, plan.axisX, plan.axisZ, plan.hexHoleDiameter / 2, -CUTTER_REACH, plan.totalHeight + CUTTER_REACH);
      const pocketY0 = plan.pocketSide === "grip" ? -CUTTER_REACH : plan.totalHeight - plan.pocketDepth;
      const pocketY1 = plan.pocketSide === "grip" ? plan.pocketDepth : plan.totalHeight + CUTTER_REACH;
      const hexPrism = makeHexPrism(cad, own, plan.axisX, plan.axisZ, plan.hexPocketAcrossFlats, pocketY0, pocketY1);
      const cut1 = oneSolid(cad, own, own(cad.cut(body, clearCyl)), "turning knob with clearance hole");
      body = oneSolid(cad, own, own(cad.unifySameDomain(own(cad.cut(cut1, hexPrism)))), "turning knob with hex pocket");
    } else if (plan.center === "insert") {
      const insertCyl = makeVerticalCylinder(
        cad,
        own,
        plan.axisX,
        plan.axisZ,
        plan.insertDiameter / 2,
        plan.totalHeight - plan.insertHoleDepth,
        plan.totalHeight + CUTTER_REACH,
      );
      body = oneSolid(cad, own, own(cad.unifySameDomain(own(cad.cut(body, insertCyl)))), "turning knob with insert hole");
    } else if (plan.center === "shaft" && plan.shaftBore) {
      const yBottom = plan.holeDepth > 1e-6 ? plan.totalHeight - plan.holeDepth : -CUTTER_REACH;
      const cutHeight = plan.totalHeight - yBottom;
      // shaftBoreCutter spans y = -1 .. cutHeight + 1. Shift by yBottom + 1 so it spans yBottom .. totalHeight + 2.
      const rawCutter = own(shaftBoreCutter(cad, plan.shaftBore.radius, plan.shaftBore.flat, cutHeight));
      const cutter = own(cad.translate(rawCutter, plan.axisX, yBottom + 1, plan.axisZ));
      body = oneSolid(cad, own, own(cad.unifySameDomain(own(cad.cut(body, cutter)))), "turning knob with shaft bore");
    } else if (plan.center === "round") {
      const yBottom = plan.holeDepth > 1e-6 ? plan.totalHeight - plan.holeDepth : -CUTTER_REACH;
      const roundCyl = makeVerticalCylinder(
        cad,
        own,
        plan.axisX,
        plan.axisZ,
        plan.centerHoleSize / 2,
        yBottom,
        plan.totalHeight + CUTTER_REACH,
      );
      body = oneSolid(cad, own, own(cad.unifySameDomain(own(cad.cut(body, roundCyl)))), "turning knob with round hole");
    }

    return body;
  });
}
