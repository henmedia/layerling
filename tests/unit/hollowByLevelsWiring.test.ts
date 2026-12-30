import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url), "utf8");

describe("Hollow: meshes the CAD kernel cannot hollow", () => {
  const start = source.indexOf("const byLevels = ");
  const body = source.slice(start, source.indexOf("const rawPreview = cadModifiedShape(", start));

  it("are hollowed level by level only where nothing but walls is asked for", () => {
    const condition = body.slice(0, body.indexOf(";"));
    for (const other of ["!offset", "!outward", "!stack", "!grid", "!dividers", "!shelf", "!shape.cadBrep"]) expect(condition).toContain(other);
  });

  it("go that way before the kernel is asked when they are too dense for it, and after it has given up otherwise (gp33-94)", () => {
    const first = body.slice(0, body.indexOf("prepareCadModifierForMcp("));
    expect(first).toContain("madeToKeep(() => meshForShape(shape)).faces.length > CAD_MODIFIER_PREPARE_TRIANGLE_LIMIT");
    // Refused before for these walls and sides: by levels again, not for whatever else is asked of the same mesh.
    expect(first).toContain("{ levels: byLevels }");
    expect(source).not.toContain("kernelCannotHollowRef");
    expect(body).toContain("byLevels: true });");
    const after = body.slice(first.length);
    for (const message of ["CANNOT_HOLLOW_MESSAGE", "TOO_THICK_MESSAGE"]) expect(after).toContain(message);
    expect(after).toContain("if (!hollow) throw error;");
  });

  it("are not laid on the grid a second time when the grid itself refused them (o2gp-95)", () => {
    const grid = source.slice(source.indexOf("const hollowedOnMesh = "), source.indexOf("const shellShapeExact = "));
    expect(grid).toContain("throw new HollowGridRefusal(TOO_THICK_MESSAGE)");
    expect(grid).toContain("throw new HollowGridRefusal(CANNOT_HOLLOW_MESSAGE)");
    const way = source.slice(source.indexOf("const shellShape = "), source.indexOf("const shellShape = ") + 3500);
    expect(way).toContain("if (error instanceof HollowGridRefusal ||");
    expect(way).toContain("if (!kernelGaveUpHollowing(error,");
    // Nor where it refused these walls before.
    expect(way).toContain("?.meshToo) throw error;");
  });

  it("are not asked of the kernel again only for the sides and the turn it refused, and never when the wall grows outward (o2gp-95)", () => {
    expect(body).toContain("const refused = offset || outward || !offersMeshHollow(shape) ? null : kernelRefusalsRef.current.find(shape, thickness, openings, ask);");
    expect(body).toContain("if (refused && (refused.meshToo || !shape.importedMesh)) throw new Error(refused.message);");
    expect(body).toContain("if (!offset && !outward && offersMeshHollow(shape) && (refused || meshHollowRoute(shape)");
    expect(source).toContain("refusals.add(shape, thickness, openings, ask, { message: error.message, meshToo })");
  });

  it("are given up as soon as nobody waits for them: on the grid and level by level, by the panel and by the design (gp33-94)", () => {
    const at = source.indexOf("const hollowedOnMesh = ");
    const meshBlock = source.slice(at, source.indexOf("const shellShapeExact = ", at));
    expect(meshBlock).toContain("combineAbortSignals(extras.wanted, extras.hardCancel)");
    expect(meshBlock).toMatch(/hollowWatchRef\.current\.run\(\(signal\) => meshHollowPositionsOffThread\([^\n]*, signal\), [^\n]*, combined\.signal\)/);
    expect(body).toContain("combineAbortSignals(extras.wanted, extras.hardCancel)");
    expect(body).toMatch(/hollowWatchRef\.current\.run\(\(signal\) => sectionShellPositionsOffThread\([^\n]*, signal\), [^\n]*, combined\.signal\)/);
    expect(source).toContain("useEffect(() => hollowWatchRef.current.designChanged(), [projectId, shapes]);");
    expect(source).toContain("return () => watch.left();");
    expect(source.match(/hollowedWithTool\(target, (?:shellTool|shown), wanted, cancelAbort\.signal,/g)).toHaveLength(2);
  });

  it("are not asked of the kernel where the halves of an egg have no room for walls (gp33-94)", () => {
    const way = source.slice(source.indexOf("const shellShape = "), source.indexOf("const shellShape = ") + 3500);
    expect(way.indexOf("hollowedAlreadyRefusal(shape, thickness, openings)")).toBeGreaterThan(0);
    expect(way.indexOf("hollowedAlreadyRefusal(shape, thickness, openings)")).toBeLessThan(way.indexOf("await shellShapeExact(...args)"));
  });
});
