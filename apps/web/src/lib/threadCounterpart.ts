import { createLocalId } from "@/lib/localIds";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  DEFAULT_THREAD_CLEARANCE,
  normalizeThreadAxialClearance,
  threadFootprintPatch,
  threadNaturalFootprint,
  threadSettings,
  threadSizeSpec,
  threadStandardSize,
  threadWallBounds,
  type ThreadSettings,
} from "@/lib/threadGeometry";
import { POSITION_TYPED_LIMIT } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { MeasurementAccuracy, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * The part that screws together with a thread, and what a caliper finds on one (Discussion #3213): two tapped holes never
 * screw together, and the diameter in the panel is the one in the grooves of a hole, not what is measured across its tips.
 */

const isInternal = (settings: Pick<ThreadSettings, "role">) => settings.role === "nut" || settings.role === "bore";

/** From this lead in diameters on, the flanks of a thread of several starts need room along the axis too. */
const STEEP_LEAD = 1.5;
const STEEP_AXIAL_CLEARANCE = 0.5;

/** The longest and the shortest a counterpart gets, in mm: the typed range of the length field (safe for properties, MCP, and .lyl). */
const MAX_LENGTH = POSITION_TYPED_LIMIT;
const MIN_LENGTH = 1;

const clampLength = (length: number) => Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, length));

/**
 * What screws together with this thread, as a new shape with its middle at the origin: a nut for a rod or screw, a rod for
 * a nut or tapped hole. Diameter, pitch, profile, direction, starts and taper are the same. `play` is the room a pair gets
 * across its diameter; what the given part already has of it counts.
 */
export function threadCounterpartShape(source: WorkplaneShape, play: number = DEFAULT_THREAD_CLEARANCE): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "thread");
  if (!asset) throw new Error(t("fitTest.failed"));
  // A thread stretched at its handles in an old design is read as it is built.
  const fields = { ...source, ...threadFootprintPatch(source) };
  const from = threadSettings(fields);
  const internal = isInternal(from);
  const mirrored = [source.mirrorX, source.mirrorY, source.mirrorZ].filter(Boolean).length % 2 === 1;
  const standard = threadStandardSize(from);
  // Its measures come last: until then the box of the shape library would scale the thread.
  const made: WorkplaneShape = {
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    id: createLocalId("thread-counterpart"),
    name: internal ? t("thread.rod") : t("thread.nut"),
    color: source.color,
    hole: false,
    threadRole: internal ? "rod" : "nut",
    // A hex nut for a screw of the metric and inch lists; a size of one's own, a pipe or a bottle gets a round one.
    threadHead: internal ? "cylinder" : standard && (standard.system === "metric" || standard.system === "inch") ? "hex" : "round",
    threadHand: mirrored ? (from.hand === "left" ? "right" : "left") : from.hand,
    threadProfile: from.profile,
    threadTaper: from.taper ? true : undefined,
    threadDiameter: from.diameter,
    threadPitch: from.pitch,
    threadStarts: from.starts > 1 ? from.starts : undefined,
    threadDepth: from.profile === "custom" ? from.depth : undefined,
    threadFlankAngle: from.profile === "custom" ? from.flankAngle : undefined,
    threadQuality: from.quality,
    threadQualityAuto: source.threadQualityAuto,
    threadClearance: internal ? play : Math.max(0, play - from.boltClearance),
    // A hole without any play would bind: then the rod gives way.
    threadBoltClearance: internal && from.clearance <= 0 ? Math.min(play, 1) : 0,
    threadAxialClearance: !internal && from.pitch * from.starts > from.diameter * STEEP_LEAD ? normalizeThreadAxialClearance(STEEP_AXIAL_CLEARANCE, from.pitch) : 0,
    // Everything else follows the size: chamfers, a nut's grip, and no drive or collar of the other part.
    threadHeadHeight: undefined,
    threadChamfer: undefined,
    threadChamferBottom: undefined,
    threadHeadChamfer: undefined,
    threadHeadDiameter: undefined,
    threadNutSize: undefined,
    threadDrive: undefined,
    threadDriveSize: undefined,
    threadDriveDepth: undefined,
    threadCollarHeight: undefined,
    threadCollarDiameter: undefined,
  };
  const size = threadNaturalFootprint(threadSettings(made));
  const threadLength = source.height - from.headHeight - from.collarHeight;
  const length = from.role === "bore"
    ? source.height
    : from.role === "nut"
      ? source.height * 3
      : Math.min(threadSizeSpec(from.diameter, from.pitch).nutHeight, threadLength);
  return canonicalizeShape({
    ...made,
    x: 0,
    z: 0,
    elevation: 0,
    width: size.width,
    depth: size.depth,
    size: Math.max(size.width, size.depth),
    height: clampLength(length),
  });
}

type MeasureWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy" | "inchFormat">;

/** The diameters of a thread as it is built, its play and the chamfer at a hole's opening included, in mm. */
export function threadMeasuredDiameters(shape: WorkplaneShape): { outer: number; core: number; mouth?: number } {
  const settings = threadSettings(shape);
  const bounds = threadWallBounds(shape);
  // As threadBuildPlan cuts it: on a low part no deeper than this share of its height. A tapered hole is wide at its top.
  const chamfer = Math.min(settings.taper ? settings.chamfer : Math.max(settings.chamfer, settings.chamferLow), bounds.height * 0.45);
  return {
    outer: bounds.major * 2,
    core: bounds.minor * 2,
    ...(isInternal(settings) && chamfer > 0.05 ? { mouth: (bounds.major + chamfer) * 2 } : {}),
  };
}

/** The line under a thread's diameter that says what a caliper finds. */
export function threadMeasuredText(shape: WorkplaneShape, workspace: MeasureWorkspace): string {
  const settings = threadSettings(shape);
  const { outer, core, mouth } = threadMeasuredDiameters(shape);
  const fine = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const length = (value: number) => formatLengthWithUnit(value, fine);
  return [
    t(isInternal(settings) ? "thread.measuredInner" : "thread.measuredOuter", { outer: length(outer), core: length(core) }),
    ...(mouth ? [t("thread.measuredMouth", { mouth: length(mouth) })] : []),
    ...(settings.taper ? [t("thread.measuredWideEnd")] : []),
  ].join(" ");
}
