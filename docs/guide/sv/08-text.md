---
title: Text och text längs en båge
summary: Upphöjd eller graverad text i åtta typsnitt eller ditt eget, och om du vill längs en egen kurva eller en cirkelbåge – som på ett mynt, ett lock eller en ring.
---

## Lägga till text

Välj {{ui:shape.text}} i formbiblioteket och placera den. I fältet {{ui:prop.text}} till höger skriver du vad det ska stå. Inställningarna nedanför:

- **{{ui:prop.font}}:** Åtta typsnitt finns med från start: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (bokstäver byggda av raka streck) och Japanese (Zen Maru Gothic). Ny text börjar i Sans. Tecken som å, ä, ö, ü, é och €-tecknet finns i varje typsnitt, liksom kana, de vanliga kanjitecknen och många av de ovanliga i namn som 澤, 槇 och 檜: ett japanskt namn fungerar i varje typsnitt och på en namnskylt. De japanska tecknen hämtas första gången en text behöver dem (de sällsynta kanjitecknen i en andra fil bara när texten innehåller något), så en sådan text visar frågetecken en kort stund. Därefter lagras de på datorn så att japanska även fungerar offline. Kinesiska fungerar också: förenklade och traditionella tecken som 说明书 och 說明書 kommer från Resource Han Rounded, i ytterligare filer som hämtas på samma sätt, bara de som en text behöver. Egna typsnitt läggs ovanpå, se [Egna typsnitt](#egna-typsnitt) nedan. Vill du att varje ny text börjar i ett annat typsnitt, även ett eget, välj det på en text och klicka på {{ui:inspector.saveDefaults}}.
Om det valda teckensnittet saknar ett tecken och ritar ett frågetecken i stället, visar en notis under {{ui:prop.font}} vilka tecken som saknas.
- **{{ui:nameTag.letterSize}}:** Hur stora bokstäverna är på plattan, i X och Y, sedda uppifrån; mätt från nederkanten till överkanten av en stor bokstav. Storleken står också vid den markerade texten: klicka på den där för att skriva in en annan. Skjutreglaget går upp till 60 mm; större bokstäver upp till 400 mm kan skrivas in.
- **{{ui:prop.height}}:** Hur tjocka bokstäverna är, i Z: så långt sticker de upp från ytan.
- **{{ui:prop.bevel}}:** Rundar eller fasar bokstävernas kanter så att de ser mjukare ut. Med {{ui:prop.segments}} bestämmer du i hur många steg.
- **{{ui:nameTag.letterEdge}}:** rundar eller fasar ovankanten på bokstäverna, som på en namnskylt: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med {{ui:nameTag.letterEdgeSize}} (0,4 mm från start, högst lika högt som texten och upp till 5 mm). Det når längre än {{ui:prop.bevel}}, men bara så långt som staplarna är breda: där ett streck är smalare än dubbla storleken slutar kanten i en smalare ovansida. Undersidan förblir plan så att lösa bokstäver går att limma fast. I en STEP-fil består en sådan kant av små plana ytor. När en kant är vald ersätter den {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** visas när en kant är vald: {{ui:prop.textEdgeSide.top}} (standard, undersidan plan som ovan), {{ui:prop.textEdgeSide.bottom}} eller {{ui:prop.textEdgeSide.both}}. Underst är för en text som du använder som hål för att skära ut infällda bokstäver ur en annan kropp: en {{ui:nameTag.edge.chamfer}} lika stor som snittdjupet ger varje bokstav ett V-format spår som skrivs ut utan bryggor, även på en sidovägg. Där ett streck är smalare än dubbla storleken blir dess snitt helt enkelt grundare, som med en V-fräs; på en massiv text som står på bädden skulle ett sådant streck börja i luften, och fältet säger det. Med {{ui:prop.textEdgeSide.both}} är varje kant högst halva textens höjd (fortfarande upp till 5 mm). En rundning underst hänger ut vid bädden, så där skrivs en {{ui:nameTag.edge.chamfer}} ut renare. Lagren i en namnskylt behåller sin kant överst.
- **Längd:** En text rymmer upp till 250 tecken. Bokstäverna behåller sin storlek och raden blir så lång som behövs; vill du göra den kortare minskar du bokstavsstorleken. {{ui:nameTag.letterEdge}} fungerar för texter upp till 40 tecken, eftersom längre texter skulle ta minuter att bygga.
- **Storlek:** Radens längd och bredd ställer du in som på vilken form som helst. Dra i handtagen eller skriv in måtten.
- **{{ui:prop.textSpacing}}:** Mellanrummet mellan bokstäverna utöver det som typsnittet har, i procent av bokstavsstorleken: 0 behåller typsnittets eget, över 0 glesar ut bokstäverna och under 0 (ned till -50) drar ihop dem, vilket egna typsnitt ofta behöver. Bokstäverna behåller sin storlek och ramen följer raden, både för rak och bågformad text. Avståndet läggs inte på arabiska och hebreiska där bokstäverna binder ihop.
- **{{ui:prop.textStretch}}:** Avslagen från start: bokstäverna behåller sina proportioner och sitter mitt i ramen, så en ram som dragits bredare eller djupare än ordet kräver förblir större än bokstäverna. Slå på den så tänjs bokstäverna ut för att fylla hela ramen i båda riktningarna: en versal kan göras lägre eller smalare, som i Tinkercad. Gäller rak text; bågformad text har sin egen bokstavsstorlek.
- **{{ui:prop.textKerning}}:** Flyttar bokstavspar som lämnar för mycket luft mellan sig, som AY, AV, LT eller To, närmare varandra utifrån bokstävernas verkliga former, i alla typsnitt inklusive egna. Nya texter startar med funktionen påslagen; texter skapade innan den fanns behåller den avstängd så att inget flyttar sig i en sparad design. Bokstäverna behåller sin storlek och ramen följer med. Det fungerar på rak och bågformad text, inte på lodrät text, arabiska, hebreiska, japanska, kinesiska eller koreanska.
- **{{ui:prop.textVertical}}:** Staplar bokstäverna uppifrån och ned, varje bokstav centrerad i en stående kolumn – för en dörrskylt eller ett namn längs en penna. Ramen ställer sig lodrätt och bokstäverna behåller sin storlek; {{ui:prop.textSpacing}} anger mellanrummet mellan dem. På bågformad text bildar bokstäverna en kolumn längs cirkelns vänstra sida, var och en stående rättvänd; {{ui:prop.textInwardColumn}} flyttar kolumnen till höger sida.

![Inställningarna för en text: själva texten, typsnittet, bokstävernas storlek och höjd, med fler fält nedanför.](shot:text-settings)

Text är från början en enda kropp. Vill du hantera bokstäverna var för sig klickar du på {{ui:inspector.separateParts}}. Då blir varje bokstav en egen form.

**Enstaka bokstäver på en linje:** {{ui:nameTag.letterSize}} är höjden på en stor bokstav, medan måtten på arbetsytan gäller ramen runt bokstäverna. Vid samma bokstavsstorlek har ett ”a” därför en lägre ram än ett ”b” eller ett ”g”. Ska bokstäver som är egna texter passa ihop markerar du alla och ställer in {{ui:nameTag.letterSize}} i panelen till höger, i stället för att ge ramarna samma mått. {{ui:inspector.alignBaseline}} i samma panel ställer sedan de markerade texterna på samma skrivlinje, med svansen på ett ”g” under den. En låst text står kvar, annars den som markerades först. Ta en rad i taget.

**Flera rader:** En text innehåller en rad. För en skylt eller bricka med flera rader öppnar du kortet {{ui:textBlock.title}} längre ned i egenskaperna: skriv raderna under {{ui:textBlock.lines}}, välj {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} eller {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} och {{ui:textBlock.step}} – vid 80 % blir varje rad en femtedel mindre än den ovanför. Knappen gör varje rad till en egen text under den ovanför, med den här textens typsnitt, höjd och fyllning; den första tar den här textens plats. Efteråt kan varje rad få egen storlek, typsnitt eller färg. Snabbare: [[Alt]]+[[Enter]] i fältet {{ui:prop.text}} öppnar kortet med en ny rad där markören står. En enda rad i kortet ändrar själva texten med {{ui:textBlock.changeText}}.

Bokstävernas kanter kan också fasas eller avrundas, både raka och bågformade, se [Bryta kanter och gröpa ur kroppar](chapter:edges-and-hollowing). Använd små mått som 0,2 till 0,5 mm eftersom bokstavsstrecken är smala.

## Egna typsnitt

Listan under {{ui:prop.font}} ritar varje typsnitt med dess egna bokstäver och med orden ur din text, så att du ser hur det kommer att se ut innan du väljer. I fönstret nedan visar typsnitten sina namn i sitt eget utseende. Piltangenter och [[Enter]] fungerar i listan, och en bokstavstangent hoppar till nästa typsnitt som börjar på den bokstaven.

Utöver de åtta inbyggda typsnitten kan du använda vilket eget typsnitt som helst: en teckensnittsfil från datorn eller, i Chrome och Edge, ett typsnitt installerat på datorn. Välj {{ui:font.manage}} längst ned i {{ui:prop.font}}. Fönstret {{ui:font.title}} öppnas.

- **{{ui:font.addFile}}** tar emot en TrueType-fil (`.ttf`), en OpenType-fil (`.otf`) eller en WOFF-fil (`.woff`). Du kan också helt enkelt dra filen in i fönstret.
- **I Windows** ligger installerade typsnitt i mappen Fonts (`C:\Windows\Fonts`). Webbläsarens fildialog döljer den. Öppna den i Utforskaren i stället och dra typsnittet in i fönstret {{ui:font.title}}. Typsnitt installerade bara för dig ligger i `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, som fildialogen också visar. På Mac ligger typsnitten i `/Library/Fonts` och `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** listar typsnitten installerade på din dator. Första gången frågar webbläsaren om layerling får läsa dem. Sökfältet hittar snabbt ett typsnitt, och ett klick väljer det.

Om en text är markerad får den det nya typsnittet direkt. Annars dyker typsnittet upp under {{ui:prop.font}} i gruppen {{ui:font.customGroup}}, och {{ui:font.use}} i fönstret lägger det på markerade texter. Egna typsnitt fungerar likadant som inbyggda: text längs en cirkelbåge, fasningar och avrundningar på kanterna samt STEP-export fungerar alla på samma sätt. Tecken som saknas i typsnittet lånas från Sans.

### Arabiska och hebreiska

Arabiska, persiska, urdu och hebreiska skrivs från höger till vänster: första bokstaven står längst till höger, och i en blandad text som ”Name عربي” löper bara det arabiska ordet baklänges medan siffror står kvar som vanligt. Arabiska bokstäver binds samman med sina grannar enligt skriftens regler, och lam-alef blir en ligatur. Detta kräver ett typsnitt som har de tecknen; de inbyggda har dem inte. Lägg till ett eget, som Arial, Tahoma eller Segoe UI i Windows, eller ett fritt typsnitt som Noto Naskh Arabic, Noto Sans Arabic eller Amiri. Vokaltecken hamnar på den bokstav de hör till. Text längs cirkelbåge, kontur, siluett, lager och namnskyltar fungerar likadant med dem som med all annan text.

### Vad fungerar i vilken webbläsare

| Webbläsare | Välja teckensnittsfil | Typsnitt från datorn |
| --- | --- | --- |
| Chrome och Edge på dator, även installerad layerling-app | ja | ja, efter att webbläsaren frågat |
| Firefox | ja | nej |
| Safari på Mac | ja | nej |
| Surfplatta och telefon | ja, från enhetens filer | nej |

Webbsidor får inte bara läsa installerade typsnitt hur som helst. Bara Chrome och Edge har en behörighet för det, och bara på säkra sidor över `https` som på layerling.com. När layerling körs över `http`, till exempel på en egen server eller via Docker i hemnätverket, saknas {{ui:font.fromSystem}}; dra då in teckensnittsfilen från Utforskaren i stället. I andra webbläsare väljer du filen från typsnittsmappen med samma resultat. Om du nekade frågan i Chrome eller Edge tillåter du den igen i webbplatsinställningarna bakom hänglåset till vänster om adressen.

layerling kan inte läsa WOFF2-filer (det finns nästan alltid en TTF- eller OTF-version), typsnittssamlingar (`.ttc`, flera typsnitt i samma fil) eller färgemoji-typsnitt. Ur mycket stora typsnitt hämtar layerling 8000 tecken, först de vanliga i det språk typsnittet är gjort för: tecknen i GB2312 ur ett typsnitt för förenklad kinesiska, tecknen i Big5 ur ett för traditionell, kanji ur ett japanskt. Ett typsnitt för båda sorternas kinesiska går efter webbläsarens språk. Ett variabelt typsnitt läses i sitt normalläge, oftast normal vikt.

Vissa typsnitt, framför allt skrivstilar och variabla typsnitt, ritar en bokstav med streck som överlappar varandra. layerling slår ihop dem till en ren kontur när typsnittet läses in så att kroppen förblir utskrivbar. Sådana bokstäver byggs då av mycket korta raka bitar i stället för kurvor; det märks inte.

### Var typsnitten sparas

Ett eget typsnitt stannar **i den här webbläsaren på den här datorn**. En annan webbläsare eller annan dator känner inte till det förrän du lägger till det där också. Rensar du webbläsarens webbplatsdata försvinner även typsnitten. I fönstret {{ui:font.title}} tar papperskorgen bort ett typsnitt ur webbläsaren. Dina designer förlorar inget på det, vilket nästa avsnitt visar.

### Skicka vidare designer med egna typsnitt

En design **sparar inte själva teckensnittsfilen**, bara konturerna av A till Z och a till z, som storlek och avstånd för dess bokstäver mäts efter, och av de övriga tecken som dess texter använder, inklusive de som finns i tidigare steg i historiken. Om en text säger ”Älg 2” följer de latinska bokstäverna, Ä och 2 med. Det gäller varje sätt att spara: i webbläsaren, på egen server, som `.lyl`-fil och i {{ui:myShapes.title}}.

Alltså:

- **Designen öppnas korrekt överallt**, även på en dator utan typsnittet. Texterna ser likadana ut och går att flytta, vrida, skala och avrunda.
- **Nya bokstäver kräver typsnittet.** Om någon utan typsnittet skriver in en bokstav som designen inte hade med sig ritar layerling den från Sans. Under {{ui:prop.font}} är typsnittet då märkt {{ui:font.fromDesign}}. Läggs teckensnittsfilen till kommer alla bokstäver tillbaka.
- **Exporter innehåller bara geometri.** STL, 3MF, OBJ, STEP och SVG rymmer kroppar och konturer, inga typsnitt.
- **Äldre versioner av layerling** känner ännu inte till egna typsnitt och ritar sådana texter med Multilanguage.

**Licenser:** Typsnitt är skyddade av upphovsrätt, och deras licens avgör vad du får göra med dem. De inbäddade bokstavskonturerna motsvarar det som PDF-filer tar med sig från ett typsnitt, vilket de flesta licenser tillåter. En design tar alltid med A till Z och a till z, medan en PDF oftast bara behåller de använda bokstäverna. Vissa kommersiella typsnitt förbjuder dock att ens enstaka bokstäver skickas vidare. Kontrollera typsnittets licens innan du delar eller publicerar en design med eget typsnitt. Fria typsnitt som de från Google Fonts (oftast under SIL Open Font License) kan delas vidare utan bekymmer. För en utskriven del eller exporterad STL spelar det ingen roll: de innehåller inget typsnitt längre, bara geometri.

## Upphöjd eller graverad

- **Upphöjd:** Lägg texten på ytan och gruppera den med kroppen. Den växer ut som en relief.
- **Graverad:** Ställ om texten till {{ui:inspector.hole}}, låt den sticka ned en bit i ytan och gruppera den med kroppen. Då graveras bokstäverna in.

För text på en sidoyta lägger du först arbetsytan på den ytan, se [Vy och arbetsyta](chapter:view-and-workplane).

## Schabloner: bryggor för bokstävers mittdelar

Skär du rakt igenom en platta tappar bokstäver som O, A och B sina mittdelar: de ligger löst inuti bokstaven och faller ut. {{ui:stencilBridges.title}} håller fast dem vid plattan med små bryggor, som på en schablon.

![En schablon: små bryggor håller fast mittdelarna i B, O och A.](shot:stencil)

1. Byt texten till {{ui:inspector.hole}}, låt den gå rakt igenom plattan och markera båda, grupperade eller inte.
2. Klicka på {{ui:stencilBridges.title}} i gruppen {{ui:editor.section.splitShape}} i verktygsfältet, högerklicka på markeringen eller sök upp det med [[Ctrl]]+[[K]]. Bryggorna syns i orange där de kommer att hamna.
3. Ställ in {{ui:stencilBridges.width}} och {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} börjar vid plattans tjocklek; lägre bryggor ligger jämns med botten, i mitten eller jämns med ovansidan av plattan enligt {{ui:stencilBridges.position}}. På en spraymall lämnar bryggor i ovankant fritt utrymme under för färgen.
4. {{ui:stencilBridges.apply}} grupperar bryggorna med plattan.

Varje brygga är en vanlig låda: öppna gruppen för att flytta, ta bort eller lägga till en egen. Ändrar du texten senare markerar du gruppen och klickar på {{ui:stencilBridges.title}} igen; nya bryggor ersätter de gamla. En text som bara är graverad och inte går rakt igenom får inga bryggor eftersom inget kan falla ut där. För laser eller skärplotter lägger DXF- och SVG-exporten till samma bryggor, se [Filer, lagring och delning](chapter:files-and-saving).

## Kontur, siluett och bredare

En text behöver inte byggas som ifyllda bokstäver. {{ui:prop.textFill}} i egenskaperna ger samma valmöjligheter som Tinkercad:

- **{{ui:prop.textFill.filled}}:** bokstäverna som de är.
- **{{ui:prop.textFill.outline}}:** en linje längs bokstävernas kontur, hälften innanför och hälften utanför den.
- **{{ui:prop.textFill.outer}}:** en linje runt utsidan av bokstäverna.
- **{{ui:prop.textFill.inner}}:** en linje på insidan av bokstäverna.
- **{{ui:prop.sketchFill.grow}}:** de ifyllda bokstäverna, tjockare med linjebredden runtom; bokstäver som nuddar varandra växer ihop till ett stycke.
- **{{ui:prop.sketchFill.shrink}}:** de ifyllda bokstäverna, smalare med linjebredden runtom, till exempel som spel för ett inlägg.

När något annat än {{ui:prop.textFill.filled}} är valt visas två inställningar direkt under listan: {{ui:prop.sketchLineWidth}} anger hur tjock linjen är, eller hur mycket bredare eller smalare bokstäverna blir, och {{ui:sketch.strokeJoin}} hur den går runt hörn ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} eller {{ui:sketch.strokeJoin.miter}}). Under dem tar {{ui:prop.sketchSilhouette}} bort hålen i O, A eller e.

Med en linje på utsidan, en centrerad linje eller {{ui:prop.sketchFill.grow}} växer textens ytterram medan bokstäverna behåller sin storlek. Om {{ui:prop.sketchFill.shrink}} inte lämnar något kvar av bokstäverna visas en varning under {{ui:prop.textFill}}; en tom text skär inte bort något och utelämnas vid export. {{ui:prop.bevel}} och {{ui:prop.segments}} finns bara för ifyllda bokstäver.

## Lager och namnskyltar

En namnskylt för flerfärgsutskrift är en text i lager: bokstäverna överst, under dem samma text något bredare i en andra färg, och längst ned en platta utan hål i en tredje färg. layerling gör den med ett klick:

- **En ny namnskylt:** välj {{ui:shape.nameTag}} i formbiblioteket och placera den. Där står ”Name” i vita bokstäver på en röd kant och en mörk platta.
- **Från en text:** markera texten och klicka på {{ui:nameTag.makeLayers}} överst i dess egenskaper.

Alla inställningar för skylten finns i kortet {{ui:nameTag.title}} överst i egenskaperna:

- **{{ui:prop.text}}** och **{{ui:prop.font}}**, även egna typsnitt. Skylten växer med orden.
- **{{ui:nameTag.letterSize}}:** hur höga de stora bokstäverna är i mm. Alla lager följer med och förblir inriktade. Skjutreglaget går upp till 60 mm; större bokstäver upp till 400 mm kan skrivas in.
- **{{ui:iconTag.iconWidth}}:** hur bred den färdiga skylten är på sitt bredaste ställe, utan nyckelringsfliken, i mm. Bokstäverna blir större eller mindre därefter; ett lagers extra bredd ändrar inte bokstäverna. Böjd, utsträckt och lodrätt satt text har inte fältet. En rad längre ned på kortet visar {{ui:iconTag.finishedSize}}, med fliken.
- **{{ui:nameTag.logo}}:** en företags- eller klubblogga bredvid bokstäverna, till exempel för en namnskylt. Klicka på {{ui:nameTag.logoAdd}} och välj en SVG-, PNG- eller JPG-fil; en bild spåras som för ikonskylten. {{ui:nameTag.logoPlace}} placerar den {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} eller {{ui:nameTag.logoPlace.top}} bokstäverna, {{ui:nameTag.logoSize}} anger dess längsta sida i mm. Loggan skrivs ut i en färg, har en egen rad under bokstäverna i {{ui:nameTag.layers}} och är lika hög som de; lagren under går runt bokstäver och logga tillsammans, och den färdiga bredden räknar med loggan. Bara rak text, inte stående eller böjd.
- **{{ui:prop.textVertical}}:** ställer skylten upprätt med bokstäverna under varandra, alla lager likadant.
- **{{ui:nameTag.twoLines}}:** bryter namnet vid det första mellanslaget och sätter orden under varandra, varje rad centrerad. Bokstäverna behåller sin storlek; ett namn med ett ord blir kvar på en rad. Inte för stående eller böjd text.
- **{{ui:nameTag.plate}}:** gör varje lager under bokstäverna till en rektangel runt hela texten och logotypen i stället för att följa bokstävernas kontur. Ett lagers extra bredd bestämmer marginalen och rundar hörnen. Bara rak text.
- **{{ui:nameTag.cable}}:** en kanal på undersidan, så att skylten kan tryckas på en kabel (USB, nätverk) och sitta kvar som kabelmärkning (Discussion #2887). {{ui:nameTag.cableDiameter}} är kabelns, mätt med skjutmått; skrivarens spel läggs till. {{ui:nameTag.cableGrip}} är hur mycket smalare än kabeln öppningen på undersidan är: mer håller hårdare men är svårare att trycka på. Kanalen går hela längden under bokstävernas mitt, med en 45°-spets upptill, så skylten skrivs ut med bokstäverna uppåt utan stöd; det nedersta lagret blir så tjockt som kanalen behöver, och raden under diametern anger tjockleken och öppningens bredd. Bara rak text och inte tillsammans med text på baksidan.
- **{{ui:nameTag.layers}}:** en rad per lager, uppifrån och ned. Varje rad har färg (klicka på den färgade rutan), hur mycket bredare lagret är än bokstäverna, höjden samt {{ui:nameTag.noHoles}} som fyller hålen i bokstäver som O och A. {{ui:nameTag.corners}} styr hur ett bredare lager rundar bokstävernas hörn: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} eller {{ui:nameTag.corner.miter}}. Översta raden är själva bokstäverna. **+** lägger till ett lager i botten, **–** tar bort det understa lagret. En skylt har två till sex lager. Den färgade rutan öppnar grundfärgerna under sin rad; {{ui:inspector.custom}} där är webbläsarens egen färgväljare.
- **{{ui:nameTag.keyring}}:** ger det understa lagret en rak öra med rundad ände och hål för en nyckelring; örat växer med hålet. Ett 3 mm hål (standard) ger ett 6,5 mm brett öra som sticker ut 6,75 mm, med hålkanten 2 mm från kanten av bottenlagret. Välj {{ui:nameTag.keyringDiameter}} och {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} eller {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} tar bort hålet från skylten och sätter ett eget {{ui:nameTag.keyringTab}} bredvid den i bottenlagrets färg och höjd: en vanlig form du flyttar och vrider med handtagen precis dit skylten behöver den. När den sitter på plats gör {{ui:nameTag.keyringTabFix}} i dess egenskaper den till en del av närmaste skylt där den står: hålet går igenom varje lager det når, örat förenas med bottenlagret, och båda håller sig vid det hörnet av bokstäverna när ord eller storlek ändras. {{ui:nameTag.side.free}} plockar ut örat igen där det satt för att kunna flyttas på nytt. Hålet går igenom alla lager det nuddar, och örat följer med när du ändrar text, bokstavsstorlek eller typsnitt. {{ui:nameTag.keyringAlong}} flyttar örat uppåt eller nedåt längs sin sida (längs överkanten: åt vänster eller höger) ända tills det skulle lämna sidan; 0 är i mitten. Använd det när mitten av sidan träffar en lucka, som bredvid ett J, och flytta örat mot den del av bokstaven som sticker ut. {{ui:nameTag.keyring2}} lägger till en andra flik med hål på en annan sida för att hänga skylten i båda ändar; den börjar på motsatt sida och har sin egen {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} och {{ui:nameTag.keyringAlong}}. De två flikarna kan också sitta på samma sida, till exempel upptill: välj samma {{ui:nameTag.keyringSide}} för det andra hålet, så flyttar den första fliken till början av sidan och den andra till slutet, och skylten hänger rakt; reglagen {{ui:nameTag.keyringAlong}} stannar då där de två flikarna skulle vidröra varandra.
- **{{ui:nameTag.letterEdge}}:** rundar eller fasar ovankanten på bokstäverna i översta lagret så som en utskriven skylt känns bäst: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med {{ui:nameTag.letterEdgeSize}} (0,4 mm från start, högst lika högt som lagret och upp till 5 mm). Det fungerar för alla typsnitt, på en text upp till 40 tecken. Kanten är en del av bokstävernas nät, så det vanliga kantverktyget tar en sådan text som nät vilket blir tungt för så fin text; välj kanten här i stället. I en STEP-fil består den av små plana ytor.
- **{{ui:nameTag.flush}}:** sänker bokstäverna och kanten i det understa lagret, så att alla färger slutar i en plan yta; skriv ut skylten med den sidan nedåt på plattan. Det understa lagret är bäraren: dess höjd är tjockleken på hela skylten. {{ui:nameTag.flushDepth}} bestämmer hur djupt lagren ovanför går, alla tillsammans, 0,8 mm till att börja med, nog för de flesta PLA; ett mer genomskinligt filament (PETG, vissa vita) behöver mer, skriv då ut ett test. Så länge den är på är höjderna på de övre lagren gråade.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** växeln överst på kortet. {{ui:tagBack.back}} lägger text på undersidan, till exempel ett telefonnummer eller en e-postadress för en borttappad nyckelknippa: Enter börjar en ny rad, raderna centreras och {{ui:tagBack.size}}, {{ui:tagBack.depth}} och {{ui:tagBack.fill}} styr utseendet. Bokstäverna är nedsänkta i det understa lagret, spegelvända så att de går att läsa rätt när du vänder skylten i sidled; väljer du {{ui:tagBack.back}} visas skylten vänd på sin plats, medan plattan och vyn stannar som de är. Med {{ui:tagBack.fill}} fyller en egen del i den färgen dem i jämnhöjd; i en 3MF är det en egen del med egen färg. En ensam rad stannar precis i mitten; två eller fler rader som inte får plats där flyttas uppåt eller nedåt. Räcker inte det blir bokstäverna mindre, ned till 2,5 mm, och kortet anger höjden; {{ui:tagBack.size}} är då det största. Bara det som inte får plats ens vid 2,5 mm skärs av 1 mm innanför kanten, och kortet säger det. Under {{ui:tagBack.font}} kan baksidan få ett eget typsnitt; på en namnskylt har baksidan skyltens typsnitt tills du väljer ett annat ({{ui:tagBack.fontSame}} är det första valet). Ett enkelt typsnitt på baksidan hjälper när en skrivstil gör en e-postadress för bred. Böjd text har ingen baksida.

![En namnskylt med namnet på två rader på en rektangulär platta och inställningarna för kortet Namnskylt bredvid.](shot:name-tag-plate)

![En namnskylt sedd bakifrån: kortets sida Baksida med ett telefonnummer och en e-postadress, texten är nedsänkt i undersidan.](shot:name-tag-back)

![En namnskylt vänd upp och ner: kanalen för kabeln löper längs hela undersidan; reglaget Kabelkanal och kabelns diameter finns på kortet till höger.](shot:name-tag-cable)

Varje ändring syns direkt. Skylten är en bunt: den flyttas som en helhet, och varje lager förblir en egen kropp i sin egen färg precis som slicern behöver för flerfärgsutskrift. Vill du avrunda eller fasa kanterna på ett enskilt lager klickar du på {{ui:group.editBundle}} och väljer lagret, se [Bryta kanter och gröpa ur kroppar](chapter:edges-and-hollowing).

### Flera namnskyltar på en gång

Skriv namnen i {{ui:textLayers.names}}, ett per rad, upp till hundra stycken. Knappen nedanför visar hur många skyltar som skapas, till exempel ”Skapa 12 namnskyltar”. Varje skylt får samma lager, bokstavsstorlek och nyckelringshål och blir ett eget objekt; de läggs ut i rader nedanför den första med 5 mm mellanrum. Även en vanlig text har namnlistan längre ned i sina egenskaper.

## Ikonskyltar

En ikonskylt är samma typ av skylt fast med en SVG-ikon i stället för bokstäver: ett hjärta, ett moln eller ett föreningsmärke. Ikonen överst, under den samma kontur en aning bredare i en andra färg, och längst ned en platta utan hål.

![En ikonskylt: ett hjärta överst, en bredare kant i en andra färg och plattan med hål för nyckelring.](shot:icon-tag)

- **En ny ikonskylt:** välj {{ui:shape.iconTag}} i formbiblioteket. Ett litet fönster öppnas: klicka på {{ui:iconTag.browse}}, välj en SVG-, PNG- eller JPG-fil, kontrollera bilden, ange {{ui:iconTag.width}} på skylten (på det bredaste stället, utan flik: ikonen räknas fram ur den) och klicka på {{ui:iconTag.ok}}. Skylten hamnar mitt på plattan med samma lager som en ny namnskylt.
- **Från en skisskropp:** en importerad SVG, eller en skiss du själv ritat, har {{ui:nameTag.makeLayers}} överst i sina egenskaper.

Kortet {{ui:iconTag.title}} överst i egenskaperna innehåller:

- **{{ui:iconTag.replace}}:** sätter ikonen från en annan fil (SVG, PNG eller JPG) på skylten; lagren och bredden behålls som de är.
- **{{ui:iconTag.iconWidth}}:** hur bred den färdiga brickan är på sitt bredaste ställe, utan fliken för nyckelringen, i mm. Ikonen och lagren ovanför det understa följer med och ligger kvar i linje; ett bredare lager gör ikonen mindre, inte brickan bredare.
- **{{ui:nameTag.layers}}:** samma rader som på en namnskylt – färg, hur mycket bredare, {{ui:nameTag.corners}}, höjd samt {{ui:nameTag.noHoles}}, **+** och **–**, två till sex lager. Översta raden är själva ikonen.
- **{{ui:nameTag.flush}}** och **{{ui:nameTag.flushDepth}}:** som på en namnskylt: ikonen och kanten sänks i det understa lagret, och alla färger slutar i en plan yta.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** som på en namnskylt: text på undersidan, till exempel ett telefonnummer.
- **{{ui:nameTag.keyring}}:** precis som på namnskylten: ett nyckelringshål genom alla lager med ett rundat öra på bottenlagret utanför ikonen. {{ui:nameTag.keyringDiameter}} och {{ui:nameTag.keyringSide}} bestämmer storlek och placering; {{ui:nameTag.side.free}} ger ett eget öra precis som på namnskylten. Örat görs efter ikonens kontur, så på en mycket ojämn ikon bör du kontrollera var det möter plattan. {{ui:nameTag.keyringAlong}} flyttar örat längs sin sida som på namnskylten.
- **{{ui:iconTag.count}}:** hur många skyltar du vill ha, 1 till 100. {{ui:iconTag.fill}} räknar ut hur många som ryms på plattan för den skrivare du valt i inställningarna – för små märken en hel full platta. Knappen nedanför skapar dem med 5 mm mellanrum mitt på plattan; den första är själva originalskylten.

SVG-filen måste ha slutna konturer; en ritning med enbart öppna streck kan inte bli en skylt. En skisskropp vars fyllning är en linje behåller den: den linjens yta blir ikonen.

**En bild (PNG eller JPG)** spåras till en kontur, och förhandsvisningen visar konturen. Under {{ui:iconTag.part}} väljer du om {{ui:iconTag.part.dark}} eller {{ui:iconTag.part.light}} ska bli ikonen; från start tas det som inte är bakgrunden. Med genomskinlig bakgrund finns ett tredje val, {{ui:iconTag.part.whole}}: allt som inte är genomskinligt, oavsett färg, som en enda solid form utan linjerna inuti. Om inget i bilden är genomskinligt är valet grått. Genomskinliga pixlar hör aldrig till ikonen. En SVG som bara innehåller en inbäddad rasterbild (som när Inkscape sparar en importerad bild) spåras på samma sätt. Konturen följer pixlarna, så en liten bild ger taggig kant: bilder på några hundra pixlar eller mer fungerar bäst. {{ui:iconTag.replace}} öppnar samma fönster med bilden, så du väljer delen även där; en ritad SVG hamnar på skylten direkt.

## QR-koder

En QR-kod förvandlar en text eller webbadress till ett mönster som en mobilkamera läser: en länk till din butik på en skylt, wifi-namnet på ett glasunderlägg eller ett telefonnummer på en nyckelbricka.

Välj {{ui:shape.qrCode}} i formbiblioteket. Ett fönster öppnas med markören redan i textfältet:

- **{{ui:qrCode.text}}:** vad koden innehåller. Enter skapar koden, Skift+Enter börjar på en ny rad. Under fältet ser du hur mycket av utrymmet som används; å, ä, ö och andra specialtecken tar två byte. När texten är för lång säger fältet till.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q eller H. En högre nivå kan fortfarande läsas av när en del av koden blivit smutsig eller repad (L cirka 7 %, M 15 %, Q 25 %, H 30 %), men kräver fler moduler för samma text så att varje modul blir mindre. M är valt från start.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} skapar enbart koden, 4 mm hög. {{ui:qrCode.style.raised}} sätter den 1 mm högt på en vit 3 mm tjock platta som en bunt i två färger, så att en flerfärgsutskrift skriver koden mörk och plattan ljus. {{ui:qrCode.style.engraved}} skär ned koden 1 mm djupt i plattan.
- **{{ui:qrCode.sizeBy}}:** ange {{ui:qrCode.sizeBy.width}} för hela koden (40 mm från start) eller storleken på en modul; det andra måttet visas under. Moduler under 0,8 mm ger en varning. Det är en tumregel för ett 0,4 mm munstycke, ingen garanti: skrivare, material, färger och mobil spelar alla roll.
- **{{ui:qrCode.quietZone}}:** skannrar behöver en tom marginal på fyra moduler runt koden. På en platta ingår marginalen i plattan; stäng bara av den om plattan ska stå på en större ljus yta. Själva koden ensam har ingen egen marginal: lämna då utrymmet fritt runtomkring.
- **Höjder:** höjden på koden, eller på en platta kodens höjd respektive gravyrdjup och plattans tjocklek.

![Fönstret QR-kod: den inskrivna adressen, under den färdiga koden och nivån för felkorrigering.](shot:qr-code)

För en Wi-Fi-kod som låter gäster ansluta till nätverket med en skanning skriver du nätverket i {{ui:qrCode.text}} så här: `WIFI:T:WPA;S:name;P:password;;`, med nätverkets namn efter S: och lösenordet efter P:. WPA gäller även WPA2 och WPA3; för ett öppet nätverk skriver du `T:nopass` och utelämnar P:-delen. Innehåller namnet eller lösenordet `\`, `;`, `,`, `:` eller `"`, sätter du ett omvänt snedstreck framför tecknet.

Förhandsvisningen visar koden precis som den byggs. {{ui:qrCode.ok}} placerar den mitt på plattan.

Koden är en kropp som vilken annan: flytta, vrid, skala (behåll samma bredd och djup så koden inte tänjs), gruppera, eller gör den till ett hål och gruppera den i en egen del för att gravera in den där. Skalar du den skalas hela koden så att varje modul förblir kvadratisk.

Kortet {{ui:qrCode.title}} överst i egenskaperna lagrar texten. Ändra den och klicka på {{ui:qrCode.regenerate}}: koden byggs om där den står i nuvarande bredd. Felrättning, tyst zon och utförande behålls som valts; för andra val gör du en ny kod från biblioteket.

Skanna koden med telefonen innan du skriver ut den, och en gång till efter utskrift. Mörkt på ljust läses säkrast; en ljus kod på en mörk platta läses inte av alla telefoner.

## Ljusbokstäver

{{ui:shape.lightLetters}} skapar delarna till en ljusskylt: namnet på en butik, OPEN till kaféet, ett barns namn över sängen. Varje bokstav blir ett hölje, ihåligt med plats för en LED-remsa, och ett ljust lock som sätts på framsidan.

Välj {{ui:shape.lightLetters}} i formbiblioteket, skriv dina ord under {{ui:lightLetters.text}} och välj ett typsnitt. Egna typsnitt fungerar också, och Enter börjar en ny rad. Bilden visar skylten tänd: prickarna är lysdioderna, genom öppningarna mellan bokstäverna går kabeln, och streck som är för smala för din remsa blir röda. En notis under bilden nämner de bokstäverna och säger från vilken bokstavshöjd remsan får plats överallt.

![Fönstret för ljusbokstäver: ordet är inskrivet och bilden visar skylten tänd med LED-remsans väg.](shot:light-letters)

I stället för en text kan du använda en {{ui:lightLetters.source.outline}}: markera först en platt kropp, till exempel ett hjärta, en skiss eller en importerad logotyp, och klicka på {{ui:lightLetters.useSelection}}, eller välj en SVG-fil.

- **{{ui:lightLetters.depth}}:** lysdioderna syns som enskilda prickar när de sitter för nära locket. En tumregel är att locket ska vara minst lika långt från lysdioderna som de är från varandra: ungefär 17 mm vid 60 lysdioder per meter, 8 mm vid 120. COB-remsor har inga synliga prickar och kan sitta närmare. Notisen under bilden räknar ut det för din skylt.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, så att även kanten lyser, eller i jämnhöjd {{ui:lightLetters.cover.in}} med en mörk kant. Skriv ut det i vitt eller halvgenomskinligt filament, 1 till 2 mm tjockt. {{ui:lightLetters.cover.fused}} är för skrivare med flera färger: lock och vägg blir en enda del, och bakstycket med remsan trycks in bakifrån.
- **{{ui:lightLetters.clearance}}** och **{{ui:lightLetters.grip}}:** utrymmet utgår från skrivarens spel när du väl har mätt upp det med [passningstestet](chapter:printing). Små ribbor på locket håller det utan lim. Skriv ut en bokstav först: sitter locket för hårt ger du det mer utrymme, sitter det löst ger du det mer grepp.
- **{{ui:lightLetters.section.strip}}:** välj remsans bredd; de flesta är 8 eller 10 mm breda. När den ligger platt lyser den rakt mot locket, men en vanlig remsa går inte att böja i sidled, så klipp av den vid märkena i krökarna. {{ui:lightLetters.stripPlace.wall}} följer den varje kurva och får plats i smalare bokstäver. Ett spår eller låga lister kan visa var den ska ligga. I en bred form som ett hjärta går den i flera rader.
- **{{ui:lightLetters.section.mounting}}:** ett hål för kabeln i den första bokstaven eller i alla, öppningar från bokstav till bokstav och skruvhål eller nyckelhål i bakstycket. Under {{ui:lightLetters.base}} fogar du ihop bokstäverna med en skena bakom dem, med en platta som följer deras kontur eller med en rektangel; annars är varje bokstav en egen kropp, vilket passar skyltar som är större än byggplattan.
- **Egna platser:** de blå punkterna i bilden är kabelhålet och fästhålen. Dra en dit du vill ha den, eller markera den och använd piltangenterna. Ett kabelhål som dras till en vägg går ut genom den väggen, så kabeln kan också komma ut på sidan eller nedtill. {{ui:lightLetters.addCable}} och {{ui:lightLetters.addMount}} lägger till ett, ett dubbelklick tar bort ett, och {{ui:lightLetters.placesReset}} låter programmet välja platserna igen.
- **{{ui:lightLetters.section.stand}}:** för en skylt som står på en hylla eller en disk. Med {{ui:lightLetters.stand.each}} ställer du upp bokstäverna fritt, {{ui:lightLetters.stand.linked}} hakar i varandra på sidorna med laxstjärtar, och {{ui:lightLetters.stand.whole}} bär hela ordet. Bokstäverna skjuts in bakifrån på en laxstjärt med samma utrymme som locken. Sockeln är ihålig: kabeln går ner genom bokstavens fot och ut genom ett hack i underkanten. Med {{ui:lightLetters.standScrews}} får den hål så att den kan fästas på en bräda. Den lilla bilden visar den uppifrån, och även där drar du i punkterna.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} lägger alla delar platt, klara för slicern. {{ui:lightLetters.layout.assembled}} visar den färdiga skylten.

{{ui:lightLetters.ok}} bygger delarna som exakta CAD-kroppar i en bunt. I en 3MF- eller STEP-fil är de separata kroppar, höljena mörka och locken ljusa. Skylten behåller sina inställningar: {{ui:lightLetters.edit}} bland dess egenskaper öppnar fönstret igen och gör om skylten där den står.

Några tips för bygget: ett mörkt eller svart hölje håller kvar ljuset inuti, och en vit remsa under ett vitt lock lyser starkast. Lägg i remsan innan du trycker fast locken, och prova den först. Använd bara remsor för klenspänning (5, 12 eller 24 V) med ett nätaggregat som passar till dem, aldrig nätspänning i ett utskrivet hölje. PLA mjuknar vid ungefär 55 °C; för starka remsor, ett varmt skyltfönster eller utomhus är PETG eller ASA ett bättre val.

## Hållare för LED-slang

{{ui:shape.tubeHolder}} öppnar samma fönster för en skylt utan lock: en öppen ränna som en LED-slang trycks ner i, den böjliga av silikon som säljs som neonflex. Under {{ui:lightLetters.form}} växlar du mellan de två, så varje ord kan göras på båda sätten.

Ta en platt kropp, en SVG eller en text. En linje som inte är sluten går också: en SVG utan fyllning eller en skiss där {{ui:sketch.strokeOn}} är på. {{ui:lightLetters.way}} avgör om rännan följer formens kant eller mitten av dess streck.

- **{{ui:lightLetters.tubeSize}}** och **{{ui:lightLetters.proud}}:** en slang som är 12 mm hög och sticker ut 4 mm sitter 8 mm ner i sin ränna.
- **{{ui:lightLetters.bend}}** och **{{ui:lightLetters.corners}}:** en slang som böjs för snävt viker sig och blir mörk där. Rännan rundas av för den, eller så kapas slangen i hörnet. Där inget av det hjälper är bilden röd, och texten under den säger från vilken storlek slangen får plats.
- **{{ui:lightLetters.endRoom}}** och **{{ui:lightLetters.cutStep}}:** fönstret räknar upp bitarna att kapa, bokstav för bokstav. En slang har inga grenar: där streck möts går den ena biten rakt igenom och den andra slutar bredvid.
- **{{ui:lightLetters.tubeClearance}}** och **{{ui:lightLetters.grip}}:** skriv ut en kort bit först och prova den med din slang; det skiljer några tiondels millimeter.

Varje bit behöver egna sladdar. De går ut genom hålen i ändarna och kopplas ihop bakom skylten. Köp slangen först: beskrivningen anger storleken, böjradien och var den kan kapas.

## Text längs en cirkelbåge

Ska texten inte löpa rakt utan följa kanten på ett mynt, ett lock eller en ring? För det finns inställningen {{ui:prop.textCurved}}.

![Text följer en cirkel. Alla bokstäver står på en gemensam baslinje.](shot:curved-text)

När du slår på den följer texten cirkeln. Alla bokstäver står på samma baslinje, lika jämnt som vid rak text. Det finns fem inställningar:

- **{{ui:prop.textRadius}}** (5 till 5000 mm): Radien för cirkeln som bokstävernas baslinje följer. Bokstäverna ligger kvar där de är; bara böjningen ändras. Reglaget går till 500 mm; större värden skriver du in i fältet.
- **{{ui:prop.textLetterWidth}}** (25 till 400 %): Hur bred varje bokstav ritas, i procent av sin egen bredd. Under 100 blir bokstäverna smalare, över 100 bredare; höjden består och båglängden växer eller krymper med dem. Praktiskt till exempel för hög, smal text på ett mynt. På rak text gör {{ui:prop.textStretch}} samma sak med ramen.
- **{{ui:prop.textFullCircle}}:** Sluter cirkeln: tecknen fördelas jämnt hela varvet runt, så att avståndet mellan det sista och det första tecknet är detsamma som mellan de andra. Till exempel för en datumring ("1 2 3 … 31"), en urtavla eller en skala. Har texten mellanslag ligger det ett mellanslag även i skarven. Skarven ligger mitt emot textens mitt; vrid texten för att flytta den. Tecknen behåller sin storlek, bara en text som är för lång för cirkeln blir mindre. Utan inställningen tar en text högst 84 % av cirkeln. Inte för {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Flyttar texten från cirkelns ovankant till dess nederkant. Bokstäverna pekar då med toppen inåt mot centrum.
- **{{ui:prop.textFlipped}}:** Vänder enbart på bokstäverna så att de går att läsa från andra hållet. Texten stannar kvar på sin plats längs cirkeln.

Så länge texten är markerad visar en tunn blå cirkel den cirkel som baslinjen går längs, med ett litet kors i mitten. Det hjälper till att centrera texten på ett runt föremål och hitta en radie som passar. Den följer radien och är bara en hjälp för ögat, aldrig en del av modellen.

**Ramen sluter om bokstäverna.** Dess storlek och mitt är textens, så mått, handtag, justering och kontrollen mot skrivarens byggvolym gäller det som skrivs ut. En text som sluter sin cirkel ({{ui:prop.textFullCircle}}) behåller cirkelns centrum som sin mitt: centrerad mot en cylinder eller ring sitter den koncentriskt på den. När du drar i ett handtag växer radie och bokstavsstorlek tillsammans, så att texten inte förvrängs. Böjd text från tidigare sparade designer öppnas med den här ramen; bokstäverna stannar där de var. All annan böjd text löper runt en skiva eller ring med {{ui:inspector.textCentreOnCircle}} i dess inställningar: lägg texten på kroppen, klicka, så flyttas texten så att dess cirkel är centrerad på kroppen.

> **Tips:** Längs cirkelns överkant står bokstäverna utanför baslinjen; med {{ui:prop.textInward}} står de innanför med toppen inåt mot centrum. För att texten ska rymmas på en bricka bör radien plus bokstavsstorleken vara mindre än brickans radie.

## Text på egen kurva

Ska texten följa en våg eller konturen av en del i stället för en cirkel? Slå på {{ui:prop.textPath}} i textens inställningar. Texten följer först en mjuk våg. Klicka på {{ui:inspector.editTextPath}} eller dubbelklicka på texten, så öppnas linjen i skissvyn med de andra kropparna runt omkring. Rita den som du vill, med raka linjer, bågar eller kurvor, och avsluta skissen.

![En text som följer sin egen vågiga linje, sedd uppifrån, med omkopplaren På egen kurva påslagen i inställningarna.](shot:text-path)

- Det måste vara en enda linje, öppen eller sluten.
- Texten står mitt på linjen och läses från vänster till höger. På en sluten linje löper den medurs längs utsidan, med mitten överst.
- **{{ui:prop.textPathUpright}}:** Bokstäverna står upprätt i stället för att luta med linjen.
- **{{ui:prop.textPathOtherSide}}:** Sätter texten på andra sidan av linjen; den löper då åt motsatt håll.
- En text som är för lång för linjen får mindre bokstäver. I snäva böjar kan bokstäver vidröra eller överlappa varandra; en vidare böj eller mer {{ui:prop.textSpacing}} hjälper.

Linjen ligger kvar när du ändrar orden eller bokstavsstorleken. Den visas bara medan texten är markerad och är aldrig en del av modellen.

## Punktskrift

{{ui:shape.braille}} omvandlar text till upphöjda kupoler i engelsk punktskrift enligt ISO 17049. Välj {{ui:braille.grade1}} (standard, bokstav för bokstav) eller {{ui:braille.grade2}} (engelsk UEB-kortskrift, laddas vid behov) under {{ui:braille.grade}}. Skriv en eller flera rader i {{ui:braille.text}}: versaltecken, siffertecken, bokstavstecken efter siffror och skiljetecken läggs till automatiskt. Du kan också klistra in 6-punkts Unicode-punktskriftstecken (`U+2800`–`U+283F`, där `U+2800` är en tom cell) direkt i alla val, ensamma eller blandade med vanlig text. 8-punktsmönster (`U+2840`–`U+28FF`) och andra tecken som inte stöds utelämnas och visas direkt under fältet. Text som redan är punktskrift i ASCII-form (BRF), som ett översättningsprogram eller ett punktskriftsteckensnitt skriver den, matar du in med {{ui:braille.gradeAscii}}: Varje tecken blir en cell och inget översätts.

![En punktskriftsplatta: texten som punkter på en basplatta, med text, grad och basplatta i inställningarna.](shot:braille)

Standardmåtten följer ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} och 10,0 mm {{ui:braille.lineSpacing}}. Ett värde utanför ISO 17049-intervallet visar en diskret påminnelse utan att blockera, och {{ui:braille.resetIso}} återställer alla fem till standarden.

Med {{ui:braille.plate}} på (standard) sitter punkterna på en plan platta (2 mm tjock, 3 mm marginal) som du kan placera på en modell som sista steg. Stäng av {{ui:braille.plate}} för enbart punkterna stående på arbetsytan, redo att grupperas med en yta.

För att skydda punktskriftsstandarden sträcker storlekshandtagen aldrig ut punkterna: med {{ui:braille.plate}} på ändrar dragning eller inmatning av bredd eller djup bara plattan längs den axeln (aldrig mindre än punktrutnätet, med punkterna centrerade) och höjdhandtaget ändrar bara {{ui:braille.plateThickness}}. Ändring av {{ui:braille.text}} behåller en egen plattstorlek så länge punkterna får plats och utökar den vid behov; att ändra {{ui:braille.margin}} återställer en jämn kant på alla fyra sidor. Med {{ui:braille.plate}} av visas inga storlekshandtag. Upp till 1200 punkter är kroppen en exakt CAD-solid med sfäriska kupoler, så STEP-export och kantverktyg fungerar direkt.

> **Tips:** Skriv ut med ett 0,4 mm munstycke och lägg plattan plant på byggplattan med punkterna uppåt – det ger de jämnaste och mest lättlästa kupolerna.
