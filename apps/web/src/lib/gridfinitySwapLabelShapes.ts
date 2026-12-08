import { groupedShape } from "@/lib/editorBooleans";
import { GRIDFINITY_LABEL_TEXT_HEIGHT, GRIDFINITY_SWAP_LABEL_THICKNESS, gridfinitySwapLabelPlaces, gridfinitySwapLabels } from "@/lib/gridfinityGeometry";
import { gridfinityLabelFont, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { canonicalizeShape, shapeDepth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Swappable labels for Gridfinity bins (Discussion #2509): the labels as shapes, made apart from gridfinityGeometry.ts as
 * they need the editor's bundles and the letters' fonts, which that file does not reach.
 */

/**
 * A bin's swappable labels, laid out in front of its box on its level: each a plate 1 mm thick in the bin's colour, with
 * its shelf's text on it as a bundle of the plate and the letters in the letters' colour, so a multicolour print takes
 * them as two parts. Each is marked as the bin's, so laying them out again replaces them (gridfinitySceneWithLabels).
 */
export function gridfinitySwapLabelShapes(bin: WorkplaneShape, box: { minX: number; maxZ: number; minY: number }, name: string, newId: () => string): WorkplaneShape[] {
  const labels = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) });
  const places = gridfinitySwapLabelPlaces(box, labels);
  const [font, color] = [gridfinityLabelFont(bin), gridfinityLabelColor(bin) ?? bin.color];
  return labels.map((label, k) => {
    const { x, z } = places[k];
    const plate = canonicalizeShape({ id: newId(), name, kind: "box", color: bin.color, x, z, elevation: box.minY, size: Math.max(label.length, label.width), width: label.length, depth: label.width, height: GRIDFINITY_SWAP_LABEL_THICKNESS, rotation: 0 });
    const letters = gridfinitySwapLabelLetterBox(bin, label);
    const bundle = letters && groupedShape([plate, canonicalizeShape({ id: newId(), name: label.text, kind: "text", color, x, z, elevation: box.minY + GRIDFINITY_SWAP_LABEL_THICKNESS, size: Math.max(letters.width, letters.depth), width: letters.width, depth: letters.depth, height: GRIDFINITY_LABEL_TEXT_HEIGHT, rotation: 0, text: label.text, font, textKerning: true })]);
    return bundle ? canonicalizeShape({ ...bundle, id: newId(), name, groupOperation: "bundle", gridfinityLabelOf: bin.id }) : { ...plate, gridfinityLabelOf: bin.id };
  });
}
