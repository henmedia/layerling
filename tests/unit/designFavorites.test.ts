import { describe, expect, it } from "vitest";
import {
  DESIGN_FAVORITES_STORAGE_KEY,
  emptyDesignFavorites,
  isBrowserFavorite,
  isServerFavorite,
  migrateBrowserFavoriteToServer,
  migrateServerFavoriteToBrowser,
  normalizeDesignFavorites,
  readDesignFavorites,
  removeBrowserFavorites,
  removeServerFavorite,
  removeServerFavoritesUnderFolder,
  rewriteServerFavoritesFolder,
  serverFavoriteKey,
  shouldShowFavoritesSection,
  syncServerFavoritesFromListing,
  toggleBrowserFavorite,
  toggleServerFavorite,
  updateServerFavorite,
  writeDesignFavorites,
  type ServerFavoriteDesign,
} from "@/lib/designFavorites";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

const sampleServer = (overrides: Partial<ServerFavoriteDesign> = {}): ServerFavoriteDesign => ({
  path: "Work/Sub",
  fileName: "Bracket.lyl",
  name: "Bracket",
  updatedAt: 1700000000000,
  size: 4096,
  revision: "rev-1",
  thumbnailUrl: "/api/shared-projects?fileName=Bracket.lyl&thumbnail=1&v=rev-1&path=Work%2FSub",
  description: "M4 mount",
  ...overrides,
});

describe("designFavorites", () => {
  it("normalizes and deduplicates raw storage data safely", () => {
    expect(normalizeDesignFavorites(null)).toEqual(emptyDesignFavorites());
    expect(normalizeDesignFavorites("bad")).toEqual(emptyDesignFavorites());

    const normalized = normalizeDesignFavorites({
      browser: ["p1", "", 42, "p1", "p2"],
      server: [
        null,
        { fileName: "" },
        { fileName: "Box.lyl", path: "A", name: "Box", updatedAt: 100, size: 50, revision: "r1" },
        { fileName: "Box.lyl", path: "A", name: "Duplicate", updatedAt: 200, size: 60, revision: "r2" },
        { fileName: "Lid.lyl", updatedAt: Number.NaN, size: -5 },
      ],
    });
    expect(normalized.browser).toEqual(["p1", "p2"]);
    expect(normalized.server).toEqual([
      { path: "A", fileName: "Box.lyl", name: "Box", updatedAt: 100, size: 50, revision: "r1" },
      { path: "", fileName: "Lid.lyl", name: "Lid", updatedAt: 0, size: 0, revision: "" },
    ]);
  });

  it("reads and writes favorites via localStorage without throwing on corrupt JSON", () => {
    const storage = memoryStorage({ [DESIGN_FAVORITES_STORAGE_KEY]: "{not-json" });
    expect(readDesignFavorites(storage)).toEqual(emptyDesignFavorites());

    const favs = toggleServerFavorite(toggleBrowserFavorite(emptyDesignFavorites(), "p1"), sampleServer());
    writeDesignFavorites(favs, storage);
    expect(readDesignFavorites(storage)).toEqual(favs);
  });

  it("toggles browser and server favorites independently", () => {
    let favs = emptyDesignFavorites();
    favs = toggleBrowserFavorite(favs, "p1");
    expect(isBrowserFavorite(favs, "p1")).toBe(true);
    favs = toggleBrowserFavorite(favs, "p1");
    expect(isBrowserFavorite(favs, "p1")).toBe(false);

    const srv = sampleServer();
    favs = toggleServerFavorite(favs, srv);
    expect(isServerFavorite(favs, srv)).toBe(true);
    expect(serverFavoriteKey(srv)).toBe("Work/Sub/Bracket.lyl");
    favs = toggleServerFavorite(favs, srv);
    expect(isServerFavorite(favs, srv)).toBe(false);
  });

  it("follows server design rename, move, and save updates only for favorited designs", () => {
    const orig = sampleServer();
    let favs = toggleServerFavorite(emptyDesignFavorites(), orig);

    // Non-favorite is ignored
    const untouched = updateServerFavorite(favs, { path: "", fileName: "Other.lyl" }, sampleServer({ path: "", fileName: "Other2.lyl" }));
    expect(untouched).toBe(favs);

    // Rename & revision bump
    const renamed = sampleServer({ fileName: "Bracket v2.lyl", name: "Bracket v2", revision: "rev-2", updatedAt: 1700000100000 });
    favs = updateServerFavorite(favs, { path: orig.path, fileName: orig.fileName }, renamed);
    expect(isServerFavorite(favs, orig)).toBe(false);
    expect(isServerFavorite(favs, renamed)).toBe(true);
    expect(favs.server[0].revision).toBe("rev-2");

    // Move to another folder
    const moved = { ...renamed, path: "Archive", revision: "rev-3" };
    favs = updateServerFavorite(favs, renamed, moved);
    expect(favs.server).toHaveLength(1);
    expect(favs.server[0].path).toBe("Archive");
  });

  it("follows server folder rename and move for direct and nested favorites and rebuilds thumbnails", () => {
    const direct = sampleServer({ path: "Work", fileName: "A.lyl", revision: "r1" });
    const nested = sampleServer({ path: "Work/Sub", fileName: "B.lyl", revision: "r2" });
    const sibling = sampleServer({ path: "Work2", fileName: "C.lyl", revision: "r3" });
    let favs = emptyDesignFavorites();
    favs = toggleServerFavorite(favs, direct);
    favs = toggleServerFavorite(favs, nested);
    favs = toggleServerFavorite(favs, sibling);

    const thumb = (d: { fileName: string; path: string; revision: string }) =>
      `/api/shared-projects?fileName=${encodeURIComponent(d.fileName)}&path=${encodeURIComponent(d.path)}&v=${d.revision}`;

    favs = rewriteServerFavoritesFolder(favs, "Work", "Projects/Work", thumb);
    expect(favs.server.map((e) => `${e.path}/${e.fileName}`)).toEqual([
      "Projects/Work/A.lyl",
      "Projects/Work/Sub/B.lyl",
      "Work2/C.lyl",
    ]);
    expect(favs.server[0].thumbnailUrl).toBe(thumb({ fileName: "A.lyl", path: "Projects/Work", revision: "r1" }));
    expect(favs.server[1].thumbnailUrl).toBe(thumb({ fileName: "B.lyl", path: "Projects/Work/Sub", revision: "r2" }));
    expect(favs.server[2].thumbnailUrl).toBe(sibling.thumbnailUrl);
  });

  it("removes favorites on design delete and folder delete", () => {
    let favs = toggleBrowserFavorite(toggleBrowserFavorite(emptyDesignFavorites(), "p1"), "p2");
    favs = removeBrowserFavorites(favs, ["p1"]);
    expect(favs.browser).toEqual(["p2"]);

    favs = toggleServerFavorite(favs, sampleServer({ path: "Work", fileName: "A.lyl" }));
    favs = toggleServerFavorite(favs, sampleServer({ path: "Work/Sub", fileName: "B.lyl" }));
    favs = toggleServerFavorite(favs, sampleServer({ path: "Work2", fileName: "C.lyl" }));

    favs = removeServerFavorite(favs, { path: "Work2", fileName: "C.lyl" });
    expect(favs.server).toHaveLength(2);

    favs = removeServerFavoritesUnderFolder(favs, "Work");
    expect(favs.server).toEqual([]);
  });

  it("syncs server favorites from a listing without dropping favorites from other folders or missing files", () => {
    const inRoot = sampleServer({ path: "", fileName: "Root.lyl", name: "Root", revision: "r1", updatedAt: 100 });
    const inSub = sampleServer({ path: "Sub", fileName: "Deep.lyl", name: "Deep", revision: "r1", updatedAt: 100 });
    let favs = toggleServerFavorite(toggleServerFavorite(emptyDesignFavorites(), inRoot), inSub);

    // Listing root returns updated Root.lyl; Deep.lyl is in another folder and must stay untouched.
    const updatedRoot = { ...inRoot, revision: "r2", updatedAt: 200, thumbnailUrl: "/thumb?v=r2" };
    favs = syncServerFavoritesFromListing(favs, [updatedRoot]);
    expect(favs.server).toHaveLength(2);
    expect(favs.server[0]).toEqual(updatedRoot);
    expect(favs.server[1]).toEqual(inSub);

    // Empty listing (e.g. offline or missing) must not silently drop anything.
    expect(syncServerFavoritesFromListing(favs, [])).toBe(favs);
  });

  it("follows a favorite when moving between browser and server", () => {
    const srv = sampleServer({ path: "Team", fileName: "Gear.lyl", name: "Gear" });
    let favs = toggleBrowserFavorite(emptyDesignFavorites(), "p1");

    // Non-favorite migration is a no-op
    expect(migrateBrowserFavoriteToServer(favs, "p2", srv)).toBe(favs);

    // Browser -> server
    favs = migrateBrowserFavoriteToServer(favs, "p1", srv);
    expect(favs.browser).toEqual([]);
    expect(favs.server).toEqual([srv]);

    // Server -> browser (server delete succeeded)
    const back = migrateServerFavoriteToBrowser(favs, srv, "p9");
    expect(back.server).toEqual([]);
    expect(back.browser).toEqual(["p9"]);

    // Server -> browser (server delete failed: stays in both)
    const both = migrateServerFavoriteToBrowser(favs, srv, "p9", true);
    expect(both.server).toEqual([srv]);
    expect(both.browser).toEqual(["p9"]);
  });

  it("shows the Favorites section only at top level when non-empty and not searching or selecting", () => {
    expect(shouldShowFavoritesSection({ count: 2, inFolder: false, searching: false, selecting: false })).toBe(true);
    expect(shouldShowFavoritesSection({ count: 0, inFolder: false, searching: false, selecting: false })).toBe(false);
    expect(shouldShowFavoritesSection({ count: 2, inFolder: true, searching: false, selecting: false })).toBe(false);
    expect(shouldShowFavoritesSection({ count: 2, inFolder: false, searching: true, selecting: false })).toBe(false);
    expect(shouldShowFavoritesSection({ count: 2, inFolder: false, searching: false, selecting: true })).toBe(false);
  });
});
