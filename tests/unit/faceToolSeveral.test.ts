import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { mcpFacePoint, mcpPushFaceTargets } from "@/lib/editorMcpSummary";
import { facesThickness, faceToolSettingsOn, normalizeFaceTool, sameFace, toggledFacePick, type FaceToolPick } from "@/lib/faceTool";
import { faceToolBodies } from "@/lib/faceToolBody";
import { readPerforableFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/** The Face tool on several faces of one body (Discussion #413). */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
// The CAD worker is not here: a rectangle's extrusion is a box with its sketch.
vi.mock("@/lib/editorSketchCad", async () => {
  const { createLocalId } = await import("@/lib/localIds");
  return {
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number) => {
      const size = (values: number[]) => Math.max(...values) - Math.min(...values);
      const width = size(sketchProfile.points.map((point) => point.x));
      const depth = size(sketchProfile.points.map((point) => point.z));
      return { id: createLocalId("sketch-extrusion"), name: "Sketch", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: width, width, depth, height, rotation: 0, sketchProfile, sketchOperation: "extrude" };
    },
  };
});
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
});

const body = { id: "body", name: "Box", kind: "box", color: "#cf101b", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 30, height: 20, rotation: 0 } as WorkplaneShape;

function boxPositions(width: number, height: number, depth: number, x = 0, y = height / 2) {
  const geometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed().translate(x, y, 0);
  return Array.from(geometry.getAttribute("position").array);
}
const positions = boxPositions(40, 20, 30);

type Triple = [number, number, number];
const vec = ([x, y, z]: Triple) => ({ x, y, z });
function readFace(point: Triple, normal: Triple, from = positions) {
  const read = readPerforableFace(from, vec(point), vec(normal));
  if (!read.ok) throw new Error(read.reason);
  return read.face;
}
const top = () => readFace([0, 20, 0], [0, 1, 0]);
const right = () => readFace([20, 10, 0], [1, 0, 0]);
const front = () => readFace([0, 10, 15], [0, 0, 1]);
const pick = (id: string, face: FaceToolPick["face"]): FaceToolPick => ({ id, face });
const look = { name: "Part", color: "#cf101b" };

/** The parts' boxes in the scene, as [from, to] corners. */
async function partBoxes(faces: FaceToolPick["face"][], settings: Parameters<typeof normalizeFaceTool>[0]) {
  const parts = await faceToolBodies(body, faces, normalizeFaceTool(settings), look);
  return parts.map((part) => {
    if (!part) return null;
    const box = worldBoxOfShapes([part]);
    const corner = (value: THREE.Vector3) => value.toArray().map((entry) => Math.round(entry * 1000) / 1000 || 0);
    return [corner(box.min), corner(box.max)];
  });
}

describe("picking several faces", () => {
  it("adds another face, and a second click anywhere on a picked one takes just that one off", () => {
    let picked = toggledFacePick([], pick("a", top()));
    picked = toggledFacePick(picked, pick("b", right()));
    expect(picked.map(({ id }) => id)).toEqual(["a", "b"]);
    // Both triangles of the top are the one face, wherever the first click was.
    for (const at of [[-18, 20, 13], [18, 20, -13]] as Triple[]) {
      expect(toggledFacePick(picked, pick("c", readFace(at, [0, 1, 0]))).map(({ id }) => id)).toEqual(["b"]);
    }
    expect(toggledFacePick(toggledFacePick([], pick("a", top())), pick("b", top()))).toEqual([]);
  });

  it("keeps two faces in one plane apart", () => {
    const two = [...boxPositions(10, 20, 10, -20), ...boxPositions(10, 20, 10, 20)];
    const left = readFace([-20, 20, 0], [0, 1, 0], two);
    const other = readFace([20, 20, 0], [0, 1, 0], two);
    expect(sameFace(left, other)).toBe(false);
    expect(sameFace(left, readFace([-18, 20, 3], [0, 1, 0], two))).toBe(true);
    expect(toggledFacePick([pick("a", left)], pick("b", other))).toHaveLength(2);
  });

  it("keeps opposite faces apart", () => {
    expect(sameFace(top(), readFace([0, 0, 0], [0, -1, 0]))).toBe(false);
  });
});

describe("the parts of several faces", () => {
  it("stand one on each face, out along its own normal, with the same settings", async () => {
    expect(await partBoxes([top(), right(), front()], { direction: "out", inset: 2, depth: 3 })).toEqual([
      [[-18, 20, -13], [18, 23, 13]],
      [[20, 2, -13], [23, 18, 13]],
      [[-18, 2, 15], [18, 18, 18]],
    ]);
  });

  it("reach as pockets into the body from each face, and a little out of it", async () => {
    expect(await partBoxes([top(), right()], { direction: "in", inset: 2, depth: 5 })).toEqual([
      [[-18, 15, -13], [18, 20.2, 13]],
      [[15, 2, -13], [20.2, 18, 13]],
    ]);
  });

  it("are as deep as the body behind the face it is thinnest behind, only going in", () => {
    const faces = [right(), top(), front()];
    expect(faces.map((face) => Math.round(face.thickness))).toEqual([40, 20, 30]);
    const limit = { thickness: facesThickness(faces) };
    expect(faceToolSettingsOn(limit, normalizeFaceTool({ direction: "in", depth: 35 })).depth).toBeCloseTo(20, 6);
    expect(faceToolSettingsOn(limit, normalizeFaceTool({ direction: "out", depth: 35 })).depth).toBe(35);
    expect(faceToolSettingsOn({ thickness: facesThickness([right()]) }, normalizeFaceTool({ direction: "in", depth: 35 })).depth).toBe(35);
    // Before a face is picked nothing limits the depth.
    expect(faceToolSettingsOn({ thickness: facesThickness([]) }, normalizeFaceTool({ direction: "in", depth: 35 })).depth).toBe(35);
  });

  it("hold the place of a face the inset or the radius leaves nothing of with null", async () => {
    // 12 mm from each edge is more than the 20 mm high sides have, but not the 40 x 30 top.
    const inset = await partBoxes([right(), top(), front()], { inset: 12, depth: 3 });
    expect(inset.map(Boolean)).toEqual([false, true, false]);
    const radius = await faceToolBodies(body, [top(), right()], normalizeFaceTool({ radius: 12 }), look);
    expect(radius.map(Boolean)).toEqual([true, false]);
  });

  it("make one group with the body", async () => {
    const parts = await faceToolBodies(body, [top(), right()], normalizeFaceTool({ direction: "in", inset: 5, depth: 2 }), look);
    const { group } = await buildGroupedShapeFromSelection([body, ...parts.filter((part) => part !== null)], 400_000);
    const children = restoreGroupedChildren(group!);
    expect(children).toHaveLength(3);
    expect(new Set(children.map((child) => child.id)).size).toBe(3);
    expect(children.filter((child) => child.hole && child.sketchProfile)).toHaveLength(2);
    // The box less a 30 x 20 and a 20 x 10 pocket, each 2 mm deep; a cut grows its holes by a thousandth of a millimetre.
    const volume = analyzeTriangleSoup(Array.from(group!.importedMesh!.positions)).volume;
    expect(Math.abs(volume - (40 * 20 * 30 - 30 * 20 * 2 - 20 * 10 * 2))).toBeLessThan(1);
  });
});

describe("push_face with several faces", () => {
  const face = { point: [0, 20, 0], normal: [0, 1, 0] };
  const read = { point: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 } };

  it("takes sides and points with a normal, and leaves the one face as it was", () => {
    expect(mcpPushFaceTargets({ targetFaces: ["top", face] })).toEqual(["top", read]);
    for (const params of [{}, { targetFace: "left" }, face, { targetFaces: null, targetFace: "left" }]) expect(mcpPushFaceTargets(params)).toBeNull();
    expect(mcpFacePoint(face)).toEqual(read);
    // A point without its normal does not win over targetFace.
    for (const value of [{}, { point: face.point }, { ...face, normal: [0, 0, 0] }, { ...face, point: [0, "20", 0] }]) expect(mcpFacePoint(value)).toBeNull();
  });

  it("refuses an empty list, no list, and a list beside the one face", () => {
    for (const targetFaces of [[], "top", {}]) expect(() => mcpPushFaceTargets({ targetFaces })).toThrow("targetFaces must list at least one face");
    for (const single of [{ targetFace: "top" }, { point: face.point }, { normal: face.normal }]) {
      expect(() => mcpPushFaceTargets({ targetFaces: ["left"], ...single })).toThrow("not both");
    }
  });

  it("says which entry is neither a side nor a point with a normal", () => {
    for (const entry of [null, 3, { point: face.point }, { ...face, normal: [0, 0, 0] }, [0, 1, 0]]) {
      expect(() => mcpPushFaceTargets({ targetFaces: ["top", entry] })).toThrow("targetFaces[1] must be a side");
    }
  });

  it("is offered beside the one face", () => {
    const tool = (tools as Array<{ name: string; inputSchema: { properties: Record<string, { type?: string }> } }>).find(({ name }) => name === "layerling_push_face")!;
    expect(tool.inputSchema.properties.targetFaces.type).toBe("array");
    for (const key of ["targetFace", "point", "normal"]) expect(tool.inputSchema.properties).toHaveProperty(key);
  });
});
