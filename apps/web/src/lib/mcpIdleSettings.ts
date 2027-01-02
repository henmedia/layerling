import { bentTubeSettings } from "@/lib/bentTubeGeometry";
import { brickHasBore, brickHasGrip, brickSettings, brickTubesAndPins } from "@/lib/brick";
import { gridfinityLabelOutsideSlot, GRIDFINITY_MAGNET_EXTRA_DEPTH, gridfinityMagnetHole, gridfinityPlan, gridfinitySwapLabels, type GridfinityMagnetHole } from "@/lib/gridfinityGeometry";
import { latticeTowerSettings } from "@/lib/latticeTower";
import { lidStackNoFootFits, type LidType } from "@/lib/lidTool";
import { settingKinds } from "@/lib/mcpShapeSettingTable.mjs";
import { mcpLimitNote } from "@/lib/mcpLimits";
import { normalizeScrewHoleBridge } from "@/lib/screwHoleGeometry";
import { normalizeShaftBoreForm } from "@/lib/shaftBore";
import { normalizeShellGrid, shellGridMagnetHole } from "@/lib/shellGridLimits";
import { shelfConnectorPlan } from "@/lib/shelfConnector";
import { normalizeSkadisPart, skadisBoardHookPlaces, skadisDividerPlan } from "@/lib/skadisGeometry";
import { channelBranchPlan, channelDovetailPlan } from "@/lib/uChannelDovetail";
import { shapeDepth, shapeSupportsTaper, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Settings an AI passes that change nothing where another setting they need is missing, or where the setting belongs to
 * another shape kind. Refusing them would break calls that work today, so the answer says it instead; the tool
 * descriptions name the condition too, but are not read at that moment.
 */

type Answer = { object?: { id?: unknown; kind?: unknown }; slide?: { stops?: unknown; stopBumps?: unknown }; note?: unknown } & Record<string, unknown>;

const given = (value: unknown) => value !== undefined && value !== null;

/** A switch that is on, also where it was given as text, as the tools read it. */
const on = (value: unknown) => value === true || (typeof value === "string" && value.trim().toLowerCase() === "true");

/** A switch that is explicitly off, also where it was given as text, as the tools read it. */
const off = (value: unknown) => value === false || (typeof value === "string" && value.trim().toLowerCase() === "false");

/** What leans or twists a body (workplaneShapes.ts): no table names their kinds, and a kind without them drops them. */
const TAPER_KEYS = ["taperTopWidth", "taperTopDepth", "taperBottomWidth", "taperBottomDepth", "taperAngleWidth", "taperAngleDepth", "extrudeTwist", "extrudeTopOffsetX", "extrudeTopOffsetZ"] as const;

/** The settings of `names` that were given and switch something on: a 0, a false or "none" asks for nothing. */
const asked = (params: Record<string, unknown>, names: readonly string[]) => names.filter((name) => given(params[name]) && params[name] !== 0 && params[name] !== false && params[name] !== "none");

/** What an answer says about the magnet settings of `names` that were given (Discussion #2987), an empty text counting as left out; without a `hole` they did nothing, for the reason `why`. */
function magnetNotes(params: Record<string, unknown>, names: readonly string[], hole: GridfinityMagnetHole | null, why: string): string[] {
  const set = names.filter((name) => given(params[name]) && String(params[name]).trim());
  if (!set.length) return [];
  if (!hole) return [`${set.join(", ")} had no effect: ${why}.`];
  return [
    ...(hole.tooWide ? [`The magnet holes are ${Math.round(hole.width * 100) / 100} mm wide: no wider one leaves 1 mm of wall.`] : []),
    ...(hole.tooTall ? [`The magnet holes are ${hole.depth} mm deep, up to the foot's top: a magnet may be ${Math.round((hole.depth - GRIDFINITY_MAGNET_EXTRA_DEPTH) * 100) / 100} mm tall at most.`] : []),
  ];
}

/** Settings that came with 2.0.0 and need another setting beside them, or another part of the same shape. */
function idleNewSettings(shape: WorkplaneShape, params: Record<string, unknown>): string[] {
  const notes: string[] = [];
  const say = (names: readonly string[], why: string) => { if (names.length) notes.push(`${names.join(", ")} had no effect: ${why}.`); };
  if (!shapeSupportsTaper(shape.kind)) say(asked(params, TAPER_KEYS), `a ${shape.kind} cannot be tapered, twisted or leaned`);
  if (shape.kind === "gridfinity") {
    const plan = gridfinityPlan(shape);
    // A plate's separate padding has no holes either, but its floor follows the magnet's height as the plate's does.
    const magnet = ["gridfinityMagnetDiameter", ...(plan.strip && plan.magnets ? [] : ["gridfinityMagnetHeight"]), "gridfinityMagnetGap", "gridfinityMagnetShape"];
    const hole = plan.magnetHoles.length ? gridfinityMagnetHole(shape) : null;
    notes.push(...magnetNotes(params, magnet, hole, "this part has no magnet holes, which need gridfinityMagnets: true on a bin or a baseplate without an outline"));
    if (hole) {
      const clamped = mcpLimitNote(params, { gridfinityMagnetDiameter: hole.diameter, gridfinityMagnetHeight: hole.height, gridfinityMagnetGap: hole.gap });
      if (clamped) notes.push(clamped);
    }
    const sides = ["gridfinityHalfAtEdgeX", "gridfinityHalfAtEdgeZ"] as const;
    if (!plan.halfGrid) say(asked(params, ["gridfinityHalfAtEdge", ...sides]), "it needs a bin with gridfinityHalfGrid: true");
    else if (!plan.halfAtEdge) say(asked(params, sides), "it needs gridfinityHalfAtEdge: true");
    else say(asked(params, sides.filter((name) => plan.count[name === "gridfinityHalfAtEdgeX" ? "x" : "z"] % 2 === 0)), "an even number of cells stands on whole feet only");
    const heights = ["gridfinityLabelCatchShelf", "gridfinityLabelCatchWall"];
    if (shape.gridfinityLabelCatch !== true) say(heights.filter((name) => given(params[name])), "it needs gridfinityLabelCatch: true");
    else if ([...heights, "gridfinityLabelCatch"].some((name) => given(params[name]))) {
      const labels = gridfinitySwapLabels(shape);
      if (!labels.length) say(asked(params, ["gridfinityLabelCatch", ...heights]), "no label has a slot to hold it in: set gridfinityLabelSwap with a label shelf, or a wall label such as gridfinityLabelOutsideBack");
      else {
        if (labels.every(({ shelf }) => gridfinityLabelOutsideSlot(shelf))) say(asked(params, ["gridfinityLabelCatchShelf"]), "no label shelf has a slot (gridfinityLabelSwap)");
        if (!labels.some(({ shelf }) => gridfinityLabelOutsideSlot(shelf))) say(asked(params, ["gridfinityLabelCatchWall"]), "no outside wall takes a label (gridfinityLabelOutsideBack and its like)");
      }
    }
  }
  if (shape.kind === "brick") {
    const settings = brickSettings(shape);
    const has = brickTubesAndPins(settings);
    if (given(params.brickPlayBore) && !brickHasBore(settings)) {
      say(["brickPlayBore"], "this brick has no tube with a hole underneath (it takes a hollow underside and two studs or more each way, or a round part of one stud)");
    }
    if (given(params.brickPlayPins) && !has.pins) {
      say(["brickPlayPins"], "this brick has no thin pins underneath (they stand where a hollow brick is one stud wide and two or more long)");
    }
    if (given(params.brickPlayUnder)) {
      if (!brickHasGrip(settings)) {
        say(["brickPlayUnder"], "this brick has no tubes, pins or stud holes underneath to grip the brick below");
      } else if (!has.tubes && has.pins && settings.brickPlayPins !== undefined) {
        say(["brickPlayUnder"], "this brick has only thin pins underneath and brickPlayPins already sets their fit");
      }
    }
  }
  if (shape.kind === "latticeTower") {
    const { towerPart } = latticeTowerSettings(shape);
    if (towerPart !== "section" && towerPart !== "top") say(asked(params, ["towerFaceTop"]), `only a section and a top get narrower, not a ${towerPart}`);
    if (towerPart !== "wallBracket") say(asked(params, ["towerReach", "towerBracketHeight"]), "only towerPart wallBracket has them");
  }
  if (shape.kind === "skadis" && params.skadisPieceScrews === true && shape.skadisPieceScrews !== true) {
    notes.push("skadisPieceScrews had no effect: it needs skadisPart board with screw holes, split with skadisSplitBed.");
  }
  if (shape.kind === "skadis" && params.skadisBoardHooks === true) {
    if (shape.skadisBoardHooks !== true) notes.push("skadisBoardHooks had no effect: it needs skadisPart board.");
    else if (skadisBoardHookPlaces({ ...shape, width: shapeWidth(shape) }).length === 0) notes.push("skadisBoardHooks had no effect: the board has one slot only and no free place beside it for a hook; make it wider or taller.");
  }
  if (shape.kind === "skadis" && shape.skadisBoardHooks === true) {
    say(asked(params, ["skadisScrewHoles", "skadisScrewSpacing", "skadisScrewSize", "skadisPieceScrews"]), "a board with hooks on its back (skadisBoardHooks) has no screw holes");
  }
  if (shape.kind === "skadis" && typeof params.skadisCompartmentWidths === "string" && params.skadisCompartmentWidths.trim()) {
    if (normalizeSkadisPart(shape.skadisPart) !== "bin") notes.push("skadisCompartmentWidths had no effect: it needs skadisPart bin.");
    else if (!skadisDividerPlan({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) })) notes.push("skadisCompartmentWidths had no effect: the dividers do not fit in this box (every compartment needs at least 1 mm and the box enough depth and height).");
  }
  if (shape.kind === "bentTube" && asked(params, ["channelDovetail", "channelDovetailGap"]).length) {
    const settings = bentTubeSettings(shape);
    const { mode } = channelDovetailPlan(settings);
    // The socket of a side branch carries the gap too.
    const gap = channelBranchPlan(settings).end === "socket" ? [] : ["channelDovetailGap"];
    if (mode === "none") say(asked(params, ["channelDovetail", ...gap]), "the dovetail ends need bentTubeProfile uChannel without its lid, wide and high enough, and enough straight run at the ends (see channelDovetail)");
    else if (mode === "end") say(asked(params, gap), "only a socket carries the gap (channelDovetail start or both, or channelBranch socket)");
  }
  if (shape.kind === "counterbore" && given(params.screwHoleBridge)) {
    const clamped = mcpLimitNote(params, { screwHoleBridge: normalizeScrewHoleBridge(shape.screwHoleBridge, shape.height, shape.screwHoleHeadDepth, shape.kind) });
    if (clamped) notes.push(clamped);
  }
  return notes;
}

/** One sentence for the answer to `action`, or null where every setting it was given did something. */
export function idleSettingNote(action: string, params: Record<string, unknown>, answer: unknown, shapes: readonly WorkplaneShape[]): string | null {
  if (!answer || typeof answer !== "object") return null;
  const { object, slide } = answer as Answer;
  if (action === "make_lid" && on(params.slideStops) && !slide?.stops && !slide?.stopBumps) {
    return "slideStops had no effect: it needs a lid of type slide with clickBumps, on a box with dividers across the lid's way (or slideStopBumps one, which also stops the lid before it comes out of a box without dividers).";
  }
  if (action === "make_lid" && !slide?.stopBumps) {
    const idle = ["slideStopBumps", "slideStopHeight"].filter((name) => given(params[name]));
    if (idle.length) return `${idle.join(", ")} had no effect: they shape the bumps of slideStops, which this lid does not have.`;
  }
  if (action === "make_lid" && on(params.stackNoFoot) && !lidStackNoFootFits({ type: (params.type ?? "plug") as LidType, stackTop: on(params.stackTop) })) {
    return "stackNoFoot had no effect: it leaves out the foot under a lid with stackTop: true, which a flat lid and the kinds without a stacking top do not have.";
  }
  if (action === "hollow_object") {
    const idle = on(params.dividerInsert) ? [] : ["insertKnob", "insertKnobSize", "insertPlay"].filter((name) => given(params[name]));
    const grid = normalizeShellGrid({ cells: params.gridCells, magnets: on(params.gridMagnets), magnet: { diameter: params.gridMagnetDiameter, height: params.gridMagnetHeight, gap: params.gridMagnetGap, shape: params.gridMagnetShape } });
    const notes = [
      ...(idle.length ? [`${idle.join(", ")} had no effect: a loose insert is made only with dividerInsert: true.`] : []),
      ...magnetNotes(params, ["gridMagnetDiameter", "gridMagnetHeight", "gridMagnetGap", "gridMagnetShape"], grid?.magnets ? shellGridMagnetHole(grid.magnet) : null, "the floor has no magnet holes, which need gridCells and gridMagnets: true"),
    ];
    if (notes.length) return notes.join(" ");
  }
  if (action === "jigsaw_puzzle" && params.tray !== true && given(params.trayLines)) {
    return "trayLines had no effect: it draws the cuts into the tray's floor, which is only made with tray: true.";
  }
  if (action === "cookie_cutter") {
    const present = (name: string) => given(params[name]) && !(typeof params[name] === "string" && !params[name].trim());
    const notes: string[] = [];
    if (!on(params.stamp)) {
      const idle = ["stampClearance", "stampThickness", "stampRelief", "stampPattern", "stampHandle", "stampPocketFit"].filter(present);
      if (idle.length) notes.push(`${idle.join(", ")} had no effect: they only apply when stamp: true.`);
    } else {
      const nonZero = (name: string) => present(name) && Number(params[name]) !== 0;
      const idleInner = [
        ...(nonZero("plate") ? ["plate"] : []),
        ...(nonZero("imprint") ? ["imprint"] : []),
        ...(on(params.innerEdge) ? ["innerEdge"] : []),
        ...(off(params.inner) ? ["inner"] : []),
        ...["bridgeCount", "bridge", "bridgeHeight"].filter(present),
      ];
      if (idleInner.length) notes.push(`${idleInner.join(", ")} had no effect: with stamp: true the cutter is open inside and the separate stamp replaces inner walls, bridges and plate.`);
      if (off(params.stampHandle) && present("stampPocketFit")) {
        notes.push("stampPocketFit had no effect: it only applies when stampHandle is true.");
      }
      if (present("stampRelief") && Number(params.stampRelief) === 0 && present("stampPattern")) {
        notes.push("stampPattern had no effect: it needs stampRelief above 0.");
      }
    }
    if (notes.length) return notes.join(" ");
  }
  if (action === "make_adapter") {
    const joinA = params.joinA === "plug" || params.joinA === "sleeve" ? params.joinA : "none";
    const joinB = params.joinB === "plug" || params.joinB === "sleeve" ? params.joinB : "none";
    const pushesOn = joinA !== "none" || joinB !== "none";
    const inside = params.inside === "wall" || params.inside === "openings" ? params.inside : "solid";
    const notes: string[] = [];
    if (!pushesOn) {
      const idle = ["joinDepth", "joinGap", "joinWall"].filter((name) => given(params[name]));
      if (idle.length) notes.push(`${idle.join(", ")} had no effect: they only apply when joinA or joinB is plug or sleeve.`);
    } else if (given(params.joinWall) && inside === "solid" && joinA !== "sleeve" && joinB !== "sleeve") {
      notes.push("joinWall had no effect: a solid plug has no wall of its own (it applies to a sleeve, or to a plug with a passage).");
    }
    if (joinA !== "none" && joinB !== "none" && typeof params.reach === "number" && params.reach > 0) {
      notes.push("reach had no effect: an end that pushes on begins at the body, not inside it.");
    }
    if (notes.length) return notes.join(" ");
  }
  if (action === "add_moulding" && params.profile === "gutter" && (answer as { pipes?: unknown }).pipes === "none") {
    const idle = [
      ...(given(params.pipeDiameter) ? ["pipeDiameter"] : []),
      ...(on(params.hollowPipe) ? ["hollowPipe"] : []),
      ...(on(params.pipeBrackets) ? ["pipeBrackets"] : []),
    ];
    if (idle.length) return `${idle.join(", ")} had no effect: this gutter has no downpipes (pipes is "none").`;
  }
  if (action === "create_light_letters") {
    const shape = shapes.find((candidate) => candidate.id === object?.id);
    const form = shape?.lightLetters?.settings.form ?? (params.form === "channel" ? "channel" : "box");
    const idle = (form === "channel"
      ? ["depth", "cover", "coverThickness", "strip", "stripHeight", "stripPlace", "guide", "lit"]
      : ["tube", "tubeHeight", "proud", "bend", "way", "corners", "endRoom", "cutStep", "channelFloor"]).filter((name) => given(params[name]));
    if (idle.length) {
      return `${idle.join(", ")} had no effect: they only apply when form is "${form === "channel" ? "box" : "channel"}".`;
    }
  }
  if (action === "create_shape" || action === "update_object") {
    const notes: string[] = [];
    const shape = shapes.find((candidate) => candidate.id === object?.id);
    const kind = shape?.kind ?? (typeof object?.kind === "string" ? object.kind : undefined);
    if (kind) {
      const effectiveKind = kind === "ring" ? "tube" : kind;
      const wrongKind = Object.keys(params).filter((key) => (
        given(params[key])
        && Object.prototype.hasOwnProperty.call(settingKinds, key)
        && !settingKinds[key]!.includes(effectiveKind)
      ));
      if (wrongKind.length === 1) {
        const key = wrongKind[0]!;
        const owners = settingKinds[key]!;
        notes.push(
          owners.length <= 4
            ? `${key} had no effect: it belongs to ${owners.join(", ")}, not ${kind}.`
            : `${key} had no effect: it does not apply to ${kind}.`,
        );
      } else if (wrongKind.length > 1) {
        notes.push(`${wrongKind.join(", ")} had no effect: they do not apply to ${kind}.`);
      }
    }
    if (params.skadisDividerInsert === true && shape?.kind === "skadis" && !skadisDividerPlan(shape)) {
      notes.push("skadisDividerInsert had no effect: the insert is made of the dividers of a Nordic Box (skadisPart bin with skadisDividersX or skadisDividersZ), and this one has none, or no room for them.");
    }
    if (shape?.kind === "shelfConnector" && params.shelfConnectorCountersinkInside === true) {
      const plan = shelfConnectorPlan(shape);
      if (!((plan.type !== "corner3d" && plan.baseScrewsEnabled) || plan.sideScrewsEnabled)) {
        notes.push("shelfConnectorCountersinkInside had no effect: it needs screw holes (shelfConnectorBaseScrews or shelfConnectorSideScrews).");
      }
    }
    if (shape && (shape.kind === "gear" || shape.kind === "hirth" || shape.kind === "pulley" || shape.kind === "turningKnob")) {
      const form = normalizeShaftBoreForm(shape.boreForm);
      if (given(params.boreKeyWidth) && form !== "keyway") notes.push("boreKeyWidth had no effect: it only applies when boreForm is keyway.");
      if (given(params.boreTeeth) && form !== "spline") notes.push("boreTeeth had no effect: it only applies when boreForm is spline.");
      if (given(params.boreFlat) && form === "round") notes.push("boreFlat had no effect: it needs boreForm d, doubleD, spline or keyway.");
    }
    if (shape) notes.push(...idleNewSettings(shape, params));
    if (notes.length) return notes.join(" ");
  }
  return null;
}

/** The answer with that sentence as its `note`, behind a note it already has. */
export function withIdleSettingNote<T>(action: string, params: Record<string, unknown>, answer: T, shapes: readonly WorkplaneShape[]): T {
  const note = idleSettingNote(action, params, answer, shapes);
  if (!note) return answer;
  const said = (answer as Answer).note;
  return { ...answer, note: typeof said === "string" && said ? `${said} ${note}` : note };
}
