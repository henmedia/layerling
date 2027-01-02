import { MIN_SKADIS_JOINER, MIN_SKADIS_JOINER_PLATE, normalizeSkadisBoard, normalizeSkadisPart, skadisBoxSize, skadisFixedSize, skadisHasSnapLock, skadisSnapLockBox } from "@/lib/skadisGeometry";
import { brailleNaturalSize } from "@/lib/braille";
import { brickSettings } from "@/lib/brick";
import { pipeClampPlan } from "@/lib/pipeClampPlan";
import { houseRoofFittedPitches } from "@/lib/houseRoof";
import { createLocalId, isRenamedOwner, isSameBodyRegrouped, localIdBase } from "@/lib/localIds";
import { repairClampedMeshBase } from "@/lib/importedMeshBase";
import { fieldFormulasEqual } from "@/lib/fieldFormulas";
import { threadFootprintPatch } from "@/lib/threadGeometry";
import { bearingFootprint } from "@/lib/bearingGeometry";
import { eggFootprint, eggHasHalves, eggSize, isParametricEgg, normalizeEggSides } from "@/lib/eggPlan";
import { pulleyFootprint } from "@/lib/pulleyGeometry";
import { isWheelKind } from "@/lib/modelWheel";
import { turningKnobFieldsOf, turningKnobPlan } from "@/lib/turningKnob";
import { shelfConnectorFieldsOf, shelfConnectorPlan } from "@/lib/shelfConnector";
import { pipeFittingFieldsOf, pipeFittingPlan } from "@/lib/pipeFittingPlan";
import { tubeHasActiveBell } from "@/lib/tubeBell";
import { GRIDFINITY_LABEL_OUTSIDE_LENGTH_KEYS, GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS, GRIDFINITY_LABEL_WEDGE_PULL_KEYS, GRIDFINITY_OVERHANG_KEYS, GRIDFINITY_PADDING_KEYS, normalizeGridfinityOverhang, normalizeGridfinityLabelOutsideLength, normalizeGridfinityLabelOutsideWidth, normalizeGridfinityLabelCatchHeight, normalizeGridfinityLabelWedgeAngle, normalizeGridfinityLabelWedgePull, gridfinityCompartmentLabelsEqual, gridfinityCompartmentSplitsEqual, gridfinityDividerPositionsEqual, gridfinityFootprintPatch, gridfinityOpeningsEqual, gridfinityOutlinesEqual, gridfinityPuzzleFit, gridfinityStripsEqual, normalizeGridfinityPadding, normalizeGridfinityPuzzleSides, normalizeGridfinityStrip, normalizeGridfinityType } from "@/lib/gridfinityGeometry";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { bentTubeSegmentsEqual, normalizeBentTubeInnerProfile } from "@/lib/bentTubeGeometry";
import { vaseSettingsEqual } from "@/lib/vaseSettings";
import { qrSettingsEqual } from "@/lib/qrCode";
import { pattiesSettingsEqual } from "@/lib/pattiesSettings";
import { MAX_TORUS_ANGLE, normalizeTorusAngle, torusTubeRatio } from "@/lib/torusShape";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { pictureFrameSettingsEqual } from "@/lib/pictureFrame/frameSettings";
import { lithophaneBox, lithophaneIsLamp, lithophaneSettingsEqual, normalizeLithophaneSettings } from "@/lib/lithophane/settings";
import { lithophaneStandBox, lithophaneStandSettingsEqual, normalizeLithophaneStandSettings } from "@/lib/lithophane/stand";
import { resourceSignatureCache } from "@/lib/resourceSignature";
import { effectiveEdgeChamferAngle } from "@/lib/cadOutwardEdge";
import { shellOutwardGrowth } from "@/lib/shellLimits";
import { sameTextPath } from "@/lib/textPath";
import type { EdgeTreatmentHistoryEntry, GroupResizeMode, SketchStroke, WorkplaneShape } from "@/types/layerling";

/** Bauwerte der Wabengitter, die es nur noch in alten Entwuerfen gibt: Die Form wird nicht mehr angeboten (#223), bleibt aber bearbeitbar. */
const LEGACY_BODY_PARAMETER_KEYS = ["honeycombCellSize", "honeycombWallThickness", "honeycombFrameWidth"] as const;

/** Body-shaping fields kept outside MCP_SHAPE_SETTING_KEYS (rounded box per-corner radii, text layout/tag options, washer flag). */
const EXTRA_BODY_PARAMETER_KEYS = [
  "cornerFillets", "washer",
  "textSpacing", "textKerning", "textLetterWidth", "textVertical", "textFullCircle", "textStretch", "textEdge",
  "textStroke", "textSilhouette", "textFlush", "textPath", "textTwoLines", "textPlate",
  "textKeyring", "textKeyring2", "textCable", "textBack", "textBackFill", "textLogo",
] as const satisfies readonly (keyof WorkplaneShape)[];

/** Aendert dieser Patch einen Bauwert des Koerpers - oder nur seinen Rahmen? */
export function patchTouchesBodyParameters(patch: Partial<WorkplaneShape>) {
  return (
    MCP_SHAPE_SETTING_KEYS.some((key) => key in patch) ||
    LEGACY_BODY_PARAMETER_KEYS.some((key) => key in patch) ||
    EXTRA_BODY_PARAMETER_KEYS.some((key) => key in patch) ||
    "width" in patch ||
    "depth" in patch ||
    "height" in patch ||
    "size" in patch ||
    "radius" in patch
  );
}

export function normalizeDegrees(value: number) {
  return ((value % 360) + 360) % 360;
}

/**
 * What a turn may miss 0° by and still count as straight: the rounding of many steps about a slanted axis adds up to a
 * few hundredths. It was 0.5°, which swallowed every turn of a fraction of a degree, by the wheel or typed (#3012).
 */
const STRAIGHT_ROTATION_DEGREES = 0.05;

export function cleanRotationDegrees(value: number, precision = 2) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const normalized = normalizeDegrees(value);
  const rounded = Number(normalized.toFixed(precision));
  if (rounded < STRAIGHT_ROTATION_DEGREES || rounded > 360 - STRAIGHT_ROTATION_DEGREES || Object.is(rounded, -0)) {
    return 0;
  }
  return rounded;
}

export function cleanNearZero(value: number, epsilon = 0.005) {
  return Math.abs(value) < epsilon ? 0 : value;
}

export function shapeTransformShouldRemainEditable(_shape: WorkplaneShape) {
  return true;
}

/**
 * Der Koerper, wie er vor dem Drehen war - fuer die Eigenschaften.
 *
 * Eine Drehung backt ihn in ein Netz, damit sein Rahmen ehrlich neu aufgesetzt
 * werden kann; seine Bauwerte bleiben dabei stehen, nur Art und Masse werden
 * ueberschrieben. Beides setzt `parametricSource` wieder zusammen, sodass der
 * Inspektor weiter Durchmesser und Steigung zeigt statt Breite und Tiefe eines
 * Netzes. Geaendert wird ueber denselben Weg: der Editor baut den Koerper neu
 * und dreht ihn wieder.
 */
// The same body gives the same object back: the inspector, drawn again with every frame the view turns, keeps what it
// worked out for the body (its memos go by the object) instead of starting over each frame.
const withParametricSource = new WeakMap<WorkplaneShape, WorkplaneShape>();

export function shapeWithParametricSource(shape: WorkplaneShape): WorkplaneShape {
  if (!shape.parametricSource) return shape;
  let made = withParametricSource.get(shape);
  if (!made) {
    made = shapeWithParametricSourceNew(shape);
    withParametricSource.set(shape, made);
  }
  return made;
}

function shapeWithParametricSourceNew(shape: WorkplaneShape): WorkplaneShape {
  const source = shape.parametricSource!;
  return {
    ...shape,
    kind: source.kind,
    width: source.width,
    depth: source.depth,
    height: source.height,
    size: source.size,
    taperTopWidth: source.taperTopWidth,
    taperTopDepth: source.taperTopDepth,
    taperBottomWidth: source.taperBottomWidth,
    taperBottomDepth: source.taperBottomDepth,
    extrudeTwist: source.extrudeTwist,
    extrudeTopOffsetX: source.extrudeTopOffsetX,
    extrudeTopOffsetZ: source.extrudeTopOffsetZ,
    slopeEnd: source.slopeEnd,
    slopeSide: source.slopeSide,
    slopeCurve: source.slopeCurve,
    slopeFrom: source.slopeFrom,
    sideDrop: source.sideDrop,
    sideCurve: source.sideCurve,
    narrowEnd: source.narrowEnd,
    narrowSide: source.narrowSide,
    narrowCurve: source.narrowCurve,
    narrowStart: source.narrowStart,
    narrowBoth: source.narrowBoth,
  };
}

export function cloneWorkplaneShapeTreeWithFreshIds(shape: WorkplaneShape, suffix: string): WorkplaneShape {
  return cloneWorkplaneShapesWithFreshIds([shape], suffix)[0]!;
}

/**
 * Copies with fresh ids, all the way down. A copy's id starts from the one its original had before any grouping
 * (localIdBase), so the copy's own uuid is part of its base: kept behind an `-ungroup-` or `-group-child-` ending, it
 * was not, copy and original had the same base, and a named selection of the original took in every copy of it
 * (Antigravity round 28). Ids already stored keep their base. A support rib copied together with its part is the
 * copy's rib (supportRibMark.ts), as it was while the copy still had the original's base.
 *
 * What a body remembers of how it was before a fillet, chamfer or hollow (`edgeTreatmentHistory[].before`) gets the
 * same fresh ids, so taking the treatment off or opening the group does not bring the original's ids back (round 29).
 *
 * Copy the bodies that belong together in one call (Antigravity round 29): a lid, a loose insert, a vase's accessory,
 * a surface fill, a Gridfinity key or clip and the parts of a mold copied with the body they belong to belong to the
 * copy of that body (a mold's parts to a mold of their own), and sizes pinned on several bodies are pinned on their
 * copies. Copied without that body, the copy belongs to nothing: it stays as it is when the original body is changed
 * or its lid, insert or mold is made again, and is not taken away with them. A Gridfinity bin's swappable label copied
 * without its bin by Duplicate, paste or an array (`copy`, `paste`) stays the bin's, in the same slot, so each copy can
 * take a text of its own (Discussion #2509); one a tool copies, as an offset or a cut, does not.
 */
export function cloneWorkplaneShapesWithFreshIds(shapes: readonly WorkplaneShape[], suffix: string, existingIds?: ReadonlySet<string>): WorkplaneShape[] {
  const ids = new Map<string, string>();
  const giveId = (shape: WorkplaneShape) => {
    if (!ids.has(shape.id)) ids.set(shape.id, createLocalId(`${localIdBase(shape.id)}-${suffix}`));
    shape.edgeTreatmentHistory?.forEach((entry) => giveId(entry.before));
    shape.groupedShapes?.forEach(giveId);
  };
  shapes.forEach(giveId);
  // Where a link is looked up: among the objects copied, and in what a body remembers of itself first among what it
  // remembers, then outside. The other way round a link never leads there: bundled, that memory still has the id the
  // body had before, and a lid went to it instead of the box.
  type Scope = { shapes: Map<string, WorkplaneShape>; bases: Map<string, string>; idsByBase: Map<string, string>; lidOwnersByBase: Map<string, string> };
  const scopeOf = (roots: readonly WorkplaneShape[]): Scope => {
    // Old base -> the copy's base for ribs, and -> the copy's id for pinned selections, which find their bodies by base (pinnedSizes.ts).
    const scope: Scope = { shapes: new Map(), bases: new Map(), idsByBase: new Map(), lidOwnersByBase: new Map() };
    const note = (shape: WorkplaneShape) => {
      const [base, id] = [localIdBase(shape.id), ids.get(shape.id)!];
      scope.shapes.set(shape.id, shape);
      // A bore or a 1.217.0 lid/part put onto an ungrouped body shares the body's base; a rib or pin is the body's.
      const owner = isRenamedOwner(shape.id, base);
      if (owner && !scope.bases.has(base)) {
        scope.bases.set(base, localIdBase(id));
        scope.idsByBase.set(base, id);
      }
      if (owner && !shape.lidFor && !scope.lidOwnersByBase.has(base)) {
        scope.lidOwnersByBase.set(base, id);
      }
      shape.groupedShapes?.forEach(note);
    };
    roots.forEach(note);
    return scope;
  };
  const molds = new Map<string, string>();
  const copied = (shape: WorkplaneShape, scopes: readonly Scope[]): WorkplaneShape => {
    const first = (find: (scope: Scope) => string | undefined) => {
      for (const scope of scopes) {
        const found = find(scope);
        if (found) return found;
      }
      return undefined;
    };
    const exact = (scope: Scope, id: string) => (scope.shapes.has(id) ? ids.get(id) : undefined);
    const copyOf = (id: string) => first((scope) => exact(scope, id));
    // Grouped, an object has a new id on its old base, which what belongs to it still names.
    const copyByBase = (id: string) => first((scope) => exact(scope, id) ?? scope.idsByBase.get(localIdBase(id)));
    const next: WorkplaneShape = {
      ...shape,
      id: ids.get(shape.id)!,
      groupedShapes: shape.groupedShapes?.map((child) => copied(child, scopes)),
      ...(shape.edgeTreatmentHistory ? { edgeTreatmentHistory: shape.edgeTreatmentHistory.map((entry) => ({ ...entry, before: copied(entry.before, [scopeOf([entry.before]), ...scopes]) })) } : {}),
    };
    const part = shape.supportRibFor ? first((scope) => scope.bases.get(shape.supportRibFor!)) : undefined;
    if (part) next.supportRibFor = part;
    // A rib copied without its body is a rib of nothing: kept, its link let the copy pass through the original body
    // in the clearance and print checks (Antigravity round 33).
    else delete next.supportRibFor;
    if (shape.lidFor) {
      const named = shape.lidFor.body;
      const body = first((scope) => (scope.shapes.has(named) ? ids.get(named) : scope.lidOwnersByBase.get(localIdBase(named))));
      const parts = shape.lidFor.parts?.flatMap((each) => (localIdBase(each) === localIdBase(named) ? copyOf(each) : copyByBase(each)) ?? []);
      if (!body) delete next.lidFor;
      else {
        next.lidFor = { ...shape.lidFor, body };
        if (parts?.length) next.lidFor.parts = parts;
        else delete next.lidFor.parts;
      }
    }
    // A U channel's lid stays a lid without its channel, its section depends on it: only the link goes (Discussion #2929).
    if (shape.bentTubeLid) {
      const of = shape.bentTubeLid.of;
      const channel = of ? copyByBase(of) : undefined;
      next.bentTubeLid = { ...(channel ? { of: channel, ...(shape.bentTubeLid.own ? { own: true } : {}) } : {}), play: shape.bentTubeLid.play };
    }
    // The fill of a slotted bar copied without its bar is a body of its own (Discussion #3039).
    if (shape.profileBarFill) {
      const { of, ...fill } = shape.profileBarFill;
      const bar = of ? copyByBase(of) : undefined;
      next.profileBarFill = { ...(bar ? { of: bar } : {}), ...fill };
    }
    // A linear carriage copied without its rail is a body of its own.
    if (shape.linearCarriage?.rail) {
      const { rail, ...carriage } = shape.linearCarriage;
      const of = copyByBase(rail.of);
      next.linearCarriage = { ...carriage, ...(of ? { rail: { ...rail, of } } : {}) };
    }
    if (shape.insertFor) {
      const body = copyByBase(shape.insertFor.body);
      if (body) next.insertFor = { ...shape.insertFor, body };
      else delete next.insertFor;
    }
    for (const key of ["vasePartOf", "surfaceFillOf", "gridfinityKeyOf", "gridfinityClipOf", "gridfinityLabelOf"] as const) {
      if (shape[key] === undefined) continue;
      const owner = copyByBase(shape[key]!);
      if (owner) next[key] = owner;
      else delete next[key];
    }
    if (next.gridfinityLabelOf === undefined && shape.gridfinityLabelOf && shape.gridfinityLabelShelf && (suffix === "copy" || suffix === "paste") && (!existingIds || existingIds.has(shape.gridfinityLabelOf))) {
      next.gridfinityLabelOf = shape.gridfinityLabelOf;
    }
    if (next.gridfinityLabelOf === undefined) {
      delete next.gridfinityLabelShelf;
      delete next.gridfinityLabelOwnText;
    }
    if (shape.moldOf) {
      const master = copyByBase(shape.moldOf.master);
      if (!master) delete next.moldOf;
      else {
        let group = molds.get(shape.moldOf.group);
        if (!group) {
          group = createLocalId(`${master}-mold`);
          molds.set(shape.moldOf.group, group);
        }
        next.moldOf = { ...shape.moldOf, master, group };
      }
    }
    if (shape.pinnedSelections) {
      // The same key a pin of the copies gets when it is made (pinnedSizes.ts: selectionPinKey).
      const pins = shape.pinnedSelections.flatMap((entry) => {
        if (!entry || !Array.isArray(entry.ids)) return [];
        // A pin made before its bodies were grouped and ungrouped holds their old ids; it still finds them by base,
        // so it has to on the copies too (Antigravity round 30).
        const members = [...new Set(entry.ids.flatMap((each) => (each.includes("-bore-") ? copyOf(each) : copyByBase(each)) ?? []))].sort();
        return members.length > 1 ? [{ ...entry, key: members.join("|"), ids: members }] : [];
      });
      if (pins.length) next.pinnedSelections = pins;
      else delete next.pinnedSelections;
    }
    return next;
  };
  const live = scopeOf(shapes);
  return shapes.map((shape) => copied(shape, [live]));
}

const SINGLE_OWNER_LINK_KEYS = ["vasePartOf", "surfaceFillOf", "gridfinityKeyOf", "gridfinityClipOf", "gridfinityLabelOf"] as const;

function hasCrossBodyLink(shape: WorkplaneShape) {
  return Boolean(
    shape.lidFor || shape.insertFor || shape.moldOf || shape.bentTubeLid?.of || shape.profileBarFill?.of || shape.linearCarriage?.rail
    || shape.vasePartOf || shape.surfaceFillOf || shape.gridfinityKeyOf || shape.gridfinityClipOf || shape.gridfinityLabelOf,
  );
}

/**
 * Keeps cross-body links pointing at their owner when grouping or ungrouping gives bodies fresh derived ids
 * (`-group-child-`, `-ungroup-`). Uses `renamed` when exact old->new ids are known, and falls back to a unique
 * `localIdBase` owner match for dangling links (e.g. saved pre-fix groups or an owner grouped without its follower).
 */
export function relinkCrossBodyLinks(shapes: WorkplaneShape[], renamed?: ReadonlyMap<string, string>): WorkplaneShape[] {
  if (!shapes.some(hasCrossBodyLink)) return shapes;
  const present = new Set(shapes.map((shape) => shape.id));
  const byBase = new Map<string, WorkplaneShape[]>();
  for (const shape of shapes) {
    const base = localIdBase(shape.id);
    const list = byBase.get(base);
    if (list) list.push(shape);
    else byBase.set(base, [shape]);
  }
  const resolveOwner = (targetId: string, accept: (candidate: WorkplaneShape) => boolean): string => {
    const mapped = renamed?.get(targetId);
    if (mapped && present.has(mapped)) return mapped;
    if (present.has(targetId)) return targetId;
    const matches = (byBase.get(localIdBase(targetId)) ?? []).filter((candidate) => isSameBodyRegrouped(candidate.id, targetId) && accept(candidate));
    return matches.length === 1 ? matches[0].id : targetId;
  };
  let changed = false;
  const next = shapes.map((shape) => {
    if (!hasCrossBodyLink(shape)) return shape;
    let updated = shape;
    const touch = (patch: Partial<WorkplaneShape>) => {
      changed = true;
      updated = updated === shape ? { ...shape, ...patch } : { ...updated, ...patch };
    };
    if (shape.lidFor) {
      const body = resolveOwner(shape.lidFor.body, (candidate) => candidate.id !== shape.id && !candidate.lidFor);
      const parts = shape.lidFor.parts?.map((partId) => {
        const mapped = renamed?.get(partId);
        if (mapped && present.has(mapped)) return mapped;
        if (present.has(partId)) return partId;
        const partBase = localIdBase(partId);
        const sameBaseAsBody = partBase === localIdBase(shape.lidFor!.body);
        const matches = (byBase.get(partBase) ?? []).filter(
          (candidate) => candidate.id !== shape.id && candidate.id !== body && (sameBaseAsBody ? !isRenamedOwner(candidate.id, shape.lidFor!.body) : isSameBodyRegrouped(candidate.id, partId)),
        );
        return matches.length === 1 ? matches[0].id : partId;
      });
      const partsChanged = Boolean(parts && shape.lidFor.parts && parts.some((id, index) => id !== shape.lidFor!.parts![index]));
      if (body !== shape.lidFor.body || partsChanged) {
        touch({ lidFor: { ...shape.lidFor, body, ...(parts ? { parts } : {}) } });
      }
    }
    if (shape.insertFor) {
      const body = resolveOwner(shape.insertFor.body, (candidate) => candidate.id !== shape.id && !candidate.insertFor);
      if (body !== shape.insertFor.body) touch({ insertFor: { ...shape.insertFor, body } });
    }
    for (const key of SINGLE_OWNER_LINK_KEYS) {
      const targetId = shape[key];
      if (!targetId) continue;
      const owner = resolveOwner(targetId, (candidate) => candidate.id !== shape.id && !candidate[key]);
      if (owner !== targetId) touch({ [key]: owner });
    }
    if (shape.moldOf) {
      const master = resolveOwner(shape.moldOf.master, (candidate) => candidate.id !== shape.id && !candidate.moldOf);
      if (master !== shape.moldOf.master) touch({ moldOf: { ...shape.moldOf, master } });
    }
    if (shape.bentTubeLid?.of) {
      const channel = resolveOwner(shape.bentTubeLid.of, (candidate) => candidate.id !== shape.id && !candidate.bentTubeLid);
      if (channel !== shape.bentTubeLid.of) touch({ bentTubeLid: { ...shape.bentTubeLid, of: channel } });
    }
    if (shape.profileBarFill?.of) {
      const bar = resolveOwner(shape.profileBarFill.of, (candidate) => candidate.id !== shape.id && !candidate.profileBarFill);
      if (bar !== shape.profileBarFill.of) touch({ profileBarFill: { ...shape.profileBarFill, of: bar } });
    }
    if (shape.linearCarriage?.rail) {
      const { rail } = shape.linearCarriage;
      const of = resolveOwner(rail.of, (candidate) => Boolean(candidate.linearRail));
      if (of !== rail.of) touch({ linearCarriage: { ...shape.linearCarriage, rail: { ...rail, of } } });
    }
    return updated;
  });
  return changed ? next : shapes;
}

export function shapeWidth(shape: WorkplaneShape) {
  return shape.width ?? shape.size;
}

export function shapeDepth(shape: WorkplaneShape) {
  return shape.depth ?? shape.size;
}

export function normalizeTaperScale(value?: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(3, Math.max(0.05, value as number));
}

/** Kleinstes Mass, das eine verjuengte Kante annehmen darf. */
const MIN_TAPER_DIMENSION = 0.01;

function positiveTaperDimension(value: number | undefined, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(MIN_TAPER_DIMENSION, value as number);
}

export function shapeTaperDimensions(shape: WorkplaneShape) {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  return {
    topWidth: positiveTaperDimension(shape.taperTopWidth, width * normalizeTaperScale(shape.taperTopScale)),
    topDepth: positiveTaperDimension(shape.taperTopDepth, depth * normalizeTaperScale(shape.taperTopScale)),
    bottomWidth: positiveTaperDimension(shape.taperBottomWidth, width * normalizeTaperScale(shape.taperBottomScale)),
    bottomDepth: positiveTaperDimension(shape.taperBottomDepth, depth * normalizeTaperScale(shape.taperBottomScale)),
  };
}

/**
 * Arten, die eine Verjuengung ueberhaupt annehmen. Zahnrad, Gewinde und Feder
 * kennen sie gar nicht (das Raendel seit #630 doch), die Pyramide hat mit Laenge und Breite oben ihre
 * eigene, die wirklich greift, und Scharnier, Senkungen, gebogenes Rohr und
 * Lineal haben feste Masse, die eine Verjuengung nur verdurbe. Der Tropfen ist
 * der Querschnitt eines waagerechten Lochs; oben und unten gibt es fuer ihn
 * nicht. Seit #111 nehmen Kapsel, abgerundeter Quader, Stern, Herz, Halbmond,
 * Wabe und Schwalbenschwanz sie an. Schraubdom, Schnapphaken und Rippe (#1246)
 * haben feste Masse fuer Einsatz, Haken und Fuss; die VESA-Platte hat ihr Lochbild und die Steigleiter Sprossen und Buegel
 * in festen Massen. Die Liste steht hier, damit das Merkmalsfeld, die
 * Vorschau und die MCP-Bruecke nicht je ihre eigene fuehren.
 */
const SHAPES_WITHOUT_TAPER = new Set<WorkplaneShape["kind"]>(["shapedCylinder", "turningKnob", "shelfConnector", "pipeFitting", "egg", "gear", "hirth", "pulley", "bearing", "thread", "spring", "pyramid", "trapezohedron", "gemstone", "ruler", "hinge", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "teardrop", "keyhole", "arrow", "port", "bentTube", "loft", "vase", "gridfinity", "screwBoss", "snapFit", "latch", "rib", "pipeClamp", "patties", "skadis", "vesaPlate", "cagedLadder", "entryStairs", "houseRoof", "marbleTrack", "gratingPlatform", "latticeTower", "panelScale", "lithophane", "lithophaneStand", "tyre", "rim", "brick", "braille", "profileBar", "corrugatedSheet"]);

export function shapeSupportsTaper(kind: WorkplaneShape["kind"]) {
  return !SHAPES_WITHOUT_TAPER.has(kind);
}

/**
 * Reine Messwerkzeuge ohne echtes CAD-Volumen - technisch eine `WorkplaneShape`,
 * aber ueberall dort ausgeschlossen, wo ein echter Koerper vorausgesetzt wird
 * (Gruppieren, Verschneiden, Kantenwerkzeug, Ausfuhr). Eine einzige Stelle
 * dafuer, weil das gerade Lineal frueher gleich drei getrennte Erlaubnislisten
 * hatte, die auseinanderliefen - siehe layerling-lineal.md.
 */
export function isNonSolidShapeKind(kind: WorkplaneShape["kind"]) {
  return kind === "ruler";
}

/**
 * A shape that is a guide, not a body: a ruler, or a reference image (#680) - a picture laid on
 * the plate or a face to line parts up on. Neither is exported, cut, grouped, printed or counted
 * in the print estimate.
 */
export function isNonSolidShape(shape: Pick<WorkplaneShape, "kind" | "imagePlate">) {
  return isNonSolidShapeKind(shape.kind) || Boolean(shape.imagePlate);
}

/**
 * Eine Verjuengung setzen, wie es das Merkmalsfeld tut: Wer einen der beiden
 * Werte einer Kante angibt, schreibt auch den anderen fest und loescht den
 * Massstab. Ohne das liefe die Schwester weiter dem Massstab nach statt dem,
 * was gerade gesetzt wurde. Was die Art nicht annimmt, faellt weg.
 */
export function shapeTaperPatch(
  shape: WorkplaneShape,
  requested: { topWidth?: number; topDepth?: number; bottomWidth?: number; bottomDepth?: number },
  maxDimension: number,
): Partial<WorkplaneShape> {
  if (!shapeSupportsTaper(shape.kind)) return {};
  const current = shapeTaperDimensions(shape);
  const fit = (value: number) => Math.min(maxDimension, Math.max(MIN_TAPER_DIMENSION, value));
  const patch: Partial<WorkplaneShape> = {};
  if (requested.topWidth !== undefined || requested.topDepth !== undefined) {
    patch.taperTopWidth = fit(requested.topWidth ?? current.topWidth);
    patch.taperTopDepth = fit(requested.topDepth ?? current.topDepth);
    patch.taperTopScale = undefined;
  }
  if (requested.bottomWidth !== undefined || requested.bottomDepth !== undefined) {
    patch.taperBottomWidth = fit(requested.bottomWidth ?? current.bottomWidth);
    patch.taperBottomDepth = fit(requested.bottomDepth ?? current.bottomDepth);
    patch.taperBottomScale = undefined;
  }
  return patch;
}

export function shapeHasTaper(shape: WorkplaneShape) {
  if (!shapeSupportsTaper(shape.kind)) return false;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const taper = shapeTaperDimensions(shape);
  return Math.abs(taper.topWidth - width) > 1e-6 || Math.abs(taper.topDepth - depth) > 1e-6 || Math.abs(taper.bottomWidth - width) > 1e-6 || Math.abs(taper.bottomDepth - depth) > 1e-6;
}

export function shapeOverallFootprintDimensions(shape: WorkplaneShape) {
  if (!shapeHasTaper(shape)) {
    return { width: shapeWidth(shape), depth: shapeDepth(shape) };
  }
  const taper = shapeTaperDimensions(shape);
  return {
    width: Math.max(taper.topWidth, taper.bottomWidth),
    depth: Math.max(taper.topDepth, taper.bottomDepth),
  };
}

export function shapeTaperScaleAt(shape: WorkplaneShape, normalizedHeight: number, axis: "width" | "depth" = "width") {
  if (!shapeSupportsTaper(shape.kind)) return 1;
  const taper = shapeTaperDimensions(shape);
  const base = axis === "width" ? shapeWidth(shape) : shapeDepth(shape);
  const bottom = axis === "width" ? taper.bottomWidth : taper.bottomDepth;
  const top = axis === "width" ? taper.topWidth : taper.topDepth;
  const t = Math.min(1, Math.max(0, Number.isFinite(normalizedHeight) ? normalizedHeight : 0));
  return (bottom + (top - bottom) * t) / Math.max(0.01, base);
}

/**
 * A twisted or leaning extrusion takes the same shapes taper does - a gear's
 * tooth profile, a thread's helix, a spring's coil, a pyramid's own top, and
 * a ruler's printed scale all have their own meaning for "top" that this
 * would fight rather than combine with.
 */
export function shapeSupportsExtrudeDeform(kind: WorkplaneShape["kind"]) {
  return shapeSupportsTaper(kind);
}

/**
 * Shapes drawn around their own middle without filling their box: a star's tips lie on a circle round the origin
 * (and a five-pointed one reaches further up than down), and a sector, a sliced cylinder or a partial torus ring
 * keeps the full circle's middle as its origin. Their taper and twist work about that middle, not about the middle
 * of their box - otherwise a twist lets a star's middle circle round the axis (#476), and tapering a partial slice
 * shifts it sideways away from the circle's middle (#2688). A polygon is stretched to fill its box, so its box
 * middle is its origin already.
 */
export function deformsAboutOrigin(shape: WorkplaneShape["kind"] | Pick<WorkplaneShape, "kind" | "cylinderAngle" | "torusRingAngle">) {
  if (typeof shape === "string") return shape === "star" || shape === "sector";
  if (shape.kind === "star" || shape.kind === "sector") return true;
  if (shape.kind === "cylinder") return shapeCylinderSlice(shape) !== undefined;
  if (shape.kind === "torus") return normalizeTorusAngle(shape.torusRingAngle) < MAX_TORUS_ANGLE;
  return false;
}

export function shapeHasExtrudeDeform(shape: WorkplaneShape) {
  if (!shapeSupportsExtrudeDeform(shape.kind)) return false;
  return Math.abs(shape.extrudeTwist ?? 0) > 1e-6 || Math.abs(shape.extrudeTopOffsetX ?? 0) > 1e-6 || Math.abs(shape.extrudeTopOffsetZ ?? 0) > 1e-6;
}

/** Either deformation needs the same per-vertex rebuild, so callers that only care whether to bother can ask once. */
export function shapeHasShapeDeform(shape: WorkplaneShape) {
  return shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape);
}

/**
 * Twist and lean both grow linearly from nothing at the base to their full
 * amount at the top, the same way taper's width and depth do - so a vertex
 * partway up rotates and shifts by that same fraction of the total.
 */
export function shapeExtrudeDeformAt(shape: WorkplaneShape, normalizedHeight: number) {
  const t = Math.min(1, Math.max(0, Number.isFinite(normalizedHeight) ? normalizedHeight : 0));
  return {
    twistRadians: THREE_MATH_DEG2RAD * (shape.extrudeTwist ?? 0) * t,
    offsetX: (shape.extrudeTopOffsetX ?? 0) * t,
    offsetZ: (shape.extrudeTopOffsetZ ?? 0) * t,
  };
}

/**
 * The vertical line a twist turns about, when the body has a rotation pivot of its own (lib/rotationPivot): its
 * x and z in millimetres from the body's origin, in the body's own frame before any mirror or turn. The pivot is
 * stored as a fraction of the body's width and depth from its middle, so this is that fraction times the size
 * (a mirror cancels out: the pivot is stored after it and the mesh is mirrored after the twist). Only x and z
 * count: the twist axis is the body's own up axis, so the pivot's height does not move it.
 * Undefined when there is no pivot or no twist, so the twist keeps turning about the middle of the body, as it
 * always did, and the geometry signatures of such bodies stay as they were. A lean is a plain shift of the
 * top, which has no centre, so only the twist follows the pivot.
 */
export function extrudeTwistPivot(shape: WorkplaneShape, width = shapeWidth(shape), depth = shapeDepth(shape)): { x: number; z: number } | undefined {
  const stored = shape.rotationPivot;
  if (!stored || stored.length < 3 || !stored.every(Number.isFinite)) return undefined;
  if (!shapeSupportsExtrudeDeform(shape.kind) || Math.abs(shape.extrudeTwist ?? 0) <= 1e-6) return undefined;
  return { x: stored[0] * Math.max(1e-6, width), z: stored[2] * Math.max(1e-6, depth) };
}

const THREE_MATH_DEG2RAD = Math.PI / 180;
const EXTRUDE_TWIST_MAX = 720;
const EXTRUDE_OFFSET_MAX = 80;

/**
 * Setzen wie es das Merkmalsfeld tut (dieselben Grenzen wie dessen drei
 * Schieberegler) - fuer die MCP-Bruecke, nach demselben Vorbild wie
 * `shapeTaperPatch`: Verdrehung/Neigung gehoert dem einzelnen Koerper, steht
 * in keiner Formvorgabe und braucht deshalb ihren eigenen Weg dorthin.
 */
export function shapeExtrudeDeformPatch(
  shape: WorkplaneShape,
  requested: { twist?: number; offsetX?: number; offsetZ?: number },
): Partial<WorkplaneShape> {
  if (!shapeSupportsExtrudeDeform(shape.kind)) return {};
  const patch: Partial<WorkplaneShape> = {};
  const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));
  if (requested.twist !== undefined) patch.extrudeTwist = clamp(requested.twist, EXTRUDE_TWIST_MAX);
  if (requested.offsetX !== undefined) patch.extrudeTopOffsetX = clamp(requested.offsetX, EXTRUDE_OFFSET_MAX);
  if (requested.offsetZ !== undefined) patch.extrudeTopOffsetZ = clamp(requested.offsetZ, EXTRUDE_OFFSET_MAX);
  return patch;
}

export function meshYawDegrees(shape: WorkplaneShape) {
  const isRoundPrimitive = !shape.importedMesh && (shape.kind === "cylinder" || shape.kind === "ellipse" || shape.kind === "cone");
  const isCircular = Math.abs(shapeWidth(shape) - shapeDepth(shape)) < 0.0005;
  if (!isRoundPrimitive || !isCircular) {
    return shape.rotation;
  }
  // A slice of a cylinder is no longer the same turned about its axis: its yaw is the way it points.
  if (shapeCylinderSlice(shape) !== undefined) return shape.rotation;
  // The yaw only turns a round body about its own axis while that axis stands up. The Euler order
  // (XYZ) applies the tilt about Z before the yaw, so a body tipped about Z lies on its side and
  // the yaw decides where it points (forum 617836: pins laid round a ring all faced one way once
  // grouped).
  if (Math.abs(shape.rotationZ ?? 0) > 1e-9) return shape.rotation;
  // A taper or a lean follows the body's own X and Z axes, so such a round body is no longer the same turned
  // by a side step: dropping its yaw laid a tapered cylinder turned by 90 degrees back as it was before once
  // it was grouped or exported (#504).
  if (shapeHasShapeDeform(shape)) return shape.rotation;

  // A tessellated circular primitive is only invariant by one whole side step.
  // Preserve the remaining yaw so low-sided cylinders are baked and used in
  // booleans at the same angle shown in the viewport.
  const sides = Math.max(3, Math.round(shape.sides ?? 96));
  // createPrismGeometry stretches the polygon to fill width and depth
  // (regularPolygonFootprintScale). Only with a multiple of four sides is it
  // the same across and across the corners; any other polygon is stretched
  // (a hexagon by 1/cos 30 degrees, a triangle and offset too) and no longer
  // turns into itself by one side step - it keeps the angle the viewport shows.
  if (sides % 4 !== 0) return shape.rotation;
  const sideStep = 360 / sides;
  const normalized = normalizeDegrees(shape.rotation);
  const equivalentYaw = normalized - Math.round(normalized / sideStep) * sideStep;
  return Math.abs(equivalentYaw) < 1e-9 ? 0 : equivalentYaw;
}

function edgeTreatmentPreserveZone(shape: WorkplaneShape): number {
  const own = Math.max(...(shape.edgeTreatments ?? []).map((feature) => {
    const outwardReach = feature.kind === "chamfer" && feature.outward && feature.outwardAngle
      ? feature.amount * Math.tan((effectiveEdgeChamferAngle(feature) * Math.PI) / 180)
      : 0;
    return Math.max(feature.amount, feature.endAmount ?? 0, feature.sideAmount ?? 0, outwardReach);
  }), 0);
  const child = Math.max(...(shape.groupedShapes ?? []).map(edgeTreatmentPreserveZone), 0);
  return Math.max(own, child);
}

/**
 * How the axes of the body as it is now lie in the world the hollowing was done in. A fillet or chamfer laid on the body
 * turned since has that turn in its mesh, and the body's own axes are new ones from then on. Null without a frame.
 */
function hollowingPose(shape: WorkplaneShape, entry: { id?: string; appliedFrame?: EdgeTreatmentHistoryEntry["appliedFrame"] }): Rotation | null {
  const history = shape.edgeTreatmentHistory ?? [];
  const at = history.findIndex((candidate) => candidate.id === entry.id);
  // The hollowing's own frame: `entry` may carry that of the last fillet after it (`shellRebuildReference`).
  const applied = (at >= 0 ? history[at] : entry).appliedFrame;
  if (!applied) return null;
  let pose = eulerRotation(applied.rotationX, applied.rotation, applied.rotationZ);
  for (const { before, appliedFrame } of at >= 0 ? history.slice(at + 1) : []) {
    if (!appliedFrame) continue;
    const baked = multiplyRotations(transposed(eulerRotation(before.rotationX ?? 0, before.rotation ?? 0, before.rotationZ ?? 0)), eulerRotation(appliedFrame.rotationX, appliedFrame.rotation, appliedFrame.rotationZ));
    pose = multiplyRotations(pose, baked);
  }
  return pose;
}

/**
 * The walls a hollowing outward put round its cavity (Discussion #2753), along the body's own width, height and depth.
 * Nothing for a hollowing inward.
 */
function shellOutwardWalls(entry: { feature?: EdgeTreatmentHistoryEntry["feature"] }, pose: Rotation | null): [number, number, number] {
  if (!entry.feature?.shellOutward || !pose) return [0, 0, 0];
  const growth = shellOutwardGrowth(entry.feature);
  const along = (axis: number) => {
    const closest = [0, 1, 2].reduce((best, row) => (Math.abs(pose[row][axis]) > Math.abs(pose[best][axis]) + 1e-9 ? row : best), axis);
    return [growth.x, growth.y, growth.z][closest];
  };
  return [along(0), along(1), along(2)];
}

/**
 * How far the body has been stretched since the hollowing, in the axes of the shape it was hollowed from. A hollowed
 * body is often baked in the pose of the moment (its turn becomes its mesh, width and depth change places), while
 * `before` keeps the pose it had: with the two a quarter turn apart, the body's width is `before`'s depth, and
 * reading them side by side stretched the wrong axis (#729).
 */
export function hollowStretchSincePicture(shape: WorkplaneShape, entry: NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]) {
  const applied = entry.appliedFrame;
  if (!applied) return { x: 1, z: 1, height: 1 };
  // The body's own stretch along its width, height and depth.
  // With the wall grown outward (Discussion #2753) the walls keep their thickness and only the cavity stretches, so the
  // walls are taken off both sizes first: a 44 mm box with 2 mm walls pulled to 54 mm had a cavity of 40 and gets one of 50.
  const pose = hollowingPose(shape, entry) ?? eulerRotation(applied.rotationX, applied.rotation, applied.rotationZ);
  const walls = shellOutwardWalls(entry, pose);
  const stretched = (now: number, then: number, wall: number) => (wall > 0 ? Math.max(0.1, now - wall) : now) / Math.max(0.001, then - wall);
  const own = [stretched(shapeWidth(shape), applied.width, walls[0]), stretched(shape.height, applied.height, walls[1]), stretched(shapeDepth(shape), applied.depth, walls[2])];
  // `before`'s axes in the body's frame: a turn about any axis, tipped over too, not only one about the vertical
  // (Discussion #1150: a teardrop stood up and hollowed grew in its depth when its height was pulled, an oval).
  const before = entry.before;
  const turn = multiplyRotations(transposed(pose), eulerRotation(before.rotationX ?? 0, before.rotation ?? 0, before.rotationZ ?? 0));
  // Each of its axes takes the stretch of the body's axis it lies closest to: exact for quarter turns, and a turn by a
  // few degrees keeps its axes as they are.
  const along = (axis: number) => {
    let closest = axis;
    turn.forEach((row, index) => {
      if (Math.abs(row[axis]) > Math.abs(turn[closest][axis]) + 1e-9) closest = index;
    });
    return own[closest];
  };
  return { x: along(0), z: along(2), height: along(1) };
}

type Rotation = number[][];

/** A turn as three.js makes it from the editor's angles in degrees: Euler "XYZ", the vertical turn about y. */
function eulerRotation(xDegrees: number, yDegrees: number, zDegrees: number): Rotation {
  const [a, b, c] = [xDegrees, yDegrees, zDegrees].map((degrees) => (degrees * Math.PI) / 180);
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  return [
    [cb * cc, -cb * sc, sb],
    [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb],
    [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb],
  ];
}

/**
 * A move of (dx, 0, dz) in a shape's own frame, as it is on the plate: turned as three.js turns the shape (Euler
 * "XYZ"). Used where a body grows on one side and its other parts must stay where they are, as a Gridfinity bin's
 * feet when its overhang changes.
 */
export function shapeLocalOffset(shape: Pick<WorkplaneShape, "rotation"> & Partial<Pick<WorkplaneShape, "rotationX" | "rotationZ" | "mirrorX" | "mirrorZ">>, localX: number, localZ: number) {
  const r = eulerRotation(shape.rotationX ?? 0, shape.rotation ?? 0, shape.rotationZ ?? 0);
  // A mirrored shape is scaled by -1 in its own frame before it is turned, as the viewport draws it.
  const dx = shape.mirrorX ? -localX : localX;
  const dz = shape.mirrorZ ? -localZ : localZ;
  return { x: cleanNearZero(r[0][0] * dx + r[0][2] * dz, 1e-12), z: cleanNearZero(r[2][0] * dx + r[2][2] * dz, 1e-12) };
}

function transposed(rotation: Rotation): Rotation {
  return rotation[0].map((_, column) => rotation.map((row) => row[column]));
}

function multiplyRotations(left: Rotation, right: Rotation): Rotation {
  return left.map((row) => right[0].map((_, column) => row.reduce((sum, value, index) => sum + value * right[index][column], 0)));
}

/**
 * The history entry of a hollowing that is the body's last step. Such a body is
 * hollowed again after a resize instead of being stretched: keeping a band at
 * each side of the box only keeps flat walls, a round wall came out with four
 * bulges (forum, 05.10.2026).
 */
/**
 * The fillets and chamfers laid on a hollow body after its hollowing, which a rebuild lays again on the
 * same edges (forum, 621213). Null when something else came after it, or an edge treatment without the
 * edges it was laid on: such a body keeps the bands at its sides.
 */
export function edgeTreatmentsAfterShell(shape: WorkplaneShape) {
  const features = shape.edgeTreatments ?? [];
  const history = shape.edgeTreatmentHistory ?? [];
  const shellAt = history.map((entry) => entry.feature.kind).lastIndexOf("shell");
  const featureShellAt = features.map((feature) => feature.kind).lastIndexOf("shell");
  if (shellAt < 0 || featureShellAt < 0) return null;
  const after = history.slice(shellAt + 1);
  if (after.length !== features.length - featureShellAt - 1) return null;
  const relaid = (entry: (typeof history)[number]) => (entry.feature.kind === "fillet" || entry.feature.kind === "chamfer" || entry.feature.kind === "chamfillet")
    && Boolean(entry.feature.edgeIds?.length);
  return after.every(relaid) ? after : null;
}

/**
 * The hollowing's entry as a rebuild reads it: with fillets or chamfers laid after it, the body's size and place since
 * then are measured against the frame the last of them left, not the one the hollowing left. A fillet makes the body's
 * box a little smaller and moves its middle; read against the hollowing's frame, that looked like a resize, and the body
 * was hollowed and filleted again and again, a step further along each time (forum, 621472).
 */
export function shellRebuildReference(shape: WorkplaneShape, entry: NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]) {
  const history = shape.edgeTreatmentHistory ?? [];
  const lastFrame = history[history.length - 1]?.appliedFrame;
  if (!lastFrame || history[history.length - 1] === entry) return entry;
  // The place, though, goes from the hollowing's frame plus only what each fillet itself moved the middle by. A body
  // moved between the hollowing and its fillets otherwise came back where it was hollowed, shifted by the current
  // move: a copy of a copy with its height changed jumped across the plate and down to it (#1314).
  const shellFrame = entry.appliedFrame;
  if (!shellFrame) return { ...entry, appliedFrame: lastFrame };
  const middle = (frame: { elevation?: number; height: number }) => (frame.elevation ?? 0) + frame.height / 2;
  let x = shellFrame.x;
  let z = shellFrame.z;
  let height = middle(shellFrame);
  for (const later of history.slice(history.indexOf(entry) + 1)) {
    if (!later.appliedFrame) continue;
    x += later.appliedFrame.x - later.before.x;
    z += later.appliedFrame.z - later.before.z;
    height += middle(later.appliedFrame) - middle(later.before);
  }
  return { ...entry, appliedFrame: { ...lastFrame, x, z, elevation: height - lastFrame.height / 2 } };
}

export function shellRebuildEntry(shape: WorkplaneShape) {
  const history = shape.edgeTreatmentHistory ?? [];
  if (!shape.importedMesh || shape.hole || shape.groupedShapes?.length) return null;
  const after = edgeTreatmentsAfterShell(shape);
  const last = after ? history[history.length - 1 - after.length] : undefined;
  if (last?.feature.kind !== "shell" || !last.appliedFrame) return null;
  // A star, knurl, thread or bearing is round by definition; stretched unevenly there is
  // nothing to hollow again, so it keeps the bands as before.
  const stretch = hollowStretchSincePicture(shape, shellRebuildReference(shape, last));
  const stretched = Math.abs(stretch.x - stretch.z) > 1e-3;
  if (stretched && (last.before.kind === "star" || last.before.kind === "knurl" || last.before.kind === "thread" || last.before.kind === "bearing" || last.before.kind === "egg")) return null;
  return last;
}

/**
 * The body the Hollow tool starts from when it hollows this one again, as far as its size goes: the cavity of a body whose
 * walls grew outward (Discussion #2753), since the walls are taken off before it is hollowed anew; any other body itself.
 */
export function shellSizingBody(shape: WorkplaneShape): WorkplaneShape {
  const entry = shellRebuildEntry(shape);
  if (!entry?.feature.shellOutward) return shape;
  // In this body's own frame, not the state before's: a body turned before it was hollowed has its turn in its mesh.
  const [wallX, wallY, wallZ] = shellOutwardWalls(entry, hollowingPose(shape, entry));
  const width = Math.max(0.1, shapeWidth(shape) - wallX);
  const depth = Math.max(0.1, shapeDepth(shape) - wallZ);
  return { ...shape, width, depth, height: Math.max(0.1, shape.height - wallY), size: resizedShapeSize(width, depth) };
}

/** The hollowing to redo, when the body has been resized since it was hollowed. */
export function shellNeedingRebuild(shape: WorkplaneShape) {
  const entry = shellRebuildEntry(shape);
  const applied = entry ? shellRebuildReference(shape, entry).appliedFrame : undefined;
  if (!entry || !applied) return null;
  const changed = Math.abs(shapeWidth(shape) - applied.width) > 0.005
    || Math.abs(shapeDepth(shape) - applied.depth) > 0.005
    || Math.abs(shape.height - applied.height) > 0.005;
  return changed ? entry : null;
}

export function preservesEdgeTreatmentSize(shape: WorkplaneShape) {
  if (shellRebuildEntry(shape)) return false;
  return shape.edgeResizeMode === "preserve" && Boolean(shape.importedMesh && edgeTreatmentPreserveZone(shape) > 0);
}

function edgePreservedCoordinate(value: number, baseSize: number, targetSize: number, centered: boolean, requestedZone: number) {
  const oldMin = centered ? -baseSize / 2 : 0;
  const oldMax = oldMin + baseSize;
  const newMin = centered ? -targetSize / 2 : 0;
  const zone = Math.max(0, Math.min(requestedZone, baseSize / 2, targetSize / 2));
  if (zone <= 1e-6 || Math.abs(baseSize - targetSize) <= 1e-9) {
    return newMin + (value - oldMin) * targetSize / Math.max(0.001, baseSize);
  }
  const distanceFromMin = value - oldMin;
  const distanceFromMax = oldMax - value;
  if (distanceFromMin <= zone) return newMin + distanceFromMin;
  if (distanceFromMax <= zone) return newMin + targetSize - distanceFromMax;
  const oldInterior = Math.max(1e-6, baseSize - zone * 2);
  const newInterior = Math.max(0, targetSize - zone * 2);
  return newMin + zone + (distanceFromMin - zone) * newInterior / oldInterior;
}

export function resizedImportedCoordinates(shape: WorkplaneShape, sourcePositions: number[]) {
  const mesh = shape.importedMesh;
  if (!mesh) return [];
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const preserve = preservesEdgeTreatmentSize(shape);
  const zone = preserve ? edgeTreatmentPreserveZone(shape) : 0;
  const positions = new Array<number>(sourcePositions.length);
  for (let index = 0; index + 2 < sourcePositions.length; index += 3) {
    if (preserve) {
      positions[index] = edgePreservedCoordinate(sourcePositions[index], mesh.baseWidth, width, true, zone);
      positions[index + 1] = edgePreservedCoordinate(sourcePositions[index + 1], mesh.baseHeight, height, false, zone);
      positions[index + 2] = edgePreservedCoordinate(sourcePositions[index + 2], mesh.baseDepth, depth, true, zone);
    } else {
      positions[index] = sourcePositions[index] * width / Math.max(0.001, mesh.baseWidth);
      positions[index + 1] = sourcePositions[index + 1] * height / Math.max(0.001, mesh.baseHeight);
      positions[index + 2] = sourcePositions[index + 2] * depth / Math.max(0.001, mesh.baseDepth);
    }
  }
  return positions;
}

export function resizedImportedMeshPositions(shape: WorkplaneShape) {
  return shape.importedMesh ? resizedImportedCoordinates(shape, shape.importedMesh.positions) : [];
}

export function resizedShapeSize(width: number, depth: number) {
  return Math.max(width, depth);
}

export function proportionalResizeScale(startWidth: number, startDepth: number, nextWidth: number, nextDepth: number) {
  const widthScale = nextWidth / Math.max(0.001, startWidth);
  const depthScale = nextDepth / Math.max(0.001, startDepth);
  if (!Number.isFinite(widthScale) || !Number.isFinite(depthScale)) {
    return 1;
  }
  return Math.abs(widthScale - 1) >= Math.abs(depthScale - 1) ? widthScale : depthScale;
}

export function fallbackSolidColor(shape: WorkplaneShape) {
  if (shape.sketchOperation === "revolve") return "#78b96b";
  if (shape.kind === "cylinder") return "#d97813";
  if (shape.kind === "ellipse") return "#e0a324";
  if (shape.kind === "sphere") return "#0098c7";
  if (shape.kind === "cone") return "#6e2786";
  if (shape.kind === "pyramid") return "#f2cf10";
  if (shape.kind === "gear") return "#6f7f8d";
  return "#d41721";
}

/**
 * A group whose parts are all solid or all holes follows the switch, parts
 * included. A mixed group - a body with its cut-outs - keeps every part's own
 * state, so switching it to a hole and back never turns the cut-outs solid.
 */
/**
 * Whether a part cuts as a hole in its group: a hole, or a tube, ring or bent tube whose bore cuts as one (#892), which
 * is a solid and a hole at once. A group of a box and such a tube, set as a hole, keeps both as they are, as its mesh
 * is cut; made holes both, the box cut as a full block and the tube's middle was gone (Antigravity round 34).
 */
export function cutsAsHoleInGroup(child: WorkplaneShape): boolean {
  if (child.hole) return true;
  if (child.tubeBoreHole !== true) return false;
  // A T-Clip seat that cuts its own hole (Discussion #2482), as long as it is still the seat and not a mesh made of it.
  if (child.kind === "skadis") return child.skadisPart === "tClipSeat" && !child.importedMesh;
  // A filleted or chamfered tube is a mesh whose bore still cuts (splitBoreTube reads the tube it was); a solid tube
  // ("none" inside) with the flag left over has no bore to cut with (Antigravity round 35).
  const base = child.importedMesh && !child.groupedShapes?.length ? child.edgeTreatmentHistory?.[0]?.before : child;
  if (!base || (base.kind !== "tube" && base.kind !== "ring" && base.kind !== "bentTube")) return false;
  return normalizeBentTubeInnerProfile(base.bentTubeInnerProfile) !== "none";
}

/** The Wall-System parts whose box canonicalizeShape keeps to the size they are built at (skadisBoxSize). */
const SKADIS_PLANNED_BOX_PARTS: ReadonlySet<string> = new Set(["board", "rail", "label", "bin", "cup", "edgeJoiner"]);

export function withHoleMode(shape: WorkplaneShape, hole: boolean, parentColor?: string): WorkplaneShape {
  const color = parentColor ?? shape.color;
  const children = shape.groupedShapes;
  const mixed = Boolean(children?.some(cutsAsHoleInGroup) && children?.some((child) => !child.hole));
  return {
    ...shape,
    hole,
    color,
    groupedShapes: children?.map((child) => withHoleMode(child, mixed ? Boolean(child.hole) : hole, parentColor)),
  };
}

export function mirrorSign(value?: boolean) {
  return value ? -1 : 1;
}

export function mirroredAxisCount(shape: WorkplaneShape) {
  return [shape.mirrorX, shape.mirrorY, shape.mirrorZ].filter(Boolean).length;
}

/**
 * A group's setting for resizing as it is kept (Discussion #526): "keepParts", or left out for the stretch every
 * group makes - "stretch" and anything unknown are left out too, so a group that stretches is saved as before.
 */
export function normalizeGroupResize(value: unknown): GroupResizeMode | undefined {
  return value === "keepParts" ? "keepParts" : undefined;
}

/** Bodies that are round across: their width and depth are one diameter, so they never become an oval. */
export function keepsRoundFootprint(shape: Pick<WorkplaneShape, "kind" | "gearType" | "gearProfile" | "eggParts" | "importedMesh" | "cadBrep" | "groupedShapes" | "lithophane" | "lithophaneStand">) {
  // A lithophane as a lamp and the base it stands on are as deep as they are wide, square ones too.
  if (shape.kind === "lithophane" || shape.kind === "lithophaneStand") {
    if (shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return false;
    return shape.kind === "lithophane" ? lithophaneIsLamp(normalizeLithophaneSettings(shape.lithophane).form) : normalizeLithophaneStandSettings(shape.lithophaneStand).form !== "bar";
  }
  // An egg in halves is as wide as both side by side; its box follows from its own size (eggFootprint). One an operation
  // turned into a body of its own keeps the box it is given.
  if (shape.kind === "egg") return !eggHasHalves(shape) && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
  // Ring gears, worms and worm wheels are drawn involute whatever profile is stored (gearToothProfile), so they stay round too.
  // A ratchet wheel has its own saw teeth whatever is stored, and its outline follows width and depth apart.
  if (shape.kind === "gear") return shape.gearType !== "rack" && shape.gearType !== "ratchet" && (shape.gearProfile === "involute" || shape.gearProfile === "round" || shape.gearType === "internal" || shape.gearType === "worm" || shape.gearType === "wormWheel");
  return shape.kind === "cylinder" || shape.kind === "star" || shape.kind === "knurl" || shape.kind === "hirth" || shape.kind === "pulley" || shape.kind === "bearing" || shape.kind === "finishingWasher";
}

/**
 * Bodies a size typed or pulled keeps round: those above, and the ones that are a circle with one diameter in their panel
 * but may be stored as an oval - a screw hole without its slot, a sector and a curved arrow. A stored oval opens as it is
 * and only the next size given to it alone makes it round, so this is asked where one body is sized and never in
 * canonicalizeShape. A mesh or exact body made of such a kind keeps the box it was given, unless it is round.
 */
export function staysRoundWhenSized(shape: WorkplaneShape): boolean {
  if (keepsRoundFootprint(shape)) return true;
  if (shape.groupedShapes?.length) return false;
  if ((shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape)) return true;
  const screwHole = shape.kind === "counterbore" || shape.kind === "countersink" || shape.kind === "doubleCountersink";
  const circle = (screwHole && !shape.screwHoleSlot) || shape.kind === "sector" || (shape.kind === "arrow" && shape.arrowStyle === "curved");
  return circle && ((!shape.importedMesh && !shape.cadBrep) || !isOvalFootprint(shape));
}

/** Whether a body's width and depth differ, though it may be of a kind that is round. */
export function isOvalFootprint(shape: Pick<WorkplaneShape, "width" | "depth" | "size">) {
  return Math.abs((shape.width ?? shape.size) - (shape.depth ?? shape.size)) > 1e-6;
}

/** Whether all that was done to a body is fillets and chamfers on its edges. */
export const onlyEdgesWorked = (shape: Pick<Partial<WorkplaneShape>, "edgeTreatments">) =>
  Boolean(shape.edgeTreatments?.length) && shape.edgeTreatments!.every(({ kind }) => kind === "fillet" || kind === "chamfer" || kind === "chamfillet");

/** A part whose size its geometry sets alone: no size handles, and another size does not stick. */
export function hasFixedSize(shape: (Pick<WorkplaneShape, "kind" | "skadisPart" | "braillePlate" | "importedMesh" | "cadBrep" | "groupedShapes"> & Partial<WorkplaneShape>) | null | undefined) {
  // A linear rail and its carriage are true to size; the rail's length is set in its panel. Bent, wrapped or textured they are none any more.
  if ((shape?.linearRail || shape?.linearCarriage) && !shapeHasShapeDeform(shape as WorkplaneShape) && !shape.cylinderWrap && !shape.surfaceTexture && (shape.edgeTreatments?.length ? onlyEdgesWorked(shape) : shape.groupedShapes?.length)) return true;
  if (shape?.kind === "braille" && shape.braillePlate === false && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) return true;
  return shape?.kind === "skadis" && (shape.skadisPart === "railPeg" || shape.skadisPart === "openGridSnap" || shape.skadisPart === "openGridConnector" || shape.skadisPart === "tClip" || shape.skadisPart === "tClipSeat" || shape.skadisPart === "snapPeg");
}

/**
 * Bodies that came out of canonicalizeShape: going through again gives them back as they are, so that the bodies a step
 * leaves alone stay the same objects and the view skips them. Nothing may be set on such a body afterwards, only on a copy.
 */
const canonicalShapes = new WeakSet<WorkplaneShape>();

export function canonicalizeShape(unrepaired: WorkplaneShape): WorkplaneShape {
  if (canonicalShapes.has(unrepaired)) return unrepaired;
  const shape = repairClampedMeshBase(unrepaired);
  const next: WorkplaneShape = {
    ...shape,
    rotation: cleanRotationDegrees(shape.rotation ?? 0),
    rotationX: cleanRotationDegrees(shape.rotationX ?? 0),
    rotationZ: cleanRotationDegrees(shape.rotationZ ?? 0),
    mirrorX: shape.mirrorX || undefined,
    mirrorY: shape.mirrorY || undefined,
    mirrorZ: shape.mirrorZ || undefined,
  };
  // The Roof (#1931) keeps its three sides and a corner on top, whatever else asks to change them.
  if (shape.kind === "polygon" && shape.polygonRoof) {
    next.sides = 3;
    next.polygonFlat = undefined;
  } else if (next.polygonRoof !== undefined) {
    next.polygonRoof = undefined;
  }
  // An egg's sides are a multiple of 4, whoever sets them.
  if (shape.kind === "egg" && shape.sides !== undefined) next.sides = normalizeEggSides(shape.sides);
  if (next.archPartPotUpright !== undefined) {
    next.archPartPotUpright = shape.kind === "archPart" && next.archPartPotUpright === true ? true : undefined;
  }
  if (next.eggV2 !== undefined) {
    next.eggV2 = shape.kind === "egg" && next.eggV2 === true ? true : undefined;
  }
  if (next.brickV2 !== undefined) {
    next.brickV2 = shape.kind === "brick" && next.brickV2 === true ? true : undefined;
  }
  // Of the building bricks only one of the free scale has a distance between studs of its own.
  if (next.brickPitch !== undefined) {
    next.brickPitch = shape.kind === "brick" ? brickSettings(next).brickPitch : undefined;
  }
  // Of the building bricks only a gear has a cross hole to turn.
  if (shape.kind === "brick" && next.boreRotation !== undefined) {
    next.boreRotation = brickSettings(next).boreRotation;
  }
  if (next.threadQualityAuto !== undefined) {
    next.threadQualityAuto = shape.kind === "thread" && typeof next.threadQualityAuto === "boolean" ? next.threadQualityAuto : undefined;
  }
  if (next.pulleyV2 !== undefined) {
    next.pulleyV2 = shape.kind === "pulley" && next.pulleyV2 === true ? true : undefined;
  }
  if (next.bearingV2 !== undefined) {
    next.bearingV2 = shape.kind === "bearing" && next.bearingV2 === true ? true : undefined;
  }
  if (next.platformV2 !== undefined) {
    next.platformV2 = shape.kind === "gratingPlatform" && next.platformV2 === true ? true : undefined;
  }
  if (shape.kind === "thread") {
    const footprint = threadFootprintPatch(next);
    Object.assign(next, footprint);
    next.size = resizedShapeSize(footprint.width, footprint.depth);
  }
  // A Gridfinity bin or baseplate is whole grid units, whatever set its box; a tray is clamped to its limits.
  if (shape.kind === "gridfinity") {
    // Padding is stored as the geometry reads it, 0 to 41 mm, so a saved project opens again whatever gave it (#455).
    for (const key of Object.values(GRIDFINITY_PADDING_KEYS)) if (typeof next[key] === "number") next[key] = normalizeGridfinityPadding(next[key]);
    for (const key of Object.values(GRIDFINITY_OVERHANG_KEYS)) if (typeof next[key] === "number") next[key] = normalizeGridfinityOverhang(next[key]);
    // The GridFlock puzzle's sides as the geometry reads them, its fit 0 to 1.
    if (next.gridfinityPuzzleSides !== undefined) next.gridfinityPuzzleSides = normalizeGridfinityPuzzleSides(next.gridfinityPuzzleSides);
    if (typeof next.gridfinityPuzzleFit === "number") next.gridfinityPuzzleFit = gridfinityPuzzleFit(next);
    // A padding strip's joins as the geometry reads them (Discussion #2236), on a baseplate alone.
    if (next.gridfinityStrip !== undefined) next.gridfinityStrip = normalizeGridfinityType(next.gridfinityType) === "baseplate" ? normalizeGridfinityStrip(next.gridfinityStrip) : undefined;
    if (typeof next.gridfinityOverhangChamfer === "number") next.gridfinityOverhangChamfer = Number.isFinite(next.gridfinityOverhangChamfer) ? Math.max(0, Math.round(next.gridfinityOverhangChamfer * 100) / 100) : 0;
    // A wall label's wedges at a whole step of 5 degrees (Discussion #2509), as their box is made.
    if (typeof next.gridfinityLabelWedgeAngle === "number") next.gridfinityLabelWedgeAngle = normalizeGridfinityLabelWedgeAngle(next.gridfinityLabelWedgeAngle);
    // A pull's height as the settings row stores it, none for 0 or anything but a number.
    for (const key of Object.values(GRIDFINITY_LABEL_WEDGE_PULL_KEYS)) if (next[key] !== undefined) next[key] = normalizeGridfinityLabelWedgePull(next[key]) || undefined;
    // The label catch's ridges as the geometry reads them (Discussion #2509), undefined, for the default, for anything but a number.
    for (const key of ["gridfinityLabelCatchShelf", "gridfinityLabelCatchWall"] as const) if (next[key] !== undefined) next[key] = normalizeGridfinityLabelCatchHeight(next[key]);
    // A wall label's own length and width as the geometry reads them (Discussion #2509), none for anything but a number.
    for (const key of Object.values(GRIDFINITY_LABEL_OUTSIDE_LENGTH_KEYS)) if (next[key] !== undefined) next[key] = normalizeGridfinityLabelOutsideLength(next[key]);
    for (const key of Object.values(GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS)) if (next[key] !== undefined) next[key] = normalizeGridfinityLabelOutsideWidth(next[key]);
    const footprint = gridfinityFootprintPatch(next);
    Object.assign(next, footprint);
    next.size = resizedShapeSize(footprint.width, footprint.depth);
  }
  // The Wall-System's Slot Peg and openGrid Snap have one size each, whatever asks for another, an openGrid Board is as
  // large as its whole cells and as thick as its kind (Discussion #2492), a T-Clip as its kind and its board, its
  // seat in one size (Discussion #2482), and a snap peg as its arm, its board and the room ask (Discussion #2921).
  const fixedSize = shape.kind === "skadis" ? skadisFixedSize(next) : null;
  if (fixedSize) Object.assign(next, { ...fixedSize, size: resizedShapeSize(fixedSize.width, fixedSize.depth) });
  // The Nordic Joiner (PR #2551) is built no smaller than its least size and its board plus the least plate: its box says
  // so too, or the selection frame, footprint, align and read_scene would differ from the mesh after a grip drag.
  if (shape.kind === "skadis" && normalizeSkadisPart(next.skadisPart) === "joiner" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const width = Math.max(MIN_SKADIS_JOINER, next.width);
    const depth = Math.max(normalizeSkadisBoard(next.skadisBoard) + MIN_SKADIS_JOINER_PLATE, next.depth);
    if (width !== next.width || depth !== next.depth) Object.assign(next, { width, depth, size: resizedShapeSize(width, depth) });
    next.height = Math.max(MIN_SKADIS_JOINER, next.height);
  }
  // The other Wall-System parts are built no smaller than their least sizes either (the board 30 x 30, the rail, label,
  // bin and cup): the box says so too, or a board scaled to 5 mm high turned round 2.5 mm while its mesh stood 30 mm
  // high and went under the plate (Antigravity round 34). The board keeps the depth it was given (skadisBoxSize). The
  // hook is measured by its own plan (plate, hooks and arm), not this one, and is left as it was.
  if (shape.kind === "skadis" && SKADIS_PLANNED_BOX_PARTS.has(normalizeSkadisPart(next.skadisPart)) && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const box = skadisBoxSize(next);
    const depth = next.depth ?? next.width;
    // Only where the least size holds it: a sum of the plan's own (the hook's depth) may differ in the last digit.
    const grows = (wanted: number, given: number) => wanted > given + 1e-9 || wanted < given - 1e-9;
    if (grows(box.width, next.width) || grows(box.depth, depth)) Object.assign(next, { width: box.width, depth: box.depth, size: resizedShapeSize(box.width, box.depth) });
    if (grows(box.height, next.height)) next.height = box.height;
  }
  // A hook, bin or cup with the snap lock (Discussion #2921) is built no smaller than its tongue needs, so its box says so too.
  if (shape.kind === "skadis" && skadisHasSnapLock(next) && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const box = skadisSnapLockBox({ ...next, depth: next.depth ?? next.width });
    const width = box.width > next.width + 1e-9 ? box.width : next.width;
    const depth = box.depth > (next.depth ?? next.width) + 1e-9 ? box.depth : next.depth ?? next.width;
    if (width !== next.width || depth !== (next.depth ?? next.width)) Object.assign(next, { width, depth, size: resizedShapeSize(width, depth) });
    if (box.height > next.height + 1e-9) next.height = box.height;
  }
  // A GT2 pulley (Discussion #1319): the teeth, the belt width, the flanges and the hub set its box.
  if (shape.kind === "pulley") Object.assign(next, pulleyFootprint(next));
  // A print-in-place bearing (Discussion #2894): outer diameter and axial width set its box.
  if (shape.kind === "bearing") {
    const box = bearingFootprint(next);
    Object.assign(next, box, { size: box.width });
  }
  // An egg (Discussion #3018): its own width and height set its box, whole or in halves.
  if (isParametricEgg(shape)) {
    const box = eggFootprint(next);
    const size = eggSize(next);
    Object.assign(next, box, { size: Math.max(box.width, box.depth), eggWidth: size.width, eggHeight: size.height });
  }
  // A house roof (Discussion #2924) fills its box: after a handle or a typed size its pitches are what the box gives.
  if (shape.kind === "houseRoof" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    Object.assign(next, houseRoofFittedPitches(next, { width: shapeWidth(next), depth: shapeDepth(next), height: next.height }));
  }
  // A pipe clamp (Discussion #2523): its box is always the clamp's own width, depth and minimum-clamped height.
  if (shape.kind === "pipeClamp" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const clamp = pipeClampPlan(next);
    next.width = clamp.width;
    next.depth = clamp.depth;
    next.height = clamp.height;
    next.size = resizedShapeSize(clamp.width, clamp.depth);
    if (clamp.parts === "strap" && next.pipeClampDiameter2) next.pipeClampDiameter2 = 0;
  }
  // Braille (ISO 17049, Discussion #2908): its box always follows its text, dot settings, margin, explicit plate width/depth and plate thickness.
  if (shape.kind === "braille" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const box = brailleNaturalSize(next);
    next.width = box.width;
    next.depth = box.depth;
    next.height = box.height;
    next.size = resizedShapeSize(box.width, box.depth);
  }
  // A turning knob (Discussion #3116): its box always follows its resolved grip, collar and centre plan.
  if (shape.kind === "turningKnob" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const knob = turningKnobPlan(turningKnobFieldsOf(next));
    next.width = knob.width;
    next.depth = knob.depth;
    next.height = knob.totalHeight;
    next.size = resizedShapeSize(knob.width, knob.depth);
  }
  // A shelf connector (Discussion #3181): its box always matches its resolved arms, walls, base and grip depth.
  if (shape.kind === "shelfConnector" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const sc = shelfConnectorPlan(shelfConnectorFieldsOf(next));
    next.width = sc.width;
    next.depth = sc.depth;
    next.height = sc.totalHeight;
    next.size = resizedShapeSize(sc.width, sc.depth);
  }
  // A pipe fitting (Discussion #3212): its box always matches its resolved ends, bend/junction, and outer radii.
  if (shape.kind === "pipeFitting" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const pf = pipeFittingPlan(pipeFittingFieldsOf(next));
    next.width = pf.width;
    next.depth = pf.depth;
    next.height = pf.height;
    next.size = resizedShapeSize(pf.width, pf.depth);
  }
  // A lithophane (Discussion #2976): its width and height are the picture's, how far it reaches from front to back follows
  // from its form and thickness, so pulling it larger never makes the plate thicker. A stand always has room for its slot.
  if ((shape.kind === "lithophane" || shape.kind === "lithophaneStand") && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    const box = shape.kind === "lithophane" ? lithophaneBox(next) : lithophaneStandBox(next);
    Object.assign(next, box, { size: resizedShapeSize(box.width, box.depth) });
  }
  // A cylinder's cross-section must always stay circular - width is
  // authoritative, depth follows. This is the single enforcement point: every
  // creation, edit and project load runs through canonicalizeShape.
  // A gear set by module too, involute or round: its size is its module, the same both ways (#201) -
  // except the rack, a bar whose depth is its own. A Hirth joint interlocks only when it is round (#1016).
  // A pulley is in the list too; pulleyFootprint above has already made its width and depth one.
  if (keepsRoundFootprint(shape) && next.width !== next.depth) {
    next.depth = next.width;
    next.size = next.width;
  }
  // A torus keeps its tube once it has one; a torus from before #981 takes the one it showed, its height (#981).
  if (shape.kind === "torus" && next.torusTubeRatio === undefined) {
    next.torusTubeRatio = torusTubeRatio(next);
  }
  if (shape.groupedShapes) {
    next.groupedShapes = canonicalGroupedShapes(shape.groupedShapes);
  }
  if ("groupResize" in shape) {
    const groupResize = normalizeGroupResize(shape.groupResize);
    if (groupResize) next.groupResize = groupResize;
    else delete next.groupResize;
  }
  // Only a hull keeps its parts' holes, and only when told to: false is the same as left out.
  if (next.hullKeepHoles !== true || next.groupOperation !== "hull") delete next.hullKeepHoles;
  if (next.sketchLoftSmooth !== true || next.groupOperation !== "loft") delete next.sketchLoftSmooth;
  if (next.groupOperation !== "blend") {
    delete next.blendRadius;
    delete next.blendDetail;
  }
  if (shape.sketchRevolve) {
    next.sketchRevolve = {
      startAngle: shape.sketchRevolve.startAngle,
      sweepAngle: shape.sketchRevolve.sweepAngle,
      sides: shape.sketchRevolve.sides,
      quality: shape.sketchRevolve.quality,
      ...(shape.sketchRevolve.pitch ? { pitch: shape.sketchRevolve.pitch } : {}),
      // Kept with the body, or a revolve set smoother came back as standard in its panel and lost it on saving (Discussion #1426).
      ...(shape.sketchRevolve.smoothness === "fine" || shape.sketchRevolve.smoothness === "extraFine" ? { smoothness: shape.sketchRevolve.smoothness } : {}),
    };
  }
  if (shape.edgeTreatmentHistory) {
    next.edgeTreatmentHistory = canonicalEdgeTreatmentHistory(shape.edgeTreatmentHistory);
  }
  canonicalShapes.add(next);
  return next;
}

const canonicalGroupParts = new WeakMap<readonly WorkplaneShape[], WorkplaneShape[]>();

/**
 * A group's parts canonicalized once (Issue #1875). Moving a group, or moving something else in the design, keeps the
 * group's array of parts, and handing back the same canonical array each time is what lets the view keep what it has
 * built from it: the view tells a group in its parts' colours by this array (shapeGeometrySignature) and keeps the
 * coloured mesh under it (getPartColoredMeshGeometry). Every step of the history canonicalizes the whole design, and a
 * new array for every group each time made every arrow key, every Undo and every Redo build all Multicolor groups of
 * the design again, not only what had moved - seconds in a large design, while a mouse drag, which hands the bodies it
 * does not touch on as they are, stayed quick. A group whose parts change gets a new array from whoever changes them,
 * and with it a new canonical one.
 */
function canonicalGroupedShapes(parts: readonly WorkplaneShape[]): WorkplaneShape[] {
  const cached = canonicalGroupParts.get(parts);
  if (cached) return cached;
  const next = parts.map(canonicalizeShape);
  canonicalGroupParts.set(parts, next);
  canonicalGroupParts.set(next, next);
  return next;
}

const canonicalEdgeTreatmentHistories = new WeakMap<readonly EdgeTreatmentHistoryEntry[], EdgeTreatmentHistoryEntry[]>();

/**
 * A body's edge history canonicalized once (#1042). Moving a body keeps its history array, and handing back the same
 * array keeps the fingerprint cache in editorHistory.ts hitting; a new one each time made every step hash all the
 * stored bodies and meshes of the history again, a quarter of a second for each arrow key on a chamfered group.
 */
function canonicalEdgeTreatmentHistory(history: readonly EdgeTreatmentHistoryEntry[]): EdgeTreatmentHistoryEntry[] {
  const cached = canonicalEdgeTreatmentHistories.get(history);
  if (cached) return cached;
  const next = history.map((entry) => ({
    ...entry,
    before: canonicalizeShape(entry.before),
  }));
  const signature = resourceSignatureCache.get(history);
  if (signature && !resourceSignatureCache.has(next)) resourceSignatureCache.set(next, signature);
  canonicalEdgeTreatmentHistories.set(history, next);
  canonicalEdgeTreatmentHistories.set(next, next);
  return next;
}

/** Two revolve settings alike: canonicalizeShape builds the object anew each time, so an unchanged revolve is not the same object. */
function sketchRevolveEqual(a: WorkplaneShape["sketchRevolve"], b: WorkplaneShape["sketchRevolve"]) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.startAngle === b.startAngle && a.sweepAngle === b.sweepAngle && a.sides === b.sides && a.quality === b.quality
    && (a.pitch || 0) === (b.pitch || 0) && (a.smoothness ?? "standard") === (b.smoothness ?? "standard");
}

/** Two strokes (#154/#215/#3115) with the same width, position, side, corners and ends. */
export function sketchStrokesEqual(a: SketchStroke | undefined, b: SketchStroke | undefined) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.width === b.width && a.align === b.align && a.join === b.join && a.cap === b.cap && (a.edge ?? 0) === (b.edge ?? 0) && (a.side ?? null) === (b.side ?? null);
}

/** Two lists of numbers that hold the same values (a missing list equals only a missing one). */
function sameNumberList(a: readonly number[] | undefined, b: readonly number[] | undefined) {
  if (!a || !b) return a === b;
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/** Whether two bodies hold the very same values in the fields they have; a field set to undefined counts as one not there. */
function sameFieldValues(a: WorkplaneShape, b: WorkplaneShape) {
  const left = a as unknown as Record<string, unknown>;
  const right = b as unknown as Record<string, unknown>;
  for (const key in left) if (left[key] !== right[key]) return false;
  for (const key in right) if (right[key] !== undefined && !(key in left)) return false;
  return true;
}

export function workplaneShapesEqual(a: WorkplaneShape, b: WorkplaneShape) {
  // A body has some thirty of the fields below. Every pointer move that changes nothing, as on the grid, asked for all of them.
  if (sameFieldValues(a, b)) return true;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.kind === b.kind &&
    a.color === b.color &&
    a.hole === b.hole &&
    a.x === b.x &&
    a.z === b.z &&
    a.elevation === b.elevation &&
    a.size === b.size &&
    a.width === b.width &&
    a.depth === b.depth &&
    a.height === b.height &&
    a.rotation === b.rotation &&
    a.rotationX === b.rotationX &&
    a.rotationZ === b.rotationZ &&
    a.mirrorX === b.mirrorX &&
    a.mirrorY === b.mirrorY &&
    a.mirrorZ === b.mirrorZ &&
    a.radius === b.radius &&
    a.steps === b.steps &&
    a.sides === b.sides &&
    a.bevel === b.bevel &&
    a.segments === b.segments &&
    a.topRadius === b.topRadius &&
    a.curvedConeTop === b.curvedConeTop &&
    a.curvedConeBend === b.curvedConeBend &&
    a.trapezohedronTopFlat === b.trapezohedronTopFlat &&
    a.trapezohedronBottomFlat === b.trapezohedronBottomFlat &&
    a.shapedTop === b.shapedTop &&
    a.shapedBottom === b.shapedBottom &&
    a.shapedBottomMode === b.shapedBottomMode &&
    a.shapedTopRim === b.shapedTopRim &&
    a.shapedBottomRim === b.shapedBottomRim &&
    a.shapedWall === b.shapedWall &&
    a.shapedSide === b.shapedSide &&
    a.shapedWidest === b.shapedWidest &&
    a.shapedFullness === b.shapedFullness &&
    a.turningKnobGrip === b.turningKnobGrip &&
    a.turningKnobDiameter === b.turningKnobDiameter &&
    a.turningKnobLobes === b.turningKnobLobes &&
    a.turningKnobNotchDepth === b.turningKnobNotchDepth &&
    a.turningKnobTipRadius === b.turningKnobTipRadius &&
    a.turningKnobLength === b.turningKnobLength &&
    a.turningKnobHubDiameter === b.turningKnobHubDiameter &&
    a.turningKnobArmWidth === b.turningKnobArmWidth &&
    a.turningKnobArmTipWidth === b.turningKnobArmTipWidth &&
    a.turningKnobFlutes === b.turningKnobFlutes &&
    a.turningKnobFluteDepth === b.turningKnobFluteDepth &&
    a.turningKnobCollarHeight === b.turningKnobCollarHeight &&
    a.turningKnobCollarDiameter === b.turningKnobCollarDiameter &&
    a.turningKnobChamfer === b.turningKnobChamfer &&
    a.turningKnobCenter === b.turningKnobCenter &&
    a.turningKnobHexSize === b.turningKnobHexSize &&
    a.turningKnobHexAcrossFlats === b.turningKnobHexAcrossFlats &&
    a.turningKnobHexHoleDiameter === b.turningKnobHexHoleDiameter &&
    a.turningKnobPocketDepth === b.turningKnobPocketDepth &&
    a.turningKnobPocketSide === b.turningKnobPocketSide &&
    a.turningKnobPocketRoom === b.turningKnobPocketRoom &&
    a.turningKnobInsertSize === b.turningKnobInsertSize &&
    a.turningKnobInsertDiameter === b.turningKnobInsertDiameter &&
    a.turningKnobInsertLength === b.turningKnobInsertLength &&
    a.turningKnobHoleDepth === b.turningKnobHoleDepth &&
    a.shelfConnectorType === b.shelfConnectorType &&
    a.shelfConnectorBoardThickness === b.shelfConnectorBoardThickness &&
    a.shelfConnectorPerArm === b.shelfConnectorPerArm &&
    a.shelfConnectorBoardRight === b.shelfConnectorBoardRight &&
    a.shelfConnectorBoardLeft === b.shelfConnectorBoardLeft &&
    a.shelfConnectorBoardFront === b.shelfConnectorBoardFront &&
    a.shelfConnectorBoardBack === b.shelfConnectorBoardBack &&
    a.shelfConnectorBoardBottom === b.shelfConnectorBoardBottom &&
    a.shelfConnectorBoardSide === b.shelfConnectorBoardSide &&
    a.shelfConnectorAlign === b.shelfConnectorAlign &&
    a.shelfConnectorClearance === b.shelfConnectorClearance &&
    a.shelfConnectorArmLength === b.shelfConnectorArmLength &&
    a.shelfConnectorGripDepth === b.shelfConnectorGripDepth &&
    a.shelfConnectorWall === b.shelfConnectorWall &&
    a.shelfConnectorBase === b.shelfConnectorBase &&
    a.shelfConnectorBrace === b.shelfConnectorBrace &&
    a.shelfConnectorBraceSize === b.shelfConnectorBraceSize &&
    a.shelfConnectorBaseScrews === b.shelfConnectorBaseScrews &&
    a.shelfConnectorSideScrews === b.shelfConnectorSideScrews &&
    a.shelfConnectorCountersinkInside === b.shelfConnectorCountersinkInside &&
    a.shelfConnectorScrewHole === b.shelfConnectorScrewHole &&
    a.shelfConnectorScrewHead === b.shelfConnectorScrewHead &&
    a.shelfConnectorStandOnCorner === b.shelfConnectorStandOnCorner &&
    a.pipeFittingType === b.pipeFittingType &&
    Boolean(a.pipeFittingCurvedBranch) === Boolean(b.pipeFittingCurvedBranch) &&
    a.pipeFittingAngle === b.pipeFittingAngle &&
    a.pipeFittingBendRadius === b.pipeFittingBendRadius &&
    a.pipeFittingMiddleLength === b.pipeFittingMiddleLength &&
    a.pipeFittingWall === b.pipeFittingWall &&
    a.pipeFittingClearance === b.pipeFittingClearance &&
    a.pipeFittingEndAConnection === b.pipeFittingEndAConnection &&
    a.pipeFittingEndADiameter === b.pipeFittingEndADiameter &&
    a.pipeFittingEndALength === b.pipeFittingEndALength &&
    a.pipeFittingEndACentre === b.pipeFittingEndACentre &&
    a.pipeFittingEndBConnection === b.pipeFittingEndBConnection &&
    a.pipeFittingEndBDiameter === b.pipeFittingEndBDiameter &&
    a.pipeFittingEndBLength === b.pipeFittingEndBLength &&
    a.pipeFittingEndBCentre === b.pipeFittingEndBCentre &&
    a.pipeFittingEndCConnection === b.pipeFittingEndCConnection &&
    a.pipeFittingEndCDiameter === b.pipeFittingEndCDiameter &&
    a.pipeFittingEndCLength === b.pipeFittingEndCLength &&
    a.pipeFittingEndDConnection === b.pipeFittingEndDConnection &&
    a.pipeFittingEndDDiameter === b.pipeFittingEndDDiameter &&
    a.pipeFittingEndDLength === b.pipeFittingEndDLength &&
    a.arrowStyle === b.arrowStyle &&
    a.arrowShaft === b.arrowShaft &&
    a.arrowHead === b.arrowHead &&
    a.arrowHeadWidth === b.arrowHeadWidth &&
    a.arrowAngle === b.arrowAngle &&
    a.arrowDouble === b.arrowDouble &&
    a.arrowReverse === b.arrowReverse &&
    a.keyholeShank === b.keyholeShank &&
    a.keyholeLip === b.keyholeLip &&
    a.headCrown === b.headCrown &&
    a.headJaw === b.headJaw &&
    a.headNeck === b.headNeck &&
    a.headTop === b.headTop &&
    a.headNeckStraight === b.headNeckStraight &&
    a.eggParts === b.eggParts &&
    a.eggWidth === b.eggWidth &&
    a.eggHeight === b.eggHeight &&
    a.eggWidest === b.eggWidest &&
    a.eggBase === b.eggBase &&
    a.eggHole === b.eggHole &&
    a.eggWall === b.eggWall &&
    a.eggPointedCeiling === b.eggPointedCeiling &&
    a.eggGap === b.eggGap &&
    a.eggNeck === b.eggNeck &&
    a.eggPitch === b.eggPitch &&
    a.eggBead === b.eggBead &&
    a.eggOpenWall === b.eggOpenWall &&
    a.eggOpenWallCell === b.eggOpenWallCell &&
    a.eggOpenWallWeb === b.eggOpenWallWeb &&
    a.eggOpenWallSeed === b.eggOpenWallSeed &&
    a.eggOpenWallSupportFree === b.eggOpenWallSupportFree &&
    a.eggV2 === b.eggV2 &&
    a.eggTeeth === b.eggTeeth &&
    a.eggToothHeight === b.eggToothHeight &&
    a.eggCrackAt === b.eggCrackAt &&
    a.eggCrackWidth === b.eggCrackWidth &&
    a.eggCrackDepth === b.eggCrackDepth &&
    a.screwBossFastener === b.screwBossFastener &&
    a.screwBossSize === b.screwBossSize &&
    a.screwBossHole === b.screwBossHole &&
    a.screwBossHoleDepth === b.screwBossHoleDepth &&
    a.screwBossDiameter === b.screwBossDiameter &&
    a.screwBossGussets === b.screwBossGussets &&
    a.screwBossGussetHeight === b.screwBossGussetHeight &&
    a.screwBossGussetThickness === b.screwBossGussetThickness &&
    a.snapFitPart === b.snapFitPart &&
    a.snapFitThickness === b.snapFitThickness &&
    a.snapFitUndercut === b.snapFitUndercut &&
    a.snapFitClearance === b.snapFitClearance &&
    a.snapFitLeadAngle === b.snapFitLeadAngle &&
    a.snapFitRetainAngle === b.snapFitRetainAngle &&
    a.snapFitFoot === b.snapFitFoot &&
    a.latchPart === b.latchPart &&
    a.latchWidth === b.latchWidth &&
    a.latchGrip === b.latchGrip &&
    a.latchSpacing === b.latchSpacing &&
    a.latchPinsFitBox === b.latchPinsFitBox &&
    a.ribStyle === b.ribStyle &&
    a.ribTop === b.ribTop &&
    a.ribFoot === b.ribFoot &&
    a.ribThickness === b.ribThickness &&
    a.ribFootThickness === b.ribFootThickness &&
    a.ribFootShape === b.ribFootShape &&
    a.baseRadius === b.baseRadius &&
    a.topWidth === b.topWidth &&
    a.topDepth === b.topDepth &&
    Boolean(a.pyramidCentred) === Boolean(b.pyramidCentred) &&
    a.taperTopWidth === b.taperTopWidth &&
    a.taperTopDepth === b.taperTopDepth &&
    a.taperBottomWidth === b.taperBottomWidth &&
    a.taperBottomDepth === b.taperBottomDepth &&
    a.taperTopScale === b.taperTopScale &&
    a.taperBottomScale === b.taperBottomScale &&
    a.taperKeepProportions === b.taperKeepProportions &&
    a.taperAngleWidth === b.taperAngleWidth &&
    a.taperAngleDepth === b.taperAngleDepth &&
    a.extrudeTwist === b.extrudeTwist &&
    a.extrudeTopOffsetX === b.extrudeTopOffsetX &&
    a.extrudeTopOffsetZ === b.extrudeTopOffsetZ &&
    a.slopeEnd === b.slopeEnd &&
    a.slopeSide === b.slopeSide &&
    a.slopeCurve === b.slopeCurve &&
    a.slopeFrom === b.slopeFrom &&
    a.sideDrop === b.sideDrop &&
    a.sideCurve === b.sideCurve &&
    a.narrowEnd === b.narrowEnd &&
    a.narrowSide === b.narrowSide &&
    a.narrowCurve === b.narrowCurve &&
    a.narrowStart === b.narrowStart &&
    a.narrowBoth === b.narrowBoth &&
    a.teeth === b.teeth &&
    a.toothSize === b.toothSize &&
    a.toothWidth === b.toothWidth &&
    a.centerHoleSize === b.centerHoleSize &&
    a.boreForm === b.boreForm &&
    a.boreFlat === b.boreFlat &&
    a.boreTeeth === b.boreTeeth &&
    a.boreKeyWidth === b.boreKeyWidth &&
    a.boreClearance === b.boreClearance &&
    a.boreRotation === b.boreRotation &&
    a.hirthSteepFlank === b.hirthSteepFlank &&
    a.hirthReverse === b.hirthReverse &&
    pattiesSettingsEqual(a.patties, b.patties) &&
    a.pulleyGroove === b.pulleyGroove &&
    a.pulleyDiameter === b.pulleyDiameter &&
    a.pulleyGrooveAngle === b.pulleyGrooveAngle &&
    a.pulleyGrooveDepth === b.pulleyGrooveDepth &&
    a.pulleyGrooveWidth === b.pulleyGrooveWidth &&
    a.pulleyRopeDiameter === b.pulleyRopeDiameter &&
    a.pulleyThrustRing === b.pulleyThrustRing &&
    a.pulleyThrustRingHeight === b.pulleyThrustRingHeight &&
    a.pulleyThrustRingDiameter === b.pulleyThrustRingDiameter &&
    a.pulleyBearing === b.pulleyBearing &&
    a.pulleyBearingCount === b.pulleyBearingCount &&
    a.pulleyBeltWidth === b.pulleyBeltWidth &&
    a.pulleyFlange === b.pulleyFlange &&
    a.pulleyFlangeRise === b.pulleyFlangeRise &&
    a.pulleyHubHeight === b.pulleyHubHeight &&
    a.pulleyHubDiameter === b.pulleyHubDiameter &&
    a.pulleyV2 === b.pulleyV2 &&
    a.bearingBore === b.bearingBore &&
    a.bearingOuterDiameter === b.bearingOuterDiameter &&
    a.bearingWidth === b.bearingWidth &&
    a.bearingClearance === b.bearingClearance &&
    a.bearingRidgeDepth === b.bearingRidgeDepth &&
    a.bearingV2 === b.bearingV2 &&
    a.gearType === b.gearType &&
    a.helixAngle === b.helixAngle &&
    a.bevelHelixAngle === b.bevelHelixAngle &&
    a.ringRackHelixAngle === b.ringRackHelixAngle &&
    a.ringRackHerringbone === b.ringRackHerringbone &&
    a.helixQuality === b.helixQuality &&
    a.gearProfile === b.gearProfile &&
    a.gearPressureAngle === b.gearPressureAngle &&
    a.gearBacklash === b.gearBacklash &&
    a.gearRim === b.gearRim &&
    a.wormStarts === b.wormStarts &&
    a.wormDiameterFactor === b.wormDiameterFactor &&
    a.wormHand === b.wormHand &&
    a.wormThroated === b.wormThroated &&
    a.ratchetToothDepth === b.ratchetToothDepth &&
    a.ratchetDirection === b.ratchetDirection &&
    a.threadRole === b.threadRole &&
    a.threadHead === b.threadHead &&
    a.threadHand === b.threadHand &&
    a.threadProfile === b.threadProfile &&
    a.threadTaper === b.threadTaper &&
    a.threadDiameter === b.threadDiameter &&
    a.threadPitch === b.threadPitch &&
    a.threadClearance === b.threadClearance &&
    a.threadBoltClearance === b.threadBoltClearance &&
    a.threadAxialClearance === b.threadAxialClearance &&
    a.threadStarts === b.threadStarts &&
    a.threadStartAngle === b.threadStartAngle &&
    a.threadDepth === b.threadDepth &&
    a.threadFlankAngle === b.threadFlankAngle &&
    a.threadQuality === b.threadQuality &&
    a.threadQualityAuto === b.threadQualityAuto &&
    a.threadHeadHeight === b.threadHeadHeight &&
    a.threadChamfer === b.threadChamfer &&
    a.threadChamferBottom === b.threadChamferBottom &&
    a.threadHeadChamfer === b.threadHeadChamfer &&
    a.threadHeadDiameter === b.threadHeadDiameter &&
    a.threadNutSize === b.threadNutSize &&
    a.threadWingWidth === b.threadWingWidth &&
    a.threadKnobLobes === b.threadKnobLobes &&
    a.threadKnobNotch === b.threadKnobNotch &&
    a.threadDrive === b.threadDrive &&
    a.threadDriveSize === b.threadDriveSize &&
    a.threadDriveDepth === b.threadDriveDepth &&
    a.threadCollarHeight === b.threadCollarHeight &&
    a.threadCollarDiameter === b.threadCollarDiameter &&
    a.parametricSource?.kind === b.parametricSource?.kind &&
    a.parametricSource?.rotation === b.parametricSource?.rotation &&
    a.parametricSource?.rotationX === b.parametricSource?.rotationX &&
    a.parametricSource?.rotationZ === b.parametricSource?.rotationZ &&
    a.parametricSource?.width === b.parametricSource?.width &&
    a.parametricSource?.height === b.parametricSource?.height &&
    a.parametricSource?.depth === b.parametricSource?.depth &&
    a.springTurns === b.springTurns &&
    a.springWire === b.springWire &&
    a.springHand === b.springHand &&
    a.springQuality === b.springQuality &&
    a.springForm === b.springForm &&
    a.springPattern === b.springPattern &&
    a.springEnds === b.springEnds &&
    a.springInner === b.springInner &&
    a.starPoints === b.starPoints &&
    a.starInnerSize === b.starInnerSize &&
    a.starOuterFillet === b.starOuterFillet &&
    a.starInnerFillet === b.starInnerFillet &&
    a.starQuality === b.starQuality &&
    a.heartTipFillet === b.heartTipFillet &&
    a.heartQuality === b.heartQuality &&
    Boolean(a.heartTipFront) === Boolean(b.heartTipFront) &&
    a.crescentThickness === b.crescentThickness &&
    a.crescentTipFillet === b.crescentTipFillet &&
    a.crescentQuality === b.crescentQuality &&
    a.sectorAngle === b.sectorAngle &&
    a.sectorInnerDiameter === b.sectorInnerDiameter &&
    a.sectorEndRadius === b.sectorEndRadius &&
    a.honeycombCellSize === b.honeycombCellSize &&
    a.honeycombWallThickness === b.honeycombWallThickness &&
    a.honeycombFrameWidth === b.honeycombFrameWidth &&
    a.hingeKnuckles === b.hingeKnuckles &&
    a.hingeKnuckleWidth === b.hingeKnuckleWidth &&
    a.tubeBoreHole === b.tubeBoreHole &&
    a.bellEnd === b.bellEnd &&
    a.bellDepth === b.bellDepth &&
    a.bellClearance === b.bellClearance &&
    a.channelDovetail === b.channelDovetail &&
    a.channelDovetailGap === b.channelDovetailGap &&
    a.channelBranch === b.channelBranch &&
    a.channelBranchLength === b.channelBranchLength &&
    (a.bellCut === b.bellCut || (Boolean(a.bellCut) && Boolean(b.bellCut) && a.bellCut!.end === b.bellCut!.end && a.bellCut!.pipeRadius === b.bellCut!.pipeRadius && a.bellCut!.bellRadius === b.bellCut!.bellRadius && a.bellCut!.coneStart === b.bellCut!.coneStart && a.bellCut!.coneEnd === b.bellCut!.coneEnd)) &&
    a.tClipSeatWall === b.tClipSeatWall &&
    a.washer === b.washer &&
    a.hingeStyle === b.hingeStyle &&
    a.hingeConeSize === b.hingeConeSize &&
    a.hingeSnapGrip === b.hingeSnapGrip &&
    a.hingeTeardrop === b.hingeTeardrop &&
    a.hingePinTight === b.hingePinTight &&
    a.hingePinDiameter === b.hingePinDiameter &&
    a.hingeLeafThickness === b.hingeLeafThickness &&
    a.hingeClearance === b.hingeClearance &&
    a.hingePinless === b.hingePinless &&
    a.hingeAngle === b.hingeAngle &&
    a.hingeScrewHoles === b.hingeScrewHoles &&
    a.hingeScrewDiameter === b.hingeScrewDiameter &&
    a.hingeScrewSpacing === b.hingeScrewSpacing &&
    a.hingeScrewAcross === b.hingeScrewAcross &&
    a.hingeScrewCountersink === b.hingeScrewCountersink &&
    a.hingeCornerRadius === b.hingeCornerRadius &&
    a.hingeLeafStyle === b.hingeLeafStyle &&
    a.hingeScrewHead === b.hingeScrewHead &&
    a.hingeNutWidth === b.hingeNutWidth &&
    a.gridfinityType === b.gridfinityType &&
    a.gridfinityLip === b.gridfinityLip &&
    a.gridfinityMagnets === b.gridfinityMagnets &&
    a.gridfinityMagnetDiameter === b.gridfinityMagnetDiameter &&
    a.gridfinityMagnetHeight === b.gridfinityMagnetHeight &&
    a.gridfinityMagnetGap === b.gridfinityMagnetGap &&
    a.gridfinityMagnetShape === b.gridfinityMagnetShape &&
    a.gridfinityHalfGrid === b.gridfinityHalfGrid &&
    a.gridfinityHalfAtEdge === b.gridfinityHalfAtEdge &&
    a.gridfinityHalfAtEdgeX === b.gridfinityHalfAtEdgeX &&
    a.gridfinityHalfAtEdgeZ === b.gridfinityHalfAtEdgeZ &&
    a.gridfinityLargePlate === b.gridfinityLargePlate &&
    a.gridfinitySwallowtail === b.gridfinitySwallowtail &&
    a.gridfinityClipNotches === b.gridfinityClipNotches &&
    a.gridfinityHalfCells === b.gridfinityHalfCells &&
    a.gridfinityPuzzle === b.gridfinityPuzzle &&
    (a.gridfinityPuzzleSides === undefined) === (b.gridfinityPuzzleSides === undefined) && (a.gridfinityPuzzleSides ?? []).join() === (b.gridfinityPuzzleSides ?? []).join() &&
    a.gridfinityPuzzleFit === b.gridfinityPuzzleFit &&
    gridfinityStripsEqual(a.gridfinityStrip, b.gridfinityStrip) &&
    a.gridfinityClipCount === b.gridfinityClipCount &&
    a.gridfinitySwallowtailClearance === b.gridfinitySwallowtailClearance &&
    a.gridfinitySwallowtailCorners === b.gridfinitySwallowtailCorners &&
    a.gridfinityTrayRim === b.gridfinityTrayRim &&
    a.gridfinityLabelBack === b.gridfinityLabelBack &&
    a.gridfinityLabelFront === b.gridfinityLabelFront &&
    a.gridfinityLabelLeft === b.gridfinityLabelLeft &&
    a.gridfinityLabelRight === b.gridfinityLabelRight &&
    a.gridfinityLabelBackWidth === b.gridfinityLabelBackWidth &&
    a.gridfinityLabelBackLength === b.gridfinityLabelBackLength &&
    a.gridfinityLabelBackOffset === b.gridfinityLabelBackOffset &&
    a.gridfinityLabelFrontWidth === b.gridfinityLabelFrontWidth &&
    a.gridfinityLabelFrontLength === b.gridfinityLabelFrontLength &&
    a.gridfinityLabelFrontOffset === b.gridfinityLabelFrontOffset &&
    a.gridfinityLabelLeftWidth === b.gridfinityLabelLeftWidth &&
    a.gridfinityLabelLeftLength === b.gridfinityLabelLeftLength &&
    a.gridfinityLabelLeftOffset === b.gridfinityLabelLeftOffset &&
    a.gridfinityLabelRightWidth === b.gridfinityLabelRightWidth &&
    a.gridfinityLabelRightLength === b.gridfinityLabelRightLength &&
    a.gridfinityLabelRightOffset === b.gridfinityLabelRightOffset &&
    a.gridfinityLabelCorner === b.gridfinityLabelCorner &&
    a.gridfinityLabelCornerSize === b.gridfinityLabelCornerSize &&
    a.gridfinityLabelSwap === b.gridfinityLabelSwap &&
    a.gridfinityLabelCatch === b.gridfinityLabelCatch &&
    a.gridfinityLabelCatchShelf === b.gridfinityLabelCatchShelf &&
    a.gridfinityLabelCatchWall === b.gridfinityLabelCatchWall &&
    a.gridfinityLabelOutsideBack === b.gridfinityLabelOutsideBack &&
    a.gridfinityLabelOutsideFront === b.gridfinityLabelOutsideFront &&
    a.gridfinityLabelOutsideLeft === b.gridfinityLabelOutsideLeft &&
    a.gridfinityLabelOutsideRight === b.gridfinityLabelOutsideRight &&
    a.gridfinityLabelWedgeAngle === b.gridfinityLabelWedgeAngle &&
    a.gridfinityLabelWedgePullBack === b.gridfinityLabelWedgePullBack &&
    a.gridfinityLabelWedgePullFront === b.gridfinityLabelWedgePullFront &&
    a.gridfinityLabelWedgePullLeft === b.gridfinityLabelWedgePullLeft &&
    a.gridfinityLabelWedgePullRight === b.gridfinityLabelWedgePullRight &&
    a.gridfinityLabelOutsideLengthBack === b.gridfinityLabelOutsideLengthBack &&
    a.gridfinityLabelOutsideLengthFront === b.gridfinityLabelOutsideLengthFront &&
    a.gridfinityLabelOutsideLengthLeft === b.gridfinityLabelOutsideLengthLeft &&
    a.gridfinityLabelOutsideLengthRight === b.gridfinityLabelOutsideLengthRight &&
    a.gridfinityLabelOutsideWidthBack === b.gridfinityLabelOutsideWidthBack &&
    a.gridfinityLabelOutsideWidthFront === b.gridfinityLabelOutsideWidthFront &&
    a.gridfinityLabelOutsideWidthLeft === b.gridfinityLabelOutsideWidthLeft &&
    a.gridfinityLabelOutsideWidthRight === b.gridfinityLabelOutsideWidthRight &&
    a.gridfinityLabelBackText === b.gridfinityLabelBackText &&
    a.gridfinityLabelFrontText === b.gridfinityLabelFrontText &&
    a.gridfinityLabelLeftText === b.gridfinityLabelLeftText &&
    a.gridfinityLabelRightText === b.gridfinityLabelRightText &&
    a.gridfinityLabelFont === b.gridfinityLabelFont &&
    a.gridfinityLabelColor === b.gridfinityLabelColor &&
    a.gridfinityLabelTextSize === b.gridfinityLabelTextSize &&
    a.gridfinityScoopBack === b.gridfinityScoopBack &&
    a.gridfinityScoopFront === b.gridfinityScoopFront &&
    a.gridfinityScoopLeft === b.gridfinityScoopLeft &&
    a.gridfinityScoopRight === b.gridfinityScoopRight &&
    a.gridfinityScoopRadius === b.gridfinityScoopRadius &&
    a.gridfinityFloorHeight === b.gridfinityFloorHeight &&
    a.gridfinityOpenBack === b.gridfinityOpenBack &&
    a.gridfinityOpenFront === b.gridfinityOpenFront &&
    a.gridfinityOpenLeft === b.gridfinityOpenLeft &&
    a.gridfinityOpenRight === b.gridfinityOpenRight &&
    a.gridfinityLipChamfer === b.gridfinityLipChamfer &&
    a.gridfinityLipStoppers === b.gridfinityLipStoppers &&
    a.gridfinityWallThickness === b.gridfinityWallThickness &&
    a.gridfinityPaddingBack === b.gridfinityPaddingBack &&
    a.gridfinityPaddingFront === b.gridfinityPaddingFront &&
    a.gridfinityPaddingLeft === b.gridfinityPaddingLeft &&
    a.gridfinityPaddingRight === b.gridfinityPaddingRight &&
    a.gridfinityOverhangBack === b.gridfinityOverhangBack &&
    a.gridfinityOverhangFront === b.gridfinityOverhangFront &&
    a.gridfinityOverhangLeft === b.gridfinityOverhangLeft &&
    a.gridfinityOverhangRight === b.gridfinityOverhangRight &&
    a.gridfinityOverhangChamfer === b.gridfinityOverhangChamfer &&
    a.gridfinityOverhangSolid === b.gridfinityOverhangSolid &&
    a.gridfinityOverhangLipOnGrid === b.gridfinityOverhangLipOnGrid &&
    a.gridfinityCornerRadius === b.gridfinityCornerRadius &&
    a.gridfinityBinCornerRadius === b.gridfinityBinCornerRadius &&
    a.gridfinityCompartmentsX === b.gridfinityCompartmentsX &&
    a.gridfinityCompartmentsZ === b.gridfinityCompartmentsZ &&
    a.gridfinityDividerThickness === b.gridfinityDividerThickness &&
    a.gridfinityDividerHeight === b.gridfinityDividerHeight &&
    gridfinityDividerPositionsEqual(a.gridfinityDividerPositionsX, b.gridfinityDividerPositionsX) &&
    gridfinityDividerPositionsEqual(a.gridfinityDividerPositionsZ, b.gridfinityDividerPositionsZ) &&
    gridfinityCompartmentLabelsEqual(a.gridfinityCompartmentLabels, b.gridfinityCompartmentLabels) &&
    gridfinityCompartmentSplitsEqual(a.gridfinityCompartmentSplits, b.gridfinityCompartmentSplits) &&
    gridfinityOpeningsEqual(a.gridfinityOpenings, b.gridfinityOpenings) &&
    a.gridfinityOpeningCorner === b.gridfinityOpeningCorner &&
    a.gridfinityOpeningCornerSize === b.gridfinityOpeningCornerSize &&
    gridfinityOutlinesEqual(a.gridfinityOutline, b.gridfinityOutline) &&
    a.dovetailNeckWidth === b.dovetailNeckWidth &&
    a.dovetailClearance === b.dovetailClearance &&
    a.skadisClearance === b.skadisClearance &&
    a.skadisFillet === b.skadisFillet &&
    a.skadisRound === b.skadisRound &&
    a.skadisHookStyle === b.skadisHookStyle &&
    a.skadisArm === b.skadisArm &&
    a.skadisArmThickness === b.skadisArmThickness &&
    a.skadisTip === b.skadisTip &&
    a.skadisOpening === b.skadisOpening &&
    a.skadisForkGap === b.skadisForkGap &&
    a.skadisSnapLock === b.skadisSnapLock &&
    a.skadisPart === b.skadisPart &&
    a.skadisWall === b.skadisWall &&
    a.skadisFloor === b.skadisFloor &&
    a.skadisCornerRadius === b.skadisCornerRadius &&
    a.skadisBoard === b.skadisBoard &&
    a.skadisScrewHoles === b.skadisScrewHoles &&
    a.skadisLabel === b.skadisLabel &&
    a.skadisLabelWidth === b.skadisLabelWidth &&
    a.skadisLabelHeight === b.skadisLabelHeight &&
    a.skadisLabelThickness === b.skadisLabelThickness &&
    a.skadisNotchLeft === b.skadisNotchLeft &&
    a.skadisNotchFront === b.skadisNotchFront &&
    a.skadisNotchRight === b.skadisNotchRight &&
    a.skadisHookEveryRow === b.skadisHookEveryRow &&
    a.skadisHookMarks === b.skadisHookMarks &&
    a.skadisHookCount === b.skadisHookCount &&
    a.skadisNotchWidth === b.skadisNotchWidth &&
    a.skadisNotchDepth === b.skadisNotchDepth &&
    a.skadisSlotChamfer === b.skadisSlotChamfer &&
    a.skadisSplitBed === b.skadisSplitBed &&
    a.skadisScrewSpacing === b.skadisScrewSpacing &&
    a.skadisScrewSize === b.skadisScrewSize &&
    a.skadisPieceScrews === b.skadisPieceScrews &&
    a.skadisBoardHooks === b.skadisBoardHooks &&
    a.skadisDividersX === b.skadisDividersX &&
    a.skadisDividersZ === b.skadisDividersZ &&
    a.skadisDividerThickness === b.skadisDividerThickness &&
    a.skadisDividerHeight === b.skadisDividerHeight &&
    a.skadisDividerInsert === b.skadisDividerInsert &&
    a.skadisCompartmentWidths === b.skadisCompartmentWidths &&
    a.skadisOpenEdges === b.skadisOpenEdges &&
    a.skadisRailSlot === b.skadisRailSlot &&
    a.skadisBoardPattern === b.skadisBoardPattern &&
    a.skadisPatternRib === b.skadisPatternRib &&
    JSON.stringify(a.lidFor ?? null) === JSON.stringify(b.lidFor ?? null) &&
    (a.insertFor?.body ?? null) === (b.insertFor?.body ?? null) && a.insertFor?.rule === b.insertFor?.rule &&
    a.loftBottomOutline === b.loftBottomOutline &&
    a.loftTopOutline === b.loftTopOutline &&
    a.loftBottomWidth === b.loftBottomWidth &&
    a.loftBottomDepth === b.loftBottomDepth &&
    a.loftTopWidth === b.loftTopWidth &&
    a.loftTopDepth === b.loftTopDepth &&
    a.loftBottomCorner === b.loftBottomCorner &&
    a.loftTopCorner === b.loftTopCorner &&
    a.loftBottomSides === b.loftBottomSides &&
    a.loftTopSides === b.loftTopSides &&
    a.loftOffsetX === b.loftOffsetX &&
    a.loftOffsetZ === b.loftOffsetZ &&
    a.loftWall === b.loftWall &&
    a.loftTopWall === b.loftTopWall &&
    a.loftBottomLip === b.loftBottomLip &&
    a.loftTopLip === b.loftTopLip &&
    a.loftTwist === b.loftTwist &&
    a.loftSmooth === b.loftSmooth &&
    a.loftSegments === b.loftSegments &&
    JSON.stringify(a.loftSections ?? null) === JSON.stringify(b.loftSections ?? null) &&
    a.loftThrough === b.loftThrough &&
    a.slotEndRatio === b.slotEndRatio &&
    a.coveRadius === b.coveRadius &&
    a.coveLand === b.coveLand &&
    a.archPartModel === b.archPartModel &&
    a.archPartWidth === b.archPartWidth &&
    a.archPartHeight === b.archPartHeight &&
    a.archPartRelief === b.archPartRelief &&
    a.archPartScale === b.archPartScale &&
    a.archPartPanes === b.archPartPanes &&
    a.archPartArch === b.archPartArch &&
    a.archPartOpenPanes === b.archPartOpenPanes &&
    a.archPartLightHole === b.archPartLightHole &&
    a.archPartHollow === b.archPartHollow &&
    a.archPartPotUpright === b.archPartPotUpright &&
    a.archPartSmokeDia === b.archPartSmokeDia &&
    a.archPartBarWidth === b.archPartBarWidth &&
    a.archPartText === b.archPartText &&
    a.archPartTextBothSides === b.archPartTextBothSides &&
    a.archPartRoofAngle === b.archPartRoofAngle &&
    a.archPartWall === b.archPartWall &&
    a.archPartClearance === b.archPartClearance &&
    a.archPartBevel === b.archPartBevel &&
    a.archPartPose === b.archPartPose &&
    a.archPartCutout === b.archPartCutout &&
    a.archPartSmoothTexture === b.archPartSmoothTexture &&
    pictureFrameSettingsEqual(a.pictureFrame, b.pictureFrame) &&
    lithophaneSettingsEqual(a.lithophane, b.lithophane) &&
    lithophaneStandSettingsEqual(a.lithophaneStand, b.lithophaneStand) &&
    a.windowFrameColumns === b.windowFrameColumns &&
    a.windowFrameRows === b.windowFrameRows &&
    a.windowFrameBorder === b.windowFrameBorder &&
    a.windowFrameDivider === b.windowFrameDivider &&
    a.vesaSpacing === b.vesaSpacing &&
    a.vesaHole === b.vesaHole &&
    a.vesaCorner === b.vesaCorner &&
    a.profileBarType === b.profileBarType &&
    a.profileBarWeb === b.profileBarWeb &&
    a.profileBarFlange === b.profileBarFlange &&
    a.profileBarRadius === b.profileBarRadius &&
    a.profileBarSlot === b.profileBarSlot &&
    a.profileBarBore === b.profileBarBore &&
    a.profileBarDouble === b.profileBarDouble &&
    a.profileBarClearance === b.profileBarClearance &&
    (a.profileBarFill === b.profileBarFill || JSON.stringify(a.profileBarFill) === JSON.stringify(b.profileBarFill)) &&
    a.corrugatedType === b.corrugatedType &&
    a.corrugatedThickness === b.corrugatedThickness &&
    a.corrugatedPitch === b.corrugatedPitch &&
    a.gemCut === b.gemCut &&
    a.gemTable === b.gemTable &&
    a.gemCrown === b.gemCrown &&
    a.gemGirdle === b.gemGirdle &&
    a.gemFlatBack === b.gemFlatBack &&
    a.pipeClampDiameter === b.pipeClampDiameter &&
    a.pipeClampPlay === b.pipeClampPlay &&
    a.pipeClampWall === b.pipeClampWall &&
    a.pipeClampGap === b.pipeClampGap &&
    (a.pipeClampEarLength ?? 0) === (b.pipeClampEarLength ?? 0) &&
    a.pipeClampScrewSize === b.pipeClampScrewSize &&
    a.pipeClampSinkHead === b.pipeClampSinkHead &&
    a.pipeClampNutPocket === b.pipeClampNutPocket &&
    a.pipeClampParts === b.pipeClampParts &&
    a.pipeClampSingleEar === b.pipeClampSingleEar &&
    a.pipeClampSpacer === b.pipeClampSpacer &&
    a.pipeClampSpacerThickness === b.pipeClampSpacerThickness &&
    a.pipeClampSlots === b.pipeClampSlots &&
    a.pipeClampSlotWidth === b.pipeClampSlotWidth &&
    a.pipeClampSlotPitch === b.pipeClampSlotPitch &&
    a.pipeClampSlotDepth === b.pipeClampSlotDepth &&
    a.pipeClampDiameter2 === b.pipeClampDiameter2 &&
    a.pipeClampScrewRows === b.pipeClampScrewRows &&
    a.ladderWidth === b.ladderWidth &&
    a.ladderRail === b.ladderRail &&
    a.ladderRung === b.ladderRung &&
    a.ladderRungSpacing === b.ladderRungSpacing &&
    a.ladderFirstRung === b.ladderFirstRung &&
    a.ladderBrackets === b.ladderBrackets &&
    a.ladderBracketSetback === b.ladderBracketSetback &&
    a.ladderBracketThickness === b.ladderBracketThickness &&
    a.ladderBracketBottom === b.ladderBracketBottom &&
    a.ladderBracketTop === b.ladderBracketTop &&
    a.ladderCage === b.ladderCage &&
    a.ladderCageStart === b.ladderCageStart &&
    a.ladderCageEnd === b.ladderCageEnd &&
    a.ladderCageWidth === b.ladderCageWidth &&
    a.ladderCageDepth === b.ladderCageDepth &&
    a.ladderHoopSpacing === b.ladderHoopSpacing &&
    a.ladderHoopThickness === b.ladderHoopThickness &&
    a.ladderCageBars === b.ladderCageBars &&
    a.ladderBarThickness === b.ladderBarThickness &&
    a.houseRoofType === b.houseRoofType &&
    a.houseRoofPitch === b.houseRoofPitch &&
    a.houseRoofLowerPitch === b.houseRoofLowerPitch &&
    a.houseRoofBreak === b.houseRoofBreak &&
    a.houseRoofHip === b.houseRoofHip &&
    a.houseRoofOverhang === b.houseRoofOverhang &&
    a.houseRoofEdge === b.houseRoofEdge &&
    a.stairsRise === b.stairsRise &&
    a.stairsRisers === b.stairsRisers &&
    a.stairsWidth === b.stairsWidth &&
    a.stairsTread === b.stairsTread &&
    a.stairsLanding === b.stairsLanding &&
    a.stairsStyle === b.stairsStyle &&
    a.stairsPlank === b.stairsPlank &&
    a.stairsStringer === b.stairsStringer &&
    a.stairsRailing === b.stairsRailing &&
    a.stairsRailHeight === b.stairsRailHeight &&
    a.stairsRailThickness === b.stairsRailThickness &&
    a.marbleTrackType === b.marbleTrackType &&
    a.marbleTrackFloor === b.marbleTrackFloor &&
    a.marbleTrackMarble === b.marbleTrackMarble &&
    a.marbleTrackPlay === b.marbleTrackPlay &&
    a.marbleTrackWall === b.marbleTrackWall &&
    a.marbleTrackLength === b.marbleTrackLength &&
    a.marbleTrackRadius === b.marbleTrackRadius &&
    a.marbleTrackAngle === b.marbleTrackAngle &&
    a.marbleTrackTurn === b.marbleTrackTurn &&
    a.marbleTrackSlope === b.marbleTrackSlope &&
    a.marbleTrackSolid === b.marbleTrackSolid &&
    a.marbleTrackPinHole === b.marbleTrackPinHole &&
    a.towerPart === b.towerPart &&
    a.towerPlan === b.towerPlan &&
    a.towerBracing === b.towerBracing &&
    a.towerFace === b.towerFace &&
    a.towerFaceTop === b.towerFaceTop &&
    a.towerLeg === b.towerLeg &&
    a.towerBrace === b.towerBrace &&
    a.towerHeight === b.towerHeight &&
    a.towerBay === b.towerBay &&
    a.towerEnd === b.towerEnd &&
    a.towerTaper === b.towerTaper &&
    a.towerPlate === b.towerPlate &&
    a.towerMargin === b.towerMargin &&
    a.towerBolt === b.towerBolt &&
    a.towerPipe === b.towerPipe &&
    a.towerPipeWall === b.towerPipeWall &&
    a.towerPipeLength === b.towerPipeLength &&
    a.towerPin === b.towerPin &&
    a.towerPinLength === b.towerPinLength &&
    a.towerPlay === b.towerPlay &&
    a.towerReach === b.towerReach &&
    a.towerBracketHeight === b.towerBracketHeight &&
    a.towerScale === b.towerScale &&
    a.towerMinRod === b.towerMinRod &&
    a.panelScaleType === b.panelScaleType &&
    a.panelScaleDiameter === b.panelScaleDiameter &&
    a.panelScaleAngle === b.panelScaleAngle &&
    a.panelScaleLength === b.panelScaleLength &&
    a.panelScaleFrom === b.panelScaleFrom &&
    a.panelScaleTo === b.panelScaleTo &&
    a.panelScaleSteps === b.panelScaleSteps &&
    a.panelScaleMinor === b.panelScaleMinor &&
    a.panelScaleTickLength === b.panelScaleTickLength &&
    a.panelScaleTickWidth === b.panelScaleTickWidth &&
    a.panelScaleTextSize === b.panelScaleTextSize &&
    a.panelScaleNumbers === b.panelScaleNumbers &&
    a.panelScaleArc === b.panelScaleArc &&
    a.panelScaleRotation === b.panelScaleRotation &&
    a.panelScaleLabels === b.panelScaleLabels &&
    (!isWheelKind(a.kind) || (
      a.wheelPreset === b.wheelPreset &&
      a.wheelDesignation === b.wheelDesignation &&
      a.wheelScale === b.wheelScale &&
      a.wheelDiameter === b.wheelDiameter &&
      a.wheelWidth === b.wheelWidth &&
      a.wheelRim === b.wheelRim &&
      a.wheelRimWidth === b.wheelRimWidth &&
      a.wheelFlange === b.wheelFlange &&
      a.wheelPlay === b.wheelPlay &&
      a.tyreTreadWidth === b.tyreTreadWidth &&
      a.tyreCrown === b.tyreCrown &&
      a.tyreShoulder === b.tyreShoulder &&
      a.tyreSidewall === b.tyreSidewall &&
      a.tyreHollow === b.tyreHollow &&
      a.tyreWall === b.tyreWall &&
      a.tyreTread === b.tyreTread &&
      a.tyreTreadCount === b.tyreTreadCount &&
      a.tyreTreadDepth === b.tyreTreadDepth &&
      a.tyreGroove === b.tyreGroove &&
      a.tyreTreadRows === b.tyreTreadRows &&
      a.tyreTreadAngle === b.tyreTreadAngle &&
      a.tyreTreadWrap === b.tyreTreadWrap &&
      a.tyreTreadFlip === b.tyreTreadFlip &&
      a.tyreTreadChamfer === b.tyreTreadChamfer &&
      a.tyreRings === b.tyreRings &&
      a.tyreRibs === b.tyreRibs &&
      a.tyreText === b.tyreText &&
      a.tyreTextSize === b.tyreTextSize &&
      a.tyreRelief === b.tyreRelief &&
      a.tyreInnerSide === b.tyreInnerSide &&
      a.rimStyle === b.rimStyle &&
      a.rimFlange === b.rimFlange &&
      a.rimWall === b.rimWall &&
      a.rimFace === b.rimFace &&
      a.rimDish === b.rimDish &&
      a.rimCone === b.rimCone &&
      a.rimSpokes === b.rimSpokes &&
      a.rimSpokeWidth === b.rimSpokeWidth &&
      a.rimSpokeTaper === b.rimSpokeTaper &&
      a.rimSpokeTwist === b.rimSpokeTwist &&
      a.rimSpokeSplit === b.rimSpokeSplit &&
      a.rimHoles === b.rimHoles &&
      a.rimHoleSize === b.rimHoleSize &&
      a.rimHoleShape === b.rimHoleShape &&
      a.rimHub === b.rimHub &&
      a.rimHubLength === b.rimHubLength &&
      a.rimBore === b.rimBore &&
      a.rimAxle === b.rimAxle &&
      a.rimAxleSize === b.rimAxleSize &&
      a.rimAxleDepth === b.rimAxleDepth &&
      a.rimAxlePlay === b.rimAxlePlay &&
      a.rimBolts === b.rimBolts &&
      a.rimBoltCircle === b.rimBoltCircle &&
      a.rimBoltSize === b.rimBoltSize &&
      a.rimBoltStyle === b.rimBoltStyle &&
      a.rimCap === b.rimCap &&
      a.rimRing === b.rimRing &&
      a.rimRingBolts === b.rimRingBolts
    )) &&
    a.platformLength === b.platformLength &&
    a.platformWidth === b.platformWidth &&
    a.platformThickness === b.platformThickness &&
    a.platformFrame === b.platformFrame &&
    a.platformGrating === b.platformGrating &&
    a.platformBarsAlong === b.platformBarsAlong &&
    a.platformBar === b.platformBar &&
    a.platformGap === b.platformGap &&
    a.platformCrossBar === b.platformCrossBar &&
    a.platformCrossSpacing === b.platformCrossSpacing &&
    a.platformReliefDepth === b.platformReliefDepth &&
    a.platformMinimum === b.platformMinimum &&
    a.platformRailFront === b.platformRailFront &&
    a.platformRailBack === b.platformRailBack &&
    a.platformRailLeft === b.platformRailLeft &&
    a.platformRailRight === b.platformRailRight &&
    a.platformRailHeight === b.platformRailHeight &&
    a.platformRailThickness === b.platformRailThickness &&
    a.platformPostSpacing === b.platformPostSpacing &&
    a.platformMidrail === b.platformMidrail &&
    a.platformToePlate === b.platformToePlate &&
    a.platformToeHeight === b.platformToeHeight &&
    a.platformOpening === b.platformOpening &&
    a.platformOpeningWidth === b.platformOpeningWidth &&
    a.platformOpeningOffset === b.platformOpeningOffset &&
    a.platformV2 === b.platformV2 &&
    a.brickType === b.brickType &&
    a.brickLength === b.brickLength &&
    a.brickWidth === b.brickWidth &&
    a.brickPlates === b.brickPlates &&
    a.brickStuds === b.brickStuds &&
    a.brickHollow === b.brickHollow &&
    a.brickScale === b.brickScale &&
    a.brickPitch === b.brickPitch &&
    a.brickPlay === b.brickPlay &&
    a.brickPlayUnder === b.brickPlayUnder &&
    a.brickPlayPins === b.brickPlayPins &&
    a.brickPlayBore === b.brickPlayBore &&
    a.brickWall === b.brickWall &&
    a.brickArm === b.brickArm &&
    a.brickV2 === b.brickV2 &&
    a.brailleText === b.brailleText &&
    a.brailleGrade === b.brailleGrade &&
    a.brailleCells === b.brailleCells &&
    a.brailleDotDiameter === b.brailleDotDiameter &&
    a.brailleDotHeight === b.brailleDotHeight &&
    a.brailleDotSpacing === b.brailleDotSpacing &&
    a.brailleCellSpacing === b.brailleCellSpacing &&
    a.brailleLineSpacing === b.brailleLineSpacing &&
    a.braillePlate === b.braillePlate &&
    a.braillePlateThickness === b.braillePlateThickness &&
    a.brailleMargin === b.brailleMargin &&
    a.braillePlateWidth === b.braillePlateWidth &&
    a.braillePlateDepth === b.braillePlateDepth &&
    a.torusTubeRatio === b.torusTubeRatio &&
    a.torusAngle === b.torusAngle &&
    a.torusRingAngle === b.torusRingAngle &&
    a.cylinderAngle === b.cylinderAngle &&
    a.boxFrame === b.boxFrame &&
    a.boxFrameX === b.boxFrameX &&
    a.boxFrameY === b.boxFrameY &&
    a.boxFrameZ === b.boxFrameZ &&
    a.boxFrameEven === b.boxFrameEven &&
    a.boxFrameInnerOwn === b.boxFrameInnerOwn &&
    a.boxFrameInnerRadius === b.boxFrameInnerRadius &&
    a.boxFrameInnerEach === b.boxFrameInnerEach &&
    a.boxFrameInnerTop === b.boxFrameInnerTop &&
    a.boxFrameInnerFront === b.boxFrameInnerFront &&
    a.boxFrameInnerSide === b.boxFrameInnerSide &&
    a.torusHollow === b.torusHollow &&
    a.torusWall === b.torusWall &&
    a.loftTiltX === b.loftTiltX &&
    a.loftTiltZ === b.loftTiltZ &&
    a.screwHoleShaft === b.screwHoleShaft &&
    a.screwHoleHeadDepth === b.screwHoleHeadDepth &&
    a.screwHoleAngle === b.screwHoleAngle &&
    a.drillPointAngle === b.drillPointAngle &&
    a.cornerRelief === b.cornerRelief &&
    a.flareBottom === b.flareBottom &&
    a.flareTop === b.flareTop &&
    Boolean(a.flareChamfer) === Boolean(b.flareChamfer) &&
    Boolean(a.screwHoleSlot) === Boolean(b.screwHoleSlot) &&
    (a.screwHoleRecess ?? 0) === (b.screwHoleRecess ?? 0) &&
    (a.screwHoleChamfer ?? 0) === (b.screwHoleChamfer ?? 0) &&
    (a.screwHoleBridge ?? 0) === (b.screwHoleBridge ?? 0) &&
    a.portProfile === b.portProfile &&
    a.portClearance === b.portClearance &&
    a.cornerFillet === b.cornerFillet &&
    Boolean(a.polygonFlat) === Boolean(b.polygonFlat) &&
    Boolean(a.polygonRoof) === Boolean(b.polygonRoof) &&
    sameNumberList(a.cornerFillets, b.cornerFillets) &&
    a.topBottomFillet === b.topBottomFillet &&
    a.bottomFillet === b.bottomFillet &&
    a.roundedBoxQuality === b.roundedBoxQuality &&
    a.bentTubeProfile === b.bentTubeProfile &&
    a.bentTubeInnerProfile === b.bentTubeInnerProfile &&
    a.bentTubeSize === b.bentTubeSize &&
    a.bentTubeProfileWidth === b.bentTubeProfileWidth &&
    a.bentTubeWall === b.bentTubeWall &&
    a.bentTubeQuality === b.bentTubeQuality &&
    bentTubeSegmentsEqual(a.bentTubeSegments, b.bentTubeSegments) &&
    a.bentTubeLid?.of === b.bentTubeLid?.of &&
    a.bentTubeLid?.play === b.bentTubeLid?.play &&
    a.bentTubeLid?.own === b.bentTubeLid?.own &&
    a.text === b.text &&
    a.font === b.font &&
    a.textCurved === b.textCurved &&
    a.cylinderWrap?.diameter === b.cylinderWrap?.diameter &&
    a.knurlPattern === b.knurlPattern &&
    a.knurlCount === b.knurlCount &&
    a.knurlDepth === b.knurlDepth &&
    a.knurlAngle === b.knurlAngle &&
    a.knurlChamfer === b.knurlChamfer &&
    a.cylinderWrap?.inward === b.cylinderWrap?.inward &&
    a.cylinderWrap?.fullCircle === b.cylinderWrap?.fullCircle &&
    JSON.stringify(a.surfaceTexture ?? null) === JSON.stringify(b.surfaceTexture ?? null) &&
    JSON.stringify(a.surfaceTextureLayers ?? null) === JSON.stringify(b.surfaceTextureLayers ?? null) &&
    a.surfaceTextureMask === b.surfaceTextureMask &&
    a.keepShapeZone === b.keepShapeZone &&
    a.surfaceFillOf === b.surfaceFillOf &&
    (a.paint === b.paint || JSON.stringify(a.paint ?? null) === JSON.stringify(b.paint ?? null)) &&
    vaseSettingsEqual(a.vase, b.vase) &&
    a.vasePartOf === b.vasePartOf &&
    a.vaseAssembled === b.vaseAssembled &&
    a.gridfinityKeyOf === b.gridfinityKeyOf &&
    a.gridfinityClipOf === b.gridfinityClipOf &&
    a.gridfinityLabelOf === b.gridfinityLabelOf &&
    a.gridfinityLabelShelf === b.gridfinityLabelShelf &&
    a.gridfinityLabelOwnText === b.gridfinityLabelOwnText &&
    a.textRadius === b.textRadius &&
    sameTextPath(a.textPath, b.textPath) &&
    a.textSize === b.textSize &&
    a.textInward === b.textInward &&
    a.textFlipped === b.textFlipped &&
    a.textArcTight === b.textArcTight &&
    sketchStrokesEqual(a.textStroke, b.textStroke) &&
    Boolean(a.textSilhouette) === Boolean(b.textSilhouette) &&
    Boolean(a.textStretch) === Boolean(b.textStretch) &&
    Boolean(a.textVertical) === Boolean(b.textVertical) &&
    Boolean(a.textTwoLines) === Boolean(b.textTwoLines) &&
    Boolean(a.textPlate) === Boolean(b.textPlate) &&
    (a.textSpacing ?? 0) === (b.textSpacing ?? 0) &&
    Boolean(a.textKerning) === Boolean(b.textKerning) &&
    (a.textLetterWidth ?? 100) === (b.textLetterWidth ?? 100) &&
    Boolean(a.textFullCircle) === Boolean(b.textFullCircle) &&
    JSON.stringify(a.textKeyring ?? null) === JSON.stringify(b.textKeyring ?? null) &&
    JSON.stringify(a.textKeyring2 ?? null) === JSON.stringify(b.textKeyring2 ?? null) &&
    JSON.stringify(a.textEdge ?? null) === JSON.stringify(b.textEdge ?? null) &&
    JSON.stringify(a.textFlush ?? null) === JSON.stringify(b.textFlush ?? null) &&
    JSON.stringify(a.textBack ?? null) === JSON.stringify(b.textBack ?? null) &&
    Boolean(a.textBackFill) === Boolean(b.textBackFill) &&
    JSON.stringify(a.textCable ?? null) === JSON.stringify(b.textCable ?? null) &&
    JSON.stringify(a.textLogo ?? null) === JSON.stringify(b.textLogo ?? null) &&
    qrSettingsEqual(a.qrCode, b.qrCode) &&
    (a.sbcBoard?.board ?? null) === (b.sbcBoard?.board ?? null) &&
    (a.sbcBoard?.clearance ?? 0) === (b.sbcBoard?.clearance ?? 0) &&
    (a.sbcBoard?.reach ?? 0) === (b.sbcBoard?.reach ?? 0) &&
    Boolean(a.sbcBoard?.ribbonUp) === Boolean(b.sbcBoard?.ribbonUp) &&
    Boolean(a.sbcBoard?.ribbonSide) === Boolean(b.sbcBoard?.ribbonSide) &&
    Boolean(a.sbcBoard?.gpioUp) === Boolean(b.sbcBoard?.gpioUp) &&
    Boolean(a.sbcBoard?.lensUp) === Boolean(b.sbcBoard?.lensUp) &&
    (a.sbcBoard?.upReach ?? 0) === (b.sbcBoard?.upReach ?? 0) &&
    (a.sbcBoard?.buttonReach ?? 0) === (b.sbcBoard?.buttonReach ?? 0) &&
    JSON.stringify(a.fan ?? null) === JSON.stringify(b.fan ?? null) &&
    JSON.stringify(a.stepperMotor ?? null) === JSON.stringify(b.stepperMotor ?? null) &&
    JSON.stringify(a.linearRail ?? null) === JSON.stringify(b.linearRail ?? null) &&
    JSON.stringify(a.linearCarriage ?? null) === JSON.stringify(b.linearCarriage ?? null) &&
    JSON.stringify(a.foldingHandle ?? null) === JSON.stringify(b.foldingHandle ?? null) &&
    JSON.stringify(a.frenchCleat ?? null) === JSON.stringify(b.frenchCleat ?? null) &&
    JSON.stringify(a.energyChain ?? null) === JSON.stringify(b.energyChain ?? null) &&
    JSON.stringify(a.energyChainPart ?? null) === JSON.stringify(b.energyChainPart ?? null) &&
    JSON.stringify(a.toolInsert ?? null) === JSON.stringify(b.toolInsert ?? null) &&
    JSON.stringify(a.lightLetters ?? null) === JSON.stringify(b.lightLetters ?? null) &&
    a.importedMesh === b.importedMesh &&
    a.imagePlate === b.imagePlate &&
    a.sketchProfile === b.sketchProfile &&
    a.sketchOperation === b.sketchOperation &&
    sketchRevolveEqual(a.sketchRevolve, b.sketchRevolve) &&
    a.edgeTreatments === b.edgeTreatments &&
    a.edgeTreatmentHistory === b.edgeTreatmentHistory &&
    a.cadDisplayEdges === b.cadDisplayEdges &&
    a.cadDisplayEdgesVersion === b.cadDisplayEdgesVersion &&
    a.edgeResizeMode === b.edgeResizeMode &&
    a.cadBrep === b.cadBrep &&
    a.cadBrepFrame === b.cadBrepFrame &&
    a.sketchPose === b.sketchPose &&
    a.cadPrimitiveFrame === b.cadPrimitiveFrame &&
    a.groupedShapes === b.groupedShapes &&
    a.groupedBaseWidth === b.groupedBaseWidth &&
    a.groupedBaseDepth === b.groupedBaseDepth &&
    a.groupedBaseHeight === b.groupedBaseHeight &&
    Boolean(a.cutAsDrawn) === Boolean(b.cutAsDrawn) &&
    a.groupOperation === b.groupOperation &&
    a.multicolor === b.multicolor &&
    Boolean(a.multicolorFromPaint) === Boolean(b.multicolorFromPaint) &&
    a.groupResize === b.groupResize &&
    Boolean(a.hullKeepHoles) === Boolean(b.hullKeepHoles) &&
    Boolean(a.sketchLoftSmooth) === Boolean(b.sketchLoftSmooth) &&
    a.blendRadius === b.blendRadius &&
    a.blendDetail === b.blendDetail &&
    // A rib's body, a stencil bridge and a breakaway base are marked for the print check (#1633): a change there is a change.
    a.supportRibFor === b.supportRibFor &&
    Boolean(a.stencilBridge) === Boolean(b.stencilBridge) &&
    Boolean(a.breakawayBase) === Boolean(b.breakawayBase) &&
    (a.rotationPivot === b.rotationPivot || (Boolean(a.rotationPivot && b.rotationPivot) && a.rotationPivot![0] === b.rotationPivot![0] && a.rotationPivot![1] === b.rotationPivot![1] && a.rotationPivot![2] === b.rotationPivot![2])) &&
    fieldFormulasEqual(a.formulas, b.formulas) &&
    a.locked === b.locked &&
    Boolean(a.shapeLocked) === Boolean(b.shapeLocked) &&
    a.hidden === b.hidden &&
    a.transparent === b.transparent &&
    JSON.stringify(a.pinnedSizes ?? null) === JSON.stringify(b.pinnedSizes ?? null) &&
    JSON.stringify(a.pinnedSelections ?? null) === JSON.stringify(b.pinnedSelections ?? null) &&
    a.finish === b.finish &&
    // Antigravity round 35: a change of only one of these was taken for no change and dropped.
    a.listFolder === b.listFolder &&
    // "Box" typed over the "Box" the editor gave: only the mark changes, and with it what is shown.
    Boolean(a.nameTyped) === Boolean(b.nameTyped) &&
    JSON.stringify(a.defaultNameOf ?? null) === JSON.stringify(b.defaultNameOf ?? null) &&
    JSON.stringify(a.moldOf ?? null) === JSON.stringify(b.moldOf ?? null) &&
    Boolean(a.layeredText) === Boolean(b.layeredText) &&
    Boolean(a.layeredIcon) === Boolean(b.layeredIcon) &&
    Boolean(a.keyringTab) === Boolean(b.keyringTab)
  );
}

export function serializeShapesForSync(shapes: WorkplaneShape[]) {
  return JSON.stringify(shapes.map(canonicalizeShape));
}
