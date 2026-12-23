import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Hex } from "@/lib/projectAssets";

describe("Audit gp33-17: sha256Hex avoids redundant buffer copy and handles SharedArrayBuffer", () => {
  afterEach(() => vi.restoreAllMocks());

  it("hashes a plain ArrayBuffer-backed Uint8Array and subarray without copying via buffer.slice", async () => {
    const backing = new ArrayBuffer(4096);
    const full = new Uint8Array(backing);
    for (let i = 0; i < full.length; i += 1) full[i] = (i * 73 + 19) & 0xff;
    const sub = full.subarray(137, 2501);

    const sliceSpy = vi.spyOn(backing, "slice");
    const fullHash = await sha256Hex(full);
    const subHash = await sha256Hex(sub);

    expect(sliceSpy).not.toHaveBeenCalled();
    expect(fullHash).toBe(createHash("sha256").update(full).digest("hex"));
    expect(subHash).toBe(createHash("sha256").update(sub).digest("hex"));
  });

  it("hashes a SharedArrayBuffer-backed Uint8Array (and subarray) without throwing", async () => {
    const sab = new SharedArrayBuffer(512);
    const view = new Uint8Array(sab);
    for (let i = 0; i < view.length; i += 1) view[i] = (i * 29 + 7) & 0xff;
    const sub = view.subarray(33, 300);

    await expect(sha256Hex(view)).resolves.toBe(createHash("sha256").update(view).digest("hex"));
    await expect(sha256Hex(sub)).resolves.toBe(createHash("sha256").update(sub).digest("hex"));
  });

  it("matches Node SHA-256 bit-for-bit across empty, full, and sliced buffers", async () => {
    const cases: Uint8Array[] = [new Uint8Array(0)];
    for (let i = 0; i < 64; i += 1) {
      const len = i * 67 + 1;
      const buf = new Uint8Array(len + 32);
      for (let j = 0; j < buf.length; j += 1) buf[j] = (j * 131 + i * 17) & 0xff;
      cases.push(i % 2 === 0 ? buf : buf.subarray(11, 11 + len));
    }
    let diffs = 0;
    for (const sample of cases) {
      const actual = await sha256Hex(sample);
      const expected = createHash("sha256").update(sample).digest("hex");
      if (actual !== expected) diffs += 1;
    }
    expect(diffs).toBe(0);
  });
});
