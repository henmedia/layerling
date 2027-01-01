import { AsyncZipDeflate, strToU8, unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { boundedProjectZip, forgetDeflatedProjectEntries, PROJECT_ZIP_PIECE_BYTES } from "@/lib/boundedProjectZip";

/** Text that does not compress to nothing, so a piece's deflate reaches over its end. */
function text(length: number) {
  let seed = 7;
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    seed = (Math.imul(seed, 48271) >>> 0) % 2147483647;
    out[i] = 97 + (seed % 17);
  }
  return out;
}

describe("a large file of a project goes to the worker in pieces (Discussion #3224)", () => {
  for (const length of [PROJECT_ZIP_PIECE_BYTES, PROJECT_ZIP_PIECE_BYTES + 1, 3 * PROJECT_ZIP_PIECE_BYTES, 3 * PROJECT_ZIP_PIECE_BYTES + 12345]) {
    it(`${length} bytes come back as they were, whole and lazy, and the caller keeps its bytes`, async () => {
      forgetDeflatedProjectEntries();
      const whole = text(length);
      const lazy = text(length);
      const packed = await boundedProjectZip({ "a.json": whole, "b.json": { byteLength: length, read: () => lazy.slice() }, "c.txt": strToU8("small") }, 1);
      const files = unzipSync(packed);
      expect(files["a.json"]).toEqual(whole);
      expect(files["b.json"]).toEqual(lazy);
      expect(whole.byteLength).toBe(length);
    });
  }

  it("hands the worker pieces and gives the page a turn between two of them", async () => {
    forgetDeflatedProjectEntries();
    let turns = 0;
    let running = true;
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      turns += 1;
      if (running) channel.port2.postMessage(null);
    };
    channel.port2.postMessage(null);
    const pushes: { length: number; turns: number }[] = [];
    const push = AsyncZipDeflate.prototype.push;
    const spy = vi.spyOn(AsyncZipDeflate.prototype, "push").mockImplementation(function (this: AsyncZipDeflate, chunk, final) {
      pushes.push({ length: chunk.length, turns });
      push.call(this, chunk, final);
    });
    try {
      await boundedProjectZip({ "a.json": text(4 * PROJECT_ZIP_PIECE_BYTES + 5) }, 1);
    } finally {
      running = false;
      channel.port1.close();
      spy.mockRestore();
    }
    expect(pushes.map((piece) => piece.length)).toEqual([...Array(4).fill(PROJECT_ZIP_PIECE_BYTES), 5]);
    for (let i = 1; i < pushes.length; i += 1) expect(pushes[i].turns).toBeGreaterThan(pushes[i - 1].turns);
  });
});
