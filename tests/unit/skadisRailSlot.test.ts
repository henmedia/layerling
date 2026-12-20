import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import {
  createSkadisGeometry,
  normalizeSkadisRailSlot,
  railPegHalfProfile,
  railSlotHalfProfile,
  SKADIS_RAIL_OCTAGON_DEPTH,
  SKADIS_RAIL_OCTAGON_HEAD,
  SKADIS_RAIL_OCTAGON_NECK,
  SKADIS_RAIL_PEG_DIAMETER,
  SKADIS_RAIL_SLOT_DEPTH,
  SKADIS_RAIL_SLOT_HEAD,
  SKADIS_RAIL_SLOT_NECK,
  SKADIS_RAIL_STOP,
  skadisRailSlotSetting,
} from "@/lib/skadisGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const WIDTH = 75;
const HEIGHT = 75;
const DEPTH = 6.5;
const BACK = -DEPTH / 2;

function corners(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const found: Array<[number, number, number]> = [];
  for (let at = 0; at < p.length; at += 3) found.push([p[at], p[at + 1], p[at + 2]]);
  return found;
}

/** The area of the triangles lying in the plane y = at: the bottom edge's face (0) or the top edge's (the height). */
function edgeFaceArea(geometry: THREE.BufferGeometry, at: number) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let area = 0;
  for (let i = 0; i < p.length; i += 9) {
    if (![p[i + 1], p[i + 4], p[i + 7]].every((y) => Math.abs(y - at) < 1e-4)) continue;
    const a = new THREE.Vector3(p[i], 0, p[i + 2]);
    const b = new THREE.Vector3(p[i + 3], 0, p[i + 5]);
    const c = new THREE.Vector3(p[i + 6], 0, p[i + 8]);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return area;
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

/** The area of a slot's whole cross-section, from its half profile's part inside the back (depth 0 and deeper). */
function sectionArea(slot: "round" | "octagon") {
  const neck = (slot === "octagon" ? SKADIS_RAIL_OCTAGON_NECK : SKADIS_RAIL_SLOT_NECK) / 2;
  const head = (slot === "octagon" ? SKADIS_RAIL_OCTAGON_HEAD : SKADIS_RAIL_SLOT_HEAD) / 2;
  const [, , [, narrow], [, wideFrom], [, deep]] = railSlotHalfProfile(slot);
  return 2 * (neck * narrow + ((neck + head) / 2) * (wideFrom - narrow) + head * (deep - wideFrom));
}

const rail = (slot?: "round" | "octagon") => createSkadisGeometry({ width: WIDTH, height: HEIGHT, depth: DEPTH, skadisPart: "rail", skadisRailSlot: slot });

describe("the Slot Back's slots hang on the pegs (Discussion #2844)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("opens every slot at the bottom edge and closes it below the top edge, so the part is set on the pegs from above", () => {
    for (const slot of ["round", "octagon"] as const) {
      const geometry = rail(slot);
      // The bottom edge's face has the three slots' cross-sections cut out of it; the top edge's face is whole.
      expect(edgeFaceArea(geometry, 0), slot).toBeCloseTo(WIDTH * DEPTH - 3 * sectionArea(slot), 2);
      expect(edgeFaceArea(geometry, HEIGHT), slot).toBeCloseTo(WIDTH * DEPTH, 2);
      // Nothing of a slot reaches higher than its stop's far side: the stop's centre lies 12.5 mm below the top edge.
      const head = (slot === "octagon" ? SKADIS_RAIL_OCTAGON_HEAD : SKADIS_RAIL_SLOT_HEAD) / 2;
      const inside = corners(geometry).filter(([x, , z]) => Math.abs(x) < WIDTH / 2 - 1e-3 && z > BACK + 1e-3 && z < DEPTH / 2 - 1e-3);
      expect(Math.max(...inside.map(([, y]) => y)), slot).toBeCloseTo(HEIGHT - SKADIS_RAIL_STOP + head, 3);
    }
  });

  it("keeps the round slot's measures, which take the round pegs with a dimple and those with snaps alike", () => {
    const slot = railSlotHalfProfile();
    expect(slot).toEqual(railSlotHalfProfile("round"));
    expect(slot[1][0] * 2).toBeCloseTo(15.3);
    expect(slot[4][0] * 2).toBeCloseTo(20.3);
    expect(slot[4][1]).toBe(SKADIS_RAIL_SLOT_DEPTH);
    // No dimple and no snap ridge: the slot's sides are the plain profile, so the Slot Peg's head passes all along it.
    expect(SKADIS_RAIL_PEG_DIAMETER).toBeLessThan(SKADIS_RAIL_SLOT_HEAD);
    expect(Math.max(...railPegHalfProfile().map(([x]) => x)) * 2).toBe(SKADIS_RAIL_PEG_DIAMETER);
  });

  it("gives the eight-sided slot its measures: 13.75 mm at the back face, 17 mm inside, 2.5 mm deep", () => {
    const slot = railSlotHalfProfile("octagon");
    expect(slot[1][0] * 2).toBe(SKADIS_RAIL_OCTAGON_NECK);
    expect(slot[2]).toEqual([13.75 / 2, 0.1]);
    expect(slot[3][0] * 2).toBe(SKADIS_RAIL_OCTAGON_HEAD);
    expect(slot[3][1]).toBeCloseTo(2.3);
    expect(slot[4]).toEqual([8.5, SKADIS_RAIL_OCTAGON_DEPTH]);
    expect(SKADIS_RAIL_OCTAGON_DEPTH).toBe(2.5);
    // It narrows towards the back face, so the peg's head cannot come out at the front, and steeper than 45 degrees,
    // so it prints lying on its front without supports.
    expect(slot[3][0] - slot[2][0]).toBeLessThan(slot[3][1] - slot[2][1]);
  });

  it("ends the eight-sided slot in an eight-sided stop whose flats carry on the slot's sides", () => {
    const geometry = rail("octagon");
    const stop = HEIGHT - SKADIS_RAIL_STOP;
    const head = SKADIS_RAIL_OCTAGON_HEAD / 2;
    const side = head * Math.tan(Math.PI / 8);
    // The middle slot's deepest level, at and above the stop's centre.
    const deepest = corners(geometry).filter(([x, y, z]) => Math.abs(x) < 12 && y > stop - 1e-3 && Math.abs(z - (BACK + SKADIS_RAIL_OCTAGON_DEPTH)) < 1e-3);
    // The flats lie 8.5 mm from the centre: no corner of the stop reaches further sideways or upwards.
    expect(Math.max(...deepest.map(([x]) => Math.abs(x)))).toBeCloseTo(head, 3);
    expect(Math.max(...deepest.map(([, y]) => y))).toBeCloseTo(stop + head, 3);
    // The side flat runs straight up from the slot's side to its corner, and the top flat is as long.
    expect(deepest.some(([x, y]) => Math.abs(Math.abs(x) - head) < 1e-3 && Math.abs(y - (stop + side)) < 1e-3)).toBe(true);
    expect(deepest.some(([x, y]) => Math.abs(Math.abs(x) - side) < 1e-3 && Math.abs(y - (stop + head)) < 1e-3)).toBe(true);
    // A round stop would have corners between them, on the circle; the eight-sided one has only its eight.
    expect(new Set(deepest.filter(([, y]) => y > stop + 1e-3).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)).size).toBe(4);
  });

  it("builds the eight-sided back as a closed body with less cut away than the round one", () => {
    const round = signedVolume(rail("round"));
    const octagon = signedVolume(rail("octagon"));
    const neck = SKADIS_RAIL_OCTAGON_NECK / 2;
    const head = SKADIS_RAIL_OCTAGON_HEAD / 2;
    // Half an eight-sided stop: the profile's three levels, each an octagon of area 8 a² tan 22.5° across its flats 2a.
    const turned = 8 * Math.tan(Math.PI / 8) * (neck * neck * 0.1 + (2.2 / 3) * (neck * neck + neck * head + head * head) + head * head * 0.2);
    const expected = WIDTH * HEIGHT * DEPTH - 3 * (sectionArea("octagon") * (HEIGHT - SKADIS_RAIL_STOP) + turned / 2);
    expect(octagon / expected).toBeCloseTo(1, 3);
    expect(octagon).toBeGreaterThan(round);
    // A slot left out, and any word that is none, is the round slot.
    expect(signedVolume(rail())).toBeCloseTo(round, 6);
    expect(signedVolume(createSkadisGeometry({ width: WIDTH, height: HEIGHT, depth: DEPTH, skadisPart: "rail", skadisRailSlot: "square" as never }))).toBeCloseTo(round, 6);
  });
});

describe("the Slot Back's slot kind as a setting (Discussion #2844)", () => {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRail")!;

  it("reads round for anything that is not the eight-sided slot", () => {
    expect(normalizeSkadisRailSlot("octagon")).toBe("octagon");
    for (const value of [undefined, null, "", "round", "Octagon", "hexagon"]) expect(normalizeSkadisRailSlot(value)).toBe("round");
  });

  it("is kept on a new Slot Back only when eight-sided, and on no other part", () => {
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisRailSlot).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisRailSlot: "round" }).skadisRailSlot).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisRailSlot: "octagon" }).skadisRailSlot).toBe("octagon");
    for (const id of ["skadis", "skadisRailPeg", "skadisBoard", "skadisBin"]) {
      const other = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === id)!, { x: 0, z: 0 }, { skadisRailSlot: "octagon" });
      expect(other.skadisRailSlot, id).toBeUndefined();
    }
    expect(normalizeShapeCustomizations({ skadis: { skadisRailSlot: "octagon" } }).skadis?.skadisRailSlot).toBe("octagon");
    expect(normalizeShapeCustomizations({ skadis: { skadisRailSlot: "round" } }).skadis?.skadisRailSlot).toBeUndefined();
    expect(normalizeShapeCustomizations({ skadis: { skadisRailSlot: "star" as never } }).skadis?.skadisRailSlot).toBeUndefined();
  });

  it("is what a changed shape stores: eight-sided on a Slot Back, nothing otherwise, and an unknown word is refused", () => {
    expect(skadisRailSlotSetting("octagon", "rail")).toBe("octagon");
    expect(skadisRailSlotSetting("round", "rail")).toBeUndefined();
    expect(skadisRailSlotSetting("octagon", "board")).toBeUndefined();
    expect(skadisRailSlotSetting("octagon", undefined)).toBeUndefined();
    for (const value of ["", "Octagon", "hexagon", 8, null, true]) expect(() => skadisRailSlotSetting(value, "rail")).toThrow("skadisRailSlot must be round or octagon");
  });

  it("is read and written by the AI interface, and makes two backs different bodies", () => {
    expect(MCP_SHAPE_SETTING_KEYS).toContain("skadisRailSlot");
    const round = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "a" } as WorkplaneShape);
    const octagon = { ...round, skadisRailSlot: "octagon" } as WorkplaneShape;
    expect(canonicalizeShape(octagon).skadisRailSlot).toBe("octagon");
    expect(workplaneShapesEqual(round, octagon)).toBe(false);
    expect(workplaneShapesEqual(octagon, { ...octagon })).toBe(true);
  });

  it("is saved with the project and opens again, and a project with an unknown slot kind is refused", async () => {
    const shapes = [{ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisRailSlot: "octagon" }), id: "back", elevation: 0 } as WorkplaneShape];
    const project = { projectId: "p", projectName: "Slot kinds", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 };
    const opened = await importLylProject(await exportLylProject({ ...project, shapes }));
    expect(opened.shapes[0]).toMatchObject({ kind: "skadis", skadisPart: "rail", skadisRailSlot: "octagon" });
    const wrong = [{ ...shapes[0], skadisRailSlot: "hexagon" } as unknown as WorkplaneShape];
    await expect(exportLylProject({ ...project, shapes: wrong, history: [editorHistoryEntry(wrong, [])] }).then(importLylProject)).rejects.toThrow("skadisRailSlot must be round or octagon");
  });
});
