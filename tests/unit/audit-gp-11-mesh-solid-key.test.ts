import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function hashBits(bits: Uint32Array, indices: ArrayLike<number>, posLen: number) {
  let first = 0x811c9dc5;
  let second = 0x9747b28c;
  for (let index = 0; index < bits.length; index += 1) {
    first = Math.imul(first ^ bits[index], 0x01000193);
    second = Math.imul(second ^ bits[index], 0x85ebca6b);
  }
  for (let index = 0; index < indices.length; index += 1) {
    first = Math.imul(first ^ indices[index], 0x01000193);
    second = Math.imul(second ^ indices[index], 0x85ebca6b);
  }
  return `${posLen}:${indices.length}:${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

function oldMeshSolidKey(positions: Float32Array | number[], indices: Uint32Array | number[]) {
  const bits = new Uint32Array(new Float32Array(positions).buffer);
  return hashBits(bits, indices, positions.length);
}

function newMeshSolidKey(positions: Float32Array | number[], indices: Uint32Array | number[]) {
  const bits = positions instanceof Float32Array
    ? new Uint32Array(positions.buffer, positions.byteOffset, positions.length)
    : new Uint32Array(new Float32Array(positions).buffer);
  return hashBits(bits, indices, positions.length);
}

describe("Audit gp-11: cadModifier.worker meshSolidKey zero-copy Float32Array view", () => {
  it("uses zero-copy Uint32Array view in cadModifier.worker.ts", () => {
    const source = readFileSync(path.resolve("apps/web/src/workers/cadModifier.worker.ts"), "utf8");
    expect(source).toContain("part.positions instanceof Float32Array");
    expect(source).toContain("new Uint32Array(part.positions.buffer, part.positions.byteOffset, part.positions.length)");
  });

  it("produces identical keys for Float32Array, subarray with byteOffset, and number[]", () => {
    const backing = new Float32Array(30);
    for (let i = 0; i < backing.length; i += 1) backing[i] = Math.sin(i * 1.37) * 100 - 50;
    backing[3] = -0;
    backing[4] = 0;
    const indices = new Uint32Array([0, 1, 2, 2, 3, 0]);

    expect(newMeshSolidKey(backing, indices)).toBe(oldMeshSolidKey(backing, indices));
    const sub = backing.subarray(3, 21);
    expect(sub.byteOffset).toBe(12);
    expect(newMeshSolidKey(sub, indices)).toBe(oldMeshSolidKey(sub, indices));
    const plain = Array.from(sub);
    expect(newMeshSolidKey(plain, indices)).toBe(oldMeshSolidKey(plain, indices));
  });
});
