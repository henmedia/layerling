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

describe("audit gp5-23: moveSharedProject live binding inside queue and settledSavesUnder multi-round drain", () => {
  it("reads the working copy's current binding inside moveSharedProject's queued step", () => {
    const body = sectionBetween("const moveSharedProject = useCallback(", "const duplicateSharedProject = useCallback(");
    const stepStart = body.indexOf("const step = async");
    const queueCall = body.indexOf("queueSharedStep(workingId, step)");
    expect(stepStart).toBeGreaterThan(-1);
    expect(queueCall).toBeGreaterThan(stepStart);
    const stepBody = body.slice(stepStart, queueCall);

    expect(stepBody).toContain("projectsRef.current.find((project) => project.id === workingId)?.sharedProject");
    expect(stepBody).toContain("\"If-Match\": `\"${activeRevision}\"`");
    expect(stepBody).not.toContain("\"If-Match\": `\"${live.revision}\"`");
  });

  it("drains follow-up saves queued under a server folder in settledSavesUnder", () => {
    const body = sectionBetween("const settledSavesUnder = async (", "const [projectSaveFailure");
    expect(body).toContain("for (let round = 0; round < 8; round += 1)");
    expect(body).toContain("if (pending.length === 0) return;");
  });
});
