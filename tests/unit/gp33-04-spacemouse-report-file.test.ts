// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { NavlibSession, type NavlibModel } from "@/lib/navlib";
import { spaceMouseReportFile, spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";

function sessionFor(model: NavlibModel | null, commands: string[] = []) {
  return new NavlibSession("Layerling", "http://localhost:3000/", {
    send: () => undefined,
    model: () => model,
    ready: () => undefined,
    command: (id) => { commands.push(id); },
    failed: () => undefined,
  });
}
const press = (id: string) => JSON.stringify([8, "topic", [2, "c", "self:update", "", "commands.activeCommand", id]]);

afterEach(() => stopSpaceMouseReport());

describe("what the 3D mouse report's file holds (gp33-04)", () => {
  it("never holds the name of a selection set a 3D mouse button selects, which the person typed", () => {
    const commands: string[] = [];
    const session = sessionFor(null, commands);
    startSpaceMouseReport(10);
    session.handle(press("selection-set:Housing for Jane Doe: v2"));
    session.handle(press("view-top"));
    stopSpaceMouseReport();
    // The button still does what it is set to.
    expect(commands).toEqual(["selection-set:Housing for Jane Doe: v2", "view-top"]);
    const file = spaceMouseReportFile(spaceMouseReportState().result!);
    expect(file).not.toContain("Jane");
    expect(JSON.parse(file).calls.map((call: unknown[]) => call[3])).toEqual(["selection-set:…", "view-top"]);
  });
});
