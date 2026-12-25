import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { clearDecodedImagePlates, createShapeObject } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

describe("package 125: the decoded pictures of image plates", () => {
  it("are let go when the editor closes", async () => {
    const loads = vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation((_url, onLoad) => {
      const texture = new THREE.Texture({ width: 2, height: 2 } as unknown as HTMLImageElement);
      queueMicrotask(() => onLoad?.(texture as never));
      return texture as never;
    });
    const plate = { id: "plate", name: "plate", kind: "box", color: "#ffffff", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 1, rotation: 0, imagePlate: { dataUrl: "data:image/png;base64,AAAA", width: 2, height: 2 } } as unknown as WorkplaneShape;
    const draw = async () => {
      createShapeObject(plate);
      await Promise.resolve();
      await Promise.resolve();
    };
    await draw();
    await draw();
    // Decoded once, taken as it is the second time.
    expect(loads).toHaveBeenCalledTimes(1);
    clearDecodedImagePlates();
    await draw();
    expect(loads).toHaveBeenCalledTimes(2);
    loads.mockRestore();
  });
});
