import { colorAreas, splitBodiesByColors, splitSolidAlongSlabs, splitSolidByColors, type ColorSplitMesh, type ColorSplitResult } from "@/lib/colorSplit";
import { splitFitPiecesOverBed, splitFitPlaneGroups, splitFitRefusal, splitShapesIntoGrid, type SplitPlaneArgs, type SplitShapesOutcome } from "@/lib/editorBooleans";
import { addConnectorTallies, NO_CONNECTORS, type SplitConnectorOptions, type SplitConnectorTally } from "@/lib/splitConnectors";
import { splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { getManifoldRuntime, meshForShape, type Vec3 } from "@/lib/editorMeshCore";
import { groupShowsPartColors } from "@/lib/groupColors";
import { t } from "@/lib/i18n";
import { displayShapeName } from "@/lib/shapeCatalog";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { localizedErrorDetail } from "@/lib/userErrors";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { canPaintShape } from "@/lib/paint";
import { paintBandSlabs, paintedWorldMesh } from "@/lib/paintMesh";
import { createLocalId } from "@/lib/localIds";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Split by colour for the editor's bodies (colorSplit.ts does the cutting): the Split tool's fourth mode. What it cuts is
 * a painted body (Paint tool, or a 3MF painted in a slicer that came in as one body), or the parts of one model in
 * colours of their own - a 3MF whose triangles carry colours comes in as one part per colour, open shells that close
 * only together. Their faces in the world, each in its colour, make one closed mesh; every colour of it becomes a body
 * of its own, standing where its part of the model stood.
 */

/** Why a selection cannot be split by colour: as the panel and the AI name it. */
export type ColorSplitRefusal = "hole" | "groupParts" | "oneColor" | "notClosed" | "empty";

/** `mesh` is all the faces as one mesh, `parts` the faces of each body on its own (as splitBodiesByColors takes them). */
export type ColorSplitSource = { mesh: ColorSplitMesh; parts: ColorSplitMesh[]; colors: { color: string; area: number }[] };

/** The faces of the selection in the world with their colours, and the colours with their area, the most first. */
export function colorSplitSource(targets: readonly WorkplaneShape[]): ColorSplitSource | { refusal: ColorSplitRefusal } {
  const shown = targets.filter((shape) => !shape.hidden);
  if (!shown.length) return { refusal: "empty" };
  if (shown.some((shape) => shape.hole)) return { refusal: "hole" };
  // A group drawn in its parts' colours is one body per colour already: ungrouped, its parts are the pieces.
  if (shown.some((shape) => shape.groupedShapes?.length && groupShowsPartColors(shape))) return { refusal: "groupParts" };
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const colors: string[] = [];
  const parts: ColorSplitMesh[] = [];
  for (const shape of shown) {
    const painted = canPaintShape(shape) ? paintedWorldMesh(shape) : null;
    const mesh = painted?.mesh ?? meshForShape(shape);
    const offset = vertices.length;
    for (let i = 0; i < mesh.vertices.length; i += 1) vertices.push(mesh.vertices[i]);
    const own = mesh.faces.map((_, face) => (painted?.faceColors[face] ?? shape.color).toLowerCase());
    mesh.faces.forEach(([a, b, c], face) => {
      faces.push([a + offset, b + offset, c + offset]);
      colors.push(own[face]);
    });
    parts.push({ vertices: mesh.vertices, faces: mesh.faces, colors: own });
  }
  if (!faces.length) return { refusal: "empty" };
  const source = { vertices, faces, colors };
  const areas = colorAreas(source);
  if (areas.length < 2) return { refusal: "oneColor" };
  return { mesh: source, parts, colors: areas };
}

/** The panel's and the AI's words for a refusal. */
export function colorSplitRefusalText(refusal: ColorSplitRefusal) {
  return t(`split.colorRefusal.${refusal}`);
}

/**
 * One body painted with height bands alone, cut flat along the bands' planes (Discussion #2833): a band round the middle
 * of a box is a straight ring. Only with the automatic depth: a depth of one's own asks for the colours to go that far
 * into the body, which the flat cut through the whole body would not keep. Null for anything else.
 */
function splitAlongBands(runtime: Awaited<ReturnType<typeof getManifoldRuntime>>, targets: readonly WorkplaneShape[], depth: number, created: Array<{ delete?: () => void }>): ColorSplitResult | null {
  if (depth > 0) return null;
  const shown = targets.filter((shape) => !shape.hidden);
  if (shown.length !== 1) return null;
  const [shape] = shown;
  const slabs = paintBandSlabs(runtime, shape, created as Array<{ delete(): void }>);
  if (!slabs) return null;
  const mesh = meshForShape(shape);
  return splitSolidAlongSlabs(runtime, { vertices: mesh.vertices, faces: mesh.faces, colors: mesh.faces.map(() => shape.color) }, shape.color, slabs, created);
}

export type ColorSplitShapesResult =
  | { parts: WorkplaneShape[]; fine: string[] }
  | { parts: null; error: string };

/**
 * The selection cut into a body per colour, named after the first body and numbered by the colours' area, the most first,
 * as the panel lists them. `fine` are the colours whose paint was too small or thin to cut: they stay in the pieces round
 * them.
 */
export async function splitShapesByColors(targets: readonly WorkplaneShape[], depth = 0): Promise<ColorSplitShapesResult> {
  const source = colorSplitSource(targets);
  if ("refusal" in source) return { parts: null, error: colorSplitRefusalText(source.refusal) };
  const created: Array<{ delete?: () => void }> = [];
  try {
    const runtime = await getManifoldRuntime();
    // A body painted with bands alone is cut flat along them; bodies that close by themselves each keep their shape;
    // open shells that close only together are cut as one mesh.
    const result = splitAlongBands(runtime, targets, depth, created)
      ?? splitBodiesByColors(runtime, source.parts, { depth }, created)
      ?? splitSolidByColors(runtime, source.mesh, { depth }, created);
    if ("error" in result) return { parts: null, error: colorSplitRefusalText(result.error) };
    const first = targets.find((shape) => !shape.hidden) ?? targets[0];
    const numbers = new Map(source.colors.map((entry, index) => [entry.color, index + 1]));
    const parts: WorkplaneShape[] = [];
    for (const piece of [...result.pieces].sort((left, right) => (numbers.get(left.color) ?? 0) - (numbers.get(right.color) ?? 0))) {
      const mesh = piece.solid.getMesh();
      const positions: number[] = [];
      for (let at = 0; at < mesh.triVerts.length; at += 1) {
        const offset = mesh.triVerts[at] * mesh.numProp;
        positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
      }
      const number = numbers.get(piece.color) ?? parts.length + 1;
      const shape = splitShapeFromWorldPositions(first, positions, createLocalId(`${first.id}-colour-${number}`), t("split.colorPieceName", { name: displayShapeName(first), number }));
      if (!shape) return { parts: null, error: t("split.error.store") };
      parts.push(canonicalizeShape({ ...shape, color: piece.color }));
    }
    return { parts, fine: result.fine };
  } catch (error) {
    noteManifoldFault(error);
    const message = error instanceof Error ? error.message : String(error ?? "");
    if (isProgramLoadErrorMessage(message)) return { parts: null, error: localizedErrorDetail(message) };
    return { parts: null, error: message ? t("split.error.kernel", { message: localizedErrorDetail(message) }) : t("split.error.kernelUnknown") };
  } finally {
    // A handle that is both a result of one step and the input of the next is in the list once, and let go of once.
    new Set(created).forEach(freeManifold);
  }
}

export type ColorFitOutcome =
  | { status: "stale" }
  | {
    status: "done";
    /** The pieces, those too large for the plate replaced by what they were cut into (and their loose dowels). */
    parts: WorkplaneShape[];
    /** How many pieces were cut to fit. */
    cut: number;
    /** The names of the pieces too large that could not be cut to fit: no room on the plate, too many pieces, a failure. */
    unfit: string[];
    closedHoles: number;
    connectors?: SplitConnectorTally;
  };

/**
 * By colour's second step: every piece too large for `bed` is cut to fit it as Fit printer cuts, on a plan of its own
 * (each colour has its own size), with the same connectors. A piece that cannot be cut so stays whole and is named.
 */
export async function fitColorPieces(
  parts: readonly WorkplaneShape[],
  bed: SplitFitBed,
  margin: number,
  connectors: SplitConnectorOptions,
  runCut: (targets: WorkplaneShape[], plane: SplitPlaneArgs) => Promise<SplitShapesOutcome>,
): Promise<ColorFitOutcome> {
  const used = connectors.kind === "none" ? undefined : connectors;
  const out: WorkplaneShape[] = [];
  const unfit: string[] = [];
  let cut = 0;
  let closedHoles = 0;
  let tally: SplitConnectorTally | undefined;
  for (const part of parts) {
    if (!splitFitPiecesOverBed([part], bed).length) {
      out.push(part);
      continue;
    }
    const plan = splitFitPlan(meshForShape(part).vertices, bed, margin, splitFitConnectorOverhang(connectors));
    if (!plan || plan.status !== "ready" || splitFitRefusal(plan, connectors)) {
      out.push(part);
      unfit.push(displayShapeName(part));
      continue;
    }
    const outcome = await splitShapesIntoGrid([part], splitFitPlaneGroups(plan.planes, used ? splitFitConnectorReach(used) : 0), plan.axes, runCut);
    if (outcome.status === "stale") return outcome;
    const pieces = outcome.status === "done" ? outcome.replacements.get(part.id) : undefined;
    if (outcome.status !== "done" || !pieces?.length) {
      out.push(part);
      unfit.push(displayShapeName(part));
      continue;
    }
    out.push(...pieces);
    cut += 1;
    closedHoles += outcome.closedHoles;
    if (outcome.connectors) tally = addConnectorTallies(tally ?? NO_CONNECTORS, outcome.connectors);
  }
  return { status: "done", parts: out, cut, unfit, closedHoles, ...(tally ? { connectors: tally } : {}) };
}
