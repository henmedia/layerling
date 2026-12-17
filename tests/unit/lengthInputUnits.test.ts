import { afterEach, describe, expect, it } from "vitest";
import { formulaMatchesMillimeters, formulaToRemember } from "@/lib/fieldFormulas";
import { lengthInputText, parseLengthInput, parseLengthMm, parseMeasurementInput, percentInput, endsInPercent, resolveLengthMm, resolveMeasurementInput, setLengthUnit } from "@/lib/measurementUnits";
import { normalizePrinterPlay } from "@/lib/printerPlay";

const MM = { units: "Metric (Default)", scale: "1:1 (millimeters)" } as const;
const CM = { units: "Metric (Default)", scale: "1:10 (centimeters)" } as const;
const INCH = { units: "Imperial", scale: "1:1 (inches)" } as const;
const STUD = { units: "Bricks", scale: "1:1 (studs)" } as const;

afterEach(() => setLengthUnit(MM));

describe("a length typed with its unit", () => {
  it.each([
    ["25 mm", 25], ["25mm", 25], ["2.5 cm", 25], ["2,5 cm", 25], ["0.1 m", 100], ["25 MM", 25], ["25\u339c", 25], ["25 \u043c\u043c", 25], ["25 \u0645\u0645", 25],
    ["1 in", 25.4], ['1"', 25.4], ["1\u2033", 25.4], ["1''", 25.4], ["1 inch", 25.4], ["2 inches", 50.8], ["1 Zoll", 25.4],
    ["2 ft", 609.6], ["1'", 304.8], ["3 studs", 24], ["1 stud", 8],
    ["1 5/8 in", 41.275], ['1-5/8"', 41.275], ["1\u215d in", 41.275], ["5/8 in", 15.875], ["-1 5/8 in", -41.275], ["-5 mm", -5], [".5 in", 12.7],
    ["1 ft 2 in", 355.6], ["5'6\"", 1676.4], ["5' 6 1/2\"", 1689.1], ["5' 6-1/2\"", 1689.1], ["1 m 20 cm", 1200],
    ["1 in + 5 mm", 30.4], ["10 + 1 cm", 20], ["2*(1+2) in", 152.4], ["2 x 5 cm", 100], ["100/4 cm", 250], ["(40+2)/2 mm", 21], ["(40+2)/2 cm", 210], ["40 / 2 cm", 200], ["100/4/2 cm", 125], ["(40)/4/2 cm", 50], ["10 / (1+1) in", 127], ["10 mm / 2", 5],
    ["1-\u00bd in", 38.1], ["5' 6-\u00bd\"", 1689.1], ["1 000/4 mm", 250], ["1 200/4 mm", 300], ["2 500/5 cm", 5000], ["1 200/4 + 1 mm", 301], ["1 63/64 in", 50.403125], ["(1 in + 3 mm)/2", 14.2], ["2 - 5/8 in", -13.875], ["1 5/8 + 1 cm", 11.625],
    ["1 000 mm", 1000], ["1'000 mm", 1000], ["1.000.000 mm", 1000000], ["25 mm ", 25],
  ])("reads %s in a millimetre field", (text, millimeters) => {
    expect(parseLengthInput(text, MM)).toBeCloseTo(millimeters, 9);
  });

  it("gives the value in the field's own unit", () => {
    expect(parseLengthInput("25.4 mm", INCH)).toBe(1);
    expect(parseLengthInput("25 mm", CM)).toBe(2.5);
    expect(parseLengthInput("8 mm", STUD)).toBe(1);
    expect(parseLengthInput("(40+2)/2 mm", INCH)).toBeCloseTo(21 / 25.4, 12);
    // A number without a unit is in the field's unit.
    expect(parseLengthInput("1 + 25.4 mm", INCH)).toBeCloseTo(2, 12);
  });

  it.each(["20 mm 30 mm", "5 mm in", "(5 mm) in", "((1+2) in) cm", '2" x 4"', "10 mm x 20 mm", "10 mm / 5 mm", "10 / (5 mm)", "10 mm %", "(1+2) in mm", "5 xy", "mm", "in", "1 min", "5 km", "1e3 mm", "20 mm,", "5'6", "1 in 2 ft", "1'000"])("leaves %s unread", (text) => {
    expect(parseLengthInput(text, MM)).toBeNaN();
  });

  it("keeps a hyphen inside a sum a minus", () => {
    expect(parseLengthInput("100-10/2 in", INCH)).toBe(95);
    expect(parseLengthInput("3 + 40-1/2 in", INCH)).toBe(42.5);
    expect(parseLengthInput("20 \u2212 5 mm", MM)).toBe(15);
  });

  it("works in the boxes on the work area, with a percentage as before", () => {
    setLengthUnit(INCH);
    expect(parseLengthMm("25 mm")).toBeCloseTo(25, 12);
    expect(parseLengthMm("2")).toBeCloseTo(50.8, 12);
    expect(resolveLengthMm("1 cm", 40)).toBeCloseTo(10, 12);
    expect(resolveLengthMm("50 %", 40)).toBe(20);
  });

  it("is read in a field that always takes millimetres", () => {
    expect(normalizePrinterPlay("0.02 cm")).toBeCloseTo(0.2, 12);
  });

  it("is no calculation, but a sum with units is one and comes back", () => {
    for (const text of ["1 in", "-1 in", "1 5/8 in", "1-5/8 in", "1 ft 2 in", "25 mm", "50 %"]) expect(formulaToRemember(text), text).toBeNull();
    expect(formulaToRemember("1 in + 5 mm")).toBe("1 in + 5 mm");
    expect(formulaMatchesMillimeters("1 in + 5 mm", 30.4, parseLengthMm)).toBe(true);
    setLengthUnit(INCH);
    expect(formulaMatchesMillimeters("1 in + 5 mm", 30.4, parseLengthMm)).toBe(true);
  });

  it("stays out of fields that hold no length", () => {
    expect(parseMeasurementInput("1 in")).toBeNaN();
    expect(parseMeasurementInput("45 mm")).toBeNaN();
  });

  it("leaves every input without a unit as it was", () => {
    const signs = [..."0123456789", ..."0123456789", ".", ",", " ", "+", "-", "*", "/", "(", ")", "x", "%", "e", "\u2212", "\u00bd", "\u215d", "\u0665", "\uff15"];
    let seed = 7;
    const next = (count: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * count);
    };
    for (let round = 0; round < 60000; round += 1) {
      const text = Array.from({ length: 1 + next(9) }, () => signs[next(signs.length)]).join("");
      if (lengthInputText(text, INCH) !== text) throw new Error(`changed ${JSON.stringify(text)}`);
    }
  });
});

describe("a percentage is one number or one bracket (#2812)", () => {
  it.each(["10+10%", "10-1%", "10 + 10 %", "10*2%", "10x2%", "(1+2)*(3)%", "1+(2)%", "10+10%%", "%", "+-1/2%", "+ 10+10%"])("leaves %s unread, the value stays", (text) => {
    expect(resolveMeasurementInput(text, 10)).toBeNaN();
    expect(resolveLengthMm(text, 10)).toBeNaN();
    expect(percentInput(text)).toBeNaN();
  });

  it.each([["50%", 100], ["110 %", 220], ["12,5%", 25], ["(40+10)%", 100], ["((1+1)*25)%", 100], ["+1/2%", 1], ["+1-5/8%", 3.25], ["+ 1 1/2%", 3], ["1.e+1%", 20], ["\u0665\u0660\u066a", 100], ["50\uff05", 100], ["50%\u200e", 100]])("reads %s of 200 as %d", (text, result) => {
    expect(resolveMeasurementInput(text, 200)).toBeCloseTo(result, 9);
  });

  it.each(["50%", "\u0665\u0660\u066a", "50\uff05", "50%\u200e"])("knows %s as a percentage, for the sizes of several parts too", (text) => {
    expect(endsInPercent(text)).toBe(true);
  });

  it("still calculates a plain sum, and remembers it", () => {
    expect(resolveMeasurementInput("10*1.1", 50)).toBeCloseTo(11, 9);
    expect(formulaToRemember("10*1.1")).toBe("10*1.1");
  });
});
