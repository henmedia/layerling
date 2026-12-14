import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFrameHangerLayout, PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { normalizePictureFrameSettings, pictureFrameDims, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameKernelRevision, pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
// Read before the kernel is loaded below: a frame with hangers is drawn without them until then.
const revisionBeforeKernel = pictureFrameKernelRevision({ hangers: "center" });

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

/** The frame at its own size as a Manifold body, from the triangles the editor draws. */
function frameBody(settings: PictureFrameSettings) {
  const own = pictureFrameNaturalSize(settings);
  const triangles = pictureFrameTriangles({ pictureFrame: settings, width: own.width, depth: own.depth, height: own.height });
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: triangles, triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function frameShape(pictureFrame: PictureFrameSettings): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame");
  if (!asset) throw new Error("no picture frame in the library");
  return { ...canonicalizeShape(makeShapeFromAsset(asset) as WorkplaneShape), pictureFrame };
}

describe("picture frame hangers (Discussion #2690)", () => {
  it("are off by default, so frames saved before keep their body", () => {
    expect(normalizePictureFrameSettings({}).hangers).toBe("none");
    expect(normalizePictureFrameSettings({ hangers: "nail" as never }).hangers).toBe("none");
    expect(pictureFrameHangerLayout({}).keyholes).toEqual([]);
    expect(pictureFrameKernelRevision({})).toBe(0);
  });

  it("draws a frame without its hangers until the kernel has loaded, and again once it is there", () => {
    expect(revisionBeforeKernel).toBe(0);
    expect(pictureFrameKernelRevision({ hangers: "center" })).toBe(1);
  });

  it("puts one slot in the middle of the top bar, inside the solid strip at the back", () => {
    const settings = normalizePictureFrameSettings({ hangers: "center" });
    const dims = pictureFrameDims(settings);
    const { keyholes, noRoom } = pictureFrameHangerLayout(settings);
    expect(noRoom).toBe(false);
    expect(keyholes).toHaveLength(1);
    const [hole] = keyholes;
    const k = PICTURE_FRAME_KEYHOLE;
    expect(hole.x).toBeCloseTo(0, 6);
    expect(hole.travel).toBeGreaterThanOrEqual(k.minTravel);
    // From the bottom of the round hole to the top of the chamber, with a wall to the rabbet and to the outer edge.
    expect(hole.y - k.head / 2).toBeGreaterThanOrEqual(dims.sightHeight / 2 + dims.lipU + k.wall - 1e-6);
    expect(hole.y + hole.travel + k.head / 2).toBeLessThanOrEqual(dims.sightHeight / 2 + dims.faceWidth - k.wall + 1e-6);
    expect(hole.lip + hole.chamber).toBeLessThanOrEqual(dims.height - k.wall);
  });

  it("puts two slots evenly either side of the middle and tells how far apart they are", () => {
    const { keyholes, spacing } = pictureFrameHangerLayout({ hangers: "two", artWidth: 300, artHeight: 400 });
    expect(keyholes).toHaveLength(2);
    expect(keyholes[0].x).toBeCloseTo(-keyholes[1].x, 6);
    expect(keyholes[0].y).toBeCloseTo(keyholes[1].y, 6);
    expect(spacing).toBeCloseTo(2 * PICTURE_FRAME_KEYHOLE.twoAt * pictureFrameDims({ artWidth: 300, artHeight: 400 }).sightWidth, 6);
  });

  it("finds room on the curved top of an oval and an arch", () => {
    for (const outline of ["oval", "arch", "rounded"] as const) {
      for (const hangers of ["center", "two"] as const) {
        const layout = pictureFrameHangerLayout({ outline, hangers });
        expect(layout.noRoom, `${outline} ${hangers}`).toBe(false);
        expect(layout.keyholes.length).toBe(hangers === "two" ? 2 : 1);
      }
    }
  });

  it("cuts no slot where the moulding is too narrow, and says so to the panel and the AI", () => {
    const settings: PictureFrameSettings = { hangers: "center", profileWidth: 10, overlap: 2 };
    const layout = pictureFrameHangerLayout(settings);
    expect(layout.noRoom).toBe(true);
    expect(layout.keyholes).toEqual([]);
    expect(mcpShapeSummary(frameShape(settings)).settings?.pictureFrameHangersNoRoom).toBe(true);
    expect(mcpShapeSummary(frameShape({ hangers: "center" })).settings?.pictureFrameHangersNoRoom).toBeUndefined();
  });

  it("cuts closed keyhole pockets into the back: one body, the same size, as much less material as the slots hold", () => {
    const plain = frameBody({});
    const one = frameBody({ hangers: "center" });
    const two = frameBody({ hangers: "two" });
    for (const body of [plain, one, two]) expect(body.status()).toBe("NoError");
    expect(one.decompose().length).toBe(1);
    // The pockets do not go through, so the ring keeps its one hole.
    expect(one.genus()).toBe(plain.genus());
    const { head, shank, lip } = PICTURE_FRAME_KEYHOLE;
    const [hole] = pictureFrameHangerLayout({ hangers: "center" }).keyholes;
    const roundEnd = (d: number) => (Math.PI * d * d) / 4;
    const expected = lip * (roundEnd(head) + shank * hole.travel + roundEnd(shank) / 2) + hole.chamber * (roundEnd(head) + head * hole.travel);
    const removed = plain.volume() - one.volume();
    expect(removed).toBeGreaterThan(expected * 0.85);
    expect(removed).toBeLessThan(expected * 1.1);
    expect(plain.volume() - two.volume()).toBeCloseTo(2 * removed, -1);
    const a = plain.boundingBox();
    const b = one.boundingBox();
    for (let axis = 0; axis < 3; axis += 1) {
      expect(b.min[axis]).toBeCloseTo(a.min[axis], 3);
      expect(b.max[axis]).toBeCloseTo(a.max[axis], 3);
    }
    for (const body of [plain, one, two]) body.delete();
  });

  it("opens the slots at the back, the side on the print bed, beyond the picture's top", () => {
    const own = pictureFrameNaturalSize({ hangers: "center" });
    const triangles = pictureFrameTriangles({ pictureFrame: { hangers: "center" }, width: own.width, depth: own.depth, height: own.height });
    const plain = pictureFrameTriangles({ pictureFrame: {}, width: own.width, depth: own.depth, height: own.height });
    // The editor's frame: the back on y = 0, the picture's top towards -z. Only the cut adds points inside the back.
    let inside = 0;
    for (let i = 0; i < triangles.length; i += 3) {
      if (Math.abs(triangles[i]) < PICTURE_FRAME_KEYHOLE.head / 2 + 0.01 && triangles[i + 1] > 0.01 && triangles[i + 1] < 7 && triangles[i + 2] < -own.depth / 2 + 30) inside += 1;
    }
    expect(inside).toBeGreaterThan(0);
    expect(triangles.length).toBeGreaterThan(plain.length);
  });
});
