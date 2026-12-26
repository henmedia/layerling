import { describe, expect, it } from "vitest";
import { copySketchSelection, freeSketchPasteOffset, pasteSketchClipboard, type SketchClipboard } from "@/lib/sketchClipboard";
import { repeatSketchDuplicate, sketchDuplicateChainSelected, startSketchDuplicateChain, type SketchDuplicateChain } from "@/lib/sketchDuplicateRepeat";
import type { SketchSelection } from "@/lib/sketchSelection";
import type { SketchImage, SketchProfile } from "@/types/layerling";

const REACH = { halfWidth: 1100, halfDepth: 1100 };
const PLATE = { minX: -110, maxX: 110, minZ: -110, maxZ: 110 };
type Vec = { x: number; z: number };

const outline = (corners: number[][]): SketchProfile => ({
  points: corners.map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: corners.map((_, index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % corners.length}` })),
  images: [],
});
const square = () => outline([[-10, -10], [10, -10], [10, 10], [-10, 10]]);

/** The editor's three commands on a sketch, wired as in LayerlingEditor. */
function sketch(profile: SketchProfile) {
  let count = 0;
  let chain: SketchDuplicateChain | null = null;
  let selection: SketchSelection = {
    kind: "multiple",
    pointIds: profile.points.map((point) => point.id),
    segmentIds: profile.segments.map((segment) => segment.id),
    imageIds: (profile.images ?? []).map((image) => image.id),
  };
  const lay = (source: SketchClipboard, total: Vec, step: Vec, repeats: boolean) => {
    const pasted = pasteSketchClipboard(profile, source, total, (prefix) => `${prefix}-${count++}`);
    profile = pasted.profile;
    selection = pasted.imageIds.length === 1 && !pasted.pointIds.length ? { kind: "image", id: pasted.imageIds[0] }
      : { kind: "multiple", pointIds: pasted.pointIds, segmentIds: pasted.segmentIds, imageIds: pasted.imageIds };
    chain = startSketchDuplicateChain(profile, selection, source, { total, step, repeats });
  };
  const editor = {
    altDrag: (x: number, z: number) => lay(copySketchSelection(profile, selection)!, { x, z }, { x, z }, true),
    duplicate: () => {
      const repeat = repeatSketchDuplicate(chain, profile, selection, REACH);
      if (repeat) return lay(repeat.source, repeat.total, repeat.step, true);
      const copied = copySketchSelection(profile, selection)!;
      const offset = freeSketchPasteOffset(profile, copied, PLATE, 1);
      lay(copied, offset, offset, false);
    },
    change: (edit: (part: Vec) => Vec) => {
      const now = copySketchSelection(profile, selection)!;
      const ids = new Set([...now.points, ...now.images].map((part) => part.id));
      const move = <T extends Vec & { id: string }>(part: T): T => ids.has(part.id) ? { ...part, ...edit(part) } : part;
      profile = { ...profile, points: profile.points.map(move), images: (profile.images ?? []).map(move) };
    },
    move: (x: number, z: number) => editor.change((part) => ({ x: part.x + x, z: part.z + z })),
    /** The middle of the selected copy. */
    at: () => {
      const { points, images } = copySketchSelection(profile, selection)!;
      const parts = [...points, ...images];
      const mid = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
      return [mid(parts.map((part) => part.x)), mid(parts.map((part) => part.z))];
    },
    duplicates: (times: number) => Array.from({ length: times }, () => { editor.duplicate(); return editor.at(); }),
    profile: () => profile,
    selection: () => selection,
    chain: () => chain,
  };
  return editor;
}

describe("Duplicate repeats the last move in the sketch (Discussion #3081)", () => {
  it.each([[-30, 0], [30, 0], [0, -30], [0, 25], [-12, 37]])("goes on the way a copy was dragged with Alt (%d, %d)", (x, z) => {
    const editor = sketch(square());
    editor.altDrag(x, z);
    expect(editor.duplicates(4)).toEqual([2, 3, 4, 5].map((times) => [times * x, times * z]));
  });

  it("goes on past the plate, as a drag may", () => {
    const editor = sketch(square());
    editor.altDrag(-60, 0);
    expect(editor.duplicates(3)).toEqual([[-120, 0], [-180, 0], [-240, 0]]);
  });

  it("counts a move after Duplicate from the original, not from the free spot the copy was made on", () => {
    const editor = sketch(square());
    editor.duplicate();
    expect(editor.at()).toEqual([30, 0]);
    editor.move(-60, 0);
    expect(editor.duplicates(3)).toEqual([[-60, 0], [-90, 0], [-120, 0]]);
  });

  it("takes on a move made in the middle of a row", () => {
    const editor = sketch(square());
    editor.altDrag(-30, 0);
    editor.duplicate();
    editor.move(0, 5);
    expect(editor.duplicates(2)).toEqual([[-90, 10], [-120, 15]]);
  });

  it("keeps to free spots while no copy was moved", () => {
    const editor = sketch(square());
    expect(editor.duplicates(4)).toEqual([[30, 0], [60, 0], [90, 0], [90, 30]]);
  });

  it("goes to a free spot after a turn or a resize, and when the copy was put back on its original", () => {
    for (const edit of [(part: Vec) => ({ x: -part.z, z: part.x }), (part: Vec) => ({ x: part.x * 1.5, z: part.z }), (part: Vec) => ({ x: part.x + 30, z: part.z })]) {
      const editor = sketch(square());
      editor.altDrag(-30, 0);
      editor.change(edit);
      expect(repeatSketchDuplicate(editor.chain(), editor.profile(), editor.selection(), REACH)).toBeNull();
    }
  });

  it("ends with another selection and past the farthest reach of a sketch", () => {
    const editor = sketch(square());
    editor.altDrag(-30, 0);
    const chain = editor.chain()!;
    const other: SketchSelection = { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: [] };
    expect(sketchDuplicateChainSelected(chain, null)).toBe(false);
    expect(sketchDuplicateChainSelected(chain, other)).toBe(false);
    expect(sketchDuplicateChainSelected(chain, structuredClone(editor.selection()))).toBe(true);
    expect(repeatSketchDuplicate(chain, editor.profile(), other, REACH)).toBeNull();
    expect(repeatSketchDuplicate(chain, editor.profile(), editor.selection(), { halfWidth: 60, halfDepth: 60 })).toBeNull();
  });

  it("keeps every copy clean when the step is shorter than the part and the lines cross", () => {
    const editor = sketch(square());
    editor.altDrag(-12, -12);
    expect(editor.duplicates(5)).toEqual([2, 3, 4, 5, 6].map((times) => [-12 * times, -12 * times]));
    // Seven squares, each crossing the next in two points and none further on: 7 * 4 corners and 6 * 2 crossings.
    expect(editor.profile().points).toHaveLength(40);
    expect(editor.profile().segments).toHaveLength(28 + 6 * 4);
  });

  it("lays copies side by side when the step is the part's own width", () => {
    const editor = sketch(square());
    editor.altDrag(-20, 0);
    expect(editor.duplicates(3)).toEqual([[-40, 0], [-60, 0], [-80, 0]]);
    const xs = new Set(editor.profile().points.map((point) => point.x));
    expect([...xs].sort((a, b) => a - b)).toEqual([-90, -70, -50, -30, -10, 10]);
  });

  it("repeats the move of a lone picture and of curves with their handles", () => {
    const image = { id: "i", name: "photo", dataUrl: "data:,", x: 0, z: 0, width: 40, depth: 30, opacity: 1 } as unknown as SketchImage;
    const picture = sketch({ points: [], segments: [], images: [image] });
    picture.duplicate();
    const [x] = picture.at();
    picture.move(-x - 50, 0);
    expect(picture.duplicates(2)).toEqual([[-100, 0], [-150, 0]]);

    const curve = sketch({
      points: [{ id: "a", x: 0, z: 0, handleOut: { x: 5, z: -5 } }, { id: "b", x: 20, z: 0, handleIn: { x: 15, z: -5 } }],
      segments: [{ id: "ab", startId: "a", endId: "b", kind: "bezier" }],
    });
    curve.altDrag(0, 15);
    curve.duplicate();
    expect(copySketchSelection(curve.profile(), curve.selection())!.points.map((point) => point.handleOut ?? point.handleIn)).toEqual([{ x: 5, z: 25 }, { x: 15, z: 25 }]);
  });
});
