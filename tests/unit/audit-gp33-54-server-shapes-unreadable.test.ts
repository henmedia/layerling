import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { serverCustomShapesBackupEntries } from "@/lib/backupDownload";
import { listServerCustomShapes } from "@/lib/customShapesServer";

/*
 * "Back up all" on the server's tab: when the custom shapes of the server could not be read at all, the ZIP went out
 * without them and nothing was said (gp33-42, open).
 */
const answer = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const store = { enabled: true, projects: [], folders: [{ name: "Custom shapes" }] };

/** The server's answers to the list of its top folder and of the folder with the custom shapes. */
function serverWith(root: () => Response, shapes: () => Response) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (String(url).includes("path=") ? shapes() : root())));
}

describe("Audit gp33-54: the server's custom shapes that cannot be read at all are missing, not absent", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each<[string, () => Response, () => Response]>([
    ["the server cannot be reached", () => { throw new TypeError("Failed to fetch"); }, () => answer({})],
    ["the server answers with an error", () => answer({ error: "disk" }, 500), () => answer({})],
    // What store.php and the route of the server really answer with.
    ["the store answers that it cannot read its folder", () => answer({ enabled: true, projects: [], error: "disk" }, 500), () => answer({})],
    ["something in between answers", () => answer("<html>Bad gateway</html>", 502), () => answer({})],
    ["the folder of the shapes cannot be listed", () => answer(store), () => answer({ error: "disk" }, 500)],
  ])("throws when %s", async (_, root, shapes) => {
    serverWith(root, shapes);
    await expect(serverCustomShapesBackupEntries()).rejects.toThrow();
  });

  it("gives the custom shapes panel the server's own words, and still says nothing of a server without a store", async () => {
    serverWith(() => answer({ enabled: true, projects: [], error: "The project store is not writable." }, 500), () => answer({}));
    await expect(listServerCustomShapes()).rejects.toThrow("The project store is not writable.");
    for (const status of [200, 404, 500]) {
      serverWith(() => answer({ enabled: false }, status), () => answer({}));
      expect(await listServerCustomShapes(), `${status}`).toBeNull();
    }
  });

  it("stays quiet where the server has no custom shapes", async () => {
    for (const root of [{ ...store, folders: [] }, store]) {
      serverWith(() => answer(root), () => answer({ enabled: true, projects: [], folders: [] }));
      expect(await serverCustomShapesBackupEntries()).toEqual({ entries: [], count: 0, skipped: [] });
    }
  });

  it("is told on the start page with the words the browser's backup has for it", () => {
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const at = page.indexOf("await serverCustomShapesBackupEntries()");
    expect(at).toBeGreaterThan(-1);
    expect(page.slice(at, at + 140)).toContain("skipped: [unreadableLibraryName()]");
    // Named in the message, and also when there is nothing else to back up.
    expect(page.indexOf("const left = [...skipped, ...shapes.skipped];", at)).toBeGreaterThan(at);
    expect(page.indexOf("emptyBackupNotice(shapes.skipped, truncated)", at)).toBeGreaterThan(at);
  });
});
