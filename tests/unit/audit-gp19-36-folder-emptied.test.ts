import { describe, expect, it } from "vitest";
import { folderAndDescendants, foldersEmptiedByMove, folderOfDesign, folderTrail, type DesignFolder, type InFolder } from "@/lib/designFolders";

function referenceFoldersEmptiedByMove(folders: readonly DesignFolder[], staying: readonly InFolder[], scope: ReadonlySet<string>): Set<string> {
  const holding = new Set<string>();
  for (const design of staying) {
    for (const folder of folderTrail(folders, folderOfDesign(folders, design.folderId))) holding.add(folder.id);
  }
  return new Set(folders.filter((folder) => scope.has(folder.id) && !holding.has(folder.id)).map((folder) => folder.id));
}

describe("foldersEmptiedByMove O(N+F) equivalence", () => {
  it("matches the previous implementation on deep trees, missing folders, and cycles", () => {
    const folders: DesignFolder[] = [
      { id: "a", name: "A", parentId: null, createdAt: 1 },
      { id: "b", name: "B", parentId: "a", createdAt: 2 },
      { id: "c", name: "C", parentId: "b", createdAt: 3 },
      { id: "d", name: "D", parentId: "a", createdAt: 4 },
      { id: "cyc1", name: "Cyc1", parentId: "cyc2", createdAt: 5 },
      { id: "cyc2", name: "Cyc2", parentId: "cyc1", createdAt: 6 },
    ];
    const scope = new Set(folders.map((f) => f.id));
    const cases: InFolder[][] = [
      [],
      [{ id: "d1", folderId: null }, { id: "d2", folderId: "missing" }],
      [{ id: "d1", folderId: "c" }],
      [{ id: "d1", folderId: "c" }, { id: "d2", folderId: "b" }],
      [{ id: "d1", folderId: "cyc1" }],
    ];
    for (const staying of cases) {
      expect([...foldersEmptiedByMove(folders, staying, scope)].sort()).toEqual(
        [...referenceFoldersEmptiedByMove(folders, staying, scope)].sort(),
      );
    }
    // One made in "b" while the designs went to the server is not of the scope: it holds the folders on its way (#3049).
    const made = [...folders, { id: "new", name: "New", parentId: "b", createdAt: 7 }];
    expect([...foldersEmptiedByMove(made, [], scope)].sort()).toEqual(["c", "cyc1", "cyc2", "d"]);
    const subScope = folderAndDescendants(folders, "b");
    expect([...foldersEmptiedByMove(folders, [{ id: "d1", folderId: "d" }], subScope)].sort()).toEqual(
      [...referenceFoldersEmptiedByMove(folders, [{ id: "d1", folderId: "d" }], subScope)].sort(),
    );
  });
});
