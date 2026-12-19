/**
 * Architectural parts for model buildings: 62 doors, windows, shop fronts, dormers, chimneys, signs and gargoyles, a
 * brick arch and a wall capping in nine styles, each built from its few settings (size, frame depth, panes, the shape
 * of an arch, open or glazed panes, a text, the roof's pitch).
 *
 * This is the generator of the catalogue Marcus had made for Layerling (layerling_uebergabe_einbauteile.md), taken
 * over as it was, with types added: the parts are built from many small closed pieces (boxes, extruded outlines, a
 * hollow shaft), each its own closed shell, which may overlap one another (see MeshBuilder.stlPieces); archPartShape.ts
 * joins them into one body for the editor.
 *
 * The part's own frame: x along the facade (its middle at 0), y up (0 the sill or threshold), z out of the wall,
 * z = 0 the plane it is glued onto with `glueMode` (the wall's face; for a part on a roof, the roof's plane through the
 * origin, rising to the back: y = -z * tan(roof angle)). Millimetres.
 *
 * Besides the part, buildScene gives the outlines round it that the wall's bricks or the roof's tiles are cut back to
 * (`obstacles`: convex, grown by the glue clearance), the openings behind the panes for a light inside (`lightList`),
 * the opening a dormer needs in its roof (`roofHoleBox`) and the smoke flue of a hollow chimney (`roofSmokeTube`).
 */

/* eslint-disable prefer-const */

/** A point [x, y] of an outline (an array rather than a pair, so that the literals the generators write need no casts). */
export type Pt = number[];
export type Loop = Pt[];
export type Vec3 = [number, number, number];
export type Color = readonly [number, number, number];
export type ObstacleEdge = [number, number, number, number];
/** A convex outline (counter-clockwise) with its edges as a point and the outward normal, and its box. */
export type Obstacle = { pts: Loop; edges: ObstacleEdge[]; minX: number; maxX: number; minY: number; maxY: number };
export type ArchSpec = {
  mode: "seg" | "pointed";
  cx: number;
  hw: number;
  y0: number;
  H: number;
  rise: number;
  ySpring: number;
  R: number;
  halfAng: number;
  c: number;
  apexAng: number;
};
export type Bounds = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; cx: number; cy: number; cz: number; sx: number; sy: number; sz: number; r: number };
export type ArchPartMount = "wall" | "wallSign" | "roof";
export type ArchPartCategory = { id: string; name: string; enName: string };
export type ArchPartModel = {
  id: string;
  cat: string;
  name: string;
  enName: string;
  hasGlass?: boolean;
  hasArch?: boolean;
  isDoor?: boolean;
  isChimney?: boolean;
  hasSign?: boolean;
  defaultText?: string;
  /** Hanging signs: what the width means (how far the sign reaches out from the wall). */
  widthLabel?: string;
  enWidth?: string;
  hint: string;
  enHint: string;
  mount: ArchPartMount;
  defaults: { w: number; h: number; wall: number; relief: number; panes: number; roofAngle: number; arch: number };
  panesLabel: string;
  enPanes: string;
  bedNote: string;
  enBed: string;
};
export type ArchPartParams = {
  w: number;
  h: number;
  wall: number;
  relief: number;
  panes: number;
  arch: number;
  windowEmpty: boolean;
  lightHole: boolean;
  chimneyHollow: boolean;
  /** New cottage chimneys build their clay pot outward; saved designs without it keep their mesh. */
  chimneyPotUpright?: boolean;
  smokeDia: number;
  /** The width of the muntins and glazing bars in mm; missing or 0 sizes them to the part (the thinner the smaller). */
  barWidth?: number;
  signText?: string;
  /** Hanging signs: the text on both sides of the board, readable from either way along the street. */
  signBothSides?: boolean;
  roofAngle: number;
  clearance: number;
  brickDepth: number;
  bevel45: boolean;
};
export type ArchPartScene = {
  part: MeshBuilder;
  hole: MeshBuilder;
  env: MeshBuilder;
  foil: MeshBuilder;
  footprints2D: Loop[];
  obstacles: Obstacle[];
  lightList: Loop[];
  holeList: Loop[];
  roofHoleBox: [number, number, number, number] | null;
  roofSmokeTube: { cx: number; cz: number; r: number } | null;
};

export const CATEGORIES: ArchPartCategory[] = [
  { id: "cottage", name: "Englisches Cottage", enName: "English Cottage" },
  { id: "klinker_stadthaus", name: "Klinker & Stadthaus", enName: "Brick Trim & Town" },
  { id: "viktorianisch", name: "Altstadt & Viktorianisch", enName: "Victorian & Old Town" },
  { id: "industrie", name: "Industriezeit", enName: "Industrial Era" },
  { id: "western", name: "US-Western", enName: "Old West / USA" },
  { id: "gotik", name: "Gotik & Speier", enName: "Gothic & Gargoyles" },
  { id: "schilder", name: "Historische Schilder", enName: "Historic Signs" },
  { id: "klassisch", name: "Klassisch", enName: "Classic" },
  { id: "dach", name: "Dach & Kamin", enName: "Roof & Chimney" }
];

export const MODELS: ArchPartModel[] = [
  // --- ENGLISH COTTAGE & COTSWOLDS (8) ---
  {
    id: "cottage_eichentuer_guckfenster", cat: "cottage",
    name: "Cottage-Eichentür (Guckfenster)", enName: "Oak Cottage Door (Peep Window)",
    hasGlass: true, hasArch: true, isDoor: true,
    hint: "Honigfarbene Eichenplanken-Rundbogentür mit kleinem Bogen-Guckfenster, Klopfer & Klinker-Laibung!",
    enHint: "Honey-oak plank arch door with tiny arched peep window, ring knocker & red-brick quoin surround!",
    mount: "wall", defaults: { w: 25, h: 46, wall: 4.5, relief: 2.4, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Planken-Teilung", enPanes: "Plank Divisions",
    bedNote: "Liegt flach auf Z=0: Eichenplanken, Ziegelbogen & das kleine offene Guckfenster drucken stützfrei!",
    enBed: "Lies flat on Z=0: oak planks, brick arch & the open arched peep-window print 100% support-free!"
  },
  {
    id: "cottage_rautenblei_steinpfosten", cat: "cottage",
    name: "Cotswold-Rautenfenster & Tropfkante", enName: "Cotswold Diamond-Leaded Window",
    hasGlass: true,
    hint: "Honigstein-Pfostenfenster (Mullions) mit klassischer Regen-Tropfleiste & 45°-Rauten-Bleisprossen!",
    enHint: "Honey-limestone mullioned cottage window with Cotswold dripstone hood mould & diamond lead cames!",
    mount: "wall", defaults: { w: 34, h: 26, wall: 4.5, relief: 2.3, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Fenster-Felder (2–4)", enPanes: "Mullion Lights (2–4)",
    bedNote: "Liegt flach auf Z=0: Steinpfosten, abgewinkelte Tropfleiste & 45°-Rautengitter drucken ohne Stützen!",
    enBed: "Lies flat on Z=0: stone mullions, label-stop dripstone hood & diamond lattice print support-free!"
  },
  {
    id: "cottage_stable_door", cat: "cottage",
    name: "Geteilte Cottage-Stalltür (Klöntür)", enName: "English Split Stable Door",
    hasGlass: true, isDoor: true,
    hint: "Waagerecht zweigeteilte Landhaus-Kücheneingangstür (unten Eichenplanken, oben 4 Scheiben) & Tropfleiste!",
    enHint: "Horizontally split two-half country cottage door (planked lower leaf, glazed upper leaf) & hood mould!",
    mount: "wall", defaults: { w: 25, h: 45, wall: 4.5, relief: 2.3, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Oberscheiben (3+=Rauten)", enPanes: "Upper Glazing (3+=Diamond)",
    bedNote: "Liegt flach auf dem Rücken: der Versatz zwischen Ober- und Untertür ist echt ausmodelliert!",
    enBed: "Lies flat on its back: stepped split between upper & lower door halves prints cleanly without supports!"
  },
  {
    id: "cottage_vordach_eingang", cat: "cottage",
    name: "Cottage-Tür mit Ziegel-Vordach", enName: "Cottage Door w/ Tiled Gable Porch",
    hasGlass: true, isDoor: true,
    hint: "Eichen-Landhaustür unter gezimmertem Satteldach-Vordach auf 45°-Eichenknaggen!",
    enHint: "Planked oak cottage door sheltered by a pitched clay-tile gable porch hood on 45° brackets!",
    mount: "wall", defaults: { w: 32, h: 48, wall: 4.5, relief: 2.8, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Türfenster-Sprossen", enPanes: "Door Light Panes",
    bedNote: "Liegt flach auf Z=0: die 45°-Holzstreben & das Satteldach-Vordach wachsen komplett stützfrei hoch!",
    enBed: "Lies flat on Z=0: 45° timber knee brackets & pitched gable porch canopy print in one piece support-free!"
  },
  {
    id: "cottage_bruchstein_sprossenfenster", cat: "cottage",
    name: "Cottage-Fenster (Bruchsteinbank)", enName: "Cottage Casement (Fieldstone Sill)",
    hasGlass: true,
    hint: "Zweiflügeliges weißes 6-Scheiben-Cottagefenster mit Ziegellaibung & rustikaler Bruchstein-Bank!",
    enHint: "White two-leaf 6-pane cottage casement with brick jambs & chunky multi-block fieldstone sill!",
    mount: "wall", defaults: { w: 24, h: 28, wall: 4.5, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen-Reihen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf Z=0: weiße Doppelflügel, Ziegelkanten & mehrteilige Bruchsteinbank drucken stützfrei!",
    enBed: "Lies flat on Z=0: twin casement leaves, brick jambs & multi-stone sill print cleanly without supports!"
  },
  {
    id: "cottage_rundbogen_klein", cat: "cottage",
    name: "Kleines Cottage-Bogenfenster", enName: "Small Cottage Arch Cross-Window",
    hasGlass: true, hasArch: true,
    hint: "Kleines Giebel- & Flur-Rundbogenfenster mit weißem Sprossenkreuz & Backstein-Rollschicht!",
    enHint: "Compact gable/hallway round-arch cottage window with white cross muntins & radial brick arch!",
    mount: "wall", defaults: { w: 18, h: 23, wall: 4.5, relief: 2.2, panes: 1, roofAngle: 42, arch: 50 },
    panesLabel: "Kreuz-Teilung", enPanes: "Cross Divisions",
    bedNote: "Liegt flach auf Z=0 – ideal für Giebelspitzen und neben die Eichen-Rundbogentür!",
    enBed: "Lies flat on Z=0 — ideal for stone gable peaks and right beside the arched oak cottage door!"
  },
  {
    id: "cottage_reetgaube_eyebrow", cat: "cottage",
    name: "Geschwungene Reetdach-Gaube", enName: "Thatched Eyebrow Cottage Dormer",
    hasGlass: true,
    hint: "Weich geschwungene dicke Englische Reetdach-Gaube („Eyebrow Dormer“) mit Rauten-/Kreuzsprossen!",
    enHint: "Softly sweeping thick straw-thatch 'eyebrow' cottage dormer with diamond or cross casement!",
    mount: "roof", defaults: { w: 30, h: 22, wall: 3.5, relief: 2.2, panes: 2, roofAngle: 45, arch: 50 },
    panesLabel: "Sprossen (3+=Rauten)", enPanes: "Muntins (3+=Diamond)",
    bedNote: "Liegt mit der ebenen Dach-Schnittfläche auf dem Druckbett – dicke Reet-Haube druckt ohne Stützen!",
    enBed: "Rests flat on its angled roof-cut sole on the print bed — thick thatch hood prints support-free!"
  },
  {
    id: "cottage_aussenkamin", cat: "cottage",
    name: "Cottage-Außenkamin (Wand, Qualm!)", enName: "Cottage Inglenook Chimney (Wall)",
    hasGlass: false, isChimney: true, isDoor: true,
    hint: "Gestufter Naturstein-Außenkamin mit kleinem Ziegel-Schulterdach für die Hauswand – hohl wählbar!",
    enHint: "Stepped stone exterior inglenook chimney breast with tiled shoulder roof — selectable smoke bore!",
    mount: "wall", defaults: { w: 22, h: 58, wall: 4.5, relief: 3.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Schulter-Stufen", enPanes: "Shoulder Steps",
    bedNote: "Steht aufrecht auf dem breiten Kaminfuß (Z=0): schräge Ziegelschultern & Qualm-Rohr drucken ohne Stützen!",
    enBed: "Stands upright on its wide flat base (Z=0): sloped tiled shoulders & vertical smoke bore print support-free!"
  },

  // --- BRICK TRIM & EUROPEAN TOWNHOUSE (13) ---
  {
    id: "klinker_stichbogen_t_fenster", cat: "klinker_stadthaus",
    name: "Klinker-Stichbogenfenster (T)", enName: "Toothed-Brick T-Mullion Window",
    hasGlass: true, hasArch: true,
    hint: "Verzahnte rote Klinker-Einfassung, Rollschicht-Fensterbank & T-Fenster mit Oberlicht!",
    enHint: "Alternating toothed red-brick quoins, soldier-course brick sill & T-mullion casement!",
    mount: "wall", defaults: { w: 24, h: 34, wall: 4, relief: 2.3, panes: 1, roofAngle: 42, arch: 24 },
    panesLabel: "Flügel-Teilung (0=1-tlg)", enPanes: "Lower Casement Split (0=Single)",
    bedNote: "Liegt flach auf Z=0: jede einzelne Klinker-Zahnung, Rollschicht & Sprosse druckt komplett ohne Stützen!",
    enBed: "Lies flat on Z=0: every toothed brick quoin, radial arch brick & sill prints 100% support-free!"
  },
  {
    id: "klinker_stichbogen_oberlichttuer", cat: "klinker_stadthaus",
    name: "Klinker-Tür mit Oberlicht", enName: "Toothed-Brick Transom Door",
    hasGlass: true, hasArch: true, isDoor: true,
    hint: "Verzahntes Klinker-Gewände mit Stichbogen, 4-Kassetten-Holztür & 2-geteiltem Oberlicht!",
    enHint: "Toothed red-brick quoin surround with segmental brick arch, 4-panel door & split transom!",
    mount: "wall", defaults: { w: 26, h: 48, wall: 4, relief: 2.4, panes: 2, roofAngle: 42, arch: 22 },
    panesLabel: "Oberlicht-Scheiben", enPanes: "Transom Panes",
    bedNote: "Liegt flach auf dem Rücken: verzahnte Backstein-Einfassung, Kassetten & offenes Oberlicht drucken stützfrei!",
    enBed: "Lies flat on its back: toothed brick jambs, 4-panel leaf & open transom print without supports!"
  },
  {
    id: "stichbogen_bretterlaeden_gitter", cat: "klinker_stadthaus",
    name: "Bogenfenster, Läden & Gitter", enName: "Arched Window, Shutters & Rail",
    hasGlass: true, hasArch: true,
    hint: "Stichbogen-Sprossenfenster mit glatten Holz-Bretterläden & schmiedeeisernem Brüstungsgitter!",
    enHint: "Segmental-arch casement window with solid board shutters & wrought-iron window guard rail!",
    mount: "wall", defaults: { w: 22, h: 30, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 22 },
    panesLabel: "Sprossen-Reihen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf Z=0: glatte Bretterläden, Fenstersprossen & Brüstungsgitter drucken in einem Stück!",
    enBed: "Lies flat on Z=0: solid plank shutters, muntins & iron guard rail print cleanly in one piece!"
  },
  {
    id: "stichbogen_scheunentor_glatt", cat: "klinker_stadthaus",
    name: "Stichbogen-Einfahrtstor (Holz)", enName: "Arched Double Carriage Gate",
    hasGlass: false, hasArch: true, isDoor: true,
    hint: "Breites zweiflügeliges Bretter-Einfahrtstor in glatter geschwungener Naturstein-Fasche",
    enHint: "Wide vertical-plank double carriage/garage doors in a smooth curved stone surround",
    mount: "wall", defaults: { w: 42, h: 38, wall: 4.5, relief: 2.2, panes: 3, roofAngle: 42, arch: 22 },
    panesLabel: "Bretter-Feinheit", enPanes: "Plank Density",
    bedNote: "Liegt flach auf dem Rücken: glatter Bogenrahmen & senkrechte Torbretter drucken komplett stützfrei!",
    enBed: "Lies flat on its back: smooth curved stone arch casing & vertical board leaves print support-free!"
  },
  {
    id: "stichbogen_holztuer_schmal", cat: "klinker_stadthaus",
    name: "Schmale Stichbogen-Holztür", enName: "Narrow Arched Plank Door",
    hasGlass: false, hasArch: true, isDoor: true,
    hint: "Schmale Neben-/Hoftür mit senkrechten Holzplanken & glatter Stichbogen-Steinfasche",
    enHint: "Narrow courtyard/cellar plank door framed by a smooth segmental-arch stone casing",
    mount: "wall", defaults: { w: 20, h: 38, wall: 4, relief: 2.1, panes: 3, roofAngle: 42, arch: 22 },
    panesLabel: "Planken-Teilung", enPanes: "Plank Divisions",
    bedNote: "Liegt flach auf dem Rücken – passt ideal neben das breite Stichbogen-Einfahrtstor!",
    enBed: "Lies flat on its back — pairs naturally alongside the wide arched carriage gate!"
  },
  {
    id: "franz_bogenfenster_schlussstein", cat: "klinker_stadthaus",
    name: "Franz. Fenster m. Schlussstein", enName: "French Keystone Arch Window",
    hasGlass: true, hasArch: true,
    hint: "Hohes 6-scheibiges Altstadtfenster in breiter Naturstein-Fasche mit erhabenem Schlussstein",
    enHint: "Tall 6-pane French casement window in a dressed stone surround with raised center keystone",
    mount: "wall", defaults: { w: 24, h: 36, wall: 4, relief: 2.3, panes: 2, roofAngle: 42, arch: 22 },
    panesLabel: "Sprossen-Reihen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf Z=0: Natursteinrahmen, Schlussstein & tiefe Fenstersprossen drucken stützfrei!",
    enBed: "Lies flat on Z=0: dressed stone casing, raised keystone & casement muntins print support-free!"
  },
  {
    id: "bistro_glastuer_schlussstein", cat: "klinker_stadthaus",
    name: "Café-Glastür m. Schlussstein", enName: "Café Glazed Door w/ Keystone",
    hasGlass: true, hasArch: true, isDoor: true,
    hint: "Französische Café-/Ladentür mit 2 großen Scheiben, 4-teiligem Bogen-Oberlicht & Schlussstein!",
    enHint: "French bistro/shop double-pane glazed door with 4-pane arched fanlight & stone keystone!",
    mount: "wall", defaults: { w: 28, h: 46, wall: 4, relief: 2.4, panes: 2, roofAngle: 42, arch: 24 },
    panesLabel: "Oberlicht-Stäbe", enPanes: "Fanlight Bars",
    bedNote: "Liegt flach auf dem Rücken: bei 'Fenster leer' sind beide Türscheiben & das Oberlicht offen für Folie!",
    enBed: "Lies flat on its back: when set to empty panes, both door lights & fanlight are open for clear foil!"
  },
  {
    id: "hotel_bogensprossenfenster", cat: "klinker_stadthaus",
    name: "Hotel-Bogensprossenfenster", enName: "Multi-Pane Arch Hotel Window",
    hasGlass: true, hasArch: true,
    hint: "Feines 8-teiliges Bogenfenster mit durchgehendem Mittelpfosten bis in den Bogenscheitel!",
    enHint: "Clean 8-pane arched city/hotel window with continuous center mullion right to the crown!",
    mount: "wall", defaults: { w: 24, h: 32, wall: 4, relief: 2.0, panes: 2, roofAngle: 42, arch: 46 },
    panesLabel: "Quer-Sprossen", enPanes: "Horizontal Bars",
    bedNote: "Liegt flach auf Z=0: schlanker Putzrahmen & durchgehendes Sprossenkreuz drucken sauber!",
    enBed: "Lies flat on Z=0: crisp plaster arch trim & continuous muntin grid print cleanly!"
  },
  {
    id: "symmetrische_ladenfront", cat: "klinker_stadthaus",
    name: "Ladenfront (Mitteltür, 3-teilig)", enName: "Symmetrical 3-Bay Shopfront",
    hasGlass: true, hasSign: true, defaultText: "", isDoor: true,
    hint: "Mittige Glastür flankiert von 2 großen Sprossen-Schaufenstern & Gesimsband (Text optional!)",
    enHint: "Centered glazed shop door flanked by twin multi-pane display windows & cornice fascia!",
    mount: "wall", defaults: { w: 58, h: 38, wall: 4, relief: 2.5, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Schaufenster-Zeilen", enPanes: "Shop Window Rows",
    bedNote: "Liegt flach auf Z=0: beide Schaufenster & Türglas sind offen zum Hinterkleben mit Folie!",
    enBed: "Lies flat on Z=0: both large display windows & center door glazing print open for clear foil!"
  },
  {
    id: "rechteckfenster_bretterlaeden", cat: "klinker_stadthaus",
    name: "Stadtfenster m. Bretterläden", enName: "Town Window w/ Board Shutters",
    hasGlass: true,
    hint: "Rechteckiges 6-Scheiben-Stadthausfenster mit hellen senkrechten Holz-Bretterläden",
    enHint: "Rectangular 6-pane European townhouse window with flat vertical-plank shutters",
    mount: "wall", defaults: { w: 22, h: 28, wall: 4, relief: 2.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen-Reihen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf Z=0: Steinfasche, Kreuzsprossen & glatte Bretterläden drucken ohne Stützen!",
    enBed: "Lies flat on Z=0: stone casing, muntin bars & flat board shutters print support-free!"
  },
  {
    id: "stadthaustuer_quader_oberlicht", cat: "klinker_stadthaus",
    name: "Quader-Haustür mit Oberlicht", enName: "Quoined Door with Transom",
    hasGlass: true, isDoor: true,
    hint: "Dreiteilig kassettierte Stadthaustür mit rechteckigem Oberlicht & verzahnten Eckquadern!",
    enHint: "Three-panel townhouse entrance door with rectangular transom & rusticated stone quoins!",
    mount: "wall", defaults: { w: 25, h: 46, wall: 4, relief: 2.2, panes: 1, roofAngle: 42, arch: 50 },
    panesLabel: "Oberlicht-Teilung", enPanes: "Transom Split",
    bedNote: "Liegt flach auf dem Rücken: Quadersteine verzahnen sich passgenau ins umliegende Mauerwerk!",
    enBed: "Lies flat on its back: rusticated stone quoins interlock cleanly into surrounding masonry!"
  },
  {
    id: "ziegelbogen_rollschicht", cat: "klinker_stadthaus",
    name: "Ziegelbogen (Rollschicht)", enName: "Brick Arch (Rowlock)",
    hint: "Hochkant gestellte Ziegel im Bogen über einer Nische oder Öffnung, ein bis drei Ringe – Breite und Höhe sind die der Öffnung!",
    enHint: "Bricks on edge in an arch over a recess or opening, one to three rings - width and height are the opening's!",
    mount: "wall", defaults: { w: 30, h: 15, wall: 4, relief: 1.2, panes: 1, roofAngle: 42, arch: 50 },
    panesLabel: "Ziegel-Ringe", enPanes: "Brick Rings",
    bedNote: "Liegt flach auf dem Rücken: die Unterkante sitzt auf den oberen Ecken der Nische, die Ringe gehen um die Öffnung herum!",
    enBed: "Lies flat on its back: its lower edge sits on the recess's top corners, the rings go round the opening!"
  },
  {
    id: "mauerkrone_rollschicht", cat: "klinker_stadthaus",
    name: "Mauerkrone aus Ziegeln", enName: "Brick Capping Course",
    hint: "Abdeckung oben auf der Mauer: versetzte Ziegelreihen unter einer Rollschicht aus hochkant gestellten Ziegeln!",
    enHint: "A cap along the top of a wall: offset brick courses under a course of bricks on edge!",
    widthLabel: "Länge", enWidth: "Length",
    mount: "wall", defaults: { w: 60, h: 5, wall: 4, relief: 1, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Ziegelreihen", enPanes: "Brick Courses",
    bedNote: "Liegt mit der Unterseite auf der Mauerkrone: die Höhe ist die Mauerdicke, gedruckt wird sie flach ohne Stützen!",
    enBed: "Lies with its underside on top of the wall: the height is the wall's thickness; it prints flat without supports!"
  },

  // --- VICTORIAN & OLD TOWN (5) ---
  {
    id: "engl_ladenfront", cat: "viktorianisch",
    name: "Englische Ladenfront", enName: "English Shopfront",
    hasGlass: true, hasSign: true, defaultText: "BOOKS",
    hint: "Vielscheiben-Schaufenster, Eingangstür & 3D-Ladenschild (wie in York!)",
    enHint: "Multi-pane Georgian bow shop window, panelled door & raised 3D fascia sign",
    mount: "wall", defaults: { w: 52, h: 38, wall: 4, relief: 2.6, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Schaufenster-Zeilen", enPanes: "Shopfront Rows",
    bedNote: "Liegt flach auf dem Rücken: Schaufenster-Gitter, Tür & 3D-Schrift drucken komplett ohne Stützen!",
    enBed: "Lies flat on its back: muntin grid, door panels & raised 3D lettering print 100% support-free!"
  },
  {
    id: "viktorian_zwillingsbogen", cat: "viktorianisch",
    name: "Viktorian. Zwillingsbogen", enName: "Victorian Twin-Arch Window",
    hasGlass: true, hasArch: true,
    hint: "Gekoppeltes Doppel-Bogenfenster ohne Sturz mit Säulen & durchgehenden Bogensprossen!",
    enHint: "Coupled double-arch window (no lintel) with columns, capitals & full arch muntins!",
    mount: "wall", defaults: { w: 38, h: 38, wall: 4, relief: 2.6, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf dem Rücken: Säulen, Kapitelle & Doppelbögen drucken ohne jede Stütze!",
    enBed: "Lies flat on its back: columns, capitals & twin arches print without any supports!"
  },
  {
    id: "arkadenbogen", cat: "viktorianisch",
    name: "Säulen-Arkadenbogen", enName: "Columned Arcade Arch",
    hasGlass: true, hasArch: true,
    hint: "Kannelierte Pilaster, Kapitelle & Schlussstein – Bogen von flach bis spitz regelbar!",
    enHint: "Fluted pilasters, capitals & keystone — arch adjustable from flat to Gothic!",
    mount: "wall", defaults: { w: 32, h: 46, wall: 4.5, relief: 2.8, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen-Teilung", enPanes: "Muntin Divisions",
    bedNote: "Liegt flach auf dem Rücken: für ganze Hotel- und Kaufhaus-Arkaden aneinanderreihbar!",
    enBed: "Lies flat on its back: tileable side-by-side for grand hotel & department store arcades!"
  },
  {
    id: "schiebefenster_georgian", cat: "viktorianisch",
    name: "Engl. Schiebefenster (6×6)", enName: "Georgian Sash Window (6×6)",
    hasGlass: true,
    hint: "Zweistufig versetztes Georgian/Tudor-Sash-Fenster mit Keilstein-Sturz",
    enHint: "Two-plane stepped upper/lower sash window with splayed keystone lintel",
    mount: "wall", defaults: { w: 22, h: 34, wall: 4, relief: 2.1, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen je Flügel", enPanes: "Panes per Sash",
    bedNote: "Oberer Flügel steht echt eine Stufe vor dem unteren – druckt liegend 100 % stützfrei!",
    enBed: "Upper sash steps genuinely proud of lower sash — prints flat on Z=0 with zero supports!"
  },
  {
    id: "viktorian_kastenerker", cat: "viktorianisch",
    name: "Viktorian. Kastenerker", enName: "Victorian Box-Bay Oriel",
    hasGlass: true,
    hint: "Vorspringender Hotel-/Kaufhaus-Erker auf Konsolen mit Zier-Balustrade oben",
    enHint: "Projecting hotel/store bay window on corbels with ornamental parapet cresting",
    mount: "wall", defaults: { w: 34, h: 44, wall: 4, relief: 3.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Oberlicht-Teilung", enPanes: "Transom Divisions",
    bedNote: "Liegt flach auf der glatten Rückwand: 45°-Konsolen, 3 Fensterseiten & Zierkrone drucken stützfrei!",
    enBed: "Lies flat on its smooth back plane: 45° corbels, 3 glazed sides & cresting print support-free!"
  },

  // --- INDUSTRIAL ERA & BRICK MILL (8) ---
  {
    id: "fabrik_rundbogen_strahlen", cat: "industrie",
    name: "Fabrik-Rundbogen (Strahlen)", enName: "Brick-Arch Sunburst Window",
    hasGlass: true, hasArch: true,
    hint: "Grünes Eisen-Fabrikfenster mit 4-teiligem Strahlen-Fächer & Backstein-Rollschicht!",
    enHint: "Green iron factory window with 4-wedge sunburst fanlight & radial red-brick arch!",
    mount: "wall", defaults: { w: 24, h: 38, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Untere Zeilen", enPanes: "Lower Pane Rows",
    bedNote: "Liegt flach auf Z=0: Backstein-Rollschicht, grünes Eisenkreuz & Strahlenfächer drucken stützfrei!",
    enBed: "Lies flat on Z=0: radial brick arch header, green iron grid & sunburst fanlight print support-free!"
  },
  {
    id: "fabrik_stichbogentor_gruen", cat: "industrie",
    name: "Backstein-Fabriktor (Doppel)", enName: "Brick-Arch Double Mill Gate",
    hasGlass: false, hasArch: true, isDoor: true,
    hint: "Breites grünes Werks-Holztor mit 4 Eisen-Torbändern unter gemauerter Stichbogen-Rollschicht!",
    enHint: "Wide green double factory timber gate with 4 bolted strap hinges under a radial brick arch!",
    mount: "wall", defaults: { w: 42, h: 40, wall: 4.5, relief: 2.3, panes: 3, roofAngle: 42, arch: 22 },
    panesLabel: "Bretter-Feinheit", enPanes: "Plank Density",
    bedNote: "Liegt flach auf dem Rücken: gemauerte Klinker-Rollschicht, Torflügel & Eisenbänder drucken stützfrei!",
    enBed: "Lies flat on its back: radial brick arch, green timber leaves & strap hinges print support-free!"
  },
  {
    id: "fabrik_nebentuer_faecher", cat: "industrie",
    name: "Fabrik-Nebentür (Fächerlicht)", enName: "Mill Door w/ Sunburst Fanlight",
    hasGlass: true, hasArch: true, isDoor: true,
    hint: "Schmale grüne Fabrik-Personaltür mit 4-teiligem Fächer-Oberlicht & Backstein-Rundbogen!",
    enHint: "Narrow green panelled factory door crowned by a 4-wedge sunburst fanlight & brick arch!",
    mount: "wall", defaults: { w: 20, h: 42, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Fächer-Strahlen", enPanes: "Fanlight Rays",
    bedNote: "Liegt flach auf dem Rücken: Fächer-Oberlicht offen für Folie, Türblatt & Klinkerbogen stützfrei!",
    enBed: "Lies flat on its back: sunburst fanlight open for clear foil, door leaf & brick arch support-free!"
  },
  {
    id: "fabrikfenster_stichbogen", cat: "industrie",
    name: "Fabrikfenster (Gusseisen)", enName: "Cast-Iron Factory Window",
    hasGlass: true, hasArch: true,
    hint: "Englisches Backstein-Fabrikfenster mit flachem Stichbogen & feinem Eisenraster",
    enHint: "English brick-mill segmental arch window with fine iron grid & center hopper vent",
    mount: "wall", defaults: { w: 28, h: 36, wall: 4, relief: 2.2, panes: 4, roofAngle: 42, arch: 22 },
    panesLabel: "Eisenraster-Dichte", enPanes: "Iron Grid Density",
    bedNote: "Liegt flach auf dem Rücken: feines Gusseisen-Gitter & Kippflügel drucken sauber auf Z=0!",
    enBed: "Lies flat on its back: fine cast-iron muntins & center hopper frame print cleanly on Z=0!"
  },
  {
    id: "laderampe_tor", cat: "industrie",
    name: "Speicher-Ladeluke & Kran", enName: "Warehouse Hoist Door & Crane",
    hasGlass: false, hasArch: true,
    hint: "Englische Dock-/Speicherluke mit Eisenbändern & vorspringendem Kran-Galgen!",
    enHint: "English dock/warehouse loading doors with iron straps & projecting hoist beam!",
    mount: "wall", defaults: { w: 28, h: 44, wall: 4.5, relief: 2.8, panes: 2, roofAngle: 42, arch: 24 },
    panesLabel: "Querriegel", enPanes: "Iron Strap Rows",
    bedNote: "Liegt flach auf dem Rücken: der Kranbalken hat eine 45°-Stützstrebe und druckt stützfrei mit!",
    enBed: "Lies flat on its back: projecting crane beam uses a 45° knee brace to print without supports!"
  },
  {
    id: "industrietor_schiebe", cat: "industrie",
    name: "Industrie-Schiebetor (Stahl)", enName: "Steel Sliding Factory Door",
    hasGlass: true,
    hint: "Schweres Hallen-Rolltor an oberer Laufschiene mit Laufrollen & Sichtfenster",
    enHint: "Heavy industrial roller door on overhead steel track with trolleys & vision strip",
    mount: "wall", defaults: { w: 42, h: 42, wall: 4.5, relief: 2.4, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Fenster-Felder", enPanes: "Window Bays",
    bedNote: "Liegt flach auf dem Rücken: Laufschiene, Rollen, Stahl-Kreuzstreben & Fenster drucken stützfrei!",
    enBed: "Lies flat on its back: overhead rail, rollers, steel X-bracing & window band print support-free!"
  },
  {
    id: "sheddach_oberlicht", cat: "industrie",
    name: "Fabrik-Dachoberlicht (Shed)", enName: "Sawtooth Factory Skylight",
    hasGlass: true,
    hint: "Industrie-Dachreiter mit langem Sprossenfensterband für Werkhallen & Lokschuppen",
    enHint: "Industrial roof monitor with long multi-pane window band for mills & engine sheds",
    mount: "roof", defaults: { w: 44, h: 20, wall: 3.5, relief: 2.0, panes: 4, roofAngle: 35, arch: 50 },
    panesLabel: "Fensterfelder", enPanes: "Window Bays",
    bedNote: "Liegt mit der ebenen Dach-Schnittfläche auf dem Druckbett – keine Stützen nötig!",
    enBed: "Rests flat on its angled roof-cut sole on the build plate — no supports required!"
  },
  {
    id: "fabrikschlot", cat: "industrie",
    name: "Industrie-Schlot (Qualm!)", enName: "Industrial Smokestack (Hollow)",
    hasGlass: false, isChimney: true,
    hint: "Hoher quadratisch-achteckiger Fabrik-Backsteinschlot mit Qualmgenerator-Rohr!",
    enHint: "Tall square-pedestal brick factory chimney stack with through-bore for smoke units!",
    mount: "roof", defaults: { w: 18, h: 48, wall: 3.5, relief: 2.2, panes: 2, roofAngle: 35, arch: 50 },
    panesLabel: "Zierringe", enPanes: "Trim Bands",
    bedNote: "Steht kopfüber auf dem verbreiterten Schlotkopf: das Qualm-Rohr druckt senkrecht ohne Stützen!",
    enBed: "Prints upside-down on its flared crown: the vertical smoke bore prints cleanly without supports!"
  },

  // --- OLD WEST / USA FRONTIER (4) ---
  {
    id: "saloon_schwingtuer", cat: "western",
    name: "Western-Saloon-Schwingtür", enName: "Western Saloon Batwing Doors",
    hasGlass: false,
    hint: "Halbhohe zweiflügelige Batwing-Pendeltüren mit Schwungbogen & Holzlamellen!",
    enHint: "Half-height swinging saloon doors with curved top profile, louvers & spring hinges!",
    mount: "wall", defaults: { w: 30, h: 44, wall: 4, relief: 2.4, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Lamellen-Dichte", enPanes: "Louver Density",
    bedNote: "Liegt flach auf dem Rücken: dezente Schwellen-/Kopfbrücke hält Rahmen & beide Schwingflügel zusammen!",
    enBed: "Lies flat on its back: threshold & header tie frame and both swinging leaves into one solid piece!"
  },
  {
    id: "western_falsefront", cat: "western",
    name: "Western-Fassade („Saloon“)", enName: "Western False-Front Facade",
    hasGlass: true, hasSign: true, defaultText: "SALOON",
    hint: "Hohe US-Bretter-Blendfassade mit getrepptem Giebel, 3D-Schild, Vordach & Fenstern",
    enHint: "Stepped timber pioneer boomtown front with raised 3D sign, porch awning & windows",
    mount: "wall", defaults: { w: 58, h: 56, wall: 4, relief: 2.8, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Fenster-Teilung", enPanes: "Window Divisions",
    bedNote: "Liegt flach auf dem Rücken: Bretterfugen, Vordach, Fenster & 3D-Schildtext drucken ohne Stützen!",
    enBed: "Lies flat on its back: board-and-batten wall, braced awning, windows & 3D sign print support-free!"
  },
  {
    id: "western_verandatuere", cat: "western",
    name: "Western-Tür mit Vordach", enName: "Western Veranda Door & Canopy",
    hasGlass: true,
    hint: "Amerikanische Pionier-Doppeltür mit hohen Glasfeldern & Schindel-Sonnendach",
    enHint: "Frontier double entrance door with tall glazed upper panels & timber sun canopy",
    mount: "wall", defaults: { w: 28, h: 46, wall: 4, relief: 2.8, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Türglas-Sprossen", enPanes: "Door Glass Panes",
    bedNote: "Liegt flach auf dem Rücken: das schräge Western-Vordach auf Knaggen druckt stützfrei mit!",
    enBed: "Lies flat on its back: sloped timber canopy on 45° brackets prints without supports!"
  },
  {
    id: "western_sprossenfenster", cat: "western",
    name: "Western-Holzfenster", enName: "Western Pediment Sash Window",
    hasGlass: true,
    hint: "Schmales hohes Pionierstadt-Fenster mit gezimmertem spitzen Dreiecks-Holzsturz",
    enHint: "Tall frontier timber sash window crowned with a triangular carpenter pediment",
    mount: "wall", defaults: { w: 20, h: 34, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf dem glatten Rücken – Steine/Bretter schmiegen sich exakt an den Dreiecks-Sturz!",
    enBed: "Lies flat on its smooth back — wall stones or siding trim cleanly around the peaked pediment!"
  },

  // --- GOTHIC, CATHEDRAL & GARGOYLES (5) ---
  {
    id: "wasserspeier_konsole", cat: "gotik",
    name: "Gotischer Wasserspeier", enName: "Gothic Dragon Gargoyle",
    hasGlass: false,
    hint: "Geflügelter Drachen-Speier mit Wasserrinne auf abgetreppter 45°-Steinkonsole!",
    enHint: "Winged dragon waterspout with open jaws & spout on a stepped 45° stone corbel!",
    mount: "wall", defaults: { w: 16, h: 28, wall: 4, relief: 4.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Flügel-Zacken", enPanes: "Wing Ridges",
    bedNote: "Liegt mit der flachen Wandplatte auf Z=0: Konsole, Schwingen, Hörner & Maul wachsen stützfrei hoch!",
    enBed: "Rests on its flat wall shield at Z=0: stepped corbel, folded wings, horns & jaws grow support-free!"
  },
  {
    id: "gotik_portal_wimperg", cat: "gotik",
    name: "Gotisches Wimperg-Portal", enName: "Gothic Gabled Portal",
    hasGlass: false, hasArch: true,
    hint: "Stufenportal mit steilem Ziergiebel (Wimperg), seitlichen Fialen & Beschlagtür!",
    enHint: "Stepped arch portal with steep crocketed gable, side pinnacles & iron-strapped oak door!",
    mount: "wall", defaults: { w: 34, h: 54, wall: 5, relief: 3.0, panes: 3, roofAngle: 42, arch: 86 },
    panesLabel: "Planken-Teilung", enPanes: "Plank Divisions",
    bedNote: "Liegt flach auf dem Rücken: Mauerwerk folgt exakt den Fialen-Türmchen & dem steilen Wimperg!",
    enBed: "Lies flat on its back: masonry cuts cleanly around the side pinnacles & steep Gothic gable!"
  },
  {
    id: "spitzbogenfenster", cat: "gotik",
    name: "Gotisches Maßwerkfenster", enName: "Gothic Tracery Lancet Window",
    hasGlass: true, hasArch: true,
    hint: "Ohne Sturz: der Spitzbogen selbst ist der äußere Rand – innen spitze Lanzetten & Maßwerkring!",
    enHint: "No lintel: the pointed arch itself forms the outer edge — twin pointed lancets & oculus inside!",
    mount: "wall", defaults: { w: 24, h: 44, wall: 4.5, relief: 2.4, panes: 2, roofAngle: 42, arch: 88 },
    panesLabel: "Maßwerk-Stufe (0=leer)", enPanes: "Tracery Detail (0=Open)",
    bedNote: "Liegt flach auf Z=0: reiner Spitzbogen-Außenrand ohne Sturz – Ziegel schmiegen sich direkt an den Bogen!",
    enBed: "Lies flat on Z=0: pure pointed-arch outer silhouette without lintel — bricks hug the arch directly!"
  },
  {
    id: "gotik_zwillingslanzette", cat: "gotik",
    name: "Gotik-Zwillingsbogen (ohne Sturz)", enName: "Gothic Twin-Lancet (No Lintel)",
    hasGlass: true, hasArch: true,
    hint: "Zwei gekoppelte Spitzbögen ohne Fenstersturz – die Bögen bilden direkt die obere Außenkante!",
    enHint: "Coupled twin pointed arches with zero lintel — the two arches form the exact outer top border!",
    mount: "wall", defaults: { w: 34, h: 42, wall: 4.5, relief: 2.5, panes: 1, roofAngle: 42, arch: 88 },
    panesLabel: "Innen-Lanzetten", enPanes: "Inner Sub-Lancets",
    bedNote: "Liegt flach auf Z=0: das Mauerwerk greift von oben exakt in den Zwickel zwischen beiden Spitzbögen!",
    enBed: "Lies flat on Z=0: brickwork cuts cleanly right down into the V-valley between both pointed arches!"
  },
  {
    id: "gotik_rosette", cat: "gotik",
    name: "Gotische Kathedralen-Rosette", enName: "Gothic Cathedral Rose Window",
    hasGlass: true,
    hint: "Großes rundes Maßwerk-Radfenster mit Innenring, Speichen & Außenpass-Kranz",
    enHint: "Circular wheel-tracery rose window with central hub, radiating spokes & stone ring",
    mount: "wall", defaults: { w: 30, h: 30, wall: 4.5, relief: 2.5, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Speichen-Stufe", enPanes: "Spoke Multiplier",
    bedNote: "Liegt flach auf dem Rücken: alle Maßwerk-Ringe und Speichen liegen bündig auf Z=0!",
    enBed: "Lies flat on its back: all tracery rings and radiating spokes sit flush on Z=0!"
  },
  {
    id: "schiessscharte", cat: "gotik",
    name: "Burg-Schießscharte (Kreuz)", enName: "Castle Cross Arrow-Slit",
    hasGlass: true,
    hint: "Mittelalterliche Kreuz-Schießscharte mit kräftigen Bossen-Gewändesteinen",
    enHint: "Medieval fortress cross embrasure framed by alternating rusticated quoins",
    mount: "wall", defaults: { w: 16, h: 30, wall: 4.5, relief: 2.4, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Quader-Stufen", enPanes: "Quoin Courses",
    bedNote: "Liegt flach auf dem Rücken – die Steine an der Burgmauer verzahnen sich mit den Eckquadern!",
    enBed: "Lies flat on its back — surrounding castle bricks interlock tightly with the stepped quoins!"
  },

  // --- HISTORIC SIGNS & HANGING BRACKETS (4) ---
  {
    id: "nasenschild_wappen", cat: "schilder",
    name: "Aushängeschild „Wappen“", enName: "Heraldic Shield Hanging Sign",
    hasGlass: false, hasSign: true, defaultText: "INN",
    hint: "Schmiedeeiserner Ausleger-Arm mit Spiralen & hängendem Wappenschild (wie Foto 3!)",
    enHint: "Wrought-iron scroll bracket arm with hanging shield sign & custom 3D text!",
    mount: "wallSign", widthLabel: "Ausladung nach vorn", enWidth: "Bracket Projection",
    defaults: { w: 26, h: 28, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Zier-Schnörkel", enPanes: "Scrollwork Rings",
    bedNote: "Liegt zum Drucken um 90° flach auf der Seite: Eisenarm, Wappen & 3D-Schrift brauchen 0 Stützen!",
    enBed: "Rotates 90° flat onto its side on the print bed: iron arm, shield & 3D text need zero supports!"
  },
  {
    id: "nasenschild_zunft", cat: "schilder",
    name: "Gasthaus-Ausleger („Tavern“)", enName: "Tavern Bracket Sign",
    hasGlass: false, hasSign: true, defaultText: "TAVERN",
    hint: "Geschwungene Wirtshaustafel am schmiedeeisernen Galgenarm (wie „Shambles Tavern“!)",
    enHint: "Arched old-town inn sign suspended from a wrought-iron gallows arm (Shambles style!)",
    mount: "wallSign", widthLabel: "Ausladung nach vorn", enWidth: "Bracket Projection",
    defaults: { w: 30, h: 28, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Zier-Bögen", enPanes: "Scrollwork Rings",
    bedNote: "Liegt flach auf der Seite: komplettes Wirtshausschild samt Ringen & 3D-Text druckt ohne Stützen!",
    enBed: "Lies flat on its side: entire wrought-iron bracket, tavern board & 3D lettering print support-free!"
  },
  {
    id: "western_haengeschild", cat: "schilder",
    name: "Western-Holzgalgen-Schild", enName: "Western Timber Gallows Sign",
    hasGlass: false, hasSign: true, defaultText: "SALOON",
    hint: "Gezimmerter Holzbalken-Ausleger mit 45°-Strebe & gehängtem Bretterschild",
    enHint: "Heavy timber post-and-brace bracket arm with hanging plank sign & 3D text",
    mount: "wallSign", widthLabel: "Ausladung nach vorn", enWidth: "Bracket Projection",
    defaults: { w: 30, h: 26, wall: 4, relief: 2.4, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Planken-Fugen", enPanes: "Plank Detail",
    bedNote: "Liegt flach auf der Seite auf dem Druckbett – an der Hauswand bleibt eine kleine Klebemulde frei!",
    enBed: "Lies flat on its side on Z=0 — leaves a neat narrow mounting pocket in the brick wall!"
  },
  {
    id: "fassadenschild_band", cat: "schilder",
    name: "Fassaden-Ladenschild (flach)", enName: "Framed Fascia Shop Sign",
    hasGlass: false, hasSign: true, defaultText: "BAKER",
    hint: "Gerahmte Ladentafel mit Eckrosetten & Wunschtext (wie „BOOKS / BAKER / KIMPTON“!)",
    enHint: "Flat moulded wall signboard with corner rosettes, drip cap & raised 3D lettering",
    mount: "wall", defaults: { w: 38, h: 13, wall: 4, relief: 2.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Zier-Nieten", enPanes: "Corner Rosettes",
    bedNote: "Liegt flach auf dem Rücken: ideal für 2-farbigen Druck per Farbwechsel auf den erhabenen Buchstaben!",
    enBed: "Lies flat on its back: ideal for easy 2-color filament swaps on the raised 3D letters!"
  },

  // --- CLASSIC WINDOWS, DOORS & BAYS (9) ---
  {
    id: "rundbogenfenster", cat: "klassisch",
    name: "Bogenfenster (einstellbar)", enName: "Adjustable Arch Window",
    hasGlass: true, hasArch: true,
    hint: "Bogen von flach bis spitz regelbar – Steine schmiegen sich rundum exakt an!",
    enHint: "Arch morphs smoothly from flat to pointed — bricks trim cleanly around keystone & sill!",
    mount: "wall", defaults: { w: 24, h: 34, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf dem Rücken: Rahmen & Fächersprossen bündig auf Z=0 zum Folie-Aufkleben!",
    enBed: "Lies flat on its back: frame & radial fanlight bars sit flush on Z=0 for glazing foil!"
  },
  {
    id: "sprossenfenster_laeden", cat: "klassisch",
    name: "Fenster mit Klappläden", enName: "Window with Louvered Shutters",
    hasGlass: true,
    hint: "Kreuzsprossen, seitliche Lamellen-Läden & schräge Fensterbank",
    enHint: "Cross muntins, hinged side louvered shutters & sloped stone windowsill",
    mount: "wall", defaults: { w: 22, h: 28, wall: 4, relief: 2.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen-Reihen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf dem Rücken: Rahmen, Sprossen & beide Klappläden drucken ohne Stützen!",
    enBed: "Lies flat on its back: frame, muntins & both louvered shutters print in one piece without supports!"
  },
  {
    id: "blumenkastenfenster", cat: "klassisch",
    name: "Fenster mit Blumenkasten", enName: "Window with Flower Box",
    hasGlass: true,
    hint: "Steine greifen unter dem Blumenkasten exakt bis an beide Stützkonsolen!",
    enHint: "Bricks tuck neatly underneath the flower box right up to both support corbels!",
    mount: "wall", defaults: { w: 26, h: 30, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Muntin Rows",
    bedNote: "Liegt flach auf dem Rücken: offene Sprossen + Blumenkasten drucken in einem Stück stützfrei!",
    enBed: "Lies flat on its back: open muntins & projecting planter box print together support-free!"
  },
  {
    id: "rundfenster", cat: "klassisch",
    name: "Rundfenster (Bullauge)", enName: "Round Bullseye Window",
    hasGlass: true,
    hint: "Kreisrund ausgeschnittene Ziegel + Ausklinkung an allen 4 Ziersteinen!",
    enHint: "Circular brick cutout with exact notches around all four compass keystones!",
    mount: "wall", defaults: { w: 24, h: 24, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Radspeichen", enPanes: "Wheel Spokes",
    bedNote: "Liegt flach auf dem Rücken: Speichen & Mittelring liegen bündig auf Z=0!",
    enBed: "Lies flat on its back: spokes & hub ring sit flush on Z=0!"
  },
  {
    id: "rundbogentuer", cat: "klassisch",
    name: "Naturstein-Bogentür", enName: "Stone-Quoined Arch Door",
    hasGlass: false, hasArch: true,
    hint: "Bossensteine verzahnen sich ins Mauerwerk – Bogen von flach bis spitz einstellbar!",
    enHint: "Toothed stone quoins interlock into the brickwork — arch adjustable flat to pointed!",
    mount: "wall", defaults: { w: 28, h: 46, wall: 5, relief: 2.6, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Planken-Teilung", enPanes: "Plank Divisions",
    bedNote: "Liegt flach auf dem Rücken: Steinbogen, Holzplanken & Eisenbänder drucken stützfrei!",
    enBed: "Lies flat on its back: stone arch ring, timber planks & iron hinges print support-free!"
  },
  {
    id: "oberlichttuer", cat: "klassisch",
    name: "Haustür mit Oberlicht", enName: "Panelled Door with Transom",
    hasGlass: true,
    hint: "Offenes Sprossen-Oberlicht (für Folie!) über zweigeteilter Füllungstür",
    enHint: "Open glazed fanlight/transom (ready for clear foil!) above a two-panel entrance door",
    mount: "wall", defaults: { w: 25, h: 48, wall: 4, relief: 2.2, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Oberlicht-Sprossen", enPanes: "Transom Panes",
    bedNote: "Liegt flach auf dem Rücken: Oberlicht offen für Folie/Papier, Türblatt massiv!",
    enBed: "Lies flat on its back: transom open for glazing foil while the lower door leaf stays solid!"
  },
  {
    id: "kassettentuer", cat: "klassisch",
    name: "Kassettentür", enName: "Classic Four-Panel Door",
    hasGlass: false,
    hint: "Zarge, Schwelle, 4 Kassetten, Drücker & überstehendes Sturzgesims",
    enHint: "Moulded casing, threshold, raised panels, lever handle & projecting cornice hood",
    mount: "wall", defaults: { w: 24, h: 44, wall: 4, relief: 2.2, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Kassetten-Reihen", enPanes: "Panel Rows",
    bedNote: "Liegt flach auf dem Rücken: Kassetten, Zarge und Türgriff drucken ohne Stützen!",
    enBed: "Lies flat on its back: raised panels, frame and handle print cleanly without supports!"
  },
  {
    id: "scheunentor", cat: "klassisch",
    name: "Scheunen- & Werkstatttor", enName: "Double Barn / Coach-House Door",
    hasGlass: false,
    hint: "Doppeltor mit Z-Fachwerkstreben & langen eisernen Torbändern",
    enHint: "Wide double timber doors with Z-bracing & long wrought-iron strap hinges",
    mount: "wall", defaults: { w: 44, h: 44, wall: 4.5, relief: 2.4, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Querriegel", enPanes: "Horizontal Ledgers",
    bedNote: "Liegt flach auf dem Rücken: Z-Streben & Eisenbänder drucken 100 % stützfrei!",
    enBed: "Lies flat on its back: Z-braces & strap hinges print 100% support-free!"
  },
  {
    id: "erker", cat: "klassisch",
    name: "Dreiseitiger Fassaden-Erker", enName: "Three-Sided Angled Bay Window",
    hasGlass: true,
    hint: "Mauerwerk schmiegt sich schräg an den 45°-Konsolenfuß & das Walmdach!",
    enHint: "Brickwork follows the 45° corbelled base and pitched hip roof cleanly!",
    mount: "wall", defaults: { w: 34, h: 42, wall: 4, relief: 3.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Muntin Rows",
    bedNote: "Liegt mit der glatten Rückwand auf Z=0: alle 3 offenen Fensterseiten wachsen stützfrei hoch!",
    enBed: "Rests on its flat rear mounting plane at Z=0: all 3 open window faces grow upward support-free!"
  },

  // --- ROOF DORMERS & CHIMNEYS (5) ---
  {
    id: "satteldachgaube", cat: "dach",
    name: "Satteldachgaube", enName: "Gable Roof Dormer",
    hasGlass: true,
    hint: "Dachziegel folgen schräg genau der Gaubenkehle – Fenster offen oder voll",
    enHint: "Roof tiles trim diagonally along the dormer valley — window open or solid",
    mount: "roof", defaults: { w: 26, h: 28, wall: 3.5, relief: 2.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Fenstersprossen", enPanes: "Window Muntins",
    bedNote: "Liegt mit der ebenen Dach-Schnittfläche auf dem Druckbett – druckt ohne Stützen!",
    enBed: "Rests flat on its angled roof-cut sole on the print bed — zero supports needed!"
  },
  {
    id: "spitzgaube", cat: "dach",
    name: "Spitzgaube (Dreieck)", enName: "Peaked Triangle Dormer",
    hasGlass: true,
    hint: "Dachziegel werden diagonal entlang der dreieckigen Gaube angeschnitten!",
    enHint: "Roof tiles slice cleanly along the steep triangular dormer cheeks!",
    mount: "roof", defaults: { w: 26, h: 28, wall: 3.5, relief: 2.0, panes: 1, roofAngle: 44, arch: 50 },
    panesLabel: "Fenster-Teilung", enPanes: "Window Divisions",
    bedNote: "Liegt auf der ebenen Dach-Schnittfläche: dreieckige Klebetasche im Ziegeldach passt exakt!",
    enBed: "Rests flat on its roof-cut sole: matches the triangular tile pocket on the roof!"
  },
  {
    id: "rundgaube", cat: "dach",
    name: "Bogen-/Tonnengaube", enName: "Barrel / Arched Roof Dormer",
    hasGlass: true, hasArch: true,
    hint: "Dachwölbung von flach bis spitz einstellbar – Ziegel schmiegen sich im Bogen an!",
    enHint: "Vaulted dormer roof morphs from flat to pointed — roof tiles curve around it!",
    mount: "roof", defaults: { w: 26, h: 26, wall: 3.5, relief: 2.0, panes: 2, roofAngle: 42, arch: 50 },
    panesLabel: "Sprossen", enPanes: "Window Muntins",
    bedNote: "Liegt mit der ebenen Dach-Klebefläche auf dem Druckbett – stützfrei!",
    enBed: "Rests flat on its angled roof-cut sole on the print bed — support-free!"
  },
  {
    id: "schleppgaube", cat: "dach",
    name: "Schleppgaube", enName: "Shed Roof Dormer",
    hasGlass: true,
    hint: "Breite Gaube mit geschlepptem Pultdach & passgenauem Dachziegel-Ausschnitt",
    enHint: "Wide shed dormer with shallow roof slope & exact roof-tile pocket",
    mount: "roof", defaults: { w: 36, h: 22, wall: 3.5, relief: 1.8, panes: 3, roofAngle: 42, arch: 50 },
    panesLabel: "Fensterfelder", enPanes: "Window Bays",
    bedNote: "Liegt auf der ebenen Dach-Klebefläche auf dem Druckbett – keine Stützen nötig!",
    enBed: "Rests flat on its angled roof-cut sole on the print bed — no supports required!"
  },
  {
    id: "schornstein", cat: "dach",
    name: "Dach-Schornstein (Qualm!)", enName: "Roof Chimney (Smoke-Ready!)",
    hasGlass: false, isChimney: true,
    hint: "Durchgehend hohl (Ø wählbar) für Dampf-/Qualmgenerator inkl. Dachbohrung!",
    enHint: "Full vertical through-bore (selectable Ø) for model smoke generators + roof hole!",
    mount: "roof", defaults: { w: 17, h: 28, wall: 3.5, relief: 1.8, panes: 1, roofAngle: 42, arch: 50 },
    panesLabel: "Zier-Rauchzüge (massiv)", enPanes: "Flue Pots (when solid)",
    bedNote: "Steht kopfüber auf dem flachen Kaminkopf: das senkrechte Qualm-Rohr druckt ohne jede Stütze!",
    enBed: "Prints upside-down on its flat chimney cap: vertical smoke bore prints without supports!"
  }
];

export const COL = {
  frame:       [0.91, 0.85, 0.74],
  trim:        [0.81, 0.73, 0.61],
  stone:       [0.74, 0.71, 0.66],
  leaf:        [0.62, 0.43, 0.28],
  panel:       [0.49, 0.33, 0.21],
  glass:       [0.46, 0.65, 0.80],
  metal:       [0.26, 0.29, 0.34],
  gold:        [0.90, 0.73, 0.32],
  roof:        [0.74, 0.34, 0.26],
  klinker:     [0.67, 0.24, 0.19],
  klinkerDark: [0.55, 0.19, 0.16],
  greenIron:   [0.20, 0.43, 0.27],
  greenDark:   [0.15, 0.34, 0.21],
  shutter:     [0.65, 0.71, 0.64],
  shopDark:    [0.31, 0.30, 0.26],
  oak:         [0.80, 0.57, 0.27],
  oakDark:     [0.68, 0.47, 0.21],
  honeyStone:  [0.84, 0.77, 0.63],
  thatch:      [0.69, 0.58, 0.39],
  plant:       [0.40, 0.64, 0.36],
  wallSmooth:  [0.79, 0.81, 0.84],
  brickA:      [0.71, 0.38, 0.30],
  brickB:      [0.63, 0.33, 0.26],
  tileA:       [0.58, 0.34, 0.29],
  tileB:       [0.51, 0.29, 0.25],
  hole:        [0.98, 0.52, 0.16],
  foil:        [0.76, 0.91, 0.99]
} as const;

// =========================================================================
// 2. 3D VECTOR BLOCK LETTERING (for historic signs, such as a saloon, tavern or baker).
// =========================================================================
const GLYPHS = {
  A: ["0026","2640","0.723.32"], B: ["0006","0636","3645","4533","0333","3342","4230","3000"],
  C: ["4130","3010","1001","0105","0516","1636","3645"], D: ["0006","062.86","2.8644.5","44.541.5","41.52.80","2.8000"],
  E: ["4000","0006","0646","033.23"], F: ["0006","0646","033.23"],
  G: ["4536","3616","1605","0501","0110","103.50","3.5041","4143","432.23"], H: ["0006","4046","0343"],
  I: ["1030","2026","1636"], J: ["0110","1030","3041","4146","2646"],
  K: ["0006","460.53","1.23.540"], L: ["0600","0040"],
  M: ["0006","0623","2346","4640"], N: ["0006","0640","4046"],
  O: ["1030","3041","4145","4536","3616","1605","0501","0110"],
  P: ["0006","0636","3645","4544","4433","3303"], Q: ["1030","3041","4145","4536","3616","1605","0501","0110","2.5240"],
  R: ["0006","0636","3645","4544","4433","3303","2.2340"],
  S: ["0110","1030","3041","4142.5","42.503.5","03.505","0516","1636","3645"],
  T: ["0646","2026"], U: ["0601","0110","1030","3041","4146"],
  V: ["0620","2046"], W: ["0610","1023.5","23.530","3046"],
  X: ["0046","0640"], Y: ["0623","4623","2320"], Z: ["0646","4600","0040"],
  "0": ["1030","3041","4145","4536","3616","1605","0501","0110"],
  "1": ["1526","2620","1030"], "2": ["0516","1636","3645","4500","0040"],
  "3": ["0516","1636","3644.5","44.523","2341.5","41.530","3010","1001"],
  "4": ["3036","3602","0242"], "5": ["4606","0603","0333","3342","4230","3000"],
  "6": ["3616","1604","0401","0110","1030","3041","4142.5","42.533.2","33.203.2"],
  "7": ["0646","461.50"], "8": ["1030","3041","4142.5","42.513.5","13.505","0516","1636","3645","4533.5","13.502.5","02.501","0110"],
  "9": ["1030","3042","4245","4536","3616","1605","0503.5","03.53.83.5"],
  "-": ["0.833.23"], ".": ["1.702.30","1.70.42.30.4"], "&": ["4004.5","04.51.56","1.5635","3501.5","01.51.50","1.5042.5"],
  "Ä": ["0026","2640","0.823.22","16.817.3","36.837.3"],
  "Ö": ["1030","3041","4145","4536","3616","1605","0501","0110","16.817.3","36.837.3"],
  "Ü": ["0601","0110","1030","3041","4146","16.817.3","36.837.3"]
};

function parseStroke(seg: string): number[] | null {
  // Reads four coordinates from a compact format such as "0026", "0.723.32" or "16.817.3".
  const tokens: number[] = [];
  let i = 0;
  while (i < seg.length) {
    if (seg[i + 1] === ".") {
      tokens.push(parseFloat(seg.slice(i, i + 3)));
      i += 3;
    } else {
      tokens.push(parseFloat(seg[i]));
      i += 1;
    }
  }
  return tokens.length >= 4 ? tokens : null;
}

// Extrudes 3D block lettering in XY (z0..z1), or for hanging signs in the (z, y) plane between sidePlaneX: readable on
// the +X side, or with fromBack on the -X side (the back of a sign with text on both sides).
function addText3D(mb: MeshBuilder, rawText: string, cx: number, cy: number, maxW: number, capH: number, z0: number, z1: number, color: Color, sidePlaneX: [number, number] | null = null, fromBack = false) {
  const txt = String(rawText || "").toUpperCase().trim();
  if (!txt) return;
  const chars = [...txt];
  const unitW = 4.0, gapU = 1.35;
  const totalU = chars.length * unitW + Math.max(0, chars.length - 1) * gapU;
  const scaleX = Math.min(capH / 6.0, maxW / Math.max(1, totalU));
  const scaleY = Math.min(capH / 6.0, scaleX * 1.28);
  const drawW = totalU * scaleX;
  // Seen from +X the text runs towards -z, seen from -X towards +z.
  const dir = sidePlaneX === null || fromBack ? 1 : -1;
  const startX = cx - dir * drawW * 0.5;
  const baseY = cy - 3.0 * scaleY;
  const strokeR = Math.max(0.24, Math.min(scaleX, scaleY) * 0.42);

  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    const strokes = (GLYPHS as Record<string, string[]>)[ch];
    if (!strokes) continue;
    const ox = startX + dir * idx * (unitW + gapU) * scaleX;
    for (const s of strokes) {
      const c = parseStroke(s);
      if (!c) continue;
      const ax = ox + dir * c[0] * scaleX, ay = baseY + c[1] * scaleY;
      const bx = ox + dir * c[2] * scaleX, by = baseY + c[3] * scaleY;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const tx = (dx / len) * strokeR * 0.45, ty = (dy / len) * strokeR * 0.45;
      const nx = (-dy / len) * strokeR, ny = (dx / len) * strokeR;
      const poly: Loop = [
        [ax - tx - nx, ay - ty - ny],
        [bx + tx - nx, by + ty - ny],
        [bx + tx + nx, by + ty + ny],
        [ax - tx + nx, ay - ty + ny]
      ];
      if (sidePlaneX === null) {
        mb.addExtrudedZ(poly, z0, z1, color, true, 0.99);
      } else {
        // For hanging signs that stand out sideways (+X view and print bed): poly lies in (z, y) and is extruded along X.
        mb.addExtrudedX(poly, sidePlaneX[0], sidePlaneX[1], color, true, false);
      }
    }
  }
}

// =========================================================================
// 3. EXACT 2D POLYGON GEOMETRY AND VARIABLE ARCH GENERATOR
// =========================================================================
export function polyAreaSigned2D(pts: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return a * 0.5;
}

export function ensureCCW2D(pts: readonly Pt[]): Loop {
  const clean: Loop = [];
  for (const p of pts) {
    if (!clean.length || Math.hypot(p[0] - clean[clean.length - 1][0], p[1] - clean[clean.length - 1][1]) > 1e-4) {
      clean.push([p[0], p[1]]);
    }
  }
  if (clean.length > 1 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) <= 1e-4) clean.pop();
  if (polyAreaSigned2D(clean) < 0) clean.reverse();
  return clean;
}

export function expandConvex2D(rawPts: readonly Pt[], delta: number): Obstacle | null {
  const pts = ensureCCW2D(rawPts), n = pts.length;
  if (n < 3) return null;
  const norms: Pt[] = [], tangs: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    tangs.push([dx / len, dy / len]);
    norms.push([dy / len, -dx / len]);
  }
  let out = pts;
  if (delta > 1e-4) {
    out = [];
    for (let i = 0; i < n; i++) {
      const v = pts[i], np = norms[(i + n - 1) % n], nc = norms[i], tp = tangs[(i + n - 1) % n], tc = tangs[i];
      const denom = 1 + np[0] * nc[0] + np[1] * nc[1];
      if (denom > 0.62) out.push([v[0] + (delta * (np[0] + nc[0])) / denom, v[1] + (delta * (np[1] + nc[1])) / denom]);
      else {
        out.push([v[0] + delta * (np[0] + 0.55 * tp[0]), v[1] + delta * (np[1] + 0.55 * tp[1])]);
        out.push([v[0] + delta * (nc[0] - 0.55 * tc[0]), v[1] + delta * (nc[1] - 0.55 * tc[1])]);
      }
    }
    out = ensureCCW2D(out);
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const edges: ObstacleEdge[] = [], m = out.length;
  for (let i = 0; i < m; i++) {
    const a = out[i], b = out[(i + 1) % m];
    if (a[0] < minX) minX = a[0]; if (a[0] > maxX) maxX = a[0];
    if (a[1] < minY) minY = a[1]; if (a[1] > maxY) maxY = a[1];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    edges.push([a[0], a[1], dy / len, -dx / len]);
  }
  return { pts: out, edges, minX, maxX, minY, maxY };
}

function clipHalfPlane2D(poly: readonly Pt[], ox: number, oy: number, nx: number, ny: number, keepPos: boolean): Loop {
  const out: Loop = [], s = keepPos ? 1 : -1, n = poly.length;
  for (let i = 0; i < n; i++) {
    const A = poly[i], B = poly[(i + 1) % n];
    const dA = ((A[0] - ox) * nx + (A[1] - oy) * ny) * s;
    const dB = ((B[0] - ox) * nx + (B[1] - oy) * ny) * s;
    if (dA >= -1e-6) out.push(A);
    if ((dA > 1e-6 && dB < -1e-6) || (dA < -1e-6 && dB > 1e-6)) {
      const t = dA / (dA - dB);
      out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
  }
  return out;
}

export function subtractObstacles2D(brickPoly: readonly Pt[], obstacles: readonly (Obstacle | null)[]): Loop[] {
  let frags: Loop[] = [brickPoly.map((p) => [p[0], p[1]] as Pt)];
  for (const obs of obstacles) {
    if (!obs) continue;
    const next: Loop[] = [];
    for (const frag of frags) {
      let fMinX = Infinity, fMaxX = -Infinity, fMinY = Infinity, fMaxY = -Infinity;
      for (const p of frag) {
        if (p[0] < fMinX) fMinX = p[0]; if (p[0] > fMaxX) fMaxX = p[0];
        if (p[1] < fMinY) fMinY = p[1]; if (p[1] > fMaxY) fMaxY = p[1];
      }
      if (fMaxX <= obs.minX + 1e-4 || fMinX >= obs.maxX - 1e-4 || fMaxY <= obs.minY + 1e-4 || fMinY >= obs.maxY - 1e-4) {
        next.push(frag);
        continue;
      }
      let rem: Loop | null = frag;
      const pieces: Loop[] = [];
      for (const [ox, oy, nx, ny] of obs.edges) {
        const outside = clipHalfPlane2D(rem!, ox, oy, nx, ny, true);
        const inside = clipHalfPlane2D(rem!, ox, oy, nx, ny, false);
        if (inside.length < 3 || polyAreaSigned2D(inside) < 1e-3) { pieces.push(rem); rem = null; break; }
        if (outside.length >= 3 && polyAreaSigned2D(outside) > 1e-3) pieces.push(outside);
        rem = inside;
      }
      for (const pc of pieces) next.push(pc);
    }
    frags = next;
    if (!frags.length) break;
  }
  return frags;
}

export function pointInAnyObstacle(px: number, py: number, obstacles: readonly (Obstacle | null)[]): boolean {
  for (const obs of obstacles) {
    if (!obs || px < obs.minX - 1e-3 || px > obs.maxX + 1e-3 || py < obs.minY - 1e-3 || py > obs.maxY + 1e-3) continue;
    let inside = true;
    for (const [ox, oy, nx, ny] of obs.edges) {
      if ((px - ox) * nx + (py - oy) * ny > 1e-3) { inside = false; break; }
    }
    if (inside) return true;
  }
  return false;
}

// Continuous arch generator: archPct 12..50 runs from a flat segmental arch to a round arch, 50..100 from a Tudor arch to a steep Gothic pointed arch.
export function variableArchSpec(cx: number, hw: number, y0: number, H: number, archPct = 50): ArchSpec {
  const avail = Math.max(3.0, H - y0);
  const s = Math.max(0.10, Math.min(1.0, archPct / 100));
  if (s <= 0.505 || avail - 1.5 < hw * 1.02) {
    const t = Math.min(1.0, s / 0.50);
    const rise = Math.max(1.2, Math.min(hw * t, avail * 0.68));
    const ySpring = H - rise;
    const R = (hw * hw + rise * rise) / (2 * rise);
    const halfAng = Math.atan2(hw, Math.max(0, R - rise));
    return { mode: "seg", cx, hw, y0, H, rise, ySpring, R, halfAng, c: 0, apexAng: 0 };
  }
  const u = (s - 0.50) / 0.50;
  const rise = Math.min(avail - 1.5, Math.max(hw * 1.02, hw * (1.0 + 0.92 * u)));
  const ySpring = H - rise;
  const c = Math.max(0, (rise * rise - hw * hw) / (2 * hw));
  const R = hw + c;
  const apexAng = Math.atan2(rise, Math.max(1e-4, c));
  return { mode: "pointed", cx, hw, y0, H, rise, ySpring, c, R, apexAng, halfAng: 0 };
}

function archYAtX(sp: ArchSpec, x: number): number {
  const ax = Math.abs(x - sp.cx);
  if (ax >= sp.hw) return sp.ySpring;
  if (sp.mode === "seg") return (sp.H - sp.R) + Math.sqrt(Math.max(0, sp.R * sp.R - ax * ax));
  return sp.ySpring + Math.sqrt(Math.max(0, sp.R * sp.R - (ax + sp.c) * (ax + sp.c)));
}

function archHalfWidthAtY(sp: ArchSpec, y: number): number {
  if (y <= sp.ySpring) return sp.hw;
  if (y >= sp.H) return 0;
  if (sp.mode === "seg") return Math.sqrt(Math.max(0, sp.R * sp.R - Math.pow(y - (sp.H - sp.R), 2)));
  return Math.max(0, Math.sqrt(Math.max(0, sp.R * sp.R - Math.pow(y - sp.ySpring, 2))) - sp.c);
}

function archRayDist(sp: ArchSpec, oy: number, dx: number, dy: number): number {
  let lo = 0, hi = sp.hw + sp.H - oy + 8;
  for (let it = 0; it < 16; it++) {
    const mid = (lo + hi) * 0.5;
    const x = sp.cx + dx * mid, y = oy + dy * mid;
    if (Math.abs(x - sp.cx) <= sp.hw && y <= archYAtX(sp, x)) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function variableArchLoop(hw: number, y0: number, H: number, archPct = 50, segs = 24, cx = 0): Loop {
  const sp = variableArchSpec(cx, hw, y0, H, archPct);
  const pts: Loop = [[cx - hw, y0], [cx + hw, y0]];
  if (sp.mode === "seg") {
    const cy = sp.H - sp.R;
    for (let i = 0; i <= segs; i++) {
      const ang = (Math.PI * 0.5 - sp.halfAng) + (2 * sp.halfAng * i) / segs;
      pts.push([cx + Math.cos(ang) * sp.R, cy + Math.sin(ang) * sp.R]);
    }
  } else {
    const half = Math.max(4, Math.floor(segs / 2));
    for (let i = 0; i <= half; i++) {
      const a = (sp.apexAng * i) / half;
      pts.push([cx - sp.c + Math.cos(a) * sp.R, sp.ySpring + Math.sin(a) * sp.R]);
    }
    for (let i = half - 1; i >= 0; i--) {
      const a = (sp.apexAng * i) / half;
      pts.push([cx + sp.c - Math.cos(a) * sp.R, sp.ySpring + Math.sin(a) * sp.R]);
    }
  }
  return pts;
}

export function rectLoop(x0: number, x1: number, y0: number, y1: number): Loop { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
export function circleLoop(cx: number, cy: number, r: number, segs = 28): Loop {
  const pts: Loop = [];
  for (let i = 0; i < segs; i++) { const a = (Math.PI * 2 * i) / segs; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}
function sillFootprint(x0: number, x1: number, yTop: number, height: number, zOut: number, bev: boolean, brickD: number): Loop {
  if (bev && zOut > 0.25) {
    const b = Math.min(zOut, Math.max(0.4, yTop - height));
    return rectLoop(x0, x1, yTop - height - Math.max(0, b - Math.min(b, brickD * 0.25)), yTop);
  }
  return rectLoop(x0, x1, yTop - height, yTop);
}

// =========================================================================
// 4. 3D TRIANGLE MESH TOOLKIT
// =========================================================================
export type ArchPrism = { axis: "x" | "y" | "z"; points: readonly Pt[]; from: number; to: number; top?: readonly Pt[]; bore?: { radius: number; x: number; z: number } };

export class MeshBuilder {
  /** Indexed by the same piece as the triangles. A missing entry means this part needs another construction. */
  prisms?: Map<number, ArchPrism>;
  /** A source point in the print pose, before the final centring. */
  posePoint?: (x: number,y: number,z: number) => Vec3;
  /** Solids built directly from faces (piece -1), recorded before drawing those faces. */
  loosePrisms?: ArchPrism[];
  pos: number[] = [];
  norm: number[] = [];
  col: number[] = [];
  edges: number[] = [];
  /** Per triangle: the three corners, then its normal (twelve numbers), for the STL file. */
  stlTris: number[][] = [];
  /**
   * Per triangle in `stlTris`, the closed piece it belongs to: every primitive (a box, an extruded outline, a shaft)
   * is one closed piece, so that the parts can be joined into one solid; -1 for loose triangles added on their own.
   */
  stlPieces: number[] = [];
  /** Per triangle in `stlTris`, its colour. */
  stlColors: Color[] = [];
  private depth = 0;
  private piece = -1;
  private nextPiece = 0;
  /** Set by the roof chimney (see orientPartForPrintBed). */
  chimneyTopY?: number;
  chimneyCenterZ?: number;
  /** Set by the hanging signs: the flush side the sign lies on to print (see orientPartForPrintBed). */
  signSideMinX?: number;

  /** Forgets everything built so far (a model that starts again). */
  clear() {
    this.prisms?.clear();
    if (this.loosePrisms) this.loosePrisms.length = 0;
    this.pos.length = 0; this.norm.length = 0; this.col.length = 0; this.edges.length = 0;
    this.stlTris.length = 0; this.stlPieces.length = 0; this.stlColors.length = 0;
  }

  /** Runs a primitive: everything it adds, through the primitives it calls too, is one closed piece. */
  private primitive(run: () => void) {
    if (this.depth === 0) this.piece = this.nextPiece++;
    this.depth += 1;
    try {
      run();
    } finally {
      this.depth -= 1;
      if (this.depth === 0) this.piece = -1;
    }
  }

  addTri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, color: Color, recordStl = true) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    nx /= len; ny /= len; nz /= len;
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    this.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.col.push(color[0], color[1], color[2], color[0], color[1], color[2], color[0], color[1], color[2]);
    if (recordStl) {
      this.stlTris.push([ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz]);
      this.stlPieces.push(this.piece);
      this.stlColors.push(color);
    }
  }

  addQuad(p0: readonly number[], p1: readonly number[], p2: readonly number[], p3: readonly number[], color: Color, recordStl = true) {
    this.addTri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], color, recordStl);
    this.addTri(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], color, recordStl);
  }

  addEdge(p0: readonly number[], p1: readonly number[]) { this.edges.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]); }

  addBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: Color, recordStl = true, withEdges = true) {
    if (x1 - x0 < 1e-5 || y1 - y0 < 1e-5 || z1 - z0 < 1e-5) return;
    if (!this.depth && recordStl) this.prisms?.set(this.nextPiece, {
      axis: "z", points: [[x0,y0], [x1,y0], [x1,y1], [x0,y1]], from: z0, to: z1,
    });
    this.primitive(() => this.boxNow(x0, x1, y0, y1, z0, z1, color, recordStl, withEdges));
  }

  private boxNow(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: Color, recordStl: boolean, withEdges: boolean) {
    const p000 = [x0, y0, z0], p100 = [x1, y0, z0], p110 = [x1, y1, z0], p010 = [x0, y1, z0];
    const p001 = [x0, y0, z1], p101 = [x1, y0, z1], p111 = [x1, y1, z1], p011 = [x0, y1, z1];
    this.addQuad(p001, p101, p111, p011, color, recordStl);
    this.addQuad(p100, p000, p010, p110, color, recordStl);
    this.addQuad(p101, p100, p110, p111, color, recordStl);
    this.addQuad(p000, p001, p011, p010, color, recordStl);
    this.addQuad(p011, p111, p110, p010, color, recordStl);
    this.addQuad(p000, p100, p101, p001, color, recordStl);
    if (withEdges) {
      for (const [a, b] of [
        [p000, p100], [p100, p110], [p110, p010], [p010, p000],
        [p001, p101], [p101, p111], [p111, p011], [p011, p001],
        [p000, p001], [p100, p101], [p110, p111], [p010, p011]
      ]) this.addEdge(a, b);
    }
  }

  addClippedBrickZ(frag: readonly Pt[], xA: number, xB: number, yA: number, yB: number, z0: number, z1: number, obstacles: readonly (Obstacle | null)[], color: Color) {
    const n = frag.length;
    if (n < 3) return;
    for (let i = 1; i < n - 1; i++) {
      const a = frag[0], b = frag[i], c = frag[i + 1];
      this.addTri(a[0], a[1], z1, b[0], b[1], z1, c[0], c[1], z1, color, false);
      this.addTri(a[0], a[1], z0, c[0], c[1], z0, b[0], b[1], z0, color, false);
    }
    for (let i = 0; i < n; i++) {
      const a = frag[i], b = frag[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const tx = (a[0] + b[0]) * 0.5 + (dy / len) * 0.03, ty = (a[1] + b[1]) * 0.5 - (dx / len) * 0.03;
      if (tx < xA + 0.005 || tx > xB - 0.005 || ty < yA + 0.005 || ty > yB - 0.005 || pointInAnyObstacle(tx, ty, obstacles)) {
        this.addQuad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], color, false);
        this.addEdge([a[0], a[1], z1], [b[0], b[1], z1]);
      }
    }
  }

  addClippedRoofTile(fragXU: readonly Pt[], xA: number, xB: number, uA: number, uB: number, tanA: number, vTileD: number, obstacles: readonly (Obstacle | null)[], color: Color) {
    const n = fragXU.length;
    if (n < 3) return;
    const uSpan = Math.max(0.1, uB - uA);
    const ptBot = (x: number, u: number): Vec3 => [x, u * tanA, -u];
    const ptTop = (x: number, u: number): Vec3 => [x, u * tanA + vTileD * (1 - 0.22 * ((u - uA) / uSpan)), -u];
    for (let i = 1; i < n - 1; i++) {
      const a = ptTop(fragXU[0][0], fragXU[0][1]), b = ptTop(fragXU[i][0], fragXU[i][1]), c = ptTop(fragXU[i + 1][0], fragXU[i + 1][1]);
      this.addTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], color, false);
    }
    for (let i = 0; i < n; i++) {
      const a = fragXU[i], b = fragXU[(i + 1) % n], dx = b[0] - a[0], du = b[1] - a[1], len = Math.hypot(dx, du);
      if (len < 1e-4) continue;
      const tx = (a[0] + b[0]) * 0.5 + (du / len) * 0.03, tu = (a[1] + b[1]) * 0.5 - (dx / len) * 0.03;
      if (tx < xA + 0.005 || tx > xB - 0.005 || tu < uA + 0.005 || tu > uB - 0.005 || pointInAnyObstacle(tx, tu, obstacles)) {
        const t0 = ptTop(a[0], a[1]), b0 = ptBot(a[0], a[1]), b1 = ptBot(b[0], b[1]), t1 = ptTop(b[0], b[1]);
        this.addQuad(t0, b0, b1, t1, color, false);
        this.addEdge(t0, t1);
      }
    }
  }

  triangulate2D(pts: readonly Pt[]): [number, number, number][] {
    const n = pts.length;
    if (n < 3) return [];
    const ccw = polyAreaSigned2D(pts) >= 0, idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(ccw ? i : n - 1 - i);
    const tris: [number, number, number][] = [];
    let guard = 0;
    while (idx.length > 3 && guard++ < 2000) {
      let earFound = false;
      const m = idx.length;
      for (let i = 0; i < m; i++) {
        const i0 = idx[(i + m - 1) % m], i1 = idx[i], i2 = idx[(i + 1) % m];
        const a = pts[i0], b = pts[i1], c = pts[i2];
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 1e-8) continue;
        let inside = false;
        for (let j = 0; j < m; j++) {
          const pIdx = idx[j];
          if (pIdx === i0 || pIdx === i1 || pIdx === i2) continue;
          const p = pts[pIdx];
          const c1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
          const c2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]);
          const c3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
          if (c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7) { inside = true; break; }
        }
        if (!inside) { tris.push([i0, i1, i2]); idx.splice(i, 1); earFound = true; break; }
      }
      if (!earFound) { tris.push([idx[0], idx[1], idx[2]]); idx.splice(1, 1); }
    }
    if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
    return tris;
  }

  addExtrudedZ(poly: readonly Pt[], z0: number, z1: number, color: Color, recordStl = true, creaseCos = 0.92) {
    if (poly.length < 3 || z1 - z0 < 1e-5) return;
    if (!this.depth && recordStl) this.prisms?.set(this.nextPiece, { axis: "z", points: poly, from: z0, to: z1 });
    this.primitive(() => this.extrudedZNow(poly, z0, z1, color, recordStl, creaseCos));
  }

  private extrudedZNow(poly: readonly Pt[], z0: number, z1: number, color: Color, recordStl: boolean, creaseCos: number) {
    const pts = ensureCCW2D(poly), tris = this.triangulate2D(pts);
    for (const [i0, i1, i2] of tris) {
      const a = pts[i0], b = pts[i1], c = pts[i2];
      this.addTri(a[0], a[1], z1, b[0], b[1], z1, c[0], c[1], z1, color, recordStl);
      this.addTri(a[0], a[1], z0, c[0], c[1], z0, b[0], b[1], z0, color, recordStl);
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      this.addQuad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], color, recordStl);
      this.addEdge([a[0], a[1], z1], [b[0], b[1], z1]);
      this.addEdge([a[0], a[1], z0], [b[0], b[1], z0]);
      const prev = pts[(i + n - 1) % n];
      const dx1 = a[0] - prev[0], dy1 = a[1] - prev[1], dx2 = b[0] - a[0], dy2 = b[1] - a[1];
      if ((dx1 * dx2 + dy1 * dy2) / ((Math.hypot(dx1, dy1) || 1) * (Math.hypot(dx2, dy2) || 1)) < creaseCos) {
        this.addEdge([a[0], a[1], z0], [a[0], a[1], z1]);
      }
    }
  }

  /** Extrudes an outline in the floor plan (x, z) upward from y0 to y1, as one closed piece. */
  addExtrudedY(planXZ: readonly Pt[], y0: number, y1: number, color: Color, recordStl = true) {
    if (planXZ.length < 3 || y1 - y0 < 1e-5) return;
    if (!this.depth && recordStl) this.prisms?.set(this.nextPiece, { axis: "y", points: planXZ, from: y0, to: y1 });
    this.primitive(() => this.extrudedYNow(planXZ, y0, y1, color, recordStl));
  }

  private extrudedYNow(planXZ: readonly Pt[], y0: number, y1: number, color: Color, recordStl: boolean) {
    // (x, -z) is counter-clockwise seen from above, so the faces at y1 look up.
    const pts = ensureCCW2D(planXZ.map(([x, z]) => [x, -z] as Pt)), tris = this.triangulate2D(pts);
    const map3 = (u: number, v: number, w: number): Vec3 => [u, w, -v];
    for (const [i0, i1, i2] of tris) {
      const a = pts[i0], b = pts[i1], c = pts[i2];
      this.addTri(...map3(a[0], a[1], y1), ...map3(b[0], b[1], y1), ...map3(c[0], c[1], y1), color, recordStl);
      this.addTri(...map3(a[0], a[1], y0), ...map3(c[0], c[1], y0), ...map3(b[0], b[1], y0), color, recordStl);
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      this.addQuad(map3(a[0], a[1], y1), map3(a[0], a[1], y0), map3(b[0], b[1], y0), map3(b[0], b[1], y1), color, recordStl);
      this.addEdge(map3(a[0], a[1], y1), map3(b[0], b[1], y1));
      this.addEdge(map3(a[0], a[1], y0), map3(b[0], b[1], y0));
      this.addEdge(map3(a[0], a[1], y0), map3(a[0], a[1], y1));
    }
  }

  addExtrudedX(polyZY: readonly Pt[], x0: number, x1: number, color: Color, recordStl = true, withEdges = true) {
    if (polyZY.length < 3 || x1 - x0 < 1e-5) return;
    if (!this.depth && recordStl) this.prisms?.set(this.nextPiece, { axis: "x", points: polyZY, from: x0, to: x1 });
    this.primitive(() => this.extrudedXNow(polyZY, x0, x1, color, recordStl, withEdges));
  }

  private extrudedXNow(polyZY: readonly Pt[], x0: number, x1: number, color: Color, recordStl: boolean, withEdges: boolean) {
    const pts = ensureCCW2D(polyZY.map(([z, y]) => [-z, y] as Pt)), tris = this.triangulate2D(pts);
    const map3 = (u: number, v: number, w: number): Vec3 => [w, v, -u];
    for (const [i0, i1, i2] of tris) {
      const a = pts[i0], b = pts[i1], c = pts[i2];
      this.addTri(...map3(a[0], a[1], x1), ...map3(b[0], b[1], x1), ...map3(c[0], c[1], x1), color, recordStl);
      this.addTri(...map3(a[0], a[1], x0), ...map3(c[0], c[1], x0), ...map3(b[0], b[1], x0), color, recordStl);
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      this.addQuad(map3(a[0], a[1], x1), map3(a[0], a[1], x0), map3(b[0], b[1], x0), map3(b[0], b[1], x1), color, recordStl);
      if (withEdges) {
        this.addEdge(map3(a[0], a[1], x1), map3(b[0], b[1], x1));
        this.addEdge(map3(a[0], a[1], x0), map3(b[0], b[1], x0));
        this.addEdge(map3(a[0], a[1], x0), map3(a[0], a[1], x1));
      }
    }
  }

  addRoofCutPrism(polyXY: readonly Pt[], zFront: number, tanA: number, color: Color, recordStl = true, creaseCos = 0.92) {
    if (polyXY.length < 3) return;
    // Its back is the roof plane. Extend the prism past it and trim the whole mount once.
    if (!this.depth && recordStl && this.prisms) {
      const from = polyXY.reduce((z, p) => Math.min(z, -p[1] / tanA), zFront) - 1;
      this.prisms.set(this.nextPiece, { axis: "z", points: polyXY, from, to: zFront });
    }
    this.primitive(() => this.roofCutPrismNow(polyXY, zFront, tanA, color, recordStl, creaseCos));
  }

  private roofCutPrismNow(polyXY: readonly Pt[], zFront: number, tanA: number, color: Color, recordStl: boolean, creaseCos: number) {
    const pts = ensureCCW2D(polyXY), tris = this.triangulate2D(pts);
    const zBack = (y: number) => Math.min(zFront - 0.02, -Math.max(0, y) / tanA);
    for (const [i0, i1, i2] of tris) {
      const a = pts[i0], b = pts[i1], c = pts[i2];
      this.addTri(a[0], a[1], zFront, b[0], b[1], zFront, c[0], c[1], zFront, color, recordStl);
      this.addTri(a[0], a[1], zBack(a[1]), c[0], c[1], zBack(c[1]), b[0], b[1], zBack(b[1]), color, recordStl);
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], za = zBack(a[1]), zb = zBack(b[1]);
      this.addQuad([a[0], a[1], zFront], [a[0], a[1], za], [b[0], b[1], zb], [b[0], b[1], zFront], color, recordStl);
      this.addEdge([a[0], a[1], zFront], [b[0], b[1], zFront]);
      this.addEdge([a[0], a[1], za], [b[0], b[1], zb]);
      const prev = pts[(i + n - 1) % n];
      const dx1 = a[0] - prev[0], dy1 = a[1] - prev[1], dx2 = b[0] - a[0], dy2 = b[1] - a[1];
      if ((dx1 * dx2 + dy1 * dy2) / ((Math.hypot(dx1, dy1) || 1) * (Math.hypot(dx2, dy2) || 1)) < creaseCos) {
        this.addEdge([a[0], a[1], za], [a[0], a[1], zFront]);
      }
    }
  }

  addSill(x0: number, x1: number, yTop: number, height: number, zBack: number, zOut: number, bevel45: boolean, color: Color) {
    if (bevel45 && zOut > 0.25) {
      const bev = Math.min(zOut, Math.max(0.4, yTop - height));
      const poly = zBack < -1e-4
        ? [[zBack, yTop - height] as Pt, [0, yTop - height - bev], [zOut, yTop - height], [zOut, yTop], [zBack, yTop]]
        : [[0, yTop - height - bev], [zOut, yTop - height], [zOut, yTop], [0, yTop]];
      this.addExtrudedX(poly, x0, x1, color, true);
    } else {
      this.addBox(x0, x1, yTop - height, yTop, zBack, zOut, color, true);
    }
  }

  addPerforatedWallZ(wx0: number, wx1: number, wy0: number, wy1: number, z0: number, z1: number, holePts: readonly Pt[], cx: number, cy: number, color: Color, recordStl = false) {
    this.primitive(() => this.perforatedWallZNow(wx0, wx1, wy0, wy1, z0, z1, holePts, cx, cy, color, recordStl));
  }

  private perforatedWallZNow(wx0: number, wx1: number, wy0: number, wy1: number, z0: number, z1: number, holePts: readonly Pt[], cx: number, cy: number, color: Color, recordStl: boolean) {
    const inner = ensureCCW2D(holePts), outer: Loop = [[wx0, wy0], [wx1, wy0], [wx1, wy1], [wx0, wy1]];
    const angles: number[] = [];
    for (const p of inner) angles.push(Math.atan2(p[1] - cy, p[0] - cx));
    for (const p of outer) angles.push(Math.atan2(p[1] - cy, p[0] - cx));
    angles.sort((a, b) => a - b);
    const uniq: number[] = [];
    for (const a of angles) if (!uniq.length || Math.abs(a - uniq[uniq.length - 1]) > 1e-5) uniq.push(a);
    if (uniq.length > 1 && Math.abs((uniq[0] + Math.PI * 2) - uniq[uniq.length - 1]) < 1e-5) uniq.pop();

    const rayPoly = (poly: readonly Pt[], ang: number): Pt => {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let bestT = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], sx = b[0] - a[0], sy = b[1] - a[1], det = dx * sy - dy * sx;
        if (Math.abs(det) < 1e-9) continue;
        const ax = a[0] - cx, ay = a[1] - cy, t = (ax * sy - ay * sx) / det, u = (ax * dy - ay * dx) / det;
        if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < bestT) bestT = t;
      }
      return [cx + dx * bestT, cy + dy * bestT];
    };

    const ringIn = uniq.map((a) => rayPoly(inner, a)), ringOut = uniq.map((a) => rayPoly(outer, a)), m = uniq.length;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, i0 = ringIn[i], i1 = ringIn[j], o1 = ringOut[j], o0 = ringOut[i];
      this.addQuad([i0[0], i0[1], z1], [o0[0], o0[1], z1], [o1[0], o1[1], z1], [i1[0], i1[1], z1], color, recordStl);
      this.addQuad([i0[0], i0[1], z0], [i1[0], i1[1], z0], [o1[0], o1[1], z0], [o0[0], o0[1], z0], color, recordStl);
      this.addQuad([i0[0], i0[1], z1], [i1[0], i1[1], z1], [i1[0], i1[1], z0], [i0[0], i0[1], z0], color, recordStl);
      this.addQuad([o0[0], o0[1], z1], [o0[0], o0[1], z0], [o1[0], o1[1], z0], [o1[0], o1[1], z1], color, recordStl);
      this.addEdge([i0[0], i0[1], z1], [i1[0], i1[1], z1]);
      this.addEdge([i0[0], i0[1], z0], [i1[0], i1[1], z0]);
    }
    for (let i = 0; i < 4; i++) {
      const a = outer[i], b = outer[(i + 1) % 4];
      this.addEdge([a[0], a[1], z1], [b[0], b[1], z1]);
      this.addEdge([a[0], a[1], z0], [b[0], b[1], z0]);
      this.addEdge([a[0], a[1], z0], [a[0], a[1], z1]);
    }
  }

  addHollowVerticalShaft(x0: number, x1: number, z0: number, z1: number, yBotFn: (z: number) => number, yTopFn: (z: number) => number, holeR: number, cx: number, cz: number, color: Color, recordStl = true) {
    if (!this.depth && recordStl && this.prisms) this.prisms.set(this.nextPiece, {
      axis: "x", from: x0, to: x1, bore: { radius: holeR, x: cx, z: cz },
      points: [[z0, yBotFn(z0)], [z1, yBotFn(z1)], [z1, yTopFn(z1)], [z0, yTopFn(z0)]],
    });
    this.primitive(() => this.hollowVerticalShaftNow(x0, x1, z0, z1, yBotFn, yTopFn, holeR, cx, cz, color, recordStl));
  }

  private hollowVerticalShaftNow(x0: number, x1: number, z0: number, z1: number, yBotFn: (z: number) => number, yTopFn: (z: number) => number, holeR: number, cx: number, cz: number, color: Color, recordStl: boolean) {
    const segs = 24, inner: Loop = [];
    for (let i = 0; i < segs; i++) { const a = (Math.PI * 2 * i) / segs; inner.push([cx + Math.cos(a) * holeR, cz - Math.sin(a) * holeR]); }
    const outer: Loop = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    const angles: number[] = [];
    for (const p of inner) angles.push(Math.atan2(-(p[1] - cz), p[0] - cx));
    for (const p of outer) angles.push(Math.atan2(-(p[1] - cz), p[0] - cx));
    angles.sort((a, b) => a - b);
    const uniq: number[] = [];
    for (const a of angles) if (!uniq.length || Math.abs(a - uniq[uniq.length - 1]) > 1e-5) uniq.push(a);
    if (uniq.length > 1 && Math.abs((uniq[0] + Math.PI * 2) - uniq[uniq.length - 1]) < 1e-5) uniq.pop();

    const rayXZ = (poly: readonly Pt[], ang: number): Pt => {
      const dx = Math.cos(ang), dz = -Math.sin(ang);
      let bestT = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], sx = b[0] - a[0], sz = b[1] - a[1], det = dx * sz - dz * sx;
        if (Math.abs(det) < 1e-9) continue;
        const ax = a[0] - cx, az = a[1] - cz, t = (ax * sz - az * sx) / det, u = (ax * dz - az * dx) / det;
        if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < bestT) bestT = t;
      }
      return [cx + dx * bestT, cz + dz * bestT];
    };

    const rIn = uniq.map((a): Pt => [cx + Math.cos(a) * holeR, cz - Math.sin(a) * holeR]);
    const rOut = uniq.map((a) => rayXZ(outer, a)), m = uniq.length;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, i0 = rIn[i], i1 = rIn[j], o1 = rOut[j], o0 = rOut[i];
      const tI0 = [i0[0], yTopFn(i0[1]), i0[1]], tI1 = [i1[0], yTopFn(i1[1]), i1[1]];
      const tO1 = [o1[0], yTopFn(o1[1]), o1[1]], tO0 = [o0[0], yTopFn(o0[1]), o0[1]];
      const bI0 = [i0[0], yBotFn(i0[1]), i0[1]], bI1 = [i1[0], yBotFn(i1[1]), i1[1]];
      const bO1 = [o1[0], yBotFn(o1[1]), o1[1]], bO0 = [o0[0], yBotFn(o0[1]), o0[1]];
      this.addQuad(tI0, tO0, tO1, tI1, color, recordStl);
      this.addQuad(bI0, bI1, bO1, bO0, color, recordStl);
      this.addQuad(tI0, tI1, bI1, bI0, color, recordStl);
      this.addQuad(tO0, bO0, bO1, tO1, color, recordStl);
      this.addEdge(tI0, tI1); this.addEdge(bI0, bI1);
    }
    for (let i = 0; i < 4; i++) {
      const a = outer[i], b = outer[(i + 1) % 4];
      this.addEdge([a[0], yTopFn(a[1]), a[1]], [b[0], yTopFn(b[1]), b[1]]);
      this.addEdge([a[0], yBotFn(a[1]), a[1]], [b[0], yBotFn(b[1]), b[1]]);
      this.addEdge([a[0], yBotFn(a[1]), a[1]], [a[0], yTopFn(a[1]), a[1]]);
    }
  }

  transformedCopy(fnPoint: (x: number, y: number, z: number) => Vec3, fnNorm: (x: number, y: number, z: number) => Vec3): MeshBuilder {
    const out = new MeshBuilder();
    const before = this.posePoint;
    out.posePoint = before ? (x,y,z) => fnPoint(...before(x,y,z)) : fnPoint;
    for (let i = 0; i < this.pos.length; i += 3) {
      const p = fnPoint(this.pos[i], this.pos[i + 1], this.pos[i + 2]);
      const n = fnNorm(this.norm[i], this.norm[i + 1], this.norm[i + 2]);
      out.pos.push(p[0], p[1], p[2]); out.norm.push(n[0], n[1], n[2]);
      out.col.push(this.col[i], this.col[i + 1], this.col[i + 2]);
    }
    for (let i = 0; i < this.edges.length; i += 3) {
      const e = fnPoint(this.edges[i], this.edges[i + 1], this.edges[i + 2]);
      out.edges.push(e[0], e[1], e[2]);
    }
    for (const t of this.stlTris) {
      const a = fnPoint(t[0], t[1], t[2]), b = fnPoint(t[3], t[4], t[5]), c = fnPoint(t[6], t[7], t[8]);
      const n = fnNorm(t[9], t[10], t[11]);
      out.stlTris.push([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], n[0], n[1], n[2]]);
    }
    out.stlPieces = [...this.stlPieces];
    out.stlColors = [...this.stlColors];
    out.chimneyTopY = this.chimneyTopY;
    out.chimneyCenterZ = this.chimneyCenterZ;
    out.signSideMinX = this.signSideMinX;
    return out;
  }
}

function addMuntinGrid(mb: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cols: number, rows: number, barW: number, color: Color) {
  const half = barW * 0.5;
  for (let i = 1; i < cols; i++) { const x = x0 + ((x1 - x0) * i) / cols; mb.addBox(x - half, x + half, y0, y1, z0, z1, color); }
  for (let j = 1; j < rows; j++) { const y = y0 + ((y1 - y0) * j) / rows; mb.addBox(x0, x1, y - half, y + half, z0, z1, color); }
}

// Joins vertical and horizontal muntins without gaps all round, right into the arch frame.
export function addFittedArchMuntins(mb: MeshBuilder, spIn: ArchSpec, spOut: ArchSpec, z0: number, z1: number, cols: number, hBars: number, barW: number, color: Color, embed = 0.5) {
  const half = barW * 0.5;
  for (let i = 1; i < cols; i++) {
    const x = spIn.cx - spIn.hw + (2 * spIn.hw * i) / cols;
    const yTopIn = Math.min(archYAtX(spIn, x - half), archYAtX(spIn, x + half));
    const yTopMax = Math.min(archYAtX(spOut, x - half), archYAtX(spOut, x + half)) - 0.16;
    const yBot = Math.max(spOut.y0 + 0.15, spIn.y0 - embed);
    mb.addBox(x - half, x + half, yBot, Math.min(yTopMax, yTopIn + embed), z0, z1, color);
  }
  for (let j = 1; j <= hBars; j++) {
    const ry = spIn.y0 + ((spIn.H - spIn.y0) * j) / (hBars + 1);
    const yA = ry - half, yB = ry + half;
    const hwIn = Math.min(archHalfWidthAtY(spIn, yA), archHalfWidthAtY(spIn, yB));
    const hwMax = Math.min(archHalfWidthAtY(spOut, yA), archHalfWidthAtY(spOut, yB)) - 0.16;
    const hw = Math.min(hwMax, hwIn + embed);
    if (hw > barW * 0.6) mb.addBox(spIn.cx - hw, spIn.cx + hw, yA, yB, z0, z1, color);
  }
}

// Builds an arch frame between outerLoop and innerLoop (both must have the same number of points).
function addArchRingFrame(mb: MeshBuilder, innerLoop: readonly Pt[], outerLoop: readonly Pt[], z0: number, z1: number, color: Color) {
  for (let i = 0; i < innerLoop.length; i++) {
    const j = (i + 1) % innerLoop.length;
    const quad: Pt[] = [innerLoop[i], outerLoop[i], outerLoop[j], innerLoop[j]];
    // Where both arches stand on the same line (the Gothic portal's outer step), the segment along that line has no
    // area: extruded it would only be a flat sheet that is not a closed body, which Separate Parts has to leave out.
    let area2 = 0;
    for (let k = 0; k < 4; k++) area2 += quad[k][0] * quad[(k + 1) % 4][1] - quad[(k + 1) % 4][0] * quad[k][1];
    if (Math.abs(area2) < 1e-9) continue;
    mb.addExtrudedZ(quad, z0, z1, color, true, 0.95);
  }
}

// Builds a Victorian half column or pilaster with base, shaft and capital (free of supports from z = 0).
function addPilasterColumn(mb: MeshBuilder, cx: number, colW: number, y0: number, y1: number, zBack: number, zFront: number, bev: boolean, shaftCol: Color, capCol: Color) {
  const baseH = Math.min(3.2, (y1 - y0) * 0.14);
  const capH = Math.min(3.0, (y1 - y0) * 0.13);
  mb.addBox(cx - colW * 0.65, cx + colW * 0.65, y0, y0 + baseH, zBack, zFront + 0.55, capCol);
  mb.addBox(cx - colW * 0.48, cx + colW * 0.48, y0 + baseH, y1 - capH, zBack, zFront + 0.25, shaftCol);
  // A fine flute rib in the middle.
  mb.addBox(cx - colW * 0.2, cx + colW * 0.2, y0 + baseH + 0.4, y1 - capH - 0.4, zFront + 0.25, zFront + 0.5, shaftCol);
  mb.addSill(cx - colW * 0.72, cx + colW * 0.72, y1, capH * 0.65, zBack, zFront + 0.85, bev, capCol);
}

// Builds a brick header course (a voussoir arch) from single radial bricks and mortar joints.
function addRadialBrickArch(mb: MeshBuilder, footprints: Loop[], inLoop: readonly Pt[], outLoop: readonly Pt[], zBack: number, zMortar: number, zBrick: number, colA: Color, colB: Color, pushFootprints = true) {
  const lerp2 = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let bIdx = 0;
  for (let k = 2; k < inLoop.length - 1; k += 2, bIdx++) {
    const k2 = Math.min(inLoop.length - 1, k + 2);
    const quad = [inLoop[k], outLoop[k], outLoop[k2], inLoop[k2]];
    mb.addExtrudedZ(quad, zBack, zMortar, COL.stone, true, 0.98);
    const bQuad = [
      lerp2(inLoop[k], inLoop[k2], 0.09),
      lerp2(outLoop[k], outLoop[k2], 0.09),
      lerp2(outLoop[k], outLoop[k2], 0.91),
      lerp2(inLoop[k], inLoop[k2], 0.91)
    ];
    mb.addExtrudedZ(bQuad, zMortar, zBrick, bIdx % 2 === 0 ? colA : colB, true, 0.98);
    if (pushFootprints) footprints.push(quad);
  }
}

// Builds toothed brick reveals (wide and narrow brick teeth alternating left and right, with joints).
function addToothedBrickJambs(mb: MeshBuilder, footprints: Loop[], inHW: number, y0: number, yTop: number, wNarrow: number, wWide: number, zBack: number, zMortar: number, zBrick: number, colA: Color, colB: Color) {
  const spanY = Math.max(2.0, yTop - y0);
  const courses = Math.max(6, Math.round(spanY / 2.15));
  const ch = spanY / courses;
  for (let c = 0; c < courses; c++) {
    const cy0 = y0 + c * ch, cy1 = y0 + (c + 1) * ch;
    const isWide = Math.floor(c / 2) % 2 === 1;
    const wOut = isWide ? wWide : wNarrow;
    for (const sgn of [-1, 1]) {
      const xa = sgn < 0 ? -inHW - wOut : inHW;
      const xb = sgn < 0 ? -inHW : inHW + wOut;
      mb.addBox(xa, xb, cy0, cy1, zBack, zMortar, COL.stone, true, false);
      const by0 = cy0 + 0.14, by1 = cy1 - 0.14;
      // Each course offsets the stretcher and header joints.
      const splitRatio = (c % 2 === 0) ? 0.58 : 0.42;
      if (isWide) {
        const xm = xa + (xb - xa) * splitRatio;
        mb.addBox(xa + 0.08, xm - 0.13, by0, by1, zMortar, zBrick, (c + (sgn > 0 ? 1 : 0)) % 2 === 0 ? colA : colB);
        mb.addBox(xm + 0.13, xb - 0.08, by0, by1, zMortar, zBrick, (c + (sgn > 0 ? 0 : 1)) % 2 === 0 ? colB : colA);
      } else {
        mb.addBox(xa + 0.08, xb - 0.08, by0, by1, zMortar, zBrick, c % 2 === 0 ? colA : colB);
      }
      footprints.push(rectLoop(xa, xb, cy0, cy1));
    }
  }
}

// Builds plain vertical board shutters (left and right) with ledges and strap hinges.
function addFlatBoardShutters(mb: MeshBuilder, footprints: Loop[], outerHW: number, shutW: number, y0: number, y1: number, zBase: number, rel: number, boardCol: Color, battenCol: Color) {
  for (const sgn of [-1, 1]) {
    const sx0 = sgn < 0 ? -outerHW - shutW - 0.2 : outerHW + 0.2;
    const sx1 = sgn < 0 ? -outerHW - 0.2 : outerHW + shutW + 0.2;
    const zS = zBase + rel * 0.85;
    mb.addBox(sx0, sx1, y0, y1, 0, zS - 0.22, battenCol);
    const planks = 3, pw = (sx1 - sx0) / planks;
    for (let k = 0; k < planks; k++) {
      mb.addBox(sx0 + k * pw + 0.12, sx0 + (k + 1) * pw - 0.12, y0 + 0.15, y1 - 0.15, zS - 0.22, zS + 0.08, boardCol);
    }
    for (const hy of [y0 + (y1 - y0) * 0.18, y0 + (y1 - y0) * 0.82]) {
      mb.addBox(sx0 + 0.2, sx1 - 0.2, hy - 0.65, hy + 0.65, zS + 0.08, zS + 0.32, battenCol);
      const hx0 = sgn < 0 ? sx1 - 1.2 : outerHW - 0.6, hx1 = sgn < 0 ? -outerHW + 0.6 : sx0 + 1.2;
      mb.addBox(hx0, hx1, hy - 0.45, hy + 0.45, 0, zS + 0.38, COL.metal);
    }
    footprints.push(rectLoop(Math.min(sx0, sgn * outerHW), Math.max(sx1, sgn * outerHW), y0, y1));
  }
}

// Builds a 45° diamond lattice of leaded muntins ("Diamond Quarries") cut exactly to [x0..x1, y0..y1].
function addDiamondLeadGrid(mb: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, pitchX: number, leadW: number, color: Color) {
  const slope = 1.32, hw = leadW * 0.42;
  const spanY = y1 - y0, padX = spanY / slope + pitchX;
  const clipRect = (poly: Loop): Loop => {
    let p = clipHalfPlane2D(poly, x0, 0, 1, 0, true);
    if (p.length < 3) return [];
    p = clipHalfPlane2D(p, x1, 0, -1, 0, true);
    if (p.length < 3) return [];
    p = clipHalfPlane2D(p, 0, y0, 0, 1, true);
    if (p.length < 3) return [];
    return clipHalfPlane2D(p, 0, y1, 0, -1, true);
  };
  const step = Math.max(2.2, pitchX);
  for (const dir of [-1, 1]) {
    const dx = 1, dy = dir * slope, len = Math.hypot(dx, dy);
    const nx = (-dy / len) * hw, ny = (dx / len) * hw;
    for (let sx = x0 - padX; sx <= x1 + padX; sx += step) {
      const ax = sx - 2, ay = y0 - 2 * dir * slope;
      const bx = sx + (spanY + 4) / slope, by = ay + (bx - ax) * dir * slope;
      const raw: Loop = [[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]];
      const clipped = clipRect(raw);
      if (clipped.length >= 3 && Math.abs(polyAreaSigned2D(clipped)) > 0.03) {
        mb.addExtrudedZ(clipped, z0, z1, color, true, 0.99);
      }
    }
  }
}

// Builds a classic English Cotswold dripstone ("Dripstone / Hood Mould" with returns at the sides).
function addCotswoldHoodMould(mb: MeshBuilder, footprints: Loop[], hw: number, yTop: number, dropH: number, zBack: number, zOut: number, bev: boolean, brickD: number, color: Color) {
  const barT = 1.35, outX = hw + 2.1, inDropX = hw + 0.75;
  mb.addSill(-outX, outX, yTop, barT, zBack, zOut, bev, color);
  footprints.push(sillFootprint(-outX, outX, yTop, barT, zOut, bev, brickD));
  for (const sgn of [-1, 1]) {
    const dx0 = sgn < 0 ? -outX : inDropX, dx1 = sgn < 0 ? -inDropX : outX;
    mb.addBox(dx0, dx1, yTop - barT - dropH, yTop - barT + 0.1, zBack, zOut * 0.9, color);
    // A small horizontal end stop ("Label Stop").
    const stopX0 = sgn < 0 ? dx0 - 0.8 : dx0, stopX1 = sgn < 0 ? dx1 : dx1 + 0.8;
    mb.addSill(stopX0, stopX1, yTop - barT - dropH + 1.1, 1.1, zBack, zOut * 0.95, bev, color);
    footprints.push(rectLoop(stopX0, stopX1, yTop - barT - dropH, yTop));
  }
}

// =========================================================================
// 5. ALL 62 PROCEDURAL ARCHITECTURAL GENERATORS
// =========================================================================
export function computeBounds(mb: MeshBuilder): Bounds {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const p = mb.pos;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
    if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
    if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2];
  }
  if (!isFinite(x0)) return { x0: -10, x1: 10, y0: 0, y1: 20, z0: -2, z1: 2, cx: 0, cy: 10, cz: 0, sx: 20, sy: 20, sz: 4, r: 15 };
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  return { x0, x1, y0, y1, z0, z1, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5, cz: (z0 + z1) * 0.5, sx, sy, sz, r: Math.hypot(sx, sy, sz) * 0.5 };
}

/**
 * Builds a part with what goes round it. `withEnvironment` false leaves out the piece of wall or roof with its bricks or
 * tiles cut round the part (`env`) and the cutters shown on it (`hole`): the editor lays its own textures and only needs
 * the part and its outlines.
 */
export function buildScene(model: ArchPartModel, p: ArchPartParams, glueMode: boolean, withEnvironment = true, recordPrisms = false): ArchPartScene {
  const part = new MeshBuilder(), hole = new MeshBuilder(), env = new MeshBuilder(), foil = new MeshBuilder();
  if (recordPrisms) { part.prisms = new Map(); part.loosePrisms = []; }
  const W = p.w, H = p.h, wall = p.wall, rel = p.relief, panes = Math.round(p.panes);
  const bev = p.bevel45, winEmpty = Boolean(p.windowEmpty), chimneyHollow = Boolean(p.chimneyHollow);
  const smokeDia = p.smokeDia || 5.0, brickD = p.brickDepth, clear = p.clearance;
  const archPct = p.arch || 50;
  const signText = p.signText !== undefined ? p.signText : (model.defaultText !== undefined ? model.defaultText : "TAVERN");
  const radA = (p.roofAngle * Math.PI) / 180, cosA = Math.cos(radA), tanA = Math.tan(radA);
  const frameW = Math.max(1.4, Math.min(W, H) * 0.10);
  // A bar width of its own, say 0.8 or 1 mm for a 0.4 mm nozzle, sets every muntin; without one they follow the frame.
  const barW = p.barWidth && p.barWidth > 0 ? p.barWidth : Math.max(0.75, frameW * 0.42);
  const zBackWall = glueMode ? 0 : -wall;

  const footprints2D: Loop[] = [], wallHoleLoops: Loop[] = [], innerLightLoops: Loop[] = [];
  let wallHoleLoop: Loop | null = null, innerLightLoop: Loop | null = null, wallHoleCenter: Pt = [0, H * 0.5];
  let roofHoleBox: [number, number, number, number] | null = null, roofSmokeTube: { cx: number; cz: number; r: number } | null = null;

  switch (model.id) {
    // =====================================================================
    // GROUP COTTAGE: ENGLISH COTTAGE AND COTSWOLDS (8 models)
    // =====================================================================
    case "cottage_eichentuer_guckfenster": {
      const wWide = Math.max(2.6, W * 0.13), wNarrow = wWide * 0.68;
      const archThick = Math.max(2.6, H * 0.068);
      const inHW = Math.max(4.0, W * 0.5 - wWide);
      const zBase = glueMode ? 0.65 : 0;
      const zMortar = zBase + rel * 0.42, zBrick = zBase + rel * 0.92;
      const fT = 1.15;

      const inArch = variableArchLoop(inHW, 0, H - archThick, archPct, 24);
      const outArch = variableArchLoop(inHW + archThick * 0.95, 0, H, archPct, 24);
      const doorInLoop = variableArchLoop(inHW - fT, 1.1, H - archThick - fT, archPct, 24);
      const sp = variableArchSpec(0, inHW - fT, 1.1, H - archThick - fT, archPct);

      // A subtle brick reveal and brick round arch with a light inner frame.
      addToothedBrickJambs(part, footprints2D, inHW, 0, sp.ySpring + fT * 0.5, wNarrow, wWide, zBackWall, zMortar, zBrick, COL.klinker, COL.brickA);
      addRadialBrickArch(part, footprints2D, inArch, outArch, zBackWall, zMortar, zBrick, COL.klinker, COL.brickA, true);
      addArchRingFrame(part, doorInLoop, inArch, zBackWall, zBase + rel * 0.72, COL.frame);
      part.addBox(-inHW, inHW, 0, 1.1, zBackWall, zBase + rel * 0.95, COL.honeyStone);

      // A small arched peephole at eye level (truly open to look through when winEmpty is set).
      const dHW = inHW - fT;
      const peepHW = Math.max(1.4, dHW * 0.24);
      const peepY0 = H * 0.55, peepY1 = H * 0.69;
      const peepIn = variableArchLoop(peepHW, peepY0, peepY1, 50, 14);
      const peepOut = variableArchLoop(peepHW + 0.85, peepY0 - 0.75, peepY1 + 0.85, 50, 14);
      const zLeaf = zBase + rel * 0.35;

      if (!winEmpty) {
        part.addExtrudedZ(doorInLoop, zBackWall, zLeaf, COL.oakDark, true);
        part.addExtrudedZ(peepIn, zBackWall, zLeaf + 0.12, COL.glass, true);
      } else {
        // An open cut-out exactly for the small peephole.
        part.addBox(-dHW, -peepHW, 1.1, sp.ySpring, zBackWall, zLeaf, COL.oakDark);
        part.addBox(peepHW, dHW, 1.1, sp.ySpring, zBackWall, zLeaf, COL.oakDark);
        part.addBox(-peepHW, peepHW, 1.1, peepY0, zBackWall, zLeaf, COL.oakDark);
        const topSub = variableArchLoop(dHW, sp.ySpring - 0.1, H - archThick - fT, archPct, 20);
        if (peepY1 < sp.ySpring) {
          part.addBox(-peepHW, peepHW, peepY1, sp.ySpring, zBackWall, zLeaf, COL.oakDark);
          part.addExtrudedZ(topSub, zBackWall, zLeaf, COL.oakDark, true);
        } else {
          const peepCutTop = variableArchLoop(peepHW, sp.ySpring - 0.1, Math.min(H - archThick - fT - 0.6, peepY1), 50, 20);
          part.addBox(-peepHW, peepHW, Math.min(peepY1, sp.ySpring), sp.ySpring, zBackWall, zLeaf, COL.oakDark);
          addArchRingFrame(part, peepCutTop, topSub, zBackWall, zLeaf, COL.oakDark);
        }
        foil.addExtrudedZ(variableArchLoop(peepHW + 0.7, peepY0 - 0.5, peepY1 + 0.6, 50, 12), -0.24, -0.02, COL.foil, false);
      }

      // Warm honey-coloured oak planks on the front of the door leaf, leaving the peephole cleanly open.
      const nPlanks = Math.max(5, panes + 3), pw = (dHW * 2) / nPlanks;
      for (let i = 0; i < nPlanks; i++) {
        const px0 = -dHW + i * pw + 0.13, px1 = -dHW + (i + 1) * pw - 0.13;
        const topY = Math.min(archYAtX(sp, px0), archYAtX(sp, px1)) - 0.12;
        const pCol = i % 2 === 0 ? COL.oak : COL.oakDark;
        if (px1 <= -peepHW - 0.2 || px0 >= peepHW + 0.2) {
          part.addBox(px0, px1, 1.2, topY, zLeaf, zLeaf + rel * 0.20, pCol);
        } else {
          part.addBox(px0, px1, 1.2, peepY0 - 0.5, zLeaf, zLeaf + rel * 0.20, pCol);
          if (topY > peepY1 + 0.6) part.addBox(px0, px1, peepY1 + 0.6, topY, zLeaf, zLeaf + rel * 0.20, pCol);
        }
      }
      // A small frame round the peephole, a black door knocker below it and a round door knob on the left.
      addArchRingFrame(part, peepIn, peepOut, zLeaf, zLeaf + rel * 0.42, COL.oakDark);
      part.addExtrudedZ(circleLoop(0, peepY0 - 4.2, 1.05, 14), zLeaf + rel * 0.2, zLeaf + rel * 0.62, COL.metal);
      part.addExtrudedZ(circleLoop(-dHW + 2.0, H * 0.42, 0.85, 12), zLeaf + rel * 0.2, zLeaf + rel * 0.68, COL.metal);

      footprints2D.push(inArch);
      wallHoleLoop = inArch; innerLightLoop = peepIn; wallHoleCenter = [0, (peepY0 + peepY1) * 0.5];
      break;
    }

    case "cottage_rautenblei_steinpfosten": {
      const sillH = 2.0, hoodZone = 2.2;
      const y0 = sillH, y1 = H - hoodZone;
      const stW = Math.max(1.8, W * 0.065), mullW = Math.max(1.5, stW * 0.82);
      const zBase = glueMode ? 0.7 : 0, zStone = zBase + rel * 1.05;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A honey-coloured Cotswold limestone frame with vertical stone mullions and a dripstone.
      const nLights = Math.max(2, Math.min(4, panes));
      part.addBox(-W * 0.5, -W * 0.5 + stW, y0, y1, zBackWall, zStone, COL.honeyStone);
      part.addBox(W * 0.5 - stW, W * 0.5, y0, y1, zBackWall, zStone, COL.honeyStone);
      part.addBox(-W * 0.5, W * 0.5, y1 - stW, y1, zBackWall, zStone, COL.honeyStone);
      part.addBox(-W * 0.5, W * 0.5, y0, y0 + stW * 0.72, zBackWall, zStone, COL.honeyStone);
      part.addSill(-W * 0.5 - 1.4, W * 0.5 + 1.4, y0, sillH, zBackWall, zBase + rel * 1.8, bev, COL.honeyStone);
      addCotswoldHoodMould(part, footprints2D, W * 0.5, H, Math.min(5.5, (y1 - y0) * 0.28), zBackWall, zBase + rel * 1.85, bev, brickD, COL.honeyStone);

      const clearW = W - stW * 2 - mullW * (nLights - 1);
      const lightW = clearW / nLights;
      const ly0 = y0 + stW * 0.72, ly1 = y1 - stW;
      for (let k = 0; k < nLights; k++) {
        const lx0 = -W * 0.5 + stW + k * (lightW + mullW), lx1 = lx0 + lightW;
        if (k > 0) part.addBox(lx0 - mullW, lx0, ly0 - 0.2, ly1 + 0.2, zBackWall, zStone * 0.95, COL.honeyStone);
        if (!winEmpty) part.addBox(lx0, lx1, ly0, ly1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
        addDiamondLeadGrid(part, lx0 - 0.1, lx1 + 0.1, ly0 - 0.1, ly1 + 0.1, zM0, zBase + rel * 0.52, Math.max(2.6, lightW * 0.45), barW * 0.72, COL.metal);
        innerLightLoops.push(rectLoop(lx0, lx1, ly0, ly1));
      }
      if (winEmpty) foil.addBox(-W * 0.5 + stW * 0.5, W * 0.5 - stW * 0.5, ly0 - 0.5, ly1 + 0.5, -0.24, -0.02, COL.foil, false);

      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, y0, y1), sillFootprint(-W * 0.5 - 1.4, W * 0.5 + 1.4, y0, sillH, zBase + rel * 1.8, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, y0, y1);
      wallHoleCenter = [0, (ly0 + ly1) * 0.5];
      break;
    }

    case "cottage_stable_door": {
      const stW = Math.max(2.2, W * 0.11), hoodZone = 2.2;
      const inHW = Math.max(3.6, W * 0.5 - stW), inTop = H - hoodZone - stW;
      const splitY = inTop * 0.52;
      const zBase = glueMode ? 0.7 : 0, zStone = zBase + rel * 1.05;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // Honey-stone surround with a Cotswold dripstone on top and a stone threshold.
      part.addBox(-W * 0.5, -inHW, 0, H - hoodZone, zBackWall, zStone, COL.honeyStone);
      part.addBox(inHW, W * 0.5, 0, H - hoodZone, zBackWall, zStone, COL.honeyStone);
      part.addBox(-W * 0.5, W * 0.5, inTop, H - hoodZone, zBackWall, zStone, COL.honeyStone);
      part.addBox(-W * 0.5 - 0.6, W * 0.5 + 0.6, 0, 1.3, zBackWall, zStone + 0.25, COL.stone);
      addCotswoldHoodMould(part, footprints2D, W * 0.5, H, 6.0, zBackWall, zBase + rel * 1.85, bev, brickD, COL.honeyStone);

      // LOWER HALF OF THE STABLE DOOR (it stands a small step proud of the upper half, with a Z brace and long strap hinges).
      const zLow = zBase + rel * 0.48, zUp = zBase + rel * 0.30;
      part.addBox(-inHW, inHW, 1.3, splitY - 0.35, zBackWall, zLow, COL.oakDark);
      const nPlanks = 5, pw = (inHW * 2) / nPlanks;
      for (let i = 0; i < nPlanks; i++) {
        part.addBox(-inHW + i * pw + 0.14, -inHW + (i + 1) * pw - 0.14, 1.4, splitY - 0.45, zLow, zLow + rel * 0.20, i % 2 === 0 ? COL.oak : COL.oakDark);
      }
      // A weatherboard on the dividing joint and iron strap hinges at the bottom and top.
      part.addSill(-inHW + 0.2, inHW - 0.2, splitY + 0.2, 0.85, zBackWall, zLow + rel * 0.55, bev, COL.oakDark);
      for (const hy of [splitY * 0.28, splitY * 0.82]) {
        part.addBox(-inHW, inHW * 0.45, hy - 0.55, hy + 0.55, zLow + rel * 0.20, zLow + rel * 0.48, COL.metal);
      }

      // UPPER HALF OF THE STABLE DOOR (oak frame with a muntin or diamond-pane window).
      const dBdr = Math.max(1.5, inHW * 0.22);
      const gx0 = -inHW + dBdr, gx1 = inHW - dBdr, gy0 = splitY + dBdr * 0.85, gy1 = inTop - dBdr;
      part.addBox(-inHW, gx0, splitY - 0.35, inTop, zBackWall, zUp + rel * 0.22, COL.oak);
      part.addBox(gx1, inHW, splitY - 0.35, inTop, zBackWall, zUp + rel * 0.22, COL.oak);
      part.addBox(gx0, gx1, splitY - 0.35, gy0, zBackWall, zUp + rel * 0.22, COL.oak);
      part.addBox(gx0, gx1, gy1, inTop, zBackWall, zUp + rel * 0.22, COL.oak);
      part.addBox(-inHW, -inHW + dBdr * 1.4, inTop - 2.6, inTop - 1.5, zUp + rel * 0.22, zUp + rel * 0.48, COL.metal);
      part.addExtrudedZ(circleLoop(inHW - dBdr * 0.55, splitY - 2.2, 0.75, 12), zLow + rel * 0.2, zLow + rel * 0.58, COL.metal);

      if (!winEmpty) part.addBox(gx0, gx1, gy0, gy1, zBackWall, zUp, COL.glass);
      else foil.addBox(gx0 - 0.6, gx1 + 0.6, gy0 - 0.5, gy1 + 0.5, -0.24, -0.02, COL.foil, false);
      if (panes >= 3) addDiamondLeadGrid(part, gx0 - 0.1, gx1 + 0.1, gy0 - 0.1, gy1 + 0.1, zM0, zUp + rel * 0.24, 3.4, barW * 0.75, COL.metal);
      else addMuntinGrid(part, gx0 - 0.2, gx1 + 0.2, gy0 - 0.2, gy1 + 0.2, zM0, zUp + rel * 0.24, 2, Math.max(2, panes), barW * 0.9, COL.oakDark);

      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, H - hoodZone), rectLoop(-W * 0.5 - 0.6, W * 0.5 + 0.6, 0, 1.3));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H - hoodZone);
      innerLightLoop = rectLoop(gx0, gx1, gy0, gy1); wallHoleCenter = [0, (gy0 + gy1) * 0.5];
      break;
    }

    case "cottage_vordach_eingang": {
      const roofPeakH = H, eaveY = H * 0.74, doorTop = H * 0.72;
      const doorOuterHW = W * 0.36, inHW = Math.max(3.6, doorOuterHW - frameW * 0.95);
      const zBase = glueMode ? 0.7 : 0, zFrame = zBase + rel * 0.95;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A natural stone door frame and an oak plank door with a small four-pane window.
      part.addBox(-doorOuterHW, -inHW, 0, doorTop, zBackWall, zFrame, COL.honeyStone);
      part.addBox(inHW, doorOuterHW, 0, doorTop, zBackWall, zFrame, COL.honeyStone);
      part.addBox(-doorOuterHW, doorOuterHW, doorTop - frameW, doorTop, zBackWall, zFrame, COL.honeyStone);
      part.addBox(-doorOuterHW - 1.0, doorOuterHW + 1.0, 0, 1.3, zBackWall, zFrame + 0.4, COL.stone);

      const zLeaf = zBase + rel * 0.35;
      const winHW = inHW * 0.52, wy0 = doorTop * 0.56, wy1 = doorTop * 0.80;
      if (!winEmpty) {
        part.addBox(-inHW, inHW, 1.3, doorTop - frameW, zBackWall, zLeaf, COL.oakDark);
        part.addBox(-winHW, winHW, wy0, wy1, zBackWall, zLeaf + 0.1, COL.glass);
      } else {
        part.addBox(-inHW, -winHW, 1.3, doorTop - frameW, zBackWall, zLeaf, COL.oakDark);
        part.addBox(winHW, inHW, 1.3, doorTop - frameW, zBackWall, zLeaf, COL.oakDark);
        part.addBox(-winHW, winHW, 1.3, wy0, zBackWall, zLeaf, COL.oakDark);
        part.addBox(-winHW, winHW, wy1, doorTop - frameW, zBackWall, zLeaf, COL.oakDark);
        foil.addBox(-winHW - 0.6, winHW + 0.6, wy0 - 0.5, wy1 + 0.5, -0.24, -0.02, COL.foil, false);
      }
      const nP = 5, pw = (inHW * 2) / nP;
      for (let i = 0; i < nP; i++) {
        const px0 = -inHW + i * pw + 0.14, px1 = -inHW + (i + 1) * pw - 0.14, c = i % 2 === 0 ? COL.oak : COL.oakDark;
        if (px1 <= -winHW - 0.2 || px0 >= winHW + 0.2) part.addBox(px0, px1, 1.4, doorTop - frameW - 0.1, zLeaf, zLeaf + rel * 0.18, c);
        else {
          part.addBox(px0, px1, 1.4, wy0 - 0.5, zLeaf, zLeaf + rel * 0.18, c);
          part.addBox(px0, px1, wy1 + 0.5, doorTop - frameW - 0.1, zLeaf, zLeaf + rel * 0.18, c);
        }
      }
      addMuntinGrid(part, -winHW - 0.2, winHW + 0.2, wy0 - 0.2, wy1 + 0.2, zM0, zLeaf + rel * 0.35, 2, Math.max(1, panes), barW * 0.85, COL.oakDark);
      part.addExtrudedZ(circleLoop(inHW - 1.8, doorTop * 0.44, 0.85, 12), zLeaf + rel * 0.18, zLeaf + rel * 0.58, COL.metal);

      // A timber-framed gabled canopy (porch hood) with a tiled roof and 45° oak braces (fully free of supports from Z = 0).
      const porchDepth = Math.max(6.2, rel * 2.5), roofT = 1.6;
      // The rear gable field, purlins and two tiled roof slopes.
      part.addExtrudedZ([[-W * 0.5 + 1.0, eaveY], [W * 0.5 - 1.0, eaveY], [0, roofPeakH - roofT * 0.6]], zBackWall, porchDepth * 0.88, COL.panel);
      part.addExtrudedZ([[-W * 0.5, eaveY - 0.4], [-W * 0.5 + 1.2, eaveY - 0.4], [0, roofPeakH - roofT], [0, roofPeakH]], 0, porchDepth, COL.roof);
      part.addExtrudedZ([[0, roofPeakH], [0, roofPeakH - roofT], [W * 0.5 - 1.2, eaveY - 0.4], [W * 0.5, eaveY - 0.4]], 0, porchDepth, COL.roof);
      // Two strong 45° oak braces to the left and right of the door.
      for (const sgn of [-1, 1]) {
        const bx = sgn * (doorOuterHW + 1.1);
        part.addExtrudedX([[0, eaveY - porchDepth * 0.88], [porchDepth * 0.86, eaveY], [0, eaveY]], bx - 0.85, bx + 0.85, COL.oakDark);
        footprints2D.push(rectLoop(bx - 0.85, bx + 0.85, eaveY - porchDepth * 0.88, eaveY));
      }

      footprints2D.push(
        rectLoop(-doorOuterHW, doorOuterHW, 0, eaveY),
        rectLoop(-doorOuterHW - 1.0, doorOuterHW + 1.0, 0, 1.3),
        [[-W * 0.5, eaveY - 0.4], [W * 0.5, eaveY - 0.4], [0, roofPeakH]]
      );
      wallHoleLoop = rectLoop(-doorOuterHW, doorOuterHW, 0, doorTop);
      innerLightLoop = rectLoop(-winHW, winHW, wy0, wy1); wallHoleCenter = [0, (wy0 + wy1) * 0.5];
      break;
    }

    case "cottage_bruchstein_sprossenfenster": {
      const sillH = 2.6, y0 = sillH;
      const brickSideW = Math.max(1.8, W * 0.085);
      const inHW = Math.max(3.0, W * 0.5 - brickSideW), fT = 1.1;
      const zBase = glueMode ? 0.65 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A narrow brick side reveal and a multi-part rustic rubble-stone sill.
      addToothedBrickJambs(part, footprints2D, inHW, y0, H, brickSideW * 0.82, brickSideW, zBackWall, zBase + rel * 0.45, zBase + rel * 0.92, COL.klinker, COL.brickA);
      const nStones = 4, totSillW = W + 1.6, sw = totSillW / nStones;
      for (let s = 0; s < nStones; s++) {
        const sx0 = -totSillW * 0.5 + s * sw + 0.14, sx1 = -totSillW * 0.5 + (s + 1) * sw - 0.14;
        const hVar = sillH - (s % 2 === 1 ? 0.25 : 0);
        const zVar = zBase + rel * (s % 2 === 0 ? 1.68 : 1.48);
        part.addSill(sx0, sx1, y0, hVar, zBackWall, zVar, bev, s % 2 === 0 ? COL.stone : COL.honeyStone);
      }
      part.addBox(-totSillW * 0.5, totSillW * 0.5, y0 - sillH * 0.85, y0, zBackWall, zBase + rel * 0.6, COL.stone, true, false);

      // A white two-casement timber window frame with a double central post and 2x3 muntins.
      const wx0 = -inHW + fT, wx1 = inHW - fT, wy0 = y0 + fT, wy1 = H - fT;
      part.addBox(-inHW, wx0, y0, H, zBackWall, zBase + rel * 0.78, COL.frame);
      part.addBox(wx1, inHW, y0, H, zBackWall, zBase + rel * 0.78, COL.frame);
      part.addBox(-inHW, inHW, wy1, H, zBackWall, zBase + rel * 0.78, COL.frame);
      part.addBox(-inHW, inHW, y0, wy0, zBackWall, zBase + rel * 0.78, COL.frame);

      if (!winEmpty) part.addBox(wx0, wx1, wy0, wy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(wx0 - 0.6, wx1 + 0.6, wy0 - 0.5, wy1 + 0.5, -0.24, -0.02, COL.foil, false);

      // A strong central meeting stile and fine horizontal muntins.
      part.addBox(-barW * 0.85, barW * 0.85, wy0 - 0.2, wy1 + 0.2, zM0, zBase + rel * 0.72, COL.frame);
      addMuntinGrid(part, wx0 - 0.2, wx1 + 0.2, wy0 - 0.2, wy1 + 0.2, zM0, zBase + rel * 0.55, 2, Math.max(2, panes + 1), barW * 0.85, COL.frame);

      footprints2D.push(rectLoop(-inHW, inHW, y0, H), sillFootprint(-totSillW * 0.5, totSillW * 0.5, y0, sillH, zBase + rel * 1.68, bev, brickD));
      wallHoleLoop = rectLoop(-inHW, inHW, y0, H); innerLightLoop = rectLoop(wx0, wx1, wy0, wy1); wallHoleCenter = [0, (wy0 + wy1) * 0.5];
      break;
    }

    case "cottage_rundbogen_klein": {
      const sillH = 2.0, y0 = sillH;
      const brickW = Math.max(2.0, W * 0.12);
      const inHW = Math.max(2.6, W * 0.5 - brickW), fT = Math.max(1.1, frameW * 0.68);
      const wIn = Math.max(1.8, inHW - fT);
      const inArch = variableArchLoop(inHW, y0, H - brickW, archPct, 20);
      const outArch = variableArchLoop(W * 0.5, y0, H, archPct, 20);
      const winIn = variableArchLoop(wIn, y0 + fT * 0.85, H - brickW - fT, archPct, 20);
      const spIn = variableArchSpec(0, wIn, y0 + fT * 0.85, H - brickW - fT, archPct);
      const spOut = variableArchSpec(0, inHW, y0, H - brickW, archPct);
      const zBase = glueMode ? 0.65 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A brick round arch with brick reveal, a rubble-stone sill and a continuous white muntin cross without gaps.
      addToothedBrickJambs(part, footprints2D, inHW, y0, spOut.ySpring, brickW * 0.78, brickW, zBackWall, zBase + rel * 0.42, zBase + rel * 0.92, COL.klinker, COL.brickA);
      addRadialBrickArch(part, footprints2D, inArch, outArch, zBackWall, zBase + rel * 0.42, zBase + rel * 0.95, COL.klinker, COL.brickA, true);
      addArchRingFrame(part, winIn, inArch, zBackWall, zBase + rel * 0.78, COL.frame);
      part.addSill(-W * 0.5 - 0.6, W * 0.5 + 0.6, y0, sillH, zBackWall, zBase + rel * 1.65, bev, COL.honeyStone);

      if (!winEmpty) part.addExtrudedZ(winIn, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW - 0.2, y0 + 0.2, H - brickW - 0.25, archPct, 18), -0.24, -0.02, COL.foil, false);

      addFittedArchMuntins(part, spIn, spOut, zM0, zBase + rel * 0.58, 2, Math.max(1, panes), barW, COL.frame, fT * 0.55);

      footprints2D.push(inArch, sillFootprint(-W * 0.5 - 0.6, W * 0.5 + 0.6, y0, sillH, zBase + rel * 1.65, bev, brickD));
      wallHoleLoop = inArch; innerLightLoop = winIn; wallHoleCenter = [0, (y0 + spIn.ySpring) * 0.5];
      break;
    }

    case "cottage_reetgaube_eyebrow": {
      // A curved English thatched dormer ("Eyebrow Thatch Dormer").
      const thatchT = Math.max(3.0, rel * 1.45), overZ = Math.max(2.4, rel * 1.25);
      const cheekT = Math.max(2.0, W * 0.08);
      const inHW = Math.max(3.5, W * 0.5 - thatchT - cheekT * 0.5);
      const winTop = Math.max(7.0, H - thatchT * 1.15);

      const bellPts = (hwSpan: number, baseY: number, peakY: number, segs = 22): Loop => {
        const pts = [[-hwSpan, baseY], [hwSpan, baseY]];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const x = hwSpan * (1 - 2 * t);
          const u = Math.cos((x / hwSpan) * Math.PI * 0.5);
          pts.push([x, baseY + (peakY - baseY) * (u * u * (1.15 - 0.15 * u))]);
        }
        return pts;
      };
      const outBell = bellPts(W * 0.5, 0.05, H, 22);
      const inBell = bellPts(W * 0.5 - thatchT * 0.92, 0.05, winTop + 1.2, 22);
      const winLoop = variableArchLoop(inHW, 1.8, winTop, 36, 20);
      const outerFrame = variableArchLoop(inHW + cheekT, 0.1, winTop + 1.4, 36, 20);
      const spIn = variableArchSpec(0, inHW, 1.8, winTop, 36);
      const spOut = variableArchSpec(0, inHW + cheekT, 0.1, winTop + 1.4, 36);

      for (let i = 2; i < inBell.length - 1; i++) {
        part.addRoofCutPrism([inBell[i], outBell[i], outBell[i + 1], inBell[i + 1]], overZ, tanA, COL.thatch, true, 0.99);
      }
      if (glueMode && !winEmpty) part.addRoofCutPrism(outerFrame, -0.6, tanA, COL.honeyStone);
      else {
        part.addRoofCutPrism([[-inHW - cheekT, 0.1], [-inHW, 0.1], [-inHW, winTop * 0.65], [-inHW - cheekT, winTop * 0.65]], 0, tanA, COL.honeyStone);
        part.addRoofCutPrism([[inHW, 0.1], [inHW + cheekT, 0.1], [inHW + cheekT, winTop * 0.65], [inHW, winTop * 0.65]], 0, tanA, COL.honeyStone);
        if (glueMode) part.addRoofCutPrism([[-inHW - cheekT, 0.1], [inHW + cheekT, 0.1], [inHW + cheekT, 1.8], [-inHW - cheekT, 1.8]], -0.6, tanA, COL.honeyStone);
      }
      addArchRingFrame(part, winLoop, outerFrame, -cheekT, 0.2, COL.frame);
      part.addSill(-inHW - 1.0, inHW + 1.0, 1.8, 1.2, -cheekT, rel * 1.25, bev, COL.honeyStone);

      const zM0 = winEmpty ? -cheekT : -0.1;
      if (!winEmpty) part.addExtrudedZ(winLoop, -0.6, -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.6, 1.3, winTop + 0.4, 36, 18), -cheekT - 0.24, -cheekT - 0.02, COL.foil, false);

      if (panes >= 3) addDiamondLeadGrid(part, -inHW - 0.35, inHW + 0.35, 1.4, winTop + 0.35, zM0, rel * 0.48, 3.6, barW * 0.75, COL.metal);
      else addFittedArchMuntins(part, spIn, spOut, zM0, rel * 0.5, 2, Math.max(1, panes), barW * 0.9, COL.frame, cheekT * 0.45);

      footprints2D.push(outBell.map(([x, y]) => [x, y / tanA]));
      roofHoleBox = [-inHW, inHW, -Math.max(4, (winTop * 0.7) / tanA), -2.2 / tanA];
      break;
    }

    case "cottage_aussenkamin": {
      // An external stepped cottage chimney of natural stone, optionally hollow all the way through for smoke.
      const rSmoke = chimneyHollow ? smokeDia * 0.5 : 0;
      const minShaft = chimneyHollow ? smokeDia + 3.8 : 7.0;
      const shaftW = Math.max(W * 0.54, minShaft);
      const effW = Math.max(W, shaftW + 5.0);
      const shaftD = Math.max(6.8, rel * 2.3, minShaft);
      const baseD = Math.max(shaftD + 3.6, rel * 3.6);
      const zHole = shaftD * 0.5;

      const y1Base = H * 0.36;
      const y1Roof = y1Base + Math.max(4.5, (baseD - shaftD) * 1.15); // A brick shoulder sloping at 45° or more.
      const y2Mid = H * 0.68;
      const y2Step = y2Mid + 3.0;
      const capY = H - 3.2;

      const addTier = (hwA: number, dA: number, yA: number, yB: number, col: Color) => {
        if (chimneyHollow) part.addHollowVerticalShaft(-hwA, hwA, 0, dA, () => yA, () => yB, rSmoke, 0, zHole, col, true);
        else part.addBox(-hwA, hwA, yA, yB, zBackWall, dA, col);
      };

      // 1) A wide chimney base with a sloping brick shoulder cap.
      addTier(effW * 0.5, baseD, 0, y1Base, COL.honeyStone);
      const nRoofSteps = 5;
      for (let s = 0; s < nRoofSteps; s++) {
        const t0 = s / nRoofSteps, t1 = (s + 1) / nRoofSteps;
        const hwS = effW * 0.5 + (shaftW * 0.58 - effW * 0.5) * t1;
        const dS = baseD + (shaftD * 1.08 - baseD) * t1;
        addTier(hwS + 0.25, dS + 0.25, y1Base + (y1Roof - y1Base) * t0, y1Base + (y1Roof - y1Base) * t1, s % 2 === 0 ? COL.roof : COL.klinker);
      }
      // 2) The middle shaft, a second small natural stone step, the upper chimney shaft, the chimney crown and a clay pot.
      addTier(shaftW * 0.58, shaftD * 1.08, y1Roof, y2Mid, COL.stone);
      addTier(shaftW * 0.54, shaftD * 1.04, y2Mid, y2Step, COL.trim);
      addTier(shaftW * 0.5, shaftD, y2Step, capY, COL.honeyStone);
      // A chimney head stepped at 45° with a round English clay chimney pot ("Chimney Pot") on top.
      addTier(shaftW * 0.5 + 0.8, shaftD + 0.8, capY, capY + 0.9, COL.trim);
      addTier(shaftW * 0.5 + 1.5, shaftD + 1.5, capY + 0.9, H - 1.2, COL.stone);
      const potR = chimneyHollow ? Math.max(rSmoke + 1.1, shaftD * 0.30) : shaftD * 0.28;
      part.loosePrisms?.push({
        axis: "y", points: circleLoop(0, zHole, potR, chimneyHollow ? 18 : 16), from: H - 1.2, to: H + 1.4,
        bore: chimneyHollow ? { radius: rSmoke, x: 0, z: zHole } : undefined,
      });
      const potUpright = p.chimneyPotUpright === true;
      if (chimneyHollow) {
        const potOut = circleLoop(0, zHole, potR, 18), potIn = circleLoop(0, zHole, rSmoke, 18);
        for (let i = 0; i < 18; i++) {
          const j = (i + 1) % 18;
          const o0 = [potOut[i][0], H - 1.2, potOut[i][1]], o1 = [potOut[j][0], H - 1.2, potOut[j][1]];
          const o0T = [potOut[i][0], H + 1.4, potOut[i][1]], o1T = [potOut[j][0], H + 1.4, potOut[j][1]];
          const i0 = [potIn[i][0], H - 1.2, potIn[i][1]], i1 = [potIn[j][0], H - 1.2, potIn[j][1]];
          const i0T = [potIn[i][0], H + 1.4, potIn[i][1]], i1T = [potIn[j][0], H + 1.4, potIn[j][1]];
          if (potUpright) {
            part.addQuad(o0, o0T, o1T, o1, COL.klinker);
            // One colour with the rest of the pot: Separate Parts sorts by colour and must not tear the closed pot in two.
            part.addQuad(i1, i1T, i0T, i0, COL.klinker);
            part.addQuad(i0T, i1T, o1T, o0T, COL.klinker);
            // Closed underneath too, so the pot is a closed body that joins the chimney's head.
            part.addQuad(i1, i0, o0, o1, COL.klinker);
          } else {
            part.addQuad(o0, o1, o1T, o0T, COL.klinker);
            // One colour with the rest of the pot: Separate Parts sorts by colour and must not tear the closed pot in two.
            part.addQuad(i1, i0, i0T, i1T, COL.klinker);
            part.addQuad(i0T, o0T, o1T, i1T, COL.klinker);
            // Closed underneath too, so the pot is a closed body that joins the chimney's head.
            part.addQuad(i1, o1, o0, i0, COL.klinker);
          }
        }
      } else {
        const potLoop = circleLoop(0, zHole, potR, 16);
        for (let i = 0; i < 16; i++) {
          const j = (i + 1) % 16;
          if (potUpright) {
            part.addQuad([potLoop[i][0], H - 1.2, potLoop[i][1]], [potLoop[i][0], H + 1.4, potLoop[i][1]], [potLoop[j][0], H + 1.4, potLoop[j][1]], [potLoop[j][0], H - 1.2, potLoop[j][1]], COL.klinker);
          } else {
            part.addQuad([potLoop[i][0], H - 1.2, potLoop[i][1]], [potLoop[j][0], H - 1.2, potLoop[j][1]], [potLoop[j][0], H + 1.4, potLoop[j][1]], [potLoop[i][0], H + 1.4, potLoop[i][1]], COL.klinker);
          }
          part.addTri(0, H + 1.4, zHole, potLoop[j][0], H + 1.4, potLoop[j][1], potLoop[i][0], H + 1.4, potLoop[i][1], COL.klinker);
          part.addTri(0, H - 1.2, zHole, potLoop[i][0], H - 1.2, potLoop[i][1], potLoop[j][0], H - 1.2, potLoop[j][1], COL.klinker);
        }
      }

      footprints2D.push(
        rectLoop(-effW * 0.5, effW * 0.5, 0, y1Roof),
        rectLoop(-shaftW * 0.58, shaftW * 0.58, y1Roof, y2Step),
        rectLoop(-shaftW * 0.5 - 1.5, shaftW * 0.5 + 1.5, y2Step, H)
      );
      wallHoleLoop = rectLoop(-effW * 0.45, effW * 0.45, 0, y1Base);
      break;
    }

    // =====================================================================
    // GROUP 0: BRICK TRIM AND EUROPEAN TOWNHOUSE
    // =====================================================================
    case "klinker_stichbogen_t_fenster": {
      const wWide = Math.max(3.6, W * 0.18), wNarrow = wWide * 0.62;
      const archThick = Math.max(3.4, H * 0.115);
      const inHW = Math.max(3.6, W * 0.5 - wWide);
      const sillBaseY = 3.2, y0 = sillBaseY + 2.2;
      const zBase = glueMode ? 0.65 : 0;
      const zMortar = zBase + rel * 0.48, zBrick = zBase + rel * 1.08;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      const inArch = variableArchLoop(inHW, y0, H - archThick, archPct, 24);
      const outArch = variableArchLoop(inHW + archThick * 0.95, y0, H, archPct, 24);
      const sp = variableArchSpec(0, inHW, y0, H - archThick, archPct);

      // 1) Toothed brick sides, a radial brick header course on top and brick ears at the sides at the impost.
      addToothedBrickJambs(part, footprints2D, inHW, y0, sp.ySpring, wNarrow, wWide, zBackWall, zMortar, zBrick, COL.klinker, COL.klinkerDark);
      addRadialBrickArch(part, footprints2D, inArch, outArch, zBackWall, zMortar, zBrick, COL.klinker, COL.klinkerDark, true);
      for (const sgn of [-1, 1]) {
        const ex0 = sgn < 0 ? -inHW - wWide : inHW + wNarrow * 0.4;
        const ex1 = sgn < 0 ? -inHW - wNarrow * 0.4 : inHW + wWide;
        part.addBox(ex0, ex1, sp.ySpring, Math.min(H - 1.2, sp.ySpring + 3.8), zBackWall, zMortar, COL.stone, true, false);
        part.addBox(ex0 + 0.08, ex1 - 0.08, sp.ySpring + 0.15, Math.min(H - 1.35, sp.ySpring + 1.8), zMortar, zBrick, COL.klinker);
        part.addBox(ex0 + 0.08, ex1 - 0.08, sp.ySpring + 2.0, Math.min(H - 1.35, sp.ySpring + 3.65), zMortar, zBrick, COL.klinkerDark);
        footprints2D.push(rectLoop(ex0, ex1, sp.ySpring, Math.min(H - 1.2, sp.ySpring + 3.8)));
      }

      // 2) A brick sill laid as a header course (bricks on end with stepped bricks below).
      const sillW = inHW + wNarrow + 0.6, zSillOut = zBrick + rel * 0.72;
      part.addSill(-sillW, sillW, y0, 2.2, zBackWall, zMortar + 0.25, bev, COL.stone);
      const nSillBricks = Math.max(7, Math.round((sillW * 2) / 2.1)), sbw = (sillW * 2) / nSillBricks;
      for (let b = 0; b < nSillBricks; b++) {
        part.addSill(-sillW + b * sbw + 0.12, -sillW + (b + 1) * sbw - 0.12, y0, 2.05, zMortar, zSillOut, bev, b % 2 === 0 ? COL.klinker : COL.klinkerDark);
      }
      // Two stepped brick courses below the sill.
      part.addBox(-inHW - wWide, inHW + wWide, 1.6, sillBaseY, zBackWall, zMortar, COL.stone, true, false);
      for (let k = 0; k < 4; k++) {
        const kx0 = -inHW - wWide + (k * (2 * (inHW + wWide))) / 4 + 0.12;
        const kx1 = -inHW - wWide + ((k + 1) * (2 * (inHW + wWide))) / 4 - 0.12;
        part.addBox(kx0, kx1, 1.72, sillBaseY - 0.12, zMortar, zBrick, k % 2 === 0 ? COL.klinkerDark : COL.klinker);
      }
      for (const sgn of [-1, 1]) {
        const bx0 = sgn < 0 ? -inHW - wNarrow : inHW * 0.35, bx1 = sgn < 0 ? -inHW * 0.35 : inHW + wNarrow;
        part.addBox(bx0, bx1, 0, 1.6, zBackWall, zMortar, COL.stone, true, false);
        part.addBox(bx0 + 0.1, bx1 - 0.1, 0.12, 1.48, zMortar, zBrick, COL.klinker);
        footprints2D.push(rectLoop(bx0, bx1, 0, 1.6));
      }
      footprints2D.push(rectLoop(-inHW - wWide, inHW + wWide, 1.6, y0));

      // 3) A recessed light timber window frame (a T-shaped window with transom and fanlight).
      const fT = Math.max(1.1, frameW * 0.72);
      const winInLoop = variableArchLoop(Math.max(2.0, inHW - fT), y0 + fT * 0.85, H - archThick - fT * 0.9, archPct, 24);
      addArchRingFrame(part, winInLoop, inArch, zBackWall, zBase + rel * 0.58, COL.frame);

      if (!winEmpty) part.addExtrudedZ(winInLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW - 0.2, y0 + 0.2, H - archThick - 0.2, archPct, 20), -0.24, -0.02, COL.foil, false);

      const transY = y0 + (sp.ySpring - y0) * 0.68;
      part.addBox(-inHW + 0.2, inHW - 0.2, transY - barW * 0.65, transY + barW * 0.65, zM0, zBase + rel * 0.55, COL.frame);
      if (panes >= 1) {
        // The central post below (a T-shaped window).
        part.addBox(-barW * 0.55, barW * 0.55, y0 + fT * 0.6, transY, zM0, zBase + rel * 0.52, COL.frame);
        if (panes >= 2) addMuntinGrid(part, -inHW + fT * 0.6, inHW - fT * 0.6, y0 + fT * 0.6, transY, zM0, zBase + rel * 0.44, 2, panes, barW * 0.8, COL.frame);
      }

      wallHoleLoop = inArch; innerLightLoop = winInLoop; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "klinker_stichbogen_oberlichttuer": {
      const wWide = Math.max(3.6, W * 0.17), wNarrow = wWide * 0.62;
      const archThick = Math.max(3.4, H * 0.09);
      const inHW = Math.max(3.8, W * 0.5 - wWide);
      const zBase = glueMode ? 0.65 : 0;
      const zMortar = zBase + rel * 0.48, zBrick = zBase + rel * 1.08;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      const inArch = variableArchLoop(inHW, 0, H - archThick, archPct, 24);
      const outArch = variableArchLoop(inHW + archThick * 0.95, 0, H, archPct, 24);
      const sp = variableArchSpec(0, inHW, 0, H - archThick, archPct);

      addToothedBrickJambs(part, footprints2D, inHW, 0, sp.ySpring, wNarrow, wWide, zBackWall, zMortar, zBrick, COL.klinker, COL.klinkerDark);
      addRadialBrickArch(part, footprints2D, inArch, outArch, zBackWall, zMortar, zBrick, COL.klinker, COL.klinkerDark, true);
      for (const sgn of [-1, 1]) {
        const ex0 = sgn < 0 ? -inHW - wWide : inHW + wNarrow * 0.4, ex1 = sgn < 0 ? -inHW - wNarrow * 0.4 : inHW + wWide;
        part.addBox(ex0, ex1, sp.ySpring, Math.min(H - 1.0, sp.ySpring + 3.6), zBackWall, zMortar, COL.stone, true, false);
        part.addBox(ex0 + 0.08, ex1 - 0.08, sp.ySpring + 0.14, Math.min(H - 1.15, sp.ySpring + 3.45), zMortar, zBrick, COL.klinker);
        footprints2D.push(rectLoop(ex0, ex1, sp.ySpring, Math.min(H - 1.0, sp.ySpring + 3.6)));
      }

      // A dark timber frame, a door leaf with four panels and a fanlight under a segmental arch divided in two.
      const fT = Math.max(1.1, frameW * 0.65);
      const doorInLoop = variableArchLoop(Math.max(2.4, inHW - fT), 1.1, H - archThick - fT * 0.85, archPct, 24);
      addArchRingFrame(part, doorInLoop, inArch, zBackWall, zBase + rel * 0.65, COL.shopDark);
      part.addBox(-inHW, inHW, 0, 1.1, zBackWall, zBase + rel * 0.95, COL.stone);

      const transY = sp.ySpring * 0.78;
      part.addBox(-inHW + 0.2, inHW - 0.2, transY - fT * 0.55, transY + fT * 0.55, zBackWall, zBase + rel * 0.68, COL.shopDark);

      // The fanlight (open for a film or filled) with a vertical division.
      const transLoop = variableArchLoop(Math.max(2.2, inHW - fT), transY + fT * 0.55, H - archThick - fT * 0.85, archPct, 20);
      if (!winEmpty) part.addExtrudedZ(transLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW - 0.3, transY, H - archThick - 0.2, archPct, 18), -0.24, -0.02, COL.foil, false);
      const nTrans = Math.max(1, panes);
      for (let k = 1; k < nTrans; k++) {
        const tx = -(inHW - fT) + (2 * (inHW - fT) * k) / nTrans;
        part.addBox(tx - barW * 0.5, tx + barW * 0.5, transY, archYAtX(sp, tx) - fT * 0.35, zM0, zBase + rel * 0.55, COL.shopDark);
      }

      // The door leaf with four panels below.
      const zLeaf = zBase + rel * 0.28;
      part.addBox(-inHW + fT, inHW - fT, 1.1, transY - fT * 0.55, zBackWall, zLeaf, COL.shopDark);
      const padX = Math.max(1.1, (inHW - fT) * 0.22), cw = ((inHW - fT) * 2 - padX * 3) * 0.5;
      const midLockY = 1.1 + (transY - 1.1) * 0.46;
      if (cw > 0.8) {
        for (let c = 0; c < 2; c++) {
          const px0 = -inHW + fT + padX + c * (cw + padX), px1 = px0 + cw;
          part.addBox(px0, px1, 2.8, midLockY - 1.1, zLeaf, zLeaf + rel * 0.24, COL.panel);
          part.addBox(px0, px1, midLockY + 1.1, transY - fT - 1.2, zLeaf, zLeaf + rel * 0.24, COL.panel);
        }
      }
      part.addBox(-1.4, 1.4, midLockY - 0.35, midLockY + 0.35, zLeaf, zLeaf + rel * 0.48, COL.metal);

      wallHoleLoop = inArch; innerLightLoop = transLoop; wallHoleCenter = [0, (transY + H - archThick) * 0.5];
      break;
    }

    case "stichbogen_bretterlaeden_gitter": {
      const sillH = 1.6, y0 = sillH;
      const inHW = Math.max(2.6, W * 0.5 - frameW);
      const outArch = variableArchLoop(W * 0.5, y0, H, archPct, 22);
      const inArch = variableArchLoop(inHW, y0 + frameW * 0.7, H - frameW, archPct, 22);
      const sp = variableArchSpec(0, inHW, y0 + frameW * 0.7, H - frameW, archPct);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addSill(-W * 0.5 - 1.2, W * 0.5 + 1.2, y0, sillH, zBackWall, zBase + rel * 1.75, bev, COL.stone);

      if (!winEmpty) part.addExtrudedZ(inArch, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.7, y0 + 0.2, H - frameW * 0.35, archPct, 20), -0.24, -0.02, COL.foil, false);

      // Continuous 2x3 window muntins without gaps up into the arch frame, and a wrought-iron balustrade.
      const spOut = variableArchSpec(0, W * 0.5, y0, H, archPct);
      addFittedArchMuntins(part, sp, spOut, zM0, zBase + rel * 0.5, 2, Math.max(1, panes), barW, COL.frame, frameW * 0.48);

      // A wrought-iron balustrade in the lower quarter.
      const railTop = y0 + (sp.ySpring - y0) * 0.28, zRail = zBase + rel * 0.98;
      part.addBox(-inHW - 0.3, inHW + 0.3, railTop - 0.45, railTop + 0.35, zM0, zRail, COL.metal);
      part.addBox(-inHW - 0.3, inHW + 0.3, y0 + frameW * 0.65, y0 + frameW * 0.65 + 0.55, zM0, zRail, COL.metal);
      const nBars = Math.max(5, Math.round((inHW * 2) / 1.8));
      for (let b = 1; b < nBars; b++) {
        const bx = -inHW + (2 * inHW * b) / nBars;
        part.addBox(bx - 0.24, bx + 0.24, y0 + frameW * 0.65, railTop, zM0, zRail - 0.08, COL.metal);
      }

      const shutW = Math.max(3.4, inHW * 0.88);
      addFlatBoardShutters(part, footprints2D, W * 0.5, shutW, y0, sp.ySpring + 0.6, zBase, rel, COL.panel, COL.leaf);
      footprints2D.push(outArch, sillFootprint(-W * 0.5 - 1.2, W * 0.5 + 1.2, y0, sillH, zBase + rel * 1.75, bev, brickD));
      wallHoleLoop = outArch; innerLightLoop = inArch; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "stichbogen_scheunentor_glatt":
    case "stichbogen_holztuer_schmal": {
      const isWideGate = model.id === "stichbogen_scheunentor_glatt";
      const casW = Math.max(2.0, W * (isWideGate ? 0.065 : 0.12));
      const inHW = Math.max(3.2, W * 0.5 - casW);
      const outArch = variableArchLoop(W * 0.5, 0, H, archPct, 24);
      const inArch = variableArchLoop(inHW, 0.9, H - casW, archPct, 24);
      const sp = variableArchSpec(0, inHW, 0.9, H - casW, archPct);
      const zBase = glueMode ? 0.65 : 0;

      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 1.0, COL.frame);
      part.addBox(-W * 0.5, W * 0.5, 0, 1.0, zBackWall, zBase + rel * 0.95, COL.stone);

      const zLeaf = zBase + rel * 0.28;
      const leafBaseCol = isWideGate ? COL.shutter : COL.panel;
      const leafAltCol = isWideGate ? COL.stone : COL.leaf;
      part.addExtrudedZ(inArch, zBackWall, zLeaf, COL.shopDark, true);

      const nPlanks = isWideGate ? Math.max(6, (panes + 2) * 2) : Math.max(4, panes + 2);
      const pw = (inHW * 2) / nPlanks;
      for (let i = 0; i < nPlanks; i++) {
        const px0 = -inHW + i * pw + 0.16, px1 = -inHW + (i + 1) * pw - 0.16;
        const topY = Math.min(archYAtX(sp, px0), archYAtX(sp, px1)) - 0.15;
        part.addBox(px0, px1, 1.0, topY, zLeaf, zLeaf + rel * 0.22, i % 2 === 0 ? leafBaseCol : leafAltCol);
      }
      if (isWideGate) {
        // A central meeting rail and a subtle gate handle.
        part.addBox(-0.45, 0.45, 1.0, sp.H - 0.2, zLeaf + rel * 0.22, zLeaf + rel * 0.45, leafBaseCol);
        part.addExtrudedZ(circleLoop(-1.8, sp.ySpring * 0.46, 0.9, 12), zLeaf + rel * 0.22, zLeaf + rel * 0.6, COL.metal);
      } else {
        part.addExtrudedZ(circleLoop(-inHW * 0.65, sp.ySpring * 0.48, 0.85, 12), zLeaf + rel * 0.22, zLeaf + rel * 0.6, COL.metal);
      }

      footprints2D.push(outArch);
      wallHoleLoop = outArch; wallHoleCenter = [0, sp.ySpring * 0.5];
      break;
    }

    case "franz_bogenfenster_schlussstein": {
      const sillH = 1.8, y0 = sillH;
      const casW = Math.max(2.4, W * 0.13), inHW = Math.max(2.8, W * 0.5 - casW);
      const outArch = variableArchLoop(W * 0.5, y0, H - 1.0, archPct, 24);
      const inArch = variableArchLoop(inHW, y0 + 1.0, H - 1.0 - casW * 0.92, archPct, 24);
      const sp = variableArchSpec(0, inHW, y0 + 1.0, H - 1.0 - casW * 0.92, archPct);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A wide light natural stone surround with a raised wedge keystone and impost blocks.
      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 0.95, COL.frame);
      const keyPoly = [[-1.6, H - 1.0 - casW * 1.02], [1.6, H - 1.0 - casW * 1.02], [2.2, H + 0.6], [-2.2, H + 0.6]];
      part.addExtrudedZ(keyPoly, zBackWall, zBase + rel * 1.45, COL.trim);
      for (const sgn of [-1, 1]) {
        const ix0 = sgn < 0 ? -W * 0.5 - 0.6 : inHW, ix1 = sgn < 0 ? -inHW : W * 0.5 + 0.6;
        part.addBox(ix0, ix1, sp.ySpring - 1.2, sp.ySpring + 1.4, zBackWall, zBase + rel * 1.2, COL.trim);
        footprints2D.push(rectLoop(ix0, ix1, sp.ySpring - 1.2, sp.ySpring + 1.4));
      }
      part.addSill(-W * 0.5 - 0.8, W * 0.5 + 0.8, y0, sillH, zBackWall, zBase + rel * 1.65, bev, COL.frame);

      if (!winEmpty) part.addExtrudedZ(inArch, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.8, y0 + 0.3, H - 1.0 - casW * 0.35, archPct, 20), -0.24, -0.02, COL.foil, false);

      // A French 2x3 muntin cross without gaps up into the arch frame.
      const spOut = variableArchSpec(0, W * 0.5, y0, H - 1.0, archPct);
      addFittedArchMuntins(part, sp, spOut, zM0, zBase + rel * 0.56, 2, Math.max(1, panes), barW * 1.1, COL.frame, 0.55);

      footprints2D.push(outArch, keyPoly, sillFootprint(-W * 0.5 - 0.8, W * 0.5 + 0.8, y0, sillH, zBase + rel * 1.65, bev, brickD));
      wallHoleLoop = outArch; innerLightLoop = inArch; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "bistro_glastuer_schlussstein": {
      const casW = Math.max(2.5, W * 0.13), inHW = Math.max(3.4, W * 0.5 - casW);
      const outArch = variableArchLoop(W * 0.5, 0, H - 1.0, archPct, 24);
      const inArch = variableArchLoop(inHW, 1.1, H - 1.0 - casW * 0.9, archPct, 24);
      const sp = variableArchSpec(0, inHW, 1.1, H - 1.0 - casW * 0.9, archPct);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // The stone surround, keystone and impost blocks.
      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 1.0, COL.frame);
      const keyPoly = [[-1.8, H - 1.0 - casW], [1.8, H - 1.0 - casW], [2.4, H + 0.6], [-2.4, H + 0.6]];
      part.addExtrudedZ(keyPoly, zBackWall, zBase + rel * 1.5, COL.trim);
      for (const sgn of [-1, 1]) {
        const ix0 = sgn < 0 ? -W * 0.5 - 0.6 : inHW, ix1 = sgn < 0 ? -inHW : W * 0.5 + 0.6;
        part.addBox(ix0, ix1, sp.ySpring - 1.2, sp.ySpring + 1.5, zBackWall, zBase + rel * 1.22, COL.trim);
        footprints2D.push(rectLoop(ix0, ix1, sp.ySpring - 1.2, sp.ySpring + 1.5));
      }
      part.addBox(-W * 0.5, W * 0.5, 0, 1.1, zBackWall, zBase + rel * 1.05, COL.frame);

      // A lower timber apron, two tall café door panes and a fanlight in four parts under the arch.
      const kickY = H * 0.26, transY = sp.ySpring * 0.86, dStile = 1.1;
      part.addBox(-inHW, inHW, 1.1, kickY, zBackWall, zBase + rel * 0.45, COL.shopDark);
      for (const sgn of [-1, 1]) {
        const px0 = sgn < 0 ? -inHW + 1.2 : 0.8, px1 = sgn < 0 ? -0.8 : inHW - 1.2;
        if (px1 - px0 > 1.0) part.addBox(px0, px1, 2.3, kickY - 1.2, zBase + rel * 0.45, zBase + rel * 0.68, COL.panel);
      }
      // The outer door stiles, the middle stile and the transom.
      part.addBox(-inHW, -inHW + dStile, kickY, transY, zBackWall, zBase + rel * 0.55, COL.shopDark);
      part.addBox(inHW - dStile, inHW, kickY, transY, zBackWall, zBase + rel * 0.55, COL.shopDark);
      part.addBox(-0.65, 0.65, kickY, transY, zBackWall, zBase + rel * 0.58, COL.shopDark);
      part.addBox(-inHW, inHW, transY - 0.65, transY + 0.65, zBackWall, zBase + rel * 0.62, COL.shopDark);

      const glassLoop = variableArchLoop(inHW - 0.1, kickY, H - 1.0 - casW * 0.9, archPct, 22);
      if (!winEmpty) part.addExtrudedZ(glassLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.6, kickY - 0.4, H - 1.0 - casW * 0.4, archPct, 20), -0.24, -0.02, COL.foil, false);

      const fanBars = Math.max(2, panes + 1);
      for (let k = 1; k <= fanBars; k++) {
        const fx = -inHW + (2 * inHW * k) / (fanBars + 1);
        part.addBox(fx - barW * 0.45, fx + barW * 0.45, transY, archYAtX(sp, fx) + 0.45, zM0, zBase + rel * 0.52, COL.shopDark);
      }

      footprints2D.push(outArch, keyPoly);
      wallHoleLoop = outArch; innerLightLoop = glassLoop; wallHoleCenter = [0, (kickY + transY) * 0.5];
      break;
    }

    case "hotel_bogensprossenfenster": {
      const sillH = 1.5, y0 = sillH;
      const rimW = Math.max(1.4, W * 0.075), inHW = Math.max(3.0, W * 0.5 - rimW);
      const outArch = variableArchLoop(W * 0.5, y0, H, archPct, 24);
      const inArch = variableArchLoop(inHW, y0 + rimW * 0.75, H - rimW, archPct, 24);
      const sp = variableArchSpec(0, inHW, y0 + rimW * 0.75, H - rimW, archPct);
      const zBase = glueMode ? 0.65 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addSill(-W * 0.5 - 1.1, W * 0.5 + 1.1, y0, sillH, zBackWall, zBase + rel * 1.75, bev, COL.trim);

      if (!winEmpty) part.addExtrudedZ(inArch, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.6, y0 + 0.25, H - rimW * 0.35, archPct, 22), -0.24, -0.02, COL.foil, false);

      // A continuous central post and evenly spaced horizontal muntins without gaps, right into the arch frame.
      const spOut = variableArchSpec(0, W * 0.5, y0, H, archPct);
      addFittedArchMuntins(part, sp, spOut, zM0, zBase + rel * 0.56, 2, Math.max(2, panes + 1), barW, COL.frame, rimW * 0.52);

      footprints2D.push(outArch, sillFootprint(-W * 0.5 - 1.1, W * 0.5 + 1.1, y0, sillH, zBase + rel * 1.75, bev, brickD));
      wallHoleLoop = outArch; innerLightLoop = inArch; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "symmetrische_ladenfront": {
      const fasciaBot = H * 0.80, fasciaTop = H - 1.3;
      const stallH = H * 0.21;
      const pilW = Math.max(1.6, W * 0.035);
      const doorHW = Math.max(4.5, W * 0.125);
      const winL0 = -W * 0.5 + pilW, winL1 = -doorHW - pilW;
      const winR0 = doorHW + pilW, winR1 = W * 0.5 - pilW;
      const wy0 = stallH + 0.9, wy1 = fasciaBot - 0.8;
      const zBase = glueMode ? 0.75 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // Four vertical pilasters and two apron panels at the sides (stallrisers) in a fine dark olive grey.
      for (const [px0, px1] of [[-W * 0.5, winL0], [winL1, -doorHW], [doorHW, winR0], [winR1, W * 0.5]]) {
        part.addBox(px0, px1, 0, fasciaBot, zBackWall, zBase + rel * 1.05, COL.shopDark);
      }
      for (const [wx0, wx1] of [[winL0, winL1], [winR0, winR1]]) {
        part.addBox(wx0, wx1, 0, stallH, zBackWall, zBase + rel * 0.88, COL.shopDark);
        part.addBox(wx0 + 0.9, wx1 - 0.9, 1.2, stallH - 1.0, zBase + rel * 0.88, zBase + rel * 1.12, COL.metal);
        part.addSill(wx0 - 0.3, wx1 + 0.3, wy0, 0.9, zBackWall, zBase + rel * 1.35, bev, COL.shopDark);
        part.addBox(wx0, wx1, wy1, fasciaBot, zBackWall, zBase + rel * 0.88, COL.shopDark);
        if (!winEmpty) part.addBox(wx0, wx1, wy0, wy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
        else foil.addBox(wx0 - 0.6, wx1 + 0.6, wy0 - 0.5, wy1 + 0.5, -0.24, -0.02, COL.foil, false);
        addMuntinGrid(part, wx0 - 0.2, wx1 + 0.2, wy0 - 0.2, wy1 + 0.2, zM0, zBase + rel * 0.65, 3, Math.max(2, panes + 1), barW * 0.85, COL.shopDark);
      }

      // A recessed shop door in the middle with a panel below, a glazed door and a fanlight.
      const dKickY = stallH + 2.2, dTransY = fasciaBot - 5.2;
      part.addBox(-doorHW, doorHW, 0, dKickY, zBackWall, zBase + rel * 0.62, COL.shopDark);
      part.addBox(-doorHW + 1.4, doorHW - 1.4, 1.5, dKickY - 1.2, zBase + rel * 0.62, zBase + rel * 0.88, COL.metal);
      part.addBox(-doorHW, -doorHW + 1.1, dKickY, fasciaBot, zBackWall, zBase + rel * 0.75, COL.shopDark);
      part.addBox(doorHW - 1.1, doorHW, dKickY, fasciaBot, zBackWall, zBase + rel * 0.75, COL.shopDark);
      part.addBox(-doorHW, doorHW, dTransY - 0.7, dTransY + 0.7, zBackWall, zBase + rel * 0.82, COL.shopDark);
      part.addBox(-doorHW, doorHW, fasciaBot - 1.0, fasciaBot, zBackWall, zBase + rel * 0.82, COL.shopDark);
      part.addBox(-barW * 0.5, barW * 0.5, dKickY, dTransY, zM0, zBase + rel * 0.58, COL.shopDark);
      if (!winEmpty) part.addBox(-doorHW + 1.1, doorHW - 1.1, dKickY, fasciaBot - 1.0, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-doorHW + 0.5, doorHW - 0.5, dKickY - 0.4, fasciaBot - 0.5, -0.24, -0.02, COL.foil, false);

      // A continuous cornice band on top and optional 3D lettering.
      part.addBox(-W * 0.5 - 0.5, W * 0.5 + 0.5, fasciaBot, fasciaTop, zBackWall, zBase + rel * 1.12, COL.shopDark);
      part.addSill(-W * 0.5 - 1.3, W * 0.5 + 1.3, H, 1.5, zBackWall, zBase + rel * 1.85, bev, COL.shopDark);
      if (signText && signText.trim()) {
        addText3D(part, signText, 0, (fasciaBot + fasciaTop) * 0.5, W * 0.82, (fasciaTop - fasciaBot) * 0.60, zBase + rel * 1.12, zBase + rel * 1.68, COL.gold);
      }

      footprints2D.push(
        rectLoop(-W * 0.5, W * 0.5, 0, fasciaBot),
        rectLoop(-W * 0.5 - 0.5, W * 0.5 + 0.5, fasciaBot, fasciaTop),
        sillFootprint(-W * 0.5 - 1.3, W * 0.5 + 1.3, H, 1.5, zBase + rel * 1.85, bev, brickD)
      );
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      innerLightLoops.push(
        rectLoop(winL0, winL1, wy0, wy1),
        rectLoop(-doorHW + 1.1, doorHW - 1.1, dKickY, fasciaBot - 1.0),
        rectLoop(winR0, winR1, wy0, wy1)
      );
      wallHoleCenter = [0, (wy0 + wy1) * 0.5];
      break;
    }

    case "rechteckfenster_bretterlaeden": {
      const sillH = 1.5, y0 = sillH, inHW = Math.max(2.5, W * 0.5 - frameW), y1 = H - frameW;
      const zBase = glueMode ? 0.7 : 0, zFrame1 = zBase + rel * 0.88;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      part.addBox(-W * 0.5, -inHW, y0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(inHW, W * 0.5, y0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-W * 0.5, W * 0.5, y1, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, y0, y0 + frameW * 0.7, zBackWall, zFrame1, COL.frame);
      part.addSill(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBackWall, zBase + rel * 1.65, bev, COL.trim);

      const gy0 = y0 + frameW * 0.7;
      if (!winEmpty) part.addBox(-inHW, inHW, gy0, y1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.8, inHW + 0.8, gy0 - 0.5, y1 + 0.5, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, gy0 - 0.25, y1 + 0.25, zM0, zBase + rel * 0.55, 2, Math.max(2, panes + 1), barW, COL.frame);

      const shutW = Math.max(3.2, inHW * 0.88);
      addFlatBoardShutters(part, footprints2D, W * 0.5, shutW, y0, H, zBase, rel, COL.shutter, COL.stone);
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, y0, H), sillFootprint(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBase + rel * 1.65, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, y0, H); innerLightLoop = rectLoop(-inHW, inHW, gy0, y1); wallHoleCenter = [0, (gy0 + y1) * 0.5];
      break;
    }

    case "stadthaustuer_quader_oberlicht": {
      const quoinW = Math.max(2.6, W * 0.14), inHW = Math.max(3.2, W * 0.5 - quoinW);
      const lintelH = Math.max(2.6, H * 0.07), inTop = H - lintelH;
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // Toothed light natural stone quoins left and right and a stone lintel on top.
      const nQuoins = 7, qh = inTop / nQuoins;
      for (let i = 0; i < nQuoins; i++) {
        const qy0 = i * qh + 0.1, qy1 = (i + 1) * qh - 0.1;
        const extra = (i % 2 === 0) ? 1.5 : 0;
        const zQ = zBase + rel * ((i % 2 === 0) ? 1.08 : 0.88);
        part.addBox(-W * 0.5 - extra, -inHW, qy0, qy1, zBackWall, zQ, COL.frame);
        part.addBox(inHW, W * 0.5 + extra, qy0, qy1, zBackWall, zQ, COL.frame);
        footprints2D.push(rectLoop(-W * 0.5 - extra, -inHW, qy0, qy1), rectLoop(inHW, W * 0.5 + extra, qy0, qy1));
      }
      part.addBox(-W * 0.5 - 1.2, W * 0.5 + 1.2, inTop + 0.1, H, zBackWall, zBase + rel * 1.08, COL.frame);
      footprints2D.push(rectLoop(-W * 0.5 - 1.2, W * 0.5 + 1.2, inTop, H), rectLoop(-inHW, inHW, 0, inTop));

      // A dark door frame, a rectangular fanlight and a door with three panels (large at the top, narrow in the middle, then the bottom).
      const transY = inTop * 0.80, fT = 1.0;
      part.addBox(-inHW, -inHW + fT, 0, inTop, zBackWall, zBase + rel * 0.65, COL.shopDark);
      part.addBox(inHW - fT, inHW, 0, inTop, zBackWall, zBase + rel * 0.65, COL.shopDark);
      part.addBox(-inHW, inHW, inTop - fT, inTop, zBackWall, zBase + rel * 0.65, COL.shopDark);
      part.addBox(-inHW, inHW, transY - fT * 0.6, transY + fT * 0.6, zBackWall, zBase + rel * 0.72, COL.shopDark);
      part.addBox(-inHW, inHW, 0, 1.0, zBackWall, zBase + rel * 0.9, COL.trim);

      const gx0 = -inHW + fT, gx1 = inHW - fT, gy0 = transY + fT * 0.6, gy1 = inTop - fT;
      if (!winEmpty) part.addBox(gx0, gx1, gy0, gy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(gx0 - 0.6, gx1 + 0.6, gy0 - 0.4, gy1 + 0.4, -0.24, -0.02, COL.foil, false);
      if (panes >= 2) addMuntinGrid(part, gx0, gx1, gy0, gy1, zM0, zBase + rel * 0.55, panes, 1, barW * 0.85, COL.shopDark);

      const zLeaf = zBase + rel * 0.32, dTop = transY - fT * 0.6;
      part.addBox(gx0, gx1, 1.0, dTop, zBackWall, zLeaf, COL.shopDark);
      const px0 = gx0 + 1.5, px1 = gx1 - 1.5;
      if (px1 - px0 > 1.5) {
        part.addBox(px0, px1, 2.4, dTop * 0.30, zLeaf, zLeaf + rel * 0.25, COL.metal);
        part.addBox(px0, px1, dTop * 0.34, dTop * 0.44, zLeaf, zLeaf + rel * 0.25, COL.metal);
        part.addBox(px0, px1, dTop * 0.48, dTop - 1.4, zLeaf, zLeaf + rel * 0.25, COL.metal);
        part.addExtrudedZ(circleLoop(0, dTop * 0.39, 0.7, 12), zLeaf + rel * 0.25, zLeaf + rel * 0.58, COL.gold);
      }

      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H); innerLightLoop = rectLoop(gx0, gx1, gy0, gy1); wallHoleCenter = [0, (gy0 + gy1) * 0.5];
      break;
    }

    case "ziegelbogen_rollschicht": {
      // A brick arch on its own (Discussion #2676), to set over a recess or an opening that is already in the wall: one
      // to three rings of bricks on edge, each brick pointing to the arch's centre. The width is the opening's (the
      // recess's) width and the height how high the opening rises above the springing line, y = 0, where the arch sits
      // on the recess's top corners; the rings go round it. An opening rising less than half its width gives a
      // segmental arch, half its width a round one and more a pointed one, its two halves turning about two centres.
      const rings = Math.max(1, Math.min(3, panes || 1));
      const ringD = Math.max(1.4, W * 0.1);
      const gap = Math.max(0.15, ringD * 0.07);
      const zBase = glueMode ? 0.4 : 0, zMortar = zBase + rel * 0.4, zBrick = zBase + rel;
      const hw = W * 0.5, rise = Math.max(0.5, H);
      // A point of the arch at s from 0 (right springing) to 1 (left springing), s in proportion to the length along
      // the intrados, `off` mm out from the intrados.
      let pointAt: (s: number, off: number) => Pt;
      const pointed = rise > hw;
      if (!pointed) {
        // Segmental or round: every ring about the one centre.
        const R = (hw * hw + rise * rise) / (2 * rise), cy = rise - R, halfAng = Math.atan2(hw, R - rise);
        pointAt = (s, off) => {
          const a = halfAng * (1 - 2 * s);
          return [(R + off) * Math.sin(a), cy + (R + off) * Math.cos(a)];
        };
      } else {
        // Pointed: each half turns about its own centre on the springing line, c beyond the middle; each ring's two
        // halves meet at its own apex, straight above the middle.
        const c = (rise * rise - hw * hw) / (2 * hw), R = hw + c;
        pointAt = (s, off) => {
          const apex = Math.acos(Math.min(1, c / (R + off)));
          const t = apex * 2 * (s <= 0.5 ? s : 1 - s), side = s <= 0.5 ? 1 : -1;
          return [side * (-c + (R + off) * Math.cos(t)), (R + off) * Math.sin(t)];
        };
      }
      // The length along the middle of the rings, to give every ring bricks of about the same width.
      const lengthAt = (off: number) => {
        let length = 0;
        for (let i = 0; i < 48; i++) {
          const a = pointAt(i / 48, off), b = pointAt((i + 1) / 48, off);
          length += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        return length;
      };
      const brickW = Math.max(0.9, ringD * 0.36);
      for (let r = 0; r < rings; r++) {
        const off0 = r * ringD, off1 = off0 + ringD;
        const ringLen = lengthAt((off0 + off1) * 0.5);
        // An odd count puts a key brick at the crown of a segmental or round arch, an even one a joint at the apex of
        // a pointed arch, where its two halves meet.
        let count = Math.max(3, Math.round(ringLen / brickW));
        if (count % 2 === (pointed ? 1 : 0)) count += 1;
        const gapS = gap / Math.max(1e-3, ringLen);
        const bIn = r === 0 ? off0 : off0 + gap * 0.5, bOut = r === rings - 1 ? off1 : off1 - gap * 0.5;
        for (let b = 0; b < count; b++) {
          const s0 = b / count, s1 = (b + 1) / count;
          const bed: Loop = [pointAt(s0, off0), pointAt(s0, off1), pointAt(s1, off1), pointAt(s1, off0)];
          part.addExtrudedZ(bed, zBackWall, zMortar, COL.stone, true, 0.98);
          const brick: Loop = [pointAt(s0 + gapS * 0.5, bIn), pointAt(s0 + gapS * 0.5, bOut), pointAt(s1 - gapS * 0.5, bOut), pointAt(s1 - gapS * 0.5, bIn)];
          part.addExtrudedZ(brick, zMortar, zBrick, (b + r) % 2 === 0 ? COL.klinker : COL.klinkerDark, true, 0.98);
          footprints2D.push(bed);
        }
      }
      // The opening under the arch, down to the springing line: the recess the arch is set over.
      const opening: Loop = [];
      for (let i = 0; i <= 24; i++) opening.push(pointAt(i / 24, 0));
      wallHoleLoop = opening; wallHoleCenter = [0, rise * 0.5];
      break;
    }

    case "mauerkrone_rollschicht": {
      // A capping course along the top of a wall (Discussion #2676). Here the part's own frame is turned: x runs along
      // the wall (W, its length), y across its top (H, the wall's thickness) and z up from the top of the wall, the
      // side glued on. Below lie courses of bricks laid lengthwise, each offset by half a brick, and on top a course of
      // bricks on edge across the whole thickness. The joints between them are set back a little, so they show on both
      // faces of the wall and on the ends.
      const courses = Math.max(1, Math.min(4, panes || 1));
      const courseH = Math.max(0.4, rel), gap = Math.max(0.2, courseH * 0.18), recess = Math.min(0.3, gap);
      const brickL = Math.max(1.6, courseH * 3.2), capH = courseH * 1.5, capT = Math.max(0.8, courseH * 0.95);
      const x0 = -W * 0.5, x1 = W * 0.5;
      // Lays one course from z0 to z1: a mortar core set back from the faces, and bricks `pitch` long from `start` on.
      // The bricks at the wall's ends are cut flush with them; a sliver of a brick left over is added to the one before.
      const layCourse = (z0: number, z1: number, pitch: number, start: number, colorOffset: number) => {
        part.addBox(x0 + recess, x1 - recess, recess, H - recess, z0, z1, COL.stone);
        const joints: number[] = [];
        for (let bx = start + pitch; bx < x1; bx += pitch) if (bx > x0) joints.push(bx);
        // At least a joint wide, so the end brick keeps a width of its own after its half of the joint is taken off.
        const sliver = Math.max(gap, Math.min(0.6, pitch * 0.4));
        if (joints.length && joints[0] - x0 < sliver) joints.shift();
        if (joints.length && x1 - joints[joints.length - 1] < sliver) joints.pop();
        const edges = [x0, ...joints, x1];
        for (let b = 0; b + 1 < edges.length; b++) {
          const bx0 = b === 0 ? x0 : edges[b] + gap * 0.5, bx1 = b + 2 === edges.length ? x1 : edges[b + 1] - gap * 0.5;
          part.addBox(bx0, bx1, 0, H, z0 + gap, z1, (b + colorOffset) % 3 === 0 ? COL.klinkerDark : COL.klinker);
        }
      };
      let z = 0;
      for (let c = 0; c < courses - 1; c++, z += courseH) {
        // The joints of the first course lie whole bricks from the wall's end, those of the next half a brick further on.
        layCourse(z, z + courseH, brickL, x0 - (c % 2 === 0 ? 0 : brickL * 0.5), c);
      }
      layCourse(z, z + capH, capT + gap, x0, courses);
      footprints2D.push(rectLoop(x0, x1, 0, H));
      break;
    }

    // =====================================================================
    // GROUP 1: OLD TOWN AND VICTORIAN
    // =====================================================================
    case "engl_ladenfront": {
      const signBandTop = H - 1.2, signBandBot = H * 0.73;
      const doorX0 = W * 0.16, doorX1 = W * 0.5 - 2.0;
      const winX0 = -W * 0.5 + 2.2, winX1 = W * 0.10;
      const stallH = H * 0.22;
      const zBase = glueMode ? 0.75 : 0;

      // Outer timber pilasters and the apron below (stallriser).
      part.addBox(-W * 0.5, winX0, 0, signBandBot, zBackWall, zBase + rel * 1.0, COL.leaf);
      part.addBox(winX1, doorX0, 0, signBandBot, zBackWall, zBase + rel * 1.0, COL.leaf);
      part.addBox(doorX1, W * 0.5, 0, signBandBot, zBackWall, zBase + rel * 1.0, COL.leaf);
      part.addBox(winX0, winX1, 0, stallH, zBackWall, zBase + rel * 0.9, COL.panel);
      part.addBox(winX0 + 1.2, winX1 - 1.2, 1.4, stallH - 1.2, zBase + rel * 0.9, zBase + rel * 1.2, COL.leaf);
      part.addSill(winX0 - 0.8, winX1 + 0.8, stallH + 1.1, 1.1, zBackWall, zBase + rel * 1.65, bev, COL.trim);

      // A shop window with many panes (Georgian shop window).
      const wy0 = stallH + 1.1, wy1 = signBandBot - 0.8;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      if (!winEmpty) part.addBox(winX0, winX1, wy0, wy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(winX0 - 0.8, winX1 + 0.8, wy0 - 0.6, wy1 + 0.6, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, winX0 - 0.25, winX1 + 0.25, wy0 - 0.25, wy1 + 0.25, zM0, zBase + rel * 0.72, 4, Math.max(2, panes + 1), barW * 0.95, COL.frame);

      // The shop door on the right (a panel below, a pane above).
      const doorGlassY = signBandBot * 0.52;
      part.addBox(doorX0, doorX1, 0, doorGlassY, zBackWall, zBase + rel * 0.45, COL.panel);
      part.addBox(doorX0, doorX1, 0, 1.1, zBackWall, zBase + rel * 1.1, COL.trim);
      if (!winEmpty) part.addBox(doorX0 + 1.2, doorX1 - 1.2, doorGlassY, wy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(doorX0 + 0.6, doorX1 - 0.6, doorGlassY - 0.4, wy1 + 0.4, -0.24, -0.02, COL.foil, false);
      part.addBox(doorX0, doorX0 + 1.2, doorGlassY, signBandBot, zBackWall, zBase + rel * 0.7, COL.leaf);
      part.addBox(doorX1 - 1.2, doorX1, doorGlassY, signBandBot, zBackWall, zBase + rel * 0.7, COL.leaf);
      part.addBox(doorX0, doorX1, wy1, signBandBot, zBackWall, zBase + rel * 0.7, COL.leaf);
      addMuntinGrid(part, doorX0 + 1.0, doorX1 - 1.0, doorGlassY - 0.2, wy1 + 0.2, zM0, zBase + rel * 0.55, 2, 2, barW * 0.85, COL.frame);

      // A large shop sign band on top (fascia) with brackets and the chosen 3D text.
      part.addBox(-W * 0.5 - 0.8, W * 0.5 + 0.8, signBandBot, signBandTop, zBackWall, zBase + rel * 1.15, COL.panel);
      part.addBox(-W * 0.5, W * 0.5, signBandBot + 0.9, signBandTop - 0.9, zBase + rel * 1.15, zBase + rel * 1.35, COL.metal);
      part.addSill(-W * 0.5 - 1.6, W * 0.5 + 1.6, H + 0.6, 1.8, zBackWall, zBase + rel * 2.1, bev, COL.trim);
      addText3D(part, signText, 0, (signBandBot + signBandTop) * 0.5, W * 0.84, (signBandTop - signBandBot) * 0.58, zBase + rel * 1.35, zBase + rel * 1.95, COL.gold);

      footprints2D.push(
        rectLoop(-W * 0.5, W * 0.5, 0, signBandBot),
        rectLoop(-W * 0.5 - 0.8, W * 0.5 + 0.8, signBandBot, signBandTop),
        sillFootprint(-W * 0.5 - 1.6, W * 0.5 + 1.6, H + 0.6, 1.8, zBase + rel * 2.1, bev, brickD)
      );
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      innerLightLoops.push(
        rectLoop(winX0, winX1, wy0, wy1),
        rectLoop(doorX0 + 1.2, doorX1 - 1.2, doorGlassY, wy1)
      );
      wallHoleCenter = [(winX0 + winX1) * 0.5, (wy0 + wy1) * 0.5];
      break;
    }

    case "viktorian_zwillingsbogen": {
      // Entirely without an upper lintel: in every arch shape the two coupled arches form the outer upper edge directly.
      const sillH = 2.0, y0 = sillH;
      const outHW = W * 0.25;
      const rimW = Math.max(2.2, W * 0.078);
      const inHW = Math.max(1.8, outHW - rimW);
      const zBase = glueMode ? 0.7 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      part.addSill(-W * 0.5 - 1.5, W * 0.5 + 1.5, y0, sillH, zBackWall, zBase + rel * 1.9, bev, COL.trim);

      // Two coupled arched windows left and right of the central column, with continuous muntins up into both arches.
      let colY1 = y0 + (H - y0) * 0.56;
      for (const sign of [-1, 1]) {
        const cx = sign * outHW;
        const outA = variableArchLoop(outHW, y0, H, archPct, 22, cx);
        const inTop = H - rimW * (archPct > 62 ? 1.12 : 0.95);
        const inA = variableArchLoop(inHW, y0 + 1.0, inTop, archPct, 22, cx);
        const spOut = variableArchSpec(cx, outHW, y0, H, archPct);
        const spIn = variableArchSpec(cx, inHW, y0 + 1.0, inTop, archPct);
        colY1 = Math.min(spOut.ySpring, spIn.ySpring);

        addArchRingFrame(part, inA, outA, zBackWall, zBase + rel * 1.05, COL.frame);
        if (!winEmpty) part.addExtrudedZ(inA, zBackWall, glueMode ? zBase : -0.1, COL.glass);
        else foil.addExtrudedZ(variableArchLoop(inHW + 0.65, y0 + 0.35, H - rimW * 0.42, archPct, 20, cx), -0.24, -0.02, COL.foil, false);

        if (panes > 0) {
          addFittedArchMuntins(part, spIn, spOut, zM0, zBase + rel * 0.56, 2, Math.max(1, panes), barW, COL.frame, rimW * 0.48);
        }
        footprints2D.push(outA);
        wallHoleLoops.push(outA);
        innerLightLoops.push(inA);
      }

      // Three columns with bases and capitals reaching exactly to the springing of the arches (left, middle, right).
      addPilasterColumn(part, -W * 0.5 + rimW * 0.5, rimW * 0.72, y0, colY1, zBackWall, zBase + rel * 1.25, bev, COL.stone, COL.trim);
      addPilasterColumn(part, 0, rimW * 1.12, y0, colY1, zBackWall, zBase + rel * 1.28, bev, COL.stone, COL.trim);
      addPilasterColumn(part, W * 0.5 - rimW * 0.5, rimW * 0.72, y0, colY1, zBackWall, zBase + rel * 1.25, bev, COL.stone, COL.trim);

      footprints2D.push(
        sillFootprint(-W * 0.5 - 1.5, W * 0.5 + 1.5, y0, sillH, zBase + rel * 1.9, bev, brickD),
        rectLoop(-W * 0.5 - rimW * 0.1, -W * 0.5 + rimW, y0, colY1),
        rectLoop(W * 0.5 - rimW, W * 0.5 + rimW * 0.1, y0, colY1)
      );
      wallHoleCenter = [0, (y0 + colY1) * 0.5];
      break;
    }

    case "arkadenbogen": {
      const isPointed = archPct > 62;
      const pilW = Math.max(2.8, W * 0.14), inHW = Math.max(3.5, W * 0.5 - pilW);
      const zBase = glueMode ? 0.7 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      const outArch = variableArchLoop(W * 0.5, 0, H, archPct, 24);
      const inTop = H - pilW * (isPointed ? 1.05 : 0.88);
      const inArch = variableArchLoop(inHW, 1.3, inTop, archPct, 24);
      const spIn = variableArchSpec(0, inHW, 1.3, inTop, archPct);
      const spOut = variableArchSpec(0, W * 0.5, 0, H, archPct);
      const colY1 = Math.min(spIn.ySpring, spOut.ySpring);

      addArchRingFrame(part, inArch, outArch, zBackWall, zBase + rel * 1.0, COL.stone);
      addPilasterColumn(part, -W * 0.5 + pilW * 0.5, pilW * 0.72, 0, colY1, zBackWall, zBase + rel * 1.35, bev, COL.frame, COL.trim);
      addPilasterColumn(part, W * 0.5 - pilW * 0.5, pilW * 0.72, 0, colY1, zBackWall, zBase + rel * 1.35, bev, COL.frame, COL.trim);
      if (!isPointed) {
        const keyPoly = [[-pilW * 0.45, inTop - 0.3], [pilW * 0.45, inTop - 0.3], [pilW * 0.62, H + 0.6], [-pilW * 0.62, H + 0.6]];
        part.addExtrudedZ(keyPoly, zBackWall, zBase + rel * 1.48, COL.trim);
        footprints2D.push(keyPoly);
      }
      part.addBox(-W * 0.5 - 0.8, W * 0.5 + 0.8, 0, 1.3, zBackWall, zBase + rel * 1.25, COL.trim);
      footprints2D.push(
        outArch,
        rectLoop(-W * 0.5 - 0.8, W * 0.5 + 0.8, 0, 1.3),
        rectLoop(-W * 0.5 - pilW * 0.1, -W * 0.5 + pilW, 0, colY1),
        rectLoop(W * 0.5 - pilW, W * 0.5 + pilW * 0.1, 0, colY1)
      );

      if (!winEmpty) part.addExtrudedZ(inArch, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.8, 0.8, H - pilW * 0.42, archPct, 22), -0.24, -0.02, COL.foil, false);
      if (panes > 0) {
        addFittedArchMuntins(part, spIn, spOut, zM0, zBase + rel * 0.55, 2, Math.max(1, panes), barW, COL.frame, pilW * 0.48);
      }

      wallHoleLoop = outArch; innerLightLoop = inArch; wallHoleCenter = [0, colY1 * 0.55];
      break;
    }

    case "schiebefenster_georgian": {
      const sillH = 1.8, lintelH = 3.2, y0 = sillH, y1 = H - lintelH;
      const inHW = Math.max(2.5, W * 0.5 - frameW);
      const zBase = glueMode ? 0.7 : 0;

      // The outer frame, a splayed brick or voussoir lintel on top and a stone sill.
      part.addBox(-W * 0.5, -inHW, y0, y1, zBackWall, zBase + rel * 1.0, COL.frame);
      part.addBox(inHW, W * 0.5, y0, y1, zBackWall, zBase + rel * 1.0, COL.frame);
      part.addSill(-W * 0.5 - 1.4, W * 0.5 + 1.4, y0, sillH, zBackWall, zBase + rel * 1.85, bev, COL.stone);
      // A trapezoidal voussoir lintel (flat arch lintel) with a keystone.
      const lintelTrap = [[-W * 0.5 - 0.4, y1], [W * 0.5 + 0.4, y1], [W * 0.5 + 1.6, H], [-W * 0.5 - 1.6, H]];
      part.addExtrudedZ(lintelTrap, zBackWall, zBase + rel * 1.15, COL.trim);
      part.addExtrudedZ([[-1.5, y1 - 0.3], [1.5, y1 - 0.3], [2.1, H + 0.5], [-2.1, H + 0.5]], zBackWall, zBase + rel * 1.5, COL.stone);

      const midY = (y0 + y1) * 0.5;
      const nCols = Math.max(2, panes + 1), nRows = Math.max(1, panes);
      // The lower sash (set further back) and the upper sash (which truly stands proud).
      const zLow = zBase + rel * 0.45, zHigh = zBase + rel * 0.85;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      if (!winEmpty) {
        part.addBox(-inHW, inHW, y0, midY, zBackWall, glueMode ? zBase : -0.1, COL.glass);
        part.addBox(-inHW, inHW, midY, y1, zBackWall, glueMode ? zBase + 0.25 : 0.15, COL.glass);
      } else {
        foil.addBox(-inHW - 0.9, inHW + 0.9, y0 - 0.5, y1 + 0.5, -0.24, -0.02, COL.foil, false);
      }
      part.addBox(-inHW - 0.3, inHW + 0.3, midY - barW * 0.65, midY + barW * 0.65, zM0, zHigh + 0.15, COL.frame);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, y0 - 0.2, midY + 0.1, zM0, zLow, nCols, nRows, barW * 0.85, COL.frame);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, midY - 0.1, y1 + 0.2, zM0, zHigh, nCols, nRows, barW * 0.85, COL.frame);

      footprints2D.push(
        rectLoop(-W * 0.5, W * 0.5, y0, y1),
        lintelTrap,
        [[-1.5, y1], [1.5, y1], [2.1, H + 0.5], [-2.1, H + 0.5]],
        sillFootprint(-W * 0.5 - 1.4, W * 0.5 + 1.4, y0, sillH, zBase + rel * 1.85, bev, brickD)
      );
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      innerLightLoop = rectLoop(-inHW, inHW, y0 + 0.6, y1 - 0.4);
      wallHoleCenter = [0, midY];
      break;
    }

    case "viktorian_kastenerker": {
      const proj = Math.max(5.5, rel * 2.5), hw = W * 0.5;
      const corbelH = Math.max(4.8, proj * 1.05), topCrestH = 3.2;
      const bodyY0 = corbelH, bodyY1 = H - topCrestH;
      const spandrelY = bodyY0 + (bodyY1 - bodyY0) * 0.28;
      const winY0 = spandrelY + 0.8, winY1 = bodyY1 - 1.6;
      const postW = Math.max(1.5, frameW * 0.85);

      // Three 45° brackets below that need no supports (left, middle, right; the masonry runs between them).
      for (const cx of [-hw + 1.6, 0, hw - 1.6]) {
        part.addExtrudedX([[0, 0], [proj * 0.92, corbelH], [0, corbelH]], cx - 1.4, cx + 1.4, COL.stone);
        footprints2D.push(rectLoop(cx - 1.4, cx + 1.4, 0, corbelH));
      }
      // The lower panelled apron and the upper cornice.
      part.addBox(-hw, hw, bodyY0, winY0, zBackWall, proj, COL.frame);
      part.addBox(-hw * 0.85, hw * 0.85, bodyY0 + 1.2, spandrelY - 0.6, proj, proj + 0.45, COL.panel);
      part.addSill(-hw - 1.0, hw + 1.0, winY0, 1.0, zBackWall, proj + 0.8, bev, COL.trim);
      part.addBox(-hw, hw, winY1, bodyY1, zBackWall, proj, COL.frame);
      part.addSill(-hw - 1.5, hw + 1.5, bodyY1 + 1.4, 1.8, zBackWall, proj + 1.4, bev, COL.trim);

      // A Victorian ornamental balustrade or crenellated crown on top of the bay.
      const merlons = 5, mw = (W / merlons) * 0.52;
      for (let i = 0; i < merlons; i++) {
        const mx = -hw + ((W - mw) * i) / (merlons - 1);
        part.addBox(mx, mx + mw, bodyY1 + 1.4, H, 0, proj + 0.6, COL.stone);
      }

      if (!winEmpty) {
        part.addBox(-hw + 0.4, hw - 0.4, winY0, winY1, zBackWall, proj - 0.25, COL.glass);
      } else {
        // Four slim corner posts, so that all three sides of the bay are truly open and see-through.
        part.addBox(-hw, -hw + postW, winY0, winY1, zBackWall, postW, COL.frame);
        part.addBox(hw - postW, hw, winY0, winY1, zBackWall, postW, COL.frame);
        part.addBox(-hw, -hw + postW, winY0, winY1, proj - postW, proj, COL.frame);
        part.addBox(hw - postW, hw, winY0, winY1, proj - postW, proj, COL.frame);
        foil.addBox(-hw + 0.6, hw - 0.6, winY0 - 0.4, winY1 + 0.4, -0.24, -0.02, COL.foil, false);
      }
      // The transom for a Victorian fanlight, and muntins at the front and on both sides.
      const transY = winY0 + (winY1 - winY0) * 0.68;
      addMuntinGrid(part, -hw, hw, winY0 - 0.2, winY1 + 0.2, winEmpty ? proj - 0.8 : proj - 0.25, proj + 0.35, 3, 1, barW, COL.frame);
      part.addBox(-hw - 0.2, hw + 0.2, transY - barW * 0.5, transY + barW * 0.5, 0, proj + 0.35, COL.frame);
      if (panes >= 2) addMuntinGrid(part, -hw, hw, transY, winY1, winEmpty ? proj - 0.8 : proj - 0.25, proj + 0.3, 6, 1, barW * 0.75, COL.frame);

      footprints2D.push(
        rectLoop(-hw, hw, bodyY0, bodyY1 + 1.4),
        rectLoop(-hw, hw, bodyY1 + 1.4, H),
        sillFootprint(-hw - 1.5, hw + 1.5, bodyY1 + 1.4, 1.8, proj + 1.4, bev, brickD)
      );
      wallHoleLoop = rectLoop(-hw * 0.84, hw * 0.84, winY0, winY1);
      innerLightLoop = wallHoleLoop; wallHoleCenter = [0, (winY0 + winY1) * 0.5];
      break;
    }

    // =====================================================================
    // GROUP 2: INDUSTRIAL ERA AND BRICK MILL
    // =====================================================================
    case "fabrik_rundbogen_strahlen": {
      const brickH = Math.max(2.6, W * 0.12);
      const winHW = Math.max(3.2, W * 0.5 - brickH * 0.85);
      const fT = Math.max(1.1, frameW * 0.65);
      const y0 = 1.0, winTop = H - brickH;
      const winOuter = variableArchLoop(winHW, 0, winTop, archPct, 24);
      const winInner = variableArchLoop(Math.max(2.2, winHW - fT), y0, winTop - fT, archPct, 24);
      const brickOuter = variableArchLoop(winHW + brickH * 0.95, 0, H, archPct, 24);
      const sp = variableArchSpec(0, Math.max(2.2, winHW - fT), y0, winTop - fT, archPct);
      const zBase = glueMode ? 0.65 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // Only a brick header course in red on top; the sides meet the masonry flush.
      addRadialBrickArch(part, footprints2D, winOuter, brickOuter, zBackWall, zBase + rel * 0.45, zBase + rel * 1.05, COL.klinker, COL.klinkerDark, true);
      addArchRingFrame(part, winInner, winOuter, zBackWall, zBase + rel * 0.85, COL.greenIron);
      part.addBox(-winHW - 0.3, winHW + 0.3, 0, y0, zBackWall, zBase + rel * 1.15, COL.greenIron);

      if (!winEmpty) part.addExtrudedZ(winInner, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(winHW - 0.2, y0 - 0.3, winTop - 0.25, archPct, 20), -0.24, -0.02, COL.foil, false);

      // An impost bar, a lower 2x3 muntin field and a four-part sunburst fan without gaps right into the arch frame.
      const inW = Math.max(2.2, winHW - fT);
      const spOut = variableArchSpec(0, winHW, 0, winTop, archPct);
      part.addBox(-inW - fT * 0.5, inW + fT * 0.5, sp.ySpring - barW * 0.55, sp.ySpring + barW * 0.55, zM0, zBase + rel * 0.62, COL.greenIron);
      addMuntinGrid(part, -inW - fT * 0.45, inW + fT * 0.45, y0 - 0.35, sp.ySpring + 0.25, zM0, zBase + rel * 0.55, 2, Math.max(2, panes + 1), barW * 0.9, COL.greenIron);
      for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const len = Math.min(archRayDist(spOut, sp.ySpring, dx, dy) - 0.16, archRayDist(sp, sp.ySpring, dx, dy) + fT * 0.5);
        const nx = -dy * barW * 0.44, ny = dx * barW * 0.44;
        part.addExtrudedZ([[-nx, sp.ySpring - 0.2], [nx, sp.ySpring - 0.2], [dx * len + nx, sp.ySpring + dy * len + ny], [dx * len - nx, sp.ySpring + dy * len - ny]], zM0, zBase + rel * 0.55, COL.greenIron);
      }

      footprints2D.push(winOuter);
      wallHoleLoop = winOuter; innerLightLoop = winInner; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "fabrik_stichbogentor_gruen": {
      const brickH = Math.max(3.0, W * 0.085);
      const gateHW = Math.max(5.0, W * 0.5 - brickH * 0.6);
      const gateTop = H - brickH;
      const gateOuter = variableArchLoop(gateHW, 0, gateTop, archPct, 26);
      const gateInner = variableArchLoop(gateHW - 1.2, 1.3, gateTop - 1.2, archPct, 26);
      const brickOuter = variableArchLoop(gateHW + brickH * 0.92, 0, H, archPct, 26);
      const sp = variableArchSpec(0, gateHW - 1.2, 1.3, gateTop - 1.2, archPct);
      const zBase = glueMode ? 0.65 : 0;

      // A brick header course under a segmental arch, a green double gate with four riveted strap hinges and a stone threshold.
      addRadialBrickArch(part, footprints2D, gateOuter, brickOuter, zBackWall, zBase + rel * 0.45, zBase + rel * 1.08, COL.klinker, COL.klinkerDark, true);
      addArchRingFrame(part, gateInner, gateOuter, zBackWall, zBase + rel * 0.78, COL.greenDark);
      part.addBox(-gateHW - 1.0, gateHW + 1.0, 0, 1.4, zBackWall, zBase + rel * 1.45, COL.trim);

      const zLeaf = zBase + rel * 0.30, inW = gateHW - 1.2;
      part.addExtrudedZ(gateInner, zBackWall, zLeaf, COL.greenDark, true);
      const nPlanks = Math.max(8, (panes + 2) * 2), pw = (inW * 2) / nPlanks;
      for (let i = 0; i < nPlanks; i++) {
        const px0 = -inW + i * pw + 0.14, px1 = -inW + (i + 1) * pw - 0.14;
        const topY = Math.min(archYAtX(sp, px0), archYAtX(sp, px1)) - 0.12;
        part.addBox(px0, px1, 1.4, topY, zLeaf, zLeaf + rel * 0.2, i % 2 === 0 ? COL.greenIron : COL.greenDark);
      }
      part.addBox(-0.45, 0.45, 1.4, sp.H - 0.15, zLeaf + rel * 0.2, zLeaf + rel * 0.42, COL.greenDark);
      for (const hy of [sp.ySpring * 0.28, sp.ySpring * 0.74]) {
        part.addBox(-inW + 0.2, -inW + inW * 0.68, hy - 0.65, hy + 0.65, zLeaf + rel * 0.2, zLeaf + rel * 0.55, COL.metal);
        part.addBox(inW - inW * 0.68, inW - 0.2, hy - 0.65, hy + 0.65, zLeaf + rel * 0.2, zLeaf + rel * 0.55, COL.metal);
      }

      footprints2D.push(gateOuter, rectLoop(-gateHW - 1.0, gateHW + 1.0, 0, 1.4));
      wallHoleLoop = gateOuter; wallHoleCenter = [0, sp.ySpring * 0.5];
      break;
    }

    case "fabrik_nebentuer_faecher": {
      const brickH = Math.max(2.6, W * 0.13);
      const dHW = Math.max(3.2, W * 0.5 - brickH * 0.8);
      const dTop = H - brickH, fT = 1.1;
      const dOuter = variableArchLoop(dHW, 0, dTop, archPct, 24);
      const dInner = variableArchLoop(dHW - fT, 1.3, dTop - fT, archPct, 24);
      const brickOuter = variableArchLoop(dHW + brickH * 0.95, 0, H, archPct, 24);
      const sp = variableArchSpec(0, dHW - fT, 1.3, dTop - fT, archPct);
      const zBase = glueMode ? 0.65 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A brick round arch, a green panelled door below and a fan fanlight above.
      addRadialBrickArch(part, footprints2D, dOuter, brickOuter, zBackWall, zBase + rel * 0.45, zBase + rel * 1.05, COL.klinker, COL.klinkerDark, true);
      addArchRingFrame(part, dInner, dOuter, zBackWall, zBase + rel * 0.82, COL.greenDark);
      part.addBox(-dHW - 0.9, dHW + 0.9, 0, 1.3, zBackWall, zBase + rel * 1.4, COL.trim);

      const inW = dHW - fT, transY = sp.ySpring;
      part.addBox(-inW - 0.2, inW + 0.2, transY - 0.65, transY + 0.65, zBackWall, zBase + rel * 0.8, COL.greenIron);

      // A semicircular sunburst fanlight on top.
      const fanLoop = variableArchLoop(inW, transY + 0.5, dTop - fT, archPct, 20);
      if (!winEmpty) part.addExtrudedZ(fanLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inW + 0.5, transY, dTop - 0.3, archPct, 18), -0.24, -0.02, COL.foil, false);
      const spOut = variableArchSpec(0, dHW, 0, dTop, archPct);
      const nRays = Math.max(1, panes + 1);
      for (let r = 1; r <= nRays; r++) {
        const ang = (Math.PI * r) / (nRays + 1), dx = Math.cos(ang), dy = Math.sin(ang);
        const len = Math.min(archRayDist(spOut, transY, dx, dy) - 0.16, archRayDist(sp, transY, dx, dy) + fT * 0.5);
        const nx = -dy * barW * 0.42, ny = dx * barW * 0.42;
        part.addExtrudedZ([[-nx, transY], [nx, transY], [dx * len + nx, transY + dy * len + ny], [dx * len - nx, transY + dy * len - ny]], zM0, zBase + rel * 0.58, COL.greenIron);
      }

      // The lower green panelled door (two panels one above the other).
      const zLeaf = zBase + rel * 0.34;
      part.addBox(-inW, inW, 1.3, transY - 0.65, zBackWall, zLeaf, COL.greenIron);
      const px0 = -inW + 1.3, px1 = inW - 1.3;
      if (px1 - px0 > 1.2) {
        part.addBox(px0, px1, 2.8, transY * 0.38, zLeaf, zLeaf + rel * 0.24, COL.greenDark);
        part.addBox(px0, px1, transY * 0.45, transY - 2.0, zLeaf, zLeaf + rel * 0.24, COL.greenDark);
      }

      footprints2D.push(dOuter, rectLoop(-dHW - 0.9, dHW + 0.9, 0, 1.3));
      wallHoleLoop = dOuter; innerLightLoop = fanLoop; wallHoleCenter = [0, transY + sp.rise * 0.4];
      break;
    }

    case "fabrikfenster_stichbogen": {
      const sillH = 1.8, y0 = sillH;
      const brickRingW = Math.max(1.8, W * 0.10);
      const inHW = Math.max(3.0, W * 0.5 - brickRingW);
      const outLoop = variableArchLoop(W * 0.5, y0, H, archPct, 24);
      const inLoop = variableArchLoop(inHW, y0 + 0.8, H - brickRingW, archPct, 24);
      const sp = variableArchSpec(0, inHW, y0 + 0.8, H - brickRingW, archPct);
      const zBase = glueMode ? 0.65 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      // A dark cast-iron or brick frame with a brick header course over the segmental arch.
      addArchRingFrame(part, inLoop, outLoop, zBackWall, zBase + rel * 0.95, COL.metal);
      part.addSill(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBackWall, zBase + rel * 1.6, bev, COL.stone);

      if (!winEmpty) part.addExtrudedZ(inLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.7, y0 + 0.3, H - brickRingW * 0.4, archPct, 22), -0.24, -0.02, COL.foil, false);

      // A typical fine English cast-iron muntin grid with a highlighted tilting vent window in the middle.
      const cols = Math.max(3, panes + 1), rows = Math.max(3, panes + 2);
      const gridTop = sp.ySpring;
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, y0 + 0.6, gridTop + 0.2, zM0, zBase + rel * 0.52, cols, rows, barW * 0.78, COL.metal);
      part.addBox(-inHW - 0.25, inHW + 0.25, gridTop - barW * 0.45, gridTop + barW * 0.45, zM0, zBase + rel * 0.6, COL.metal);
      // Continue the vertical bars without gaps right into the segmental, round or pointed arch frame.
      const spOut = variableArchSpec(0, W * 0.5, y0, H, archPct);
      for (let c = 1; c < cols; c++) {
        const x = -inHW + (2 * inHW * c) / cols;
        const yArc = Math.min(archYAtX(spOut, x) - 0.18, archYAtX(sp, x) + 0.5);
        part.addBox(x - barW * 0.38, x + barW * 0.38, gridTop - 0.2, yArc, zM0, zBase + rel * 0.5, COL.metal);
      }
      // The small frame of the tilting window in the middle.
      const vx = inHW * 0.45, vy0 = y0 + (gridTop - y0) * 0.33, vy1 = y0 + (gridTop - y0) * 0.68;
      part.addBox(-vx, -vx + 0.65, vy0, vy1, zM0, zBase + rel * 0.9, COL.metal);
      part.addBox(vx - 0.65, vx, vy0, vy1, zM0, zBase + rel * 0.9, COL.metal);
      part.addBox(-vx, vx, vy0, vy0 + 0.65, zM0, zBase + rel * 0.9, COL.metal);
      part.addBox(-vx, vx, vy1 - 0.65, vy1, zM0, zBase + rel * 0.9, COL.metal);

      footprints2D.push(outLoop, sillFootprint(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBase + rel * 1.6, bev, brickD));
      wallHoleLoop = outLoop; innerLightLoop = inLoop; wallHoleCenter = [0, (y0 + gridTop) * 0.5];
      break;
    }

    case "laderampe_tor": {
      const craneZone = H * 0.20, doorTop = H - craneZone;
      const inHW = Math.max(3.5, W * 0.5 - frameW * 1.1);
      const zBase = glueMode ? 0.7 : 0;
      const outLoop = variableArchLoop(W * 0.5, 0, doorTop, archPct, 20);
      const inLoop = variableArchLoop(inHW, 1.4, doorTop - frameW * 1.1, archPct, 20);

      if (glueMode) part.addExtrudedZ(outLoop, 0, zBase, COL.panel);
      addArchRingFrame(part, inLoop, outLoop, zBackWall, zBase + rel * 0.95, COL.trim);
      part.addExtrudedZ(inLoop, zBackWall, zBase + rel * 0.25, COL.leaf);
      // A strong threshold for the loading door.
      part.addSill(-W * 0.5 - 1.6, W * 0.5 + 1.6, 1.8, 1.8, zBackWall, zBase + rel * 2.1, bev, COL.stone);
      // The central joint and long iron strap hinges.
      part.addBox(-0.4, 0.4, 1.8, doorTop - frameW * 1.2, zBase + rel * 0.25, zBase + rel * 0.55, COL.metal);
      const bars = Math.max(2, panes + 1);
      for (let b = 0; b < bars; b++) {
        const by = 4.0 + ((doorTop * 0.68 - 4.0) * b) / Math.max(1, bars - 1);
        part.addBox(-inHW + 0.3, -0.8, by - 0.6, by + 0.6, zBase + rel * 0.25, zBase + rel * 0.6, COL.metal);
        part.addBox(0.8, inHW - 0.3, by - 0.6, by + 0.6, zBase + rel * 0.25, zBase + rel * 0.6, COL.metal);
      }

      // A projecting English warehouse crane beam on top (with a 45° strut, so it prints without supports).
      const beamReach = Math.max(6.5, rel * 3.1), beamY = H - 2.2;
      part.addBox(-2.2, 2.2, doorTop - 0.5, H, zBackWall, zBase + 1.1, COL.metal);
      part.addBox(-1.1, 1.1, beamY, H, 0, beamReach, COL.metal);
      part.addExtrudedX([[0, beamY - beamReach * 0.78], [beamReach * 0.78, beamY], [0, beamY]], -0.9, 0.9, COL.metal);
      // A rope pulley at the front of the crane beam.
      part.addExtrudedX(circleLoop(beamReach - 1.4, beamY - 1.1, 1.5, 14), -0.6, 0.6, COL.gold);

      footprints2D.push(
        outLoop,
        rectLoop(-2.2, 2.2, doorTop - 0.8, H),
        sillFootprint(-W * 0.5 - 1.6, W * 0.5 + 1.6, 1.8, 1.8, zBase + rel * 2.1, bev, brickD)
      );
      wallHoleLoop = outLoop; wallHoleCenter = [0, doorTop * 0.45];
      break;
    }

    case "industrietor_schiebe": {
      const railY = H - 2.6, doorH = railY - 1.0;
      const zBase = glueMode ? 0.7 : 0;
      const zDoor = zBase + rel * 0.55, zFrame = zBase + rel * 1.1;

      // A wide upper steel running rail and two roller carriages.
      const railHalfW = W * 0.64;
      part.addBox(-railHalfW, railHalfW, railY, H - 0.8, 0, zFrame + 0.7, COL.metal);
      for (const rx of [-W * 0.34, W * 0.34]) {
        part.addExtrudedZ(circleLoop(rx, H - 0.9, 1.5, 14), 0, zFrame + 1.0, COL.metal);
        part.addBox(rx - 0.8, rx + 0.8, doorH - 1.5, railY + 0.5, 0, zFrame + 0.95, COL.metal);
      }
      // The steel frame of the sliding door, recessed sheet panels and X bracing below.
      part.addBox(-W * 0.5, W * 0.5, 0, doorH, zBackWall, zDoor, COL.panel);
      const stW = Math.max(1.6, frameW * 0.85);
      part.addBox(-W * 0.5, -W * 0.5 + stW, 0, doorH, zBackWall, zFrame, COL.metal);
      part.addBox(W * 0.5 - stW, W * 0.5, 0, doorH, zBackWall, zFrame, COL.metal);
      part.addBox(-W * 0.5, W * 0.5, 0, stW, zBackWall, zFrame, COL.metal);
      part.addBox(-W * 0.5, W * 0.5, doorH - stW, doorH, zBackWall, zFrame, COL.metal);
      part.addBox(-stW * 0.5, stW * 0.5, 0, doorH, zDoor, zFrame, COL.metal);

      const midH = doorH * 0.52;
      part.addBox(-W * 0.5, W * 0.5, midH - stW * 0.45, midH + stW * 0.45, zDoor, zFrame, COL.metal);
      // X-shaped steel braces in the two lower panels.
      for (const sgn of [-1, 1]) {
        const xa = sgn < 0 ? -W * 0.5 + stW : stW * 0.5;
        const xb = sgn < 0 ? -stW * 0.5 : W * 0.5 - stW;
        part.addExtrudedZ([[xa, stW], [xa + 1.1, stW], [xb, midH - stW * 0.45], [xb - 1.1, midH - stW * 0.45]], zDoor, zFrame - 0.1, COL.metal);
        part.addExtrudedZ([[xb - 1.1, stW], [xb, stW], [xa + 1.1, midH - stW * 0.45], [xa, midH - stW * 0.45]], zDoor, zFrame - 0.1, COL.metal);
      }
      // The upper industrial window band (empty or filled).
      const wy0 = midH + stW * 0.5, wy1 = doorH - stW;
      const wx0 = -W * 0.5 + stW, wx1 = W * 0.5 - stW;
      if (!winEmpty) {
        part.addBox(wx0, wx1, wy0, wy1, zBackWall, zDoor + 0.1, COL.glass);
      } else {
        // Cut out the open window: build the door's sheet again only below it.
        part.clear();
        part.addBox(-railHalfW, railHalfW, railY, H - 0.8, 0, zFrame + 0.7, COL.metal);
        for (const rx of [-W * 0.34, W * 0.34]) {
          part.addExtrudedZ(circleLoop(rx, H - 0.9, 1.5, 14), 0, zFrame + 1.0, COL.metal);
          part.addBox(rx - 0.8, rx + 0.8, doorH - 1.5, railY + 0.5, 0, zFrame + 0.95, COL.metal);
        }
        part.addBox(-W * 0.5, W * 0.5, 0, midH + stW * 0.5, zBackWall, zDoor, COL.panel);
        part.addBox(-W * 0.5, wx0, 0, doorH, zBackWall, zFrame, COL.metal);
        part.addBox(wx1, W * 0.5, 0, doorH, zBackWall, zFrame, COL.metal);
        part.addBox(-W * 0.5, W * 0.5, 0, stW, zBackWall, zFrame, COL.metal);
        part.addBox(-W * 0.5, W * 0.5, wy1, doorH, zBackWall, zFrame, COL.metal);
        part.addBox(-W * 0.5, W * 0.5, midH - stW * 0.45, wy0, zBackWall, zFrame, COL.metal);
        part.addBox(-stW * 0.5, stW * 0.5, 0, doorH, zBackWall, zFrame, COL.metal);
        for (const sgn of [-1, 1]) {
          const xa = sgn < 0 ? wx0 : stW * 0.5, xb = sgn < 0 ? -stW * 0.5 : wx1;
          part.addExtrudedZ([[xa, stW], [xa + 1.1, stW], [xb, midH - stW * 0.45], [xb - 1.1, midH - stW * 0.45]], zDoor, zFrame - 0.1, COL.metal);
          part.addExtrudedZ([[xb - 1.1, stW], [xb, stW], [xa + 1.1, midH - stW * 0.45], [xa, midH - stW * 0.45]], zDoor, zFrame - 0.1, COL.metal);
        }
        foil.addBox(wx0 - 0.6, wx1 + 0.6, wy0 - 0.5, wy1 + 0.5, -0.24, -0.02, COL.foil, false);
      }
      addMuntinGrid(part, wx0 - 0.2, wx1 + 0.2, wy0 - 0.2, wy1 + 0.2, winEmpty ? zBackWall : zDoor, zFrame - 0.15, Math.max(2, panes * 2), 2, barW, COL.metal);

      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, doorH), rectLoop(-railHalfW, railHalfW, railY - 0.5, H));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, doorH);
      innerLightLoop = rectLoop(wx0, wx1, wy0, wy1); wallHoleCenter = [0, (wy0 + wy1) * 0.5];
      break;
    }

    case "sheddach_oberlicht": {
      const frontH = H, cheekT = 1.8, roofT = 1.5, overX = 1.5, overZ = 1.6;
      const tanB = tanA * 0.22;
      const zJoin = -frontH / Math.max(0.12, tanA - tanB), yJoin = -zJoin * tanA;
      const winHW = Math.max(4, W * 0.5 - cheekT - 0.8), winY0 = 2.0, winY1 = frontH - 1.6;

      if (glueMode && !winEmpty) part.addExtrudedX([[-0.6, 0.6 * tanA], [zJoin, yJoin], [-0.6, frontH]], -W * 0.5, W * 0.5, COL.metal);
      else {
        const cp = [[0, 0], [zJoin, yJoin], [0, frontH]];
        part.addExtrudedX(cp, -W * 0.5, -W * 0.5 + cheekT, COL.metal);
        part.addExtrudedX(cp, W * 0.5 - cheekT, W * 0.5, COL.metal);
        if (glueMode) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [W * 0.5, winY0], [-W * 0.5, winY0]], -0.6, tanA, COL.metal);
      }
      part.addBox(-W * 0.5, -winHW, 0, frontH, -cheekT, 0.4, COL.metal);
      part.addBox(winHW, W * 0.5, 0, frontH, -cheekT, 0.4, COL.metal);
      part.addBox(-winHW, winHW, 0, winY0, -cheekT, 0.5, COL.metal);
      part.addBox(-winHW, winHW, winY1, frontH, -cheekT, 0.5, COL.metal);
      if (!winEmpty) part.addBox(-winHW, winHW, winY0, winY1, -0.6, -0.05, COL.glass);
      else foil.addBox(-winHW - 0.6, winHW + 0.6, winY0 - 0.4, winY1 + 0.4, -cheekT - 0.24, -cheekT - 0.02, COL.foil, false);
      addMuntinGrid(part, -winHW - 0.2, winHW + 0.2, winY0 - 0.2, winY1 + 0.2, winEmpty ? -cheekT : -0.05, rel * 0.55, Math.max(4, panes * 2 + 2), 2, barW * 0.85, COL.metal);

      const zJoinTop = -(frontH + roofT) / Math.max(0.12, tanA - tanB), yJoinTop = -zJoinTop * tanA, yFrontOut = frontH - overZ * tanB;
      part.addExtrudedX([[overZ, yFrontOut], [zJoin, yJoin], [zJoinTop, yJoinTop], [overZ, yFrontOut + roofT]], -W * 0.5 - overX, W * 0.5 + overX, COL.metal);
      footprints2D.push(rectLoop(-W * 0.5 - overX, W * 0.5 + overX, -0.4, -zJoinTop));
      roofHoleBox = [-winHW, winHW, zJoin + 2.0, -winY0 / tanA - 0.5];
      break;
    }

    case "fabrikschlot": {
      const rSmoke = chimneyHollow ? smokeDia * 0.5 : 0;
      const effW = chimneyHollow ? Math.max(W, smokeDia + 4.2) : W;
      const zFront = -3.0, zBack = -3.0 - effW, zMid = (zFront + zBack) * 0.5;
      const footDrop = glueMode ? 0.0 : 1.4, yRoofBack = -zBack * tanA;
      const pedestalTop = yRoofBack + 6.0, topY = yRoofBack + H * 0.82;
      const capOut = Math.max(1.6, rel * 0.9), totalTop = topY + 3.8;
      part.chimneyTopY = totalTop; part.chimneyCenterZ = zMid;

      // A square base, a slimmer shaft, decorative rings and a wide factory chimney head.
      const shaftHW = effW * 0.39;
      if (chimneyHollow) {
        part.addHollowVerticalShaft(-effW * 0.5, effW * 0.5, zBack, zFront, (z) => -z * tanA - footDrop, () => pedestalTop, rSmoke, 0, zMid, COL.brickB, true);
        part.addHollowVerticalShaft(-shaftHW, shaftHW, zMid - shaftHW, zMid + shaftHW, () => pedestalTop, () => topY, rSmoke, 0, zMid, COL.roof, true);
        const rings = Math.max(1, panes);
        for (let r = 1; r <= rings; r++) {
          const ry = pedestalTop + ((topY - pedestalTop) * r) / (rings + 1);
          part.addHollowVerticalShaft(-shaftHW - 0.6, shaftHW + 0.6, zMid - shaftHW - 0.6, zMid + shaftHW + 0.6, () => ry, () => ry + 1.4, rSmoke + 0.02, 0, zMid, COL.trim, true);
        }
        part.addHollowVerticalShaft(-shaftHW - capOut * 0.5, shaftHW + capOut * 0.5, zMid - shaftHW - capOut * 0.5, zMid + shaftHW + capOut * 0.5, () => topY, () => topY + 1.6, rSmoke, 0, zMid, COL.trim, true);
        part.addHollowVerticalShaft(-shaftHW - capOut, shaftHW + capOut, zMid - shaftHW - capOut, zMid + shaftHW + capOut, () => topY + 1.6, () => totalTop, rSmoke, 0, zMid, COL.metal, true);
        roofSmokeTube = { cx: 0, cz: zMid, r: rSmoke + 0.25 };
      } else {
        part.addExtrudedX([[zFront, -zFront * tanA - footDrop], [zBack, -zBack * tanA - footDrop], [zBack, pedestalTop], [zFront, pedestalTop]], -effW * 0.5, effW * 0.5, COL.brickB);
        part.addBox(-shaftHW, shaftHW, pedestalTop, topY, zMid - shaftHW, zMid + shaftHW, COL.roof);
        part.addBox(-shaftHW - capOut, shaftHW + capOut, topY, totalTop, zMid - shaftHW - capOut, zMid + shaftHW + capOut, COL.trim);
      }
      footprints2D.push(rectLoop(-effW * 0.5 - 0.8, effW * 0.5 + 0.8, -zFront - 0.8, -zBack + 0.8));
      break;
    }

    // =====================================================================
    // GROUP 3: OLD USA, WESTERN ERA
    // =====================================================================
    case "saloon_schwingtuer": {
      const postW = Math.max(2.2, W * 0.12), inHW = Math.max(4.0, W * 0.5 - postW);
      const zBase = glueMode ? 0.65 : 0, zPost = zBase + rel * 1.15;
      // A tall Western door frame and threshold (it joins the left and right into one sturdy part for printing).
      part.addBox(-W * 0.5, -inHW, 0, H, zBackWall, zPost, COL.leaf);
      part.addBox(inHW, W * 0.5, 0, H, zBackWall, zPost, COL.leaf);
      part.addBox(-W * 0.5, W * 0.5, H - postW, H, zBackWall, zPost, COL.leaf);
      part.addSill(-W * 0.5 - 1.2, W * 0.5 + 1.2, H + 1.0, 1.4, zBackWall, zPost + 0.8, bev, COL.trim);
      part.addBox(-W * 0.5 - 0.5, W * 0.5 + 0.5, 0, 1.2, zBackWall, zBase + rel * 0.9, COL.trim);

      // Half-height curved saloon swing doors ("Batwing Doors") in the middle, open and see-through above and below.
      const swY0 = H * 0.22, swY1 = H * 0.72;
      const leafGap = 0.55;
      for (const sgn of [-1, 1]) {
        const xOuter = sgn * inHW, xInner = sgn * leafGap;
        const xa = Math.min(xOuter, xInner), xb = Math.max(xOuter, xInner);
        // The top edge of the saloon doors curves up in an S shape towards the middle.
        const wingPoly = [[xa, swY0], [xb, swY0]];
        const steps = 10;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = xb - (xb - xa) * t;
          const distMid = Math.abs(x) / inHW;
          const curveY = swY1 - (swY1 - swY0) * 0.22 * Math.sin(distMid * Math.PI * 0.85) + (1 - distMid) * 2.4;
          wingPoly.push([x, curveY]);
        }
        part.addExtrudedZ(wingPoly, zBackWall, zBase + rel * 0.65, COL.panel);
        // Two strong hinge springs on the side posts (they hold the leaves firmly while printing).
        for (const hy of [swY0 + 1.8, swY1 - 2.6]) {
          const hx0 = sgn < 0 ? -inHW - 0.8 : inHW - 1.8, hx1 = sgn < 0 ? -inHW + 1.8 : inHW + 0.8;
          part.addBox(hx0, hx1, hy - 0.8, hy + 0.8, zBackWall, zBase + rel * 0.95, COL.metal);
        }
        // Suggested louvres in the lower part of the swing leaves.
        const lams = Math.max(3, panes + 2);
        for (let l = 0; l < lams; l++) {
          const ly = swY0 + 2.0 + ((swY1 - swY0 - 6.5) * l) / lams;
          part.addBox(xa + 1.4, xb - 1.4, ly, ly + 0.85, zBase + rel * 0.65, zBase + rel * 0.9, COL.leaf);
        }
      }

      footprints2D.push(
        rectLoop(-W * 0.5, W * 0.5, 0, H),
        sillFootprint(-W * 0.5 - 1.2, W * 0.5 + 1.2, H + 1.0, 1.4, zPost + 0.8, bev, brickD)
      );
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      innerLightLoop = rectLoop(-inHW, inHW, 1.2, H - postW);
      wallHoleCenter = [0, H * 0.5];
      break;
    }

    case "western_falsefront": {
      const zBase = 0.85;
      const porchY = H * 0.50, step1Y = H * 0.78, topY = H;
      const hw = W * 0.5, stepW = hw * 0.72;

      // A typical stepped American Western board facade ("False Front"), with real window openings when the windows are empty.
      const doorHW = W * 0.13, doorTop = porchY - 3.0;
      const winW = W * 0.18, wy0 = porchY * 0.18, wy1 = doorTop;
      const wxL0 = -hw + 3.2, wxL1 = wxL0 + winW, wxR1 = hw - 3.2, wxR0 = wxR1 - winW;
      if (!winEmpty) {
        part.addBox(-hw, hw, 0, step1Y, zBackWall, zBase + rel * 0.45, COL.leaf);
      } else {
        part.addBox(-hw, hw, 0, wy0, zBackWall, zBase + rel * 0.45, COL.leaf);
        part.addBox(-hw, hw, wy1, step1Y, zBackWall, zBase + rel * 0.45, COL.leaf);
        part.addBox(-hw, wxL0, wy0, wy1, zBackWall, zBase + rel * 0.45, COL.leaf);
        part.addBox(wxL1, wxR0, wy0, wy1, zBackWall, zBase + rel * 0.45, COL.leaf);
        part.addBox(wxR1, hw, wy0, wy1, zBackWall, zBase + rel * 0.45, COL.leaf);
      }
      part.addBox(-stepW, stepW, step1Y, topY, zBackWall, zBase + rel * 0.45, COL.leaf);
      // Decorative cornices on top of the steps.
      part.addSill(-hw - 1.0, hw + 1.0, step1Y + 1.0, 1.2, zBackWall, zBase + rel * 1.15, bev, COL.trim);
      part.addSill(-stepW - 1.2, stepW + 1.2, topY + 1.2, 1.4, zBackWall, zBase + rel * 1.35, bev, COL.trim);

      // A large framed Western timber sign on top with the chosen 3D text (for example SALOON).
      const sY0 = porchY + 3.2, sY1 = step1Y - 1.5;
      part.addBox(-hw * 0.76, hw * 0.76, sY0, sY1, zBase + rel * 0.45, zBase + rel * 0.9, COL.panel);
      addText3D(part, signText, 0, (sY0 + sY1) * 0.5, W * 0.68, (sY1 - sY0) * 0.62, zBase + rel * 0.9, zBase + rel * 1.55, COL.frame);

      // A sloping Western canopy over the ground floor (free of supports thanks to 45° struts).
      const awnOut = Math.max(4.5, rel * 2.0);
      part.addExtrudedX([[0, porchY + 1.8], [awnOut, porchY - 1.2], [awnOut, porchY - 0.2], [0, porchY + 2.8]], -hw - 0.6, hw + 0.6, COL.panel);
      for (const bx of [-hw + 2.0, -hw * 0.32, hw * 0.32, hw - 2.0]) {
        part.addExtrudedX([[0, porchY - awnOut * 0.9], [awnOut * 0.85, porchY - 0.8], [0, porchY + 0.5]], bx - 0.7, bx + 0.7, COL.trim);
      }

      // A double door in the middle with Western muntin windows to the left and right (truly open when winEmpty is set).
      part.addBox(-doorHW - 1.2, doorHW + 1.2, 0, doorTop + 1.2, zBase + rel * 0.45, zBase + rel * 0.95, COL.frame);
      part.addBox(-doorHW, doorHW, 0.8, doorTop, zBase + rel * 0.45, zBase + rel * 0.65, COL.panel);

      for (const [wx0, wx1] of [[wxL0, wxL1], [wxR0, wxR1]]) {
        part.addBox(wx0 - 1.0, wx0, wy0 - 1.0, wy1 + 1.0, zBackWall, zBase + rel * 0.95, COL.frame);
        part.addBox(wx1, wx1 + 1.0, wy0 - 1.0, wy1 + 1.0, zBackWall, zBase + rel * 0.95, COL.frame);
        part.addBox(wx0 - 1.0, wx1 + 1.0, wy0 - 1.0, wy0, zBackWall, zBase + rel * 0.95, COL.frame);
        part.addBox(wx0 - 1.0, wx1 + 1.0, wy1, wy1 + 1.0, zBackWall, zBase + rel * 0.95, COL.frame);
        if (!winEmpty) part.addBox(wx0, wx1, wy0, wy1, zBackWall, zBase + rel * 0.55, COL.glass);
        else foil.addBox(wx0 - 0.6, wx1 + 0.6, wy0 - 0.6, wy1 + 0.6, -0.24, -0.02, COL.foil, false);
        addMuntinGrid(part, wx0 - 0.2, wx1 + 0.2, wy0 - 0.2, wy1 + 0.2, zBackWall, zBase + rel * 0.85, 2, Math.max(2, panes + 1), barW * 0.85, COL.frame);
      }

      footprints2D.push(rectLoop(-hw, hw, 0, step1Y + 1.0), rectLoop(-stepW - 1.2, stepW + 1.2, step1Y, topY + 1.2));
      wallHoleLoop = rectLoop(-hw * 0.9, hw * 0.9, 0, step1Y);
      innerLightLoops.push(rectLoop(wxL0, wxL1, wy0, wy1), rectLoop(wxR0, wxR1, wy0, wy1));
      wallHoleCenter = [0, (wy0 + wy1) * 0.5];
      break;
    }

    case "western_verandatuere": {
      const roofZone = 6.5, doorTop = H - roofZone;
      const inHW = Math.max(3.5, W * 0.5 - frameW);
      const zBase = glueMode ? 0.7 : 0, zFrame = zBase + rel * 1.0;

      part.addBox(-W * 0.5, -inHW, 0, doorTop, zBackWall, zFrame, COL.leaf);
      part.addBox(inHW, W * 0.5, 0, doorTop, zBackWall, zFrame, COL.leaf);
      part.addBox(-W * 0.5, W * 0.5, doorTop - frameW, doorTop, zBackWall, zFrame, COL.leaf);
      part.addBox(-W * 0.5 - 0.6, W * 0.5 + 0.6, 0, 1.3, zBackWall, zFrame + 0.3, COL.trim);

      // A lower timber apron and an upper glazed field in two leaves.
      const glassY0 = doorTop * 0.42, glassY1 = doorTop - frameW;
      part.addBox(-inHW, inHW, 1.3, glassY0, zBackWall, zBase + rel * 0.35, COL.panel);
      part.addBox(-0.6, 0.6, 1.3, glassY1, zBackWall, zBase + rel * 0.72, COL.leaf);
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      if (!winEmpty) part.addBox(-inHW, inHW, glassY0, glassY1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.8, inHW + 0.8, glassY0 - 0.5, glassY1 + 0.5, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, glassY0 - 0.25, glassY1 + 0.25, zM0, zBase + rel * 0.6, 2, Math.max(1, panes + 1), barW, COL.frame);

      // A sloping Western timber canopy on top, carried by two 45° braces.
      const canopyOut = Math.max(5.0, rel * 2.3);
      part.addExtrudedX([[0, H], [canopyOut, doorTop + 0.6], [canopyOut, doorTop + 1.8], [0, H + 1.0]], -W * 0.5 - 2.0, W * 0.5 + 2.0, COL.panel);
      for (const kx of [-W * 0.42, W * 0.42]) {
        part.addExtrudedX([[0, doorTop - canopyOut * 0.75], [canopyOut * 0.82, doorTop + 0.8], [0, doorTop + 1.5]], kx - 0.85, kx + 0.85, COL.trim);
      }

      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, doorTop + 1.5), rectLoop(-W * 0.5 - 2.0, W * 0.5 + 2.0, doorTop + 0.4, H + 1.0));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, doorTop);
      innerLightLoop = rectLoop(-inHW, inHW, glassY0, glassY1); wallHoleCenter = [0, (glassY0 + glassY1) * 0.5];
      break;
    }

    case "western_sprossenfenster": {
      const sillH = 1.6, pedH = Math.max(3.8, W * 0.22);
      const y0 = sillH, y1 = H - pedH;
      const inHW = Math.max(2.5, W * 0.5 - frameW * 1.15);
      const zBase = glueMode ? 0.7 : 0, zFrame = zBase + rel * 0.95;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      part.addBox(-W * 0.5, -inHW, y0, y1, zBackWall, zFrame, COL.leaf);
      part.addBox(inHW, W * 0.5, y0, y1, zBackWall, zFrame, COL.leaf);
      part.addBox(-W * 0.5, W * 0.5, y0, y0 + frameW * 0.8, zBackWall, zFrame, COL.leaf);
      part.addSill(-W * 0.5 - 1.3, W * 0.5 + 1.3, y0, sillH, zBackWall, zBase + rel * 1.75, bev, COL.trim);

      // A timber-framed triangular Western gable (pediment header).
      const pedPoly = [[-W * 0.5 - 1.0, y1], [W * 0.5 + 1.0, y1], [0, H]];
      part.addExtrudedZ(pedPoly, zBackWall, zBase + rel * 1.35, COL.trim);

      const gy0 = y0 + frameW * 0.8;
      if (!winEmpty) part.addBox(-inHW, inHW, gy0, y1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.8, inHW + 0.8, gy0 - 0.5, y1 + 0.5, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, gy0 - 0.25, y1 + 0.25, zM0, zBase + rel * 0.65, 2, Math.max(2, panes + 1), barW, COL.frame);

      footprints2D.push(
        rectLoop(-W * 0.5, W * 0.5, y0, y1),
        pedPoly,
        sillFootprint(-W * 0.5 - 1.3, W * 0.5 + 1.3, y0, sillH, zBase + rel * 1.75, bev, brickD)
      );
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, y1);
      innerLightLoop = rectLoop(-inHW, inHW, gy0, y1); wallHoleCenter = [0, (gy0 + y1) * 0.5];
      break;
    }

    // =====================================================================
    // GROUP 4: GOTHIC, CASTLE AND GARGOYLES
    // =====================================================================
    case "wasserspeier_konsole": {
      const proj = Math.max(9.0, rel * 3.4);
      const hw = W * 0.5;
      const corbelH = H * 0.36;

      // 1) A flat Gothic wall plaque at z = 0 and a two-step 45° stone corbel below.
      const shieldLoop = variableArchLoop(hw * 0.85, corbelH * 0.5, H * 0.92, 82, 16);
      part.addExtrudedZ(shieldLoop, zBackWall, 1.4, COL.stone);
      part.addExtrudedX([[0, 0], [proj * 0.36, corbelH * 0.55], [0, corbelH * 0.55]], -hw * 0.45, hw * 0.45, COL.trim);
      part.addExtrudedX([[0, corbelH * 0.50], [proj * 0.58, corbelH], [0, corbelH]], -hw * 0.68, hw * 0.68, COL.stone);
      part.addBox(-hw * 0.74, hw * 0.74, corbelH, corbelH + 1.4, 0, proj * 0.62, COL.trim);

      // 2) Folded jagged dragon or demon wings left and right (they grow up from z = 0 without supports).
      const wingBumps = Math.max(2, panes + 1);
      const wingZY = [[0, corbelH + 1.4], [proj * 0.52, corbelH + 2.2]];
      for (let k = 0; k <= wingBumps; k++) {
        const t = k / wingBumps;
        const wy = corbelH + 3.5 + t * (H * 0.54);
        const wz = proj * (0.58 - t * 0.24) + (k % 2 === 0 ? 1.4 : -0.5);
        wingZY.push([Math.max(0.8, wz), wy]);
      }
      wingZY.push([0, H * 0.95]);
      part.addExtrudedX(wingZY, -hw * 0.62, -hw * 0.28, COL.stone);
      part.addExtrudedX(wingZY, hw * 0.28, hw * 0.62, COL.stone);

      // 3) The crouching gargoyle's body, claws, outstretched neck and horned dragon head with a water channel.
      const bodyHW = Math.max(1.8, hw * 0.29);
      const bodyZY = [
        [0, corbelH + 1.4],
        [proj * 0.58, corbelH + 1.4],
        [proj * 0.78, corbelH + (H - corbelH) * 0.38],
        [proj, H * 0.68],          // The tip of the lower jaw.
        [proj * 0.86, H * 0.73],   // The gargoyle's open mouth.
        [proj * 1.02, H * 0.80],   // The upper jaw or snout.
        [proj * 0.72, H * 0.90],   // The forehead.
        [proj * 0.35, H * 0.98],   // The nape of the neck or the ridge of the back.
        [0, H * 0.86]
      ];
      part.addExtrudedX(bodyZY, -bodyHW, bodyHW, COL.trim);
      // Two pointed stone horns or ears left and right on the head.
      const hornZY = [[proj * 0.42, H * 0.82], [proj * 0.70, H * 0.86], [proj * 0.32, H * 1.03]];
      part.addExtrudedX(hornZY, -bodyHW - 0.9, -bodyHW + 0.3, COL.stone);
      part.addExtrudedX(hornZY, bodyHW - 0.3, bodyHW + 0.9, COL.stone);
      // Claws at the front on the corbel plate.
      for (const cx of [-bodyHW * 0.95, bodyHW * 0.95]) {
        part.addBox(cx - 0.75, cx + 0.75, corbelH + 1.4, corbelH + 3.0, proj * 0.35, proj * 0.64, COL.stone);
      }
      // A suggested spout pipe in the mouth.
      part.addBox(-bodyHW * 0.45, bodyHW * 0.45, H * 0.72, H * 0.77, proj * 0.75, proj * 1.06, COL.metal);

      footprints2D.push(
        shieldLoop,
        rectLoop(-hw * 0.45, hw * 0.45, 0, corbelH * 0.55),
        rectLoop(-hw * 0.74, hw * 0.74, corbelH * 0.5, corbelH + 1.5)
      );
      wallHoleLoop = shieldLoop;
      break;
    }

    case "gotik_portal_wimperg": {
      const finW = Math.max(2.4, W * 0.10);
      const archOuterHW = W * 0.5 - finW;
      const archH = H * 0.76;
      const zBase = glueMode ? 0.75 : 0;

      // A doubly stepped pointed-arch surround with a steep Gothic gable (wimperg) above it.
      const outA1 = variableArchLoop(archOuterHW, 0, archH, archPct, 22);
      const midA = variableArchLoop(archOuterHW - frameW * 0.8, 0, archH - frameW * 0.9, archPct, 22);
      const inA = variableArchLoop(Math.max(3.5, archOuterHW - frameW * 1.65), 1.1, archH - frameW * 1.85, archPct, 22);

      // The triangular wimperg gable up to H, with pinnacle turrets at the sides carrying pointed spires.
      const wimpPoly = [[-archOuterHW - 0.5, archH * 0.58], [archOuterHW + 0.5, archH * 0.58], [0, H]];
      part.addExtrudedZ(wimpPoly, zBackWall, zBase + rel * 1.25, COL.stone);
      addArchRingFrame(part, midA, outA1, zBackWall, zBase + rel * 1.45, COL.trim);
      addArchRingFrame(part, inA, midA, zBackWall, zBase + rel * 0.95, COL.stone);

      // Two pinnacle piers at the sides with pointed finial pyramids.
      for (const sgn of [-1, 1]) {
        const fx0 = sgn < 0 ? -W * 0.5 : W * 0.5 - finW, fx1 = fx0 + finW, fMid = (fx0 + fx1) * 0.5;
        part.addBox(fx0, fx1, 0, H * 0.72, zBackWall, zBase + rel * 1.35, COL.stone);
        part.addExtrudedZ([[fx0 - 0.3, H * 0.72], [fx1 + 0.3, H * 0.72], [fMid, H * 0.94]], zBackWall, zBase + rel * 1.4, COL.trim);
        footprints2D.push(rectLoop(fx0 - 0.3, fx1 + 0.3, 0, H * 0.73), [[fx0 - 0.3, H * 0.72], [fx1 + 0.3, H * 0.72], [fMid, H * 0.94]]);
      }
      // A small tracery rose window in the wimperg's gable field.
      part.addExtrudedZ(circleLoop(0, archH + (H - archH) * 0.22, Math.max(1.5, W * 0.07), 16), zBase + rel * 1.25, zBase + rel * 1.6, COL.frame);

      // A heavy oak door with a central division, planks and iron fittings.
      part.addExtrudedZ(inA, zBackWall, zBase + rel * 0.3, COL.leaf);
      part.addBox(-W * 0.5, W * 0.5, 0, 1.2, zBackWall, zBase + rel * 1.2, COL.trim);
      const inHW = Math.max(3.5, archOuterHW - frameW * 1.65);
      for (const by of [archH * 0.22, archH * 0.48]) {
        part.addBox(-inHW + 0.3, -0.5, by - 0.65, by + 0.65, zBase + rel * 0.3, zBase + rel * 0.65, COL.metal);
        part.addBox(0.5, inHW - 0.3, by - 0.65, by + 0.65, zBase + rel * 0.3, zBase + rel * 0.65, COL.metal);
      }
      part.addBox(-0.4, 0.4, 1.2, archH - frameW * 1.9, zBase + rel * 0.3, zBase + rel * 0.6, COL.panel);

      footprints2D.push(rectLoop(-archOuterHW, archOuterHW, 0, archH * 0.6), wimpPoly);
      wallHoleLoop = outA1; wallHoleCenter = [0, archH * 0.42];
      break;
    }

    case "spitzbogenfenster": {
      // A pure Gothic pointed-arch window without a lintel: the pointed arch with its two-step profile forms the outer edge directly.
      const sillH = Math.max(1.6, frameW * 0.8), y0 = sillH;
      const stepW = frameW * 0.55;
      const inHW = Math.max(3.0, W * 0.5 - frameW * 1.15);
      const outerLoop = variableArchLoop(W * 0.5, y0, H, archPct, 26);
      const midLoop = variableArchLoop(W * 0.5 - stepW, y0 + stepW * 0.4, H - stepW * 1.15, archPct, 26);
      const innerLoop = variableArchLoop(inHW, y0 + frameW * 0.75, H - frameW * 1.35, archPct, 26);
      const sp = variableArchSpec(0, inHW, y0 + frameW * 0.75, H - frameW * 1.35, archPct);
      const zBase = glueMode ? 0.7 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.15);

      // A stepped stone arch surround (without any lintel or box) and a flush sill below.
      addArchRingFrame(part, midLoop, outerLoop, zBackWall, zBase + rel * 1.15, COL.stone);
      addArchRingFrame(part, innerLoop, midLoop, zBackWall, zBase + rel * 0.82, COL.trim);
      part.addSill(-W * 0.5 - 0.8, W * 0.5 + 0.8, y0, sillH, zBackWall, zBase + rel * 1.75, bev, COL.stone);
      if (!winEmpty) part.addExtrudedZ(innerLoop, zBackWall, glueMode ? zBase : -0.15, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.8, y0 + 0.2, H - frameW * 0.5, archPct, 24), -0.24, -0.02, COL.foil, false);

      // Gothic tracery (0 = a plain open lancet window; 1 or more = two real pointed inner lancet arches and a tracery ring on top, without a transom).
      if (panes >= 1) {
        const subHW = inHW * 0.5;
        const lancetTop = sp.ySpring + sp.rise * 0.56;
        part.addBox(-barW * 0.58, barW * 0.58, y0 + frameW * 0.5, lancetTop - subHW * 0.35, zM0, zBase + rel * 0.65, COL.frame);
        for (const cx of [-subHW, subHW]) {
          const lOut = variableArchLoop(subHW + barW * 0.42, y0 + frameW * 0.6, lancetTop, Math.max(70, archPct), 14, cx);
          const lIn = variableArchLoop(Math.max(1.0, subHW - barW * 0.48), y0 + frameW * 0.6, lancetTop - barW * 1.05, Math.max(70, archPct), 14, cx);
          for (let i = 2; i < lIn.length - 1; i++) {
            part.addExtrudedZ([lIn[i], lOut[i], lOut[i + 1], lIn[i + 1]], zM0, zBase + rel * 0.62, COL.frame, true, 0.98);
          }
        }
        const availTop = (H - frameW * 1.35) - lancetTop;
        const roseR = Math.max(1.3, Math.min(inHW * 0.34, availTop * 0.46));
        const roseY = lancetTop + roseR * 0.82;
        if (roseY + roseR < H - frameW * 1.0) {
          const rOut = circleLoop(0, roseY, roseR + barW * 0.48, 20);
          const rIn = circleLoop(0, roseY, Math.max(0.5, roseR - barW * 0.48), 20);
          addArchRingFrame(part, rIn, rOut, zM0, zBase + rel * 0.66, COL.frame);
          if (panes >= 2) {
            // A fine quatrefoil star in the tracery ring.
            const lobes = panes >= 3 ? 6 : 4;
            for (let k = 0; k < lobes; k++) {
              const ang = (Math.PI * 2 * k) / lobes + Math.PI * 0.25;
              const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy * barW * 0.34, ny = dx * barW * 0.34;
              part.addExtrudedZ([
                [dx * roseR * 0.35 - nx, roseY + dy * roseR * 0.35 - ny],
                [dx * roseR * 0.35 + nx, roseY + dy * roseR * 0.35 + ny],
                [dx * roseR + nx, roseY + dy * roseR + ny],
                [dx * roseR - nx, roseY + dy * roseR - ny]
              ], zM0, zBase + rel * 0.56, COL.frame);
            }
          }
        }
      }

      footprints2D.push(outerLoop, sillFootprint(-W * 0.5 - 0.8, W * 0.5 + 0.8, y0, sillH, zBase + rel * 1.75, bev, brickD));
      wallHoleLoop = outerLoop; innerLightLoop = innerLoop; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "gotik_zwillingslanzette": {
      // Two coupled pointed arches without a lintel: both pointed arches form the M-shaped upper outer contour directly.
      const sillH = 1.8, y0 = sillH;
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.15);
      const bayHW = W * 0.25;
      const rimW = Math.max(1.5, bayHW * 0.22);

      part.addSill(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBackWall, zBase + rel * 1.8, bev, COL.stone);
      footprints2D.push(sillFootprint(-W * 0.5 - 1.0, W * 0.5 + 1.0, y0, sillH, zBase + rel * 1.8, bev, brickD));

      for (const sgn of [-1, 1]) {
        const cx = sgn * (bayHW - rimW * 0.25);
        const outA = variableArchLoop(bayHW + rimW * 0.25, y0, H, archPct, 22, cx);
        const midA = variableArchLoop(bayHW - rimW * 0.25, y0 + rimW * 0.3, H - rimW * 0.65, archPct, 22, cx);
        const inA = variableArchLoop(Math.max(1.8, bayHW - rimW * 0.85), y0 + rimW * 0.75, H - rimW * 1.35, archPct, 22, cx);
        const spSub = variableArchSpec(cx, Math.max(1.8, bayHW - rimW * 0.85), y0 + rimW * 0.75, H - rimW * 1.35, archPct);

        addArchRingFrame(part, midA, outA, zBackWall, zBase + rel * 1.15, COL.stone);
        addArchRingFrame(part, inA, midA, zBackWall, zBase + rel * 0.82, COL.trim);
        if (!winEmpty) part.addExtrudedZ(inA, zBackWall, glueMode ? zBase : -0.15, COL.glass);
        else foil.addExtrudedZ(variableArchLoop(bayHW - rimW * 0.35, y0 + 0.2, H - rimW * 0.6, archPct, 20, cx), -0.24, -0.02, COL.foil, false);

        if (panes >= 1) {
          part.addBox(cx - barW * 0.48, cx + barW * 0.48, y0 + rimW * 0.35, Math.min(H - rimW * 0.4, spSub.H + rimW * 0.45), zM0, zBase + rel * 0.55, COL.frame);
        }
        footprints2D.push(outA);
        wallHoleLoops.push(outA);
        innerLightLoops.push(inA);
      }

      wallHoleCenter = [0, H * 0.34];
      break;
    }

    case "gotik_rosette": {
      const R = Math.min(W, H) * 0.5, cy = R;
      const rIn = Math.max(3.5, R - frameW * 1.25);
      const segs = 36;
      const outC = circleLoop(0, cy, R, segs), inC = circleLoop(0, cy, rIn, segs);
      const zBase = glueMode ? 0.7 : 0;
      const zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      addArchRingFrame(part, inC, outC, zBackWall, zBase + rel * 1.15, COL.stone);
      const midRingOut = circleLoop(0, cy, rIn * 0.88, 28), midRingIn = circleLoop(0, cy, rIn * 0.76, 28);
      addArchRingFrame(part, midRingIn, midRingOut, zBackWall, zBase + rel * 0.85, COL.trim);

      if (!winEmpty) part.addExtrudedZ(inC, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(circleLoop(0, cy, rIn + 0.9, 32), -0.24, -0.02, COL.foil, false);

      const petals = Math.max(6, (panes + 2) * 2);
      const rHub = rIn * 0.28;
      const hubOut = circleLoop(0, cy, rHub + barW * 0.5, 20), hubIn = circleLoop(0, cy, Math.max(0.6, rHub - barW * 0.5), 20);
      addArchRingFrame(part, hubIn, hubOut, zM0, zBase + rel * 0.72, COL.frame);

      for (let k = 0; k < petals; k++) {
        const ang = (Math.PI * 2 * k) / petals;
        const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy * barW * 0.42, ny = dx * barW * 0.42;
        part.addExtrudedZ([
          [dx * (rHub - 0.2) - nx, cy + dy * (rHub - 0.2) - ny],
          [dx * (rHub - 0.2) + nx, cy + dy * (rHub - 0.2) + ny],
          [dx * (rIn + 0.3) + nx, cy + dy * (rIn + 0.3) + ny],
          [dx * (rIn + 0.3) - nx, cy + dy * (rIn + 0.3) - ny]
        ], zM0, zBase + rel * 0.62, COL.frame);
      }

      footprints2D.push(outC);
      wallHoleLoop = outC; innerLightLoop = circleLoop(0, cy, rIn * 0.92, 28); wallHoleCenter = [0, cy];
      break;
    }

    case "schiessscharte": {
      const zBase = glueMode ? 0.7 : 0;
      const slitW = Math.max(1.5, W * 0.13), crossW = W * 0.52, crossY = H * 0.60;
      const stones = Math.max(4, panes + 3), sh = H / stones;

      // Toothed castle-wall quoins all round the cross-shaped arrow slit.
      for (let i = 0; i < stones; i++) {
        const sy0 = i * sh + 0.1, sy1 = (i + 1) * sh - 0.1;
        const ext = (i % 2 === 0) ? 1.4 : 0;
        const hwAt = W * 0.5 + ext;
        const zOut = zBase + rel * ((i % 2 === 0) ? 1.1 : 0.85);
        // Check whether the cross bar or the round hole ends lie in this course.
        const inCross = sy1 > crossY - slitW * 0.6 && sy0 < crossY + slitW * 0.6;
        const gapHW = inCross ? crossW * 0.5 : (sy0 < H * 0.14 || sy1 > H * 0.86 ? 0 : slitW * 0.5);
        if (gapHW <= 0.1) {
          part.addBox(-hwAt, hwAt, sy0, sy1, zBackWall, zOut, COL.stone);
        } else {
          part.addBox(-hwAt, -gapHW, sy0, sy1, zBackWall, zOut, COL.stone);
          part.addBox(gapHW, hwAt, sy0, sy1, zBackWall, zOut, COL.stone);
        }
        footprints2D.push(rectLoop(-hwAt, hwAt, sy0, sy1));
      }
      if (!winEmpty) part.addBox(-W * 0.45, W * 0.45, H * 0.12, H * 0.88, zBackWall, glueMode ? zBase : -0.1, COL.metal);
      else foil.addBox(-W * 0.45, W * 0.45, H * 0.12, H * 0.88, -0.24, -0.02, COL.foil, false);

      wallHoleLoop = rectLoop(-W * 0.4, W * 0.4, H * 0.14, H * 0.86);
      innerLightLoop = rectLoop(-crossW * 0.5, crossW * 0.5, H * 0.15, H * 0.85);
      wallHoleCenter = [0, H * 0.5];
      break;
    }

    // =====================================================================
    // GROUP 5: HISTORIC SIGNS AND HANGING SIGNS
    // =====================================================================
    case "nasenschild_wappen":
    case "nasenschild_zunft":
    case "western_haengeschild": {
      const reach = W; // The width setting controls how far the sign reaches out.
      const armHalfT = 0.9, plateOutX = 2.7;
      // How far the board's inner panel and its lettering stand out of the board, per model.
      const panelRise = model.id === "nasenschild_wappen" ? 0.35 : 0.3;
      const textTop = model.id === "nasenschild_zunft" ? 0.9 : 0.95;
      // With text on both sides (Discussion #2477) the back gets the same panel and lettering, readable from the other
      // way along the street. The arm, the wall plate and a rim round the board then reach back as far as the lettering,
      // so the part still lies flat on its side to print: the back lettering and the rim rest on the plate, and the
      // panel between them is a short bridge.
      const both = Boolean(p.signBothSides);
      const backX = -armHalfT - (both ? textTop : 0);
      // The whole back lies flush in the plane x = backX, so on the print bed it rests fully on Z = 0 without supports.
      part.signSideMinX = backX;
      const plateCol = model.id === "western_haengeschild" ? COL.leaf : COL.metal;
      part.addBox(backX, plateOutX, 0, H, zBackWall, 1.35, plateCol);
      // Two decorative screw heads on the wall fixing plate.
      for (const by of [H * 0.14, H * 0.90]) {
        part.addBox(plateOutX - 1.3, plateOutX - 0.3, by - 0.5, by + 0.5, 1.35, 1.85, COL.gold);
      }

      const barY = H * 0.84;
      if (model.id === "western_haengeschild") {
        // An angular Western timber gallows with a 45° brace (all flush from backX).
        part.addBox(backX, armHalfT, barY - 2.2, barY + 0.4, 0, reach, COL.leaf);
        part.addExtrudedX([[0, barY - reach * 0.52], [reach * 0.52, barY - 2.2], [0, barY - 2.2]], backX, armHalfT, COL.trim);
        part.addBox(backX, armHalfT + 0.3, barY - 2.4, barY + 0.6, reach - 2.4, reach - 0.6, COL.metal);
      } else {
        // A wrought-iron bracket arm with a diagonal strut and decorative scrolls (all flush from backX).
        part.addBox(backX, armHalfT, barY - 1.3, barY, 0, reach, COL.metal);
        part.addExtrudedX([[0, H * 0.36], [reach * 0.62, barY - 1.3], [reach * 0.52, barY - 1.3], [0, H * 0.44]], backX, armHalfT * 0.85, COL.metal);
        const curls = Math.max(1, panes);
        for (let c = 0; c < curls; c++) {
          const cz = 3.6 + c * 4.2, cy = barY + 1.8;
          if (cz + 1.8 < reach) part.addExtrudedX(circleLoop(cz, cy, 1.5, 14), backX, armHalfT * 0.8, COL.metal);
        }
        // A lance tip at the front of the iron arm.
        part.addExtrudedX([[reach, barY - 1.8], [reach + 2.4, barY - 0.65], [reach, barY + 0.5]], backX, armHalfT * 0.85, COL.gold);
      }

      // A sign hanging from two strong eyes, with the chosen 3D text readable.
      const sZ0 = reach * 0.24, sZ1 = reach * 0.94;
      const sY1 = barY - (model.id === "western_haengeschild" ? 3.2 : 2.3);
      const sY0 = Math.max(1.0, H * 0.08);
      for (const rz of [sZ0 + (sZ1 - sZ0) * 0.22, sZ0 + (sZ1 - sZ0) * 0.78]) {
        part.addBox(backX, armHalfT * 0.8, sY1 - 0.4, barY, rz - 0.65, rz + 0.65, COL.metal);
      }

      // The board's outline, its raised inner panel, and its lettering: on the front (+X), and with both sides on the back.
      let board: Loop, inner: Loop, boardCol: Color, panelCol: Color, textCol: Color, text: { cz: number; cy: number; maxW: number; capH: number };
      if (model.id === "nasenschild_wappen") {
        // A classic heraldic shield (tapering to a point at the bottom).
        const midZ = (sZ0 + sZ1) * 0.5;
        board = [
          [sZ0, sY1], [sZ1, sY1],
          [sZ1, sY0 + (sY1 - sY0) * 0.36],
          [midZ, sY0],
          [sZ0, sY0 + (sY1 - sY0) * 0.36]
        ];
        boardCol = COL.panel;
        inner = board.map(([z, y]) => [midZ + (z - midZ) * 0.84, (sY0 + sY1) * 0.52 + (y - (sY0 + sY1) * 0.52) * 0.84]);
        panelCol = COL.frame; textCol = COL.gold;
        text = { cz: midZ, cy: sY0 + (sY1 - sY0) * 0.58, maxW: (sZ1 - sZ0) * 0.72, capH: (sY1 - sY0) * 0.30 };
      } else if (model.id === "nasenschild_zunft") {
        // A curved tavern board with a round arch on top (in the style of "Ye Old Shambles Tavern").
        const midZ = (sZ0 + sZ1) * 0.5;
        board = [[sZ0, sY0], [sZ1, sY0], [sZ1, sY1 - 1.6], [midZ + (sZ1 - sZ0) * 0.25, sY1], [midZ - (sZ1 - sZ0) * 0.25, sY1], [sZ0, sY1 - 1.6]];
        boardCol = COL.metal;
        inner = board.map(([z, y]) => [midZ + (z - midZ) * 0.86, (sY0 + sY1) * 0.5 + (y - (sY0 + sY1) * 0.5) * 0.84]);
        panelCol = COL.panel; textCol = COL.gold;
        text = { cz: midZ, cy: (sY0 + sY1) * 0.50, maxW: (sZ1 - sZ0) * 0.78, capH: (sY1 - sY0) * 0.32 };
      } else {
        // A rustic Western plank sign.
        board = rectLoop(sZ0, sZ1, sY0, sY1);
        boardCol = COL.panel;
        inner = rectLoop(sZ0 + 0.8, sZ1 - 0.8, sY0 + 0.8, sY1 - 0.8);
        panelCol = COL.leaf; textCol = COL.frame;
        text = { cz: (sZ0 + sZ1) * 0.5, cy: (sY0 + sY1) * 0.5, maxW: (sZ1 - sZ0) * 0.80, capH: (sY1 - sY0) * 0.42 };
      }
      part.addExtrudedX(board, -armHalfT, armHalfT, boardCol);
      part.addExtrudedX(inner, armHalfT, armHalfT + panelRise, panelCol);
      addText3D(part, signText, text.cz, text.cy, text.maxW, text.capH, 0, 0, textCol, [armHalfT + panelRise, armHalfT + textTop]);
      if (both) {
        part.addExtrudedX(inner, -armHalfT - panelRise, -armHalfT, panelCol);
        addText3D(part, signText, text.cz, text.cy, text.maxW, text.capH, 0, 0, textCol, [backX, -armHalfT - panelRise], true);
        // The rim between the board's edge and its panel, one piece per edge, as deep as the lettering.
        for (let i = 0; i < board.length; i++) {
          const j = (i + 1) % board.length;
          part.addExtrudedX([board[i], board[j], inner[j], inner[i]], backX, -armHalfT, boardCol);
        }
      }

      // In the masonry, only the narrow wall fixing plate is left free of stones.
      footprints2D.push(rectLoop(backX, plateOutX, 0, H));
      wallHoleLoop = rectLoop(backX, plateOutX, 0, H);
      break;
    }

    case "fassadenschild_band": {
      const zBase = 0.85, bdr = Math.max(1.1, Math.min(W, H) * 0.11);
      part.addBox(-W * 0.5, W * 0.5, 0, H, zBackWall, zBase, COL.panel);
      // A moulded frame, four corner rosettes, a small weather roof on top and the chosen 3D text.
      part.addBox(-W * 0.5, W * 0.5, 0, bdr, zBackWall, zBase + rel * 0.65, COL.trim);
      part.addBox(-W * 0.5, W * 0.5, H - bdr, H, zBackWall, zBase + rel * 0.65, COL.trim);
      part.addBox(-W * 0.5, -W * 0.5 + bdr, 0, H, zBackWall, zBase + rel * 0.65, COL.trim);
      part.addBox(W * 0.5 - bdr, W * 0.5, 0, H, zBackWall, zBase + rel * 0.65, COL.trim);
      part.addSill(-W * 0.5 - 0.8, W * 0.5 + 0.8, H + 0.8, 0.9, zBackWall, zBase + rel * 1.35, bev, COL.trim);
      if (panes >= 1) {
        for (const [rx, ry] of [[-W * 0.5 + bdr * 1.4, H * 0.5], [W * 0.5 - bdr * 1.4, H * 0.5]]) {
          part.addExtrudedZ(circleLoop(rx, ry, bdr * 0.55, 12), zBase, zBase + rel * 0.8, COL.gold);
        }
      }
      addText3D(part, signText, 0, H * 0.5, W - bdr * 4.5, (H - bdr * 2.4) * 0.68, zBase, zBase + rel * 0.95, COL.gold);

      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, H), sillFootprint(-W * 0.5 - 0.8, W * 0.5 + 0.8, H + 0.8, 0.9, zBase + rel * 1.35, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      break;
    }

    // =====================================================================
    // GROUP 6: CLASSIC WINDOWS, DOORS AND BAYS
    // =====================================================================
    case "rundbogenfenster": {
      const isPointed = archPct > 62;
      const sillH = Math.max(1.5, frameW * 0.8), y0 = sillH;
      const inHW = Math.max(2.8, W * 0.5 - frameW);
      const outerLoop = variableArchLoop(W * 0.5, y0, H, archPct, 24);
      const innerLoop = variableArchLoop(inHW, y0 + frameW * 0.75, H - frameW * (isPointed ? 1.25 : 1.0), archPct, 24);
      const sp = variableArchSpec(0, inHW, y0 + frameW * 0.75, H - frameW * (isPointed ? 1.25 : 1.0), archPct);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);

      addArchRingFrame(part, innerLoop, outerLoop, zBackWall, zBase + rel * 0.95, COL.frame);
      if (!isPointed) {
        part.addBox(-frameW * 0.75, frameW * 0.75, H - frameW * 1.25, H + rel * 0.7, glueMode ? 0 : -wall * 0.3, zBase + rel * 1.45, COL.trim);
        footprints2D.push(rectLoop(-frameW * 0.75, frameW * 0.75, H - frameW * 1.15, H + rel * 0.7));
      }
      part.addSill(-W * 0.5 - 1.3, W * 0.5 + 1.3, y0, sillH, zBackWall, zBase + rel * 1.85, bev, COL.trim);

      if (!winEmpty) part.addExtrudedZ(innerLoop, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(inHW + 0.8, y0 + 0.25, H - frameW * 0.35, archPct, 22), -0.24, -0.02, COL.foil, false);

      const spOut = variableArchSpec(0, W * 0.5, y0, H, archPct);
      part.addBox(-inHW - frameW * 0.45, inHW + frameW * 0.45, sp.ySpring - barW * 0.5, sp.ySpring + barW * 0.5, zM0, zBase + rel * 0.55, COL.frame);
      addMuntinGrid(part, -inHW - frameW * 0.4, inHW + frameW * 0.4, y0 + frameW * 0.35, sp.ySpring + 0.25, zM0, zBase + rel * 0.5, 2, Math.max(1, panes), barW, COL.frame);
      const rays = Math.max(1, panes + 1);
      for (let k = 1; k <= rays; k++) {
        const ang = (Math.PI * k) / (rays + 1), dx = Math.cos(ang), dy = Math.sin(ang);
        const len = Math.min(archRayDist(spOut, sp.ySpring, dx, dy) - 0.18, archRayDist(sp, sp.ySpring, dx, dy) + frameW * 0.48);
        const nx = -dy * barW * 0.45, ny = dx * barW * 0.45;
        part.addExtrudedZ([[-nx, sp.ySpring - 0.2], [nx, sp.ySpring - 0.2], [dx * len + nx, sp.ySpring + dy * len + ny], [dx * len - nx, sp.ySpring + dy * len - ny]], zM0, zBase + rel * 0.5, COL.frame);
      }

      footprints2D.push(outerLoop, sillFootprint(-W * 0.5 - 1.3, W * 0.5 + 1.3, y0, sillH, zBase + rel * 1.85, bev, brickD));
      wallHoleLoop = outerLoop; innerLightLoop = innerLoop; wallHoleCenter = [0, (y0 + sp.ySpring) * 0.5];
      break;
    }

    case "sprossenfenster_laeden": {
      const sillH = Math.max(1.4, frameW * 0.75), y0 = sillH;
      const inHW = Math.max(2.5, W * 0.5 - frameW), y1 = Math.max(y0 + 4, H - frameW);
      const zBase = glueMode ? 0.7 : 0, zFrame1 = zBase + rel * 0.85;
      part.addBox(-W * 0.5, -inHW, y0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(inHW, W * 0.5, y0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, y1, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, y0, y0 + frameW * 0.75, zBackWall, zFrame1, COL.frame);
      const shutW = Math.max(3.2, inHW * 0.88);
      part.addSill(-W * 0.5 - 1.2, W * 0.5 + 1.2, y0, sillH, zBackWall, zBase + rel * 1.75, bev, COL.trim);
      part.addSill(-W * 0.5 - 0.8, W * 0.5 + 0.8, H + rel * 0.65, rel * 0.65, glueMode ? 0 : -wall * 0.4, zBase + rel * 1.35, bev, COL.trim);
      const gy0 = y0 + frameW * 0.75, gy1 = y1, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      if (!winEmpty) part.addBox(-inHW, inHW, gy0, gy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.9, inHW + 0.9, gy0 - 0.6, gy1 + 0.6, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, gy0 - 0.25, gy1 + 0.25, zM0, zBase + rel * 0.55, 2, Math.max(1, panes + 1), barW, COL.frame);
      const slatCnt = Math.max(4, Math.round((H - y0) / 2.2));
      for (const sign of [-1, 1]) {
        const sx0 = sign < 0 ? -W * 0.5 - shutW - 0.25 : W * 0.5 + 0.25, sx1 = sign < 0 ? -W * 0.5 - 0.25 : W * 0.5 + shutW + 0.25;
        const border = Math.max(0.8, shutW * 0.18), zS1 = zBase + rel * 1.05;
        part.addBox(sx0, sx0 + border, y0, H, 0, zS1, COL.leaf);
        part.addBox(sx1 - border, sx1, y0, H, 0, zS1, COL.leaf);
        part.addBox(sx0, sx1, y0, y0 + border, 0, zS1, COL.leaf);
        part.addBox(sx0, sx1, H - border, H, 0, zS1, COL.leaf);
        part.addBox(sx0 + border, sx1 - border, y0 + border, H - border, 0, zBase + rel * 0.5, COL.panel);
        for (const hy of [y0 + (H - y0) * 0.2, y0 + (H - y0) * 0.8]) {
          const hx0 = sign < 0 ? sx1 - border * 0.6 : W * 0.5 - frameW * 0.4, hx1 = sign < 0 ? -W * 0.5 + frameW * 0.4 : sx0 + border * 0.6;
          part.addBox(hx0, hx1, hy - 0.65, hy + 0.65, 0, zS1 + 0.25, COL.metal);
        }
        const innerH = H - y0 - border * 2, step = innerH / slatCnt;
        for (let k = 0; k < slatCnt; k++) { const ly = y0 + border + k * step; part.addExtrudedX([[zBase + rel * 0.45, ly], [zS1 - 0.05, ly + step * 0.35], [zS1 - 0.05, ly + step * 0.82], [zBase + rel * 0.45, ly + step * 0.82]], sx0 + border, sx1 - border, COL.leaf); }
        footprints2D.push(rectLoop(Math.min(sx0, sign * W * 0.5), Math.max(sx1, sign * W * 0.5), y0, H));
      }
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, y0, H), sillFootprint(-W * 0.5 - 1.2, W * 0.5 + 1.2, y0, sillH, zBase + rel * 1.75, bev, brickD), sillFootprint(-W * 0.5 - 0.8, W * 0.5 + 0.8, H + rel * 0.65, rel * 0.65, zBase + rel * 1.35, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H); innerLightLoop = rectLoop(-inHW, inHW, gy0, gy1); wallHoleCenter = [0, (gy0 + gy1) * 0.5];
      break;
    }

    case "blumenkastenfenster": {
      const boxH = Math.max(3.6, H * 0.18), sillY = boxH + 1.2;
      const inHW = Math.max(2.5, W * 0.5 - frameW), y1 = Math.max(sillY + 4, H - frameW);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      part.addBox(-W * 0.5, -inHW, sillY, H, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addBox(inHW, W * 0.5, sillY, H, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addBox(-inHW, inHW, y1, H, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addBox(-inHW, inHW, sillY, sillY + frameW * 0.75, zBackWall, zBase + rel * 0.9, COL.frame);
      part.addSill(-W * 0.5 - 1.0, W * 0.5 + 1.0, sillY, 1.2, zBackWall, zBase + rel * 1.4, bev, COL.trim);
      part.addSill(-W * 0.5 - 1.0, W * 0.5 + 1.0, H + rel * 0.75, rel * 0.75, glueMode ? 0 : -wall * 0.4, zBase + rel * 1.55, bev, COL.trim);
      const gy0 = sillY + frameW * 0.75;
      if (!winEmpty) part.addBox(-inHW, inHW, gy0, y1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.9, inHW + 0.9, gy0 - 0.5, y1 + 0.7, -0.24, -0.02, COL.foil, false);
      part.addBox(-frameW * 0.35, frameW * 0.35, gy0 - 0.25, y1 + 0.25, zM0, zBase + rel * 0.65, COL.frame);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, gy0 - 0.25, y1 + 0.25, zM0, zBase + rel * 0.48, 2, Math.max(1, panes + 1), barW, COL.frame);
      const bkDepth = Math.max(3.2, rel * 2.3);
      const bkPoly = bev ? [[0, 0], [bkDepth * 0.78, bkDepth * 0.78], [bkDepth, boxH], [0, boxH]] : [[0, 1.2], [bkDepth * 0.85, 1.2], [bkDepth, boxH], [0, boxH]];
      part.addExtrudedX(bkPoly, -W * 0.48, W * 0.48, COL.leaf);
      part.addBox(-W * 0.5, W * 0.5, boxH - 0.8, boxH + 0.35, 0, bkDepth + 0.35, COL.panel);
      part.addBox(-W * 0.44, W * 0.44, boxH, boxH + 1.35, 0, bkDepth - 0.35, COL.plant);
      for (const cx of [-W * 0.34, W * 0.34]) {
        part.addExtrudedX([[0, -1.6], [bkDepth * 0.7, 1.2], [0, 1.5]], cx - 1.1, cx + 1.1, COL.trim);
        footprints2D.push(rectLoop(cx - 1.1, cx + 1.1, -1.6, 1.5));
      }
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, sillY, H), rectLoop(-W * 0.5, W * 0.5, bev ? 0 : 1.2, boxH + 1.35), sillFootprint(-W * 0.5 - 1.0, W * 0.5 + 1.0, sillY, 1.2, zBase + rel * 1.4, bev, brickD), sillFootprint(-W * 0.5 - 1.0, W * 0.5 + 1.0, H + rel * 0.75, rel * 0.75, zBase + rel * 1.55, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, sillY - 1.2, H); innerLightLoop = rectLoop(-inHW, inHW, gy0, y1); wallHoleCenter = [0, (gy0 + y1) * 0.5];
      break;
    }

    case "rundfenster": {
      const R = Math.min(W, H) * 0.5, cy = R, rIn = Math.max(2.2, R - frameW * 1.15), segs = 32;
      const outC = circleLoop(0, cy, R, segs), inC = circleLoop(0, cy, rIn, segs);
      const zBase = glueMode ? 0.7 : 0, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      addArchRingFrame(part, inC, outC, zBackWall, zBase + rel * 1.0, COL.frame);
      footprints2D.push(outC);
      for (let k = 0; k < 4; k++) {
        const ang = (Math.PI * 0.5) * k, a0 = ang - 0.17, a1 = ang + 0.17, rOut = R + rel * 0.65;
        const kPoly = [[Math.cos(a0) * (rIn * 0.96), cy + Math.sin(a0) * (rIn * 0.96)], [Math.cos(a0) * rOut, cy + Math.sin(a0) * rOut], [Math.cos(a1) * rOut, cy + Math.sin(a1) * rOut], [Math.cos(a1) * (rIn * 0.96), cy + Math.sin(a1) * (rIn * 0.96)]];
        part.addExtrudedZ(kPoly, glueMode ? 0 : -wall * 0.35, zBase + rel * 1.45, COL.trim, true, 0.98);
        footprints2D.push(kPoly);
      }
      if (!winEmpty) part.addExtrudedZ(inC, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addExtrudedZ(circleLoop(0, cy, rIn + 0.9, 28), -0.24, -0.02, COL.foil, false);
      const spokes = panes === 0 ? 0 : (panes === 1 ? 2 : panes * 2), rSpoke = rIn + 0.35;
      for (let s = 0; s < spokes; s++) {
        const ang = (Math.PI * s) / spokes, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy * barW * 0.48, ny = dx * barW * 0.48;
        part.addExtrudedZ([[-dx * rSpoke - nx, cy - dy * rSpoke - ny], [-dx * rSpoke + nx, cy - dy * rSpoke + ny], [dx * rSpoke + nx, cy + dy * rSpoke + ny], [dx * rSpoke - nx, cy + dy * rSpoke - ny]], zM0, zBase + rel * 0.55, COL.frame);
      }
      if (panes >= 2 && rIn > 4.5) {
        const hubOut = circleLoop(0, cy, rIn * 0.42 + barW * 0.45, 20), hubIn = circleLoop(0, cy, Math.max(0.6, rIn * 0.42 - barW * 0.45), 20);
        addArchRingFrame(part, hubIn, hubOut, zM0, zBase + rel * 0.6, COL.frame);
      }
      wallHoleLoop = outC; innerLightLoop = circleLoop(0, cy, rIn * 0.9, 24); wallHoleCenter = [0, cy];
      break;
    }

    case "rundbogentuer": {
      const stoneW = Math.max(2.2, W * 0.13), inHW = Math.max(3.2, W * 0.5 - stoneW);
      const outArch = variableArchLoop(W * 0.5, 0, H, archPct, 18);
      const inArch = variableArchLoop(inHW, 0, H - stoneW * (archPct > 65 ? 1.25 : 1.0), archPct, 18);
      const sp = variableArchSpec(0, inHW, 0, H - stoneW * (archPct > 65 ? 1.25 : 1.0), archPct);
      const zBase = glueMode ? 0.65 : 0;
      if (glueMode) part.addExtrudedZ(outArch, 0, zBase, COL.frame);
      footprints2D.push(outArch);

      // Toothed rusticated stones on the posts and along the arch.
      const jambStones = Math.max(3, Math.round(sp.ySpring / (stoneW * 0.88))), sh = sp.ySpring / jambStones;
      for (let i = 0; i < jambStones; i++) {
        const sy0 = i * sh + 0.12, sy1 = (i + 1) * sh - 0.12, extraW = (i % 2 === 0) ? stoneW * 0.24 : 0;
        const zProud = zBase + rel * ((i % 2 === 0) ? 1.08 : 0.82);
        part.addBox(-W * 0.5 - extraW, -inHW, sy0, sy1, zBackWall, zProud, COL.trim);
        part.addBox(inHW, W * 0.5 + extraW, sy0, sy1, zBackWall, zProud, COL.trim);
        if (extraW > 0) {
          footprints2D.push(rectLoop(-W * 0.5 - extraW, -inHW, sy0, sy1));
          footprints2D.push(rectLoop(inHW, W * 0.5 + extraW, sy0, sy1));
        }
      }
      // Arch stones along the real arch contour (for flat, round and pointed arches).
      const nPts = inArch.length - 2; // Indices 2..nPts+1 are the arch.
      for (let k = 2; k < inArch.length - 1; k += 2) {
        const kNext = Math.min(inArch.length - 1, k + 2);
        const isKey = Math.abs((k + 1) - (2 + nPts * 0.5)) <= 1.2;
        const scaleOut = isKey ? 1.08 : ((k / 2) % 2 === 0 ? 1.03 : 0.98);
        const expandPt = (pIn: Pt, pOut: Pt): Pt => [pIn[0] + (pOut[0] - pIn[0]) * scaleOut, pIn[1] + (pOut[1] - pIn[1]) * scaleOut];
        const poly = [inArch[k], expandPt(inArch[k], outArch[k])];
        if (k + 1 < kNext) poly.push(expandPt(inArch[k + 1], outArch[k + 1]));
        poly.push(expandPt(inArch[kNext], outArch[kNext]), inArch[kNext]);
        part.addExtrudedZ(poly, zBackWall, zBase + rel * (isKey ? 1.42 : ((k / 2) % 2 === 0 ? 1.08 : 0.86)), isKey ? COL.frame : COL.trim, true, 0.98);
        footprints2D.push(poly);
      }

      const zL0 = glueMode ? 0 : -wall * 0.7, zL1 = zBase + rel * 0.2;
      part.addExtrudedZ(inArch, zL0, zL1, COL.leaf, true);
      const plankCnt = Math.max(3, panes + 3), pw = (inHW * 2) / plankCnt;
      for (let i = 0; i < plankCnt; i++) {
        const px0 = -inHW + i * pw + 0.18, px1 = -inHW + (i + 1) * pw - 0.18;
        const topY = Math.min(archYAtX(sp, px0), archYAtX(sp, px1)) - 0.18;
        part.addBox(px0, px1, 0.9, topY, zL1, zL1 + rel * 0.18, i % 2 === 0 ? COL.leaf : COL.panel);
      }
      part.addBox(-W * 0.5, W * 0.5, 0, 1.1, zBackWall, zBase + rel * 0.9, COL.frame);
      for (const by of [sp.ySpring * 0.3, sp.ySpring * 0.78]) part.addBox(-inHW + 0.2, inHW * 0.68, by - 0.75, by + 0.75, zL1 + rel * 0.18, zL1 + rel * 0.52, COL.metal);
      part.addExtrudedZ(circleLoop(inHW * 0.58, sp.ySpring * 0.54, 1.5, 14), zL1 + rel * 0.18, zL1 + rel * 0.65, COL.metal);
      wallHoleLoop = outArch; wallHoleCenter = [0, sp.ySpring * 0.55];
      break;
    }

    case "oberlichttuer": {
      const inHW = Math.max(3, W * 0.5 - frameW), inH = Math.max(8, H - frameW), transY = inH * 0.74;
      const zBase = glueMode ? 0.7 : 0, zFrame1 = zBase + rel * 1.0;
      part.addBox(-W * 0.5, -inHW, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(inHW, W * 0.5, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, inH, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, transY - frameW * 0.45, transY + frameW * 0.45, glueMode ? 0 : -wall * 0.8, zFrame1, COL.frame);
      part.addSill(-W * 0.5 - rel * 0.6, W * 0.5 + rel * 0.6, H + rel * 0.8, rel * 0.8, zBackWall, zFrame1 + rel * 0.75, bev, COL.trim);
      part.addBox(-W * 0.5, W * 0.5, 0, 1.1, zBackWall, zFrame1 + 0.2, COL.trim);
      const oy0 = transY + frameW * 0.45, oy1 = inH, zM0 = winEmpty ? (glueMode ? 0 : -wall * 0.5) : (glueMode ? zBase : -0.1);
      if (!winEmpty) part.addBox(-inHW, inHW, oy0, oy1, zBackWall, glueMode ? zBase : -0.1, COL.glass);
      else foil.addBox(-inHW - 0.9, inHW + 0.9, oy0 - 0.5, oy1 + 0.5, -0.24, -0.02, COL.foil, false);
      addMuntinGrid(part, -inHW - 0.25, inHW + 0.25, oy0 - 0.25, oy1 + 0.25, zM0, zBase + rel * 0.55, Math.max(1, panes + 1), 1, barW, COL.frame);
      const dy1 = transY - frameW * 0.45, zLeaf1 = zBase + rel * 0.25;
      part.addBox(-inHW, inHW, 1.1, dy1, glueMode ? 0 : -wall * 0.6, zLeaf1, COL.leaf);
      const pad = Math.max(1.3, inHW * 0.22), cw = (inHW * 2 - pad * 3) * 0.5;
      if (cw > 1.0 && dy1 > 8) for (let c = 0; c < 2; c++) { const x0 = -inHW + pad + c * (cw + pad); part.addBox(x0, x0 + cw, 3.2, dy1 - pad, zLeaf1, zLeaf1 + rel * 0.32, COL.panel); }
      part.addSill(-inHW + 0.4, inHW - 0.4, 2.5, 1.0, 0, zLeaf1 + rel * 0.6, bev, COL.leaf);
      part.addExtrudedZ(circleLoop(inHW - pad * 0.55, dy1 * 0.52, 0.95, 12), zLeaf1, zLeaf1 + rel * 0.65, COL.metal);
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, H), sillFootprint(-W * 0.5 - rel * 0.6, W * 0.5 + rel * 0.6, H + rel * 0.8, rel * 0.8, zFrame1 + rel * 0.75, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H); innerLightLoop = rectLoop(-inHW, inHW, oy0, oy1); wallHoleCenter = [0, (oy0 + oy1) * 0.5];
      break;
    }

    case "kassettentuer": {
      const inHW = Math.max(3, W * 0.5 - frameW), inH = Math.max(6, H - frameW);
      const zLeaf0 = glueMode ? 0 : -wall * 0.65, zLeaf1 = glueMode ? Math.max(0.8, rel * 0.42) : rel * 0.25, zFrame1 = zLeaf1 + rel * 0.72, sH = Math.max(1.0, frameW * 0.45);
      part.addBox(-W * 0.5, -inHW, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(inHW, W * 0.5, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-inHW, inHW, inH, H, zBackWall, zFrame1, COL.frame);
      part.addSill(-W * 0.5 - rel * 0.8, W * 0.5 + rel * 0.8, H + rel * 0.9, rel * 0.9, zBackWall, zFrame1 + rel * 0.8, bev, COL.trim);
      part.addBox(-W * 0.5 - 0.5, W * 0.5 + 0.5, 0, sH, zBackWall, zFrame1 + rel * 0.2, COL.trim);
      part.addBox(-inHW, inHW, sH, inH, zLeaf0, zLeaf1, COL.leaf);
      const rows = Math.max(1, panes + 1), marginX = Math.max(1.2, inHW * 0.22), marginY = Math.max(1.4, (inH - sH) * 0.08);
      const colW = (inHW * 2 - marginX * 3) / 2, rowH = (inH - sH - marginY * (rows + 1)) / rows;
      if (colW > 1.2 && rowH > 1.5) {
        for (let r = 0; r < rows; r++) {
          const py0 = sH + marginY + r * (rowH + marginY), py1 = py0 + rowH;
          for (let c = 0; c < 2; c++) {
            const px0 = -inHW + marginX + c * (colW + marginX), px1 = px0 + colW;
            part.addBox(px0, px1, py0, py1, zLeaf1, zLeaf1 + rel * 0.28, COL.panel);
            if (colW > 2.6 && rowH > 2.8) part.addBox(px0 + 0.6, px1 - 0.6, py0 + 0.6, py1 - 0.6, zLeaf1 + rel * 0.28, zLeaf1 + rel * 0.5, COL.leaf);
          }
        }
      }
      const hx = inHW - marginX * 0.55, hy = inH * 0.46;
      part.addBox(hx - 0.7, hx + 0.7, hy - 2.6, hy + 1.8, zLeaf1, zLeaf1 + rel * 0.35, COL.metal);
      part.addBox(hx - 2.3, hx + 0.3, hy + 0.4, hy + 1.1, zLeaf1, zLeaf1 + rel * 0.8, COL.metal);
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, H), rectLoop(-W * 0.5 - 0.5, W * 0.5 + 0.5, 0, sH), sillFootprint(-W * 0.5 - rel * 0.8, W * 0.5 + rel * 0.8, H + rel * 0.9, rel * 0.9, zFrame1 + rel * 0.8, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      break;
    }

    case "scheunentor": {
      const inHW = Math.max(4, W * 0.5 - frameW), inH = Math.max(8, H - frameW);
      const zBase = glueMode ? 0.65 : 0, zFrame1 = zBase + rel * 1.1;
      if (glueMode) part.addBox(-W * 0.5, W * 0.5, 0, H, 0, zBase, COL.panel);
      part.addBox(-W * 0.5, -inHW, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(inHW, W * 0.5, 0, H, zBackWall, zFrame1, COL.frame);
      part.addBox(-W * 0.5, W * 0.5, inH, H, zBackWall, zFrame1 + 0.1, COL.frame);
      part.addSill(-W * 0.5 - rel * 0.5, W * 0.5 + rel * 0.5, H + rel * 0.7, rel * 0.7, zBackWall, zFrame1 + rel * 0.6, bev, COL.trim);
      const zB = zBase + rel * 0.18;
      part.addBox(-inHW, -0.2, 0.2, inH, glueMode ? 0 : -wall * 0.65, zB, COL.panel);
      part.addBox(0.2, inHW, 0.2, inH, glueMode ? 0 : -wall * 0.65, zB, COL.panel);
      const braceT = Math.max(1.2, frameW * 0.65), zBrace = zB + rel * 0.48, bars = Math.max(2, panes + 1);
      for (const sign of [-1, 1]) {
        const xOuter = sign < 0 ? -inHW + 0.5 : inHW - 0.5, xInner = sign < 0 ? -0.6 : 0.6, xa = Math.min(xOuter, xInner), xb = Math.max(xOuter, xInner);
        for (let b = 0; b < bars; b++) { const yb = 1.6 + ((inH - 3.2 - braceT) * b) / Math.max(1, bars - 1); part.addBox(xa, xb, yb, yb + braceT, zB, zBrace, COL.leaf); }
        part.addExtrudedZ([[xOuter, 1.6 + braceT], [xOuter - sign * braceT * 1.1, 1.6 + braceT], [xInner, inH - 1.6 - braceT], [xInner + sign * braceT * 1.1, inH - 1.6 - braceT]], zB, zBrace - 0.05, COL.leaf);
        for (const hy of [inH * 0.2, inH * 0.8]) {
          const hx0 = sign < 0 ? -W * 0.5 + 0.5 : inHW - (xb - xa) * 0.62, hx1 = sign < 0 ? -inHW + (xb - xa) * 0.62 : W * 0.5 - 0.5;
          part.addBox(hx0, hx1, hy - 0.65, hy + 0.65, zB, zBrace + rel * 0.3, COL.metal);
        }
      }
      part.addBox(-2.2, 2.2, inH * 0.48, inH * 0.53, zB, zBrace + rel * 0.4, COL.metal);
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, 0, H), sillFootprint(-W * 0.5 - rel * 0.5, W * 0.5 + rel * 0.5, H + rel * 0.7, rel * 0.7, zFrame1 + rel * 0.6, bev, brickD));
      wallHoleLoop = rectLoop(-W * 0.5, W * 0.5, 0, H);
      break;
    }

    case "erker": {
      const proj = Math.max(6.5, rel * 3.2), hw = W * 0.5, frontHW = hw * 0.54;
      const corbelH = Math.max(5.5, proj * 1.05), roofH = Math.max(5.0, H * 0.18);
      const bodyY0 = corbelH, bodyY1 = Math.max(bodyY0 + 10, H - roofH);
      const spandrelY = bodyY0 + (bodyY1 - bodyY0) * 0.32, winY0 = spandrelY + 0.6, winY1 = bodyY1 - 1.5;
      const planAt = (scale: number): Loop => [[-hw * scale, 0], [-frontHW * scale, proj * scale], [frontHW * scale, proj * scale], [hw * scale, 0]];
      const addPlanFrustum = (sA: number, sB: number, yA: number, yB: number, zBackExt: number, color: Color) => {
        const pA = [[-hw * sA, zBackExt], [-frontHW * sA, proj * sA], [frontHW * sA, proj * sA], [hw * sA, zBackExt]];
        const pB = [[-hw * sB, zBackExt], [-frontHW * sB, proj * sB], [frontHW * sB, proj * sB], [hw * sB, zBackExt]];
        part.loosePrisms?.push({ axis: "y", points: pA, top: pB, from: yA, to: yB });
        const vA = pA.map(([x, z]) => [x, yA, z]), vB = pB.map(([x, z]) => [x, yB, z]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; part.addQuad(vA[i], vA[j], vB[j], vB[i], color); part.addEdge(vA[i], vA[j]); part.addEdge(vB[i], vB[j]); part.addEdge(vA[i], vB[i]); }
        part.addQuad(vB[0], vB[1], vB[2], vB[3], color); part.addQuad(vA[0], vA[3], vA[2], vA[1], color);
      };
      if (bev) {
        addPlanFrustum(0.22, 0.64, 0, corbelH * 0.52, 0, COL.trim);
        addPlanFrustum(0.58, 1.02, corbelH * 0.52, corbelH, 0, COL.trim);
        footprints2D.push([[-hw * 0.22, 0], [hw * 0.22, 0], [hw * 0.64, corbelH * 0.52], [-hw * 0.64, corbelH * 0.52]], [[-hw * 0.58, corbelH * 0.52], [hw * 0.58, corbelH * 0.52], [hw * 1.02, corbelH], [-hw * 1.02, corbelH]]);
      } else {
        addPlanFrustum(1.02, 1.02, corbelH * 0.65, corbelH, 0, COL.trim);
        footprints2D.push(rectLoop(-hw * 1.02, hw * 1.02, corbelH * 0.65, corbelH));
      }
      const postW = Math.max(1.5, frameW * 0.85);
      if (!winEmpty) addPlanFrustum(0.98, 0.98, bodyY0, bodyY1, zBackWall, COL.frame);
      else {
        addPlanFrustum(0.98, 0.98, bodyY0, winY0, zBackWall, COL.frame);
        addPlanFrustum(0.98, 0.98, winY1, bodyY1, zBackWall, COL.frame);
        part.addBox(-hw * 0.98, -hw * 0.98 + postW, winY0, winY1, zBackWall, postW, COL.frame);
        part.addBox(hw * 0.98 - postW, hw * 0.98, winY0, winY1, zBackWall, postW, COL.frame);
        part.addBox(-frontHW * 0.98, -frontHW * 0.98 + postW, winY0, winY1, proj * 0.98 - postW, proj * 0.98, COL.frame);
        part.addBox(frontHW * 0.98 - postW, frontHW * 0.98, winY0, winY1, proj * 0.98 - postW, proj * 0.98, COL.frame);
        foil.addBox(-hw * 0.9, hw * 0.9, winY0 - 0.5, winY1 + 0.5, -0.24, -0.02, COL.foil, false);
      }
      addPlanFrustum(1.03, 1.03, spandrelY - 0.9, spandrelY + 0.3, 0, COL.trim);
      const fz = proj * 0.98, fw = frontHW * 0.78;
      if (fw > 1.5 && winY1 - winY0 > 3) {
        if (!winEmpty) part.addBox(-fw, fw, winY0, winY1, fz - 0.2, fz + 0.25, COL.glass);
        // The same muntins in all three windows (Issue #2467): no rows leaves one pane without the middle post, and
        // with the windows open the bars run into the corner posts, so none of them floats.
        const fx = winEmpty ? frontHW * 0.98 - postW * 0.5 : fw + 0.3;
        addMuntinGrid(part, -fx, fx, winY0 - 0.2, winY1 + 0.2, winEmpty ? fz - 0.9 : fz + 0.25, fz + 0.7, panes >= 1 ? 2 : 1, Math.max(1, panes + 1), barW, COL.frame);
        part.addBox(-fw, fw, bodyY0 + 1.2, spandrelY - 1.4, fz, fz + 0.45, COL.panel);
      }
      const basePlan = planAt(0.98);
      for (const [i0, i1] of [[0, 1], [2, 3]]) {
        // n points into the bay, so the glass lies just outside the wall and the bars stand out of it.
        const a = basePlan[i0], b = basePlan[i1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), nx = dz / len, nz = -dx / len;
        const at = (t: number, d: number): Pt => [a[0] + dx * t + nx * d, a[1] + dz * t + nz * d];
        if (!winEmpty) {
          const g0 = at(0.14, -0.25), g1 = at(0.86, -0.25);
          part.addExtrudedY([g0, g1, at(0.86, 0.2), at(0.14, 0.2)], winY0, winY1, COL.glass);
        }
        // The side bars span the glass like the front ones do, or run corner to corner into the posts when the windows are open.
        const tPad = 0.3 / len, t0 = winEmpty ? 0 : 0.14 - tPad, t1 = winEmpty ? 1 : 0.86 + tPad, dIn = 0.45, dOut = -0.6;
        const rows = Math.max(1, panes + 1);
        for (let j = 1; j < rows; j++) {
          const y = winY0 + ((winY1 - winY0) * j) / rows;
          part.addExtrudedY([at(t0, dOut), at(t1, dOut), at(t1, dIn), at(t0, dIn)], y - barW * 0.5, y + barW * 0.5, COL.frame);
        }
        if (panes >= 1) {
          const tw = (barW * 0.5) / len;
          part.addExtrudedY([at(0.5 - tw, dOut), at(0.5 + tw, dOut), at(0.5 + tw, dIn), at(0.5 - tw, dIn)], winY0 - 0.2, winY1 + 0.2, COL.frame);
        }
      }
      addPlanFrustum(1.08, 1.08, bodyY1, bodyY1 + 1.1, 0, COL.trim);
      const rBase = planAt(1.1), apex = [0, H, 0], vR = rBase.map(([x, z]) => [x, bodyY1 + 1.1, z]);
      part.loosePrisms?.push({ axis: "y", points: rBase, top: [[0,0]], from: bodyY1 + 1.1, to: H });
      for (let i = 0; i < 3; i++) { part.addTri(vR[i][0], vR[i][1], vR[i][2], vR[i + 1][0], vR[i + 1][1], vR[i + 1][2], apex[0], apex[1], apex[2], COL.roof); part.addEdge(vR[i], apex); }
      part.addEdge(vR[3], apex); part.addTri(vR[0][0], vR[0][1], vR[0][2], apex[0], apex[1], apex[2], vR[3][0], vR[3][1], vR[3][2], COL.roof);
      // Its base, so the roof is a closed body that joins the bay below it.
      part.addQuad(vR[3], vR[2], vR[1], vR[0], COL.roof);
      footprints2D.push(rectLoop(-hw * 0.98, hw * 0.98, bodyY0, bodyY1), rectLoop(-hw * 1.03, hw * 1.03, spandrelY - 0.9, spandrelY + 0.3), rectLoop(-hw * 1.08, hw * 1.08, bodyY1, bodyY1 + 1.1), [[-hw * 1.1, bodyY1 + 1.1], [hw * 1.1, bodyY1 + 1.1], [0, H]]);
      wallHoleLoop = rectLoop(-hw * 0.84, hw * 0.84, winY0, winY1); innerLightLoop = wallHoleLoop; wallHoleCenter = [0, (winY0 + winY1) * 0.5];
      break;
    }

    // =====================================================================
    // GROUP 7: ROOF DORMERS AND CHIMNEYS
    // =====================================================================
    case "satteldachgaube": {
      const eaveH = H * 0.64, peakH = H, cheekT = Math.max(1.8, W * 0.09), roofT = Math.max(1.6, rel * 0.9);
      const overX = Math.max(1.8, W * 0.1), overZ = Math.max(2.0, rel * 1.2);
      const winHW = Math.max(2.5, W * 0.5 - cheekT - 1.0), winY0 = Math.max(2.2, eaveH * 0.16), winY1 = Math.max(winY0 + 3.5, eaveH - 1.2);
      if (glueMode && !winEmpty) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [W * 0.5, eaveH], [0, peakH], [-W * 0.5, eaveH]], -0.6, tanA, COL.frame);
      else {
        part.addRoofCutPrism([[-W * 0.5, 0.05], [-W * 0.5 + cheekT, 0.05], [-W * 0.5 + cheekT, eaveH], [-W * 0.5, eaveH]], 0, tanA, COL.frame);
        part.addRoofCutPrism([[W * 0.5 - cheekT, 0.05], [W * 0.5, 0.05], [W * 0.5, eaveH], [W * 0.5 - cheekT, eaveH]], 0, tanA, COL.frame);
        if (glueMode) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [W * 0.5, winY0], [-W * 0.5, winY0]], -0.6, tanA, COL.frame);
      }
      part.addBox(-W * 0.5, -winHW, 0, eaveH, -cheekT, 0, COL.frame);
      part.addBox(winHW, W * 0.5, 0, eaveH, -cheekT, 0, COL.frame);
      part.addBox(-winHW, winHW, 0, winY0, -cheekT, 0, COL.frame);
      part.addBox(-winHW, winHW, winY1, eaveH, -cheekT, 0, COL.frame);
      part.addExtrudedZ([[-W * 0.5, eaveH], [W * 0.5, eaveH], [0, peakH]], -cheekT, 0, COL.frame);
      const fB = 1.1;
      part.addBox(-winHW - fB, -winHW, winY0, winY1 + fB, 0, rel * 0.75, COL.trim);
      part.addBox(winHW, winHW + fB, winY0, winY1 + fB, 0, rel * 0.75, COL.trim);
      part.addBox(-winHW, winHW, winY1, winY1 + fB, 0, rel * 0.75, COL.trim);
      part.addSill(-winHW - fB - 0.6, winHW + fB + 0.6, winY0, 1.2, -cheekT, rel * 1.4, bev, COL.trim);
      if (!winEmpty) { part.addBox(-winHW, winHW, winY0, winY1, -0.6, -0.1, COL.glass); addMuntinGrid(part, -winHW, winHW, winY0, winY1, -0.1, rel * 0.45, 2, Math.max(1, panes), barW, COL.frame); }
      else { addMuntinGrid(part, -winHW - 0.25, winHW + 0.25, winY0 - 0.25, winY1 + 0.25, -cheekT, rel * 0.45, 2, Math.max(1, panes), barW, COL.frame); foil.addBox(-winHW - 0.7, winHW + 0.7, winY0 - 0.5, winY1 + 0.5, -cheekT - 0.24, -cheekT - 0.02, COL.foil, false); }
      const slopeDX = W * 0.5 + overX, yEaveOut = Math.max(1.5, eaveH - ((peakH - eaveH) / (W * 0.5)) * overX);
      const sLen = Math.hypot(slopeDX, peakH - yEaveOut), nx = (peakH - yEaveOut) / sLen, ny = slopeDX / sLen, ridgeTopY = peakH + roofT / Math.max(0.35, ny);
      part.addRoofCutPrism([[0, peakH], [0, ridgeTopY], [-slopeDX - nx * roofT, yEaveOut + ny * roofT], [-slopeDX, yEaveOut]], overZ, tanA, COL.roof);
      part.addRoofCutPrism([[0, peakH], [slopeDX, yEaveOut], [slopeDX + nx * roofT, yEaveOut + ny * roofT], [0, ridgeTopY]], overZ, tanA, COL.roof);
      const xRoofOut = slopeDX + nx * roofT, uEave = (yEaveOut + ny * roofT) / tanA, uRidge = ridgeTopY / tanA;
      footprints2D.push([[-W * 0.5, -0.4], [W * 0.5, -0.4], [xRoofOut, uEave], [0, uRidge], [-xRoofOut, uEave]]);
      roofHoleBox = [-winHW, winHW, -Math.max(4, (eaveH * 0.85) / tanA), -winY0 / tanA - 0.5];
      break;
    }

    case "spitzgaube": {
      const peakH = H, wallT = Math.max(2.0, W * 0.08), roofT = Math.max(1.6, rel * 0.9), overZ = Math.max(2.0, rel * 1.15);
      const outerTri = [[-W * 0.5, 0], [W * 0.5, 0], [0, peakH]], mIn = Math.max(2.4, W * 0.16);
      const winTri = [[-W * 0.5 + mIn * 1.35, mIn * 0.9], [W * 0.5 - mIn * 1.35, mIn * 0.9], [0, Math.max(mIn * 1.8, peakH - mIn * 1.55)]];
      if (glueMode && !winEmpty) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [0, peakH]], -0.6, tanA, COL.frame);
      else if (glueMode) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [W * 0.5 * 0.75, winTri[0][1]], [-W * 0.5 * 0.75, winTri[0][1]]], -0.6, tanA, COL.frame);
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; part.addExtrudedZ([winTri[i], outerTri[i], outerTri[j], winTri[j]], -wallT, 0, COL.frame); }
      part.addSill(winTri[0][0] - 1.0, winTri[1][0] + 1.0, winTri[0][1], 1.2, -wallT, rel * 1.35, bev, COL.trim);
      const zM0 = winEmpty ? -wallT : -0.1;
      if (!winEmpty) part.addExtrudedZ(winTri, -0.6, -0.1, COL.glass);
      else foil.addExtrudedZ([[winTri[0][0] - 0.8, winTri[0][1] - 0.5], [winTri[1][0] + 0.8, winTri[1][1] - 0.5], [0, winTri[2][1] + 0.9]], -wallT - 0.24, -wallT - 0.02, COL.foil, false);
      if (panes >= 1) {
        part.addBox(-barW * 0.5, barW * 0.5, winTri[0][1] - 0.25, winTri[2][1] + 0.25, zM0, rel * 0.45, COL.frame);
        if (panes >= 2) { const ym = winTri[0][1] + (winTri[2][1] - winTri[0][1]) * 0.42, hwAt = winTri[1][0] * (1 - 0.42) + 0.3; part.addBox(-hwAt, hwAt, ym - barW * 0.45, ym + barW * 0.45, zM0, rel * 0.45, COL.frame); }
      }
      const sLen = Math.hypot(W * 0.5, peakH), nx = peakH / sLen, ny = (W * 0.5) / sLen, ridgeTopY = peakH + roofT / Math.max(0.28, ny);
      const xFootIn = W * 0.5, xFootOut = W * 0.5 + roofT / Math.max(0.28, nx);
      part.addRoofCutPrism([[0, peakH], [0, ridgeTopY], [-xFootOut, 0], [-xFootIn, 0]], overZ, tanA, COL.roof);
      part.addRoofCutPrism([[0, peakH], [xFootIn, 0], [xFootOut, 0], [0, ridgeTopY]], overZ, tanA, COL.roof);
      footprints2D.push([[-xFootOut, -0.3], [xFootOut, -0.3], [0, ridgeTopY / tanA]]);
      roofHoleBox = [winTri[0][0] * 0.8, winTri[1][0] * 0.8, -Math.max(4, (peakH * 0.55) / tanA), -winTri[0][1] / tanA - 0.4];
      break;
    }

    case "rundgaube": {
      const R = W * 0.5, cheekT = Math.max(1.8, W * 0.08), roofT = Math.max(1.5, rel * 0.85), overZ = Math.max(2.0, rel * 1.15);
      const outerArch = variableArchLoop(R, 0, H, archPct, 20);
      const winHW = Math.max(2.5, R - cheekT - 0.8);
      const winLoop = variableArchLoop(winHW, 2.2, H - cheekT * 1.15, archPct, 20);
      const sp = variableArchSpec(0, winHW, 2.2, H - cheekT * 1.15, archPct);

      if (glueMode && !winEmpty) part.addRoofCutPrism(variableArchLoop(R, 0.05, H, archPct, 18), -0.6, tanA, COL.frame);
      else {
        part.addRoofCutPrism([[-R, 0.05], [-R + cheekT, 0.05], [-R + cheekT, sp.ySpring], [-R, sp.ySpring]], 0, tanA, COL.frame);
        part.addRoofCutPrism([[R - cheekT, 0.05], [R, 0.05], [R, sp.ySpring], [R - cheekT, sp.ySpring]], 0, tanA, COL.frame);
        if (glueMode) part.addRoofCutPrism([[-R, 0.05], [R, 0.05], [R, 2.2], [-R, 2.2]], -0.6, tanA, COL.frame);
      }
      addArchRingFrame(part, winLoop, outerArch, -cheekT, 0, COL.frame);
      part.addSill(-winHW - 1.2, winHW + 1.2, 2.2, 1.2, -cheekT, rel * 1.35, bev, COL.trim);
      const zM0 = winEmpty ? -cheekT : -0.1;
      if (!winEmpty) part.addExtrudedZ(winLoop, -0.6, -0.1, COL.glass);
      else foil.addExtrudedZ(variableArchLoop(winHW + 0.7, 1.7, H - cheekT * 0.4, archPct, 18), -cheekT - 0.24, -cheekT - 0.02, COL.foil, false);
      const spOut = variableArchSpec(0, R, 0, H, archPct);
      addFittedArchMuntins(part, sp, spOut, zM0, rel * 0.48, 2, Math.max(1, panes), barW, COL.frame, cheekT * 0.45);

      // The curved dormer roof follows the chosen arch shape exactly (flat, round or pointed).
      const roofOutLoop = variableArchLoop(R + roofT, Math.max(0.2, sp.ySpring - 1.2), H + roofT * 1.15, archPct, 20);
      const roofInLoop = variableArchLoop(R, Math.max(0.2, sp.ySpring - 1.2), H, archPct, 20);
      for (let i = 2; i < roofInLoop.length - 1; i++) {
        part.addRoofCutPrism([roofInLoop[i], roofOutLoop[i], roofOutLoop[i + 1], roofInLoop[i + 1]], overZ, tanA, COL.roof, true, 0.99);
      }
      footprints2D.push(roofOutLoop.map(([x, y]) => [x, y / tanA]));
      roofHoleBox = [-winHW, winHW, -Math.max(4, (sp.ySpring * 0.9) / tanA), -2.5 / tanA];
      break;
    }

    case "schleppgaube": {
      const frontH = H, cheekT = Math.max(1.8, W * 0.06), roofT = Math.max(1.5, rel * 0.85);
      const overX = Math.max(1.6, W * 0.06), overZ = Math.max(2.0, rel * 1.15), tanB = tanA * 0.30;
      const zJoin = -frontH / (tanA - tanB), yJoin = -zJoin * tanA;
      const winHW = Math.max(3.5, W * 0.5 - cheekT - 1.0), winY0 = Math.max(2.0, frontH * 0.18), winY1 = Math.max(winY0 + 3.5, frontH - 1.8);
      if (glueMode && !winEmpty) part.addExtrudedX([[-0.6, 0.6 * tanA], [zJoin, yJoin], [-0.6, frontH]], -W * 0.5, W * 0.5, COL.frame);
      else {
        const cheekPoly = [[0, 0], [zJoin, yJoin], [0, frontH]];
        part.addExtrudedX(cheekPoly, -W * 0.5, -W * 0.5 + cheekT, COL.frame);
        part.addExtrudedX(cheekPoly, W * 0.5 - cheekT, W * 0.5, COL.frame);
        if (glueMode) part.addRoofCutPrism([[-W * 0.5, 0.05], [W * 0.5, 0.05], [W * 0.5, winY0], [-W * 0.5, winY0]], -0.6, tanA, COL.frame);
      }
      part.addBox(-W * 0.5, -winHW, 0, frontH, -cheekT, 0, COL.frame);
      part.addBox(winHW, W * 0.5, 0, frontH, -cheekT, 0, COL.frame);
      part.addBox(-winHW, winHW, 0, winY0, -cheekT, 0, COL.frame);
      part.addBox(-winHW, winHW, winY1, frontH, -cheekT, 0, COL.frame);
      part.addSill(-winHW - 1.2, winHW + 1.2, winY0, 1.2, -cheekT, rel * 1.35, bev, COL.trim);
      if (!winEmpty) { part.addBox(-winHW, winHW, winY0, winY1, -0.6, -0.1, COL.glass); addMuntinGrid(part, -winHW, winHW, winY0, winY1, -0.1, rel * 0.55, Math.max(2, panes + 1), 2, barW * 1.1, COL.frame); }
      else { addMuntinGrid(part, -winHW - 0.25, winHW + 0.25, winY0 - 0.25, winY1 + 0.25, -cheekT, rel * 0.55, Math.max(2, panes + 1), 2, barW * 1.1, COL.frame); foil.addBox(-winHW - 0.7, winHW + 0.7, winY0 - 0.5, winY1 + 0.5, -cheekT - 0.24, -cheekT - 0.02, COL.foil, false); }
      const zJoinTop = -(frontH + roofT) / (tanA - tanB), yJoinTop = -zJoinTop * tanA, yFrontOut = frontH - overZ * tanB;
      part.addExtrudedX([[overZ, yFrontOut], [zJoin, yJoin], [zJoinTop, yJoinTop], [overZ, yFrontOut + roofT]], -W * 0.5 - overX, W * 0.5 + overX, COL.roof);
      footprints2D.push(rectLoop(-W * 0.5, W * 0.5, -0.4, -zJoin), rectLoop(-W * 0.5 - overX, W * 0.5 + overX, -zJoin * 0.75, -zJoinTop));
      roofHoleBox = [-winHW, winHW, zJoin + 2.0, -winY0 / tanA - 0.5];
      break;
    }

    case "schornstein": {
      const rSmoke = chimneyHollow ? smokeDia * 0.5 : 0;
      const effW = chimneyHollow ? Math.max(W, smokeDia + 3.8) : W;
      const depth = Math.max(8, effW * 0.74, chimneyHollow ? smokeDia + 3.8 : 8);
      const zFront = -3.0, zBack = -3.0 - depth, zMid = (zFront + zBack) * 0.5;
      const footDrop = glueMode ? 0.0 : 1.4, yRoofBack = -zBack * tanA, topY = yRoofBack + H * 0.55;
      const capOut = Math.max(1.2, rel * 0.8), step1 = capOut * 0.5, capTop = topY + (bev ? step1 + 1.8 : 2.4), totalTop = capTop + 1.2;
      part.chimneyTopY = totalTop; part.chimneyCenterZ = zMid;
      if (chimneyHollow) {
        part.addHollowVerticalShaft(-effW * 0.5, effW * 0.5, zBack, zFront, (z) => -z * tanA - footDrop, () => topY, rSmoke, 0, zMid, COL.roof, true);
        for (let y = yRoofBack + 1.2; y < topY - 2.2; y += 2.6) part.addHollowVerticalShaft(-effW * 0.5 - 0.25, effW * 0.5 + 0.25, zBack - 0.25, zFront + 0.25, () => y, () => y + 1.7, rSmoke + 0.02, 0, zMid, COL.roof, true);
        if (bev) {
          part.addHollowVerticalShaft(-effW * 0.5 - step1, effW * 0.5 + step1, zBack - step1, zFront + step1, () => topY, () => topY + step1, rSmoke, 0, zMid, COL.trim, true);
          part.addHollowVerticalShaft(-effW * 0.5 - capOut, effW * 0.5 + capOut, zBack - capOut, zFront + capOut, () => topY + step1, () => capTop, rSmoke, 0, zMid, COL.trim, true);
        } else part.addHollowVerticalShaft(-effW * 0.5 - capOut, effW * 0.5 + capOut, zBack - capOut, zFront + capOut, () => topY, () => capTop, rSmoke, 0, zMid, COL.trim, true);
        part.addHollowVerticalShaft(-effW * 0.5 - capOut * 0.65, effW * 0.5 + capOut * 0.65, zBack - capOut * 0.65, zFront + capOut * 0.65, () => capTop, () => totalTop, rSmoke, 0, zMid, COL.trim, true);
        const flashOut = 1.4;
        part.addHollowVerticalShaft(-effW * 0.5 - flashOut, effW * 0.5 + flashOut, zBack - flashOut, zFront + flashOut, (z) => -z * tanA - footDrop * 0.3, (z) => -z * tanA + 1.3, rSmoke + 0.05, 0, zMid, COL.metal, true);
        footprints2D.push(rectLoop(-effW * 0.5 - flashOut, effW * 0.5 + flashOut, -(zFront + flashOut), -(zBack - flashOut)));
        roofSmokeTube = { cx: 0, cz: zMid, r: rSmoke + 0.25 };
      } else {
        part.addExtrudedX([[zFront, -zFront * tanA - footDrop], [zBack, -zBack * tanA - footDrop], [zBack, topY], [zFront, topY]], -effW * 0.5, effW * 0.5, COL.roof);
        const flashOut = 1.4, zFF = zFront + flashOut, zFB = zBack - flashOut;
        part.addExtrudedX([[zFF, -zFF * tanA - footDrop * 0.3], [zFB, -zFB * tanA - footDrop * 0.3], [zFB, -zFB * tanA + 1.3], [zFF, -zFF * tanA + 1.3]], -effW * 0.5 - flashOut, effW * 0.5 + flashOut, COL.metal);
        for (let y = yRoofBack + 1.2; y < topY - 2.2; y += 2.6) part.addBox(-effW * 0.5 - 0.25, effW * 0.5 + 0.25, y, y + 1.7, zBack - 0.25, zFront + 0.25, COL.roof);
        if (bev) { part.addBox(-effW * 0.5 - step1, effW * 0.5 + step1, topY, topY + step1, zBack - step1, zFront + step1, COL.trim); part.addBox(-effW * 0.5 - capOut, effW * 0.5 + capOut, topY + step1, capTop, zBack - capOut, zFront + capOut, COL.trim); }
        else part.addBox(-effW * 0.5 - capOut, effW * 0.5 + capOut, topY, capTop, zBack - capOut, zFront + capOut, COL.trim);
        part.addBox(-effW * 0.5 - capOut * 0.65, effW * 0.5 + capOut * 0.65, capTop, totalTop, zBack - capOut * 0.65, zFront + capOut * 0.65, COL.trim);
        const flues = Math.max(1, Math.min(3, panes)), flueR = Math.min(depth * 0.26, (effW / flues) * 0.28);
        for (let f = 0; f < flues; f++) {
          const fx = flues === 1 ? 0 : -effW * 0.3 + (effW * 0.6 * f) / (flues - 1), rOut = circleLoop(fx, zMid, flueR * 0.85, 14);
          for (let s = 0; s < 14; s++) { const t = (s + 1) % 14; part.addTri(fx, totalTop + 0.02, zMid, rOut[t][0], totalTop + 0.02, rOut[t][1], rOut[s][0], totalTop + 0.02, rOut[s][1], COL.metal); }
        }
        footprints2D.push(rectLoop(-effW * 0.5 - flashOut, effW * 0.5 + flashOut, -zFF, -zFB));
      }
      break;
    }
  }

  // =======================================================================
  // BUILDING MASONRY AND THE TILED ROOF WITH AN EXACT CONTOUR CUT
  // =======================================================================
  const isWallMount = model.mount === "wall" || model.mount === "wallSign";
  const obstacles = footprints2D.map((fp) => expandConvex2D(fp, clear)).filter((obs): obs is Obstacle => obs !== null);
  const lightList = innerLightLoops.length ? innerLightLoops : (innerLightLoop ? [innerLightLoop] : []);
  const holeList = wallHoleLoops.length ? wallHoleLoops : (wallHoleLoop ? [wallHoleLoop] : []);

  if (!withEnvironment) {
    // Only the part and its outlines (see the doc comment).
  } else if (glueMode) {
    if (isWallMount) {
      const bPart = computeBounds(part);
      const wx0 = Math.min(-W * 0.5, bPart.x0) - 20, wx1 = Math.max(W * 0.5, bPart.x1) + 20;
      const hasFloor = Boolean(model.isDoor) || model.id.includes("tuer") || model.id.includes("tor") || model.id.includes("ladenfront") || model.id.includes("portal") || model.id.includes("falsefront") || model.id === "arkadenbogen";
      const wy0 = hasFloor ? 0 : Math.min(0, bPart.y0) - 11;
      const wy1 = Math.max(H, bPart.y1) + 12;

      if (p.lightHole && lightList.length && model.hasGlass) {
        const lightObs = lightList.map((lp) => expandConvex2D(lp, 0)).filter((obs): obs is Obstacle => obs !== null);
        const wallFrags = subtractObstacles2D(rectLoop(wx0, wx1, wy0, wy1), lightObs);
        for (const frag of wallFrags) env.addClippedBrickZ(frag, wx0, wx1, wy0, wy1, -wall, 0, lightObs, COL.wallSmooth);
        for (const lp of lightList) hole.addExtrudedZ(lp, -wall - 1.0, 0.2, COL.hole, true);
      } else {
        env.addBox(wx0, wx1, wy0, wy1, -wall, 0, COL.wallSmooth, false);
      }
      if (hasFloor) env.addBox(wx0, wx1, -2.2, 0, -wall - 10, 12, COL.trim, false);

      for (const obs of obstacles) hole.addExtrudedZ(obs.pts, -0.15, brickD + 0.65, COL.hole, true, 0.99);

      const courseH = 3.2, mortar = 0.42, brickW = 6.8;
      let rowIdx = 0;
      for (let y = wy0; y < wy1 - 0.2; y += courseH, rowIdx++) {
        const ry0 = y + mortar * 0.5, ry1 = Math.min(wy1 - mortar * 0.5, y + courseH - mortar * 0.5);
        if (ry1 - ry0 < 0.4) continue;
        const xOffset = (rowIdx % 2) * (brickW * 0.5);
        let bIdx = 0;
        for (let bx = wx0 - xOffset; bx < wx1; bx += brickW, bIdx++) {
          const xA = Math.max(wx0, bx + mortar * 0.5), xB = Math.min(wx1, bx + brickW - mortar * 0.5);
          if (xB - xA < 0.5) continue;
          const bCol = (rowIdx + bIdx) % 3 === 0 ? COL.brickB : COL.brickA;
          const frags = subtractObstacles2D(rectLoop(xA, xB, ry0, ry1), obstacles);
          for (const frag of frags) env.addClippedBrickZ(frag, xA, xB, ry0, ry1, 0, brickD, obstacles, bCol);
        }
      }
    } else {
      const bPart = computeBounds(part);
      const rHW = Math.max(W * 1.35, (bPart.x1 - bPart.x0) * 0.5 + 20);
      const zFrontEave = 11, zBackRidge = Math.min(bPart.z0 - 16, -(H * 1.15) / tanA - 14), vThick = wall / Math.max(0.35, cosA);

      if (roofSmokeTube) {
        env.addHollowVerticalShaft(-rHW, rHW, zBackRidge, zFrontEave, (z) => -z * tanA - vThick, (z) => -z * tanA, roofSmokeTube.r, roofSmokeTube.cx, roofSmokeTube.cz, COL.wallSmooth, false);
        const sc = circleLoop(roofSmokeTube.cx, -roofSmokeTube.cz, roofSmokeTube.r, 20);
        for (let i = 1; i < sc.length - 1; i++) {
          const pA: Vec3 = [sc[0][0], sc[0][1] * tanA + 3, -sc[0][1]], pB: Vec3 = [sc[i][0], sc[i][1] * tanA + 3, -sc[i][1]], pC: Vec3 = [sc[i + 1][0], sc[i + 1][1] * tanA + 3, -sc[i + 1][1]];
          const qA: Vec3 = [sc[0][0], sc[0][1] * tanA - vThick - 2, -sc[0][1]], qB: Vec3 = [sc[i][0], sc[i][1] * tanA - vThick - 2, -sc[i][1]], qC: Vec3 = [sc[i + 1][0], sc[i + 1][1] * tanA - vThick - 2, -sc[i + 1][1]];
          hole.addTri(...pA, ...pB, ...pC, COL.hole, true); hole.addTri(...qA, ...qC, ...qB, COL.hole, true);
        }
        for (let i = 0; i < sc.length; i++) { const a = sc[i], b = sc[(i + 1) % sc.length]; hole.addQuad([a[0], a[1] * tanA + 3, -a[1]], [a[0], a[1] * tanA - vThick - 2, -a[1]], [b[0], b[1] * tanA - vThick - 2, -b[1]], [b[0], b[1] * tanA + 3, -b[1]], COL.hole, true); }
      } else if (p.lightHole && roofHoleBox) {
        const [hx0, hx1, hzFar, hzNear] = roofHoleBox;
        const addPatch = (xA: number, xB: number, zN: number, zF: number) => { if (xB - xA < 0.2 || zN - zF < 0.2) return; env.addExtrudedX([[zN, -zN * tanA - vThick], [zF, -zF * tanA - vThick], [zF, -zF * tanA], [zN, -zN * tanA]], xA, xB, COL.wallSmooth, false); };
        addPatch(-rHW, hx0, zFrontEave, zBackRidge); addPatch(hx1, rHW, zFrontEave, zBackRidge); addPatch(hx0, hx1, zFrontEave, hzNear); addPatch(hx0, hx1, hzFar, zBackRidge);
        hole.addExtrudedX([[hzNear, -hzNear * tanA - vThick - 1], [hzFar, -hzFar * tanA - vThick - 1], [hzFar, -hzFar * tanA + 0.5], [hzNear, -hzNear * tanA + 0.5]], hx0, hx1, COL.hole, true);
      } else {
        env.addExtrudedX([[zFrontEave, -zFrontEave * tanA - vThick], [zBackRidge, -zBackRidge * tanA - vThick], [zBackRidge, -zBackRidge * tanA], [zFrontEave, -zFrontEave * tanA]], -rHW, rHW, COL.wallSmooth, false);
      }

      const vTileD = brickD / Math.max(0.35, cosA);
      for (const obs of obstacles) {
        const n = obs.pts.length, topP = obs.pts.map(([x, u]): Vec3 => [x, u * tanA + vTileD + 0.7, -u]), botP = obs.pts.map(([x, u]): Vec3 => [x, u * tanA - 0.2, -u]);
        for (let i = 1; i < n - 1; i++) { hole.addTri(...topP[0], ...topP[i], ...topP[i + 1], COL.hole, true); hole.addTri(...botP[0], ...botP[i + 1], ...botP[i], COL.hole, true); }
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; hole.addQuad(topP[i], botP[i], botP[j], topP[j], COL.hole, true); hole.addEdge(topP[i], topP[j]); }
      }

      const tileStepU = 4.2, tileW = 5.6, gap = 0.32, uStart = -zFrontEave, uEnd = -zBackRidge;
      let rIdx = 0;
      for (let u = uStart; u < uEnd - 0.5; u += tileStepU, rIdx++) {
        const uA = u + gap * 0.5, uB = Math.min(uEnd, u + tileStepU - gap * 0.5);
        if (uB - uA < 0.5) continue;
        const xOff = (rIdx % 2) * (tileW * 0.5);
        let tIdx = 0;
        for (let tx = -rHW - xOff; tx < rHW; tx += tileW, tIdx++) {
          const xA = Math.max(-rHW, tx + gap * 0.5), xB = Math.min(rHW, tx + tileW - gap * 0.5);
          if (xB - xA < 0.5) continue;
          const tCol = (rIdx + tIdx) % 3 === 0 ? COL.tileB : COL.tileA;
          const frags = subtractObstacles2D(rectLoop(xA, xB, uA, uB), obstacles);
          for (const frag of frags) env.addClippedRoofTile(frag, xA, xB, uA, uB, tanA, vTileD, obstacles, tCol);
        }
      }
    }
  } else {
    if (isWallMount && holeList.length) {
      for (const hl of holeList) hole.addExtrudedZ(hl, -wall - 1.2, 1.2, COL.hole, true);
      const padX = Math.max(16, W * 0.65), padTop = Math.max(12, H * 0.32);
      const wy0 = -8, wy1 = H + padTop, wx0 = -W * 0.5 - padX, wx1 = W * 0.5 + padX;
      const holeObs = holeList.map((hl) => expandConvex2D(hl, 0)).filter((obs): obs is Obstacle => obs !== null);
      const wallFrags = subtractObstacles2D(rectLoop(wx0, wx1, wy0, wy1), holeObs);
      for (const frag of wallFrags) env.addClippedBrickZ(frag, wx0, wx1, wy0, wy1, -wall, 0, holeObs, COL.wallSmooth);
    } else if (model.mount === "roof") {
      const rHW = Math.max(W * 1.2, W * 0.5 + 20), zFrontEave = 10;
      const zCut0 = model.isChimney ? -3.0 - Math.max(8, W * 0.74) + 1.2 : -Math.max(5, (H * 0.58) / tanA);
      const zCut1 = model.isChimney ? -4.2 : -1.2, zBackRidge = Math.min(zCut0 - 16, -(H * 1.18) / tanA - 12), vThick = wall / Math.max(0.35, cosA);
      if (roofSmokeTube) env.addHollowVerticalShaft(-rHW, rHW, zBackRidge, zFrontEave, (z) => -z * tanA - vThick, (z) => -z * tanA, roofSmokeTube.r, roofSmokeTube.cx, roofSmokeTube.cz, COL.tileA, false);
      else {
        const cutHW = Math.max(2.5, W * 0.5 - 2.0);
        hole.addExtrudedX([[zCut1, Math.max(-4, -zCut1 * tanA) - wall * 1.8], [zCut0, -zCut0 * tanA - wall * 1.8], [zCut0, -zCut0 * tanA + 3.5], [zCut1, Math.max(0, -zCut1 * tanA) + 3.5]], -cutHW, cutHW, COL.hole, true);
        const addP = (xA: number, xB: number, zN: number, zF: number) => { if (xB - xA < 0.2 || zN - zF < 0.2) return; env.addExtrudedX([[zN, -zN * tanA - vThick], [zF, -zF * tanA - vThick], [zF, -zF * tanA], [zN, -zN * tanA]], xA, xB, COL.tileA, false); };
        addP(-rHW, -cutHW, zFrontEave, zBackRidge); addP(cutHW, rHW, zFrontEave, zBackRidge); addP(-cutHW, cutHW, zFrontEave, zCut1); addP(-cutHW, cutHW, zCut0, zBackRidge);
      }
    }
  }
  return { part, hole, env, foil, footprints2D, obstacles, lightList, holeList, roofHoleBox, roofSmokeTube };
}

export function orientPartForPrintBed(partMb: MeshBuilder, model: ArchPartModel, params: Pick<ArchPartParams, "roofAngle">): MeshBuilder {
  if (model.mount === "wallSign") {
    // Hanging signs are laid flat on their side by 90° (det = +1): the iron arm, the sign and the readable 3D lettering lie entirely without supports.
    const b = computeBounds(partMb), midZ = (b.z0 + b.z1) * 0.5, midY = (b.y0 + b.y1) * 0.5;
    const sideMin = partMb.signSideMinX !== undefined ? partMb.signSideMinX : b.x0;
    return partMb.transformedCopy((x, y, z) => [-(z - midZ), x - sideMin, -(y - midY)], (nx, ny, nz) => [-nz, nx, -ny]);
  }
  if (model.id === "cottage_aussenkamin") {
    // Stands upright on its wide chimney base (y = 0): the sloping brick shoulders and the vertical smoke flue print without supports.
    const b = computeBounds(partMb), midZ = (b.z0 + b.z1) * 0.5, liftY = -Math.min(0, b.y0);
    return partMb.transformedCopy((x, y, z) => [x, y + liftY, z - midZ], (nx, ny, nz) => [nx, ny, nz]);
  }
  if (model.mount === "wall") {
    const b = computeBounds(partMb), midY = (b.y0 + b.y1) * 0.5;
    return partMb.transformedCopy((x, y, z) => [x, z, -(y - midY)], (nx, ny, nz) => [nx, nz, -ny]);
  }
  if (model.isChimney) {
    const topY = partMb.chimneyTopY || computeBounds(partMb).y1, cz = partMb.chimneyCenterZ || -8;
    return partMb.transformedCopy((x, y, z) => [-x, topY - y, z - cz], (nx, ny, nz) => [-nx, -ny, nz]);
  }
  const rad = (params.roofAngle * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
  const rotated = partMb.transformedCopy((x, y, z) => [x, y * c + z * s, -y * s + z * c], (nx, ny, nz) => [nx, ny * c + nz * s, -ny * s + nz * c]);
  const b = computeBounds(rotated), midZ = (b.z0 + b.z1) * 0.5, liftY = -Math.min(0, b.y0);
  return rotated.transformedCopy((x, y, z) => [x, y + liftY, z - midZ], (nx, ny, nz) => [nx, ny, nz]);
}

export function createBinaryStlBuffer(mb: MeshBuilder): ArrayBuffer {
  const tris = mb.stlTris, buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf);
  const header = "Architectural 3D Part STL";
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i));
  dv.setUint32(80, tris.length, true);
  let off = 84;
  for (const t of tris) {
    dv.setFloat32(off, t[9], true); dv.setFloat32(off + 4, -t[11], true); dv.setFloat32(off + 8, t[10], true);
    const verts = [[t[0], -t[2], t[1]], [t[3], -t[5], t[4]], [t[6], -t[8], t[7]]];
    let vo = off + 12;
    for (const v of verts) { dv.setFloat32(vo, v[0], true); dv.setFloat32(vo + 4, v[1], true); dv.setFloat32(vo + 8, v[2], true); vo += 12; }
    dv.setUint16(off + 48, 0, true); off += 50;
  }
  return buf;
}
