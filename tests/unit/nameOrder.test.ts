import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { childFolders, sortDesignFolders, sortSharedFolders } from "@/lib/designFolders";
import { setLanguage } from "@/lib/i18n";
import { compareNames, comparePaths } from "@/lib/nameOrder";

const sorted = (names: string[]) => [...names].sort(compareNames);

describe("names on the start page go by the size of their numbers", () => {
  afterEach(async () => setLanguage("en"));

  it("puts 2 before 10, also inside a name and with several numbers", () => {
    expect(sorted(["Box 10", "Box 2", "Box 1"])).toEqual(["Box 1", "Box 2", "Box 10"]);
    expect(sorted(["v1.10", "v1.9", "v1.2"])).toEqual(["v1.2", "v1.9", "v1.10"]);
    expect(sorted(["100 mm", "20 mm", "Lid", "3 mm"])).toEqual(["3 mm", "20 mm", "100 mm", "Lid"]);
  });

  it("keeps letters in order: capitals beside small ones, umlauts beside their vowel", () => {
    expect(sorted(["Zebra", "Äpfel", "box", "Anker", "Box"])).toEqual(["Anker", "Äpfel", "box", "Box", "Zebra"]);
  });

  it("gives names that differ only in leading zeros one order, whatever they came in", () => {
    expect(sorted(["Box 2", "Box 02"])).toEqual(sorted(["Box 02", "Box 2"]));
    expect(compareNames("Box 2", "Box 2")).toBe(0);
  });

  it("compares numbers longer than a number can hold", () => {
    expect(sorted(["9007199254740993", "9007199254740992", "12"])).toEqual(["12", "9007199254740992", "9007199254740993"]);
  });

  it("follows the language of the program", async () => {
    await setLanguage("sv");
    expect(sorted(["Ö", "Z", "A"])).toEqual(["A", "Z", "Ö"]);
    await setLanguage("de");
    expect(sorted(["Ö", "Z", "A"])).toEqual(["A", "Ö", "Z"]);
  });

  it("orders folders of the browser and of a server that way, also those of one moment", () => {
    const folders = ["Ordner 10", "Ordner 2"].map((name) => ({ id: name, name, parentId: null, createdAt: 5, updatedAt: 5 }));
    const names = ["Ordner 2", "Ordner 10"];
    expect(childFolders(folders, null).map(({ name }) => name)).toEqual(names);
    for (const mode of ["name", "created", "recent"]) {
      expect(sortDesignFolders(folders, folders, [], mode).map(({ name }) => name), mode).toEqual(names);
      expect(sortSharedFolders(folders, mode).map(({ name }) => name), mode).toEqual(names);
    }
  });

  it("keeps one order for digits of other scripts with a zero in front", async () => {
    for (const [language, zero] of [["ar", 0x660], ["th", 0xe50], ["ko", 0xff10]] as const) {
      await setLanguage(language);
      const digit = (value: number) => String.fromCharCode(zero + value);
      const names = [digit(1), digit(0) + digit(2), `${digit(0)}A`];
      expect(sorted([...names].reverse()), language).toEqual(sorted(names));
      expect(compareNames(digit(2), digit(1) + digit(0)), language).toBeLessThan(0);
    }
  });

  it("orders paths folder by folder, each with what is in it", () => {
    expect(["Box 10", "Box 2/Lid", "Box 2 b", "Box 2"].sort(comparePaths)).toEqual(["Box 2", "Box 2/Lid", "Box 2 b", "Box 10"]);
    // The list of the designs writes the path with blanks.
    expect(["Box 2", "Box 02 / Lid", "Box 02"].sort(comparePaths)).toEqual(["Box 02", "Box 02 / Lid", "Box 2"]);
  });

  it("orders the designs that way too", () => {
    const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
    expect(page).toContain('if (mode === "name") return [...designs].sort((a, b) => compareNames(a.name, b.name));');
  });
});
