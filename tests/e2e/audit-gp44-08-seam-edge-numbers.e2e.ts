import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { expect, it } from "vitest";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

/** A cylinder whose last corner of each ring lies 2e-6 mm beside the first, across a line of the welding grid. */
function straddlingCylinder(): number[] {
  const [radius, seam, segments, height] = [10.000049, 2e-6, 24, 20];
  const at = (i: number, y: number) => {
    if (i === segments) return [radius + seam, y, seam];
    const angle = (i / segments) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  };
  const soup: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const [b0, b1, t0, t1] = [at(i, 0), at(i + 1, 0), at(i, height), at(i + 1, height)];
    for (const corner of [b0, t0, t1, b0, t1, b1, [0, 0, 0], b0, b1, [0, height, 0], t1, t0]) soup.push(...corner);
  }
  return soup;
}

it("Make exact closes a seam across the grid, the edge tool leaves it to its sewing and keeps the edge numbers", async () => {
  const cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  const soup = straddlingCylinder();
  expect(exactSolidFromMesh(cad, soup, undefined, { budgetMs: 20_000, requireCurved: true })).toBeNull();
  const exact = exactSolidFromMesh(cad, soup, undefined, { budgetMs: 20_000, freeNumbers: true });
  expect(exact).not.toBeNull();
  expect(cad.getSubShapes(exact!.solid, "face")).toHaveLength(3);
}, 60_000);
