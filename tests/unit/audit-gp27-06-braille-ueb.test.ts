import { describe, expect, it } from "vitest";
import {
  BRAILLE_CAPITAL_SIGN,
  BRAILLE_DIGITS,
  BRAILLE_LETTER_SIGN,
  BRAILLE_LETTERS,
  BRAILLE_NUMBER_SIGN,
  BRAILLE_PUNCTUATION,
  encodeBraille,
  type BrailleCell,
} from "@/lib/braille";

const D = BRAILLE_DIGITS;
const L = BRAILLE_LETTERS;
const P = BRAILLE_PUNCTUATION;
const NUM = BRAILLE_NUMBER_SIGN;
const G1 = BRAILLE_LETTER_SIGN;
const CAP = BRAILLE_CAPITAL_SIGN;

describe("Audit gp27-06: UEB Grade 1 numeric mode (ICEB Rules of Unified English Braille, Section 6)", () => {
  it("continues numeric mode across decimal points and commas between digits (UEB 6.2.1)", () => {
    // UEB 6.2.1: full stop (decimal point, dots 256) and comma (dot 2) continue numeric mode;
    // only one numeric indicator (dots 3456) precedes the number.
    expect(encodeBraille("3.5").lines).toEqual([[NUM, D["3"], P["."], D["5"]]]);
    expect(encodeBraille("1,000").lines).toEqual([[NUM, D["1"], P[","], D["0"], D["0"], D["0"]]]);
    expect(encodeBraille("1,234.56").lines).toEqual([
      [NUM, D["1"], P[","], D["2"], D["3"], D["4"], P["."], D["5"], D["6"]],
    ]);
    expect(encodeBraille("3,5").lines).toEqual([[NUM, D["3"], P[","], D["5"]]]);
    expect(encodeBraille("1.210.0").lines).toEqual([
      [NUM, D["1"], P["."], D["2"], D["1"], D["0"], P["."], D["0"]],
    ]);
  });

  it("places the numeric indicator before a leading decimal point followed by a digit (UEB 6.2.1, 6.7)", () => {
    // UEB 6.2.1 / 6.7: a leading decimal point (.5, -.5, (.5)) starts numeric mode before dots 256.
    expect(encodeBraille(".5").lines).toEqual([[NUM, P["."], D["5"]]]);
    expect(encodeBraille("-.5").lines).toEqual([[P["-"], NUM, P["."], D["5"]]]);
    expect(encodeBraille("(.5)").lines).toEqual([[P["("], NUM, P["."], D["5"], P[")"]]]);
    expect(encodeBraille("x .25").lines).toEqual([[L.x, P[" "], NUM, P["."], D["2"], D["5"]]]);
    // Period after an abbreviation/letter is a full stop, not a leading decimal point.
    expect(encodeBraille("No.5").lines).toEqual([[CAP, L.n, L.o, P["."], NUM, D["5"]]]);
    // Ellipsis before a digit is not a decimal point.
    expect(encodeBraille("...").lines).toEqual([[P["."], P["."], P["."]]]);
    expect(encodeBraille("..5").lines).toEqual([[P["."], P["."], NUM, D["5"]]]);
  });

  it("terminates numeric mode at colons, hyphens, spaces and other non-numeric punctuation (UEB 6.2.1, 6.3.1)", () => {
    // UEB 6.2.1 & 6.3.1: colon (dots 25) is not a numeric-mode symbol and terminates numeric mode,
    // so 12:30 requires a second numeric indicator after the colon.
    expect(encodeBraille("12:30").lines).toEqual([[NUM, D["1"], D["2"], P[":"], NUM, D["3"], D["0"]]]);
    expect(encodeBraille("12:30:45").lines).toEqual([
      [NUM, D["1"], D["2"], P[":"], NUM, D["3"], D["0"], P[":"], NUM, D["4"], D["5"]],
    ]);
    expect(encodeBraille("3.5-4.5").lines).toEqual([
      [NUM, D["3"], P["."], D["5"], P["-"], NUM, D["4"], P["."], D["5"]],
    ]);
    expect(encodeBraille("1, 2").lines).toEqual([[NUM, D["1"], P[","], P[" "], NUM, D["2"]]]);
    expect(encodeBraille("3. a").lines).toEqual([[NUM, D["3"], P["."], P[" "], L.a]]);
    expect(encodeBraille("Chapter 3.").lines).toEqual([
      [CAP, L.c, L.h, L.a, L.p, L.t, L.e, L.r, P[" "], NUM, D["3"], P["."]],
    ]);
  });

  it("uses grade-1 indicator (dots 56) before lowercase a-j after digits, period or comma, and omits it before k-z or capital indicators (UEB 6.3.1, 6.5.2)", () => {
    // UEB 6.5.2: while numeric mode is in effect, a grade-1 symbol indicator (dots 56) is required
    // before a lowercase letter a-j immediately following a digit, full stop/period, or comma.
    expect(encodeBraille("4a").lines).toEqual([[NUM, D["4"], G1, L.a]]);
    expect(encodeBraille("3.5a").lines).toEqual([[NUM, D["3"], P["."], D["5"], G1, L.a]]);
    expect(encodeBraille("1,000b").lines).toEqual([[NUM, D["1"], P[","], D["0"], D["0"], D["0"], G1, L.b]]);
    expect(encodeBraille("4.b").lines).toEqual([[NUM, D["4"], P["."], G1, L.b]]);
    expect(encodeBraille("1,a").lines).toEqual([[NUM, D["1"], P[","], G1, L.a]]);
    expect(encodeBraille(".5a").lines).toEqual([[NUM, P["."], D["5"], G1, L.a]]);
    // Letters k-z do not share digit cells, so no grade-1 indicator is required (UEB 6.5.2).
    expect(encodeBraille("3.5k").lines).toEqual([[NUM, D["3"], P["."], D["5"], L.k]]);
    expect(encodeBraille("4.m").lines).toEqual([[NUM, D["4"], P["."], L.m]]);
    // UEB 6.3.1 & 6.5.2 official rulebook examples (3B, 4.B): capital indicator dot 6 terminates
    // numeric mode, so no grade-1 symbol indicator is inserted before a capitalised A-J.
    expect(encodeBraille("3B").lines).toEqual([[NUM, D["3"], CAP, L.b]]);
    expect(encodeBraille("5A").lines).toEqual([[NUM, D["5"], CAP, L.a]]);
    expect(encodeBraille("4.B").lines).toEqual([[NUM, D["4"], P["."], CAP, L.b]]);
    expect(encodeBraille("3.5A").lines).toEqual([[NUM, D["3"], P["."], D["5"], CAP, L.a]]);
  });

  it("keeps plain texts that were already right identical to main", () => {
    const cases: Array<[string, BrailleCell[][]]> = [
      ["Braille", [[CAP, L.b, L.r, L.a, L.i, L.l, L.l, L.e]]],
      ["123", [[NUM, D["1"], D["2"], D["3"]]]],
      ["1 a", [[NUM, D["1"], P[" "], L.a]]],
      ["Hi 1\nGo!", [[CAP, L.h, L.i, P[" "], NUM, D["1"]], [CAP, L.g, L.o, P["!"]]]],
    ];
    for (const [input, expected] of cases) {
      expect(encodeBraille(input).lines, input).toEqual(expected);
    }
  });
});
