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
const TERM: BrailleCell[] = [[6], [3]];

/** Converts encoded cells on a single line to Unicode Braille Patterns (U+2800..U+283F, space for empty cell). */
function cellsToUnicode(cells: readonly BrailleCell[]): string {
  return cells
    .map((cell) => {
      if (cell.length === 0) return " ";
      let bits = 0;
      for (const dot of cell) bits |= 1 << (dot - 1);
      return String.fromCharCode(0x2800 + bits);
    })
    .join("");
}

function encodeUnicode(text: string): string {
  return encodeBraille(text).lines.map(cellsToUnicode).join("\n");
}

const MAIN_PUNCTUATION: Readonly<Record<string, BrailleCell>> = {
  ",": [2],
  ";": [2, 3],
  ":": [2, 5],
  ".": [2, 5, 6],
  "!": [2, 3, 5],
  "?": [2, 3, 6],
  "'": [3],
  "-": [3, 6],
  "(": [2, 3, 5, 6],
  ")": [2, 3, 5, 6],
  " ": [],
};

/** Exact pre-audit main encoder (from commit 08b21ee39) for old-vs-new comparison on texts that were already right. */
function encodeBrailleMain(text: string): { lines: BrailleCell[][]; skipped: string[] } {
  const normalized = text.replace(/\r\n?/g, "\n");
  const rawLines = normalized.split("\n");
  const lines: BrailleCell[][] = [];
  const skipped: string[] = [];
  const skippedSeen = new Set<string>();
  for (const rawLine of rawLines) {
    const cells: BrailleCell[] = [];
    let inNumber = false;
    for (const ch of rawLine) {
      if (ch >= "0" && ch <= "9") {
        if (!inNumber) {
          cells.push(NUM);
          inNumber = true;
        }
        cells.push(D[ch]);
      } else if (ch >= "a" && ch <= "z") {
        if (inNumber) {
          if (ch <= "j") cells.push(G1);
          inNumber = false;
        }
        cells.push(L[ch]);
      } else if (ch >= "A" && ch <= "Z") {
        const lower = ch.toLowerCase();
        if (inNumber) {
          if (lower <= "j") cells.push(G1);
          inNumber = false;
        }
        cells.push(CAP);
        cells.push(L[lower]);
      } else if (ch in MAIN_PUNCTUATION) {
        inNumber = false;
        cells.push(MAIN_PUNCTUATION[ch]);
      } else if (!skippedSeen.has(ch)) {
        skippedSeen.add(ch);
        skipped.push(ch);
      }
    }
    lines.push(cells);
  }
  return { lines, skipped };
}

describe("Audit gp27-06: UEB Grade 1 numeric mode (ICEB Rules of Unified English Braille, Section 6)", () => {
  it("continues numeric mode across decimal points and commas between digits (UEB 6.2.1)", () => {
    // UEB 6.2.1: full stop (decimal point, dots 256) and comma (dot 2) continue numeric mode;
    // only one numeric indicator (dots 3456) precedes the number.
    expect(encodeBraille("3.5").lines).toEqual([[NUM, D["3"], ...P["."], D["5"]]]);
    expect(encodeBraille("1,000").lines).toEqual([[NUM, D["1"], ...P[","], D["0"], D["0"], D["0"]]]);
    expect(encodeBraille("1,234.56").lines).toEqual([
      [NUM, D["1"], ...P[","], D["2"], D["3"], D["4"], ...P["."], D["5"], D["6"]],
    ]);
    expect(encodeBraille("3,5").lines).toEqual([[NUM, D["3"], ...P[","], D["5"]]]);
    expect(encodeBraille("1.210.0").lines).toEqual([
      [NUM, D["1"], ...P["."], D["2"], D["1"], D["0"], ...P["."], D["0"]],
    ]);
  });

  it("places the numeric indicator before a leading decimal point followed by a digit (UEB 6.2.1, 6.7)", () => {
    // UEB 6.2.1 / 6.7: a leading decimal point (.5, -.5, (.5)) starts numeric mode before dots 256.
    expect(encodeBraille(".5").lines).toEqual([[NUM, ...P["."], D["5"]]]);
    expect(encodeBraille("-.5").lines).toEqual([[...P["-"], NUM, ...P["."], D["5"]]]);
    expect(encodeBraille("(.5)").lines).toEqual([[...P["("], NUM, ...P["."], D["5"], ...P[")"]]]);
    expect(encodeBraille("x .25").lines).toEqual([[L.x, ...P[" "], NUM, ...P["."], D["2"], D["5"]]]);
    // Period after an abbreviation/letter is a full stop, not a leading decimal point.
    expect(encodeBraille("No.5").lines).toEqual([[CAP, L.n, L.o, ...P["."], NUM, D["5"]]]);
    // Ellipsis before a digit is not a decimal point.
    expect(encodeBraille("...").lines).toEqual([[...P["."], ...P["."], ...P["."]]]);
    expect(encodeBraille("..5").lines).toEqual([[...P["."], ...P["."], NUM, D["5"]]]);
  });

  it("terminates numeric mode at colons, hyphens, spaces and other non-numeric punctuation (UEB 6.2.1, 6.3.1)", () => {
    // UEB 6.2.1 & 6.3.1: colon (dots 25) is not a numeric-mode symbol and terminates numeric mode,
    // so 12:30 requires a second numeric indicator after the colon.
    expect(encodeBraille("12:30").lines).toEqual([[NUM, D["1"], D["2"], ...P[":"], NUM, D["3"], D["0"]]]);
    expect(encodeBraille("12:30:45").lines).toEqual([
      [NUM, D["1"], D["2"], ...P[":"], NUM, D["3"], D["0"], ...P[":"], NUM, D["4"], D["5"]],
    ]);
    expect(encodeBraille("3.5-4.5").lines).toEqual([
      [NUM, D["3"], ...P["."], D["5"], ...P["-"], NUM, D["4"], ...P["."], D["5"]],
    ]);
    expect(encodeBraille("1, 2").lines).toEqual([[NUM, D["1"], ...P[","], ...P[" "], NUM, D["2"]]]);
    expect(encodeBraille("3. a").lines).toEqual([[NUM, D["3"], ...P["."], ...P[" "], L.a]]);
    expect(encodeBraille("Chapter 3.").lines).toEqual([
      [CAP, L.c, L.h, L.a, L.p, L.t, L.e, L.r, ...P[" "], NUM, D["3"], ...P["."]],
    ]);
  });

  it("encodes forward slash (solidus ⠸⠌) and two-cell UEB parentheses (⠐⠣ ⠐⠜), terminating numeric mode (UEB 6.3.1, 6.7.1, 7.1, 7.4, 11.3.3)", () => {
    // UEB 6.3.1 (3rd ed. 2024 p. 67): "1/4 cup", "model 09/52", "on call 24/7", "7(2)", "7(b)"
    expect(encodeUnicode("1/4 cup")).toBe("⠼⠁⠸⠌⠼⠙ ⠉⠥⠏");
    expect(encodeUnicode("model 09/52")).toBe("⠍⠕⠙⠑⠇ ⠼⠚⠊⠸⠌⠼⠑⠃");
    expect(encodeUnicode("on call 24/7")).toBe("⠕⠝ ⠉⠁⠇⠇ ⠼⠃⠙⠸⠌⠼⠛");
    expect(encodeUnicode("7(2)")).toBe("⠼⠛⠐⠣⠼⠃⠐⠜");
    expect(encodeUnicode("7(b)")).toBe("⠼⠛⠐⠣⠃⠐⠜");
    // UEB 6.7.1 (p. 70-71): "7/11/59", "(416) 486-2500"
    expect(encodeUnicode("7/11/59")).toBe("⠼⠛⠸⠌⠼⠁⠁⠸⠌⠼⠑⠊");
    expect(encodeUnicode("(416) 486-2500")).toBe("⠐⠣⠼⠙⠁⠋⠐⠜ ⠼⠙⠓⠋⠤⠼⠃⠑⠚⠚");
    // UEB 7.1.1 (p. 76-77, Grade 1): "(See above.)", "noun(s)", "he/she", "b/fast", "9/11", "Jan/Feb"
    expect(encodeUnicode("(See above.)")).toBe("⠐⠣⠠⠎⠑⠑ ⠁⠃⠕⠧⠑⠲⠐⠜");
    expect(encodeUnicode("noun(s)")).toBe("⠝⠕⠥⠝⠐⠣⠎⠐⠜");
    expect(encodeUnicode("he/she")).toBe("⠓⠑⠸⠌⠎⠓⠑");
    expect(encodeUnicode("b/fast")).toBe("⠃⠸⠌⠋⠁⠎⠞");
    expect(encodeUnicode("9/11")).toBe("⠼⠊⠸⠌⠼⠁⠁");
    expect(encodeUnicode("Jan/Feb")).toBe("⠠⠚⠁⠝⠸⠌⠠⠋⠑⠃");
    // UEB 11.3.3 (p. 183, Grade 1): linear fraction "3/8" uses solidus ⠸⠌ and restarts numeric mode
    expect(encodeUnicode("3/8")).toBe("⠼⠉⠸⠌⠼⠓");
    expect(encodeBraille("1/4").skipped).toEqual([]);
  });

  it("uses grade-1 indicator (dots 56) before lowercase a-j after digits, period or comma, and omits it before k-z or capital indicators (UEB 6.3.1, 6.5.2)", () => {
    // UEB 6.5.2: while numeric mode is in effect, a grade-1 symbol indicator (dots 56) is required
    // before a lowercase letter a-j immediately following a digit, full stop/period, or comma.
    expect(encodeBraille("4a").lines).toEqual([[NUM, D["4"], G1, L.a]]);
    expect(encodeBraille("3.5a").lines).toEqual([[NUM, D["3"], ...P["."], D["5"], G1, L.a]]);
    expect(encodeBraille("1,000b").lines).toEqual([[NUM, D["1"], ...P[","], D["0"], D["0"], D["0"], G1, L.b]]);
    expect(encodeBraille("4.b").lines).toEqual([[NUM, D["4"], ...P["."], G1, L.b]]);
    expect(encodeBraille("1,a").lines).toEqual([[NUM, D["1"], ...P[","], G1, L.a]]);
    expect(encodeBraille(".5a").lines).toEqual([[NUM, ...P["."], D["5"], G1, L.a]]);
    // Letters k-z do not share digit cells, so no grade-1 indicator is required (UEB 6.5.2).
    expect(encodeBraille("3.5k").lines).toEqual([[NUM, D["3"], ...P["."], D["5"], L.k]]);
    expect(encodeBraille("4.m").lines).toEqual([[NUM, D["4"], ...P["."], L.m]]);
    // UEB 6.3.1 & 6.5.2 official rulebook examples (3B, 4.B): capital indicator dot 6 terminates
    // numeric mode, so no grade-1 symbol indicator is inserted before a capitalised A-J.
    expect(encodeBraille("3B").lines).toEqual([[NUM, D["3"], CAP, L.b]]);
    expect(encodeBraille("5A").lines).toEqual([[NUM, D["5"], CAP, L.a]]);
    expect(encodeBraille("4.B").lines).toEqual([[NUM, D["4"], ...P["."], CAP, L.b]]);
    expect(encodeBraille("3.5A").lines).toEqual([[NUM, D["3"], ...P["."], D["5"], CAP, L.a]]);
  });

  it("keeps plain texts that were already right identical to main", () => {
    const cases: Array<[string, BrailleCell[][]]> = [
      ["Braille", [[CAP, L.b, L.r, L.a, L.i, L.l, L.l, L.e]]],
      ["123", [[NUM, D["1"], D["2"], D["3"]]]],
      ["1 a", [[NUM, D["1"], ...P[" "], L.a]]],
      ["Hi 1\nGo!", [[CAP, L.h, L.i, ...P[" "], NUM, D["1"]], [CAP, L.g, L.o, ...P["!"]]]],
    ];
    for (const [input, expected] of cases) {
      expect(encodeBraille(input).lines, input).toEqual(expected);
    }
  });
});

describe("Audit gp27-06: UEB Grade 1 capitalisation (ICEB Rules of Unified English Braille, Section 8)", () => {
  it("uses single capital sign (dot 6) for single capital letters (UEB 8.3.1)", () => {
    // UEB 8.3.1: a single capital letter takes one dot-6 cell, matching main.
    expect(encodeBraille("A").lines).toEqual([[CAP, L.a]]);
    expect(encodeBraille("Braille").lines).toEqual([[CAP, L.b, L.r, L.a, L.i, L.l, L.l, L.e]]);
    expect(encodeBraille("McDonald").lines).toEqual([[CAP, L.m, L.c, CAP, L.d, L.o, L.n, L.a, L.l, L.d]]);
    expect(encodeBraille("iPhone").lines).toEqual([[L.i, CAP, L.p, L.h, L.o, L.n, L.e]]);
    expect(encodeBraille("U.S.A.").lines).toEqual([[CAP, L.u, ...P["."], CAP, L.s, ...P["."], CAP, L.a, ...P["."]]]);
    expect(encodeBraille("A-B").lines).toEqual([[CAP, L.a, ...P["-"], CAP, L.b]]);
    expect(encodeBraille("A B C").lines).toEqual([[CAP, L.a, ...P[" "], CAP, L.b, ...P[" "], CAP, L.c]]);
  });

  it("uses capitalised word indicator (dots 6, 6) for words of two or more capitals and terminates at non-alphabetic symbols (UEB 8.4.1, 8.4.2, 8.7.1)", () => {
    // UEB 8.4.1: two or more consecutive capitals take dots 6, 6.
    expect(encodeBraille("OK").lines).toEqual([[CAP, CAP, L.o, L.k]]);
    expect(encodeBraille("EXIT").lines).toEqual([[CAP, CAP, L.e, L.x, L.i, L.t]]);
    // Two capitalised words (< 3) each take dots 6, 6, not a passage indicator (UEB 8.4.1 & 8.5.2).
    expect(encodeBraille("HELLO WORLD").lines).toEqual([
      [CAP, CAP, L.h, L.e, L.l, L.l, L.o, ...P[" "], CAP, CAP, L.w, L.o, L.r, L.l, L.d],
    ]);
    // UEB 8.4.2: non-alphabetic punctuation (!, ', -) terminates capitalised word mode.
    expect(encodeBraille("NO ENTRY!").lines).toEqual([
      [CAP, CAP, L.n, L.o, ...P[" "], CAP, CAP, L.e, L.n, L.t, L.r, L.y, ...P["!"]],
    ]);
    expect(encodeBraille("DON'T").lines).toEqual([
      [CAP, CAP, L.d, L.o, L.n, ...P["'"], CAP, L.t],
    ]);
    expect(encodeBraille("CO-OP").lines).toEqual([
      [CAP, CAP, L.c, L.o, ...P["-"], CAP, CAP, L.o, L.p],
    ]);
    expect(encodeBraille("O'BRIEN").lines).toEqual([
      [CAP, L.o, ...P["'"], CAP, CAP, L.b, L.r, L.i, L.e, L.n],
    ]);
    // UEB 8.7.1: capitalised word indicator sits immediately before the first capital letter (after '(').
    expect(encodeBraille("(EXIT)").lines).toEqual([[...P["("], CAP, CAP, L.e, L.x, L.i, L.t, ...P[")"]]]);
    // UEB 8.4.1: applies to the remainder of a letters-sequence (myAPP).
    expect(encodeBraille("myAPP").lines).toEqual([[L.m, L.y, CAP, CAP, L.a, L.p, L.p]]);
    // UEB 6.3.1, 6.5.2 & 8.4.1: capitalised word indicator terminates numeric mode without grade-1 indicator.
    expect(encodeBraille("10AM").lines).toEqual([[NUM, D["1"], D["0"], CAP, CAP, L.a, L.m]]);
    expect(encodeBraille("2ND").lines).toEqual([[NUM, D["2"], CAP, CAP, L.n, L.d]]);
    // Only two capitalised words separated by a number -> word mode, not a passage (UEB 8.5.2).
    expect(encodeBraille("ROOM 101 OPEN").lines).toEqual([
      [CAP, CAP, L.r, L.o, L.o, L.m, ...P[" "], NUM, D["1"], D["0"], D["1"], ...P[" "], CAP, CAP, L.o, L.p, L.e, L.n],
    ]);
    // Skipped characters inside an all-caps word are omitted without splitting the word.
    const skippedWord = encodeBraille("GRÜSSE");
    expect(skippedWord.skipped).toEqual(["Ü"]);
    expect(skippedWord.lines).toEqual([[CAP, CAP, L.g, L.r, L.s, L.s, L.e]]);
  });

  it("matches all UEB 8.4, 8.6.3 and 8.8 rulebook examples for mixed-case abbreviations and word-mode termination (Grade 1)", () => {
    // UEB 8.4.2 (3rd ed. 2024 p. 90-92): word indicator terminated by space, single capital, nonalphabetic symbol, or terminator.
    expect(encodeUnicode("PARLIAMENT")).toBe("⠠⠠⠏⠁⠗⠇⠊⠁⠍⠑⠝⠞");
    expect(encodeUnicode("DipTP")).toBe("⠠⠙⠊⠏⠠⠠⠞⠏");
    expect(encodeUnicode("NEW YORK")).toBe("⠠⠠⠝⠑⠺ ⠠⠠⠽⠕⠗⠅");
    expect(encodeUnicode("TVOntario")).toBe("⠠⠠⠞⠧⠠⠕⠝⠞⠁⠗⠊⠕");
    expect(encodeUnicode("GO quickly and TAKE CARE!")).toBe("⠠⠠⠛⠕ ⠟⠥⠊⠉⠅⠇⠽ ⠁⠝⠙ ⠠⠠⠞⠁⠅⠑ ⠠⠠⠉⠁⠗⠑⠖");
    expect(encodeUnicode("ANGLO-SAXON")).toBe("⠠⠠⠁⠝⠛⠇⠕⠤⠠⠠⠎⠁⠭⠕⠝");
    expect(encodeUnicode("McGRAW-HILL")).toBe("⠠⠍⠉⠠⠠⠛⠗⠁⠺⠤⠠⠠⠓⠊⠇⠇");
    expect(encodeUnicode("MERRY-GO-ROUND")).toBe("⠠⠠⠍⠑⠗⠗⠽⠤⠠⠠⠛⠕⠤⠠⠠⠗⠕⠥⠝⠙");
    expect(encodeUnicode("UPPERCASE-lowercase")).toBe("⠠⠠⠥⠏⠏⠑⠗⠉⠁⠎⠑⠤⠇⠕⠺⠑⠗⠉⠁⠎⠑");
    expect(encodeUnicode("LITTLE-RED-RIDING-HOOD-type tales")).toBe(
      "⠠⠠⠇⠊⠞⠞⠇⠑⠤⠠⠠⠗⠑⠙⠤⠠⠠⠗⠊⠙⠊⠝⠛⠤⠠⠠⠓⠕⠕⠙⠤⠞⠽⠏⠑ ⠞⠁⠇⠑⠎",
    );
    expect(encodeUnicode("The d'ARTAGNAN Romances")).toBe("⠠⠞⠓⠑ ⠙⠄⠠⠠⠁⠗⠞⠁⠛⠝⠁⠝ ⠠⠗⠕⠍⠁⠝⠉⠑⠎");
    expect(encodeUnicode("O'SULLIVAN")).toBe("⠠⠕⠄⠠⠠⠎⠥⠇⠇⠊⠧⠁⠝");
    expect(encodeUnicode("DON'T")).toBe("⠠⠠⠙⠕⠝⠄⠠⠞");
    expect(encodeUnicode("THAT'S")).toBe("⠠⠠⠞⠓⠁⠞⠄⠠⠎");
    expect(encodeUnicode("SHE'LL")).toBe("⠠⠠⠎⠓⠑⠄⠠⠠⠇⠇");
    expect(encodeUnicode("JACK'S FO'C'S'LE")).toBe("⠠⠠⠚⠁⠉⠅⠄⠠⠎ ⠠⠠⠋⠕⠄⠠⠉⠄⠠⠎⠄⠠⠠⠇⠑");
    expect(encodeUnicode("WELCOME TO McDONALD'S")).toBe("⠠⠠⠺⠑⠇⠉⠕⠍⠑ ⠠⠠⠞⠕ ⠠⠍⠉⠠⠠⠙⠕⠝⠁⠇⠙⠄⠠⠎");
    expect(encodeUnicode("OK'd")).toBe("⠠⠠⠕⠅⠄⠙");
    expect(encodeUnicode("RSVP or R.S.V.P.")).toBe("⠠⠠⠗⠎⠧⠏ ⠕⠗ ⠠⠗⠲⠠⠎⠲⠠⠧⠲⠠⠏⠲");
    expect(encodeUnicode("HOTELS.COM")).toBe("⠠⠠⠓⠕⠞⠑⠇⠎⠲⠠⠠⠉⠕⠍");
    expect(encodeUnicode("The N.A.S.D.A.Q. News")).toBe("⠠⠞⠓⠑ ⠠⠝⠲⠠⠁⠲⠠⠎⠲⠠⠙⠲⠠⠁⠲⠠⠟⠲ ⠠⠝⠑⠺⠎");
    expect(encodeUnicode("BA(Oxon)")).toBe("⠠⠠⠃⠁⠐⠣⠠⠕⠭⠕⠝⠐⠜");
    expect(encodeUnicode("(R)AC")).toBe("⠐⠣⠠⠗⠐⠜⠠⠠⠁⠉");
    expect(encodeUnicode("WIND(ward)")).toBe("⠠⠠⠺⠊⠝⠙⠐⠣⠺⠁⠗⠙⠐⠜");
    expect(encodeUnicode("I/O")).toBe("⠠⠊⠸⠌⠠⠕");

    // UEB 8.6.3 (p. 96-97): terminating capitals word mode before the end of a symbols-sequence.
    expect(encodeUnicode("ABCs")).toBe("⠠⠠⠁⠃⠉⠠⠄⠎");
    expect(encodeUnicode("WASPs")).toBe("⠠⠠⠺⠁⠎⠏⠠⠄⠎");
    expect(encodeUnicode("WALKing")).toBe("⠠⠠⠺⠁⠇⠅⠠⠄⠊⠝⠛");
    expect(encodeUnicode("unSELFish")).toBe("⠥⠝⠠⠠⠎⠑⠇⠋⠠⠄⠊⠎⠓");
    expect(encodeUnicode("XXIInd")).toBe("⠠⠠⠭⠭⠊⠊⠠⠄⠝⠙");
    expect(encodeUnicode("VIIb")).toBe("⠠⠠⠧⠊⠊⠠⠄⠃");
    expect(encodeUnicode("The two CEOs met in our CEO's office.")).toBe(
      "⠠⠞⠓⠑ ⠞⠺⠕ ⠠⠠⠉⠑⠕⠠⠄⠎ ⠍⠑⠞ ⠊⠝ ⠕⠥⠗ ⠠⠠⠉⠑⠕⠄⠎ ⠕⠋⠋⠊⠉⠑⠲",
    );

    // UEB 8.8.1 (p. 98): retain the usual braille form for inflected acronyms/numerals and domain names.
    expect(encodeUnicode("XI XIth")).toBe("⠠⠠⠭⠊ ⠠⠠⠭⠊⠠⠄⠞⠓");
    expect(encodeUnicode("XXXI XXXIst")).toBe("⠠⠠⠭⠭⠭⠊ ⠠⠠⠭⠭⠭⠊⠠⠄⠎⠞");
    expect(encodeUnicode("OK OKd")).toBe("⠠⠠⠕⠅ ⠠⠠⠕⠅⠠⠄⠙");
    expect(encodeUnicode("CD CDs")).toBe("⠠⠠⠉⠙ ⠠⠠⠉⠙⠠⠄⠎");
    expect(encodeUnicode("RV: Recreational Vehicle - Let's go RVing.")).toBe(
      "⠠⠠⠗⠧⠒ ⠠⠗⠑⠉⠗⠑⠁⠞⠊⠕⠝⠁⠇ ⠠⠧⠑⠓⠊⠉⠇⠑ ⠤ ⠠⠇⠑⠞⠄⠎ ⠛⠕ ⠠⠠⠗⠧⠠⠄⠊⠝⠛⠲",
    );
    expect(encodeUnicode("www.BLASTSoundMachine.com")).toBe(
      "⠺⠺⠺⠲⠠⠠⠃⠇⠁⠎⠞⠠⠎⠕⠥⠝⠙⠠⠍⠁⠉⠓⠊⠝⠑⠲⠉⠕⠍",
    );
    expect(encodeUnicode("www.BLASTsoundmachine.com")).toBe(
      "⠺⠺⠺⠲⠠⠠⠃⠇⠁⠎⠞⠠⠄⠎⠕⠥⠝⠙⠍⠁⠉⠓⠊⠝⠑⠲⠉⠕⠍",
    );

    // UEB 8.8.2 & 8.8.3 (p. 98-99): avoid indicators/terminators inside natural subunits.
    expect(encodeUnicode("KBr (potassium bromide)")).toBe("⠠⠅⠠⠃⠗ ⠐⠣⠏⠕⠞⠁⠎⠎⠊⠥⠍ ⠃⠗⠕⠍⠊⠙⠑⠐⠜");
    expect(encodeUnicode("BSc (Bachelor of Science)")).toBe(
      "⠠⠃⠠⠎⠉ ⠐⠣⠠⠃⠁⠉⠓⠑⠇⠕⠗ ⠕⠋ ⠠⠎⠉⠊⠑⠝⠉⠑⠐⠜",
    );
    expect(encodeUnicode("preSENT")).toBe("⠏⠗⠑⠠⠠⠎⠑⠝⠞");
    expect(encodeUnicode("PRESent")).toBe("⠠⠠⠏⠗⠑⠎⠠⠄⠑⠝⠞");
    expect(encodeUnicode("WoooooooOOOOOOOOooooooo")).toBe(
      "⠠⠺⠕⠕⠕⠕⠕⠕⠕⠠⠠⠕⠕⠕⠕⠕⠕⠕⠕⠠⠄⠕⠕⠕⠕⠕⠕⠕",
    );
    expect(encodeUnicode("MHz")).toBe("⠠⠍⠠⠓⠵");
    expect(encodeUnicode("ATandT")).toBe("⠠⠁⠠⠞⠁⠝⠙⠠⠞");
    expect(encodeUnicode("KCl")).toBe("⠠⠅⠠⠉⠇");

    // Additional mixed-case compound cases:
    expect(encodeUnicode("GIFTwrap")).toBe("⠠⠠⠛⠊⠋⠞⠠⠄⠺⠗⠁⠏");
    expect(encodeUnicode("HTTPServer")).toBe("⠠⠠⠓⠞⠞⠏⠠⠎⠑⠗⠧⠑⠗");
    expect(encodeUnicode("100MHz")).toBe("⠼⠁⠚⠚⠠⠍⠠⠓⠵");
    expect(encodeUnicode("5BSc")).toBe("⠼⠑⠠⠃⠠⠎⠉");
  });

  it("uses capitalised passage indicator (dots 6, 6, 6) and terminator (dots 6, 3) for three or more capitalised words (UEB 8.5.1-8.5.3, 8.6.1-8.6.2, 8.7.1)", () => {
    // UEB 8.5.1-8.5.3: 3+ consecutive capitalised words.
    expect(encodeBraille("DO NOT ENTER").lines).toEqual([
      [CAP, CAP, CAP, L.d, L.o, ...P[" "], L.n, L.o, L.t, ...P[" "], L.e, L.n, L.t, L.e, L.r, ...TERM],
    ]);
    // UEB 8.5.3 & 8.6.2 (p. 93, 96): closing punctuation belonging to the passage precedes the terminator.
    expect(encodeBraille("CAUTION: WET PAINT!").lines).toEqual([
      [
        CAP, CAP, CAP,
        L.c, L.a, L.u, L.t, L.i, L.o, L.n, ...P[":"], ...P[" "],
        L.w, L.e, L.t, ...P[" "],
        L.p, L.a, L.i, L.n, L.t, ...P["!"], ...TERM,
      ],
    ]);
    // UEB 8.6.2 & 8.7.1: nested cleanly inside paired parentheses opened before the passage.
    expect(encodeBraille("(DO NOT ENTER)").lines).toEqual([
      [...P["("], CAP, CAP, CAP, L.d, L.o, ...P[" "], L.n, L.o, L.t, ...P[" "], L.e, L.n, L.t, L.e, L.r, ...TERM, ...P[")"]],
    ]);
    // Embedded capitalised passage in a mixed-case sentence (UEB 8.5.3 rulebook example).
    expect(encodeBraille("Please KEEP OFF THE GRASS now.").lines).toEqual([
      [
        CAP, L.p, L.l, L.e, L.a, L.s, L.e, ...P[" "],
        CAP, CAP, CAP, L.k, L.e, L.e, L.p, ...P[" "], L.o, L.f, L.f, ...P[" "], L.t, L.h, L.e, ...P[" "], L.g, L.r, L.a, L.s, L.s, ...TERM,
        ...P[" "], L.n, L.o, L.w, ...P["."],
      ],
    ]);
    // Passage starting with single-letter word "I" (UEB 8.6.2 p. 96 example: He shouted "I WILL NOT!").
    expect(encodeBraille("I WILL NOT!").lines).toEqual([
      [CAP, CAP, CAP, L.i, ...P[" "], L.w, L.i, L.l, L.l, ...P[" "], L.n, L.o, L.t, ...P["!"], ...TERM],
    ]);
    // Apostrophe inside a passage does not terminate passage mode (UEB 8.5.2 & 8.5.3).
    expect(encodeBraille("DON'T DO THAT").lines).toEqual([
      [CAP, CAP, CAP, L.d, L.o, L.n, ...P["'"], L.t, ...P[" "], L.d, L.o, ...P[" "], L.t, L.h, L.a, L.t, ...TERM],
    ]);
    // Two separate passages on one line (semicolon belongs to first passage per UEB 8.6.2).
    expect(encodeBraille("DO NOT ENTER; keep out; STOP RIGHT HERE").lines).toEqual([
      [
        CAP, CAP, CAP, L.d, L.o, ...P[" "], L.n, L.o, L.t, ...P[" "], L.e, L.n, L.t, L.e, L.r, ...P[";"], ...TERM, ...P[" "],
        L.k, L.e, L.e, L.p, ...P[" "], L.o, L.u, L.t, ...P[";"], ...P[" "],
        CAP, CAP, CAP, L.s, L.t, L.o, L.p, ...P[" "], L.r, L.i, L.g, L.h, L.t, ...P[" "], L.h, L.e, L.r, L.e, ...TERM,
      ],
    ]);
    // UEB 8.5.6: separate lines (headings/labels) are capitalised separately.
    expect(encodeBraille("MAIN OFFICE\nSECOND FLOOR").lines).toEqual([
      [CAP, CAP, L.m, L.a, L.i, L.n, ...P[" "], CAP, CAP, L.o, L.f, L.f, L.i, L.c, L.e],
      [CAP, CAP, L.s, L.e, L.c, L.o, L.n, L.d, ...P[" "], CAP, CAP, L.f, L.l, L.o, L.o, L.r],
    ]);
  });

  it("matches UEB 8.5.3, 8.5.4, 8.5.6 and 8.5.7 rulebook passage and sentence-boundary examples (Grade 1)", () => {
    // UEB 8.5.3 (3rd ed. 2024 p. 93): passage examples
    expect(encodeUnicode("THE BBC AFRICA NEWS")).toBe("⠠⠠⠠⠞⠓⠑ ⠃⠃⠉ ⠁⠋⠗⠊⠉⠁ ⠝⠑⠺⠎⠠⠄");
    expect(encodeUnicode("FOR SALE: 1975 FIREBIRD")).toBe("⠠⠠⠠⠋⠕⠗ ⠎⠁⠇⠑⠒ ⠼⠁⠊⠛⠑ ⠋⠊⠗⠑⠃⠊⠗⠙⠠⠄");
    expect(encodeUnicode("A SELF-MADE MAN")).toBe("⠠⠠⠠⠁ ⠎⠑⠇⠋⠤⠍⠁⠙⠑ ⠍⠁⠝⠠⠄");
    expect(encodeUnicode("BUY FAHRENHEIT 9/11 ON E-BAY")).toBe(
      "⠠⠠⠠⠃⠥⠽ ⠋⠁⠓⠗⠑⠝⠓⠑⠊⠞ ⠼⠊⠸⠌⠼⠁⠁ ⠕⠝ ⠑⠤⠃⠁⠽⠠⠄",
    );
    expect(encodeUnicode("A.A. (ALAN ALEXANDER) MILNE")).toBe(
      "⠠⠠⠠⠁⠲⠁⠲ ⠐⠣⠁⠇⠁⠝ ⠁⠇⠑⠭⠁⠝⠙⠑⠗⠐⠜ ⠍⠊⠇⠝⠑⠠⠄",
    );
    // UEB 8.5.4 (p. 94): adjacent capitals across a sentence boundary stay outside the passage.
    expect(encodeUnicode("He worked for the ABC. A BBC journalist reported ...")).toBe(
      "⠠⠓⠑ ⠺⠕⠗⠅⠑⠙ ⠋⠕⠗ ⠞⠓⠑ ⠠⠠⠁⠃⠉⠲ ⠠⠁ ⠠⠠⠃⠃⠉ ⠚⠕⠥⠗⠝⠁⠇⠊⠎⠞ ⠗⠑⠏⠕⠗⠞⠑⠙ ⠲⠲⠲",
    );
    expect(encodeUnicode("He worked for the ABC. THE BBC journalist")).toBe(
      "⠠⠓⠑ ⠺⠕⠗⠅⠑⠙ ⠋⠕⠗ ⠞⠓⠑ ⠠⠠⠁⠃⠉⠲ ⠠⠠⠞⠓⠑ ⠠⠠⠃⠃⠉ ⠚⠕⠥⠗⠝⠁⠇⠊⠎⠞",
    );
    expect(encodeUnicode("... (See Attachment A). A CSP (Carriage Service Provider) has ...")).toBe(
      "⠲⠲⠲ ⠐⠣⠠⠎⠑⠑ ⠠⠁⠞⠞⠁⠉⠓⠍⠑⠝⠞ ⠠⠁⠐⠜⠲ ⠠⠁ ⠠⠠⠉⠎⠏ ⠐⠣⠠⠉⠁⠗⠗⠊⠁⠛⠑ ⠠⠎⠑⠗⠧⠊⠉⠑ ⠠⠏⠗⠕⠧⠊⠙⠑⠗⠐⠜ ⠓⠁⠎ ⠲⠲⠲",
    );
    expect(encodeUnicode("Go to point A. BUT NOT YET!")).toBe(
      "⠠⠛⠕ ⠞⠕ ⠏⠕⠊⠝⠞ ⠠⠁⠲ ⠠⠠⠠⠃⠥⠞ ⠝⠕⠞ ⠽⠑⠞⠖⠠⠄",
    );
    expect(encodeUnicode("STOP RUNNING NOW! It's dangerous.")).toBe(
      "⠠⠠⠠⠎⠞⠕⠏ ⠗⠥⠝⠝⠊⠝⠛ ⠝⠕⠺⠖⠠⠄ ⠠⠊⠞⠄⠎ ⠙⠁⠝⠛⠑⠗⠕⠥⠎⠲",
    );
    expect(encodeUnicode("STOP RUNNING NOW. A BBC journalist")).toBe(
      "⠠⠠⠠⠎⠞⠕⠏ ⠗⠥⠝⠝⠊⠝⠛ ⠝⠕⠺⠲⠠⠄ ⠠⠁ ⠠⠠⠃⠃⠉ ⠚⠕⠥⠗⠝⠁⠇⠊⠎⠞",
    );
    // UEB 8.5.6 & 8.5.7 (p. 95-96): headings and standalone passages
    expect(encodeUnicode("ON HEALTH AND MEDICINE")).toBe("⠠⠠⠠⠕⠝ ⠓⠑⠁⠇⠞⠓ ⠁⠝⠙ ⠍⠑⠙⠊⠉⠊⠝⠑⠠⠄");
    expect(encodeUnicode("INDIGENOUS TEAS DELAY AGING")).toBe("⠠⠠⠠⠊⠝⠙⠊⠛⠑⠝⠕⠥⠎ ⠞⠑⠁⠎ ⠙⠑⠇⠁⠽ ⠁⠛⠊⠝⠛⠠⠄");
    expect(encodeUnicode("(READER'S DIGEST: August 1998)")).toBe(
      "⠐⠣⠠⠠⠗⠑⠁⠙⠑⠗⠄⠠⠎ ⠠⠠⠙⠊⠛⠑⠎⠞⠒ ⠠⠁⠥⠛⠥⠎⠞ ⠼⠁⠊⠊⠓⠐⠜",
    );
    expect(encodeUnicode("LIST OF SURVEY RECIPIENTS ORGANISED BY COUNTRY")).toBe(
      "⠠⠠⠠⠇⠊⠎⠞ ⠕⠋ ⠎⠥⠗⠧⠑⠽ ⠗⠑⠉⠊⠏⠊⠑⠝⠞⠎ ⠕⠗⠛⠁⠝⠊⠎⠑⠙ ⠃⠽ ⠉⠕⠥⠝⠞⠗⠽⠠⠄",
    );
  });

  it("places capitals terminator after closing passage punctuation, nests parentheses per UEB 8.6.2, and terminates mid-token before '/' per UEB 8.6.3", () => {
    // UEB 8.5.3 (p. 93): "CAUTION: WET PAINT!" -> ...⠏⠁⠊⠝⠞⠖⠠⠄
    expect(encodeUnicode("CAUTION: WET PAINT!")).toBe("⠠⠠⠠⠉⠁⠥⠞⠊⠕⠝⠒ ⠺⠑⠞ ⠏⠁⠊⠝⠞⠖⠠⠄");
    // UEB 8.6.2 (p. 96): He shouted "I WILL NOT!", ROMEO AND JULIET, IT'S A HOAX! (APRIL FOOL!)
    expect(encodeUnicode("He shouted I WILL NOT!")).toBe("⠠⠓⠑ ⠎⠓⠕⠥⠞⠑⠙ ⠠⠠⠠⠊ ⠺⠊⠇⠇ ⠝⠕⠞⠖⠠⠄");
    expect(encodeUnicode("ROMEO AND JULIET")).toBe("⠠⠠⠠⠗⠕⠍⠑⠕ ⠁⠝⠙ ⠚⠥⠇⠊⠑⠞⠠⠄");
    expect(encodeUnicode("IT'S A HOAX! (APRIL FOOL!)")).toBe(
      "⠠⠠⠠⠊⠞⠄⠎ ⠁ ⠓⠕⠁⠭⠖ ⠐⠣⠁⠏⠗⠊⠇ ⠋⠕⠕⠇⠖⠐⠜⠠⠄",
    );
    // UEB 8.6.2 reverse-order parenthesis nesting: '(' before passage keeps ')' after terminator;
    // '(' inside passage keeps ')' before terminator.
    expect(encodeUnicode("(DO NOT ENTER)")).toBe("⠐⠣⠠⠠⠠⠙⠕ ⠝⠕⠞ ⠑⠝⠞⠑⠗⠠⠄⠐⠜");
    expect(encodeUnicode("(DO NOT ENTER!)")).toBe("⠐⠣⠠⠠⠠⠙⠕ ⠝⠕⠞ ⠑⠝⠞⠑⠗⠖⠠⠄⠐⠜");
    expect(encodeUnicode("(DO NOT ENTER)!")).toBe("⠐⠣⠠⠠⠠⠙⠕ ⠝⠕⠞ ⠑⠝⠞⠑⠗⠠⠄⠐⠜⠖");
    expect(encodeUnicode("(IT'S A HOAX! (APRIL FOOL!))")).toBe(
      "⠐⠣⠠⠠⠠⠊⠞⠄⠎ ⠁ ⠓⠕⠁⠭⠖ ⠐⠣⠁⠏⠗⠊⠇ ⠋⠕⠕⠇⠖⠐⠜⠠⠄⠐⠜",
    );
    // UEB 8.7.1 (p. 97): "V-NECK SWEATERS FOR SALE!"
    expect(encodeUnicode("V-NECK SWEATERS FOR SALE!")).toBe(
      "⠠⠠⠠⠧⠤⠝⠑⠉⠅ ⠎⠺⠑⠁⠞⠑⠗⠎ ⠋⠕⠗ ⠎⠁⠇⠑⠖⠠⠄",
    );
    // UEB 8.6.3 (p. 97): "INITIALS OF WRITER/initials of secretary"
    expect(encodeUnicode("INITIALS OF WRITER/initials of secretary")).toBe(
      "⠠⠠⠠⠊⠝⠊⠞⠊⠁⠇⠎ ⠕⠋ ⠺⠗⠊⠞⠑⠗⠠⠄⠸⠌⠊⠝⠊⠞⠊⠁⠇⠎ ⠕⠋ ⠎⠑⠉⠗⠑⠞⠁⠗⠽",
    );
    // Single period belongs to passage; ellipsis stays outside (UEB 9.7.2).
    expect(encodeUnicode("DO NOT ENTER.")).toBe("⠠⠠⠠⠙⠕ ⠝⠕⠞ ⠑⠝⠞⠑⠗⠲⠠⠄");
    expect(encodeUnicode("DO NOT ENTER...")).toBe("⠠⠠⠠⠙⠕ ⠝⠕⠞ ⠑⠝⠞⠑⠗⠠⠄⠲⠲⠲");
  });

  it("handles numbers inside and around capitalised passages accurately (UEB 6.2.1, 6.5.2, 8.5.2, 8.7.1)", () => {
    // Decimal number inside a 3-word passage.
    expect(encodeBraille("ROOM 3.5 IS OPEN").lines).toEqual([
      [
        CAP, CAP, CAP, L.r, L.o, L.o, L.m, ...P[" "],
        NUM, D["3"], ...P["."], D["5"], ...P[" "],
        L.i, L.s, ...P[" "], L.o, L.p, L.e, L.n, ...TERM,
      ],
    ]);
    // Inside a passage, no dot-6 precedes A in 5A, so A-J after a digit needs grade-1 dots 56 (UEB 6.5.2).
    expect(encodeBraille("ROOM 5A IS OPEN").lines).toEqual([
      [
        CAP, CAP, CAP, L.r, L.o, L.o, L.m, ...P[" "],
        NUM, D["5"], G1, L.a, ...P[" "],
        L.i, L.s, ...P[" "], L.o, L.p, L.e, L.n, ...TERM,
      ],
    ]);
    // K-Z inside a passage after a digit does not need dots 56 (UEB 6.5.2).
    expect(encodeBraille("ROOM 5K IS OPEN").lines).toEqual([
      [
        CAP, CAP, CAP, L.r, L.o, L.o, L.m, ...P[" "],
        NUM, D["5"], L.k, ...P[" "],
        L.i, L.s, ...P[" "], L.o, L.p, L.e, L.n, ...TERM,
      ],
    ]);
    // UEB 8.7.1: passage starting on 5A places dots 6,6,6 right before A, terminating numeric mode (no dots 56).
    expect(encodeBraille("5A ROOM IS OPEN").lines).toEqual([
      [
        NUM, D["5"], CAP, CAP, CAP, L.a, ...P[" "],
        L.r, L.o, L.o, L.m, ...P[" "], L.i, L.s, ...P[" "], L.o, L.p, L.e, L.n, ...TERM,
      ],
    ]);
    // Leading and trailing pure numbers stay outside the passage.
    expect(encodeBraille("3.5 DO NOT ENTER 1,000").lines).toEqual([
      [
        NUM, D["3"], ...P["."], D["5"], ...P[" "],
        CAP, CAP, CAP, L.d, L.o, ...P[" "], L.n, L.o, L.t, ...P[" "], L.e, L.n, L.t, L.e, L.r, ...TERM,
        ...P[" "], NUM, D["1"], ...P[","], D["0"], D["0"], D["0"],
      ],
    ]);
  });

  it("matches main bit-identically across 10,000 random texts that were already right", () => {
    // Seeded PRNG generating texts without multi-capital runs, without ./, inside numbers,
    // without leading decimals .digit, without uppercase A-J right after digits, and without
    // parentheses/slashes (which changed from EBAE single-cell / omitted to UEB two-cell symbols).
    let seed = 0x5eed2706;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed;
    };
    const words = [
      "Braille", "Hello", "World", "Toy", "Line", "Room", "Floor", "Exit", "Open",
      "a", "b", "c", "j", "k", "m", "z", "the", "and", "of", "in", "to", "for",
      "McDonald", "iPhone", "Grüße", "Käse", "123", "4a", "5j", "5k", "12:30", "1-2",
      "7", "0", "42", "99", "A", "B", "I", "X", "€5", "äöü",
    ];
    const seps = [" ", " ", " ", " ", ", ", ". ", ": ", "; ", "! ", "? ", "\n", " - "];

    let compared = 0;
    let diffs = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const count = 1 + (next() % 8);
      let text = "";
      let prevWasSingleCap = false;
      let singleCapRun = 0;
      for (let w = 0; w < count; w += 1) {
        let token = words[next() % words.length];
        // Avoid 5+ consecutive single-capital tokens (which legitimately form a 5-letter passage).
        const isSingleCap = /^[A-Z]$/.test(token);
        if (isSingleCap && singleCapRun >= 2) token = "the";
        if (isSingleCap) singleCapRun += 1;
        else if (!/^[0-9:.-]+$/.test(token)) singleCapRun = 0;
        if (w > 0) {
          let sep = seps[next() % seps.length];
          // Avoid joining two single capitals without space or creating leading decimal ".digit".
          if (prevWasSingleCap && /^[A-Z]/.test(token) && sep.trim() === "") sep = " ";
          if (sep.endsWith(".") && /^[0-9]/.test(token)) sep = ". ";
          text += sep;
        }
        text += token;
        prevWasSingleCap = isSingleCap;
      }
      const actual = encodeBraille(text);
      const expected = encodeBrailleMain(text);
      compared += 1;
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        diffs += 1;
        if (diffs === 1) {
          expect(actual, `first diff on ${JSON.stringify(text)}`).toEqual(expected);
        }
      }
    }
    expect(compared).toBe(10_000);
    expect(diffs).toBe(0);
  });
});
