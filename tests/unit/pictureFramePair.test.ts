import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFrameHangerLayout } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import { pictureFramePair, PICTURE_FRAME_PAIR } from "@/lib/pictureFrame/framePair";
import { normalizePictureFrameSettings, pictureFrameDims, PICTURE_FRAME_EDGES, PICTURE_FRAME_OUTLINES, PICTURE_FRAME_PROFILES, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameSplitKeepClear } from "@/lib/pictureFrame/frameSplitClear";
import { pictureFrameSettingsPatch } from "@/lib/pictureFrameEdit";
import { pictureFrameHingeBoxes, pictureFrameKernelRevision, pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { pulleyShellPlanOf } from "@/lib/cadShell";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { CadModifierMeshPart } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

/** The frame at its own size as a Manifold body, from the triangles the editor draws (y up, the back on y = 0). */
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
  const shape = { ...canonicalizeShape(makeShapeFromAsset(asset) as WorkplaneShape), pictureFrame: {} };
  return { ...shape, ...pictureFrameSettingsPatch(shape, pictureFrame) } as WorkplaneShape;
}

const bodies = (body: Manifold) => body.decompose().sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);

// Each case builds many frame bodies: 30 s, so the full parallel run under load does not time them out.
describe("picture frame for two pictures (Discussion #2883)", { timeout: 30_000 }, () => {
  it("holds one picture by default, so frames saved before keep their body", () => {
    expect(normalizePictureFrameSettings({}).pictures).toBe("single");
    expect(normalizePictureFrameSettings({ pictures: "three" as never }).pictures).toBe("single");
    expect(pictureFramePair({})).toMatchObject({ kind: "one", shift: 0, hinge: null, noRoom: false });
    expect(pictureFrameKernelRevision({})).toBe(0);
    expect(pictureFrameKernelRevision({ pictures: "joined" })).toBe(1);
  });

  it("joins two frames into one body with two openings and a shared bar as wide as the moulding", () => {
    const dims = pictureFrameDims({});
    const body = frameBody({ pictures: "joined" });
    expect(body.status()).toBe("NoError");
    expect(bodies(body)).toHaveLength(1);
    expect(body.genus()).toBe(2);
    const box = body.boundingBox();
    expect(box.max[0] - box.min[0]).toBeCloseTo(2 * dims.sightWidth + 3 * dims.faceWidth, 2);
    expect(box.max[2] - box.min[2]).toBeCloseTo(dims.outerHeight, 2);
    // The bar's cross-section is the same on both sides.
    const heightAt = (x: number) => {
      const slab = body.intersect(runtime.Manifold.cube([0.02, 100, 2], true).translate([x, 0, 0]));
      const top = slab.boundingBox().max[1];
      slab.delete();
      return top;
    };
    for (const x of [2, 6, 10]) expect(heightAt(x)).toBeCloseTo(heightAt(-x), 2);
    body.delete();
  });

  it("joins every outline, profile and outer edge into one sound body", () => {
    const cases: PictureFrameSettings[] = [
      ...PICTURE_FRAME_PROFILES.map((profile) => ({ profile })),
      ...PICTURE_FRAME_OUTLINES.map((outline) => ({ outline })),
      ...PICTURE_FRAME_EDGES.map((edge) => ({ edge, artWidth: 60, artHeight: 80 })),
      { outline: "oval", edge: "waves", artWidth: 60, artHeight: 80 },
      { overlap: 15, profileWidth: 10 },
      { edgeBreak: 0 },
      { edgeBreak: 3, profileWidth: 10 },
      { mat: true, glass: "glass3" },
      { artWidth: 30, artHeight: 30 },
    ];
    for (const entry of cases) {
      const body = frameBody({ ...entry, pictures: "joined" });
      expect(body.status(), JSON.stringify(entry)).toBe("NoError");
      expect(body.genus(), JSON.stringify(entry)).toBe(2);
      expect(bodies(body), JSON.stringify(entry)).toHaveLength(1);
      body.delete();
    }
  });

  it("builds two frames for the hinge that stand on the bed and clear each other", () => {
    const cases: PictureFrameSettings[] = [
      ...PICTURE_FRAME_PROFILES.map((profile) => ({ profile })),
      ...PICTURE_FRAME_EDGES.map((edge) => ({ edge, artWidth: 60, artHeight: 80 })),
      { outline: "rounded" },
      { outline: "arch" },
      { edgeBreak: 3, profile: "bevel", relief: 40 },
      { profileHeight: 5, glass: "none", artThickness: 0, backerThickness: 1.2 },
      { artWidth: 30, artHeight: 30, profileWidth: 10 },
      { edge: "pearls", edgeAmplitude: 15, artWidth: 60, artHeight: 80 },
    ];
    for (const entry of cases) {
      const label = JSON.stringify(entry);
      const settings: PictureFrameSettings = { ...entry, pictures: "hinge" };
      const pair = pictureFramePair(settings);
      expect(pair.kind, label).toBe("hinge");
      const body = frameBody(settings);
      expect(body.status(), label).toBe("NoError");
      const [left, right, ...rest] = bodies(body);
      expect(rest, label).toHaveLength(0);
      expect(left.minGap(right, 2), label).toBeGreaterThan(PICTURE_FRAME_PAIR.gap - 0.02);
      for (const piece of [left, right]) expect(piece.boundingBox().min[1], label).toBeCloseTo(0, 4);
      // The knuckles do not raise the frame, and leave a wall round the bore.
      expect(pictureFrameNaturalSize(settings).height, label).toBeCloseTo(pictureFrameNaturalSize(entry).height, 3);
      expect(pair.hinge!.radius - pair.hinge!.loose, label).toBeGreaterThan(1);
      for (const piece of [body, left, right]) piece.delete();
    }
  });

  it("folds forward far enough to stand, with the pin straight through both frames' knuckles", () => {
    const settings: PictureFrameSettings = { pictures: "hinge" };
    const hinge = pictureFramePair(settings).hinge!;
    const body = frameBody(settings);
    const [left, right] = bodies(body);
    // A 13 x 18 frame has two hinges, each with its outer knuckles on the left frame.
    expect(hinge.pins).toHaveLength(2);
    expect(hinge.knuckles.map((knuckle) => knuckle.side)).toEqual(["left", "right", "left", "left", "right", "left"]);
    for (const { from, to } of hinge.pins) {
      const pin = runtime.Manifold.cylinder(to - from, PICTURE_FRAME_PAIR.pin / 2, PICTURE_FRAME_PAIR.pin / 2, 24).translate([0, hinge.axis, -to]);
      expect(pin.intersect(body).volume()).toBeLessThan(1e-6);
      pin.delete();
    }
    for (const angle of [15, 30, 45, 60, 75, 85]) {
      const turned = right.translate([0, -hinge.axis, 0]).rotate([0, 0, angle]).translate([0, hinge.axis, 0]);
      expect(turned.intersect(left).volume(), `${angle}`).toBeLessThan(1e-6);
      turned.delete();
    }
    for (const piece of [body, left, right]) piece.delete();
  });

  it("gives way to the shared bar where the outline has no straight side, and says so to the AI", () => {
    for (const entry of [{ outline: "oval" }, { outline: "rounded", artWidth: 100, artHeight: 100, cornerRadius: 200 }] as PictureFrameSettings[]) {
      const pair = pictureFramePair({ ...entry, pictures: "hinge" });
      expect(pair).toMatchObject({ kind: "joined", noRoom: true });
      expect(mcpShapeSummary(frameShape({ ...entry, pictures: "hinge" })).settings?.pictureFrameHingeNoRoom).toBe(true);
    }
    expect(mcpShapeSummary(frameShape({ pictures: "hinge" })).settings?.pictureFrameHingeNoRoom).toBeUndefined();
  });

  it("hangs side by side pictures by the middle of the whole frame or above each picture", () => {
    const middle = pictureFrameHangerLayout({ pictures: "joined", hangers: "center" });
    expect(middle.keyholes.map((hole) => hole.x)).toEqual([0]);
    for (const settings of [{ hangers: "two" }, { hangers: "center", outline: "oval" }, { hangers: "center", outline: "arch" }] as PictureFrameSettings[]) {
      const layout = pictureFrameHangerLayout({ ...settings, pictures: "joined" });
      expect(layout.keyholes).toHaveLength(2);
      const own = pictureFramePair({ ...settings, pictures: "joined" }).shift;
      layout.keyholes.forEach((hole, i) => expect(Math.abs(hole.x - (i ? own : -own))).toBeLessThan(0.5));
      expect(layout.spacing).toBeCloseTo(layout.keyholes[1].x - layout.keyholes[0].x, 6);
    }
    expect(pictureFrameHangerLayout({ pictures: "hinge", hangers: "center" }).keyholes).toHaveLength(2);
    expect(pictureFrameHangerLayout({ pictures: "hinge", hangers: "two" }).keyholes).toHaveLength(4);
    // The slots are cut blind into the whole frame: no way through to the face.
    for (const hangers of ["center", "two"] as const) {
      const body = frameBody({ pictures: "joined", hangers });
      expect(body.genus()).toBe(2);
      body.delete();
    }
  });

  it("shares the turn button on the bar between the pictures, which reaches over both backings", () => {
    const dims = pictureFrameDims({});
    for (const [turnButtons, all, middle] of [["one", 7, 1], ["two", 14, 2]] as const) {
      const settings: PictureFrameSettings = { pictures: "joined", turnButtons };
      const layout = pictureFrameTurnLayout(settings);
      expect(layout.buttons).toHaveLength(all);
      const shared = layout.buttons.filter((button) => button.x === 0);
      expect(shared).toHaveLength(middle);
      for (const button of shared) expect(button.half - (dims.faceWidth / 2 - dims.lipU)).toBeCloseTo(button.reach, 6);
      const body = frameBody(settings);
      expect(body.status()).toBe("NoError");
      const pieces = body.decompose();
      expect(pieces).toHaveLength(all + 1);
      for (const piece of [body, ...pieces]) piece.delete();
    }
    // A wide bar: one button cannot reach both backings, so the other three sides hold them, and a very wide one takes two.
    expect(pictureFrameTurnLayout({ pictures: "joined", turnButtons: "one", profileWidth: 36 }).buttons).toHaveLength(6);
    expect(pictureFrameTurnLayout({ pictures: "joined", turnButtons: "one", profileWidth: 60 }).buttons).toHaveLength(8);
    const hinged = frameBody({ pictures: "hinge", turnButtons: "one", hangers: "two" });
    const pieces = hinged.decompose();
    expect(pieces).toHaveLength(2 + pictureFrameTurnLayout({ pictures: "hinge", turnButtons: "one", hangers: "two" }).buttons.length);
    for (const piece of [hinged, ...pieces]) piece.delete();
  });

  it("keeps the turn buttons clear of the frame on every outline of two pictures", () => {
    for (const outline of PICTURE_FRAME_OUTLINES) {
      for (const pictures of ["joined", "hinge"] as const) {
        const settings: PictureFrameSettings = { outline, pictures, turnButtons: "two", artWidth: 100, artHeight: 130 };
        const { buttons } = pictureFrameTurnLayout(settings);
        const body = frameBody(settings);
        const pieces = body.decompose();
        const frames = pictureFramePair(settings).kind === "hinge" ? 2 : 1;
        expect(pieces.length, JSON.stringify(settings)).toBe(buttons.length + frames);
        for (const piece of [body, ...pieces]) piece.delete();
      }
    }
  });

  it("keeps its middle and its stretch when the second picture comes and goes, and keeps Split off the hinge", () => {
    const one = frameShape({});
    const two = { ...one, ...pictureFrameSettingsPatch(one, { pictures: "hinge" }) } as WorkplaneShape;
    expect(two.x).toBeCloseTo(one.x, 6);
    expect(two.z).toBeCloseTo(one.z, 6);
    expect(two.width).toBeCloseTo(pictureFramePair({ pictures: "hinge" }).outerWidth, 2);
    const back = { ...two, ...pictureFrameSettingsPatch(two, { pictures: "single" }) } as WorkplaneShape;
    expect(back.width).toBeCloseTo(one.width!, 4);
    expect(pictureFrameHingeBoxes(two)).toHaveLength(2);
    expect(pictureFrameSplitKeepClear([two], 3).some((span) => span.axis === "x" && span.min < two.x && span.max > two.x && !span.secondary)).toBe(true);
    expect(pictureFrameSplitKeepClear([one], 3)).toEqual([]);
  });

  it("is refused by Hollow, as frames with hangers are", () => {
    const part = { hole: false, enclosure: { kind: "pictureFrame", fields: { settings: { pictures: "joined" }, width: 1, height: 1, depth: 1 } } } as unknown as CadModifierMeshPart;
    expect(pulleyShellPlanOf([part])?.kind).toBe("refuse");
  });
});
