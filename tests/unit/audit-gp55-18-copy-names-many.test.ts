import { afterEach, describe, expect, it, vi } from "vitest";
import { MESSAGES_EN } from "@/lib/messages.en";
import { duplicateName } from "@/lib/duplicateName";
import { hasOwnShapeName, withNewName } from "@/lib/shapeCatalog";
import { createCopyNamer, shapeNamesIn, withCopyName } from "@/lib/shapeCopyName";
import type { WorkplaneShape } from "@/types/layerling";

const EN = { copy: MESSAGES_EN["dashboard.copyOf"], numbered: MESSAGES_EN["dashboard.copyOfNumbered"] };
const AR = { copy: "نسخة من {name}", numbered: "نسخة {number} من {name}" };

function shape(name: string, index: number): WorkplaneShape {
  return { id: `s${index}`, name, kind: "box", color: "#fff", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10 } as WorkplaneShape;
}

/** The names as they were given one by one, the taken ones read anew for every copy. */
function oneByOne(copy: WorkplaneShape, taken: string[], patterns: typeof EN, onlyIfTaken: boolean) {
  if (!hasOwnShapeName(copy)) return copy;
  const name = copy.name.trim();
  if (onlyIfTaken && !taken.some((other) => other.trim().toLowerCase() === name.toLowerCase())) {
    taken.push(name);
    return copy;
  }
  const named = duplicateName(name, taken, patterns);
  taken.push(named);
  return withNewName(copy, named);
}

function random(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

afterEach(() => vi.restoreAllMocks());

describe("audit gp55-18: the names of many copies made at once", () => {
  it.each(["the same name", "a name each"])("looks at each name a few times only, with %s", (kind) => {
    const bodies = Array.from({ length: 400 }, (_, index) => shape(kind === "a name each" ? `Part ${index}` : "Holder", index));
    const known = shapeNamesIn(bodies);
    const compared = vi.spyOn(String.prototype, "toLowerCase");
    const names = bodies.map(((nameCopy) => (body: WorkplaneShape) => nameCopy(body, EN).name)(createCopyNamer(known)));
    const count = compared.mock.calls.length;
    vi.restoreAllMocks();
    expect(new Set(names).size).toBe(400);
    expect(names[399]).toBe(kind === "a name each" ? "Part 399 (copy)" : "Holder (copy 400)");
    // Eighty thousand and more when every copy read the whole list again.
    expect(count).toBeLessThan(400 * 20);
  });

  it("gives the same names as one by one", () => {
    const long = "A very long name of a body that leaves hardly any room for what a copy adds to it, really";
    const words = ["Holder", "holder ", "HOLDER (copy)", "Holder (copy 3)", "Holder (copy 7)", "Box", "", "Größe 😀", "نسخة من Box", long, `${long}!`, "a.*(b)", "{name}", "Part 1", "part 1 (copy)"];
    let renamed = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const next = random(seed);
      const pick = () => words[Math.floor(next() * words.length)];
      const before = Array.from({ length: Math.floor(next() * 12) }, pick);
      const taken = [...before];
      const reference = [...before];
      const atOnce = [...before];
      const nameCopy = createCopyNamer(before);
      for (let index = 0; index < 25; index += 1) {
        const body = shape(pick(), index);
        const patterns = next() < 0.8 ? EN : AR;
        const onlyIfTaken = next() < 0.3;
        // Names put in from outside between two copies count too.
        if (next() < 0.1) {
          const extra = pick();
          taken.push(extra);
          reference.push(extra);
        }
        const expected = oneByOne(body, reference, patterns, onlyIfTaken);
        expect(withCopyName(body, taken, patterns, onlyIfTaken).name, `seed ${seed}, copy ${index}`).toBe(expected.name);
        const inOneGo = oneByOne(body, atOnce, patterns, onlyIfTaken).name;
        expect(nameCopy(body, patterns, onlyIfTaken).name, `seed ${seed}, copy ${index} in one go`).toBe(inOneGo);
        if (expected.name !== body.name) renamed += 1;
      }
      expect(taken).toEqual(reference);
    }
    expect(renamed).toBeGreaterThan(2000);
  });

  it("reads a plain list anew for every copy, however it was changed in between", () => {
    const taken = ["Holder"];
    expect(withCopyName(shape("Holder", 0), taken, EN).name).toBe("Holder (copy)");
    expect(withCopyName(shape("Holder", 1), taken, EN).name).toBe("Holder (copy 2)");
    taken.splice(1, 1);
    expect(withCopyName(shape("Holder", 2), taken, EN).name).toBe("Holder (copy)");
    taken[0] = "Other";
    taken[1] = "Other 2";
    expect(withCopyName(shape("Holder", 3), taken, EN, true).name).toBe("Holder");
    expect(taken).toEqual(["Other", "Other 2", "Holder (copy)", "Holder"]);
  });
});
