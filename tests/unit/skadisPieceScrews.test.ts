import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_SPACER,
  normalizeSkadisOpenEdges,
  SKADIS_BOSS_DIAMETER,
  SKADIS_CLOSED_EDGES,
  SKADIS_JOINT_DEPTH,
  SKADIS_JOINT_HEAD,
  SKADIS_JOINT_PLAY,
  SKADIS_SLOT_HEIGHT,
  skadisBoardPlan,
  type SkadisBoardPlanInput,
} from "@/lib/skadisGeometry";
import { SKADIS_SLOT_WIDTH } from "@/lib/shapeSettingLimits";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

/*
 * Screw holes in every piece of a split Nordic Board (Discussion #2674): each piece is screwed to the wall by itself, so
 * it wants a screw hole in each of its own corners, also beside the cuts.
 */

const board = (input: Partial<SkadisBoardPlanInput> & { width: number; height: number }) => skadisBoardPlan({ bed: 256, clearance: DEFAULT_SKADIS_CLEARANCE, pieceScrews: true, ...input });
type Plan = ReturnType<typeof skadisBoardPlan>;
const own = (plan: Plan, piece: Plan["split"]["pieces"][number]) => plan.layout.screws.filter((screw) => screw.x > piece.x0 && screw.x < piece.x1 && screw.y > piece.y0 && screw.y < piece.y1);

/** How many of a piece's quarters have a screw hole. */
const quarters = (screws: Array<{ x: number; y: number }>, piece: Plan["split"]["pieces"][number]) => new Set(screws.map(({ x, y }) => `${x > (piece.x0 + piece.x1) / 2}:${y > (piece.y0 + piece.y1) / 2}`)).size;

/** Every boss lies whole on its own piece, off the slots, the other bosses and the pockets of the joints. */
function expectRoom(plan: Plan, width: number, height: number) {
  const r = SKADIS_BOSS_DIAMETER / 2;
  const clear = (x: number, y: number, box: { x0: number; x1: number; y0: number; y1: number }) => Math.hypot(Math.max(0, box.x0 - x, x - box.x1), Math.max(0, box.y0 - y, y - box.y1));
  const [halfWidth, halfHeight] = [SKADIS_SLOT_WIDTH / 2 + DEFAULT_SKADIS_CLEARANCE, SKADIS_SLOT_HEIGHT / 2 + DEFAULT_SKADIS_CLEARANCE];
  const head = SKADIS_JOINT_HEAD / 2 + SKADIS_JOINT_PLAY;
  const reach = SKADIS_JOINT_DEPTH + SKADIS_JOINT_PLAY;
  const boxes = [
    ...plan.layout.slots.map(({ x, y }) => ({ x0: x - halfWidth, x1: x + halfWidth, y0: y - halfHeight, y1: y + halfHeight })),
    ...plan.split.joints.map(({ axis, at, along }) => (axis === "x" ? { x0: at, x1: at + reach, y0: along - head, y1: along + head } : { x0: along - head, x1: along + head, y0: at, y1: at + reach })),
  ];
  let bad = 0;
  for (const { x, y } of plan.layout.screws) {
    if (x - r < -width / 2 || x + r > width / 2 || y - r < 0 || y + r > height) bad += 1;
    if ([...plan.split.cutsX.map((at) => Math.abs(at - x)), ...plan.split.cutsY.map((at) => Math.abs(at - y))].some((away) => away < r + 1)) bad += 1;
    if (boxes.some((box) => clear(x, y, box) <= r)) bad += 1;
    if (plan.layout.screws.filter((other) => Math.hypot(other.x - x, other.y - y) < 2 * r).length !== 1) bad += 1;
  }
  expect(bad).toBe(0);
}

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Nordic Board screw holes in every piece (Discussion #2674)", () => {
  it("gives every piece of a large board four screw holes, one on each side of a cut", () => {
    const shared = board({ width: 600, height: 400, pieceScrews: false });
    const plan = board({ width: 600, height: 400 });
    expect(plan.split.pieces.length).toBeGreaterThanOrEqual(6);
    // Without it, four holes for the whole board: pieces in the middle have none.
    expect(shared.layout.screws).toHaveLength(4);
    for (const piece of plan.split.pieces) {
      const screws = own(plan, piece);
      expect(screws).toHaveLength(4);
      expect(quarters(screws, piece)).toBe(4);
    }
    expectRoom(plan, 600, 400);
  });

  it("leaves the slots and the cuts as they are, as many joints, and the whole board's corners too", () => {
    for (const [width, height] of [[600, 400], [300, 320], [520, 260]] as const) {
      const shared = board({ width, height, pieceScrews: false });
      const plan = board({ width, height });
      expect(plan.layout.slots).toEqual(shared.layout.slots);
      expect({ ...plan.split, joints: plan.split.joints.length }).toEqual({ ...shared.split, joints: shared.split.joints.length });
      for (const corner of shared.layout.screws) expect(plan.layout.screws).toContainEqual(corner);
    }
  });

  it("finds a place with room in every quarter of every piece, over many sizes, beds and open edges", () => {
    let pieces = 0;
    for (const edges of [SKADIS_CLOSED_EDGES, normalizeSkadisOpenEdges("left,right"), normalizeSkadisOpenEdges("left,bottom"), normalizeSkadisOpenEdges("left,right,top,bottom")]) {
      for (const bed of [180, 220, 256, 350]) {
        for (let width = 240; width <= 800; width += 80) {
          for (let height = 200; height <= 600; height += 80) {
            const plan = board({ width, height, bed, open: edges });
            if (plan.split.pieces.length === 1) continue;
            pieces += plan.split.pieces.length;
            for (const piece of plan.split.pieces) {
              expect(own(plan, piece).length, `${width} x ${height}, bed ${bed}`).toBe(4);
              expect(quarters(own(plan, piece), piece), `${width} x ${height}, bed ${bed}`).toBe(4);
            }
            expect(plan.split.joints.length).toBe(board({ width, height, bed, open: edges, pieceScrews: false }).split.joints.length);
            expectRoom(plan, width, height);
          }
        }
      }
    }
    expect(pieces).toBeGreaterThan(1000);
  });

  it("gives every piece as many as it has room for on the smallest bed", () => {
    for (let width = 240; width <= 640; width += 80) {
      const plan = board({ width, height: 400, bed: 100 });
      for (const piece of plan.split.pieces) expect(own(plan, piece).length).toBeGreaterThanOrEqual(2);
      expectRoom(plan, width, 400);
    }
  });

  it("counts a screw spacing within each piece", () => {
    const corners = board({ width: 600, height: 400 });
    const plan = board({ width: 600, height: 400, spacing: 80 });
    for (const piece of plan.split.pieces) expect(own(plan, piece).length).toBeGreaterThan(own(corners, piece).length);
    expectRoom(plan, 600, 400);
  });

  it("changes nothing on a board in one piece, or without screw holes", () => {
    for (const input of [{ bed: 0 }, { bed: 1000 }, { screws: false }, { bed: 0, spacing: 100 }]) {
      expect(board({ width: 600, height: 400, ...input })).toEqual(board({ width: 600, height: 400, ...input, pieceScrews: false }));
    }
  });

  it("builds a boss behind every added hole", () => {
    const shape = { width: 400, height: 240, depth: DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER, skadisPart: "board" as const, skadisClearance: DEFAULT_SKADIS_CLEARANCE, skadisSplitBed: 256 };
    // The flat ends of the bosses at the back: each is a disc less its screw hole.
    const backArea = (geometry: ReturnType<typeof createSkadisGeometry>) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const at = flat.getAttribute("position");
      const back = geometry.boundingBox!.min.z;
      let area = 0;
      for (let i = 0; i < at.count; i += 3) {
        if ([0, 1, 2].some((k) => Math.abs(at.getZ(i + k) - back) > 1e-3)) continue;
        area += Math.abs((at.getX(i + 1) - at.getX(i)) * (at.getY(i + 2) - at.getY(i)) - (at.getX(i + 2) - at.getX(i)) * (at.getY(i + 1) - at.getY(i))) / 2;
      }
      return area;
    };
    const shared = backArea(createSkadisGeometry(shape));
    const more = backArea(createSkadisGeometry({ ...shape, skadisPieceScrews: true }));
    // Two pieces: four holes shared, eight of their own.
    expect(more / shared).toBeCloseTo(2, 2);
  });

  it("is kept only where it applies: in the library, the saved settings and the AI interface", () => {
    const asset = libraryShapeAssets.find((item) => item.id === "skadisBoard")!;
    const made = (settings: Record<string, unknown>) => makeShapeFromAsset(asset, { x: 0, z: 0 }, settings);
    expect(made({ skadisPieceScrews: true }).skadisPieceScrews).toBeUndefined();
    expect(made({ skadisPieceScrews: true, skadisSplitBed: 256, skadisScrewHoles: false }).skadisPieceScrews).toBeUndefined();
    const shape = made({ skadisPieceScrews: true, skadisSplitBed: 256 });
    expect(shape.skadisPieceScrews).toBe(true);
    expect(normalizeShapeCustomizations({ skadis: { skadisPieceScrews: true } }).skadis?.skadisPieceScrews).toBe(true);
    expect(normalizeShapeCustomizations({ skadis: { skadisPieceScrews: "yes" } }).skadis?.skadisPieceScrews).toBeUndefined();

    const update = (params: Record<string, unknown>) => ({ ...shape, ...params, ...mcpSkadisUpdatePatch(shape, params, params) });
    expect(update({ skadisScrewSize: 5 }).skadisPieceScrews).toBe(true);
    for (const params of [{ skadisSplitBed: 0 }, { skadisScrewHoles: false }, { skadisPieceScrews: false }, { skadisPart: "bin" }]) {
      expect(update(params).skadisPieceScrews, JSON.stringify(params)).toBeUndefined();
    }
  });
});
