/**
 * The last step before an assistant calls a design finished (Discussion #3126): the editor's print check, clearance
 * check and layer check on every visible object, put together as one answer, beside the sizes the user asked for. It
 * measures nothing itself. What the three found comes as `problems` or as something `toAsk` the user, what they looked
 * at as `checked`, and what they could not or did not look at as `notChecked`.
 */

/** A size this close to the one asked for (mm) is that size. */
export const FINAL_CHECK_SIZE_TOLERANCE_MM = 0.05;
/** At most this many lines of one kind: a wall of loose bricks touches in a thousand places. */
const LINES_PER_KIND = 10;
/** At most this many names in one line. */
const NAMES_PER_LINE = 10;
const SIDES = ["width", "depth", "height"];

const mm = (value) => String(Number(Number(value).toFixed(2)));
const names = (list) => (list.length > NAMES_PER_LINE ? `${list.slice(0, NAMES_PER_LINE).join(", ")} and ${list.length - NAMES_PER_LINE} more` : list.join(", "));
const unique = (list) => [...new Set(list)];

/** The sizes asked for, refused where they say nothing: a misspelt field would count as a size that was compared. */
function readExpected(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error("expected must be a list of { id, width, depth, height }");
  return value.map((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id) throw new Error("Every entry of expected needs the id of an object");
    const given = Object.keys(entry).filter((key) => key !== "id" && entry[key] !== undefined && entry[key] !== null);
    const strange = given.find((key) => !SIDES.includes(key));
    if (strange) throw new Error(`expected takes id, width, depth and height, not ${strange}`);
    if (!given.length) throw new Error(`expected for ${entry.id} needs a width, depth or height`);
    const wrong = given.find((key) => !(typeof entry[key] === "number" && Number.isFinite(entry[key]) && entry[key] > 0));
    if (wrong) throw new Error(`${wrong} of ${entry.id} must be a number of mm above 0`);
    return { id: entry.id, sides: given };
  }).map((read, index) => ({ ...read, sizes: value[index] }));
}

/** The objects to check: those with the ids given, else every visible one. Never the selection. */
function chosenObjects(objects, ids) {
  if (ids === undefined || ids === null) return objects.filter((object) => !object.hidden);
  if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !id)) throw new Error("ids must be a list of object ids; leave it out to check every visible object");
  const unknown = ids.find((id) => !objects.some((object) => object.id === id));
  if (unknown !== undefined) throw new Error(`No object with the id ${unknown}`);
  return objects.filter((object) => ids.includes(object.id));
}

const isBody = (object) => !object.hole && !object.hidden && object.kind !== "ruler" && !object.referenceImage;

/** A finding of the layer check in words of its own: the editor's come in the language of its interface. */
const LAYER_LINES = {
  inBed: (finding) => `is ${mm(finding.value)} mm deep in the plate; that part is not printed`,
  floatsAbove: (finding) => `floats ${mm(finding.value)} mm above the plate`,
  openMesh: () => "is not a closed body",
  tooLarge: (finding) => `is larger than the printer can print (${mm(finding.value)} % of its room)`,
  unsupported: (finding) => `has a place that starts in the air${heightOf(finding)}: it needs supports or another way up`,
  overhang: (finding) => `has an overhang of ${mm(finding.value)}°${heightOf(finding)}: it needs supports or another way up`,
  bridge: (finding) => `has a bridge of ${mm(finding.value)} mm${heightOf(finding)}: it may sag`,
  thinWall: (finding) => `has a wall of ${mm(finding.value)} mm${heightOf(finding)}: it may be left out`,
  smallIsland: (finding) => `has a thin pin${heightOf(finding)} (${mm(finding.areaMm2)} mm²): it may wobble and break off`,
  adhesion: (finding) => `has a first layer of ${mm(finding.areaMm2)} mm²: it may come loose`,
};
const heightOf = (finding) => (finding.heightsMm ? ` at a height of ${mm(finding.heightsMm[0])} mm` : "");

/** Whether the print check already said what this finding of the layer check says, about the same object. */
function alreadySaid(finding, print) {
  const same = (list) => list.some((entry) => !finding.ids?.length || (entry.ids ?? [entry.id]).some((id) => finding.ids.includes(id)));
  switch (finding.kind) {
    case "openMesh": return same(print.openMeshes);
    case "floatsAbove": return same(print.floating);
    // An object of several parts may have another one reaching into the plate, as deep even: that one has a cut at the plate.
    case "inBed": return !(finding.areaMm2 > 0) && same(print.floating.filter((piece) => piece.belowPlate && Math.abs(piece.deepMm - finding.value) < 0.01));
    case "adhesion": return same(print.smallContact);
    case "thinWall": return same(print.thinWalls.places ?? []);
    // The print check names only the object with the steepest one: any other's is told apart.
    case "overhang": return print.overhangs.areaMm2 > 0 && finding.ids?.length === 1 && finding.ids[0] === print.overhangs.steepestId;
    default: return false;
  }
}

/** The lines of a list, each kind cut off after its first ones, with how many more there are and which tool has them. */
function shortened(findings) {
  const tools = { print: "layerling_check_print", clearance: "layerling_check_clearance", layers: "layerling_check_layers" };
  const groups = new Map();
  for (const finding of findings) groups.set(finding.kind, [...(groups.get(finding.kind) ?? []), finding]);
  return [...groups].flatMap(([kind, list]) => [
    ...list.slice(0, LINES_PER_KIND).map(({ text, ids }) => ({ kind, text, ids })),
    ...(list.length > LINES_PER_KIND ? [{ kind, text: `${list.length - LINES_PER_KIND} more like this: ${tools[list[0].from] ?? "layerling_list_objects"} lists them all`, ids: [] }] : []),
  ]);
}

const LID_REASONS = {
  kind: "it does not go straight down",
  changed: "it is no longer the lid of its box as that is now",
  triangles: "too many triangles",
  failed: "measuring it failed",
};

/** Puts the answers of the checks together. A check that failed is missing from `answers` and has its message in `failed`. */
export function finalCheckAnswer({ objects, chosen, expected, answers: { print, clearance, layers, play }, failed = {}, changed = false }) {
  const problems = [];
  const toAsk = [];
  const checked = [];
  const notChecked = [];
  const bodies = chosen.filter(isBody);
  const nameOf = (id) => objects.find((object) => object.id === id)?.name ?? id;
  const problem = (from, kind, text, ids = []) => problems.push({ from, kind, text, ids });
  const ask = (from, kind, text, ids = []) => toAsk.push({ from, kind, text, ids });

  for (const { id, sides, sizes } of expected) {
    const object = bodies.find((body) => body.id === id);
    if (!object) {
      problem("sizes", "size", `${nameOf(id)} is not among the objects checked: it is gone, hidden, a hole or not in ids`, [id]);
      continue;
    }
    const wrong = sides.filter((side) => Math.abs(object.dimensions[side] - sizes[side]) > FINAL_CHECK_SIZE_TOLERANCE_MM + 1e-9);
    for (const side of wrong) problem("sizes", "size", `${object.name}: ${side} is ${mm(object.dimensions[side])} mm, asked ${mm(sizes[side])} mm`, [id]);
    const right = sides.filter((side) => !wrong.includes(side));
    if (right.length) checked.push(`${object.name}: ${right.map((side) => `${side} ${mm(sizes[side])} mm`).join(", ")} as asked`);
  }

  if (print) {
    for (const mesh of print.openMeshes) problem("print", "openMesh", `${mesh.name} is not a closed body: ${mesh.openEdges} open and ${mesh.nonManifoldEdges} non-manifold edges`, [mesh.id]);
    for (const piece of print.floating) problem("print", "floating", piece.belowPlate ? `${piece.name} lies wholly below the plate, ${mm(piece.deepMm)} mm deep: it is not printed` : `${piece.name} floats ${mm(piece.aboveMm)} mm above the plate`, piece.ids);
    for (const piece of print.smallContact) problem("print", "smallContact", `${piece.name} stands on ${mm(piece.footprintMm2)} mm² at a height of ${mm(piece.heightMm)} mm: it may come loose`, piece.ids);
    const thinnestByObject = new Map();
    for (const place of print.thinWalls.places ?? []) {
      const prev = thinnestByObject.get(place.id);
      if (!prev || place.thinnestMm < prev.thinnestMm) thinnestByObject.set(place.id, place);
    }
    for (const place of thinnestByObject.values()) problem("print", "thinWall", `${place.name} has a wall of ${mm(place.thinnestMm)} mm, under ${mm(print.minimumWallMm)} mm`, [place.id]);
    if (print.overhangs.areaMm2 > 0) ask("print", "overhang", `${mm(print.overhangs.areaMm2)} mm² of overhang beyond ${print.overhangs.angle}°, the steepest on ${print.overhangs.steepestOn}: it needs supports or another way up`);
    checked.push(`Print check with a nozzle of ${mm(print.nozzleMm)} mm: closed bodies, floating parts, contact with the plate, overhangs${print.thinWalls.measured ? `, walls under ${mm(print.minimumWallMm)} mm` : ""}`);
    if (!print.thinWalls.measured) notChecked.push(`Thin walls: ${print.thinWalls.triangles} triangles are too many`);
    if (print.unchecked.length) notChecked.push(`Walls, contact with the plate and layers of ${names(unique(print.unchecked.map(({ name }) => name)))}: not a closed body`);
    if (!print.joined) notChecked.push("Overlapping parts as one piece: they could not be joined, so each was measured by itself");
  }

  if (layers) {
    for (const finding of layers.findings) {
      if (print && alreadySaid(finding, print)) continue;
      const line = LAYER_LINES[finding.kind];
      const text = `${finding.name || "The design"} ${line ? line(finding) : `${finding.kind}: ${finding.text}`}`;
      // Whether an overhang gets supports is the user's choice, how steep it may be.
      (finding.level === "problem" && finding.kind !== "overhang" ? problem : ask)("layers", finding.kind, text, finding.ids ?? []);
    }
    checked.push(`Layer check: ${layers.layers} layers of ${mm(layers.layerHeight)} mm${layers.coarsened ? ", thicker than asked as the design is very tall" : ""}`);
    // With a print check its own line names them.
    if (!print && layers.unchecked?.length) notChecked.push(`Layers of ${names(unique(layers.unchecked.map(({ name }) => name)))}: not a closed body`);
  }

  if (clearance) {
    const part = new Map(clearance.parts.map((entry) => [entry.key, entry]));
    // The name of one part of several has its number in it.
    const partName = (key) => part.get(key)?.name ?? key;
    const idsOf = (...keys) => unique(keys.map((key) => part.get(key)?.id ?? key));
    const tight = clearance.near.filter((gap) => gap.tooTight);
    for (const { a, b, volumeMm3 } of clearance.overlaps) ask("clearance", "overlap", `${partName(a)} and ${partName(b)} run through each other (${mm(volumeMm3)} mm³): right only if they are to be one piece`, idsOf(a, b));
    for (const { a, b } of clearance.touching) ask("clearance", "touching", `${partName(a)} and ${partName(b)} touch: printed like this they join`, idsOf(a, b));
    for (const { a, b, gapMm } of tight) ask("clearance", "tightGap", `${partName(a)} and ${partName(b)} are ${mm(gapMm)} mm apart, under ${mm(clearance.threshold)} mm: they may join`, idsOf(a, b));
    const lids = clearance.closedLids ?? [];
    for (const lid of lids) {
      // In a bundle both have its id.
      const pair = lid.lid === lid.body ? `The lid in ${nameOf(lid.lid)}` : `${nameOf(lid.lid)} on ${nameOf(lid.body)}`;
      if (lid.notChecked) notChecked.push(`Fit not measured. ${pair}: ${LID_REASONS[lid.notChecked] ?? lid.notChecked}`);
      else if (!lid.goesOn) problem("clearance", "lidFit", `${pair}: it does not go on, ${mm(lid.volumeMm3)} mm³ are in the way`, unique([lid.lid, lid.body]));
      else if (lid.tooTight) ask("clearance", "lidTight", `${pair}: ${mm(lid.gapMm)} mm of room beside it, under ${mm(clearance.leastLidGap)} mm: it may not go on`, unique([lid.lid, lid.body]));
      else checked.push(`${pair}: it goes on${lid.gapMm === null ? "" : ` with ${mm(lid.gapMm)} mm of room beside it`}`);
    }
    // Parts on build plates of their own are never compared.
    const compared = clearance.clearCount > 0 || [clearance.overlaps, clearance.touching, clearance.near].some((list) => list.length);
    if (compared) checked.push(`Clearance of ${clearance.parts.length} parts: overlaps, contact and gaps under ${mm(clearance.threshold)} mm`);
    if (clearance.unchecked.length) notChecked.push(`The gap of ${clearance.unchecked.length === 1 ? "one pair" : `${clearance.unchecked.length} pairs`} of parts, too large or failed: ${names(clearance.unchecked.map(({ a, b }) => `${partName(a)} and ${partName(b)}`))}`);
    if (clearance.notClosed?.length) notChecked.push(`Clearance of ${names(clearance.notClosed)}: not a closed body`);
    const measured = new Set(clearance.parts.map(({ id }) => id));
    const near = new Set([...clearance.overlaps, ...clearance.touching, ...clearance.near, ...clearance.unchecked].flatMap(({ a, b }) => idsOf(a, b)).concat(lids.flatMap(({ lid, body }) => [lid, body])));
    const apart = bodies.filter(({ id }) => measured.has(id) && !near.has(id));
    if (bodies.length > 1 && apart.length) notChecked.push(`Whether these fit another part, as they lie apart: ${names(apart.map(({ name }) => name))}`);
  }

  for (const [what, message] of Object.entries(failed)) notChecked.push(`${what} failed: ${message}`);
  if (changed) notChecked.push("The design as it is now: it changed during the check, so check again");
  const hidden = (chosen.some((object) => object.hidden) ? chosen : objects).filter((object) => object.hidden);
  if (hidden.length) notChecked.push(`Hidden objects: ${names(hidden.map(({ name }) => name))}`);
  const others = objects.filter((object) => isBody(object) && !chosen.includes(object));
  if (others.length) notChecked.push(`Objects not in ids: ${names(others.map(({ name }) => name))}`);
  if (!expected.length) notChecked.push("Sizes: none were given in expected");
  else if (objects.some((object) => object.hole && !object.hidden)) notChecked.push("Sizes after the loose holes are cut out: those compared are of the objects as they are");
  if (play && !play.measured) notChecked.push("The play of this printer: never measured, layerling_printer_play has a fit test");
  if (play && !play.printer) notChecked.push("Whether it fits the printer: none is chosen in the settings");
  notChecked.push("Strength, and whether the real thing it has to fit was measured right");

  return { objects: bodies.map(({ id, name }) => ({ id, name })), problems: shortened(problems), toAsk: shortened(toAsk), checked: checked.length > 30 ? [...checked.slice(0, 30), `${checked.length - 30} more`] : checked, notChecked };
}

/** Runs the checks through `command(action, params)`, one after the other, and puts their answers together. */
export async function finalCheck(command, params = {}) {
  const expected = readExpected(params.expected);
  const { objects } = await command("list_objects", {});
  const chosen = chosenObjects(objects, params.ids);
  if (!chosen.some(isBody)) throw new Error("Nothing to check: no visible solid body");
  // Always with ids, as without them the checks take the selection.
  const ids = chosen.map(({ id }) => id);
  const answers = {};
  const failed = {};
  let first = null;
  for (const [key, action, what, given] of [
    ["print", "check_print", "Print check", { ids }],
    ["clearance", "check_clearance", "Clearance check", { ids }],
    ["layers", "check_layers", "Layer check", { ids }],
    ["play", "printer_play", "The printer's play", {}],
  ]) {
    try {
      answers[key] = await command(action, given);
    } catch (error) {
      first ??= error;
      failed[what] = error instanceof Error ? error.message : String(error);
    }
  }
  if (!answers.print && !answers.clearance && !answers.layers) throw first;
  const after = await command("list_objects", {}).catch(() => null);
  return finalCheckAnswer({ objects, chosen, expected, answers, failed, changed: JSON.stringify(after?.objects) !== JSON.stringify(objects) });
}
