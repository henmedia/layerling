import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_JOINER_PLATE,
  MIN_SKADIS_JOINER,
  MIN_SKADIS_JOINER_ACROSS,
  MIN_SKADIS_JOINER_PLATE,
  normalizeSkadisPart,
  SKADIS_BOSS_DIAMETER,
  SKADIS_PART_START,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  skadisBoardLayout,
  skadisFixedSize,
  skadisJoinerLayout,
  skadisJoinerPlate,
  skadisMinimumSize,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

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

/** Whether a peg of this size at (x, y) lies inside one of the slots, all its sides within the slot. */
function inSlot(peg: { x: number; y: number }, slots: Array<{ x: number; y: number }>, pegWidth: number, pegHeight: number) {
  return slots.some((slot) => Math.abs(slot.x - peg.x) + pegWidth / 2 <= SKADIS_SLOT_WIDTH / 2 + 1e-6 && Math.abs(slot.y - peg.y) + pegHeight / 2 <= SKADIS_SLOT_HEIGHT / 2 + 1e-6);
}

describe("Nordic Joiner (Discussion #2533)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("puts its pegs on the 20 mm grid either side of a seam up the middle of a tall plate", () => {
    const layout = skadisJoinerLayout(60, 120, 0.2);
    expect(layout.seam).toBe("vertical");
    // Two columns 40 mm apart, three pegs each, 40 mm apart in a column.
    expect(layout.first).toBe(3);
    expect(layout.second).toBe(3);
    expect([...new Set(layout.pegs.map((peg) => peg.x))].sort((a, b) => a - b)).toEqual([-20, 20]);
    expect(layout.pegs.filter((peg) => peg.x < 0).map((peg) => peg.y)).toEqual([20, 60, 100]);
    expect(layout.pegWidth).toBeCloseTo(SKADIS_SLOT_WIDTH - 0.4, 6);
    expect(layout.pegHeight).toBeCloseTo(SKADIS_SLOT_HEIGHT - 0.4, 6);
    // No peg crosses the seam.
    for (const peg of layout.pegs) expect(Math.abs(peg.x)).toBeGreaterThan(layout.pegWidth / 2);
  });

  it("staggers the two sides by 20 mm when the slots either side are only 20 mm apart", () => {
    const layout = skadisJoinerLayout(40, 120, 0.2);
    const left = layout.pegs.filter((peg) => peg.x < 0).map((peg) => peg.y);
    const right = layout.pegs.filter((peg) => peg.x > 0).map((peg) => peg.y);
    expect(layout.pegs.map((peg) => Math.abs(peg.x))).toEqual(layout.pegs.map(() => 10));
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    for (const y of left) expect(right.every((other) => Math.abs(Math.abs(other - y) % 40 - 20) < 1e-6)).toBe(true);
  });

  it("runs the seam across a wide plate, for boards one above the other", () => {
    const layout = skadisJoinerLayout(120, 70, 0.2);
    expect(layout.seam).toBe("horizontal");
    expect(layout.first).toBeGreaterThan(0);
    expect(layout.second).toBeGreaterThan(0);
    // The rows 10 mm from the seam are too close for a board's slots; the joiner uses the ones 20 mm away.
    for (const peg of layout.pegs) expect(Math.abs(peg.y - 35)).toBe(20);
  });

  it("has a peg on both sides of the seam at every size from its smallest, whatever the room in the slot", () => {
    expect(MIN_SKADIS_JOINER).toBe(43);
    expect(MIN_SKADIS_JOINER_ACROSS).toBe(63);
    for (const clearance of [0, 0.2, 1]) {
      for (let width = MIN_SKADIS_JOINER; width <= 200; width += 3) {
        for (let height = MIN_SKADIS_JOINER; height <= 200; height += 3) {
          const layout = skadisJoinerLayout(width, height, clearance);
          expect(Math.min(layout.first, layout.second), `${width} x ${height}, ${clearance}`).toBeGreaterThan(0);
          expect(layout.first + layout.second).toBe(layout.pegs.length);
        }
      }
    }
    // A wide joiner too low for three places takes the seam up its middle instead of having no pegs.
    expect(skadisJoinerLayout(120, 60, 0.2).seam).toBe("vertical");
    expect(skadisJoinerLayout(120, MIN_SKADIS_JOINER_ACROSS, 0.2).seam).toBe("horizontal");
  });

  it("fits the slots of two Nordic Boards side by side, and of two one above the other, wherever along the seam it sits", () => {
    // Two boards 200 x 200 mm next to each other, the seam at x = 0: their slots in one list.
    const board = skadisBoardLayout(200, 200, 0.2, false);
    const sideBySide = [...board.slots.map((slot) => ({ x: slot.x - 100, y: slot.y })), ...board.slots.map((slot) => ({ x: slot.x + 100, y: slot.y }))];
    const tall = skadisJoinerLayout(60, 120, 0.2);
    // Moved along the seam in steps of 10 mm, it finds a place where every peg is in a slot.
    const fits = (shiftY: number) => tall.pegs.every((peg) => inSlot({ x: peg.x, y: peg.y + shiftY }, sideBySide, tall.pegWidth, tall.pegHeight));
    const placed = [0, 10, 20, 30, 40, 50, 60, 70].filter(fits);
    expect(placed.length).toBeGreaterThan(0);
    // One above the other, the seam at y = 200.
    const stacked = [...board.slots, ...board.slots.map((slot) => ({ x: slot.x, y: slot.y + 200 }))];
    const wide = skadisJoinerLayout(120, 70, 0.2);
    const fitsAcross = (shiftX: number) => wide.pegs.every((peg) => inSlot({ x: peg.x + shiftX, y: peg.y + 165 }, stacked, wide.pegWidth, wide.pegHeight));
    expect([0, 10, 20, 30, 40, 50, 60, 70].filter(fitsAcross).length).toBeGreaterThan(0);
  });

  it("starts short enough to fit between the screw bosses of two Nordic Boards side by side (Discussion #2749)", () => {
    // Two new boards next to each other, the seam at x = 0, with their screw holes: the bosses near the seam lie
    // 120 mm apart up the side and leave 108 mm between them.
    const start = SKADIS_PART_START.joiner;
    const size = SKADIS_PART_START.board;
    const board = skadisBoardLayout(size.width, size.height, 0.2);
    const shift = (x: number) => (point: { x: number; y: number }) => ({ x: point.x + x, y: point.y });
    const slots = [...board.slots.map(shift(-size.width / 2)), ...board.slots.map(shift(size.width / 2))];
    const bosses = [...board.screws.map(shift(-size.width / 2)), ...board.screws.map(shift(size.width / 2))];
    const near = bosses.filter((boss) => Math.abs(boss.x) - SKADIS_BOSS_DIAMETER / 2 < start.width / 2);
    expect(near.length).toBeGreaterThan(0);
    const layout = skadisJoinerLayout(start.width, start.height, 0.2);
    // It keeps every peg it had at 120 mm.
    expect(layout.pegs.length).toBe(skadisJoinerLayout(start.width, 120, 0.2).pegs.length);
    // Somewhere along the seam, in steps of 1 mm, every peg is in a slot and the plate clears every boss.
    const clear = (bottom: number) => near.every((boss) => boss.y + SKADIS_BOSS_DIAMETER / 2 <= bottom + 1e-6 || boss.y - SKADIS_BOSS_DIAMETER / 2 >= bottom + start.height - 1e-6);
    const fits = (bottom: number) => clear(bottom) && layout.pegs.every((peg) => inSlot({ x: peg.x, y: peg.y + bottom }, slots, layout.pegWidth, layout.pegHeight));
    const places = Array.from({ length: size.height - start.height + 1 }, (_, at) => at).filter(fits);
    expect(places.length).toBeGreaterThan(0);
    // The old 120 mm joiner found no such place.
    const old = skadisJoinerLayout(start.width, 120, 0.2);
    const oldClear = (bottom: number) => near.every((boss) => boss.y + SKADIS_BOSS_DIAMETER / 2 <= bottom + 1e-6 || boss.y - SKADIS_BOSS_DIAMETER / 2 >= bottom + 120 - 1e-6);
    const oldFits = (bottom: number) => oldClear(bottom) && old.pegs.every((peg) => inSlot({ x: peg.x, y: peg.y + bottom }, slots, old.pegWidth, old.pegHeight));
    expect(Array.from({ length: size.height - 120 + 1 }, (_, at) => at).filter(oldFits)).toEqual([]);
    // The MCP tool tells an AI the size a new joiner starts with.
    const described = String((lookupSettingSchema as Record<string, { description?: string }>).skadisPart.description);
    expect(described).toContain(`Default ${start.width} x ${start.height} (Discussion #2749)`);
    expect(described).not.toContain("60 x 120");
  });

  it("builds a closed plate with its pegs, the pegs as long as the board is thick", () => {
    const depth = DEFAULT_SKADIS_JOINER_PLATE + 5;
    const geometry = createSkadisGeometry({ width: 60, height: 120, depth, skadisBoard: 5, skadisPart: "joiner" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(-30, 3);
    expect(box.max.x).toBeCloseTo(30, 3);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(120, 3);
    expect(box.min.z).toBeCloseTo(-depth / 2, 4);
    expect(box.max.z).toBeCloseTo(depth / 2, 4);
    // The plate with its rounded corners and six pegs, round at their ends and chamfered at the tip: a little less than
    // the plate and six full pegs.
    const layout = skadisJoinerLayout(60, 120, 0.2);
    const pegArea = layout.pegWidth * (layout.pegHeight - layout.pegWidth) + Math.PI * (layout.pegWidth / 2) ** 2;
    const full = 60 * 120 * DEFAULT_SKADIS_JOINER_PLATE + 6 * pegArea * 5;
    const volume = signedVolume(geometry);
    expect(volume).toBeLessThan(full);
    expect(volume).toBeGreaterThan(full * 0.98);
  });

  it("keeps its plate at least 1.5 mm thick and its pegs at the board's thickness", () => {
    expect(skadisJoinerPlate(8, 5)).toBe(3);
    expect(skadisJoinerPlate(5, 5)).toBe(MIN_SKADIS_JOINER_PLATE);
    const geometry = createSkadisGeometry({ width: 60, height: 120, depth: 4, skadisBoard: 5, skadisPart: "joiner" });
    const box = geometry.boundingBox!;
    expect(box.max.z - box.min.z).toBeCloseTo(5 + MIN_SKADIS_JOINER_PLATE, 3);
  });

  it("is a part without hooks, of free size, built by Manifold, and comes from the library after the T-Clip Seat", () => {
    expect(normalizeSkadisPart("joiner")).toBe("joiner");
    expect(skadisPartWithoutHooks("joiner")).toBe(true);
    expect(skadisNeedsKernel("joiner")).toBe(true);
    expect(skadisFixedSize({ skadisPart: "joiner", width: 60, height: 120, depth: 8 })).toBeNull();
    expect(skadisMinimumSize("joiner")).toEqual({ width: MIN_SKADIS_JOINER, height: MIN_SKADIS_JOINER });
    expect(SKADIS_PART_START.joiner).toEqual({ width: 60, height: 106, holder: 8 });
    const made = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "skadisJoiner")!, { x: 0, z: 0 });
    expect(made).toMatchObject({ kind: "skadis", skadisPart: "joiner", width: 60, height: 106, depth: 8, skadisBoard: 5 });
    expect(made.skadisFillet).toBeUndefined();
    const thick = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "skadisJoiner")!, { x: 0, z: 0 }, { skadisBoard: 6 });
    expect(thick.depth).toBe(DEFAULT_SKADIS_JOINER_PLATE + 6);
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf("skadisJoiner")).toBe(ids.indexOf("skadisTClipSeat") + 1);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes.at(-2)).toBe("skadisJoiner");
    expect(guideSectionForShape(made)).toBe("skadis");
    expect(displayShapeName(made)).toBe(shapeAssetLabel(libraryShapeAssets.find((asset) => asset.id === "skadisJoiner")!));
  });
});
