import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { projectListsDiffer } from "@/lib/designListStorage";

type Entry = {
  id: string;
  name: string;
  revision?: number;
  thumbnailUrl?: string | null;
  folderId?: string | null;
};

describe("projectListsDiffer", () => {
  it("matches JSON.stringify(a) !== JSON.stringify(b) across thumbnail and field edge cases", () => {
    const thumbA = "data:image/png;base64," + "A".repeat(1024);
    const thumbB = "data:image/png;base64," + "B".repeat(1024);
    const cases: Array<[Entry[], Entry[]]> = [
      [[], []],
      [[{ id: "1", name: "A", thumbnailUrl: thumbA }], [{ id: "1", name: "A", thumbnailUrl: thumbA }]],
      [[{ id: "1", name: "A", thumbnailUrl: thumbA }], [{ id: "1", name: "A", thumbnailUrl: thumbB }]],
      [[{ id: "1", name: "A", thumbnailUrl: thumbA }], [{ id: "1", name: "B", thumbnailUrl: thumbA }]],
      [[{ id: "1", name: "A", thumbnailUrl: null }], [{ id: "1", name: "A", thumbnailUrl: undefined }]],
      [[{ id: "1", name: "A", thumbnailUrl: null }], [{ id: "1", name: "A", thumbnailUrl: thumbA }]],
      [[{ id: "1", name: "A", thumbnailUrl: "/api/thumb?id=1" }], [{ id: "1", name: "A", thumbnailUrl: "/api/thumb?id=1" }]],
      [[{ id: "1", name: "A", thumbnailUrl: "/api/thumb?id=1" }], [{ id: "1", name: "A", thumbnailUrl: "/api/thumb?id=2" }]],
      [[{ id: "1", name: "A", folderId: null }], [{ id: "1", name: "A" }]],
      [[{ id: "1", name: "A", revision: 1 }], [{ id: "1", name: "A", revision: 2 }]],
      [[{ id: "1", name: "A" }], [{ id: "1", name: "A" }, { id: "2", name: "B" }]],
    ];
    for (const [left, right] of cases) {
      expect(projectListsDiffer(left, right)).toBe(JSON.stringify(left) !== JSON.stringify(right));
    }
  });

  it("is wired into page.tsx persistence instead of stringifying inline thumbnails", () => {
    const pageSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    expect(pageSource).toContain("if (projectListsDiffer(storageProjects, projects))");
    expect(pageSource).not.toContain("JSON.stringify(storageProjects) !== JSON.stringify(projects)");
  });
});
