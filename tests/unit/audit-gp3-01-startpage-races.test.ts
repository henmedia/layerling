import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");

function sectionBetween(startMarker: string, endMarker: string) {
  const start = pageSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = pageSource.indexOf(endMarker, start + startMarker.length);
  expect(end).toBeGreaterThan(start);
  return pageSource.slice(start, end);
}

describe("audit gp3-01: start-page async project list upsert and backup refresh guards", () => {
  it("looks up existing working copies via projectsRef and upserts in openLylProjectFromFile so cross-tab deletes never drop the opened card", () => {
    const body = sectionBetween("const openLylProjectFromFile = useCallback(", "const openLaunchedFileRef =");
    expect(body).toContain("projectsRef.current.find(");
    expect(body).not.toContain("? projects.find(");
    expect(body).toContain("updateProjectsNow((current) => current.some((entryProject) => entryProject.id === project.id)");
  });

  it("fetches the picture at the revision just read (audit gp4-01) and upserts in takeSharedProjectIntoBrowser before deleting the server copy", () => {
    const body = sectionBetween("const takeSharedProjectIntoBrowser = useCallback(", "const saveActiveProjectToShared = useCallback(");
    expect(body).toContain("projectThumbnailDataUrl(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName, path: where, revision }))");
    expect(body).toContain("updateProjectsNow((current) => current.some((candidate) => candidate.id === project.id)");
  });

  it("refreshes the server list before early-returning on BackupTooLargeError in restoreBackup when earlier designs were already uploaded", () => {
    const body = sectionBetween("const restoreBackup = useCallback(", "const importFilesFromDashboard = useCallback(");
    const catches = [...body.matchAll(/if \(error instanceof BackupTooLargeError\) \{[\s\S]*?return;/g)].map((m) => m[0]);
    // Both per-design restore loops (initial loop and differing-designs loop) must refresh server list if uploads happened.
    expect(catches).toHaveLength(2);
    for (const block of catches) {
      expect(block).toContain("if (toServer) void refreshSharedProjects();");
    }
  });
});
