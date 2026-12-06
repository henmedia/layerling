import { strToU8, zipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { designContentOf } from "@/lib/fileBackupRules";
import { designContentOffThread } from "@/lib/designContentOffThread";

/**
 * Antigravity round 21, point 18: a backup's design content is read in a worker, so the page is not held up while a
 * large package is unpacked. The hash must stay what it was, or every design would get one more backup.
 */

function lylPackage(seed: number, size: number) {
  const mesh = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) mesh[i] = (i * 31 + seed) % 251;
  return zipSync({
    "project.json": strToU8(JSON.stringify({ metadata: { name: `design ${seed}`, createdAt: 1 + seed, modifiedAt: 2 + seed }, shapes: [{ id: `s${seed}` }] })),
    "assets/mesh.bin": mesh,
    "thumbnail.png": new Uint8Array([137, 80, 78, 71, seed]),
  });
}

/** A Worker as the browser gives one: the worker's code (here the same function) runs on a structured copy of the message. */
class FakeWorker {
  static build = "";
  static made = 0;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.made += 1;
    queueMicrotask(() => this.onmessage?.({ data: { type: "build", build: FakeWorker.build } } as MessageEvent<unknown>));
  }
  postMessage(message: { bytes: Uint8Array }) {
    const copy = structuredClone(message);
    setTimeout(() => this.onmessage?.({ data: { content: designContentOf(copy.bytes) } } as MessageEvent<unknown>), 0);
  }
  terminate() {
    this.terminated = true;
  }
}

const hex = async (bytes: Uint8Array) => Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");

describe("the design content of a backup, read off the page (Antigravity round 21)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeWorker.build = "";
  });

  it("gives the same bytes and hash as on the page, for packages and for a design that is no ZIP", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const inputs = [lylPackage(1, 10), lylPackage(2, 200_000), lylPackage(3, 1_500_000), strToU8('{"old":"json design"}')];
    for (const bytes of inputs) {
      const before = bytes.slice();
      const off = await designContentOffThread(bytes);
      expect(await hex(off)).toBe(await hex(designContentOf(bytes)));
      // The caller still stores the bytes it handed in.
      expect(bytes).toEqual(before);
    }
  });

  it("runs on the page where there is no worker, or one of another build", async () => {
    const bytes = lylPackage(4, 1000);
    expect(await hex(await designContentOffThread(bytes))).toBe(await hex(designContentOf(bytes)));
    vi.stubGlobal("Worker", FakeWorker);
    FakeWorker.build = "another-build";
    vi.stubEnv("NEXT_PUBLIC_BUILD_ID", "this-build");
    expect(await hex(await designContentOffThread(bytes))).toBe(await hex(designContentOf(bytes)));
  });
});
