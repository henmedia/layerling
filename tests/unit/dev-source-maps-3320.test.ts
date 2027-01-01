import { afterEach, describe, expect, it, vi } from "vitest";

// #3320: with the source maps `next dev` ran out of memory on a laptop with 8 GB before the first page.
class EvalSourceMapDevToolPlugin {}
class OtherPlugin {}
class DefinePlugin {
  constructor(readonly definitions: unknown) {}
}

async function configOf(dev: boolean, maps?: string) {
  vi.resetModules();
  vi.stubEnv("LAYERLING_DEV_SOURCE_MAPS", maps);
  const { default: nextConfig } = await import("../../apps/web/next.config");
  const config = { plugins: [new EvalSourceMapDevToolPlugin(), new OtherPlugin()], module: { rules: [] }, cache: { type: "filesystem", version: "next" } };
  return nextConfig.webpack!(config, { dev, isServer: false, webpack: { DefinePlugin } } as never);
}

async function pluginsOf(dev: boolean, maps?: string) {
  return (await configOf(dev, maps)).plugins.map((plugin: object) => plugin.constructor.name);
}

describe("source maps of the development server", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("leaves them out, and keeps every other plugin", async () => {
    expect(await pluginsOf(true)).toEqual(["OtherPlugin", "DefinePlugin"]);
  });

  it("writes them when asked for", async () => {
    expect(await pluginsOf(true, "1")).toContain("EvalSourceMapDevToolPlugin");
  });

  it("keeps the modules with maps and those without apart in the cache", async () => {
    expect((await configOf(true, "1")).cache.version).not.toBe((await configOf(true)).cache.version);
  });

  it("leaves a production build as it was", async () => {
    expect(await pluginsOf(false)).toContain("EvalSourceMapDevToolPlugin");
    expect((await configOf(false)).cache.version).toBe("next");
  });

  it("still finds the plugin under the name Next.js gives it", async () => {
    const plugin = await import("next/dist/build/webpack/plugins/eval-source-map-dev-tool-plugin.js" as string);
    const found = plugin.default?.default ?? plugin.default;
    expect(found.name).toBe("EvalSourceMapDevToolPlugin");
  });
});
