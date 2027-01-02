import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mergedForStorage, withStoredThumbnails } from "@/lib/designListStorage";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY } from "@/lib/storageMigration";

describe("audit gp-01: start page storage, cross-tab sync, and races", () => {
  it("exports a persisted legacy IndexedDB migration marker and checks it before migrating", async () => {
    expect(LEGACY_PROJECT_SHAPES_MIGRATED_KEY).toBe("layerling.legacyProjectShapesMigrated");
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).toContain("window.localStorage.getItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY)");
    expect(source).toContain("window.localStorage.setItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY");
  });

  it("preserves a newer 0-shape count when the list is stored", () => {
    const card = { id: "a", name: "a", updatedAt: 1, thumbnailUrl: "data:image/png;base64,abc" };
    expect(mergedForStorage({ ...card, revision: 4, shapes: 3 }, { ...card, revision: 5, shapes: 0, thumbnailUrl: null })).toMatchObject({ revision: 5, shapes: 0, thumbnailUrl: card.thumbnailUrl });
    expect(mergedForStorage({ ...card, revision: 5, shapes: 0 }, { ...card, revision: 4, shapes: 3 })).toMatchObject({ revision: 5, shapes: 0 });
  });

  it("initializes projectsJsonRef on mount and re-hydrates thumbnails on cross-tab storage events", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).toContain('projectsJsonRef.current = window.localStorage.getItem(PROJECTS_STORAGE_KEY) ?? "[]"');
    expect(source).toContain("withStoredThumbnails(joinDesignLists(listed, mine, deleted), knownDesignThumbnails)");

    // Functional check on withStoredThumbnails: thumbnails survive a cross-tab list reload with thumbnailUrl: null.
    const stored = [{ id: "d1", thumbnailUrl: null }, { id: "d2", thumbnailUrl: "https://example/t.png" }];
    const hydrated = withStoredThumbnails(stored, new Map([["d1", "data:image/png;base64,abc"]]));
    expect(hydrated[0].thumbnailUrl).toBe("data:image/png;base64,abc");
    expect(hydrated[1].thumbnailUrl).toBe("https://example/t.png");
  });

  it("guards refreshSharedProjects against out-of-order responses with AbortController and sequence check", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).toContain("sharedRefreshControllerRef.current?.abort()");
    expect(source).toContain("if (seq !== sharedRefreshSeqRef.current || controller.signal.aborted) return");
  });

  it("claims a fresh write revision before overwriting existing working copies and awaits pending saves before upload/backup", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const claimCalls = source.match(/await claimStoredWriteRevision\((?:claimId|claimedId), now\)/g) ?? [];
    expect(claimCalls.length).toBe(2);
    expect(source).toContain("await settledProjectSaves(projectShapeSaveQueuesRef.current, project.id);");
    expect(source).toContain("await settledProjectSaves(projectShapeSaveQueuesRef.current, designs[index].id);");
    expect(source).toMatch(/Promise\.all\(removals\)\s*\.then\(\(\) => deleteHiddenCopies\(deleted, /);
  });
});
