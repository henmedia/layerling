import { describe, expect, it } from "vitest";
import { cadFaceHighlightColor, cadFaceHighlightPositions, cadTriangleFaces } from "@/lib/cadFacePick";

describe("which CAD face a triangle of the tessellation belongs to", () => {
  it("reads the kernel's face groups, counted in index entries, by the faces' hashes", () => {
    // Two faces of two triangles each and one of one triangle; the kernel lists the groups in another order.
    const groups = [0, 6, 300, 6, 3, 100, 9, 6, 200];
    expect([...cadTriangleFaces(groups, [100, 200, 300], 5)]).toEqual([2, 2, 0, 1, 1]);
  });

  it("keeps faces apart that share a hash, and marks triangles of an unknown face", () => {
    const groups = [0, 3, 7, 3, 3, 7, 6, 3, 9];
    expect([...cadTriangleFaces(groups, [7, 7], 4)]).toEqual([0, 1, -1, -1]);
  });
});

describe("the highlight of picked CAD faces", () => {
  // A unit square in the XY plane as two triangles, face 0 and face 1.
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  const indices = new Uint32Array([0, 1, 2, 0, 2, 3]);
  const triangleFaces = new Int32Array([0, 1]);

  it("copies the corners of the picked faces' triangles, three per triangle", () => {
    expect([...cadFaceHighlightPositions(positions, indices, triangleFaces, [1])]).toEqual([0, 0, 0, 1, 1, 0, 0, 1, 0]);
    expect(cadFaceHighlightPositions(positions, indices, triangleFaces, [0, 1])).toHaveLength(18);
  });

  it("is empty when nothing is picked", () => {
    expect(cadFaceHighlightPositions(positions, indices, triangleFaces, [])).toHaveLength(0);
  });
});

describe("the colour picked faces are lit in (Discussion #1705)", () => {
  it("keeps the editor's blue on a body that is not blue", () => {
    expect(cadFaceHighlightColor("#e8590c", "light").color).toBe("#079bc6");
    expect(cadFaceHighlightColor("#2f9e44", "dark").color).toBe("#69d9ff");
    expect(cadFaceHighlightColor("#adb5bd", "light").color).toBe("#079bc6");
    expect(cadFaceHighlightColor(undefined, "light").color).toBe("#079bc6");
    expect(cadFaceHighlightColor("no colour", "light").color).toBe("#079bc6");
  });

  it("turns orange on a blue or cyan body, such as an import in its default colour", () => {
    expect(cadFaceHighlightColor("#0098c7", "light").color).toBe("#f06a00");
    expect(cadFaceHighlightColor("#1c7ed6", "dark").color).toBe("#ffb02e");
    expect(cadFaceHighlightColor("#0af", "light").color).toBe("#f06a00");
    expect(cadFaceHighlightColor("#0098c7ff", "light").color).toBe("#f06a00");
    // Laid on more strongly than the blue, so it does not turn muddy over the body's blue.
    expect(cadFaceHighlightColor("#0098c7", "light").picked).toBeGreaterThan(cadFaceHighlightColor("#e8590c", "light").picked);
  });
});
