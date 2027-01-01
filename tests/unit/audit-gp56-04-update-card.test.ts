// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_STATIC_EXPORT", "true");
  vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "2.0.0");
  vi.resetModules();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const ask = () => act(async () => {
  window.dispatchEvent(new Event("online"));
});
const body = () => host.querySelector("#new-version-body")?.textContent ?? null;

describe("GP56-04: update card edge cases", () => {
  it("clears the card on server rollback even when the page started offline", async () => {
    let online = false;
    const server = { version: "2.1.0", build: "b2", highlights: [] as unknown[] };
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      if (!online) throw new Error("offline");
      return new Response(JSON.stringify(server));
    });
    const { NewVersionNotice } = await import("@/components/NewVersionNotice");
    await act(async () => root.render(createElement(NewVersionNotice)));
    expect(body()).toBeNull();

    // Comes online with newer version 2.1.0.
    online = true;
    await ask();
    expect(body()).toContain("2.1");

    // Server rolls back to 2.0.0: card must go away instead of claiming an update for 2.0.0.
    Object.assign(server, { version: "2.0.0", build: "b1" });
    await ask();
    expect(body()).toBeNull();

    // A later rebuild of 2.0.0 is still detected.
    Object.assign(server, { version: "2.0.0", build: "b3" });
    await ask();
    expect(body()).not.toBeNull();
  });

  it("ignores a second reload click before re-render and keeps the card if rollback resolves mid-click", async () => {
    const server = { version: "2.0.0", build: "b1", highlights: [] as unknown[] };
    let resolveRollback: ((r: Response) => void) | null = null;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify(server)));

    const guard = await import("@/lib/leaveGuard");
    let resolveSettled: ((ok: boolean) => void) | null = null;
    const settledSpy = vi.spyOn(guard, "designsSettled").mockImplementation(
      () => new Promise<boolean>((resolve) => { resolveSettled = resolve; }),
    );
    const { SAVE_NOW_EVENT } = await import("@/lib/useNewVersionNotice");
    let saveEvents = 0;
    const onSaveNow = () => { saveEvents += 1; };
    window.addEventListener(SAVE_NOW_EVENT, onSaveNow);

    try {
      const { NewVersionNotice } = await import("@/components/NewVersionNotice");
      await act(async () => root.render(createElement(NewVersionNotice)));
      server.build = "b2";
      await ask();
      expect(body()).not.toBeNull();

      // Start a rollback check that will resolve right after Reload is clicked, before React commits.
      fetchSpy.mockImplementationOnce(() => new Promise<Response>((resolve) => { resolveRollback = resolve; }));
      window.dispatchEvent(new Event("online"));

      const btn = host.querySelector<HTMLButtonElement>("button.primary")!;
      await act(async () => {
        // Two synchronous clicks before re-render disables the button.
        btn.click();
        btn.click();
        // Rollback response arrives immediately while save is in flight.
        resolveRollback!(new Response(JSON.stringify({ version: "2.0.0", build: "b1", highlights: [] })));
      });

      expect(saveEvents).toBe(1);
      expect(settledSpy).toHaveBeenCalledTimes(1);
      // Card must stay visible while saving even though rollback arrived synchronously.
      expect(body()).not.toBeNull();

      // Save fails -> card shows notSaved state with danger button.
      await act(async () => { resolveSettled!(false); });
      expect(host.querySelector("button.danger")).not.toBeNull();
    } finally {
      window.removeEventListener(SAVE_NOW_EVENT, onSaveNow);
    }
  });
});
