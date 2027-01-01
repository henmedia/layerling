import { cadShapeFromPrisms } from "@/lib/editorSketchCad";
import { groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { lightLettersPlanOffThread } from "@/lib/geometryWorker";
import { t } from "@/lib/i18n";
import { isProgramLoadError } from "@/lib/programLoadError";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { createLocalId } from "@/lib/localIds";
import { currentLengthUnit, formatCurrentLengthWithUnit, leastLengthShown } from "@/lib/measurementUnits";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import { LIGHT_PART_NAMES, lightOutlineMeasure, lightOutlineSize, MAX_LIGHT_OUTLINE_POINTS, normalizeLightLettersRecord, normalizeLightLettersSettings, normalizeLightOutline, type LightLetterForm, type LightLettersRecord, type LightLettersSettings, type LightOutline, type LightRing } from "@/lib/lightLetters";
import { simplifiedLine } from "@/lib/lightLettersPath";
import { insideRings, MAX_LIGHT_LETTER_PIECES, ringArea, type LightLayer, type LightLettersPlan, type LightPart } from "@/lib/lightLettersPlan";
import { carryShapePivot } from "@/lib/rotationPivot";
import { outlineSketchProfile } from "@/lib/sectionSketch";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { cadSketchRegions, finelySampledPath, orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { solidSketchProfile } from "@/lib/sketchConstruction";
import { sketchPoseOf, sketchToWorldMatrix } from "@/lib/sketchPlacement";
import { sketchBodyStretch } from "@/lib/sketchResize";
import type { SketchPrism } from "@/lib/sketchCadTypes";
import { parseSvgForImport, svgProfilePaths, svgSketchPaths } from "@/lib/svgImport";
import { MAX_SVG_SKETCH_SEGMENTS, sketchProfileFromSvg } from "@/lib/svgSketch";
import { loadGlyphsForText, loadTextFonts } from "@/lib/textFonts";
import { svgUnitInMm } from "@/lib/toolInsert";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";
import type { ManifoldToplevel } from "manifold-3d";

/** A dark housing, whose sides let little light through, and a warm white cover. */
export const LIGHT_HOUSING_COLOR = "#2f3640";
export const LIGHT_COVER_COLOR = "#ffecb8";
/** The room between two parts laid out to print, in mm. */
const PRINT_GAP = 5;
/** Parts are laid out in rows on a plate as wide as this where the printer's is not known. */
const PLATE_WIDTH = 256;
/** Finer than a sketch body: a cover has 0.2 mm of room, and facets a twentieth off would eat a quarter of that. */
const DEFLECTION = { linear: 0.015, angular: 0.3 };

/** Waits for the letters a sign needs; without it a letter still to come is drawn as "?". */
export async function loadLightLetterFonts(settings: Pick<LightLettersSettings, "source" | "text" | "font">) {
  if (settings.source !== "text") return;
  await loadTextFonts();
  await loadGlyphsForText(settings.text, settings.font);
}

const copiedOutline = ({ rings, lines }: LightOutline): LightOutline => {
  const copied = (all: LightRing[]) => all.map((ring) => ring.map(([x, z]): [number, number] => [x, z]));
  return { rings: copied(rings), ...(lines ? { lines: copied(lines) } : {}) };
};

/** A closed line running round its area one way, or for a hole the other: areas over one another are then told from holes. */
const turned = (ring: LightRing, hole: boolean): LightRing => (ringArea(ring) < 0 === hole ? ring : [...ring].reverse());

/**
 * The outlines of a sketch - a body seen from above, a drawing - as the outline of a sign: its curves drawn finely, so a
 * small heart made a large sign stays round, and more coarsely where there are very many. Null when it encloses nothing,
 * or `"large"` when it has more points than a sign keeps.
 */
export function lightOutlineFromProfile(profile: SketchProfile): LightOutline | "large" | null {
  let rings = cadSketchRegions(profile).flatMap(({ outer, holes }) => [outer, ...holes].map((path, index) => turned(finelySampledPath(path).map(({ x, z }): [number, number] => [x, z]), index > 0)));
  const size = Math.max(0, ...Object.values(lightOutlineSize({ rings })).filter(Number.isFinite));
  // A crest or a traced logo has thousands of short curves: a point less than a fiftieth of a mm off on a sign a metre high says nothing.
  for (const slack of [2e-5, 1e-4]) {
    if (rings.reduce((sum, ring) => sum + ring.length, 0) <= MAX_LIGHT_OUTLINE_POINTS) break;
    rings = rings.map((ring) => simplifiedLine([...ring, ring[0]], slack * size).slice(0, -1));
  }
  if (rings.reduce((sum, ring) => sum + ring.length, 0) > MAX_LIGHT_OUTLINE_POINTS) return "large";
  return normalizeLightOutline({ rings });
}

/** An outline with lines as they were drawn beside it, or such lines alone; `"large"` when there are more points than a sign keeps. */
function withLines(outline: LightOutline | null, drawn: LightRing[]): LightOutline | "large" | null {
  const size = Math.max(0, ...Object.values(lightOutlineSize({ rings: drawn })).filter(Number.isFinite));
  const room = MAX_LIGHT_OUTLINE_POINTS - (outline?.rings.reduce((sum, ring) => sum + ring.length, 0) ?? 0);
  let lines = drawn.map((line) => simplifiedLine(line, 2e-5 * size));
  if (lines.reduce((sum, line) => sum + line.length, 0) > room) lines = drawn.map((line) => simplifiedLine(line, 2e-4 * size));
  if (lines.reduce((sum, line) => sum + line.length, 0) > room) return "large";
  return normalizeLightOutline({ rings: outline?.rings ?? [], lines });
}

/**
 * The lines of a sketch built as a stroke, where they lie on the plate seen from above: what the sketch's author drew, not
 * the two sides of the stroke. Null for any other body, and for one turned over, tipped or stretched since.
 */
export function lightLinesFromSketch(shape: WorkplaneShape): LightRing[] | null {
  const posed = sketchPoseOf(shape);
  if (!posed.sketchProfile?.stroke || (posed.sketchOperation ?? "extrude") !== "extrude" || posed.mirrorX || posed.mirrorY || posed.mirrorZ || sketchBodyStretch(posed)) return null;
  const { elements } = sketchToWorldMatrix(posed);
  // Its own up has to be up: the second column of the matrix.
  if (elements[5] < 1 - 1e-6) return null;
  const lines = orderedCadSketchPaths(solidSketchProfile(posed.sketchProfile)).flatMap((path): LightRing[] => {
    const points = finelySampledPath(path);
    const last = path.closed ? points[0] : path.steps[path.steps.length - 1]?.to;
    if (!points.length || !last) return [];
    return [[...points, last].map(({ x, z }): [number, number] => [elements[0] * x + elements[8] * z + elements[12], elements[2] * x + elements[10] * z + elements[14]])];
  });
  return lines.length ? lines : null;
}

/** The outline of a body with the lines its sketch was drawn with, where it has some; the outline as it is when they are too many. */
export function lightOutlineWithSketch(outline: LightOutline | null, shape: WorkplaneShape): LightOutline | null {
  const lines = lightLinesFromSketch(shape);
  const both = lines ? withLines(outline, lines) : null;
  return both && both !== "large" ? both : outline;
}

/** The lines of a drawing with at least one that is open: an outline is told by its own area, a line only by itself. */
function openLinesFromSvg(source: string): LightRing[] | null {
  const paths = svgSketchPaths(parseSvgForImport(source).paths, { closeFilled: true });
  if (paths.every(({ closed }) => closed)) return null;
  return paths.flatMap(({ subPath, closed }): LightRing[] => {
    const points = subPath.getPoints(48).map(({ x, y }): [number, number] => [x, y]);
    if (closed && points.length > 2 && Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) > 0) points.push([...points[0]]);
    return points.length > 1 ? [points] : [];
  });
}

/**
 * The outline of an SVG drawing and how high it is as the file states its units, in mm: for a channel (`form`) the longer
 * side of its lines, when it has open ones. Throws with a sentence when it has neither outline nor line.
 */
export function lightOutlineFromSvg(source: string, form: LightLetterForm = "box"): { outline: LightOutline; height: number } {
  let outline: LightOutline | "large" | null = null;
  try {
    const profile = sketchProfileFromSvg(source, true);
    if (profile) outline = lightOutlineFromProfile(profile);
    // A drawing with more curves than a sketch takes is no drawing without an outline.
    else if (svgProfilePaths(parseSvgForImport(source).paths).reduce((sum, path) => sum + path.subPaths.reduce((all, { curves }) => all + curves.length, 0), 0) > MAX_SVG_SKETCH_SEGMENTS) outline = "large";
    const lines = outline === "large" ? null : openLinesFromSvg(source);
    if (lines && outline !== "large") outline = withLines(outline, lines) ?? outline;
  } catch {
    outline = null;
  }
  if (outline === "large") throw new Error(t("error.svgTooComplex"));
  if (!outline) throw new Error(t("lightLetters.outlineUnreadable"));
  return { outline, height: lightOutlineMeasure(outline, form) * svgUnitInMm(source) };
}

/** The outlines of a body seen from above, lines and holes alike: round parts are found again as true arcs first. */
export function lightOutlineFromLoops(loops: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): LightOutline | null {
  const { profile } = outlineSketchProfile(loops);
  const outline = profile && lightOutlineFromProfile(profile);
  if (outline && outline !== "large") return outline;
  // A hole lies inside an odd number of the others.
  const rings = loops.map((loop) => loop.map(([x, z]): [number, number] => [x, z])).filter((ring) => ring.length > 2);
  return normalizeLightOutline({ rings: rings.map((ring) => turned(ring, rings.filter((other) => other !== ring && insideRings([other], ring[0][0], ring[0][1])).length % 2 === 1)) });
}

/** The sentence for a sign that cannot be made as it is set, or null. */
export function lightLettersProblemText(plan: LightLettersPlan, settings: LightLettersSettings) {
  if (plan.problem === "empty") return t(settings.source === "text" ? "lightLetters.problem.empty" : "lightLetters.problem.noOutline");
  if (plan.problem === "lines") return t("lightLetters.problem.lines");
  if (plan.problem === "solid") return t("lightLetters.problem.solid");
  if (plan.problem === "shallow") return t("lightLetters.problem.shallow", { depth: formatCurrentLengthWithUnit(leastLengthShown(plan.leastDepth, currentLengthUnit())) });
  if (plan.problem === "large") return t("lightLetters.problem.large", { count: MAX_LIGHT_LETTER_PIECES });
  if (plan.problem === "proud") return t("lightLetters.problem.proud", { most: formatCurrentLengthWithUnit(plan.leastDepth) });
  return null;
}

type Pose = { x: number; z: number; /** Lying on its front: turned over about the line it stands on, as it is printed. */ over: boolean; /** The level that comes to lie on the plate. */ ground: number; /** A socket stood on its top, open side up: its height, which runs along z, then runs up from `ground`. */ stood?: true };

/** A part's layers as it lies: moved, and turned over where it is printed on its front. */
function posedLayers(part: LightPart, pose: Pose): LightLayer[] {
  if (pose.stood) {
    return part.layers.map(({ op, rings, from, to, turned }): LightLayer => (turned
      ? { op, from: from - pose.ground, to: to - pose.ground, rings: rings.map((ring) => ring.map(([x, level]): [number, number] => [x + pose.x, pose.z - level]).reverse()) }
      : { op, turned: true, from: pose.z - to, to: pose.z - from, rings: rings.map((ring) => ring.map(([x, z]): [number, number] => [x + pose.x, z - pose.ground])) }));
  }
  if (!pose.over && !pose.x && !pose.z && !pose.ground) return part.layers;
  return part.layers.map((layer) => ({
    op: layer.op,
    from: pose.over ? pose.ground - layer.to : layer.from - pose.ground,
    to: pose.over ? pose.ground - layer.from : layer.to - pose.ground,
    rings: layer.rings.map((ring): LightRing => {
      const moved = ring.map(([x, z]): [number, number] => [x + pose.x, (pose.over ? -z : z) + pose.z]);
      return pose.over ? moved.reverse() : moved;
    }),
  }));
}

/** An outline of x and level as it is pulled before it is tipped over the x axis. */
const tippedRing = (ring: LightRing) => ring.map(([x, level]): [number, number] => [x, -level]).reverse();

/** The layers as one closed mesh, and the volume it holds: what the exact body is measured against, and what stands in for it where the CAD kernel makes none. */
function stackMesh(runtime: ManifoldToplevel, layers: readonly LightLayer[]): { volume: number; positions: Float32Array } | null {
  const made: unknown[] = [];
  const keep = <T,>(one: T): T => {
    made.push(one);
    return one;
  };
  try {
    let body: InstanceType<ManifoldToplevel["Manifold"]> | null = null;
    for (const layer of layers) {
      const section = keep(new runtime.CrossSection(layer.turned ? layer.rings.map(tippedRing) : layer.rings, "EvenOdd"));
      if (section.isEmpty()) continue;
      const straight = keep(section.extrude(layer.to - layer.from));
      const pulled = layer.turned ? keep(keep(straight.rotate([-90, 0, 0])).translate([0, layer.from, 0])) : keep(straight.translate([0, 0, layer.from]));
      if (layer.op === "add") body = body ? keep(body.add(pulled)) : pulled;
      else if (body) body = keep(body.subtract(pulled));
    }
    if (!body || body.isEmpty()) return null;
    const mesh = body.getMesh();
    const positions = new Float32Array(mesh.triVerts.length * 3);
    // The outline lies in x and z and is pulled up along the kernel's z: up is y here, which turns the triangles over.
    for (let corner = 0; corner < mesh.triVerts.length; corner += 1) {
      const triangle = corner - (corner % 3);
      const vertex = mesh.triVerts[triangle + [0, 2, 1][corner % 3]] * mesh.numProp;
      positions[corner * 3] = mesh.vertProperties[vertex];
      positions[corner * 3 + 1] = mesh.vertProperties[vertex + 2];
      positions[corner * 3 + 2] = mesh.vertProperties[vertex + 1];
    }
    return { volume: body.volume(), positions };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** A part as a body where it lies: exact, its round walls true arcs, or its mesh where the CAD kernel cannot build it. */
async function partShape(runtime: ManifoldToplevel, layers: LightLayer[], name: string, color: string): Promise<WorkplaneShape> {
  const mesh = stackMesh(runtime, layers);
  if (!mesh) throw new Error(t("lightLetters.failed"));
  const prisms: SketchPrism[] = [];
  for (const layer of layers) {
    const { profile } = outlineSketchProfile(layer.turned ? layer.rings.map(tippedRing) : layer.rings);
    if (!profile) break;
    prisms.push({ op: layer.op, profile, from: layer.from, to: layer.to, ...(layer.turned ? { turned: true as const } : {}) });
  }
  let body: WorkplaneShape | null = null;
  if (prisms.length === layers.length) {
    try {
      const built = await cadShapeFromPrisms(prisms, mesh.volume, DEFLECTION);
      // Its facets are measured too: they are what is seen and printed.
      if (built?.importedMesh && Math.abs(triangleVolume(built.importedMesh.positions) - mesh.volume) <= Math.max(0.004 * mesh.volume, 1)) body = built;
    } catch (error) {
      // A program file that is missing is said; anything else leaves the mesh.
      if (isProgramLoadError(error)) throw error;
    }
  }
  body ??= clearanceMeshShape(createLocalId("light-letters"), name, color, mesh.positions);
  if (!body) throw new Error(t("lightLetters.failed"));
  return canonicalizeShape({ ...body, id: createLocalId("light-letters"), name, color, hole: false });
}

function triangleVolume(positions: ArrayLike<number>) {
  let six = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [positions[index], positions[index + 1], positions[index + 2], positions[index + 3], positions[index + 4], positions[index + 5], positions[index + 6], positions[index + 7], positions[index + 8]];
    six += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(six / 6);
}

/**
 * A part's name as it is stored, in English like every name a tool gives ("Housing O"): the editor shows it in the reader's
 * language (displayShapeName). Letters grown together, as in a script face, go by their number.
 */
export function lightPartName(role: LightPart["role"] | "front", part: Pick<LightPart, "label" | "letter">) {
  const letter = [...part.label].length > 2 ? String(part.letter + 1) : part.label;
  return letter ? `${LIGHT_PART_NAMES[role]} ${letter}` : LIGHT_PART_NAMES[role];
}

type Item = { parts: LightPart[]; over: boolean; stood?: true; line: number };

/** The bodies of a sign that lie on the plate as one piece each: a housing, a cover, or a front with its wall. */
function printedItems(plan: LightLettersPlan): Item[] {
  const line = (part: LightPart) => (part.letter < 0 ? -1 : plan.letters[part.letter].line);
  const lower = plan.parts.filter(({ role }) => role === "housing" || role === "channel" || role === "back").map((part): Item => ({ parts: [part], over: false, line: line(part) }));
  const stands = plan.parts.filter(({ role }) => role === "stand").map((part): Item => ({ parts: [part], over: false, stood: true, line: line(part) }));
  const covers = plan.parts.filter(({ role }) => role === "cover").map((part): Item => ({ parts: [part], over: true, line: line(part) }));
  // A front in one piece with its wall prints lying on its face, so the light colour is the first layers.
  const fronts = plan.parts.filter(({ role }) => role === "wall").map((wall): Item => ({ parts: [wall, ...plan.parts.filter(({ role, letter }) => role === "face" && letter === wall.letter)], over: true, line: line(wall) }));
  return [...fronts, ...lower, ...covers, ...stands];
}

/**
 * Where every part lies: put together where the plan has it, or side by side on the plate, the housings open side up and
 * the covers on their faces, line by line as they are read, in rows no wider than the plate.
 */
export function lightLetterPoses(plan: LightLettersPlan, settings: LightLettersSettings, plateWidth = PLATE_WIDTH): Map<LightPart, Pose> {
  const poses = new Map<LightPart, Pose>();
  if (settings.layout === "assembled") {
    for (const part of plan.parts) poses.set(part, { x: 0, z: 0, over: false, ground: 0 });
    return poses;
  }
  type Placed = { item: Item; left: number; box: { minX: number; maxX: number; minZ: number; maxZ: number } };
  const rows: Placed[][] = [];
  let before: Item | null = null;
  for (const item of printedItems(plan)) {
    // A socket lies with its depth down the page.
    const boxes = item.parts.map(({ box, bottom, top }) => (item.stood ? { ...box, minZ: -top, maxZ: -bottom } : box));
    const [minZ, maxZ] = [Math.min(...boxes.map((box) => box.minZ)), Math.max(...boxes.map((box) => box.maxZ))];
    const box = { minX: Math.min(...boxes.map((one) => one.minX)), maxX: Math.max(...boxes.map((one) => one.maxX)), minZ: item.over ? -maxZ : minZ, maxZ: item.over ? -minZ : maxZ };
    const row = rows.at(-1);
    const last = row?.at(-1);
    const left = last ? last.left + (last.box.maxX - last.box.minX) + PRINT_GAP : 0;
    const same = before && before.line === item.line && before.parts[0].role === item.parts[0].role;
    if (row && same && left + box.maxX - box.minX <= plateWidth) row.push({ item, left, box });
    else rows.push([{ item, left: 0, box }]);
    before = item;
  }
  // Every row on the middle, one below the other, the letters of a row on one line.
  let z = 0;
  const total = rows.reduce((sum, row) => sum + Math.max(...row.map(({ box }) => box.maxZ)) - Math.min(...row.map(({ box }) => box.minZ)) + PRINT_GAP, -PRINT_GAP);
  for (const row of rows) {
    const width = row[row.length - 1].left + row[row.length - 1].box.maxX - row[row.length - 1].box.minX;
    const top = Math.min(...row.map(({ box }) => box.minZ));
    const bottom = Math.max(...row.map(({ box }) => box.maxZ));
    for (const { item, left, box } of row) {
      const ground = item.stood ? item.parts[0].box.minZ : item.over ? Math.max(...item.parts.map((part) => part.top)) : Math.min(...item.parts.map((part) => part.bottom));
      for (const part of item.parts) poses.set(part, { x: left - width / 2 - box.minX, z: z - total / 2 - top, over: item.over, ground, ...(item.stood ? { stood: true as const } : {}) });
    }
    z += bottom - top + PRINT_GAP;
  }
  return poses;
}

export type LightLettersOptions = {
  /** How wide the printer's plate is, in mm: the parts are laid out in rows on it. */
  plateWidth?: number;
  colors?: { housing: string; cover: string };
  signal?: AbortSignal;
  /** Told after every part that is built. */
  onProgress?: (done: number, total: number) => void;
  /** Given the plan the sign is built from: what the strip needs, and what found no room. */
  onPlan?: (plan: LightLettersPlan) => void;
  /** A plan already worked out for these exact settings, outline and fonts, reused on OK instead of recomputing. */
  plan?: LightLettersPlan | null;
};

function racePlanAbort(promise: Promise<LightLettersPlan>, signal?: AbortSignal): Promise<LightLettersPlan> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise<LightLettersPlan>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

/**
 * A glowing sign as a new shape standing on the middle of the plate: a housing and a cover for every letter, each a body
 * of its own with its own colour, held together as a bundle. A front printed in one piece with its wall is a group of the
 * two in their two colours, with the back as a body of its own. The bundle keeps the settings (`lightLetters`), so the
 * properties panel can open the window again and make the sign anew. Throws with a sentence when it cannot be made.
 */
export async function lightLettersShape(input: LightLettersSettings, outline: LightOutline | null, { plateWidth, colors, signal, onProgress, onPlan, plan: givenPlan }: LightLettersOptions = {}): Promise<WorkplaneShape> {
  const settings = normalizeLightLettersSettings(input);
  const stopped = () => {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  };
  let plan: LightLettersPlan;
  if (givenPlan) {
    stopped();
    plan = givenPlan;
  } else {
    await loadLightLetterFonts(settings);
    stopped();
    plan = await racePlanAbort(lightLettersPlanOffThread(settings, outline, signal), signal);
    stopped();
  }
  const problem = lightLettersProblemText(plan, settings);
  if (problem) throw new Error(problem);
  onPlan?.(plan);
  const runtime = await getManifoldRuntime();
  stopped();
  const poses = lightLetterPoses(plan, settings, plateWidth);
  const housing = colors?.housing ?? LIGHT_HOUSING_COLOR;
  const cover = colors?.cover ?? LIGHT_COVER_COLOR;
  const bodies = new Map<LightPart, WorkplaneShape>();
  for (const part of plan.parts) {
    const light = part.role === "cover" || part.role === "face";
    const body = await partShape(runtime, posedLayers(part, poses.get(part)!), lightPartName(part.role, part), light ? cover : housing);
    // Laid out to print a cover shows its lip and its ribs, which a light of its own would drown.
    bodies.set(part, light && settings.lit && settings.layout === "assembled" ? { ...body, finish: "glow" } : body);
    stopped();
    onProgress?.(bodies.size, plan.parts.length);
  }
  const members = plan.parts.flatMap((part): WorkplaneShape[] => {
    const body = bodies.get(part)!;
    if (part.role === "face") return [];
    if (part.role !== "wall") return [body];
    const face = plan.parts.find((other) => other.role === "face" && other.letter === part.letter);
    const front = face ? groupedShape([body, bodies.get(face)!]) : null;
    if (!front) return [body];
    return [canonicalizeShape({ ...front, id: createLocalId("light-letters"), name: lightPartName("front", part), groupOperation: "group", multicolor: true })];
  });
  // Housings and fronts first, covers and backs after them: colours changed by hand are read off in this order (lightLetterColors).
  const upper = (shape: WorkplaneShape) => plan.parts.some((part) => bodies.get(part) === shape && (part.role === "cover" || part.role === "back"));
  // A sign of one part is a bundle of one all the same: its settings then never pass to what is cut or joined from its body.
  const bundle = groupedShape([...members.filter((shape) => !upper(shape)), ...members.filter(upper)], 1);
  if (!bundle) throw new Error(t("lightLetters.failed"));
  const kept: LightLettersRecord = { settings, ...(settings.source === "outline" && outline ? { outline: copiedOutline(outline) } : {}) };
  const sign = canonicalizeShape({ ...bundle, id: createLocalId("light-letters"), name: settings.form === "channel" ? "LED tube holder" : "Light letters", groupOperation: "bundle", x: 0, z: 0, elevation: 0, lightLetters: kept });
  if (settings.stand === "none" || settings.layout !== "assembled") return sign;
  // On its sockets the sign stands up.
  const upright = canonicalizeShape({ ...sign, rotationX: 90 });
  return canonicalizeShape({ ...upright, elevation: -meshAabb(upright).minY });
}

/** A new sign where a body stands: on the middle of it, its lowest point where the body's is, one that stands on sockets too. */
export function lightLettersInPlaceOf(sign: WorkplaneShape, body: WorkplaneShape): WorkplaneShape {
  return canonicalizeShape({ ...sign, x: body.x, z: body.z, elevation: (sign.elevation ?? 0) + meshAabb(body).minY - meshAabb(sign).minY });
}

/** What a shape keeps of how its sign was made, or null for any other shape. */
export function lightLettersOf(shape: WorkplaneShape | null | undefined): LightLettersRecord | null {
  return shape?.lightLetters ? normalizeLightLettersRecord(shape.lightLetters) : null;
}

/** The two colours a sign has now, so one painted another colour keeps it when it is made anew. */
export function lightLetterColors(shape: WorkplaneShape): { housing: string; cover: string } | undefined {
  const parts = shape.groupedShapes;
  if (!parts?.length) return undefined;
  const [first, last] = [parts[0], parts[parts.length - 1]];
  const record = lightLettersOf(shape)?.settings;
  // Without a cover there is no second colour to read: a sign that gets covers again starts with the usual one.
  if (record && (record.form === "channel" || record.cover === "none")) return { housing: first.color, cover: LIGHT_COVER_COLOR };
  const front = first.groupedShapes;
  if (front?.length === 2) return { housing: front[0].color, cover: front[1].color };
  return { housing: first.color, cover: last.color };
}

/**
 * A sign made again with new settings where the old one stood: same id, name, place, turn and state, its bottom where the
 * old one's was, and its colours. What was changed inside the bundle by hand is made anew.
 */
export async function regeneratedLightLettersShape(old: WorkplaneShape, settings: LightLettersSettings, outline: LightOutline | null, options: LightLettersOptions = {}): Promise<WorkplaneShape> {
  const built = await lightLettersShape(settings, outline, { ...options, colors: options.colors ?? lightLetterColors(old) });
  // A sign that lay flat stands up once it has sockets, and lies down again without them; one turned by hand keeps its turn.
  const before = lightLettersOf(old)?.settings;
  const upright = (one: LightLettersSettings | undefined) => one !== undefined && one.stand !== "none" && one.layout === "assembled";
  const stoodUp = upright(settings) !== upright(before) && !old.rotation && !old.rotationZ && (old.rotationX ?? 0) === (upright(before) ? 90 : 0);
  const base = {
    ...built,
    id: old.id,
    // Housings made channels are called what they are now, unless the sign has a name of its own.
    name: old.name === "Light letters" || old.name === "LED tube holder" ? built.name : old.name,
    x: old.x,
    z: old.z,
    elevation: old.elevation ?? 0,
    rotation: old.rotation,
    rotationX: stoodUp ? built.rotationX : old.rotationX,
    rotationZ: old.rotationZ,
    mirrorX: old.mirrorX,
    mirrorY: old.mirrorY,
    mirrorZ: old.mirrorZ,
    hole: old.hole,
    locked: old.locked,
    hidden: old.hidden,
    ...(old.formulas ? { formulas: old.formulas } : {}),
  };
  let placed = canonicalizeShape(carryPreservedShapeMetadata(old, old.hole ? withHoleMode(base, true) : base));
  if (old.rotationX || old.rotationZ || placed.rotationX) {
    const deltaY = meshAabb(old).minY - meshAabb(placed).minY;
    if (Number.isFinite(deltaY) && Math.abs(deltaY) > 1e-9) placed = canonicalizeShape({ ...placed, elevation: (placed.elevation ?? 0) + deltaY });
  }
  return canonicalizeShape(carryShapePivot(old, placed));
}
