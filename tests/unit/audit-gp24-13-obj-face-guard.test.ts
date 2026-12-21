import { describe, expect, it } from "vitest";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";

describe("Audit gp24-13: OBJ repeated-vertex face guard counts distinct face vertices", () => {
  it("skips a face repeating 3 vertices even when the file has many other vertices", () => {
    const lines: string[] = ["v 0 0 0", "v 10 0 0", "v 0 10 0", "v 0 0 10"];
    // Pad the file with 10,000 other vertices so refs.length <= 3 * vertexCount.
    for (let i = 4; i < 10_000; i += 1) lines.push("v 0 0 0");
    const repeated = Array.from({ length: 6_000 }, (_, i) => String((i % 3) + 1)).join(" ");
    lines.push(`f ${repeated}`);
    lines.push("f 1 2 4");

    const started = performance.now();
    const shape = importedShapeFromObj("padded-repeat.obj", lines.join("\n"));
    const elapsed = performance.now() - started;

    expect(shape.importedMesh?.triangleCount).toBe(1);
    expect(elapsed).toBeLessThan(1000);
  });

  it("still triangulates valid high-vertex polygons and bridged-hole polygons identically", () => {
    // 20,000 distinct vertices on a circle: distinct === refs.length.
    const count = 4_000;
    const ring = Array.from({ length: count }, (_, i) => `v ${50 * Math.cos((i / count) * 2 * Math.PI)} ${50 * Math.sin((i / count) * 2 * Math.PI)} 0`);
    const { shapes } = importedShapesFromObj("ring.obj", [...ring, `f ${ring.map((_, i) => i + 1).join(" ")}`].join("\n"));
    expect(shapes[0].importedMesh?.triangleCount).toBeGreaterThan(count - 50);

    // Small bridged polygon with a square hole (bridge repeats 2 vertices once).
    const bridged = [
      "v 0 0 0", "v 20 0 0", "v 20 20 0", "v 0 20 0",
      "v 5 5 0", "v 5 15 0", "v 15 15 0", "v 15 5 0",
      "f 1 2 3 4 1 5 6 7 8 5",
    ].join("\n");
    const hole = importedShapeFromObj("bridged.obj", bridged);
    expect(hole.importedMesh?.triangleCount).toBe(8);
  });
});
