import { afterEach, describe, expect, it, vi } from "vitest";
import { writeServerBackup } from "@/lib/backupDownload";
import { CUSTOM_SHAPES_FOLDER, listServerCustomShapes, saveServerCustomShape } from "@/lib/customShapesServer";
import { fetchServerDesignFile } from "@/lib/serverDesigns";
import { registerAndWatchOfflineReady } from "@/lib/offlineReady";

describe("Audit gp7-04: network fault injection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("writeServerBackup reports HTTP status instead of SyntaxError on HTML 502 response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html><body>502 Bad Gateway</body></html>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    })));
    const writer = { add: vi.fn(), finish: vi.fn() } as unknown as Parameters<typeof writeServerBackup>[0];
    await expect(writeServerBackup(writer, "Design", () => {})).rejects.toThrow("HTTP 502");
  });

  it("writeServerBackup skips a design whose response body is cut off instead of aborting the whole backup", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("all=1")) {
        return new Response(JSON.stringify({
          projects: [
            { fileName: "broken.lyl", name: "Broken" },
            { fileName: "good.lyl", name: "Good" },
          ],
          emptyFolders: [],
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("broken.lyl")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          arrayBuffer: () => Promise.reject(new TypeError("network stream interrupted")),
        } as unknown as Response;
      }
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const added: string[] = [];
    const writer = { add: (name: string) => added.push(name), finish: vi.fn() } as unknown as Parameters<typeof writeServerBackup>[0];
    const result = await writeServerBackup(writer, "Design", () => {});
    expect(result.count).toBe(1);
    expect(result.skipped).toEqual(["Broken"]);
    expect(added).toHaveLength(1);
  });

  it("listServerCustomShapes throws clean error instead of SyntaxError when folder returns HTML", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (!url.includes("path=")) {
        return new Response(JSON.stringify({ enabled: true, folders: [{ name: CUSTOM_SHAPES_FOLDER }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("<html>captive portal</html>", { status: 200, headers: { "Content-Type": "text/html" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(listServerCustomShapes()).rejects.toThrow("Could not list the custom shapes on the server");
  });

  it("saveServerCustomShape throws clean error instead of SyntaxError when response is HTML", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("folder=")) return new Response("", { status: 409 });
      return new Response("<html>proxy error</html>", { status: 200, headers: { "Content-Type": "text/html" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(saveServerCustomShape("Bracket", new Uint8Array([1, 2]), "", "Taken")).rejects.toThrow("Could not save the shape on the server");
  });

  it("fetchServerDesignFile returns null when response body stream is cut off", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      status: 200,
      blob: () => Promise.reject(new TypeError("network error")),
    } as unknown as Response)));
    await expect(fetchServerDesignFile("", "part.lyl")).resolves.toBeNull();
  });

  it("registerAndWatchOfflineReady does not reject when container.ready rejects", async () => {
    const onReady = vi.fn();
    await expect(registerAndWatchOfflineReady({
      getRegistration: async () => undefined,
      register: async () => ({}),
      ready: Promise.reject(new Error("SW activation failed")),
    }, onReady)).resolves.toBeUndefined();
    expect(onReady).not.toHaveBeenCalled();
  });
});
