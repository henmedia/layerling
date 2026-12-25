import { describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

// The kernel is loaded inside the test, so the frames are first drawn without it.
describe("picture frame for two pictures before the kernel has loaded (PR #3011)", { timeout: 30_000 }, () => {
  it("has the width of the finished frame, with a decor edge that is not the same on both sides", async () => {
    const frames: PictureFrameSettings[] = (["joined", "hinge"] as const).map((pictures) => ({
      pictures, outline: "arch", edge: "zigzag", edgeAmplitude: 15, edgePitch: 6, artWidth: 90, artHeight: 130,
    }));
    // The knuckles of a hinge that closes flat stand out above the face: the box counts them already.
    frames.push({ pictures: "hinge", hingeFlat: true });
    const before = frames.map((settings) => pictureFrameNaturalSize(settings));
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    frames.forEach((settings, i) => {
      expect(pictureFrameNaturalSize(settings).width).toBeCloseTo(before[i].width, 2);
      expect(pictureFrameNaturalSize(settings).height).toBeCloseTo(before[i].height, 2);
    });
  });
});
