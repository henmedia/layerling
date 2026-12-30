import { multicolorChoiceOf } from "@/lib/groupColors";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { DEFAULT_ENERGY_CHAIN, energyChainSpec, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainLayout, energyChainPieces, placedChainPiece, type ChainPieceKind } from "@/lib/energyChainGeometry";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { hasToolName } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { carryShapePivot } from "@/lib/rotationPivot";
import type { EnergyChainPartRef, EnergyChainSettings, WorkplaneShape } from "@/types/layerling";

// A bright orange, as the common bought chains are often orange; the end pieces and doors grey.
const CHAIN_COLOR = "#ff9a1f";
const END_COLOR = "#7a8696";

/** The build plate a chain is laid out for when none is given (the common 256 mm plates). */
const DEFAULT_PLATE = { width: 256, depth: 256 };

/** The settings carried by an energy chain, or null for any other shape. */
export function energyChainOf(shape: WorkplaneShape | null | undefined): EnergyChainSettings | null {
  return shape?.energyChain ? normalizeEnergyChain(shape.energyChain) : null;
}

/** The size as a chain's name says it: "10 × 15". */
const sizeInName = (settings: EnergyChainSettings) => settings.size.replace("x", " × ");

/** The name a chain is stored under, the size inside; shown in the person's language (shapeCatalog.ts, displayShapeName). */
function energyChainName(settings: EnergyChainSettings) {
  return `Energy chain ${sizeInName(settings)}`;
}

/** The chain's footprint on the build plate (mm), following its rotation when turned. */
export function energyChainFootprint(shape: WorkplaneShape): { width: number; depth: number } {
  if (!shape.rotation && !shape.rotationX && !shape.rotationZ) {
    return { width: shapeWidth(shape), depth: shapeDepth(shape) };
  }
  const box = meshAabb(shape);
  return { width: box.maxX - box.minX, depth: box.maxZ - box.minZ };
}

/**
 * An energy chain as a new group standing on the plate's middle: its links laid in the spiral they are printed in,
 * each a body of its own a play's width from the next, its two end pieces and their two doors (lib/energyChain.ts).
 * The print frame (x, y on the plate, z up) becomes the design's (x, z towards the viewer, y up). Every piece is an
 * exact CAD body: it carries what it is and where it lay, and the CAD kernel builds it from the same outlines with
 * true arcs (cadModifierEnergyChainForShape).
 */
export async function energyChainShape(input: EnergyChainSettings, plate: { width: number; depth: number } = DEFAULT_PLATE): Promise<WorkplaneShape> {
  const settings = normalizeEnergyChain(input) ?? DEFAULT_ENERGY_CHAIN;
  const spec = energyChainSpec(settings);
  const runtime = await getManifoldRuntime();
  const pieces = await energyChainPieces(runtime, spec, settings.windows);
  const layout = energyChainLayout(spec, settings.links, settings.ends, pieces.hulls, plate);
  const placed = layout.placements.map((place) => placedChainPiece(spec, pieces.meshes[place.piece], place));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let maxLen = 0;
  for (const positions of placed) {
    if (positions.length > maxLen) maxLen = positions.length;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  // Stored in English and shown in the person's language, like the chain's own name.
  const names: Record<Exclude<ChainPieceKind, "link">, string> = { start: "Pin end piece", end: "Hole end piece", door: "Door" };
  let linkNumber = 0;
  let doorNumber = 0;
  // Reuse one scratch typed buffer across all pieces instead of allocating a boxed number[] per link.
  const worldBuf = new Float64Array(maxLen);
  const parts = layout.placements.map((place, index) => {
    const source = placed[index];
    const len = source.length;
    for (let i = 0; i < len; i += 3) {
      worldBuf[i] = source[i] - midX;
      worldBuf[i + 1] = source[i + 2];
      worldBuf[i + 2] = -(source[i + 1] - midY);
    }
    const name = place.piece === "link" ? `Link ${++linkNumber}` : place.piece === "door" ? `${names.door} ${++doorNumber}` : names[place.piece];
    const part = clearanceMeshShape(createLocalId("chain-part"), name, place.piece === "link" ? CHAIN_COLOR : END_COLOR, worldBuf.subarray(0, len));
    if (!part) throw new Error(t("energyChain.failed"));
    const energyChainPart: EnergyChainPartRef = {
      settings,
      piece: place.piece,
      place: { x: place.x, y: place.y, angle: place.angle, ...(place.upright ? { upright: true } : {}) },
      origin: [midX + part.x, part.elevation ?? 0, midY - part.z],
    };
    return canonicalizeShape({ ...part, energyChainPart });
  });
  const group = groupedShape(parts);
  if (!group) throw new Error(t("energyChain.failed"));
  return canonicalizeShape({ ...group, id: createLocalId("energy-chain"), name: energyChainName(settings), color: CHAIN_COLOR, groupOperation: "group", multicolor: true, energyChain: settings, elevation: 0 });
}

/**
 * An energy chain made again with new settings where the old one stood: same id, middle, turn and state.
 * A name the person gave is kept; the chain's own name follows the new size.
 */
export async function regeneratedEnergyChainShape(old: WorkplaneShape, settings: EnergyChainSettings, plate?: { width: number; depth: number }): Promise<WorkplaneShape> {
  const built = await energyChainShape(settings, plate);
  const previous = energyChainOf(old);
  const ownName = previous ? !hasToolName(old, energyChainName(previous), t("energyChain.name", { size: sizeInName(previous) })) : true;
  // The group's own colour, finish and the rest of what the person set on it stay, as on the folding handle.
  const placed = {
    ...built,
    id: old.id,
    name: ownName ? old.name : built.name,
    color: old.color,
    ...(old.multicolor !== undefined ? multicolorChoiceOf(old) : {}),
    x: old.x,
    z: old.z,
    elevation: old.elevation ?? 0,
    rotation: old.rotation,
    rotationX: old.rotationX,
    rotationZ: old.rotationZ,
    mirrorX: old.mirrorX,
    mirrorY: old.mirrorY,
    mirrorZ: old.mirrorZ,
    hole: old.hole,
    locked: old.locked,
    hidden: old.hidden,
    pinnedSizes: old.pinnedSizes,
    pinnedSelections: old.pinnedSelections,
    ...(old.formulas ? { formulas: old.formulas } : {}),
  };
  return canonicalizeShape(carryShapePivot(old, carryPreservedShapeMetadata(old, old.hole ? withHoleMode(placed, true) : placed)));
}
