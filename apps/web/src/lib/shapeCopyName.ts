import { comparedName, duplicateNameAmong, type DuplicateNamePatterns, type TakenNames } from "@/lib/duplicateName";
import { t } from "@/lib/i18n";
import { hasOwnShapeName, withNewName } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/** The two patterns of a copy's name, in the language of the interface. */
export function copyNamePatterns(): DuplicateNamePatterns {
  return { copy: t("dashboard.copyOf"), numbered: t("dashboard.copyOfNumbered") };
}

/** Every name in the design, groups and their parts included: the names a copy must not take. */
export function shapeNamesIn(shapes: readonly WorkplaneShape[]): string[] {
  return shapes.flatMap((shape) => [shape.name ?? "", ...shapeNamesIn(shape.groupedShapes ?? [])]);
}

/**
 * Names copies made in one go (`withCopyName`), so that all of them differ. The names of the design are read once, here,
 * and every name given is added to them: read anew for every copy, a thousand bodies of one name took over a second to
 * duplicate, and four times that for twice as many.
 */
export function createCopyNamer(names: readonly string[]) {
  const taken: TakenNames = { used: new Set(names.map(comparedName)), lastNumber: new Map() };
  return (copy: WorkplaneShape, patterns: DuplicateNamePatterns, onlyIfTaken = false): WorkplaneShape => {
    if (!hasOwnShapeName(copy)) return copy;
    const name = copy.name.trim();
    const free = onlyIfTaken && !taken.used.has(comparedName(name));
    const named = free ? name : duplicateNameAmong(name, taken, patterns);
    taken.used.add(comparedName(named));
    return free ? copy : withNewName(copy, named);
  };
}

/**
 * The copy of a shape with a name somebody gave it ("Holder") is called "Holder (copy)", then "Holder (copy 2)"
 * (#1213), the way copies of designs are named. A shape that only has the name the editor handed out ("Box")
 * keeps it. `taken` gets the new name added, so several copies in one go all differ; it is read anew every time,
 * so many copies at once go through `createCopyNamer`.
 *
 * With `onlyIfTaken` a copy keeps its name while nobody else in the design carries it, which is what pasting
 * after Cut wants: the original is gone, so the name is free again.
 */
export function withCopyName(
  copy: WorkplaneShape,
  taken: string[],
  patterns: DuplicateNamePatterns,
  onlyIfTaken = false,
): WorkplaneShape {
  if (!hasOwnShapeName(copy)) return copy;
  const named = createCopyNamer(taken)(copy, patterns, onlyIfTaken);
  taken.push(named.name.trim());
  return named;
}
