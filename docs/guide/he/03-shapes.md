---
title: הוספה והתאמה של צורות
summary: ספריית הצורות, מידות במספרים ובידיות, צבע, סיבוב, צמצום ופיתול.
---

כל חלק ב-layerling מתחיל בצורה. מהן בונים את כל השאר: צורות משלימות זו את זו, חותכות זו את זו או מחוברות לצורה חדשה.

## הוספת צורה

לחצו על {{ui:editor.addShape}} בסרט הכלים. ספריית הצורות נפתחת.

![ספריית הצורות. כל תמונה קטנה מרונדרת מהגיאומטריה האמיתית של הצורה.](shot:shape-menu)

הספרייה היא רשימה אחת בקטעים, מ-{{ui:library.section.basic}} עד {{ui:library.section.bricksAdapter}}, וליד כל קטע מספר הצורות שבו. לחיצה על שם של קטע מקפלת אותו, והדפדפן זוכר מה קיפלתם; בפעם הראשונה כולם פתוחים. למעלה, {{ui:library.recent}} מכיל את ארבע הצורות האחרונות שהוספתם. שדה החיפוש מוצא צורה לפי שמה ולפי מילים אחרות עבורה, גם באנגלית וגם בגרמנית: «USB» מוצא את {{ui:shape.port}}. בזמן ההקלדה מוצגים רק הקטעים שיש בהם התאמה; שדה ריק מחזיר את הקטעים המקופלים כפי שהיו. {{ui:myShapes.title}} למעלה הוא שורה אחת עד שתשמרו שם צורה. {{ui:library.foldAll}}, מתחת לשדה החיפוש, מקפל את כל הקטעים בבת אחת והופך ל{{ui:library.openAll}}; {{ui:library.chooseSections}} מאפשר לסמן אילו קטעים הספרייה מציגה בכלל, בשביל אלה שלעולם אינכם משתמשים בהם. קטע מוסתר נשאר בחיפוש, כך שקל עדיין למצוא את הצורות שלו, והשורה בתחתית אומרת כמה קטעים מוסתרים ומחזירה את הבחירה. צורות שסומנו כמועדפות מופיעות גם תחת {{ui:library.favorites}} מיד אחרי {{ui:library.recent}}; ניתן גם לקפל ולהסתיר את {{ui:myShapes.title}}, {{ui:library.recent}} ו-{{ui:library.favorites}} דרך {{ui:library.chooseSections}}, וקיפול ידני של {{ui:myShapes.title}} מסתיר גם את הכפתורים שלו. לסקירה להדפסה של כל הצורות עם מקום להערות, ראו [כל הצורות במבט אחד](#all-shapes-at-a-glance).

הספרייה נסגרת אחרי כל צורה שבוחרים. סרגל הכותרת שלה מזיז אותה, כך שאפשר להציב אותה במקום שלא מסתיר את הנקודה שאליה מכוונים, למשל מעל לוח המאפיינים; לחיצה כפולה על סרגל הכותרת מחזירה אותה מתחת ללחצן שלה, והמקום שבו השארתם אותה נשמר בדפדפן. הסיכה בסרגל הכותרת משאירה את הספרייה פתוחה בזמן שמוסיפים כמה צורות ברצף. הקצה השמאלי, הימני והתחתון ושתי הפינות התחתונות שלה מושכים את הגודל, רחב וגבוה ככל שהמסך מרשה; גם הגודל נשמר בדפדפן, ולחיצה כפולה על קצה מחזירה אותו. כשהיא מכווצת לרוחב, הספרייה משמיטה את השמות ומציגה רק את התמונות; השם מופיע כשמצביעים על צורה.

בחרו צורה. עכשיו היא תלויה על מצביע העכבר ונוחתת במקום שבו לוחצים. הזיזו אותה מעל גוף והיא נשכבת על הפאה שמתחת למצביע, גם על פאות משופעות, כמו Cruise ב-Tinkercad; מעל המשטח הריק היא נוחתת על מישור העבודה. [[Esc]] מבטל את ההצבה. כלי שממתין ללחיצה, כמו מד הסרט, הזווית הישרה, הערה, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} או כלי הקצוות, כבה כשבוחרים צורה, כך שהלחיצה מציבה את הצורה. ובכיוון ההפוך, הפעלת אחד הכלים האלה מורידה את הצורה שוב. אם אתם מעדיפים שהצורה תופיע באמצע המשטח, אפשר לכבות את ההצבה בלחיצה בהגדרות (אזור {{ui:workspace.controls}}, מתג {{ui:workspace.cruise}}).

על פאה הצורה נצמדת לאמצע הפאה כשהמצביע מתקרב אליו, כמו שפינה או קצה נצמדים; החזיקו [[Alt]] כדי להניח אותה בכל מקום. אם גוררים אותה מהספרייה אל פאה, היא נוחתת תמיד באמצע הפאה, או עם [[Alt]] במקום שבו עזבתם. כך היא נצמדת גם למרכז של חור.

מה שהספרייה מציעה:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (משלוש עד עשרים וארבע צלעות), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (צידו מתעקל פנימה לחצוצרה כמו פסאודוספירה או החוצה לכיפה; {{ui:prop.curvedConeTop}} ו-{{ui:prop.curvedConeBend}} קובעים אותו, ואפשר לחלל אותו ולעגל את פינותיו כמו כל גוף מדויק), {{ui:shape.pyramid}} (משלוש עד עשרים וארבע צלעות, כלומר גם בעלת שלוש צלעות), {{ui:shape.trapezohedron}} (3 עד 24 צלעות עם כפול פאות דלתון שטוחות; ברירת המחדל 5 נותנת קובייה בת עשר פאות, ועם 3 צלעות כשגובה הצורה הוא כ-1.0607 מהרוחב מתקבלת קובייה העומדת על פינתה; {{ui:prop.trapezohedronTopFlat}} ו-{{ui:prop.trapezohedronBottomFlat}} חותכים קצה אחד או את שניהם בצורה שטוחה לצורות יהלום או אבן חן), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (כיפה שמצטמצמת לקצה מעוגל, וגובהה יורד עם ריבוע המרחק מהציר), {{ui:shape.head}} (ראש או קסדה חלקים וגולמיים, בלי פנים, מגן או חורי עיניים, לבניית קסדת קוספליי או בובת ראווה; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} ו-{{ui:prop.headTop}} הופכים אותו מביצה דרך פעמון לצינור ישר, הוא ארוך כפי שתעשה אותו, וניתן לחלל אותו, להזיז את שפתו ולחתוך בו כמו בכל גוף מדויק), {{ui:shape.egg}} (ביצה מלאה, או עם {{ui:prop.eggParts}} שני חצאים חלולים למילוי בממתקים, שמתברגים, מושחלים או ננעלים בנקישה ועומדים זה לצד זה, מוכנים להדפסה; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} ו{{ui:prop.eggHole}} מעצבים אותה עוד; {{ui:eggParts.crack}} ו{{ui:eggParts.broken}} נותנים לה סדק משונן, כחריץ מסביב או כשתי קליפות), {{ui:shape.torus}}, {{ui:shape.sector}} ו-{{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** ה-{{ui:shape.loft}} מקווי מתאר אחד לאחר, למשל מריבוע לעיגול, ה-{{ui:shape.tube}}, ה-{{ui:shape.bentTube}}, שבנוי עד שנים עשר חלקים ישרים עם כיפופים ביניהם, ה-{{ui:shape.vase}}, ה-{{ui:vase.purposePot}} וה-{{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** ה-{{ui:shape.counterbore}} וה-{{ui:shape.countersink}} לראשי ברגים, ה-{{ui:shape.teardrop}} לחורים אופקיים וה-{{ui:shape.port}} לשקעי USB,‏ HDMI,‏ DisplayPort ו-RJ45. ה-{{ui:threadInsert.title}} וה-{{ui:magnetPocket.title}} חותכים את החורים שלהם ישירות בגוף שבחרתם; אין גוררים אותם לתוך העיצוב. עם {{ui:shape.keyhole}} חלק נתלה על מסמר או בורג בקיר.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (מוט מוברג, בורג, אום וחור מוברג), ה-{{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} מתחת לבורג שקוע, {{ui:shape.turningKnob}} (כוכב, כנף, מצביע או מחורץ לבורג, אום, תותב או ציר קנוי), ה-{{ui:shape.hinge}} שמודפס במקומו, ה-{{ui:shape.foldingHandle}} (ידית נשיאה שמתקפלת שטוחה, מודפסת במקומה), ה-{{ui:shape.dovetail}} וה-{{ui:shape.pipeClamp}}. עוד ב-[הברגות ומכניקה](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** ה-{{ui:shape.screwBoss}} לתוספות חמות ולברגים עצמיים, ה-{{ui:shape.snapFit}} עם התפס שלו, ה-{{ui:shape.latch}} וה-{{ui:shape.rib}} או המחזק. עוד ב-[הברגות ומכניקה](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, ה-{{ui:shape.hirth}}, ה-{{ui:shape.pulley}}, {{ui:shape.ropePulley}} וה-{{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} הוא מנוע NEMA 17 בגודל אמיתי, לבניית תושבת או מארז סביבו. {{ui:shape.linearRail}} היא מסילת MGN9 או MGN12 בגודל אמיתי עם העגלה שלה.
- **{{ui:library.section.systems}}:** מגירות ולוחות בסיס של {{ui:shape.gridfinity}}, ה-{{ui:shape.toolInsert}}, ה-{{ui:shape.sbcBoard}}, מחשב לוח יחיד בגודל אמיתי לבניית מעטפת סביבו, ה-{{ui:shape.fan}}, מפוחים רדיאליים ומאווררים צירים שחורי הברגים ופתחי האוויר שלהם יכולים לעבור דרך דופן, ה-{{ui:shape.vesaPlate75}}, ה-{{ui:shape.energyChain}} ו{{ui:shape.marbleTrack}} להרכבה מחלקים.
- **{{ui:library.section.wallSystem}}:** ה-{{ui:shape.skadis}}, ה-{{ui:shape.skadisBin}}, ה-{{ui:shape.skadisCup}} וה-{{ui:shape.skadisBoard}}, ללוחות חורים עם חריצים של 5 × 15 מ"מ ברשת של 40 מ"מ, וכן {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} ו-{{ui:shape.skadisSnapPeg}}, וגם {{ui:shape.frenchCleat}} ו-{{ui:shape.shelfConnector}} לכל קיר. עוד ב-[הברגות ומכניקה](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, גם לאורך קשת מעגלית או עקומה משלכם, {{ui:shape.braille}}, ה-{{ui:shape.nameTag}}, ה-{{ui:shape.iconTag}} וה-{{ui:shape.qrCode}}. עוד ב-[טקסט](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, ה-{{ui:shape.knurl}} לאחיזה, {{ui:shape.patties}}, לוח עם דגם לסטנסילים ולחותמות, ו-{{ui:shape.pictureFrame}}.
- **{{ui:library.section.helpers}}:** ה-{{ui:shape.ruler}}, שהוא כלי מדידה בלבד ואינו מופיע לעולם בייצוא.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (בתשעה סגנונות לחלונות, דלתות, גגות ושלטים), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} ו-{{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** לבני הרכבה בפסיעת הבליטות המקובלת בכל גודל: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, שיפועים, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} וכן לבנים גדולות ומיני.

אפשר לקבל משולש בשתי דרכים: ה-{{ui:shape.polygon}} עם שלוש צלעות הוא משולש שווה שוקיים, ה-«Roof» של Tinkercad, וה-{{ui:shape.wedge}} הוא משולש ישר זווית. שניהם מנסרות משולשות אמיתיות. לחור משולש, שכפלו את הצורה, הקטינו את העותק, סמנו אותו כחור ויישרו אותו עם {{ui:editor.tool.centerOnWorkplane}} או {{ui:editor.tool.align}}. {{ui:editor.tool.align}} ממרכז {{ui:shape.polygon}} תלת-צלעי על המרכז הגאומטרי שלו ולא על תיבת התוחמת, בעוד {{ui:editor.tool.centerOnWorkplane}} ו-{{ui:shape.wedge}} משתמשים בתיבת התוחמת, התיבה הקטנה ביותר שמקיפה את הצורה, ולכן ריבוע שחצוי עדיין נחשב לריבוע שלם. חיפוש הפקודות ([[Ctrl]]+[[K]]) מוצא את שתי הצורות גם תחת «triangle», ואת המצולע תחת «roof». מאפייני הטריז מציגים גם את {{ui:prop.wedgeAngle}}, זווית השיפוע שלו ביחס למשטח. הקלידו זווית והגובה משתנה בהתאם באותו רוחב, וזה שימושי להגדרת מישור עבודה של פאה בזווית.

ה-{{ui:shape.cove}} הוא רצועה לפינה פנימית: שני צדדים שטוחים מונחים על הקירות, והצד שביניהם קעור. כש-{{ui:prop.width}} ו-{{ui:prop.height}} שווים הקער הוא רבע עיגול שנכנס לשני הקירות בצורה חלקה, כמו קצה פנימי מעוגל; {{ui:prop.coveRadius}} הופך אותו לשטוח יותר. כשמשאירים אותו כמו שהוא הקער נעלם עד אפס בשני הקצוות; {{ui:prop.coveLand}} חותך את שני הקצוות הדקים ישר, כך שאפשר להדפיס אותם ולעיגול פינה יש קצה לתפוס. הוא שוכב לאורכו כמו ה-{{ui:shape.wedge}} והוא גוף מדויק, ולכן שיפועים, עיגולי פינה וייצוא STEP עובדים עליו.

ה-{{ui:shape.roof}} בספרייה הוא אותו מצולע בעל שלוש צלעות, שמוצב כבר שכוב על צד שטוח אחד כמו גג, והפינה למעלה. הידית שבראשו משנה את גובה המשולש כשהבסיס נשאר על המשטח, והידיות שלמטה את רוחבו ואורכו. שלוש צלעותיו נשארות כמות שהן; למספר אחר של צלעות קחו את ה-{{ui:shape.polygon}}.

ב-{{ui:shape.pyramid}}, הערכים {{ui:prop.length}} ו-{{ui:prop.width}} משתנים בהתאם כשמשנים את {{ui:prop.sides}}, כך שבסיס שווה צלעות נשאר שווה צלעות: עם שלוש צלעות ורוחב של 20 מ"מ, אורך כל צלע במשולש הוא 20 מ"מ. הקודקוד, או המשטח העליון, נמצא מעל אמצע הבסיס. פירמידה עם מספר אי-זוגי של צלעות מעיצוב ישן יותר שומרת על המראה שלה עד שמשנים את {{ui:prop.sides}} פעם אחת.

ה-{{ui:shape.slot}} יכול להיות צר יותר בקצה אחד מאשר בשני, למשל למגן מעל רצועה בין שתי גלגלות. תחת {{ui:inspector.properties}} קבעו {{ui:prop.slotSmallEnd}}; הקצה הגדול רחב כמו הקפסולה, והצדדים עוברים ישר מקשת אחת לשנייה. {{ui:prop.slotCentreDistance}} הוא המרחק בין מרכזי שתי הקשתות, כלומר כמה רחוקות הגלגלות זו מזו. אם משנים את הקצה הקטן, המרחק בין המרכזים נשאר והקפסולה מתארכת או מתקצרת. גם הקפסולה המצומצמת נשארת גוף מדויק, לעיגולי פינה ול-STEP.

ה-{{ui:shape.sector}} הוא דיסקית שחותכים ממנה בעזרת {{ui:prop.sectorAngle}} (מ-1 עד 360°) כמו מחוג שעון, משעה שתים עשרה בכיוון השעון. {{ui:prop.innerDiameter}} הופך אותו לטבעת או למקטע טבעת (ב-0 החלק נשאר מלא), ו-{{ui:prop.sectorEndRadius}} מעגל את שני הקצוות עד חצי עיגול: כך מקבלים חריץ מעוגל, למשל לתושבות מסך ולחלקים אחרים שמסתובבים ונלחצים. כבו את {{ui:prop.sectorRound}} והעיגולים הופכים למצולעים עם מספר {{ui:prop.sides}} שקבעתם (3 עד 64, פינה בשעה שתים־עשרה), למשל פרוסה של משושה. הקוטר והגובה נקבעים כמו בגליל. המסגרת נשארת העיגול המלא, ולכן הצורה מסתובבת סביב מרכז העיגול.

אפשר לקצץ גם את {{ui:shape.cylinder}} באותה דרך: מתחת ל-360° {{ui:prop.cylinderAngle}} משאיר פרוסה כמו של עוגה, משעה שתים-עשרה בכיוון השעון. ההגדרות שאין להן השפעה על פרוסה, כמו הצלעות, מוסתרות אז. הפרוסה נשארת גוף מדויק.

{{ui:prop.boxFrame}} הופך את ה-{{ui:shape.box}} למסגרת פתוחה בצעד אחד: נשארים רק המוטות לאורך שתים-עשרה הקצוות שלה. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} ו-{{ui:prop.boxFrameZ}} קובעים את הפתח, שעובר בכל שלושת הכיוונים; מה שנשאר מהרוחב, מהאורך ומהגובה יוצר את המוטות, בעובי 2 מ"מ בהתחלה. קופסה משופעת, מצטמצמת או מתחדדת לא יכולה להיות מסגרת, ולכן המתג אפור שם. המסגרת נשארת גוף מדויק לעיגול פינות ול-STEP. פתח של 0 משמיט את החיתוכים שזקוקים לו: כש-{{ui:prop.boxFrameZ}} הוא 0 הקופסה הופכת לצינור מרובע. גם {{ui:shape.roundedBox}} יכולה להיות מסגרת: עיגול הפינות מעגל את הקצוות החיצוניים הזקופים של המסגרת, עיגול החלק העליון והתחתון את הקצוות החיצוניים סביבם, וכל פתח נשאר לפחות במרחק הזה מהצדדים, מהחלק העליון ומהתחתון. מלבד נקודת הפינה, נקודה בחזית קובעת את עיגול הקצוות העליונים; ב-{{ui:shape.box}} רגילה המשיכה הראשונה הופכת אותה ל-{{ui:shape.roundedBox}}. במאפיינים של צורת {{ui:shape.box}} רגילה, {{ui:prop.cornerFillet}} ו-{{ui:prop.topBottomFillet}} עושים אותו דבר כמו שתי הנקודות, באמצעות מספר. הפינות של שלושת הפתחים, בכל שש הפאות, מתעגלות יחד: כמו הפינות החיצוניות כל עוד {{ui:prop.boxFrameInnerLinked}} מופעל; כשהוא כבוי, {{ui:prop.boxFrameInnerRadius}} מעגל אותן בנפרד, כל פתח עד מחצית הצלע הצרה שלו. עם {{ui:prop.boxFrameInnerEach}} כל פתח מקבל מחוון משלו: למעלה ולמטה, מלפנים ומאחור, שמאל וימין.

ל-{{ui:shape.polygon}} יש מחוון {{ui:prop.cornerFillet}} תחת {{ui:prop.sides}} ונקודת גרירה על המודל, כמו ל-{{ui:shape.roundedBox}}. רדיוס אחד חל על כל הפינות, לכל מספר צלעות. הוא נקבע במילימטרים, ולכן מצולע מתוח שומר על פינות עגולות; הערך הגבוה ביותר הוא המקום שבו העיגולים השכנים נפגשים, ו-0 הוא המצולע הרגיל.

{{ui:prop.polygonFlat}} מסובב את המצולע בחצי צלע, כך שצלע שטוחה פונה קדימה במקום פינה. האורך והרוחב נמדדים על המסגרת סביב המצולע: מתומן נוגע בה בדרך כלל בארבע פינות, ולכן שניהם נקראים מפינה לפינה; כשהמתג דלוק הוא נוגע בה בארבע צלעות שטוחות ושניהם נקראים משטוח לשטוח, המידה שיש למפתח ברגים. למשושה אז יש צלעות שטוחות מלפנים ומאחור במקום משמאל ומימין. סיבוב המתג משאיר את הגוף כפי שהוא ומשנה איתו את שני המספרים.

## כל הצורות במבט אחד

כל הצורות בספרייה לפי הסעיפים שלהן, כל אחת עם תמונה ושם. הכפתור שמעל הרשימה מדפיס את הסקירה הזו לבדה או שומר אותה כ-PDF; בהדפסה מופיע קו מתחת לכל צורה להערות משלכם.

{{shape-sheet}}

**{{ui:library.section.basic}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.box}} | בלוק מלבני לקירות, לוחות ומארזים. הפעילו את האפשרות {{ui:prop.boxFrame}} כדי לקבל מסגרת פתוחה של 12 מוטות, או עגלו את הקצוות בעזרת {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | תיבה שכל הקצוות שלה — בצדדים, למעלה ולמטה — כבר מעוגלים. השתמשו באפשרויות {{ui:prop.cornerFillet}} ו-{{ui:prop.topBottomFillet}} לעידון הקצוות, או הפעילו את {{ui:prop.boxFrame}} למסגרת מעוגלת. |
| {{ui:shape.cylinder}} | עמוד עגול, דיסקית או פין. הנמיכו את הערך {{ui:prop.cylinderAngle}} מתחת ל-360° כדי לחתוך ממנו פלח כמו פרוסת עוגה. |
| {{ui:shape.shapedCylinder}} | גליל שהחלק העליון והתחתון שלו בולטים החוצה ככיפה או מתעקלים פנימה כקערה או עדשה. האפשרות {{ui:prop.shapedOpening}} הופכת אותו לטבעת. |
| {{ui:shape.slot}} | מוט מעוגל או חור מוארך עם קצוות חצי-עגולים, שימושי גם למגני רצועות. ההגדרה {{ui:prop.slotSmallEnd}} מצרה קצה אחד תוך שמירה על המרחק {{ui:prop.slotCentreDistance}}. |
| {{ui:shape.ellipse}} | עמוד או דיסקית סגלגלים שאת אורכם ורוחבם אפשר להגדיר בנפרד. |
| {{ui:shape.polygon}} | מנסרה שוות-צלעות של 3 עד 24 צלעות למשולשים, שקעים לאומים משושים ועמודים מרובי פאות. האפשרות {{ui:prop.polygonFlat}} מסובבת פאה שטוחה לחזית. |
| {{ui:shape.wedge}} | בלוק משולש ישר-זווית לרמפות, תומכות ותושבות משופעות. הזינו ערך עבור {{ui:prop.wedgeAngle}} והגובה יתכוונן אוטומטית באותו רוחב. |
| {{ui:shape.cove}} | רצועה קעורה שמעגלת פינה פנימית במקום שבו שני קירות נפגשים. ההגדרה {{ui:prop.coveLand}} קוטמת מעט את הקצוות הדקים כדי שידפיסו נקי. |
| {{ui:shape.profileBar}} | קורת פרופיל בחתך I, T, U, C, Z, L, מסילת DIN, פרופיל מחורץ או מחבר למסילה, לבחירה תחת {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | כדור מלא לידיות, מפרקים כדוריים ופקקים עגולים. |
| {{ui:shape.cone}} | חרוט מחודד או קטום למשפכים, רגליות ופיות. השאירו את {{ui:prop.topRadius}} על 0 לקצה חד, או העלו אותו לחלק עליון שטוח. |
| {{ui:shape.curvedCone}} | חרוט שדופנותיו מתעקלות פנימה כמו חצוצרה או החוצה כמו כיפה, בעזרת ההגדרה {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | פירמידה של 3 עד 24 פאות שבסיסה נשאר שווה-צלעות כשמשנים את {{ui:prop.sides}}. העלו את {{ui:prop.topWidth}} מעל 0 לראש שטוח. |
| {{ui:shape.trapezohedron}} | אבן חן או קוביית משחק בת 6 עד 48 פאות מעוינות, המתחילה כקובייה בת עשר פאות. האפשרויות {{ui:prop.trapezohedronTopFlat}} ו-{{ui:prop.trapezohedronBottomFlat}} קוטמות כל אחד מהקצוות. |
| {{ui:shape.gemstone}} | אבן נוי בחיתוך עגול, אמרלד, פרינסס, טיפה, מרקיז או קבושון. הפעילו את {{ui:prop.gemFlatBack}} כדי לשטח את התחתית להדבקה ולהדפסה ללא תמיכות. |
| {{ui:shape.roof}} | בלוק גג משופע המונח שטוח על בסיסו. גררו את הידית העליונה כדי לשנות את גובה הרכס בזמן שהבסיס נשאר על משטח ההדפסה. |
| {{ui:shape.roundRoof}} | חצי גליל השוכב על צידו השטוח עבור קשתות, מנהרות ומכסים מעוגלים. |
| {{ui:shape.halfSphere}} | כיפה המונחת על בסיסה השטוח לרגליות, כפתורים וכיסויים מעוגלים. |
| {{ui:shape.paraboloid}} | כיפה חלקה המצרה לקצה מעוגל, שימושית לרפלקטורים, חרטומים ורגליות. |
| {{ui:shape.head}} | דגם חלק של ראש וקסדה ללא תווי פנים לקסדות קוספליי או מעמדים. ההגדרות {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} ו-{{ui:prop.headTop}} מעצבות אותו מביצה ועד גליל. |
| {{ui:shape.egg}} | ביצה מלאה או שני חצאים חלולים להדפסה שנפרדים בהברגה, החלקה, קליק, ציר או סדק תחת {{ui:prop.eggParts}}. האפשרות {{ui:prop.eggBase}} מאפשרת לה לעמוד זקופה. |
| {{ui:shape.torus}} | טבעת עגולה או בייגלה לידיות, אטמים ולולאות. הערך {{ui:prop.torusTube}} קובע את עובי הטבעת, והאפשרות {{ui:prop.torusHollow}} הופכת אותה לצינור טבעתי חלול. |
| {{ui:shape.sector}} | פלח עוגה שטוח, קשת טבעת או חריץ מעוקל שנחתך בעזרת {{ui:prop.sectorAngle}}. הוסיפו {{ui:prop.innerDiameter}} למקטע טבעת ו-{{ui:prop.sectorEndRadius}} לעיגול הקצוות. |
| {{ui:shape.arrow}} | חץ שטוח לסימון כיוון על כפתורים, מכסים ומארזים. החליפו את {{ui:prop.arrowStyle}} בין {{ui:arrow.straight}} לבין {{ui:arrow.curved}}, או הוסיפו {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.loft}} | מעבר חלק בין שני קווי מתאר שונים, כמו מריבוע לעיגול עבור מתאמי צינורות. הגדירו {{ui:prop.loftWall}} לתעלה חלולה ו-{{ui:prop.loftSmooth}} לעקומת S. |
| {{ui:shape.tube}} | צינור ישר חלול או שרוול בחתך עגול, מרובע, משושה או מתומן. הזינו שניים מתוך {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} ו-{{ui:prop.bentTubeWall}}, והשלישי יחושב אוטומטית. |
| {{ui:shape.bentTube}} | צינור או תעלת U הבנויים מעד שנים-עשר קטעים ישרים וכיפופים עבור תעלות אוויר והעברת כבלים. לתעלת U אפשר להוסיף גם {{ui:prop.uChannelLid}}. |
| {{ui:shape.pipeFitting}} | ברך (15° עד 90°), מצמד ישר, מחבר T או מחבר Y (30° עד 60°) לשאיבה, אוורור ומתאמי צינורות, עם כל שילוב של גדלים וקצוות ({{ui:pipeFitting.connection.socket}} או {{ui:pipeFitting.connection.spigot}}). |
| {{ui:shape.vase}} | כלי עם קו מתאר מותאם, צלעות, פיתול ודוגמאות פני שטח לאגרטלים וסלסלות. הפעילו את {{ui:prop.vaseVaseMode}} להדפסה ספירלית בדופן אחת. |
| {{ui:vase.purposePot}} | עציץ עם פתחי {{ui:prop.vaseDrainHoles}} בתחתית ובנוסף {{ui:prop.vaseSaucer}} תואם, עציץ פנימי או תושבת קיר לבחירה. |
| {{ui:prop.vaseLamp}} | אהיל להדפסה ללא תמיכות בצורת חרוט, פעמון, כיפה, פנס או תוף עם מחזיק בית מנורה או בסיס מנורה. האפשרות {{ui:prop.vaseLampBulb}} בודקת אם הנורה נכנסת פנימה. |

**{{ui:library.section.holes}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.counterbore}} | שקע מדורג במצב {{ui:inspector.hole}} המטביע בורג בעל ראש גלילי (DIN 912) מתחת לפני השטח. בחרו {{ui:prop.screwHoleSize}} או הפעילו את {{ui:prop.screwHoleSlot}} למרווח כוונון. |
| {{ui:shape.countersink}} | שקע חרוטי במצב {{ui:inspector.hole}} המושיב בורג שטוח-ראש (DIN 7991) בקו אפס עם המשטח. הפעילו את {{ui:prop.screwHoleBothSides}} לשיקוע הלוח משני הצדדים. |
| {{ui:shape.teardrop}} | קדח בורג אופקי במצב {{ui:inspector.hole}} עם קצה עליון מחודד בזווית 45°, כדי שחורים אופקיים יודפסו נקי ללא צניחה וללא תמיכות. |
| {{ui:shape.port}} | פתח פאנל במצב {{ui:inspector.hole}} לחיבורי USB, HDMI, DisplayPort, RJ45, שמע, כפתורי פאנל, XT60 או D-Sub. בחרו {{ui:prop.portPreset}} והוסיפו {{ui:prop.portClearance}} כדי שהתקעים יתאימו לקירות מודפסים. |
| {{ui:shape.keyhole}} | פתח חור מנעול במצב {{ui:inspector.hole}} עבור גב החלק, כך שיתלבש על בורג או מסמר בקיר וייתלה צמוד לקיר. |
| {{ui:threadInsert.title}} | חותך חור עיוור מתאים לאום פליז בהחדרה בחום ישירות לתוך הגוף הנבחר. בחרו {{ui:threadInsert.size}} ולחצו על פאה כדי למקם אותו. |
| {{ui:magnetPocket.title}} | חותך כיס שקוע עם גומחת דבק קטנה יותר מתחתיו עבור מגנט עגול ישירות לתוך הגוף הנבחר. בחרו {{ui:magnetPocket.size}} ולחצו על פאה למיקום. |

**{{ui:library.section.connections}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.thread}} | בונה מוט הברגה, בורג, אום או הברגה פנימית במצב {{ui:inspector.hole}} במידות מטריות, אינטש, צינור או בקבוק תחת {{ui:inspector.threadRole}}. הוסיפו {{ui:prop.clearance}} כדי שהברגות מודפסות יסתובבו חלק. |
| {{ui:shape.washer}} | דיסקית שטוחה עגולה לפי תקן ISO 7089 לפיזור עומס הבורג או לשמירת מרווח בין חלקים, במידות דרך {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | דיסקית כיפתית המעניקה לבורג שטוח-ראש ישיבה נקייה על עץ או פאנלים, במידות לפי {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | כפתור הידוק ידני לבורג, אום, תותב או ציר קנוי. בחרו את צורת האחיזה החיצונית תחת {{ui:prop.turningKnobGrip}} ואת שקע החיבור תחת {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | ציר המודפס בחלק אחד בסגנון עם פין, ללא פין, חרוטי, נשלף או נצמד בקליק, עם חורי ברגים לבחירה. המרווח {{ui:prop.hingeClearance}} שומר על תנועה חופשית, ו-{{ui:prop.hingeAngle}} מציג את הקיפול. |
| {{ui:shape.foldingHandle}} | ידית נשיאה המודפסת בחלק אחד ומתקפלת שטוחה אל הקיר או לתוך מגש שקוע תחת {{ui:foldingHandle.mount}}. ההגדרה {{ui:foldingHandle.play}} קובעת עד כמה קל לשחרר את הציר. |
| {{ui:shape.dovetail}} | מחבר זנב-יונה מחליק הנועל שני חלקים יחד לאורך כיוון אחד. שכפלו אותו בתור {{ui:inspector.hole}} עם המרווח {{ui:prop.dovetailClearance}} כדי לחתוך את החריץ התואם. |
| {{ui:shape.pipeClamp}} | חבק המחזיק צינור או כבל אחד או שניים. החליפו את {{ui:pipeClamp.parts}} בין {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} ו-{{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.screwBoss}} | עמוד עגול עם חור בורג בעל פאזה עבור תותבי חום או ברגים קודחים בתוך מארזים. בחרו {{ui:prop.screwBossFastener}} והוסיפו {{ui:prop.screwBossGussets}} לתמיכה בעמודים גבוהים. |
| {{ui:shape.snapFit}} | תפס קפיצי עם תושבת תואמת כדי שמכסים ייסגרו בקליק ללא ברגים. בחרו {{ui:prop.snapFitPart}} כדי למקם את שני החצאים או אחד מהם, והשתמשו באפשרות {{ui:prop.snapFitRetainAngle}} לאחיזה קבועה או ניתנת לפתיחה. |
| {{ui:shape.latch}} | סוגר חיצוני לקופסה המורכב משני פינים על הקיר ותפס קליק. בחרו {{ui:prop.snapFitPart}} לשניהם יחד או לפינים ולתפס בנפרד, והתאימו את תפר המכסה בעזרת {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | צלע חיזוק ישרה או משולש פינתי המחזקים דפנות ותחתיות דקות. הפעילו את {{ui:prop.ribFoot}} לבסיס רחב יותר נגד עיוות בהדפסה. |
| {{ui:shape.panelScale}} | שנתות ומספרים זקופים לפאנלים קדמיים בסגנון {{ui:panelScale.type.dial}} או {{ui:panelScale.type.linear}} תחת {{ui:panelScale.type}}. עברו ל-{{ui:inspector.hole}} לשקוע והשתמשו ב-{{ui:panelScale.addShaftHole}} או {{ui:panelScale.addSliderSlot}} לפתח מתאים. |
| {{ui:shape.tyre}} | A tyre for model cars, trucks and tractors. Pick a {{ui:wheel.preset}}, or type a real {{ui:wheel.designation}} and a {{ui:wheel.scale}}, then set the cross-section, the {{ui:tyre.tread}} and the {{ui:tyre.text}}. {{ui:wheel.addRim}} lays the rim that fits into it. |
| {{ui:shape.rim}} | The rim for a tyre of the same sizes, with spokes or a disc under {{ui:rim.style}}, a hub with {{ui:rim.bolts}} and {{ui:rim.cap}}, and an {{ui:rim.axle}} for a round, D-shaped, square or hexagon axle. {{ui:wheel.addTyre}} lays the tyre that fits onto it. |

**{{ui:library.section.mechanics}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.spring}} | קפיץ סלילי, גלי שטוח או ספירלי בסגנון שעון לחלקים מודפסים גמישים, לבחירה תחת {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | יוצר גלגלי שיניים ישרים, לולייניים, אדרת, קוניים, פנימיים, פס שיניים, חילזון, גלגל חילזון ומחגר תחת {{ui:inspector.gearType}}. גלגלים משתלבים חייבים להשתמש באותו {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | ממקם בורג חילזון וגלגל חילזון קעור תואם שכבר מיושרים ומשתלבים להנעות קומפקטיות בזווית ישרה עם יחס הפחתה גבוה. |
| {{ui:shape.hirth}} | דיסקית צימוד משוננת הננעלת עם עותק הפוך של עצמה בזוויות קבועות. העבירו את {{ui:prop.hirthProfile}} למצב {{ui:hirth.profileSaw}} עבור מחגר חד-כיווני. |
| {{ui:shape.pulley}} | גלגלת לרצועת תזמון GT2 או רצועת V עם שוליים, טבור וקדח לציר מנוע או מסב. בחרו את סוג הרצועה תחת {{ui:prop.pulleyGroove}} והוסיפו תושבת מסב תחת {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | גלגלת מחורצת עם תעלה עגולה ושוליים צדדיים עבור חבלים, מיתרים וכבלים, עם אפשרות לתוספת {{ui:prop.pulleyBearing}}. |
| {{ui:shape.bearing}} | מסב החלקה המודפס בחלק אחד משתי טבעות כלואות ומסתובב ללא תמיכות. בחרו {{ui:prop.bearingPreset}} כמו 608 וכווננו את {{ui:prop.bearingClearance}} למדפסת שלכם. |

**{{ui:library.section.machineParts}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.stepperMotor}} | תבנית במידות אמיתיות של מנוע צעד NEMA 17 לתכנון תושבות ומארזים. הפכו אותה למצב {{ui:inspector.hole}} עם {{ui:stepperMotor.clearance}} ו-{{ui:stepperMotor.pilotReach}} לחיתוך אוטומטי של פתחי המנוע. |
| {{ui:shape.linearRail}} | מסילת MGN9 או MGN12 בגודל אמיתי עם העגלה שלה, לתכנון מדפסות ומכונות אחרות. גררו את העגלה לאורך המסילה, והפכו כל אחת מהן ל{{ui:inspector.hole}} כדי לחתוך את המקום ואת חורי הברגים שלה. |

**{{ui:library.section.systems}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.gridfinity}} | קופסאות, מגשים ולוחות בסיס מודולריים של Gridfinity על רשת 42 מ"מ, עם מחיצות, תוויות, מגרעת לאצבע ושפת הערמה, לבחירה תחת {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | מגש ארגונית מותאם אישית עם שקעים המסומנים סביב כלים מתוך תמונה או קובץ SVG, מוכן למגירה או לבסיס {{ui:toolInsert.base.gridfinity}}. |
| {{ui:shape.sbcBoard}} | תבניות במידות אמיתיות ללוחות Raspberry Pi, ESP32, Arduino ולוחות דומים לבניית מארזים סביבם. במצב {{ui:inspector.hole}} עם {{ui:sbcBoard.reach}}, החיבורים חותכים ישירות דרך דופן המארז. |
| {{ui:shape.fan}} | תבניות במידות אמיתיות למפוחים רדיאליים ומאווררים ציריים (כגון 5015 או 4010) לתעלות אוויר ותושבות. הגדירו במצב {{ui:inspector.hole}} עם {{ui:fan.inletReach}} ו-{{ui:fan.outletReach}} לחיתוך פתחי אוויר וברגים. |
| {{ui:shape.vesaPlate}} | לוח הרכבה שטוח עם פריסת ארבעת החורים של VESA בגודל 75 × 75 מ"מ או 100 × 100 מ"מ למסכים ומיני-מחשבים, לבחירה תחת {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | שרשרת גרירה המודפסת בחלק אחד ומגולגלת בספירלה להולכת כבלים נעים, עם קצוות הרכבה לבחירה. בחרו {{ui:energyChain.size}} וכווננו את {{ui:energyChain.pinPlay}} לתנועה חופשית של החוליות. |
| {{ui:shape.marbleTrack}} | קטעי מסלול ישרים, מעוקלים או ספירליים למסלולי גולות ומכוניות צעצוע קטנות, עם חורי פין ליישור המותאמים לחוט פילמנט. |

**{{ui:library.section.wallSystem}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.skadis}} | לוחית תלייה ללוח מחורר עם חריצי 5 × 15 מ"מ ברשת 40 מ"מ, חלקה או עם וו J, זרוע כפולה, מזלג, מדף או פינים תחת {{ui:prop.skadisHookStyle}}. הנעילה {{ui:prop.skadisSnapLock}} מונעת ממנה להישלף כלפי מעלה. |
| {{ui:shape.skadisBin}} | קופסה פתוחה מלמעלה ללוח מחורר עם ווים אחוריים, מחזיק תווית אופציונלי, חריצי אחיזה ומחיצות. הפעילו את {{ui:prop.skadisSnapLock}} כדי שתישאר יציבה כששולחים יד פנימה. |
| {{ui:shape.skadisCup}} | כוס עגולה או אובלית ללוח מחורר עם ווים אחוריים לעטים, כלים או תרסיסים. הגדירו 0 עבור {{ui:prop.skadisFloor}} כדי להפוך אותה למחזיק טבעת פתוח. |
| {{ui:shape.skadisBoard}} | לוח מחורר להדפסה עם חריצי 5 × 15 מ"מ ברשת 40 מ"מ, מרווחי קיר ודוגמאות הקלת משקל. השתמשו באפשרות {{ui:prop.skadisSplit}} כשהלוח גדול ממשטח ההדפסה. |
| {{ui:shape.skadisRail}} | לוחית אחורית עם חריצי מפתח אנכיים ברשת 25 מ"מ המחליקה על פיני קיר עגולים או מתומנים, לבחירה תחת {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | פין קיר עגול בודד בקוטר 20 מ"מ עם חור בורג שקוע המתאים אל {{ui:shape.skadisRail}}. הבריגו אותו לקיר או ללוח לתליית אביזרים. |
| {{ui:shape.skadisOpenGrid}} | אריח קיר מודולרי openGrid ברשת תאים של 28 מ"מ עם כיסי חיבור בקצוות. בחרו {{ui:skadis.openGridFull}} או {{ui:skadis.openGridLite}} תחת {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | תפס קדמי שטוח הנכנס בקליק לתא openGrid בגודל 28 מ"מ כדי שתוכלו לקבץ אליו את המחזיק שלכם. התאימו ללוח תחת {{ui:prop.skadisOpenGridType}} עם {{ui:skadis.openGridSnapFull}} או {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | תפס דו-צדדי הנכנס בקליק לכיסי הקצה של שני לוחות openGrid שכנים ונועל אותם קצה לקצה. |
| {{ui:shape.skadisTClip}} | מחבר לוח מחורר בסיבוב רבע מעגל הננעל דרך {{ui:shape.skadisTClipSeat}} לתוך חריץ 5 × 15 מ"מ ללא תמיכות. בחרו {{ui:skadis.tClipStandard}} או {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | השקע התואם שמחזיק את {{ui:shape.skadisTClip}} בחלק שלכם. הפעילו את {{ui:prop.tClipSeatHole}} והגדירו {{ui:prop.tClipSeatWall}} כדי שבקיבוץ יחתך אוטומטית חור ההרכבה העגול. |
| {{ui:shape.skadisJoiner}} | לוחית אחורית שטוחה עם פינים המגשרת על החיבור מאחורי שני לוחות מחוררים ושומרת על רשת החריצים של 40 מ"מ מיושרת. |
| {{ui:shape.skadisEdgeJoiner}} | תפס C דק המחליק על השפה החיצונית במקום שבו נפגשים שני לוחות מחוררים מבלי לחסום אף חריץ. |
| {{ui:shape.skadisSnapPeg}} | פין בודד ללוח מחורר עם קפיץ עליון מובנה הננעל בקליק בחריץ 5 × 15 מ"מ ונשאר במקומו כשמרימים ממנו חפצים. |
| {{ui:shape.frenchCleat}} | זוג פסי קיר משופעים המשתלבים זה בזה כדי שפריטים כבדים יתלו בביטחה ויישלפו ישר כלפי מעלה. בחרו את שני הפסים או חצי אחד תחת {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | מחבר פרופיל U המחבר לוחות עץ או לוחות מודפסים ליחידת מדפים בצורת פינה, T, צלב, ישר או פינה תלת-ממדית תחת {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.text}} | כיתוב תלת-ממדי בגופנים מובנים או בגופנים שלכם. הפעילו את {{ui:prop.textCurved}} לקשת מעגלית או את {{ui:prop.textPath}} להצמדת הטקסט לאורך עקומה חופשית. |
| {{ui:shape.braille}} | נקודות ברייל מישושיות מובלטות במידות תקן ISO 17049 עבור תוויות ושלטים. הקלידו את הטקסט ובחרו את התרגום תחת {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | מחזיק מפתחות או תג מזוודה מוכן עם טקסט מובלט, מסגרת ולולאה בשכבות צבע להדפסה. הפעילו את {{ui:nameTag.flush}} כדי להדפיס את כל הצבעים שטוחים עם הפנים כלפי מטה. |
| {{ui:shape.iconTag}} | תג או מדבקה להדפסה מתוך סמל ה-SVG, ה-PNG או ה-JPG שלכם בשכבות צבעוניות, עם אפשרות להגדיר כמות למילוי משטח ההדפסה. |
| {{ui:shape.qrCode}} | קוד QR תלת-ממדי לקישורים, התחברות ל-Wi-Fi או כרטיסי ביקור, מוכן להדפסה בשני צבעים. בחרו קוד בלבד, מובלט או חרוט תחת {{ui:qrCode.style}}. |

**{{ui:library.section.decorative}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.star}} | כוכב מרובה קודקודים לקישוטים, חותמות וחיתוכים. שנו את {{ui:prop.starPoints}} ו-{{ui:prop.starInnerSize}} כדי לעבור מקרניים חדות לתג מלא. |
| {{ui:shape.heart}} | לב תלת-ממדי למתנות, תליונים ושיבוצים. ההגדרה {{ui:prop.heartTipFillet}} מרככת את השפיץ התחתון החד, והכלי {{ui:editor.tool.cookieCutter}} הופך אותו לחותכן עוגיות. |
| {{ui:shape.crescent}} | סהר לתכשיטים, תליונים ושיבוצים. הערך {{ui:prop.crescentThickness}} הופך את הקשת לדקה או מלאה, ו-{{ui:prop.crescentTipFillet}} מעגל את שני הקצוות המחודדים. |
| {{ui:shape.knurl}} | גליל אחיזה עגול עם חריצים ישרים, מוצלבים או עגולים רכים לכפתורים וידיות כלים, לבחירה תחת {{ui:prop.knurlPattern}}. |
| {{ui:shape.patties}} | לוחית מלאה בחורים חוזרים או צורות מובלטות (חלת דבש, רשת, פסים, לבבות) לשבלונות, סורגים וחותמות. בחרו {{ui:prop.pattiesPattern}} ו-{{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | מסגרת להדפסה עם מגרעת אחורית, לוח אחורי, מעמד או מתלה קיר עבור תמונות וליתופאנים. |

**{{ui:library.section.helpers}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:shape.ruler}} | סרגל מדידה חי המציג ומשנה את מידות הצורות הנוגעות בו ישירות בתצוגה ואינו מיוצא לעולם. העמידו אותו זקוף למדידת גבהים. |

**{{ui:library.section.architecture}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:archPart.cat.cottage}} | דלתות קוטג' אנגליות, חלונות ויטראז' מעוינים, דלתות אורווה חצויות, קוקיות גג מקושתות וארובות אבן לבתי דגם בקנה מידה של רכבות דגם. |
| {{ui:archPart.cat.klinker_stadthaus}} | חלונות בתי לבנים עירוניים, שערי כרכרות, חזיתות חנויות, קשתות לבנים וכיסויי קיר לדגמים. האפשרות {{ui:archPart.addCutout}} מוסיפה את פתח הקיר התואם. |
| {{ui:archPart.cat.viktorianisch}} | חלונות קשת כפולה ויקטוריאניים, חלונות הזזה אנכית, חזיתות חנויות אנגליות, ארקדות וחלונות מפרץ בולטים למבני דגם היסטוריים. |
| {{ui:archPart.cat.industrie}} | חלונות מפעל מברזל יצוק, שערי מפעלים, דלתות הזזה, צוהרי גג מסור וארובות חלולות לדגמי תעשייה. האפשרות {{ui:archPart.addCutout}} מוסיפה את פתח הקיר התואם. |
| {{ui:archPart.cat.western}} | דלתות מתנדנדות של סאלון, חזיתות מערב פרוע מדומות, דלתות מרפסת עם גגון וחלונות עם גמלון לדיורמות מערבון. |
| {{ui:archPart.cat.gotik}} | חלונות מחודדים גותיים עם תחרת אבן, זוגות חלונות צרים, חלונות רוזטה, שערים עם גמלון, חרכי ירי וגרגוילים לטירות וכנסיות. |
| {{ui:archPart.cat.schilder}} | זרועות תלייה היסטוריות של פונדקים, שלטי אבירים, שלטי גרדום מהמערב הפרוע ושלטי חנויות עם טקסט משלכם. הפעילו את {{ui:archPart.textBothSides}} לשלטים תלויים. |
| {{ui:archPart.cat.klassisch}} | חלונות קשת אירופיים קלאסיים, חלונות עם תריסים ואדניות, חלונות עגולים, דלתות משובצות, דלתות אסם וחלונות מפרץ. האפשרות {{ui:archPart.addCutout}} מוסיפה את פתח הקיר התואם. |
| {{ui:archPart.cat.dach}} | קוקיות גג דו-שיפועיות, משולשות, חביתיות וחד-שיפועיות יחד עם ארובה חלולה המונחות ישירות על גגות משופעים. התאימו את שיפוע הגג בעזרת {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | גג שלם לבית דגם בסגנון דו-שיפועי, ארבע-שיפועי, חצי-שיפועי, גמברל, מנסארד או חד-שיפועי תחת {{ui:houseRoof.type}}, המתוכנן להדפסה שטוחה ללא תמיכות. |
| {{ui:shape.corrugatedSheet}} | לוחות גג וחיפוי מתכת גליים בצורת גל, טרפז, צלע, R-panel, Ag-panel או תפר עומד תחת {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | מסגרת חלון רשת שטוחה עם שמשות במרווחים שווים הנמדדות במילימטרים לבנייני דגם. |
| {{ui:shape.cagedLadder}} | סולם קבוע אנכי לממגורות דגם, מכלים וקירות תעשייה, עם תוספת כלוב הגנה {{ui:cagedLadder.cage}} לבחירה. |
| {{ui:shape.entryStairs}} | גרם מדרגות כניסה קצר לבנייני דגם עם משטח עליון ומעקות לבחירה, בסגנון בטון יצוק או עץ פתוח תחת {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | רציף מעבר תעשייתי עם מעקות נשלטים לכל קצה ופתחי סולם לבחירה, בסגנון תבליט או סורג מוטות פתוח תחת {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | חלקי תורן אנטנה שמתאימים זה על זה: מקטע סבכה, ראש עם שרוול לצינור, לוח בסיס ולוח עליון. |

**{{ui:library.section.bricks}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:brick.entry.plate}} | לוחית הרכבה שטוחה בגובה לוחית אחת (3.2 מ"מ) עם בליטות למעלה וצינורות אחיזה למטה לרצפות ושכבות דקות. |
| {{ui:brick.entry.tile}} | אריח הרכבה חלק בגובה לוחית אחת ללא בליטות עליונות לרצפות גימור, משטחים עליונים וקצוות נקיים. |
| {{ui:brick.entry.jumper}} | לוחית הסטה שטוחה שהבליטות העליונות שלה ממוקמות בדיוק בין נקודות הרשת כדי שקוביות עליונות יזוזו בחצי בליטה. |
| {{ui:brick.entry.corner}} | לוחית פינה בצורת L המובילה קירות וגימורים בצורה נקייה סביב פינות של 90°. |
| {{ui:brick.entry.baseplate}} | לוח בסיס שטוח גדול של 16 × 16 בליטות עם תחתית מלאה המונחת ישירות על שולחן. |
| {{ui:shape.brick}} | לבנת הרכבה תקנית בגובה 3 לוחיות (9.6 מ"מ) על רשת בליטות של 8 מ"מ. כווננו את {{ui:brick.play}} כדי שלבנים מודפסות יתפסו בדיוק במידה הנכונה במדפסת שלכם. |
| {{ui:brick.entry.slope}} | לבנת שיפוע גג קלאסית בזווית 45° עם שורת בליטות עליונה אחת לגגות משופעים וגימורים אלכסוניים. |
| {{ui:brick.entry.slopeFlat}} | לבנת שיפוע מתונה בזווית נמוכה לגגות שטוחים, רמפות ומכסי מנוע של כלי רכב. |
| {{ui:brick.entry.slopeSteep}} | לבנת שיפוע תלולה וגבוהה בגובה 6 לוחיות לגמלונים חדים, מגדלים וקירות תלולים. |
| {{ui:brick.entry.slopeInverted}} | לבנת שיפוע הפוכה שדופנה האלכסונית משתפלת פנימה מלמטה עבור בליטות תלויות, קשתות וגופי ספינות. |
| {{ui:brick.entry.ridge}} | לבנת רכס דו-צדדית משופעת המכסה את השיא שבו נפגשים שני שיפועי גג. |
| {{ui:brick.entry.round}} | לבנה עגולה גלילית בגובה 3 לוחיות לעמודים, מגדלים ומכלים. |
| {{ui:brick.entry.roundPlate}} | לוחית עגולה דקה בגובה לוחית אחת לפנסים, כפתורים ושכבות עגולות. |
| {{ui:brick.entry.cone}} | לבנת חרוט עגולה מחודדת עם בליטה עליונה לצריחים, טילים, ארובות וחרטומים. |
| {{ui:brick.entry.arch}} | לבנת קשת עם פתח מעוגל מתחתיה לגשרים, שערים וארקדות. |
| {{ui:brick.entry.steps}} | לבנת מדרגות העולה בשורת בליטות אחת בכל צעד לאחור עבור גרמי מדרגות מיניאטוריים. |
| {{ui:brick.entry.gutter}} | לבנת תעלה ללא בליטות עם חריץ אורכי בחלקה העליון למרזבי גג, מסילות או הובלת כבלים. |
| {{ui:brick.type.figure}} | דמות לבנים מיניאטורית בחלק אחד העומדת על שתי בליטות עם אף המסמן את החזית. שנו את {{ui:brick.plates}} ליצירת ילד או מבוגר. |
| {{ui:brick.type.movingFigure}} | דמות לבנים בארבעה חלקים הפרושה שטוח להדפסה כך שראשה מסתובב וזרועותיה נעות לאחר ההרכבה. כווננו את {{ui:brick.play}} כדי שמפרקי הקליק יהיו הדוקים או משוחררים יותר. |
| {{ui:brick.entry.pinHole}} | לבנת קורה עם חורי פין עגולים אופקיים לאורך צידה עבור צירים ופיני חיבור. |
| {{ui:brick.entry.large}} | לבנת הרכבה בקנה מידה כפול (מרווח בליטות 16 מ"מ) לבלוקים גדולים שקל לאחוז ובנייה חסונה. |
| {{ui:brick.entry.mini}} | מיני-לבנת הרכבה בחצי קנה מידה (מרווח בליטות 4 מ"מ) למיקרו-דגמים קומפקטיים ופרטים עדינים. |

**{{ui:library.section.bricksBuild}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:brick.entry.window}} | מסגרת חלון גבוהה ברוחב 4 בליטות (בגובה 9 לוחיות) הננעלת ישירות לתוך קירות לבנים. |
| {{ui:brick.entry.windowWide}} | מסגרת חלון רחבה של 6 בליטות (בגובה 6 לוחיות) לחזיתות בתים רחבות וחלונות ראווה. |
| {{ui:brick.entry.door}} | מסגרת דלת בגובה מלא וברוחב 4 בליטות (בגובה 18 לוחיות) המותאמת למעבר של דמויות לבנים. |
| {{ui:brick.entry.fence}} | גדר שלבים ברוחב 4 בליטות (בגובה 3 לוחיות) למעקות, חצרות ומרפסות. |

**{{ui:library.section.bricksMotion}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:brick.entry.gear}} | גלגל שיניים קטן בגודל 2 בליטות (16 שיניים) עם חור ציר צלב המשתלב על רשת הבליטות. השתמשו באפשרות {{ui:prop.boreRotation}} ליישור השיניים על הציר. |
| {{ui:brick.entry.gearMedium}} | גלגל שיניים בינוני בגודל 3 בליטות (24 שיניים) עם חור ציר צלב; שניים כאלה משתלבים נקי במרחק 3 בליטות. |
| {{ui:brick.entry.gearLarge}} | גלגל שיניים גדול בגודל 5 בליטות (40 שיניים) עם חור ציר צלב להנעות לבנים איטיות ועתירות מומנט. |
| {{ui:brick.entry.wheel}} | גלגל לבנים בגודל 3 בליטות עם חור ציר צלב לכלי רכב וגלגלות, המעוצב להדפסה שטוחה. |
| {{ui:brick.entry.axleHole}} | לוחית הרכבה 2 × 2 עם חור ציר אנכי במרכז בין ארבע בליטות כך שצירים עוברים ישר כלפי מטה. |

**{{ui:library.section.bricksHinge}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:brick.entry.hinge}} | לוחית ציר קומפקטית 1 × 2; הדפיסו שתיים, סובבו אחת והשחילו חתיכת פילמנט 1.75 מ"מ כפין. |
| {{ui:brick.entry.hingeWide}} | לוחית ציר רחבה יותר 2 × 4 למכסים כבדים יותר, רמפות וקירות מתקפלים, המחוברת בפין פילמנט 1.75 מ"מ. |

**{{ui:library.section.bricksAdapter}}**

| צורה | למה היא משמשת |
| --- | --- |
| {{ui:brick.type.studHoles}} | רשת של שקעי חורי בליטה לקיבוץ עם כל תחתית שטוחה, כדי שהצורה שלכם תיתפס בקליק על לבנים. |
| {{ui:brick.type.undersideHole}} | חותכת בצעד אחד את כל החלק התחתון החלול עם צינורות האחיזה של לוחית הרכבה לתוך הצורה שלכם. |
| {{ui:brick.type.looseStuds}} | רשת של בליטות חופשיות ללא לוח בסיס להצבה וקיבוץ על כל חלק עליון שטוח, כדי שלבנים יתפסו מעל. |

## ההגדרות של הצורה

ברגע שצורה נבחרת, ההגדרות שלה מופיעות מימין. למעלה השם; העיפרון לידו ({{ui:outliner.rename}}) מאפשר להקליד שם חדש. [[Enter]] שומר אותו, [[Esc]] מבטל, ושם ריק מחזיר את שם ברירת המחדל של הצורה. עוד ימינה, המנעול נועל את הצורה מפני הזזה בטעות והעין מסתירה אותה. החץ בקצה השמאלי מקפל את ההגדרות עד סרגל הכותרת שלהן. הכרטיסים שמתחת נפתחים ונסגרים בלחיצה על הכותרת שלהם ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} והכרטיסים של הצורות המיוחדות); layerling זוכר אילו השארתם פתוחים, לצורה הבאה ולביקור הבא.

ההגדרות מעוגנות בקצה הימני. אם הן מסתירות משהו שאתם רוצים לראות, גררו אותן בסרגל הכותרת והן צפות במקום שבו שחררתם אותן; הן נשארות שם גם לצורה הבאה. החזירו אותן לפינה הימנית העליונה, או לחצו פעמיים על סרגל הכותרת, והן מתעגנות שוב. כל עוד הן צפות או מקופלות, צעד ההצמדה עובר מתחתית ההגדרות לפינה הימנית התחתונה של מישור העבודה.

![ההגדרות של גליל: גוף או חור, קוטר וגובה כמספר וכמחוון.](shot:editor-overview)

- **{{ui:inspector.solid}} או {{ui:inspector.hole}}:** גוף נשאר, חור מוריד חומר. לחיצה על {{ui:inspector.solid}} פותחת את הצבעים; צבעים משלכם שמערבבים שם ממתינים אחר כך תחת {{ui:inspector.recentColors}}, שמונה האחרונים. עוד ב-[גופים וחורים](chapter:solids-and-holes). הסיכה בשורה {{ui:inspector.keptColors}} שומרת את הצבע שבחרתם לצמיתות: הוא עומד בשורה משלו, צבעים חדשים לעולם לא דוחקים אותו החוצה, והסיכה עצמה משחררת אותו שוב; עד 21 צבעים נשמרים בדפדפן הזה.
- **{{ui:inspector.transparent}}:** מאפשר לראות דרך הגוף, למשל כדי לזהות צורה שמאחוריו.
- **{{ui:inspector.finish}}:** בתחתית הצבעים, לדגמי הדגמה: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}} או {{ui:finish.stone}}. הצבע נשאר שלכם, כך שמתכת אפורה נראית כמו פלדה ומתכת זהובה כמו פליז; עץ מצייר טבעות שנתיות לאורך, אבן גרגר מנומר עם עורקים. מתחתיהם, {{ui:inspector.finishPresets}} כמו {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} או {{ui:finishPreset.oak}} קובעים את המראה ואת הצבע המתאים בלחיצה אחת. {{ui:finish.standard}} מסיר את המראה. זה רק לתצוגה, כמו {{ui:inspector.transparent}}: ההדפסה, הצבע בקובץ וכל הייצואים נשארים כפי שהם.
- **{{ui:inspector.multicolor}}:** לקבוצה או לחבילה; [[Shift]]+[[M]] מחליף אותו. כשהוא דלוק, כל חלק בקבוצה מוצג בצבע משלו, גם בקבוצה שנחתכה עם חורים לגוף אחד (הדפנות שהחור משאיר לוקחות את צבע הגוף שנחתך בו). במקום ששני חלקים של קבוצה שוכבים זה על זה בצמידות, החלק הגבוה יותר ברשימת העצמים נותן לחפיפה את צבעו; בחבילה נראה שם החלק הקטן יותר. בחירת צבע לקבוצה מכבה אותו וצובעת את כל הקבוצה; החלקים שומרים את צבעיהם מתחת, ולכן הדלקה מחדש מחזירה אותם. בחבילה הוא דלוק מלכתחילה, וכשהוא כבוי החבילה מוצגת ומיוצאת בצבע אחד. קבוצה של גופים בלבד שיוצרים מתחילה כשהוא כבוי ומוצגת כגוף אחד; קבוצות שנוצרו קודם ממשיכות להציג את צבעי החלקים שלהן. אחרי שהדלקתם אותו לקבוצה אחת, הקבוצות שתיצרו אחר כך מתחילות כשהוא דלוק, עד שתכבו אותו שוב לקבוצה; הדפדפן זוכר זאת. בייצוא 3MF כל חלק שומר את צבעו, כך שהסלייסר יכול למפות את החלקים לפילמנטים; OBJ נושא את הצבעים על הנקודות שלו, ולכן הגבול בין שני צבעים מחוספס מעט יותר שם. מתחת למתג, {{ui:inspector.partColors}} מונה את החלקים המוצקים של הקבוצה או החבילה (עם יותר מ-12 אין רשימה; חורים לא נכללים, ולקבוצה שנחתכה לרשת אחת אין כאלה), כל אחד עם דוגמית צבע: בחירה אחת צובעת מחדש את החלק הזה בלבד, בלי לפתוח את הקבוצה, והיא צעד ביטול אחד. {{ui:editor.tool.bundle}} בכמה צבעים שמקבצים עם גופים מיובאים או עם חורים שומר על הצבעים: הקבוצה מתחילה כשהמתג דולק. כך גם קבוצה שיש בה גוף צבוע.
- **{{ui:inspector.properties}}:** המידות וכל מה ששייך לצורה הזאת. בגליל הקוטר, הגובה ומספר הצלעות. בצינור עגול או בטבעת {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (לתותב על ציר בגודל ידוע) ועובי הדופן: כל שניים נותנים את השלישי, בכל סדר שתקלידו. זה שהקלדתם אחרון נשאר והשלישי מתעדכן: דופן של 1 מ"מ, ואז קוטר חיצוני של 30 מ"מ, נותנים קוטר פנימי של 28 מ"מ. כל עוד לא הקלדתם אף אחד מהם, הקוטר החיצוני שומר על החלל הפנימי ומשנה את הדופן, הקוטר הפנימי שומר על החיצוני ומשנה את הדופן, וחלל רחב מהצינור גורם לקוטר החיצוני לגדול בעובי הדופן. אורך הצינור הוא הגובה שלו. לצינור שאינו עגול, אחרי שמשכתם אחת מצלעותיו, יש הצלעות אורך ורוחב במקום קוטר חיצוני אחד; שם הדופן נשארת כשמשנים את הרוחב. תחת {{ui:prop.bentTubeProfile}} ו-{{ui:prop.bentTubeInnerProfile}} צינור ישר מקבל גם {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} או {{ui:bentTube.profileOctagon}} מבחוץ או מבפנים (נמדד בין פאות מקבילות), או {{ui:bentTube.innerNone}} למוט מלא, בדיוק כמו {{ui:shape.bentTube}}. גם שם, מידה פנימית רחבה מהצינור מגדילה אותו לפי עובי הדופן. בגלגל שיניים השיניים, בקפיץ הכריכות. לערך שהזזתם מברירת המחדל שלו יש חץ קטן ליד שמו: לחיצה מחזירה רק את הערך הזה, יהיה אשר יהיה מה שעשיתם מאז, בניגוד לביטול פעולה. לחיצה כפולה על מחוון עושה אותו דבר, כאן ובמחוונים של הגדרות סביבת העבודה. כשגוררים בעכבר, מחוון של אורך נצמד לצעד ההצמדה, כך שגובה יוצא במילימטרים שלמים (לא כשהרשת כבויה ולא במחוונים קצרים); ערך שהוקלד וחיצי המקלדת על המחוון נשארים מדויקים. {{ui:inspector.saveDefaults}} בתחתית הופך את הערכים הנוכחיים לערכי ההתחלה של סוג הצורה הזה (כמו {{ui:workspace.shapeDefaults}} בהגדרות), ו-{{ui:inspector.resetDefaults}} חוזר לערכים של האפליקציה. עם {{ui:prop.tubeBoreHole}} החלל הפנימי נחשב לחור ברגע שהצינור מקובץ: אז הוא חותך גם את הדופן של מה שהצינור מקובץ איתו, כך ששני צינורות בחיבור T נפתחים זה לתוך זה. לצינור מכופף עם פתח יש אותו מתג. בצינור עגול עם פתח עגול, {{ui:prop.bellEnd}} מרחיב קצה אחד או את שניהם לשקע חיבור לצינור נוסף באותו קוטר חיצוני, עם {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (מתחיל מהמרווח המדוד של המדפסת) וחרוט עצירה של 45° בפנים. הדפסה כשהשקע כלפי מטה על משטח הבנייה אינה דורשת תמיכות בזכות חרוט ה-45° הפנימי, וגם שקע למעלה מודפס היטב; הדפס תחילה קטע קצר לבדיקת ההתאמה, וזכור שחיבורים מודפסים אינם מובטחים כאטומים לאוויר.
- **{{ui:inspector.makeEllipse}}:** רק בגליל. גליל תמיד עגול: יש לו קוטר אחד, וכל ידית משנה את שני הצדדים יחד. לצורה סגלגלה, לחצו כאן והוא הופך ל-{{ui:shape.ellipse}} - אותו גוף, שאת אורכו ורוחבו קובעים אז בנפרד. גליל עם שיפוע, עיגול פינה או דופן, כזה שנעטף, נחתך לפרוסה או קובץ, או כזה שכבר הפך לרשת, אי אפשר לשנות כך; לאלה קחו את ה-{{ui:shape.ellipse}} מההתחלה.
- **{{ui:inspector.taper}}:** גדלים שונים למעלה ולמטה, למשל לשיפוע או למשפך. כש-{{ui:inspector.keepProportions}} דלוק, האורך והרוחב של אותו קצה משתנים יחד ביחס שיש להם, כך שחלק עליון מרובע נשאר מרובע; העליון והתחתון נשארים נפרדים. בקבוצה הערכים חלים על כל החלקים יחד; {{ui:group.edit}} מציג את הערכים של חלק בודד.
- **{{ui:inspector.twist}}:** מפתל את החלק העליון ביחס לתחתון או מזיז אותו הצידה. כך מקבלים עמודים מפותלים ומגדלים נטויים. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** מוריד את החלק העליון לעבר קצה אחד. {{ui:prop.slopeSide}} בוחר את הקצה, {{ui:prop.slopeEnd}} או {{ui:prop.slopeAngle}} כמה נמוך הוא יורד, ו-{{ui:prop.slopeCurve}} אם החלק העליון עובר ישר (0), בולט כלפי מעלה (מעל 0) או שוקע (מתחת ל-0). הקצה השני שומר על גובה הגוף, אלא אם {{ui:prop.slopeFrom}} מוגדר ל-{{ui:slope.from.middle}}: אז שני הקצוות יורדים באופן אחיד מהאמצע. {{ui:prop.sideDrop}} מנמיך את שני הצדדים הארוכים, והאמצע שומר על גובהו. אחרי שהוא נקבע, נקודה כתומה יושבת על החלק העליון של הקצה הנמוך; גררו אותה למעלה ולמטה כמו את הגובה. כך מקבלים גג שגובהו יורד לאורכו, רמפה או קצה צינור משופע.
- **{{ui:inspector.narrow}}:** במבט מלמעלה, מכניס את שני הצדדים הארוכים באופן אחיד לעבר קצה אחד, כך שהקצה הזה נשאר באמצע. {{ui:prop.narrowSide}} בוחר את הקצה, {{ui:prop.narrowEnd}} את רוחבו (0 יוצר חוד), {{ui:prop.narrowStart}} היכן לאורך האורך מתחיל הצמצום (0% בקצה הרחב, 50% באמצע), ו-{{ui:prop.slopeCurve}} אם הצדדים עוברים ישר (0), בולטים החוצה כמו חרטום סירה (מעל 0) או נמשכים פנימה (מתחת ל-0). הנקודה הכתומה שלו יושבת בצד הקצה הצר ונעה לרוחב. יחד עם {{ui:inspector.slope}} הוא יוצר חרטום או רכס שיורד ונכנס פנימה בבת אחת.

![שתי קופסאות: הצד העליון של הכחולה יורד קדימה, והכתומה הולכת וצרה לעבר שני הקצוות.](shot:slope-and-narrow)

![קבוצה של גוש כתום, יתד כחולה וחור, חתוכה לגוף אחד. כש-רב-צבעי דלוק, היתד נשארת כחולה, הגוש כתום, ודפנות החור לוקחות את צבע הגוש.](shot:group-multicolor)

צמצום ופיתול עובדים על רוב הצורות הבסיסיות. צורות ייעודיות כגון גלגל השיניים, ההברגה, הקפיץ, Gridfinity, הציר, הפירמידה, הצינור המכופף, ה-teardrop, פתח השקע, חותכי ראשי הברגים, האגרטל, ה-loft, תג השם והסרגל משמיטות אותם: יש להם מידות קבועות משלהם או, כמו לפירמידה, חלק עליון משלהם כבר.

![חרוט ששינו את רדיוס החלק העליון והגובה שלו: חץ קטן ליד כל אחד מחזיר את הערך, ושני הלחצנים בתחתית שומרים או מאפסים את ערכי ברירת המחדל של הצורה.](shot:property-reset)

לצד שם של הגדרה, **i** קטן ({{ui:inspector.showExplanation}}) פותח את ההסבר שלה וסוגר אותו שוב, כך שההסברים לא מפריעים עד שתבקש אותם. כשהמדריך הזה מדבר על השורה או על ההערה שמתחת להגדרה, הכוונה להסבר הזה. קופסת Gridfinity משאירה למעלה את הגודל, הקירות, הרצפה וגומות האצבע, ומקפלת את השאר בקבוצות שנפתחות בלחיצה על הכותרת שלהן: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} ו{{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} שומר את מה ששיניתם בצורה הזאת כהתחלה של כל צורה חדשה מסוגה: הגדלים, ההגדרות של הצורה והצבע שלה. צבעו גליל בירוק, לחצו על הלחצן, וכל גליל שתוסיפו מאז יהיה ירוק; שאר הסוגים שומרים על צבעיהם. {{ui:inspector.resetDefaults}} מחזיר את הסוג למה שהאפליקציה מתחילה בו. הסוגים שיש להם ערכי ברירת מחדל משלהם מסומנים בהגדרות תחת {{ui:workspace.shapeDefaults}}. גם עיצוב חדש שמתחילים מדף הפתיחה מתחיל איתם; הערכים נשמרים בדפדפן הזה.

קופסה, גליל, אליפסה, מצולע, צינור או טבעת מצומצמים או נטויים שומרים על צורתם המדויקת, וכך גם הקפסולה, הכוכב, הלב, הסהר, הגזרה, חלת הדבש, מסגרת החלון, זנב הסנונית וקופסה מעוגלת בלי קצוות עליונים ותחתונים מעוגלים, וגלגול ישר או עגול (קצותיו השיפועיים מצטמצמים איתו): שיפועים ועיגולי פינה עובדים עליה כמו על הצורה הרגילה, וייצוא STEP כותב אותה. אותו דבר חל על צורה מפותלת: החתך שלה מסתובב בדיוק כשהיא עולה, והצדדים מתפתלים באופן אחיד מלמטה למעלה.

{{ui:inspector.slope}} מוצע בקופסה, בקופסה מעוגלת, בגליל, באליפסה, במצולע, בצינור, בטבעת, בטריז ובגג העגול. הטריז והגג העגול שוכבים לאורך עומקם, ולכן הם משתפעים רק קדימה או אחורה. הגוף המשופע שומר על צורתו המדויקת, כך ששיפועים, עיגולי פינה וייצוא STEP עובדים עליו כמו על הצורה הרגילה; שיפוע יחד עם צמצום, פיתול או הטיה, שיפוע מהאמצע, צדדים מונמכים, פרוסת גליל, או קופסה מעוגלת שהקצה הנמוך שלה משאיר מעט מדי מקום לעיגול החלק העליון והתחתון, נשארים ברשת התצוגה.

{{ui:inspector.narrow}} מוצע באותן צורות חוץ מהצינור והטבעת, שהדופן שלהם הייתה נעשית דקה יותר לרוחב מאשר לאורך. קופסה מצומצמת, וטריז או גג עגול שמצטמצמים, משתפעים או שניהם, שומרים על צורתם המדויקת באותו אופן. לעת עתה רק רשת התצוגה מכסה את השאר: גליל, אליפסה, מצולע או קופסה מעוגלת מצומצמים, וקופסה שמשתפעת ומצטמצמת בבת אחת. שיפועים, עיגולי פינה וייצוא STEP עובדים אז על הרשת הזאת ולא על גוף מדויק.

הקלדה מדויקת יותר מגרירה. כל שדות המספרים מקבלים מספר פשוט, ובאורכים הוא במילימטרים. רוחב, אורך, גובה וקוטר מקבלים גם אחוזים: הקלידו «50 %» ברוחב של 40 מ"מ ותקבלו 20 מ"מ. אחוז עומד לבדו או אחרי סוגריים («(40+10) %»); «10+10 %» לא נקרא, כי אפשר להבין אותו כ-10.1 או כ-11. כדי להגדיל משהו בעשירית, הקלידו «110 %» או «10*1.1». כל השדות גם מחשבים: «15*3», «120-2*4» או «(40+2)/2» נותנים 45, 112 ו-21; x עובד במקום *. אפשר גם להקליד או להדביק אורך עם היחידה שלו: «25 mm», «2.5 cm», «5/8 in» או «1 ft 2 in» מומר ליחידה של השדה, גם בתוך חישוב («1 in + 3 mm»); מספר בלי יחידה הוא ביחידה של השדה. השדה זוכר את החישוב, בלוח המאפיינים וגם בתיבות המידות סביב הגוף הנבחר: לחצו שוב לתוכו מאוחר יותר והנוסחה עומדת שם במקום המספר, כל עוד הערך עדיין תואם אותה, ואתם משנים אותה במקום, «(140+2)/2» הופך ל-«(40+6)/2». גררו את הגוף בידית או שנו את גודלו והנוסחה כבר לא מתאימה, ולכן השדה מציג שוב רק את המספר. בשדה מספר שלחצתם בו, גלגלת העכבר והמקשים [[↑]] ו-[[↓]] משנים את הערך בצעד אחד, עם [[Shift]] בצעד גדול יותר ועם [[Alt]] בצעד עדין יותר. בשדה גודל או מיקום [[Shift]] צועד לפי רשת ההצמדה, ובעשרה צעדים כשהרשת כבויה. זה עובד גם בלי ללחוץ בשדה: החזיקו את לחצן העכבר על שם של ערך, למשל «רוחב», וגררו שמאלה או ימינה; הערך משתנה בזמן הגרירה, עם אותם מקשים כמו בגלגלת. תחת {{ui:workspace.measurement}} בהגדרות ניתן גם להפעיל את {{ui:workspace.showFieldStepButtons}} להצגת כפתורי − ו-+ ליד שדות המספרים במאפיינים וליד המחוונים בחלונות הכלים (מוצגים תמיד במצב {{ui:workspace.simpleMode}}). לחיצה משנה אורך ב-0.1 מ"מ, ושדות אחרים כמו זוויות או כמויות בצעד אחד משלהם. החזיקו את הכפתור לחוץ כדי להמשיך; ביטול אחד מחזיר את כל הלחיצה לאחור. המקשים [[Shift]], [[Ctrl]] ו-[[Alt]] משנים את הצעד כמו מקשי החצים.

### בחירת צבעים

לחיצה על {{ui:inspector.solid}} במאפייני גוף פותחת את כרטיס הצבע, שכותרתו {{ui:inspector.color}}. למעלה הוא מציג את ערך ה-hex של הצבע שיש לגוף עכשיו. לחצו עליו כדי להקליד או להדביק קוד צבע כמו #5EBDDB (גם 5ebddb והקצר #5bd עובדים) ולחצו [[Enter]]: הגוף לוקח את הצבע הזה, ובבחירת כמה גופים כולם לוקחים אותו. [[Esc]] שומר את הצבע הישן. מתחתיו הצבעים המוכנים של הפלטה; לחיצה על אחד צובעת את הגוף וסוגרת את הכרטיס. הצבעה על ריבוע צבע בפלטה או בצבעים השמורים או האחרונים מציגה את הצבע בתצוגה מקדימה על הגוף בלי לשנות אותו עד ללחיצה.

{{ui:inspector.custom}} פותח את בורר הצבעים של הדפדפן שלכם, לצבע משלכם. מה שהוא מציע תלוי בדפדפן: ב-Chrome וב-Edge יש בו שדה צבע, מחוון לגוון, טפטפת שלוקחת צבע מכל מקום במסך, והערך כ-HEX,‏ RGB או HSL, שמחליפים בעזרת החיצים לידו. הצבע נספר כשסוגרים את הבורר או לוחצים מחוצה לו.

צבע משלכם שמערבבים שם ממתין אחר כך תחת {{ui:inspector.recentColors}}, שמונה האחרונים. הסיכה בשורה {{ui:inspector.keptColors}} שומרת את הצבע שבחרתם לצמיתות: הוא עומד בשורה משלו, צבעים חדשים לעולם לא דוחקים אותו החוצה, והסיכה עצמה משחררת אותו שוב; עד 21 צבעים נשמרים בדפדפן הזה. הסיכה מיועדת לצבעים משלכם, אלה של הפלטה תמיד נמצאים שם. כשנבחרו כמה צבעים, או עם חור, אין צבע בודד לשמור.

לצבעים של אזור העבודה בהגדרות יש בורר פשוט יותר משלהם, עם שדה צבע, שורת צבעים מוכנים ושדה לערך hex; ראו [ההגדרות](chapter:view-and-workplane).

## עד כמה עגול הוא עגול? מספר הצלעות

לצורות עגולות כמו גליל, חרוט, צינור, אליפסה או הקידוחים יש בתכונות המתג {{ui:prop.sidesFollowSize}} והמחוון {{ui:prop.sides}}. ל-{{ui:shape.torus}} יש שני מחוונים: {{ui:prop.torusSides}} סביב הטבעת ו-{{ui:prop.torusSteps}} סביב הצינור. גם הם עוקבים אחרי הגודל, עד שתופסים אותם, ולכן בטורוס גדול לא רואים פאות. הסיבה: עבור התצוגה ועבור STL, 3MF ו-OBJ, layerling מצייר עיגול כמצולע של צלעות קטנות רבות. ככל שיש יותר צלעות, העיגול חלק יותר, ונדרשים יותר משולשים.

![שני גלילים: הכתום עם 8 צלעות בלבד והכחול חלק, ובהגדרות המחוון צלעות.](shot:side-count)

ה-{{ui:prop.torusTube}} קובע עד כמה עבה הצינור כשמסתכלים מלמעלה. הגובה רק מועך או מותח את הצינור, ולכן טבעת שטוחה שומרת על החור שלה; בחצי מהגודל החיצוני החור נסגר. בעובי גדול מזה הצינור רחב מהטבעת: הטורוס נשאר עגול מבחוץ ושומר על שקע למעלה ולמטה במקום שבו היה החור, ובגודל החיצוני המלא הוא כדור. גרירת הידיות משנה את גודל הצינור יחד איתו. רק טורוס שעובי הצינור שלו כגובה הטורוס נשאר גוף מדויק עבור שיפועים, עיגולי פינות ו-STEP.

{{ui:prop.torusAngle}} (1 עד 360°) משאיר רק חלק מהצינור: הרווח נפתח למעלה וגדל כלפי מטה בשני הצדדים באופן שווה, כך שב-180° נשאר החצי התחתון, שטוח מלמעלה. החלק התחתון נשאר תמיד, כך שהטורוס מונח על המשטח. {{ui:prop.torusRingAngle}} משאיר רק חלק מהטבעת, במבט מלמעלה משעה שתים-עשרה בכיוון השעון, עם קצוות שטוחים; אפשר לשלב את שתי הזוויות. {{ui:prop.torusHollow}} הופך את הצינור לחלול כמו גלגל ים, והדופן נקבעת ב-{{ui:prop.torusWall}} (1 מ"מ בהתחלה; אפור כל עוד הצינור מלא).

**איפה מספר הצלעות חשוב**

- **בייצוא לסלייסר** (STL, 3MF, OBJ). גליל עם מעט צלעות מגיע לשם כמצולע.
- **כשמשלבים גופים וחורים.** קידוח שנחתך על ידי חור עם מעט צלעות יוצא זוויתי בחלק המוגמר. זה כולל חורי ברגים.
- **בתצוגה.** צורות עדינות מאוד, בכמות גדולה, מאטות את העורך.

**איפה זה לא חשוב**

- **בייצוא STEP.** הוא כותב את הצורה העגולה, לא את המצולע.
- **בשיפועים ובעיגולי פינות** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}) כל עוד הצורה נשארת עגולה. זה המצב כשלא קבעתם מספר צלעות, כשהמספר לפחות ברירת המחדל של הצורה, או כשהמצולע סוטה מהעיגול לכל היותר {{value:EXACT_ROUND_TOLERANCE}} מ״מ. ברירת המחדל היא {{value:ROUND_FROM_SIDES}} צלעות לגליל, לאליפסה, לצינור ולחרוט, {{value:ROUND_FROM_ROOF_SIDES}} ל-{{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} שלבים ל-{{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} ל-{{ui:shape.halfSphere}} ול-{{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} צלעות ו-{{value:ROUND_FROM_TORUS_STEPS}} שלבים ל-{{ui:shape.torus}}, ו-{{ui:prop.quality}} של {{value:ROUND_FROM_BENT_TUBE_QUALITY}} ל-{{ui:shape.bentTube}} עגול.
- **להברגה, לקפיץ או לגלגל שיניים סלילי או לגלגל אדרה.** כלי הקצוות וייצוא STEP לוקחים את הגוף המדויק שלו; {{ui:prop.quality}} שלו קובע רק עד כמה עדין הוא מצויר.

**איפה זה שוב חשוב**

- **בשיפועים ובעיגולי פינות על צורה עם מעט צלעות.** אם קבעתם מספר צלעות נמוך מברירת המחדל, כלי הקצוות לוקח את הצורה כפי שהיא מצוירת: גליל עם 6 צלעות נשאר מוט משושה, ועיגול הפינות עובר סביב ששת הקצוות שלו. כך אפשר לבנות, למשל, כיס לאום עם פינות מעוגלות. בצורה עגולה השאירו את {{ui:prop.sidesFollowSize}} פעיל.

**איך משתמשים בזה**

- **להשאיר את {{ui:prop.sidesFollowSize}} פעיל.** אז layerling בוחר את מספר הצלעות לפי הקוטר, כך שהמצולע סוטה מהעיגול האמיתי לכל היותר {{value:ROUND_DEVIATION_TOLERANCE}} מ״מ, הרבה מתחת למה שמדפסת מסוגלת להפריד. צורות קטנות מקבלות לפחות {{value:MIN_AUTOMATIC_SIDES}} צלעות, וגדולות יותר.
- **פחות צלעות** בוחרים כשרוצים מצולע בכוונה (אבל בשביל זה יש את ה-{{ui:shape.polygon}}) או כשהעורך מאט בגלל צורות עגולות רבות מאוד.
- **יותר צלעות** כמעט אף פעם לא צריך. רק בחלקים עגולים גדולים מאוד, כשרואים קצוות ב-STL.
- **בחלקים שמטפלים בהם רק בקצוות או מעבירים הלאה כ-STEP,** מספר הצלעות לא משנה.

## עבודה עם הידיות

מלבד ההגדרות יש ידיות על הצורה עצמה:

- **הפינות והקצוות** מגדילים או מקטינים את הצורה. גררו אחת מהן מעבר לצד הנגדי והצורה ממשיכה לגדול שם, בצדו השני של אותו קצה. הידית שעל הפאה העליונה עושה אותו דבר מתחת לבסיס. החזיקו [[Shift]] בזמן גרירת פינה כדי לשנות יחד את הרוחב, העומק והגובה ולשמור על היחסים; החזיקו [[Alt]] כדי לשנות גודל מהמרכז ולא מהפינה הנגדית. בלי מקלדת, או אם אתם לא רוצים להחזיק מקש, הפעילו את {{ui:inspector.keepProportions}} בראש התכונות: אז הפינות תמיד שומרות על היחסים, והקלדת אחד מהרוחב, העומק או הגובה משנה את שני האחרים באותו גורם. ההגדרה נשמרת. כשהאפשרות מסומנת, גם הידיות שבאמצע הצדדים וזו שעל הפאה העליונה משנות יחד איתן את שתי המידות האחרות.
- כשהאפשרות {{ui:inspector.growFromCenter}} מופעלת בתכונות, מרכז הצורה נשאר במקומו בכל שינוי גודל, בסרגלי ההזזה, בגלגלת העכבר, במספרים שהוקלדו ובידיות, בלי להחזיק [[Alt]]. ההגדרה נשמרת.
- **החץ הכחול שמעל** הצורה מרים או מוריד אותה; כשמחזיקים [[Alt]] מההתחלה, נוצר עותק במקום שבו עוזבים, כך שאפשר לערום. הידית **בפאה העליונה** משנה את הגובה. יש ידית גם באמצע הפאה התחתונה: היא מזיזה את התחתית בזמן שהחלק העליון נשאר במקומו. כשאין לה מקום, בגוף דק או במבט ישר מלמעלה, היא לא מוצגת. הידיות ששולטות במידה אחת נושאות את צבע הציר שלה, כמו החצים המעוגלים: אמצע צד (רוחב אדום, עומק ירוק) והחלק העליון (גובה כחול); הפינות משנות שתי מידות ונשארות לבנות.
- **החצים האדום והירוק שמעל** מזיזים את הצורה לאורך X או לאורך Y בלבד. הצורה עוקבת אחרי העכבר לאורך הקו הזה, גם כשמסתכלים על המשטח מנמוך, שם גרירה חופשית בורחת רחוק. היא נצמדת לצורות אחרות כמו בגרירה, ואחר כך אפשר ללחוץ על המרחק שהוזז ולהקליד את הערך המדויק. כשמחזיקים [[Alt]] מההתחלה, הם מזיזים עותק והצורה נשארת במקומה, כמו החץ הכחול; החזקת [[Alt]] גם מאפשרת לעותק לזוז בלי הצמדה. אם הם מפריעים, כבו את {{ui:workspace.showSlideArrows}} בהגדרות.
- כשמתקרבים עד שמרכז החלק העליון יוצא מהתמונה, שני החצים האלה והחץ הכחול באים איתכם: הם עומדים יחד על החלק של הצורה שעדיין רואים, וכך אפשר להזיז אותה בלי להתרחק. ידיות הגודל וחצי הסיבוב נשארים במקומם.
- **החצים המעוגלים** מסובבים אותה. עם [[Alt]] מוחזק מההתחלה, הצורה נשארת כמו שהיא ועותק מקבל את הסיבוב, כך שמוט והעותק שלו המסובב ב-90° יוצרים צלב.
- **המספרים** לצד הצורה מראים את המידות. לחיצה על אחד מהם פותחת שדה שבו מקלידים את המספר הרצוי. עם [[Enter]] הצורה גדלה מהקצה שמול המספר, כמו בגרירה; עם [[Alt]]+[[Enter]] היא גדלה סביב האמצע, כך שצורה שהייתה מיושרת עם אחרת נשארת מיושרת. כש-{{ui:inspector.keepProportions}} מסומן בתכונות, או עם [[Shift]]+[[Enter]], שתי המידות האחרות עוקבות באותו גורם. בלי [[Alt]] הצד התחתון נשאר במקומו והגובה גדל כלפי מעלה; עם [[Alt]]+[[Enter]] גם האמצע נשאר במקומו מעלה ומטה, כך שצורה שוכבת על הצד, כמו חור לרוחב צינור, נשארת ממורכזת. השדות בתכונות מימין שומרים על האמצע לרוחב בלי מקש, ועם [[Alt]]+[[Enter]] גם מעלה ומטה. אם השתמשתם זה עתה בידית גודל או במספר מידה על הצורה עצמה, הצד שמולם נשאר במקומו גם בשדות האלה. גם שם [[Shift]]+[[Enter]] גורם לשתי המידות האחרות לעקוב. הקוטר של צורה עגולה השוכבת על צדה, כמו גליל, צינור, חרוט או אליפסה, גדל בשדות האלה סביב הציר שלה גם בלי מקש. אם היא מונחת על המשטח, היא נשארת עליו. [[Tab]] שומר את המספר ופותח את הבא (רוחב, עומק, גובה); [[Shift]]+[[Tab]] חוזר אחורה. בשדה בתכונות שלחצתם עליו, גם גלגלת העכבר משנה את הערך: יחידה בכל תנועה, פי עשרה עם [[Shift]] (בשדה גודל או מיקום, רשת ההצמדה), עשירית עם [[Ctrl]] ומאית עם [[Alt]]. שדה שלא לחצתם עליו משאיר את הגלגלת ללוח, שגולל.
- בזמן שמחזיקים ידית, גלגלת העכבר מגדילה או מקטינה מעט את הצורה במקום לשנות זום: 0.01 מ"מ לכל נקישה, 0.1 מ"מ עם [[Shift]]. חץ מעוגל מסובב 0.1° לכל נקישה, וגוף שגוררים מתקדם צעד נוסף בכיוון תנועתו. מה שהגלגלת הוסיפה נשאר עד שמשחררים. את הצעדים מגדירים תחת {{ui:workspace.measurement}} בהגדרות, וכך גם צעד קבוע לשדות מספר שמכילים אורך.
- **לחיצה על פינה** (בלי לגרור) פותחת יחד את הרוחב והעומק. הקלידו את הראשון, לחצו [[Tab]] לשני ו-[[Enter]] כדי להחיל את שניהם. [[Esc]] מבטל.
- כשמצביעים על ידית או על מספר, גוררים אותה או מקלידים בו, השדה המתאים בתכונות מימין מקבל מסגרת כתומה, כך שרואים איזה ערך משתנה. אם הכרטיס עם השדה הזה מקופל, הכותרת שלו מקבלת את המסגרת. הלוח גולל אל השדה כשתופסים את הידית או פותחים את המספר, והמקשים נשארים אצל הצורה. לחיצה (בלי גרירה) על הידית שמעל, על קצה או על חץ X או Y מכניסה את הסמן לשדה הזה כשהמספר שלו מסומן: מקשי החיצים [[↑]] ו-[[↓]] משנים אז את הערך, עם [[Shift]], [[Ctrl]] או [[Alt]] בצעדים אחרים כמו בגלגלת העכבר. [[Esc]] או לחיצה בתצוגה מחזירים את המקשים לצורה. הנקודות על הגוף לעיגול, לשיפוע ולהיצרות מובילות לשדות שלהן באותו אופן.

![תיבה שנבחרה עם הידיות שלה: פינות וקצוות, החץ מעליה, החצים האדום והירוק למעלה, החצים המעוגלים והמספרים לצד הצורה.](shot:handles)

כשצורה מסובבת בזוויות ישרות, למשל כשהונחה על הצד עם {{ui:editor.tool.layFlat}}, השדות בתכונות נקראים עכשיו לפי הכיוון שבו כל מידה רצה: {{ui:prop.height}} הוא מה שעולה למעלה, {{ui:prop.width}} רץ לאורך X ו-{{ui:prop.length}} לאורך Y. שדה עם שם משלו, כמו קוטר הראש של שקע חרוט, שומר עליו. הקלדת הגובה של צורה שוכבת משנה אפוא את המידה האנכית, והצד התחתון שלה נשאר על המשטח. גם הידיות של צורה השוכבת על הצד על המשטח או על מישור עבודה אופקי אחר עומדות זקוף: זו שלמעלה מושכת אותה למעלה, ואלה שלמטה משנות את המידות שרצות לאורך מישור העבודה, יהיו אלה אלו מהמידות של הצורה עצמה. צורה מוטה בכל זווית אחרת מראה בשדות את המידות שלה עצמה, והערה מתחת אומרת זאת. מתחת להערה היא מראה גם את הגודל הכולל במרחב, כך שאפשר לקרוא עד כמה גבוהה באמת עומדת צורה מוטה; הוא לקריאה בלבד.

הידיות מושכות צורה גדולה כמו המשטח שלכם, לפחות 220 מ״מ רוחב ועומק. הקלדת מספר בתכונות עוברת את זה, וצורה שנעשתה גדולה כל כך לא מצטמצמת בחזרה כשתופסים אותה שוב. תקרה משלכם לכל צורה נקבעת בהגדרות תחת {{ui:workspace.shapeDefaults}} עם {{ui:workspace.customLimit}}.

## הזזה באמצעות המקלדת

בלי העכבר משתמשים במקלדת: מקשי החיצים מזיזים את הבחירה בצעד הצמדה אחד (0.01 מ״מ כשהרשת כבויה), עם [[Shift]] בחמישה, או בעשרה אם קבעתם את {{ui:workspace.gridMajorEvery}} ל-{{ui:workspace.gridMajorSteps|10}} בהגדרות תחת {{ui:workspace.workplane}}: עד הקו הכהה הבא, כמו ב-Tinkercad. עם [[Alt]] הם מזיזים אותה בחמישית צעד. הם עוקבים אחרי התצוגה: [[→]] מזיז אל הצד הימני של המסך, [[↑]] הרחק מכם, גם אחרי סיבוב המשטח. דחפו צורה אל מחוץ לתמונה והתצוגה זזה איתה. **[[Ctrl]]+[[↑]] ו-[[Ctrl]]+[[↓]] מרימים ומורידים את הבחירה** בניצב למישור העבודה (על משטח ההדפסה זה בקו ישר למעלה ולמטה), בלי קשר לזווית התצוגה.

צורה מסובבת או מוטה זזה כך לאורך הרשת. החזיקו [[J]] כדי להזיז אותה לאורך הצירים שלה עצמה: מקשי החיצים עוקבים אז אחרי צדדיה, צורה מוטה עולה או יורדת במדרון שלה, ו-[[J]]+[[Ctrl]]+[[↑]] מזיז אותה לאורך הכיוון למעלה שלה. לחצו [[J]] לפני [[Ctrl]], כי [[Ctrl]]+[[J]] פותח את ההורדות של הדפדפן. [[J]] פועל גם בזמן גרירה בעכבר, ובידיות האדומה, הירוקה ושל מעלה ומטה, שמסתובבות ברגע שלוחצים עליו. קווי ההכוונה הוורודים מיישרים אז את הצורה רק עם צורות שמסובבות באותו אופן ועם נקודות ייחוס. חלק שהסיבוב שלו נאפה לתוך הרשת שלו נחשב כלא מסובב. עם {{ui:workspace.moveAlongShapeAxes}} בהגדרות תחת {{ui:workspace.controls}}, הזזה לאורך הצירים של הצורה עצמה היא הדרך הרגילה, ו-[[J]] מזיז לאורך הרשת. {{ui:workspace.showShapeWorkplaneWhileMoving}} מציג מישור עבודה מיושר עם הצורה במהלך הזזה כזו, רק כהכוונה.

רצף לחיצות על החצים הוא צעד אחד בהיסטוריה: כל עוד הלחיצה הבאה באה בתוך שנייה וחצי, ביטול פעולה מבטל את כל הרצף, לא לחיצה אחת בכל פעם. [[R]] מסובב ב-45°, [[Shift]]+[[R]] ב-22.5°. [[D]] מוריד את הבחירה אל מישור העבודה.

צעד ההצמדה נמצא בפינה הימנית התחתונה של העורך וניתן לשנות אותו בכל עת.

## העתקה ושכפול

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} ו-{{ui:editor.tool.duplicate}} נמצאים בסרט הכלים ({{ui:editor.group.clipboard}}). [[Ctrl]]+[[D]] משכפל בחירה. layerling זוכר איך הזזתם או סובבתם את העותק בפעם האחרונה ומחיל את אותו הדבר בשכפול הבא. כך מתקבלת שורת חורים או מדרגות בכמה לחיצות. זה עובד גם עם כמה חלקים בבת אחת: שכפלו שכבה שלמה, הרימו את העותק, וכל [[Ctrl]]+[[D]] נוסף ערם את השכבה הבאה באותו מרווח. לסידורים סדירים יש גם הדגם החוזר, המתואר ב-[בחירה וסידור](chapter:select-and-arrange). אם שיניתם גם את גודל העותק, כל עותק נוסף גדל שוב באותו גורם, כמו ב-Tinkercad. צורה שנתתם לה שם משלכם מקבלת עותק שנקרא על שמה, «מחזיק (עותק)», אחר כך «מחזיק (עותק 2)» וכן הלאה, כך שרשימת הגופים נשארת קריאה; צורה שיש לה רק השם ש-layerling חילק («קופסה») שומרת עליו. אם מזיזים ומסובבים את העותק יחד, כל עותק נוסף עושה את אותה דרך ביחס לסיבוב שלו, ולכן העותקים מונחים על מעגל ולא על קו ישר. כך גם אחרי גרירת עותק עם [[Alt]]: כל [[Ctrl]]+[[D]] נוסף חוזר על אותה הזזה או על אותו סיבוב.

> **טיפ:** אם צורה מסרבת לקבל את הגודל שרציתם, לעיתים קרובות הסיבה היא המגבלות לצורות חדשות. תחת {{ui:workspace.shapeDefaults}} בהגדרות אתם קובעים איך כל צורה מתחילה ועד כמה היא יכולה לגדול.

## צורות אישיות

מחזיק, ידית או לוח בסיס שאתם צריכים שוב ושוב נכנסים אל {{ui:myShapes.title}}. הן נמצאות בראש ספריית הצורות, מעל {{ui:library.section.basic}}, ונסגרות עם החץ שלהן.

1. בחרו גוף אחד או יותר, חורים, קבוצות או דגם מיובא.
2. פתחו את ספריית הצורות ולחצו על {{ui:myShapes.saveSelection}}. הזינו שם ואשרו עם {{ui:common.save}}.
3. בכל עיצוב, לחיצה על האריח מכניסה את הצורה, כמו כל צורה אחרת. אפשר גם לגרור את האריח אל מישור העבודה; אז היא נוחתת במקום שבו עוזבים. הצורה תלויה אז על המצביע, כמו כל אחת אחרת: היא עוקבת אחריו, גם מעל פאות של גופים אחרים, ולחיצה מניחה אותה; [[Esc]] מרחיק אותה.

כמה גופים חוזרים יחד, מונחים כפי שעמדו זה ביחס לזה, ונשארים ניתנים לבחירה אחד אחד. [הערות](chapter:measuring-and-notes) שהוצמדו לגופים שנשמרו באות איתם וחוזרות סגורות, מוצמדות לגופים שהוכנסו; הערות חופשיות ונקודות ייחוס נשארות בעיצוב. העיפרון על אריח משנה את שמו, הפח מסיר אותו אחרי שאלה. צורות שכבר הוכנסו לעיצובים נשארות כפי שהן.

ה-{{ui:myShapes.title}} שוכנות בדפדפן הזה, בנפרד מהעיצובים, ונמצאות שם שוב בהפעלה הבאה. {{ui:dashboard.backupAll}} בדף הפתיחה מגבה אותן יחד עם העיצובים, ופתיחת הגיבוי מחזירה את שניהם. כדי להעביר רק את הצורות לדפדפן אחר, {{ui:myShapes.backup}} (החץ המצביע למטה) שומר אותן כקובץ ZIP ו-{{ui:myShapes.load}} (החץ המצביע למעלה) מחזיר אותן שם. {{ui:myShapes.load}} מקבל גם עיצובי `.lyl` בודדים; כל אחד הופך לצורה. צורות שכבר קיימות באותו שם ובאותה תיקייה לא מתווספות פעמיים.

הקלדה בחיפוש של ספריית הצורות מוצאת את הצורות האישיות שלכם גם לפי שמן, גם אלה שבתוך תיקיות; הן מופיעות מעל ההתאמות של הספרייה עצמה. הלחצן עם החץ והאותיות A עד Z, לצד לחצן התיקייה, מסדר את הצורות האישיות לפי שם ולא לפי יום השמירה; לחיצה שנייה מחזירה את הסדר הישן, והדפדפן זוכר את הבחירה.

### תיקיות

צורות אישיות רבות מסתדרות טוב יותר בתיקיות. {{ui:myShapes.newFolder}} (התיקייה עם הפלוס, ליד {{ui:myShapes.saveSelection}}) שואל שם ויוצר תיקייה בראש; התיקייה עם הפלוס על תיקייה, {{ui:myShapes.newSubfolder}}, יוצרת אחת בתוכה. התיקיות יורדות שלוש רמות: תיקייה ברמה השלישית מכילה צורות אבל לא תיקיות נוספות. התיקיות נמצאות מעל הצורות שאינן באף תיקייה, לפי סדר שמותיהן, ונפתחות ונסגרות עם החץ שלהן; המספר על תיקייה סופר את הצורות שבה ובתיקיות שבתוכה. בעת שמירה בחרו את התיקייה ברשימה שליד השם; {{ui:myShapes.noFolder}} משאיר את הצורה בראש.

התיקייה עם החץ על אריח מעבירה את הצורה לתיקייה אחרת, או מחזירה אותה החוצה עם {{ui:myShapes.noFolder}}. העיפרון על תיקייה משנה את שמה, הפח מוחק אותה אחרי שאלה, יחד עם התיקיות והצורות שבתוכה. אי אפשר להזיז תיקייה עצמה: צרו את החדשה במקום הרצוי והעבירו אליה את הצורות. גיבוי שומר את התיקיות, וטעינתו מחזירה את הצורות לאותו מקום.

### צורות אישיות בשרת

כשמאגר השרת המשותף ([מאגר השרת](chapter:files-and-saving)) מופעל, המקטע מראה שתי קבוצות: {{ui:myShapes.onServer}} ו-{{ui:myShapes.inBrowser}}. בעת שמירה בוחרים לאן הצורה הולכת; השרת נבחר כברירת מחדל. שם היא נמצאת בתיקייה `Custom shapes`, כקובץ `.lyl` נפרד עם תמונה, מוכנה בכל מכשיר שמגיע לשרת; התיקיות שלה הן תיקיות בתוך `Custom shapes`. לכל צד יש תיקיות משלו, וצורה נעה בין התיקיות של הצד שלה. הענן על אריח בדפדפן מעביר את הצורה לשרת; היא אינה נשמרת אז פעמיים.

התיקייה `Custom shapes` מופיעה גם בדף הפתיחה. פתחו שם צורה כמו עיצוב, שנו אותה, והיא נשמרת אוטומטית כמו כל עיצוב בשרת; ההכנסה הבאה לוקחת את הגרסה החדשה. למאגר השרת אין התחברות משלו, ולכן כל מי שמגיע לשרת רואה את אותן צורות, אלא אם התחברות שלפניו נותנת לכל משתמש תיקייה משלו (ראו [עבודה במצב לא מקוון והתקנה](chapter:offline-and-install)).

### עיצוב חדש מהבחירה

= {{ui:dashboard.createDesign}} משאיר את העיצוב הנוכחי שמור ופותח עיצוב ריק חדש; לחיצה עם [[Shift]] או [[Ctrl]] כשיש בחירה מעבירה את החלקים שנבחרו לעיצוב החדש.

אם תרצו שהחלקים הנבחרים יהפכו לעיצוב עצמאי ולא לצורה משלכם, בחרו {{ui:newFromSelection.command}} בתפריט הלחיצה הימנית, בשורת הכותרת של רשימת האובייקטים או בחיפוש הפקודות ([[Ctrl+K]]), או החזיקו [[Shift]] או [[Ctrl]] ולחצו על כפתור הפלוס בשורת הכותרת או במצב מיקוד. הזינו שם ואשרו: העיצוב החדש כולל רק את הגופים האלה כפי שהם, עם הקבוצות, התיקיות, הגדרות סביבת העבודה, הרשת והמבט הנוכחי, ומתחיל בהיסטוריה חדשה ללא קבצים מצורפים, הערות או נקודות ייחוס. שתי אפשרויות בחלון קובעות מה קורה הלאה: {{ui:newFromSelection.openRightAway}} שומרת את העיצוב הנוכחי ופותחת את החדש באותה לשונית (מסומנת מראש מכפתור הפלוס), ו-{{ui:newFromSelection.removeFromCurrent}} מסירה את הגופים שהועתקו מהעיצוב הנוכחי בצעד ביטול אחד לאחר שהעיצוב החדש נשמר. כששתיהן כבויות, העיצוב הפתוח נשאר ללא שינוי והחדש נשמר במקום שבו נשמרים עיצובים חדשים.

## גלישה סביב גליל

רוצים שדגם, לוגו או כיתוב יעלו על כוס, פחית או צינור? קודם הניחו אותו שטוח על המשטח, למשל כ-SVG מיובא או כטקסט, כפי שהוא אמור להיראות מלמעלה. אחר כך עטפו אותו סביב גליל בהגדרות הצורה תחת {{ui:inspector.wrapCylinder}}:

1. פתחו את {{ui:inspector.wrapCylinder}} והזינו את {{ui:inspector.wrapDiameter}} של דופן הגליל, כמו הקוטר החיצוני של הכוס שלכם. גם עשיריות מילימטר עובדות, כמו 63.5.
2. לחצו על {{ui:inspector.wrapApply}}. מה שרץ משמאל לימין רץ עכשיו סביב הגליל, הקצה האחורי הופך לחלק העליון, והעובי בולט מהדופן.
3. בחרו את הצורה העטופה ואת הגליל ומרכזו את שניהם, משמאל לימין ומלפנים לאחור. אמצע הצורה העטופה הוא ציר הגליל, ולכן היא יושבת אז בדיוק על הדופן שלו.

אפשר לעטוף כל גוף, גם צורה מהספרייה: למשל גג עגול שאמור לשבת על דופן של מגדל עגול. הניחו אותו על המשטח כפי שהוא אמור להיראות על הדופן, כשהחלק העליון העגול שלו מאחור.

לחריטה הפעילו את {{ui:inspector.wrapInward}}: העובי נכנס אז אל הדופן. הפכו את הצורה לחור, מרכזו אותה וקבצו אותה עם הגליל.

האם הצורה היא גוף גבוה וזקוף ולא לוח שטוח? הפעל {{ui:inspector.wrapStanding}}: הגובה נשאר הגובה על הדופן, משמאל לימין עדיין מקיף את הגליל, והעומק הופך לעובי, כך שהחזית בולטת מהדופן. בלעדיו layerling רואה את הגוף כלוח שטוח, והגובה שלו הופך לעובי.

הצורה צריכה להקיף בדיוק פעם אחת, כטבעת או כרצועה? הפעל את {{ui:inspector.wrapFullCircle}}: אז layerling לוקח את הקוטר מאורך הצורה, ושני הקצוות מתחברים לטבעת סגורה אחת. קוטר שמוקלד ביד היה משאיר שם סדק דק כשערה.

אפשר לעטוף כמה צורות יחד, למשל שכבות הצבע של ליתופן או האותיות של שלט: יש לבחור את כולן ולפתוח את {{ui:inspector.wrapCylinder}}. הן נכרכות סביב ציר משותף, וכל אחת שומרת על הצבע, על המקום ועל המרחק שלה מהדופן. ביטול הפעולה משכיב את כולן שוב. איגוד יש לפרק קודם.

![לב, כוכב ומשושה שנעטפו יחד: הם עומדים זה לצד זה על הדופן של גליל אחד, וכל צורה בצבע שלה.](shot:wrap-together)

כל עוד הכרטיס פתוח, גליל כחול שקוף מראה את הקוטר ואת המקום שבו הצורה תעמוד, מאחורי הצורה. הוא עוקב אחרי המחוון והמתגים. זהו רק עזר לעין ולעולם לא חלק מהמודל.

צורה שכבר עטופה היא רשת של הדבר העטוף ואי אפשר לעטוף אותה שוב: בטלו את העטיפה, או עטפו שוב את המקור השטוח בקוטר אחר.

התוצאה היא רשת משולשים כמו דגם מיובא. ההגדרות של הצורה עצמה נעלמות איתה, ולכן קבעו הכול קודם ועטפו אחרון. ביטול פעולה מניח את הצורה שוב שטוחה; לקוטר אחר, בטלו קודם ועטפו שוב. אי אפשר ללכת רחוק יותר מפעם אחת סביב הגליל; אז layerling נותן את הקוטר הקטן ביותר שמתאים.

## מרקם משטח

חריצים, גלגול משונן, חלת דבש או בליטות על גוף, לאחיזה טובה יותר או למראה: פתחו את {{ui:inspector.surfaceTexture}} בהגדרות הצורה. הכפתור {{ui:inspector.surfaceTexture}} בקבוצה {{ui:editor.section.surface}} למעלה עושה את אותו הדבר: הוא פותח וסוגר את הכרטיס עבור הגוף הנבחר ונשאר מואר כל עוד הכרטיס פתוח. בניגוד לכרטיסים האחרים, הכרטיס אינו נשמר: כשבוחרים גוף אחר, או אף גוף, הוא נסגר שוב.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![שני גלילים עם מרקם משטח: חלת דבש וחירוץ.](shot:surface-texture)

עותקים שנערמו בשכבות לאורך Z, כמו סריג או ערימת טבעות, אינם מרקם משטח: {{ui:editor.tool.array}} יוצר אותם עם {{ui:array.layers}}.

1. בחרו את {{ui:inspector.surfacePattern}}, את {{ui:inspector.surfaceSpacing}} ואת {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} קובע אם הדגם חודר לתוך הגוף או בולט ממנו. עבור {{ui:surfaceTexture.bumps}}, {{ui:inspector.surfaceBumpShape}} בוחר בין {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} ו-{{ui:surfaceTexture.bumpFlat}}. תחת {{ui:inspector.surfaceBumpGrid}} הן ממוקמות {{ui:surfaceTexture.bumpGridStaggered}}, כשכל שורה שנייה מוזזת בחצי מרווח, או ב-{{ui:surfaceTexture.bumpGridStraight}}. הרשימה מציגה את הדוגמאות בקבוצות: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} ו{{ui:inspector.surfacePatternGroupOwn}}.
2. תחת {{ui:inspector.surfaceProjection}}, בחרו {{ui:surfaceTexture.cylinder}} עבור גופים עגולים כמו כוס, ידית סיבובית או ידית. הדגם עובר סביב ה-{{ui:inspector.surfaceAxis}}, והמרווח מעוגל מעט כך שמספר שלם של חריצים או תאים מקיף את הגוף: הדגם נסגר ללא תפר. {{ui:surfaceTexture.allRound}} מתאים לגופים שאינם עגולים, {{ui:surfaceTexture.flatProjection}} למכסה או ללוח הנראים מלמעלה. השאירו על {{ui:surfaceTexture.auto}} ו-layerling יבחר עבורכם: {{ui:surfaceTexture.cylinder}} בגופים עגולים ובגופים זוויתיים העומדים זקופים, כמו קופסה - הדגם עוקב אז אחרי המתאר ועובר סביב הקצוות ללא תפר, ודגם בולט מתכופף סביבם -, {{ui:surfaceTexture.allRound}} בגופים זוויתיים אחרים. על קופסה, גם לבנים, בית קורות, אבנים, ריבועים, משולשים, קליפת עץ, סיבי עץ וסדקים מונחים {{ui:surfaceTexture.allRound}}. על כדור או על גוף אחר שעגול מכל הצדדים, דוגמה שמונחת סביב הציר נדחסת כלפי מעלה ונפגשת שם בצורת כוכב. עבור {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} ו-{{ui:surfaceTexture.topographic}} יש לכן {{ui:surfaceTexture.even}}, ש-{{ui:surfaceTexture.auto}} כבר בוחר על כדור ועל גופים כיפתיים דומים: הדוגמה מתפזרת באופן אחיד על פני המשטח עצמו, גדולה למעלה כמו באמצע. כשהערך של {{ui:inspector.surfaceTopFree}} הוא 0, היא מגיעה עד לראש.
3. לחצו על {{ui:inspector.surfaceApply}}. גוף גדול לוקח כמה שניות; אפשר להמשיך לעבוד בינתיים.

הכרטיס זוכר את המרקם האחרון שיצרתם: הגוף הבא מתחיל עם אותו דגם וכל הגדרותיו, כך שלחיצה אחת על {{ui:inspector.surfaceApply}} נותנת לו את אותו מרקם. פאות שנבחרו, אזור שצויר וגופי עזר שייכים לגוף שעליו נוצרו ואינם מועברים הלאה. זה נשמר עד שהעורך נסגר או נטען מחדש; אז הכרטיס מתחיל שוב מההגדרות הרגילות.

כדי לשמור מרקם לתמיד, למשל את הלבנים שאתם תמיד משתמשים בהן לבניינים ב-1:87, כוונו אותו בכרטיס ולחצו מתחתיו על {{ui:inspector.saveDefaults}}. מעכשיו כל גוף בלי מרקם מתחיל בדוגמה הזו ובכל ההגדרות שלה, גם בעיצוב חדש וגם אחרי טעינה מחדש; הוא נשמר בדפדפן הזה. מרקם שתיצרו בינתיים קודם לו עד שהעורך נסגר. {{ui:inspector.resetDefaults}} מחזיר להגדרות הרגילות.

כדי לתת לגוף שכבר יש לו מרקם את המרקם של גוף אחר, כמו במברשת עיצוב: בחרו את הגוף עם המרקם הרצוי, לחצו על {{ui:inspector.surfaceCopy}}, ואז בחרו את הגוף השני ולחצו על {{ui:inspector.surfacePaste}}. המרקם שלו נוצר מחדש מיד עם הדוגמה שהועתקה וכל ההגדרות, על הפאות או באזור שבו היה המרקם שלו; קבוצות מרקם נוספות עליו נשארות. גוף בלי מרקם לא צריך הדבקה: הוא מתחיל עם המרקם שהועתק, ו-{{ui:inspector.surfaceApply}} יוצר אותו. ביטול מחזיר מרקם שהודבק.

מהר יותר, בלי הכרטיס: בחרו את הגוף שאת המרקם שלו אתם רוצים והקישו [[Alt+C]], ואז בחרו גוף אחד או יותר והקישו [[Alt+V]]. כל אחד מקבל את המרקם שהועתק: גוף עם מרקם שומר על המקום של המרקם שלו, גוף בלי מרקם מקבל אותו על כולו. שתי הפקודות נמצאות גם בתפריט הלחיצה הימנית ובחיפוש הפקודות, שם אפשר לשים אותן על מקשים משלכם. ביטול אחד מחזיר את כל ההדבקה. [[Alt+X]] מסיר שוב את המרקם מהגופים שנבחרו, כמו **הסרת מרקם** בכרטיס; זה נמצא גם בתפריט הלחיצה הימנית.

כדי לתת את הדגם רק לחלק מהפאות, למשל רק לחלק העליון של קופסה, לחצו על {{ui:inspector.surfaceFacesPick}} ואז על הפאות בתצוגה: העליונה, התחתונה או צד. פאה מגיעה עד הקצוות החדים של הגוף; בגליל המעטפת היא פאה אחת, והחלק העליון והתחתון הם פאה אחת כל אחד. פאות שנבחרו מוארות, לחיצה שנייה מוציאה פאה מהבחירה, ו-{{ui:inspector.surfaceFacesClear}} נותן שוב את הדגם לכל הגוף. לאחר סיום הבחירה, {{ui:inspector.surfaceFacesShow}} מאיר שוב את הפאות שנבחרו בקבוצת המרקם המוצגת כדי להסתכל עליהן, בלי לשנות אותן, מה שעוזר כשיש כמה דגמים על גוף אחד. רק הפאות שנבחרו מקבלות את הדגם; כל האחרות נשארות כפי שהיו ושומרות על מעט משולשים. בחלק עליון או תחתון הדגם שוכב שטוח; בחלק עליון עגול, חריצים, חבל וסריגה עוברים בטבעות סביב האמצע, כמו טבעות השנים של עץ. {{ui:inspector.surfaceFaceTurn}} מסובב את הדגם בחלק העליון והתחתון: ב-0° השורות עוברות לאורך הקצה הקדמי, ב-90° לאורך הקצה הצדדי. {{ui:inspector.surfaceCapStyle}} מחליף שם חריצים, חבל וסריגה בין שורות לטבעות; בגוף זוויתי הטבעות עוקבות אחרי המתאר שלו. {{ui:inspector.surfaceCapEdge}} קובע מה קורה בקצה שבין הצד לבין חלק עליון או תחתון בעל דגם: {{ui:surfaceTexture.edgeSharp}} גורם לשניהם להסתיים בקצה. עם {{ui:surfaceTexture.edgeOver}} הדגם של הצד מתכופף סביב הקצה ותופס את כל החלק העליון: שורות של חבל, סריגה וחריצים אופקיים ממשיכות כטבעות, וחריצים זקופים ומשופעים כקרניים כמעט עד האמצע. {{ui:surfaceTexture.edgeFold}} עושה את אותו הדבר כשפה בלבד; בפנים נמצא הדגם של החלק העליון עצמו, כפי ש-{{ui:inspector.surfaceCapStyle}} קובע. {{ui:surfaceTexture.edgeBead}} מניח גבול סביב הקצה גם לרוב הדגמים האחרים, במקום שבו הם מקיפים את הגוף – חוט, שרשרת סגורה או חרוז עגול. עיגול הדוק (עיגול פינה) מסיים פאה גם הוא: בכוס עם שפות מעוגלות, החלק החיצוני, העיגולים, השפה, החלק הפנימי והתחתית הם פאות נפרדות, כך שלחיצה על החלק החיצוני בוחרת רק אותו. עיגול רחב, כרבע מהגוף או יותר, שייך לפאה, כמו שכדור הוא פאה אחת. כשנבחרו פאות, {{ui:inspector.surfaceOutside}} ו-{{ui:inspector.surfaceInside}} אינם נחשבים. פאות שנבחרו מוארות בכחול; בגוף כחול או טורקיז, כמו ייבוא בצבעו הראשון, הן מוארות בכתום, כך שהן בולטות בבירור.

כמה דגמים על גוף אחד – לבנים סביב הצדדים, גלגול משונן בחלק העליון – הם קבוצות מרקם: {{ui:inspector.surfaceLayerAddShort}} ליד הראשונה מוסיף אחת, והבחירה מופעלת עבורה מיד; לחצו על הפאות שהיא צריכה לקבל. כל קבוצת מרקם נוספת חלה רק על הפאות שלה, והראשונה על כל השאר. הלשוניות מציגות קבוצת מרקם אחת בכל פעם עם המספר, הדגם וההגדרות שלה, {{ui:inspector.surfaceLayerRemove}} מסיר אחת. כל קבוצות המרקם נוצרות יחד על הגוף שמתחת למרקם, ולכן שינוי אחת או הסרת המרקם פועלים כמו בדגם בודד. טקסט אינו זקוק לפאות כקבוצת מרקם: הוא מופיע במקום שבו הוא מונח.

כדי לתת את הדגם רק למקום מסוים בפאה, למשל כתם עגול של גלגול משונן על מכסה, לחצו על {{ui:inspector.surfaceRegionDraw}}, לחצו על הפאה בתצוגה וציירו סביב המקום כשהכפתור לחוץ. הדגם חל אז רק בתוך המתאר שציירתם, ושאר הפאה נשארת חלקה; אם תלחצו ליד הגוף, התצוגה מסתובבת כרגיל. {{ui:inspector.surfaceRegionAgain}} מצייר אותו מחדש ו-{{ui:inspector.surfaceRegionClear}} מסיר אותו. לכל קבוצת מרקם יכול להיות אזור משלה, גם באותה פאה.

תחת {{ui:inspector.more}} בוחרים לאן הדגם הולך: דפנות חיצוניות ופנימיות, עד כמה התחתית והחלק העליון נשארים חלקים (תחתית חלקה שומרת על הגוף שטוח על המשטח), פס מהגובה, והאם קצוות חדים נשארים חלקים. ליד כל מה שנשאר חלק, הדגם מופיע בהדרגה; {{ui:inspector.surfaceFade}} קובע על פני כמה מילימטרים. ככל שהוא קטן יותר, הדגם מתקרב יותר לקצה; דגם בולט מסתיים עד אליו. בצדדים השטוחים של גוף זוויתי כמו קובייה הוא מסתיים במקום זאת בגבול ישר במרחק כזה: חריצים ויהלומים נעצרים בדופן קצרה, ורק בליטות שלמות נשארות. כשהם חרוטים סביב גוף כמו כפתור סיבובי, גם החריצים והחירוץ המוצלב מסתיימים בגבול ישר, והחירוץ נראה זהה למעלה ולמטה. {{ui:inspector.surfaceProfile}} מעצב את חתך הרוחב של חריץ או תפר: מחודד ושטוח יוצאים במדויק, עגול במספר השלבים ש-{{ui:inspector.surfaceDetail}} נותן לו.

{{ui:inspector.surfaceEdgesGroup}} מרכז במקום אחד גלוי, בלי {{ui:inspector.more}}, את מה שקורה בקצוות: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} ו-{{ui:inspector.surfaceFade}}, ומתחתם {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} משאיר סביב הדוגמה מסגרת חלקה ברוחב הזה ליד כל מה שנשאר חלק, כמו תמונה במסגרת; אחר כך הדוגמה נכנסת בהדרגה. בקופסה עם {{ui:surfaceTexture.allRound}} וקצוות חדים חלקים, כל צד מקבל מסגרת משלו. קופסה שקיבלה מרקם אחרי מכסה עם ציר שומרת על שניהם כשמשנים את המכסה אחר כך: כלי המכסה משנה אותו על הקופסה שמתחת למרקם ומניח את המרקם שוב עם אותן הגדרות.

מלבד {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} ו-{{ui:surfaceTexture.bumps}} יש דגמים נוספים. {{ui:surfaceTexture.cells}} הם תאים לא סדירים כמו אבני ריצוף או חימר יבש; התפרים שלהם נחתכים נקי כמו אלה של חלת הדבש, ו-{{ui:inspector.surfaceSeed}} אחר מסדר אותם מחדש. {{ui:surfaceTexture.hammered}} הם שקעים עגולים חופפים, כמו מכות הפטיש בספל נחושת מקוטש ביד, כל אחד שונה מעט בגודל ובעומק; גם כאן {{ui:inspector.surfaceSeed}} אחר מסדר אותם מחדש. {{ui:surfaceTexture.topographic}} מצייר את קווי הגובה של מפה על פני שטח גבעות, בולטים וצפופים יותר במקום שבו השטח תלול; תחת {{ui:inspector.surfaceCrackStyle}}, {{ui:surfaceTexture.topoStyleTerraces}} בונה את השטח עצמו במדרגות במקום זאת, ו-{{ui:inspector.surfaceSeed}} אחר נותן נוף אחר. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} ו-{{ui:surfaceTexture.weave}} מחקים עיני סריגה, חבל מלופף וסל של יתדות וחוטי אריגה; הם מתחילים בולטים ועגולים, בגודל הדגמים שלהם. {{ui:surfaceTexture.grain}} מחספס את המשטח בעדינות, כאילו הוא עבר ניקוי בחול; הגרעין נמצא במרחב, ללא תפר או מתיחה. {{ui:surfaceTexture.wrinkle}} מחקה את הרכסים הדקים והמתפתלים שצבע מקומט משאיר על מכסה שסתומים או על מכשיר מדידה ישן; הוא נמצא במרחב כמו הגרעין, {{ui:inspector.surfaceCoverageWrinkle}} קובע כמה מלאים הרכסים, ומספר אחר ב-{{ui:inspector.surfaceSeed}} מקמט אותם מחדש. {{ui:surfaceTexture.image}} לוקח תמונה אפורה כמפת גבהים: אחת מהמוכנות כמו עץ, טופוגרפיה או טרצו, או משלכם עם {{ui:inspector.surfaceImageLoad}}. ארבע מהן עגולות: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} ו-{{ui:surfaceTexture.imageCircles}}, צורות מופשטות עגולות המונחות זו על זו; הספירלה ולוח החצים ממלאות דיסק באמצע האריח, ולכן עם {{ui:surfaceTexture.tilingOnce}} הן ממוקמות פעם אחת סביב המקום שבו הנחתם אותן. {{ui:surfaceTexture.imageTreeRings}} מציג קצה של גזע מנוסר: טבעות השנה סביב הלב, כמה סדקי ייבוש והקליפה מסביב; גם הוא ממוקם באמצע האריח. בהיר הופך לעומק המלא; {{ui:inspector.surfaceSpacingImage}} קובע מה רוחבו של אריח, ותחת {{ui:inspector.surfaceImageTiling}} האריחים חוזרים, משתקפים או מוזזים. עם {{ui:surfaceTexture.tilingKaleidoscope}} האריח משתקף ומקופל גם לאורך האלכסון שלו: חלק קטן מהתמונה הופך לעיטור ללא תפר, כמו בקליידוסקופ. ציור כהה על רקע שקוף, כמו קווים שחורים ב-SVG, נחשב לפי הקווים שלו: הם הופכים לעומק המלא. עם {{ui:surfaceTexture.tilingOnce}} התמונה נלחצת פעם אחת, כמו תווית: {{ui:inspector.surfaceTextAround}} ו-{{ui:inspector.surfaceTextHeight}} קובעים את האמצע שלה כמו בטקסט, {{ui:inspector.surfaceImageWidth}} קובע את הרוחב שלה, והמשטח לידה נשאר חלק. כשנבחרו פאות, היא תמיד נוחתת עליהן, גם במקום ש-{{ui:inspector.surfaceTextAround}} ו-{{ui:inspector.surfaceTextHeight}} מכוונים מעבר להן. ציור בשני גוונים (SVG, PNG או JPEG), הנלחץ פעם אחת, נחתך לאורך המתארים שלו כמו טקסט, כך שקווים משופעים ועקומות יוצאים נקי ולא במדרגות.

{{ui:surfaceTexture.carbon}} מניח סיבי פחמן ארוגים בשיטת טוויל על הגוף: פסים זקופים ופסים חוצים, מעל ומתחת זה לזה, פס אחד קדימה מפס לפס, כך שהאלכסון המוכר נראה. {{ui:inspector.surfaceCarbonWeave}} בוחר {{ui:surfaceTexture.carbonTwill22}}, האריגה השווה של רוב חלקי הפחמן, או {{ui:surfaceTexture.carbonTwill21}} ו-{{ui:surfaceTexture.carbonTwill31}}, שבהם הפסים הזקופים נראים ארוכים והחוצים קצרים. {{ui:inspector.surfaceSpacingCarbon}} קובע מה רוחבם של הפסים הזקופים; {{ui:inspector.surfaceCarbonCross}} הופך את החוצים לרחבים או צרים יותר לאריגה לא אחידה (0: באותו רוחב). סביב גוף רוחב הפס מעוגל מעט כך שהאריגה נסגרת ללא תפר. הסיבים הבודדים עדינים מדי להדפסה: מה שנראה הם הפסים עם החיתוכים ביניהם.

{{ui:surfaceTexture.bricks}} מניחים קיר לבנים על הגוף, עם תפרים שקועים כמו טיח. {{ui:inspector.surfaceBrickBond}} בוחר כיצד הלבנים מונחות: {{ui:surfaceTexture.bondRunning}} כמו ברוב הקירות, {{ui:surfaceTexture.bondStack}}, או עם לבנים קצרות בין הארוכות ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} ו-{{ui:inspector.surfaceBrickHeight}} נספרים מתפר לתפר ומעוגלים מעט כך שלבנים שלמות יתאימו: סביב כוס, מקצה לקצה של צד קופסה ומהתחתית עד החלק העליון; {{ui:inspector.surfaceBrickJoint}} קובע מה רוחבם של התפרים. תחת {{ui:inspector.more}}, {{ui:inspector.surfaceBrickVary}} גורם לכל לבנה לשכב מעט עמוק יותר, כמו בקיר ישן.

{{ui:surfaceTexture.squares}} ו-{{ui:surfaceTexture.triangles}} מניחים אריחים בגודל אחד ברשת על הגוף, בולטים או לחוצים פנימה, כשהדפנות שלהם חתוכות תלולות ונקיות; המשולשים עומדים בשורות, מצביעים למעלה ולמטה לסירוגין. {{ui:inspector.surfaceSpacingSquares}} או {{ui:inspector.surfaceSpacingTriangles}} ו-{{ui:inspector.surfaceTileGap}} נשארים בדיוק כפי שהגדרתם – ריבועים של 3.2 מ"מ, במרחק 3.2 מ"מ זה מזה, הם שמונה קווים של דיזה 0.4 מ"מ כל אחד ומודפסים נקי. הרשת ממורכזת בכל פאה; סביב גוף עגול הרווח מעוגל מעט כך שמספר שלם מקיף את הגוף. עם {{ui:inspector.surfaceTileFromBottom}} השורה הראשונה מתחילה ממש בקצה התחתון ויורדת אל השכבה הראשונה, שבה שולי ההדבקה (brim) מחזיקים אותה. לאריחים רק בחצי התחתון של שני צדדים, בחרו את שתי הפאות והניחו גוף עזר על החצי העליון עם {{ui:surfaceTexture.maskExclude}} תחת {{ui:inspector.surfaceMask}} (ראו להלן). תחת {{ui:inspector.more}}, ה-{{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} הופך אותם לפירמידות, {{ui:surfaceTexture.round}} ו-{{ui:surfaceTexture.dome}} לכריות.

ללוח שחמט – לקישוט או ללוח משחק – כוונו את {{ui:inspector.surfaceTileChecker}} ב־{{ui:surfaceTexture.squares}}: כל משבצת שנייה, כמו הכהות בלוח שחמט, פחות עמוקה או גבוהה בשיעור הזה. ב־100 % בולטת רק כל משבצת שנייה; עם {{ui:inspector.surfacePatternPart}} המשבצות האלה יוצאות כחלק נפרד, והלוח מודפס בשני צבעים. סביב גוף עגול עובר מספר זוגי, כך שהלוח נסגר מאחור.

כאשר {{ui:surfaceTexture.bricks}} ו-{{ui:inspector.surfacePatternPart}} פעילים, {{ui:inspector.surfaceBrickLoose}} הופך כל לבנה לגוף נפרד. הגוף נשאר כפי שהיה ונראה בין הלבנים כמישק. פתחו את האיגוד כדי להזיז, לצבוע, לעגל או למחוק לבנים בודדות; הן נשארות מדויקות, גם בקובץ STEP. {{ui:inspector.surfaceBrickSizes}} נותן ללבנים ולשורות גדלים שונים, כמו גושי אבן גסים. לבנים נפרדות מונחות רק על פאות שטוחות, 1500 לכל היותר. אם חלקן שונו ידנית, העורך שואל לפני שהוא מניח את כולן מחדש.

![קיר עם חלון ולבנים נפרדות: כמה הוסרו בפינה, אחת בולטת, ושתיים בצבע אחר.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} מניח שכבת טיח ישן על הלבנים הנפרדות, מפוררת באזורים לא סדירים שבהם נראות הלבנים. {{ui:inspector.surfaceBrickPlasterHole}} קובע את גודל האזורים ו-{{ui:inspector.surfaceBrickPlasterDepth}} קובע כמה הטיח בולט מעל הלבנים. הטיח הוא חלק נפרד, ולכן אפשר להדפיס אותו בצבע אחר.

{{ui:surfaceTexture.timber}} ו-{{ui:surfaceTexture.stones}} מיועדים לדגמי בניינים, כמו בתי רכבת דגם או דיורמה. {{ui:surfaceTexture.timber}} מרים קורות מהקיר, כשהטיח ביניהן שוכב נמוך יותר: עמודים במרחק {{ui:inspector.surfaceSpacingTimber}} זה מזה, אדן ושלב לכל קומה בגובה {{ui:inspector.surfaceTimberHeight}}, ו-{{ui:inspector.surfaceTimberRails}} לרוחבה. {{ui:inspector.surfaceTimberBracing}} בוחר כמה עץ מכילים הלוחות: {{ui:surfaceTexture.timberBraces}} נוטים לכיוון האמצע משני הקצוות, {{ui:surfaceTexture.timberCross}} יושבים מתחת לפס הנמוך ביותר, {{ui:surfaceTexture.timberKnee}} בפינות העליונות, ו-{{ui:surfaceTexture.timberMixed}} מניח תמוכות בקצוות עם צלבים ותמוכות פינה ביניהם, כמו בבתים ישנים רבים. {{ui:inspector.surfaceTimberBeam}} ו-{{ui:inspector.surfaceDepthTimber}} הופכים את הקורות לרחבות ועמוקות, {{ui:inspector.surfaceTimberGrain}} נותן להן גרעין: 0% בלי, מתחת ל-50% יותר קווים דקים יותר, מעליו שני חריצים רחבים ועמוקים – מעץ מהוקצע ועד לוחות גסים. כמו בלבנים, לוחות וקומות מעוגלים מעט כך שאלה שלמים יתאימו, מהקצה התחתון כלפי מעלה. {{ui:surfaceTexture.stones}} מניח קיר ישן של אבנים בגדלים שונים בשורות גסות, כשתפרי הטיח נמוכים יותר וכל אבן בולטת מעט בכמות משלה. {{ui:inspector.surfaceStoneRound}} נע מאבן שבורה עם קצוות חדים (0%) ועד אבני שדה מעוגלות (100%); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} ו-{{ui:inspector.surfaceSeed}} קובעים עד כמה האבנים שונות, מה רוחב התפרים וכיצד הן מונחות. שניהם צורה בלבד, בצבע אחד, ולכן {{ui:inspector.surfacePatternPart}} יכול להפוך את הקורות או את האבנים לחלק נפרד בצבע שני. על קיר מעוקל מעט עם {{ui:surfaceTexture.allRound}}, לבנים, קונסטרוקציית עץ, אבנים, ריבועים ומשולשים נחתכים בצורה נקייה לאורך התפרים שלהם גם על פאות הנוטות עד 45°; שם הדוגמה נראית ישר מלפנים, ולכן הלבנים יוצאות מעט ארוכות יותר.

{{ui:surfaceTexture.siding}} מכסה קיר בלוחות, גם לדגמי בניינים. תחת {{ui:inspector.surfaceSidingBoards}} הם שוכבים זה מעל זה ({{ui:surfaceTexture.sidingLevel}}) או עומדים זה ליד זה ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} קובע מה רוחבו של לוח. {{ui:inspector.surfaceSidingLap}} גורם ללוחות להיטות החוצה זה מעל זה: ב-100% כל לוח עובר מהקיר החוצה עד לעומקו המלא, כמו בלוחות חיפוי חופפים, וב-0% הלוחות שוכבים שטוחים עם התפר ביניהם בלבד, ברוחב ש-{{ui:inspector.surfaceSidingGap}} קובע. לוחות אופקיים מתחילים בקצה התחתון, כך שלוח שלם עומד עליו.

{{ui:surfaceTexture.roof}} מכסה גג לדגמי בניינים. תחת {{ui:inspector.surfaceRoofType}} בחרו {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} או {{ui:surfaceTexture.roofMetal}}. החלקים מונחים בשורות מהקצה הנמוך ביותר, הכרכוב, במעלה השיפוע של כל פאה, כך שלשני צדי גג גמלון יש קצוות תחתונים עבים בתחתית. {{ui:inspector.surfaceSpacingRoof}} הוא מה שחלק מראה מעצמו; {{ui:inspector.surfaceRoofWidth}} ב-0 לוקח את רוחב הכיסוי עצמו, ו-{{ui:inspector.surfaceRoofGap}} הוא הסדק בין שני חלקים. העומק הוא כמה חלק בולט בקצהו התחתון. לגג מתכת יש במקום זאת תפרים מורמים, במרחק {{ui:inspector.surfaceSpacingRoof}} זה מזה, או במרחק {{ui:inspector.surfaceRoofWidth}} כשהוא מוגדר. פאות השוכבות כמעט שטוח נשארות חלקות; סביב גג חרוטי של מגדל מספר שלם של חלקים מקיף אותו.

{{ui:archPart.scale}} מביא את {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} ו{{ui:surfaceTexture.roof}} לקנה מידה של דגמים כמו H0 (1:87), כך שיתאימו לחלונות ולדלתות באותו קנה מידה: כל מידה נקבעת לפי המקור, ולבנה ב-H0 היא באורך 2.6 מ״מ. לבנה נחשבת 225 × 75 מ״מ כולל המישק. עדיין אפשר לשנות כל מידה למטה; השינוי נשאר עד שבוחרים קנה מידה, דוגמה או כיסוי גג אחר. המישקים והעומקים לעולם אינם קטנים מ-0.2 מ״מ, כי לא היו נראים בהדפסה. {{ui:archPart.scaleOwn}} מקבל כל קנה מידה מ-1:10 עד 1:500.

הדגם {{ui:surfaceTexture.cracks}} מצמיח סדקים על פני המשטח כמו בקינצוגי, עם עיקולים, הסתעפויות ורוחב שמצטמצם לקראת הקצה. {{ui:inspector.surfaceCrackStart}} קובע היכן הם מתחילים: בשפה העליונה של אגרטל או כוס, בתחתית, מהשפה אל אמצע צלחת, או בכל מקום; תחת {{ui:inspector.surfaceCrackStyle}} הם הופכים לברק. עם {{ui:inspector.surfaceCrackGold}} החריץ מתמלא בחלק נפרד בזהב, לפילמנט שני; הוא מתלווה כשמשנים או מסירים את המרקם. תחת {{ui:inspector.more}} מגדירים הסתעפויות, זיגזג וקצוות פגומים, ו-{{ui:inspector.surfaceCrackSeed}} אחר מטיל את הסדקים מחדש.

{{ui:surfaceTexture.bark}} מניח קליפת עץ סביב גזע: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} או {{ui:surfaceTexture.barkBeech}}, כל אחת בגודל ובעומק משלה. {{ui:surfaceTexture.wood}} הופך את הגוף לחתיכת עץ: תחת {{ui:inspector.surfaceWoodType}} בחרו אלון, מילה, אשור, אורן או אגוז, תחת {{ui:inspector.surfaceWoodCut}} גזע בלי הקליפה שלו או קרש, בחיתוך משיק עם הקשתות שלו או בחיתוך רדיאלי עם קווים ישרים. {{ui:inspector.surfaceRingWidth}} הופך את הגרעין לעדין או גס. עם {{ui:inspector.surfaceEndRings}} קצוות הגזע מראים את טבעות השנים, והן תואמות את הגרעין בצדדים: הטבעות עוברות דרך כל הגוף כמו בחתיכת עץ אמיתית. תחת {{ui:inspector.more}} מוסיפים {{ui:inspector.surfaceWoodKnots}}, והטבעות מתכופפות סביבם.

עם הדגם {{ui:surfaceTexture.text}} מדביקים טקסט על הגוף כמו תווית שנלחצה: המשטח נפרש סביב המקום, כך שהאותיות שומרות על גודלן על בטן של אגרטל, על קיר משופע או מעל קצה של קופסה. {{ui:inspector.surfaceTextAround}} (0° הוא החזית, 90° הימין) ו-{{ui:inspector.surfaceTextHeight}} לאורך הציר קובעים היכן הוא ממוקם; כשהציר על X או Y, 0° הוא למעלה - כך הטקסט מונח על לוח שטוח. {{ui:inspector.surfaceDirection}} חורט אותו או מרים אותו. מעל פינה אמיתית הוא נקרע כמו מדבקה; הודעת המצב אומרת זאת אז. {{ui:prop.textVertical}} מערם גם כאן את האותיות מלמעלה למטה. כשנבחרו פאות, הטקסט תמיד נוחת עליהן, גם במקום ש-{{ui:inspector.surfaceTextAround}} ו-{{ui:inspector.surfaceTextHeight}} מכוונים מעבר להן.

כדי לשמור חלק מהגוף חלק, או לתת מרקם רק לחלק, השתמשו בגוף עזר: הניחו קופסה, גליל או כדור במקום שבו הוא צריך להיות, בחרו בו ובחרו תחת {{ui:inspector.surfaceMask}} את {{ui:surfaceTexture.maskExclude}} או את {{ui:surfaceTexture.maskOnly}}. הוא הופך שקוף, והוא נחשב כשהגוף האחר מקבל את המרקם שלו, גם כשהוא מוסתר. הסתירו או מחקו אותו לפני ההדפסה. גם גופים מוצקים אחרים יכולים להיות מסכה, אבל לא דגם מיובא, חבילה, גוף עם מרקם משלו או גוף עם יותר מ-20,000 משולשים. גם צינור או טבעת מתאימים: החלל שלהם נשאר מחוץ למסכה, כך שצינור המונח מעל גליל חלול נותן מרקם רק לדופן החיצונית ומשאיר את הפנים ואת עובי הדופן כפי שהם.

התוצאה היא רשת משולשים כמו דגם מיובא, והיא שומרת על הגוף שעליו נוצרה. בחרו בה מאוחר יותר, גם לאחר שמירה, והכרטיס מציג את ההגדרות שבהן נוצרה: שנו אותן ולחצו על {{ui:inspector.surfaceChange}}, והמרקם נוצר מחדש על אותו גוף, במקום ובגודל שבהם הגוף בעל המרקם עומד כעת. {{ui:inspector.surfaceRemove}} מחזיר את הגוף הפשוט. גופי מסכה נחשבים שוב כשמשנים את המרקם: הסתירו אותם במקום למחוק אותם אם ייתכן ששוב תרצו לשנות אותו. ביטול פעולה מחזיר גם כל אחד מהשלבים האלה. לאחר {{ui:inspector.surfaceChange}} הכרטיס נשאר על קבוצת המרקם שעבדתם עליה, והכפתור נשאר בטווח הראייה בתחתית הלוח בזמן שגוללים בין ההגדרות. קשה להבחין בדגם על גוף לבן: {{ui:inspector.surfaceLook}} מציג את הגוף באפור פשוט. זה מראה בלבד – הגוף, צבעו ומה שמייצאים נשארים כפי שהם.
גוף עם מרקם שומר על השיפוע וההיצרות של הגוף שמתחתיו: הכרטיסים {{ui:inspector.slope}} ו-{{ui:inspector.narrow}} מציגים אותם באפור. כדי לשנות אותם לחצו על {{ui:inspector.surfaceRemove}}, שנו אותם והחילו את המרקם מחדש.

להדפסה בשני צבעים, הפעילו {{ui:inspector.surfacePatternPart}}, עם כל דגם: הדגם הופך לחלק נפרד, ו-{{ui:inspector.surfacePatternColor}} נותן לו את צבעו – בהתחלה צבע הבולט מול הגוף, בפעם הבאה זה שבחרתם אחרון. כשהוא יוצא מהגוף, החלק הוא מה שבולט, והגוף נשאר כפי שהיה; כשהוא נכנס לגוף, הגוף מקבל את הדגם חתוך והחלק ממלא את החיתוך עד המשטח, כמו הזהב של הסדקים. שניהם יחד בחבילה: הם זזים יחד, כל אחד שומר על צבעו, וקובץ 3MF מכיל אותם כשני חלקים עבור הסלייסר. שנו או הסירו את המרקם כקודם; חלק הדגם מתלווה. עם כמה קבוצות מרקם, כולן צריכות ללכת לאותו כיוון, החוצה מהגוף או פנימה אליו; דגם הפועל בשני הכיוונים נשאר אחד עם הגוף.

## צביעה בכמה צבעים

להדפסה בכמה צבעים, {{ui:paint.title}} צובע חלקים של גוף ישירות בעיצוב: פאה, דופן עגולה, פנים של חור, כתם עגול או אזור שמציירים סביבו. זה עובד כמו כלי הצביעה של הסלייסרים, אבל הצבע נשמר עם העיצוב. בחרו גוף אחד ולחצו על {{ui:paint.title}} בקבוצה {{ui:editor.section.surface}}, ליד {{ui:inspector.surfaceTexture}}. הלוח מציע את צבעי העיצוב שלכם, ו-{{ui:paint.customColor}} מערבב צבע משלכם. מתחתם, ב-{{ui:paint.basicColors}} יש את צבעי כרטיס הצבעים של צורה. אחר כך צובעים בתצוגה באחד משישה כלים:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: לחיצה ממלאת את הפאה עד הקצוות החדים שלה, כמו דלי הצבע של תוכנת ציור: החלק העליון של קופסה, דופן של גליל, רצפה של כיס או פנים של חור, כל אחד בלחיצה אחת. {{ui:paint.angle}} קובע עד כמה חד צריך להיות קצה כדי לעצור את המילוי; ב-90° הוא עובר מעל הקצוות של קופסה.
- {{ui:paint.mode.circle}}: לחיצה מניחה כתם עגול בקוטר {{ui:paint.diameter}} שהוגדר על המשטח, ממורכז היכן שלחצתם, גם על משטח מעוקל. הוא נעצר בקצוות החדים של הגוף ולעולם אינו עובר לגב של דופן.
- {{ui:paint.mode.brush}}: החזיקו את כפתור העכבר או העט לחוץ על הגוף וציירו קו ברוחב {{ui:paint.diameter}}. הוא עוקב אחרי המשטח מעל עיקולים וקצוות ולעולם אינו עובר לגב של דופן. בעט או בלוח ציור, {{ui:paint.pressure}} גורם למגע קל לצבוע דק יותר, עד חמישית מהקוטר: טוב לעיניים, שיניים וקווים עדינים. [[Ctrl]] וגלגלת העכבר, או המקשים [ ו-], מגדילים או מקטינים את המברשת או את העיגול; כדור שקוף על הגוף מראה היכן הוא צובע. עם {{ui:paint.ball}} העיגול והמברשת צובעים את כל מה שבתוך הכדור, גם סביב קצוות ובתוך חללים, כמו הכדור של הסלייסרים.
- {{ui:paint.mode.height}}: לחיצה צובעת פס בגובה {{ui:paint.band}} ישר סביב כל הגוף בגובה הזה, כמו סרט ראש; טבעת שקופה מראה היכן הוא עובר.
- {{ui:paint.mode.lasso}}: החזיקו את כפתור העכבר לחוץ וציירו סביב אזור. מה שרואים בתוך הצורה נצבע; גב הגוף שמאחוריה לא.
- {{ui:paint.mode.magnet}}: לחצו בערך לאורך קצה, והקו מוצא אותו: במקום שבו המשטח מתכופף, מתאר הגוף מול מה שנמצא מאחוריו, או גבול של צבע שכבר עליו. לחצו על הנקודה הראשונה, לחצו לחיצה כפולה או הקישו [[Enter]] כדי לסגור אותו; [[Backspace]] מחזיר נקודה אחרונה, [[Esc]] זורק את הקו. מה שרואים בתוכו נצבע, כמו בלאסו: כדי למלא עין שציירתם סביבה עם המברשת, לחצו פעם אחת סביב הגבול שלה. הוא מרגיש גם את העיקולים העדינים של משטח מעוצב, כמו שפת ארובת עין. {{ui:paint.smooth}} מחליק את הקו לפני שהוא מונח, גם בלאסו; פינות נשארות במקומן.

![קופסה שצבועה בשלושה מהכלים: החלק העליון שלה ממולא בצהוב, עיגול לבן בחזית וכוכב ירוק שצויר מסביב בצד, ולידה לוח הצביעה.](shot:paint)

אפשר לצבוע כמה גופים יחד, למשל קיר של לבנים: בחרו את כולם ופתחו את {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} ו{{ui:paint.mode.height}} צובעים אז כל גוף נבחר שהם מגיעים אליו, {{ui:paint.mode.fill}} ו{{ui:paint.mode.circle}} את הגוף שלוחצים עליו. כל גוף נשאר גוף בפני עצמו, ומשיכה אחת על כולם היא צעד אחד לביטול. כשהלאסו מצויר על כמה גופים הוא מדלג על מה שגוף אחר מסתיר: גופים שעומדים מאחור, והפאות שבהן שתי לבנים נוגעות זו בזו.

{{ui:paint.eraser}} מסיר שוב את הצבע באותם כלים, {{ui:paint.clear}} מסיר את כולו בבת אחת. כל משיכה היא שלב נפרד, כך ש-[[Ctrl]]+[[Z]] מחזיר את האחרונה. בין משיכות כפתור העכבר הימני מסובב את התצוגה כרגיל; {{ui:paint.done}} או [[Esc]] סוגרים את הלוח. {{ui:paint.gaps}} מסדר: כתמים של צבע אחד הקטנים מ-{{ui:paint.gapArea}} מקבלים את הצבע שסביבם, כך שכתמים תועים נעלמים והמדפסת מחליפה צבע פחות פעמים.

הקצוות של עיגול או לאסו נחתכים לתוך רשת המשולשים של הגוף, כך שעיגול על פאה של קופסה הוא עגול, לא כמה משולשים, והגוף נשאר סגור. הצבע שייך לגוף: הוא זז ומסתובב איתו, נמתח איתו כשמשנים את גודלו, ומשיכה שאינה מוצאת דבר אחרי שינוי מושמטת. ייצוא 3MF כותב את הצבע כפאות צבועות, ש-OrcaSlicer, Bambu Studio ו-PrusaSlicer מדפיסים עם הפילמנטים שלהם (ראו [קבצים ושמירה](chapter:files-and-saving)); גם OBJ שומר על הצבעים, STL נשאר בצבע אחד. ולהפך, 3MF שנצבע באחד מהסלייסרים האלה מביא את הפאות הצבועות שלו כצביעה על הגוף, ואפשר לשנות אותה כמו צביעה שלך.

קבוצה שנחתכה לגוף אחד, למשל קופסה עם החורים שלה, נצבעת כגוף אחד: צבעו אותה לאחר חיתוך החורים, והצבע שלה נשאר כשמשנים את הקבוצה בקבוצה פתוחה. החלקים של חבילה נצבעים אחד אחד. גוף צבוע שמקבצים עם אחרים או שחותכים בו חור שומר על הצבע שלו: הקבוצה מתחילה כאשר {{ui:inspector.multicolor}} דולק. כאשר {{ui:inspector.multicolor}} כבוי, הקבוצה מוצגת בצבע אחד. קבוצה שבה {{ui:inspector.multicolor}} דולק שומרת על צבעיה כשמעגלים או משפעים את הקצוות שלה, מרוקנים אותה עם הדפנות פנימה, מוחקים פאות, מפשטים אותה או מפצלים אותה; אחרי {{ui:editor.tool.offset}}, {{ui:inspector.surfaceTexture}} או חילול עם הדפנות החוצה הצבעים עלולים להיעלם, ואז שורת המצב אומרת זאת. רשת מיובאת שאינה סגורה נצבעת על המשולשים שלה.

## אגרטל

{{ui:shape.vase}} הוא גוף בפני עצמו לאגרטלים, עציצים ואהילז מנורה. המידות שלו נמצאות תחת {{ui:inspector.properties}}, הצורה שלו בכרטיס {{ui:inspector.vaseForm}} והדגם שלו בכרטיס {{ui:inspector.vasePattern}}; אפשר לשנות הכול בכל עת, גם אחרי השמירה:

![אגרטל עם ההגדרות שלו: קודם קוטר וגובה, ומתחתיהם הצורה והדוגמה בכרטיסים נפרדים.](shot:vase)

- {{ui:prop.vaseProfile}}: בקבוק, בטנית, קערה עם צוואר, חבית, גליל או משפך. הגובה והקוטר הרחב ביותר הם המידות של הצורה עצמה: גררו את הידיות, או הקלידו {{ui:prop.vaseDiameter}} ו-{{ui:prop.height}}.
- {{ui:prop.vaseSection}}: עיגול, מצולע עם פינות מעוגלות או גל (רך, מחודד, קשתות או סנפירים). {{ui:prop.vaseTwist}} מסובב אותו לאורך הגובה, {{ui:prop.vaseSway}} גורם לו להתנדנד קדימה ואחורה.
- {{ui:prop.vaseVaseMode}}: כשהאפשרות מופעלת, האגרטל הוא גוף מלא עבור מצב האגרטל של הסלייסר (נקרא גם spiralize): הסלייסר מדפיס דופן אחת בספירלה ומשמיט את החלק העליון ואת המילוי. {{ui:prop.vasePrintView}} מציג אותו כפי שיודפס, כלי דק הפתוח בחלקו העליון; כשהאפשרות כבויה רואים את הגוף המלא. כש-{{ui:prop.vaseVaseMode}} כבוי, האגרטל מקבל דופן ותחתית אמיתיות להדפסה רגילה. כש-{{ui:prop.vaseBottom}} הוא 0 מ"מ, לאגרטל החלול אין תחתית: צינור פתוח בשני קצותיו, לפעמונים, פיות ולצינורות. {{ui:prop.vaseRimEdge}} ו-{{ui:prop.vaseBaseEdge}} מעגלים או משפעים את השפה העליונה ואת הקצה החיצוני של התחתית, לכל אחד {{ui:lid.topEdgeSize}} משלו. באגרטל חלול השפה מעוצבת מבחוץ ומבפנים, לכל היותר חצי דופן מכל צד, וכך מתקבלת שפה עגולה לגמרי; דגם על הדופן ומרקם פני שטח נשארים כפי שהם.

{{ui:prop.vaseSection2}} מערבב את חתך הרוחב לחתך שני לאורך הגובה, למשל מעיגול בתחתית למשושה בחלק העליון.

אגרטל חדש הוא חלק. הכרטיס {{ui:inspector.vasePattern}} מציג כל דגם כאריח עם תמונה שלו, מחושבת באופן שבו האגרטל יקבל אותו. מלבד חריצים, פסים, חיבורי וורונוי ופאות יש תבליטים מורמים כגון {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} או {{ui:vase.effectHexagons}}, דגמים שמחושבים מנוסחאות כגון {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} או {{ui:vase.effectHammered}}, ו-{{ui:vase.effectLeaves}} עם שורה של צורות עלים משלו; עם {{ui:vase.leafOwn}} מציירים חצי עלה בעצמכם. {{ui:vase.effectPicture}} מניח על האגרטל תמונה משלכם או {{ui:prop.vasePatternText}} מוקלד בתור תבליט: מקומות בהירים בולטים, כהים שוכנים עמוק יותר, על כל השטח, כרצועה סביב האגרטל או פעם אחת. התבליט שוכן על הצורה של האגרטל עצמו והרקע שביניהם שקוע ב-{{ui:prop.vaseReliefDepth}}, כך שדבר אינו בולט מחוץ לקו המתאר; {{ui:prop.vasePatternCount}} קובע כמה פעמים הדגם חוזר סביב, {{ui:prop.vaseZoneFrom}} ו-{{ui:prop.vaseZoneTo}} קובעים היכן הוא מתחיל והיכן מסתיים. במקום שבו האגרטל מצטמצם, הדגם קטן יחד איתו; {{ui:prop.vaseLeafFixed}} שומר עליו באותו גודל ומציב במקומו פחות חזרות סביב הצוואר. תחת {{ui:inspector.more}} נמצאות ההגדרות המדויקות יותר ו-{{ui:prop.vasePrintFriendly}}, שפועל כברירת מחדל: כל קצה תחתון של תבליט עולה אז בזווית של 45° לכל היותר, כך שהאגרטל מודפס בלי תמיכות. אם דגם מגיע אל הצוואר, במקום שבו יושב מכסה, הכרטיס מציע להשאיר את הצוואר חלק. בזמן שגוררים מחוון, התצוגה מראה את האגרטל בקירוב ובונה אותו במלואו כשמשחררים.

{{ui:inspector.vaseDraw}}, גבוה בהגדרות האגרטל, פותח חלון גדול משלו מעל אזור העבודה: בו מציירים את האגרטל בעצמכם, במילימטרים אמיתיים. מזיזים אותו בכותרת שלו ומגדילים אותו מהפינה; האגרטל בתצוגה עוקב אחרי כל שינוי. {{ui:vaseDraw.tabProfile}} מציג אותו מהצד: גררו את הנקודות, העליונה קובעת את הגובה, הרחבה ביותר את הקוטר; {{ui:vaseDraw.handle}} נותן לנקודה זווית, {{ui:vaseDraw.corner}} נותן שבר. {{ui:vaseDraw.tabSection}} מציג את חתך הרוחב מלמעלה, ו-{{ui:prop.vaseDrawSymmetry}} משקף או חוזר על מה שמציירים. {{ui:vaseDraw.tabTwist}} מצייר את הפיתול כעקומה לאורך הגובה. קובץ SVG מתוכנת ציור הופך לחתך הרוחב או לצורת הגוף, והרשת של אגרטל דגם (STL, 3MF, OBJ) הופכת לצורת הגוף. אפשר להניח תמונה של אגרטל מאחורי הציור כדי לעקוב אחריה, או ש-{{ui:vaseDraw.takeOutline}} ייקח את קו המתאר שלה. {{ui:vaseDraw.trace}} עושה את אותו הדבר עם הגדרות: {{ui:vaseDraw.traceThreshold}} קובע עד כמה הגוף צריך לבלוט מהרקע, {{ui:vaseDraw.tracePoints}} (3 עד 40) ו-{{ui:vaseDraw.traceCorners}}; צורת הגוף החדשה מופיעה תחילה באדום מעל התמונה והופכת לצורת האגרטל עם {{ui:vaseDraw.traceApply}}. כשהאגרטל עומד מול רקע עמוס (מדף, חדר), החיפוש אינו מוצא אותו; אז **{{ui:vaseDraw.traceLasso}}** תופס אותו: לחצו בקירוב סביב האגרטל, בין שתי לחיצות הקו עוקב אחרי הקצה בעצמו, ולחיצה על הנקודה הראשונה, לחיצה כפולה או [[Enter]] סוגרים אותו. צורת הגוף נלקחת אז מהלאסו; {{ui:vaseDraw.traceLassoOff}} נותן לחיפוש לנסות שוב. גרירה אחת של העכבר היא צעד אחד של ביטול פעולה; בזמן הגרירה התצוגה מראה את האגרטל בקירוב. צורת הגוף מצוירת משמאל לציר, כמו בסקיצה שמסובבים סביב ציר; הצד הימני הוא תמונת הראי שלה. כשמסיימים, הכפתור **{{ui:inspector.vaseDrawDone}}** בתחתית סוגר את החלון: כל מה שציירתם כבר נמצא על האגרטל.

![החלון לציור האגרטל: קו המתאר עם הנקודות שלו על נייר מילימטרי, ולידו השדות של הנקודה הנבחרת.](shot:vase-drawing)

עורכים את הקו כמו בסקיצה. מחזיקים [[Alt]] ([[Option]] ב-Mac) וגוררים את הקו בכל מקום כדי לכופף אותו; הנקודות נשארות במקומן. [[Alt]] ולחיצה על נקודה מחליפים בין {{ui:vaseDraw.corner}} ל-{{ui:vaseDraw.round}}, ו-[[Alt]] בזמן אחיזה בידית מפצל אותה, כך שרק הצד הזה זז. לחיצה כפולה על הקו מוסיפה נקודה. כאשר {{ui:sketch.refine}} פעיל, לחיצה אחת על הקו מוסיפה נקודה ולחיצה על נקודה מסירה אותה, בזו אחר זו, עד שלוחצים [[Esc]]. כפתורי התצוגה נמצאים למעלה משמאל, כמו בסקיצה, ו-{{ui:inspector.snapGrid}} למטה מימין קובע את הצעד שאליו הנקודות נצמדות. תחת {{ui:vaseDraw.groupPhoto}} קובעים בעזרת מחוונים מה הגובה והרוחב האמיתיים של העצם שבתמונה.

בראש הכרטיס {{ui:inspector.vaseForm}}, {{ui:vase.purpose}} קובע למה הגוף מיועד: {{ui:shape.vase}} או {{ui:vase.purposePot}} (גם לעציץ יש בספרייה אריח משלו). עציץ מקבל צורות גוף משלו ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), דופן אמיתית, חורי ניקוז וצלחת תחתית, וכרטיס {{ui:vase.purposePot}} עם כל מה ששייך לכך. המתג {{ui:prop.vaseDrainHoles}} מפעיל ומכבה את חורי הניקוז; השורות שמתחתיו קובעות כמה יש ומה רוחבם. {{ui:prop.vaseDrainCenter}} מוסיף באמצע חור בקוטר משלו; ה{{ui:prop.vaseDrainAround}} עומדים על {{ui:prop.vaseDrainRing}} שניתן לכוונן (ב־0 לפי התחתית), החל מ{{ui:prop.vaseDrainStartAngle}}. חורים שלא נכנסים מושמטים, והבדיקה אומרת למה. הסיבה מופיעה גם ישירות מתחת לשדות החורים. {{ui:prop.vaseSaucer}} מציע צלוחית שהעציץ עומד בה, כ-{{ui:vase.saucerFormPlate}} או כ-{{ui:vase.saucerFormHug}}, ישרה או עם {{ui:prop.vaseSaucerRise}} שעוטף חצי מסביב לעציץ; {{ui:vase.saucerDocked}} היא קערה שיושבת צמודה מתחת לעציץ וממשיכה את קו המתאר שלו כלפי מטה, מוחזקת בסיכות או במגנטים. {{ui:prop.vaseInnerPot}} מוסיף עציץ עם חורים בתחתיתו להרמה לצורך השקיה; הוא שומר על מרחקו מהדופן הפנימית גם במקום שבו לעציץ יש סנפירים או קשתות. {{ui:prop.vaseWallMount}} נותן לעציץ גב שטוח עם מסילה ומפרס מחזיק שמבריגים לקיר; העציץ מחליק פנימה מלמעלה ומסתיר את הברגים. {{ui:vase.partsAssemble}} מרכיב את צלחת התחתית, העציץ הפנימי, מכסה או המחזיק סביב העציץ, כדי לראות איך הם מתאימים, ובודק אותם זה מול זה: הכרטיס מציין כל זוג שמתנגש זה בזה, או אומר {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} פורס אותם מחדש להדפסה.

הבחירה השלישית תחת {{ui:vase.purpose}} היא {{ui:prop.vaseLamp}} (גם לה יש בספרייה אריח משלה). היא מקבלת צורות אהיל שמודפסות בלי תמיכות ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), דופן דקה ונושא לשקע: עם {{ui:prop.vaseLampSpokes}} הלוח סביב השקע הופך לטבעת המוחזקת בחישורים, כך שאור ואוויר חם עוברים. {{ui:vase.lampOnBase}} מציב את האהיל, בלי תחתית, על בסיס משלו עם דיסק LED או שקע הברגה בתוכו ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); הכבל יוצא בגב הרגל. {{ui:vase.lampWall}} יוצר מנורת קיר: החצי הקדמי של האהיל עם גב שטוח, ולוח אחורי עם חורי ברגים כחלק בפני עצמו. {{ui:prop.vaseLampBulb}} מחזיק נורה נפוצה (או מידות משלכם) מול האהיל: בדיקת ההדפסה אומרת אם היא מתאימה וכמה קרוב היא מגיעה לדופן. במצב האגרטל של הסלייסר האהיל עומד על בסיס או מעל דיסק LED ומודפס בלי שכבות תחתית.

הכרטיס {{ui:inspector.vaseFloor}} מכיל את מה שהגוף צריך מלבד הצורה שלו. באגרטל חלול: חורי ניקוז עם שיפוע לעברם, רגל חלולה, דופן פתוחה ({{ui:prop.vaseCutout}}: וורונוי, חלת דבש, מעויינים או עיגולים, לפנסים ולסלים) ו-{{ui:prop.vaseLamp}}, תלויה, עומדת על שקע, מעל דיסק LED, על בסיס משלה או על הקיר. באגרטל מלא, {{ui:prop.vaseReinforce}} חותך חריצים דקים שדרכם הסלייסר מדפיס צלעות בפנים או דופן כפולה במצב האגרטל שלו, ברציפות אחת. חריצים לרגליות גומי מתאימים לשניהם. {{ui:prop.vaseRubberFootRing}} ו־{{ui:prop.vaseRubberFootStartAngle}} קובעים היכן הם נמצאים, כמו מעגל חורי הניקוז; ב־0 כל שקע יושב ליד השפה. חור ניקוז שהיה נכנס לשקע מושמט, והבדיקה אומרת זאת. {{ui:prop.vaseWatertight}} מעלה את הדופן והתחתית של אגרטל חלול ל-1.6 מ"מ לפחות.

בכרטיס {{ui:inspector.vaseParts}} האגרטל מקבל את האביזרים שלו. את {{ui:prop.vaseLegs}} אפשר ליצוק כחלק מהאגרטל, כך שהן חלק ממנו, או להכין להחדרה, עם שקעים בתחתית; מעמד מחזיק את האגרטל מלמטה. {{ui:prop.vaseSaucer}} אוספת את המים, או מוסתרת ברגל. באגרטל חלול אפשר להוסיף {{ui:prop.vaseInsert}}: תוספת לצמחים, תוספת עם מאגר מים לעציץ שמשקה את עצמו, מחזיק לגבעולים או לצינורות מים. {{ui:prop.vaseLid}} נדחס על השפה, נכנס בנקישה לחריץ או מוברג על הברגה בדופן. כ-{{ui:vase.lidTeapot}} החלק העליון של האגרטל עצמו הופך למכסה, כמו בקומקום תה: {{ui:prop.vaseLidHeight}} (או {{ui:prop.vaseLidJoint}}, מהתחתית) קובע כמה, הדגם והפיתול נמשכים מעבר לחיבור, שפה מחזיקה אותו בפתח, ו-{{ui:prop.vaseLidKnob}} מוסיף ידית שמודבקת בחור בחלק העליון. {{ui:inspector.vasePartsMake}} פורס את החלקים ליד האגרטל כגופים בפני עצמם, מוכנים להדפסה, הפוכים במקום שבו כך מודפס טוב יותר. לאגרטל כבר יש את השקעים, החריץ או ההברגה. כש-{{ui:prop.vaseVaseMode}} פועל אין כאלה: רגליים לתקיעה, מכסה ננעל, מכסה מוברג ומכסה קומקום צריכים אגרטל חלול. אחרי שינוי הגדרה יש לפרוס אותם מחדש: החלקים מקודם מוחלפים. אם חלק אינו מתאים לאגרטל הזה, העורך מודיע על כך, למשל כשתוספת לא תעבור בצוואר צר. יש לפחות שלוש רגליים; עם רגליים אין שקעים לרגליות גומי, והחורים בתחתית הם התושבות של רגליים לתקיעה – {{ui:vase.legsNone}} תחת {{ui:prop.vaseLegs}} מסיר אותם.

הכרטיס {{ui:inspector.vasePrint}} מספר מה האגרטל דורש להדפסה: המשקל שלו ב-{{ui:prop.vaseMaterial}} שנבחר ואורך הפילמנט – באגרטל מלא מחושב עבור מצב האגרטל של הסלייסר, קו אחד לאורך הדופן. להלן הערות על ההדפסה: תליה של יותר מ-45° והיכן היא, דופן דקה מדי, מה צריכים מכסה, מנורה או רגליים, והגדרות הסלייסר לצלעות ולדופן כפולה. מכסה של קומקום נבדק כפי שהוא מודפס, הפוך על החלק העליון שלו: שם כתף שמצטמצמת לעבר השפה יוצרת תליה. שורה צבעונית למעלה מסכמת: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} או {{ui:vase.verdictNotes}}. בתבליט ההערות מציינות גם קצוות תחתונים שתלויים ורכיבי דגם דקים מדי להדפסה.

{{ui:prop.vaseQuality}} קובע עד כמה האגרטל מחולק דק למשולשים: דק יותר נראה חלק יותר, אבל מאט את העורך באגרטלים גדולים.

אגרטל עגול פשוט הוא גוף מדויק, כמו סקיצה מסובבת: עיגול בתור {{ui:prop.vaseSection}}, בלי דגם, שפה וקצה תחתית ישרים, ובלי שום דבר חתוך בו (בלי חורי ניקוז, דופן פתוחה, מכסה, מנורה, רגליים, רגל חלולה, שקעים לרגליות או מסילת קיר). אז אפשר להפעיל עליו {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} ו-{{ui:editor.tool.deleteFace}}, וייצוא STEP כותב את הדופן המעוקלת האמיתית שלו. כל אגרטל אחר נשאר רשת משולשים.

## Patties: לוח דגם

{{ui:shape.patties}} הוא לוח שטוח שנושא דגם: סטנסיל לזיגוג או לצבע, חותמת, מחצלת לגלגול מרקם בחימר, תחתית לסיר, פתח אוורור. אפשר למצוא אותו בספרייה תחת {{ui:library.section.decorative}}. הלוח נבנה מההגדרות שלו בכל פעם, ולכן אפשר לשנות הכול בכל עת, גם אחרי השמירה:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} תחת {{ui:patties.group.patterns}}, שצורותיהם משתלבות זו בזו; תחת {{ui:patties.group.figures}} לב, טיפה, ירח, צלב, עלה, כף רגל של חיה, משושה או כוכב, וכל אחד מהם הוא דמות בפני עצמה. בחירת דגם מכוונת אותו לנקודת פתיחה טובה; השורות שמתחת מציגות אז רק את מה שהדגם משתמש בו. השורה שמתחת לשדה אומרת כמה דמויות יש ללוח וכמה מהלוח הן תופסות.
- {{ui:prop.pattiesMode}}: הדמויות נחתכות דרך הלוח, עומדות עליו, לחוצות לתוכו, או באות לבדן בלי לוח. דמויות לבדן, שהפכו לחור וקובצו עם גוף, חותכות את הדגם שלהן בגוף הזה.
- {{ui:prop.pattiesGap}}: הרוחב המינימלי של הלוח בין שתי דמויות, במילימטרים. אף מוט בין שתי דמויות אינו דק יותר, כך שסטנסיל נשאר בחתיכה אחת והמוטות שלו ניתנים להדפסה. בין עלי הכותרת של פרח המוטות הם בחצי מהרוחב הזה, אבל לפחות 0.4 מ"מ, שהוא קו אחד של דיזה רגילה. עם {{ui:patties.mode.raised}} הגשרים הם רק חריצים בין הצורות ואינם מודפסים, ולכן הם יורדים עד 0.2 מ"מ בצעדים של 0.05 מ"מ: חריצי טיח דקים בין לבנים לרכבת מודל. {{ui:prop.pattiesFrame}} הוא הקצה המלא סביב הדגם.
- {{ui:prop.pattiesBulge}}: מעל 0 הדמויות גדולות ביותר בנקודה אחת וקטנות ככל שמתרחקים ממנה, מתחת ל-0 זה הפוך. שתי שורות המוקד מזיזות את הנקודה הזו; בטבעות יש שורה אחת, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} או {{ui:patties.layout.polar}}. בטבעות כל דמות שומרת על צורתה וגדלה עם הטבעת שלה, והמוטות רחבים בשפה כמו באמצע.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} {{ui:prop.pattiesSeed}} אחר מנער אותם מחדש; לוח החורים שומר על המידות שלו, כך שהווים מתאימים.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

עם {{ui:patties.group.figures}} דמות אחת חוזרת: לב, טיפה, ירח, צלב, עלה, כף רגל של חיה, משושה או כוכב - או אחת משלכם. {{ui:inspector.pattiesMotifLoad}} לוקח אותה מציור (SVG) או מתמונה (PNG, JPG), שקו המתאר שלה נעקב. חורים בתוך הדמות ממולאים, כך שדבר אינו נופל מסטנסיל. הדמות שלך קובעת כמה צפופות השורות. אם הצדדים שלה מחודדים, כמו משושה השוכב על צלעו השטוחה, היא יוצאת מעט קטנה יותר כדי שהשורות ישתלבו זו בזו כמו בחלת דבש; עם פחות דמויות לרוחב היא גדלה שוב. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} ו-{{ui:patties.outline.star}} תחת {{ui:prop.pattiesOutline}} נותנים ללוח פינות: משושה, משולש, כוכב. {{ui:prop.pattiesCorners}} או {{ui:prop.pattiesPoints}} קובע כמה יש, מ-3 עד 12. הלוח מתחיל עם כל צלעותיו שוות; אם מותחים אותו לגודל אחר, הוא נמתח.

{{ui:patties.outline.fan}} תחת {{ui:prop.pattiesOutline}} יוצר סטנסיל לספל או לעציץ. מודדים את קוטר הכלי בחלקו העליון ובחלקו התחתון ואת אורך הצד שלו, ומקלידים אותם: הלוח הופך לצד של הכלי, פרוס שטוח. מודפס בעובי של 0.6 עד 1 מ"מ הוא מתכופף סביב הכלי, ושורות הדגם רצות ישר סביבו. {{ui:prop.pattiesSeamless}} משאיר רק חצי מוט בכל קצה, כך שהדגם נמשך במקום שבו הקצוות נפגשים.

{{ui:inspector.pattiesSvg}}, מתחת להגדרות, שומר את קצה הלוח ואת כל דמות כציור במילימטרים, למכונת חיתוך בלייזר או לפלוטר חיתוך.

לוח דגם הוא גוף מדויק: הוא מקבל עיגולי קצה, פאזות וחורים ונכנס לייצוא STEP. דגמים גדולים מאוד נשארים רשת משולשים, שאפשר עדיין לקבץ, לחתוך ולייצא כ-STL או 3MF.

## מסגרת לתמונה

{{ui:shape.pictureFrame}} היא מסגרת לתצלום או להדפס, עם שקע מאחור לזכוכית, לתמונה, לפספרטו ולגב. אפשר למצוא אותה בספרייה תחת {{ui:library.section.decorative}}. היא שוכבת על הגב, עם החזית כלפי מעלה, כי כך היא מודפסת בלי תמיכות. המסגרת נבנית מההגדרות שלה בכל פעם, ולכן אפשר לשנות הכול בכל עת:

![מסגרת לתמונה השוכבת על הגב, עם החזית כלפי מעלה, כפי שהיא מודפסת.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} או {{ui:pictureFrame.pictures.hinge}}, לשתי תמונות באותו גודל. זו לצד זו הן חולקות סרגל אחד באמצע, והמסגרת נתלית על הקיר כיחידה אחת. עם ציר אלה שתי מסגרות שעומדות על מדף כמו ספר פתוח: {{ui:inspector.separateParts}} מפריד ביניהן, וכך אפשר להדפיס כל אחת לבדה, על הגב. אחר כך השחילו בכל ציר חתיכת פילמנט בעובי 1.75 מ״מ בתור פין; השורה שמתחת להגדרה אומרת באיזה אורך. הציר צריך צד ישר, ולכן אליפסה מקבלת את הסרגל המשותף. אם יש למסגרת לשוניות מסתובבות, אחרי ההפרדה בחרו כל מסגרת יחד עם הלשוניות שלה והשתמשו ב-{{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), כדי שיזוזו יחד. עם {{ui:pictureFrame.hingeFlat}} שתי המסגרות נסגרות שטוח, פנים אל פנים, כמו ספר, ושום דבר לא לוחץ על הציר; לשם כך הוא בולט מעט מלפנים. כשהאפשרות כבויה שום דבר לא בולט, אבל המסגרות מתקפלות רק בערך עד חצי הדרך.
- {{ui:pictureFrame.format}}: גודל נפוץ כמו 13 × 18 ס״מ או A4, או {{ui:pictureFrame.formatOwn}} עם {{ui:pictureFrame.artWidth}} ו-{{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} הוא כמה המסגרת עולה מלפנים על שולי התמונה. {{ui:pictureFrame.swap}} הופך תמונה לאורך לתמונה לרוחב ולהפך; התליות נשארות למעלה, ולכן בתמונה לרוחב הן בצלע הארוכה. {{ui:prop.length}}, {{ui:prop.width}} ו-{{ui:prop.height}} למעלה הם המידות החיצוניות של המסגרת כולה. שינוי שלהן רק מותח את המסגרת המוכנה, יחד עם הפרופיל וחורי התלייה; {{ui:pictureFrame.artWidth}} ו-{{ui:pictureFrame.artHeight}} בונים אותה מחדש.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} ו-{{ui:pictureFrame.backerThickness}} קובעים כמה עמוק השקע. עם {{ui:pictureFrame.mat}} מונח פספרטו לפני התצלום; {{ui:pictureFrame.matBorder}} הוא הרוחב שבו הוא נראה סביב התצלום, והמסגרת גדלה באותה מידה.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (עם {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} או {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} או {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} ו-{{ui:pictureFrame.profileHeight}} הם מידות הסרגל, {{ui:pictureFrame.relief}} קובע כמה עמוקה הצורה שלו, ו-{{ui:pictureFrame.edgeBreak}} מוריד את החדות משני הקצוות הנראים.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} או {{ui:pictureFrame.edge.zigzag}}, עם {{ui:pictureFrame.edgeAmplitude}} ו-{{ui:pictureFrame.edgePitch}}. הדוגמה מרווחת כך שהיא נסגרת באופן שווה מסביב למסגרת.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} או {{ui:pictureFrame.hangers.two}} חורץ חריצים בצורת חור מנעול בגב הסרגל העליון. קבעו בקיר מסמר או בורג עם ראש עד 8 מ״מ, הכניסו את הראש דרך החור העגול והניחו למסגרת להחליק למטה. החריצים נפתחים לכיוון משטח ההדפסה, כך שהמסגרת עדיין מודפסת בלי תמיכות.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} או {{ui:pictureFrame.turnButtons.two}} מוסיף בגב תפסים מסתובבים קטנים שמחזיקים את לוח הגב בלי הדבקה. הם מודפסים במקומם יחד עם המסגרת, כל אחד בשקע משלו ליד הפלץ. הכניסו זכוכית, תמונה ולוח גב, וסובבו כל תפס רבע סיבוב כך שייכנס מעל לוח הגב; סובבו בחזרה כדי להוציא את התמונה.

השורה שמתחת להגדרות אומרת מה הגודל המרבי של הזכוכית, הפספרטו והגב, כמה מהתמונה נראה וכמה עמוק השקע. כשהשקע צריך יותר מקום ממה שיש בסרגל, הסרגל נבנה גבוה או רחב יותר, וגם את זה השורה אומרת.

מסגרת גדולה ממשטח ההדפסה: {{ui:pictureFrame.split}}, תחת הגדרות המסגרת, פותח את {{ui:editor.tool.split}} במצב {{ui:split.modeFit}}, שחותך אותה לחלקים שנכנסים למשטח ומתחברים במחברים. השורה מעל הכפתור אומרת אם המסגרת נכנסת בשלמותה או לכמה חלקים היא נחתכת. מסגרת לתמונה עם שפה חיצונית חלקה היא גוף מדויק: היא מקבלת עיגולי קצה, פאזות וחורים ונכנסת לייצוא STEP. מסגרות עם שפה חיצונית מעוטרת נשארות רשת משולשים, שאפשר עדיין לקבץ, לחתוך ולייצא כ-STL או 3MF.

עם תלייה אחת באמצע הפס העליון, החיתוך זז מעט לצד חריץ חור המנעול שלו, היכן שיש מקום במשטח, כך ששני החלקים מקבלים את המחברים שלהם והחריץ נשאר שלם.

## רכיבי בניין לדגמי בתים

דלתות, חלונות, חזיתות חנויות, חלונות גג, ארובות, גרגוילים ושלטים לדגם של בית או למסילת רכבת דגם: בספרייה הם נמצאים תחת {{ui:library.section.architecture}}, אריח אחד לכל סגנון. אריח מכניס רכיב בסגנון שלו; בכרטיס של הרכיב אפשר לבחור תחת {{ui:archPart.model}} כל אחד מ-62 הרכיבים, ולצמצם את הבחירה עם {{ui:archPart.style}} או עם מילה ב-{{ui:archPart.search}}. הרכיב נבנה מההגדרות שלו, כך שאפשר לשנות הכול בכל רגע:

![חלק בנייה לבית דגם, חלון קשת מתכוונן, עם חיפוש חלקים, סגנון, רשימת החלקים וכפתור החיתוך בכרטיס.](shot:arch-part)

- {{ui:archPart.width}} ו-{{ui:archPart.height}} בונים את הרכיב מחדש בגודל הזה, כך שקשתות ולבנים שומרות על צורתן. משיכה בידיות רק מותחת אותו.
- {{ui:archPart.scale}} קובע את קנה המידה של רכבות הדגם שבו החלק נבנה: O,‏ H0,‏ TT,‏ N, או {{ui:archPart.scaleOwn}} לכל קנה מידה אחר, למשל 1:100. הקטלוג משורטט בקנה מידה O ‏(1:45); בקנה מידה אחר {{ui:archPart.width}}, {{ui:archPart.height}} ו{{ui:archPart.relief}} קטנים או גדלים יחד, והחלק הבא שתיקחו מהספרייה יתחיל באותו קנה מידה. כאשר {{ui:inspector.keepProportions}} מופעל, ערך חדש ב{{ui:archPart.width}} לוקח איתו את {{ui:archPart.height}} ואת {{ui:archPart.relief}}, וגם להפך; [[Shift]]+[[Enter]] בשדה עושה את אותו הדבר לשינוי אחד.
- השורות שמתחת מראות מה יש לרכיב הזה: {{ui:archPart.relief}}, החלוקה שלו (שפרוסים, לוחות, קרשים), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} לחלון גג, {{ui:archPart.text}} לשלט, {{ui:archPart.hollow}} עם {{ui:archPart.smokeDia}} למחולל עשן, ו-{{ui:archPart.openPanes}} כדי להכניס מאחור יריעה שקופה.
- {{ui:archPart.bevel}}: אדני החלונות והכרכובים משופעים מלמטה, כך שהרכיב מודפס בלי תמיכות.
- {{ui:archPart.barWidth}} (חלונות ודלתות עם שפרוסים): כמה רחבים השפרוסים. בלי ערך משלהם הם הולכים לפי הגודל ונעשים דקים בחלון קטן. לפיה של 0.4 מ"מ הגדר 0.8 עד 1 מ"מ, והם יודפסו גם בחלון של 12 × 8 מ"מ. הקטן את החלון דרך {{ui:archPart.width}} ו-{{ui:archPart.height}}: משיכה במסגרת מותחת גם את השפרוסים.
- {{ui:archPart.textBothSides}} (שלטים תלויים): הטקסט מופיע משני צדי הלוח וקריא משני כיווני הרחוב. השלט עדיין מודפס שטוח על צדו בלי תמיכות.

המספר בפינת האריח אומר כמה חלקים יש בסגנון שלו; השאירו את הסמן מעל האריח כדי לראות אותו לצד כל 62 החלקים.

לקיר לבנים עם גומחות, למשל קיר תמך במסילת דגם, יש ב־{{ui:archPart.cat.klinker_stadthaus}} שני חלקים בלי חלון:

- **Brick Arch (Rowlock)**: קשת של לבנים העומדות על צידן, עם טבעת אחת עד שלוש תחת **Brick Rings**. {{ui:archPart.width}} הוא רוחב הגומחה ו־{{ui:archPart.height}} הוא כמה הפתח מתרומם מעל הפינות העליונות שלה, שעליהן יושבת הקשת; הטבעות עוברות סביבו. חצי מהרוחב נותן קשת עגולה, פחות קשת שטוחה, יותר קשת מחודדת. {{ui:archPart.addCutout}} מניח את החלק העליון המקושת של הגומחה במקומו כחור, עמוק כמו {{ui:archPart.wall}}: קבצו אותו עם הקיר והגומחה תקבל ראש מעוגל.
- **Brick Capping Course**: הכיסוי לאורך ראש הקיר; היא מגיעה לשם עם [[C]]. **Length** לאורך הקיר, {{ui:archPart.height}} הוא עובי הקיר ו־{{ui:archPart.relief}} גובה שורה אחת. **Brick Courses** קובע כמה שורות יש: כל אחת מוסטת בחצי לבנה, והעליונה עשויה לבנים על צידן.

רכיב חדש שוכב על הגב, על הצד שמודבק: כך הוא גם מודפס הכי טוב. הזיזו אותו מעל קיר והוא נוחת על הקיר זקוף, כמו שכל צורה חדשה נוחתת על הפאה שמתחת למצביע; רכיב שכבר קיים מעבירים לשם עם [[C]]. חלון גג נוחת באותה דרך על גג משופע. שלט תלוי וארובה מציעים גם {{ui:archPart.posePrint}} תחת {{ui:archPart.pose}}.

הניחו קודם את הרכיבים, ואז תנו לקיר את מרקם המשטח שלו: לבנים, אבנים, קרשים ובית קורות מסתיימים בצורה נקייה סביב כל רכיב על הקיר, במרחק {{ui:archPart.clearance}} החוצה, והרכיב יושב על מצע חלק. {{ui:archPart.smoothTexture}} מכבה את זה לרכיב אחד. אם מזיזים רכיב אחר כך, צרו את המרקם מחדש.

{{ui:archPart.addCutout}} מניח את הפתח ששייך מאחורי הרכיב במקומו שם, כחור: הפתחים מאחורי הזגוגיות בשביל תאורה, הפתח מתחת לחלון גג, תעלת העשן של ארובה חלולה דרך הגג. {{ui:archPart.wall}} קובע כמה עמוק הוא מגיע. קבצו אותו עם הקיר או עם הגג והוא חותך דרכם.

{{ui:inspector.separateParts}} מפרק רכיב בניין לחלקיו, גוף אחד לכל צבע: משקוף, כנף דלת, פאנלים, זכוכית, שלט ואותיות. כל חלק נשאר במקומו, בצבע של מה שהוא, כך שאפשר לצבוע אותו, לתת לו מרקם משלו, להוסיף ציר לדלת או להדפיס את הזכוכית והאותיות בפילמנט אחר. החלקים עדיין חופפים במקום שבו היו מחוברים, כך שיחד הם שוב הרכיב. רכיב מפורק מאבד את ההגדרות שלו: קבעו קודם את הגודל.

### צעד אחר צעד: קיר לבנים עם חלון

1. הכניסו {{ui:shape.box}} בתור הקיר ותנו לו למשל 100 × 4 × 70 מ"מ.
2. פתחו בספרייה את {{ui:library.section.architecture}} וגררו חלון אל החזית של הקיר. הוא עומד זקוף על הקיר, כשגבו צמוד אליו.
3. בכרטיס של החלון בחרו רכיב אחר תחת {{ui:archPart.model}} אם תרצו, וקבעו את {{ui:archPart.width}} ואת {{ui:archPart.height}}.
4. בשביל תאורה בתוך הבית, קבעו את {{ui:archPart.wall}} לעובי הקיר (כאן 4 מ"מ) ולחצו על {{ui:archPart.addCutout}}. בחרו את הקיר ואת הפתח ולחצו על {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): עכשיו יש בקיר פתח מאחורי הזגוגיות.
5. בחרו את הקיר, פתחו את {{ui:inspector.surfaceTexture}} ובחרו {{ui:surfaceTexture.bricks}}. הלבנים נעצרות סביב החלון, ונשאר לו מצע חלק להדבקה.
6. הדפיסו את החלון על הגב, כמו שרכיב חדש שוכב, והדביקו אותו על המצע שלו. או הדפיסו אותו יחד עם הקיר, כשהקיר שוכב על הגב: אדני החלונות המשופעים לא צריכים תמיכות.

### גג לבית

{{ui:shape.houseRoof}} הוא גג מוכן לבית דגם. תמצאו אותו תחת {{ui:library.section.architecture}}. הוא מונח על תחתיתו השטוחה, ולכן מודפס בלי תמיכות, ומניחים אותו על הקירות. {{ui:houseRoof.type}} מציע {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (פירמידה מעל בית ריבועי), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} ו{{ui:houseRoof.type.mansard}} עם חלק תחתון תלול, ו{{ui:houseRoof.type.shed}}.

![ששת סוגי הגג זה לצד זה.](shot:house-roofs)

הקלידו את מידות הבית, כפי שנמדדו מחוץ לקירות, בשדות {{ui:houseRoof.length}} ו{{ui:houseRoof.width}}: {{ui:houseRoof.overhang}} מתווסף מכל הצדדים, ו{{ui:houseRoof.pitch}} קובע את הגובה. אפשר לשנות את הגודל גם בידיות, והשיפוע משתנה בהתאם.

הגג מלא. כדי לשים אור בפנים, השתמשו ב{{ui:editor.tool.hollow}} עם תחתית פתוחה. {{ui:inspector.surfaceTexture}} עם {{ui:surfaceTexture.roof}} מכסה אותו ברעפים, וגגונים וארובות מונחים על המשטחים המשופעים שלו.

### מסגרת חלון

{{ui:shape.windowFrame}} היא מסגרת שטוחה עם פתחים בגודל אחד, מדויקת למילימטר: חלון משרד בקנה מידה N, שורה של חלונות מפעל, חלון עם שפרוסים. היא נמצאת תחת {{ui:library.section.architecture}}. {{ui:prop.width}} ו{{ui:windowFrame.windowHeight}} הם המידות החיצוניות של החלון, {{ui:windowFrame.depth}} העובי שלו. היא שוכבת על הגב, כפי שהיא מודפסת.

- {{ui:windowFrame.columns}} ו{{ui:windowFrame.rows}}: ‏3 ו-1 הם שלושה פתחים זה לצד זה, 1 ו-3 שלושה פתחים זה מעל זה, 2 ו-3 חלון עם שש זגוגיות.
- {{ui:windowFrame.border}} הם הרוחב סביב הפתחים, {{ui:windowFrame.divider}} רוחב הפסים ביניהם.

הפתחים מתחלקים במה שנשאר וכולם באותו גודל. השורה מתחת ל{{ui:windowFrame.divider}} נותנת את המידה הנטו של כל פתח. כשהמספרים לא משאירים מקום, היא אומרת כמה פתחים נכנסים, והמסגרת נשארת סגורה עד שהם נכנסים. היא גם מזהירה כששוליים או פס דקים מ-0.4 מ"מ, קו אחד של פייה רגילה. השוליים והפסים שומרים על הרוחב כשמשנים את הגודל אחר כך, בהקלדה או בידיות.

דוגמה: ‏18 × 8 מ"מ עם 3 פתחים זה לצד זה, שוליים של 1 מ"מ ומחיצות של 0.8 מ"מ נותנים פתחים של 4.8 × 6 מ"מ.

### סולם עם כלוב הגנה

{{ui:shape.cagedLadder}} הוא סולם קבוע עם כלוב הגנה לדגמי ממגורות, מכלים ומבני תעשייה, הנבנה מהמידות שלו במילימטרים. הוא נמצא תחת {{ui:library.section.architecture}}. הוא עומד זקוף והקיר מאחוריו, ויוצא כגוף אחד מחובר. {{ui:cagedLadder.height}} הוא גובה הסולם: סולם גבוה יותר מקבל יותר שלבים, וכשמגדילים גם את {{ui:cagedLadder.cageEnd}} הכלוב מקבל יותר חישוקים. {{ui:cagedLadder.cage}} מפעיל או מבטל את הכלוב; החישוקים נמצאים בשני הקצוות ובמרווחים שווים ביניהם.

השורה מתחת ל-{{ui:cagedLadder.firstRung}} מציגה את הרוחב הפנוי, מספר השלבים והחישוקים והעומק מהקיר, ומזהירה כשמשהו לא נכנס או דק מ-0.4 מ"מ.

דוגמה: גובה 45 מ"מ, רוחב 4.8 מ"מ, קורות ושלבים 0.65 מ"מ, שלב כל 3 מ"מ החל מ-3 מ"מ נותן 14 שלבים ו-3.5 מ"מ פנויים; כלוב מ-15 עד 42 מ"מ עם חישוקים במרחק של 9 מ"מ לכל היותר מקבל חישוקים ב-15, 24, 33 ו-42 מ"מ.

### מדרגות כניסה

{{ui:shape.entryStairs}} הן גרם מדרגות קצר עם משטח מול דלת מוגבהת של בניין דגם, הנבנה ממידותיו במילימטרים. תמצאו אותן תחת {{ui:library.section.architecture}}. הן עומדות כשהקיר מאחוריהן ויוצאות כגוף אחד מחובר, חלק נפרד להדפסה ולהדבקה מול הדלת. {{ui:entryStairs.rise}} הוא גובה המשטח, סף הדלת: יותר {{ui:entryStairs.risers}} הופכים כל מדרגה לנמוכה יותר ואת הגרם לארוך יותר, והמשטח נשאר במקומו.

{{ui:entryStairs.style}} הוא בטון מלא (מדרגות סגורות) או עץ פתוח (קרשים בין שתי קורות צד). {{ui:entryStairs.railing}} מוסיף עמודים ומאחז יד משמאל, מימין או משני הצדדים, במבט בעלייה, עם עמוד בכל מדרגה. השורה מתחת ל-{{ui:entryStairs.landing}} מציינת את גובה כל רום, את הרוחב הכולל ועד כמה המדרגות בולטות מהקיר.

דוגמה (קנה מידה N): 3.6 מ"מ עד הסף ב-3 רומים, רוחב נקי 6.5 מ"מ, שלחים של 1.3 מ"מ ומשטח של 4 מ"מ נותנים שלושה רומים של 1.2 מ"מ ובליטה של 6.6 מ"מ; עם 4 רומים המשטח נשאר ב-3.6 מ"מ.

### במה עם רצפת סבכה

{{ui:shape.gratingPlatform}} היא משטח או מעבר לדגמי מבני תעשייה, עם סבכת פלדה כרצפה ומעקות מסביב. היא מתאימה לסולם עם כלוב הגנה ולמדרגות הכניסה. תמצאו אותה תחת {{ui:library.section.architecture}}. היא שוכבת שטוחה כמו שהיא מודפסת ויוצאת כגוף אחד מחובר. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} ו-{{ui:gratingPlatform.frame}} קובעים את הרצפה; הסבכה ממלאת בעצמה את השטח שבתוך המסגרת.

![שלושה חלקים לדגמי רכבות: הסולם עם כלוב ההגנה, מדרגות הכניסה והבמה עם רצפת הסבכה והמעקות.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} היא תבליט על לוח (המוטות עומדים על גב מלא בעומק {{ui:gratingPlatform.reliefDepth}}, לקני מידה קטנים מאוד) או פתוחה (פתחים אמיתיים בין המוטות, כולם מחוברים למסגרת). מעבר מאחת לשנייה שומר על שטח הבסיס, על הפאה העליונה ועל המעקות. המוטות הראשיים מפוזרים באופן שווה, כך שכל רווח הוא לפחות {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} מסובב את הדוגמה ב-90°. השורה מתחת ל-{{ui:gratingPlatform.minimum}} מציגה את מספר המוטות, את הרווח האמיתי ביניהם ואת המרחק בין מוטות הרוחב, ומזהירה כשהמוטות או הרווחים של סבכה פתוחה, או המעקה, דקים מהמינימום להדפסה.

לכל צלע יש מתג מעקה משלה. {{ui:gratingPlatform.postSpacing}} הוא המרחק הגדול ביותר בין העמודים; {{ui:gratingPlatform.midrail}} ו-{{ui:gratingPlatform.toePlate}} מוסיפים מוט באמצע ולוח בתחתית. {{ui:gratingPlatform.opening}} משאיר פתח במעקה של צלע אחת לסולם או למדרגות, עם עמוד בכל צד; {{ui:gratingPlatform.openingOffset}} נמדד מהקצה השמאלי של הצלע הקדמית והאחורית ומהקצה האחורי של הצלע השמאלית והימנית.

דוגמה (קנה מידה N): ‏12 × 8 מ"מ עם מסגרת של 0.8 מ"מ, מעקות בכל ארבע הצלעות ופתח של 4 מ"מ במרחק 2 מ"מ מהפינה של הצלע השמאלית, באמצע הצלע הקצרה. מוטות ראשיים של 0.3 מ"מ עם רווחים של 0.5 מ"מ לפחות נותנים 7 מוטות עם רווחים של 0.54 מ"מ, ומוטות רוחב במרחק של 1.5 מ"מ לכל היותר נותנים 6 מוטות, 1.49 מ"מ זה מזה.

### תורן סבכה

{{ui:shape.latticeTower}} נותן לך את החלקים של תורן אנטנה לנוף מוקטן. הוא נמצא תחת {{ui:library.section.architecture}}. תחת {{ui:latticeTower.part}} בוחרים {{ui:latticeTower.section}}, {{ui:latticeTower.top}} עם שרוול לצינור האנטנה, {{ui:latticeTower.basePlate}} או {{ui:latticeTower.topPlate}}. בתרנים אמיתיים הרגליים עומדות לעיתים קרובות במרחק 30 ס"מ: בקנה מידה 1:10 אלה 30 מ"מ תחת {{ui:latticeTower.face}}.

![תורן אנטנה מורכב מלוח בסיס, מקטע וראש לצד חלקים בודדים על משטח הבנייה, ומימין ההגדרות של תורן הסבכה.](shot:lattice-tower)

חלקים עם אותם ערכים של {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} ואותם פינים מתאימים זה על זה. הפינים שעל רגלי חלק אחד נכנסים לחורים שמתחת לחלק הבא. הדפיסו לוח בסיס, כמה מקטעים שתרצו וראש, והרכיבו אותם. הערך 0 תחת {{ui:latticeTower.pin}} משמיט את הפינים והחורים.

{{ui:latticeTower.bracing}} קובע איך הרגליים מחוברות. השדות מחולקים באופן שווה, ואף אחד אינו גבוה מ-{{ui:latticeTower.bay}}. ערך גדול תחת {{ui:latticeTower.end}} משאיר את הרגליים חשופות בשני הקצוות, למשל עבור יסוד.

כדי להרכיב את החלקים בעיצוב, יישרו אותם לפי האמצע והרימו כל חלק עד שתחתיתו עומדת על ראש הרגליים שמתחתיו. הפינים נמצאים אז בחורים.

## מהדק צינור

{{ui:shape.pipeClamp}} עוטף צינור או מוט ומתהדק באמצעות בורג ואום. תמצאו אותו תחת {{ui:library.section.connections}}. הוא שוכב שטוח כפי שהוא מודפס, עם ציר הצינור אנכי והבורג אופקי.

![מהדק צינור בחלק אחד, עם שקע לאום באחת האוזניים שלו.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} מחליף בין {{ui:pipeClamp.onePiece}} ל-{{ui:pipeClamp.twoHalves}} (שני חריצים מנוגדים ושני ברגים). {{ui:pipeClamp.strap}} יוצר חצי טבעת עם שתי אוזניים שטוחות לקיר, חורים עוברים ושקע אופציונלי לראש הבורג (ללא כיס אום, לצינור אחד בלבד). הפעלת {{ui:pipeClamp.singleEar}} יוצרת חבק עם חור אחד ואוזן בצד אחד בלבד. הפעלת {{ui:pipeClamp.slots}} (לצינור אחד בלבד) חותכת חריצים צרים בחור לכל הרוחב, כך שהטבעת מתכופפת במקום להיות מועמסת כשמלבישים אותה על צינור גדול; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} ו{{ui:pipeClamp.slotDepth}} קובעים אותם, והדופן החיצונית שומרת תמיד לפחות 1.2 מ״מ. {{ui:pipeClamp.pClip}} בונה רצועה דקה כמעט סביב כל הכבל או הצינור, עם שתי לשוניות מעוגלות זו מעל זו באותו צד המופרדות ב-{{ui:pipeClamp.gap}}; בורג קיר אחד עובר דרך שתיהן אל הקיר (צינור אחד בלבד, ללא שקע ראש או כיס אום).
- {{ui:pipeClamp.spacer}} (רק עם {{ui:pipeClamp.strap}}) מוסיף לוח נפרד שבא בין החבק לקיר, כך שהצינור מתרחק מהקיר לפי {{ui:pipeClamp.spacerThickness}}. יש לו אותו קו מתאר ואותם חורי ברגים כמו לחבק, והוא מונח לצידו מוכן להדפסה. בחרו ברגים ארוכים יותר בהתאם.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} ו-{{ui:pipeClamp.wall}} קובעים את הטבעת; {{ui:pipeClamp.widthAlongPipe}} הוא גובה התיבה.
- {{ui:pipeClamp.gap}} הוא החריץ שהבורג סוגר, ו-{{ui:pipeClamp.screwSize}} בוחר את הקדח, השקע והכיס מ-M3 עד M8.
- {{ui:pipeClamp.earLength}} מאריך את האוזניים מעבר לטבעת כדי להשאיר מקום לדיסקיות (לא ב-{{ui:pipeClamp.pClip}}). הקדח נשאר במרכז, והאוזן לעולם אינה קצרה ממה שהבורג והשקעים צריכים.
- ניתן לכבות את {{ui:pipeClamp.sinkHead}} ו-{{ui:pipeClamp.nutPocket}} בנפרד.
- {{ui:pipeClamp.diameter2}} מעל 0 מוסיף טבעת שנייה ליד הראשונה, בקוטר משלה, לשני צינורות זה לצד זה: בחתיכה אחת לכל טבעת יש חריץ ובורג משלה בקצה שלה, ובשתי חצאים חריץ אחד עובר דרך שתי הטבעות ובכל קצה יש בורג. {{ui:pipeClamp.screwRows}} מציב כמה ברגים זה לצד זה בדבק רחב; הרוחב גדל בהתאם.

השורה מתחת ל-{{ui:pipeClamp.parts}} מציינת איזה בורג (ISO 4762) ואיזה אום לקנות, או אילו ברגי קיר לחבק קיר או לחבק P. {{ui:pipeClamp.widthAlongPipe}} נעצר ברוחב הקטן ביותר שמתאים לראש הבורג או לכיס האום, המצוין מתחת לשדה, כך שהגוף נשאר סגור.

## חור תלייה בצורת חור מנעול

{{ui:shape.keyhole}} הוא חריץ חור המנעול של מסגרת התמונה כחור בפני עצמו, כך שאפשר לתלות כל חלק על מסמר או בורג בקיר. תמצאו אותו תחת {{ui:library.section.holes}}. הפתח בתחתית: הניחו אותו בגב של חלק השוכב על משטח ההדפסה, כשתחתיתו על המשטח. ראש הבורג עובר דרך החור העגול, ואז החלק מחליק למטה עד שהראש נתפס מאחורי השפה.

- {{ui:prop.keyholeHead}} הוא החור העגול לראש; התא שמאחורי השפה רחב באותה מידה. {{ui:prop.keyholeLength}} הוא חור המנעול כולו, מקצה החור העגול עד קצה החריץ.
- {{ui:prop.keyholeShank}} הוא החריץ הצר לגוף הבורג, {{ui:prop.keyholeLip}} היא השפה שהראש נתפס מאחוריה, ו{{ui:prop.keyholeDepth}} הוא עומק הכיס. השאירו מעליו לפחות 1.5 מ״מ של חומר.

במבט מלמעלה החריץ מצביע הרחק ממכם: סובבו את הצורה כך שיצביע לראש החלק כפי שהוא ייתלה. התקרה השטוחה של התא היא גשר קצר, שמודפס בלי תמיכות.

![תליית חור מנעול כחור, עם חור לראש, אורך חריץ, חריץ לקנה ושפה במאפיינים.](shot:keyhole)

## לבני בנייה

תחת {{ui:library.section.bricks}} יש בספרייה לבני הרכבה שמתאימות לבליטות של הלבנים שכבר יש לכם: לוחות, לבנים, אריחים, לוחות בסיס, שיפועים, לבנים עגולות, חרוטים, לוחות פינה, קשתות ולבנים עם חורים. כל פריט הוא נקודת התחלה; במאפיינים עושים ממנו כל גודל. הלבנים נבנות לפי המידות שהמערכת משתמשת בהן כבר עשורים: 8 מ"מ מבליטה לבליטה, לוח בגובה 3.2 מ"מ ולבנה בגובה שלושה לוחות. נוצרים רק חלקים פשוטים, בלי כיתוב על הבליטות ובלי שם יצרן.

![אבן בניין 2 × 4 על לוחית עם בליטות, והגדרות האבן: סוג, גודל נפוץ, אורך ורוחב בבליטות, גובה בלוחיות.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} גלגל השיניים והגלגל מסתובבים על ציר צלב משלכם שעובר בחור הצלב שלהם; לגלגל שיניים יש 8 שיניים לכל בליטה בגודלו, כך ששני גלגלי שיניים משתלבים כשהמרחק בין הצירים שלהם הוא חצי מסכום הגדלים שלהם: שניים של 3 בליטות במרחק של 3 בליטות. הדפיסו גלגלי שיניים וגלגלים בשכיבה. בגלגל שיניים, {{ui:prop.boreRotation}} מסובב את חור הצלב במעלות בלי להזיז את השיניים, והכפתור שלידו קובע היסט של חצי שן בלחיצה אחת.

{{ui:library.section.bricksAdapter}}: שלושה חלקים שמתאימים צורה משלכם ללבנים. {{ui:brick.type.studHoles}} ו{{ui:brick.type.undersideHole}} הם חלקים חותכים: יש להציב אותם בגובה התחתית השטוחה של הצורה ולקבץ יחד. {{ui:brick.type.studHoles}}: חור אחד לכל בליטה, מתאים לכל תחתית שטוחה, גם בין דפנות משופעות. {{ui:brick.type.undersideHole}}: חותך בבת אחת את כל החלל של לוח ומשאיר את הצינורות; {{ui:brick.plates}} קובע את העומק. {{ui:brick.type.looseStuds}}: לחלק עליון שטוח, יש להציב עליו ולקבץ יחד, ואז אפשר לחבר שם לבנים. {{ui:brick.play}} פועל בשלושתם.

{{ui:brick.type.axleHole}}: ציר עובר אנכית דרך הלוח במקום שבו נפגשות ארבע בליטות. ל{{ui:brick.type.gutter}} יש תעלה לאורכו במקום בליטות, ו{{ui:brick.type.steps}} עולות לאחור שורה אחר שורה. {{ui:brick.type.figure}}: אדם קטן מחלק אחד שעומד על שתי בליטות. {{ui:brick.plates}} הופך אותו לילד או למבוגר, והאף מראה איפה החזית. {{ui:brick.type.movingFigure}}: אותו אדם בארבעה חלקים. מדפיסים אותם כפי שהם מונחים ולוחצים את הראש ואת הזרועות עד לנקישה, ואז הראש מסתובב והזרועות זזות. {{ui:brick.play}} הופך את המפרקים לרופפים או להדוקים יותר.
מתאים לפינים של קוביות בנייה שכבר יש לך.

- {{ui:brick.type}} משנה את סוג החלק. לוח, לבנה, אריח ולוח בסיס הם כולם {{ui:brick.type.block}}: הם נבדלים רק בגובה, בבליטות ובצד התחתון.
- {{ui:brick.commonSize}} בוחר מיד גודל מקובל. {{ui:brick.length}} ו-{{ui:brick.width}} סופרים בליטות, {{ui:brick.plates}} סופר לוחות: 1 הוא לוח, 3 לבנה. השורה שמתחתיו נותנת את הגודל במ"מ, ובשיפוע גם את הזווית שלו.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} נותן אריח, {{ui:brick.studs.center}} לוח מוסט. {{ui:brick.hollow}} נותן את הצינורות שאוחזים בבליטות שמתחת; כשהוא כבוי, הצד התחתון מלא כמו בלוח בסיס.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} מכפיל הכול, {{ui:brick.scale.mini}} מחצה אותו. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} מתאים את ההתאמה למדפסת שלכם: הדפיסו קודם לבנה של 2 × 2 ונסו אותה על לבנים שיש לכם. הדוק מדי: העלו ב-0.05; רופף מדי: הורידו. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} את הערך קובעים תחת {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} בגודל הרגיל 1.2 מ״מ הוא הערך המקובל, ומ-1.5 מ״מ ומעלה הדפנות נוגעות בבליטות שמתחת. נסו זאת תחילה על לבנה אחת: דפנות עבות יותר מקשות על הפרדת הלבנים. {{ui:brick.playForAll}} מעביר הלאה גם את עובי הדופן.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

המסגרת עוקבת אחר ההגדרות. למעט בגודל חופשי, גרירת המסגרת או הקלדת מידה בוחרות את מספר הבליטות והלוחות השלם הקרוב ביותר, כך שהחלק לעולם אינו נמתח וממשיך להתאים ללבנים אחרות. הדפיסו את הלבנים כשהבליטות למעלה, בלי תמיכות.

## חץ

{{ui:shape.arrow}} הוא חץ שטוח שמראה כיוון, למשל לאיזה צד מסובבים כפתור. הניחו אותו על פאה והפכו אותו בולט או שקוע כמו כל צורה.

![חץ ישר וחץ מעוקל. החץ המעוקל נבחר, וההגדרות שלו מימין.](shot:arrow-shape)

- חץ ישר מצביע לאורכו, ו־{{ui:prop.arrowHeadWidth}} הוא רוחבו. חץ מעוקל נע עם כיוון השעון סביב מעגל: {{ui:prop.diameter}} הוא השפה החיצונית של הראש, ו־{{ui:prop.arrowAngle}} קובע כמה רחוק הוא מגיע.
- {{ui:prop.arrowShaft}} ו־{{ui:prop.arrowHead}} קובעים את הצורה, {{ui:prop.arrowDouble}} מוסיף ראש שני ו־{{ui:prop.arrowReverse}} הופך את כיוון החץ המעוקל.

## ביצה

{{ui:shape.egg}} תחת {{ui:library.section.basic}} היא בתחילה ביצה מלאה. תחת {{ui:prop.eggParts}} אפשר לבחור במקומה שני חצאים חלולים, למשל כדי להחביא בהם ממתקים בפסחא, או סדק משונן.

- {{ui:prop.width}} ו-{{ui:prop.height}} הם תמיד אלה של הביצה הסגורה; שני חלקים זה לצד זה תופסים יותר מקום. {{ui:prop.eggWidest}} קובעת באיזה גובה מעל התחתית הביצה רחבה ביותר. {{ui:prop.eggBase}} נותן לה עמידה יציבה; בלעדיו ביצה מחלק אחד בקושי נוגעת במשטח ההדפסה. {{ui:prop.eggHole}} הוא חור לחוט דרך הקצה, ובביצה מחלק אחד הוא עובר לכל אורכה עד התחתית.
- שני החצאים נפרדים בנקודה הרחבה ביותר. {{ui:eggParts.screw}}: תבריג מחזיק אותם יחד ({{ui:prop.pitch}} קובעת כמה הוא גס). {{ui:eggParts.slip}}: החיכוך מחזיק אותם. {{ui:eggParts.click}}: בליטה ננעלת בנקישה בתוך חריץ. רוחבה של ביצה כזאת הוא לפחות 20 מ"מ וגובהה לפחות 30 מ"מ; ביצה קטנה יותר מוגדלת לגודל הזה.
- {{ui:eggParts.hinge}}: הביצה נפתחת ונסגרת כמו קופסה. הדפיסו את שני החצאים כפי שהם עומדים, חברו אותם והשחילו בציר כפין פיסת פילמנט 1.75 מ״מ; השורה מתחת ל-{{ui:prop.eggParts}} אומרת באיזה אורך. מלפנים בליטה ננעלת בנקישה ({{ui:prop.eggBead}} קובע כמה חזק), והלשונית הקטנה שמעליה פותחת את הביצה. אורך הצוואר כאן קבוע.
- {{ui:prop.eggNeck}} הוא עד כמה החצי התחתון נכנס לעליון; צוואר ארוך יותר מחזיק טוב יותר. {{ui:prop.bearingClearance}} הוא המקום ביניהם בכל צד: יותר אם החצאים הדוקים מדי, פחות אם הם רפויים מדי. בביצה חדשה הוא מתחיל מהמרווח של המדפסת שלכם, אחרי שמדדתם אותו במבחן ההתאמה (בפרק על הדפסה), ואחרת מ-0.2 מ"מ. חצאים שמחליקים זה לתוך זה מתחילים ממחצית הערך, כי רק החיכוך מחזיק אותם. בחצאים שננעלים בנקישה, {{ui:prop.eggBead}} קובע כמה חזק הם נסגרים, ולא המרווח: פחות אם הם לא ננעלים, יותר אם הם נפתחים בקלות רבה מדי.
- {{ui:eggParts.crack}}: חריץ מקיף את הביצה בזיגזג; {{ui:prop.eggCrackWidth}} ו-{{ui:prop.eggCrackDepth}} קובעים אותו. {{ui:eggParts.broken}}: שתי קליפות חלולות ששוליהן המשוננים משתלבים אלה באלה, בלי חיבור שמחזיק אותן. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} ו-{{ui:prop.eggCrackAt}} מעצבים את הסדק בשני המקרים.
- הביצה מצוירת במספר הצלעות שהגודל שלה דורש. כבו את {{ui:prop.sidesFollowSize}} כדי לקבוע בעצמכם את {{ui:prop.sides}}, מ-32 עד 512 בקפיצות של ארבע; הערך חל מסביב ומלמטה למעלה. חצאים שנכנסים זה בזה לעולם אינם גסים יותר ממה שהגודל שלהם דורש, כדי שהמרווח ביניהם יישמר. הגוף המדויק תמיד עגול.

החצאים והקליפות עומדים זה לצד זה, מוכנים להדפסה; {{ui:inspector.separateParts}} הופכת אותם לשני אובייקטים. הם כבר חלולים, ו-{{ui:prop.bentTubeWall}} קובע כמה הם עבים. בכל צורותיה הביצה היא גוף מדויק, וייצוא STEP כותב אותה כך. ביצה מחלק אחד מרוקנים בעזרת {{ui:editor.tool.hollow}}; אם יש בה סדק והדפנות גדלות {{ui:shell.direction.inward}}, היא הופכת אז לרשת משולשים. {{ui:prop.eggPointedCeiling}} מופעל כברירת מחדל כדי שהחלל יתחדד כלפי מעלה והקצוות העגולים יודפסו ללא תמיכות; כבה אותו לחלל עגול כמו בחוץ.

![מלפנים ביצה משני חצאים שמתברגים זה לזה, מאחוריה ביצה מחלק אחד עם סדק משונן, ולצידן ההגדרות עם הרוחב, הגובה, החלקים והנקודה הרחבה ביותר.](shot:egg)

בחצאים חלולים ובקליפות שבורות, {{ui:shell.openWall}} חותך תאי וורונוי שקופים דרך שני החלקים ומשאיר אטומים את טבעת החיבור, המחבר, פרקי הציר, לשונית הפתיחה, הבסיס השטוח וחור החוט. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} ו-{{ui:shell.openWallShuffle}} מעצבים את הדוגמה; {{ui:shell.openWallSupportFree}} פועל כברירת מחדל ומכוון את ראש כל תא כלפי מעלה בכיוון ההדפסה להדפסה ללא תמיכות. הפעלת {{ui:shell.openWall}} מכבה את {{ui:prop.eggPointedCeiling}} לקבלת עובי דופן אחיד עד הקצוות (ותמיד אפשר להפעיל שוב).

![ביצה עם ציר ודופן וורונוי פתוחה, שני החצאים זה לצד זה מוכנים להדפסה, לצד ההגדרות.](shot:egg-open-wall)

## מוט פרופיל

{{ui:shape.profileBar}} תחת {{ui:library.section.basic}} הוא מוט ישר עם חתך של פרופיל בנייה, למסגרות, למסילות ולחיזוקים. {{ui:prop.profileBarType}} בוחר את החתך: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} או {{ui:profileBar.insert}}.

- {{ui:prop.width}} ו{{ui:prop.height}} הם המידות החיצוניות של החתך, ו{{ui:prop.length}} הוא אורך המוט. {{ui:prop.profileBarWeb}} הוא עובי החלק העומד, {{ui:prop.profileBarFlange}} עובי הלוחות שלרוחבו, ו{{ui:prop.profileBarRadius}} מעגל את הפינות שביניהם. קורת I שרוחבה שווה לגובהה היא קורת H. בפרופיל U הדופן האנכית היא הרצפה והאוגנים הם שני הצדדים.
- {{ui:profileBar.c}}: כמו {{ui:profileBar.u}}, אבל שני הצדדים מסתיימים בשפתיים קצרות שפונות פנימה, כמו במבני מתכת. {{ui:prop.profileBarLipLength}} קובע כמה כל שפה נכנסת פנימה, במדידה מבחוץ; עובי השפתיים כעובי הצדדים ({{ui:prop.profileBarFlange}}). הפרופיל עומד על שפתיו, ולכן בהדפסה רק החלק העליון נתלה כגשר.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} מציע את פס ה-DIN ברוחב 35 מ"מ, בגובה 7.5 או 15 מ"מ. הוא מונח על שני האוגנים שלו, ו{{ui:prop.profileBarHat}} הוא המידה החיצונית של החלק המוגבה. השאירו את {{ui:prop.profileBarFlange}} קרוב למקור כדי שהתפסים עדיין יתאימו, והגדילו את {{ui:prop.profileBarWeb}} אם הפס צריך לשאת משהו: פלסטיק מתכופף לפני פלדה.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} מציע 20, 30 ו-40 מ"מ עם חריץ בכל צד. אפשר לשנות את {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} ו{{ui:prop.profileBarBore}}. החריצים שונים מיצרן ליצרן, לכן מדדו קודם את האומים שלכם. במידה 20 × 40 מ"מ יש שני חריצים בכל צד ארוך ואחד בכל צד קצר.
- {{ui:profileBar.insert}}: מחליק מהקצה לתוך החריץ של {{ui:profileBar.slotted}} וסוגר אותו במישור הצד החיצוני. {{ui:prop.profileBarSize}} מציין לאיזה פרופיל הוא מתאים, ו{{ui:prop.snapFitClearance}} הוא הרווח בכל צד. הוא מונח על הצד הרחב ולכן מודפס בלי תמיכות. לחריצים אחרים שנו את הרוחב, את הגובה ואת שני העוביים.
- {{ui:prop.profileBarFill}} בהגדרות של {{ui:profileBar.slotted}} מניח לצדו מוט מלא שממלא חריץ עד תחתיתו. הוא עוקב אחר מידת הפרופיל ואורכו, ו{{ui:prop.profileBarFillPlay}} הוא הרווח בכל צד. הוא מחליק פנימה מהקצה ומודפס ללא תמיכות. אם מוחקים את הפרופיל המילוי נשאר, כך שאפשר להדפיס אותו לבדו; העתיקו אותו לחריצים נוספים.
- {{ui:prop.profileBarSnap}} הוא כיסוי שננעל בלחיצה בחריץ מבחוץ: שתי רגליו נתפסות מאחורי השפות משני הצדדים. {{ui:prop.profileBarSnapGrip}} הוא עד כמה הן מגיעות מאחורי כל שפה. לחצו אותו פנימה מקצה לקצה; להוצאה דחפו מברג קטן בין הכיסוי לשפה והרימו. הוא מודפס כשהוא שוכב על הכיסוי, ללא תמיכות, וניתן לחיתוך לכל אורך.
- כדי שמוט יחליק בתוך חלק אחר, העתיקו אותו, הפכו את העותק לחור וקבצו אותו עם החלק. {{ui:prop.profileBarClearance}} מגדיל את חתך החור מכל צד; האורך נשאר, לכן תנו לחור לבלוט מעט מקצות החלק.

כל פרופיל הוא גוף מדויק: אפשר לעגל ולקטום את הקצוות שלו, וייצוא STEP כותב אותו ככזה.

![תשעת הפרופילים זה לצד זה: I, ‏T, ‏U, ‏C, ‏Z ו-L, פס DIN, הפרופיל המחורץ וכיסוי החריץ.](shot:profile-bar)

![פרופיל מחורץ ולצדו שני המילויים שלו: המלא ופס הכיסוי שננעל בלחיצה.](shot:profile-bar-fillers)

## פח גלי

{{ui:shape.corrugatedSheet}} תחת {{ui:library.section.architecture}} מיועד לגגות ולקירות של דגמי בתים, האנגרים ומחסנים. {{ui:prop.corrugatedType}} בוחר את החתך: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} או {{ui:corrugated.seam}}.

- {{ui:prop.width}} ו-{{ui:prop.height}} הם המידות החיצוניות של החתך, {{ui:prop.length}} נמדד לאורך הגלים. {{ui:prop.corrugatedThickness}} הוא עובי הפח עצמו.
- {{ui:prop.corrugatedPitch}} הוא המרחק מפסגה אחת לבאה אחריה. לרוחב נכנס תמיד מספר שלם, ולכן הפח נבנה במרווח הקרוב ביותר שמתאים; השורה שמתחת להגדרה מציגה אותו. שני הקצוות מסתיימים שטוח: הניחו שני פחים זה לצד זה והדוגמה ממשיכה.
- {{ui:corrugated.rPanel}} ו-{{ui:corrugated.agPanel}} הם שני הפחים שמחפים את רוב מבני המתכת בצפון אמריקה. כל אחד מתחיל ביחסים של הפח האמיתי: מרווח של פי 9.6 מהגובה בפאנל R (12 ל-1 1/4 אינץ') ופי 12 בפאנל Ag (9 ל-3/4 אינץ'). קבעו לפח רוחב של מספר שלם של מרווחים, והיחסים יוצאים מדויקים.
- גלים קטנים מודפסים בשכיבה. העמידו פח עם גלים גדולים על קצהו, אחרת הפסגות צריכות תמיכות.

הפח הוא גוף מדויק: אפשר לחתוך בו חורים ולעגל את הקצוות שלו, וייצוא STEP כותב אותו כך.

![ששת הפחים זה לצד זה: גל, טרפזי, מצולע, פאנל R, פאנל Ag ותפר עומד.](shot:corrugated-sheet)

## אבן חן

{{ui:shape.gemstone}} תחת {{ui:library.section.basic}} יוצר אבני חן לקישוט ולתכשיטים. {{ui:prop.gemCut}} בוחר אחד משישה חיתוכים: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} או {{ui:gem.cut.cabochon}} חלק.

- {{ui:prop.gemTable}} קובע את רוחב השולחן העליון כחלק מהרוחב, {{ui:prop.gemGirdle}} את עובי החגורה במילימטרים ו-{{ui:prop.gemCrown}} את חלק הכתר באבן מלאה מחודדת.
- {{ui:prop.gemFlatBack}} פעיל כברירת מחדל להדבקה ולהדפסה ללא תמיכות. כבו אותו לאבן מלאה מחודדת, אותה מדפיסים עם תמיכות או הפוכה על השולחן.
- ליצירת תושבת מתאימה, שכפלו את האבן, הגדילו אותה מעט, הפכו אותה לחור וקבצו עם הבסיס.

כל חיתוך הוא גוף מדויק שניתן לעגל את קצוותיו ולייצא ל-STEP.

![ששת הליטושים זה לצד זה.](shot:gemstone)

## גליל מתעצב

{{ui:shape.shapedCylinder}} תחת {{ui:library.section.basic}} הוא גליל שצידו העליון וצידו התחתון יכולים להתקמר או להתקער, כל אחד במידה משלו. במבט מלמעלה הוא יכול להיות גם אליפסה, האות D או שעועית.

- {{ui:prop.shapedEdge}}: גובה הדופן. הוא נשאר כפי שהוא בזמן ש{{ui:prop.shapedTop}} ו{{ui:prop.shapedBottom}} מזיזים את אמצע שני הצדדים. אפשר גם לגרור את הנקודות שמעל האמצע.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} לצלחת בעובי אחיד, או {{ui:shapedBottomMode.mirror}} לעדשה.
- {{ui:prop.shapedTopRim}} ו{{ui:prop.shapedBottomRim}}: מעגלים את השפות. {{ui:prop.shapedOpening}}: הופך אותו לטבעת או לשרוול, ו{{ui:prop.shapedWall}} אחיד מסביב.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} ו{{ui:prop.shapedFullness}}: מעצבים את קו המתאר; 100, 50 ו-0 הם העיגול או האליפסה הפשוטים.

זהו גוף מדויק: אפשר לחלל אותו, להשתמש בו כחור ולעגל את הקצוות שלו, וייצוא STEP כותב אותו ככזה.

![ארבעה גלילים מתעצבים: כיפה, צלחת, טבעת ואחד בצורת שעועית.](shot:shaped-cylinder)

## מסלול גולות

{{ui:shape.marbleTrack}} תחת {{ui:library.section.systems}} הוא חלק אחד של מסלול לגולות. {{ui:marbleTrack.type}} הוא {{ui:marbleTrack.straight}} או {{ui:marbleTrack.curve}}; עיקול של יותר מ-360° הוא ספירלה. הדפיסו כמה חלקים וחברו אותם יחד.

- {{ui:marbleTrack.slope}}: כמה המסלול יורד, באופן אחיד לכל אורכו: 6% הם 6 מ"מ על 100 מ"מ. השורה שמתחת מציגה את הפרש הגובה מקצה לקצה. ספירלה נבנית תלולה מספיק כדי שהגולה תעבור מתחת לכריכה שמעליה.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} לגולות, {{ui:marbleTrack.flat}} למכוניות קטנות. למכונית, הקלידו את הרוחב שלה בשדה {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} ו{{ui:marbleTrack.wall}} קובעים את החתך. הוא עומד זקוף בשני הקצוות בכל שיפוע, ולכן כל החלקים עם אותם שלושה ערכים מתאימים זה לזה, ישרים או מעוקלים, עם תחתית עגולה או שטוחה.
- {{ui:marbleTrack.pinHole}}: שני חורים בכל קצה. דחפו לתוכם חתיכות קצרות של פילמנט 1.75 מ"מ כדי לחבר שני מסלולים; השורה שמתחת להגדרה מציינת מה עומק החורים. אם במדפסת שלכם חורים קטנים יוצאים הדוקים, הגדילו אותם מעט.
- {{ui:marbleTrack.solid}}: ממלא את החלל שמתחת למסלול, וכך הוא מודפס בלי תמיכות. אפשר להפעיל זאת עד 350°; ספירלה צריכה תמיכות.

כשמשנים הגדרה, הקצה העליון נשאר במקומו. שנו את הגודל דרך ההגדרות: משיכה בידיות מותחת את המסלול, ואז הקצוות שלו כבר לא מתאימים לאחרים.

כדי לבנות מסלול שלם בעורך, הצמידו את הקצה העליון של החלק הבא לקצה התחתון של החלק הקודם, באותו גובה. זהו גוף מדויק: אפשר לעגל את הקצוות שלו, וייצוא STEP כותב אותו ככזה.

![מסלולי גולות: ישר עם תעלה עגולה, אחד עם תחתית שטוחה, עיקול וספירלה.](shot:marble-track)

## סקאלת פאנל

{{ui:shape.panelScale}} תחת {{ui:library.section.enclosure}} יוצרת שנתות ומספרים זקופים לכפתורים סיבוביים ולמחוונים על פאנלים קדמיים. הגוף כולל רק את השנתות, הקשת האופציונלית והמספרים ללא לוח בסיס (גובה ברירת מחדל 0.6 מ"מ): מלא להדפסה בולטת או {{ui:inspector.hole}} לחריטה שקועה.

- **{{ui:panelScale.type.dial}}:** שנתות על קשת עם {{ui:panelScale.diameter}}, {{ui:panelScale.angle}} (30° עד 360°) ו-{{ui:panelScale.arc}}.
- **{{ui:panelScale.type.linear}}:** שנתות לאורך {{ui:panelScale.length}} עם {{ui:panelScale.numbers}} משמאל, מימין או ללא.
- **ערכים ופתחים:** קבעו {{ui:panelScale.from}}, {{ui:panelScale.to}}, {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} ו-{{ui:panelScale.textSize}}. {{ui:panelScale.addShaftHole}} או {{ui:panelScale.addSliderSlot}} מוסיף חור רגיל מיושר לקיבוץ עם הפאנל.

## Tyres and rims

{{ui:shape.tyre}} and {{ui:shape.rim}} under {{ui:library.section.mechanics}} are two shapes that fit each other, for model cars, trucks and tractors and for small wheels of your own. Both lie flat, with the axle pointing up and the outer side of the wheel on top.

- **Start from a preset:** {{ui:wheel.preset}} offers seven ready wheels: {{ui:wheel.preset.car}}, {{ui:wheel.preset.offRoad}}, {{ui:wheel.preset.tractor}}, {{ui:wheel.preset.truck}}, {{ui:wheel.preset.balloon}}, {{ui:wheel.preset.buggy}} and {{ui:wheel.preset.slick}}. A preset sets every setting, and the tyre and the rim of one preset go together.
- **Size from a real tyre:** type the size written on a real tyre into {{ui:wheel.designation}}, for example 205/55 R16, 31x10.5 R15, 335/80 R20, 7.50-16 or 1300x530-533, and choose the {{ui:wheel.scale}} of your model, from 1:5 to 1:160 or a scale of your own. The sizes in millimetres are worked out from the two. You can also leave the field empty and type {{ui:wheel.diameter}}, {{ui:wheel.width}}, {{ui:wheel.rim}}, {{ui:wheel.rimWidth}} and {{ui:wheel.flange}} yourself.
- **Tyre and rim as a set:** {{ui:wheel.addRim}} on a tyre, or {{ui:wheel.addTyre}} on a rim, lays the other part in place with the same sizes. {{ui:wheel.play}} is the gap between the two (0.15 mm to begin with). Print them apart, or group them into one piece. For one piece set the play a little below zero, so the two overlap.
- **Cross-section:** {{ui:tyre.treadWidth}}, {{ui:tyre.crown}}, {{ui:tyre.shoulder}} and {{ui:tyre.sidewall}} take the tyre from a flat car tyre to a round balloon tyre. {{ui:tyre.hollow}} with {{ui:tyre.wall}} makes a hollow tyre for flexible filament.
- **Tread:** {{ui:tyre.tread}} offers a road tread, ribs, a slick, all-terrain blocks, mud and military blocks, blocks in a V, tractor lugs and knobs. Set {{ui:tyre.treadCount}}, {{ui:tyre.treadDepth}}, {{ui:tyre.groove}}, {{ui:tyre.treadRows}}, {{ui:tyre.treadAngle}} and {{ui:tyre.treadWrap}}. {{ui:tyre.treadFlip}} turns the pattern round for the wheel on the other side of the vehicle.
- **Sidewall:** {{ui:tyre.text}} puts raised writing of your own on the outer sidewall. {{ui:tyre.rings}} and {{ui:tyre.ribs}} add rings and a ring of short ribs. {{ui:tyre.innerSide}} puts all three on the inner sidewall as well.
- **Rim:** {{ui:rim.style}} is spokes or a disc. Set {{ui:rim.spokes}}, {{ui:rim.spokeWidth}}, {{ui:rim.spokeTaper}}, {{ui:rim.spokeTwist}} and {{ui:rim.spokeSplit}}, or {{ui:rim.holes}} for a steel wheel. {{ui:rim.dish}} gives a deep-dish rim, {{ui:rim.ring}} a beadlock ring or the locking ring of a truck rim.
- **Hub and axle:** {{ui:rim.hub}}, {{ui:rim.bore}}, {{ui:rim.bolts}} on a {{ui:rim.boltCircle}} as bolt heads or holes, a {{ui:rim.cap}}, and an {{ui:rim.axle}} for a round, D-shaped, square or hexagon axle with {{ui:rim.axlePlay}}. A hexagon of 12 mm fits the wheel hubs of 1:10 RC cars.

**Printing:** print the tyre lying flat. {{ui:tyre.treadChamfer}} slopes the underside of every tread block at 45°, so the tread needs no supports, and the inner sidewall stays plain, so the tyre lies flat on the plate. Switch the slope off for a resin printer. A tyre with round sidewalls rests on a narrow ring and needs supports under its lower sidewall. The edges of the rim slope at 45° as well. A rim with a flat face prints front down without supports. Under the settings the panel says when a tyre or a rim needs supports.

Both are exact CAD bodies for STEP export. A tyre with more than 600 tread blocks or more than 16 letters of writing is built as a fine mesh instead. The STEP file of an exact tyre is large, about 10 to 40 MB, because every block has faces of its own.
