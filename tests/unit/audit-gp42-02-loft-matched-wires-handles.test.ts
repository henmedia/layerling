import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildSketchLoftSolid, type SketchLoftSection } from "@/lib/cadSketchLoft";
import type { SketchProfile } from "@/types/layerling";

function poly(n: number, r: number): SketchProfile {
  const points = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { id: `p${i}`, x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
  const segments = Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    startId: `p${i}`,
    endId: `p${(i + 1) % n}`,
    kind: "line" as const,
  }));
  return { points, segments };
}

function makeFakeCad(failOn: { call: "makeLineEdge" | "makeWire"; at: number; error: Error }) {
  let nextHandle = 1;
  const live = new Set<number>();
  let lineEdgeCalls = 0;
  let wireCalls = 0;
  let releaseAfterFault = 0;
  let faulted = false;

  const alloc = () => {
    const h = nextHandle++;
    live.add(h);
    return h as ShapeHandle;
  };

  const cad = {
    makeLineEdge() {
      lineEdgeCalls += 1;
      if (failOn.call === "makeLineEdge" && lineEdgeCalls === failOn.at) {
        if (failOn.error instanceof WebAssembly.RuntimeError) faulted = true;
        throw failOn.error;
      }
      return alloc();
    },
    makeWire() {
      wireCalls += 1;
      if (failOn.call === "makeWire" && wireCalls === failOn.at) {
        if (failOn.error instanceof WebAssembly.RuntimeError) faulted = true;
        throw failOn.error;
      }
      return alloc();
    },
    transform() {
      return alloc();
    },
    release(h: ShapeHandle) {
      if (faulted) releaseAfterFault += 1;
      live.delete(h);
    },
  } as unknown as OcctKernel;

  return { cad, live, getReleaseAfterFault: () => releaseAfterFault };
}

const sections: SketchLoftSection[] = [
  { profile: poly(3, 10), place: { centerX: 0, centerZ: 0, x: 0, z: 0, y: 0, rotation: 0 } },
  { profile: poly(5, 12), place: { centerX: 0, centerZ: 0, x: 0, z: 0, y: 20, rotation: 0 } },
];

describe("Audit gp42-02: cadSketchLoft matchedWires handle cleanup", () => {
  it("releases all edges created so far when a later makeLineEdge throws in matchedWires", () => {
    // Initial sectionLoops builds 3 + 5 = 8 line edges, then matchedWires builds lower + upper edges.
    const { cad, live } = makeFakeCad({ call: "makeLineEdge", at: 11, error: new Error("degenerate edge") });
    expect(() => buildSketchLoftSolid(cad, sections, false)).toThrow("degenerate edge");
    expect(live.size).toBe(0);
  });

  it("releases the first matched wire when building the second matched wire throws", () => {
    // Initial sectionLoops builds 2 wires, then matchedWires builds lower wire (3) and upper wire (4).
    const { cad, live } = makeFakeCad({ call: "makeWire", at: 4, error: new Error("wire failed") });
    expect(() => buildSketchLoftSolid(cad, sections, false)).toThrow("wire failed");
    expect(live.size).toBe(0);
  });

  it("does not call cad.release after a WebAssembly.RuntimeError in matchedWires", () => {
    const { cad, getReleaseAfterFault } = makeFakeCad({
      call: "makeWire",
      at: 3,
      error: new WebAssembly.RuntimeError("memory access out of bounds"),
    });
    expect(() => buildSketchLoftSolid(cad, sections, false)).toThrow("memory access out of bounds");
    expect(getReleaseAfterFault()).toBe(0);
  });
});
