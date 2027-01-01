import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { sectionCapArea, sectionCapMesh } from "@/lib/sectionCaps";
import { buildSectionMeshes, packSectionMeshes, unpackSectionMeshes } from "@/lib/sectionMeshes";
import { sectionPiecesOfBodies } from "@/lib/sectionPartColors";
import { sectionSvgDocument, sliceMeshContours, type SectionBody, type SectionLoop } from "@/lib/sectionSvg";
import type { SectionPlaneAxis } from "@/lib/sectionView";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The cut of a group in several colours shows each part's colour in the section view. Only the
 * colours change: together the pieces are the area of the body's own cut.
 */

const RED = "#ff0000";
const BLUE = "#0000ff";
const GREEN = "#00aa00";

const body = (id: string, color: string, size: number, height: number, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color, x: 0, z: 0, elevation: 0, size, width: size, depth: size, height, rotation: 0, ...extra,
} as WorkplaneShape);

async function grouped(parts: WorkplaneShape[], multicolor = true) {
  const { group } = await buildGroupedShapeFromSelection(parts, 1_000_000);
  return { ...group!, id: "group", name: "Group", color: "#888888", multicolor } as WorkplaneShape;
}

async function cut(shapes: WorkplaneShape[], axis: SectionPlaneAxis, offset: number) {
  const made = unpackSectionMeshes(packSectionMeshes(await buildSectionMeshes(shapes)));
  const loops = made.meshes.map((mesh) => sliceMeshContours(mesh, axis, offset));
  const pieces = sectionPiecesOfBodies(await getManifoldRuntime(), made, loops, (mesh) => sliceMeshContours(mesh, axis, offset));
  const bodies: SectionBody[] = loops.map((own, index) => ({ name: made.parts[index].name, color: made.parts[index].color, loops: own, pieces: pieces[index] }));
  const whole = loops.reduce((sum, own) => sum + sectionCapArea(sectionCapMesh(own)), 0);
  const areas: Record<string, number> = {};
  for (const own of bodies.flatMap((body): { color: string; loops: SectionLoop[] }[] => (body.pieces ? [...body.pieces] : [body]))) areas[own.color] = (areas[own.color] ?? 0) + sectionCapArea(sectionCapMesh(own.loops));
  return { made, bodies, whole, areas, total: Object.values(areas).reduce((sum, area) => sum + area, 0) };
}

describe("audit gp55-27: the cut of a group in several colours", () => {
  beforeAll(() => setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href));

  it("shows two parts side by side in their own colours", async () => {
    const { areas, whole } = await cut([await grouped([body("a", RED, 10, 10), body("b", BLUE, 10, 10, { x: 10 })])], "y", 5);
    expect(whole).toBeCloseTo(200, 3);
    expect(areas[RED]).toBeCloseTo(100, 3);
    expect(areas[BLUE]).toBeCloseTo(100, 3);
    expect(Object.keys(areas)).toHaveLength(2);
  });

  it("keeps a hole free, and gives an overlap to the first part", async () => {
    const group = await grouped([body("a", RED, 10, 10), body("b", BLUE, 10, 10, { x: 8 }), body("h", GREEN, 4, 30, { x: 4, elevation: -5, hole: true })]);
    const { areas, whole, total } = await cut([group], "y", 5);
    // A hole is cut a thousandth of a millimetre larger than it is.
    expect(whole).toBeCloseTo(180 - 16, 1);
    expect(total).toBeCloseTo(whole, 4);
    expect(areas[RED]).toBeCloseTo(100 - 12, 1);
    expect(areas[BLUE]).toBeCloseTo(80 - 4, 1);
  });

  it("shows a part that lies wholly inside another, and one inside that", async () => {
    const group = await grouped([body("a", RED, 30, 30), body("b", BLUE, 12, 12, { elevation: 9 }), body("c", GREEN, 4, 4, { elevation: 13 })]);
    for (const axis of ["x", "y", "z"] as const) {
      const { areas, total } = await cut([group], axis, axis === "y" ? 15 : 0.3);
      expect(total).toBeCloseTo(900, 2);
      expect(areas[GREEN]).toBeCloseTo(16, 2);
      expect(areas[BLUE]).toBeCloseTo(144 - 16, 2);
    }
  });

  it("leaves a group in one colour and single bodies as they were", async () => {
    const parts = [body("a", RED, 10, 10), body("b", BLUE, 10, 10, { x: 10 })];
    const single = await cut([await grouped(parts, false)], "y", 5);
    expect(single.areas).toEqual({ "#888888": expect.closeTo(200, 3) });
    expect(single.made.colorGroups).toBeUndefined();
    expect((await cut(parts, "y", 5)).made.colorGroups).toBeUndefined();
  });

  it("gives a plane that meets one part only that part's colour, with the outlines as they were", async () => {
    const { areas, bodies } = await cut([await grouped([body("a", RED, 10, 10), body("b", BLUE, 6, 10, { elevation: 10 })])], "y", 15);
    expect(areas).toEqual({ [BLUE]: expect.closeTo(36, 3) });
    expect(bodies[0].pieces![0].loops).toEqual(bodies[0].loops);
  });

  it("keeps the section SVG at the outline of the whole group: a laser would cut a line between two colours", async () => {
    const { bodies } = await cut([await grouped([body("a", RED, 10, 10), body("b", BLUE, 10, 10, { x: 10 })])], "y", 5);
    const svg = sectionSvgDocument(bodies, "y", 5, "test")!;
    expect(svg.width).toBeCloseTo(24, 6);
    expect([...svg.svg.matchAll(/stroke="(#[0-9a-f]+)"/g)].map((match) => match[1])).toEqual(["#888888"]);
  });
});
