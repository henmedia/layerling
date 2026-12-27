import { describe, expect, it } from "vitest";
import { serverDesignParts } from "@/lib/serverDesignParts";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp38-07: unmounted server-save teardown clears busy/goneOwes and invalidates stale retries", () => {
  it("clears busy() and rejects stale unmounted retries after untied, wroteElsewhere(null), replaced, came, opened, and refuse", () => {
    const scenarios: Array<{ name: string; transition: (parts: ReturnType<typeof serverDesignParts>) => void }> = [
      { name: "untied", transition: (parts) => parts.untied() },
      { name: "wroteElsewhere(null)", transition: (parts) => parts.wroteElsewhere(null) },
      { name: "replaced", transition: (parts) => parts.replaced() },
      { name: "came", transition: (parts) => parts.came({ shapes: [], history: [], historyIndex: 0, attachments: [] }) },
      { name: "opened", transition: (parts) => parts.opened({ attachments: [], notes: [] }, { revision: "r2", bodies: "b2", storedAt: 2, copyBodies: "b2" }) },
      { name: "refuse", transition: (parts) => parts.refuse() },
    ];

    for (const { name, transition } of scenarios) {
      const parts = serverDesignParts(`p-${name}`, null);
      const opening = parts.start();
      expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true }), name).toBe("now");
      expect(parts.busy(), `${name} before`).toBe(true);

      transition(parts);

      expect(parts.busy(), `${name} after`).toBe(false);
      // A later retry timer from the unmounted editor must NOT restart or re-mark busy().
      expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true }), `${name} stale retry`).toBe("no");
      expect(parts.busy(), `${name} after stale retry`).toBe(false);
    }
  });

  it("seeded random unmounted-editor lifecycle never leaves busy() stuck after teardown transitions", () => {
    const rng = mulberry32(0x380703);
    for (let trial = 0; trial < 100; trial += 1) {
      const parts = serverDesignParts(`rand-${trial}`, null);
      let opening = parts.start();
      let unmounted = false;
      for (let step = 0; step < 20; step += 1) {
        const op = Math.floor(rng() * 8);
        if (op === 0) {
          opening = parts.start();
          unmounted = false;
        } else if (op === 1) {
          unmounted = true;
          parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true });
        } else if (op === 2 && unmounted) {
          parts.untied();
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        } else if (op === 3 && unmounted) {
          parts.wroteElsewhere(null);
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        } else if (op === 4 && unmounted) {
          parts.replaced();
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        } else if (op === 5 && unmounted) {
          parts.came({ shapes: [], history: [], historyIndex: 0, attachments: [] });
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        } else if (op === 6 && unmounted) {
          parts.opened({ attachments: [], notes: [] }, { revision: `r${step}`, bodies: `b${step}`, storedAt: step + 1, copyBodies: `b${step}` });
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        } else if (op === 7 && unmounted) {
          parts.refuse();
          expect(parts.busy()).toBe(false);
          expect(parts.mayGo({ owed: true, stopped: false, opening, running: false, held: false, gone: true })).toBe("no");
        }
      }
    }
  });
});
