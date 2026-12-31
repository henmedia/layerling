import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";

// #3225: 3DxWare stops turning a flat view that is square to the construction plane it was told of.
const host = {
  camera: () => new THREE.OrthographicCamera(),
  target: () => new THREE.Vector3(),
} as unknown as NavlibCameraHost;

describe("the 3D view told to 3DxWare", () => {
  it("names no construction plane, so the flat view from above keeps turning", () => {
    const model = createNavlibCameraModel(host);
    expect(model.read("view.constructionPlane")).toBeUndefined();
    expect(model.read("view.rotatable")).toBe(true);
    expect(model.read("model.floorPlane")).toEqual([0, 1, 0, 0]);
  });
});
