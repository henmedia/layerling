import { describe, expect, it } from "vitest";
import { joinedLeafGroups, partName } from "@/lib/stepAssemblyImport";
import { stepColors, stepUnnamedInstances } from "@/lib/stepColors";

/** A STEP file with too many bodies for one part each, joined by colour (#2959). */
type Leaf = Parameters<typeof joinedLeafGroups<number>>[0][number];
const leaf = (entry: number, color: string | undefined, path: Leaf["path"], shape: number): Leaf =>
  ({ name: `${entry} ${shape}`, entryName: `Part ${entry}`, entry, path, shape, matrix: [], color });
const root = { key: 1, name: "Board" };
const chip = { key: 2, name: "U1" };
const plug = { key: 3, name: "J1" };
const outline = (groups: ReturnType<typeof joinedLeafGroups<number>>) => groups?.map((group) => [group.name, group.path.map((level) => level.name).join("/"), group.members.map((member) => member.shape)]);

describe("the bodies of a STEP file joined by colour", () => {
  const leaves = [
    leaf(1, "#ff0000", [root, chip], 0), leaf(1, undefined, [root, chip], 1), leaf(1, "#ff0000", [root, chip], 2),
    leaf(2, "#ff0000", [root, chip], 3), leaf(3, undefined, [root, plug], 4), leaf(4, "#ff0000", [root], 5),
  ];

  it("stay apart by entry as long as that is few enough", () => {
    expect(outline(joinedLeafGroups(leaves, 5))).toEqual([
      ["Part 1 1", "Board/U1", [0, 2]], ["Part 1 2", "Board/U1", [1]], ["Part 2", "Board/U1", [3]], ["Part 3", "Board/J1", [4]], ["Part 4", "Board", [5]],
    ]);
  });

  it("go together by assembly, then over the whole file", () => {
    expect(outline(joinedLeafGroups(leaves, 4))).toEqual([
      ["U1 1", "Board/U1", [0, 2, 3]], ["U1 2", "Board/U1", [1]], ["J1", "Board/J1", [4]], ["Board", "Board", [5]],
    ]);
    expect(outline(joinedLeafGroups(leaves, 2))).toEqual([["Board 1", "Board", [0, 2, 3, 5]], ["Board 2", "Board", [1, 4]]]);
    expect(joinedLeafGroups(leaves, 1)).toBeNull();
  });
});

describe("the name of a part of a STEP file", () => {
  it("is the instance's, but not its id where the file gives it no name", () => {
    const unnamed = stepUnnamedInstances(`#1 = NEXT_ASSEMBLY_USAGE_OCCURRENCE('5','','',#5,#59,$);
#2=NEXT_ASSEMBLY_USAGE_OCCURRENCE('NAUO12',$,'',#5,#60,$);
#3=NEXT_ASSEMBLY_USAGE_OCCURRENCE('6','12','',#5,#61,$);
#4=NEXT_ASSEMBLY_USAGE_OCCURRENCE('7','','',#5,#62,$);
#5=NEXT_ASSEMBLY_USAGE_OCCURRENCE('8','7','',#5,#63,$);`);
    expect([...unnamed]).toEqual(["5", "NAUO12"]);
    expect(partName("Left post", "Post", unnamed)).toBe("Left post");
    expect(partName("5", "J1:1", unnamed)).toBe("J1:1");
    expect(partName("NAUO12", "J1:1", unnamed)).toBe("J1:1");
    // A body really called "12" keeps that name.
    expect(partName("12", "SOLID", unnamed)).toBe("12");
    expect(partName("5", "", unnamed)).toBe("5");
    expect(partName(undefined, " Post ", unnamed)).toBe("Post");
  });
});

describe("the placed parts a STEP file gives no name", () => {
  it("are read past comments, and not from the header or a comment", () => {
    const unnamed = stepUnnamedInstances(`ISO-10303-21;
HEADER;
FILE_NAME('Bob's NEXT_ASSEMBLY_USAGE_OCCURRENCE(''5'',''5'')','',(''),(''),'','','');
ENDSEC;
DATA;
#1=NEXT_ASSEMBLY_USAGE_OCCURRENCE(/* id */ '5', /* name */ '','',#5,#59,$);
/* #3=NEXT_ASSEMBLY_USAGE_OCCURRENCE('7','7','',#5,#61,$); */
#4=NEXT_ASSEMBLY_USAGE_OCCURRENCE('7' /* id */,
  '','',#5,#62,$);
ENDSEC;`);
    expect([...unnamed]).toEqual(["5", "7"]);
  });
});

describe("the colours of a STEP body's faces", () => {
  const file = (styled: string) => `DATA;
#1=PRODUCT('Cap','Cap','',(#2));
#3=PRODUCT_DEFINITION_FORMATION('','',#1);
#4=PRODUCT_DEFINITION('design','',#3,#5);
#6=PRODUCT_DEFINITION_SHAPE('','',#4);
#7=SHAPE_DEFINITION_REPRESENTATION(#6,#8);
#8=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#9,#10),#11);
#9=BREP_WITH_VOIDS('',#12,(#13));
#10=MANIFOLD_SOLID_BREP('',#15);
#12=CLOSED_SHELL('',(#20,#21));
#13=ORIENTED_CLOSED_SHELL('',*,#14,.F.);
#14=CLOSED_SHELL('',(#22));
#15=CLOSED_SHELL('',(#23));
#20=ADVANCED_FACE('',(#90),#91,.T.);
#21=ADVANCED_FACE('',(#90),#91,.T.);
#22=ADVANCED_FACE('',(#90),#91,.T.);
#23=ADVANCED_FACE('',(#90),#91,.T.);
#40=COLOUR_RGB('',1.,0.,0.);
${styled}
ENDSEC;`;

  it("are listed face by face, inner shells too, for a body without a colour of its own", () => {
    const colors = stepColors(file("#30=STYLED_ITEM('',(#40),#21);\n#31=STYLED_ITEM('',(#40),#22);"));
    expect(colors.faces.get("Cap")).toEqual([[undefined, "#ff0000", "#ff0000"], undefined]);
    expect(colors.bodies.size).toBe(0);
  });

  it("and those of the bodies come from the same one of two products of one name, the last", () => {
    const second = `#101=PRODUCT('Cap','Cap','',(#2));
#103=PRODUCT_DEFINITION_FORMATION('','',#101);
#104=PRODUCT_DEFINITION('design','',#103,#5);
#106=PRODUCT_DEFINITION_SHAPE('','',#104);
#107=SHAPE_DEFINITION_REPRESENTATION(#106,#108);
#108=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#110),#11);
#110=MANIFOLD_SOLID_BREP('',#115);
#115=CLOSED_SHELL('',(#123));
#123=ADVANCED_FACE('',(#90),#91,.T.);
`;
    const bodyThenFace = stepColors(file(`${second}#30=STYLED_ITEM('',(#40),#9);\n#31=STYLED_ITEM('',(#40),#123);`));
    expect(bodyThenFace.bodies.size).toBe(0);
    expect(bodyThenFace.faces.get("Cap")).toEqual([["#ff0000"]]);
    const faceThenBody = stepColors(file(`${second}#30=STYLED_ITEM('',(#40),#21);\n#31=STYLED_ITEM('',(#40),#110);`));
    expect(faceThenBody.bodies.get("Cap")).toEqual(["#ff0000"]);
    expect(faceThenBody.faces.size).toBe(0);
  });

  it("give way to the body's own colour", () => {
    const colors = stepColors(file("#30=STYLED_ITEM('',(#40),#21);\n#31=STYLED_ITEM('',(#40),#9);"));
    expect(colors.bodies.get("Cap")).toEqual(["#ff0000", undefined]);
    expect(colors.faces.size).toBe(0);
  });
});
