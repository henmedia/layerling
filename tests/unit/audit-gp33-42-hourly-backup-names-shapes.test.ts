// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useShapesLeftOut } from "@/lib/useShapesLeftOut";
import { emptyBackupNotice, unreadableLibraryName } from "@/lib/backupNotices";
import { setLanguage } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = vi.hoisted(() => ({ broken: new Set<string>(), deleted: new Set<string>(), closed: false, closeAfterBroken: false, onList: () => undefined as void }));

/** The custom shapes' database with three shapes, of which those in `store.broken` have lost their package. */
function installMyShapesDb() {
  const meta = ["Box", "Clip", "Clip"].map((name, index) => ({ id: `s${index}`, name, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1, byteLength: 3 }));
  const db = {
    objectStoreNames: { contains: () => true },
    close: () => undefined,
    transaction: () => {
      const tx: { error: null; oncomplete?: () => void; objectStore: (name: string) => unknown } = {
        error: null,
        objectStore: (name) => {
          const run = <T>(work: () => T) => {
            const request: { result?: T; onsuccess?: () => void } = {};
            queueMicrotask(() => { request.result = work(); request.onsuccess?.(); tx.oncomplete?.(); });
            return request;
          };
          return {
            getAll: () => run(() => {
              if (name !== "meta") return [];
              const listed = meta.filter((shape) => !store.deleted.has(shape.id));
              store.onList();
              return listed;
            }),
            get: (id: string) => run(() => {
              if (store.closeAfterBroken && store.broken.has(id)) store.closed = true;
              return (name === "packages" && !store.broken.has(id) && !store.deleted.has(id) ? { id, bytes: new Uint8Array([1, 2, 3]) } : undefined);
            }),
          };
        },
      };
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", { open: () => {
    const request: { result?: unknown; error: null; onsuccess?: () => void; onerror?: () => void } = { error: null };
    queueMicrotask(() => {
      if (store.closed) return request.onerror?.();
      request.result = db;
      request.onsuccess?.();
    });
    return request;
  } });
}

describe("Audit gp33-42: the hourly backup names the custom shapes it left out", () => {
  let root: Root | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    store.broken.clear();
    store.deleted.clear();
    Object.assign(store, { closed: false, closeAfterBroken: false, onList: () => undefined });
    vi.unstubAllGlobals();
  });

  it("hands on each shape that cannot be read with its id, and packs the others", async () => {
    installMyShapesDb();
    const { customShapesBackupEntries } = await import("@/lib/myShapes");
    store.broken.add("s1");
    const leftOut: Array<{ id: string; name: string }> = [];
    const entries = await customShapesBackupEntries([], leftOut);
    expect(leftOut).toEqual([{ id: "s1", name: "Clip" }]);
    expect(entries).toHaveLength(3);
  });

  it("does not call a shape missing that was deleted while the backup was made", async () => {
    installMyShapesDb();
    const { customShapesBackupEntries } = await import("@/lib/myShapes");
    store.broken.add("s1");
    store.onList = () => void store.deleted.add("s0");
    const leftOut: Array<{ id: string; name: string }> = [];
    const unreadable: string[] = [];
    expect(await customShapesBackupEntries(unreadable, leftOut)).toHaveLength(2);
    expect(leftOut).toEqual([{ id: "s1", name: "Clip" }]);
    expect(unreadable).toEqual(["Clip"]);
  });

  it("calls it missing when nobody can say any more whether it was deleted", async () => {
    installMyShapesDb();
    const { shapesForHourlyBackup } = await import("@/lib/useShapesLeftOut");
    store.broken.add("s2");
    store.closeAfterBroken = true;
    const { entries, leftOut } = await shapesForHourlyBackup();
    expect(leftOut).toEqual([{ id: "s2", name: "Clip" }]);
    expect(entries).toHaveLength(3);
  });

  it("names the whole library when it cannot be opened, and nothing when it is empty or whole", async () => {
    installMyShapesDb();
    const { shapesForHourlyBackup } = await import("@/lib/useShapesLeftOut");
    expect((await shapesForHourlyBackup()).leftOut).toEqual([]);
    ["s0", "s1", "s2"].forEach((id) => store.deleted.add(id));
    expect(await shapesForHourlyBackup()).toEqual({ entries: [], leftOut: [] });
    store.closed = true;
    expect(await shapesForHourlyBackup()).toEqual({ entries: [], leftOut: [{ id: "whole-library", name: "" }] });
  });

  it("says it once per shape, waits for the start page and leaves a notice with a button alone", () => {
    const told: string[] = [];
    let note: ReturnType<typeof useShapesLeftOut> = () => undefined;
    const Page = ({ tellNow }: { tellNow: boolean }) => {
      note = useShapesLeftOut(tellNow, (notice) => told.push(notice));
      return null;
    };
    root = createRoot(document.createElement("div"));
    const show = (tellNow: boolean) => act(() => root!.render(createElement(Page, { tellNow })));
    show(true);
    act(() => note([]));
    expect(told).toEqual([]);
    act(() => note([{ id: "s0", name: "Box" }]));
    expect(told).toEqual(["1 could not be read and are missing from the backup: Box"]);
    // An hour later, the same shape again: nothing more is said.
    act(() => note([{ id: "s0", name: "Box" }]));
    expect(told).toHaveLength(1);
    // While a design is open, or a notice's button waits, the names are kept, also over two backups.
    show(false);
    act(() => note([{ id: "s0", name: "Box" }, { id: "s1", name: "Clip" }]));
    act(() => note([{ id: "s1", name: "Clip" }, { id: "s2", name: "Clip" }]));
    expect(told).toHaveLength(1);
    show(true);
    expect(told).toEqual([told[0], "2 could not be read and are missing from the backup: Clip; Clip"]);
    show(false);
    show(true);
    expect(told).toHaveLength(2);
  });

  it("names the whole library in the language shown when it is told", async () => {
    const told: string[] = [];
    let note: ReturnType<typeof useShapesLeftOut> = () => undefined;
    const Page = ({ tellNow }: { tellNow: boolean }) => {
      note = useShapesLeftOut(tellNow, (notice) => told.push(notice));
      return null;
    };
    root = createRoot(document.createElement("div"));
    act(() => root!.render(createElement(Page, { tellNow: false })));
    act(() => note([{ id: "whole-library", name: "" }, { id: "s0", name: "Box" }]));
    await act(async () => { await setLanguage("de", false); });
    try {
      act(() => root!.render(createElement(Page, { tellNow: true })));
      expect(told).toHaveLength(1);
      expect(told[0]).toMatch(/^2 ließen sich nicht lesen und fehlen in der Sicherung: Eigene Formen \(.+\); Box$/);
      expect(told[0]).not.toContain("shape library");
    } finally {
      await act(async () => { await setLanguage("en", false); });
    }
  });

  it("is said by Back up all as well, also when there is nothing else to back up", () => {
    expect(emptyBackupNotice([unreadableLibraryName()])).toBe("1 could not be read and are missing from the backup: Custom shapes (The shape library could not be opened.)");
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(page).toMatch(/customShapesBackupEntries\(unreadableShapes\)\.catch\(\(\) => \{\s+unreadableShapes\.push\(unreadableLibraryName\(\)\);\s+return \[\];/);
  });

  it("is told by the hourly backup once its ZIP is written, not when it is held back or fails", () => {
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(page.includes('useShapesLeftOut(view === "dashboard" && !dashboardNoticeAction, setDashboardNotice)')).toBe(true);
    const start = page.indexOf("const backupAllIntoFolder = useCallback(");
    const hourly = page.slice(start, page.indexOf("}, [packBackup, tellShapesLeftOut]);", start));
    const read = hourly.indexOf("await shapesForHourlyBackup()");
    const written = hourly.indexOf('if (outcome === "written") {');
    const told = hourly.indexOf("tellShapesLeftOut(leftOut);");
    expect(read).toBeGreaterThan(0);
    expect(hourly).toContain("writeFullBackupIntoFolder(zip, new Date(startedAt), leftOut.length === 0)");
    expect(written).toBeGreaterThan(read);
    expect(told).toBeGreaterThan(written);
    expect(told).toBeLessThan(hourly.indexOf("} catch {", written));
    expect(hourly.split("tellShapesLeftOut(leftOut)")).toHaveLength(2);
  });
});
