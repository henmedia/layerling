// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const server = { version: "1.219.0", build: "b1", highlights: [] as unknown[] };
let root: Root;
let host: HTMLElement;

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_STATIC_EXPORT", "true");
  vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.219.0");
  vi.resetModules();
  Object.assign(server, { version: "1.219.0", build: "b1", highlights: [] });
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify(server)));
  const { NewVersionNotice } = await import("@/components/NewVersionNotice");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root.render(createElement(NewVersionNotice)));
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

describe("the update card when the version number did not change (#3328)", () => {
  it("says the version was improved instead of naming the same number twice", async () => {
    expect(body()).toBeNull();
    server.build = "b2";
    await ask();
    expect(body()).toBe(t("newVersion.bodySameVersion", { version: "1.219.0" }));
    expect(body()!.split("1.219.0")).toHaveLength(2);
  });

  it("keeps asking, so a page left open names the newest version and its news", async () => {
    server.build = "b2";
    await ask();
    Object.assign(server, { version: "2.0.0", build: "b3", highlights: [{ version: "2.0.0", title: { en: "Tyre and Rim", de: "Reifen und Felge" } }] });
    await ask();
    expect(body()).toContain("1.219.0");
    expect(body()).toContain("2.0");
    expect(host.querySelectorAll("li")).toHaveLength(1);
  });

  it("ignores an answer that arrives after a newer one", async () => {
    let late: ((response: Response) => void) | null = null;
    vi.mocked(globalThis.fetch).mockImplementationOnce(() => new Promise((resolve) => { late = resolve; }));
    await ask();
    Object.assign(server, { version: "2.0.0", build: "b3" });
    await ask();
    expect(body()).toContain("2.0");
    await act(async () => late!(new Response(JSON.stringify({ version: "1.219.0", build: "b2", highlights: [] }))));
    expect(body()).toContain("2.0");
  });

  it("takes the card away when the server goes back to the build this page runs, and offers the next one", async () => {
    server.build = "b2";
    await ask();
    expect(body()).not.toBeNull();
    server.build = "b1";
    await ask();
    expect(body()).toBeNull();
    server.build = "b4";
    await ask();
    expect(body()).not.toBeNull();
  });

  it("keeps the card after a click on Reload whose save did not get through, and takes it away once it did", async () => {
    vi.useFakeTimers();
    try {
      const guard = await import("@/lib/leaveGuard");
      vi.spyOn(guard, "designsSettled").mockResolvedValue(false);
      const saves = vi.spyOn(guard, "designSaveState").mockReturnValue({ saving: false, unsaved: true } as ReturnType<typeof guard.designSaveState>);
      server.build = "b2";
      await ask();
      await act(async () => host.querySelector<HTMLButtonElement>("button.primary")!.click());
      expect(host.querySelector("button.danger")).not.toBeNull();
      server.build = "b1";
      await ask();
      expect(host.querySelector("button.danger")).not.toBeNull();
      saves.mockReturnValue({ saving: false, unsaved: false } as ReturnType<typeof guard.designSaveState>);
      await act(async () => vi.advanceTimersByTime(1100));
      await ask();
      expect(body()).toBeNull();
      server.build = "b4";
      await ask();
      expect(host.querySelector("button.primary")).not.toBeNull();
      expect(host.querySelector("button.danger")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not bring a card put off with Later back because the server changed again", async () => {
    server.build = "b2";
    await ask();
    act(() => host.querySelector<HTMLButtonElement>("button.secondary")!.click());
    server.build = "b3";
    await ask();
    expect(body()).toBeNull();
  });
});
