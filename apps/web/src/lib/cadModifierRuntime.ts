import { GUTTER_EDGE_MESSAGE, MOULDING_CURVE_MESSAGE, MOULDING_FAILED_MESSAGE, MOULDING_TOO_LARGE_MESSAGE } from "@/lib/cadMoulding";
import { MOULDING_NO_OUTLINE_MESSAGE } from "@/lib/mouldingProfile";
import { MOULDING_NO_SKETCH_MESSAGE, type MouldingSettings } from "@/lib/mouldingSettings";
import { CONCAVE_FILLET_STRAIGHT_MESSAGE } from "@/lib/cadConcaveFillet";
import { UNEVEN_FILLET_FAILED_MESSAGE, UNEVEN_FILLET_FLAT_FACE_MESSAGE } from "@/lib/cadUnevenFilletMessages";
import { OUTWARD_EDGE_FAILED_MESSAGE, OUTWARD_EDGE_FLAT_FACE_MESSAGE } from "@/lib/cadOutwardEdge";
import { DIVIDERS_FAILED_MESSAGE, DIVIDERS_NEEDS_TOP_MESSAGE, DIVIDERS_WITH_GRID_MESSAGE, GRID_FAILED_MESSAGE, GRID_NEEDS_TOP_MESSAGE, GRID_NO_CELL_MESSAGE, GRID_TOO_LOW_MESSAGE, POCKETS_FAILED_MESSAGE, SCOOPS_FAILED_MESSAGE } from "@/lib/shellGridLimits";
import { CANNOT_CLEARANCE_MESSAGE, CANNOT_HOLLOW_OUTWARD_MESSAGE, HALVES_HOLLOW_MESSAGE, HOLLOW_TIME_UP_MESSAGE } from "@/lib/shellLimits";
import { FLOOR_FAILED_MESSAGE, FLOOR_NEEDS_BOTTOM_MESSAGE, FLOOR_TOO_THICK_MESSAGE } from "@/lib/shellFloor";
import { HOLLOW_GRID_PLAIN_ONLY, hollowGridSettings } from "@/lib/hollowGridLimits";
import { RAILS_FAILED_MESSAGE, RAILS_NEED_SIDE_MESSAGE, RAILS_NO_ROOM_MESSAGE } from "@/lib/shellRailLimits";
import { SHELF_FAILED_MESSAGE, SHELF_HEIGHT_MESSAGE, SHELF_NEEDS_TOP_MESSAGE, SHELF_NOT_STRAIGHT_MESSAGE } from "@/lib/shellShelfMessages";
import { STACK_FAILED_MESSAGE, STACK_NEEDS_TOP_MESSAGE, STACK_NOT_STRAIGHT_MESSAGE, STACK_TOO_LOW_MESSAGE, STACK_WALL_THIN_MESSAGE } from "@/lib/shellStackMessages";
import { TREATMENT_LOST_FACES_MESSAGE } from "@/lib/cadLostFaces";
import { t } from "@/lib/i18n";
import { formatCurrentLengthWithUnit } from "@/lib/measurementUnits";
import { isKernelMemoryFault, isWasmMemoryFaultMessage } from "@/lib/kernelFault";
import { isProgramLoadError } from "@/lib/programLoadError";
import { localizedError } from "@/lib/userErrors";
import type { CadModifierDeflection, CadModifierEdge, CadModifierQuality } from "@/lib/cadModifierTypes";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { tightBendFromMessage } from "@/lib/cadTightBends";

/** The worker's error when no way of cutting a hole of a group came out right (Discussion #1523). */
export const HOLE_CUT_FAILED_MESSAGE = "A hole of the group could not be cut cleanly";
/** A group whose parts the kernel could not join without losing one of them (lib/cadFuzzyCut.ts, checkedFuse). */
export const PART_LOST_MESSAGE = "The parts of the group could not be joined cleanly";

const occtRuntimeVersion = process.env.NEXT_PUBLIC_OCCT_RUNTIME_VERSION;
/** Where scripts/copy-occt-wasm.mjs stages the kernel: one folder per kernel version. */
export const CAD_MODIFIER_RUNTIME_BASE = occtRuntimeVersion ? `/occt/${occtRuntimeVersion}` : "/occt";

/**
 * Tessellation deflection used the one time a sketch is first extruded into a
 * solid (sketchCad.worker.ts). Edge treatments applied afterwards start their
 * own deflection floor from this value, so a later, coarser-radius fillet
 * cannot re-tessellate a region the sketch itself already needed this fine.
 */
export const SKETCH_CAD_DEFLECTION: CadModifierDeflection = { linear: 0.05, angular: 0.16 };

/**
 * Per quality: the linear deflection follows the treatment size (amount /
 * perAmount) between a floor and a cap, and `angular` is the angle limit
 * that goes with the cap.
 */
const TESSELLATION_QUALITY: Record<CadModifierQuality, { linearMin: number; linearMax: number; perAmount: number; angular: number }> = {
  draft: { linearMin: 0.03, linearMax: 0.12, perAmount: 10, angular: 0.35 },
  standard: { linearMin: 0.01, linearMax: 0.05, perAmount: 20, angular: 0.16 },
  fine: { linearMin: 0.005, linearMax: 0.025, perAmount: 40, angular: 0.1 },
};

/** The loosest angle limit a treatment may get - OCCT's own default. */
const MAX_ANGULAR_DEFLECTION = 0.5;

function tessellationQuality(quality: CadModifierQuality) {
  return Object.prototype.hasOwnProperty.call(TESSELLATION_QUALITY, quality) ? TESSELLATION_QUALITY[quality] : TESSELLATION_QUALITY.standard;
}

/**
 * How finely a single edge treatment tessellates the whole body, before any floor from earlier treatments.
 * Linear deflection represents maximum allowable chordal deviation (sagitta).
 * It is capped strictly so large radii never degenerate into coarse, flat facets (fixing the
 * mesh coarseness reported when large radii run alongside small radii), while small radii
 * scale down cleanly to resolve fine geometry.
 *
 * The angle limit loosens as the linear deflection tightens: angular x linear
 * stays at the value it has at the cap, up to MAX_ANGULAR_DEFLECTION. At the
 * cap - every treatment of 1 mm and more in standard quality - nothing
 * changes. A small treatment already gets a tight chord (0.01 mm for a
 * 0.2 mm fillet), and a fixed 0.16 rad on top of it cut every narrow fillet
 * strip into ten rows: "Grüße" with a 0.1 mm fillet on all edges came to
 * 242,544 triangles in the editor, 30,196 with the looser angle. On a torus
 * the looser angle can let the mesh stray from the chord limit, so the edge
 * tool checks those faces (meshTreatedBody) and falls back to
 * cadModifierCappedDeflection.
 */
export function cadModifierBaseDeflection(quality: CadModifierQuality, amount: number): CadModifierDeflection {
  const safeAmount = Math.max(0.01, Number.isFinite(amount) ? amount : 1);
  const settings = tessellationQuality(quality);
  const linear = Math.min(settings.linearMax, Math.max(settings.linearMin, safeAmount / settings.perAmount));
  const angular = linear >= settings.linearMax ? settings.angular : Math.min(MAX_ANGULAR_DEFLECTION, (settings.angular * settings.linearMax) / linear);
  return { linear, angular };
}

/**
 * The same deflection with the angle limit the quality has at its cap - what
 * every treatment got before the angle loosened. The edge tool falls back to
 * it for a body whose mesh would otherwise stray from a torus face (see
 * meshTreatedBody), so that body gets exactly its old mesh.
 */
export function cadModifierCappedDeflection(quality: CadModifierQuality, deflection: CadModifierDeflection): CadModifierDeflection {
  return { linear: deflection.linear, angular: Math.min(deflection.angular, tessellationQuality(quality).angular) };
}

/**
 * A body remembers the finest tessellation any earlier edge treatment on it
 * needed. Without this floor, a later fillet with a bigger radius picks a
 * coarser deflection for the WHOLE shape and re-samples an already finely
 * curved region (e.g. the sketch's own rounded corners) more coarsely than it
 * already was - the rippling mesh reported after several sequential fillets.
 */
export function cadModifierTessellationDeflection(
  quality: CadModifierQuality,
  amount: number,
  minDeflection?: CadModifierDeflection,
): CadModifierDeflection {
  const base = cadModifierBaseDeflection(quality, amount);
  if (!minDeflection) return base;
  return {
    linear: Math.min(base.linear, minDeflection.linear),
    angular: Math.min(base.angular, minDeflection.angular),
  };
}
export const CAD_MODIFIER_REQUEST_TIMEOUT_MS = 30_000;
export const CAD_MODIFIER_MAX_PREPARE_TIMEOUT_MS = 180_000;
export const CAD_MODIFIER_MAX_SHARP_ANGLE = 90;

export type CadModifierRequestPhase = "prepare" | "preview";

export function cadTransformRequiresGeneralTransform(transform: number[]) {
  if (transform.length !== 12 || !transform.every(Number.isFinite)) {
    return false;
  }

  const x = [transform[0], transform[4], transform[8]];
  const y = [transform[1], transform[5], transform[9]];
  const z = [transform[2], transform[6], transform[10]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const xLengthSquared = dot(x, x);
  const yLengthSquared = dot(y, y);
  const zLengthSquared = dot(z, z);
  const scaleSquared = Math.max(xLengthSquared, yLengthSquared, zLengthSquared);
  if (scaleSquared <= 1e-18) {
    return true;
  }

  const tolerance = scaleSquared * 1e-9;
  return (
    Math.abs(dot(x, y)) > tolerance ||
    Math.abs(dot(x, z)) > tolerance ||
    Math.abs(dot(y, z)) > tolerance ||
    Math.abs(xLengthSquared - yLengthSquared) > tolerance ||
    Math.abs(xLengthSquared - zLengthSquared) > tolerance ||
    Math.abs(yLengthSquared - zLengthSquared) > tolerance
  );
}

function isIdentityCadTransform(transform: number[]) {
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  return transform.every((value, index) => Math.abs(value - identity[index]) < 1e-9);
}

/**
 * Places a body by its 3x4 transform. A move, a turn or an even scale stays a rigid transform and
 * keeps planes and cylinders what they are; only a stretch needs the general transform, which turns
 * every face into a B-spline - slower, less exact, and offsets and fillets fail on it. The CAD
 * worker and the STEP export place bodies the same way through this.
 */
export function applyCadTransform(cad: OcctKernel, shape: ShapeHandle, transform: number[] | undefined) {
  if (transform?.length !== 12 || !transform.every(Number.isFinite) || isIdentityCadTransform(transform)) return shape;
  if (cadTransformRequiresGeneralTransform(transform)) {
    return cad.generalTransform(shape, transform);
  }
  try {
    return cad.transform(shape, transform);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return cad.generalTransform(shape, transform);
  }
}

/**
 * Nach genug Kantenarbeit in einer Sitzung weigert sich der Kernel, ein
 * gespeichertes B-Rep noch einmal zu lesen - dieselbe Zeichenkette, die er eben
 * noch verstanden hat. Der Arbeiter baut ihn dann ab; der naechste Anlauf
 * bekommt einen frischen und kommt durch. Diese Meldung ist das Signal dafuer.
 */
export const CAD_MODIFIER_KERNEL_RESTART_MESSAGE =
  "The CAD kernel ran out of room and was restarted. Wait a moment, then start the edge tool again; no page refresh is needed.";

/** The kernel rounds one edge at a time with a radius that changes along it (#687). */
export const VARIABLE_FILLET_ONE_EDGE_MESSAGE = "A variable radius works on one edge at a time";

/**
 * Eine Ausnahme aus dem WebAssembly heraus heisst: nicht dieser eine Aufruf ist
 * schiefgegangen, sondern der Kernel selbst kann nicht mehr. Ein gescheitertes
 * Verrunden - "dieser Radius passt hier nicht" - kommt dagegen als gewoehnliche
 * Meldung und darf den Kernel nicht kosten.
 */
export function isCadModifierKernelExhausted(message: string, errorName = "") {
  return message.includes("WebAssembly.Exception") || isCadModifierWasmMemoryFault(message, errorName);
}

export function isCadModifierWasmMemoryFault(message: string, errorName = "") {
  return isWasmMemoryFaultMessage(message, errorName);
}

/**
 * Jede Kante bringt ihren Winkel mit; die Schwelle filtert erst im Browser.
 * Bleibt bei der Voreinstellung nichts uebrig, steht der Anwender vor einem
 * Werkzeug, das nichts hervorhebt und nichts sagt - dabei ist bekannt, wie
 * scharf die schaerfste Kante hier ueberhaupt ist. Genau dorthin darf die
 * Schwelle rutschen. Nur eine tangentiale Kante (fast 0 Grad) ist keine Kante
 * mehr, die man verrunden will.
 */
export function rescueSharpAngleForEdges(
  edges: Pick<CadModifierEdge, "angle" | "manifold" | "boundary" | "selectable">[],
  sharpAngle: number,
) {
  const brauchbar = edges.filter((edge) => edge.selectable && edge.manifold && !edge.boundary);
  if (brauchbar.some((edge) => edge.angle + 1e-3 >= sharpAngle)) return null;
  const schaerfste = brauchbar.reduce((groesster, edge) => Math.max(groesster, edge.angle), 0);
  if (schaerfste < 1) return null;
  return Math.max(1, Math.floor(schaerfste));
}

/**
 * What a reopened tool takes over from its preset: an "Edit" (#227) brings the value and the edges,
 * an Apply (#538) the value without edges (#1115). The value comes along whenever the kind is the same.
 */
export function cadModifierPresetValues<Kind extends string>(
  preset: { kind: Kind; amount: number; chamferAngle: number; endAmount?: number | null; sideAmount?: number | null; concave?: boolean; outward?: boolean; edgeIds: number[] } | null,
  kind: Kind,
  existingEdgeIds: ReadonlySet<number>,
) {
  if (!preset || preset.kind !== kind) return { edgeIds: [] as number[], values: null };
  return {
    edgeIds: preset.edgeIds.filter((edgeId) => existingEdgeIds.has(edgeId)),
    values: { amount: preset.amount, chamferAngle: preset.chamferAngle, endAmount: preset.endAmount ?? null, sideAmount: preset.sideAmount ?? null, concave: preset.concave === true, outward: preset.outward === true },
  };
}

/**
 * What a chamfer or fillet preview is asked for, as one key: the preview that crashed the kernel is not sent again
 * by itself when the tool comes back with the same edges and size (Discussion #1970).
 */
export function cadModifierPreviewKey(session: { kind: string; selectedEdgeIds: number[]; amount: number; quality: string; chamferAngle: number; endAmount?: number | null; sideAmount?: number | null; concave?: boolean; outward?: boolean; moulding?: MouldingSettings }) {
  return JSON.stringify([session.kind, session.selectedEdgeIds, session.amount, session.quality, session.chamferAngle, session.endAmount ?? null, session.sideAmount ?? null, session.concave === true, session.outward === true, ...(session.kind === "moulding" ? [session.moulding] : [])]);
}

type CadPreviewSession<Kind extends string, Quality extends string> = { kind: Kind; selectedEdgeIds: number[]; amount: number; quality: Quality; chamferAngle: number; endAmount?: number | null; sideAmount?: number | null; concave?: boolean; outward?: boolean; moulding?: MouldingSettings };

/** What the edge tool's settings ask a preview for: only what the worker computes with, so nothing left over from the other kind. */
export function cadPreviewSettings<Kind extends string, Quality extends string>(session: CadPreviewSession<Kind, Quality>) {
  return {
    kind: session.kind,
    edgeIds: session.selectedEdgeIds,
    amount: session.amount,
    quality: session.quality,
    chamferAngle: session.chamferAngle,
    ...(session.kind === "fillet" && session.endAmount != null ? { endAmount: session.endAmount } : {}),
    ...(session.kind === "fillet" && session.sideAmount != null ? { sideAmount: session.sideAmount } : {}),
    ...(session.kind === "fillet" && session.concave ? { concave: true } : {}),
    ...((session.kind === "fillet" || session.kind === "chamfer") && session.outward ? { outward: true } : {}),
    ...(session.kind === "moulding" && session.moulding ? { moulding: session.moulding } : {}),
  };
}

/**
 * Whether the answer to `sent` is a preview of what the edge tool is set to now. A new size waits a moment before it is
 * asked for; an answer to the one before it that comes in that moment may be shown, but not applied as the new one.
 */
export function cadPreviewStillWanted(sent: ReturnType<typeof cadPreviewSettings> | null, session: CadPreviewSession<string, string>) {
  if (!sent) return false;
  const { kind, edgeIds, amount, quality, chamferAngle, endAmount, sideAmount, concave, outward, moulding } = sent;
  const wanted = cadPreviewSettings(session);
  return JSON.stringify([kind, edgeIds, amount, quality, chamferAngle, endAmount ?? null, sideAmount ?? null, concave === true, outward === true, moulding ?? null])
    === JSON.stringify([wanted.kind, wanted.edgeIds, wanted.amount, wanted.quality, wanted.chamferAngle, wanted.endAmount ?? null, wanted.sideAmount ?? null, wanted.concave === true, wanted.outward === true, wanted.moulding ?? null]);
}

export type FilletShape = "round" | "concave" | "outward" | "variable" | "uneven";

/** Which of the five mutually-exclusive fillet shapes is active for the current session state. */
export function activeFilletShape(state: {
  concave?: boolean;
  outward?: boolean;
  endAmount?: number | null;
  sideAmount?: number | null;
}): FilletShape {
  if (state.concave) return "concave";
  if (state.endAmount != null) return "variable";
  if (state.sideAmount != null) return "uneven";
  if (state.outward) return "outward";
  return "round";
}

/**
 * Computes the single state patch to switch a fillet to `shape`, keeping the first size and setting
 * starting values for the second size where needed. Returns null when `shape` is already active.
 */
export function nextFilletShapePatch(
  current: {
    amount: number;
    concave?: boolean;
    outward?: boolean;
    endAmount?: number | null;
    sideAmount?: number | null;
  },
  shape: FilletShape,
  minAmount: number,
  maxAmount: number,
): {
  concave: boolean;
  outward: boolean;
  endAmount: number | null;
  sideAmount: number | null;
} | null {
  if (activeFilletShape(current) === shape) return null;
  const startingSecond = Math.max(minAmount, Math.min(maxAmount, current.amount * 2));
  return {
    concave: shape === "concave",
    outward: shape === "outward",
    endAmount: shape === "variable" ? startingSecond : null,
    sideAmount: shape === "uneven" ? startingSecond : null,
  };
}

export function defaultCadModifierTangentChain(appliedFeatureCount: number) {
  return appliedFeatureCount === 0;
}

export function cadModifierTopologyEdgeIsSelectable(
  edge: Pick<CadModifierEdge, "manifold" | "boundary" | "points">,
) {
  return edge.manifold && !edge.boundary && edge.points.length >= 6;
}

export function selectableCadModifierEdge(
  edge: Pick<CadModifierEdge, "display" | "selectable" | "manifold" | "boundary" | "angle">,
  sharpAngle: number,
) {
  return edge.selectable && edge.manifold && !edge.boundary && edge.angle + 1e-3 >= sharpAngle;
}

/**
 * Dieselbe Kante, ohne die Schwelle - jede Kante, die grundsaetzlich
 * verrundbar waere, unabhaengig davon, ob der Schieberegler sie gerade
 * zeigt. Damit bleibt eine feinere Kante als die Vorgabe im 3D-Bild sicht-
 * und anklickbar, statt bis zum manuellen Verschieben des Reglers unsichtbar
 * zu sein (Forum: "Verrundung funktioniert manchmal erst, nachdem man den
 * Schieberegler bewegt hat").
 */
export function cadModifierCandidateEdge(
  edge: Pick<CadModifierEdge, "selectable" | "manifold" | "boundary">,
) {
  return edge.selectable && edge.manifold && !edge.boundary;
}

export function edgeModifierSelectionStatus(prepared: boolean, selectedCount: number, availableCount: number) {
  return prepared
    ? t("edge.selectionStatus", { selected: selectedCount, available: availableCount })
    : t("edge.preparing");
}

/**
 * Was das Vorbereiten eines Netzes wirklich kostet, gemessen am 19.09.2026 auf
 * HENMEDIA:
 *
 * | Dreiecke | naehen und heilen | Kanten einsammeln | gesamt |
 * |---------:|------------------:|------------------:|-------:|
 * |      400 |             0,5 s |             0,1 s |  0,6 s |
 * |    2 208 |             3,6 s |             3,0 s |  6,6 s |
 * |    3 806 |             5,7 s |             5,0 s | 11,1 s |
 * |   13 304 |            20,0 s |           107,5 s |  128 s |
 *
 * Das Naehen waechst linear mit der Dreieckszahl, das Einsammeln der Kanten
 * quadratisch: jede Kante wird gegen die Flaechen ihrer Nachbarschaft
 * gehalten. Die alte Schaetzung war linear - deshalb lief die Wache bei
 * jedem groesseren Netz ab, lange bevor die Arbeit fertig war.
 */
export function cadModifierPrepareCostMs(meshTriangleCount: number) {
  const triangles = Math.max(0, meshTriangleCount);
  return 1.5 * triangles + 6.1e-4 * triangles * triangles;
}
// Die Schaetzung ist eine Untergrenze: sie stammt aus Einzelmessungen an einem
// frischen Kern. Wer den Faktor unten anfasst, sollte das wissen.

/**
 * Oberhalb dieser Dreieckszahl wird gar nicht erst angefangen.
 *
 * Die Zahl steht dort, wo die Messung umschlaegt: 3 806 Dreiecke waren nach
 * 11 s fertig, 7 612 nach vier Minuten immer noch nicht - und das als vierter
 * Aufruf derselben Seitensitzung, also genau so, wie ein Mensch arbeitet. Der
 * Kern wird im Lauf einer Sitzung langsamer (siehe die Kernel-Grenze), deshalb
 * ist der isoliert gemessene Einzelwert die freundlichste Lesart, nicht die
 * wahrscheinlichste.
 *
 * Das ist keine Verschaerfung: mit der alten, linearen Schaetzung lief die
 * Wache bei dieser Groesse laengst ab. Neu ist nur, dass die Absage sofort
 * kommt und ihren Grund nennt, statt nach zwei Minuten als Zeitueberschreitung.
 * Eine tessellierte Wendel hat obendrein so viele Dreieckskanten, dass unter
 * ihnen keine Kopfkante mehr zu finden waere - 14 845 Stueck bei Fraterculas
 * Schraube.
 */
export const CAD_MODIFIER_PREPARE_TRIANGLE_LIMIT = 4_000;

/**
 * Exact profile bodies (star, honeycomb, ...) are built quickly, but a group of
 * many of them is fused and cut one by one, and the kernel needs a while to
 * map the edges of a big one. Measured in Chromium on a 2-core machine
 * (prepare, then a fillet on 12 edges, which maps the edges once more):
 * honeycomb 80 mm, 306 outline pieces: 3.6 s + 0.7 s; 100 mm, 610 pieces:
 * 4.8 s + 6.3 s; 120 mm, 898 pieces: 8.8 s + 13.7 s; 150 mm, 1,550 pieces:
 * 26 s, and the fillet no longer fits the 30 s preview timeout.
 *
 * So up to 700 pieces per request the exact body is used - its preview stays
 * near 9 s there, over three times inside the timeout - and above that the
 * parts go the way they always went, through their display meshes and the
 * triangle limit. Each part and each piece gets room on top of the normal
 * minute, with the same 2.5x margin for slower computers as the mesh budget.
 */
export const CAD_MODIFIER_EXACT_SEGMENT_LIMIT = 700;
export const CAD_MODIFIER_EXACT_PART_BUDGET_MS = 2_000;
export const CAD_MODIFIER_EXACT_SEGMENT_BUDGET_MS = 45;

export const CAD_MODIFIER_SHELL_MIN_TIMEOUT_MS = 60_000;
export const CAD_MODIFIER_SHELL_TIMEOUT_FACTOR = 5;
export const CAD_MODIFIER_SHELL_MAX_TIMEOUT_MS = 600_000;
/**
 * How long hollowing (or offsetting) a body may take in the CAD worker. It was a fixed minute; a word of 7 script letters
 * and 14 holes grouped into one body took 33 s to prepare and 112 s to hollow on a fast PC (Discussion #2591). It now
 * grows with the body's preparation limit, 5 times it as that limit allows for slower PCs: never less than a minute,
 * at most ten (the stretched word of Discussion #2591 took 255 s on a fast PC).
 */
export function cadModifierShellTimeoutMs(prepareTimeoutMs: number): number {
  const prepared = Number.isFinite(prepareTimeoutMs) ? prepareTimeoutMs : 0;
  return Math.min(CAD_MODIFIER_SHELL_MAX_TIMEOUT_MS, Math.max(CAD_MODIFIER_SHELL_MIN_TIMEOUT_MS, Math.ceil(prepared * CAD_MODIFIER_SHELL_TIMEOUT_FACTOR)));
}

/**
 * How long the kernel may offset a name tag with a cable channel whose offset is ready another way (tagCableOffset.ts):
 * those it can do took it 0.8 to 2.7 s on a busy fast PC, on the others it often never came to an end. As long for its
 * Sides only (4.2 s at most) and for a wall grown outward round it, which it did for few (2.8 s at most).
 */
export const CAD_MODIFIER_CABLE_OFFSET_TIMEOUT_MS = 20_000;
/**
 * As long for such a tag shrunk with round edges: there both ways give the same body (within 0.04 mm in the ten cases the
 * kernel did, in 4.2 s at most), so one the kernel would still have finished on a slow PC loses nothing. Grown, the kernel also
 * rounds the rims the outline way leaves sharp, and keeps its time.
 */
export const CAD_MODIFIER_CABLE_SHRINK_TIMEOUT_MS = 10_000;
/**
 * How long the kernel may offset a picture frame it is known to fail on (pictureFrameStopsOffset): it worked on one for 20 s
 * to two minutes before it refused, while the mesh way takes 2 to 12 s. The frames it can do took it 2.5 s at most, but for
 * the bead.
 */
export const CAD_MODIFIER_FRAME_OFFSET_TIMEOUT_MS = 10_000;

/**
 * Whether an error of the CAD worker says that it could not build the body, by a refusal, no answer in time or a fault,
 * and not that the request was given up: another way may then be taken.
 */
export function cadWorkerCouldNot(error: unknown): boolean {
  if (!(error instanceof Error) || isProgramLoadError(error)) return false;
  return !["The CAD worker was closed", CAD_WORKER_RESTARTED_MESSAGE, "while the CAD worker was busy with it", "The CAD worker is not ready", "The CAD worker rejected the request", "could not start"].some((message) => error.message.includes(message));
}

/** Whether the CAD worker, after an error, no longer holds the body it was given: it was restarted or its kernel was reset. */
export function cadWorkerLostBody(error: unknown): boolean {
  return error instanceof Error && ["Timed out waiting for the CAD worker", "CAD kernel reset", "and reset."].some((message) => error.message.includes(message));
}

export function cadModifierPrepareTimeoutMs(meshTriangleCount: number, exactPartCount = 0, exactSegmentCount = 0): number {
  if (Number.isFinite(exactPartCount) && exactPartCount > 0) {
    const segments = Number.isFinite(exactSegmentCount) && exactSegmentCount > 0 ? Math.ceil(exactSegmentCount) : 0;
    const exactBudget = 60_000 + Math.ceil(exactPartCount) * CAD_MODIFIER_EXACT_PART_BUDGET_MS + segments * CAD_MODIFIER_EXACT_SEGMENT_BUDGET_MS;
    const meshBudget = Number.isFinite(meshTriangleCount) && meshTriangleCount > 0 ? cadModifierPrepareTimeoutMs(meshTriangleCount) : 0;
    return Math.min(CAD_MODIFIER_MAX_PREPARE_TIMEOUT_MS, Math.max(exactBudget, meshBudget));
  }
  if (!Number.isFinite(meshTriangleCount) || meshTriangleCount <= 0) {
    return CAD_MODIFIER_REQUEST_TIMEOUT_MS;
  }
  // Der Faktor ist fuer langsamere Rechner da: die Messung stammt von einem
  // schnellen, Fraterculas Laptop braucht ein Mehrfaches.
  const meshPreparationBudget = cadModifierPrepareCostMs(Math.floor(meshTriangleCount)) * 2.5;
  return Math.min(
    CAD_MODIFIER_MAX_PREPARE_TIMEOUT_MS,
    Math.max(60_000, Math.ceil(meshPreparationBudget)),
  );
}

export function cadModifierTimeoutMessage(phase: CadModifierRequestPhase) {
  if (phase === "preview") {
    return "The edge preview timed out. Cancel the tool and try again.";
  }
  return "Edge preparation timed out. This mesh needs more CAD processing than the interactive limit allows. Try a repaired or lower-detail STL.";
}

export function cadModifierWorkerFailureMessage() {
  return "The CAD worker could not start. Update to Firefox 121+, Chrome/Brave 114+, or Safari 17.2+, then try again.";
}

/**
 * Whether the worker refused a chamfer or fillet because of its size, so that a search for the largest size that fits
 * can help (Discussion #1635). Read from the raw message: the panel only has the translated one.
 */
export function cadModifierSizeRefusal(rawError: string | null | undefined) {
  // On the facets the time left, no smaller size helps: the search would only end in "not even a very small size fits".
  if (!rawError || rawError.includes(MESH_FACES_TIME_UP_MESSAGE)) return false;
  return (
    rawError.includes("creates invalid or overlapping edge geometry") ||
    rawError.includes(TREATMENT_LOST_FACES_MESSAGE) ||
    rawError.includes("cannot be filleted together") ||
    rawError.includes("cannot be chamfered together") ||
    rawError.includes("The CAD kernel could not complete this edge treatment") ||
    rawError.includes("does not leave a closed solid") ||
    // An outward fillet or chamfer taller or wider than its wall (Discussion #2775): a smaller size goes through.
    rawError.includes(OUTWARD_EDGE_FAILED_MESSAGE) ||
    rawError.includes(UNEVEN_FILLET_FAILED_MESSAGE) ||
    tightBendFromMessage(rawError) !== null
  );
}

/**
 * Wandelt rohe Fehlermeldungen des CAD-Workers (z. B. geometrische Kollisionen
 * bei OpenCASCADE, Timeouts oder Worker-Ausfälle) in verständliche, lokalisierte
 * Hinweistexte für die Benutzeroberfläche um.
 */
/** Added to a refused fillet or chamfer when the time ran out before a mesh body's round faces were found. */
export const MESH_FACES_TIME_UP_MESSAGE = "The time ran out before the round faces of this mesh were found.";

/** A request the CAD worker was still working on when it was started again (a time limit, a cancelled tool). */
export const CAD_WORKER_RESTARTED_MESSAGE = "The CAD worker was restarted; try again";

export function cadModifierUserErrorMessage(rawError: string | null | undefined): string | null {
  if (!rawError) return null;
  if (rawError.includes(MESH_FACES_TIME_UP_MESSAGE)) {
    return t("edge.errorMeshTimeUp", { command: t("contextMenu.makeExact") });
  }
  if (rawError.includes("creates invalid or overlapping edge geometry")) {
    return t("edge.errorOverlappingGeometry");
  }
  if (rawError.includes(TREATMENT_LOST_FACES_MESSAGE)) {
    return t("edge.errorLostFaces");
  }
  if (rawError.includes(HOLE_CUT_FAILED_MESSAGE)) {
    return t("edge.errorHoleCut");
  }
  if (rawError.includes(PART_LOST_MESSAGE)) {
    return t("edge.errorPartLost");
  }
  if (rawError.includes("The group has no solid body to modify")) {
    return t("edge.errorNoSolidBody");
  }
  if (rawError.includes("Edge preparation timed out")) {
    return t("edge.errorPrepareTimeout");
  }
  if (rawError.includes("The edge preview timed out")) {
    return t("edge.errorPreviewTimeout");
  }
  if (rawError.includes("Select at least one highlighted edge")) {
    return t("edge.selectAtLeastOne");
  }
  if (rawError.includes(VARIABLE_FILLET_ONE_EDGE_MESSAGE)) {
    return t("edge.variableOneEdge");
  }
  if (rawError.includes(UNEVEN_FILLET_FLAT_FACE_MESSAGE)) return t("edge.unevenFlatFaceOnly");
  if (rawError.includes(UNEVEN_FILLET_FAILED_MESSAGE)) return t("edge.unevenFailed");
  if (rawError.includes(OUTWARD_EDGE_FLAT_FACE_MESSAGE)) {
    return t("edge.outwardFlatFaceOnly");
  }
  if (rawError.includes(MOULDING_CURVE_MESSAGE)) return t("moulding.errorCurve");
  if (rawError.includes(GUTTER_EDGE_MESSAGE)) return t("moulding.errorGutterEdge");
  if (rawError.includes(MOULDING_TOO_LARGE_MESSAGE)) return t("moulding.errorTooLarge");
  if (rawError.includes(MOULDING_FAILED_MESSAGE)) return t("moulding.errorFailed");
  if (rawError.includes(MOULDING_NO_OUTLINE_MESSAGE)) return t("moulding.errorNoOutline");
  if (rawError.includes(MOULDING_NO_SKETCH_MESSAGE)) return t("moulding.errorNoSketch");
  if (rawError.includes(OUTWARD_EDGE_FAILED_MESSAGE)) {
    return t("edge.outwardFailed");
  }
  if (rawError.includes(CONCAVE_FILLET_STRAIGHT_MESSAGE)) {
    return t("edge.concaveStraightOnly");
  }
  // The kernel's concave fillet on curved edges (andymai/occt-wasm#540).
  if (/filletConcave: (the scoop would cross itself|the radius is too large)/.test(rawError)) {
    return t("edge.concaveTooLarge");
  }
  if (/filletConcave: (edge \d|an edge|the edges do not make one chain)/.test(rawError)) {
    return t("edge.concaveEdgeNotSupported");
  }
  // A size the kernel calls too small or not positive: a larger one helps, not a smaller one.
  if (rawError.includes("filletConcave:") && (rawError.includes("too small") || rawError.includes("positive number"))) {
    return t("edge.concaveTooSmall");
  }
  // Anything else the kernel says about a scoop (it could not sweep the circle, could not cut the scoop to its end
  // face, removed nothing) was shown in its English words.
  if (rawError.includes("filletConcave:")) {
    return t("edge.errorFilletTogether");
  }
  if (rawError.includes(CAD_WORKER_RESTARTED_MESSAGE)) return t("edge.errorWorkerRestarted");
  if (
    rawError.includes("The CAD worker could not start") ||
    rawError.includes("The CAD worker was closed") ||
    rawError.includes("CAD worker could not start")
  ) {
    return t("edge.errorWorkerFailed");
  }
  if (rawError.includes(GRID_NEEDS_TOP_MESSAGE)) return t("shell.errorGridNeedsTop");
  if (rawError.includes(GRID_TOO_LOW_MESSAGE)) return t("shell.errorGridTooLow");
  if (rawError.includes(GRID_NO_CELL_MESSAGE)) return t("shell.errorGridNoCell");
  if (rawError.includes(GRID_FAILED_MESSAGE)) return t("shell.errorGridFailed");
  if (rawError.includes(DIVIDERS_NEEDS_TOP_MESSAGE)) return t("shell.errorDividersNeedsTop");
  if (rawError.includes(DIVIDERS_WITH_GRID_MESSAGE)) return t("shell.dividersNoGrid");
  if (rawError.includes(DIVIDERS_FAILED_MESSAGE)) return t("shell.errorDividersFailed");
  if (rawError.includes(SCOOPS_FAILED_MESSAGE)) return t("shell.errorScoopsFailed");
  if (rawError.includes(POCKETS_FAILED_MESSAGE)) return t("shell.errorPocketsFailed");
  if (rawError.includes(RAILS_NEED_SIDE_MESSAGE)) return t("shell.errorRailsNeedSide");
  if (rawError.includes(RAILS_NO_ROOM_MESSAGE)) return t("shell.errorRailsNoRoom");
  if (rawError.includes(RAILS_FAILED_MESSAGE)) return t("shell.errorRailsFailed");
  if (rawError.includes(SHELF_NEEDS_TOP_MESSAGE)) return t("shell.errorShelfNeedsTop");
  if (rawError.includes(SHELF_HEIGHT_MESSAGE)) return t("shell.errorShelfHeight");
  if (rawError.includes(SHELF_NOT_STRAIGHT_MESSAGE)) return t("shell.errorShelfNotStraight");
  if (rawError.includes(SHELF_FAILED_MESSAGE)) return t("shell.errorShelfFailed");
  if (rawError.includes(CANNOT_HOLLOW_OUTWARD_MESSAGE)) return t("shell.errorOutward");
  if (rawError.includes(CANNOT_CLEARANCE_MESSAGE)) return t("shell.errorClearance");
  if (rawError.includes(FLOOR_NEEDS_BOTTOM_MESSAGE)) return t("shell.errorFloorNeedsBottom");
  if (rawError.includes(FLOOR_TOO_THICK_MESSAGE)) return t("shell.errorFloorTooThick");
  if (rawError.includes(FLOOR_FAILED_MESSAGE)) return t("shell.errorFloorFailed");
  if (rawError.includes(STACK_NEEDS_TOP_MESSAGE)) return t("shell.errorStackNeedsTop");
  if (rawError.includes(STACK_WALL_THIN_MESSAGE)) return t("shell.errorStackWallThin");
  if (rawError.includes(STACK_TOO_LOW_MESSAGE)) return t("shell.errorStackTooLow");
  if (rawError.includes(STACK_NOT_STRAIGHT_MESSAGE)) return t("shell.errorStackNotStraight");
  if (rawError.includes(STACK_FAILED_MESSAGE)) return t("shell.errorStackFailed");
  if (rawError.includes(HOLLOW_GRID_PLAIN_ONLY)) return t("shell.errorHollowGrid", { settings: hollowGridSettings(rawError) });
  if (rawError.includes(HOLLOW_TIME_UP_MESSAGE)) return t("shell.errorTooSlow");
  if (
    rawError.includes("The walls cannot be this thick for this body") ||
    rawError.includes("Choose a thinner wall")
  ) {
    return t("shell.errorTooThick");
  }
  if (rawError.includes("This body cannot be grown or shrunk by this distance")) {
    return t("offset.errorFailed");
  }
  if (rawError.includes("This body cannot be hollowed with any wall thickness")) {
    return t("shell.errorCannotHollow");
  }
  if (rawError.includes(HALVES_HOLLOW_MESSAGE)) return t("shell.errorHalvesHollow", { field: t("prop.bentTubeWall"), openWall: t("shell.openWall") });
  if (rawError.includes("This revolved body is a helix and only a mesh")) {
    return t("edge.errorHelixMesh");
  }
  if (rawError.includes("This revolved body is a mesh from an older layerling")) {
    return t("edge.errorOldRevolve");
  }
  if (rawError.includes("no flat bottom face to leave open")) {
    return t("shell.errorNoFlatBottom");
  }
  if (/no flat (front|back|left|right) face to leave open/.test(rawError)) {
    return t("shell.errorNoFlatSide");
  }
  if (
    rawError.includes("no flat top face to leave open") ||
    rawError.includes("no flat face to leave open") ||
    rawError.includes("has no flat")
  ) {
    return t("shell.errorNoFlatTop");
  }
  if (rawError.includes("The object or project changed while it was being hollowed")) {
    return t("shell.errorProjectChanged");
  }
  if (
    rawError.includes("The CAD worker did not return a hollowed body") ||
    rawError.includes("The CAD kernel returned an empty body") ||
    rawError.includes("invalid shell")
  ) {
    return t("shell.errorFailed");
  }
  if (rawError.includes("These faces cannot be deleted")) {
    return t("deleteFace.errorUnchanged");
  }
  if (rawError.includes("has no exact faces to delete")) {
    return t("deleteFace.errorMesh");
  }
  if (rawError.includes("has no exact faces at this size")) {
    return t("deleteFace.errorResized");
  }
  if (rawError.includes("changed while the faces were being deleted")) {
    return t("deleteFace.errorProjectChanged");
  }
  if (rawError.includes("Deleting these faces took too long")) {
    return t("deleteFace.errorTooSlow");
  }
  if (rawError.includes("The faces of this body could not be read")) {
    return t("deleteFace.errorNoFaces");
  }
  if (rawError.includes("The CAD worker did not return a body without the faces") || rawError.includes("Select at least one face")) {
    return t("deleteFace.errorFailed");
  }
  const tightBend = tightBendFromMessage(rawError);
  if (tightBend !== null) {
    return t("edge.errorTightBend", { bend: formatCurrentLengthWithUnit(tightBend, 2) });
  }
  if (rawError.includes("cannot be filleted together")) {
    return t("edge.errorFilletTogether");
  }
  if (rawError.includes("cannot be chamfered together")) {
    return t("edge.errorChamferTogether");
  }
  if (rawError.includes("The CAD kernel could not complete this edge treatment")) {
    return t("edge.errorKernelFailed");
  }
  if (rawError.includes("could not be converted into a closed CAD solid")) {
    return t("edge.errorMeshNotSolid");
  }
  if (rawError.includes("memory fault and reset") || rawError.includes("incomplete validation function")) {
    return t("edge.errorKernelMemoryFault");
  }
  if (rawError.includes("ran out of room and was restarted")) {
    return t("edge.errorKernelRestart");
  }
  return localizedError(rawError);
}
