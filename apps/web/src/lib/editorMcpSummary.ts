
import { lidFollows } from "@/lib/bentTubeLid";
import { linearCarriageOf, linearRailOf } from "@/lib/editorLinearRail";
import { normalizeLightLettersRecord } from "@/lib/lightLetters";
import { offersSmoothLoft } from "@/lib/sketchLoft";
import { shapeFinish } from "@/lib/shapeFinish";
import { paintColors } from "@/lib/paint";
import { loftEffectiveLips, loftMeasures } from "@/lib/loftGeometry";
import { normalizeShapedFullness, normalizeShapedRim, normalizeShapedSide, normalizeShapedWall, normalizeShapedWidest, shapedBulges, shapedCylinderPlan } from "@/lib/shapedCylinder";
import { TURNING_KNOB_KEYS, turningKnobFieldsOf, turningKnobPlan } from "@/lib/turningKnob";
import { SHELF_CONNECTOR_KEYS, shelfConnectorFieldsOf, shelfConnectorPlan } from "@/lib/shelfConnector";
import {
  PIPE_FITTING_KEYS,
  pipeFittingFieldsOf,
  pipeFittingHasAngle,
  pipeFittingHasBendRadius,
  pipeFittingHasEndC,
  pipeFittingHasEndD,
  pipeFittingPlan,
  pipeFittingSupportsCurvedBranch,
} from "@/lib/pipeFittingPlan";
import { PANEL_SCALE_KEYS, panelScaleDialShowsNumbers, panelScaleLinearNumberSide, panelScaleSettings, panelScaleWords } from "@/lib/panelScale";
import { bentTubeBellPlanFromSettings, tubeBellPlan } from "@/lib/tubeBell";
import { bentTubeSettings, uChannelLidHookPlay } from "@/lib/bentTubeGeometry";
import { channelBranchPlan, channelDovetailPlan } from "@/lib/uChannelDovetail";
import { CUSTOM_THREAD_INSERT } from "@/lib/threadInsert";
import { corrugatedLayout } from "@/lib/corrugatedSheet";
import { gemstoneLayout } from "@/lib/gemstone";
import { normalizeProfileBarClearance, normalizeProfileBarType, PROFILE_BAR_SLOT_TYPES, profileBarLayout } from "@/lib/profileBar";
import { roundSideCount } from "@/lib/roundSideCount";
import { eggHasOpenWall, eggPlan, eggSides, isParametricEgg, MIN_EGG_HOLE, MIN_EGG_NECK } from "@/lib/eggPlan";
import { tubeProfileHasRoundCurve, tubeProfilesOf } from "@/lib/tubeProfile";
import { tubeInnerDiameter } from "@/lib/tubeDiameters";
import { washerSizeFor } from "@/lib/washerSizes";
import { customFontList } from "@/lib/textFonts";
import { isCustomFontId } from "@/lib/customFonts";
import { heldTaperAngle } from "@/lib/taperAngle";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { offersGroupResize } from "@/lib/groupScale";
import { drawnBlendRadius } from "@/lib/blendLimits";
import { shapePivotWorld, type PivotPoint } from "@/lib/rotationPivot";
import { MCP_SHAPE_SETTING_KEYS, mcpThreadSizeName } from "@/lib/mcpShapeSettings";
import { wheelNotes } from "@/lib/modelWheelEdit";
import { DEFAULT_SKETCH_STROKE, MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_WIDTH, normalizeSketchStroke, SKETCH_STROKE_ALIGNS, SKETCH_STROKE_CAPS, SKETCH_STROKE_JOINS } from "@/lib/sketchStroke";
import { DEFAULT_NARROWER_WIDTH } from "@/lib/textFillChoice";
import { surfaceTextureEntry } from "@/lib/surfaceTextureShape";
import { type LayerlingMcpShapeSummary } from "@/lib/layerlingMcpProtocol";
import { vaseSettingsWithoutPictureData } from "@/lib/vaseRelief";
import { vaseSettingsChanges, vaseSettingsInFrame } from "@/lib/vaseSettings";
import { normalizePatties } from "@/lib/pattiesSettings";
import { pictureFrameHangerLayout } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import { mcpLithophaneReport, mcpShadePhotosReport } from "@/lib/lithophane/mcp";
import { pictureFramePair } from "@/lib/pictureFrame/framePair";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { GRIDFINITY_LABEL_FONTS, gridfinityMagnetHole, gridfinityOutlinePoints } from "@/lib/gridfinityGeometry";
import { normalizeScrewHoleBridge } from "@/lib/screwHoleGeometry";
import { withoutWaitingPart } from "@/lib/ungroupAllLevels";
import type { ShapeKind, SketchProfile, SketchStroke, WorkplaneShape } from "@/types/layerling";

export function debugShapeSummary(shape: WorkplaneShape): Record<string, unknown> {
  return {
    id: shape.id,
    name: shape.name,
    kind: shape.kind,
    hole: Boolean(shape.hole),
    x: Number(shape.x.toFixed(3)),
    z: Number(shape.z.toFixed(3)),
    elevation: Number((shape.elevation ?? 0).toFixed(3)),
    width: Number(shapeWidth(shape).toFixed(3)),
    depth: Number(shapeDepth(shape).toFixed(3)),
    height: Number(shape.height.toFixed(3)),
    rotation: Number(shape.rotation.toFixed(3)),
    rotationX: Number((shape.rotationX ?? 0).toFixed(3)),
    rotationZ: Number((shape.rotationZ ?? 0).toFixed(3)),
    mirrorX: Boolean(shape.mirrorX),
    mirrorY: Boolean(shape.mirrorY),
    mirrorZ: Boolean(shape.mirrorZ),
    importedTriangles: shape.importedMesh?.triangleCount ?? 0,
    imagePlate: shape.imagePlate ? `${shape.imagePlate.pixelWidth}x${shape.imagePlate.pixelHeight}` : null,
    // A reference image (#680): how opaque it is drawn; never exported.
    ...(shape.imagePlate ? { referenceImage: { opacity: shape.imagePlate.opacity ?? 1, pixels: { width: shape.imagePlate.pixelWidth, height: shape.imagePlate.pixelHeight } } } : {}),
    edgeTreatments: shape.edgeTreatments ?? [],
    cadDisplayEdgeCount: shape.cadDisplayEdges?.length ?? null,
    cadDisplayEdgesVersion: shape.cadDisplayEdgesVersion ?? null,
    edgeResizeMode: shape.edgeResizeMode ?? "scale",
    cadBrepLength: shape.cadBrep?.length ?? 0,
    cadPrimitiveKind: shape.cadPrimitiveFrame?.kind ?? null,
    groupedCount: shape.groupedShapes?.length ?? 0,
    children: shape.groupedShapes?.map(debugShapeSummary) ?? [],
  };
}

/** A body's own pivot in the coordinates the MCP tools use for positions. */
function mcpPivotSummary(shape: WorkplaneShape) {
  const pivot = shapePivotWorld(shape);
  return pivot ? { x: Number(pivot.x.toFixed(3)), z: Number(pivot.z.toFixed(3)), elevation: Number(pivot.y.toFixed(3)) } : null;
}

/** The pivot an MCP update asks for: a point, null to clear it, undefined to leave it; malformed values throw. */
export function mcpPivotRequest(value: unknown): PivotPoint | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("rotationPivot must be { x, z, elevation } in mm, or null to clear it");
  }
  const { x, z, elevation } = value as Record<string, unknown>;
  if (![x, z, elevation].every((part) => typeof part === "number" && Number.isFinite(part))) {
    throw new Error("rotationPivot must be { x, z, elevation } in mm, or null to clear it");
  }
  return { x: x as number, y: elevation as number, z: z as number };
}

export function compactShapeSummary(shape: WorkplaneShape, index: number) {
  const childSummary = shape.groupedShapes
    ?.map((child) => `${child.kind}${child.hole ? "H" : "S"}${child.importedMesh ? "I" : ""}`)
    .join("+");
  return [
    `${index}:${shape.kind}${shape.hole ? "H" : "S"}${shape.importedMesh ? "I" : ""}${shape.imagePlate ? "P" : ""}`,
    `g${shape.groupedShapes?.length ?? 0}`,
    `tri${shape.importedMesh?.triangleCount ?? 0}`,
    `edge${shape.edgeTreatments?.map((feature) => `${feature.kind}:${feature.amount}:${feature.edgeCount}:${feature.chamferAngle ?? ""}${feature.endAmount !== undefined ? `>${feature.endAmount}` : ""}${feature.sideAmount !== undefined ? `/${feature.sideAmount}` : ""}${feature.concave ? "~" : ""}`).join("|") ?? ""}`,
    `viewEdges${shape.cadDisplayEdges?.length ?? "auto"}v${shape.cadDisplayEdgesVersion ?? 0}`,
    `edgeResize${shape.edgeResizeMode ?? "scale"}`,
    `brep${shape.cadBrep?.length ?? 0}`,
    `prim${shape.cadPrimitiveFrame ? `${shape.cadPrimitiveFrame.kind}:${shape.cadPrimitiveFrame.width}:${shape.cadPrimitiveFrame.depth}:${shape.cadPrimitiveFrame.height}` : ""}`,
    `p${Number(shape.x.toFixed(2))},${Number(shape.z.toFixed(2))},${Number((shape.elevation ?? 0).toFixed(2))}`,
    `d${Number(shapeWidth(shape).toFixed(2))}x${Number(shapeDepth(shape).toFixed(2))}x${Number(shape.height.toFixed(2))}`,
    `r${Number((shape.rotationX ?? 0).toFixed(1))},${Number(shape.rotation.toFixed(1))},${Number((shape.rotationZ ?? 0).toFixed(1))}`,
    `m${shape.mirrorX ? "x" : ""}${shape.mirrorY ? "y" : ""}${shape.mirrorZ ? "z" : ""}`,
    childSummary ? `c[${childSummary}]` : "c[]",
  ].join(",");
}

/** Runde Koerper, deren Seitenzahl ohne eigene Angabe der Groesse folgt. */
const MCP_FOLLOWING_SIDE_KINDS = new Set<ShapeKind>(["cylinder", "ellipse", "cone", "head", "tube", "ring"]);

function mcpShapeSettings(shape: WorkplaneShape): Record<string, string | number | boolean> | undefined {
  const settings: Record<string, string | number | boolean> = {};
  MCP_SHAPE_SETTING_KEYS.forEach((key) => {
    // A typed angle counts only while the body still has it (taperAngle.ts).
    const value = key === "taperAngleWidth" ? heldTaperAngle(shape, "width") : key === "taperAngleDepth" ? heldTaperAngle(shape, "depth") : shape[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      settings[key] = value;
    } else if (key === "gridfinityOutline" && Array.isArray(value)) {
      // As the plate's box stretches it (#1061), so that given back it keeps the box.
      settings[key] = JSON.stringify(gridfinityOutlinePoints(shape)?.map((p) => ({ x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 })));
    } else if ((key === "bentTubeSegments" || key === "gridfinityDividerPositionsX" || key === "gridfinityDividerPositionsZ" || key === "gridfinityCompartmentLabels" || key === "gridfinityCompartmentSplits" || key === "gridfinityOpenings" || key === "gridfinityPuzzleSides") && Array.isArray(value)) {
      // Eine Liste passt nicht in die flache Auskunft; als Text geht sie
      // hinaus und wird so auch wieder angenommen.
      settings[key] = JSON.stringify(value);
    } else if (key === "gridfinityStrip" && value && typeof value === "object") {
      // A padding strip's joins (Discussion #2236) as text, taken back so too.
      settings[key] = JSON.stringify(value);
    } else if (key === "vase" && value && typeof value === "object") {
      // The vase's many settings go out as text too, only those that differ from the defaults; one's own picture for a
      // relief by its size alone (given back so, the vase keeps the picture it has).
      settings[key] = JSON.stringify(vaseSettingsWithoutPictureData(vaseSettingsChanges(value)));
      const frame = { width: shape.width ?? shape.size, depth: shape.depth ?? shape.size, height: shape.height };
      Object.assign(settings, mcpShadePhotosReport(vaseSettingsInFrame(value, frame.width, frame.depth, frame.height), frame));
    } else if (key === "pictureFrame" && value && typeof value === "object") {
      // A picture frame's settings go out whole, as text: sent back as they are, they give the same frame.
      settings[key] = JSON.stringify(normalizePictureFrameSettings(shape.pictureFrame));
      // Hangers asked for where the moulding has no room for them are left out; the AI hears it, as the panel says it.
      if (pictureFrameHangerLayout(shape.pictureFrame).noRoom) settings.pictureFrameHangersNoRoom = true;
      // A hinge between two pictures gives way to a shared bar where the outline has no straight side for it.
      if (pictureFramePair(shape.pictureFrame).noRoom) settings.pictureFrameHingeNoRoom = true;
      // So are turn buttons; a frame that has room for some of them says how many it got.
      const turn = pictureFrameTurnLayout(shape.pictureFrame);
      if (turn.noRoom) settings.pictureFrameTurnButtonsNoRoom = true;
      else if (turn.buttons.length) settings.pictureFrameTurnButtons = turn.buttons.length;
    } else if ((key === "lithophane" || key === "lithophaneStand") && shape.kind === key && !shape.importedMesh && !shape.groupedShapes?.length) {
      // A lithophane's settings and its stand's, whole as text; the photo by its size alone (lithophane/mcp.ts).
      Object.assign(settings, mcpLithophaneReport(shape));
    } else if (key === "patties" && shape.patties) {
      // A pattern plate's settings go out whole, as text: sent back as they are, they give the same plate.
      settings[key] = JSON.stringify(normalizePatties(shape.patties));
    }
  });
  // Steht keine Seitenzahl im Objekt, folgt sie der Groesse. Dann gehoert hier
  // hin, wie viele Seiten gerade wirklich gezeichnet werden - und der Hinweis,
  // dass die Zahl mitwandert, sobald das Objekt waechst.
  // A straight tube or ring all of square, hexagonal or octagonal faces (#2556) has no round side to count (Antigravity, round 34).
  const tubeProfiles = shape.kind === "tube" || shape.kind === "ring" ? tubeProfilesOf(shape) : null;
  const roundSides = !tubeProfiles || tubeProfileHasRoundCurve(tubeProfiles.profile, tubeProfiles.innerProfile);
  if (MCP_FOLLOWING_SIDE_KINDS.has(shape.kind) && shape.sides === undefined && roundSides) {
    settings.sides = roundSideCount(undefined, shapeWidth(shape), shapeDepth(shape));
    settings.sidesFollowSize = true;
  }
  // An egg says how many sides it is drawn with: halves that go into each other are never coarser than their size asks.
  if (isParametricEgg(shape)) {
    settings.sides = eggSides(shape);
    // The hole and the neck as built: a small egg has room for less than was asked. Not below what the bridge takes back.
    const plan = eggPlan(shape);
    const hole = Math.round(plan.holeRadius * 2e3) / 1e3;
    if (typeof settings.eggHole === "number" && settings.eggHole > hole && hole >= MIN_EGG_HOLE) settings.eggHole = hole;
    const neck = plan.joint ? Math.floor(plan.joint.neck * 1e3) / 1e3 : 0;
    if (typeof settings.eggNeck === "number" && plan.parts !== "hinge" && settings.eggNeck > neck && neck >= MIN_EGG_NECK) settings.eggNeck = neck;
    // An open wall kept from halves means nothing on an egg in one piece, and the bridge would refuse it if sent back.
    if (!eggHasOpenWall(shape)) {
      for (const key of ["eggOpenWall", "eggOpenWallCell", "eggOpenWallWeb", "eggOpenWallSeed", "eggOpenWallSupportFree"]) delete settings[key];
    }
    if (shape.sides === undefined) settings.sidesFollowSize = true;
  }
  // Ein Uebergang meldet seine Enden so, wie der Koerper sie zeigt, nicht wie sie gespeichert sind (#188).
  if (shape.kind === "loft") Object.assign(settings, mcpLoftSettings(shape));
  // A shaped cylinder reports its bulges, rims and wall as built (shapedCylinderPlan), matching ShapeInspector.
  if (shape.kind === "shapedCylinder" && !shape.importedMesh && !shape.groupedShapes?.length) Object.assign(settings, mcpShapedCylinderSettings(shape));
  // A turning knob reports only the active grip's and centre's resolved values (turningKnobPlan), matching ShapeInspector.
  if (shape.kind === "turningKnob" && !shape.importedMesh && !shape.groupedShapes?.length) {
    for (const key of TURNING_KNOB_KEYS) delete settings[key];
    Object.assign(settings, mcpTurningKnobSettings(shape));
  }
  // A shelf connector reports only active resolved values (shelfConnectorPlan), matching ShapeInspector.
  if (shape.kind === "shelfConnector" && !shape.importedMesh && !shape.groupedShapes?.length) {
    for (const key of SHELF_CONNECTOR_KEYS) delete settings[key];
    Object.assign(settings, mcpShelfConnectorSettings(shape));
  }
  // A pipe fitting reports only active resolved values (pipeFittingPlan), matching ShapeInspector.
  if (shape.kind === "pipeFitting" && !shape.importedMesh && !shape.groupedShapes?.length) {
    for (const key of PIPE_FITTING_KEYS) delete settings[key];
    Object.assign(settings, mcpPipeFittingSettings(shape));
  }
  // A panel scale reports only active resolved values for its dial or linear mode, matching ShapeInspector.
  if (shape.kind === "panelScale" && !shape.importedMesh && !shape.groupedShapes?.length) {
    for (const key of PANEL_SCALE_KEYS) delete settings[key];
    Object.assign(settings, mcpPanelScaleSettings(shape));
  }
  // Tube and Bent Tube report active resolved bell end settings (matching ShapeInspector).
  if ((shape.kind === "tube" || shape.kind === "ring") && !shape.importedMesh && !shape.groupedShapes?.length) {
    const bell = tubeBellPlan(shape);
    if (bell.active && bell.effectiveBellEnd !== "none") {
      settings.bellEnd = bell.effectiveBellEnd;
      settings.bellDepth = bell.depth;
      settings.bellClearance = bell.clearance;
    } else {
      delete settings.bellEnd;
      delete settings.bellDepth;
      delete settings.bellClearance;
    }
  }
  if (shape.kind === "bentTube" && !shape.importedMesh && !shape.groupedShapes?.length) {
    const bell = bentTubeBellPlanFromSettings(bentTubeSettings(shape));
    if (bell.active && bell.effectiveBellEnd !== "none") {
      settings.bellEnd = bell.effectiveBellEnd;
      settings.bellDepth = bell.depth;
      settings.bellClearance = bell.clearance;
    } else {
      delete settings.bellEnd;
      delete settings.bellDepth;
      delete settings.bellClearance;
    }
    // The dovetail ends as built: none on another profile or where the channel has no room for them.
    const dovetail = channelDovetailPlan(bentTubeSettings(shape));
    const branch = channelBranchPlan(bentTubeSettings(shape));
    if (dovetail.mode !== "none") {
      settings.channelDovetail = dovetail.mode;
      // Only a socket carries the gap.
      if (dovetail.mode === "end" && branch.end !== "socket") delete settings.channelDovetailGap;
      else settings.channelDovetailGap = dovetail.gap;
    } else {
      delete settings.channelDovetail;
      if (branch.end === "socket") settings.channelDovetailGap = dovetail.gap;
      else delete settings.channelDovetailGap;
    }
    if (branch.end) {
      settings.channelBranch = branch.end;
      settings.channelBranchLength = branch.branchLength;
    } else {
      delete settings.channelBranch;
      delete settings.channelBranchLength;
    }
  }
  // So do a corrugated sheet and a profile bar: the stored measures may be more than the section takes.
  if ((shape.kind === "corrugatedSheet" || shape.kind === "profileBar") && !shape.importedMesh && !shape.groupedShapes?.length) {
    Object.assign(settings, shape.kind === "profileBar" ? mcpProfileBarSettings(shape) : mcpCorrugatedSettings(shape));
    // A slot, bore or second cell the bar's type does not have is not there.
    const type = shape.kind === "profileBar" ? normalizeProfileBarType(shape.profileBarType) : null;
    if (type && type !== "slotted") {
      delete settings.profileBarBore;
      delete settings.profileBarDouble;
    } else if (type === "slotted" && !settings.profileBarDouble) {
      delete settings.profileBarDouble;
    }
    if (type && !PROFILE_BAR_SLOT_TYPES.has(type)) delete settings.profileBarSlot;
  }
  // And a gemstone: its rim as built, and only what its cut has.
  if (shape.kind === "gemstone" && !shape.importedMesh && !shape.groupedShapes?.length) {
    const gem = gemstoneLayout({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) });
    settings.gemGirdle = gem.girdle;
    if (gem.flatBack) delete settings.gemCrown;
    if (gem.cut === "cabochon") {
      delete settings.gemTable;
      delete settings.gemFlatBack;
    }
  }
  // A Gridfinity part's magnet measures as built (clamped to their limits).
  if (shape.kind === "gridfinity" && !shape.importedMesh && !shape.groupedShapes?.length) {
    const hole = gridfinityMagnetHole(shape);
    if (settings.gridfinityMagnetDiameter !== undefined) settings.gridfinityMagnetDiameter = hole.diameter;
    if (settings.gridfinityMagnetHeight !== undefined) settings.gridfinityMagnetHeight = hole.height;
    if (settings.gridfinityMagnetGap !== undefined) settings.gridfinityMagnetGap = hole.gap;
    if (settings.gridfinityMagnetShape !== undefined) settings.gridfinityMagnetShape = hole.shape;
  }
  // A counterbore's bridge layer thickness as built (0.05 to 2 mm and at most half the shaft).
  if (shape.kind === "counterbore" && !shape.importedMesh && !shape.groupedShapes?.length && settings.screwHoleBridge !== undefined) {
    const bridge = normalizeScrewHoleBridge(shape.screwHoleBridge, shape.height, shape.screwHoleHeadDepth, shape.kind);
    if (bridge > 0) settings.screwHoleBridge = bridge;
    else delete settings.screwHoleBridge;
  }
  // Durchmesser und Steigung sagen einer KI nicht, dass hier ein G1/2 steht;
  // der Name aus dem Groessenmenue sagt es, und er laesst sich zuruecksenden.
  const threadSize = mcpThreadSizeName(shape);
  if (threadSize) settings.threadSize = threadSize;
  // A washer by its screw size, as create_shape takes it (`washer`, #2556), when its measures are still the standard's.
  if (shape.kind === "tube" && shape.washer && tubeProfiles?.profile === "round" && tubeProfiles.innerProfile === "round") {
    const width = shapeWidth(shape);
    const washer = Math.abs(width - shapeDepth(shape)) < 0.01 ? washerSizeFor(width, tubeInnerDiameter(width, shape.bevel ?? 4), shape.height) : null;
    if (washer) settings.washer = washer;
  }
  return Object.keys(settings).length > 0 ? settings : undefined;
}

export type McpFacePoint = { point: PivotPoint; normal: PivotPoint };

/** The point on a face and its normal in an MCP call, or null unless both are there and the normal has a direction. */
export function mcpFacePoint(value: unknown): McpFacePoint | null {
  const { point, normal } = (value ?? {}) as Record<string, unknown>;
  const vec3 = (entry: unknown) => (Array.isArray(entry) && entry.length === 3 && entry.every((part) => typeof part === "number" && Number.isFinite(part))
    ? { x: entry[0] as number, y: entry[1] as number, z: entry[2] as number }
    : null);
  const [at, out] = [vec3(point), vec3(normal)];
  return at && out && out.x ** 2 + out.y ** 2 + out.z ** 2 >= 1e-12 ? { point: at, normal: out } : null;
}

/** The faces push_face takes as a list: a side's name or a point and normal each; null when it takes just the one face. */
export function mcpPushFaceTargets(params: Record<string, unknown>): Array<string | McpFacePoint> | null {
  const { targetFaces } = params;
  if (targetFaces === undefined || targetFaces === null) return null;
  if (!Array.isArray(targetFaces) || targetFaces.length === 0) throw new Error("targetFaces must list at least one face");
  if ([params.targetFace, params.point, params.normal].some((value) => value !== undefined && value !== null)) {
    throw new Error("Give targetFaces, or targetFace or point and normal for one face, not both");
  }
  return targetFaces.map((entry: unknown, index) => {
    const face = typeof entry === "string" ? entry : mcpFacePoint(entry);
    if (!face) throw new Error(`targetFaces[${index}] must be a side (top, bottom, left, right, front or back), or { point: [x, y, z], normal: [x, y, z] }`);
    return face;
  });
}

/** How many parts of one object an answer describes in full, over all its levels; a perforated plate has hundreds. */
const MCP_PARTS_IN_FULL = 30;

/** The parts of a group: the first ones in full, each further one with what names it (audit gp34-77). */
function mcpGroupParts(parts: WorkplaneShape[], left: { parts: number }): Pick<LayerlingMcpShapeSummary, "children" | "childrenInBrief"> {
  const inFull = Math.min(left.parts, parts.length);
  left.parts -= inFull;
  const children = parts.map((part, index) => (index < inFull ? shapeSummary(part, left) : {
    id: part.id,
    name: part.name,
    kind: part.kind,
    hole: Boolean(part.hole),
    ...(part.groupedShapes?.length ? { groupedCount: part.groupedShapes.length } : {}),
  }));
  return { ...(inFull < parts.length ? { childrenInBrief: parts.length - inFull } : {}), children };
}

/** A surface texture as the AI reads it: settings without raw pixel data or letter outlines, matching texture_surface. */
function mcpSurfaceTextureSummary(shape: WorkplaneShape) {
  const texture = shape.surfaceTexture;
  if (!texture) return undefined;
  const { masks, textOutline: _outline, imageOwn, ...rest } = texture;
  return {
    ...rest,
    imageOwn: imageOwn ? { width: imageOwn.width, height: imageOwn.height } : null,
    masks: masks.length,
    changeable: Boolean(surfaceTextureEntry(shape)),
  };
}

/** What a tyre or rim is built differently from its settings (modelWheelEdit.ts); nothing for any other shape. */
function wheelNotesOf(shape: WorkplaneShape): { wheelNotes?: string[] } {
  const notes = wheelNotes(shape);
  return notes.length ? { wheelNotes: notes } : {};
}

/** A sign's settings as layerling reads them, not as a file happens to hold them. */
function lightLettersSummary(shape: WorkplaneShape) {
  const record = shape.lightLetters ? normalizeLightLettersRecord(shape.lightLetters) : null;
  return record ? { lightLetters: { settings: record.settings, ...(record.outline ? { outline: true as const } : {}) } } : {};
}

export function mcpShapeSummary(shape: WorkplaneShape): LayerlingMcpShapeSummary {
  return shapeSummary(shape, { parts: MCP_PARTS_IN_FULL });
}

/** The gap a U channel's lid is built with: a low channel leaves less room than was asked for. */
function uChannelLidGap(shape: WorkplaneShape) {
  const { size, wall, lidPlay } = bentTubeSettings(shape);
  return Math.round(uChannelLidHookPlay(size, wall, lidPlay ?? 0) * 1e4) / 1e4;
}

/** Whether a U channel's lid still follows a channel: once its edges were worked on it cannot be rebuilt from one. */
function mcpLidFollows(shape: WorkplaneShape, scene?: readonly WorkplaneShape[]) {
  return shape.kind === "bentTube" && !shape.edgeTreatments?.length && lidFollows(shape, scene);
}

/**
 * A body as it is among the others: a carriage whose rail is not there (in a group, opened as one) is on none, and a
 * U channel's lid follows no channel that is not there.
 */
export function mcpSceneSummary(shape: WorkplaneShape, scene: readonly WorkplaneShape[]): LayerlingMcpShapeSummary {
  if (shape.bentTubeLid) {
    const summary = mcpShapeSummary(shape);
    return { ...summary, uChannelLid: { ...summary.uChannelLid!, follows: mcpLidFollows(shape, scene) } };
  }
  const of = shape.linearCarriage?.rail?.of;
  if (!of || scene.some((other) => other.id === of)) return mcpShapeSummary(shape);
  const { rail: _rail, ...linearCarriage } = shape.linearCarriage!;
  return mcpShapeSummary({ ...shape, linearCarriage });
}

function shapeSummary(shape: WorkplaneShape, left: { parts: number }): LayerlingMcpShapeSummary {
  return {
    id: shape.id,
    name: shape.name,
    kind: shape.kind,
    color: shape.color,
    hole: Boolean(shape.hole),
    locked: Boolean(shape.locked),
    ...(shape.shapeLocked ? { shapeLocked: true } : {}),
    hidden: Boolean(shape.hidden),
    ...(shape.listFolder ? { folder: shape.listFolder } : {}),
    position: {
      x: shape.x,
      z: shape.z,
      elevation: shape.elevation ?? 0,
    },
    dimensions: {
      width: shapeWidth(shape),
      depth: shapeDepth(shape),
      height: shape.height,
      size: shape.size,
    },
    rotation: {
      x: shape.rotationX ?? 0,
      y: shape.rotation,
      z: shape.rotationZ ?? 0,
    },
    mirror: {
      x: Boolean(shape.mirrorX),
      y: Boolean(shape.mirrorY),
      z: Boolean(shape.mirrorZ),
    },
    rotationPivot: mcpPivotSummary(shape),
    edgeTreatments: shape.edgeTreatments ?? [],
    settings: mcpShapeSettings(shape),
    groupedCount: shape.groupedShapes?.length ?? 0,
    // A U channel's lid (Discussion #2929): its settings are those of the channel it fits.
    ...(shape.bentTubeLid ? { uChannelLid: { follows: mcpLidFollows(shape), gap: uChannelLidGap(shape) } } : {}),
    // What a group does with its parts when it is resized (Discussion #526).
    ...(offersGroupResize(shape) ? { groupResize: shape.groupResize ?? "stretch" } : {}),
    // A hull: whether its parts' own holes stay open (Discussion #1440).
    ...(shape.groupOperation === "hull" && shape.groupedShapes?.length ? { keepHoles: Boolean(shape.hullKeepHoles) } : {}),
    // A loft through three sketches or more: whether its walls run smoothly through them (Discussion #3164).
    ...(offersSmoothLoft(shape) ? { smooth: Boolean(shape.sketchLoftSmooth) } : {}),
    // A blend: how its parts flow into each other (Discussion #2166).
    ...(shape.groupOperation === "blend" && shape.groupedShapes?.length ? { blendRadius: drawnBlendRadius(shape), blendDetail: shape.blendDetail ?? "medium" } : {}),
    importedTriangles: shape.importedMesh?.triangleCount ?? 0,
    cadDisplayEdgeCount: shape.cadDisplayEdges?.length ?? null,
    sketchPointCount: shape.sketchProfile?.points.length ?? 0,
    sketchSegmentCount: shape.sketchProfile?.segments.length ?? 0,
    ...(shape.sketchOperation ? { sketchOperation: shape.sketchOperation } : {}),
    ...(shape.sketchRevolve?.smoothness ? { revolveSmoothness: shape.sketchRevolve.smoothness } : {}),
    ...(shape.sketchProfile && shape.sketchOperation !== "revolve" && shape.sketchOperation !== "sweep"
      ? { sketchStroke: shape.sketchProfile.stroke ?? null, silhouette: Boolean(shape.sketchProfile.silhouette), sketchInset: shape.sketchProfile.inset ?? null }
      : {}),
    // A text's fill (#215) reads like a sketch body's: its stroke, and whether the counters are left out.
    ...(shape.kind === "text" ? { textStroke: shape.textStroke ?? null, textSilhouette: Boolean(shape.textSilhouette), textStretch: Boolean(shape.textStretch), textVertical: Boolean(shape.textVertical), textTwoLines: Boolean(shape.textTwoLines), textPlate: Boolean(shape.textPlate), textSpacing: shape.textSpacing ?? 0, textKerning: Boolean(shape.textKerning), textLetterWidth: shape.textLetterWidth ?? 100, textFullCircle: Boolean(shape.textFullCircle), textPath: shape.textPath ?? null, textEdge: shape.textEdge ?? null } : {}),
    // A name tag's key ring hole (#215), on the layers it goes through; the bottom one carries the ear.
    ...(shape.kind === "text" && shape.textKeyring ? { textKeyring: shape.textKeyring } : {}),
    ...(shape.kind === "text" && shape.textKeyring2 ? { textKeyring2: shape.textKeyring2 } : {}),
    ...(shape.textCable ? { textCable: shape.textCable } : {}),
    ...((shape.textFlush ?? shape.sketchProfile?.flush) ? { textFlush: shape.textFlush ?? shape.sketchProfile!.flush } : {}),
    // The text on a tag's back, and the part that fills it with a colour.
    ...(shape.textBack ? { textBack: shape.textBack } : {}),
    ...(shape.textBackFill ? { textBackFill: true } : {}),
    ...(shape.cylinderWrap ? { cylinderWrap: shape.cylinderWrap } : {}),
    // A picture laid out as a guide (#680): in the list it reads as a box, and it is never printed.
    ...(shape.imagePlate ? { referenceImage: true } : {}),
    ...(shape.transparent ? { transparent: true } : {}),
    ...(shape.keepShapeZone ? { keepShapeZone: true } : {}),
    // A rounded box's own radius at each corner (back left, back right, front right, front left); cornerFillet set
    // through update_object takes their place.
    ...(shape.cornerFillets ? { cornerFillets: [...shape.cornerFillets] } : {}),
    // A name tag's logo, without its outline: where it stands, its size and whether it is drawn with the letters.
    ...(shape.textLogo ? { textLogo: { place: shape.textLogo.place, size: shape.textLogo.size, draw: shape.textLogo.draw } } : {}),
    ...(shapeFinish(shape) ? { finish: shapeFinish(shape) } : {}),
    ...(shape.multicolor ? { multicolor: true } : {}),
    // A lid and an insert say which body they were made for.
    ...(shape.lidFor ? { lidFor: shape.lidFor.body } : {}),
    ...(shape.insertFor ? { insertFor: shape.insertFor.body } : {}),
    ...(shape.vaseAssembled !== undefined ? { vaseAssembled: shape.vaseAssembled } : {}),
    ...wheelNotesOf(shape),
    ...(shape.layeredText ? { layeredText: true } : {}),
    ...(shape.layeredIcon ? { layeredIcon: true } : {}),
    // A QR code (#553): the text and the choices it was made with.
    ...(shape.qrCode ? { qrCode: shape.qrCode } : {}),
    ...(shape.sbcBoard ? { sbcBoard: shape.sbcBoard } : {}),
    ...(shape.fan ? { fan: shape.fan } : {}),
    ...(shape.stepperMotor ? { stepperMotor: shape.stepperMotor } : {}),
    ...(linearRailOf(shape) ? { linearRail: shape.linearRail } : {}),
    ...(linearCarriageOf(shape) ? { linearCarriage: shape.linearCarriage } : {}),
    ...(shape.energyChain ? { energyChain: shape.energyChain } : {}),
    ...(shape.foldingHandle ? { foldingHandle: shape.foldingHandle } : {}),
    ...(shape.frenchCleat ? { frenchCleat: shape.frenchCleat } : {}),
    // The settings only: the pockets' outlines are long and say nothing a caller needs.
    ...(shape.toolInsert ? { toolInsert: { settings: shape.toolInsert.settings, pockets: shape.toolInsert.pockets.rings.length } } : {}),
    // A glowing sign: its settings; an outline it was made from is long too, so only whether there is one.
    ...lightLettersSummary(shape),
    // A surface texture: its settings (without raw pixel data or letter outlines), masks as a count, and whether it can still be changed.
    ...(shape.surfaceTexture ? { surfaceTexture: mcpSurfaceTextureSummary(shape) } : {}),
    ...(shape.surfaceTextureLayers?.length ? { surfaceTextureLayers: shape.surfaceTextureLayers.map((layer) => ({ pattern: layer.pattern, faces: layer.faces.length, ...(layer.region ? { region: layer.region.points.length } : {}) })) } : {}),
    // Paint (paint.ts): how many strokes the body carries and the colours they show.
    ...(shape.paint?.length ? { paint: { strokes: shape.paint.length, colors: paintColors(shape) } } : {}),
    ...(shape.groupedShapes ? mcpGroupParts(withoutWaitingPart(shape).groupedShapes!, left) : {}),
  };
}

/**
 * Validates and merges an MCP `stroke` object for sketch or text bodies: refuses non-objects, unknown align/join/cap
 * words, and non-finite or out-of-range widths/edges; treats null subfields as omitted (edge: null or 0 clears edge).
 */
export function mcpStrokeParam(
  value: unknown,
  base: SketchStroke | undefined,
  options?: { requireWidth?: boolean; textNarrowerDefault?: boolean; /** A text: no open line, so no side either. */ closedOnly?: boolean },
): SketchStroke {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("stroke must be an object with width, align, join or cap, or null for filled");
  }
  const raw = value as Record<string, unknown>;
  if (raw.align !== undefined && raw.align !== null && (typeof raw.align !== "string" || !(SKETCH_STROKE_ALIGNS as readonly string[]).includes(raw.align))) {
    throw new Error(`stroke.align must be one of ${SKETCH_STROKE_ALIGNS.join(", ")}`);
  }
  if (raw.join !== undefined && raw.join !== null && (typeof raw.join !== "string" || !(SKETCH_STROKE_JOINS as readonly string[]).includes(raw.join))) {
    throw new Error(`stroke.join must be one of ${SKETCH_STROKE_JOINS.join(", ")}`);
  }
  if (raw.cap !== undefined && raw.cap !== null && (typeof raw.cap !== "string" || !(SKETCH_STROKE_CAPS as readonly string[]).includes(raw.cap))) {
    throw new Error(`stroke.cap must be one of ${SKETCH_STROKE_CAPS.join(", ")}`);
  }
  if (raw.side !== undefined && raw.side !== null && raw.side !== "left" && raw.side !== "right") {
    throw new Error("stroke.side must be left or right, or null for a centred line");
  }
  if (raw.width !== undefined && raw.width !== null) {
    if (typeof raw.width !== "number" || !Number.isFinite(raw.width) || raw.width < MIN_SKETCH_STROKE_WIDTH || raw.width > MAX_SKETCH_STROKE_WIDTH) {
      throw new Error(`stroke.width must be a number from ${MIN_SKETCH_STROKE_WIDTH} to ${MAX_SKETCH_STROKE_WIDTH} mm`);
    }
  } else if (options?.requireWidth && !base) {
    throw new Error(`stroke.width must be a number from ${MIN_SKETCH_STROKE_WIDTH} to ${MAX_SKETCH_STROKE_WIDTH} mm`);
  }
  if (raw.edge !== undefined && raw.edge !== null) {
    if (typeof raw.edge !== "number" || !Number.isFinite(raw.edge) || raw.edge < 0 || raw.edge > MAX_SKETCH_STROKE_WIDTH) {
      throw new Error(`stroke.edge must be a number from 0 to ${MAX_SKETCH_STROKE_WIDTH} mm`);
    }
  }
  const nextAlign = (raw.align ?? base?.align ?? DEFAULT_SKETCH_STROKE.align) as SketchStroke["align"];
  const defaultWidth = options?.textNarrowerDefault && !base && nextAlign === "shrink" ? DEFAULT_NARROWER_WIDTH : DEFAULT_SKETCH_STROKE.width;
  const merged: Record<string, unknown> = {
    ...DEFAULT_SKETCH_STROKE,
    width: defaultWidth,
    ...base,
    ...(raw.width !== undefined && raw.width !== null ? { width: raw.width } : {}),
    ...(raw.align !== undefined && raw.align !== null ? { align: raw.align } : {}),
    ...(raw.join !== undefined && raw.join !== null ? { join: raw.join } : {}),
    ...(raw.cap !== undefined && raw.cap !== null ? { cap: raw.cap } : {}),
  };
  if (raw.edge === null || raw.edge === 0) delete merged.edge;
  else if (typeof raw.edge === "number") merged.edge = raw.edge;
  if (raw.side === null || options?.closedOnly) delete merged.side;
  else if (raw.side !== undefined) merged.side = raw.side;
  const stroke = normalizeSketchStroke(merged);
  if (!stroke) throw new Error(`stroke.width must be a number from ${MIN_SKETCH_STROKE_WIDTH} to ${MAX_SKETCH_STROKE_WIDTH} mm`);
  return stroke;
}

/**
 * The sketch with the fill an MCP command asks for (#197), or null when it asks for none:
 * `stroke` as an object sets the stroke (missing values keep the current ones), null or false
 * makes it an area again; `silhouette` leaves the holes out or brings them back.
 */
export function mcpSketchFillProfile(profile: SketchProfile, params: Record<string, unknown>): SketchProfile | null {
  if (params.silhouette !== undefined && params.silhouette !== null && typeof params.silhouette !== "boolean") {
    throw new Error("silhouette must be true or false");
  }
  const strokeRequested = params.stroke !== undefined;
  const silhouetteRequested = typeof params.silhouette === "boolean";
  if (!strokeRequested && !silhouetteRequested) return null;
  const next: SketchProfile = { ...profile };
  if (strokeRequested) {
    if (params.stroke === null || params.stroke === false) {
      delete next.stroke;
    } else {
      next.stroke = mcpStrokeParam(params.stroke, profile.stroke);
    }
  }
  if (silhouetteRequested) {
    if (params.silhouette) next.silhouette = true;
    else delete next.silhouette;
  }
  return next;
}

/** A text font an MCP command names: a font of one's own by id or by name becomes its id; null for anything else. */
export function mcpTextFont(value: string) {
  if (isCustomFontId(value)) return value;
  const wanted = value.trim().toLowerCase();
  return customFontList().find((font) => font.name.toLowerCase() === wanted)?.id ?? null;
}

/**
 * The font an MCP command names for a Gridfinity bin's letters (#1308): a built-in one, or a font of one's own by its name
 * or id. The shape defaults would drop any other without a word, so it is refused here.
 */
export function mcpGridfinityLabelFont(value: unknown) {
  const font = typeof value !== "string" ? null : GRIDFINITY_LABEL_FONTS.includes(value) ? value : mcpTextFont(value);
  if (!font) throw new Error(`gridfinityLabelFont must be one of ${GRIDFINITY_LABEL_FONTS.join(", ")}, or a font of one's own by its name or id (layerling_list_fonts)`);
  return font;
}

/** The transition's values as the body shows them, under the names a command sets them by. */
function mcpLoftSettings(shape: WorkplaneShape): Record<string, string | number> {
  const m = loftMeasures(shape);
  const { bottomLip, topLip } = loftEffectiveLips(m, shape.height);
  return {
    loftBottomOutline: m.bottomOutline, loftTopOutline: m.topOutline,
    loftBottomWidth: m.bottomWidth, loftBottomDepth: m.bottomDepth, loftTopWidth: m.topWidth, loftTopDepth: m.topDepth,
    loftBottomCorner: m.bottomCorner, loftTopCorner: m.topCorner, loftBottomSides: m.bottomSides, loftTopSides: m.topSides,
    loftOffsetX: m.offsetX, loftOffsetZ: m.offsetZ, loftWall: m.wall, loftTopWall: m.topWall,
    loftBottomLip: bottomLip, loftTopLip: topLip,
    loftTwist: m.twist, loftTiltX: m.tiltX, loftTiltZ: m.tiltZ, loftSmooth: m.smooth, loftSegments: m.segments,
    // Sections between the ends (#1034) go out as JSON text, as the flat answer has no lists; it is taken back as such.
    ...(m.middles.length ? { loftSections: JSON.stringify(m.middles), loftThrough: m.through } : {}),
  };
}

/** A measure as asked for, or as it was built where the shape held it to less or more. */
function builtMeasure(asked: number | undefined, made: number) {
  return asked !== undefined && Math.abs(asked - made) < 0.005 ? asked : Math.floor(made * 100 + 1e-6) / 100;
}

/** The sheet's measures as its section takes them, as the properties show them. */
function mcpCorrugatedSettings(shape: WorkplaneShape): Record<string, string | number> {
  const layout = corrugatedLayout({ ...shape, width: shapeWidth(shape) });
  return {
    corrugatedType: layout.type,
    corrugatedThickness: builtMeasure(shape.corrugatedThickness, layout.thickness),
    corrugatedPitch: builtMeasure(shape.corrugatedPitch, layout.pitch),
  };
}

/** The bar's measures as its section takes them, as the properties show them: those its type has. */
function mcpProfileBarSettings(shape: WorkplaneShape): Record<string, string | number> {
  const layout = profileBarLayout({ ...shape, width: shapeWidth(shape), hole: false });
  // The filler of a slotted bar has that bar's slot for its section: its play is all it can be asked for.
  if (shape.profileBarFill) return { profileBarType: "insert", profileBarClearance: shape.profileBarFill.play, ...(shape.profileBarFill.snap !== undefined ? { profileBarSnap: shape.profileBarFill.snap } : {}), ...(shape.profileBarFill.of ? { profileBarFillerOf: shape.profileBarFill.of } : {}) };
  return {
    profileBarType: layout.type,
    profileBarWeb: builtMeasure(shape.profileBarWeb, layout.web),
    profileBarFlange: builtMeasure(shape.profileBarFlange, layout.flange),
    profileBarRadius: builtMeasure(shape.profileBarRadius, layout.radius),
    ...(PROFILE_BAR_SLOT_TYPES.has(layout.type) ? { profileBarSlot: builtMeasure(shape.profileBarSlot, layout.slot) } : {}),
    ...(layout.type === "slotted" ? { profileBarBore: builtMeasure(shape.profileBarBore, layout.bore) } : {}),
    ...(shape.profileBarClearance !== undefined ? { profileBarClearance: builtMeasure(shape.profileBarClearance, normalizeProfileBarClearance(shape.profileBarClearance)) } : {}),
  };
}

/** The shaped cylinder's values as built (shapedCylinderPlan), matching ShapeInspector. */
function mcpShapedCylinderSettings(shape: WorkplaneShape): Record<string, string | number> {
  const plan = shapedCylinderPlan({ width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height }, shape);
  const bulges = shapedBulges(shape);
  const built = builtMeasure;
  return {
    shapedTop: built(bulges.top, plan.top),
    shapedBottom: built(bulges.bottom, plan.bottom),
    shapedBottomMode: bulges.mode,
    shapedTopRim: built(normalizeShapedRim(shape.shapedTopRim), plan.topRim),
    shapedBottomRim: built(normalizeShapedRim(shape.shapedBottomRim), plan.bottomRim),
    shapedWall: plan.wall === null ? 0 : built(normalizeShapedWall(shape.shapedWall) ?? plan.wall, plan.wall),
    shapedSide: normalizeShapedSide(shape.shapedSide),
    shapedWidest: normalizeShapedWidest(shape.shapedWidest),
    shapedFullness: normalizeShapedFullness(shape.shapedFullness),
  };
}

/** The turning knob's active grip, collar and centre values as built (turningKnobPlan), matching ShapeInspector. */
function mcpTurningKnobSettings(shape: WorkplaneShape): Record<string, string | number> {
  const plan = turningKnobPlan(turningKnobFieldsOf(shape));
  const out: Record<string, string | number> = {
    turningKnobGrip: plan.grip,
  };
  if (plan.grip === "star") {
    out.turningKnobDiameter = plan.diameter;
    out.turningKnobLobes = plan.lobes;
    out.turningKnobNotchDepth = plan.notchDepth;
    out.turningKnobTipRadius = plan.tipRadius;
  } else if (plan.grip === "wing" || plan.grip === "pointer") {
    out.turningKnobLength = plan.length;
    out.turningKnobHubDiameter = plan.hubDiameter;
    out.turningKnobArmWidth = plan.armWidth;
    out.turningKnobArmTipWidth = plan.armTipWidth;
  } else {
    out.turningKnobDiameter = plan.diameter;
    out.turningKnobFlutes = plan.flutes;
    out.turningKnobFluteDepth = plan.fluteDepth;
  }
  out.turningKnobCollarHeight = plan.collarHeight;
  if (plan.collarHeight > 0) out.turningKnobCollarDiameter = plan.collarDiameter;
  out.turningKnobChamfer = plan.chamfer;
  out.turningKnobCenter = plan.center;
  if (plan.center === "hex") {
    out.turningKnobHexSize = plan.hexSize;
    if (plan.hexSize === "custom") {
      out.turningKnobHexAcrossFlats = plan.hexAcrossFlats;
      out.turningKnobHexHoleDiameter = plan.hexHoleDiameter;
    }
    out.turningKnobPocketDepth = plan.pocketDepth;
    out.turningKnobPocketSide = plan.pocketSide;
    out.turningKnobPocketRoom = plan.pocketRoom;
  } else if (plan.center === "insert") {
    out.turningKnobInsertSize = plan.insertSize;
    if (plan.insertSize === CUSTOM_THREAD_INSERT) {
      out.turningKnobInsertDiameter = plan.insertDiameter;
      out.turningKnobInsertLength = plan.insertLength;
    }
  } else if (plan.center === "shaft") {
    out.centerHoleSize = plan.centerHoleSize;
    if (plan.boreForm && plan.boreForm !== "round") {
      out.boreForm = plan.boreForm;
      out.boreFlat = plan.boreFlat;
      if (plan.boreForm === "spline") out.boreTeeth = plan.boreTeeth;
      if (plan.boreForm === "keyway") out.boreKeyWidth = plan.boreKeyWidth;
      if (plan.boreRotation !== 0) out.boreRotation = plan.boreRotation;
    }
    if (plan.boreClearance > 0) out.boreClearance = plan.boreClearance;
    out.turningKnobHoleDepth = plan.holeDepth;
  } else if (plan.center === "round") {
    out.centerHoleSize = plan.centerHoleSize;
    out.turningKnobHoleDepth = plan.holeDepth;
  }
  return out;
}

/** The shelf connector's active values as built (shelfConnectorPlan), matching ShapeInspector. */
function mcpShelfConnectorSettings(shape: WorkplaneShape): Record<string, string | number | boolean> {
  const plan = shelfConnectorPlan(shelfConnectorFieldsOf(shape));
  const is3d = plan.type === "corner3d";
  const out: Record<string, string | number | boolean> = {
    shelfConnectorType: plan.type,
    ...(is3d ? { shelfConnectorStandOnCorner: plan.standOnCorner } : {}),
    shelfConnectorPerArm: plan.perArm,
    shelfConnectorClearance: plan.clearance,
    shelfConnectorArmLength: plan.armLength,
    ...(!is3d ? { shelfConnectorGripDepth: plan.gripDepth } : {}),
    shelfConnectorWall: plan.wall,
    ...(!is3d ? { shelfConnectorBase: plan.base, shelfConnectorBaseScrews: plan.baseScrewsEnabled } : {}),
    shelfConnectorSideScrews: plan.sideScrewsEnabled,
  };
  if (plan.perArm) {
    if (plan.arms.includes("right")) out.shelfConnectorBoardRight = plan.armBoards.right;
    if (plan.arms.includes("left")) out.shelfConnectorBoardLeft = plan.armBoards.left;
    if (plan.arms.includes("front")) out.shelfConnectorBoardFront = plan.armBoards.front;
    if (plan.arms.includes("back")) out.shelfConnectorBoardBack = plan.armBoards.back;
    if (plan.arms.includes("bottom")) out.shelfConnectorBoardBottom = plan.armBoards.bottom;
    if (plan.arms.includes("side")) out.shelfConnectorBoardSide = plan.armBoards.side;
    if (plan.hasUnequalOpposite) out.shelfConnectorAlign = plan.align;
  } else {
    out.shelfConnectorBoardThickness = plan.boardThickness;
  }
  if (plan.type !== "straight") {
    out.shelfConnectorBrace = plan.brace;
    if (plan.brace !== "none") out.shelfConnectorBraceSize = plan.braceSize;
  }
  if ((!is3d && plan.baseScrewsEnabled) || plan.sideScrewsEnabled) {
    out.shelfConnectorScrewHole = plan.screwHole;
    out.shelfConnectorScrewHead = plan.screwHead;
    out.shelfConnectorCountersinkInside = plan.countersinkInside;
  }
  return out;
}

/** The pipe fitting's active values as built (pipeFittingPlan), matching ShapeInspector. */
function mcpPipeFittingSettings(shape: WorkplaneShape): Record<string, string | number | boolean> {
  const plan = pipeFittingPlan(pipeFittingFieldsOf(shape));
  const out: Record<string, string | number | boolean> = {
    pipeFittingType: plan.type,
    ...(pipeFittingSupportsCurvedBranch(plan.type) ? { pipeFittingCurvedBranch: plan.curvedBranch } : {}),
    ...(pipeFittingHasAngle(plan.type) ? { pipeFittingAngle: plan.angle } : {}),
    ...(pipeFittingHasBendRadius(plan.type, plan.curvedBranch) ? { pipeFittingBendRadius: plan.bendRadius } : {}),
    ...(plan.type === "coupler" ? { pipeFittingMiddleLength: plan.middleLength } : {}),
    pipeFittingWall: plan.wall,
    pipeFittingClearance: plan.clearance,
    pipeFittingEndAConnection: plan.ends.a.connection,
    pipeFittingEndADiameter: plan.ends.a.diameter,
    pipeFittingEndALength: plan.ends.a.length,
    ...(plan.type === "elbow" ? { pipeFittingEndACentre: plan.ends.a.centre } : {}),
    pipeFittingEndBConnection: plan.ends.b.connection,
    pipeFittingEndBDiameter: plan.ends.b.diameter,
    pipeFittingEndBLength: plan.ends.b.length,
    ...(plan.type === "elbow" ? { pipeFittingEndBCentre: plan.ends.b.centre } : {}),
  };
  if (pipeFittingHasEndC(plan.type)) {
    out.pipeFittingEndCConnection = plan.ends.c.connection;
    out.pipeFittingEndCDiameter = plan.ends.c.diameter;
    out.pipeFittingEndCLength = plan.ends.c.length;
  }
  if (pipeFittingHasEndD(plan.type)) {
    out.pipeFittingEndDConnection = plan.ends.d.connection;
    out.pipeFittingEndDDiameter = plan.ends.d.diameter;
    out.pipeFittingEndDLength = plan.ends.d.length;
  }
  return out;
}

/** The panel scale's active values as built (panelScaleSettings), matching ShapeInspector. */
function mcpPanelScaleSettings(shape: WorkplaneShape): Record<string, string | number | boolean> {
  const s = panelScaleSettings(shape);
  const isDial = s.panelScaleType === "dial";
  return {
    panelScaleType: s.panelScaleType,
    ...(isDial
      ? { panelScaleDiameter: s.panelScaleDiameter, panelScaleAngle: s.panelScaleAngle, panelScaleRotation: s.panelScaleRotation, panelScaleArc: s.panelScaleArc }
      : { panelScaleLength: s.panelScaleLength }),
    // Words set the major ticks themselves; the values and steps are only read without them.
    ...(panelScaleWords(s.panelScaleLabels).length > 0
      ? { panelScaleLabels: s.panelScaleLabels }
      : { panelScaleFrom: s.panelScaleFrom, panelScaleTo: s.panelScaleTo, panelScaleSteps: s.panelScaleSteps }),
    panelScaleMinor: s.panelScaleMinor,
    panelScaleTickLength: s.panelScaleTickLength,
    panelScaleTickWidth: s.panelScaleTickWidth,
    panelScaleTextSize: s.panelScaleTextSize,
    panelScaleNumbers: isDial
      ? (panelScaleDialShowsNumbers(s.panelScaleNumbers) ? "outside" : "none")
      : panelScaleLinearNumberSide(s.panelScaleNumbers),
  };
}
