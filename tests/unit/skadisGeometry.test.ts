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
  skadisHolderDepth,
  skadisSpacer,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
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
    expect(ids.slice(ids.indexOf("skadis"), ids.indexOf("skadis") + 4)).toEqual(["skadis", "skadisBin", "skadisCup", "skadisBoard"]);
    // The hook, the box, the cup and the board have a section of their own, Wall-System, and nothing else is in it.
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes).toEqual(["skadis", "skadisBin", "skadisCup", "skadisBoard"]);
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

describe("Nordic hook, box and cup with rounded outer edges (Discussion #1427)", () => {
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

  it("rounds the box and the cup and keeps them closed, their box the same", () => {
    for (const shape of [holder("bin", { skadisRound: 1.5 }), holder("bin", { skadisRound: 1, skadisCornerRadius: 0, skadisFillet: 1 }), holder("cup", { skadisRound: 1.5 }), holder("cup", { skadisRound: 1, skadisFloor: 0 })]) {
      const label = `${shape.skadisPart} r${shape.skadisRound}`;
      const geometry = createSkadisGeometry(shape);
      expect(openEdges(geometry), label).toBe(0);
      const sharp = signedVolume(createSkadisGeometry({ ...shape, skadisRound: 0 }));
      expect(signedVolume(geometry), label).toBeGreaterThan(0);
      expect(signedVolume(geometry), label).toBeLessThan(sharp - 1);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x, label).toBeCloseTo(shape.width, 1);
      expect(box.min.y, label).toBeCloseTo(0, 1);
      expect(box.max.y, label).toBeCloseTo(shape.height, 1);
      expect(box.max.z - box.min.z, label).toBeCloseTo(shape.depth, 1);
    }
  });
});
