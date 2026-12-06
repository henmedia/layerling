import { describe, expect, it } from "vitest";
import { registerAndWatchOfflineReady, type OfflineContainer } from "@/lib/offlineReady";

function container(options: { hadActive: boolean; registerFails?: boolean; ready?: Promise<unknown> }): OfflineContainer & { registered: string[] } {
  const registered: string[] = [];
  return {
    registered,
    getRegistration: async () => (options.hadActive ? { active: {} } : undefined),
    register: async (url: string) => {
      if (options.registerFails) throw new Error("blocked");
      registered.push(url);
      return {};
    },
    ready: options.ready ?? Promise.resolve({}),
  };
}

describe("offline ready notice (Discussion #139)", () => {
  it("announces the first offline copy once the worker is active", async () => {
    const fake = container({ hadActive: false });
    let shown = 0;
    await registerAndWatchOfflineReady(fake, () => shown++);
    expect(fake.registered).toEqual(["/sw.js"]);
    expect(shown).toBe(1);
  });

  it("keeps quiet when a copy was already there (later visits and updates)", async () => {
    const fake = container({ hadActive: true });
    let shown = 0;
    await registerAndWatchOfflineReady(fake, () => shown++);
    expect(fake.registered).toEqual(["/sw.js"]);
    expect(shown).toBe(0);
  });

  it("keeps quiet when the service worker cannot be registered", async () => {
    let shown = 0;
    await registerAndWatchOfflineReady(container({ hadActive: false, registerFails: true }), () => shown++);
    expect(shown).toBe(0);
  });

  it("waits until the copy is complete before announcing it", async () => {
    let finish: (value: unknown) => void = () => {};
    const ready = new Promise((resolve) => {
      finish = resolve;
    });
    let shown = 0;
    const done = registerAndWatchOfflineReady(container({ hadActive: false, ready }), () => shown++);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shown).toBe(0);
    finish({});
    await done;
    expect(shown).toBe(1);
  });
});
