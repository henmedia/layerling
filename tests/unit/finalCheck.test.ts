import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain JavaScript of the MCP server
import { finalCheck } from "../../scripts/layerling-mcp-final-check.mjs";

type Line = { kind: string; text: string; ids: string[] };
type Answer = { objects: { id: string; name: string }[]; problems: Line[]; toAsk: Line[]; checked: string[]; notChecked: string[] };
type Params = Record<string, unknown>;

const object = (id: string, more: Params = {}) => ({ id, name: `Name ${id}`, kind: "box", hole: false, hidden: false, dimensions: { width: 80, depth: 60, height: 40 }, ...more });
const part = (id: string) => ({ key: id, id, name: `Name ${id}`, part: null, triangles: 12 });
const print = (more: Params = {}) => ({
  nozzleMm: 0.4, minimumWallMm: 0.8, thinWalls: { measured: true, places: [] }, floating: [], smallContact: [],
  overhangs: { angle: 45, areaMm2: 0, steepestDegrees: null, steepestOn: null, steepestId: null }, openMeshes: [], unchecked: [], joined: true, ...more,
});
const clearance = (ids: string[], more: Params = {}) => ({ threshold: 0.3, parts: ids.map(part), overlaps: [], touching: [], near: [], clearCount: 0, unchecked: [], ...more });
const layers = (findings: Params[] = []) => ({ layerHeight: 0.2, coarsened: false, layers: 200, findings, unchecked: [] });

/** Runs the check on a stand-in for the editor; `calls` keeps what it was asked. */
async function check(objects: unknown[], answers: Params, params: Params = {}) {
  const calls: [string, Params][] = [];
  const answer: Answer = await finalCheck(async (action: string, given: Params) => {
    calls.push([action, given]);
    if (action === "list_objects") return { objects };
    if (action === "printer_play") return answers.printer_play ?? { play: 0.2, measured: true, printer: { id: "p", name: "P" } };
    if (answers[action] instanceof Error) throw answers[action];
    return answers[action];
  }, params);
  return { answer, calls };
}
const clean = (ids: string[]) => ({ check_print: print(), check_clearance: clearance(ids), check_layers: layers() });

describe("the final check over MCP (Discussion #3126)", () => {
  it("gives every visible object to the three checks, with the loose holes, and never leaves them to the selection", async () => {
    const objects = [object("a"), object("b", { hidden: true }), object("hole", { hole: true }), object("rule", { kind: "ruler" }), object("picture", { referenceImage: true })];
    const { answer, calls } = await check(objects, clean(["a"]));
    const given = calls.filter(([action]) => action.startsWith("check_"));
    expect(given.map(([action]) => action)).toEqual(["check_print", "check_clearance", "check_layers"]);
    for (const [, sent] of given) expect(sent).toEqual({ ids: ["a", "hole", "rule", "picture"] });
    expect(answer.objects).toEqual([{ id: "a", name: "Name a" }]);
    expect(answer.notChecked).toContain("Hidden objects: Name b");
    expect(answer).not.toHaveProperty("ready");
  });

  it("checks only the ids given and names the others", async () => {
    const { answer, calls } = await check([object("a"), object("b")], clean(["a"]), { ids: ["a"] });
    expect(calls[1]).toEqual(["check_print", { ids: ["a"] }]);
    expect(answer.notChecked).toContain("Objects not in ids: Name b");
  });

  it("compares the sizes asked for, and says when there were none", async () => {
    const { answer } = await check([object("a", { dimensions: { width: 84, depth: 60.05, height: 40 } })], clean(["a"]), { expected: [{ id: "a", width: 80, depth: 60 }, { id: "gone", height: 3 }] });
    expect(answer.problems.map(({ text }) => text)).toEqual(["Name a: width is 84 mm, asked 80 mm", "gone is not among the objects checked: it is gone, hidden, a hole or not in ids"]);
    expect(answer.checked).toContain("Name a: depth 60 mm as asked");
    expect((await check([object("a")], clean(["a"]))).answer.notChecked).toContain("Sizes: none were given in expected");
    // A loose hole cuts the bodies also when it is not in ids.
    const besideHole = await check([object("a"), object("hole", { hole: true })], clean(["a"]), { ids: ["a"], expected: [{ id: "a", width: 80 }] });
    expect(besideHole.answer.notChecked.join()).toContain("Sizes after the loose holes are cut out");
  });

  it("refuses sizes that say nothing instead of counting them as compared", async () => {
    for (const expected of [{ id: "a", width: 3 }, [{ id: "a" }], [{ width: 3 }], [{ id: "a", widht: 3 }], [{ id: "a", width: "3" }], [{ id: "a", width: 0 }]]) {
      await expect(check([object("a")], clean(["a"]), { expected })).rejects.toThrow();
    }
    await expect(check([object("a")], clean(["a"]), { ids: [] })).rejects.toThrow("ids must be");
    await expect(check([object("a")], clean(["a"]), { ids: ["x"] })).rejects.toThrow("No object with the id x");
    await expect(check([object("a", { hidden: true })], clean([]))).rejects.toThrow("Nothing to check");
  });

  it("puts what goes wrong under problems and what the user decides under toAsk", async () => {
    const { answer } = await check([object("a"), object("b")], {
      check_print: print({ floating: [{ ids: ["b"], name: "Name b", aboveMm: 0.5 }], overhangs: { angle: 45, areaMm2: 360, steepestDegrees: 90, steepestOn: "Name b", steepestId: "b" } }),
      check_clearance: clearance(["a", "b"], { overlaps: [{ a: "a", b: "b", volumeMm3: 12.5 }], near: [{ a: "a", b: "b", gapMm: 0.1, tooTight: true }, { a: "a", b: "b", gapMm: 2, tooTight: false }] }),
      check_layers: layers([
        { kind: "inBed", level: "problem", value: 2, areaMm2: 5, ids: ["a"], name: "Name a" },
        { kind: "bridge", level: "hint", value: 30, areaMm2: 90, heightsMm: [10, 10.2], ids: ["a"], name: "Name a" },
      ]),
    });
    expect(answer.problems.map(({ kind }) => kind)).toEqual(["floating", "inBed"]);
    expect(answer.toAsk.map(({ kind }) => kind)).toEqual(["overhang", "bridge", "overlap", "tightGap"]);
  });

  it("says once that a part lies wholly below the plate, and keeps another part's depth", async () => {
    const { answer } = await check([object("a")], {
      check_print: print({ floating: [{ ids: ["a"], name: "Name a", aboveMm: 0, belowPlate: true, deepMm: 15 }] }),
      check_clearance: clearance(["a"]),
      check_layers: layers([15, 3].map((value) => ({ kind: "inBed", level: "problem", value, areaMm2: value === 15 ? 0 : 5, ids: ["a"], name: "Name a" }))),
    });
    expect(answer.problems.map(({ text }) => text)).toEqual([
      "Name a lies wholly below the plate, 15 mm deep: it is not printed",
      "Name a is 3 mm deep in the plate; that part is not printed",
    ]);
  });

  it("keeps the part that reaches into the plate beside one of the same object that lies wholly below it, as deep", async () => {
    const { answer } = await check([object("a")], {
      check_print: print({ floating: [{ ids: ["a"], name: "Name a · Part 2", aboveMm: 0, belowPlate: true, deepMm: 15 }] }),
      check_clearance: clearance(["a"]),
      check_layers: layers([100, 0].map((areaMm2) => ({ kind: "inBed", level: "problem", value: 15, areaMm2, ids: ["a"], name: "Name a" }))),
    });
    expect(answer.problems.map(({ text }) => text)).toEqual([
      "Name a · Part 2 lies wholly below the plate, 15 mm deep: it is not printed",
      "Name a is 15 mm deep in the plate; that part is not printed",
    ]);
  });

  it("says once what the print check and the layer check both found, and keeps it for another object", async () => {
    const found = (id: string) => ({ kind: "thinWall", level: "hint", value: 0.4, areaMm2: 5, ids: [id], name: `Name ${id}` });
    const { answer } = await check([object("a"), object("b")], {
      check_print: print({ thinWalls: { measured: true, places: [{ id: "a", name: "Name a", thinnestMm: 0.4, areaMm2: 9 }] } }),
      check_clearance: clearance(["a", "b"]), check_layers: layers([found("a"), found("b")]),
    });
    expect(answer.problems.map(({ ids }) => ids)).toEqual([["a"]]);
    expect(answer.toAsk.map(({ ids }) => ids)).toEqual([["b"]]);
  });

  it("names every object with an overhang, also beside the steepest one of the print check", async () => {
    // Both checks name an object as the interface shows it, so two can have one name.
    const found = (id: string) => ({ kind: "overhang", level: "problem", value: 65, areaMm2: 5, ids: [id], name: "Shown name" });
    const overhangs = { angle: 45, areaMm2: 90, steepestDegrees: 70, steepestOn: "Shown name", steepestId: "a" };
    const { answer } = await check([object("a"), object("b")], { ...clean(["a", "b"]), check_print: print({ overhangs }), check_layers: layers([found("a"), found("b")]) });
    expect(answer.toAsk.map(({ kind, ids }) => [kind, ids])).toEqual([["overhang", []], ["overhang", ["b"]]]);
  });

  it("says a clearance was checked only where parts were compared, and never that a pair it could not measure lies apart", async () => {
    const objects = [object("a"), object("b")];
    const apart = await check(objects, clean(["a", "b"]));
    expect(apart.answer.checked.join()).not.toContain("Clearance of");
    expect(apart.answer.notChecked.join()).toContain("as they lie apart: Name a, Name b");
    const far = await check(objects, { ...clean([]), check_clearance: clearance(["a", "b"], { clearCount: 1 }) });
    expect(far.answer.checked.join()).toContain("Clearance of 2 parts");
    const failed = await check(objects, { ...clean([]), check_clearance: clearance(["a", "b"], { unchecked: [{ a: "a", b: "b" }] }) });
    expect(failed.answer.notChecked.join()).toContain("The gap of one pair of parts, too large or failed: Name a and Name b");
    expect(failed.answer.notChecked.join()).not.toContain("lie apart");
  });

  it("names a part of an object once, and the open bodies without layers also when the print check failed", async () => {
    const parts = [1, 2].map((number) => ({ ...part("a"), key: `a#${number}`, name: `Name a · Part ${number}`, part: number }));
    const { answer } = await check([object("a"), object("b")], {
      check_print: new Error("timeout"),
      check_clearance: { ...clearance([]), parts, touching: [{ a: "a#1", b: "a#2" }] },
      check_layers: { ...layers(), unchecked: [{ id: "b", name: "Name b" }] },
    });
    expect(answer.toAsk[0]).toMatchObject({ text: "Name a · Part 1 and Name a · Part 2 touch: printed like this they join", ids: ["a"] });
    expect(answer.notChecked).toContain("Layers of Name b: not a closed body");
  });

  it("gives each lid its place: it goes on, it is tight, it does not go on, or it was not measured", async () => {
    const lid = (id: string, more: Params) => ({ lid: id, body: "box", ...more });
    const { answer } = await check(["box", "l1", "l2", "l3", "l4"].map((id) => object(id)), {
      ...clean([]),
      check_clearance: clearance(["box", "l1", "l2", "l3", "l4"], { leastLidGap: 0.1, closedLids: [
        lid("l1", { goesOn: true, gapMm: 0.2, tooTight: false }), lid("l2", { goesOn: true, gapMm: 0.05, tooTight: true }),
        lid("l3", { goesOn: false, volumeMm3: 7 }), lid("l4", { notChecked: "kind" }), { lid: "box", body: "box", notChecked: "changed" },
      ] }),
    });
    expect(answer.checked).toContain("Name l1 on Name box: it goes on with 0.2 mm of room beside it");
    expect(answer.toAsk.map(({ kind, ids }) => [kind, ids])).toEqual([["lidTight", ["l2", "box"]]]);
    expect(answer.problems.map(({ kind, ids }) => [kind, ids])).toEqual([["lidFit", ["l3", "box"]]]);
    expect(answer.notChecked).toContain("Fit not measured. Name l4 on Name box: it does not go straight down");
    expect(answer.notChecked).toContain("Fit not measured. The lid in Name box: it is no longer the lid of its box as that is now");
  });

  it("names what no check could read, a check that failed and a design that changed meanwhile", async () => {
    const { answer } = await check([object("a"), object("b")], { ...clean(["a"]), check_clearance: clearance(["a"], { notClosed: ["Name b"] }), check_layers: new Error("out of memory") });
    expect(answer.notChecked).toContain("Clearance of Name b: not a closed body");
    expect(answer.notChecked).toContain("Layer check failed: out of memory");
    const down = new Error("No open Layerling editors found");
    await expect(check([object("a")], { check_print: down, check_clearance: down, check_layers: down })).rejects.toThrow("No open Layerling editors");
    let width = 80;
    const changing = await finalCheck(async (action: string) => (action === "list_objects" ? { objects: [object("a", { dimensions: { width: width++, depth: 1, height: 1 } })] } : action === "printer_play" ? { measured: false, printer: null } : (clean(["a"]) as Params)[action]), {}) as Answer;
    expect(changing.notChecked.join()).toContain("it changed during the check");
    expect(changing.notChecked.join()).toContain("play of this printer");
  });

  it("keeps the answer short for a design with a thousand contacts", async () => {
    const ids = Array.from({ length: 1000 }, (_, index) => `b${index}`);
    const { answer } = await check(ids.map((id) => object(id)), { ...clean(ids), check_clearance: clearance(ids, { touching: ids.slice(1).map((id, index) => ({ a: ids[index], b: id })) }) });
    expect(answer.toAsk).toHaveLength(11);
    expect(answer.toAsk[10].text).toBe("989 more like this: layerling_check_clearance lists them all");
  });
});
