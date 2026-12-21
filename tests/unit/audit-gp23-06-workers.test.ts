import { zipSync, strToU8 } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isBuildMessage } from "@/lib/buildStamp";

type PostedEntry = { message: unknown; transfer?: unknown };

function installMockWorkerSelf() {
  const posted: PostedEntry[] = [];
  const mockSelf = {
    onmessage: null as ((event: MessageEvent) => void) | null,
    postMessage: (message: unknown, transfer?: unknown) => {
      posted.push({ message, transfer });
    },
  };
  vi.stubGlobal("self", mockSelf);
  return { mockSelf, posted };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audit gp23-06: worker entrypoints", () => {
  it("designContent.worker posts build stamp, strips thumbnail/timestamps from ZIP, passes raw bytes, and catches errors", async () => {
    const { mockSelf, posted } = installMockWorkerSelf();
    await import("@/workers/designContent.worker");

    expect(posted.length).toBe(1);
    expect(isBuildMessage(posted[0].message)).toBe(true);
    expect(typeof mockSelf.onmessage).toBe("function");

    // Two ZIPs differing only by thumbnail.png and metadata timestamps produce identical content buffers.
    const makeZip = (modifiedAt: string, thumb: number) =>
      zipSync({
        "design.json": strToU8(JSON.stringify({ shapes: [{ id: "a" }], metadata: { createdAt: "2026-01-01", modifiedAt } })),
        "thumbnail.png": new Uint8Array([thumb, thumb + 1]),
      });
    mockSelf.onmessage!({ data: { bytes: makeZip("2026-01-01T00:00:00Z", 1) } } as MessageEvent);
    mockSelf.onmessage!({ data: { bytes: makeZip("2026-12-20T12:00:00Z", 9) } } as MessageEvent);

    const first = posted[1].message as { content: Uint8Array };
    const second = posted[2].message as { content: Uint8Array };
    expect(first.content).toBeInstanceOf(Uint8Array);
    expect(Array.from(first.content)).toEqual(Array.from(second.content));
    expect(posted[1].transfer).toEqual([first.content.buffer]);

    // Non-ZIP raw bytes pass through unchanged.
    const raw = new Uint8Array([10, 20, 30, 40]);
    mockSelf.onmessage!({ data: { bytes: raw } } as MessageEvent);
    const third = posted[3].message as { content: Uint8Array };
    expect(Array.from(third.content)).toEqual([10, 20, 30, 40]);
    expect(posted[3].transfer).toEqual([third.content.buffer]);

    // Malformed message posts { content: null } instead of crashing.
    mockSelf.onmessage!({ data: null } as MessageEvent);
    expect(posted[4].message).toEqual({ content: null });
  });

  it("makeExactOffer.worker posts build stamp, evaluates mesh positions, and returns fits:false on malformed input", async () => {
    const { mockSelf, posted } = installMockWorkerSelf();
    await import("@/workers/makeExactOffer.worker");

    expect(posted.length).toBe(1);
    expect(isBuildMessage(posted[0].message)).toBe(true);
    expect(typeof mockSelf.onmessage).toBe("function");

    // A 12-triangle box has too few triangles per face (6 regions * 20 > 12), so fits is false.
    const box = new Float32Array([
      0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0,
      0, 0, 10, 10, 10, 10, 10, 0, 10, 0, 0, 10, 0, 10, 10, 10, 10, 10,
      0, 0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10,
      10, 0, 0, 10, 10, 10, 10, 10, 0, 10, 0, 0, 10, 0, 10, 10, 10, 10,
      0, 0, 0, 0, 0, 10, 10, 0, 10, 0, 0, 0, 10, 0, 10, 10, 0, 0,
      0, 10, 0, 10, 10, 10, 0, 10, 10, 0, 10, 0, 10, 10, 0, 10, 10, 10,
    ]);
    mockSelf.onmessage!({ data: { positions: box } } as MessageEvent);
    expect(posted[1].message).toEqual({ fits: false });

    // Malformed message catches error and posts { fits: false }.
    mockSelf.onmessage!({ data: null } as MessageEvent);
    expect(posted[2].message).toEqual({ fits: false });
  });

  it("surfaceTexture.worker posts build stamp, echoes requestId with distinct transfer buffers, and catches errors", async () => {
    const { mockSelf, posted } = installMockWorkerSelf();
    await import("@/workers/surfaceTexture.worker");

    expect(posted.length).toBe(1);
    expect(isBuildMessage(posted[0].message)).toBe(true);
    expect(typeof mockSelf.onmessage).toBe("function");

    // Simple 12-triangle box mesh (10x10x10) with grooves texture.
    const box = new Float64Array([
      0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0,
      0, 0, 10, 10, 10, 10, 10, 0, 10, 0, 0, 10, 0, 10, 10, 10, 10, 10,
      0, 0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10,
      10, 0, 0, 10, 10, 10, 10, 10, 0, 10, 0, 0, 10, 0, 10, 10, 10, 10,
      0, 0, 0, 0, 0, 10, 10, 0, 10, 0, 0, 0, 10, 0, 10, 10, 0, 0,
      0, 10, 0, 10, 10, 10, 0, 10, 10, 0, 10, 0, 10, 10, 0, 10, 10, 10,
    ]);
    mockSelf.onmessage!({
      data: {
        requestId: 42,
        positions: box,
        settings: { pattern: "grooves", depth: 0.4, spacing: 2, angle: 0, detail: "coarse", direction: "inward", projection: "auto", profile: "round" },
        maxTriangles: 50_000,
      },
    } as MessageEvent);

    const response = posted[1].message as { requestId: number; positions: Float64Array; stats: unknown; fill: Float64Array | null; part: Float64Array | null };
    expect(response.requestId).toBe(42);
    expect(response.positions).toBeInstanceOf(Float64Array);
    expect(response.positions.length).toBeGreaterThan(0);
    const transfer = (posted[1].transfer as { transfer: ArrayBuffer[] }).transfer;
    expect(transfer).toContain(response.positions.buffer);
    expect(new Set(transfer).size).toBe(transfer.length);

    // Invalid positions triggers catch branch with matching requestId and error message.
    mockSelf.onmessage!({
      data: {
        requestId: 43,
        positions: null,
        settings: {},
      },
    } as MessageEvent);
    const errResp = posted[2].message as { requestId: number; error: string };
    expect(errResp.requestId).toBe(43);
    expect(typeof errResp.error).toBe("string");
    expect(errResp.error.length).toBeGreaterThan(0);
  });
});
