import { describe, expect, it } from "vitest";
import { singleOpening } from "../../scripts/layerling-mcp-open.mjs";

describe("the MCP server opens one editor tab for calls that come in side by side (Antigravity round 21)", () => {
  it("lets calls made while a tab is being opened share it, and opens again once that is done", async () => {
    let opened = 0;
    let finish: (value: { editors: number[] }) => void = () => {};
    const once = singleOpening(() => {
      opened += 1;
      return new Promise<{ editors: number[] }>((resolve) => {
        finish = resolve;
      });
    });
    const first = once();
    const second = once();
    const third = once();
    await Promise.resolve();
    expect(opened).toBe(1);
    finish({ editors: [1] });
    expect(await first).toEqual({ editors: [1] });
    expect(await second).toBe(await first);
    expect(await third).toBe(await first);
    // Later, with no editor open again, a call opens a new one.
    const later = once();
    await Promise.resolve();
    expect(opened).toBe(2);
    finish({ editors: [2] });
    expect(await later).toEqual({ editors: [2] });
  });

  it("lets a failed opening be tried again", async () => {
    let tries = 0;
    const once = singleOpening(async () => {
      tries += 1;
      if (tries === 1) throw new Error("did not connect");
      return { editors: [3] };
    });
    await expect(once()).rejects.toThrow("did not connect");
    await expect(once()).resolves.toEqual({ editors: [3] });
  });
});
