import { unzipBoundedEntries } from "@/lib/boundedUnzip";
import { t, tPlural, translate } from "@/lib/i18n";
import { isProgramLoadError } from "@/lib/programLoadError";
import { localizedError } from "@/lib/userErrors";
import { importExtensionSupported } from "@/lib/importExtensions";
import { attachProjectAsset, projectAssetFromBytes, sourceFormatForFileName } from "@/lib/projectAssets";
import { readImportColor, readKeepMeshPosition, readKeepSvgPage } from "@/lib/importPreferences";
import { physicalSvgFactor, scaleSvgText } from "@/lib/svgScale";
import { decodeSvgBytes, importedColourShapesFromSvg, importedShapeFromSvgWithReport, prepareSvgImport, type CrossingOutlines } from "@/lib/svgImport";
import { importedShapesFrom3mf, type HeightColourPlan } from "@/lib/threemfImport";
import { sketchProfileFromSvg, sketchProfileFromSvgPaths, svgSketchHasCrossingOutlines } from "@/lib/svgSketch";
import { DXF_SKETCH_HEIGHT, DxfImportError, sketchProfileFromDxf } from "@/lib/dxfImport";
import { importedPictureSvg, isPictureFile, svgEmbeddedPicture } from "@/lib/pictureIcon";
import { createLocalId } from "@/lib/localIds";
import { loadRepairing, reportIfProgramLoadError } from "@/lib/programFileRepair";
import { LYL_MAX_DIMENSION } from "@/lib/lylConstants";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { shapePivotFromWorld } from "@/lib/rotationPivot";
import type { ProjectAsset, SketchProfile, WorkplaneShape } from "@/types/layerling";

/**
 * Der Import von Modelldateien, fuer das Importfenster im Editor, die MCP-
 * Aktion und die Entwurfsuebersicht gleichermassen - frueher stand er zweimal
 * da, und nur einer kannte die Farben.
 */

export type ImportFailure = { fileName: string; reason: string };

/**
 * Was zum Import ausgewaehlt wurde, zurechtgelegt: ein ZIP (so liefert
 * andere Programme ihre OBJ, mit der .mtl daneben) wird ausgepackt, und .mtl-Dateien
 * sind keine eigenen Teile, sondern die Farben fuer die OBJ daneben.
 */
/** What the model files of an imported ZIP may unpack to together, as its directory claims it. */
const IMPORT_ZIP_UNPACKED_BYTES = 1024 * 1024 * 1024;

/** Where a file of the import lay: its folder and name, in the ZIP it came out of (`place` tells several ZIPs apart). */
type FilePlace = { place: string; path: string };
type MtlSource = FilePlace & { source: string };

// A Mac writes the letter and its accent apart in the name of a file, a program inside the file as one letter.
const pathParts = (path: string) => path.normalize("NFC").toLowerCase().split(/[\\/]/).filter((part) => part && part !== ".");
const stemOf = (name: string) => name.normalize("NFC").toLowerCase().replace(/\.[^.]+$/, "");

/** The .mtl files an OBJ names (`mtllib`), as programs write them mostly at its beginning: one a line, its name may hold blanks, or several. */
function namedMtlFiles(objSource: string) {
  const names: string[] = [];
  // Line by line only where the word stands: a file can have a hundred megabytes of corners.
  for (let at = objSource.indexOf("mtllib"); at >= 0; at = objSource.indexOf("mtllib", at + 6)) {
    let from = at;
    while (from > 0 && (objSource[from - 1] === " " || objSource[from - 1] === "\t")) from -= 1;
    if (from > 0 && objSource[from - 1] !== "\n" && objSource[from - 1] !== "\r") continue;
    const line = /^mtllib[ \t]+([^\r\n]+)/.exec(objSource.slice(at, at + 4096));
    if (line) names.push(...line[1].trim().split(/(?<=\.mtl)\s+/i));
  }
  return names;
}

/**
 * The .mtl texts for one OBJ, its own last: of two files that give a material of the same name, the later one counts.
 * Blender calls the material of every new model "Material", and with two models in one import both took the colours of
 * the .mtl read last. Its own is the file it names, first at that very place (in a ZIP), then the one of that name, then one
 * called like the OBJ, then any out of its own folder or ZIP, each rather out of its own folder, then its own ZIP. The others stay as they came, for a material its own does not know.
 */
function mtlSourcesFor(objSource: string, objName: string, at: FilePlace | undefined, mtl: readonly MtlSource[]): string[] {
  if (mtl.length < 2) return mtl.map(({ source }) => source);
  const named = namedMtlFiles(objSource).map(pathParts).filter((parts) => parts.length);
  const folder = pathParts(at?.path ?? objName).slice(0, -1);
  const places = new Set(named.map((parts) => {
    const path = [...folder];
    // A way up out of the ZIP leads to none of its files.
    for (const part of parts) if (part !== "..") path.push(part); else if (path.pop() === undefined) return null;
    return path.join("/");
  }));
  const names = new Set(named.map((parts) => parts[parts.length - 1]));
  const rank = ({ place, path }: MtlSource) => {
    const parts = pathParts(path);
    const name = parts[parts.length - 1] ?? "";
    const samePlace = place === (at?.place ?? "");
    if (samePlace && places.has(parts.join("/"))) return 9;
    const near = !samePlace ? 0 : parts.slice(0, -1).join("/") === folder.join("/") ? 2 : 1;
    return names.has(name) ? 6 + near : stemOf(name) === stemOf(objName) ? 3 + near : near;
  };
  return mtl.map((entry) => ({ entry, rank: rank(entry) })).sort((a, b) => a.rank - b.rank).map(({ entry }) => entry.source);
}

async function prepareImportFiles(files: readonly File[]) {
  const expanded: File[] = [];
  const places = new Map<File, FilePlace>();
  const failures: ImportFailure[] = [];
  for (const [index, file] of files.entries()) {
    if (!/\.zip$/i.test(file.name)) {
      expanded.push(file);
      continue;
    }
    try {
      const entries = unzipBoundedEntries(new Uint8Array(await file.arrayBuffer()), {
        filter: (entry) => !(/[\\/]$/.test(entry.name) || !/\.(obj|mtl|stl|3mf|svg|step|stp|dxf)$/i.test(entry.name) || /(^|[\\/])__MACOSX[\\/]/.test(entry.name)),
        maxTotalBytes: IMPORT_ZIP_UNPACKED_BYTES,
        unmarkedNames: true,
        onTooLarge: () => new Error("ZIP unpacks to more than 1 GB"),
      });
      const inside = Object.entries(entries).map(([name, bytes]) => {
        const unpacked = new File([bytes as BlobPart], name.split(/[\\/]/).pop() || name);
        places.set(unpacked, { place: `zip ${index}`, path: name });
        return unpacked;
      });
      if (!inside.some((entry) => !/\.mtl$/i.test(entry.name))) {
        failures.push({ fileName: file.name, reason: t("status.importZipEmpty") });
        continue;
      }
      expanded.push(...inside);
    } catch {
      failures.push({ fileName: file.name, reason: t("status.importZipUnreadable") });
    }
  }
  const mtlFiles = expanded.filter((file) => /\.mtl$/i.test(file.name));
  const mtlSources: MtlSource[] = [];
  for (const file of mtlFiles) {
    try {
      mtlSources.push({ ...(places.get(file) ?? { place: "", path: file.name }), source: await file.text() });
    } catch {
      // Taken away meanwhile, or a folder named like one: the model comes in without its colours, and the message names the file.
      failures.push({ fileName: file.name, reason: t("status.importUnreadable") });
    }
  }
  return { files: expanded.filter((file) => !/\.mtl$/i.test(file.name)), mtlSources, places, failures };
}

export type ModelImportResult = {
  shapes: WorkplaneShape[];
  assets: ProjectAsset[];
  /** Die Modelldateien, die tatsaechlich gelesen wurden (ein ZIP ist ausgepackt). */
  files: File[];
  /** Davon die, aus denen etwas wurde. */
  importedFileNames: string[];
  failures: ImportFailure[];
  /** Saetze fuer die Meldung: wie viele Farben, was fehlt. */
  notes: string[];
  /** Nur eine .mtl ausgewaehlt - es gibt nichts zu importieren. */
  mtlOnly: boolean;
};

/** What a 3MF with colour changes by height is asked about: its name, the heights from the bed up and the colours, bottom first. */
export type HeightColourQuestion = { fileName: string; heights: number[]; colors: string[] };

/** The question for a file's bodies with colour changes: every height once, and the colours of the first such body. */
export function heightColourQuestion(fileName: string, shapes: readonly WorkplaneShape[], plans: ReadonlyMap<number, HeightColourPlan>): HeightColourQuestion {
  const heights = new Set<number>();
  plans.forEach((plan) => plan.changes.forEach((change) => heights.add(Math.round(change.height * 100) / 100)));
  const [index, first] = [...plans.entries()].find(([, plan]) => plan.changes.length) ?? [...plans.entries()][0];
  const colors = [first.startColor ?? shapes[index]?.color ?? "#ffffff", ...first.changes.map((change) => change.color)];
  return { fileName, heights: [...heights].sort((a, b) => a - b), colors };
}

/**
 * A damaged file often has one corner far away (a few changed bits of its number). The body it gives could be saved, and
 * the design with it was refused when it was opened again: such a file is refused here instead.
 */
function refuseBodiesTooLargeToStore(shapes: readonly WorkplaneShape[]) {
  if (shapes.some((shape) => !(Math.max(shape.width, shape.depth, shape.height) <= LYL_MAX_DIMENSION))) throw new Error("Mesh coordinates are out of range");
}

export async function importModelFiles(
  selected: readonly File[],
  options: {
    onProgress?: (index: number, total: number, file: File, isStep: boolean) => void;
    cancelled?: () => boolean;
    /**
     * Builds an SVG as a sketch body (#197), given the mesh the import would make otherwise and
     * the sketch of its outlines. Null keeps the mesh - so does an import without it. `keepsPlace`: the drawing
     * stays where it lies on its page, or beside its other colours, instead of being centred on itself.
     */
    svgAsSketch?: (mesh: WorkplaneShape, profile: SketchProfile, keepsPlace: boolean) => Promise<WorkplaneShape | null>;
    /**
     * Builds a sketch body from a sketch and its height: how a DXF comes in (#774). Without it a DXF cannot be read
     * (the dashboard's import has no kernel at hand).
     */
    sketchFromProfile?: (profile: SketchProfile, height: number) => Promise<WorkplaneShape>;
    /** An SVG keeps its place on its drawing page, so files of one page line up (#258). Left out: the setting in the import window. */
    svgKeepPagePosition?: boolean;
    /** An SVG or a picture comes in at this width in mm, scaled from its own size (#448). Null or left out: its own size. */
    svgWidth?: number | null;
    /** The same by its height: the drawing comes in this high in mm, measured along the plate's depth (Discussion #2121). A width given too goes first. */
    svgHeight?: number | null;
    /**
     * An STL, OBJ or 3MF stands where its file puts it, so parts exported as separate files fit together (Issue #1939).
     * Left out: the setting in the import window.
     */
    keepMeshPosition?: boolean;
    /** The colour of a body whose file gives it none; left out, the one chosen in the import window. */
    color?: string;
    /**
     * A 3MF whose slicer project changes filament at set heights (Discussion #2108): asked whether to cut its bodies there
     * into a band per colour. Left out, or answered no, it comes in as before.
     */
    askHeightColours?: (question: HeightColourQuestion) => Promise<boolean>;
  } = {},
): Promise<ModelImportResult | null> {
  const prepared = await prepareImportFiles(selected);
  // A body whose file gives it no colour starts with the one chosen in the import window (Discussion #2079).
  const importColor = options.color ?? readImportColor();
  const placement = { keepPosition: options.keepMeshPosition ?? readKeepMeshPosition(), color: importColor };
  const files = prepared.files;
  const result: ModelImportResult = {
    shapes: [],
    assets: [],
    files,
    importedFileNames: [],
    failures: [...prepared.failures],
    notes: [],
    mtlOnly: !files.length && prepared.mtlSources.length > 0 && !prepared.failures.length,
  };
  if (result.mtlOnly) {
    result.failures.push({ fileName: selected[0]?.name ?? ".mtl", reason: t("status.importMtlAlone") });
    return result;
  }

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    if (options.cancelled?.()) return null;

    // A DXF comes in as sketch bodies of its closed outlines and their holes beside them (#774): no mesh, no file kept.
    if (/\.dxf$/i.test(file.name)) {
      options.onProgress?.(index, files.length, file, false);
      try {
        if (!options.sketchFromProfile) throw new Error(t("status.importUnsupported"));
        let dxfBytes: ArrayBuffer;
        try {
          dxfBytes = await file.arrayBuffer();
        } catch {
          result.failures.push({ fileName: file.name, reason: t("status.importUnreadable") });
          continue;
        }
        const dxf = sketchProfileFromDxf(new TextDecoder().decode(new Uint8Array(dxfBytes)));
        // Every solid outline a body, its holes loose holes beside it: each moved and sized in the editor itself.
        const name = file.name.replace(/\.dxf$/i, "");
        const shapes: WorkplaneShape[] = [];
        for (const profile of dxf.parts.solids) {
          if (options.cancelled?.()) return null;
          const built = await options.sketchFromProfile(profile, DXF_SKETCH_HEIGHT);
          if (options.cancelled?.()) return null;
          shapes.push({ ...built, name: name || built.name, color: importColor });
        }
        for (const profile of dxf.parts.holes) {
          if (options.cancelled?.()) return null;
          const built = await options.sketchFromProfile(profile, DXF_SKETCH_HEIGHT);
          if (options.cancelled?.()) return null;
          shapes.push({ ...built, hole: true, color: importColor });
        }
        dxf.parts.roundHoles.forEach(({ x, z, diameter }) => {
          shapes.push(canonicalizeShape({
            id: createLocalId("shape"),
            name: "Cylinder",
            kind: "cylinder",
            color: importColor,
            hole: true,
            x,
            z,
            elevation: 0,
            size: diameter,
            width: diameter,
            depth: diameter,
            height: DXF_SKETCH_HEIGHT,
            rotation: 0,
            rotationX: 0,
            rotationZ: 0,
          }));
        });
        refuseBodiesTooLargeToStore(shapes);
        result.shapes.push(...shapes);
        result.importedFileNames.push(file.name);
        if (dxf.unit) result.notes.push(t("status.importDxfUnit", { name: file.name, unit: dxf.unit }));
        if (dxf.unitless) result.notes.push(t("status.importDxfUnitless", { name: file.name }));
        if (dxf.openLeftOut > 0) result.notes.push(t("status.importDxfOpen", { name: file.name, count: dxf.openLeftOut }));
        const skipped = Object.values(dxf.skipped).reduce((sum, count) => sum + count, 0);
        if (skipped > 0) result.notes.push(t("status.importDxfSkipped", { name: file.name, count: skipped, kinds: Object.keys(dxf.skipped).join(", ") }));
      } catch (error) {
        const reason = error instanceof DxfImportError
          ? t(error.reason === "binary" ? "status.importDxfBinary" : error.reason === "empty" ? "status.importDxfEmpty" : error.reason === "tooComplex" ? "status.importDxfTooComplex" : "status.importUnreadable")
          : error instanceof Error ? error.message : t("status.importUnreadable");
        result.failures.push({ fileName: file.name, reason });
      }
      continue;
    }

    // A PNG or JPG comes in traced into an outline, as an SVG (#359).
    const isPicture = isPictureFile(file);
    const sourceFormat = isPicture ? "svg" : sourceFormatForFileName(file.name) ?? (file.type === "image/svg+xml" ? "svg" : null);
    const isStep = sourceFormat === "step";
    const isObj = sourceFormat === "obj";
    const isSvg = sourceFormat === "svg";
    const is3mf = sourceFormat === "3mf";
    if (!sourceFormat || (!isStep && !isSvg && !importExtensionSupported(file.name))) {
      result.failures.push({ fileName: file.name, reason: t("status.importUnsupported") });
      continue;
    }

    options.onProgress?.(index, files.length, file, isStep);
    // The bodies this file brings, from here on in the list: kept where the file puts them, they turn about its origin.
    const firstOfFile = result.shapes.length;
    try {
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await file.arrayBuffer());
      } catch {
        result.failures.push({ fileName: file.name, reason: t("status.importUnreadable") });
        continue;
      }
      // The project keeps a traced picture as the SVG of its outline.
      let assetName = file.name;
      let assetType = file.type;
      // The file's own buffer, whole: the readers only read it, and one sent to the worker is copied on the way
      // anyway. A second copy of it here cost the file's size again on the page (Antigravity round 31).
      const buffer = bytes.buffer as ArrayBuffer;
      let shape: WorkplaneShape;
      // Eine farbige OBJ oder 3MF wird zu einem Koerper je Farbe, eine 3MF mit
      // mehreren Objekten zu einem je Objekt. Die tragen ihr Netz dann selbst;
      // die Datei als Ganzes bauen sie nicht nach.
      if (isObj || is3mf) {
        const objSource = isObj ? new TextDecoder().decode(bytes) : "";
        const colored = isObj
          ? await (await loadRepairing(() => import("@/lib/geometryWorker"))).importedShapesFromObjOffThread(file.name, objSource, mtlSourcesFor(objSource, file.name, prepared.places.get(file), prepared.mtlSources), placement)
          : importedShapesFrom3mf(file.name, buffer, placement);
        if (options.cancelled?.()) return null;
        refuseBodiesTooLargeToStore(colored.shapes);
        if ("missingMaterialColors" in colored && colored.missingMaterialColors) result.notes.push(t("status.importObjNoMtl", { name: file.name }));
        if ("droppedVertexColors" in colored && colored.droppedVertexColors) result.notes.push(t("status.importObjVertexColors", { name: file.name }));
        // The same words fit a 3MF whose object has a colour at almost every point (#1867).
        if ("droppedColors" in colored && colored.droppedColors) result.notes.push(t("status.importObjVertexColors", { name: file.name }));
        if ("missingParts" in colored && colored.missingParts > 0) result.notes.push(t("status.import3mfMissingParts", { name: file.name, count: colored.missingParts }));
        if ("textureColors" in colored && colored.textureColors) result.notes.push(t("status.import3mfTexture", { name: file.name }));
        // Colour changes by height (Discussion #2108): asked whether to cut the bodies there into a band per colour.
        if ("heightChanges" in colored && colored.heightChanges.size && options.askHeightColours
          && await options.askHeightColours(heightColourQuestion(file.name, colored.shapes, colored.heightChanges))) {
          if (options.cancelled?.()) return null;
          const { splitShapeIntoHeightBandsOffThread } = await loadRepairing(() => import("@/lib/geometryWorker"));
          const shapes: WorkplaneShape[] = [];
          let uncut = 0;
          for (const [shapeIndex, part] of colored.shapes.entries()) {
            if (options.cancelled?.()) return null;
            const plan = colored.heightChanges.get(shapeIndex);
            const cut = plan ? await splitShapeIntoHeightBandsOffThread(part, plan) : null;
            if (options.cancelled?.()) return null;
            if (plan && !cut) uncut += 1;
            // Faces painted in the slicer go with the bands, each band taking the paint on its own faces.
            const withRebasedPaint = cut && part.paint?.length ? (await loadRepairing(() => import("@/lib/paintMesh"))).withRebasedPaint : null;
            const bands = cut && withRebasedPaint
              ? cut.map((band) => {
                const painted = withRebasedPaint(part, band);
                return painted.paint?.length ? painted : { ...band, paint: undefined };
              })
              : cut;
            shapes.push(...(bands ?? [part]));
          }
          if (uncut) result.notes.push(tPlural(uncut, "status.importHeightBandsUncutOne", "status.importHeightBandsUncut", { name: file.name }));
          if (shapes.length > colored.shapes.length) {
            // The bands carry their own meshes: the file is not kept to build them again.
            result.shapes.push(...shapes);
            result.importedFileNames.push(file.name);
            result.notes.push(t("status.importHeightBands", { name: file.name, count: shapes.length }));
            continue;
          }
          // Nothing was cut, at most a body took the colour it starts in: it goes on as before.
          colored.shapes = shapes;
        }
        if (colored.split) {
          result.shapes.push(...colored.shapes);
          result.importedFileNames.push(file.name);
          const objects = "objects" in colored ? colored.objects : 1;
          // Bodies and colours are counted as one: not where a body has several colours.
          if (objects > 1 || !("joinedColors" in colored && colored.joinedColors)) result.notes.push(t(objects > 1 ? "status.importObjectParts" : "status.importColoredParts", { name: file.name, count: colored.shapes.length, objects }));
          continue;
        }
        shape = colored.shapes[0];
      } else if (isStep) {
        // Read off the page: several solids come in as one body each (#830), anything else as one body.
        const step = await (await loadRepairing(() => import("@/lib/geometryWorker"))).importedShapesFromStepOffThread(file.name, buffer);
        if (options.cancelled?.()) return null;
        refuseBodiesTooLargeToStore(step.shapes);
        if (step.assembly) {
          // The file's assemblies become bundles, one inside the other, so a whole one hides or moves at once (#830).
          const placed = step.tree ? await (await loadRepairing(() => import("@/lib/stepAssemblyBundles"))).bundledStepAssembly(step.shapes, step.tree) : step.shapes;
          result.shapes.push(...placed);
          result.importedFileNames.push(file.name);
          result.notes.push(step.joinedFrom
            ? t("status.importStepJoined", { name: file.name, total: step.joinedFrom, count: step.shapes.length })
            : t("status.importStepParts", { name: file.name, count: step.shapes.length }));
          continue;
        }
        // A body whose file gives it a colour keeps it; the colour of the import window is for one without (Discussion #2079).
        shape = step.colored ? step.shapes[0] : { ...step.shapes[0], color: importColor };
      } else if (isSvg) {
        let text = isPicture ? await importedPictureSvg(file) : decodeSvgBytes(bytes);
        const embedded = isPicture ? null : svgEmbeddedPicture(text);
        if (embedded) text = await importedPictureSvg(embedded);
        const traced = isPicture || Boolean(embedded);
        if (traced) {
          bytes = new TextEncoder().encode(text);
          assetName = `${file.name.replace(/\.[^.]+$/, "")}.svg`;
          assetType = "image/svg+xml";
        }
        // The mesh lies mirrored top to bottom - turned up out of the drawing - and older designs
        // rebuild it so from their file. A new import mirrors it back to read right from above (#197).
        // A traced picture has no page of its own to keep.
        await prepareSvgImport();
        const keepPagePosition = !traced && (options.svgKeepPagePosition ?? readKeepSvgPage());
        const wishedWidth = options.svgWidth;
        const wishedHeight = options.svgHeight;
        const typedSize = Boolean(wishedWidth && wishedWidth > 0) || Boolean(wishedHeight && wishedHeight > 0);
        // Nothing typed: the size the file states in mm, cm, in or pt (#2694), not one unit as one millimetre. Scaled
        // before the first read, so the drawing is built once, and the stored file is the scaled one.
        const physical = !traced && !typedSize ? physicalSvgFactor(text) : null;
        if (physical) {
          const scaled = scaleSvgText(text, physical, true);
          if (scaled !== text) {
            text = scaled;
            bytes = new TextEncoder().encode(text);
            assetType = "image/svg+xml";
          }
        }
        let svg = importedShapeFromSvgWithReport(file.name, text, { keepPagePosition });
        // A width typed in the import window scales the drawing before the sketch of its outlines is read,
        // so the body and its sketch agree; the file stored with the design is the scaled one too.
        // The drawing lies on the plate: its height on the page is the body's depth.
        const factor = wishedWidth && wishedWidth > 0 && svg.shape.width > 1e-6 ? wishedWidth / svg.shape.width
          : wishedHeight && wishedHeight > 0 && svg.shape.depth > 1e-6 ? wishedHeight / svg.shape.depth
            : 1;
        if (factor !== 1) {
          const scaled = scaleSvgText(text, factor);
          if (scaled !== text) {
            text = scaled;
            bytes = new TextEncoder().encode(text);
            assetType = "image/svg+xml";
            svg = importedShapeFromSvgWithReport(file.name, text, { keepPagePosition });
          }
        }
        refuseBodiesTooLargeToStore([svg.shape]);
        shape = { ...svg.shape, mirrorZ: true, color: importColor };
        if (svg.pageKept === false) result.notes.push(t("status.importSvgNoPage", { name: file.name }));
        // A drawing of several colours comes in as one body per colour, each in its colour and in its place (#818). A body
        // carries its outline as a sketch, or else its mesh: the file holds every colour and would build them all again.
        const colours = traced ? null : importedColourShapesFromSvg(file.name, text, svg);
        // A shape that does not build into a solid is left out; say so instead of leaving a gap unexplained (#258). So is
        // an outline that crosses itself in the middle beside others: the mesh has none, the sketch body may have it.
        let leftOut = svg.skippedShapes;
        const countCrossing = (mesh: WorkplaneShape, crossing: CrossingOutlines, sketched: WorkplaneShape | null) => {
          if (crossing.count > 0 && !(sketched && svgSketchHasCrossingOutlines(sketched, mesh, crossing.area))) leftOut += crossing.count;
        };
        // Its near-smooth joins made smooth first, so its edges can be filleted (#996); where that moves the outline too far, as drawn.
        const asSketch = async (mesh: WorkplaneShape, profileOf: (asDrawn?: boolean) => SketchProfile | null, keepsPlace: boolean) => {
          if (!options.svgAsSketch) return null;
          const profile = profileOf();
          if (!profile) return null;
          const sketched = await options.svgAsSketch(mesh, profile, keepsPlace).catch(() => null);
          if (sketched || options.cancelled?.()) return sketched;
          const drawn = profileOf(true);
          return drawn && JSON.stringify(drawn) !== JSON.stringify(profile) ? options.svgAsSketch(mesh, drawn, keepsPlace).catch(() => null) : null;
        };
        const sayLeftOut = () => {
          if (leftOut > 0) result.notes.push(tPlural(leftOut, "status.importSvgSkippedOne", "status.importSvgSkipped", { name: file.name }));
        };
        if (colours) {
          let sketchedParts = 0;
          const bodiesOf = async (parts: typeof colours.parts) => {
            const bodies: WorkplaneShape[] = [];
            for (const part of parts) {
              if (options.cancelled?.()) return null;
              const mesh = { ...part.shape, mirrorZ: true };
              const sketched = await asSketch(mesh, (asDrawn) => sketchProfileFromSvgPaths(part.paths, asDrawn), true);
              if (options.cancelled?.()) return null;
              countCrossing(mesh, part.crossingOutlines, sketched);
              if (sketched) sketchedParts += 1;
              bodies.push(sketched ?? { ...mesh, importedMesh: { ...mesh.importedMesh!, sourceFormat: "json" } });
            }
            return bodies;
          };
          let bodies = await bodiesOf(colours.parts);
          if (!bodies || options.cancelled?.()) return null;
          // The typed size holds for the drawing as a whole; here too a tip the mesh loses can reach past it.
          if (typedSize && sketchedParts > 0) {
            const across = Boolean(wishedWidth && wishedWidth > 0);
            const reach = (body: WorkplaneShape) => (across ? [body.x - body.width / 2, body.x + body.width / 2] : [body.z - body.depth / 2, body.z + body.depth / 2]);
            const span = Math.max(...bodies.map((body) => reach(body)[1])) - Math.min(...bodies.map((body) => reach(body)[0]));
            const wished = across ? wishedWidth! : wishedHeight!;
            const fitted = Math.abs(span - wished) > 0.02 ? scaleSvgText(text, wished / span) : text;
            const fittedSvg = fitted === text ? null : importedShapeFromSvgWithReport(file.name, fitted, { keepPagePosition });
            const fittedColours = fittedSvg ? importedColourShapesFromSvg(file.name, fitted, fittedSvg) : null;
            if (fittedSvg && fittedColours) {
              leftOut = fittedSvg.skippedShapes;
              const refitted = await bodiesOf(fittedColours.parts);
              if (!refitted || options.cancelled?.()) return null;
              bodies = refitted;
            }
          }
          result.shapes.push(...bodies);
          sayLeftOut();
          result.importedFileNames.push(file.name);
          continue;
        }
        // A sketch body carries its outline itself and needs neither the file nor its mesh.
        let sketched = await asSketch(shape, (asDrawn) => sketchProfileFromSvg(text, asDrawn), svg.pageKept === true);
        if (options.cancelled?.()) return null;
        // The typed size was met by the mesh, which loses a hair-thin tip (Discussion #3164): the body is to have it, tip and all.
        const typed = sketched && typedSize ? (wishedWidth && wishedWidth > 0 ? [wishedWidth, sketched.width] : [wishedHeight!, sketched.depth]) : null;
        if (typed && Math.abs(typed[0] - typed[1]) > 0.02) {
          const fitted = scaleSvgText(text, typed[0] / typed[1]);
          if (fitted !== text) {
            const fittedSvg = importedShapeFromSvgWithReport(file.name, fitted, { keepPagePosition });
            const fittedShape = { ...fittedSvg.shape, mirrorZ: true, color: importColor };
            const again = await asSketch(fittedShape, (asDrawn) => sketchProfileFromSvg(fitted, asDrawn), fittedSvg.pageKept === true);
            if (options.cancelled?.()) return null;
            if (again) {
              sketched = again;
              shape = fittedShape;
              svg = fittedSvg;
              leftOut = svg.skippedShapes;
            }
          }
        }
        countCrossing(shape, svg.crossingOutlines, sketched);
        sayLeftOut();
        if (sketched) {
          result.shapes.push(sketched);
          result.importedFileNames.push(file.name);
          continue;
        }
        // The mesh stays: say so, or the fill settings and Make layers are missing without a word (Discussion #2210).
        if (options.svgAsSketch) result.notes.push(t("status.importSvgAsMesh", { name: file.name }));
        // A drawing whose outline relies on modern nested-<svg> or rotated-arc handling carries its own mesh ("json"),
        // as stored SVG assets reopen with the legacy reading so older designs open identically.
        if (svg.usedModernReading && shape.importedMesh?.sourceFormat === "svg") {
          shape = { ...shape, importedMesh: { ...shape.importedMesh, sourceFormat: "json" } };
        }
      } else {
        // Read off the page (lib/geometryWorker.ts), loaded only when a file needs it.
        shape = await (await loadRepairing(() => import("@/lib/geometryWorker"))).importedShapeFromStlOffThread(file.name, buffer, placement);
        if (options.cancelled?.()) return null;
        refuseBodiesTooLargeToStore([shape]);
      }
      // Eine eigene OBJ traegt ihr Netz selbst ("json") und braucht die Datei nicht.
      if (shape.importedMesh?.sourceFormat === "json") {
        result.shapes.push(shape);
      } else {
        const asset = await projectAssetFromBytes(assetName, sourceFormat, bytes, assetType);
        result.shapes.push(attachProjectAsset(shape, asset.id));
        result.assets.push(asset);
      }
      result.importedFileNames.push(file.name);
    } catch (error) {
      reportIfProgramLoadError(error);
      result.failures.push({
        fileName: file.name,
        reason: isProgramLoadError(error) ? translate("en", "error.programPartLoadFailed") : (error instanceof Error ? error.message : t("status.importUnreadable")),
      });
    } finally {
      // An STL, OBJ or 3MF kept where its file puts it turns about the file's origin, not its own middle (Discussion
      // #2698): its pivot is set there, so a part that is not even about its middle keeps the point it was drawn round.
      if (placement.keepPosition && !isStep && !isSvg) {
        for (let at = firstOfFile; at < result.shapes.length; at += 1) result.shapes[at] = withFileOriginPivot(result.shapes[at]);
      }
    }
  }
  return options.cancelled?.() ? null : result;
}

/**
 * A body kept where its file puts it, with its pivot on the file's origin (Discussion #2698). The origin lies in the
 * middle of the plate at the plate's height, as `keepPosition` places the body. Only a plain mesh gets one, and only a
 * pivot that can be stored.
 */
export function withFileOriginPivot(shape: WorkplaneShape): WorkplaneShape {
  if (shape.kind !== "mesh" || !shape.importedMesh || shape.rotationPivot) return shape;
  const pivot = shapePivotFromWorld(shape, { x: 0, y: 0, z: 0 });
  return pivot.every(Number.isFinite) ? { ...shape, rotationPivot: pivot } : shape;
}

/** Die Fehlerzeile unter einer Importmeldung, oder nichts. */
/**
 * Why a file did not come in, as a person reads it: the readers throw English, which came on screen as it was ("SVG
 * entities are not supported" in the Facebook group). The MCP answer keeps the raw reason.
 */
export function importFailureReason(failure: ImportFailure) {
  return localizedError(failure.reason);
}

export function importFailureSummary(failures: readonly ImportFailure[]) {
  if (!failures.length) return "";
  const details = failures.slice(0, 3).map((failure) => `${failure.fileName}: ${importFailureReason(failure)}`).join("; ");
  const more = failures.length > 3 ? t("status.importFailedMore", { count: failures.length - 3 }) : "";
  return " " + t("status.importFailedList", { details, more });
}
