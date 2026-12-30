import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_FILLET,
  DEFAULT_SKADIS_PLATE,
  MAX_SKADIS_FILLET,
  MAX_SKADIS_ROUND,
  normalizeSkadisClearance,
  normalizeSkadisFillet,
  normalizeSkadisRound,
  skadisBoxes,
  skadisFilletRiseAtBoard,
  skadisFillets,
  skadisMaxFillet,
  skadisMaxRound,
  skadisNeedsKernel,
  skadisArmPlan,
  skadisArmReach,
  normalizeSkadisHookStyle,
  normalizeSkadisArm,
  normalizeSkadisArmThickness,
  normalizeSkadisTip,
  normalizeSkadisOpening,
  normalizeSkadisForkGap,
  SKADIS_HOOK_STYLES,
  DEFAULT_SKADIS_ARM,
  MAX_SKADIS_ARM,
  MIN_SKADIS_ARM,
  skadisDepthForPlate,
  skadisHookDepth,
  skadisLayout,
  skadisPlateThickness,
  SKADIS_BOARD_THICKNESS,
  SKADIS_PITCH,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CORNER_RADIUS,
  DEFAULT_SKADIS_SPACER,
  MIN_SKADIS_WALL,
  normalizeSkadisBoard,
  normalizeSkadisFloor,
  normalizeSkadisPart,
  normalizeSkadisWall,
  SKADIS_BOSS_DIAMETER,
  skadisBoardLayout,
  skadisDepthForHolder,
  skadisCupPlateWidth,
  skadisLabelPlan,
  skadisNotches,
  SKADIS_LABEL_PLAY,
  SKADIS_LABEL_LIP,
  SKADIS_PART_START,
  SKADIS_CUP_PLATE_MARGIN,
  MIN_SKADIS_CUP_PLATE,
  skadisHolderDepth,
  skadisSpacer,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_SKADIS_SPLIT_BED, MAX_SKADIS_SLOT_CHAMFER, MAX_SKADIS_SPLIT_BED, MIN_SKADIS_SPLIT_BED, normalizeSkadisSlotChamfer, normalizeSkadisSplitBed, SKADIS_JOINT_PLAY, skadisBoardPieces, skadisJointRing } from "@/lib/skadisGeometry";
import type { WorkplaneShape } from "@/types/layerling";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { guideSectionForShape } from "@/lib/guideLinks";

/** Directed half-edges without a partner on a 1e-4 mm grid: holes in the surface. */
function openEdges(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e4)},${Math.round(p[at + 1] * 1e4)},${Math.round(p[at + 2] * 1e4)}`;
  const count = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let i = 0; i < 3; i += 1) {
      const edge = `${corners[i]}|${corners[(i + 1) % 3]}`;
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, n] of count) {
    const [from, to] = edge.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}

/** The enclosed volume by the divergence theorem: positive when every face points outwards. */
function signedVolume(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let volume = 0;
  for (let at = 0; at < p.length; at += 9) {
    const a = new THREE.Vector3(p[at], p[at + 1], p[at + 2]);
    const b = new THREE.Vector3(p[at + 3], p[at + 4], p[at + 5]);
    const c = new THREE.Vector3(p[at + 6], p[at + 7], p[at + 8]);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

const boxVolume = (box: ReturnType<typeof skadisBoxes>[number]) => (box.x1 - box.x0) * (box.y1 - box.y0) * (box.z1 - box.z0);

describe("Skådis hook (Discussion #1427)", () => {
  it("puts one hook in a 30 mm plate, one per 40 mm column in a wider one, and pegs every 40 mm below", () => {
    expect(skadisLayout(30, 30).columns).toEqual([0]);
    expect(skadisLayout(30, 30).pegRows).toEqual([]);
    expect(skadisLayout(80, 30).columns).toEqual([-20, 20]);
    expect(skadisLayout(124, 30).columns).toEqual([-40, 0, 40]);
    const tall = skadisLayout(30, 100);
    expect(tall.tabTop).toBeCloseTo(98);
    expect(tall.pegRows).toEqual([tall.tabBottom - SKADIS_PITCH, tall.tabBottom - 2 * SKADIS_PITCH]);
  });

  it("fits the board: tabs narrower than the slot, hook and lip shorter than it, the lip behind a 5 mm board", () => {
    const layout = skadisLayout(30, 30, DEFAULT_SKADIS_CLEARANCE);
    expect(layout.tabWidth).toBeCloseTo(SKADIS_SLOT_WIDTH - 2 * DEFAULT_SKADIS_CLEARANCE);
    const shape = { width: 30, height: 30, depth: skadisDepthForPlate(DEFAULT_SKADIS_PLATE), skadisClearance: DEFAULT_SKADIS_CLEARANCE };
    const [plate, tab, lip] = skadisBoxes(shape);
    expect(plate.z1 - plate.z0).toBeCloseTo(DEFAULT_SKADIS_PLATE);
    expect(tab.z1 - tab.z0).toBeCloseTo(SKADIS_BOARD_THICKNESS + 2 * DEFAULT_SKADIS_CLEARANCE);
    expect(tab.z1).toBeCloseTo(plate.z0);
    expect(lip.z1).toBeCloseTo(tab.z0);
    // Hook and lip pass the slot straight, even where its round ends narrow it at the tab's corners.
    const roundEnd = SKADIS_SLOT_WIDTH / 2;
    const usable = SKADIS_SLOT_HEIGHT - 2 * (roundEnd - Math.sqrt(roundEnd ** 2 - (layout.tabWidth / 2) ** 2));
    expect(lip.y1 - lip.y0).toBeLessThan(usable);
    // The lip reaches below the tab, behind the board.
    expect(lip.y0).toBeLessThan(tab.y0 - 3);
  });

  it("keeps its depth as plate and hooks together", () => {
    expect(skadisHookDepth(0.2)).toBeCloseTo(8.4);
    expect(skadisPlateThickness(skadisDepthForPlate(3.5, 0.3), 0.3)).toBeCloseTo(3.5);
    expect(skadisPlateThickness(2, 0.2)).toBe(1);
    expect(normalizeSkadisClearance(5)).toBe(1);
    expect(normalizeSkadisClearance(undefined)).toBe(DEFAULT_SKADIS_CLEARANCE);
  });

  it("is a closed body that fills its box exactly, its faces pointing out", () => {
    for (const [width, height] of [[30, 30], [84, 90], [5, 13]]) {
      const shape = { width, height, depth: skadisDepthForPlate(4), skadisClearance: 0.2 };
      const geometry = createSkadisGeometry(shape);
      expect(openEdges(geometry), `${width}x${height}`).toBe(0);
      const volume = skadisBoxes(shape).reduce((sum, box) => sum + boxVolume(box), 0);
      expect(signedVolume(geometry)).toBeCloseTo(volume, 1);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x).toBeCloseTo(width);
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.y).toBeCloseTo(height);
      expect(box.max.z - box.min.z).toBeCloseTo(shape.depth);
      expect(box.max.z + box.min.z).toBeCloseTo(0);
    }
  });

  it("comes from the library under Wall-System, with its own guide section", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "skadis");
    expect(asset?.kind).toBe("skadis");
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes).toContain("skadis");
    const shape = makeShapeFromAsset(asset!, { x: 0, z: 0 });
    expect(shape.width).toBe(30);
    expect(shape.height).toBe(30);
    expect(shape.depth).toBeCloseTo(skadisDepthForPlate(DEFAULT_SKADIS_PLATE));
    expect(shape.skadisClearance).toBe(DEFAULT_SKADIS_CLEARANCE);
    expect(shape.skadisFillet).toBe(DEFAULT_SKADIS_FILLET);
    expect(shape.skadisRound).toBeUndefined();
    expect(guideSectionForShape(shape)).toBe("skadis");
  });

  describe("rounded inner corners (Discussion #1427)", () => {
    // The corner filled under a quarter circle drawn with 8 straight pieces: the square less the fan from its middle.
    const filletArea = (r: number) => r * r - 8 * 0.5 * r * r * Math.sin(Math.PI / 16);

    it("rounds the corner above every hook and peg, where it leaves the plate, and only there", () => {
      const shape = { width: 84, height: 90, depth: skadisDepthForPlate(4), skadisClearance: 0.2, skadisFillet: 1.5 };
      const boxes = skadisBoxes(shape);
      const fillets = skadisFillets(shape);
      const layout = skadisLayout(84, 90, 0.2);
      // Two columns, each with the top hook and two pegs below.
      expect(fillets).toHaveLength(layout.columns.length * (1 + layout.pegRows.length));
      const plate = boxes[0];
      for (const fillet of fillets) {
        expect(fillet.z).toBeCloseTo(plate.z0);
        expect(fillet.x1 - fillet.x0).toBeCloseTo(layout.tabWidth);
        expect(fillet.r).toBeCloseTo(1.5);
      }
      expect(fillets.map((fillet) => fillet.y)).toContain(layout.tabTop);
      // Nothing below the tabs, where they rest on the slot's edge.
      expect(fillets.some((fillet) => Math.abs(fillet.y - layout.tabBottom) < 1e-6)).toBe(false);
      expect(skadisFillets({ ...shape, skadisFillet: 0 })).toEqual([]);
      expect(skadisFillets({ ...shape, skadisFillet: undefined })).toEqual([]);
    });

    it("stays a closed body that fills its box, with the rounding added to its volume", () => {
      for (const [width, height, radius] of [[30, 30, 1], [84, 90, 2], [5, 13, 0.5], [124, 50, 1.2]]) {
        const shape = { width, height, depth: skadisDepthForPlate(4), skadisClearance: 0.2, skadisFillet: radius };
        const geometry = createSkadisGeometry(shape);
        expect(openEdges(geometry), `${width}x${height} r${radius}`).toBe(0);
        const fillets = skadisFillets(shape);
        expect(fillets.length).toBeGreaterThan(0);
        const volume = skadisBoxes(shape).reduce((sum, box) => sum + boxVolume(box), 0)
          + fillets.reduce((sum, fillet) => sum + (fillet.x1 - fillet.x0) * filletArea(fillet.r), 0);
        expect(signedVolume(geometry)).toBeCloseTo(volume, 1);
        const box = geometry.boundingBox!;
        expect(box.max.x - box.min.x).toBeCloseTo(width);
        expect(box.max.y).toBeCloseTo(height);
        expect(box.max.z - box.min.z).toBeCloseTo(shape.depth);
      }
    });

    it("is held to what still passes the slot with the hook and lip", () => {
      expect(skadisMaxFillet(DEFAULT_SKADIS_CLEARANCE)).toBe(MAX_SKADIS_FILLET);
      expect(skadisMaxFillet(0.1)).toBeCloseTo(1, 1);
      expect(skadisMaxFillet(0.05)).toBe(0);
      expect(skadisMaxFillet(0)).toBe(0);
      expect(normalizeSkadisFillet(5)).toBe(MAX_SKADIS_FILLET);
      expect(normalizeSkadisFillet(-1)).toBe(0);
      expect(normalizeSkadisFillet(Number.NaN)).toBe(0);
      expect(normalizeSkadisFillet(1.5, 0.05)).toBe(0);
      for (const clearance of [0.1, 0.15, 0.2, 0.5, 1]) {
        // While the hook goes in, hook, lip and the part of the rounding at the board's face pass the slot together,
        // even where its round ends narrow it at the tab's corners.
        const radius = skadisMaxFillet(clearance);
        const tabWidth = skadisLayout(30, 30, clearance).tabWidth;
        const roundEnd = SKADIS_SLOT_WIDTH / 2;
        const usable = SKADIS_SLOT_HEIGHT - 2 * (roundEnd - Math.sqrt(roundEnd ** 2 - (tabWidth / 2) ** 2));
        const [, tab, lip] = skadisBoxes({ width: 30, height: 30, depth: skadisDepthForPlate(4, clearance), skadisClearance: clearance });
        expect(lip.y1 - lip.y0 + skadisFilletRiseAtBoard(radius, clearance), `room ${clearance}`).toBeLessThanOrEqual(usable + 1e-9);
        expect(tab.y1).toBe(lip.y1);
      }
    });

    it("keeps old hooks sharp and does not change their body", () => {
      const shape = { width: 30, height: 30, depth: skadisDepthForPlate(4), skadisClearance: 0.2 };
      const before = createSkadisGeometry(shape);
      const after = createSkadisGeometry({ ...shape, skadisFillet: 0 });
      expect(Array.from(after.getAttribute("position").array)).toEqual(Array.from(before.getAttribute("position").array));
    });
  });
});

describe("Skådis bin, cup and board", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const holderShape = (part: "bin" | "cup", width: number, height: number, holder: number, extra: Partial<WorkplaneShape> = {}) => ({
    width,
    height,
    depth: skadisDepthForHolder(holder, DEFAULT_SKADIS_CLEARANCE),
    skadisClearance: DEFAULT_SKADIS_CLEARANCE,
    skadisPart: part,
    ...extra,
  });

  /** Triangles whose middle lies behind the plane z = at: the hooks behind a holder's back. */
  const trianglesBehind = (geometry: THREE.BufferGeometry, at: number) => {
    const p = geometry.getAttribute("position").array as Float32Array;
    let count = 0;
    for (let i = 0; i < p.length; i += 9) if ((p[i + 2] + p[i + 5] + p[i + 8]) / 3 < at - 0.05) count += 1;
    return count;
  };

  it("builds a bin and a cup as closed bodies that fill their box, their back flat with the hooks behind it", () => {
    for (const shape of [holderShape("bin", 80, 50, 50), holderShape("bin", 124, 100, 30, { skadisCornerRadius: 0 }), holderShape("cup", 60, 90, 60), holderShape("cup", 40, 30, 70, { skadisFloor: 0 })]) {
      const geometry = createSkadisGeometry(shape);
      const label = `${shape.skadisPart} ${shape.width}x${shape.height}`;
      expect(openEdges(geometry), label).toBe(0);
      expect(signedVolume(geometry), label).toBeGreaterThan(0);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x, label).toBeCloseTo(shape.width, 1);
      expect(box.min.y, label).toBeCloseTo(0);
      expect(box.max.y, label).toBeCloseTo(shape.height);
      expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
      expect(box.max.z + box.min.z, label).toBeCloseTo(0, 1);
    }
  });

  it("is hollow: a bin holds less than its box, a cup less than its round, an open cup less than a closed one", () => {
    const bin = holderShape("bin", 80, 50, 50);
    const binVolume = signedVolume(createSkadisGeometry(bin));
    expect(binVolume).toBeLessThan(80 * 50 * 50 * 0.4);
    expect(binVolume).toBeGreaterThan(80 * 50 * 50 - 76 * 48 * 46 - 1);
    // Its front corners are round: rounder ones take material off them.
    const square = signedVolume(createSkadisGeometry(holderShape("bin", 80, 50, 50, { skadisCornerRadius: 0 })));
    const round = signedVolume(createSkadisGeometry(holderShape("bin", 80, 50, 50, { skadisCornerRadius: 20 })));
    expect(round).toBeLessThan(square - 2 * (4 - Math.PI) * (20 * 20 - 18 * 18) / 4 * 48 * 0.5);
    const closed = signedVolume(createSkadisGeometry(holderShape("cup", 60, 90, 60)));
    const open = signedVolume(createSkadisGeometry(holderShape("cup", 60, 90, 60, { skadisFloor: 0 })));
    expect(closed).toBeLessThan(Math.PI * 30 * 30 * 90 * 0.4);
    expect(open).toBeLessThan(closed - Math.PI * 27 * 27 * 1.5);
  });

  it("grows hooks with its size instead of stretching them", () => {
    const back = (shape: ReturnType<typeof holderShape>) => shape.depth / 2 - skadisHolderDepth(shape.depth, DEFAULT_SKADIS_CLEARANCE);
    const narrow = holderShape("bin", 40, 30, 40);
    const wide = holderShape("bin", 124, 30, 40);
    const tall = holderShape("bin", 124, 110, 40);
    const hooks = (shape: ReturnType<typeof holderShape>) => trianglesBehind(createSkadisGeometry(shape), back(shape));
    expect(skadisLayout(40, 30).columns.length).toBe(1);
    expect(skadisLayout(124, 30).columns.length).toBe(3);
    expect(hooks(wide)).toBeCloseTo(3 * hooks(narrow), -1);
    expect(hooks(tall)).toBeGreaterThan(hooks(wide));
  });

  it("lays the board's slots in the Skådis pattern, with screw holes where a corner column has none", () => {
    const layout = skadisBoardLayout(200, 200, 0);
    const xs = [...new Set(layout.slots.map((slot) => slot.x))].sort((a, b) => a - b);
    expect(xs.length).toBe(10);
    expect(xs[1] - xs[0]).toBeCloseTo(20);
    expect(xs[0] + xs[xs.length - 1]).toBeCloseTo(0);
    // In each column the slots are 40 mm apart, and the column beside it is 20 mm higher or lower.
    const column = (x: number) => layout.slots.filter((slot) => slot.x === x).map((slot) => slot.y).sort((a, b) => a - b);
    expect(column(xs[0])[1] - column(xs[0])[0]).toBeCloseTo(40);
    expect(Math.abs(column(xs[1])[0] - column(xs[0])[0])).toBeCloseTo(20);
    // Every slot keeps its distance to the board's edges.
    for (const slot of layout.slots) {
      expect(Math.abs(slot.x) + SKADIS_SLOT_WIDTH / 2).toBeLessThanOrEqual(100 - 7.5 + 1e-6);
      expect(slot.y - SKADIS_SLOT_HEIGHT / 2).toBeGreaterThanOrEqual(7.5 - 1e-6);
    }
    // Four screw holes, each clear of every slot by more than its own radius.
    expect(layout.screws.length).toBe(4);
    for (const screw of layout.screws) {
      for (const slot of layout.slots) {
        const dx = Math.max(0, Math.abs(screw.x - slot.x) - SKADIS_SLOT_WIDTH / 2);
        const dy = Math.max(0, Math.abs(screw.y - slot.y) - SKADIS_SLOT_HEIGHT / 2);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2);
      }
    }
    expect(skadisBoardLayout(200, 200, 0, false).screws).toEqual([]);
  });

  it("builds the board with its slots cut through and bosses behind, as deep as board and bosses", () => {
    const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
    const shape = { width: 120, height: 100, depth, skadisPart: "board" as const, skadisClearance: 0 };
    const geometry = createSkadisGeometry(shape);
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(120, 1);
    expect(box.max.y - box.min.y).toBeCloseTo(100, 1);
    expect(box.max.z - box.min.z).toBeCloseTo(depth, 1);
    const layout = skadisBoardLayout(120, 100, 0);
    const slotArea = layout.slots.length * (SKADIS_SLOT_WIDTH * SKADIS_SLOT_HEIGHT - (4 - Math.PI) * (SKADIS_SLOT_WIDTH / 2) ** 2);
    const plate = 120 * 100 - (4 - Math.PI) * DEFAULT_SKADIS_CORNER_RADIUS ** 2;
    const bosses = layout.screws.length * Math.PI * (SKADIS_BOSS_DIAMETER / 2) ** 2 * DEFAULT_SKADIS_SPACER;
    const expected = (plate - slotArea) * DEFAULT_SKADIS_BOARD + bosses;
    // Less the screw holes and their countersinks, a little.
    expect(signedVolume(geometry)).toBeLessThan(expected);
    expect(signedVolume(geometry)).toBeGreaterThan(expected - layout.screws.length * 400);
    const flat = createSkadisGeometry({ ...shape, depth: DEFAULT_SKADIS_BOARD, skadisScrewHoles: false });
    expect(flat.boundingBox!.max.z - flat.boundingBox!.min.z).toBeCloseTo(DEFAULT_SKADIS_BOARD, 1);
  });

  it("comes from the library right after the hook, each part in its own size and with more hooks the bigger it is", () => {
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.slice(ids.indexOf("skadis"), ids.indexOf("skadis") + 14)).toEqual(["skadis", "skadisBin", "skadisCup", "skadisBoard", "skadisRail", "skadisRailPeg", "skadisOpenGrid", "skadisOpenGridSnap", "skadisOpenGridConnector", "skadisTClip", "skadisTClipSeat", "skadisJoiner", "skadisEdgeJoiner", "skadisSnapPeg"]);
    // The hook, the box, the cup, the board, the slot back and its peg, openGrid's board, snap and connector, the T-Clip with its
    // seat, and the two joiners have a section of their own, Wall-System, with the French cleat (Discussion #1625) and shelf connector (Discussion #3181) after them.
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes).toEqual(["skadis", "skadisBin", "skadisCup", "skadisBoard", "skadisRail", "skadisRailPeg", "skadisOpenGrid", "skadisOpenGridSnap", "skadisOpenGridConnector", "skadisTClip", "skadisTClipSeat", "skadisJoiner", "skadisEdgeJoiner", "skadisSnapPeg", "frenchCleat", "shelfConnector"]);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "systems")?.shapes).not.toEqual(expect.arrayContaining(["skadis"]));
    const make = (id: string) => makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 });
    const bin = make("skadisBin");
    expect(bin).toMatchObject({ kind: "skadis", skadisPart: "bin", width: 80, height: 50, skadisWall: 2, skadisFloor: 2, skadisCornerRadius: 5 });
    expect(skadisHolderDepth(bin.depth, bin.skadisClearance)).toBeCloseTo(50);
    const cup = make("skadisCup");
    expect(cup).toMatchObject({ kind: "skadis", skadisPart: "cup", width: 60, height: 90 });
    expect(skadisHolderDepth(cup.depth, cup.skadisClearance)).toBeCloseTo(60);
    const board = make("skadisBoard");
    expect(board).toMatchObject({ kind: "skadis", skadisPart: "board", width: 200, height: 200, skadisBoard: 5 });
    expect(board.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER);
    expect(skadisSpacer(board)).toBeCloseTo(DEFAULT_SKADIS_SPACER);
    for (const shape of [bin, cup, board]) {
      expect(guideSectionForShape(shape)).toBe("skadis");
      expect(displayShapeName(shape)).toBe(shapeAssetLabel(libraryShapeAssets.find((asset) => asset.name === shape.name)!));
    }
    // The hook stays what it was.
    expect(make("skadis").skadisPart).toBeUndefined();
  });

  it("keeps its fields in range", () => {
    expect(normalizeSkadisPart("shelf")).toBe("hook");
    expect(normalizeSkadisPart("cup")).toBe("cup");
    expect(normalizeSkadisWall(0)).toBe(MIN_SKADIS_WALL);
    expect(normalizeSkadisFloor(0, "cup")).toBe(0);
    expect(normalizeSkadisFloor(0, "bin")).toBe(MIN_SKADIS_WALL);
    expect(normalizeSkadisBoard(50)).toBe(10);
    expect(skadisHolderDepth(skadisDepthForHolder(42, 0.3), 0.3)).toBeCloseTo(42);
    expect(skadisSpacer({ depth: 13, skadisBoard: 5 })).toBeCloseTo(8);
    expect(skadisSpacer({ depth: 13, skadisBoard: 5, skadisScrewHoles: false })).toBe(0);
  });
});

describe("Nordic hook, box and cup with rounded hooks (Discussion #1427)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const hook = (extra: Partial<WorkplaneShape> = {}) => ({ width: 30, height: 30, depth: skadisDepthForPlate(4, 0.2), skadisClearance: 0.2, ...extra });
  const holder = (part: "bin" | "cup", extra: Partial<WorkplaneShape> = {}) => ({
    width: part === "bin" ? 80 : 60,
    height: part === "bin" ? 50 : 90,
    depth: skadisDepthForHolder(part === "bin" ? 50 : 60, 0.2),
    skadisClearance: 0.2,
    skadisPart: part,
    ...extra,
  });
  const positions = (geometry: THREE.BufferGeometry) => Array.from(geometry.getAttribute("position").array);

  it("is held to half the thinnest piece in the slot, so each keeps a flat face", () => {
    expect(MAX_SKADIS_ROUND).toBe(1.5);
    for (const clearance of [0, 0.2, 0.5, 1]) {
      const tabWidth = skadisLayout(30, 30, clearance).tabWidth;
      expect(skadisMaxRound(clearance)).toBeLessThanOrEqual(Math.min(3, 5, tabWidth) / 2);
      expect(skadisMaxRound(clearance)).toBeGreaterThan(0);
    }
    expect(normalizeSkadisRound(5)).toBe(1.5);
    expect(normalizeSkadisRound(-1)).toBe(0);
    expect(normalizeSkadisRound(Number.NaN)).toBe(0);
    expect(normalizeSkadisRound(undefined)).toBe(0);
    expect(normalizeSkadisRound(0.8, 0.2)).toBe(0.8);
    // Only a rounded hook needs the kernel; a sharp one stays the box body of before.
    expect(skadisNeedsKernel(undefined, 0)).toBe(false);
    expect(skadisNeedsKernel("hook", 1)).toBe(true);
    expect(skadisNeedsKernel("bin", 0)).toBe(true);
  });

  it("leaves a radius of 0 exactly as before, for the hook, the box and the cup", () => {
    for (const shape of [hook(), hook({ skadisFillet: 1 }), holder("bin"), holder("cup")]) {
      expect(positions(createSkadisGeometry({ ...shape, skadisRound: 0 }))).toEqual(positions(createSkadisGeometry(shape)));
    }
  });

  it("rounds the hook into a closed body that still fills its box and passes the slot", () => {
    for (const [width, height, radius, fillet] of [[30, 30, 1, 0], [84, 90, 1.5, 1], [5, 13, 1.5, 0.5], [124, 50, 0.4, 2]]) {
      const shape = hook({ width, height, skadisRound: radius, skadisFillet: fillet });
      const label = `${width}x${height} r${radius} f${fillet}`;
      const geometry = createSkadisGeometry(shape);
      expect(openEdges(geometry), label).toBe(0);
      const sharp = signedVolume(createSkadisGeometry({ ...shape, skadisRound: 0 }));
      const rounded = signedVolume(geometry);
      expect(rounded, label).toBeGreaterThan(0);
      expect(rounded, label).toBeLessThan(sharp - 0.1);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x, label).toBeCloseTo(width, 1);
      expect(box.min.y, label).toBeCloseTo(0, 1);
      expect(box.max.y, label).toBeCloseTo(height, 1);
      expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
      // Everything behind the plate stays inside the sharp tab and lip: as wide as the tab across the slot and no
      // taller than hook and lip, which pass the slot, with the inner rounding on top (held to the slot by its own).
      const layout = skadisLayout(width, height, 0.2);
      const plateBack = shape.depth / 2 - skadisPlateThickness(shape.depth, 0.2);
      const p = geometry.getAttribute("position").array as Float32Array;
      let behind = 0;
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 2] > plateBack - 0.01) continue;
        behind += 1;
        const column = layout.columns.reduce((best, x) => (Math.abs(x - p[i]) < Math.abs(best - p[i]) ? x : best));
        expect(Math.abs(p[i] - column), label).toBeLessThanOrEqual(layout.tabWidth / 2 + 1e-3);
        const inHook = p[i + 1] >= Math.max(0, layout.tabBottom - 6) - 1e-3 && p[i + 1] <= layout.tabTop + fillet + 1e-3;
        const inPeg = layout.pegRows.some((bottom) => p[i + 1] >= bottom - 1e-3 && p[i + 1] <= bottom + 5 + fillet + 1e-3);
        expect(inHook || inPeg, label).toBe(true);
      }
      expect(behind, label).toBeGreaterThan(0);
    }
  });

  it("rounds only the hooks of the box and the cup and keeps them closed, their box the same", () => {
    for (const shape of [holder("bin", { skadisRound: 1.5 }), holder("bin", { skadisRound: 1, skadisCornerRadius: 0, skadisFillet: 1 }), holder("cup", { skadisRound: 1.5 }), holder("cup", { skadisRound: 1, skadisFloor: 0 })]) {
      const label = `${shape.skadisPart} r${shape.skadisRound}`;
      const geometry = createSkadisGeometry(shape);
      expect(openEdges(geometry), label).toBe(0);
      const sharp = signedVolume(createSkadisGeometry({ ...shape, skadisRound: 0 }));
      expect(signedVolume(geometry), label).toBeGreaterThan(0);
      expect(signedVolume(geometry), label).toBeLessThan(sharp - 0.1);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x, label).toBeCloseTo(shape.width, 1);
      expect(box.min.y, label).toBeCloseTo(0, 1);
      expect(box.max.y, label).toBeCloseTo(shape.height, 1);
      expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
    }
  });

  it("keeps the plate, the box and the cup as they are; only the hooks behind them are rounded", () => {
    const front = (geometry: THREE.BufferGeometry, from: number) => {
      const p = geometry.getAttribute("position").array as Float32Array;
      const set = new Set<string>();
      for (let i = 0; i < p.length; i += 3) if (p[i + 2] > from) set.add(`${p[i].toFixed(3)},${p[i + 1].toFixed(3)},${p[i + 2].toFixed(3)}`);
      return set;
    };
    // The hook's plate is a plain box in front of its back: only its eight corners, nothing rounded off.
    for (const [width, height, radius, fillet] of [[30, 30, 1.5, 0], [84, 90, 1, 1]]) {
      const shape = hook({ width, height, skadisRound: radius, skadisFillet: fillet });
      const plateBack = shape.depth / 2 - skadisPlateThickness(shape.depth, 0.2);
      const corners = new Set<string>();
      for (const x of [-width / 2, width / 2]) for (const y of [0, height]) corners.add(`${x.toFixed(3)},${y.toFixed(3)},${(shape.depth / 2).toFixed(3)}`);
      expect([...front(createSkadisGeometry(shape), plateBack + 0.05)].sort(), `${width}x${height}`).toEqual([...corners].sort());
    }
    for (const shape of [holder("bin", { skadisRound: 1.5 }), holder("bin", { skadisRound: 1, skadisCornerRadius: 0, skadisFillet: 1 }), holder("cup", { skadisRound: 1.5 }), holder("cup", { skadisRound: 1, skadisFloor: 0 })]) {
      const plateBack = shape.depth / 2 - skadisHolderDepth(shape.depth, 0.2);
      const label = `${shape.skadisPart} r${shape.skadisRound}`;
      expect([...front(createSkadisGeometry(shape), plateBack + 0.05)].sort(), label).toEqual([...front(createSkadisGeometry({ ...shape, skadisRound: 0 }), plateBack + 0.05)].sort());
    }
  });
});

describe("Nordic Hook styles", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  type Style = (typeof SKADIS_HOOK_STYLES)[number];
  const styled = (style: Style, extra: Partial<WorkplaneShape> = {}) => {
    const arm = extra.skadisArm ?? DEFAULT_SKADIS_ARM;
    return { width: 40, height: 30, depth: skadisDepthForPlate(4, 0.2, style === "standard" ? 0 : normalizeSkadisArm(arm)), skadisClearance: 0.2, skadisHookStyle: style, ...extra };
  };
  const positions = (geometry: THREE.BufferGeometry) => Array.from(geometry.getAttribute("position").array);

  /** Closed, its box the shape's, and everything behind the plate the tabs, lips and pegs that pass the slot. */
  const expectSound = (shape: ReturnType<typeof styled>, label: string) => {
    const geometry = createSkadisGeometry(shape);
    expect(openEdges(geometry), label).toBe(0);
    expect(signedVolume(geometry), label).toBeGreaterThan(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x, label).toBeLessThanOrEqual(shape.width + 0.05);
    expect(box.max.x - box.min.x, label).toBeGreaterThan(shape.width - 0.05);
    expect(box.min.y, label).toBeCloseTo(0, 1);
    expect(box.max.y, label).toBeLessThanOrEqual(shape.height + 0.05);
    expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
    expect(box.max.z + box.min.z, label).toBeCloseTo(0, 1);
    const reach = skadisArmReach(shape);
    const plate = skadisPlateThickness(shape.depth, 0.2, reach);
    expect(plate, label).toBeCloseTo(4, 5);
    const plateBack = shape.depth / 2 - reach - plate;
    const layout = skadisLayout(shape.width, shape.height, 0.2);
    const p = geometry.getAttribute("position").array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 2] > plateBack - 0.01) continue;
      const column = layout.columns.reduce((best, x) => (Math.abs(x - p[i]) < Math.abs(best - p[i]) ? x : best));
      expect(Math.abs(p[i] - column), label).toBeLessThanOrEqual(layout.tabWidth / 2 + 1e-3);
      expect(p[i + 1], label).toBeLessThanOrEqual(layout.tabTop + (shape.skadisFillet ?? 0) + 1e-3);
    }
    return geometry;
  };

  it("keeps the standard hook, and a hook saved without a style, exactly as before", () => {
    const old = { width: 40, height: 30, depth: skadisDepthForPlate(4, 0.2), skadisClearance: 0.2, skadisFillet: 1 };
    const before = positions(createSkadisGeometry(old));
    expect(positions(createSkadisGeometry({ ...old, skadisHookStyle: "standard" }))).toEqual(before);
    // The holder's measures alone change nothing while the style is standard.
    expect(positions(createSkadisGeometry({ ...old, skadisArm: 80, skadisTip: 20, skadisForkGap: 12 }))).toEqual(before);
    expect(skadisArmReach({ skadisArm: 80 })).toBe(0);
    expect(skadisArmReach({ skadisHookStyle: "j", skadisPart: "bin", skadisArm: 80 })).toBe(0);
    expect(skadisNeedsKernel("hook", 0, 0.2, "standard")).toBe(false);
    expect(skadisNeedsKernel("hook", 0, 0.2, "fork")).toBe(true);
    expect(normalizeSkadisHookStyle("hanger")).toBe("standard");
    expect(normalizeSkadisHookStyle(undefined)).toBe("standard");
  });

  it("builds every style as a closed body in its box, the hooks behind unchanged", () => {
    for (const style of SKADIS_HOOK_STYLES) {
      const sharp = expectSound(styled(style), style);
      const rounded = expectSound(styled(style, { skadisRound: 1.5, skadisFillet: 1 }), `${style} rounded`);
      if (style === "standard") continue;
      // A holder adds material in front of the plate; rounding takes a little off again.
      const plain = signedVolume(createSkadisGeometry({ width: 40, height: 30, depth: skadisDepthForPlate(4, 0.2), skadisClearance: 0.2 }));
      expect(signedVolume(sharp), style).toBeGreaterThan(plain + 50);
      expect(signedVolume(rounded), style).not.toBeCloseTo(signedVolume(sharp), 0);
    }
  });

  it("stays sound at the ends of every range", () => {
    const extremes: Array<[Style, Partial<WorkplaneShape>]> = [
      ["j", { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: 15, skadisOpening: 150, skadisTip: 100 }],
      ["j", { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: 2, skadisOpening: 2, skadisTip: 0, height: 13, width: 5 }],
      ["j", { skadisArm: MAX_SKADIS_ARM, skadisOpening: 150, skadisTip: 100, height: 200, skadisRound: 1.5, skadisFillet: 2 }],
      ["double", { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: 15, skadisTip: 100, width: 5, height: 13 }],
      ["double", { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: 2, skadisTip: 0, width: 200 }],
      ["fork", { skadisForkGap: 80, width: 20 }],
      ["fork", { skadisForkGap: 2, skadisArm: MAX_SKADIS_ARM, width: 100, skadisRound: 1.5 }],
      ["shelf", { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: 15, skadisTip: 100, width: 120, height: 60 }],
      ["shelf", { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: 2, skadisTip: 0, width: 5, height: 13, skadisRound: 1.5 }],
      ["pins", { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: 15, width: 5, height: 13 }],
      ["pins", { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: 2, width: 200, skadisRound: 1.5 }],
    ];
    for (const [style, extra] of extremes) expectSound(styled(style, extra), `${style} ${JSON.stringify(extra)}`);
    expect(normalizeSkadisArm(1000)).toBe(MAX_SKADIS_ARM);
    expect(normalizeSkadisArm(0)).toBe(MIN_SKADIS_ARM);
    expect(normalizeSkadisArmThickness(0)).toBe(2);
    expect(normalizeSkadisTip(-3)).toBe(0);
    expect(normalizeSkadisOpening(1000)).toBe(150);
    expect(normalizeSkadisForkGap(Number.NaN)).toBe(8);
  });

  it("holds the holder to the plate: tip and curve within its height, the fork's gap within its width, more pins on a wider plate", () => {
    const j = skadisArmPlan(styled("j", { skadisOpening: 100, skadisTip: 100 }));
    expect(j.thickness + j.inner + j.tip).toBeLessThanOrEqual(30 + 1e-9);
    expect(j.inner).toBeLessThanOrEqual(j.reach - j.thickness + 1e-9);
    const fork = skadisArmPlan(styled("fork", { skadisForkGap: 80 }));
    expect(fork.gap).toBeLessThanOrEqual(40 - 4);
    expect(fork.gap + 2 * fork.prong).toBeLessThanOrEqual(40 + 1e-9);
    expect(skadisArmPlan(styled("pins", { width: 120 })).pinXs.length).toBeGreaterThan(skadisArmPlan(styled("pins", { width: 30 })).pinXs.length);
    // The fork's gap is the room between the prongs in the body.
    const geometry = createSkadisGeometry(styled("fork", { skadisForkGap: 10 }));
    const p = geometry.getAttribute("position").array as Float32Array;
    const front = styled("fork").depth / 2 - DEFAULT_SKADIS_ARM;
    let inGap = 0;
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] > front + 1 && Math.abs(p[i]) < 5 - 1e-3) inGap += 1;
    expect(inGap).toBe(0);
  });
});

describe("Nordic Cup back as wide as its hooks", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("ends 2.5 mm beside the outermost hook, at least 16 mm wide and never wider than the cup", () => {
    for (const [width, clearance] of [[74, 0.2], [60, 0.2], [130, 0.5], [200, 0]]) {
      const layout = skadisLayout(width, 90, clearance);
      const outer = Math.max(...layout.columns.map(Math.abs)) + layout.tabWidth / 2;
      expect(skadisCupPlateWidth(width, clearance), `${width}`).toBeCloseTo(Math.max(2 * (outer + SKADIS_CUP_PLATE_MARGIN), MIN_SKADIS_CUP_PLATE), 6);
    }
    expect(skadisCupPlateWidth(74, 0.2)).toBeCloseTo(2 * (20 + 2.3 + 2.5), 6);
    expect(skadisCupPlateWidth(12, 0.2)).toBe(12);
  });

  it("builds a closed cup whose back stops beside the hooks, its box the same", () => {
    for (const [width, holder, floor] of [[74, 74, 2], [60, 60, 2], [130, 70, 0], [20, 30, 2]]) {
      const shape = { width, height: 90, depth: skadisDepthForHolder(holder, 0.2), skadisClearance: 0.2, skadisPart: "cup" as const, skadisFloor: floor };
      const label = `${width}x${holder} f${floor}`;
      const geometry = createSkadisGeometry(shape);
      expect(openEdges(geometry), label).toBe(0);
      expect(signedVolume(geometry), label).toBeGreaterThan(0);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x, label).toBeCloseTo(width, 1);
      expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
      // Just in front of the back face only the back and the hooks' joint are there, no wider than the back.
      const plateBack = shape.depth / 2 - skadisHolderDepth(shape.depth, 0.2);
      const half = skadisCupPlateWidth(width, 0.2) / 2;
      const p = geometry.getAttribute("position").array as Float32Array;
      let widest = 0;
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] - plateBack) < 1e-3) widest = Math.max(widest, Math.abs(p[i]));
      expect(widest, label).toBeLessThanOrEqual(half + 1e-3);
      expect(widest, label).toBeGreaterThan(half - 1e-3);
    }
  });
});

describe("Nordic Box label holder, label and grip notches", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const bin = (extra: Partial<WorkplaneShape> = {}) => ({ width: 80, height: 50, depth: skadisDepthForHolder(50, 0.2), skadisClearance: 0.2, skadisPart: "bin" as const, ...extra });
  const cup = (extra: Partial<WorkplaneShape> = {}) => ({ width: 60, height: 90, depth: skadisDepthForHolder(60, 0.2), skadisClearance: 0.2, skadisPart: "cup" as const, ...extra });
  const positions = (geometry: THREE.BufferGeometry) => Array.from(geometry.getAttribute("position").array);
  const expectClosed = (geometry: THREE.BufferGeometry, shape: { width: number; height: number; depth: number }, label: string) => {
    expect(openEdges(geometry), label).toBe(0);
    expect(signedVolume(geometry), label).toBeGreaterThan(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x, label).toBeCloseTo(shape.width, 1);
    expect(box.min.y, label).toBeCloseTo(0, 1);
    expect(box.max.y, label).toBeCloseTo(shape.height, 1);
    expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
  };

  it("leaves a bin and a cup without them exactly as before", () => {
    for (const shape of [bin(), cup()]) {
      const before = positions(createSkadisGeometry(shape));
      expect(positions(createSkadisGeometry({ ...shape, skadisLabel: false, skadisNotchLeft: false, skadisNotchFront: false, skadisNotchRight: false, skadisNotchWidth: 30, skadisLabelHeight: 20 }))).toEqual(before);
    }
    // The cup has no label holder.
    expect(positions(createSkadisGeometry(cup({ skadisLabel: true })))).toEqual(positions(createSkadisGeometry(cup())));
  });

  it("sizes the label to the flat front and the bin's height, and a new label part to a new bin's pocket", () => {
    const plan = skadisLabelPlan(bin());
    expect(plan.possible).toBe(true);
    expect(plan.width).toBeCloseTo(SKADIS_PART_START.label.width, 6);
    expect(plan.height).toBe(SKADIS_PART_START.label.holder);
    expect(plan.thickness).toBe(SKADIS_PART_START.label.height);
    expect(skadisLabelPlan(bin({ skadisLabelWidth: 500, skadisLabelHeight: 500 })).width).toBeCloseTo(plan.maxWidth, 6);
    expect(skadisLabelPlan(bin({ skadisLabelHeight: 500 })).height).toBeLessThan(50);
    expect(skadisLabelPlan(bin({ skadisLabelWidth: 1 })).width).toBe(5);
    expect(skadisLabelPlan({ width: 12, height: 50 }).possible).toBe(false);
  });

  it("puts a closed pocket on the front that the label slides into, within the bin's box and printable standing", () => {
    for (const extra of [{}, { skadisLabelWidth: 40, skadisLabelHeight: 25, skadisLabelThickness: 2 }, { skadisCornerRadius: 0, skadisWall: 3, skadisRound: 1, skadisFillet: 1 }] as Array<Partial<WorkplaneShape>>) {
      const shape = bin({ skadisLabel: true, ...extra });
      const label = JSON.stringify(extra);
      const geometry = createSkadisGeometry(shape);
      expectClosed(geometry, shape, label);
      const plan = skadisLabelPlan(shape);
      const front = shape.depth / 2;
      const face = front - plan.reach;
      const rest = shape.height - plan.height - SKADIS_LABEL_PLAY;
      const p = geometry.getAttribute("position").array as Float32Array;
      let inLabel = 0;
      let onLip = 0;
      for (let i = 0; i < p.length; i += 3) {
        const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
        // Nothing of the bin where the label goes, with its play round it.
        if (Math.abs(x) < plan.width / 2 - 1e-3 && y > rest + 1e-3 && y < rest + plan.height - 1e-3 && z > face + 1e-3 && z < face + plan.thickness - 1e-3) inLabel += 1;
        // The lips reach over the label's edges, in front of it.
        if (Math.abs(Math.abs(x) - (plan.width / 2 + SKADIS_LABEL_PLAY - SKADIS_LABEL_LIP)) < 1e-3 && z > face + plan.thickness) onLip += 1;
      }
      expect(inLabel, label).toBe(0);
      expect(onLip, label).toBeGreaterThan(0);
      // Standing as printed (y up), nothing in front of the wall faces down more steeply than 45°.
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const c = new THREE.Vector3();
      const n = new THREE.Vector3();
      for (let i = 0; i < p.length; i += 9) {
        a.set(p[i], p[i + 1], p[i + 2]);
        b.set(p[i + 3], p[i + 4], p[i + 5]);
        c.set(p[i + 6], p[i + 7], p[i + 8]);
        if ((a.z + b.z + c.z) / 3 < face + 0.05 || (a.y + b.y + c.y) / 3 < 0.05) continue;
        n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
        expect(n.y, label).toBeGreaterThan(-Math.SQRT1_2 - 1e-3);
      }
    }
  });

  it("makes a label part as a flat plate of its width, height and thickness that fits the pocket with play", () => {
    const start = SKADIS_PART_START.label;
    const shape = { width: start.width, height: start.height, depth: start.holder, skadisPart: "label" as const };
    const geometry = createSkadisGeometry(shape);
    expectClosed(geometry, shape, "label");
    expect(signedVolume(geometry)).toBeCloseTo(start.width * start.height * start.holder, 1);
    const plan = skadisLabelPlan(bin());
    expect(plan.width + 2 * SKADIS_LABEL_PLAY).toBeGreaterThan(start.width);
    expect(plan.slot).toBeGreaterThan(start.height);
  });

  it("cuts grip notches with a round bottom into the bin's and the cup's walls, and none in front of a label", () => {
    for (const shape of [
      bin({ skadisNotchLeft: true, skadisNotchFront: true, skadisNotchRight: true }),
      bin({ skadisNotchFront: true, skadisNotchWidth: 500, skadisNotchDepth: 500, skadisFloor: 4 }),
      bin({ skadisNotchLeft: true, skadisNotchRight: true, skadisLabel: true, skadisRound: 1.5 }),
      cup({ skadisNotchLeft: true, skadisNotchFront: true, skadisNotchRight: true }),
      cup({ skadisNotchFront: true, skadisFloor: 0, skadisNotchWidth: 40, skadisNotchDepth: 80 }),
    ]) {
      const label = JSON.stringify(shape);
      const geometry = createSkadisGeometry(shape);
      expectClosed(geometry, shape, label);
      const notches = skadisNotches(shape);
      expect(notches.length, label).toBeGreaterThan(0);
      const plain = { ...shape, skadisNotchLeft: false, skadisNotchFront: false, skadisNotchRight: false };
      expect(signedVolume(geometry), label).toBeLessThan(signedVolume(createSkadisGeometry(plain)) - 1);
      const p = geometry.getAttribute("position").array as Float32Array;
      for (const notch of notches) {
        expect(notch.depth, label).toBeLessThanOrEqual(shape.height - (shape.skadisFloor ?? 2) - 1 + 1e-6);
        // The bottom of the U at its middle.
        let found = false;
        for (let i = 0; i < p.length; i += 3) {
          const along = notch.side === "front" ? p[i] : p[i + 2];
          const across = notch.side === "front" ? p[i + 2] > 0 : notch.side === "right" ? p[i] > 0 : p[i] < 0;
          if (across && Math.abs(along - notch.centre) < 0.5 && Math.abs(p[i + 1] - (shape.height - notch.depth)) < 0.05) found = true;
        }
        expect(found, `${label} ${notch.side}`).toBe(true);
      }
    }
    expect(skadisNotches(bin({ skadisNotchFront: true, skadisLabel: true }))).toEqual([]);
    expect(positions(createSkadisGeometry(bin({ skadisNotchFront: true, skadisLabel: true })))).toEqual(positions(createSkadisGeometry(bin({ skadisLabel: true }))));
    expect(skadisNotches(bin({ skadisNotchFront: true, skadisNotchWidth: 500 }))[0].width).toBeCloseTo(80 - 10 - 2, 6);
  });
});

describe("Nordic Board split for a print bed and chamfered slots (Discussion #2478)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
  const board = (extra: Partial<WorkplaneShape> = {}) => ({ width: 600, height: 400, depth, skadisPart: "board" as const, skadisClearance: DEFAULT_SKADIS_CLEARANCE, ...extra });

  /** How many separate bodies the geometry holds: triangles joined by shared corners. */
  const bodies = (geometry: THREE.BufferGeometry) => {
    const p = geometry.getAttribute("position").array as Float32Array;
    const parent = new Map<string, string>();
    const find = (key: string): string => {
      let root = key;
      while (parent.get(root) !== root) root = parent.get(root)!;
      parent.set(key, root);
      return root;
    };
    const key = (at: number) => `${Math.round(p[at] * 1e3)},${Math.round(p[at + 1] * 1e3)},${Math.round(p[at + 2] * 1e3)}`;
    for (let at = 0; at < p.length; at += 9) {
      const corners = [key(at), key(at + 3), key(at + 6)];
      corners.forEach((corner) => { if (!parent.has(corner)) parent.set(corner, corner); });
      parent.set(find(corners[1]), find(corners[0]));
      parent.set(find(corners[2]), find(corners[0]));
    }
    return new Set([...parent.keys()].map(find)).size;
  };

  it("keeps the board whole without a bed, or when it fits the bed", () => {
    expect(normalizeSkadisSplitBed(undefined)).toBe(0);
    expect(normalizeSkadisSplitBed(0)).toBe(0);
    expect(normalizeSkadisSplitBed(20)).toBe(MIN_SKADIS_SPLIT_BED);
    expect(normalizeSkadisSplitBed(5000)).toBe(MAX_SKADIS_SPLIT_BED);
    expect(skadisBoardPieces(600, 400, 0).pieces).toHaveLength(1);
    expect(skadisBoardPieces(250, 250, 256).pieces).toHaveLength(1);
  });

  it("cuts between the slots into pieces that fit the bed with their tongues, every neighbour joined", () => {
    const split = skadisBoardPieces(600, 400, DEFAULT_SKADIS_SPLIT_BED, DEFAULT_SKADIS_CLEARANCE);
    expect(split.cutsX).toHaveLength(2);
    expect(split.cutsY).toHaveLength(1);
    expect(split.pieces).toHaveLength(6);
    expect(split.largest.width).toBeLessThanOrEqual(DEFAULT_SKADIS_SPLIT_BED);
    expect(split.largest.height).toBeLessThanOrEqual(DEFAULT_SKADIS_SPLIT_BED);
    const layout = skadisBoardLayout(600, 400, DEFAULT_SKADIS_CLEARANCE);
    const slotWidth = SKADIS_SLOT_WIDTH + 2 * DEFAULT_SKADIS_CLEARANCE;
    const slotHeight = 15 + 2 * DEFAULT_SKADIS_CLEARANCE;
    // No cut runs through a slot.
    for (const slot of layout.slots) {
      for (const cut of split.cutsX) expect(Math.abs(slot.x - cut)).toBeGreaterThan(slotWidth / 2 + 1);
      for (const cut of split.cutsY) expect(Math.abs(slot.y - cut)).toBeGreaterThan(slotHeight / 2 + 1);
    }
    // No tongue, with its play, comes near a slot or a screw boss.
    for (const joint of split.joints) {
      const ring = skadisJointRing(joint, SKADIS_JOINT_PLAY);
      const xs = ring.map(([x]) => x);
      const ys = ring.map(([, y]) => y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      for (const slot of layout.slots) {
        const apart = slot.x + slotWidth / 2 < x0 || slot.x - slotWidth / 2 > x1 || slot.y + slotHeight / 2 < y0 || slot.y - slotHeight / 2 > y1;
        expect(apart).toBe(true);
      }
      for (const screw of layout.screws) expect(Math.hypot(Math.max(x0 - screw.x, 0, screw.x - x1), Math.max(y0 - screw.y, 0, screw.y - y1))).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2);
    }
    // Every two pieces side by side share at least one joint.
    for (const a of split.pieces) {
      for (const b of split.pieces) {
        const right = Math.abs(a.x1 - b.x0) < 1e-6 && a.y0 === b.y0;
        const above = Math.abs(a.y1 - b.y0) < 1e-6 && a.x0 === b.x0;
        if (right) expect(split.joints.some((joint) => joint.axis === "x" && Math.abs(joint.at - a.x1) < 1e-6 && joint.along > a.y0 && joint.along < a.y1)).toBe(true);
        if (above) expect(split.joints.some((joint) => joint.axis === "y" && Math.abs(joint.at - a.y1) < 1e-6 && joint.along > a.x0 && joint.along < a.x1)).toBe(true);
      }
    }
  });

  it("builds the pieces as closed bodies in place, with play between them, as big as the whole board", () => {
    const whole = createSkadisGeometry(board());
    const geometry = createSkadisGeometry(board({ skadisSplitBed: DEFAULT_SKADIS_SPLIT_BED }));
    expect(openEdges(geometry)).toBe(0);
    expect(bodies(geometry)).toBe(6);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(600, 1);
    expect(box.max.y - box.min.y).toBeCloseTo(400, 1);
    // The play takes a little: 0.2 mm along every cut and round every tongue, through the board.
    const lost = signedVolume(whole) - signedVolume(geometry);
    expect(lost).toBeGreaterThan(0);
    expect(lost).toBeLessThan((2 * 400 + 600 + 6 * 40) * 2 * SKADIS_JOINT_PLAY * DEFAULT_SKADIS_BOARD * 1.2);
  });

  it("chamfers the slots' front edges by the given size, held to half the board", () => {
    expect(normalizeSkadisSlotChamfer(undefined)).toBe(0);
    expect(normalizeSkadisSlotChamfer(9)).toBe(MAX_SKADIS_SLOT_CHAMFER);
    expect(normalizeSkadisSlotChamfer(2, 3)).toBe(1.5);
    const shape = { width: 120, height: 100, depth, skadisPart: "board" as const, skadisClearance: 0 };
    const plain = createSkadisGeometry(shape);
    const chamfered = createSkadisGeometry({ ...shape, skadisSlotChamfer: 1 });
    expect(openEdges(chamfered)).toBe(0);
    const layout = skadisBoardLayout(120, 100, 0);
    // Each slot loses a ring of a right triangle, 1 mm a side, along its edge (the round ends a little more inside).
    const perimeter = 2 * (SKADIS_SLOT_HEIGHT - SKADIS_SLOT_WIDTH) + Math.PI * SKADIS_SLOT_WIDTH;
    const expected = layout.slots.length * perimeter * 0.5;
    const lost = signedVolume(plain) - signedVolume(chamfered);
    expect(lost).toBeGreaterThan(expected * 0.9);
    expect(lost).toBeLessThan(expected * 1.3);
    // The back face keeps its slots as they were: nothing is wider there.
    expect(chamfered.boundingBox!.max.z).toBeCloseTo(plain.boundingBox!.max.z, 3);
  });

  it("splits and chamfers together", () => {
    const geometry = createSkadisGeometry(board({ width: 300, height: 300, skadisSplitBed: 200, skadisSlotChamfer: 0.8 }));
    expect(openEdges(geometry)).toBe(0);
    expect(bodies(geometry)).toBe(4);
  });

  it("comes from the library with the split and chamfer only for the board", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSplitBed: 256, skadisSlotChamfer: 0.6 });
    expect(shape).toMatchObject({ skadisSplitBed: 256, skadisSlotChamfer: 0.6 });
    const plain = makeShapeFromAsset(asset, { x: 0, z: 0 });
    expect(plain.skadisSplitBed).toBeUndefined();
    expect(plain.skadisSlotChamfer).toBeUndefined();
  });
});

describe("a split Nordic Board holds together everywhere (Antigravity, review of #2514)", () => {
  it("leaves no two pieces side by side without a joint, on short stretches and with round corners too", () => {
    for (const [width, height, bed, corner] of [[1000, 1000, 100, 5], [600, 400, 100, 20], [600, 400, 100, 40], [120, 120, 100, 0], [120, 200, 100, 5], [110, 110, 100, 50], [105, 190, 100, 45]]) {
      const split = skadisBoardPieces(width, height, bed, 0.2, true, corner);
      const joined = (axis: "x" | "y", at: number, from: number, to: number) => split.joints.some((joint) => joint.axis === axis && Math.abs(joint.at - at) < 1e-6 && joint.along > from && joint.along < to);
      for (const piece of split.pieces) {
        if (piece.x1 < width / 2 - 1e-6) expect(joined("x", piece.x1, piece.y0, piece.y1), `${width} x ${height}, bed ${bed}`).toBe(true);
        if (piece.y1 < height - 1e-6) expect(joined("y", piece.y1, piece.x0, piece.x1), `${width} x ${height}, bed ${bed}`).toBe(true);
      }
    }
  });
});
