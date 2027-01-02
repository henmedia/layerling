---
title: Text and curved lettering
summary: Raised or engraved lettering in eight typefaces or one of your own, and if you like along a curve of your own or a circular arc, such as on a coin, a lid or a ring.
---

## Adding text

Choose {{ui:shape.text}} in the shape library and place it. In the {{ui:prop.text}} field on the right, type what it should say. The settings below:

- **{{ui:prop.font}}:** Eight typefaces are available: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (letters made of straight lines) and Japanese (Zen Maru Gothic). New text starts in Sans. Accented letters such as ä, ö, ü, é and the € sign are in every typeface, and so are kana, the common kanji and many of the rare ones in names such as 澤, 槇 and 檜: a Japanese name works in every typeface and on a name tag. The Japanese letters are fetched the first time a text needs them (the rare kanji in a second file, only when a text has one), so such a text shows question marks for a moment. They are kept on the computer afterwards, so Japanese also works offline from then on. Chinese works too: simplified and traditional characters such as 说明书 and 說明書 come from Resource Han Rounded, in further files that are fetched the same way, only those a text needs. Fonts of your own come on top, see [Your own fonts](#your-own-fonts) below. To start every new text in another font, one of your own too, choose it on a text and click {{ui:inspector.saveDefaults}}.
If the chosen font lacks a character and draws a question mark in its place, a hint under {{ui:prop.font}} names the missing characters.
- **{{ui:nameTag.letterSize}}:** How big the letters are on the plate, in X and Y, seen from above; measured from the bottom to the top of a capital letter. It also stands beside the selected text: click it there to type another size. The slider goes up to 60 mm; larger letters up to 400 mm can be typed in.
- **{{ui:prop.height}}:** How thick the letters are, in Z: how far they stand out from the surface.
- **{{ui:prop.bevel}}:** Rounds the letter edges so they look softer. With {{ui:prop.segments}} you decide in how many steps.
- **{{ui:nameTag.letterEdge}}:** rounds or chamfers the top edge of the letters, as on a name tag: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} or {{ui:nameTag.edge.chamfer}}, with the {{ui:nameTag.letterEdgeSize}} (0.4 mm to start with, at most as high as the text, up to 5 mm). It goes further than the {{ui:prop.bevel}}, but only as far as the strokes are wide: where a stroke is thinner than twice the size, the edge ends in a narrower top. The underside stays flat, so single letters can be glued on afterwards. In a STEP file such an edge is made of small flat faces. While an edge is chosen it takes the place of {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** shows once an edge is chosen: {{ui:prop.textEdgeSide.top}} (the default, the underside flat as above), {{ui:prop.textEdgeSide.bottom}} or {{ui:prop.textEdgeSide.both}}. The bottom is for a text you use as a hole to cut inset letters out of another body: a {{ui:nameTag.edge.chamfer}} as large as the cut is deep gives each letter a V-shaped groove, which prints without bridges even on a side wall. Where a stroke is thinner than twice the size its cut simply stays shallower, as with a V-shaped router bit; on a solid text standing on the bed such a stroke would start in the air, and the field says so. With {{ui:prop.textEdgeSide.both}} each edge is at most half the text's height (still up to 5 mm). A rounding on the bottom hangs over at the bed, so a {{ui:nameTag.edge.chamfer}} prints cleaner there. The layers of a name tag keep their edge on the top.
- **Length:** A text takes up to 250 characters. The letters keep their size and the line gets as long as it needs to be; to make it shorter, make the letters smaller. The {{ui:nameTag.letterEdge}} works on a text of up to 40 characters, because on a longer one it would take minutes to build.
- **Size:** You set the length and width of the line as with any shape. Drag the handles or type the dimensions.
- **{{ui:prop.textSpacing}}:** The space between the letters on top of the one the font has, in per cent of the letter size: 0 leaves it as the font made it, above it the letters stand further apart, below it (down to -50) tighter, which a font of your own often needs. The letters keep their size and the box follows the line, on straight and on curved text. The spacing is not applied to Arabic and Hebrew, whose letters join up.
- **{{ui:prop.textStretch}}:** Off at first: the letters keep their proportions and sit in the middle of the frame, so a frame pulled wider or deeper than the word needs stays larger than the letters. Switch it on and the letters are stretched to fill the whole frame in both directions: a capital can be made lower or narrower, as in Tinkercad. It is for straight text; curved text has its own letter size.
- **{{ui:prop.textKerning}}:** Moves pairs of letters that leave too much room between them, such as AY, AV, LT or To, closer, measured from the shapes of the letters, in every font, your own too. New texts start with it on; texts made before it existed have it off, so nothing moves in a saved design. The letters keep their size and the box follows. It works on straight and curved text, not on vertical text, Arabic, Hebrew, Japanese, Chinese or Korean.
- **{{ui:prop.textVertical}}:** Stacks the letters top to bottom, each in the middle of one upright line, for a sign on a door frame or a name down a pen. The box turns upright and the letters keep their size; {{ui:prop.textSpacing}} sets the gap between them. On curved text the letters form a column along the left side of the circle, each one standing upright; {{ui:prop.textInwardColumn}} puts the column on the right side.

![The settings of a text: the text itself, the typeface, letter size and height, with more below.](shot:text-settings)

Text is at first a single body. If you want to treat the letters individually, click {{ui:inspector.separateParts}}. Then every letter is a shape of its own.

**Single letters on one line:** {{ui:nameTag.letterSize}} is the height of a capital letter, while the measures on the workplane are those of the frame round the letters. At the same letter size an “a” therefore has a lower frame than a “b” or a “g”. If letters made as texts of their own should match, select them all and set {{ui:nameTag.letterSize}} in the panel on the right instead of giving their frames the same measure. {{ui:inspector.alignBaseline}} in the same panel then puts the selected texts on one line of writing, with the tail of a “g” below it. A locked text stays where it is, otherwise the first one selected. Take one row at a time.

**Several lines:** A text holds one line. For a sign or a plaque with several lines, open the {{ui:textBlock.title}} card below the settings: type the lines under {{ui:textBlock.lines}}, choose {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} or {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} and {{ui:textBlock.step}} - at 80 % each line is a fifth smaller than the one above. The button makes every line a text of its own under the one above, in this text's font, height and fill; the first takes this text's place. Afterwards each line can get its own size, font or colour. Quicker: [[Alt]]+[[Enter]] in the {{ui:prop.text}} field opens the card, with a new line where the cursor stands. A single line in the card changes the text itself, with {{ui:textBlock.changeText}}.

The edges of text can be chamfered or filleted too, straight or curved, see [Breaking edges and hollowing bodies](chapter:edges-and-hollowing). Use small sizes such as 0.2 to 0.5 mm, because the strokes of the letters are narrow.

## Your own fonts

The list under {{ui:prop.font}} draws every font in its own letters, with the words of your text, so you see how they will look before you choose. Move the pointer or the arrow keys over an entry and the text in the 3D view wears that font meanwhile; nothing is changed until you pick one, and closing the list puts the old font back. In the window below, the fonts show their names in their own letters. Arrow keys and [[Enter]] work in the list, and a letter jumps to the next font that starts with it.

Besides the eight built-in fonts you can use any font of your own: a font file from your computer or, in Chrome and Edge, a font installed on your computer. Choose {{ui:font.manage}} at the bottom of {{ui:prop.font}}. The {{ui:font.title}} window opens.

- **{{ui:font.addFile}}** takes a TrueType file (`.ttf`), an OpenType file (`.otf`) or a WOFF file (`.woff`). You can also simply drag the file into the window.
- **On Windows** the installed fonts live in the Fonts folder (`C:\Windows\Fonts`). The browser's file dialog hides it. Open it in Explorer instead and drag the font into the {{ui:font.title}} window. Fonts installed for you alone live in `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, which the file dialog shows too. On a Mac fonts live in `/Library/Fonts` and `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** lists the fonts installed on your computer. The first time, the browser asks whether layerling may read them. The search field finds a font quickly, a click takes it.

If a text is selected, it gets the new font at once. Otherwise the font shows up under {{ui:prop.font}} in the {{ui:font.customGroup}} group, and {{ui:font.use}} in the window puts it on the selected texts. Fonts of your own work like the built-in ones: text on a circular arc, chamfers and fillets on the edges and the STEP export all work the same. Letters a font lacks are taken from Sans.

### Arabic and Hebrew

Arabic, Persian, Urdu and Hebrew are written right to left: the first letter stands on the right, and in a mixed text such as "Name عربي" only the Arabic word runs backwards, digits stay as usual. Arabic letters join their neighbours the way the script asks, and lam-alef becomes a ligature. This needs a font that has these letters; the built-in ones do not. Add one of your own, such as Arial, Tahoma or Segoe UI on Windows, or a free one such as Noto Naskh Arabic, Noto Sans Arabic or Amiri. Vowel marks sit on the letter they belong to. Text on a circular arc, outline, silhouette, layers and name tags work with it as with any other text.

### What works in which browser

| Browser | Choose a font file | Font from the computer |
| --- | --- | --- |
| Chrome and Edge on a computer, the installed layerling app too | yes | yes, after the browser asks |
| Firefox | yes | no |
| Safari on a Mac | yes | no |
| Tablet and phone | yes, from the device's files | no |

Web pages may not simply read the installed fonts. Only Chrome and Edge have a permission for it, and only on secure pages, over `https` as on layerling.com. When layerling runs over `http`, say on your own server or as a Docker install in your home network, {{ui:font.fromSystem}} is missing; drag the font over from Explorer then. In the other browsers you choose the font file from the fonts folder, with the same result. If you declined the question in Chrome or Edge, allow it again in the site settings, behind the padlock to the left of the address.

layerling cannot read WOFF2 files (there is almost always a TTF or OTF version), font collections (`.ttc`, several fonts in one file) or colour emoji fonts. From very large fonts layerling takes 8000 characters, the common ones of the font's language first: the characters of GB2312 from a simplified Chinese font, those of Big5 from a traditional one, the kanji from a Japanese one. A font made for both kinds of Chinese goes by the language of the browser. A variable font is read in its default setting, usually the regular weight.

Some fonts, script and variable fonts above all, draw a letter from strokes that overlap. layerling merges them into one clean outline when it reads the font, so the body stays printable. Such letters are then made of very short straight pieces instead of curves; it does not show.

### Where the fonts are kept

A font of your own stays **in this browser on this computer**. Another browser or another computer does not know it until you add it there too. Clearing the browser's site data clears the fonts as well. In the {{ui:font.title}} window the bin removes a font from the browser. Your designs lose nothing by it, as the next section shows.

### Passing on designs with a font of your own

A design does **not store the font file**, only the outlines of A to Z and a to z, on which its letters are sized and spaced, and of the other characters its texts use, those in earlier steps of the history included. If a text says "Café 2", the Latin letters, é and 2 travel with it. That holds for every way a design is saved: in the browser, on your own server, as a `.lyl` file and in {{ui:myShapes.title}}.

So:

- **The design opens correctly anywhere**, also on a computer without the font. The texts look the same and can be moved, turned, scaled and filleted.
- **New letters need the font.** If someone without the font types a letter the design did not bring along, layerling draws it from Sans. Under {{ui:prop.font}} the font is then marked {{ui:font.fromDesign}}. Adding the font file brings back every letter.
- **Exports hold geometry only.** STL, 3MF, OBJ, STEP and SVG contain bodies and outlines, no font.
- **Older layerling versions** do not know fonts of one's own yet and draw such texts in Multilanguage.

**Licences:** Fonts are protected by copyright, and their licence says what you may do with them. The embedded letter outlines are what PDF files take along from a font, and most licences allow that. A design always carries A to Z and a to z; a PDF usually keeps only the letters it uses. Some commercial fonts, though, forbid passing on even single letters. Before you pass on or publish a design with a font of your own, check the font's licence. Free fonts such as those from Google Fonts (mostly under the SIL Open Font License) can be passed on without worry. For a printed part or an exported STL it does not matter: they hold no font any more, only geometry.

## Raised or engraved

- **Raised:** Place the text on the surface and group it with the body. It grows out as a relief.
- **Engraved:** Switch the text to {{ui:inspector.hole}}, let it reach a little into the surface and group it with the body. The letters are then engraved.

For lettering on a side face, first put the workplane on that face, see [View and workplane](chapter:view-and-workplane).

## Stencils: bridges for the middle of letters

Cut through a plate, letters like O, A and B lose their middle: it lies loose inside the letter and falls out. {{ui:stencilBridges.title}} holds it to the plate with small bridges, as on a stencil.

![A stencil: small bridges hold the middles of B, O and A.](shot:stencil)

1. Switch the text to {{ui:inspector.hole}}, let it reach through the plate and select both, grouped or not.
2. Click {{ui:stencilBridges.title}} in the {{ui:editor.section.splitShape}} group of the ribbon, right-click the selection, or find it with [[Ctrl]]+[[K]]. The bridges show in orange where they will go.
3. Set {{ui:stencilBridges.width}} and {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} starts at the plate's thickness; lower bridges sit flush with the bottom, in the middle or flush with the top of the plate, as {{ui:stencilBridges.position}} says. On a spray stencil, bridges at the top leave room under them for the paint.
4. {{ui:stencilBridges.apply}} groups the bridges with the plate.

Each bridge is an ordinary box: open the group to move one, delete one or add one of your own. If you change the text later, select the group and click {{ui:stencilBridges.title}} again; new bridges take the place of the old ones. A text that is engraved and does not go through gets no bridges, as nothing falls out there. For a laser or a plotter, the DXF and SVG export add the same bridges, see [Files, saving and sharing](chapter:files-and-saving).

## Outline, silhouette and wider

A text need not be built as filled letters. {{ui:prop.textFill}} in the properties offers the same choice as Tinkercad:

- **{{ui:prop.textFill.filled}}:** the letters as they are.
- **{{ui:prop.textFill.outline}}:** a line along the outline of the letters, half inside and half outside it.
- **{{ui:prop.textFill.outer}}:** a line round the outside of the letters.
- **{{ui:prop.textFill.inner}}:** a line on the inside of the letters.
- **{{ui:prop.sketchFill.grow}}:** the filled letters, thicker by the line width all round; letters that touch grow into one piece.
- **{{ui:prop.sketchFill.shrink}}:** the filled letters, thinner by the line width all round, for example as the clearance of an inlay.

With anything but {{ui:prop.textFill.filled}} chosen, two settings appear right under the list: {{ui:prop.sketchLineWidth}} sets how thick the line is, or by how much the letters get wider or narrower, {{ui:sketch.strokeJoin}} how it goes round the corners ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} or {{ui:sketch.strokeJoin.miter}}). Below them, {{ui:prop.sketchSilhouette}} leaves out the holes in O, A or e.

With a line outside, a centred line or {{ui:prop.sketchFill.grow}} the box of the text grows, while the letters keep their size. If {{ui:prop.sketchFill.shrink}} leaves nothing of the letters, a warning below {{ui:prop.textFill}} says so; such an empty text cuts nothing and is left out of exports. {{ui:prop.bevel}} and {{ui:prop.segments}} exist for filled letters only.

## Layers and name tags

A name tag for a multicolour print is a text in layers: the letters on top, under them the same text a little wider in a second colour, at the bottom a plate without holes in a third. layerling makes it in one click:

- **A new name tag:** choose {{ui:shape.nameTag}} in the shape library and place it. It says "Name" in white letters on a red rim and a dark plate.
- **From a text:** select the text and click {{ui:nameTag.makeLayers}} at the top of its settings.

All settings of the tag are in the card {{ui:nameTag.title}}, at the top of the settings:

- **{{ui:prop.text}}** and **{{ui:prop.font}}**, fonts of your own too. The tag grows with the words.
- **{{ui:nameTag.letterSize}}:** how tall the capital letters are, in mm. All layers follow and stay lined up. The slider goes up to 60 mm; larger letters up to 400 mm can be typed in.
- **{{ui:iconTag.iconWidth}}:** how wide the finished tag is at its widest point, without the key ring tab, in mm. The letters get bigger or smaller to match; a layer's extra width leaves the letters as they are. Curved, stretched and top to bottom text has no such field. A line further down the card shows the {{ui:iconTag.finishedSize}}, with the tab.
- **{{ui:nameTag.logo}}:** a company or club logo beside the letters, for a badge. Click {{ui:nameTag.logoAdd}} and pick an SVG, PNG or JPG file; a picture is traced as for the icon tag. {{ui:nameTag.logoPlace}} puts it {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} or {{ui:nameTag.logoPlace.top}} of the letters, {{ui:nameTag.logoSize}} sets its longer side in mm. The logo is printed in one colour, set in its own row under the letters in {{ui:nameTag.layers}}, as high as the letters; the layers under them go round letters and logo together, and the finished width counts the logo. Straight text only, not upright or curved.
- **{{ui:prop.textVertical}}:** stands the tag upright with the letters under one another, all layers along.
- **{{ui:nameTag.twoLines}}:** breaks the name at the first space and sets the words one under the other, each line centred. The letters keep their size; a name of one word stays on one line. Not for upright or curved text.
- **{{ui:nameTag.plate}}:** makes every layer under the letters a rectangle round the whole text and the logo, instead of following the letters' outline. A layer's extra width sets the margin and rounds the corners. Straight text only.
- **{{ui:nameTag.cable}}:** a channel along the underside, so the tag can be pressed onto a cable (USB, network) and stays on it as a cable label (Discussion #2887). {{ui:nameTag.cableDiameter}} is the cable's, measured with a caliper; the printer's play is added. {{ui:nameTag.cableGrip}} is how much narrower than the cable the opening in the underside is: more holds tighter but is harder to press on. The channel runs the whole length under the middle of the letters, with a 45° point on top, so the tag prints letters up without supports; the bottom layer is made as thick as the channel needs, and the line under the diameter says how thick and how wide the opening is. Straight text only, and not together with text on the back.
- **{{ui:nameTag.layers}}:** one row per layer, from the top down. Each row has the colour (click the coloured square), how much wider the layer is than the letters, its height and {{ui:nameTag.noHoles}}, which fills the holes in letters such as O and A. {{ui:nameTag.corners}} sets how a wider layer goes round the corners of the letters: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} or {{ui:nameTag.corner.miter}}. The top row is the letters themselves. **+** adds a layer at the bottom, **–** takes the bottom layer away. A tag has two to six layers. The coloured square opens the basic colours under its row; {{ui:inspector.custom}} there is the browser's own colour picker.
- **{{ui:nameTag.keyring}}:** gives the bottom layer a straight tab with a round end and a hole for a key ring; the tab grows with the hole. A 3 mm hole, the default, makes a tab 6.5 mm wide that sticks out 6.75 mm, the hole's edge 2 mm from the edge of the bottom layer. Choose the {{ui:nameTag.keyringDiameter}} and the {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} or {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} takes the hole off the tag and puts a {{ui:nameTag.keyringTab}} of its own beside it, in the bottom layer's colour and height: an ordinary shape you move and turn with its handles wherever the tag needs it. Once it is in place, {{ui:nameTag.keyringTabFix}} in its properties makes it part of the nearest tag, just where it is: the hole goes through every layer it reaches, the ear joins the bottom layer, and both keep to that corner of the letters when the words or the size change. {{ui:nameTag.side.free}} brings the tab out again where it was, to move it once more. The hole goes through every layer it touches, and the tab moves along when you change the words, the letter size or the font. {{ui:nameTag.keyringAlong}} moves the tab up or down along its side (along the top: left or right), up to where it would leave the side; 0 is the middle. Use it when the middle of the side meets a gap, as beside a J, and move the tab to the part of the letter that reaches out. {{ui:nameTag.keyring2}} adds a second tab and hole on another side, for hanging the tag from both ends; it starts on the opposite side and has its own {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} and {{ui:nameTag.keyringAlong}}. Both tabs can also share one side, say the top: pick the same {{ui:nameTag.keyringSide}} for the second hole and the first tab moves to the start of that side and the second to its end, so the tag hangs level; the {{ui:nameTag.keyringAlong}} sliders then stop where the two tabs would touch.
- **{{ui:nameTag.letterEdge}}:** rounds or chamfers the top edge of the letters on the top layer, the way a printed tag is finished: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} or {{ui:nameTag.edge.chamfer}}, with the {{ui:nameTag.letterEdgeSize}} (0.4 mm to start with, at most as high as the layer, up to 5 mm). It works for every font, on a text of up to 40 characters. The edge is part of the letters' mesh, so the edge tool takes such a text as a mesh, which for a text this fine is heavy; pick the edge here instead. In a STEP file it is made of small flat faces.
- **{{ui:nameTag.flush}}:** sinks the letters and the rim into the bottom layer, so that all colours end on one flat face; print the tag face down on the plate. The bottom layer is the carrier: its height is the thickness of the whole tag. {{ui:nameTag.flushDepth}} sets how deep the layers above it go, all together, 0.8 mm to start with, enough for most PLA; a more translucent filament (PETG, some whites) needs more, so print a test. While it is on, the heights of the upper layers are greyed out.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** the switch at the top of the card. {{ui:tagBack.back}} puts text on the underside, such as a phone number or an e-mail address for a lost key ring: Enter starts a new line, the lines are centred, and {{ui:tagBack.size}}, {{ui:tagBack.depth}} and {{ui:tagBack.fill}} set how it looks. The letters are sunk into the bottom layer, mirrored so they read the right way round when you turn the tag over sideways, and picking {{ui:tagBack.back}} shows the tag turned over in its place, while the plate and the view stay as they are. With {{ui:tagBack.fill}} a part of its own in that colour fills them flush; in a 3MF it is a part and colour of its own. A single line stays exactly in the middle; two or more lines that do not fit there are moved up or down. If it still does not fit, the letters are made smaller, down to 2.5 mm, and the card says at which height; {{ui:tagBack.size}} is then the largest. Only what does not fit even at 2.5 mm is cut off 1 mm inside the edge, and the card says so. Under {{ui:tagBack.font}} the back can have a font of its own; a name tag's back takes the tag's font unless you pick one ({{ui:tagBack.fontSame}} is the first choice). A plain font on the back helps where a script font makes an e-mail address too wide. Curved text has no back.

![A name tag with the name on two lines on a rectangular plate, and the settings of the Name tag card beside it.](shot:name-tag-plate)

![A name tag turned over: the card's Back side with a phone number and an e-mail address, and the text sunk into the underside.](shot:name-tag-back)

![A name tag turned over: the cable channel runs the whole length of its underside; the Cable channel switch and the cable's diameter are in the card on the right.](shot:name-tag-cable)

Every change shows at once. The tag is a bundle: it moves as one, and each layer stays a body of its own in its own colour, the way a slicer needs them for a multicolour print. To round or bevel the edges of one layer, click {{ui:group.editBundle}} and pick the layer, see [Breaking edges and hollowing bodies](chapter:edges-and-hollowing).

### Many name tags at once

Type the names into {{ui:textLayers.names}}, one per line, up to a hundred. The button below says how many tags it will make, for example "Make 12 name tags". Every tag gets the same layers, letter size and key ring hole and is an object of its own; they are laid out in rows below the first, 5 mm apart. A plain text has the name list too, further down in its settings.

## Icon tags

An icon tag is the same tag with an SVG icon instead of letters: a heart, a cloud, a club's logo. The icon on top, under it the same outline a little wider in a second colour, at the bottom a plate without holes.

![An icon tag: a heart on top, a wider rim in a second colour and the plate with a key ring hole.](shot:icon-tag)

- **A new icon tag:** choose {{ui:shape.iconTag}} in the shape library. A small window opens: click {{ui:iconTag.browse}}, pick an SVG, PNG or JPG file, check the picture, type the {{ui:iconTag.width}} of the tag (at its widest point, without the key ring tab: the icon is worked out from it) and click {{ui:iconTag.ok}}. The tag stands in the middle of the plate, in the same layers as a new name tag.
- **From a sketch body:** an imported SVG, or a sketch you drew, has {{ui:nameTag.makeLayers}} at the top of its settings.

The card {{ui:iconTag.title}} at the top of the settings holds:

- **{{ui:iconTag.replace}}:** puts the icon of another file (SVG, PNG or JPG) on the tag; the layers and the width stay as they are.
- **{{ui:iconTag.iconWidth}}:** how wide the finished tag is at its widest point, without the key ring tab, in mm. The icon and the layers above the bottom one follow and stay lined up; a wider layer makes the icon smaller, not the tag wider.
- **{{ui:nameTag.layers}}:** the rows as on a name tag - colour, how much wider, {{ui:nameTag.corners}}, height and {{ui:nameTag.noHoles}}, **+** and **–**, two to six layers. The top row is the icon itself.
- **{{ui:nameTag.flush}}** and **{{ui:nameTag.flushDepth}}:** as on a name tag: the icon and the rim sink into the bottom layer and all colours end on one flat face.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** as on a name tag: text on the underside, for example a phone number.
- **{{ui:nameTag.keyring}}:** as on a name tag: a hole for a key ring through every layer, with a tab with a round end on the bottom layer, beyond the icon. {{ui:nameTag.keyringDiameter}} and {{ui:nameTag.keyringSide}} choose its size and where it sits; {{ui:nameTag.side.free}} gives a tab of its own, as on a name tag. The tab is made for the outline of the icon, so on a very ragged icon check where it meets the plate. {{ui:nameTag.keyringAlong}} moves the tab along its side, as on the name tag.
- **{{ui:iconTag.count}}:** how many tags you want, 1 to 100. {{ui:iconTag.fill}} works it out from the plate of the printer chosen in the settings, for small logos a full plate. The button below makes them, 5 mm apart, laid out on the middle of the plate; the first is the tag itself.

The SVG needs closed outlines; a drawing of open lines only cannot become a tag. A sketch body whose fill is a line keeps it: the area of that line is the icon.

**A picture (PNG or JPG)** is traced into an outline, and the preview shows the outline. Under {{ui:iconTag.part}} you choose whether the {{ui:iconTag.part.dark}} or the {{ui:iconTag.part.light}} becomes the icon; at first it is the part that is not the background. On a transparent background there is a third choice, {{ui:iconTag.part.whole}}: everything that is not transparent, whatever its colour, as one solid shape without the lines inside it. Without transparency in the picture it is greyed out. Transparent pixels never belong to the icon. An SVG that holds nothing but one picture, as Inkscape saves an imported bitmap, is traced the same way. The outline follows the pixels, so a small picture gives a rough edge: pictures of a few hundred pixels or more work best. {{ui:iconTag.replace}} opens the same window with the picture, so you choose the part there too; a drawn SVG goes onto the tag at once.

## QR codes

A QR code turns a text or a web address into a pattern a phone camera reads: a link to your shop on a sign, the Wi-Fi name on a coaster, a phone number on a key tag.

Choose {{ui:shape.qrCode}} in the shape library. A window opens; the cursor is already in the text field:

- **{{ui:qrCode.text}}:** what the code says. Enter makes the code, Shift+Enter starts a new line. Below the field you see how much of the room is used; umlauts and other special letters take two bytes. When the text is too long, the field says so.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q or H. A higher level can still be read when part of the code is dirty or scratched (L about 7 %, M 15 %, Q 25 %, H 30 %), but needs more modules for the same text, so each module gets smaller. M is chosen at first.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} makes the code alone, 4 mm high. {{ui:qrCode.style.raised}} puts it 1 mm high on a white plate 3 mm thick, as a bundle of two colours, so a multicolour print prints the code dark and the plate light. {{ui:qrCode.style.engraved}} cuts the code 1 mm deep into the plate.
- **{{ui:qrCode.sizeBy}}:** type the {{ui:qrCode.sizeBy.width}} of the whole code (40 mm at first) or the size of one module; the other number is shown below. Modules under 0.8 mm get a warning. That is a rule of thumb for a 0.4 mm nozzle, not a guarantee: printer, material, colours and the phone all play a part.
- **{{ui:qrCode.quietZone}}:** scanners need an empty rim four modules wide round the code. On a plate the rim is part of the plate; switch it off only if the plate sits on a larger light surface. The code alone has no rim of its own: leave the room free round it.
- **Heights:** the height of the code, or on a plate the code height or engraving depth, and the plate thickness.

![The QR code window: the address typed in, the finished code underneath, and the error correction level.](shot:qr-code)

For a Wi-Fi code that lets guests join your network with a scan, type the network into {{ui:qrCode.text}} like this: `WIFI:T:WPA;S:name;P:password;;`, with your network's name after S: and its password after P:. WPA also stands for WPA2 and WPA3; for an open network write `T:nopass` and leave out the P: part. If the name or the password contains `\`, `;`, `,`, `:` or `"`, put a backslash in front of that character.

The preview shows the code as it will be built. {{ui:qrCode.ok}} puts it in the middle of the plate.

The code is a body like any other: move it, turn it, scale it (keep width and depth the same, or the code is stretched), group it, or make it a hole and group it into a part of your own to engrave it there. Scaling it scales the whole code; each module stays square.

The card {{ui:qrCode.title}} at the top of its settings holds the text. Change it and click {{ui:qrCode.regenerate}}: the code is built again where it stands and as wide as it is now. Error correction, quiet zone and build stay as they were chosen; for other choices make a new code from the library.

Scan the code with your phone before you print it, and once more after printing. Dark on light reads best; a light code on a dark plate is not read by every phone.

## Light letters

{{ui:shape.lightLetters}} makes the parts of a glowing sign: a shop's name, OPEN for the café, a child's name over the bed. Every letter becomes a housing, hollow inside with room for an LED strip, and a light cover that goes on its front.

Choose {{ui:shape.lightLetters}} in the shape library, type your words under {{ui:lightLetters.text}} and pick a font. Your own fonts work too, and a new line starts with Enter. The picture shows the sign lit: the dots are the LEDs, the openings between the letters let the cable through, and strokes too narrow for your strip turn red. A note below names these letters and says from which letter height on the strip fits everywhere.

![The light letters window: the word typed in, and the sign lit in the picture with the way of its LED strip.](shot:light-letters)

Instead of a text you can take an {{ui:lightLetters.source.outline}}: select a flat body first, such as a heart, a sketch or an imported logo, and click {{ui:lightLetters.useSelection}}, or choose an SVG file.

- **{{ui:lightLetters.depth}}:** LEDs show as single dots when they are too close to the cover. As a rule of thumb the cover should be at least as far from the LEDs as they are from each other: about 17 mm for 60 LEDs per metre, 8 mm for 120. COB strips have no visible dots and can be closer. The note under the picture works it out for your sign.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, so that its edge glows too, or flush {{ui:lightLetters.cover.in}} with a dark rim. Print it in white or translucent filament, 1 to 2 mm thick. {{ui:lightLetters.cover.fused}} is for printers with several colours: cover and wall come out as one part, and the back with the strip is pressed in from behind.
- **{{ui:lightLetters.clearance}}** and **{{ui:lightLetters.grip}}:** the clearance starts from your printer's play once you have measured it with the [fit test](chapter:printing). Small ribs on the cover hold it without glue. Print one letter first: if the cover is too tight, give it more room, if it is loose, more grip.
- **{{ui:lightLetters.section.strip}}:** choose its width; most are 8 or 10 mm wide. Lying flat it shines straight at the cover, but an ordinary strip does not bend sideways, so cut it at its marks in the bends. {{ui:lightLetters.stripPlace.wall}} it follows every curve and fits in thinner letters. A groove or low rails can show where it goes. In a wide shape such as a heart it runs in several rows.
- **{{ui:lightLetters.section.mounting}}:** a hole for the cable in the first letter or in every one, openings from letter to letter, and screw holes or keyholes in the back. {{ui:lightLetters.base}} joins the letters by a bar behind them, by a plate that follows their contour or by a rectangle; without it every letter is a body of its own, which suits signs larger than the print bed.
- **Your own places:** the blue dots in the picture are the cable hole and the mounting holes. Drag one to where you want it, or select it and use the arrow keys. A cable hole dragged onto a wall comes out through that wall, so the cable can leave at the side or below. {{ui:lightLetters.addCable}} and {{ui:lightLetters.addMount}} add one, a double-click removes one, and {{ui:lightLetters.placesReset}} leaves the places to the program again.
- **{{ui:lightLetters.section.stand}}:** for a sign that stands on a shelf or a counter. {{ui:lightLetters.stand.each}} lets you arrange the letters freely, {{ui:lightLetters.stand.linked}} lock together with dovetails at their sides, and {{ui:lightLetters.stand.whole}} carries the whole word. The letters slide in from behind on a dovetail that uses the same clearance as the covers. The stand is hollow: the cable runs down through the letter's foot and out through a notch in the lower edge. With {{ui:lightLetters.standScrews}} it gets holes to fix it to a board. The small picture shows it from above, and there too you drag the dots.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} lays every part flat, ready for the slicer. {{ui:lightLetters.layout.assembled}} shows the finished sign.

{{ui:lightLetters.ok}} builds the parts as exact CAD bodies in one bundle. In a 3MF or STEP file they are separate bodies, the housings dark and the covers light. The sign keeps its settings: {{ui:lightLetters.edit}} in its properties opens the window again and makes it anew where it stands.

A few tips for building it: a dark or black housing keeps the light inside, a white strip under a white cover is the brightest. Put the strip in before you press the covers on, and try it out first. Use only low-voltage strips (5, 12 or 24 V) with a power supply that suits them, never mains voltage in a printed housing. PLA gets soft at about 55 °C; for bright strips, a warm shop window or outdoors, PETG or ASA is the better choice.

## LED tube holder

{{ui:shape.tubeHolder}} opens the same window for a sign without covers: an open channel that an LED tube is pressed into, the bendy silicone kind sold as neon flex. {{ui:lightLetters.form}} switches between the two, so every word can be made either way.

Take a flat body, an SVG or a text. A line that is not closed works too: an SVG without a fill, or a sketch with {{ui:sketch.strokeOn}} switched on. {{ui:lightLetters.way}} decides whether the channel follows the edge of the shape or the middle of its strokes.

- **{{ui:lightLetters.tubeSize}}** and **{{ui:lightLetters.proud}}:** a tube 12 mm high that stands out 4 mm sits 8 mm deep in its channel.
- **{{ui:lightLetters.bend}}** and **{{ui:lightLetters.corners}}:** a tube bent too tightly kinks and stays dark there. The channel is rounded for it, or the tube is cut in the corner. Where neither helps, the picture is red, and the note below it says from which size on the tube fits.
- **{{ui:lightLetters.endRoom}}** and **{{ui:lightLetters.cutStep}}:** the window lists the pieces to cut, letter by letter. A tube has no branches: where strokes meet, one piece runs through and the other ends beside it.
- **{{ui:lightLetters.tubeClearance}}** and **{{ui:lightLetters.grip}}:** print a short piece first and try it with your tube; they differ by a few tenths of a millimetre.

Every piece needs wires of its own. They go out through the holes at its ends and are joined behind the sign. Buy the tube first: its description names its size, its bend radius and where it can be cut.

## Text on a circular arc

Should the lettering not run straight but follow the edge of a coin, a lid or a ring? For that there is the setting {{ui:prop.textCurved}}.

![Text follows a circle. All letters stand on one common line.](shot:curved-text)

Once you switch it on, the text runs along the circle. All letters stand on the same baseline, as evenly as with normal text. There are five settings:

- **{{ui:prop.textRadius}}** (5 to 5000 mm): The radius of the circle the letters' baseline runs on. The letters stay where they are; only their bend changes. The slider goes to 500 mm; type larger values into the field.
- **{{ui:prop.textLetterWidth}}** (25 to 400 %): How wide each letter is drawn, in per cent of its own width. Below 100 the letters get narrower, above it wider; their height stays, and the arc they take grows or shrinks with them. For a tall, narrow lettering on a coin, for example. On straight text {{ui:prop.textStretch}} does this with the frame.
- **{{ui:prop.textFullCircle}}:** Closes the circle: the letters are spread evenly all the way round, so the gap between the last letter and the first is the same as between the others. For a date ring ("1 2 3 … 31"), a dial or a scale. If the text has spaces, a space lies at the join as well. The join lies opposite the middle of the text; turn the text to move it. The letters keep their size, only a text too long for the circle gets smaller. Without it, a text takes at most 84 % of the circle. Not for {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Moves the text from the top of the circle to its bottom. The letters then point with their heads to the centre.
- **{{ui:prop.textFlipped}}:** Turns only the letters over so you can read them from the other side. The text stays in its place on the circle.

While the text is selected, a thin blue circle shows the circle the baseline runs on, with a small cross in its middle. It helps to centre the text on a round object and to find a radius that fits. It follows the radius and is only a help for the eye: it is never part of the model.

**The box fits the letters.** Its size and its middle are those of the lettering, so the measures, the handles, aligning and the check against the printer's build volume all refer to what is printed. A text that closes its circle ({{ui:prop.textFullCircle}}) keeps the centre of the circle as its middle: centred with a cylinder or ring, it sits concentric on it. When you pull a handle, radius and letter size grow together, so the lettering is not distorted. Curved text from designs saved earlier opens with this box; its letters stay where they were. Any other curved text goes round a disc or ring with {{ui:inspector.textCentreOnCircle}} in its settings: lay the text on the body, click it, and the text moves so its circle is centred on that body.

> **Tip:** At the top of the circle the letters stand outside the baseline; with {{ui:prop.textInward}} they stand inside, heads towards the centre. For the lettering to fit on a disc, the radius plus the letter size should be smaller than the disc's radius.

## Text on your own curve

Should the lettering follow a wave or the outline of a part instead of a circle? Switch on {{ui:prop.textPath}} in the text's settings. The text first follows a gentle wave. Click {{ui:inspector.editTextPath}}, or double-click the text, and the line opens in the sketch view with the other bodies around it. Draw it as you like, with straight lines, arcs or curves, and finish the sketch.

![A text that follows its own wavy line, seen from above, with the switch On your own curve turned on in the settings.](shot:text-path)

- It must be a single line, open or closed.
- The text is centred on the line and reads from left to right. On a closed line it runs clockwise round the outside, its middle at the top.
- **{{ui:prop.textPathUpright}}:** The letters stay upright instead of leaning along the line.
- **{{ui:prop.textPathOtherSide}}:** Puts the text on the other side of the line; it then runs in the opposite direction.
- A text too long for the line gets smaller letters. In tight bends letters can touch or overlap; a wider bend or more {{ui:prop.textSpacing}} helps.

The line stays where it is when you change the words or the letter size. It shows only while the text is selected and is never part of the model.

## Braille

{{ui:shape.braille}} turns text into raised English braille domes that follow ISO 17049. Choose {{ui:braille.grade1}} (default, letter by letter) or {{ui:braille.grade2}} (English UEB contractions, loaded on demand) in {{ui:braille.grade}}. Type one or more lines in {{ui:braille.text}}; capital signs, number signs, letter signs after digits and punctuation are added automatically. You can also paste 6-dot Unicode braille characters (`U+2800`–`U+283F`, with `U+2800` as a blank cell) directly in every mode, alone or mixed with ordinary text. 8-dot patterns (`U+2840`–`U+28FF`) and other unsupported characters are omitted and named right under the field. Text that is already braille in ASCII form (BRF), as a braille translation program or a braille font writes it, goes in with {{ui:braille.gradeAscii}}: each character becomes one cell and nothing is translated.

![A braille plate: the text turned into dots on a backing plate, with the text, the grade and the backing plate in the settings.](shot:braille)

The dot settings start at the ISO 17049 defaults: 1.5 mm {{ui:braille.dotDiameter}}, 0.5 mm {{ui:braille.dotHeight}}, 2.5 mm {{ui:braille.dotSpacing}}, 6.0 mm {{ui:braille.cellSpacing}} and 10.0 mm {{ui:braille.lineSpacing}}. Changing a value outside the ISO 17049 range shows a quiet hint without blocking you, and {{ui:braille.resetIso}} brings all five back to the standard.

With {{ui:braille.plate}} on (the default), the domes sit on a flat plate (2 mm thick with a 3 mm margin) that you can place onto a model as a last step. Switch {{ui:braille.plate}} off to get only the dots standing on the workplane, ready to drop onto a surface and group with it.

To protect the braille standard, the size handles never stretch the dots: with {{ui:braille.plate}} on, dragging or typing the width or depth changes only the plate along that axis (never smaller than the dot grid, with the dots centred) and the height handle changes only {{ui:braille.plateThickness}}. Editing {{ui:braille.text}} keeps a custom plate size as long as the dots fit and widens or deepens the plate if needed; changing {{ui:braille.margin}} returns to an even border on all four sides. With {{ui:braille.plate}} off, no size handles are shown. Up to 1200 dots the body is an exact CAD solid with spherical domes, so STEP export and edge tools work on it directly.

> **Tip:** Print with a 0.4 mm nozzle and lay the plate flat on the build bed with the dots facing up — that gives the smoothest, most readable domes.
