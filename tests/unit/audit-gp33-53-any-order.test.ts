import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mergedDesign, withWorkplanePlaced } from "@/lib/serverDesignMerge";
import { designPartsOf, designSidesOf, joinedSides, sameNotes, serverDesignParts, type DesignSides, type HeldDesignState, type OpenedServerFile, type PackedDesignParts, type ServerOpening } from "@/lib/serverDesignParts";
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
  holder.opened(designPartsOf(stateOf("x")), { revision: "r1", bodies: "x", sides: base, storedAt: 1, alike: true });
  return holder.knownSides("r1")!;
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

  it("a setting that came with a newer version of the program counts as nobody's change", () => {
    const before = known(beside());
    before.sides.delete("set:edgeColor");
    const theirs = beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, edgeColor: "#222222" } });
    expect(joinedSides(before, beside({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, edgeColor: "#111111" } }), theirs, "mine").workspace.edgeColor).toBe("#222222");
  });
});

describe("what is kept in the browser of a server file", () => {
  const file = (more: Partial<OpenedServerFile> = {}): OpenedServerFile => ({ revision: "r1", bodies: "x", sides: beside(), storedAt: 10, alike: true, ...more });
  const opened = () => {
    const storage = memory();
    const holder = serverDesignParts("p", storage);
    holder.opened(designPartsOf(stateOf("x")), file());
    return { storage, holder, again: () => serverDesignParts("p", storage) };
  };

  it("knows after a reload what never went, and nothing where the file is another one or the record is broken", () => {
    const { storage, holder, again } = opened();
    expect(again().keptFor("r1", 10)).toBeNull();
    holder.handedOn(20, "y");
    expect([again().keptFor("r1", 20), again().keptFor("r2", 20), again().keptFor(undefined, 20)]).toEqual([{ otherTab: false }, null, null]);
    const later = again();
    expect([later.restore("r1", 20, designPartsOf(stateOf("y")), "y"), later.unsent(designPartsOf(stateOf("y")), "y")]).toEqual([true, true]);
    holder.sent(holder.packing(designPartsOf(stateOf("y")), null, "y", beside()), "r2");
    expect([again().keptFor("r2", 20), again().knownSides("r2")?.bodies]).toEqual([null, "y"]);
    for (const broken of ["{", "null", "{\"revision\":1}", "{\"revision\":\"r2\",\"sentUpTo\":0,\"files\":[],\"notes\":[[1]]}", "{\"revision\":\"r2\",\"sentUpTo\":0,\"files\":[],\"notes\":[],\"sides\":7}"]) {
      storage.held.set("layerling.serverBase.p", broken);
      expect([again().keptFor("r2", 30), again().knownSides("r2")]).toEqual([null, null]);
    }
  });

  it("a browser's copy older than what the file has: nothing it lacks counts as removed", () => {
    const { holder, again } = opened();
    holder.handedOn(20, "y");
    holder.sent(holder.packing(designPartsOf(stateOf("y", [note("n")])), null, "y"), "r2");
    const later = again();
    later.restore("r2", 10, designPartsOf(stateOf("x")), "x");
    expect(later.unsent(designPartsOf(stateOf("x")), "x")).toBe(false);
  });

  it("a state refused at a limit: the file it was of is not the one the design stands on, whatever the page says", () => {
    const { holder } = opened();
    expect([holder.standsOn("r1"), holder.standsOn("r2")]).toEqual([true, false]);
    const many = Array.from({ length: NOTE_COUNT_LIMIT }, (_, index) => note(`n${index}`));
    holder.came(stateOf("z", many), file({ revision: "r2", bodies: "z" }));
    holder.followed("r1", "r2");
    expect(holder.standsOn("r2")).toBe(false);
    expect(holder.take(designPartsOf(stateOf("y", [note("mine")])), { mine: "y", theirs: "z" })?.limit).toBe("notes");
    expect(holder.standsOn("r2")).toBe(false);
    // Read again at that revision: changed here and there, so the version of here is kept.
    expect(holder.merged(designPartsOf(stateOf("y")), designPartsOf(stateOf("z")), { mine: "y", theirs: "z", sameFile: holder.standsOn("r2") }).bodies).toBe("both");
  });

  it("while a state waits for a drag to end, what stands beside the scene is compared with that one: the page has it already", () => {
    const { holder } = opened();
    holder.came(stateOf("z"), file({ revision: "r2", bodies: "z", sides: beside({ drawingInfo: { number: "N2" } }) }));
    holder.followed("r1", "r2");
    expect([holder.knownSides("r2")?.sides.get("number"), holder.knownSides("r2")?.bodies, holder.knownSides("r1")]).toEqual(["\"N2\"", "z", null]);
  });

  it("a storage that is full keeps nothing rather than something old", () => {
    const { storage, holder, again } = opened();
    storage.setItem = () => { throw new Error("full"); };
    holder.handedOn(20, "y");
    expect(storage.held.size).toBe(0);
    expect(again().keptFor("r1", 20)).toBeNull();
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
type Fault = "main" | "no copy" | "no reload";

function simulate(seed: number, options: { answersLost?: boolean; fault?: Fault } = {}) {
  const random = rolls(seed);
  const found: string[] = [];
  const did = { uploads: 0, copies: 0, reloads: 0, unsentAfterReload: 0, merges: 0, renames: 0, refusedCopies: 0 };
  /** Which body each was made from. */
  const from = new Map<string, string | null>([["x", null]]);
  const notes = new Map<string, boolean>();
  /** The last value the one computer that changes it has given. */
  const last = { number: "", revision: "", gridColor: "", edgeColor: "" };
  const tapes = new Map<number, boolean>();
  const copies: string[] = [];
  let made = 0;
  let clock = 0;
  const server = { revision: 1, held: { state: stateOf("x"), sides: beside() } as Design };
  const rev = () => `r${server.revision}`;

  const computer = (name: "a" | "b") => {
    const storage = memory();
    let holder = serverDesignParts(name, storage);
    let file = "";
    let copy = { at: 0, state: stateOf("x") };
    let sides = beside();
    let highest = 0;
    let fetched: { held: Design; revision: string } | null = null;
    type Editor = { mine: HeldDesignState; opening: ServerOpening | null; pending: boolean; stopped: boolean; gone: boolean; held: string | null; running: boolean };
    let open: Editor | null = null;
    const gone: Editor[] = [];
    let queue: { by: Editor; packed: PackedDesignParts; held: Design }[] = [];
    const keepCopy = (state: HeldDesignState) => {
      copies.push(state.bodies);
      did.copies += 1;
    };
    const own = {
      name,
      get open() { return open; },
      get sides() { return sides; },
      mount() {
        const here = { at: copy.at, mine: designPartsOf(copy.state), bodies: copy.state.bodies };
        open = { mine: copy.state, opening: null, pending: false, stopped: false, gone: false, held: null, running: false };
        const waited = holder.waiting();
        open.opening = holder.start(here);
        // Left with a drag in hand the page has this editor's later state, and the one from the server still waits.
        if (waited) own.effect();
        else if (holder.owes) open.pending = true;
        holder.holds = () => open!.mine;
      },
      hand() {
        if (!open || open.held !== null) return;
        copy = { at: ++clock, state: open.mine };
        holder.handedOn(copy.at, open.mine.bodies);
      },
      edit() {
        if (!open) return;
        const what = random(9);
        const id = `${name}${++made}`;
        const list = designPartsOf(open.mine).notes;
        const drawing = sides.drawing ?? { number: "", revision: "" };
        if (what < 3) {
          from.set(id, open.mine.bodies);
          open.mine = { ...stateOf(id, list) };
        } else if (what === 3) {
          notes.set(id, true);
          open.mine = stateOf(open.mine.bodies, [...list, note(id)]);
        } else if (what === 4) {
          const [gone] = list;
          if (gone) {
            notes.set(gone.id, false);
            open.mine = stateOf(open.mine.bodies, list.slice(1));
          }
        } else {
          // Beside the scene: noted at once, sent with the next save.
          if (what === 5) {
            last[name === "a" ? "number" : "revision"] = id;
            sides = { ...sides, drawing: { ...drawing, [name === "a" ? "number" : "revision"]: id } };
          } else if (what === 6) {
            const color = `#${String(made).padStart(6, "0")}`;
            last[name === "a" ? "gridColor" : "edgeColor"] = color;
            sides = beside({ ...given(sides), workspace: { ...sides.workspace, [name === "a" ? "gridColor" : "edgeColor"]: color } });
          } else if (what === 7) {
            // A number is not given twice here. The tape measure does after the last one was removed and the design opened
            // again; two computers that both do that to one measurement keep the new one of whoever opens it later.
            highest = 3 + Math.max(highest, ...(sides.tape ? [...sides.tape.points, ...sides.tape.segments] : []).map((entry) => Number(/\d+$/.exec(entry.id)![0])));
            tapes.set(made, true);
            const more = tape([highest - 2, highest - 1, highest, made, made + 0.5]);
            sides = { ...sides, tape: { points: [...(sides.tape?.points ?? []), ...more.points], segments: [...(sides.tape?.segments ?? []), ...more.segments] } };
          } else if (sides.tape?.segments.length) {
            const [first, ...rest] = sides.tape.segments;
            tapes.set(sides.tape.points.find((entry) => entry.id === first!.startId)!.x, false);
            sides = { ...sides, tape: rest.length ? { points: sides.tape.points.filter((entry) => rest.some((segment) => segment.startId === entry.id || segment.endId === entry.id)), segments: rest } : null };
          }
          return;
        }
        open.pending = true;
        own.hand();
      },
      pack() {
        for (const me of [...(open ? [open] : []), ...gone]) {
          if (me.running || holder.mayGo({ owed: me.pending, stopped: me.stopped, opening: me.opening, running: me.running, held: me.held !== null, gone: me.gone }) !== "now") continue;
          me.pending = false;
          me.running = true;
          queue.push({ by: me, packed: holder.packing(designPartsOf(me.mine), me.opening, me.mine.bodies, sides), held: { state: me.mine, sides } });
        }
      },
      send(fate: "sent" | "failed" | "answer lost") {
        if (fetched) return;
        const job = queue.shift();
        if (!job) return;
        job.by.running = false;
        if (holder.outdated(job.packed)) {
          if (holder.waiting()) job.by.pending = true;
        } else if (fate === "failed") job.by.pending = true;
        else if (file !== rev()) job.by.stopped = job.by.pending = true;
        else {
          did.uploads += 1;
          server.revision += 1;
          server.held = job.held;
          if (fate === "answer lost") job.by.pending = true;
          else {
            file = rev();
            holder.sent(job.packed, file);
          }
        }
      },
      /** The page reads the server file, in the queue of its saves. */
      fetch() { fetched ??= { held: server.held, revision: rev() }; },
      /** ... and takes it over (openLylProjectFromFile). `stores`: whether the browser takes a version of here. */
      came(stores = true) {
        if (!fetched) return;
        const { held, revision } = fetched;
        fetched = null;
        // Asked once it is known what is here, as the page does.
        const same = file !== "" && revision === file;
        let here: HeldDesignState | null = null;
        if (options.fault !== "main" && file) {
          if (open) here = holder.unsent(designPartsOf(open.mine), open.mine.bodies) ? open.mine : null;
          else if (holder.keptFor(file, copy.at) && holder.restore(file, copy.at, designPartsOf(copy.state), copy.state.bodies) && holder.unsent(designPartsOf(copy.state), copy.state.bodies)) here = copy.state;
        }
        const theirs = held.state;
        const sameFile = same && holder.standsOn(file);
        const joined = here ? mergedDesign(holder, here, theirs, sameFile) : null;
        if (joined) did.merges += 1;
        if (joined?.bodies === "both") {
          if (!stores) {
            did.refusedCopies += 1;
            return;
          }
          if (theirs.bodies === here!.bodies) found.push("a copy of what the file holds");
          if (options.fault !== "no copy") keepCopy(here!);
        }
        const knownHere = options.fault === "main" ? null : file ? holder.knownSides(file) : null;
        const mineBeside = sides;
        if (knownHere) sides = joinedSides(knownHere, sides, held.sides, joined?.bodies ?? (knownHere.bodies === theirs.bodies ? "mine" : "theirs"));
        else if (!same) sides = held.sides;
        const beforeStep = (joined?.bodies === "mine" ? mineBeside : held.sides).workplane.origin.y;
        let state: HeldDesignState = joined ? { ...joined.state, bodies: joined.bodies === "mine" ? here!.bodies : theirs.bodies } : theirs;
        if (sides.workplane.origin.y !== beforeStep) state = withWorkplanePlaced(state, sides.workplane);
        file = revision;
        copy = { at: ++clock, state };
        const info: OpenedServerFile = { revision, bodies: theirs.bodies, sides: held.sides, storedAt: copy.at, alike: joined?.alike ?? true, sameFile, keptBodies: joined?.bodies === "both" ? here!.bodies : undefined };
        if (joined && !open) holder.opened(designPartsOf(theirs), info);
        else holder.came(joined ? theirs : state, info);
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
        open.opening = merged.opening;
        if (merged.bodies === "both" && merged.keptBodies !== mine.bodies && options.fault !== "no copy") keepCopy(mine);
        const bodies = merged.bodies === "mine" ? mine.bodies : body;
        const unsent = bodies !== body || merged.notesDiffer;
        open.mine = stateOf(bodies, merged.notes);
        open.stopped = false;
        open.pending = unsent && (merged.known || open.pending);
        if (unsent) own.hand();
      },
      grab() { if (open) open.held ??= open.mine.bodies; },
      drop() {
        if (!open || open.held === null) return;
        open.held = null;
        own.effect();
        own.hand();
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
        if (!holder.waiting() && options.fault !== "main") holder.restore(file, copy.at, designPartsOf(copy.state), copy.state.bodies);
        own.mount();
      },
      reload() {
        own.drop();
        own.effect();
        did.reloads += 1;
        // What was on its way when the page went may have arrived.
        while (queue.length && options.answersLost && random(2)) own.send("answer lost");
        queue = [];
        gone.length = 0;
        fetched = null;
        open = null;
        if (options.fault === "no reload") storage.held.clear();
        holder = serverDesignParts(name, storage);
        if (holder.keptFor(file, copy.at)) did.unsentAfterReload += 1;
      },
      rename() {
        if (fetched || file !== rev()) return;
        did.renames += 1;
        server.revision += 1;
        holder.followed(file, rev());
        file = rev();
      },
      rest() {
        own.drop();
        own.fetch();
        own.came();
        own.effect();
        for (let tries = 0; tries < 6; tries += 1) {
          own.pack();
          own.send("sent");
        }
      },
    };
    own.fetch();
    own.came();
    return own;
  };
  const given = (sides: DesignSides) => ({ tapeMeasurements: sides.tape, cornerRulers: sides.rulers, drawingInfo: sides.drawing, workspace: sides.workspace, snapGrid: sides.snapGrid, placementWorkplane: sides.workplane, placementElevation: sides.placementElevation });

  const computers = [computer("a"), computer("b")];
  for (let step = 0; step < 140; step += 1) {
    const own = computers[random(2)]!;
    const what = random(100);
    if (what < 26) own.edit();
    else if (what < 42) own.pack();
    else if (what < 58) own.send(random(4) === 0 ? "failed" : options.answersLost && random(5) === 0 ? "answer lost" : "sent");
    else if (what < 67) own.fetch();
    else if (what < 76) own.came(random(8) !== 0);
    else if (what < 83) own.effect();
    else if (what < 86) own.grab();
    else if (what < 91) own.drop();
    else if (what < 94) own.leave();
    else if (what < 96) own.latest();
    else if (what < 98) own.reload();
    else own.rename();
  }
  for (let round = 0; round < 5; round += 1) for (const own of computers) own.rest();

  const { state } = server.held;
  for (const own of computers) {
    if (own.open!.mine.bodies !== state.bodies || !sameNotes(designPartsOf(own.open!.mine).notes, designPartsOf(state).notes)) found.push("not the same in the end");
    if (own.open!.pending || own.open!.stopped) found.push("not at rest in the end");
  }
  // Every body somebody made is in the design or in a version that was kept, or something was made from it that is.
  const reached = new Set<string>();
  for (const end of [state.bodies, ...copies]) for (let body: string | null | undefined = end; body && !reached.has(body); body = from.get(body)) reached.add(body);
  for (const body of from.keys()) if (!reached.has(body)) found.push("bodies lost");
  const there = new Set(designPartsOf(state).notes.map((entry) => entry.id));
  for (const [id, stays] of notes) {
    if (stays && !there.has(id)) found.push("a note lost");
    if (!stays && there.has(id) && !options.answersLost) found.push("a removed note back");
  }
  // What stands beside the scene goes with the next save; the last save of each computer had it.
  for (const own of computers) {
    const all = own.sides;
    const other = computers.find((entry) => entry !== own)!.sides;
    if (own.name === "a") {
      if ((all.drawing?.number ?? "") !== last.number) found.push("the number lost");
      if (last.gridColor && all.workspace.gridColor !== last.gridColor) found.push("the grid colour lost");
    } else {
      if ((all.drawing?.revision ?? "") !== last.revision) found.push("the revision lost");
      if (last.edgeColor && all.workspace.edgeColor !== last.edgeColor) found.push("the edge colour lost");
    }
    for (const [x, stays] of tapes) {
      const has = (kept: DesignSides) => Boolean(kept.tape?.points.some((entry) => entry.x === x));
      if (stays && !has(all) && !has(other)) found.push("a measurement lost");
    }
    if (all.tape && new Set(all.tape.segments.map((entry) => entry.id)).size !== all.tape.segments.length) found.push("two measurements of one id");
  }
  return { found, did };
}

describe("two computers and a server in any order: bodies, notes and what stands beside them", () => {
  const all = (runs: number, options?: Parameters<typeof simulate>[1]) => {
    const did: Record<string, number> = {};
    const failed: string[] = [];
    for (let seed = 0; seed < runs; seed += 1) {
      const run = simulate(seed, options);
      if (run.found.length) failed.push(`${seed}: ${[...new Set(run.found)].join(", ")}`);
      for (const [key, count] of Object.entries(run.did)) did[key] = (did[key] ?? 0) + count;
    }
    expect(failed.slice(0, 12), `${failed.length} of ${runs}`).toEqual([]);
    for (const [key, count] of Object.entries(did)) expect(count, key).toBeGreaterThan(runs / 40);
  };
  const faults = (fault: Fault) => new Set(Array.from({ length: 60 }, (_, seed) => simulate(seed, { fault }).found).flat());

  it("nothing vanishes and nothing comes back", () => all(700), 120_000);
  it("nothing vanishes when the server took an upload whose answer never came", () => all(400, { answersLost: true }), 120_000);
  it("the same model sees what main lost, a version that is not kept, and a reload that knows nothing", () => {
    expect([...faults("main")]).toEqual(expect.arrayContaining(["bodies lost", "a note lost", "the number lost", "a measurement lost"]));
    expect([...faults("no copy")]).toContain("bodies lost");
    expect([...faults("no reload")]).toContain("bodies lost");
  });
});
