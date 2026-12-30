import * as THREE from "three";
import { jigLabelText, type DrillJigSettings, type JigPart, type JigPartName, type JigPlan, type JigText } from "@/lib/drillJig";
import { numberLocale, t } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import type { MessageKey } from "@/lib/messages.en";
import { textLetterSizePatch } from "@/lib/nameTag";
import { placementPatchForNewShape, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { spotWorkplane, type ThreadInsertFace } from "@/lib/threadInsertGeometry";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * The bodies of a drilling jig (drillJig.ts): ordinary boxes, cylinders and a text, the holes among them in hole mode, to
 * be grouped. The CAD kernel cuts them exactly, so every guide hole is a true cylinder and the letters are cut along the
 * font's own curves, on screen and in a STEP file; ungrouped, each part can be changed.
 */

export const DRILL_JIG_COLOR = "#f2a33a";
/** The name a jig goes by in the design, in English as every made shape; the object list shows it translated. */
export const DRILL_JIG_NAME = "Drilling jig";
/** Round strokes come out of a nozzle best, and leave the least thin wedges between them (the M of a screw size). */
const LABEL_FONT = "Rounded";
/** So many sides that the drawn hole lies within a hundredth of a millimetre of its circle; the exact body has the circle. */
const ROUND_SIDES = 128;

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind && entry.id === kind) ?? toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!found) throw new Error(`no ${kind} in the shape library`);
  return found;
}

const labelShape = (text: string, size: number, height: number) => {
  const words = makeShapeFromAsset(asset("text"), { x: 0, z: 0, elevation: 0 }, { text, font: LABEL_FONT, height });
  return { ...words, ...textLetterSizePatch(words, size) };
};

type LengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] };

/**
 * A drill's diameter as one picks the drill by it, with its unit: millimetres, or inches in an imperial project, never
 * feet or studs. In inches a fraction only where the drill is one (5/64 in); any other is told to a thousandth as drill
 * charts do, for the nearest 64th may be a drill that is too thin.
 */
export function formatDrill(diameter: number, workspace: LengthWorkspace) {
  const inches = workspace.units === "Imperial";
  const parts = (diameter / 25.4) * 64;
  const fraction = Math.abs(parts - Math.round(parts)) < 0.02;
  const [units, scale] = inches ? ["Imperial", "1:1 (inches)"] : ["Metric (Default)", "1:1 (millimeters)"];
  return formatLengthWithUnit(diameter, { units, scale, accuracy: inches ? 3 : 2, inchFormat: fraction ? workspace.inchFormat : "decimal" });
}

/**
 * The words for a jig: the screw's size and the drill, in the reader's unit and with their decimal separator, in Latin
 * digits, which every typeface has. Millimetres go without their unit, as drills are marked.
 */
export function drillJigLabel(settings: DrillJigSettings, workspace: LengthWorkspace) {
  const millimetres = workspace.units !== "Imperial";
  const drill = millimetres
    ? new Intl.NumberFormat(`${numberLocale()}-u-nu-latn`, { maximumFractionDigits: 2, useGrouping: false }).format(settings.drill)
    : formatDrill(settings.drill, workspace).replace(/ in$/, "\"");
  return jigLabelText(settings, drill);
}

/** The words engraved in a jig and how wide they run for their height. The text typefaces must be loaded. */
export function jigText(text: string): JigText {
  const measured = labelShape(text, 10, 1);
  return { text, wide: (measured.width ?? measured.size) / 10 };
}

type Frame = { origin: THREE.Vector3; a: THREE.Vector3; y: THREE.Vector3; b: THREE.Vector3 };
const vec = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z);
const plain = ({ x, y, z }: THREE.Vector3) => ({ x, y, z });
const workplaneOf = (origin: THREE.Vector3, x: THREE.Vector3, normal: THREE.Vector3, z: THREE.Vector3): PlacementWorkplane => ({ origin: plain(origin), normal: plain(normal), xAxis: plain(x), zAxis: plain(z) });

/** The jig's frame where it is used: lying on the face it was laid out for. */
export function jigFrameOnPart(face: ThreadInsertFace, plan: JigPlan): Frame {
  const at = spotWorkplane(face, plan.frame.at);
  const x = vec(at.xAxis);
  const z = vec(at.zAxis);
  const cos = Math.cos(plan.frame.turn);
  const sin = Math.sin(plan.frame.turn);
  return {
    origin: vec(at.origin),
    a: x.clone().multiplyScalar(cos).addScaledVector(z, sin),
    y: vec(at.normal),
    b: x.multiplyScalar(-sin).addScaledVector(z, cos),
  };
}

/**
 * The jig's frame as it is printed, without supports: on its flat top where stops, a pin or a rim stand on the other side
 * - the lettering then lies on the bed and reads right once it is turned over - and a sleeve upright on its stop.
 */
export function jigFrameToPrint(plan: JigPlan): Frame {
  const origin = new THREE.Vector3();
  if (plan.form === "sleeve") {
    const down = plan.sides[0] === "top" ? 1 : -1;
    return { origin, a: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 0, -down), b: new THREE.Vector3(0, down, 0) };
  }
  const up = plan.turnOver ? -1 : 1;
  return { origin, a: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, up, 0), b: new THREE.Vector3(0, 0, up) };
}

const PART_NAMES: Record<JigPartName, MessageKey> = {
  plate: "drillJig.part.plate",
  stop: "drillJig.part.stop",
  pin: "drillJig.part.pin",
  rim: "drillJig.part.rim",
  guide: "drillJig.part.guide",
  mark: "drillJig.part.mark",
  screw: "drillJig.part.screw",
  label: "drillJig.part.label",
  relief: "drillJig.part.relief",
  bore: "drillJig.part.bore",
};

/** A part of a plate as in a mirror: on the other side of the plate's middle line, the lettering still the right way round. */
function mirrored(part: JigPart): JigPart {
  if (part.kind === "lying") return part;
  if (part.kind !== "block") return { ...part, a: -part.a };
  const flipped = { ...part, a: [-part.a[1], -part.a[0]] as [number, number], ...(part.turn ? { turn: -part.turn } : {}) };
  if (!part.corners) return flipped;
  const [backLeft, backRight, frontRight, frontLeft] = part.corners;
  return { ...flipped, corners: [backRight, backLeft, frontLeft, frontRight] };
}

/**
 * The jig's parts as shapes in a frame, bodies first, then what is cut out of them. `mirror` makes the plate for the side
 * of the workpiece that the part goes against; on a round wall there is no such side.
 */
export function drillJigParts(plan: JigPlan, frame: Frame, label: JigText | null, mirror = false): WorkplaneShape[] {
  const shapes = (mirror && plan.form === "plate" ? plan.parts.map(mirrored) : plan.parts).flatMap((part) => partShapes(part, frame, plan.round, label));
  return [...shapes.filter((shape) => !shape.hole), ...shapes.filter((shape) => shape.hole)];
}

function partShapes(part: JigPart, frame: Frame, round: number, label: JigText | null): WorkplaneShape[] {
  const at = (a: number, b: number, y: number) => frame.origin.clone().addScaledVector(frame.a, a).addScaledVector(frame.b, b).addScaledVector(frame.y, y);
  const finish = (shape: WorkplaneShape, workplane: PlacementWorkplane, foot: THREE.Vector3) => {
    const placed = { ...shape, name: t(PART_NAMES[part.name]), color: DRILL_JIG_COLOR, ...placementPatchForNewShape(shape, workplane, plain(foot)) };
    return canonicalizeShape(part.hole ? withHoleMode(placed, true) : placed);
  };
  const cylinder = (radius: number, height: number, flares: { flareTop?: number; flareBottom?: number } = {}) => {
    const size = { width: 2 * radius, depth: 2 * radius, height };
    const chamfered = flares.flareTop || flares.flareBottom ? { ...(flares.flareTop ? { flareTop: flares.flareTop } : {}), ...(flares.flareBottom ? { flareBottom: flares.flareBottom } : {}), flareChamfer: true } : {};
    return { ...makeShapeFromAsset(asset("cylinder"), { x: 0, z: 0, elevation: 0 }, { ...size, sides: ROUND_SIDES }), ...size, size: 2 * radius, ...chamfered };
  };

  if (part.kind === "lying") {
    const workplane = workplaneOf(frame.origin, frame.a, frame.b, frame.y.clone().negate());
    return [finish(cylinder(part.radius, part.b[1] - part.b[0]), workplane, at(0, part.b[0], part.y))];
  }
  if (part.kind === "block") {
    const size = { width: part.a[1] - part.a[0], depth: part.b[1] - part.b[0], height: part.y[1] - part.y[0] };
    const rounded = part.corners?.some((radius) => radius > 0) ? part.corners : null;
    const shape = {
      ...makeShapeFromAsset(asset(rounded ? "roundedBox" : "box"), { x: 0, z: 0, elevation: 0 }, size),
      ...size,
      size: Math.max(size.width, size.depth),
      ...(rounded ? { cornerFillet: Math.max(...rounded), cornerFillets: rounded, topBottomFillet: 0 } : {}),
    };
    const turn = ((part.turn ?? 0) * Math.PI) / 180;
    const x = frame.a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(frame.b, Math.sin(turn));
    const z = frame.a.clone().multiplyScalar(-Math.sin(turn)).addScaledVector(frame.b, Math.cos(turn));
    return [finish(shape, workplaneOf(frame.origin, x, frame.y, z), at((part.a[0] + part.a[1]) / 2, (part.b[0] + part.b[1]) / 2, part.y[0]))];
  }

  // Standing on the workpiece, or that far round it: then the part's own up and right are turned about the axis.
  const around = part.around ?? 0;
  const out = frame.y.clone().multiplyScalar(Math.cos(around)).addScaledVector(frame.a, Math.sin(around));
  const right = frame.a.clone().multiplyScalar(Math.cos(around)).addScaledVector(frame.y, -Math.sin(around));
  const foot = (y: number) => (part.around === undefined ? at(part.a, part.b, y) : at(0, part.b, -round).addScaledVector(out, round + y));

  if (part.kind === "text") {
    if (!label) return [];
    const height = part.y[1] - part.y[0];
    const shape = { ...labelShape(label.text, part.size, height), height };
    // Turned a quarter, it reads from below upwards.
    const x = part.turned ? frame.b.clone().negate() : right;
    const z = part.turned ? right : frame.b;
    return [finish(shape, workplaneOf(frame.origin, x, out, z), foot(part.y[0]))];
  }
  const workplane = workplaneOf(frame.origin, right, out, frame.b);
  const height = part.y[1] - part.y[0];
  if (part.hole) return [finish(cylinder(part.radius, height, { flareTop: part.top, flareBottom: part.bottom }), workplane, foot(part.y[0]))];
  const tip = part.bottom ?? 0;
  const body = finish(cylinder(part.radius, height - tip), workplane, foot(part.y[0] + tip));
  if (!(tip > 0)) return [body];
  const size = { width: 2 * part.radius, depth: 2 * part.radius, height: tip };
  const cone = { ...makeShapeFromAsset(asset("cone"), { x: 0, z: 0, elevation: 0 }, { ...size, baseRadius: part.radius - tip, topRadius: part.radius, sides: ROUND_SIDES }), ...size };
  return [body, finish(cone, workplane, foot(part.y[0]))];
}
