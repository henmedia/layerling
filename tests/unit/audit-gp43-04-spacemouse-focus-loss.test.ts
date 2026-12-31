// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NavlibModel } from "@/lib/navlib";

const update = vi.fn(async (_values: unknown) => undefined);
let ready: (() => void) | null = null;
vi.mock("@/lib/navlib", async (original) => ({
  ...(await original<typeof import("@/lib/navlib")>()),
  NavlibSession: class {
    ready = true;
    update = update;
    constructor(_name: string, _url: string, events: { ready: () => void }) { ready = events.ready; }
    handle() {}
    close() {}
  },
}));

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("the 3D mouse through 3DxWare when the window loses the focus", () => {
  it("takes back the pivot ball and ends the motion, as 3DxWare may not report its end", async () => {
    const focused = vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.stubGlobal("WebSocket", class { static OPEN = 1; readyState = 1; onmessage = null; onclose = null; send() {} close() {} });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));
    const connection = await import("@/lib/spaceMouseConnection");
    const write = vi.fn((_property: string, _value: unknown) => true);
    connection.registerSpaceMouseDriverView({ read: () => undefined, write } as unknown as NavlibModel);
    connection.setSpaceMouseDriverSettings({ enabled: true });
    connection.startSpaceMouseDriver();
    await vi.waitFor(() => expect(ready).not.toBeNull());
    ready!();
    expect(update).toHaveBeenLastCalledWith({ focus: true });
    write.mockClear();
    window.dispatchEvent(new Event("focus"));
    expect(write).not.toHaveBeenCalled();
    focused.mockReturnValue(false);
    window.dispatchEvent(new Event("blur"));
    expect(write.mock.calls).toEqual([["pivot.visible", false], ["motion", false]]);
    expect(update).toHaveBeenLastCalledWith({ focus: false });
    connection.setSpaceMouseDriverSettings({ enabled: false });
  });
});
