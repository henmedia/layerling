import { describe, expect, it } from "vitest";
import { backupsToDrop, type FileBackupMeta } from "@/lib/fileBackupRules";

function meta(id: string, createdAt: number, overrides: Partial<FileBackupMeta> = {}): FileBackupMeta {
  return {
    id,
    kind: "snapshot",
    createdAt,
    projectId: "proj-1",
    projectName: "Widget",
    fileName: null,
    groupKey: "project:proj-1",
    size: 1024,
    hash: `hash-${id}`,
    thumbnail: null,
    ...overrides,
  };
}

describe("backupsToDrop group cap when timestamps tie or move backwards", () => {
  it("drops the previous backup in the group even when added has the same timestamp", () => {
    const existing = meta("old", 2000);
    const added = meta("new", 2000);
    const dropped = backupsToDrop([existing, added], added);
    expect(dropped).toEqual(["old"]);
  });

  it("drops the previous backup in the group even when the clock moved backwards", () => {
    const existing = meta("old", 5000);
    const added = meta("new", 1000);
    const dropped = backupsToDrop([existing, added], added);
    expect(dropped).toEqual(["old"]);
  });

  it("still drops the older backup in the normal ascending-timestamp case", () => {
    const existing = meta("old", 1000);
    const added = meta("new", 2000);
    const dropped = backupsToDrop([existing, added], added);
    expect(dropped).toEqual(["old"]);
  });
});
