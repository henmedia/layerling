import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFramePair, PICTURE_FRAME_PAIR } from "@/lib/pictureFrame/framePair";
import { normalizePictureFrameSettings, PICTURE_FRAME_EDGES, PICTURE_FRAME_PROFILES, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { mcpPictureFrameSettings, newPictureFrameSettings, pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import { pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
const CASES: PictureFrameSettings[] = [
  ...PICTURE_FRAME_PROFILES.map((profile) => ({ profile })),
  ...PICTURE_FRAME_PROFILES.map((profile) => ({ profile, relief: 40, profileHeight: 60 })),
  ...PICTURE_FRAME_EDGES.map((edge) => ({ edge, artWidth: 60, artHeight: 80 })),
  { outline: "rounded" },
  { outline: "arch" },
  { edgeBreak: 0 },
  { edgeBreak: 3, profile: "bevel", relief: 40 },
  { profileHeight: 5, glass: "none", artThickness: 0, backerThickness: 1.2 },
  { artWidth: 30, artHeight: 30, profileWidth: 10 },
  { edge: "pearls", edgeAmplitude: 15, artWidth: 60, artHeight: 80 },
  { turnButtons: "two", hangers: "two" },
];

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function frameBody(settings: PictureFrameSettings) {
  const triangles = pictureFrameTriangles({ pictureFrame: settings, ...pictureFrameNaturalSize(settings) });
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: triangles, triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/** The two frames without their turn buttons, left and right. */
const frames = (body: Manifold) => body.decompose().sort((a, b) => b.volume() - a.volume()).slice(0, 2).sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);

const folded = (right: Manifold, axis: number, angle: number) => right.translate([0, -axis, 0]).rotate([0, 0, angle]).translate([0, axis, 0]);

describe("picture frame hinge that closes flat (Discussion #2883)", { timeout: 60_000 }, () => {
  it("lets the frames fold all the way until they lie face to face, on every profile and edge", () => {
    for (const entry of CASES) {
      const label = JSON.stringify(entry);
      const settings: PictureFrameSettings = { ...entry, pictures: "hinge", hingeFlat: true };
      const hinge = pictureFramePair(settings).hinge!;
      const body = frameBody(settings);
      expect(body.status(), label).toBe("NoError");
      const [left, right] = frames(body);
      expect(left.minGap(right, 2), label).toBeGreaterThan(PICTURE_FRAME_PAIR.gap - 0.02);
      for (const piece of [left, right]) expect(piece.boundingBox().min[1], label).toBeCloseTo(0, 4);
      for (const angle of [20, 45, 70, 90, 110, 135, 160, 175, 180]) {
        const turned = folded(right, hinge.axis, angle);
        expect(turned.intersect(left).volume(), `${label} at ${angle}`).toBeLessThan(1e-6);
        turned.delete();
      }
      // Closed, the right frame's back lies on top, level, as high as two frames and the play between them.
      const closed = folded(right, hinge.axis, 180);
      const face = hinge.axis - PICTURE_FRAME_PAIR.closed;
      expect(closed.boundingBox().max[1], label).toBeCloseTo(2 * (face + PICTURE_FRAME_PAIR.closed), 3);
      expect(closed.minGap(left, 3), label).toBeGreaterThan(PICTURE_FRAME_PAIR.closed - 0.01);
      expect(face, label).toBeCloseTo(pictureFrameNaturalSize(entry).height, 3);
      for (const piece of [body, left, right, closed]) piece.delete();
    }
  });

  it("holds each knuckle on to its frame, also where the moulding is much lower at its outer edge", () => {
    for (const profile of ["rising", "bead"] as const) {
      const settings: PictureFrameSettings = { pictures: "hinge", hingeFlat: true, profile, profileHeight: 60, relief: 40 };
      const body = frameBody(settings);
      // Two frames and nothing else: no knuckle floats beside or above its frame.
      expect(body.decompose()).toHaveLength(2);
      const { edge, reach, axis, radius } = pictureFramePair(settings).hinge!;
      expect(axis - radius).toBeGreaterThan(edge);
      const { from, to } = pictureFramePair(settings).hinge!.knuckles[0];
      // The material in the frame's side plane just outside it, below the edge, over the knuckle's length.
      const slab = body.intersect(runtime.Manifold.cube([0.02, edge, to - from]).translate([-(reach - PICTURE_FRAME_PAIR.overlap) + 0.02, 0, -to]));
      expect(slab.volume() / 0.02 / (to - from)).toBeGreaterThan(PICTURE_FRAME_PAIR.hold - 0.5);
      for (const piece of [body, slab]) piece.delete();
    }
  });

  it("closes flat on a new hinge, and leaves a hinged frame saved before as it was", () => {
    expect(normalizePictureFrameSettings({ pictures: "hinge" }).hingeFlat).toBe(false);
    expect(normalizePictureFrameSettings({}).hingeFlat).toBe(true);
    const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
    const one = makeShapeFromAsset(asset) as WorkplaneShape;
    // In the panel or by the AI: the second picture with a hinge closes flat.
    const two = { ...one, ...pictureFrameSettingsPatch(one, { pictures: "hinge" }) } as WorkplaneShape;
    expect(two.pictureFrame?.hingeFlat).toBe(true);
    expect(newPictureFrameSettings({ pictures: "hinge" }).hingeFlat).toBe(true);
    expect(newPictureFrameSettings(mcpPictureFrameSettings({ pictures: "hinge", hingeFlat: "yes" })!).hingeFlat).toBe(true);
    expect(newPictureFrameSettings({ pictures: "hinge", hingeFlat: undefined }).hingeFlat).toBe(true);
    expect(pictureFrameSettingsPatch(two, { glass: "none", hingeFlat: undefined }).pictureFrame?.hingeFlat).toBe(true);
    // Saved and opened again, the file says so itself.
    expect(normalizePictureFrameSettings(JSON.parse(JSON.stringify(two.pictureFrame))).hingeFlat).toBe(true);
    expect(newPictureFrameSettings({ pictures: "hinge", hingeFlat: false }).hingeFlat).toBe(false);
    // A saved one keeps its hinge through other changes, until it is switched on; its box grows by the knuckles then.
    const own = pictureFrameNaturalSize({ pictures: "hinge" });
    const saved = { ...one, ...own, pictureFrame: { pictures: "hinge" } } as WorkplaneShape;
    const changed = { ...saved, ...pictureFrameSettingsPatch(saved, { glass: "none" }) } as WorkplaneShape;
    expect(changed.pictureFrame?.hingeFlat).toBe(false);
    const flat = pictureFrameSettingsPatch(saved, { hingeFlat: true });
    expect(flat.height! - own.height).toBeCloseTo(PICTURE_FRAME_PAIR.knuckle + PICTURE_FRAME_PAIR.closed, 2);
  });
});
