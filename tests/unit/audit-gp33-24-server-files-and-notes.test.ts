import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject, packagedDesignParts } from "@/lib/lylProject";
import { designPartsOf, sameFiles, sameNotes, serverDesignParts, serverPartsLimitText, type DesignParts, type PackedDesignParts } from "@/lib/serverDesignParts";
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
const names = (state: DesignParts) => state.attachments.map((entry) => entry.name);
const texts = (state: DesignParts) => state.notes.map((entry) => entry.text);

/** An editor that opened `opened` from the server, holds `mine` now and gets `theirs` from there. */
function reopened(opened: DesignParts, mine: DesignParts, theirs: DesignParts) {
  const holder = serverDesignParts();
  holder.came("first", opened);
  holder.take(opened);
  holder.came("second", theirs);
  return { holder, taken: holder.take(mine)! };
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
    const { holder } = reopened(parts(), parts(), parts());
    const packed = holder.packing(parts([file("a")]));
    holder.sent(packed);
    // b was attached and a removed while the upload ran; the file holds a.
    holder.came("again", parts([file("a")]));
    const taken = holder.take(parts([file("b")]))!;
    expect(names(taken)).toEqual(["b.txt"]);
    expect(taken).toMatchObject({ filesDiffer: true, known: true });
  });

  it("stays as it was when an upload fails: what was attached here is still to be sent", () => {
    const { holder } = reopened(parts([file("a")]), parts([file("a")]), parts([file("a")]));
    holder.packing(parts([file("a"), file("b")]));
    holder.came("again", parts([file("a")]));
    expect(names(holder.take(parts([file("a"), file("b")]))!)).toEqual(["a.txt", "b.txt"]);
  });

  it("is not known after a reload or a save of another tab: nothing counts as removed, and nothing is sent by itself", () => {
    const holder = serverDesignParts();
    holder.came("card", parts([file("a"), file("theirs")], [note("n", "there")]));
    const taken = holder.take(parts([file("a"), file("mine")], [note("n", "here")]))!;
    expect(names(taken)).toEqual(["a.txt", "mine.txt", "theirs.txt"]);
    expect(texts(taken)).toEqual(["here"]);
    expect(taken.known).toBe(false);
    // Equal to the server's, it is known from then on.
    holder.came("card", parts([file("a")]));
    expect(holder.take(parts([file("a")]))!.known).toBe(false);
    holder.came("card", parts());
    expect(holder.take(parts([file("a")]))).toMatchObject({ known: true, attachments: [] });
    holder.forget();
    holder.came("card", parts());
    expect(holder.take(parts([file("a")]))).toMatchObject({ known: false, filesDiffer: true });
  });

  it("refuses a save packed before the state from the server was taken, and takes one packed after", () => {
    const { holder } = reopened(parts(), parts(), parts());
    const before = holder.packing(parts());
    expect(holder.outdated(before)).toBe(false);
    holder.came("again", parts([file("theirs")]));
    expect(holder.outdated(before)).toBe(true);
    // Come, but not taken: still without it.
    expect(holder.outdated(holder.packing(parts()))).toBe(true);
    const taken = holder.take(parts())!;
    expect(holder.outdated(holder.packing(taken))).toBe(false);
  });

  it("past a limit leaves both as they are, and the state waits until it fits", () => {
    const many = (from: string) => Array.from({ length: 20 }, (_, index) => file(`${from}${index}`));
    const { holder, taken } = reopened(parts(), parts(many("m")), parts(many("t")));
    expect(taken.limit).toBe("tooMany");
    expect(serverPartsLimitText("tooMany")).toMatch(/\d/);
    expect(serverPartsLimitText("notes")).toContain("200");
    expect(holder.outdated(holder.packing(parts(many("m"))))).toBe(true);
    const room = holder.take(parts(many("m").slice(0, 3)))!;
    expect(room.limit).toBeNull();
    expect(room.attachments).toHaveLength(23);
    // The notes are not cut without a word at the 200 a design holds.
    const notes = (from: string) => parts([], Array.from({ length: 120 }, (_, index) => note(`${from}${index}`)));
    expect(reopened(parts(), notes("m"), notes("t")).taken.limit).toBe("notes");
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

/*
 * Two computers and a server in random order. Each computer does with `serverDesignParts` what the page and the editor
 * do. Beside it stands what the two sides really had in common last, which no computer knows for certain, and against
 * that the contents are checked: what one side wrote since is there afterwards, what one side removed or wrote over is not.
 */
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

function simulate(seed: number, options: { answersLost?: boolean; reloads?: boolean } = {}) {
  let state = seed + 1;
  const random = (below: number) => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((state ^ (state >>> 13)) >>> 0) % below;
  };
  const onlyLosses = Boolean(options.answersLost || options.reloads);
  const start = parts([file("f0", "f0.txt", "s0"), file("f1", "f1.txt", "s1")], [note("n0", "t0"), note("n1", "t1")]);
  const server = { revision: 0, parts: start };
  const found: string[] = [];
  const did = { merges: 0, uploads: 0, outdated: 0 };
  let made = 0;

  const computer = (letter: string) => {
    let holder = serverDesignParts();
    let common = start;
    let undo: WorkplaneNote[][] = [];
    let arrived = start;
    let packed: { packed: PackedDesignParts; parts: DesignParts; common: DesignParts } | null = null;
    let fetched: { revision: number; parts: DesignParts } | null = null;
    const own = {
      mine: start,
      revision: 0,
      pending: false,
      stopped: false,
      edit() {
        const { attachments, notes } = own.mine;
        const [f, n] = [attachments[random(attachments.length || 1)], notes[random(notes.length || 1)]];
        const id = `${letter}${made += 1}`;
        const setFiles = (next: ProjectAttachment[]) => { own.mine = { attachments: next, notes }; };
        const setNotes = (next: WorkplaneNote[]) => {
          undo.push(notes);
          own.mine = { attachments, notes: next };
        };
        switch (random(8)) {
          case 0: setFiles([...attachments, file(id, `${id}.txt`, `s${id}`)]); break;
          case 1: setFiles(attachments.filter((entry) => entry !== f)); break;
          case 2: setFiles(attachments.map((entry) => (entry === f ? { ...f, sha256: `s${id}` } : entry))); break;
          case 3: setFiles(attachments.map((entry) => (entry === f ? { ...f, name: `${id} renamed.txt` } : entry))); break;
          case 4: setNotes([...notes, note(id, `t${id}`)]); break;
          case 5: setNotes(notes.filter((entry) => entry !== n)); break;
          case 6: setNotes(notes.map((entry) => (entry === n ? { ...n, text: `t${id}` } : entry))); break;
          // Not where an answer may be lost: taken back to what this computer knows the file held, it counts as unchanged.
          default: if (!options.answersLost) own.mine = { attachments, notes: undo.pop() ?? notes };
        }
        own.pending = true;
      },
      /** The automatic save packs what is there; a state that came and was not taken yet goes in first. */
      pack() {
        if (packed || own.stopped || !own.pending) return;
        own.take();
        own.pending = false;
        packed = { packed: holder.packing(own.mine), parts: own.mine, common };
      },
      /** Its turn in the queue: never between the reading of the server file and its taking over. */
      send(fate: Fate) {
        const job = packed;
        if (!job || fetched) return;
        packed = null;
        if (holder.outdated(job.packed)) {
          did.outdated += 1;
          if (holder.waiting()) own.pending = true;
        } else if (fate === "failed") own.pending = true;
        else if (fate === "refused" || own.revision !== server.revision) own.stopped = true;
        else {
          did.uploads += 1;
          if (!sameFiles(server.parts.attachments, job.common.attachments) || !sameNotes(server.parts.notes, job.common.notes)) found.push("a state nobody had taken here was written over");
          server.revision += 1;
          server.parts = job.parts;
          common = job.parts;
          if (fate === "answer lost") own.pending = true;
          else {
            own.revision = server.revision;
            holder.sent(job.packed);
          }
        }
      },
      fetch() {
        fetched ??= { ...server };
      },
      came() {
        if (!fetched) return;
        own.revision = fetched.revision;
        arrived = fetched.parts;
        holder.came({}, arrived);
        fetched = null;
      },
      take() {
        const before = own.mine;
        const merged = holder.take(before);
        if (!merged) return;
        did.merges += 1;
        own.mine = { attachments: merged.attachments, notes: merged.notes };
        found.push(...wrongs(common, before, arrived, own.mine, onlyLosses));
        if (merged.notes !== before.notes) undo.push(before.notes);
        own.stopped = false;
        own.pending = (merged.filesDiffer || merged.notesDiffer) && (merged.known || own.pending);
        common = arrived;
      },
      reload() {
        if (fetched || packed) return;
        // Opened a moment ago and not taken over yet: the browser's copy is the server's.
        if (holder.waiting()) own.mine = common = arrived;
        holder = serverDesignParts();
        undo = [];
        own.pending = false;
        own.stopped = false;
      },
      reopen() {
        own.fetch();
        own.came();
        own.take();
      },
    };
    own.reopen();
    return own;
  };

  const computers = [computer("a"), computer("b")];
  for (let step = 0; step < 60; step += 1) {
    const own = computers[random(2)]!;
    const what = random(100);
    if (what < 40) own.edit();
    else if (what < 58) own.pack();
    else if (what < 78) own.send(random(5) === 0 ? "failed" : random(12) === 0 ? "refused" : options.answersLost && random(5) === 0 ? "answer lost" : "sent");
    else if (what < 86) own.fetch();
    else if (what < 93) own.came();
    else if (what < 98 || !options.reloads) own.take();
    else own.reload();
  }
  // Everybody comes to rest: what is on its way arrives, then each opens the design and saves it.
  for (let round = 0; round < 4; round += 1) {
    for (const own of computers) {
      own.came();
      own.send("sent");
      own.reopen();
      // After a reload nothing is sent before the next change.
      if (options.reloads) own.pending = true;
      own.pack();
      own.send("sent");
    }
  }
  for (const own of computers) {
    if (!sameFiles(own.mine.attachments, server.parts.attachments) || !sameNotes(own.mine.notes, server.parts.notes)) found.push("not the same in the end");
    if (own.pending || own.stopped) found.push("not at rest in the end");
  }
  const list = server.parts.attachments.map((entry) => entry.name.toLowerCase());
  if (new Set(list).size !== list.length) found.push("two files of one name");
  return { found, did };
}

describe("two computers and a server in any order", () => {
  const all = (runs: number, options?: Parameters<typeof simulate>[1]) => {
    const did = { merges: 0, uploads: 0, outdated: 0 };
    for (let seed = 0; seed < runs; seed += 1) {
      const run = simulate(seed, options);
      expect(run.found, `seed ${seed}`).toEqual([]);
      for (const key of Object.keys(did) as Array<keyof typeof did>) did[key] += run.did[key];
    }
    // Each of the ways was really gone.
    expect(Math.min(did.merges, did.uploads)).toBeGreaterThan(runs * 2);
    expect(did.outdated).toBeGreaterThan(runs / 20);
  };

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
    const { holder } = reopened(parts([file("a")]), parts([file("a")]), parts([file("a")]));
    holder.forget();
    expect(holder.waiting()).toBe(false);
    expect(holder.cameWith([])).toBe(false);
    expect(holder.take(parts())).toBeNull();
    // Nor does it hold up the next save of this tab.
    expect(holder.outdated(holder.packing(parts()))).toBe(false);
  });

  it("only the two ways that read the server file hand a state to the merge; the storage event does not", () => {
    expect(page.match(/\.came\(/g)).toHaveLength(2);
    expect(after(page, "const openLylProjectFromFile = useCallback(", 9000)).toContain("if (sharedProject) serverPartsOf(project.id).came(entry.history, designPartsOf(entry));");
    expect(after(page, "const takeSharedProjectIntoBrowser = useCallback(", 7000)).toContain("if (project.id === activeProjectIdRef.current) serverPartsOf(project.id).came(entry.history, designPartsOf(entry));");
    const event = after(page, "if (event.key !== PROJECTS_STORAGE_KEY) return;", 1500);
    expect(event.slice(0, event.indexOf("window.addEventListener")).match(/serverPartsOf\(id\)\.\w+\(/g)).toEqual(["serverPartsOf(id).forget("]);
  });

  it("the editor takes an equal state for an echo, as before, unless it came from the server file", () => {
    const effect = after(editor, "const cameFromServer = serverParts?.cameWith(initialHistory) ?? false;", 7500);
    inOrder(
      effect,
      "const merged = cameFromServer && !projectChanged ? mergeServerParts() : null;",
      "if (merged) takeMergedParts(merged, incomingSerialized);\n      return;",
      "if (merged) takeMergedParts(merged, incomingSerialized);\n      return;",
      "setNotice(\"\");\n    if (merged) takeMergedParts(merged, incomingSerialized);",
    );
    const uses = effect.slice(0, effect.indexOf("serverStateHeld]);")).split("\n").filter((line) => /takeMergedParts|serverParts/.test(line));
    for (const line of uses) expect(line).toMatch(/cameFromServer|if \(merged\)|takeMergedParts\(merged, ""\);/);
  });
});

describe("where the page and the editor use it", () => {
  it("reads the server file in the queue of its saves, after a change the editor still owes it", () => {
    inOrder(after(page, "const settledSharedCard = async (", 1200), "if (alsoOwed) await serverPartsOf(working.id).savesDone();", "sharedSavesRef.current[working.id]");
    inOrder(after(page, "const readSharedInTurn = async (", 1200), "await settledSharedCard(sharedProject, true)", "await queueSharedStep(workingId, async () => {", "await read(");
    // Written to the list at once: the save queued behind it reads the revision before the next render.
    inOrder(after(page, "const openLylProjectFromFile = useCallback(", 9000), "serverPartsOf(project.id).came(", "setProjectShapesById(", "updateProjectsNow(");
  });

  it("asks for the limit before it stores the design or removes the server file", () => {
    inOrder(after(page, "const openLylProjectFromFile = useCallback(", 9000), "serverPartsLimit(existing?.id, restored)", "claimStoredWriteRevision(existing.id, now)");
    inOrder(after(page, "const takeSharedProjectIntoBrowser = useCallback(", 9000), "serverPartsLimit(existing?.id, restored)", "claimStoredWriteRevision(existing.id, now)", "method: \"DELETE\"");
  });

  it("sends no save packed before the last opening, and notes what one held once it went through", () => {
    const save = after(page, "const saveActiveProjectToShared = useCallback(", 6500);
    inOrder(save, "await queueSharedStep(projectId, async () => {", "if (saveBackToSource && packed && serverPartsOf(projectId).outdated(packed)) {", "{ method: \"POST\"", "if (!response.ok", "if (!detached) setSharedBindingNow(", "if (!detached && packed) serverPartsOf(projectId).sent(packed);");
    inOrder(after(page, "const putProjectOnServer = useCallback(", 4500), "await packagedDesignParts(packed.bytes)", "if (!response.ok", "serverPartsOf(project.id).sent({ parts: holds })");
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
    inOrder(after(editor, "const takeMergedParts = (", 2600), "serverSavePendingRef.current = unsent && (merged.known || serverSavePendingRef.current);", "serverSaveProjectRef.current = projectId ?? null;", "scheduleServerSaveRetry(SERVER_SAVE_IDLE_MS);");
    inOrder(after(editor, "if (serverSaveProjectRef.current !== (projectId ?? null)) {", 1300), "if (serverTyingSceneRef.current === null) {", "return;", "fingerprint: serverTyingSceneRef.current };", "if (fingerprint === serverSavedFingerprintRef.current?.fingerprint) return;");
  });
});
