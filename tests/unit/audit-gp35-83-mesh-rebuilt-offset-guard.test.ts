import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { CANNOT_OFFSET_MESSAGE, offsetSolid, offsetSolidSideways, shellSolidOutward } from "@/lib/cadShell";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";

function mockKernel(faceCount: number) {
  let nextHandle = 100;
  const offset = vi.fn(() => (++nextHandle) as unknown as ShapeHandle);
  const shell = vi.fn(() => (++nextHandle) as unknown as ShapeHandle);
  const faceHandles = Array.from({ length: faceCount }, (_, i) => (1000 + i) as unknown as ShapeHandle);
  const cad = {
    subShapeCount: (_shape: ShapeHandle, type: string) => (type === "face" ? faceCount : 1),
    getSubShapes: (_shape: ShapeHandle, type: string) =>
      type === "face" ? faceHandles : type === "solid" ? ([9000] as unknown as ShapeHandle[]) : [],
    getBoundingBox: (h: ShapeHandle) =>
      (h as unknown as number) >= 100
        ? { xmin: -20.5, xmax: 20.5, ymin: -0.5, ymax: 6.5, zmin: -10.5, zmax: 10.5 }
        : { xmin: -20, xmax: 20, ymin: 0, ymax: 6, zmin: -10, zmax: 10 },
    getVolume: (h: ShapeHandle) => ((h as unknown as number) >= 100 ? 5000 : 4000),
    isSolid: () => true,
    isValid: () => true,
    getShapeType: () => "solid",
    offset,
    shell,
    release: vi.fn(),
  } as unknown as OcctKernel;
  return { cad, offset, shell };
}

describe("Audit gp35-83: mesh-rebuilt >48-face guard in offsetSolid, offsetSolidSideways, and shellSolidOutward", () => {
  it("refuses >48-face mesh-rebuilt solids in offsetSolid without invoking cad.offset", () => {
    const { cad, offset } = mockKernel(86);
    expect(() =>
      offsetSolid(cad, 1 as unknown as ShapeHandle, 0.5, false, "round", { meshRebuilt: true }),
    ).toThrow(CANNOT_OFFSET_MESSAGE);
    expect(offset).not.toHaveBeenCalled();
  });

  it("refuses >48-face mesh-rebuilt solids in offsetSolidSideways without invoking cad.offset", () => {
    const { cad, offset } = mockKernel(86);
    expect(() =>
      offsetSolidSideways(cad, 1 as unknown as ShapeHandle, 0.5, false, "round", { meshRebuilt: true }),
    ).toThrow(CANNOT_OFFSET_MESSAGE);
    expect(offset).not.toHaveBeenCalled();
  });

  it("refuses >48-face mesh-rebuilt solids in shellSolidOutward without invoking cad.offset or cad.shell", () => {
    const { cad, offset, shell } = mockKernel(86);
    expect(() =>
      shellSolidOutward(cad, 1 as unknown as ShapeHandle, 1, "none", "round", undefined, { meshRebuilt: true }),
    ).toThrow(CANNOT_HOLLOW_OUTWARD_MESSAGE);
    expect(offset).not.toHaveBeenCalled();
    expect(shell).not.toHaveBeenCalled();
  });

  it("still allows <=48-face mesh-rebuilt solids to enter cad.offset", () => {
    const { cad, offset } = mockKernel(31);
    const grown = offsetSolid(cad, 1 as unknown as ShapeHandle, 0.5, false, "round", { meshRebuilt: true });
    expect(grown).toBeDefined();
    expect(offset).toHaveBeenCalledTimes(1);
  });

  it("stops retrying checkedOffset after the first failed attempt exceeds the mesh retry budget", () => {
    const { cad, offset } = mockKernel(40);
    let now = 1000;
    const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => now);
    offset.mockImplementation(() => {
      now += 2500;
      throw new Error("offset failed");
    });
    try {
      expect(() =>
        offsetSolid(cad, 1 as unknown as ShapeHandle, 0.5, false, "round", { meshRetryBudget: true }),
      ).toThrow(CANNOT_OFFSET_MESSAGE);
      expect(offset).toHaveBeenCalledTimes(1);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it("passes meshRebuilt options from cadModifier.worker to offsetSolid, offsetSolidSideways, shellSolidOutward, and offsetGroupByParts", () => {
    const worker = readFileSync(resolve("apps/web/src/workers/cadModifier.worker.ts"), "utf8");
    const offsetCall = worker.slice(worker.indexOf('} else if (request.kind === "offset") {'), worker.indexOf('} else if (request.kind === "deleteFace") {'));
    expect(offsetCall).toContain("meshRebuilt");
    const outwardCall = worker.slice(worker.indexOf('if (request.kind === "shell" && request.shellOutward) {'), worker.indexOf('} else if (request.kind === "shell") {'));
    expect(outwardCall).toContain("meshRebuilt");
    const groupParts = worker.slice(worker.indexOf("function offsetGroupByParts("), worker.indexOf("const SECOND_BUILD_BUDGET_MS"));
    expect(groupParts).toContain("meshRebuilt");
  });
});
