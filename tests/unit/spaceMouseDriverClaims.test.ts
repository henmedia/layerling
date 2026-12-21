// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * When 3DxWare has the 3D mouse to itself (Issue #2257): ticked and connected, or ticked and still being looked for the
 * first time. Ticked but not found, the page reads the mouse itself again, so a mouse in Firefox or Safari (ticked from the
 * start) still works without 3DxWare; a later look while it is missing does not take the mouse away again.
 */
describe("3DxWare has the 3D mouse only while it is there", () => {
  let answer: { resolve: (value: Response) => void; reject: (reason: unknown) => void };
  let connection: typeof import("@/lib/spaceMouseConnection");

  const look = () => new Promise<Response>((resolve, reject) => { answer = { resolve, reject }; });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(async () => {
    vi.resetModules();
    window.localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(look));
    connection = await import("@/lib/spaceMouseConnection");
  });

  afterEach(() => {
    connection.setSpaceMouseDriverSettings({ enabled: false });
    vi.unstubAllGlobals();
  });

  it("has it while the first look is under way, so the two never move the view at once", () => {
    connection.setSpaceMouseDriverSettings({ enabled: true });
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
  });

  it("lets it go when 3DxWare is not found, and keeps it let go while it looks again", async () => {
    connection.setSpaceMouseDriverSettings({ enabled: true });
    answer.reject(new TypeError("Failed to fetch"));
    await settle();
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);
    connection.retrySpaceMouseDriver();
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);
    answer.resolve(new Response("", { status: 404 }));
    await settle();
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);
  });

  it("never has it while the box is unticked", () => {
    connection.setSpaceMouseDriverSettings({ enabled: false });
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);
  });

  it("has it again on the first look after the box is ticked anew", async () => {
    connection.setSpaceMouseDriverSettings({ enabled: true });
    answer.reject(new TypeError("Failed to fetch"));
    await settle();
    connection.setSpaceMouseDriverSettings({ enabled: false });
    connection.setSpaceMouseDriverSettings({ enabled: true });
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
  });

  it("has it when the box is ticked again while the look before is still out", () => {
    connection.setSpaceMouseDriverSettings({ enabled: true });
    connection.setSpaceMouseDriverSettings({ enabled: false });
    connection.setSpaceMouseDriverSettings({ enabled: true });
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
  });
});
