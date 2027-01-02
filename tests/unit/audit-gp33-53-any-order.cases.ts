// The tests of audit-gp33-53-any-order.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 34, 37, 39]);
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mergedDesign, withWorkplanePlaced } from "@/lib/serverDesignMerge";
import { designPartsOf, designSidesOf, joinedSides, sameNotes, serverDesignParts, THIS_TAB, type DesignSides, type HeldDesignState, type OpenedServerFile, type PackedDesignParts, type ServerOpening } from "@/lib/serverDesignParts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SavedTape } from "@/lib/tapeStore";
import { NOTE_COUNT_LIMIT } from "@/lib/workplaneNotes";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * The rules of lib/serverDesignParts.ts for the bodies and what stands beside the scene. First each for itself, then two
 * computers and a server in any order: the real module and the real merges, the page and the editor as a small model.
 */
const note = (id: string, text = id): WorkplaneNote => ({ id, text, x: 0, y: 0, z: 0 });
const point = (id: string, x: number) => ({ id, x, y: 0, z: 0 });
const tape = (...list: [segment: number, from: number, to: number, xFrom: number, xTo: number][]): SavedTape => ({
  points: [...new Map(list.flatMap(([, from, to, xFrom, xTo]) => [point(`tape-point-${from}`, xFrom), point(`tape-point-${to}`, xTo)]).map((entry) => [entry.id, entry])).values()],
  segments: list.map(([segment, from, to]) => ({ id: `tape-segment-${segment}`, startId: `tape-point-${from}`, endId: `tape-point-${to}` })),
});
const measured = (kept: SavedTape | null) => (kept?.segments ?? []).map((segment) => [segment.startId, segment.endId].map((id) => kept!.points.find((entry) => entry.id === id)!.x).join("-")).sort();
const plane = (y: number) => ({ origin: { x: 0, y, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } });
const beside = (more: Parameters<typeof designSidesOf>[0] = {}) => designSidesOf({ workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: "1.0 mm", ...more });
const stateOf = (body: string, notes: WorkplaneNote[] = []): HeldDesignState => {
  const shapes = [{ id: "a", name: body }] as unknown as WorkplaneShape[];
  return { shapes, history: [editorHistoryEntry(shapes, [], notes, plane(0))], historyIndex: 0, assets: [], attachments: [], bodies: body };
};
function memory() {
  const held = new Map<string, string>();
  return { held, getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value), removeItem: (key: string) => void held.delete(key) };
}
/** What a file holding `base` is known to have had, as the page asks for it. */
function known(base: DesignSides) {
  const holder = serverDesignParts();
  holder.opened(designPartsOf(stateOf("x")), { revision: "r1", bodies: "x", sides: base, storedAt: 1, copyBodies: "x" });
  return holder.knownSides()!;
}
const join = (base: DesignSides, mine: DesignSides, theirs: DesignSides, bodies: "mine" | "theirs" | "both" = "mine") => joinedSides(known(base), mine, theirs, bodies);

describe("what stands beside the scene, put together", () => {
  it("measurements: added on both sides under the same ids, both stay, each with ids of its own", () => {
    const base = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5]) });
    const merged = join(base, beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 3, 4, 10, 15]) }), beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 3, 4, 20, 25]) })).tape!;
    expect(measured(merged)).toEqual(["0-5", "10-15", "20-25"]);
    expect(new Set(merged.segments.map((entry) => entry.id)).size).toBe(3);
    expect(new Set(merged.points.map((entry) => entry.id)).size).toBe(merged.points.length);
    // Those of here keep theirs.
    expect(merged.segments.slice(0, 2).map((entry) => entry.id)).toEqual(["tape-segment-1", "tape-segment-2"]);
  });

  it("a chain of them: a point moved here stays shared by those of here, one added to it there keeps the place it was measured from", () => {
    const base = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 2, 3, 5, 9]) });
    const mine = beside({ tapeMeasurements: tape([1, 1, 2, 0, 6], [2, 2, 3, 6, 9]) });
    const theirs = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 2, 3, 5, 9], [3, 2, 4, 5, 30]) });
    const merged = join(base, mine, theirs).tape!;
    expect(measured(merged)).toEqual(["0-6", "5-30", "6-9"]);
    expect(merged.segments[0]!.endId).toBe(merged.segments[1]!.startId);
  });

  it("removed on one side: gone; removed here and moved there: the moved one; hidden follows who switched it", () => {
    const base = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 3, 4, 10, 15]) });
    expect(measured(join(base, beside({ tapeMeasurements: tape([1, 1, 2, 0, 5]) }), base).tape)).toEqual(["0-5"]);
    expect(join(base, base, beside()).tape).toBeNull();
    expect(measured(join(base, beside(), beside({ tapeMeasurements: tape([1, 1, 2, 0, 7], [2, 3, 4, 10, 15]) })).tape)).toEqual(["0-7"]);
    expect(join(base, base, beside({ tapeMeasurements: { ...tape([1, 1, 2, 0, 5], [2, 3, 4, 10, 15]), hidden: true } })).tape?.hidden).toBe(true);
  });

  it("put together once more because the design could not be stored: no measurement comes twice", () => {
    const base = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5]) });
    const theirs = beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 3, 4, 20, 25]) });
    const first = join(base, beside({ tapeMeasurements: tape([1, 1, 2, 0, 5], [2, 3, 4, 10, 15]) }), theirs);
    expect(measured(join(base, first, theirs).tape)).toEqual(["0-5", "10-15", "20-25"]);
  });

  it("settings that belong together stay together: another printer there, another width here", () => {
    const base = beside();
    const mine = beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 333, gridColor: "#111111" } });
    const theirs = beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, printer: "other", edgeColor: "#222222" }, snapGrid: "0.5 mm" });
    const pick = ({ workspace: { width, depth, printer, gridColor, edgeColor }, snapGrid }: DesignSides) => [width, depth, printer, gridColor, edgeColor, snapGrid];
    expect(pick(join(base, mine, theirs))).toEqual([333, mine.workspace.depth, mine.workspace.printer, "#111111", "#222222", "0.5 mm"]);
    // The bodies come from there: so do the plates they stand on.
    expect(pick(join(base, mine, theirs, "theirs")).slice(0, 4)).toEqual([256, 256, "other", "#111111"]);
    expect(pick(join(base, mine, base, "both"))[0]).toBe(base.workspace.width);
  });

  it("a workplane placed on both sides goes with the bodies that stand on it", () => {
    const placed = (y: number) => beside({ placementWorkplane: plane(y), placementElevation: y });
    expect((["mine", "theirs", "both"] as const).map((bodies) => join(placed(0), placed(5), placed(9), bodies).workplane.origin.y)).toEqual([5, 9, 9]);
    // Placed on one side only, that one, whose bodies ever it are.
    expect([join(placed(0), placed(5), placed(0), "theirs").workplane.origin.y, join(placed(0), placed(0), placed(9), "mine").workplane.origin.y]).toEqual([5, 9]);
  });

  it("a setting that came with a newer version of the program counts as nobody's change", () => {
    const before = known(beside());
    before.sides.delete("set:edgeColor");
    const theirs = beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, edgeColor: "#222222" } });
    expect(joinedSides(before, beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, edgeColor: "#111111" } }), theirs, "mine").workspace.edgeColor).toBe("#222222");
  });
});

describe("the record a browser keeps of a server file", () => {
  const file = (more: Partial<OpenedServerFile> = {}): OpenedServerFile => ({ revision: "r1", bodies: "x", sides: beside(), storedAt: 10, copyBodies: "x", ...more });
  const opened = () => {
    const storage = memory();
    const holder = serverDesignParts("p", storage);
    holder.opened(designPartsOf(stateOf("x")), file());
    return { storage, holder, again: () => serverDesignParts("p", storage) };
  };
  /** What a page loaded again finds: whether the stored copy goes back to the record, and whether something of it is unsent. */
  const found = (holder: ReturnType<typeof serverDesignParts>, at: number, state: HeldDesignState) => [holder.restore(at, designPartsOf(state), state.bodies), holder.unsent(designPartsOf(state), state.bodies), holder.unsure()];

  it("knows after a reload what never went, and says where it cannot know", () => {
    const { storage, holder, again } = opened();
    expect(found(again(), 10, stateOf("x"))).toEqual([true, false, false]);
    holder.handedOn(20, "y", designPartsOf(stateOf("y")));
    // Handed on and stored, or the page went before it was.
    expect([found(again(), 20, stateOf("y")), found(again(), 10, stateOf("x"))]).toEqual([[true, true, false], [true, false, false]]);
    // Stored by nobody the record knows.
    expect(found(again(), 30, stateOf("z"))).toEqual([false, false, true]);
    // But one that holds just what the file held is known all the same.
    expect(found(again(), 30, stateOf("x"))).toEqual([true, false, false]);
    storage.held.clear();
    expect(found(again(), 20, stateOf("y"))).toEqual([false, false, false]);
    for (const broken of ["{", "null", "{\"base\":1,\"copies\":[]}", "{\"copies\":[[1]]}", "{\"base\":{\"revision\":\"r2\",\"files\":[],\"notes\":[[1]]},\"copies\":[]}", "{\"base\":{\"revision\":\"r2\",\"files\":[],\"notes\":[],\"sides\":7},\"copies\":[]}"]) {
      storage.held.set("layerling.serverBase.p", broken);
      expect([found(again(), 30, stateOf("x")), again().knownSides()]).toEqual([[false, false, false], null]);
    }
  });

  it("a state sent before the browser had stored it: the older copy is not taken for a change of it", () => {
    const { holder, again } = opened();
    holder.handedOn(20, "a30", designPartsOf(stateOf("a30")));
    holder.stored(20);
    // Packed before the change was handed on, and sent.
    const packed = holder.packing(designPartsOf(stateOf("a40")), null, "a40", beside());
    holder.sent(packed, "r2");
    const later = again();
    expect(found(later, 20, stateOf("a30"))).toEqual([false, false, true]);
    expect(later.merged(designPartsOf(stateOf("a30")), designPartsOf(stateOf("a40")), { mine: "a30", theirs: "a40", unsure: true }).bodies).toBe("both");
    // Handed on after it was packed: that one goes back to it.
    holder.handedOn(30, "a40", designPartsOf(stateOf("a40")));
    expect(found(again(), 30, stateOf("a40"))).toEqual([true, false, false]);
  });

  it("a save by hand after a state was taken: nothing is unsent, and the copy stored after it is known", () => {
    const { holder, again } = opened();
    holder.came(stateOf("z"), file({ revision: "r2", bodies: "z", storedAt: 20, copyBodies: "z" }));
    holder.take(designPartsOf(stateOf("x")), { mine: "x", theirs: "z" });
    holder.sent(holder.packing(designPartsOf(stateOf("z")), null, "z", beside()), "r3");
    expect(found(again(), 20, stateOf("z"))).toEqual([true, false, false]);
  });

  it("a hand-over while a state waits: both copies stay known, against the state before", () => {
    const { holder, again } = opened();
    holder.came(stateOf("z"), file({ revision: "r2", bodies: "z", storedAt: 20, copyBodies: "z" }));
    holder.handedOn(30, "y", designPartsOf(stateOf("y")));
    expect([found(again(), 30, stateOf("y")), found(again(), 20, stateOf("z"))]).toEqual([[true, true, false], [true, true, false]]);
    const later = again();
    later.restore(30, designPartsOf(stateOf("y")), "y");
    expect([later.standsOn("r1"), later.standsOn("r2")]).toEqual([true, false]);
  });

  it("a state refused at a limit: nothing goes, after a reload as well, until one is taken or sent", () => {
    const { holder, again } = opened();
    const many = Array.from({ length: NOTE_COUNT_LIMIT }, (_, index) => note(`n${index}`));
    holder.came(stateOf("z", many), file({ revision: "r2", bodies: "z", storedAt: 20, copyBodies: "z" }));
    expect(holder.take(designPartsOf(stateOf("y", [note("mine")])), { mine: "y", theirs: "z" })?.limit).toBe("notes");
    expect([holder.full, holder.standsOn("r2"), holder.savesOver("r2")]).toEqual([true, false, "r1"]);
    holder.handedOn(30, "y", designPartsOf(stateOf("y")));
    const later = again();
    const opening = later.start({ at: 30, mine: designPartsOf(stateOf("y")), bodies: "y" });
    expect([later.full, later.owes, later.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: false })]).toEqual([true, false, "no"]);
    // Read again at that revision: changed here and there, so the version of here is kept.
    expect(later.merged(designPartsOf(stateOf("y")), designPartsOf(stateOf("z")), { mine: "y", theirs: "z", sameFile: later.standsOn("r2") }).bodies).toBe("both");
    later.opened(designPartsOf(stateOf("z")), file({ revision: "r2", bodies: "z", storedAt: 40, copyBodies: "z" }));
    expect([later.full, again().restore(40, designPartsOf(stateOf("z")), "z"), again().full]).toEqual([false, true, false]);
  });

  it("a refusal a full storage does not take: it stays in this page, and in place of the record after a reload", () => {
    const { storage, holder, again } = opened();
    holder.handedOn(20, "y", designPartsOf(stateOf("y")));
    const { setItem } = storage;
    const look = (parts: typeof holder) => {
      parts.restore(20, designPartsOf(stateOf("y")), "y");
      parts.start({ at: 20, mine: designPartsOf(stateOf("y")), bodies: "y" });
      return [parts.full, parts.owes];
    };
    // Nothing goes in at all.
    storage.setItem = () => { throw new Error("full"); };
    holder.refuse();
    expect(look(holder)).toEqual([true, false]);
    // Not longer than what is there, as in a browser.
    storage.setItem = (key, value) => {
      if (value.length > (storage.getItem(key)?.length ?? 0)) throw new Error("full");
      setItem.call(storage, key, value);
    };
    holder.refuse();
    expect([look(holder), look(again())]).toEqual([[true, false], [true, false]]);
    storage.setItem = setItem;
    // Another tab took the state that was refused here: the record is of that file now.
    const { holder: second, storage: shared } = opened();
    const room = shared.setItem;
    shared.setItem = () => { throw new Error("full"); };
    second.refuse();
    shared.setItem = room;
    const other = serverDesignParts("p", shared);
    other.opened(designPartsOf(stateOf("z")), file({ revision: "r2", bodies: "z", storedAt: 40, copyBodies: "z" }));
    second.restore(40, designPartsOf(stateOf("z")), "z");
    expect(second.full).toBe(false);
  });

  it("saved by hand with nothing changed: the copy that was opened or taken stays named, also when its bodies read differently", () => {
    const { storage, holder, again } = opened();
    const copies = () => JSON.parse(storage.getItem("layerling.serverBase.p")!).copies;
    holder.sent(holder.packing(designPartsOf(stateOf("x")), null, "x", beside({ drawingInfo: { number: "N2" } })), "r2");
    expect(copies()).toEqual([[10, true]]);
    holder.came(stateOf("z"), file({ revision: "r3", bodies: "z", storedAt: 20, copyBodies: "z" }));
    holder.take(designPartsOf(stateOf("x")), { mine: "x", theirs: "z" });
    holder.sent(holder.packing(designPartsOf(stateOf("z")), null, "z"), "r4");
    expect([copies(), found(again(), 20, stateOf("read again"))]).toEqual([[[20, true]], [true, false, false]]);
    // Another content was sent: that copy does not go back to it.
    holder.sent(holder.packing(designPartsOf(stateOf("y")), null, "y"), "r5");
    expect(copies()).toEqual([]);
  });

  it("opened from the server a design is not stopped any more; what another tab saved beside the bodies is known here", () => {
    const { storage, holder, again } = opened();
    const later = again();
    later.start({ at: 99, mine: designPartsOf(stateOf("y")), bodies: "y" });
    expect(later.full).toBe(true);
    later.opened(designPartsOf(stateOf("x")), file({ storedAt: 50 }));
    expect(later.full).toBe(false);
    const other = serverDesignParts("p", storage);
    other.restore(50, designPartsOf(stateOf("x")), "x");
    other.sent(other.packing(designPartsOf(stateOf("x")), null, "x", beside({ drawingInfo: { number: "N2" } })), "r2");
    holder.wroteElsewhere("r2");
    expect([holder.standsOn("r2"), holder.knownSides()?.sides.get("number")]).toEqual([true, "\"N2\""]);
  });

  it("opened with something unsent and sent by itself: the copy that was opened stays named, also when its bodies read differently", () => {
    const { holder, again } = opened();
    const [mine, theirs] = [stateOf("y"), stateOf("z")];
    // Changed here, a file as it is there: the copy stored is that of here.
    holder.opened(designPartsOf(theirs), file({ revision: "r2", bodies: "z", storedAt: 20, copyBodies: "y" }));
    holder.start({ at: 20, mine: designPartsOf(mine), bodies: "y" });
    holder.sent(holder.packing(designPartsOf(mine), null, "y"), "r3");
    const later = again();
    expect([found(later, 20, stateOf("read again")), later.full]).toEqual([[true, false, false], false]);
  });

  /** Another tab stores this and names it in its record; this one reads it, whatever its editor shows by then. */
  const fromOtherTab = ({ storage, holder }: Pick<ReturnType<typeof opened>, "storage" | "holder">, at: number, state: HeldDesignState, base?: { file: OpenedServerFile; state: HeldDesignState }) => {
    const other = serverDesignParts("p", storage);
    if (base) other.opened(designPartsOf(base.state), base.file);
    else other.restore(JSON.parse(storage.getItem("layerling.serverBase.p")!).copies[0][0], designPartsOf(stateOf("x")), "x");
    if (!base) other.handedOn(at, state.bodies, designPartsOf(state));
    storage.setItem("layerling.serverBase.p", JSON.stringify({ ...JSON.parse(storage.getItem("layerling.serverBase.p")!), tab: "other" }));
    holder.restore(at, designPartsOf(state), state.bodies);
  };

  it("a clean tab does not count as sending what it shows, also when the other tab has stored something newer since", () => {
    const it = opened();
    const { holder } = it;
    let shows = stateOf("x");
    holder.holds = () => shows;
    fromOtherTab(it, 20, stateOf("y"));
    shows = stateOf("y");
    // A note more on the same bodies, which the editor does not read anew; then other bodies while a drag is held.
    fromOtherTab(it, 30, stateOf("y", [note("n1")]));
    expect(holder.busy()).toBe(false);
    fromOtherTab(it, 40, stateOf("w", [note("n1")]));
    expect(holder.busy()).toBe(false);
    // Changed here: its own from then on, whatever the other tab stores.
    shows = stateOf("v");
    expect(holder.busy()).toBe(true);
    fromOtherTab(it, 50, stateOf("u"));
    expect(holder.busy()).toBe(true);
  });

  it("stopped here, opened from the server in another tab: this one goes on once its editor shows that state, not before", () => {
    const { storage, again } = opened();
    const holder = again();
    let shows = stateOf("y");
    holder.start({ at: 99, mine: designPartsOf(shows), bodies: "y" });
    holder.holds = () => shows;
    expect(holder.full).toBe(true);
    fromOtherTab({ storage, holder }, 40, stateOf("z"), { state: stateOf("z"), file: file({ revision: "r2", bodies: "z", storedAt: 40, copyBodies: "z" }) });
    holder.shows();
    expect(holder.full).toBe(true);
    shows = stateOf("z");
    holder.shows();
    expect([holder.full, holder.standsOn("r2")]).toEqual([false, true]);
    // The same after a refusal the full storage took only without the rest of the record.
    const tight = opened();
    const { setItem } = tight.storage;
    tight.storage.setItem = (key, value) => {
      if (value.length > (tight.storage.getItem(key)?.length ?? 0)) throw new Error("full");
      setItem(key, value);
    };
    tight.holder.refuse();
    tight.storage.setItem = setItem;
    tight.holder.restore(20, designPartsOf(stateOf("y")), "y");
    shows = stateOf("y");
    tight.holder.holds = () => shows;
    fromOtherTab(tight, 40, stateOf("z"), { state: stateOf("z"), file: file({ revision: "r3", bodies: "z", storedAt: 40, copyBodies: "z" }) });
    tight.holder.shows();
    expect(tight.holder.full).toBe(true);
    shows = stateOf("z");
    tight.holder.shows();
    expect(tight.holder.full).toBe(false);
    // Taken into the browser there: no file, nothing to stop.
    storage.held.clear();
    holder.stopped = true;
    // Tied to another file nobody has a record of is something else.
    holder.wroteElsewhere(undefined);
    expect(holder.full).toBe(true);
    holder.wroteElsewhere(null);
    expect(holder.full).toBe(false);
  });

  it("refused at a limit: a tab still on the file before, or that file under another name, does not lift it", () => {
    const { storage, holder, again } = opened();
    let shows = stateOf("x");
    holder.holds = () => shows;
    const other = again();
    other.restore(10, designPartsOf(stateOf("x")), "x");
    holder.refuse();
    other.handedOn(20, "y", designPartsOf(stateOf("y")));
    storage.setItem("layerling.serverBase.p", JSON.stringify({ ...JSON.parse(storage.getItem("layerling.serverBase.p")!), tab: "other" }));
    holder.restore(20, designPartsOf(stateOf("y")), "y");
    shows = stateOf("y");
    holder.shows();
    expect(holder.full).toBe(true);
    // One tab, its storage full: the record before stays, and is renamed.
    for (const twice of [false, true]) for (const renamedBy of ["this tab", "another"]) {
      const tight = opened();
      const { setItem } = tight.storage;
      tight.storage.setItem = (key, value) => {
        if (value.length > (tight.storage.getItem(key)?.length ?? 0)) throw new Error("full");
        setItem(key, value);
      };
      tight.holder.refuse();
      if (twice) tight.holder.refuse();
      if (renamedBy === "this tab") tight.holder.followed("r1", "r2");
      else {
        tight.again().followed("r1", "r2");
        tight.holder.wroteElsewhere("r2");
      }
      tight.holder.restore(10, designPartsOf(stateOf("x")), "x");
      expect([twice, renamedBy, tight.holder.full]).toEqual([twice, renamedBy, true]);
    }
  });

  it("a refusal read from the record is about the file named there: a newer one lifts it, also after a reload, the same one does not", () => {
    const reloaded = opened();
    reloaded.holder.refuse();
    const later = reloaded.again();
    later.restore(10, designPartsOf(stateOf("x")), "x");
    expect(later.full).toBe(true);
    later.holds = () => stateOf("z");
    const onNewer = { state: stateOf("z"), file: file({ revision: "r2", bodies: "z", storedAt: 40, copyBodies: "z" }) };
    fromOtherTab({ storage: reloaded.storage, holder: later }, 40, stateOf("z"), onNewer);
    later.shows();
    expect(later.full).toBe(false);
    // Refused once and opened anew; then another tab is refused on the newer file, and a third one still on that writes.
    const { storage, holder } = opened();
    holder.refuse();
    holder.opened(designPartsOf(stateOf("z")), onNewer.file);
    let shows = stateOf("z");
    holder.holds = () => shows;
    const key = "layerling.serverBase.p";
    const record = { ...JSON.parse(storage.getItem(key)!), tab: "other" };
    storage.setItem(key, JSON.stringify({ ...record, refused: true }));
    holder.restore(40, designPartsOf(shows), "z");
    storage.setItem(key, JSON.stringify({ ...record, copies: [[50, false]] }));
    shows = stateOf("w");
    holder.restore(50, designPartsOf(shows), "w");
    holder.shows();
    expect(holder.full).toBe(true);
  });

  it("back at what the other tab stored before, by Undo here: that is a change of this tab", () => {
    const it = opened();
    const { holder } = it;
    let shows = stateOf("x");
    holder.holds = () => shows;
    fromOtherTab(it, 20, stateOf("y"));
    shows = stateOf("y");
    holder.shows();
    fromOtherTab(it, 30, stateOf("z"));
    expect(holder.onlyShows()).toBe(true);
    shows = stateOf("z");
    holder.shows();
    shows = stateOf("y");
    expect([holder.busy(), holder.onlyShows()]).toEqual([true, false]);
  });

  it("opened while another tab was sending: shown only, until it is changed here", () => {
    const open = () => {
      const it = opened();
      const holder = it.again();
      holder.leaveToOtherTab();
      holder.start({ at: 10, mine: designPartsOf(stateOf("y")), bodies: "y" });
      return { ...it, holder };
    };
    const clean = open();
    clean.holder.holds = () => stateOf("y");
    fromOtherTab(clean, 20, stateOf("z"));
    expect([clean.holder.busy(), clean.holder.onlyShows()]).toEqual([false, true]);
    // Changed, handed on, and back again: its own.
    const changed = open();
    changed.holder.holds = () => stateOf("y");
    changed.holder.handedOn(15, "own", designPartsOf(stateOf("own")));
    fromOtherTab(changed, 20, stateOf("z"));
    expect([changed.holder.busy(), changed.holder.onlyShows()]).toEqual([true, false]);
  });

  it("a tab that knew nothing of the file has its change for its own, also once another tab's copy tells what the file held", () => {
    const it = opened();
    const holder = it.again();
    holder.leaveToOtherTab();
    holder.start({ at: 10, mine: designPartsOf(stateOf("y")), bodies: "y" });
    let shows = stateOf("own");
    holder.holds = () => shows;
    fromOtherTab({ storage: it.storage, holder }, 20, stateOf("z"));
    expect([holder.busy(), holder.onlyShows()]).toEqual([true, false]);
    shows = stateOf("z");
    expect([holder.busy(), holder.onlyShows()]).toEqual([false, true]);
  });

  it("while a state waits for a drag to end, what stands beside the scene is compared with that one: the page has it already", () => {
    const { holder } = opened();
    holder.came(stateOf("z"), file({ revision: "r2", bodies: "z", sides: beside({ drawingInfo: { number: "N2" } }) }));
    expect([holder.knownSides()?.sides.get("number"), holder.knownSides()?.bodies]).toEqual(["\"N2\"", "z"]);
  });

  it("a storage that is full keeps the record before, which does not name what was stored since", () => {
    const { storage, holder, again } = opened();
    const { setItem } = storage;
    storage.setItem = () => { throw new Error("full"); };
    holder.handedOn(20, "y", designPartsOf(stateOf("y")));
    storage.setItem = setItem;
    expect([found(again(), 20, stateOf("y")), found(again(), 10, stateOf("x"))]).toEqual([[false, false, true], [true, false, false]]);
  });

  it("another tab wrote the file: a new name of it is followed, its content only with the copy that tab stored", () => {
    const { storage, holder } = opened();
    const other = serverDesignParts("p", storage);
    other.restore(10, designPartsOf(stateOf("x")), "x");
    other.followed("r1", "r2");
    const packed = holder.packing(designPartsOf(stateOf("x")), null, "x");
    holder.wroteElsewhere("r2");
    expect([holder.standsOn("r2"), holder.savesOver("r2", packed)]).toEqual([true, "r2"]);
    other.handedOn(20, "y", designPartsOf(stateOf("y")));
    other.sent(other.packing(designPartsOf(stateOf("y")), null, "y"), "r3");
    holder.wroteElsewhere("r3", { at: 10, mine: designPartsOf(stateOf("x")), bodies: "x" });
    expect([holder.standsOn("r2"), holder.savesOver("r3")]).toEqual([true, "r2"]);
    holder.wroteElsewhere("r3", { at: 20, mine: designPartsOf(stateOf("y")), bodies: "y" });
    expect([holder.standsOn("r3"), holder.unsent(designPartsOf(stateOf("y")), "y")]).toEqual([true, false]);
  });

  it("an older state of the file opened again after a save: the next one goes over that revision, not over the newer", () => {
    const { holder } = opened();
    const first = holder.packing(designPartsOf(stateOf("y")), null, "y");
    holder.sent(holder.packing(designPartsOf(stateOf("y")), null, "y"), "r2");
    holder.opened(designPartsOf(stateOf("x")), file({ revision: "r1", bodies: "x", storedAt: 30, copyBodies: "x" }));
    const packed = holder.packing(designPartsOf(stateOf("x")), null, "x");
    // One packed before that save follows it: nobody else wrote in between.
    expect([holder.savesOver("r2", packed), holder.savesOver("r2", first)]).toEqual(["r1", "r2"]);
  });

  it("a clean tab that only shows what another one stored does not count as sending it, until it is changed or opened here", () => {
    const { storage, holder } = opened();
    const other = serverDesignParts("p", storage);
    other.restore(10, designPartsOf(stateOf("x")), "x");
    other.handedOn(20, "y", designPartsOf(stateOf("y")));
    // The names of the tabs differ, as in a browser.
    const from = (tab: string) => storage.setItem("layerling.serverBase.p", JSON.stringify({ ...JSON.parse(storage.getItem("layerling.serverBase.p")!), tab }));
    from("other");
    holder.holds = () => stateOf("y");
    holder.restore(20, designPartsOf(stateOf("y")), "y");
    expect([holder.unsent(designPartsOf(stateOf("y")), "y"), holder.busy()]).toEqual([true, false]);
    holder.holds = () => stateOf("z");
    expect(holder.busy()).toBe(true);
    // Changed and back again: this tab stored it now, and sends it.
    holder.handedOn(30, "y", designPartsOf(stateOf("y")));
    holder.holds = () => stateOf("y");
    expect(holder.busy()).toBe(true);
    // An editor opened on it sends it as well.
    from("other");
    holder.restore(30, designPartsOf(stateOf("y")), "y");
    expect(holder.busy()).toBe(false);
    holder.start({ at: 30, mine: designPartsOf(stateOf("y")), bodies: "y" });
    expect([holder.owes, holder.busy()]).toEqual([true, true]);
  });

  it("another tab leaves it to this one only while this one has something to send", () => {
    const { holder } = opened();
    holder.holds = () => stateOf("x");
    expect(holder.busy()).toBe(false);
    holder.holds = () => stateOf("y");
    expect(holder.busy()).toBe(true);
    // The editor is gone, its save on its way or tried again later.
    holder.holds = null;
    const ended = holder.begin();
    expect(holder.busy()).toBe(true);
    ended();
    expect(holder.busy()).toBe(false);
    const opening = holder.start({ at: 10, mine: designPartsOf(stateOf("x")), bodies: "x" });
    holder.mayGo({ owed: true, stopped: false, opening, running: true, held: false, gone: true });
    expect(holder.busy()).toBe(true);
    holder.gaveUp();
    expect(holder.busy()).toBe(false);
  });
});

function rolls(seed: number) {
  let value = seed * 2654435761 + 1;
  return (below: number) => {
    value = (Math.imul(value ^ (value >>> 15), 2246822519) + 0x9e3779b9) | 0;
    value = Math.imul(value ^ (value >>> 13), 3266489917);
    return ((value ^ (value >>> 16)) >>> 0) % below;
  };
}

type Design = { state: HeldDesignState; sides: DesignSides };
/** Ways to do it that lose something. The last four are what the first version of the record did. */
type Fault = "main" | "no copy" | "no reload" | "trusts any copy" | "refusal forgotten" | "an open tab has it" | "over the page's revision" | "not kept";
type Options = {
  answersLost?: boolean;
  /** The page goes between any two of its writes. */
  crashes?: boolean;
  /** One write of the browser's storage is refused, any of them. */
  refusals?: boolean;
  /** Computer a has the design in two tabs. */
  tabs?: boolean;
  /** Both sides together hold too much, now and then. */
  limits?: boolean;
  fault?: Fault;
};
const REFUSED = new Error("the browser refused");

function simulate(seed: number, options: Options = {}) {
  const random = rolls(seed);
  const found: string[] = [];
  const did = { uploads: 0, copies: 0, reloads: 0, unsentAfterReload: 0, merges: 0, renames: 0, handedOnWaiting: 0, byHand: 0, crashes: 0, refusals: 0, unsure: 0, keptUnstored: 0, keptStored: 0, limits: 0, otherTabBusy: 0, stopLifted: 0 };
  /** Which body each was made from. */
  const from = new Map<string, string | null>([["x", null]]);
  /** What a browser's storage or the server had once. The rest goes with the page, whatever the rules are. */
  const safe = new Set(["x"]);
  const excused = new Set<string>();
  const notes = new Map<string, boolean>();
  /** The last value the one computer that changes it has given. */
  const last = { number: "", revision: "", gridColor: "", edgeColor: "" };
  const tapes = new Map<number, boolean>();
  const copies: string[] = [];
  let made = 0;
  let tabsMade = 0;
  let clock = 0;
  let calm = false;
  const server = { revision: 1, held: { state: stateOf("x"), sides: beside() } as Design };
  const rev = () => `r${server.revision}`;
  const given = (sides: DesignSides) => ({ tapeMeasurements: sides.tape, cornerRulers: sides.rulers, drawingInfo: sides.drawing, workspace: sides.workspace, snapGrid: sides.snapGrid, placementWorkplane: sides.workplane, placementElevation: sides.placementElevation });
  /** `had`: whether the storage has had these bodies and notes, shared by the states that follow each other with the same ones. */
  type Copy = { at: number; state: HeldDesignState; had?: { stored: boolean } };

  /** What the tabs of one browser share: its storage, the stored copy, the list of designs, what stands beside the scene. */
  const browser = (name: "a" | "b") => {
    const held = memory();
    /** How many writes from now the page goes, or one is refused; 0: neither. `dead`: the page is gone, nothing of it is written any more. */
    const fate = { crashIn: 0, refuseIn: 0, dead: false };
    const write = (run: () => void) => {
      if (fate.dead) return;
      if (fate.crashIn > 0 && --fate.crashIn === 0) {
        fate.dead = true;
        return;
      }
      if (fate.refuseIn > 0 && --fate.refuseIn === 0) {
        did.refusals += 1;
        throw REFUSED;
      }
      run();
    };
    const storage = {
      getItem: held.getItem,
      setItem: (key: string, value: string) => write(() => held.setItem(key, value)),
      removeItem: (key: string) => write(() => held.removeItem(key)),
    };
    const tabs: ReturnType<typeof page>[] = [];
    /** The tabs that have not heard yet that the list is another one: they do once the tab that wrote it is done. */
    const news: ReturnType<typeof page>[] = [];
    const tell = () => { for (const tab of new Set(news.splice(0))) if (!fate.dead) tab.heard(); };
    return { name, held, fate, write, storage, tabs, news, tell, copy: { at: 0, state: stateOf("x") } as Copy, list: { file: "", at: 0 }, sides: beside(), highest: 0, refused: false };
  };
  type Browser = ReturnType<typeof browser>;

  function page(on: Browser) {
    const { name, fate, write } = on;
    /** This tab's id in the record. The module has one for all of them, so the storage puts each tab's own in its place; that of another tab stays. */
    let id = `${name}${++tabsMade}`;
    const storage = {
      ...on.storage,
      getItem: (key: string) => on.storage.getItem(key)?.replace(`"tab":"${id}"`, `"tab":"${THIS_TAB}"`) ?? null,
      setItem: (key: string, value: string) => on.storage.setItem(key, value.replace(`"tab":"${THIS_TAB}"`, `"tab":"${id}"`)),
    };
    let holder = serverDesignParts(name, storage);
    /** The page's own: the design as it has it, the file it is tied to, what is still to be stored. */
    let cached: Copy | null = null;
    let file = on.list.file;
    let toStore: Copy | null = null;
    /** What the storage refused of this page, or has not taken yet, or what it could not note for the other tabs (page.tsx, `onlyHere`). */
    let onlyHere = false;
    let behind = false;
    /** The copy as it was read from the storage, where the page has that one. */
    let read: Copy | null = null;
    let fetched: { held: Design; revision: string } | null = null;
    type Editor = { mine: HeldDesignState; opening: ServerOpening | null; pending: boolean; stopped: boolean; gone: boolean; held: string | null; running: boolean };
    let open: Editor | null = null;
    const gone: Editor[] = [];
    let queue: { by: Editor; packed: PackedDesignParts; held: Design; byHand?: boolean }[] = [];
    /** Puts right in the record what the faulty rule would have in it. */
    const asTheFaultHasIt = () => {
      const key = `layerling.serverBase.${name}`;
      const kept = JSON.parse(on.held.getItem(key) ?? "null");
      if (options.fault === "no reload") on.held.held.clear();
      if (!kept) return;
      if (options.fault === "trusts any copy") on.held.setItem(key, JSON.stringify({ ...kept, copies: [...kept.copies, [on.copy.at, false]] }));
      if (options.fault === "refusal forgotten") on.held.setItem(key, JSON.stringify({ ...kept, refused: undefined }));
    };
    const others = () => on.tabs.filter((tab) => tab !== own);
    const otherIsBusy = () => {
      const busy = others().some((tab) => tab.busy());
      if (busy) did.otherTabBusy += 1;
      return busy;
    };
    /** The editor has read what the page has. */
    const shows = () => {
      const was = holder.stopped;
      holder.shows();
      if (was && !holder.stopped) did.stopLifted += 1;
    };
    /** The list of designs is written: the other tabs hear of it. */
    const list = (change: Partial<Browser["list"]>) => {
      write(() => { on.list = { ...on.list, ...change }; });
      if (!fate.dead) on.news.push(...others());
    };
    const store = (copy: Copy) => write(() => {
      if (copy.at < on.copy.at) return;
      on.copy = copy;
      safe.add(copy.state.bodies);
    });
    /** A version of here becomes a design of its own: stored, then its card. False: nothing of it is left. */
    const keepCopy = (state: HeldDesignState) => {
      try {
        write(() => undefined);
        write(() => {
          copies.push(state.bodies);
          did.copies += 1;
        });
        return true;
      } catch {
        return false;
      }
    };
    /** Another tab's copy takes the place of a state that is in this page only: a design of its own first (page.tsx, `keepOnlyHere`). */
    const keepOnlyHere = (theirs: HeldDesignState) => {
      const mine = open?.mine ?? cached?.state;
      const somethingNew = toStore !== null && !(toStore.had?.stored && mine?.bodies === toStore.state.bodies && sameNotes(designPartsOf(mine).notes, designPartsOf(toStore.state).notes));
      if (!mine || !(onlyHere || somethingNew || holder.unnoted) || options.fault === "main" || options.fault === "not kept") return;
      if ((mine.bodies === theirs.bodies && sameNotes(designPartsOf(mine).notes, designPartsOf(theirs).notes)) || holder.wasInFile(designPartsOf(mine), mine.bodies)) return;
      if (cached === read && mine === read?.state) return;
      did.keptUnstored += 1;
      // Refused once more it stays in the page, as a design the browser asks about before the page goes.
      if (!keepCopy(mine) && !fate.dead) copies.push(mine.bodies);
      onlyHere = false;
      toStore = null;
    };
    /** What is here goes over the stored copy: a newer one of another tab, which this one did not hear of, is kept first (page.tsx). */
    const keepStoredByOther = (mine: HeldDesignState) => {
      const { at, state } = on.copy;
      if (options.fault === "not kept" || options.fault === "over the page's revision" || !cached || at <= cached.at || (mine.bodies === state.bodies && sameNotes(designPartsOf(mine).notes, designPartsOf(state).notes))) return;
      const look = serverDesignParts(name, storage);
      if (look.restore(at, designPartsOf(state), state.bodies) && !look.unsent(designPartsOf(state), state.bodies)) return;
      did.keptStored += 1;
      if (!keepCopy(state) && !fate.dead) copies.push(state.bodies);
    };
    const unsentHere = (): { state: HeldDesignState; unsure: boolean } | null => {
      if (options.fault === "main") return null;
      if (open) {
        const unsent = holder.unsent(designPartsOf(open.mine), open.mine.bodies);
        if (holder.unsure() || (unsent && !holder.onlyShows())) {
          keepStoredByOther(open.mine);
          return { state: open.mine, unsure: holder.unsure() };
        }
        if (!cached || (on.list.at <= cached.at && !(holder.ofAnotherTab() && on.copy.at > cached.at))) return unsent ? { state: open.mine, unsure: false } : null;
        const { at, state } = on.copy;
        const look = serverDesignParts(name, storage);
        if (!look.recorded() || (look.restore(at, designPartsOf(state), state.bodies) && !look.unsent(designPartsOf(state), state.bodies))) return null;
        if (unsent && state.bodies === open.mine.bodies && sameNotes(designPartsOf(state).notes, designPartsOf(open.mine).notes)) return { state: open.mine, unsure: false };
        return { state, unsure: true };
      }
      if (!holder.recorded() && !holder.unnoted) return null;
      if (cached && cached.at < on.copy.at) keepOnlyHere(on.copy.state);
      const entry = cached && cached.at >= on.copy.at ? cached : on.copy;
      if (!holder.recorded()) return holder.unsent(designPartsOf(entry.state), entry.state.bodies) ? { state: entry.state, unsure: entry !== cached } : null;
      const sure = holder.restore(entry.at, designPartsOf(entry.state), entry.state.bodies);
      if (sure && !holder.unsent(designPartsOf(entry.state), entry.state.bodies)) return null;
      if (sure && options.fault === "an open tab has it" && others().some((tab) => tab.open)) return null;
      return { state: entry.state, unsure: !sure || (random(8) !== 0 && otherIsBusy()) };
    };
    const own = {
      name,
      get open() { return open; },
      get dead() { return fate.dead; },
      busy: () => holder.busy(),
      /** Another tab wrote the list: the file is another revision, or its copy a newer one, which this one shows then. */
      heard() {
        if (file !== on.list.file) {
          file = on.list.file;
          holder.wroteElsewhere(file, cached && { at: cached.at, mine: designPartsOf(cached.state), bodies: cached.state.bodies });
        }
        if (cached && on.list.at > cached.at) behind = true;
        own.follow();
      },
      follow() {
        if (!behind || !cached || on.copy.at <= cached.at || open?.held || holder.waiting()) return;
        behind = false;
        keepOnlyHere(on.copy.state);
        if (fate.dead) return;
        cached = read = on.copy;
        if (options.fault !== "main") holder.restore(cached.at, designPartsOf(cached.state), cached.state.bodies);
        if (open) Object.assign(open, { mine: cached.state, pending: false, stopped: false });
        shows();
      },
      mount() {
        const { at, state } = cached!;
        open = { mine: state, opening: null, pending: false, stopped: false, gone: false, held: null, running: false };
        const waited = holder.waiting();
        open.opening = holder.start({ at, mine: designPartsOf(state), bodies: state.bodies });
        const me = open;
        holder.holds = () => me.mine;
        // Left with a drag in hand the page has this editor's later state, and the one from the server still waits.
        if (waited) own.effect();
        else if (holder.owes) open.pending = true;
      },
      /** The editor gives its state to the page. `mid`: a drag held for longer than two seconds. */
      hand(mid = false, taken = false) {
        if (!open || (open.held !== null && !mid)) return;
        // Nothing changed, nothing handed over.
        const same = cached !== null && cached.state.bodies === open.mine.bodies && sameNotes(designPartsOf(cached.state).notes, designPartsOf(open.mine).notes);
        if (!taken && same) return;
        cached = toStore = { at: ++clock, state: open.mine, had: same && cached ? cached.had ?? { stored: cached === read } : { stored: false } };
        holder.handedOn(cached.at, open.mine.bodies, designPartsOf(open.mine));
        // The other tab shows it once it is stored. A change made there in the same moment goes over it, as it always did.
        if (on.tabs.length > 1) own.store();
      },
      /** The browser's database takes it a moment later, or refuses. */
      store() {
        if (!toStore) return;
        const copy = toStore;
        // Refused before, and another tab's newer one is there by now: not taken, though nothing says so.
        if (copy.at < on.copy.at && options.fault !== "main") {
          toStore = null;
          onlyHere = true;
          return;
        }
        try {
          store(copy);
        } catch {
          onlyHere = true;
          return;
        }
        toStore = null;
        if (fate.dead) return;
        onlyHere = false;
        if (copy.had && on.copy === copy) copy.had.stored = true;
        holder.stored(copy.at);
        try {
          list({ at: copy.at });
        } catch {
          // The list before stays: no other tab hears of it.
          onlyHere = true;
        }
      },
      edit() {
        // Two tabs that change the design at once go over each other's copy, as they always did: one at a time here.
        if (!open || (on.tabs.length > 1 && (open.mine.bodies !== on.copy.state.bodies || others().some((tab) => tab.busy() || tab.dragging || tab.owing)))) return;
        const what = random(9);
        const id = `${name}${++made}`;
        const have = designPartsOf(open.mine).notes;
        const { sides } = on;
        const drawing = sides.drawing ?? { number: "", revision: "" };
        if (what < 3) {
          from.set(id, open.mine.bodies);
          open.mine = { ...stateOf(id, have) };
        } else if (what === 3) {
          notes.set(id, true);
          open.mine = stateOf(open.mine.bodies, [...have, note(id)]);
        } else if (what === 4) {
          const [first] = have;
          if (first) {
            notes.set(first.id, false);
            open.mine = stateOf(open.mine.bodies, have.slice(1));
          }
        } else {
          // Beside the scene: noted at once, sent with the next save.
          if (what === 5) {
            last[name === "a" ? "number" : "revision"] = id;
            on.sides = { ...sides, drawing: { ...drawing, [name === "a" ? "number" : "revision"]: id } };
          } else if (what === 6) {
            const color = `#${String(made).padStart(6, "0")}`;
            last[name === "a" ? "gridColor" : "edgeColor"] = color;
            on.sides = beside({ ...given(sides), workspace: { ...sides.workspace, [name === "a" ? "gridColor" : "edgeColor"]: color } });
          } else if (what === 7) {
            // A number is not given twice here. The tape measure does after the last one was removed and the design opened
            // again; two computers that both do that to one measurement keep the new one of whoever opens it later.
            on.highest = 3 + Math.max(on.highest, ...(sides.tape ? [...sides.tape.points, ...sides.tape.segments] : []).map((entry) => Number(/\d+$/.exec(entry.id)![0])));
            tapes.set(made, true);
            const more = tape([on.highest - 2, on.highest - 1, on.highest, made, made + 0.5]);
            on.sides = { ...sides, tape: { points: [...(sides.tape?.points ?? []), ...more.points], segments: [...(sides.tape?.segments ?? []), ...more.segments] } };
          } else if (sides.tape?.segments.length) {
            const [first, ...rest] = sides.tape.segments;
            tapes.set(sides.tape.points.find((entry) => entry.id === first!.startId)!.x, false);
            on.sides = { ...sides, tape: rest.length ? { points: sides.tape.points.filter((entry) => rest.some((segment) => segment.startId === entry.id || segment.endId === entry.id)), segments: rest } : null };
          }
          return;
        }
        open.pending = true;
        // The editor gathers changes for a moment.
        if (on.tabs.length > 1 || random(4)) own.hand();
      },
      pack() {
        for (const me of [...(open ? [open] : []), ...gone]) {
          if (me.running || holder.mayGo({ owed: me.pending, stopped: me.stopped, opening: me.opening, running: me.running, held: me.held !== null, gone: me.gone }) !== "now") continue;
          me.pending = false;
          me.running = true;
          queue.push({ by: me, packed: holder.packing(designPartsOf(me.mine), me.opening, me.mine.bodies, on.sides), held: { state: me.mine, sides: on.sides } });
        }
      },
      /** Whoever has it open saves it to the server by hand. */
      byHand() {
        if (!open || open.held !== null) return;
        queue.push({ by: open, byHand: true, packed: holder.packing(designPartsOf(open.mine), open.opening, open.mine.bodies, on.sides), held: { state: open.mine, sides: on.sides } });
      },
      send(how: "sent" | "failed" | "answer lost") {
        if (fetched) return;
        const job = queue.shift();
        if (!job) return;
        const { by, packed, byHand } = job;
        if (!byHand) by.running = false;
        if (holder.outdated(packed)) {
          if (!byHand && holder.waiting()) by.pending = true;
        } else if (how === "failed") by.pending ||= !byHand;
        else if ((options.fault === "main" || options.fault === "over the page's revision" ? file : holder.savesOver(file, packed)) !== rev()) {
          if (byHand) return;
          by.stopped = by.pending = true;
          holder.gaveUp();
        } else {
          did.uploads += 1;
          if (byHand) did.byHand += 1;
          if (on.refused && !options.tabs && !options.refusals) found.push("sent after a refusal");
          server.revision += 1;
          server.held = job.held;
          safe.add(job.held.state.bodies);
          if (how === "answer lost") by.pending ||= !byHand;
          else {
            file = rev();
            holder.sent(packed, file);
            try {
              list({ file });
            } catch { /* The list before stays. */ }
            if (byHand && by === open) Object.assign(by, { stopped: false, pending: by.mine !== job.held.state });
          }
        }
      },
      /** The page reads the server file, in the queue of its saves. */
      fetch() { fetched ??= { held: server.held, revision: rev() }; },
      /** ... and takes it over (openLylProjectFromFile). */
      came() {
        if (!fetched) return;
        const { held, revision } = fetched;
        fetched = null;
        own.store();
        if (fate.dead) return;
        const here = unsentHere();
        if (here?.unsure) did.unsure += 1;
        const theirs = held.state;
        if (options.limits && !calm && file && random(8) === 0) {
          did.limits += 1;
          holder.refuse();
          on.refused = !fate.dead;
          cached ??= on.copy;
          if (!open) own.mount();
          return;
        }
        const sameFile = options.fault === "main" ? false : holder.standsOn(revision);
        const joined = here ? mergedDesign(holder, here.state, theirs, { sameFile, unsure: here.unsure }) : null;
        if (joined) did.merges += 1;
        const known = options.fault === "main" ? null : holder.knownSides();
        const before = on.sides;
        let sides = before;
        if (known) sides = joinedSides(known, before, held.sides, joined?.bodies ?? (known.bodies === theirs.bodies ? "mine" : "theirs"));
        else if (revision !== file) sides = held.sides;
        const beforeStep = (joined?.bodies === "mine" ? before : held.sides).workplane.origin.y;
        let state: HeldDesignState = joined ? { ...joined.state, bodies: joined.bodies === "mine" ? here!.state.bodies : theirs.bodies } : theirs;
        if (sides.workplane.origin.y !== beforeStep) state = withWorkplanePlaced(state, sides.workplane);
        const kept = joined?.bodies === "both" ? here!.state : null;
        if (kept && theirs.bodies === kept.bodies) found.push("a copy of what the file holds");
        if (kept && options.fault !== "no copy" && !keepCopy(kept)) return;
        const copy = { at: ++clock, state };
        try {
          write(() => { on.sides = sides; });
          store(copy);
        } catch {
          // As it was before, the version of here included.
          if (!fate.dead) on.sides = before;
          if (kept && options.fault !== "no copy" && !fate.dead) copies.splice(copies.lastIndexOf(kept.bodies), 1);
          return;
        }
        if (fate.dead) return;
        cached = copy;
        file = revision;
        let listed = true;
        try {
          list({ file, at: copy.at });
        } catch {
          listed = false;
        }
        const info: OpenedServerFile = { revision, bodies: theirs.bodies, sides: listed ? held.sides : undefined, storedAt: copy.at, copyBodies: state.bodies, sameFile, unsure: here?.unsure, keptBodies: kept?.bodies };
        if (joined && !open) holder.opened(designPartsOf(theirs), info);
        else holder.came(joined ? theirs : state, info);
        if (!holder.full && !fate.dead) on.refused = false;
        if (!open) own.mount();
        // Its render: nothing gets in between, but a drag held right now makes it wait (effect).
        else own.effect();
      },
      /** The editor's own turn (its large effect). */
      effect() {
        const theirs = holder.waiting();
        if (!open || !theirs) return;
        if (open.held !== null) {
          holder.heldStart ??= open.held;
          return;
        }
        const body = (theirs as HeldDesignState).bodies;
        const mine = open.mine;
        const merged = holder.take(designPartsOf(mine), { mine: mine.bodies, theirs: body })!;
        on.refused = false;
        open.opening = merged.opening;
        // It has no way back any more: a version that cannot be stored stays in the page.
        if (merged.bodies === "both" && merged.keptBodies !== mine.bodies && options.fault !== "no copy" && !keepCopy(mine)) copies.push(mine.bodies);
        const bodies = merged.bodies === "mine" ? mine.bodies : body;
        const unsent = bodies !== body || merged.notesDiffer;
        open.mine = stateOf(bodies, merged.notes);
        open.stopped = false;
        open.pending = unsent && (merged.known || open.pending);
        shows();
        if (unsent) own.hand(false, true);
      },
      get owing() { return toStore !== null || gone.some((me) => me.pending || me.running); },
      get dragging() { return open?.held != null; },
      grab() { if (open) open.held ??= open.mine.bodies; },
      /** Held for longer than two seconds: what is in hand goes to the page as it is. */
      hold() {
        if (!open || open.held === null || on.tabs.length > 1) return;
        const id = `${name}${++made}`;
        from.set(id, open.mine.bodies);
        open.mine = stateOf(id, designPartsOf(open.mine).notes);
        open.pending = true;
        if (holder.waiting()) did.handedOnWaiting += 1;
        own.hand(true);
      },
      drop() {
        if (!open || open.held === null) return;
        open.held = null;
        own.effect();
        own.hand();
        own.store();
        own.follow();
      },
      leave() {
        if (!open) return;
        own.drop();
        own.hand();
        open.gone = true;
        gone.push(open);
        open = null;
        holder.holds = null;
      },
      /** The design again from the browser's copy, by its address or as the last edited one. */
      latest() {
        if (open || fetched || !file) return;
        if (!holder.waiting() && (!cached || cached.at < on.copy.at)) {
          if (cached) keepOnlyHere(on.copy.state);
          cached = read = on.copy;
          const mine = designPartsOf(cached.state);
          if (options.fault !== "main" && holder.recorded()) {
            holder.restore(cached.at, mine, cached.state.bodies);
            if (holder.unsent(mine, cached.state.bodies) && otherIsBusy()) holder.leaveToOtherTab();
          }
        }
        own.mount();
      },
      /** The page is loaded again. `crashed`: it went without a word, with what it had not stored. */
      reload(crashed = false) {
        if (!crashed) {
          own.drop();
          own.effect();
          own.hand();
          own.store();
          // What was on its way when the page went may have arrived.
          while (queue.length && options.answersLost && random(2)) own.send("answer lost");
        }
        did.reloads += 1;
        for (const body of from.keys()) if (!safe.has(body) && body.startsWith(name)) excused.add(body);
        Object.assign(fate, { crashIn: 0, refuseIn: 0, dead: false });
        queue = [];
        gone.length = 0;
        fetched = open = toStore = cached = null;
        behind = onlyHere = false;
        asTheFaultHasIt();
        if (options.fault === "refusal forgotten" || options.fault === "no reload") { /* `on.refused` stays: it was refused. */ }
        id = `${name}${++tabsMade}`;
        holder = serverDesignParts(name, storage);
        file = on.list.file;
        const again = serverDesignParts(name, storage);
        if (again.restore(on.copy.at, designPartsOf(on.copy.state), on.copy.state.bodies) && again.unsent(designPartsOf(on.copy.state), on.copy.state.bodies)) did.unsentAfterReload += 1;
      },
      rename() {
        if (fetched || file !== rev()) return;
        did.renames += 1;
        server.revision += 1;
        holder.followed(file, rev());
        file = rev();
        try {
          list({ file });
        } catch { /* The list before stays. */ }
      },
      rest() {
        own.drop();
        own.hand();
        own.store();
        own.fetch();
        own.came();
        own.effect();
        own.store();
        for (let tries = 0; tries < 6; tries += 1) {
          own.pack();
          own.send("sent");
        }
        own.store();
      },
    };
    return own;
  }

  const browsers = [browser("a"), browser("b")];
  for (const on of browsers) for (let tab = 0; tab < (options.tabs && on.name === "a" ? 2 : 1); tab += 1) {
    const own = page(on);
    on.tabs.push(own);
    own.fetch();
    own.came();
    on.tell();
  }
  for (let step = 0; step < 160; step += 1) {
    const on = browsers[random(2)]!;
    const own = on.tabs[random(on.tabs.length)]!;
    if (options.crashes && random(25) === 0) on.fate.crashIn = 1 + random(5);
    if (options.refusals && random(20) === 0) on.fate.refuseIn = 1 + random(5);
    const what = random(100);
    if (what < 24) own.edit();
    else if (what < 38) own.pack();
    else if (what < 53) own.send(random(4) === 0 ? "failed" : options.answersLost && random(5) === 0 ? "answer lost" : "sent");
    else if (what < 61) own.fetch();
    else if (what < 69) own.came();
    else if (what < 76) own.store();
    else if (what < 82) own.effect();
    else if (what < 85) own.grab();
    else if (what < 87) own.hold();
    else if (what < 91) own.drop();
    else if (what < 93) own.byHand();
    else if (what < 95) own.leave();
    else if (what < 97) own.latest();
    else if (what < 98) own.reload();
    else if (what < 99) own.rename();
    else own.hand();
    on.tell();
    if (on.fate.dead) {
      did.crashes += 1;
      // The other tabs of a browser that crashes go with it.
      for (const tab of on.tabs) tab.reload(true);
    }
  }
  calm = true;
  for (const on of browsers) Object.assign(on.fate, { crashIn: 0, refuseIn: 0 });
  for (let round = 0; round < 6; round += 1) for (const on of browsers) for (const own of on.tabs) {
    own.rest();
    on.tell();
  }

  const { state } = server.held;
  const rough = options.crashes || options.refusals || options.tabs || options.limits;
  for (const on of browsers) for (const own of on.tabs) {
    if (own.open!.mine.bodies !== state.bodies || !sameNotes(designPartsOf(own.open!.mine).notes, designPartsOf(state).notes)) found.push("not the same in the end");
    if (own.open!.pending || own.open!.stopped) found.push("not at rest in the end");
  }
  // Every body somebody made is in the design or in a version that was kept, or something was made from it that is.
  const reached = new Set<string>();
  for (const end of [state.bodies, ...copies]) for (let body: string | null | undefined = end; body && !reached.has(body); body = from.get(body)) reached.add(body);
  for (const body of from.keys()) if (!reached.has(body) && !excused.has(body)) found.push("bodies lost");
  if (rough) return { found, did };

  const there = new Set(designPartsOf(state).notes.map((entry) => entry.id));
  for (const [id, stays] of notes) {
    if (stays && !there.has(id)) found.push("a note lost");
    if (!stays && there.has(id) && !options.answersLost) found.push("a removed note back");
  }
  // What stands beside the scene goes with the next save; the last save of each computer had it.
  const [a, b] = browsers.map((on) => on.sides) as [DesignSides, DesignSides];
  if ((a.drawing?.number ?? "") !== last.number) found.push("the number lost");
  if (last.gridColor && a.workspace.gridColor !== last.gridColor) found.push("the grid colour lost");
  if ((b.drawing?.revision ?? "") !== last.revision) found.push("the revision lost");
  if (last.edgeColor && b.workspace.edgeColor !== last.edgeColor) found.push("the edge colour lost");
  const has = (kept: DesignSides, x: number) => Boolean(kept.tape?.points.some((entry) => entry.x === x));
  for (const [x, stays] of tapes) if (stays && !has(a, x) && !has(b, x)) found.push("a measurement lost");
  for (const { tape: kept } of [a, b]) if (kept && new Set(kept.segments.map((entry) => entry.id)).size !== kept.segments.length) found.push("two measurements of one id");
  return { found, did };
}

describe("two computers and a server in any order: bodies, notes and what stands beside them", () => {
  const all = (runs: number, options: Options = {}) => {
    const did: Record<string, number> = {};
    const failed: string[] = [];
    for (let seed = 0; seed < runs; seed += 1) {
      const run = simulate(seed, options);
      if (run.found.length) failed.push(`${seed}: ${[...new Set(run.found)].join(", ")}`);
      for (const [key, count] of Object.entries(run.did)) did[key] = (did[key] ?? 0) + count;
    }
    expect(failed.slice(0, 12), `${failed.length} of ${runs}`).toEqual([]);
    const onlyWith: Record<string, boolean | undefined> = { crashes: options.crashes, refusals: options.refusals, unsure: options.crashes, limits: options.limits, keptUnstored: options.tabs && options.refusals, keptStored: false, otherTabBusy: options.tabs, stopLifted: options.tabs && options.limits, handedOnWaiting: !options.tabs };
    for (const [key, count] of Object.entries(did)) if (onlyWith[key] ?? !(key in onlyWith)) expect(count, key).toBeGreaterThan(runs / 40);
  };
  const faults = (fault: Fault, options: Options = {}, runs = 60) => new Set(Array.from({ length: runs }, (_, seed) => simulate(seed, { ...options, fault }).found).flat());

  it("nothing vanishes and nothing comes back", () => all(300), 120_000);
  it("nothing vanishes when the server took an upload whose answer never came", () => all(200, { answersLost: true }), 120_000);
  it("no body vanishes when the page goes between any two writes", () => all(300, { crashes: true, answersLost: true }), 120_000);
  it("no body vanishes when the browser refuses any single write", () => all(300, { refusals: true }), 120_000);
  it("no body vanishes with the design open in two tabs", () => all(300, { tabs: true }), 120_000);
  it("a refusal at a limit holds over a reload, and no body vanishes", () => all(300, { limits: true }), 120_000);
  it("no body vanishes with two tabs and a storage that refuses any single write", () => {
    all(300, { tabs: true, refusals: true });
    // A change the one could not store is in its memory only, and the other goes over the copy.
    expect([...faults("not kept", { tabs: true, refusals: true }, 300)]).toContain("bodies lost");
  }, 120_000);
  it("nor with all of it together", () => {
    all(300, { crashes: true, refusals: true, limits: true, answersLost: true });
    all(300, { crashes: true, tabs: true, limits: true, answersLost: true });
    all(300, { crashes: true, tabs: true, refusals: true, limits: true, answersLost: true });
  }, 120_000);
  it("the same model sees what main lost, a version that is not kept, and a reload that knows nothing", () => {
    expect([...faults("main")]).toEqual(expect.arrayContaining(["bodies lost", "a note lost", "the number lost", "a measurement lost"]));
    expect([...faults("no copy")]).toContain("bodies lost");
    expect([...faults("no reload")]).toContain("bodies lost");
  }, 120_000);
  it("and what the first version of the record lost", () => {
    expect([...faults("trusts any copy", { crashes: true, answersLost: true }, 300)]).toContain("bodies lost");
    expect([...faults("refusal forgotten", { limits: true }, 300)]).toContain("sent after a refusal");
    expect([...faults("an open tab has it", { tabs: true }, 300)]).toContain("bodies lost");
    expect([...faults("over the page's revision", { tabs: true, limits: true }, 300)]).toContain("bodies lost");
  }, 120_000);
});
