import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { ERROR_RULES, localizedError, looksEnglish } from "@/lib/userErrors";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

describe("error messages for people", () => {
  afterEach(() => setLanguage("en"));

  it("shows known English error texts in German", () => {
    setLanguage("de");
    expect(localizedError("This project is nested too deeply")).toBe(MESSAGES_DE["error.lylTooDeep"]);
    expect(localizedError("The stored CAD feature could not be restored as a valid solid")).toBe(MESSAGES_DE["error.storedBodyRestore"]);
    expect(localizedError("The chosen size does not leave a closed solid")).toBe(MESSAGES_DE["edge.errorNoSolidResult"]);
    expect(localizedError("SVG is too large. The maximum supported size is 5 MB")).toContain("5 MB");
    expect(localizedError("OBJ contains a degenerate face")).toBe(MESSAGES_DE["error.objBroken"]);
  });

  it("says a 3MF of 0 bytes is empty, not damaged (#2510)", () => {
    setLanguage("de");
    expect(localizedError("3MF file is empty (0 bytes)")).toBe(MESSAGES_DE["error.threemfZeroBytes"]);
    expect(localizedError("3MF file could not be unzipped — is the file corrupt?")).toBe(MESSAGES_DE["error.threemfUnzip"]);
  });

  it("shows the kernel's errors for Hirth joints, Gridfinity, STEP bodies, profiles, lofts and flat exports in German", () => {
    setLanguage("de");
    const cases: Array<[string, keyof typeof MESSAGES_DE]> = [
      ["The exact Hirth joint is not valid after placing it", "error.exactBodyInvalid"],
      ["The exact Gridfinity body does not match the shape (width)", "error.exactBodyInvalid"],
      ["The exact picture frame does not match the shape (volume)", "error.exactBodyInvalid"],
      ["The exact building part is not valid after placing it", "error.exactBodyInvalid"],
      ["The exact latch is not valid after placing it", "error.exactBodyInvalid"],
      ["The imported STEP body does not match the shape (depth)", "error.exactBodyInvalid"],
      ["The Hirth joint is not a valid solid", "error.solidNotValid"],
      ["The grating platform has no pieces", "error.solidNotValid"],
      ["The caged ladder came out as no solid", "error.solidNotValid"],
      ["The entry stairs is not a valid solid", "error.solidNotValid"],
      ["The rounded ends of the box frame are not valid", "error.solidNotValid"],
      ["The bore's flat lies outside it", "error.solidNotValid"],
      ["The bore's splines lie outside it", "error.solidNotValid"],
      ["The splined bore did not close into a valid solid", "error.solidNotValid"],
      ["The bore came out as 12 solids", "error.solidNotValid"],
      ["The Gridfinity body is not a valid solid", "error.solidNotValid"],
      ["The Hirth joint's crown sewed into 2 shells", "error.solidNotValid"],
      ["The Hirth joint with its bore came out as 3 solids", "error.solidNotValid"],
      ["The Hirth joint's measures are out of range", "error.measuresOutOfRange"],
      ["The turned or swept profile solid is not valid", "error.solidNotValid"],
      ["The chamfered ends of the lofted profile solid are not valid", "error.solidNotValid"],
      ["The repaired profile solid does not keep the outline's volume", "error.solidNotValid"],
      ["A loft through its sections did not become one solid", "error.solidNotValid"],
      ["This Gridfinity part could not be built as an exact body, and its mesh is too dense for edge treatment. x", "error.meshTooDenseForEdges"],
      ["This shape could not be rebuilt as an exact CAD body, and its mesh is too dense for edge treatment. x", "error.meshTooDenseForEdges"],
      ["This imported STEP body could not be restored for edge treatment, and its mesh is too dense to use instead. x", "error.meshTooDenseForEdges"],
      ["DXF export contains no readable contours", "error.svgProjectionEmpty"],
      ["SVG top view contains no visible edges", "error.svgProjectionEmpty"],
      ["The profile outline has a zero-length line", "error.primitiveDimensions"],
      ["A loft to a point cannot be turned, tilted, smoothed or chamfered", "error.primitiveDimensions"],
      ["The loft's bottom lip is not valid", "error.primitiveDimensions"],
      ["The loft's top lip is not valid", "error.primitiveDimensions"],
      ["A sweep bend axis is not a unit vector", "error.primitiveDimensions"],
      ["The tapered sides did not close into one shell (2)", "error.solidNotValid"],
      ["The loft through its sections with its opening did not become one solid", "error.solidNotValid"],
      ["The twisted loft with its openings did not become one solid", "error.solidNotValid"],
      ["sweep:invalid", "error.solidNotValid"],
      ["The widened text does not keep the outline's volume", "error.solidNotValid"],
      ["The Gridfinity bin's finger scoop could not be cut", "error.solidNotValid"],
      ["The Gridfinity bin came out as 2 solids", "error.solidNotValid"],
      ["The tapered thread narrows to its axis", "error.measuresOutOfRange"],
      ["The profile crosses the revolve axis", "error.revolveNoProfile"],
      ["OpenCascade produced invalid sketch topology", "error.sketchNotValid"],
      ["filletConcave: the scoop would cross itself. The radius is wider than a bend of an edge", "edge.concaveTooLarge"],
      ["filletConcave: edge 0 does not lie between two faces", "edge.concaveEdgeNotSupported"],
      ["filletConcave: the radius is too small", "edge.concaveTooSmall"],
      ["filletConcave: the radius must be a positive number", "edge.concaveTooSmall"],
      ["filletConcave: could not sweep a circle along the edges", "edge.errorFilletTogether"],
      ["filletConcave: could not cut a scoop to its end face", "edge.errorFilletTogether"],
      ["filletConcave: the scoop removed nothing", "edge.errorFilletTogether"],
      ["Drawing source contains no usable triangles", "error.drawingNoGeometry"],
      ["The lid cannot be built as an exact body", "lid.error.kernelUnknown"],
      ["The exact screw boss is not valid after placing it", "error.exactBodyInvalid"],
      ["The exact snap-fit does not match the shape (height)", "error.exactBodyInvalid"],
      ["The rib is not a valid solid", "error.solidNotValid"],
      ["The screw boss with its hole came out as 2 solids", "error.solidNotValid"],
      ["The gusset on its oval foot came out as 3 solids", "error.solidNotValid"],
      ["The snap-fit has neither hook nor catch", "error.solidNotValid"],
      ["The kernel laid out the oval foot's half ellipse differently than expected", "error.solidNotValid"],
    ];
    for (const [raw, key] of cases) expect(localizedError(raw), raw).toBe(MESSAGES_DE[key]);
  });

  it("explains that the browser ran out of memory, in the person's language (#383)", () => {
    for (const raw of ["Array buffer allocation failed", "RangeError: Invalid array length", "Out of memory"]) {
      setLanguage("en");
      expect(localizedError(raw)).toBe(MESSAGES_EN["error.outOfMemory"]);
      setLanguage("de");
      expect(localizedError(raw)).toBe(MESSAGES_DE["error.outOfMemory"]);
    }
  });

  it("shows the refusals of the drawing export in German", () => {
    setLanguage("de");
    expect(localizedError("This drawing has more than 200 circular holes. Select a smaller part.")).toBe(MESSAGES_DE["error.drawingTooManyHoles"]);
    expect(localizedError("The 1:1 drawing exceeds 5,080 mm. Select a smaller part.")).toBe(MESSAGES_DE["error.drawingTooLarge"]);
    expect(localizedError("Drawing views support up to 400,000 triangles; these views have 523,411. Choose fewer or simpler objects.")).toBe(
      MESSAGES_DE["error.drawingTooManyTriangles"].replace("{limit}", "400.000").replace("{count}", "523.411"),
    );
    expect(localizedError("This view has too many drawing edges. Choose fewer or simpler objects.")).toBe(MESSAGES_DE["error.drawingTooManyEdges"]);
    expect(localizedError("This view has no solid geometry")).toBe(MESSAGES_DE["error.drawingNoGeometry"]);
  });

  it("tells a vase too dense to hollow where its own hollow and lid are, in German (#1153)", () => {
    setLanguage("de");
    expect(localizedError("This vase has 210106 triangles; hollowing and edge treatment stop at 4000. Switch Vase mode off and pick a lid on the Accessories card.")).toBe(
      MESSAGES_DE["status.vaseTooDense"].replace("{triangles}", "210.106").replace("{limit}", "4.000"),
    );
    expect(localizedError("This mesh has 9000 triangles; interactive edge treatment stops at 4000. For a shape from the catalogue, use its own parameters for now. For an imported part, import it as STEP or with fewer triangles.")).toBe(
      MESSAGES_DE["status.meshTooDense"].replace("{triangles}", "9.000").replace("{limit}", "4.000"),
    );
  });

  it("translates the texts of the server routes, with the folder and setting kept", () => {
    setLanguage("de");
    expect(localizedError("That folder name is not allowed")).toBe(MESSAGES_DE["error.folderNameNotAllowed"]);
    expect(localizedError("This shared project is currently being changed by someone else")).toBe(MESSAGES_DE["error.sharedBusy"]);
    expect(localizedError("The store folder itself cannot be moved")).toBe(MESSAGES_DE["error.storeFolderMove"]);
    expect(localizedError("The custom shapes folder cannot be moved")).toBe(MESSAGES_DE["error.shapesFolderMove"]);
    expect(localizedError("A folder cannot be moved into itself")).toBe(MESSAGES_DE["error.folderMoveIntoSelf"]);
    expect(localizedError("That folder is already in this folder")).toBe(MESSAGES_DE["error.folderAlreadyHere"]);
    expect(localizedError("The project already has that name")).toBe(MESSAGES_DE["error.sharedSameName"]);
    const made = localizedError("The shared folder /data from LAYERLING_SHARED_PROJECTS_DIR cannot be created (EACCES: permission denied, mkdir '/data'). Mount a writable folder at /data, or set LAYERLING_SHARED_PROJECTS_DIR to the folder you mounted. In Docker, apply a changed setting with \"docker compose up -d\"; \"restart\" keeps the old one.");
    expect(made).toContain("/data");
    expect(made).toContain("LAYERLING_SHARED_PROJECTS_DIR");
    expect(made).toContain("EACCES");
    expect(made).toContain("docker compose up -d");
    expect(made).not.toContain("Mount a writable");
  });

  it("puts a German sentence around an unknown English text, and leaves German alone", () => {
    setLanguage("de");
    expect(localizedError("Something unexpected could not be written")).toContain("Technische Angabe");
    expect(localizedError("Der Entwurf ließ sich nicht speichern.")).toBe("Der Entwurf ließ sich nicht speichern.");
  });

  it("shows English texts in English", () => {
    setLanguage("en");
    expect(localizedError("The stored CAD feature could not be restored as a valid solid")).toBe(MESSAGES_EN["error.storedBodyRestore"]);
    expect(localizedError("Something unexpected could not be written")).toBe("Something unexpected could not be written");
  });

  it("has a German and an English text for every rule", () => {
    for (const rule of ERROR_RULES) {
      expect(MESSAGES_DE[rule.key], rule.key).toBeTruthy();
      expect(MESSAGES_EN[rule.key], rule.key).toBeTruthy();
    }
  });
});

describe("a raw English text in a language without a word list of its own", () => {
  it("reads plain English as English, and nothing else", () => {
    expect(looksEnglish("The kernel could not build the body.")).toBe(true);
    expect(looksEnglish("This file has no valid contours")).toBe(true);
    expect(looksEnglish("Der Körper konnte nicht gebaut werden")).toBe(false);
    expect(looksEnglish("Не удалось построить тело")).toBe(false);
    expect(looksEnglish("Fehler")).toBe(false);
    expect(looksEnglish("no")).toBe(false);
  });

  it("is left alone in English, and wrapped in German as before", () => {
    setLanguage("en", false);
    expect(localizedError("Something odd happened in the kernel")).toBe("Something odd happened in the kernel");
    setLanguage("de", false);
    expect(localizedError("Something odd happened in the kernel")).toContain("Something odd happened in the kernel");
    expect(localizedError("Something odd happened in the kernel")).not.toBe("Something odd happened in the kernel");
  });

  it("says the Hollow and Offset messages and names a kernel exception in the person's language (occt-wasm 5.24.1)", () => {
    setLanguage("de");
    expect(localizedError("The walls cannot be this thick for this body. Choose a thinner wall.")).toBe(MESSAGES_DE["shell.errorTooThick"]);
    expect(localizedError("shell: shellWithJoin: operation failed, the depth is too large for this solid")).toBe(MESSAGES_DE["shell.errorTooThick"]);
    expect(localizedError("This body cannot be hollowed with any wall thickness.")).toBe(MESSAGES_DE["shell.errorCannotHollow"]);
    expect(localizedError("This body cannot be grown or shrunk by this distance. Choose a smaller distance.")).toBe(MESSAGES_DE["offset.errorFailed"]);
    for (const raw of ["makeBox: Standard_DomainError", "fillet: StdFail_NotDone"]) {
      const text = localizedError(raw);
      expect(text).toContain(raw);
      expect(text).not.toBe(raw);
    }
    // Worded twice, as the Hollow, Offset and edge panels do, it is wrapped once.
    expect(localizedError(localizedError("draftPrism: Standard_DomainError"))).toBe(localizedError("draftPrism: Standard_DomainError"));
    setLanguage("en");
    expect(localizedError("makeCylinder: Standard_ConstructionError")).toBe("Something went wrong: makeCylinder: Standard_ConstructionError");
    expect(localizedError(localizedError("cut: StdFail_NotDone"))).toBe("Something went wrong: cut: StdFail_NotDone");
  });

  it("leaves a message of the person's language alone once its numbers are filled in (Issue #1562)", async () => {
    // Plain ASCII with "is" and "of": taken for English and wrapped as an unknown error, in the panel twice.
    await setLanguage("nl", false);
    const dense = t("offset.errorMeshTooDense", { count: "5.548", limit: "3.000" });
    expect(dense).not.toContain("{count}");
    expect(localizedError(dense)).toBe(dense);
    expect(localizedError(localizedError(dense))).toBe(dense);
    // A raw English text still gets the Dutch sentence round it.
    expect(localizedError("The kernel could not build the body.")).not.toBe("The kernel could not build the body.");
  });
});
