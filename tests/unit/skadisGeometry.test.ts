import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_FILLET,
  DEFAULT_SKADIS_PLATE,
  MAX_SKADIS_FILLET,
  normalizeSkadisClearance,
  normalizeSkadisFillet,
  skadisBoxes,
  skadisFilletRiseAtBoard,
  skadisFillets,
  skadisMaxFillet,
  skadisDepthForPlate,
  skadisHookDepth,
  skadisLayout,
  skadisPlateThickness,
  SKADIS_BOARD_THICKNESS,
  SKADIS_PITCH,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
} from "@/lib/skadisGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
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

  it("comes from the library under systems, with its own guide section", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "skadis");
    expect(asset?.kind).toBe("skadis");
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "systems")?.shapes).toContain("skadis");
    const shape = makeShapeFromAsset(asset!, { x: 0, z: 0 });
    expect(shape.width).toBe(30);
    expect(shape.height).toBe(30);
    expect(shape.depth).toBeCloseTo(skadisDepthForPlate(DEFAULT_SKADIS_PLATE));
    expect(shape.skadisClearance).toBe(DEFAULT_SKADIS_CLEARANCE);
    expect(shape.skadisFillet).toBe(DEFAULT_SKADIS_FILLET);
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
