import type { WorkplaneShape } from "@/types/layerling";
import { shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import {
  asDesignedRound,
  cadModifierEnclosureForShape,
  cadModifierEnergyChainForShape,
  cadModifierGridfinityForShape,
  cadModifierHelicalGearForShape,
  cadModifierHirthForShape,
  cadModifierProfileForShape,
  cadModifierSpringForShape,
  cadModifierThreadForShape,
} from "@/lib/cadProfileExtrusion";
import { shapeDrillPointAngle } from "@/lib/drillPoint";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { shapeFlare } from "@/lib/shapeFlare";
import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";

// Only primitives that OCCT can represent as exact analytic surfaces under a
// rigid placement are mapped to B-Rep. Everything else (swept/tessellated
// shapes) is reported as skipped rather than faceted into a low-fidelity STEP.
//
// Cones are exact: the multi-solid STEP writer that used to drop a cone's lateral
// CONICAL_SURFACE was fixed upstream in occt-wasm 3.6.1 (verified end-to-end —
// cone keeps its full surface and volume in a multi-solid assembly).
export const EXACT_KINDS: ReadonlySet<WorkplaneShape["kind"]> = new Set(["box", "cylinder", "sphere", "cone"]);
export const SIZE_EPS = 0.0005;

/**
 * Woher die genaue Geometrie eines Koerpers kommt.
 *
 * - `primitive`: aus Breite, Tiefe, Hoehe neu gebaut - exakt und billig.
 * - `imported`: die STEP-Quelle, mit der er hereingekommen ist.
 * - `profile`: ein Umriss, der hochgezogen oder gedreht wird (Stern, Herz,
 *   Ellipse, Rohr, Halbkugel, Bohrungen ...) - derselbe exakte Koerper, den das
 *   Kantenwerkzeug bekommt.
 * - `baked`: das B-Rep, das der CAD-Dienst bei einer Kantenbearbeitung
 *   abgelegt hat. Ohne diesen Fall fiel jeder verrundete Koerper heraus: Er
 *   ist danach kein Quader mehr, sondern ein Netz, und ein Netz kann STEP
 *   nicht tragen - obwohl die exakte Form die ganze Zeit danebenlag.
 */
export type StepSource = "primitive" | "imported" | "baked" | "profile" | "thread" | "spring" | "helicalGear" | "gridfinity" | "hirth" | "energyChain" | "enclosure" | "icosahedron" | "unsupported";

function hasExactProfile(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierProfileForShape(asDesignedRound(shape), { designedRound: true }) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactThread(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierThreadForShape(shape) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactSpring(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierSpringForShape(shape) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactHelicalGear(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierHelicalGearForShape(shape, { anySize: true }) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactHirth(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierHirthForShape(shape) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactEnergyChain(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierEnergyChainForShape(shape) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactEnclosure(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierEnclosureForShape(shape, { forStep: true }) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

function hasExactGridfinity(shape: WorkplaneShape, onError?: (error: unknown) => void) {
  try {
    return cadModifierGridfinityForShape(shape) !== null;
  } catch (error) {
    onError?.(error);
    return false;
  }
}

/**
 * A torus as the exact body the edge tool gets: the kernel's torus, a spindle torus where the tube is wider than the
 * ring (#2187), also after an offset, which only changes its tube. Null for one the height squashes, which is a mesh.
 */
export function exactBoxFramePart(shape: WorkplaneShape) {
  if ((shape.kind !== "box" && shape.kind !== "roundedBox") || shape.cadBrep || !shapeBoxFrame(shape)) return null;
  try {
    return cadModifierPrimitiveForAnalyticShape(shape);
  } catch {
    return null;
  }
}

export function exactTorusPart(shape: WorkplaneShape) {
  if (shape.kind !== "torus" || shape.cadBrep) return null;
  try {
    // Round shapes go out round, as they always have, whatever their side count.
    const part = cadModifierPrimitiveForAnalyticShape(asDesignedRound(shape));
    return part?.kind === "torus" ? part : null;
  } catch {
    return null;
  }
}

export function stepSourceForShape(shape: WorkplaneShape): StepSource {
  return classifyStepSource(shape);
}

export function classifyStepSource(shape: WorkplaneShape, onError?: (error: unknown) => void): StepSource {
  // A taper or lean is no part of the primitives: the box would go out as a
  // plain box. A tapered, leaning or twisted prism goes out as its loft. A
  // stored or imported B-Rep never holds one: an edge treatment bakes the
  // deformation in and clears it, so one set after that only bends the mesh,
  // and the B-Rep would go out as it was before (#1237).
  if (shapeHasShapeDeform(shape)) {
    if (shape.cadBrep || shape.importedMesh) return "unsupported";
    // Sewn from the triangles it is drawn with. A twisted one is drawn in bands, thousands of triangles the kernel sews
    // for minutes.
    if (shape.kind === "icosahedron" && !shape.extrudeTwist && !shapeHasAlongDeform(shape)) return "icosahedron";
    return hasExactProfile(shape, onError) ? "profile" : "unsupported";
  }
  if (shape.kind === "mesh" && shape.importedMesh?.brepStep) return "imported";
  const oval = (shape.kind === "cylinder" || shape.kind === "cone") && Math.abs(shapeWidth(shape) - shapeDepth(shape)) >= SIZE_EPS;
  // A drilled hole (Discussion #621) is no plain cylinder: it goes out turned from its section, the drill point with it.
  const drilled = shapeDrillPointAngle(shape) !== undefined;
  // A box hole with corner relief (Discussion #2296) goes out as its outline pushed up.
  const relieved = shapeCornerReliefDiameter(shape) > 0;
  // A box with a rounded radius (only older files carry one) is drawn round, not as the kernel's sharp box.
  const roundedLegacyBox = shape.kind === "box" && (shape.radius ?? 0) > 0;
  // A slice of a cylinder goes out as its outline pushed up.
  const sliced = shapeCylinderSlice(shape) !== undefined;
  // A flared shape (shapeFlare.ts) goes out as its outline pushed up with the flare run out from its walls.
  const flared = shapeFlare(shape) !== null;
  if (EXACT_KINDS.has(shape.kind) && !oval && !drilled && !relieved && !roundedLegacyBox && !sliced && !flared) return "primitive";
  if (exactTorusPart(shape) || exactBoxFramePart(shape)) return "primitive";
  if (shape.cadBrep) return "baked";
  if (hasExactProfile(shape, onError)) return "profile";
  if (hasExactThread(shape, onError)) return "thread";
  if (hasExactSpring(shape, onError)) return "spring";
  if (hasExactHelicalGear(shape, onError)) return "helicalGear";
  if (hasExactGridfinity(shape, onError)) return "gridfinity";
  if (hasExactHirth(shape, onError)) return "hirth";
  if (hasExactEnergyChain(shape, onError)) return "energyChain";
  if (hasExactEnclosure(shape, onError)) return "enclosure";
  if (shape.kind === "icosahedron") return "icosahedron";
  // An oval cylinder or cone without a profile: the builder says why it is skipped.
  if (EXACT_KINDS.has(shape.kind) && !roundedLegacyBox && !sliced) return "primitive";
  return "unsupported";
}
