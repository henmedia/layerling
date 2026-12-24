import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject, packagedDesignParts } from "@/lib/lylProject";
import { designPartsOf, sameFiles, sameNotes, serverDesignParts, serverFilesChanged, serverPartsLimitText, type DesignParts, type PackedDesignParts, type ServerDesignState, type ServerOpening } from "@/lib/serverDesignParts";
import type { ProjectAttachment, WorkplaneNote } from "@/types/layerling";

/*
 * A design on the server is open here, behind the start page; another computer adds a file or a note to it. Opened again
 * from its card, the editor kept its older lists, and its next save took from the server what the other one had added.
 * Now a state from the server file is merged with what is here, against what the file was last known to hold. A state
 * from the browser's storage (another tab) still changes neither.
 */

const file = (id: string, name = `${id}.txt`, sha256 = `bytes of ${id}`): ProjectAttachment => ({ id, name, mediaType: "text/plain", bytes: new Uint8Array([1]), byteLength: 1, sha256 });
const note = (id: string, text = id): WorkplaneNote => ({ id, text, x: 0, y: 0, z: 0 });
const parts = (attachments: ProjectAttachment[] = [], notes: WorkplaneNote[] = []): DesignParts => ({ attachments, notes });
/** The state of a design as it comes from the server file. */
const stateOf = (held: DesignParts, shapes: ServerDesignState["shapes"] = []): ServerDesignState => ({ shapes, attachments: held.attachments, history: [{ shapes, notes: held.notes }] as unknown as ServerDesignState["history"], historyIndex: 0 });
const names = (state: DesignParts) => state.attachments.map((entry) => entry.name);
const texts = (state: DesignParts) => state.notes.map((entry) => entry.text);

/** An editor that opened `opened` from the server, holds `mine` now and gets `theirs` from there. */
function reopened(opened: DesignParts, mine: DesignParts, theirs: DesignParts) {
  const holder = serverDesignParts();
  holder.came(stateOf(opened));
  holder.take(opened);
  holder.came(stateOf(theirs));
  const taken = holder.take(mine)!;
  return { holder, taken, opening: taken.opening };
}

describe("a state from the server file, entry by entry", () => {
  const opened = parts([file("a"), file("b")], [note("m"), note("n")]);

  it("takes what the other computer added, removed and changed; nothing is to send then", () => {
    const theirs = parts([file("b", "renamed there.txt"), file("c")], [note("n", "typed there"), note("o")]);
    const { taken } = reopened(opened, opened, theirs);
    expect(taken.attachments).toEqual(theirs.attachments);
    expect(taken.notes).toEqual(theirs.notes);
    expect(taken).toMatchObject({ filesDiffer: false, notesDiffer: false, known: true, limit: null });
  });

  it("keeps what is not sent from here yet, a removal too, and says that it is to be sent", () => {
    const mine = parts([file("a", "renamed here.txt"), file("mine")], [note("n", "typed here")]);
    const { taken } = reopened(opened, mine, opened);
    expect(taken.attachments).toBe(mine.attachments);
    expect(taken.notes).toBe(mine.notes);
    expect(taken).toMatchObject({ filesDiffer: true, notesDiffer: true, known: true });
  });

  it("puts the two together where each side changed something else", () => {
    const { taken } = reopened(opened, parts([file("a"), file("mine")], [note("m"), note("n"), note("mine")]), parts([file("a"), file("b"), file("theirs")], [note("m", "typed there"), note("n")]));
    expect(names(taken)).toEqual(["a.txt", "mine.txt", "theirs.txt"]);
    expect(texts(taken)).toEqual(["typed there", "n", "mine"]);
  });

  it("keeps the changed one of an entry removed on one side and changed on the other", () => {
    const here = reopened(opened, parts([file("a", "a.txt", "new"), file("b")], [note("m", "typed"), note("n")]), parts([file("b")], [note("n")])).taken;
    expect(here.attachments.map((entry) => entry.sha256)).toEqual(["new", "bytes of b"]);
    expect(texts(here)).toEqual(["typed", "n"]);
    const there = reopened(opened, parts([file("b")], [note("n")]), parts([file("a", "a.txt", "new"), file("b")], [note("m", "typed"), note("n")])).taken;
    expect(there.attachments.map((entry) => entry.sha256).sort()).toEqual(["bytes of b", "new"]);
    expect(texts(there).sort()).toEqual(["n", "typed"]);
  });

  it("keeps both of a file given other bytes on both sides, and the one of here of a rename or a note", () => {
    const { taken } = reopened(opened, parts([file("a", "a.txt", "here"), file("b", "here.txt")], [note("m", "here"), note("n")]), parts([file("a", "a.txt", "there"), file("b", "there.txt")], [note("m", "there"), note("n")]));
    expect(taken.attachments.map((entry) => [entry.name, entry.sha256])).toEqual([["a.txt", "here"], ["a 2.txt", "there"], ["here.txt", "bytes of b"]]);
    expect(new Set(taken.attachments.map((entry) => entry.id)).size).toBe(3);
    expect(texts(taken)).toEqual(["here", "n"]);
  });

  it("gives no two files one name, or the design could not be packed any more", () => {
    const { taken } = reopened(parts(), parts([file("x", "plan.txt")]), parts([file("y", "Plan.txt")]));
    expect(names(taken)).toEqual(["plan.txt", "Plan 2.txt"]);
    expect(taken.filesDiffer).toBe(true);
  });

  it("counts an equal change on both sides and another order as no difference", () => {
    const both = parts([file("b"), file("a", "new.txt")], [note("n"), note("m", "new")]);
    const { taken } = reopened(opened, parts([file("a", "new.txt"), file("b")], [note("m", "new"), note("n")]), both);
    expect(taken).toMatchObject({ filesDiffer: false, notesDiffer: false });
  });

  it("does not take one note for another whose text reads like the fields after it", () => {
    const first = [{ ...note("n", "a|free|0.000,0.000,0.000||||"), reply: "" }];
    expect(sameNotes(first, [{ ...note("n", "a"), reply: "|free|0.000,0.000,0.000||||" }])).toBe(false);
    expect(sameFiles([file("a", "x:y", "z")], [file("a", "x", "y:z")])).toBe(false);
  });
});

describe("what the server file is known to hold", () => {
  it("is what an upload that went through had packed, not what is here by then", () => {
    const { holder, opening } = reopened(parts(), parts(), parts());
    const packed = holder.packing(parts([file("a")]), opening);
    holder.sent(packed);
    // b was attached and a removed while the upload ran; the file holds a.
    holder.came(stateOf(parts([file("a")])));
    const taken = holder.take(parts([file("b")]))!;
    expect(names(taken)).toEqual(["b.txt"]);
    expect(taken).toMatchObject({ filesDiffer: true, known: true });
  });

  it("stays as it was when an upload fails: what was attached here is still to be sent", () => {
    const { holder } = reopened(parts([file("a")]), parts([file("a")]), parts([file("a")]));
    holder.came(stateOf(parts([file("a")])));
    expect(names(holder.take(parts([file("a"), file("b")]))!)).toEqual(["a.txt", "b.txt"]);
  });

  it("is not known after a reload or a save of another tab: nothing counts as removed, and nothing is sent by itself", () => {
    const holder = serverDesignParts();
    holder.came(stateOf(parts([file("a"), file("theirs")], [note("n", "there")])));
    const taken = holder.take(parts([file("a"), file("mine")], [note("n", "here")]))!;
    expect(names(taken)).toEqual(["a.txt", "mine.txt", "theirs.txt"]);
    expect(texts(taken)).toEqual(["here"]);
    expect(taken.known).toBe(false);
    // Equal to the server's, it is known from then on.
    holder.came(stateOf(parts([file("a")])));
    expect(holder.take(parts([file("a")]))!.known).toBe(false);
    holder.came(stateOf(parts()));
    expect(holder.take(parts([file("a")]))).toMatchObject({ known: true, attachments: [] });
    holder.forget();
    holder.came(stateOf(parts()));
    expect(holder.take(parts([file("a")]))).toMatchObject({ known: false, filesDiffer: true });
  });

  it("refuses a save packed before the state from the server was taken, and takes one packed after", () => {
    const { holder, opening } = reopened(parts(), parts(), parts());
    const before = holder.packing(parts(), opening);
    expect(holder.outdated(before)).toBe(false);
    holder.came(stateOf(parts([file("theirs")])));
    expect(holder.outdated(before)).toBe(true);
    // Come, but not taken: still without it.
    expect(holder.outdated(holder.packing(parts(), opening))).toBe(true);
    const taken = holder.take(parts())!;
    expect(holder.outdated(holder.packing(taken, taken.opening))).toBe(false);
    expect(holder.outdated(before)).toBe(true);
  });

  it("past a limit leaves both as they are and is really stopped, until the design is opened again and fits", () => {
    const many = (from: string) => Array.from({ length: 20 }, (_, index) => file(`${from}${index}`));
    const holder = serverDesignParts();
    const opening = holder.start();
    const asks = { owed: true, stopped: false, opening, running: false, held: false, gone: false };
    expect(holder.mayGo(asks)).toBe("now");
    holder.came(stateOf(parts(many("t"))));
    expect(holder.take(parts(many("m")))!.limit).toBe("tooMany");
    expect(holder.full).toBe(true);
    expect(holder.mayGo(asks)).toBe("no");
    expect(holder.outdated(holder.packing(parts(many("m")), opening))).toBe(true);
    expect(serverPartsLimitText("tooMany")).toMatch(/\d/);
    expect(serverPartsLimitText("notes")).toContain("200");
    holder.came(stateOf(parts(many("t"))));
    const room = holder.take(parts(many("m").slice(0, 3)))!;
    expect(room.limit).toBeNull();
    expect(room.attachments).toHaveLength(23);
    expect(holder.mayGo({ ...asks, opening: room.opening })).toBe("now");
    // The page finds the limit before it hands anything on: stopped just the same.
    holder.refuse();
    expect(holder.mayGo({ ...asks, opening: room.opening })).toBe("no");
    // Nor does a save go over the server file that was packed before the stop, or by hand under the same name.
    expect(holder.outdated(holder.packing(room, room.opening))).toBe(true);
    // Saved by hand under a new name, the design goes on from there.
    holder.sent(holder.packing(room, room.opening));
    expect(holder.mayGo({ ...asks, opening: room.opening })).toBe("now");
    // The notes are not cut without a word at the 200 a design holds.
    const notes = (from: string) => parts([], Array.from({ length: 120 }, (_, index) => note(`${from}${index}`)));
    expect(reopened(parts(), notes("m"), notes("t")).taken.limit).toBe("notes");
  });

  it("is not known when another tab ties the design to another file, to none, or to one again", () => {
    const tied = (id: string, revision?: string, path?: string) => ({ id, sharedProject: revision ? { fileName: "Box.lyl", revision, path } : undefined });
    expect(serverFilesChanged([tied("a", "1"), tied("b", "1", ""), tied("c")], [tied("a", "1", ""), tied("b", "1"), tied("c")])).toEqual([]);
    expect(serverFilesChanged([tied("a", "1"), tied("b"), tied("c", "1"), tied("d", "1"), tied("e", "1")], [tied("a", "2"), tied("b", "1"), tied("c"), tied("d", "1", "x"), tied("f", "1")])).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("is read from a package as it comes back from the server", async () => {
    const attachments = await Promise.all(["one", "two"].map(async (text, index) => {
      const bytes = new TextEncoder().encode(text);
      const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((value) => value.toString(16).padStart(2, "0")).join("");
      return { id: `f${index}`, name: `${text}.txt`, mediaType: "text/plain", bytes, byteLength: bytes.byteLength, sha256 };
    }));
    const notes: WorkplaneNote[] = [{ ...note("n", "text | with\nmarks"), x: 1.23456, forAi: true, reply: "done" }, { id: "p", text: "", x: 1, y: 2, z: 3, kind: "point", collapsed: true }];
    const bytes = await exportLylProject({ projectId: "p1", projectName: "Box", createdAt: 1, modifiedAt: 1, shapes: [], notes, history: [], historyIndex: 0, assets: [], attachments, compressionLevel: 1 } as Parameters<typeof exportLylProject>[0]);
    const packed = (await packagedDesignParts(bytes))!;
    const back = designPartsOf(await importLylProject(bytes));
    for (const held of [packed, back]) {
      expect(sameFiles(held.attachments, attachments)).toBe(true);
      expect(sameNotes(held.notes, notes)).toBe(true);
    }
    expect(await packagedDesignParts(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe("when a save may go, and what the opening of a card waits for", () => {
  const holder = serverDesignParts();
  const asks = { owed: true, stopped: false, opening: holder.start(), running: false, held: false, gone: false };

  it("goes only with something owed, not stopped, and never while a state from the server waits", () => {
    expect(holder.mayGo(asks)).toBe("now");
    expect(holder.mayGo({ ...asks, owed: false })).toBe("no");
    expect(holder.mayGo({ ...asks, stopped: true })).toBe("no");
    expect(holder.mayGo({ ...asks, running: true })).toBe("later");
    expect(holder.mayGo({ ...asks, held: true })).toBe("later");
    expect(holder.mayGo({ ...asks, held: true, gone: true })).toBe("now");
    holder.came(stateOf(parts()));
    for (const more of [{}, { gone: true }, { held: true }, { running: true }]) expect(holder.mayGo({ ...asks, ...more })).toBe("no");
    // Nor from an editor opened meanwhile, which stands on that opening but has not taken the state.
    expect(holder.mayGo({ ...asks, opening: holder.start() })).toBe("no");
    expect(holder.waiting()).not.toBeNull();
    const taken = holder.take(parts())!;
    // An editor taken down before that opening goes on asking with the one it had.
    expect(holder.mayGo({ ...asks, gone: true })).toBe("no");
    expect(holder.mayGo({ ...asks, opening: taken.opening })).toBe("now");
  });

  it("waits for the saves on their way and for the one that goes now, for nothing else", async () => {
    const own = serverDesignParts();
    // Nothing owed, no editor, or a save that cannot go: done at once, without a timer.
    await own.settled();
    own.sendOwed = () => undefined;
    await own.settled();
    const order: string[] = [];
    const [first, second] = [own.begin(), own.begin()];
    own.sendOwed = async () => { order.push("owed"); };
    const done = own.settled().then(() => order.push("opened"));
    first();
    await Promise.resolve();
    expect(order).toEqual([]);
    second();
    await done;
    expect(order).toEqual(["owed", "opened"]);
    // One that began while another was waited for goes first as well.
    const [byHand, waited] = [own.begin(), own.settled().then(() => order.push("opened again"))];
    const automatic = own.begin();
    byHand();
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    expect(order).toHaveLength(2);
    automatic();
    await waited;
    expect(order.slice(2)).toEqual(["owed", "opened again"]);
  });
});

/*
 * Two computers and a server in random order. Each computer does with `serverDesignParts` what the page and the editor
 * do. Beside it stands what the two sides really had in common last, which no computer knows for certain, and against
 * that the contents are checked: what one side wrote since is there afterwards, what one side removed or wrote over is not.
 */
type Held = DesignParts & { body: string };
type Fate = "sent" | "refused" | "failed" | "answer lost";

/** What is wrong with `result`, made of `mine` and `theirs`. Each edit writes a content of its own. */
function wrongs(common: DesignParts, mine: DesignParts, theirs: DesignParts, result: DesignParts, onlyLosses: boolean) {
  const found: string[] = [];
  const files = (held: DesignParts) => new Map(held.attachments.map((entry) => [entry.sha256, entry]));
  const [was, here, there, now] = [files(common), files(mine), files(theirs), files(result)];
  for (const [side, held] of [["here", here], ["there", there]] as const) {
    for (const content of held.keys()) if (!was.has(content) && !now.has(content)) found.push(`file ${content} written ${side} is lost`);
  }
  const notes = (held: DesignParts) => new Map(held.notes.map((entry) => [entry.id, entry.text]));
  const [wasNote, hereNote, thereNote, nowNote] = [notes(common), notes(mine), notes(theirs), notes(result)];
  for (const [id, text] of hereNote) if (text !== wasNote.get(id) && nowNote.get(id) !== text) found.push(`note ${text} written here is lost`);
  if (!onlyLosses) {
    const holds = (held: DesignParts, entry: ProjectAttachment) => held.attachments.some((other) => other.id === entry.id && other.name === entry.name && other.sha256 === entry.sha256);
    for (const entry of common.attachments) if (holds(result, entry) && !(holds(mine, entry) && holds(theirs, entry))) found.push(`file ${entry.name} came back`);
    for (const [content, entry] of here) if (was.has(content) && was.get(content)!.name !== entry.name && !names(result).includes(entry.name)) found.push(`${entry.name} lost its name`);
    for (const [id, text] of thereNote) if (text !== wasNote.get(id) && hereNote.get(id) === wasNote.get(id) && nowNote.get(id) !== text) found.push(`note ${text} written there is lost`);
    for (const [id, text] of nowNote) {
      if (text === wasNote.get(id) && (hereNote.get(id) !== text || thereNote.get(id) !== text)) found.push(`note ${text} came back`);
    }
  }
  return found;
}

/** `oldFault`: the save takes a waiting state's files and notes itself, without its bodies, as it once did. */
function simulate(seed: number, options: { answersLost?: boolean; reloads?: boolean; oldFault?: boolean } = {}) {
  let state = seed + 1;
  const random = (below: number) => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((state ^ (state >>> 13)) >>> 0) % below;
  };
  const onlyLosses = Boolean(options.answersLost || options.reloads);
  const start: Held = { ...parts([file("f0", "f0.txt", "s0"), file("f1", "f1.txt", "s1")], [note("n0", "t0"), note("n1", "t1")]), body: "b0" };
  const server = { revision: 0, held: start };
  const found: string[] = [];
  const did = { merges: 0, uploads: 0, outdated: 0, heldBack: 0, dragsKept: 0, goneSent: 0 };
  let made = 0;

  const computer = (letter: string) => {
    let holder = serverDesignParts();
    // What this computer and the server had in common last, in truth.
    let common = start;
    let fetched: { revision: number; held: Held } | null = null;
    let revision = 0;
    // What the page keeps of the design: the state that came, or what an editor handed it since.
    let onPage = start;
    let arrived: Held | null = null;
    // The bodies before the drag a state came into, kept beside the design: the editor may be taken down before it is let go.
    let heldStart: string | null = null;
    type Job = { packed: PackedDesignParts; held: Held; common: Held; by: Editor };
    type Editor = ReturnType<typeof editor>;
    let queue: Job[] = [];
    const editor = () => {
      const opening = holder.start();
      const me = {
        mine: onPage, opening: opening as ServerOpening, echo: onPage.body, pending: false, stopped: false, says: false, running: false, gone: false,
        dragFrom: null as string | null, bodyIsOwn: onPage.body !== common.body, undo: [] as WorkplaneNote[][],
        /** The big effect of the editor: never during a drag, and the only place a waiting state is taken. */
        effect(first = false) {
          if (me.dragFrom !== null) {
            if (arrived) heldStart ??= me.dragFrom;
            return;
          }
          if (!arrived) return;
          const [before, theirs] = [me.mine, arrived];
          const wasStopped = me.stopped || holder.full;
          const merged = holder.take(first ? theirs : before);
          arrived = null;
          if (!merged) { found.push("nothing waited in the module"); return; }
          did.merges += 1;
          me.opening = merged.opening;
          const keeps = !first && (theirs.body === heldStart || theirs.body === me.echo);
          if (theirs.body === heldStart && before.body !== theirs.body) did.dragsKept += 1;
          me.mine = { attachments: merged.attachments, notes: merged.notes, body: keeps ? before.body : theirs.body };
          found.push(...wrongs(common, before, theirs, me.mine, onlyLosses));
          if (merged.notes !== before.notes) me.undo.push(before.notes);
          me.bodyIsOwn = me.mine.body !== theirs.body;
          heldStart = null;
          me.stopped = false;
          if (wasStopped) me.says = false;
          me.pending = (merged.filesDiffer || merged.notesDiffer || me.bodyIsOwn) && (merged.known || me.pending || me.running);
          common = theirs;
          onPage = me.mine;
          me.echo = me.mine.body;
        },
        pack() {
          if (options.oldFault && arrived && me.pending) {
            const merged = holder.take(me.mine)!;
            me.mine = { ...me.mine, attachments: merged.attachments, notes: merged.notes };
            [me.opening, common, arrived] = [merged.opening, arrived, null];
          }
          const may = holder.mayGo({ owed: me.pending, stopped: me.stopped, opening: me.opening, running: me.running, held: me.dragFrom !== null, gone: me.gone });
          if (me.pending && may === "no") did.heldBack += 1;
          if (may !== "now") return;
          me.pending = false;
          // No picture of the view yet: still owed.
          if (random(9) === 0) { me.pending = true; return; }
          me.running = true;
          if (me.mine.body !== common.body && !me.bodyIsOwn) found.push("an older body is sent, though nobody here changed it");
          queue.push({ packed: holder.packing(me.mine, me.opening), held: me.mine, common, by: me });
        },
      };
      return me;
    };
    let open: Editor | null = editor();
    const gone: Editor[] = [];
    const own = {
      get open() { return open; },
      edit() {
        const me = open;
        if (!me) return;
        const { attachments, notes } = me.mine;
        const [f, n] = [attachments[random(attachments.length || 1)], notes[random(notes.length || 1)]];
        const id = `${letter}${made += 1}`;
        const setFiles = (next: ProjectAttachment[]) => { me.mine = { ...me.mine, attachments: next }; };
        const setNotes = (next: WorkplaneNote[]) => {
          me.undo.push(notes);
          me.mine = { ...me.mine, notes: next };
        };
        switch (random(10)) {
          case 0: setFiles([...attachments, file(id, `${id}.txt`, `s${id}`)]); break;
          case 1: setFiles(attachments.filter((entry) => entry !== f)); break;
          case 2: setFiles(attachments.map((entry) => (entry === f ? { ...f, sha256: `s${id}` } : entry))); break;
          case 3: setFiles(attachments.map((entry) => (entry === f ? { ...f, name: `${id} renamed.txt` } : entry))); break;
          case 4: setNotes([...notes, note(id, `t${id}`)]); break;
          case 5: setNotes(notes.filter((entry) => entry !== n)); break;
          case 6: setNotes(notes.map((entry) => (entry === n ? { ...n, text: `t${id}` } : entry))); break;
          case 7:
          case 8:
            me.mine = { ...me.mine, body: `b${id}` };
            me.bodyIsOwn = true;
            break;
          // Not where an answer may be lost: taken back to what this computer knows the file held, it counts as unchanged.
          default: if (!options.answersLost) me.mine = { ...me.mine, notes: me.undo.pop() ?? notes };
        }
        me.pending = true;
        // Handed to the page, during a drag only once that lasts.
        if (me.dragFrom === null) own.hand();
      },
      hand() {
        if (!open) return;
        open.echo = open.mine.body;
        onPage = open.mine;
      },
      grab() { if (open) open.dragFrom ??= open.mine.body; },
      drop() {
        if (!open || open.dragFrom === null) return;
        open.dragFrom = null;
        open.effect();
        own.hand();
      },
      pack() {
        for (const me of [open, ...gone]) me?.pack();
      },
      /** Its turn in the queue: never between the reading of the server file and its taking over. */
      send(fate: Fate) {
        if (fetched) return;
        const job = queue.shift();
        if (!job) return;
        const me = job.by;
        me.running = false;
        if (holder.outdated(job.packed)) {
          did.outdated += 1;
          if (holder.waiting()) me.pending = true;
        } else if (fate === "failed") me.pending = true;
        else if (fate === "refused" || revision !== server.revision) {
          me.stopped = me.pending = me.says = true;
        } else {
          did.uploads += 1;
          if (me.gone) did.goneSent += 1;
          if (server.held !== job.common) found.push("a state nobody had taken here was written over");
          server.revision += 1;
          server.held = common = job.held;
          if (fate === "answer lost") me.pending = true;
          else {
            revision = server.revision;
            holder.sent(job.packed);
          }
        }
      },
      fetch() {
        fetched ??= { ...server };
      },
      /** The page has the new revision and hands the state on; the editor has not seen it yet. */
      came() {
        if (!fetched) return;
        revision = fetched.revision;
        arrived = onPage = fetched.held;
        holder.came(stateOf(arrived));
        fetched = null;
        if (open) return;
        open = editor();
        open.effect(true);
      },
      /** Another design is opened: this editor is taken down and carries on with what it owes. */
      leave() {
        if (!open) return;
        // On the way out the page gets everything. Kinder than the editor: a file or note changed during a drag that leaves the bodies alone is not handed on there.
        own.hand();
        open.gone = true;
        gone.push(open);
        open = null;
      },
      /** Opened again from the browser's copy, without the server file ("last edited design"); a state may still wait. */
      openLatest() {
        if (open) return;
        // An editor taken down earlier that still tries, beside the new one, is left out here: that is as it always was.
        gone.length = 0;
        queue = [];
        open = editor();
        if (arrived) open.effect(arrived === onPage);
      },
      reload() {
        if (fetched || queue.length || !open) return;
        if (arrived) common = arrived;
        arrived = null;
        holder = serverDesignParts();
        gone.length = 0;
        open = editor();
        open.bodyIsOwn = onPage.body !== common.body;
      },
      /** Another tab wrote the list of designs. */
      forget: () => holder.forget(),
      reopen() {
        own.drop();
        own.fetch();
        own.came();
        open?.effect();
      },
      check() {
        if (open && open.says !== (open.stopped || holder.full)) found.push("the message about the stop is wrong");
      },
    };
    own.reopen();
    return own;
  };

  const computers = [computer("a"), computer("b")];
  for (let step = 0; step < 160; step += 1) {
    const own = computers[random(2)]!;
    const what = random(100);
    if (what < 24) own.edit();
    else if (what < 42) own.pack();
    else if (what < 60) own.send(random(6) === 0 ? "failed" : random(15) === 0 ? "refused" : options.answersLost && random(5) === 0 ? "answer lost" : "sent");
    else if (what < 68) own.fetch();
    else if (what < 76) own.came();
    else if (what < 85) own.open?.effect();
    else if (what < 88) own.grab();
    else if (what < 94) own.drop();
    else if (what < 96) own.hand();
    else if (what < 98) (random(3) ? own.leave : own.openLatest)();
    else if (!options.reloads) own.open?.effect();
    else if (random(2)) own.reload();
    else own.forget();
    own.check();
  }
  // Everybody comes to rest: what is on its way arrives, then each opens the design and saves it.
  for (let round = 0; round < 6; round += 1) {
    for (const own of computers) {
      own.came();
      for (let left = 0; left < 5; left += 1) own.send("sent");
      own.reopen();
      // After a reload nothing is sent before the next change.
      if (options.reloads) own.open!.pending = true;
      for (let tries = 0; tries < 6; tries += 1) {
        own.pack();
        own.send("sent");
      }
    }
  }
  for (const own of computers) {
    const me = own.open!;
    if (!sameFiles(me.mine.attachments, server.held.attachments) || !sameNotes(me.mine.notes, server.held.notes) || me.mine.body !== server.held.body) found.push("not the same in the end");
    if (me.pending || me.stopped || me.says) found.push("not at rest in the end");
  }
  const list = server.held.attachments.map((entry) => entry.name.toLowerCase());
  if (new Set(list).size !== list.length) found.push("two files of one name");
  return { found, did };
}

describe("two computers and a server in any order", () => {
  const all = (runs: number, options?: Parameters<typeof simulate>[1]) => {
    const did = { merges: 0, uploads: 0, outdated: 0, heldBack: 0, dragsKept: 0, goneSent: 0 };
    for (let seed = 0; seed < runs; seed += 1) {
      const run = simulate(seed, options);
      expect(run.found, `seed ${seed}`).toEqual([]);
      for (const key of Object.keys(did) as Array<keyof typeof did>) did[key] += run.did[key];
    }
    // Each of the ways was really gone.
    expect(Math.min(did.merges, did.uploads)).toBeGreaterThan(runs * 2);
    expect(Math.min(did.outdated, did.heldBack, did.dragsKept, did.goneSent)).toBeGreaterThan(runs / 20);
  };

  it("are seen to go wrong when a save takes the waiting state itself, without its bodies", () => {
    const found = Array.from({ length: 200 }, (_, seed) => simulate(seed, { oldFault: true }).found).flat();
    expect(found).toContain("an older body is sent, though nobody here changed it");
  });

  it("lose nothing that is not sent yet and bring nothing back that was removed", () => all(1500), 60_000);
  it("lose nothing either when the server took an upload whose answer never came", () => all(700, { answersLost: true }), 60_000);
  it("lose nothing either after a reload, when what the file held is not known", () => all(700, { reloads: true }), 60_000);
});

const root = path.resolve(__dirname, "../..");
const page = readFileSync(path.join(root, "apps/web/src/app/page.tsx"), "utf8");
const editor = readFileSync(path.join(root, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

/** The source from `anchor` on, no further than `span` characters. */
function after(source: string, anchor: string, span: number, start = 0) {
  const at = source.indexOf(anchor, start);
  expect(at, anchor).toBeGreaterThan(-1);
  return source.slice(at, at + span);
}
/** All of these stand in the source, in this order. */
function inOrder(source: string, ...steps: string[]) {
  let at = 0;
  for (const step of steps) {
    const found = source.indexOf(step, at);
    expect(found, step).toBeGreaterThan(-1);
    at = found + step.length;
  }
}

describe("two tabs of one browser stay as they were", () => {
  it("a state that did not come from the server file changes nothing, whatever the other tab saved", () => {
    const { holder, opening } = reopened(parts([file("a")]), parts([file("a")]), parts([file("a")]));
    holder.forget();
    expect(holder.waiting()).toBeNull();
    expect(holder.take(parts())).toBeNull();
    // Nor does it hold up the next save of this tab.
    expect(holder.outdated(holder.packing(parts(), opening))).toBe(false);
  });

  it("only the two ways that read the server file hand a state to the merge; the storage event does not", () => {
    expect(page.match(/\.came\(/g)).toHaveLength(2);
    expect(after(page, "const openLylProjectFromFile = useCallback(", 9000)).toContain("else serverPartsOf(project.id).came(merged ? theirs : entry, { ...file, shownHistory: entry.history });");
    expect(after(page, "const takeSharedProjectIntoBrowser = useCallback(", 7000)).toContain("if (project.id === activeProjectIdRef.current) serverPartsOf(project.id).came(merged ? theirs : entry, {");
    const event = after(page, "if (event.key !== PROJECTS_STORAGE_KEY) return;", 2200);
    expect(event.slice(0, event.indexOf("window.addEventListener")).match(/serverPartsOf\(id\)\.\w+\(/g)).toEqual(["serverPartsOf(id).recorded(", "serverPartsOf(id).wroteElsewhere("]);
  });

  it("the editor takes an equal state for an echo, as before, unless it came from the server file", () => {
    const effect = after(editor, "const waiting = serverParts?.waiting() ?? null;", 9500);
    const lines = effect.slice(0, effect.indexOf("serverStateHeld]);")).split("\n").filter((line) => /takeMergedParts|serverParts|merged\?\.bodies|const from =/.test(line)).map((line) => line.trim());
    expect(lines).toEqual([
      "const waiting = serverParts?.waiting() ?? null;",
      "if (!waiting || serverParts?.shownWith() === initialHistory) serverStateDrawnRef.current = waiting;",
      "if (waiting && interactionStartShapesRef.current) serverParts!.heldStart ??= projectShapesFingerprint(canonicalShapeList(interactionStartShapesRef.current));",
      "serverOpeningRef.current = serverParts?.start({",
      "takeMergedParts(merged, \"\", superseded);",
      expect.stringContaining("const from = arrived ?? { shapes: initialShapes,"),
      // The bodies as they were before a drag are the module's to tell (heldStart).
      "if (!projectChanged && (merged?.bodies === \"mine\" || (!merged?.known && lastProjectShapesEchoRef.current !== null && incomingSerialized === lastProjectShapesEchoRef.current))) {",
      "if (merged) takeMergedParts(merged, incomingSerialized, superseded);",
      "if (merged) takeMergedParts(merged, incomingSerialized, superseded);",
      "if (merged) takeMergedParts(merged, incomingSerialized, superseded);",
      "else if (arrived) serverParts?.take({ attachments: projectAttachmentsRef.current, notes: incomingNotes }, { mine: incomingSerialized, theirs: incomingSerialized });",
      "else if (projectChanged && serverParts?.owes && serverFileName) {",
      "} else if (projectChanged && serverParts?.full && serverFileName) setNotice(t(\"status.serverSaveStopped\"), \"stay\");",
    ]);
    inOrder(effect, "if (projectInteractionActiveRef.current) {", "return;", "const arrived = projectChanged && superseded ? null : waiting;", "if (projectChanged && superseded) setServerTakeRound(", "const merged = arrived && !projectChanged ? mergeServerParts() : null;");
  });
});

describe("where the page and the editor use it", () => {
  it("reads the server file in the queue of its saves, after a change the editor still owes it", () => {
    inOrder(after(page, "const settledSharedCard = async (", 1200), "if (alsoOwed) await serverPartsOf(working.id).settled();", "sharedSavesRef.current[working.id]");
    inOrder(after(page, "const readSharedInTurn = async (", 1200), "await settledSharedCard(sharedProject, true)", "queueSharedStep(workingId, async () => {", "await read(");
    // Written to the list at once: the save queued behind it reads the revision before the next render.
    inOrder(after(page, "const openLylProjectFromFile = useCallback(", 9000), "updateProjectsNow(", "serverPartsOf(project.id).came(", "setProjectShapesById(");
  });

  it("asks for the limit before it stores the design or removes the server file", () => {
    inOrder(after(page, "const openLylProjectFromFile = useCallback(", 9000), "await joinedWithHere(existing, restored, ", "serverPartsOf(existing.id).refuse();", "return { ok: false, message };", "claimStoredWriteRevision(existing.id, now)");
    inOrder(after(page, "const takeSharedProjectIntoBrowser = useCallback(", 9000), "await joinedWithHere(existing, restored, ", "claimStoredWriteRevision(existing.id, now)", "method: \"DELETE\"");
  });

  it("sends no save packed before the last opening, and notes what one held once it went through", () => {
    const save = after(page, "const saveActiveProjectToShared = useCallback(", 6500);
    inOrder(save, "await queueSharedStep(projectId, async () => {", "if (saveBackToSource && outdated) {", "{ method: \"POST\"", "if (!response.ok", "if (!detached) {", "setSharedBindingNow(", "if (packedParts) serverPartsOf(projectId).sent(packedParts, saved.revision);", "storeProjectListNow();");
    inOrder(after(page, "const putProjectOnServer = useCallback(", 4500), "await packagedDesignParts(packed.bytes)", "if (!response.ok", "serverPartsOf(project.id).sent({ parts: holds, ");
    // Taken together with what is packed, nothing awaited in between.
    const packing = [...editor.matchAll(/const packed(?:Parts)? = serverParts\?\.packing\(/g)].map((found) => found.index);
    expect(packing).toHaveLength(2);
    for (const at of packing) {
      const before = editor.slice(editor.lastIndexOf("const shapesNow = shapesRef.current;", at), at);
      expect(before.length).toBeLessThan(900);
      expect(before).not.toContain("await");
    }
  });

  it("leaves a due save alone when the design is tied to its file, and what was changed while it was packed", () => {
    // The first look at a design with a server file cleared what was owed; taking a state over marks it as looked at.
    inOrder(after(editor, "const takeMergedParts = (", 2600), "serverSavePendingRef.current = Boolean(serverFileName) && unsent && (merged.known || merged.owed);", "serverSaveProjectRef.current = projectId ?? null;", "scheduleServerSaveRetry(SERVER_SAVE_IDLE_MS);");
    inOrder(after(editor, "if (serverSaveProjectRef.current !== (projectId ?? null)) {", 1300), "if (serverTyingSceneRef.current === null) {", "return;", "fingerprint: serverTyingSceneRef.current };", "if (fingerprint === serverSavedFingerprintRef.current?.fingerprint) return;");
  });

  it("the automatic save asks the module whether it may go, and takes no waiting state itself", () => {
    const at = editor.indexOf("const saveToServerNow = useCallback(");
    const save = editor.slice(at, editor.indexOf("const saveToServerRef = useRef(saveToServerNow);", at));
    inOrder(save, "serverParts?.mayGo({", 'if (may !== "now") return;', "serverParts?.begin();", "serverSavePendingRef.current = false;", "saveEnded?.();");
    expect(save).not.toMatch(/mergeServerParts|takeMergedParts|\.take\(/);
    // No picture is waited for without an end, that of an editor taken down no more than the one on screen.
    inOrder(save, "await Promise.race([", "serverSaveLeavingPictureRef.current", "window.layerlingCaptureCanvasAsync?.()", "SERVER_SAVE_PICTURE_MS");
    // Refused at a limit, it stays owed until the design is opened again.
    expect(save).toContain("if (serverParts?.waiting() || serverParts?.full) serverSavePendingRef.current = true;");
  });
});
