import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyBackupNotice, restoredShapesNotice } from "@/lib/backupNotices";
import { customShapesBackupEntries, listMyShapes, packCustomShapesBackup, restoreCustomShapesFromBackup } from "@/lib/myShapes";
import { packBackup } from "@/lib/projectBackup";

function installMyShapesDb() {
  const stores = new Map(["meta", "packages", "folders"].map((name) => [name, new Map<string, unknown>()]));
  const db = {
    objectStoreNames: { contains: () => true },
    close: () => undefined,
    transaction: () => {
      let pending = 0;
      const tx: { error: null; oncomplete?: () => void; objectStore: (name: string) => unknown } = {
        error: null,
        objectStore: (name) => {
          const map = stores.get(name)!;
          const run = <T>(work: () => T) => {
            pending += 1;
            const request: { result?: T; onsuccess?: () => void } = {};
            queueMicrotask(() => {
              request.result = work();
              request.onsuccess?.();
              pending -= 1;
              if (pending === 0) tx.oncomplete?.();
            });
            return request;
          };
          return { getAll: () => run(() => [...map.values()]), get: (key: string) => run(() => map.get(key)), put: (value: { id: string }) => run(() => map.set(value.id, value)) };
        },
      };
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const request: { result?: unknown; error: null; onsuccess?: () => void } = { error: null };
      queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
      return request;
    },
  });
  return stores;
}

afterEach(() => vi.unstubAllGlobals());

describe("Audit gp33-22: what a backup says of the custom shapes", () => {
  it("counts the added shapes once, also when some were there and some could not be read", () => {
    const note = restoredShapesNotice({ added: 2, skipped: 1, unreadable: ["Bad"] });
    expect(note).toBe("2 shapes added; not readable: Bad.");
    expect(restoredShapesNotice({ added: 2, skipped: 1, unreadable: [] })).toBe("Custom shapes: 2 added, 1 already there.");
    expect(restoredShapesNotice({ added: 0, skipped: 0, unreadable: [] })).toBe("");
  });

  it("names the shapes left out when nothing else is there to back up, in the browser's backup and the server's", () => {
    expect(emptyBackupNotice([])).toBe("No designs to back up yet");
    expect(emptyBackupNotice(["A", "B"])).toBe("2 could not be read and are missing from the backup: A; B");
    expect(emptyBackupNotice(["A"], true)).toMatch(/missing from the backup: A\. .*truncated/);
    expect(emptyBackupNotice([], true)).toMatch(/^The backup is incomplete/);
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(page).toContain("setDashboardNotice(emptyBackupNotice(shapes.skipped, truncated))");
    expect(page).toContain("setDashboardNotice(emptyBackupNotice(unreadableShapes))");
    expect(page).toContain("restoredShapesNotice(shapes)");
  });

  it("names an unreadable shape by the name it would have had, never by an empty or broken one", async () => {
    installMyShapesDb();
    const bad = (name: string) => ({ bytes: new Uint8Array([1, 2, 3]), name, createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1 });
    const entries = packCustomShapesBackup([bad("Bad\n\u0000Name"), bad("   ")], []);
    const result = await restoreCustomShapesFromBackup(packBackup(entries));
    expect(result.unreadable[0]).toBe("BadName");
    expect(result.unreadable[1]).toMatch(/^\S/);
    // The first here to load the reader of designs, which takes seconds on a busy machine.
  }, 30_000);

  it("a shape whose picture is no PNG comes back from its own backup", async () => {
    const stores = installMyShapesDb();
    const bytes = new Uint8Array(readFileSync(resolve(process.cwd(), "tests/fixtures/version-1-project.skf")));
    stores.get("meta")!.set("a", { id: "a", name: "Box", createdAt: 1_700_000_000_000, thumbnail: "http://example.com/x.png", bodyCount: 1, byteLength: bytes.byteLength });
    stores.get("packages")!.set("a", { id: "a", bytes });
    const zip = packBackup(await customShapesBackupEntries());
    installMyShapesDb();
    expect(await restoreCustomShapesFromBackup(zip)).toEqual({ added: 1, skipped: 0, unlisted: [], unreadable: [] });
    expect((await listMyShapes())[0]).toMatchObject({ name: "Box", thumbnail: "" });
    // Also from a backup an earlier version wrote, with the picture as it was.
    installMyShapesDb();
    const earlier = packBackup(packCustomShapesBackup([{ bytes, name: "Box", createdAt: 1_700_000_000_000, thumbnail: "http://example.com/x.png", bodyCount: 1 }], []));
    expect(await restoreCustomShapesFromBackup(earlier)).toEqual({ added: 1, skipped: 0, unlisted: [], unreadable: [] });
    expect((await listMyShapes())[0]).toMatchObject({ name: "Box", thumbnail: "" });
  });
});
