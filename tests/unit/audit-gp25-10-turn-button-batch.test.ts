import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function buildBody(settings: PictureFrameSettings) {
  const own = pictureFrameNaturalSize(settings);
  const triangles = pictureFrameTriangles({ pictureFrame: settings, width: own.width, depth: own.depth, height: own.height });
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: triangles, triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

describe("Audit gp25-10: batched turn-button Manifold builds preserve geometry across outlines and edges", () => {
  it("builds valid, free-turning buttons on oval, rounded, arch, and patterned-edge frames", { timeout: 60_000 }, () => {
    const cases: PictureFrameSettings[] = [
      { turnButtons: "one" },
      { turnButtons: "two", hangers: "center" },
      { outline: "oval", turnButtons: "two", hangers: "two" },
      { outline: "rounded", turnButtons: "two" },
      { outline: "arch", turnButtons: "two", hangers: "two" },
      { edge: "waves", turnButtons: "one" },
      { edge: "pearls", turnButtons: "two" },
    ];
    for (const settings of cases) {
      const layout = pictureFrameTurnLayout(settings);
      const plain = buildBody({ ...settings, turnButtons: "none" });
      const body = buildBody(settings);
      expect(body.status()).toBe("NoError");
      const pieces = body.decompose().sort((a, b) => b.volume() - a.volume());
      expect(pieces).toHaveLength(1 + layout.buttons.length);
      const [frame, ...buttons] = pieces;
      expect(frame.genus()).toBe(plain.genus());
      for (const button of buttons) {
        const box = button.boundingBox();
        expect(box.min[1]).toBeCloseTo(0, 4);
        const top = button.trimByPlane([0, -1, 0], -(layout.heights.headTop - 0.2));
        const head = top.boundingBox();
        const pin: [number, number] = [(head.min[0] + head.max[0]) / 2, (head.min[2] + head.max[2]) / 2];
        top.delete();
        for (const angle of [90, -90]) {
          const turned = button.translate([-pin[0], 0, -pin[1]]).rotate([0, angle, 0]).translate([pin[0], 0, pin[1]]);
          expect(turned.intersect(frame).volume()).toBeLessThan(0.01);
          turned.delete();
        }
        const half = button.translate([-pin[0], 0, -pin[1]]).rotate([0, 45, 0]).translate([pin[0], 0, pin[1]]);
        expect(half.intersect(frame).volume()).toBeGreaterThan(0);
        half.delete();
      }
      for (const piece of [plain, body, ...pieces]) piece.delete();
    }
  });
});
