import { describe, expect, it } from "vitest";
import { viewTransfer } from "@/lib/geometryTransfer";

// Antigravity full check 04.12.2026, 2.4: a file's bytes and a face read's positions go back to the page handed over.
describe("the buffers an answer of the geometry worker hands over", () => {
  it("takes a typed array that spans its whole buffer, in the answer or its objects", () => {
    const positions = new Float64Array(9);
    const bytes = new Uint8Array(16);
    expect(viewTransfer(positions)).toEqual([positions.buffer]);
    expect(viewTransfer({ file: { bytes, name: "a.3mf" }, count: 3 })).toEqual([bytes.buffer]);
  });

  it("leaves a part of a larger buffer, one already listed, an empty one and lists alone", () => {
    const whole = new Float32Array(12);
    const part = new Float32Array(whole.buffer, 16, 4);
    const listed = new Uint8Array(8);
    expect(viewTransfer({ part, listed, empty: new Uint8Array(0), list: [new Uint8Array(4)] }, [listed.buffer])).toEqual([]);
  });

  it("names a buffer once when two views span it", () => {
    const bytes = new Uint8Array(8);
    expect(viewTransfer({ a: bytes, b: new DataView(bytes.buffer) })).toEqual([bytes.buffer]);
  });
});
