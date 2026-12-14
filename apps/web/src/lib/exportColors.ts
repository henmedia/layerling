/**
 * The colours of a 3MF export as the slicer gets them (Discussion of HL ModTech's keychain, 28.11.2026): a slicer
 * turns colour 1 into filament 1, colour 2 into filament 2 and so on, and two colours that look almost the same
 * still become two filaments - five colours on a printer with four heads. The export window lists them in that
 * order and points out the pairs that are nearly alike.
 */
import type { WorkplaneShape } from "@/types/layerling";
import { gridfinityBuiltLabelColor } from "@/lib/gridfinityLetterColor";
import { groupShowsPartColors } from "@/lib/groupColors";
import { filamentSlots, type FilamentNumbers } from "@/lib/filamentNumbers";
import { isNonSolidShape } from "@/lib/workplaneShapes";

/** "#RRGGBB" in capitals, as the 3MF file writes it; null for anything else. */
export function exportColorKey(color: string | undefined | null) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null;
}

function lab(color: string): [number, number, number] {
  const channel = (start: number) => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255;
    return value > 0.04045 ? ((value + 0.055) / 1.055) ** 2.4 : value / 12.92;
  };
  const [r, g, b] = [channel(1), channel(3), channel(5)];
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** How far apart two colours look (CIE76 ΔE): about 2 is barely seen, 12 two yellows a slicer still keeps apart. */
export function colorDifference(a: string, b: string) {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Two colours closer than this are pointed out: #FFC800 and #FFDD00 are 12.4 apart, a plain red and a dark one 30. */
export const SIMILAR_COLOR_DIFFERENCE = 15;

/** The pairs of colours that look nearly alike, each pair once, in the order of the list. */
export function similarColorPairs(colors: readonly string[], limit = SIMILAR_COLOR_DIFFERENCE): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  colors.forEach((a, index) => {
    colors.slice(index + 1).forEach((b) => {
      if (colorDifference(a, b) < limit) pairs.push([a, b]);
    });
  });
  return pairs;
}

/**
 * How many bodies, parts and paint strokes carry each colour: the one used more is the one two similar colours become.
 * Counted on what the file holds: hidden bodies, holes and reference images bring no colour into it, in a group neither.
 */
export function colorUses(shapes: readonly WorkplaneShape[]) {
  const uses = new Map<string, number>();
  const add = (color: string | undefined | null) => {
    const key = exportColorKey(color);
    if (key) uses.set(key, (uses.get(key) ?? 0) + 1);
  };
  // As exportColorOrder goes: a group that shows its parts' colours brings those, one in a single colour only its own
  // (Antigravity round 3, 04.12.2026: a part colour the group hides counted, and so did a bundle's unused own colour).
  const walk = (shape: WorkplaneShape) => {
    if (shape.hidden || shape.hole || isNonSolidShape(shape)) return;
    if (groupShowsPartColors(shape)) {
      shape.groupedShapes!.forEach(walk);
      return;
    }
    add(shape.color);
    add(gridfinityBuiltLabelColor(shape));
    shape.paint?.forEach((stroke) => add(stroke.color));
  };
  shapes.forEach(walk);
  return uses;
}

/**
 * The design with one colour turned into another: bodies and parts of groups, the letters of a Gridfinity bin and
 * paint strokes, all the way down. What does not change keeps its object, so nothing else is redrawn. With `only`,
 * just the bodies it lets through change: those the export takes, and none that is locked or hidden.
 */
export function shapesWithColorReplaced(shapes: readonly WorkplaneShape[], from: string, to: string, only?: (shape: WorkplaneShape) => boolean): WorkplaneShape[] {
  const source = exportColorKey(from);
  const target = exportColorKey(to);
  if (!source || !target) return [...shapes];
  const paintTo = target.toLowerCase();
  const same = (color: string | undefined | null) => exportColorKey(color) === source;
  // Only what the file takes changes, as exportColorOrder goes: a colour a hidden part, a hole or a group's unshown own
  // colour carries is no filament, and changing it only changed the design behind the user's back (Antigravity round 3).
  const change = (shape: WorkplaneShape): WorkplaneShape => {
    if (shape.hidden || shape.hole || isNonSolidShape(shape)) return shape;
    if (groupShowsPartColors(shape)) {
      const parts = shape.groupedShapes!.map(change);
      if (parts.every((part, index) => part === shape.groupedShapes![index])) return shape;
      // The group's own colour is the export's fallback for a face no part claims: it goes along with its parts.
      return { ...shape, ...(same(shape.color) ? { color: to } : {}), groupedShapes: parts };
    }
    let next = shape;
    const patch = (fields: Partial<WorkplaneShape>) => { next = { ...next, ...fields }; };
    if (same(shape.color)) patch({ color: to });
    // A bin's label colour only where its letters are built, as the colours are counted (#2509).
    if (same(gridfinityBuiltLabelColor(shape))) patch({ gridfinityLabelColor: to });
    if (shape.paint?.some((stroke) => same(stroke.color))) patch({ paint: shape.paint.map((stroke) => (same(stroke.color) ? { ...stroke, color: paintTo } : stroke)) });
    return next;
  };
  return shapes.map((shape) => (!only || only(shape) ? change(shape) : shape));
}

/** The bodies whose colours the export window may change: those of `targets` the file takes that are not locked. */
export function exportColorScope(targets: readonly WorkplaneShape[]) {
  const ids = new Set(targets.filter((shape) => !shape.locked && !shape.hidden && !shape.hole && !isNonSolidShape(shape)).map((shape) => shape.id));
  return (shape: WorkplaneShape) => ids.has(shape.id);
}

/** What the AI bridge's 3MF export says about the colours: the filaments in order and the pairs nearly alike. */
/**
 * The colours as the slicer's filaments 1, 2, 3 ..., null for a number no colour takes; with filament numbers
 * (#2636) also filaments, each colour with its number, which export_mesh takes back as they are. written: the
 * filaments as the file wrote them (MeshExportFile.filamentColors), which leaves out a colour no face of the file
 * shows (Antigravity, #2636); without it, the colours of the design in their order.
 */
export function exportColorsAnswer(colors: readonly string[], numbers?: FilamentNumbers, written?: readonly (string | null)[]) {
  const slots = written ? [...written] : numbers ? filamentSlots(colors, numbers) : [...colors];
  const real = slots.filter((color): color is string => color !== null);
  const similar = similarColorPairs(real);
  const filaments = numbers ? Object.fromEntries(slots.flatMap((color, index) => (color ? [[color, index + 1]] : []))) : undefined;
  return { colors: slots, ...(filaments ? { filaments } : {}), ...(similar.length ? { similarColors: similar } : {}) };
}

/** Of two similar colours, the one both become: the one more bodies, parts and strokes carry, else the first. */
export function mergedColorTarget(shapes: readonly WorkplaneShape[], a: string, b: string, changeable?: readonly WorkplaneShape[]) {
  const uses = colorUses(shapes);
  const count = (map: Map<string, number>, color: string) => map.get(exportColorKey(color) ?? "") ?? 0;
  if (changeable) {
    // A colour some locked body carries cannot be given up there: when only one of the two is held so, the other one
    // becomes it, whatever the counts say (Antigravity, 04.12.2026).
    const can = colorUses(changeable);
    const fixedA = count(uses, a) > count(can, a);
    const fixedB = count(uses, b) > count(can, b);
    if (fixedA !== fixedB) return fixedA ? { from: b, to: a } : { from: a, to: b };
  }
  return count(uses, b) > count(uses, a) ? { from: a, to: b } : { from: b, to: a };
}
