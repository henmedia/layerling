import { describe, expect, it } from "vitest";
import { designPartsOf, serverDesignParts, type ServerOpening } from "@/lib/serverDesignParts";

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, String(value));
    },
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let s = Math.imul(a ^ (a >>> 15), 1 | a);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

const emptyMine = () => designPartsOf({ attachments: [], history: [], historyIndex: 0 });

describe("audit gp38-19: serverDesignParts.start bumps opening even without base", () => {
  it.each(["wroteElsewhere(null)", "untied", "replaced"] as const)(
    "stops a closed editor's stale retry from overwriting a reopened editor's edits after %s",
    (unbind) => {
      const storage = makeMemoryStorage();
      const parts = serverDesignParts("p1", storage);
      parts.opened(emptyMine(), { revision: "r1", bodies: "v0", storedAt: 10, copyBodies: "v0" });

      // Editor A opens and holds the design.
      const openingA = parts.start({ at: 10, mine: emptyMine(), bodies: "v0" });
      parts.holds = () => ({ attachments: [], history: [], historyIndex: 0, bodies: "v1" });

      // Taken into browser / deleted / replaced while Editor A is still open: base becomes null, openingA stays live.
      if (unbind === "wroteElsewhere(null)") parts.wroteElsewhere(null);
      else if (unbind === "untied") parts.untied();
      else parts.replaced();

      // Editor A edits to v1, unmounts while saving/retrying (gone = true -> goneOwes = true).
      parts.holds = null;
      expect(parts.mayGo({ owed: true, stopped: false, opening: openingA, running: false, held: false, gone: true })).toBe("now");
      expect(parts.busy()).toBe(true);

      // Editor B reopens the design (while base is still null).
      const openingB = parts.start({ at: 20, mine: emptyMine(), bodies: "v1" });
      expect(openingB).not.toBe(openingA);
      // Editor B either inherits the unsent work (when the record was dropped by untied) or stops with a warning (when unsure).
      if (unbind === "untied") {
        expect(parts.owes).toBe(true);
      } else {
        expect(parts.stopped).toBe(true);
        expect(parts.owes).toBe(false);
      }

      // Editor B edits to v2 and saves v2.
      parts.holds = () => ({ attachments: [], history: [], historyIndex: 0, bodies: "v2" });
      const endSaveB = parts.begin();
      parts.sent({ parts: emptyMine(), opening: openingB, bodies: "v2", over: "r1", copy: 30 }, "r2");
      endSaveB();

      // Dead Editor A's delayed retry wakes up with openingA: MUST be refused ("no"), never overwrite v2.
      expect(parts.mayGo({ owed: true, stopped: false, opening: openingA, running: false, held: false, gone: true })).toBe("no");
      expect(parts.busy()).toBe(false);
    },
  );

  it("never lets any closed editor's stale retry run after a newer editor opens across 300 seeded random sequences", () => {
    const rng = mulberry32(38192026);
    let anomalies = 0;

    for (let trial = 0; trial < 300; trial += 1) {
      const storage = makeMemoryStorage();
      const parts = serverDesignParts(`p-${trial}`, storage);
      let rev = 1;
      let at = 1;
      let currentBodies = "b0";
      let openOpening: ServerOpening | null = null;
      const closedOpenings: Array<{ opening: ServerOpening; owed: boolean }> = [];
      const inFlight: Array<() => void> = [];

      const openEditor = () => {
        if (openOpening) {
          closedOpenings.push({ opening: openOpening, owed: rng() < 0.7 });
          parts.holds = null;
        }
        const hadPending = !parts.elsewhere && parts.busy();
        const hadWaiting = Boolean(parts.waiting());
        openOpening = parts.start({ at, mine: emptyMine(), bodies: currentBodies });
        parts.holds = () => ({ attachments: [], history: [], historyIndex: 0, bodies: currentBodies });
        // If no server state was waiting, every previously closed editor must now be rejected.
        if (!hadWaiting) {
          for (const stale of closedOpenings) {
            if (stale.owed && parts.mayGo({ owed: true, stopped: false, opening: stale.opening, running: false, held: false, gone: true }) === "now") {
              anomalies += 1;
            }
          }
          // If an unmounted save/retry was owed (and not left to another tab or blocked), reopening must carry owes or know unsent.
          if (hadPending && !parts.full && !parts.owes && !parts.unsent(emptyMine(), currentBodies)) {
            // Only allowed if nothing was actually unsent against a known base.
            if (!parts.standsOn(`r${rev}`)) anomalies += 1;
          }
        }
      };

      parts.opened(emptyMine(), { revision: `r${rev}`, bodies: currentBodies, storedAt: at, copyBodies: currentBodies });
      openEditor();

      for (let step = 0; step < 30; step += 1) {
        const op = Math.floor(rng() * 10);
        if (op === 0) {
          // Local edit
          at += 1;
          currentBodies = `b${at}`;
          parts.handedOn(at, currentBodies, emptyMine());
        } else if (op === 1) {
          // Close editor with an unmounted retry
          if (openOpening) {
            const closing = openOpening;
            openOpening = null;
            parts.holds = null;
            parts.mayGo({ owed: true, stopped: false, opening: closing, running: false, held: false, gone: true });
            closedOpenings.push({ opening: closing, owed: true });
          }
        } else if (op === 2) {
          // Reopen editor
          openEditor();
        } else if (op === 3) {
          // Save completes (or starts in-flight)
          if (openOpening && parts.mayGo({ owed: true, stopped: false, opening: openOpening, running: false, held: false, gone: false }) === "now") {
            const end = parts.begin();
            if (rng() < 0.5) {
              rev += 1;
              parts.sent({ parts: emptyMine(), opening: openOpening, bodies: currentBodies, over: `r${rev - 1}`, copy: at }, `r${rev}`);
              end();
            } else {
              inFlight.push(end);
            }
          }
        } else if (op === 4) {
          // Finish a late/lost in-flight save
          const end = inFlight.shift();
          end?.();
        } else if (op === 5) {
          // Take into browser (untied)
          parts.untied();
        } else if (op === 6) {
          // Another tab took it into browser or deleted it
          parts.wroteElsewhere(null);
        } else if (op === 7) {
          // Restored from backup
          parts.replaced();
        } else if (op === 8) {
          // Rename / move on server
          const from = `r${rev}`;
          rev += 1;
          parts.followed(from, `r${rev}`);
        } else {
          // Late retry from a closed editor while an editor is open
          if (openOpening && !parts.waiting()) {
            for (const stale of closedOpenings) {
              if (stale.owed && parts.mayGo({ owed: true, stopped: false, opening: stale.opening, running: false, held: false, gone: true }) === "now") {
                anomalies += 1;
              }
            }
          }
        }
      }

      while (inFlight.length) inFlight.pop()!();
    }

    expect(anomalies).toBe(0);
  });
});
