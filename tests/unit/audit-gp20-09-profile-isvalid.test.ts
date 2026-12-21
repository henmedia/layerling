import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";

function mockKernel(isValidReturn: boolean | boolean[]) {
  let nextHandle = 1;
  const make = () => nextHandle++ as unknown as ShapeHandle;
  const results = Array.isArray(isValidReturn) ? [...isValidReturn] : null;
  const isValid = vi.fn(() => (results ? (results.shift() ?? true) : (isValidReturn as boolean)));
  const fixShape = vi.fn(() => make());
  const cad = {
    makeLineEdge: vi.fn(() => make()),
    makeWire: vi.fn(() => make()),
    makeFace: vi.fn(() => make()),
    addHolesInFace: vi.fn(() => make()),
    extrude: vi.fn(() => make()),
    revolve: vi.fn(() => make()),
    isSolid: vi.fn(() => true),
    isValid,
    fixShape,
    getVolume: vi.fn(() => 100),
    release: vi.fn(),
  } as unknown as OcctKernel;
  return { cad, isValid, fixShape };
}

const squareExtrusion: CadModifierProfilePart = {
  kind: "extrusion",
  height: 10,
  loops: [
    {
      x: 0,
      z: 0,
      segments: [
        { kind: "line", x: 10, z: 0 },
        { kind: "line", x: 10, z: 10 },
        { kind: "line", x: 0, z: 10 },
        { kind: "line", x: 0, z: 0 },
      ],
    },
  ],
};

describe("Audit gp20-09: profileExtrusionSolid calls isValid once per solid", () => {
  it("calls cad.isValid only once for a valid extrusion", () => {
    const { cad, isValid, fixShape } = mockKernel(true);
    profileExtrusionSolid(cad, squareExtrusion);
    expect(isValid).toHaveBeenCalledTimes(1);
    expect(fixShape).not.toHaveBeenCalled();
  });

  it("calls cad.isValid once before repair and once on the repaired solid for an invalid extrusion", () => {
    const { cad, isValid, fixShape } = mockKernel([false, true]);
    profileExtrusionSolid(cad, { ...squareExtrusion, height: 1 });
    expect(isValid).toHaveBeenCalledTimes(2);
    expect(fixShape).toHaveBeenCalledTimes(1);
  });

  it("calls cad.isValid only once for a valid revolution", () => {
    const { cad, isValid } = mockKernel(true);
    profileExtrusionSolid(cad, { ...squareExtrusion, kind: "revolution" });
    expect(isValid).toHaveBeenCalledTimes(1);
  });

  it("throws after one cad.isValid call for an invalid revolution", () => {
    const { cad, isValid, fixShape } = mockKernel(false);
    expect(() => profileExtrusionSolid(cad, { ...squareExtrusion, kind: "revolution" })).toThrow(
      "The turned or swept profile solid is not valid",
    );
    expect(isValid).toHaveBeenCalledTimes(1);
    expect(fixShape).not.toHaveBeenCalled();
  });
});
