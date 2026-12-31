import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { quickVolume } from "@/lib/cadQuickVolume";

let kernel: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  kernel = await OcctKernel.init({ wasm });
});

function makeExtrudedBezier(rx: number, ry: number, h: number): ShapeHandle {
  const k = 0.55228475;
  const edges: ShapeHandle[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a0 = (i * Math.PI) / 2;
    const a1 = ((i + 1) * Math.PI) / 2;
    const p0 = { x: rx * Math.cos(a0), y: ry * Math.sin(a0), z: 0 };
    const p3 = { x: rx * Math.cos(a1), y: ry * Math.sin(a1), z: 0 };
    const p1 = { x: p0.x - rx * k * Math.sin(a0), y: p0.y + ry * k * Math.cos(a0), z: 0 };
    const p2 = { x: p3.x + rx * k * Math.sin(a1), y: p3.y - ry * k * Math.cos(a1), z: 0 };
    edges.push(kernel.makeBezierEdge([p0, p1, p2, p3]));
  }
  const wire = kernel.makeWire(edges);
  const face = kernel.makeFace(wire);
  const solid = kernel.extrude(face, 0, 0, h);
  edges.forEach((e) => kernel.release(e));
  kernel.release(wire);
  kernel.release(face);
  return solid;
}

describe("audit gp51-14: quickVolume on OCCT", () => {
  it("matches kernel.getVolume on open shells and doubled faces instead of returning the intact volume", () => {
    const mark = kernel.checkpoint();
    try {
      const solid = makeExtrudedBezier(10, 8, 20);
      const faces = kernel.getSubShapes(solid, "face");
      const planeIndex = faces.findIndex((f) => kernel.surfaceType(f) === "plane");
      const openCompound = kernel.makeCompound(faces.filter((_, i) => i !== planeIndex));
      const openShell = kernel.sew(faces.filter((_, i) => i !== planeIndex), 1e-4);
      const doubledFace = kernel.makeCompound([solid, faces[planeIndex]]);

      for (const bad of [openCompound, openShell, doubledFace]) {
        const exact = Math.abs(kernel.getVolume(bad));
        expect(quickVolume(kernel, bad)).toBeCloseTo(exact, 6);
      }
    } finally {
      kernel.releaseSince(mark);
    }
  });

  it("stays within 1% + 0.05 mm3 of exact volume on small-radius curved extrusions", () => {
    const mark = kernel.checkpoint();
    try {
      for (const r of [0.2, 0.35, 0.5, 0.8, 1.0]) {
        const solid = makeExtrudedBezier(r * 1.2, r * 0.8, 50);
        const exact = Math.abs(kernel.getVolume(solid));
        const quick = quickVolume(kernel, solid);
        expect(Math.abs(quick - exact)).toBeLessThanOrEqual(0.01 * exact + 0.05);
      }
    } finally {
      kernel.releaseSince(mark);
    }
  });
});
