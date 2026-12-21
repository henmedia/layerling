import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import type { CadModifierHelicalGearPart } from "@/lib/cadModifierTypes";

/*
 * The exact body of a helical gear, as its display mesh draws it
 * (`createGearGeometry`): the tooth ring turned evenly from foot to top.
 *
 * Every corner of the ring climbs on a helix of its own radius, all with the
 * same pitch. A side of the ring stays a straight line at every height - the
 * same turn moves both its ends - so each side face is the ruled surface
 * between the helices of its two corners, which a ruled loft between the two
 * helix edges builds. Those faces and the two flat ends are sewn into one
 * solid, without a boolean; the mesh's stretch to width x depth follows, and
 * last the straight round bore is cut through it.
 *
 * A herringbone gear (#1007) is the lower half, a helical gear half as high
 * that turns half as far, and its mirror image above the middle: the faces of
 * both halves are sewn as one, again without a boolean. Joined with a
 * boolean, the halves take many times as long.
 *
 * Built with the axis on z (the kernel's helix frame) and stood up on y.
 */

/** z up to y up: (x, y, z) -> (x, z, -y). A point at angle phi from +x towards +y lands at angle -phi from +x towards +z. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
const AXIS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } };

/** The helical gear part's exact solid in the shape's own frame, y up. Throws when the kernel cannot build it. */
export function helicalGearPartSolid(cad: OcctKernel, part: CadModifierHelicalGearPart): ShapeHandle {
  return withSolidHandles(cad, (own) => buildHelicalGearPartSolid(cad, own, part));
}

function buildHelicalGearPartSolid(cad: OcctKernel, own: OwnShape, part: CadModifierHelicalGearPart): ShapeHandle {
  if (part.rack) return slantedRackSolid(cad, own, part, part.rack);
  const { corners, twist, height, stretch, boreRadius, herringbone } = part;
  if (!(corners.length >= 3 && height > 0 && stretch.x > 0 && stretch.z > 0 && boreRadius >= 0 && Number.isFinite(twist))) throw new Error("The gear's measures are out of range");
  if (part.ringRadius !== undefined) return slantedRingSolid(cad, own, part, part.ringRadius);
  // As drawn, a corner at angle a from +x towards +z turns on towards +z as
  // it rises; the turn up to y maps that to angle -a, turning clockwise
  // about +z seen from above - a left-hand helix for a positive twist.
  const turns = Math.abs(twist) > 1e-9;
  // A herringbone gear that does not turn is a straight one, one face a side.
  const halved = herringbone === true && turns;
  const rise = halved ? height / 2 : height;
  const climb = halved ? twist / 2 : twist;
  const at = (radius: number, angle: number, z: number) => ({ x: radius * Math.cos(-angle), y: radius * Math.sin(-angle), z });
  const rails = corners.map(({ angle, radius }) => {
    if (!turns) return own(cad.makeWire([own(cad.makeLineEdge(at(radius, angle, 0), at(radius, angle, height)))]));
    const helix = own(cad.makeHelixWireHanded({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, (2 * Math.PI * rise) / Math.abs(climb), rise, radius, climb > 0));
    // The helix starts on +x; turned to the corner's own angle.
    return own(cad.rotate(helix, AXIS, -angle));
  });
  const faces: ShapeHandle[] = [];
  rails.forEach((rail, index) => {
    const ruled = own(cad.loft([rail, rails[(index + 1) % rails.length]], false, true));
    faces.push(...cad.getSubShapes(ruled, "face").map(own));
  });
  const end = (z: number, turn: number) => {
    const points = corners.map(({ angle, radius }) => at(radius, angle + turn, z));
    return own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))))));
  };
  faces.push(end(0, 0));
  if (halved) faces.push(...faces.map((face) => own(cad.mirror(face, { x: 0, y: 0, z: height / 2 }, { x: 0, y: 0, z: 1 }))));
  else faces.push(end(height, twist));
  const size = Math.max(...corners.map((corner) => corner.radius));
  const shells = cad.getSubShapes(own(cad.sew(faces, size * 1e-6)), "shell").map(own);
  if (shells.length !== 1) throw new Error(`The gear's sides sewed into ${shells.length} shells`);
  let solid = own(cad.makeSolid(shells[0]));
  let volume = cad.getVolume(solid);
  if (!(volume > 0)) {
    solid = own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
    volume = cad.getVolume(solid);
  }
  if (!cad.isValid(solid) || !(volume > 0)) throw new Error("The gear's sides did not close into a valid solid");
  solid = own(cad.transform(solid, Z_TO_Y_UP));
  const stretched = Math.abs(stretch.x - 1) > 1e-12 || Math.abs(stretch.z - 1) > 1e-12;
  if (stretched) {
    solid = own(cad.generalTransform(solid, [stretch.x, 0, 0, 0, 0, 1, 0, 0, 0, 0, stretch.z, 0]));
  }
  if (part.throat) {
    // A throated worm wheel (Discussion #2603): cut a torus centred on the y axis at mid-height.
    const { majorRadius, minorRadius } = part.throat;
    if (!(majorRadius > minorRadius && minorRadius > 0)) throw new Error("The worm wheel's throat measures are out of range");
    const rawTorus = own(cad.makeTorus(majorRadius, minorRadius));
    const torus = own(cad.translate(own(cad.transform(rawTorus, Z_TO_Y_UP)), 0, height / 2, 0));
    const cut = own(cad.cut(solid, torus));
    const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
    if (solids.length !== 1) throw new Error(`The throated worm wheel came out as ${solids.length} solids`);
    solid = solids[0];
  }
  if (boreRadius > 0) {
    // Round, or with the flats of a motor shaft (Discussion #2436), stood up on y like the rest.
    const bore = own(shaftBoreCutter(cad, boreRadius, part.boreFlat, height));
    const cut = own(cad.cut(solid, bore));
    const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
    if (solids.length !== 1) throw new Error(`The gear with its bore came out as ${solids.length} solids`);
    solid = solids[0];
  }
  if ((stretched || part.throat || boreRadius > 0) && (!cad.isValid(solid) || !(cad.getVolume(solid) > 0))) throw new Error("The gear body is not a valid solid");
  return solid;
}

/** The ruled faces between the helices of neighbouring corners, as for the helical gear: the teeth's flanks, rising `rise` while they turn `climb`. */
function helicalSideFaces(cad: OcctKernel, own: OwnShape, corners: CadModifierHelicalGearPart["corners"], rise: number, climb: number) {
  const turns = Math.abs(climb) > 1e-9;
  const rails = corners.map(({ angle, radius }) => {
    if (!turns) return own(cad.makeWire([own(cad.makeLineEdge(zUp(radius, angle, 0), zUp(radius, angle, rise)))]));
    const helix = own(cad.makeHelixWireHanded({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, (2 * Math.PI * rise) / Math.abs(climb), rise, radius, climb > 0));
    return own(cad.rotate(helix, AXIS, -angle));
  });
  const faces: ShapeHandle[] = [];
  rails.forEach((rail, index) => {
    faces.push(...cad.getSubShapes(own(cad.loft([rail, rails[(index + 1) % rails.length]], false, true)), "face").map(own));
  });
  return faces;
}

/** A corner at angle a from +x towards +z, as drawn, in the kernel's frame with z up (see helicalGearPartSolid). */
function zUp(radius: number, angle: number, z: number) {
  return { x: radius * Math.cos(-angle), y: radius * Math.sin(-angle), z };
}

/** The ring of corners turned by `turn`, as a closed wire at height z. */
function cornerWire(cad: OcctKernel, own: OwnShape, corners: CadModifierHelicalGearPart["corners"], turn: number, z: number) {
  const points = corners.map(({ angle, radius }) => zUp(radius, angle + turn, z));
  return own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
}

/** One sewn shell as a solid with its volume outside in, or a throw saying what went wrong. */
function ringSolidFromFaces(cad: OcctKernel, own: OwnShape, faces: ShapeHandle[], size: number) {
  const shells = cad.getSubShapes(own(cad.sew(faces, size * 1e-6)), "shell").map(own);
  if (shells.length !== 1) throw new Error(`The ring gear's sides sewed into ${shells.length} shells`);
  let solid = own(cad.makeSolid(shells[0]));
  let volume = cad.getVolume(solid);
  if (!(volume > 0)) {
    solid = own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
    volume = cad.getVolume(solid);
  }
  if (!cad.isValid(solid) || !(volume > 0)) throw new Error("The ring gear's sides did not close into a valid solid");
  return solid;
}

/**
 * A ring gear with slanted teeth (Discussion #1627), as its display mesh draws it: the teeth's flanks as the
 * helical gear's, inside the round rim, and two flat ends with the teeth as their hole - all sewn into one solid
 * without a boolean, as the helical gear is. Herringbone teeth: the lower half and its mirror image above.
 */
function slantedRingSolid(cad: OcctKernel, own: OwnShape, part: CadModifierHelicalGearPart, ringRadius: number) {
  const { corners, twist, height, stretch, herringbone } = part;
  if (!(ringRadius > Math.max(...corners.map((corner) => corner.radius)))) throw new Error("The ring gear's rim does not reach round its teeth");
  const halved = herringbone === true && Math.abs(twist) > 1e-9;
  const rise = halved ? height / 2 : height;
  const climb = halved ? twist / 2 : twist;
  const end = (z: number, turn: number) => {
    const disc = own(cad.makeFace(own(cad.makeWire([own(cad.makeCircleEdge({ x: 0, y: 0, z }, { x: 0, y: 0, z: 1 }, ringRadius))]))));
    return own(cad.addHolesInFace(disc, [cornerWire(cad, own, corners, turn, z)]));
  };
  const rim = cad.getSubShapes(own(cad.makeCylinder(ringRadius, rise)), "face").map(own).filter((face) => cad.surfaceType(face) === "cylinder");
  const faces = [...helicalSideFaces(cad, own, corners, rise, climb), ...rim, end(0, 0)];
  if (halved) faces.push(...faces.map((face) => own(cad.mirror(face, { x: 0, y: 0, z: height / 2 }, { x: 0, y: 0, z: 1 }))));
  else faces.push(end(height, twist));
  let solid = own(cad.transform(ringSolidFromFaces(cad, own, faces, ringRadius), Z_TO_Y_UP));
  const stretched = Math.abs(stretch.x - 1) > 1e-12 || Math.abs(stretch.z - 1) > 1e-12;
  if (stretched) {
    solid = own(cad.generalTransform(solid, [stretch.x, 0, 0, 0, 0, 1, 0, 0, 0, 0, stretch.z, 0]));
    if (!cad.isValid(solid) || !(cad.getVolume(solid) > 0)) throw new Error("The ring gear body is not a valid solid");
  }
  return solid;
}

/**
 * A rack with slanted teeth (#1627), as its display mesh draws it: the outline of a longer straight rack, flat on
 * the ground (x along it, teeth towards +z), drawn out upwards while it moves `travel` along x - herringbone teeth
 * half of it up to the middle and back again above - and cut off square where this rack ends. Built y up.
 */
function slantedRackSolid(cad: OcctKernel, own: OwnShape, part: CadModifierHelicalGearPart, rack: NonNullable<CadModifierHelicalGearPart["rack"]>) {
  const { height, herringbone } = part;
  const { length, backZ, tipZ, travel } = rack;
  if (!(rack.outline.length >= 4 && height > 0 && length > 0 && tipZ > backZ && Number.isFinite(travel))) throw new Error("The rack's measures are out of range");
  const points = rack.outline.filter((point, index, all) => {
    const next = all[(index + 1) % all.length];
    return Math.hypot(point.x - next.x, point.z - next.z) > 1e-9;
  }).map((point) => ({ x: point.x, y: 0, z: point.z }))
    // Counter-clockwise in x/z the face would look down (x cross z is -y): turned round it looks up, the way it is drawn out.
    .reverse();
  const foot = own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))))));
  let drawn: ShapeHandle;
  if (herringbone === true) {
    const lower = own(cad.extrude(foot, travel / 2, height / 2, 0));
    const upper = own(cad.extrude(own(cad.translate(foot, travel / 2, height / 2, 0)), -travel / 2, height / 2, 0));
    drawn = own(cad.fuse(lower, upper));
  } else {
    drawn = own(cad.extrude(foot, travel, height, 0));
  }
  const bar = own(cad.makeBoxFromCorners({ x: -length / 2, y: 0, z: backZ - 1 }, { x: length / 2, y: height, z: tipZ + 1 }));
  const cut = own(cad.common(drawn, bar));
  const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The rack came out as ${solids.length} solids`);
  if (!cad.isValid(solids[0]) || !(cad.getVolume(solids[0]) > 0)) throw new Error("The rack body is not a valid solid");
  return solids[0];
}
