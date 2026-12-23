// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { NavlibSession, type NavlibModel } from "@/lib/navlib";
import { noteSpaceMouseDriverFrame, spaceMouseReportFile, spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport } from "@/lib/spaceMouseReport";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A session past its handshake, with everything it sends. */
async function connected(model: NavlibModel | null = { read: () => 1, write: () => true }) {
  const sent: unknown[][] = [];
  const session = new NavlibSession("Layerling", "http://localhost:3000/", {
    send: (message) => { sent.push(message); },
    model: () => model,
    ready: () => undefined,
    command: () => undefined,
    failed: () => undefined,
  });
  session.handle('[0,"s",1,"Nl-Proxy v1.5.0.21893"]');
  session.handle(`[3,"${String(sent.find((message) => message[0] === 2)![1])}",{"connexion":"mouse-1"}]`);
  await flush();
  session.handle(`[3,"${String(sent.filter((message) => message[0] === 2)[1][1])}",{"instance":7}]`);
  await flush();
  return { session, sent };
}

const nested = (depth: number) => "[".repeat(depth) + "]".repeat(depth);
const recordedCalls = () => spaceMouseReportState().result!.data.calls.map((call) => call.slice(1));

afterEach(() => stopSpaceMouseReport());

describe("the 3D mouse report stays small whatever arrives (gp33-04)", () => {
  it("answers a deeply nested value while it records as it does without", async () => {
    const { session, sent } = await connected();
    const write = `[8,"topic",[2,"w1","self:update","","settings.changed",${nested(50_000)}]]`;
    session.handle(write);
    expect(sent.at(-1)).toEqual([3, "w1", null]);
    sent.length = 0;
    startSpaceMouseReport(10);
    session.handle(write);
    expect(sent.at(-1)).toEqual([3, "w1", null]);
  });

  it("cuts long texts and lists, and keeps matrices, boxes and command ids whole", async () => {
    const { session } = await connected();
    const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 12.5, -3.25, 300, 1];
    startSpaceMouseReport(10);
    session.handle(JSON.stringify([8, "topic", [2, "w1", "self:update", "", "view.affine", matrix]]));
    session.handle(JSON.stringify([8, "topic", [2, "w2", "self:update", "", "commands.activeCommand", "view-projection"]]));
    session.handle(JSON.stringify([8, "topic", [2, "w3", "self:update", "", "settings.changed", { speed: 2, axes: true, name: null }]]));
    session.handle(JSON.stringify([8, "topic", [2, "w4", "self:update", "", "x".repeat(100_000), "y".repeat(1_000_000)]]));
    session.handle(JSON.stringify([8, "topic", [2, "w5", "self:update", "", "settings.changed", new Array(100_000).fill(1)]]));
    stopSpaceMouseReport();
    const calls = recordedCalls();
    expect(calls.slice(0, 3)).toEqual([
      ["write", "view.affine", matrix],
      ["write", "commands.activeCommand", "view-projection"],
      ["write", "settings.changed", { speed: 2, axes: true, name: null }],
    ]);
    expect(JSON.stringify(calls[3]).length).toBeLessThan(500);
    expect(JSON.stringify(calls[4]).length).toBeLessThan(500);
    expect(spaceMouseReportFile(spaceMouseReportState().result!).length).toBeLessThan(5_000);
  });

  it("keeps a bounded number of 3DxWare's steps and says how many it left out", () => {
    startSpaceMouseReport(10);
    for (let step = 0; step < 50_000; step += 1) {
      noteSpaceMouseDriverFrame({ readFirst: true, fromPage: { deg: 0, mm: 1 }, fromItsLast: null, applied: { deg: 0, mm: 1 } });
    }
    stopSpaceMouseReport();
    const { data, summary } = spaceMouseReportState().result!;
    expect(data.frames.length).toBeLessThanOrEqual(12_000);
    expect(data.frames.length + data.framesDropped).toBe(50_000);
    // Both counts are of the steps that are in the file.
    expect(summary.driverFrames).toBe(data.frames.length);
    expect(summary.driverFramesReadFirst).toBe(data.frames.length);
  });
});
