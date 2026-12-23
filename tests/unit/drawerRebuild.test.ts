import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bodyIsLeft, drawerRefusal, forgetLeft, rebuildResizedBox, resizedBox, settleRefusedDrawer, withResizedDrawersRebuilt, type DrawerRebuildEditor, type PartsRemade } from "@/lib/drawerRebuild";
import { groupedShape } from "@/lib/editorBooleans";
import { appendEditorHistorySnapshot, editorHistoryEntry, historyStateAt, projectShapesFingerprint, type EditorHistoryEntry } from "@/lib/editorHistory";
import { t } from "@/lib/i18n";
import { lidGroupStretched, lidPartsOnBox } from "@/lib/lidGroup";
import { canonicalizeShape, shellNeedingRebuild } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A refused drawer never leaves a half rebuilt box (counter-review of PR #2985). The rule is run here as the editor runs
 * it: a design with a real history, a pause before each rebuild, a worker that takes its time, and a person who goes on
 * meanwhile. Only the kernel is replaced: a drawer fits a box from 50 mm wide and 20 mm high.
 */

const PAUSE = 250;
const WORK = 300;
const base = (patch: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({ id: "a", name: "A", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 100, width: 100, depth: 70, height: 40, rotation: 0, ...patch } as WorkplaneShape);
const DIVIDERS = { x: 0, z: 0, insert: true, insertRails: "under" as const };

/** A box as Hollow leaves it at its size: nothing to rebuild until it is resized. */
function hollow(id: string, patch: Partial<WorkplaneShape> = {}, dividers: object = DIVIDERS): WorkplaneShape {
  const body = base({ id, name: id, ...patch });
  const feature = { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const, shellDividers: dividers };
  const { x, z, width, depth, height } = body as Required<WorkplaneShape>;
  return canonicalizeShape({
    ...body, kind: "mesh", edgeTreatments: [feature],
    edgeTreatmentHistory: [{ id: `${id}-h`, createdAt: 1, feature, before: body, appliedFrame: { x, z, elevation: 0, width, depth, height, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false } }],
    importedMesh: { positions: [-width / 2, 0, -depth / 2, width / 2, 0, -depth / 2, 0, height, depth / 2], baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: 1, sourceFormat: "json" },
  } as unknown as WorkplaneShape);
}
const drawer = (box: string) => base({ id: `${box}-drawer`, name: "drawer", width: 90, depth: 60, height: 20, z: 90, insertFor: { body: box } } as Partial<WorkplaneShape>);

class Desk {
  shapes: WorkplaneShape[];
  entries: EditorHistoryEntry[];
  index = 0;
  dragging = false;
  notices: string[] = [];
  tried: string[] = [];
  /** Every state the design ever stood in, to see that no half rebuilt one was among them. */
  stood: WorkplaneShape[][] = [];
  timer: ReturnType<typeof setTimeout> | null = null;
  working = false;
  left = new Map<string, string | null>();
  railsFail = false;
  closed = false;
  /** What the worker says when it is stopped before it answers. */
  stopped: string | null = null;
  /** How long the lid and the drawer take. */
  partsWork = 0;
  lidFails = false;

  constructor(...shapes: WorkplaneShape[]) {
    this.shapes = shapes;
    this.entries = [this.entry()];
  }
  entry() {
    return editorHistoryEntry(this.shapes, []);
  }
  set(shapes: WorkplaneShape[]) {
    this.shapes = shapes;
    this.stood.push(shapes);
    this.look();
  }
  /** What the person does: a step of its own. */
  edit(id: string, patch: Partial<WorkplaneShape>) {
    this.shapes = this.shapes.map((shape) => (shape.id === id ? canonicalizeShape({ ...shape, ...patch }) : shape));
    const next = appendEditorHistorySnapshot(this.entries, this.index, this.entry());
    this.entries = next.entries;
    this.index = next.index;
    this.set(this.shapes);
  }
  drag(on: boolean) {
    this.dragging = on;
    this.look();
  }
  of(id: string) {
    return this.shapes.find((shape) => shape.id === id)!;
  }
  /** The effect in the editor. */
  look() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    forgetLeft(this.left, this.shapes);
    if (this.closed || this.dragging || this.working) return;
    const stale = this.shapes.find((shape) => resizedBox(shape, this.shapes) && !bodyIsLeft(this.left, shape, this.shapes));
    if (!stale) return;
    this.timer = setTimeout(() => {
      this.working = true;
      this.tried.push(projectShapesFingerprint([stale]));
      void rebuildResizedBox(this.editor, stale).finally(() => {
        this.working = false;
        this.look();
      });
    }, PAUSE);
  }
  editor: DrawerRebuildEditor = {
    shapes: () => this.shapes,
    closed: () => this.closed,
    busy: () => this.dragging,
    flush: () => {},
    history: () => ({ entries: this.entries, index: this.index }),
    sceneFingerprint: () => this.entry().fingerprint,
    takeBack: (index, reason) => {
      this.index = index;
      this.set(historyStateAt(this.entries, index)!.shapes);
      this.notices.push(`${reason} [undone]`);
      return true;
    },
    rehollow: async (box, watched = box) => {
      const asked = projectShapesFingerprint([this.of(watched.id)]);
      await new Promise((done) => setTimeout(done, WORK));
      if (projectShapesFingerprint([this.of(watched.id)]) !== asked) throw new Error("The object or project changed while it was being hollowed; try again");
      if (this.stopped) throw new Error(this.stopped);
      if (this.railsFail) throw new Error("rails: no room");
      const { width, depth, height, x, z } = box;
      return hollow(box.id, { width, depth, height, x, z }, box.edgeTreatmentHistory![0].feature.shellDividers as object);
    },
    remakeParts: async (shapes, body): Promise<PartsRemade> => {
      if (this.partsWork) await new Promise((done) => setTimeout(done, this.partsWork));
      const fits = body.width! >= 50 && body.height >= 20;
      const lids = shapes.filter((shape) => shape.lidFor?.body === body.id);
      const made = shapes.map((shape) => (shape.insertFor?.body === body.id && fits ? canonicalizeShape({ ...shape, width: body.width! - 10 }) : shape.id === body.id && lids.length && !this.lidFails ? grouped(body) : shape));
      return { shapes: made, remade: this.lidFails ? 0 : lids.length, failed: this.lidFails ? "no rim" : null, insert: fits ? "remade" : null, insertFailed: fits ? null : "too low", insertPlain: true, insertHeld: false };
    },
    layIn: (id, fingerprint, body, parts) => {
      if (projectShapesFingerprint([this.of(id)]) !== fingerprint) return false;
      const after = new Map(parts?.after.map((shape) => [shape.id, shape]));
      const was = new Map(parts?.before.map((shape) => [shape.id, shape]));
      this.shapes = this.shapes.map((shape) => (shape.id === id ? after.get(id) ?? body : after.has(shape.id) && after.get(shape.id) !== was.get(shape.id) ? after.get(shape.id)! : shape));
      this.entries = this.entries.map((entry, index) => (index === this.index ? this.entry() : entry));
      this.set(this.shapes);
      return true;
    },
    notice: (message) => this.notices.push(message),
    rebuiltNote: () => "Walls recalculated",
    left: this.left,
  };
  /** Boxes hollowed again whose drawer does not go by their size: what must never stand in the design. */
  half() {
    return this.stood.flatMap((shapes) => shapes.filter((shape) => {
      const loose = shapes.find((one) => one.insertFor?.body === shape.id);
      return loose && !resizedBox(shape, shapes) && !shape.groupedShapes?.length && (shape.width! < 50 || shape.height < 20);
    }));
  }
}

/** The box with a lid's knuckles behind it, as Make lid groups it. */
function grouped(box: WorkplaneShape) {
  const knuckle = base({ id: `${box.id}-knuckle`, name: "knuckle", width: 10, depth: 5, height: 6, size: 10, z: box.z - box.depth! / 2 - 2.5 });
  return canonicalizeShape({ ...groupedShape([{ ...box, id: `${box.id}-body` }, knuckle])!, id: box.id, name: box.name });
}
const lid = (box: string) => base({ id: `${box}-lid`, name: "lid", height: 3, z: -120, lidFor: { body: box, options: {} } } as unknown as Partial<WorkplaneShape>);
const REFUSED = () => t("status.insertFailed", { reason: "too low" });

describe("a resized box whose drawer is refused (PR #2985)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const settled = () => vi.advanceTimersByTimeAsync(20000);

  it("goes back to the size at which its drawer fitted, and says why", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { height: 8 });
    await settled();
    expect(desk.of("box").height).toBe(40);
    expect(desk.index).toBe(0);
    expect(desk.notices).toEqual([`${REFUSED()} [undone]`]);
    expect(desk.half()).toEqual([]);
    expect(desk.tried).toHaveLength(1);
  });

  it("is hollowed again with its drawer where that fits", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { width: 120 });
    await settled();
    expect(shellNeedingRebuild(desk.of("box"))).toBeNull();
    expect(desk.of("box-drawer").width).toBe(110);
    expect(desk.notices).toHaveLength(1);
    expect(desk.notices[0]).toContain("Walls recalculated");
    expect(desk.index).toBe(1);
  });

  it("stays as made after two edits within the pause, with the reason and without a second try", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { width: 120 });
    await vi.advanceTimersByTimeAsync(PAUSE / 2);
    desk.edit("box", { height: 8 });
    await settled();
    // Neither edit is lost, nothing half rebuilt is laid in, and it says so once.
    expect([desk.of("box").width, desk.of("box").height]).toEqual([120, 8]);
    expect(shellNeedingRebuild(desk.of("box"))).not.toBeNull();
    expect(desk.of("box-drawer").width).toBe(90);
    expect(desk.notices).toEqual([REFUSED()]);
    expect(desk.tried).toHaveLength(1);
    expect(desk.half()).toEqual([]);
    // Another size that fits is taken up as usual.
    desk.edit("box", { height: 40 });
    await settled();
    expect(shellNeedingRebuild(desk.of("box"))).toBeNull();
    expect(desk.of("box-drawer").width).toBe(110);
  });

  it("waits for the newer box when it is edited while the worker runs", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { height: 8 });
    await vi.advanceTimersByTimeAsync(PAUSE + WORK / 2);
    desk.edit("box", { height: 45 });
    await settled();
    expect(desk.of("box").height).toBe(45);
    expect(shellNeedingRebuild(desk.of("box"))).toBeNull();
    expect(desk.notices).toHaveLength(1);
    expect(desk.half()).toEqual([]);
  });

  it("does not take back what was done to another body while the worker ran", async () => {
    const desk = new Desk(hollow("box"), drawer("box"), base({ id: "other", x: 200 }));
    desk.edit("box", { height: 8 });
    await vi.advanceTimersByTimeAsync(PAUSE + WORK / 2);
    desk.edit("other", { x: 250 });
    await settled();
    expect(desk.of("other").x).toBe(250);
    expect(desk.of("box").height).toBe(8);
    expect(shellNeedingRebuild(desk.of("box"))).not.toBeNull();
    expect(desk.notices).toEqual([REFUSED()]);
    expect(desk.half()).toEqual([]);
  });

  it("waits while another body is dragged, changes nothing under the pointer, and is settled afterwards", async () => {
    for (const fail of ["drawer", "rails"] as const) {
      const desk = new Desk(hollow("box"), drawer("box"), base({ id: "other", x: 200 }));
      desk.railsFail = fail === "rails";
      desk.edit("box", { height: 8 });
      await vi.advanceTimersByTimeAsync(PAUSE + WORK / 2);
      desk.drag(true);
      const states = desk.stood.length;
      await settled();
      expect(desk.stood).toHaveLength(states);
      expect(desk.notices).toEqual([]);
      expect(desk.left.size).toBe(0);
      // Let go where it was: the resize is still the newest step.
      desk.drag(false);
      await settled();
      expect(desk.of("box").height).toBe(40);
      expect(desk.notices).toEqual([`${fail === "rails" ? "rails: no room" : REFUSED()} [undone]`]);
      expect(desk.tried).toHaveLength(2);
    }
  });

  it("writes nothing any more once the design was closed, whether the worker was stopped or had already answered", async () => {
    for (const [patch, stopped, partsWork] of [[{ width: 120 }, "The CAD worker was closed", 0], [{ width: 120 }, null, 0], [{ width: 120 }, null, 400], [{ height: 8 }, null, 400]] as const) {
      const desk = new Desk(hollow("box"), drawer("box"));
      desk.partsWork = partsWork;
      desk.edit("box", patch);
      await vi.advanceTimersByTimeAsync(PAUSE + (partsWork ? WORK + partsWork / 2 : WORK / 2));
      desk.closed = true;
      desk.stopped = stopped;
      const [shapes, states] = [desk.shapes, desk.stood.length];
      await settled();
      expect(desk.shapes).toBe(shapes);
      expect(desk.stood).toHaveLength(states);
      expect([desk.index, desk.notices, desk.left.size]).toEqual([1, [], 0]);
    }
  });

  it("keeps a good size when the worker is stopped by another tool or takes too long", async () => {
    for (const stopped of ["The CAD worker was restarted; try again", "Timed out waiting for the CAD worker; the worker was restarted"]) {
      const desk = new Desk(hollow("box"), drawer("box"));
      desk.stopped = stopped;
      desk.edit("box", { width: 120 });
      await settled();
      expect([desk.of("box").width, desk.index]).toEqual([120, 1]);
      expect(desk.notices).toHaveLength(1);
      expect(desk.notices[0]).not.toContain("undone");
      expect(desk.tried).toHaveLength(1);
    }
  });

  it("is tried again after the step was undone and done again, or its drawer was deleted", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { width: 120 });
    desk.edit("box", { height: 8 });
    await settled();
    expect(desk.tried).toHaveLength(1);
    desk.edit("box", { height: 40, width: 100 });
    desk.edit("box", { width: 120 });
    desk.edit("box", { height: 8 });
    await settled();
    expect(desk.tried).toHaveLength(2);

    // Its drawer deleted: the box is another case now.
    desk.set(desk.shapes.filter((shape) => shape.id !== "box-drawer"));
    await settled();
    expect(desk.tried).toHaveLength(3);
  });

  it("stays as it is where the design begins with it", async () => {
    const desk = new Desk(canonicalizeShape({ ...hollow("box"), height: 8 }), drawer("box"));
    desk.look();
    await settled();
    expect(desk.of("box").height).toBe(8);
    expect(desk.index).toBe(0);
    expect(desk.notices).toEqual([REFUSED()]);
    expect(desk.tried).toHaveLength(1);
    expect(desk.half()).toEqual([]);
  });

  it("settles several boxes resized in one step, whichever is tried first", async () => {
    for (const order of [["low", "wide"], ["wide", "low"]]) {
      const desk = new Desk(...order.flatMap((id) => [hollow(id), drawer(id)]));
      desk.shapes = desk.shapes.map((shape) => (shape.id === "low" ? canonicalizeShape({ ...shape, height: 8 }) : shape));
      desk.edit("wide", { width: 120 });
      await settled();
      expect([desk.of("low").height, desk.of("wide").width]).toEqual([40, 100]);
      expect(desk.notices.at(-1)).toBe(`${REFUSED()} [undone]`);
      expect(desk.half()).toEqual([]);
    }
  });

  it("keeps the reason in sight when another box is rebuilt after one was left as it is", async () => {
    const desk = new Desk(canonicalizeShape({ ...hollow("low"), height: 8 }), drawer("low"), canonicalizeShape({ ...hollow("wide"), width: 120 }), drawer("wide"));
    desk.look();
    await settled();
    expect(shellNeedingRebuild(desk.of("low"))).not.toBeNull();
    expect(shellNeedingRebuild(desk.of("wide"))).toBeNull();
    expect(desk.notices.at(-1)).toContain("Walls recalculated");
    expect(desk.notices.at(-1)).toContain(REFUSED());
  });

  describe("grouped with its hinged lid", () => {
    const desk = () => new Desk(grouped(hollow("box")), drawer("box"), lid("box"));

    it("is made again as one, or goes back to its size", async () => {
      const wide = desk();
      const width = wide.of("box").width!;
      wide.edit("box", { width: width + 20 });
      expect(lidGroupStretched(wide.of("box"))).toBe(true);
      await settled();
      expect(lidGroupStretched(wide.of("box"))).toBe(false);
      expect(wide.notices).toEqual([t("status.lidGroupResized")]);

      const low = desk();
      low.edit("box", { height: 10 });
      await settled();
      expect(low.of("box").height).toBe(desk().of("box").height);
      expect(low.notices).toEqual([`${REFUSED()} [undone]`]);
    });

    it("never says that it was built again where it was refused", async () => {
      const low = desk();
      low.edit("box", { width: low.of("box").width! + 20 });
      low.edit("box", { height: 10 });
      await settled();
      expect(lidGroupStretched(low.of("box"))).toBe(true);
      expect(low.notices).toEqual([REFUSED()]);
      expect(low.tried).toHaveLength(1);
    });

    it("goes back too where no box is left in the group, and where the rails or the lid fail", async () => {
      const tiny = desk();
      tiny.edit("box", { depth: 6 });
      await settled();
      expect(tiny.of("box").depth).toBe(desk().of("box").depth);
      expect(tiny.notices).toEqual([`${t("status.shellRebuildFailed")} [undone]`]);

      // What the rails say is not blamed on the lid.
      const rails = desk();
      rails.railsFail = true;
      rails.edit("box", { height: 30 });
      await settled();
      expect(rails.notices).toEqual(["rails: no room [undone]"]);

      const lidless = desk();
      lidless.lidFails = true;
      lidless.edit("box", { height: 30 });
      await settled();
      expect(lidless.notices).toEqual([`${t("status.lidNotRemade", { reason: "no rim" })} [undone]`]);
    });
  });

  it("leaves a box with an ordinary tray to the notes it always had", async () => {
    const desk = new Desk(hollow("box", {}, { x: 0, z: 0, insert: true }), drawer("box"));
    desk.edit("box", { height: 8 });
    await settled();
    expect(desk.of("box").height).toBe(8);
    expect(shellNeedingRebuild(desk.of("box"))).toBeNull();
    expect(desk.notices[0]).toContain(REFUSED());
    expect(drawerRefusal(desk.of("box"), { insertFailed: "too low" })).toBeNull();
  });

  it("is refused before anything is changed when a tool resizes it", async () => {
    const desk = new Desk(hollow("box"), drawer("box"), hollow("other", { x: 300 }), drawer("other"));
    const before = desk.shapes;
    const resized = (patch: Partial<WorkplaneShape>, ids = ["box"]) => before.map((shape) => (ids.includes(shape.id) ? canonicalizeShape({ ...shape, ...patch }) : shape));
    const asked = async (next: WorkplaneShape[]) => {
      const answer = withResizedDrawersRebuilt(desk.editor, next).then((shapes) => ({ shapes }), (error: Error) => ({ error: error.message }));
      await settled();
      return answer;
    };
    expect(await asked(resized({ height: 8 }))).toEqual({ error: REFUSED() });
    expect(await asked(resized({ width: 25 }, ["other", "box"]))).toEqual({ error: REFUSED() });
    desk.railsFail = true;
    expect(await asked(resized({ height: 30 }))).toEqual({ error: "rails: no room" });
    desk.railsFail = false;
    expect(desk.shapes).toBe(before);
    expect(desk.stood).toEqual([]);
    // Where it fits, box and drawer come out rebuilt at once: nothing is left to do a moment later.
    const made = await asked(resized({ width: 120 }, ["box", "other"]));
    expect("shapes" in made && made.shapes.map((shape) => [shape.id, shape.width, resizedBox(shape, made.shapes)])).toEqual([["box", 120, null], ["box-drawer", 110, null], ["other", 120, null], ["other-drawer", 110, null]]);
  });

  it("is refused in a hinged lid's group as well when a tool resizes it, and where the design changed meanwhile", async () => {
    const desk = new Desk(grouped(hollow("box")), drawer("box"), lid("box"));
    const next = (patch: Partial<WorkplaneShape>) => desk.shapes.map((shape) => (shape.id === "box" ? canonicalizeShape({ ...shape, ...patch }) : shape));
    const low = expect(withResizedDrawersRebuilt(desk.editor, next({ height: 10 }))).rejects.toThrow(REFUSED());
    await settled();
    await low;
    const late = expect(withResizedDrawersRebuilt(desk.editor, next({ height: 35 }))).rejects.toThrow("changed while");
    await vi.advanceTimersByTimeAsync(WORK - 1);
    desk.shapes = [...desk.shapes, base({ id: "new" })];
    await settled();
    await late;
  });

  it("can be resized and locked by a tool in one call, but not into a design that was closed", async () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    // The editor hollows no locked body again.
    const rehollow = desk.editor.rehollow;
    desk.editor.rehollow = (box, watched) => (box.locked || box.shapeLocked ? Promise.reject(new Error("locked")) : rehollow(box, watched));
    const next = desk.shapes.map((shape) => (shape.id === "box" ? canonicalizeShape({ ...shape, width: 120, locked: true }) : shape));
    const made = withResizedDrawersRebuilt(desk.editor, next);
    await settled();
    const shapes = await made;
    expect(shapes.map((shape) => [shape.id, shape.width, Boolean(shape.locked)])).toEqual([["box", 120, true], ["box-drawer", 110, false]]);
    expect(resizedBox(shapes[0], shapes)).toBeNull();
    const late = expect(withResizedDrawersRebuilt(desk.editor, next)).rejects.toThrow("closed");
    await vi.advanceTimersByTimeAsync(WORK / 2);
    desk.closed = true;
    await settled();
    await late;
  });

  it("changes nothing by itself while the history is looked through", () => {
    const desk = new Desk(hollow("box"), drawer("box"));
    desk.edit("box", { height: 8 });
    const shapes = desk.shapes;
    expect(settleRefusedDrawer({ ...desk.editor, busy: () => true }, "box", projectShapesFingerprint([desk.of("box")]), "why")).toBe("waits");
    expect(desk.shapes).toBe(shapes);
    expect(desk.notices).toEqual([]);
    expect(desk.left.size).toBe(0);
  });
});

describe("what a lid put onto the box, for the drawer that goes in below it (PR #2985)", () => {
  it("is what the box was grouped with and the loose parts that are printed on it, not those beside the lid", () => {
    const box = grouped(hollow("box"));
    const part = (id: string, patch: Partial<WorkplaneShape>) => base({ id, name: id, width: 8, depth: 6, height: 10, size: 8, elevation: 20, ...patch });
    const [front, away, other] = [part("front", { z: 34 }), part("away", { z: -160 }), part("other", { z: 34, x: 20 })];
    const cover = (latchStyle: string) => ({ ...lid("box"), lidFor: { body: "box", options: { latchStyle }, parts: ["front", "away"] } }) as unknown as WorkplaneShape;
    const names = (style: string) => lidPartsOnBox(box, [box, cover(style), front, away, other]).map((shape) => shape.name);
    for (const style of ["bolt", "turn", "draw", "hook"]) expect(names(style), style).toEqual(["knuckle", "front"]);
    // Clips and sliders lie beside the lid.
    for (const style of ["clip", "slider"]) expect(names(style), style).toEqual(["knuckle"]);
    expect(lidPartsOnBox(hollow("box"), [])).toEqual([]);
  });
});
