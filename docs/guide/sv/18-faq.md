---
title: Vanliga frågor
summary: Korta svar på det som folk oftast frågar, om att spara, stora modeller, avrundningar, AI och utskrift, alltid med vägen till den fullständiga förklaringen.
contents: questions
---

Varje svar är kort och slutar med stället i den här handboken som förklarar det i sin helhet. Sökrutan längst upp hittar en fråga via vilket ord som helst i den.

## Spara och säkerhetskopiera

### Var sparas mina designer, och finns det ett moln?

I webbläsaren på din egen dator. Det finns inget konto och inget moln, och ingenting laddas upp; varje ändring sparas automatiskt. Den som kör layerling på en egen server kan också ha designer i en delad mapp där.

Mer: [Var dina designer bor](chapter:files-and-saving#var-dina-designer-bor)

### Mina designer är borta. Vad har hänt?

Designer finns i en webbläsare på en dator. De är borta om webbläsarens data för sidan har rensats, och de syns inte i en annan webbläsare eller på en annan dator. Chrome gör det varje gång alla fönster stängs, även i den installerade appen, om det är inställt på att radera webbplatsdata vid stängning; stäng av det under `chrome://settings/content/siteData`. Då återgår även temat och de andra inställningarna till standard. Safari på Mac, iPhone och iPad raderar en sidas data efter sju dagar utan besök, om inte layerling är installerat som app. Har du en säkerhetskopia hämtar {{ui:dashboard.restoreBackup}} på startsidan tillbaka designerna, med deras mappar och bilder. Om ett designs kort finns kvar men innehållet är borta öppnar layerling det inte tomt, så att inget sparas över det; hämta tillbaka det med {{ui:dashboard.restoreBackup}} eller {{ui:backups.title}}. Har designer förlorat sitt innehåll nämner {{ui:dashboard.backupAll}} dem före säkerhetskopieringen, och säkerhetskopiemappen lämnas som den är, så att en äldre säkerhetskopia som fortfarande har dem inte skrivs över.

Mer: [Dina designer, din säkerhetskopia](chapter:files-and-saving#dina-designer-din-saekerhetskopia)

### Hur säkerhetskopierar jag allt, även automatiskt till en mapp?

{{ui:dashboard.backupAll}} på startsidan packar alla designer i en enda ZIP-fil. Dessutom sparar layerling självt tidigare versioner av varje design, och i Chrome och Edge kan det skriva var och en av dem som en .lyl-fil i en mapp som du väljer. Versionerna i webbläsaren försvinner när webbläsarens data försvinner, så de ersätter varken ZIP-filen eller mappen.

Mer: [Tidigare versioner](chapter:files-and-saving#tidigare-versioner)

### Varför säger webbläsaren att min säkerhetskopieringsmapp innehåller systemfiler?

Meddelandet kommer från webbläsaren, inte från layerling, och betyder inte att något är fel med dina filer. Chrome och Edge öppnar inte själva mapparna Hämtade filer, Dokument och Skrivbord för någon webbsida, oavsett vad som finns i dem. Skapa en mapp inuti, till exempel "layerling backups" i Hämtade filer, och välj den under {{ui:backups.folder}}. En mapp på en annan enhet eller synkad till molnet är ännu säkrare, eftersom den klarar en trasig hårddisk.

Mer: [Tidigare versioner](chapter:files-and-saving#tidigare-versioner)

### Hur säkerhetskopierar jag till en mapp på iPhone eller iPad?

På iPhone och iPad lämnar {{ui:dashboard.backupAll}} ZIP-filen till delningsmenyn. Välj ”Spara i Filer” där och en mapp, till exempel på iPaden eller i iCloud Drive. Tar packningen längre tid öppnar först ett tryck på {{ui:status.backupShareNow}} i meddelandet menyn, eftersom Safari kräver ett nytt tryck för det. Stänger du menyn utan att spara erbjuder meddelandet {{ui:status.saveAsDownload}}. Som nedladdning frågar Safari om filen ska laddas ned ”på layerling.com”; det betyder: från layerling.com.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#backing-up-and-passing-on)

### Filer från Dropbox saknas i layerling på en iPad. Vad göra?

layerling ser bara det som appen Filer visar, eftersom fönstret för filer på en iPad är systemets. Saknas mappar eller filer där fast Dropbox-appen visar dem, öppna Dropbox på iPaden, gå till Account → Settings → Files och välj ”Convert all to classic integration”. Öppna sedan Filer och titta på Dropbox igen.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#backing-up-and-passing-on)

### Vilka säkerhetskopior i ZIP behöver jag spara?

Varje ZIP från {{ui:dashboard.backupAll}} innehåller alla designer i den här webbläsaren vid det tillfället, med sina mappar och dina egna former, så den senaste ensam tar tillbaka allt. Äldre ZIP-filer behövs bara för en design du har tagit bort sedan dess eller för ett äldre läge av en design. Att spara de senaste och en per månad räcker gott.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#backing-up-and-passing-on)

### Hur tar jag med en design till en annan dator eller webbläsare?

Spara den som en .lyl-fil från exportfönstret och öppna filen på den andra datorn från startsidan. För alla designer på en gång använder du {{ui:dashboard.backupAll}} här och {{ui:dashboard.restoreBackup}} där; designer som redan finns läggs inte till två gånger. Har säkerhetskopian en nyare version av en design som redan finns får du en fråga: {{ui:backupDiffers.replace}} eller {{ui:backupDiffers.copy}}. Så hålls två datorer lika: {{ui:dashboard.backupAll}} på den ena, {{ui:dashboard.restoreBackup}} på den andra.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela)

### Vad händer när jag rensar webbläsarens data?

Designerna som finns i den webbläsaren tas bort, och även de tidigare versioner som layerling sparade där. En ZIP-fil från {{ui:dashboard.backupAll}}, dina .lyl-filer och en säkerhetskopieringsmapp på din hårddisk påverkas inte. Säkerhetskopiera först och rensa sedan.

Mer: [Dina designer, din säkerhetskopia](chapter:files-and-saving#dina-designer-din-saekerhetskopia)

### Mina inställningar följer inte med till nya designer. Vad gör jag?

Ändringar i inställningsfönstret gäller designen som är öppen. För att varje ny design, och varje STL- eller 3MF-fil du öppnar, ska börja med dem trycker du på {{ui:workspace.makeDefault}} längst ner i inställningsfönstret; knappen visar sedan {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} i en forms egenskaper sparar bara storlek, inställningar och färg för den sortens form. En .lyl-fil har med sig sina egna inställningar; {{ui:workspace.useMyDefault}} ger en sådan design dina. På layerling.com ligger standarden i webbläsarens lagring, så om webbläsarens data rensas, även när den stängs, försvinner den.

Mer: [Inställningsfönstret](chapter:view-and-workplane#instaellningsfoenstret)

### Hur återanvänder jag delar i andra designer?

En del som ska in i många designer sparar du under {{ui:myShapes.title}}: markera den, öppna formbiblioteket och klicka på {{ui:myShapes.saveSelection}}. Sedan sätter du in den i vilken design som helst med ett klick eller genom att dra. Ska de markerade delarna hellre bli en egen design att bygga vidare på, använd {{ui:newFromSelection.command}} (eller [[Skift]]/[[Ctrl]]+klick på plusknappen); du kan lämna den öppna designen oförändrad, ta bort de kopierade delarna från den eller öppna den nya designen direkt.

Mer: [Egna former](chapter:shapes#egna-former), [Ny design från markering](chapter:shapes#ny-design-fran-markering)

### Hur kommer jag tillbaka till ett tidigare läge?

Ångra går bakåt steg för steg. Historikvyn visar varje steg med ett skjutreglage utan att ändra designen, och kan göra en ny design av vilket som helst av dem. För ett läge från tidigare i dag eller förra veckan öppnar listan över tidigare versioner en gammal version som en ny design och lämnar den nuvarande som den är.

Mer: [Se bakåt: historikvyn](chapter:select-and-arrange#se-bakat-historikvyn) och [Tidigare versioner](chapter:files-and-saving#tidigare-versioner)

### Kan STL och 3MF hamna direkt i min projektmapp? Och hur får jag en nedladdning igen?

I Chrome och Edge frågar den första exporten av en design var den ska sparas, och senare exporter skrivs till samma fil utan att fråga. Själva designen (LYL) fungerar likadant, och [[Ctrl]]+[[S]] sparar till dess fil igen. Firefox och Safari laddar alltid ner; i webbläsarens inställningar kan du dock låta den fråga var varje fil ska sparas. Vill du ha en nedladdning varje gång slår du i inställningarna på {{ui:workspace.stlAsDownload}} för STL och 3MF, och {{ui:workspace.lylAsDownload}} för designen.

Mer: [Exportera](chapter:files-and-saving#exportera) och [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela)

### Spardialogen stängdes och det finns ingen fil. Varför?

Webbläsaren rapporterar en dialog som den inte kunde använda på samma sätt som en som du har avbrutit, och en fil som ett antivirusprogram blockerar kan inte heller skrivas. Meddelandet längst upp erbjuder då {{ui:status.saveAsDownload}}, som lägger filen bland dina nedladdningar. Vill du slippa dialogen för gott slår du på {{ui:workspace.lylAsDownload}} och {{ui:workspace.stlAsDownload}} i inställningarna.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela)

## Installation och uppdateringar

### Finns det en app att ladda ner?

layerling installeras från webbläsaren: då får det en egen ikon och ett eget fönster och startar utan nätverk. Det finns inget installationsprogram att ladda ner, och det kommer inte heller något för Windows, macOS, iOS, iPadOS, Linux eller något annat system: webbläsarversionen fungerar redan på nästan alla plattformar, en version för varje system skulle behöva byggas om vid varje uppdatering, det kostar pengar, och appar för Apple-enheter kan bara byggas på Apple-enheter. Sådana versioner skulle inte ge några fördelar i prestanda, säkerhet eller något annat, snarare tvärtom: de skulle ge extra ballast, eftersom var och en måste leverera sin egen webbserver. Originalet finns bara på layerling.com. **Ladda inte ner och kör inte ett installationsprogram för ”layerling” för något system från någon annan webbplats:** det kommer inte från layerling och kan innehålla skadlig kod. För säkerhets skull ska du alltid hämta layerling bara från layerling.com. Vill du köra en egen kopia finns det en snabbstart för Windows, en för Mac och en Docker-avbildning.

Mer: [Installera som app](chapter:offline-and-install#installera-som-app) och [Köra själv](chapter:offline-and-install#koera-sjaelv)

### Fungerar layerling utan internet?

Ja, efter det första besöket startar det utan nätverk, helst installerat som app – när offlinekopian väl har sparats i bakgrunden finns även CAD-kärnan lagrad på datorn. Bara de japanska och kinesiska teckenuppsättningarna och bilderna i handboken hämtas vid behov. Av gränssnittets språk innehåller offlinekopian engelska och dem du använder här; välj ett annat en gång medan du är ansluten, så fungerar även det offline.

Mer: [Installera som app](chapter:offline-and-install#installera-som-app)

### Hur får jag en uppdatering?

Av sig själv. En öppen sida märker att det finns en ny version och visar ett kort med vad som är nytt; {{ui:newVersion.reload}} sparar först den öppna designen och laddar sedan den nya versionen. Startsidan visar också en nyare version.

Mer: [Uppdateringar](chapter:offline-and-install#uppdateringar)

### Hur kör jag layerling på min egen dator eller server?

Det finns en snabbstart på en rad för Windows och Mac, en färdig Docker-avbildning (`henmedia/layerling` på Docker Hub och `ghcr.io/henmedia/layerling` för amd64 och arm64) samt en statisk export för valfri webbserver. En statisk export ska ligga i roten av en adress (inte i en undermapp och inte öppnas direkt från disk); med en skrivbar `store`-mapp och PHP ger den även delad projektlagring. Med Docker eller Node aktiverar `LAYERLING_SHARED_PROJECTS_DIR` delad serverlagring, och en lokal kopia ger även MCP-bryggan för AI-verktyg.

Mer: [Köra själv](chapter:offline-and-install#koera-sjaelv)

### Min egen kopia stannar med ”JavaScript heap out of memory”. Vad gör jag nu?

Den lilla servern på din dator fick slut på minne medan den gjorde layerling klart. Det hände på datorer med ungefär 8 GB minne; nyare versioner behöver mycket mindre. Stäng fönstret ”layerling server” och starta layerling med genvägen ”Start layerling”: den hämtar uppdateringen först. Om du laddade ner layerling som en ZIP-fil, ladda ner den aktuella. Tills din kopia fungerar igen kan du använda layerling.com, som inte behöver någon server på din dator. Designerna från din egen kopia syns inte där, eftersom webbläsaren sparar dem separat för varje adress; de är inte förlorade.

Mer: [Köra själv](chapter:offline-and-install#koera-sjaelv)

### Vilka webbläsare och surfplattor fungerar?

Chrome, Edge, Firefox och Safari, på en dator, en surfplatta eller en telefon; 3D-vyn kräver WebGL. Några saker kan bara Chrome och Edge: skriva i dina egna filer och mappar, säkerhetskopieringsmappen och att öppna .lyl-filer med ett dubbelklick. På en surfplatta gör ett finger det som vänster musknapp gör. Brave kan också skriva i dina egna filer och säkerhetskopiemappen om du öppnar `brave://flags`, sätter **File System Access API** till Enabled och startar om Brave; där är det avstängt från början. På en surfplatta öppnar ett långt tryck högerklicksmenyn med {{ui:contextMenu.selectMultiple}}, två fingrar zoomar och panorerar, och {{ui:camera.touchRotate}} samt knappen för pekhandtag i vyfältet förhindrar oavsiktliga förflyttningar; en Apple Pencil eller S Pen är mer exakt än ett finger. På iPad eller iPhone bör du installera layerling via Dela → ”Lägg till på hemskärmen” så att Safaris sjudagarsregel inte raderar dina designer.

Mer: [Fingrar och pekpenna](chapter:tablet-and-touch#fingrar-och-pekpenna)

### Varför står mitt vyfält i två kolumner?

För att 3D-vyn inte är hög nog för en kolumn; i två hamnar ingen knapp under nederkanten. Större reglage ({{ui:workspace.toolbarSize}}) behöver mer höjd: i en kolumn vill fältet ha ett webbläsarfönster som är ungefär 1030 px högt med mellanstora reglage och ungefär 1430 px med stora. Med {{ui:workspace.measureBar}} påslaget är fältet tre knappar kortare och stannar i en kolumn redan från ungefär 920 px (mellan) eller 1270 px (stor).

Mer: [Vyfältet](chapter:view-and-workplane#the-view-bar)

### Min 3D-mus hittas inte eller vrider åt fel håll. Vad kan jag göra?

Öppna inställningarna i Chrome eller Edge, klicka under {{ui:workspace.controls}} på {{ui:workspace.spaceMouseConnect}} och välj enheten; det behövs bara en gång. Vissa 3D-möss hittar webbläsaren också som en spelkontroll: då tar layerling musen i bruk så fort du rör på hatten, utan det klicket. En omvänd riktning bockar du för under knappen; de två sätten minns sina bockar var för sig. Musens extra knappar används inte. I Firefox och Safari, eller med 3DxWare, drivrutinen från 3Dconnexion, kryssar du i stället i {{ui:workspace.spaceMouse3dx}}: då flyttar 3DxWare vyn i alla webbläsare, och musens knappar kan köra kommandon i layerling, inställda i 3DxWares inställningar. Vyn hålls alltid vågrät, så att luta hatten åt vänster eller höger flyttar den inte.

Mer: [Förflytta sig i vyn](chapter:view-and-workplane#moving-around)

### Min design stängs och startsidan visas när jag flyttar vyn. Varför?

En mus med vippande scrollhjul kan skicka ”Bakåt” till webbläsaren när du trycker hjulet lite snett. Så länge du håller mittknappen nedtryckt ignorerar layerling Bakåt. Om en vippning eller sidoknapp ändå kastar ut dig, öppna inställningarna och stäng av {{ui:workspace.browserBackLeaves}} under {{ui:workspace.controls}}.

Mer: [Förflytta sig i vyn](chapter:view-and-workplane#moving-around)

### Ett klick på Ovan på vykuben vrider hela min design. Varför?

Ovan vrider alltid vyn så att plattans framsida hamnar nederst. Tittade du innan bakifrån eller från sidan svänger designen runt för att komma dit. Vill du att vyn ska stå kvar vriden som den är, öppna inställningarna och slå på {{ui:workspace.viewCubeKeepsTurn}} under {{ui:workspace.appearance}}: Ovan och Under, och tangenterna [[5]] och [[6]], tittar då rakt ned eller upp och behåller vridningen, avrundad till närmaste kvarts varv.

Mer: [Utseende: vyn](chapter:view-and-workplane#appearance-the-view)

### Ett klick på en sida av vykuben låser vyn. Hur roterar jag den fritt?

Med {{ui:workspace.viewCubeLocksSideView}} påslaget (från början är det av) håller ett klick på en sida av vykuben eller tangenterna [[1]] till [[6]] vyn platt mot den sidan tills du släpper den med [[Esc]], låset på kuben eller samma sida igen. Om du vill kunna rotera vyn fritt direkt öppnar du inställningarna och stänger av {{ui:workspace.viewCubeLocksSideView}} under {{ui:workspace.appearance}}. Gäller alla designer i den här webbläsaren.

Mer: [Utseende: vyn](chapter:view-and-workplane#appearance-the-view)

### Varför flimrar två ytor i samma plan, eller hur ser jag att två ytor ligger i plan?

Öppna inställningarna och leta under {{ui:workspace.appearance}} efter {{ui:workspace.flushFaces}}. Som standard står den på {{ui:workspace.flushFacesHatch}}, som hindrar flimmer på ytor i samma plan och lugnt markerar överlappande plana ytor på valda kroppar mot alla andra synliga kroppar med diagonal skraffering (mycket fina nät med över 20 000 trianglar hoppas över). Välj {{ui:workspace.flushFacesCalm}} om du föredrar en lugn vy helt utan markeringar, eller {{ui:workspace.flushFacesFlicker}} för att få tillbaka det tidigare flimret (som varierar beroende på grafikkort och webbläsare).

Mer: [Utseende: axelpilar och kantlinjer](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Mått eller handtag täcker min lilla del. Hur döljer jag dem?

[[Q]] döljer måtten och [[Skift+Q]] handtagen runt markeringen; samma tangent tar fram dem igen. Piltangenterna och dragning fungerar fortfarande, och håller du ner [[V]] syns allt en stund. Ska mer bort, till exempel rutnätet eller hjälplinjerna, använd {{ui:detail.title}} i vyfältet.

Mer: [Detaljnivå](chapter:view-and-workplane#detaljniva)

### Hur flyttar jag en form rakt upp eller ned med piltangenterna?

Markera formen och tryck [[Ctrl]]+[[↑]] eller [[Ctrl]]+[[↓]] ([[Cmd]] på Mac) för att höja eller sänka den, oavsett vyn. På grundplattan är det rakt upp och ned; på en arbetsyta du har lagt ut går det vinkelrätt mot den arbetsytan. Piltangenterna utan [[Ctrl]] flyttar formen på arbetsytan och följer vyn: [[↑]] flyttar alltid bort från dig. Sett uppifrån (vykuben uppe till vänster, ”Ovan”) stämmer de exakt med riktningarna på skärmen.

Mer: [Flytta med tangentbordet](chapter:shapes#flytta-med-tangentbordet)

### Kan jag flytta verktygspaneler eller menyer till en andra bildskärm?

Nej. Eftersom layerling körs i webbläsaren i stället för som ett fristående skrivbordsprogram tillåter webbläsare inte att paneler dras utanför webbläsarfönstret till en annan skärm, och de begränsar popup-fönster och separata fönster eftersom de ofta missbrukas – dessutom hanterar varje webbläsare dem olika. Att lägga interaktiva menyer i egna webbläsarfönster skulle också förstöra dra-och-släpp av former till arbetsytan, ta bort tangentbordsfokus från kortkommandon och orsaka webbläsarspecifika fel. För två bildskärmar kan du använda {{ui:camera.secondView}} i vyfältet för att öppna en andra 3D-vy av din design i ett eget fönster; i huvudfönstret kan verktygspanelerna flyttas fritt eller fällas ihop för att ge plats åt arbetsytan.

Mer: [En andra vy i ett eget fönster](chapter:view-and-workplane#en-andra-vy-i-ett-eget-foenster)

## AI

### Vad är det enklaste sättet att ställa in en AI?

Ge en AI som kan arbeta på din dator adressen `https://github.com/henmedia/layerling` och be den att ställa in layerling med dess MCP-server åt dig. Den behöver ett program som fliken Code i Claude-appen, Claude Code, Codex, Antigravity eller Grok Build. För Windows och Mac har handboken också stegen ett i taget.

Mer: [Steg för steg för nybörjare](chapter:ai-with-mcp#steg-foer-steg-foer-nyboerjare)

### Varför når AI:n inte layerling.com?

Bryggan mellan AI:n och editorn finns bara i en kopia av layerling som körs på din egen dator. På layerling.com är den alltid avstängd, och en chatt i webbläsaren kan inte installera något. AI:n behöver alltså ett layerling som startats lokalt och ett program som talar MCP.

Mer: [Ställa in](chapter:ai-with-mcp#staella-in)

### Är den installerade appen en lokal kopia?

Nej, inte om du har installerat den från layerling.com: det är fortfarande layerling.com i ett eget fönster, även om den också startar utan internet. Med en lokal kopia körs en liten server på din dator, och genom den pratar AI:n med editorn via MCP; webbappen har ingen sådan server. Efter snabbstarten körs din egen kopia på `http://127.0.0.1:3000/`.

Mer: [Ställa in](chapter:ai-with-mcp#staella-in)

### Vilken AI fungerar, och vad kostar det?

Alla program som talar MCP; handboken beskriver Claude, Codex, Antigravity och Grok Build. En chatt på en webbplats eller i en mobilapp når inte layerling, eftersom den inte kan starta något på din dator. layerling självt kostar ingenting. Vad AI:n kostar bestämmer dess leverantör: fliken Code i Claude-appen ingår till exempel i de betalda Claude-abonnemangen.

Mer: [Ställa in](chapter:ai-with-mcp#staella-in)

### Gemini CLI fungerar inte längre – vad nu?

Sedan juni 2026 låter Google inte längre privata konton använda Gemini CLI. Ta Google Antigravity i stället, appen eller dess kommandoradsverktyg `agy`: det hittar layerling-skillen i projektmappen av sig självt, och MCP-servern läggs in i dess globala konfiguration.

Mer: [Antigravity](chapter:ai-with-mcp#antigravity)

### Hur får min egen kopia uppdateringar?

Startar du den med genvägen "Start layerling" hämtar den den senaste versionen varje gång den startar, MCP-servern inräknad. Har den startats på annat sätt, till exempel av AI:n med `npm run dev`, förblir den som den är: starta den med genvägen från och med nu, eller be AI:n uppdatera layerling (`git pull` och `npm install`) och starta den igen. Starta sedan om AI-klienten också, så att den ser nya verktyg. Medan layerling fortfarande körs öppnar genvägen det bara igen: stäng först fönstret "layerling server". Fönstret som genvägen öppnar säger om det uppdaterade eller varför uppdateringen hoppades över, till exempel för att filer i mappen ändrats. Vill du behålla versionen som den är och hoppa över uppdateringen, skapa en tom fil med namnet no-update.txt i layerling-mappen; ta bort den för att få uppdateringar igen. Du behöver inte zip-filen från versionsinformationen.

Mer: [Ställa in](chapter:ai-with-mcp#staella-in)

### Vilka data går till AI-leverantören?

Det som AI:n läser: objekten i den öppna designen och de bilder av vyn som den tar. Det går till leverantören av ditt AI-program, precis som allt annat du skriver där. Själva bryggan körs på din dator, och utan en AI lämnar ingenting den.

Mer: [Vad AI:n kan göra](chapter:ai-with-mcp#vad-ai-n-kan-goera)

## Minne, hastighet och historik

### Varför blir layerling långsamt med min STL?

En STL är en mesh av trianglar, och en mycket stor sådan gör editorn långsammare, tar mycket minne och gör sparandet långsamt. layerling säger det efter importen från 400 000 trianglar i en mesh, eller en miljon i hela designen. Förenkla nätet först, importera bara de delar du behöver, eller bygg delen av layerlings egna former.

Mer: [Stora mesh](chapter:files-and-saving#stora-mesh)

### Varför tar ytstrukturer lång tid eller gör min design långsam?

{{ui:inspector.surfaceTexture}} delar upp kroppen i ett tätt triangelnät (upp till 600 000 trianglar), och varje ångrasteg sparar en kopia av nätet i minnet. Lägg bara strukturen på synliga ytor med {{ui:inspector.surfaceFacesPick}} (övriga ytor behåller få trianglar), välj grövre {{ui:inspector.surfaceSpacing}} eller lägre {{ui:inspector.surfaceDetail}}, och lägg på strukturen sist efter snitt och avrundningar. Slå på {{ui:workspace.fastMode}} i inställningarna för en smidigare 3D-vy.

Mer: [En ytstruktur](chapter:shapes#en-ytstruktur)

### Varför saknas det steg i min historik?

Två saker kortar den. Inställningen {{ui:workspace.savedHistory}} behåller 100 steg per design om du inte ändrar den, och äldre tas bort. Och när en design är för stor för att sparas med hela sin historik sparar layerling den med hälften av stegen, sedan hälften igen, och talar om det för dig. Själva designen sparas alltid hel.

Mer: [Sparad historik](chapter:view-and-workplane#sparad-historik)

### Vad gör jag när webbläsarens lagring är full?

Stäng inte fliken och ladda inte om den: dina senaste ändringar finns bara där. Spara först en kopia genom att exportera som .lyl. Det röda meddelandet i redigeraren har knappen {{ui:notice.designNotSavedSaveCopy}} för detta: den laddar ner designen som den är nu, utan historik, och det fungerar även när lagringen är full. Skaffa sedan plats: ta bort steg i historikvyn, ta bort designer som du inte längre behöver, eller säkerhetskopiera dem och ta bort dem.

Mer: [Dina designer, din säkerhetskopia](chapter:files-and-saving#dina-designer-din-saekerhetskopia)

### Designen sparas inte, fast lagringen är nästan tom. Vad gör jag nu?

Ofta är webbläsaren inställd på att radera webbplatsdata vid stängning: då ger den layerling.com bara omkring 300 MB trots att den anger mycket mer ledigt utrymme, vägrar spara när det blir fullt och kan även radera dina designer när alla fönster stängs. Spara först dina designer: den här genom att exportera som .lyl, de andra med {{ui:dashboard.backupAll}} på startsidan. Tillåt sedan webbplatser att spara data på din enhet (i Chrome under `chrome://settings/content/siteData`; det gäller även den installerade appen). Bara om det inte var orsaken, ta bort webbplatsdata för layerling.com i webbläsarens inställningar (i Chrome under `chrome://settings/content/all`), öppna layerling igen och hämta tillbaka allt med {{ui:dashboard.restoreBackup}}. Kommer meddelandet tillbaka, kontrollera hur mycket ledigt utrymme som finns kvar på disken. Den röda notisen kan fällas ihop till en liten remsa med pilen uppe till höger och flyttas i titelraden.

Mer: [Dina designer, din säkerhetskopia](chapter:files-and-saving#dina-designer-din-saekerhetskopia)

### Hur stor får en design vara?

Det finns inget enskilt tal; det beror på var designen ligger. I webbläsaren sätter webbläsaren gränsen, inte layerling: Chrome och Edge låter en webbplats använda upp till 60 % av disken, oftast många gigabyte för alla dina designer tillsammans. En design, som .lyl eller sparad i ett stycke, får vara upp till 512 MB packad och 1 GB uppackad, och ett enskilt importerat nät upp till ungefär 3,3 miljoner trianglar. Med serverlagring på din egen server är det också 512 MB per design. Det som gör en design stor är oftast historiken, eftersom varje steg behåller sina nät. Den lilla stapeln längst ner i mitten av fönstret visar hur nära din design är det: den fylls från grönt via gult och orange till rött, när du pekar på den visar den historikens storlek och hur full webbläsarens lagring är, och ett klick öppnar historikens steg med deras storlek.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela)

### Min design är för stor för att sparas. Vad gör jag nu?

Dess historik och mesh tar tillsammans för mycket plats. Gränsen är 64 MB för projektets data som ren text, innan den packas; det är inte storleken på filen på disken, som får vara upp till 512 MB packad. Texten måste läsas in i webbläsarfliken i ett stycke och göras om till objekt, vilket tar flera gånger sin storlek i minne, och en flik får bara några GB hur mycket RAM datorn än har. layerling har redan försökt med färre historiksteg innan det säger det. Ta bort historiken i historikvyn, förenkla de tyngsta importerade mesharna, eller spara en .lyl med bara det aktuella läget. Den röda noteringen i redigeraren har knappen {{ui:historyView.delete}}, så du behöver inte öppna historikvyn för det. Om meddelandet säger att ett objekt är för stort är ett enda nät eller en importerad fil mer än en projektfil rymmer: då är det inte historiken som står i vägen, och det hjälper bara att förenkla nätet eller ta bort objektet.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela) och [Förenkla en importerad mesh](chapter:files-and-saving#foerenkla-en-importerad-mesh)

### Webbläsaren har slut på minne. Vad hjälper?

Det händer med mesh på miljontals trianglar, där ett enda steg behöver mer minne än en webbläsarflik får. Minska antalet trianglar i importerade mesh med {{ui:editor.tool.simplify}}, stäng andra flikar och försök igen. En kortare historik hjälper också om det händer när du sparar. Den röda noteringen i redigeraren erbjuder {{ui:historyView.delete}} för det.

Mer: [Stora mesh](chapter:files-and-saving#stora-mesh)

### En design öppnas mycket långsamt eller inte alls. Vad kan jag göra?

Oftast har dess historik av ångrasteg blivit väldigt stor. {{ui:dashboard.openWithoutHistory}} i designens meny på startsidan läser bara det aktuella läget; de tidigare stegen tas bort för gott, så säkerhetskopiera designen först om du vill behålla dem. En tidigare version från säkerhetskopiorna öppnas som en ny design.

Mer: [Säkerhetskopiera och dela](chapter:files-and-saving#saekerhetskopiera-och-dela)

### layerling hackar. Vilka inställningar hjälper?

{{ui:workspace.fastMode}} i inställningarna stänger av skuggorna, kantlinjerna på alla kroppar och kamerans tröghet, och ritar vyn bara i skärmens upplösning. Kontrollera att webbläsaren använder grafikkortet: på `chrome://gpu` eller `edge://gpu` ska det stå ”Hardware accelerated” bredvid WebGL. Stora importerade mesh är den andra vanliga orsaken.

Mer: [När layerling känns långsamt](chapter:view-and-workplane#naer-layerling-kaenns-langsamt)

### Editorn står still eller räknar länge. Vänta eller ladda om?

Vänta först. Skärningar, grupper och kantbearbetningar beräknas i bakgrunden, och {{ui:status.computing}} visas medan de pågår; långa jobb som urgröpning avbryts av sig själva med ett meddelande och ändrar ingenting. Om CAD-kärnan måste startas om säger meddelandet det, och du behöver inte ladda om. Det är säkert att ladda om, eftersom varje ändring sparas automatiskt, med ett undantag: så länge den röda notisen {{ui:notice.designNotSavedTitle}} visas ska du först exportera en .lyl.

Mer: [När layerling känns långsamt](chapter:view-and-workplane#naer-layerling-kaenns-langsamt)

### layerling säger att en del inte kunde laddas. Vad gör jag nu?

En av programmets filer kom inte fram, eller så är kopian på din dator skadad. Dina sparade designer påverkas inte. Gå tillbaka till startsidan med internetanslutning och öppna designen igen: då hämtar layerling själv en skadad fil från servern. Om meddelandet är kvar stänger du layerling helt och startar det igen några minuter senare. Rensa inte webbläsarens data för detta: då försvinner även dina designer.

Mer: [Uppdateringar](chapter:offline-and-install#uppdateringar)

### 3D-vyn förblir tom, eller ett meddelande säger att den inte kunde starta. Vad gör jag nu?

Webbläsaren kunde inte starta WebGL, som ritar 3D-vyn. Orsaken ligger i webbläsaren eller grafikdrivrutinen, inte i din design, och dina sparade designer tas inte bort. Stäng andra flikar med 3D-innehåll och starta om webbläsaren, slå på maskinvaruacceleration, tillåt WebGL om en sekretessinställning eller ett tillägg blockerar det, och uppdatera webbläsaren och grafikdrivrutinen. En annan webbläsare är ett snabbt test.

Mer: [När layerling känns långsamt](chapter:view-and-workplane#naer-layerling-kaenns-langsamt)

## Importerade modeller

### Kommer från ett annat CAD-program: vilka filtyper kan jag importera och vad följer med?

Importera STEP när ditt CAD-program kan exportera det: STEP tar med exakt CAD-geometri (avrundningar, faser och krökta ytor fungerar direkt), delnamn, färger och sammansättningar som nästlade buntar. STL, OBJ och 3MF kommer in som triangelnät (3MF och OBJ med `.mtl` eller ZIP behåller färger, och ytor målade i slicern förblir målade); kör {{ui:editor.tool.makeExact}} på tekniska nät för att återskapa exakta ytor. För 2D-konturer importerar DXF slutna former 4 mm höga med separata hål och riktiga bågar, SVG blir en redigerbar 4 mm skisskropp och PNG/JPG-bilder kalkeras till skisser.

Mer: [Importera](chapter:files-and-saving#importera)

### ”Förenkla nät” eller ”Gör exakt”: vilken ska jag välja?

{{ui:editor.tool.simplify}} behåller en andel av trianglarna, så att en tung modell blir lättare; den förblir en mesh. {{ui:editor.tool.makeExact}} bygger om en modell som består av plan, cylindrar, koner och sfärer till en riktig CAD-kropp, så att avrundningar och fasningar följer rena kanter och en STEP-export får med sig riktiga ytor. Den tar upp till 400 000 trianglar; en figur eller en skanning förblir en mesh. För en stor teknisk del: förenkla först, med {{ui:simplify.keepEdges}} påslagen, och gör den sedan exakt.

Mer: [Förenkla en importerad mesh](chapter:files-and-saving#foerenkla-en-importerad-mesh) och [Göra en importerad mesh exakt](chapter:files-and-saving#goera-en-importerad-mesh-exakt)

### Mitt nät har för många trianglar för att skäras. Är det en fast gräns?

Nej. De 250 000 trianglarna är bara standardvärdet för att skära i importerade nät, så att långsammare datorer inte hänger sig. Spara din design och klicka sedan på knappen i meddelandet som höjer gränsen; efter en gruppering grupperar den genast igen. Du kan också ställa in {{ui:workspace.booleanTriangleLimit}} själv, i inställningarna under {{ui:workspace.appearance}}, upp till 5 miljoner. På en snabb dator tar ett hål i ett nät med 600 000 trianglar några sekunder; med 2 miljoner kan det bli 20 sekunder eller mer och flera GB minne. Är det för mycket för din dator, minska först nätet med {{ui:editor.tool.simplify}}.

Ofta behöver du inte gruppera alls: ett hål som du lämnar ogrupperat skärs ut ur varje kropp för sig när du exporterar. Det går snabbare, och en flerfärgad modell som en litofani behåller sina färglager, som en gruppering skulle slå ihop till en enda kropp. Tar exporten ändå lång tid och kropparna bara rör vid varandra, kryssa i {{ui:export.keepOverlaps}} i exportfönstret.

Mer: [Förenkla en importerad mesh](chapter:files-and-saving#foerenkla-en-importerad-mesh)

### Varför misslyckas en skärning, eller varför är mitt nät ”inte vattentätt”?

En kropp kan bara skäras när dess yta är sluten. Om en importerad mesh har glipor anger layerling vilken del det är och antalet öppna kanter, och utelämnar den. Små hål stänger det självt; större måste repareras i programmet som modellen kommer från eller i ett verktyg för reparation av mesh. Utskriftskontrollen visar vilken kropp som är öppen.

Mer: [Kontrollera utskriften](chapter:printing#kontrollera-utskriften)

### Hur importerar jag en SVG på rätt sätt?

En SVG kommer in som en skisskropp, 4 mm hög, och dess punkter kan ändras i skissläget. Skriv in bredden i millimeter i importfönstret före importen; utan ett tal behåller den sin egen storlek. En kontur som korsar sig själv kommer in med en lucka där den täcker sig själv, som mitten av en femuddig stjärna ritad i ett enda drag; en form som inte går att bygga till en solid utelämnas och räknas. Slå då ihop delarna och slut konturerna i ritprogrammet, och importera igen. Går konturerna inte att bygga till en exakt kropp kommer SVG-filen in som ett nät, och redigeraren säger det: ett nät har inga fyllningsinställningar och inget {{ui:nameTag.makeLayers}}. Gör om text till banor i ritprogrammet först: bokstäver som fortfarande är text läses inte in.

Mer: [Importera](chapter:files-and-saving#importera)

### Hur får jag konturen eller silhuetten av en SVG i flera färger?

En SVG i flera färger kommer in som en kropp per färg, så dess fyllning går inte att ställa in för alla på en gång. Markera alla dess delar och klicka på {{ui:camera.sketchFromOutline}} i vyfältet: deras gemensamma kontur sedd ovanifrån blir en ny skiss, och {{ui:sketch.finishSketch}} gör den till en kropp. I dess egenskaper utelämnar {{ui:prop.sketchSilhouette}} hålen, och {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} gör den till en yttre linje. De färgade delarna förblir som de är.

Mer: [Fyllning och silhuett](chapter:sketches#fill-and-silhouette)

### Hur gör jag en ihålig importerad modell massiv?

En modell som exporterats med vägg och tomt inre består av två ytor: det yttre och det inre skalet. De hör ihop, så {{ui:inspector.separateParts}} tar inte isär dem. Sätt en enkel form, till exempel en box eller en sfär, i modellen så att den täcker hela det tomma inre utan att sticka ut ur väggen, markera båda och klicka på {{ui:editor.tool.group}}: då är modellen massiv.

Mer: [Gruppera](chapter:solids-and-holes#gruppera)

### Kan jag jämna ut ett nät eller flytta enskilda punkter?

Nej. layerling är gjort för exakta kroppar, så det finns inget verktyg för att jämna ut eller skulptera en yta eller dra i enskilda punkter. Jämna ut en skanning eller en figur i MeshLab eller Blender innan du importerar den. Ett ställe på en del går ändå att laga här: {{ui:editor.tool.deleteFace}} tar bort en bula eller en avrundning från en kropp med exakta ytor, {{ui:faceTool.title}} drar ut eller trycker in en plan yta, och {{ui:editor.tool.hull}} över två små lådor, en på var sida om ett steg, fyller steget. Det som sticker ut skär du bort med en form som är inställd på {{ui:inspector.hole}}.

Mer: [Ta bort ytor](chapter:edges-and-hollowing#ta-bort-ytor) och [Dra ut eller trycka in en yta](chapter:select-and-arrange#dra-ut-eller-trycka-in-en-yta)

## Avrundningar och fasningar

### Hur rundar jag av hörnen på en låda eller platta?

För en ny del tar du {{ui:shape.roundedBox}} från {{ui:library.section.basic}}, eller en {{ui:shape.box}}, som blir en sådan så snart du rundar den. {{ui:prop.cornerFillet}} i egenskaperna, eller punkten på modellen, ställer in radien för de fyra stående hörnen, och de förblir runda när du ändrar storleken. {{ui:prop.topBottomFillet}} rundar även kanterna upptill och nedtill; låt den stå på 0 för en platt platta. På en kropp som redan finns: markera den, klicka på {{ui:editor.tool.fillet}}, sedan på {{ui:edge.verticalEdges}}, ställ in storleken och klicka på {{ui:edge.apply}}.

Mer: [Fasa och avrunda kanter](chapter:edges-and-hollowing#fasa-och-avrunda-kanter)

### Varför går en avrundning inte att använda?

Oftast är den för stor för platsen: den skulle gå in i de angränsande ytorna, eller så böjer kanten snävare än radien. En eller två millimeter mindre räcker ofta, och vid spetsiga vinklar behöver en avrundning mer plats än radien antyder. Om kanterna inte kan avrundas tillsammans tar du färre åt gången; kanten som är i vägen ritas röd. {{ui:edge.findLargest}} söker fram storleken åt dig.

För yttre kanter finns det också en omväg: bygg en enkel form med samma kontur och samma mått, till exempel en låda eller en kapsel, fasa eller runda av den, lägg den exakt över din del, markera båda och klicka på {{ui:editor.tool.intersect}}. Bara det som båda har gemensamt blir kvar, så din del får samma kanter. På så sätt kan man bara ta bort material.

Mer: [Fasa och avrunda kanter](chapter:edges-and-hollowing#fasa-och-avrunda-kanter)

### Varför är mina avrundningar borta efter att jag ändrade skissen?

Om du ändrar skissen med {{ui:inspector.editSketch}} byggs kroppen på nytt och får nya kanter. layerling lägger avrundningar och fasningar på nytt på de kanter som ligger där de gamla låg, så länge kroppen har lika många kanter som förut. Med ett hörn mer eller mindre utelämnas de, och meddelandet säger hur många. Ångra hämtar tillbaka allt.

Mer: [Göra en kropp av skissen](chapter:sketches#goera-en-kropp-av-skissen)

### Varför kan jag inte välja vissa kanter på en importerad modell?

STL, OBJ och 3MF innehåller bara trianglar, och kantverktygen fungerar på mesh med upp till 4 000 trianglar. {{ui:editor.tool.makeExact}} gör en teknisk del till en riktig CAD-kropp, där ett borrhål har en enda rund kant som en avrundning kan följa. En STEP-fil har exakt geometri från början.

Mer: [Göra en importerad mesh exakt](chapter:files-and-saving#goera-en-importerad-mesh-exakt)

### Hur fasar eller avrundar jag öppningar på en kropp med ytstruktur eller ett tätt nät?

{{ui:inspector.surfaceTexture}} gör om en form till ett tätt triangelnät över gränsen på 4 000 trianglar för {{ui:editor.tool.chamfer}} och {{ui:editor.tool.fillet}}, och {{ui:editor.tool.simplify}} ner till 4 000 trianglar skulle förstöra fina räfflor eller mönster. Lägg i stället på strukturen sist: dela upp gruppen, klicka på {{ui:inspector.surfaceRemove}} ([[Alt+X]]) för att få tillbaka den släta exakta formen, gruppera den med hålen, kör {{ui:editor.tool.chamfer}} eller {{ui:editor.tool.fillet}} på kanterna och lägg på {{ui:inspector.surfaceTexture}} igen på slutet (lämna {{ui:inspector.surfaceInside}} av eller välj bara ytterväggarna med {{ui:inspector.surfaceFacesPick}}). På ett importerat STL-nät sätter du en {{ui:shape.cylinder}} som hål i liv med öppningen med fasens höjd, slår på {{ui:inspector.keepProportions}} under {{ui:inspector.taper}}, gör {{ui:prop.topWidth}} dubbelt så mycket bredare än {{ui:prop.bottomWidth}} som fasen och grupperar för att skära en 45°-fas direkt i nätet.

Mer: [En ytstruktur](chapter:shapes#en-ytstruktur) och [Fasa och avrunda kanter](chapter:edges-and-hollowing#fasa-och-avrunda-kanter)

## Grupper, hål och storlekar

### Varför blir hål ovala när jag sträcker ut en grupp?

En grupp som får ny storlek sträcker ut allt i den, som om det vore ritat på gummi. Välj {{ui:inspector.groupResizeKeepParts}} under {{ui:inspector.groupResize}} i gruppens inställningar: delar som sträcker sig tvärs över gruppen sträcks ut, och hål och små delar behåller sin storlek och sitt avstånd till den närmaste sidan.

Mer: [Ändra storlek på en grupp: behålla hål och små delar](chapter:solids-and-holes#aendra-storlek-pa-en-grupp-behalla-hal-och-sma-delar)

### Varför blir min laxstjärt större när jag gör den till ett hål?

För att den andra halvan ska kunna glida in: som hål blir en {{ui:shape.dovetail}} större på varje sida med värdet i {{ui:prop.dovetailClearance}}, 0,2 mm från början. Bredden och längden som visas är fortfarande den solida formens. Samma sak gäller {{ui:shape.profileBar}}. Behöver du bara en trapets ställer du {{ui:prop.dovetailClearance}} på 0, så blir hålet exakt lika stort som den solida formen. Sitter delen i en grupp öppnar du den med {{ui:group.edit}} och markerar delen.

Mer: [Laxstjärt](chapter:threads-and-mechanics#laxstjaert)

### Hur vrider jag laxstjärtarna när jag delar en del?

I inställningarna för laxstjärten, inte med planet: med {{ui:split.connectors.dovetail}} valt stänger du av {{ui:split.dovetailAutoTurn}} och ställer in {{ui:split.dovetailTurn}}. 0 lägger tungorna på längden, 90 på tvären, och en vinkel däremellan vrider dem lika mycket. {{ui:split.connectorCount}} bestämmer hur många tungor som står bredvid varandra. Att vrida hela designen hjälper inte, eftersom den automatiska riktningen följer snittytan.

Mer: [Dela](chapter:solids-and-holes#dela)

### Varför behåller min gänga samma storlek när jag gör en grupp större?

En gänga i en platta eller utan en rund vägg omkring sig behåller sin storlek så att skruven fortfarande passar. En gänga på väggen av en rund kropp, som en burk eller ett lock, växer i diameter med den när du gör gruppen lika mycket större i båda riktningarna tvärs axeln. Stigningen förblir densamma. Ändra storleken på båda halvorna (burk och lock) lika mycket så att de fortfarande passar ihop. Vill du sätta diametern själv, öppna gruppen eller dela upp den, välj gängan och skriv in diametern. Ett gängat hål som är skuret direkt i en tunn rund ring, utan egen borrning, växer också med ringen.

Mer: [Ändra storlek på en grupp: behålla hål och små delar](chapter:solids-and-holes#aendra-storlek-pa-en-grupp-behalla-hal-och-sma-delar)

### Varför mäter mitt gängade hål mindre än måttet jag skrev in?

Bredden som visas på ett gängat hål i vyn räknar med fasningen vid öppningen, och den är bredare än själva gängan. Skriver du in 97,5 mm där blir en gänga med stigningen 2 mm ungefär 95,3 mm, och stigningen ändras också lite. Skriv i stället in måttet i {{ui:prop.diameter}} i egenskapspanelen, både för hålet och för bulten som hör till, och ge båda samma värde i {{ui:prop.pitch}}. {{ui:prop.clearance}} läggs då till på hålet och gör det vidare, aldrig trängre. Mätt mellan gängans toppar är varje gängat hål trängre än sin diameter. Är hålet smalare i ena änden än i den andra är gängan konisk, ofta kvar från en NPT-rörstorlek vars mått ändrades senare. Klicka på {{ui:inspector.threadMakeStraight}} i egenskaperna, både för hålet och för bulten. {{ui:prop.clearance}} räknas bara för {{ui:thread.bore}}: en {{ui:thread.rod}} som används som hål har inget spelrum. Raden under {{ui:prop.diameter}} visar båda bredderna, och {{ui:thread.counterpart}} lägger till en del som passar, med spelet inräknat.

Mer: [Gängor för 3D-utskrift](chapter:threads-and-mechanics#gaengor-foer-3d-utskrift)

### Varför förblir min cylinder rund när jag drar i en sida?

En cylinder har bara en diameter, så varje handtag ändrar båda sidorna samtidigt, oavsett om {{ui:inspector.keepProportions}} är på eller av. För en oval markerar du cylindern och klickar på {{ui:inspector.makeEllipse}} i dess egenskaper: den blir en {{ui:shape.ellipse}}, samma kropp, vars längd och bredd du sedan ställer in var för sig. En cylinder med fas, avrundning eller vägg, en som är lindad, skuren till en bit eller grupperad, eller en som redan gjorts om till ett nät, kan inte ändras så; ta {{ui:shape.ellipse}} från början för dem.

Mer: [Formens inställningar](chapter:shapes#formens-instaellningar)

### Storleken på min del ändras när jag rullar mushjulet. Hur hindrar jag det?

När du har klickat i ett talfält ändrar mushjulet talet så länge pekaren är över fältet, med [[Ctrl]] i små steg. Klicka på en tom plats när du har skrivit, så reagerar fältet inte längre. Vill du skydda storleken varaktigt markerar du delen och klickar på skölden högst upp i inställningarna ({{ui:contextMenu.lockShape}}) eller trycker [[Ctrl]]+[[Skift]]+[[L]]: delen kan fortfarande flyttas, vridas och grupperas, men behåller sin storlek. Samma klick eller kortkommando låser upp den. Att hålla nere [[Ctrl]] (eller [[Cmd]] på Mac) medan du vrider mushjulet zoomar inte webbläsarsidan någonstans i redigeraren; använd [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] och [[Ctrl]]+[[0]] om du vill zooma själva sidan.

Mer: [Markera](chapter:select-and-arrange#selecting)

### Varför misslyckas grupperingen, eller varför har resultatet glipor?

Antingen är en del inte sluten, och då anger meddelandet vilken, eller så möts två delar nästan utan att röra vid varandra på riktigt. Dela upp gruppen, rikta in delarna exakt eller ändra en storlek eller en position lite, och gruppera igen. Mycket täta mesh över gränsen för att skära i importerade mesh slås inte ihop alls.

Mer: [Gruppera](chapter:solids-and-holes#gruppera)

### Varför försvann en del när jag grupperade?

I en grupp skär hålen i varje solid kropp i gruppen som de rör vid. En del som hör hemma inuti ett hål, till exempel en bussning i ett borrhål, skärs också bort om du grupperar allt på en gång. Dela upp gruppen igen med [[Ctrl]]+[[Skift]]+[[G]], gruppera först kroppen med dess hål, markera sedan den gruppen tillsammans med delen och gruppera igen. Hålen i den första gruppen skär då bara i det som finns i den.

Mer: [Gruppera](chapter:solids-and-holes#gruppera)

### Varför kan jag inte lösa upp en grupp?

Gruppen eller bunten är låst, eller så är formen låst (hänglåset eller skölden högst upp i inställningarna lyser och ett hänglås syns vid handtagen). Lås upp med [[Ctrl]]+[[L]] (eller [[Ctrl]]+[[Skift]]+[[L]] för formlåset), eller klicka på hänglåset eller skölden i inställningarna eller objektlistan; sedan fungerar {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Skift]]+[[G]]) och {{ui:inspector.separateParts}} igen.

Om delning, skalning eller redigering av en grupp nekas med ett meddelande som anger en del inuti den har den delen låst form (dess sköld syns när du fäller ut gruppen i objektlistan). Markera gruppen och tryck [[Ctrl]]+[[Skift]]+[[L]] eller klicka på dess sköld för att låsa upp gruppen och alla formlåsta delar i den på en gång.

Mer: [Gruppera](chapter:solids-and-holes#gruppera)

### Hur ändrar jag en del inuti en grupp?

Markera gruppen och tryck [[E]], eller dubbelklicka på den. Delarna ligger då var för sig och kan ändras; när du avslutar byggs gruppen upp igen. Avrundningar och fasningar som lagts på hela gruppen går förlorade när den byggs om.

Mer: [Redigera en grupp](chapter:solids-and-holes#redigera-en-grupp)

### Kan jag länka kopior så att en ändring av en ändrar alla?

Nej, och det är med flit. I layerling arbetar du direkt med kropparna: det du ser är det du har, och en ändring av en del ändrar aldrig en annan bakom din rygg. layerling är inte ett parametriskt CAD-program och vill inte heller bli det. Länkar mellan delar skulle väcka frågor i nästan varje verktyg (hål i grupper, spegling, avrundning av bara en kopia, export), göra layerling svårare att använda, särskilt för nybörjare, och vara ett mycket stort arbete att bygga och hålla igång. Vill du ändra många kopior på en gång, markera alla: ett mått du skriver i deras inställningar gäller för var och en, och var och en stannar där den är.

Mer: [Ändra flera delar på en gång](chapter:select-and-arrange#aendra-flera-delar-pa-en-gang)

### Varför fungerar inte en skyddad zon när jag ändrar storleken på en del med handtagen?

En skyddad zon fungerar bara med de kommandon som skalar eller deformerar en del runt den: {{ui:scalePercent.title}} (högerklicka på delen), sträckning och {{ui:inspector.deformKeepingZones}} för avsmalning, vridning eller lutning. Om du drar i ett handtag eller skriver en storlek skalar layerling hela delen som vanligt, och zonen har ingen effekt. Kontrollera också att zonen överlappar delen och att {{ui:inspector.keepShapeZone}} är ikryssad i zonens egenskaper.

Mer: [Skala i procent](chapter:select-and-arrange#skala-i-procent)

### Hur får jag tillbaka en enda del från ett tidigare läge?

Öppna historikvyn, dra reglaget till det läge som fortfarande hade delen, klicka på delen och välj {{ui:historyView.bringBack}}. En kopia hamnar i den aktuella designen, som delen var och där den var, med tidpunkten i namnet.

Mer: [Se bakåt: historikvyn](chapter:select-and-arrange#se-bakat-historikvyn)

### Hur fyller jag ett hål som jag inte längre behöver?

Om hålet fortfarande är en del av en grupp, ta isär den med {{ui:editor.tool.ungroup}}, ta bort kroppen som gör hålet och gruppera resten igen. Hör det till själva kroppen, markera kroppen, klicka på {{ui:editor.tool.deleteFace}}, håll inne [[Skift]] och klicka inuti hålet så att hela dess vägg blir vald, och tryck sedan på [[Del]]: ytorna runt omkring sluter luckan. I ett kantigt hål klickar du på varje vägg, och i ett hål med botten även på bottnen. En importerad STL-, OBJ- eller 3MF-fil behöver {{ui:editor.tool.makeExact}} först. Säger layerling att luckan inte går att sluta, sätt in en egen solid i hålet och gruppera de två.

Mer: [Ta bort ytor](chapter:edges-and-hollowing#ta-bort-ytor)

### Hur sätter jag ett hål i mitten av en triangel?

{{ui:editor.tool.align}} centrerar redan en tresidig {{ui:shape.polygon}} på sin naturliga geometriska mittpunkt — den punkt som ligger lika långt från alla tre hörnen, där en axel eller skruv ska sitta. Centrera hålet med {{ui:editor.tool.align}} från vänster till höger och framifrån och bakåt, så sitter det precis i mitten utan någon extra förskjutning. De tre sidorna på en {{ui:shape.polygon}} är lika långa när {{ui:prop.length}} är {{ui:prop.width}} gånger 0,866: med 30 mm bredd blir längden 25,98 mm.

Mer: [Placera och anpassa former](chapter:shapes#laegga-till-en-form)

### Varför är mina skisslinjer tunna och streckade, och varför blir det ingen kropp av dem?

{{ui:sketch.construction}} är påslaget i gruppen {{ui:sketch.group.draw}}: nya linjer är då konstruktionslinjer. De ritas tunna och streckade och ingår aldrig i kroppen. Stäng av det med knappen eller med [[6]] (när ingen linje ritas). En linje du redan har ritat blir vanlig igen när du klickar på den och väljer {{ui:sketch.makeSolid}}; för flera linjer drar du först en ram runt dem med {{ui:sketch.select}}. Slut sedan konturen och klicka på {{ui:sketch.finishSketch}}.

Mer: [Konstruktionslinjer](chapter:sketches#konstruktionslinjer)

### Hur hög blir en kropp från en skiss, och hur ändrar jag det?

Ställ in {{ui:sketch.extrudeHeight}} direkt i listen högst upp i skissen (10 mm som standard) innan du klickar på {{ui:sketch.finishSketch}}. Efteråt kan du också markera kroppen och ändra {{ui:prop.height}} i dess egenskaper, precis som på alla andra former.

Mer: [Göra en kropp av skissen](chapter:sketches#goera-en-kropp-av-skissen)

### Hur får jag en kant runt ett namn, som en offset i LightBurn?

Markera texten och klicka på {{ui:nameTag.makeLayers}} överst i dess inställningar: bokstäverna ligger kvar överst och under dem ligger bredare lager i egna färger. Ställ in hur långt varje lager sticker ut utanför bokstäverna, ta bort lager med **–**, kryssa i {{ui:nameTag.noHoles}} för en botten utan öppningar och lägg till {{ui:nameTag.keyring}} vid behov. För andra kroppar gör {{ui:editor.tool.offset}} med {{ui:offset.sideways}} ikryssat bara konturen större och höjden blir kvar.

Mer: [Lager och namnskyltar](chapter:text#lager-och-namnskyltar)

### Hur får jag lika stora mellanrum mellan mina delar?

Markera tre eller fler delar, tryck på [[L]] ({{ui:editor.tool.align}}) och klicka på den bredare punkten med ett streck på var sida, bredvid mittpunkten på en linje. Då är avståndet mellan intilliggande kanter lika stort överallt, även om delarna är olika stora; den första och den sista står kvar. Är den platta låda de står på också markerad och längre i den riktningen än alla delarna, blir avståndet till dess kanter lika stort. Vill du upprepa en del med ett avstånd som du skriver in, använd {{ui:editor.tool.array}}.

Mer: [Lika mellanrum](chapter:select-and-arrange#lika-mellanrum)

### Hur gör jag botten på en urgröpt kropp tjockare än väggarna?

Slå på {{ui:shell.floorOwn}} i fönstret {{ui:editor.tool.hollow}} och ställ in {{ui:shell.floorThickness}}, till exempel 4 mm under 2 mm tjocka väggar. Är kroppen redan urgröpt markerar du den och öppnar {{ui:faceTool.title}} i gruppen {{ui:editor.section.mirrorPattern}}, klickar på insidan av botten, väljer {{ui:faceTool.direction.out}}, låter {{ui:faceTool.inset}} stå på 0 och ställer in {{ui:faceTool.depth}} på den extra tjockleken, till exempel 2 mm för en 4 mm tjock botten under 2 mm tjocka väggar. Klicka sedan på {{ui:faceTool.apply}}. Yttermåtten förblir som de är.

Mer: [Dra ut eller trycka in en yta](chapter:select-and-arrange#dra-ut-eller-trycka-in-en-yta)

### Hur gör jag en insats med fack till en låda?

Lägg till en låda som är lite mindre än insidan av byrålådan, klicka på {{ui:editor.tool.hollow}} och låt bara {{ui:shell.side.top}} vara öppen. Fäll ut {{ui:shell.extras}} och slå på {{ui:shell.dividers}}: med {{ui:shell.dividersGrid}} anger du hur många som går på tvären och på längden, med {{ui:shell.dividersManual}} placerar du varje vägg själv, så att facken kan ha olika storlek. Klicka sedan på {{ui:shell.apply}}. Vill du ändra mellanväggarna senare öppnar du {{ui:editor.tool.hollow}} på den lådan igen.

Börjar du i stället med ytterlådan kryssar du i {{ui:shell.insert}}: mellanväggarna blir en egen bricka som passar inuti. En byrålåda med en öppen sida får bara en lös bricka utan mellanväggar, så för en indelad byrålåda skriver du ut insatsen som en egen del och lägger den i.

Mer: [Gröpa ur kroppar](chapter:edges-and-hollowing#groepa-ur-kroppar)

### Varför ligger kopiorna i ett cirkelmönster så långt från varandra?

Ett cirkelmönster vrider kopiorna runt en mittpunkt, och delens avstånd till mittpunkten är radien. Har du inte angett någon rotationspunkt är mittpunkten mitt på plattan. En del som står vid sidan om mitten får därför en stor cirkel. För en tät ring sätter du {{ui:array.centerX}} och {{ui:array.centerY}} i mönstret till en punkt bredvid delen, lika långt från den som ringens radie ska vara, eller klickar på en yta nära den punkten med {{ui:editor.tool.rotationPivot}} innan du öppnar mönstret.

Mer: [Mönster: rad och cirkel](chapter:select-and-arrange#moenster-rad-och-cirkel)

### Hur delar jag en del i fler än två bitar?

Markera delen, öppna {{ui:split.title}}, stanna på {{ui:split.modeSplit}} och sätt {{ui:split.pieces}} till ett tal från 2 till 10. Alla snitt görs på en gång med jämnt avstånd, och varje snitt får de kopplingar du valt. Är delen för stor för din skrivare, välj {{ui:split.modeFit}} i stället: det skär i X, Y och Z samtidigt, i så få bitar som får plats på plattan.

Med fler än två bitar kan du inte placera varje snitt för hand. För snitt på dina egna ställen låter du {{ui:split.pieces}} stå på 2 och delar, markerar sedan biten du vill skära igen och delar den på nästa ställe.

Mer: [Dela](chapter:solids-and-holes#dela)

### Hur delar jag bara en del av en modell, till exempel väggarna i ett hus utan taket?

{{ui:split.title}} skär bara i det som är markerat, och planet går alltid rakt igenom. Är taket ett eget objekt markerar du bara väggarna och delar dem; taket förblir helt. Ligger båda i en grupp klickar du först på {{ui:editor.tool.ungroup}}.

Är huset en enda kropp tar du av taket först: sätt {{ui:split.orientation}} till **Z**, flytta planet till strax under taket och dela. Markera sedan bara den nedre delen och dela den där du vill. För ett andra snitt tvärs över det första markerar du båda halvorna.

Ska du bara skära på ett ställe, till exempel ett finger av en figur, använder du {{ui:shape.box}} som skärverktyg. Lägg till den, sätt den till {{ui:inspector.hole}} och placera och vrid den så att den täcker allt bortom snittet och inget annat: dess yta är snittplanet. Markera modellen och {{ui:shape.box}} och klicka på {{ui:editor.tool.group}}. Vill du behålla den avskurna biten som en egen del, låt {{ui:shape.box}} vara {{ui:inspector.solid}}, markera båda, klicka på {{ui:editor.tool.cutOut}} med modellen som {{ui:cutOut.host}}, slå på {{ui:cutOut.keepBoth}} och sätt {{ui:cutOut.clearance}} till 0.

Mer: [Dela](chapter:solids-and-holes#dela)

### Hur väljer jag vilken halva vid delning som får tapparna?

Med {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} och {{ui:split.connectors.snaps}} sitter tapparna, kanten, fjädern eller fenorna alltid på halvan bakom snittplanets pil (minushalvan), och hålen, urtaget, spåret eller slitsen hamnar i halvan som pilen pekar mot (plushalvan). Klicka på {{ui:split.swapSides}} i fönstret {{ui:split.title}} för att vända planet 180° på plats — halvorna byter roller utan att snittet flyttas. En laxstjärt byter dem själv vid ett snitt där minushalvan har plats för fler av spåren än plushalvan, som på en del som gjorts tjockare på ena sidan av snittet; så behåller varje snitt sina tungor.

Mer: [Dela](chapter:solids-and-holes#dela)

### Hur gör jag en tratt eller en ihålig kon?

Ta {{ui:shape.loft}} från formbiblioteket (under {{ui:library.section.vessels}}). Ställ båda konturerna på {{ui:loft.round}}, ge botten och toppen var sin bredd och längd (dina två diametrar), ställ in höjden och en {{ui:prop.loftWall}}, till exempel 3 mm: kroppen blir ett rör som är öppet i båda ändar. {{ui:prop.loftTopWall}} ger toppen en egen vägg, förskjutningen och lutningen av toppen lutar den åt sidan, som för en hällpip, och {{ui:prop.loftSegments}} bestämmer hur rund den blir.

Mer: [Loft](chapter:threads-and-mechanics#loft)

### Hur får jag ett Voronoimönster på en valfri kropp?

Markera kroppen, klicka på {{ui:editor.tool.hollow}}, låt riktningen stå på {{ui:shell.direction.inward}} och slå på {{ui:shell.openWall}}: Voronoiceller skärs rakt igenom väggen. {{ui:shell.openWallCell}} och {{ui:shell.openWallWeb}} avgör hur fint mönstret blir. Om cellerna inte går att skära, till exempel i en liten eller platt kropp, gör dem mindre. {{ui:shape.vase}} och ett {{ui:shape.egg}} som går att öppna har samma reglage i sina egna inställningar.

Ska mönstret bara ligga på ytan använder du {{ui:inspector.surfaceTexture}} med mönstret {{ui:surfaceTexture.cells}}. För en platt platta med celler använder du {{ui:shape.patties}} med mönstret {{ui:patties.pattern.cells}}; med {{ui:prop.pattiesMode}} på {{ui:patties.mode.pieces}} och som {{ui:inspector.hole}} skär de cellerna i en annan kropp när båda grupperas.

Mer: [Gröpa ur kroppar](chapter:edges-and-hollowing#groepa-ur-kroppar)

### Hur får jag ett Voronoimönster på ett ägg som går att öppna?

Lägg in ett {{ui:shape.egg}}, välj halvor med gångjärn, gänga, instick, klick eller knäckt skal under {{ui:prop.eggParts}} och slå på {{ui:shell.openWall}} direkt i äggets inställningar — {{ui:editor.tool.hollow}} behövs inte eftersom halvorna redan är ihåliga. Fogring, fäste, gångjärnsleder, flik, platt botten och snörhål förblir hela, och {{ui:shell.openWallSupportFree}} är på som standard för utskrift utan stöd.

Mer: [Ägg](chapter:shapes#aegg)

### Hur ändrar jag en text efter att jag har svept den runt en cylinder?

Svepningen bakar texten till ett nät: dess textinställningar försvinner och den går inte längre att redigera. Ångra svepningen med {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), ändra den platta texten och svep den igen med samma diameter; historikvyn kan se längre tillbaka. För säkerhets skull: duplicera den platta texten innan du sveper och dölj kopian, så kan du alltid gå tillbaka till den.

Mer: [Svepa runt en cylinder](chapter:shapes#svepa-runt-en-cylinder)

### Jag hittar inte en del längre. Var är den?

Den ligger troligen långt vid sidan av plattan. Öppna objektlistan ({{ui:editor.tool.showOutliner}} eller [[Ctrl]]+[[Skift]]+[[O]]), klicka på delen och tryck på [[F]]: vyn går till den, hur långt bort den än är. För att få tillbaka den till plattan skriver du 0 vid {{ui:prop.positionX}} och {{ui:prop.positionY}} under {{ui:inspector.position}} i dess inställningar. Är ögat bredvid namnet överstruket är delen bara dold; ett klick på ögat visar den igen.

Mer: [Objektlistan](chapter:select-and-arrange#the-object-list)

### Hur skriver jag in en enhet eller procent i ett måttfält?

Varje längdfält tar emot en enhet efter talet (`mm`, `cm`, `m`, `in` eller `"`, `ft` eller `'`, `stud`) och räknar om den till fältets enhet – inklusive tumbråk (`1 5/8 in`), flera enheter (`1 ft 2 in`) och summor (`1 in + 3 mm`). I bredd, längd, höjd och diameter räknas en procentsats av det aktuella värdet: `50%` halverar det, `110%` lägger till en tiondel och `(40+10)%` fungerar också. En summa med procenttecken som `10+10%` lämnas oläst eftersom den kan betyda 10,1 eller 11 – skriv `110%` eller `10*1.1` i stället.

Mer: [Former](chapter:shapes#formens-instaellningar)

### Hur sätter jag en text eller en del ovanpå en annan del?

Markera den och tryck på [[C]], eller högerklicka på den och välj {{ui:contextMenu.carry}}. Den följer då muspekaren och lägger sig på ytan under den, även botten av en låda eller en lutande yta, precis som Cruise i Tinkercad. Ett klick sätter ned den, [[Esc]] lämnar den där den var. {{ui:editor.tool.layFlat}} gör något annat: det vrider en del så att ytan du klickar på ligger på arbetsplanet.

Mer: [Lägga platt på en yta](chapter:select-and-arrange#laegga-platt-pa-en-yta)

### Hur fäller jag in en text i jämnhöjd i en annan del?

Placera texten så att den når lika djupt in i delen som den ska vara infälld, med ovansidan i jämnhöjd med ytan. Markera texten och delen, klicka på {{ui:editor.tool.cutOut}}, låt {{ui:cutOut.clearance}} stå på 0 och klicka på {{ui:cutOut.apply}}: Delen får en ficka i bokstävernas form, och texten blir kvar i den i jämnhöjd med ytan, som en egen kropp som du kan ge en annan färg eller skriva ut i ett annat filament. En logotyp eller någon annan massiv kropp fungerar på samma sätt.

Mer: [Skära ut en kropp ur en annan](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Finns det en lista över alla former och deras inställningar?

Ja. [Formkatalogen (PDF)](https://layerling.com/downloads/layerling-shapes-sv.pdf) visar varje form i biblioteket med alla inställningar: startvärde, hur långt den går och vad den gör. Den skapas på nytt vid varje version.

Mer: [Alla former i en överblick](chapter:shapes#alla-former-i-en-oeverblick)

### Hur fäller jag in en logotyp till ett bestämt djup i en del?

Placera logotypen, till exempel en skiss eller en importerad SVG, framför ytan den ska in i, till exempel ovanför ett lock; de två behöver inte röra vid varandra. Markera först logotypen, sedan delen, och klicka på {{ui:editor.tool.punch}}. Välj {{ui:punch.depthLimit}}, ange {{ui:punch.depth}}, till exempel 1 mm, och klicka på {{ui:punch.apply}}: delen får en ficka med plan botten i logotypens form. Logotypen ligger kvar där den är; ta bort eller dölj den om du inte längre behöver den. Ska en bit i en andra färg ligga i fickan, ange ett {{ui:punch.clearance}} så att den passar i.

Mer: [Stansa en kontur genom en kropp](chapter:solids-and-holes#stansa-en-kontur-genom-en-kropp)

### Hur bygger jag ett fartygsskrov eller en flygplanskropp utifrån sina tvärsnitt?

Rita varje tvärsnitt (spant) som en egen skiss eller importera det som en SVG, vart och ett med en kontur. Stapla dem platt liggande, vart och ett på den höjd där det sitter längs skrovet, markera alla, upp till tolv, och klicka på {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} i inställningarna leder väggarna i en kurva genom alla tvärsnitten. Vrid sedan den färdiga kroppen för att lägga skrovet ner. Vill du ändra ett tvärsnitt senare öppnar du kroppen med {{ui:group.edit}}.

Mer: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#snitt)

### Hur gör jag ett pussel av en bild?

Lägg bilden som referensbild över en platt platta och klicka på {{ui:referenceImage.paint}} på dess kort. Markera sedan plattan och klicka på {{ui:editor.tool.jigsaw}}. Färgerna blir kvar på bitarna; exportera som 3MF för flera färger.

Mer: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#pussel)

### Kan jag skriva ut formbiblioteket?

Ja. Avsnittet [Alla former i en överblick](chapter:shapes#alla-former-i-en-oeverblick) visar alla former i biblioteket i sina avsnitt med bild och namn. Knappen ovanför skriver ut bladet för sig eller sparar det som PDF, med en rad under varje form för egna anteckningar.

Mer: [Alla former i en överblick](chapter:shapes#alla-former-i-en-oeverblick)

### Hur får jag två hopskruvade delar att linjera när de är åtdragna?

Placera båda delarna på arbetsplanet exakt som de ska sitta när de är åtdragna, med markeringarna i linje och ändytorna mot varandra. Markera båda delarna och kör {{ui:inspector.matchThreads}} från egenskapspanelen, snabbmenyn eller kommandosökningen: layerling justerar {{ui:prop.threadStartAngle}} på ena gängan så att de bärande flankerna möts med spelet upptaget. Efter en kort provutskrift kan du finjustera {{ui:prop.threadStartAngle}} med de sista graderna om utskrivna ytor eller elefantfot flyttar stoppet något.

Mer: [Gängor för 3D-utskrift](chapter:threads-and-mechanics#gaengor-foer-3d-utskrift)

## Utskrift och export

### STL, 3MF, OBJ eller STEP: vilken ska jag välja?

Till skrivaren 3MF eller STL. 3MF behåller varje kropp som en del med namn och färg; STL är en enda mesh i en färg. OBJ har också med färger. STEP är för andra CAD-program: den innehåller den exakta geometrin med avrundningar och fasningar.

Mer: [Exportera](chapter:files-and-saving#exportera)

### Varför är min STL tio gånger för stor eller för liten?

En STL-fil har ingen enhet, bara tal. layerling skriver dem i millimeter. Ett program som läser dem som centimeter visar modellen tio gånger för stor. Välj millimeter när du importerar filen där, eller exportera 3MF, som anger sin enhet. Är 3MF-filen också för stor, kontrollera enheten i layerling: med {{ui:scale.centimeters}} under {{ui:workspace.title}} betyder 10 alltså 100 mm. Läser ett program talen som tum visas modellen 25,4 gånger för stor: en del som är 3,5 tum (88,9 mm) hög kommer in som cirka 90 tum. Välj millimeter där också.

Mer: [Exportera](chapter:files-and-saving#exportera)

### Min 3MF öppnas på en enda platta i slicern. Hur får jag en platta per del?

layerlings 3MF har inga egna plattor: Bambu Studio och OrcaSlicer läser bara plattorna i en 3MF tillsammans med projektinställningarna, och de skulle ersätta dina egna skrivar-, filament- och processprofiler, så exporten utelämnar dem. Tryck på **Arrange** (A) i slicern när filen är öppnad: delar som tar det mesta av byggplattan hamnar en per platta. Eller välj {{ui:export.platesEach}} under {{ui:export.plates}} vid exporten: då får du en ZIP med en 3MF per platta, eller med {{ui:export.saveToShared}} de enskilda filerna i servermappen.

Mer: [Exportera](chapter:files-and-saving#exportera)

### Kan jag designa något som är större än min skrivares platta?

Ja: i {{ui:workspace.title}} under {{ui:workspace.workplane}} går listan {{ui:workspace.size}} upp till 2000 × 2000 mm, och i {{ui:workspace.width}} och {{ui:workspace.length}} kan du skriva upp till 5000 mm. När du vill skriva ut gör du först en kopia med {{ui:dashboard.openCopy}} i designens meny på startsidan, för nästa steg flyttar isär delarna. I kopian väljer du din skrivare på samma ställe under {{ui:workspace.printer}}: då är varje byggplatta lika stor som skrivarens. Markera en del som är för stor och dela den med {{ui:split.modeFit}} i {{ui:editor.tool.split}}. Klicka sedan, utan att något är markerat, på {{ui:editor.tool.buildPlates}} och i listen på {{ui:plates.arrange}}; det som inte får plats på en platta står kvar där det är, och [[D]] sänker ned markerade delar som hänger i luften.

Mer: [Byggplattor](chapter:view-and-workplane#byggplattor)

### Hur får jag in mina färger i slicern?

Exportera 3MF. Varje kropp behåller sin färg, och en kropp som är målad i flera färger har målningen på sina ytor. Bambu Studio och OrcaSlicer frågar vid öppning hur färgerna ska fördelas på dina filament. Varje kropp kommer in med sin färgs filament, som du kan ändra i slicern; en kropp i flera färger har också sina ytor målade med sina filament, så att även OrcaSlicer och slicers som bygger på den tar med de färgerna. Exportfönstret visar färgerna under {{ui:export.colors.title}}, numrerade i den ordning slicern gör dem till filament 1, 2, 3 …: kommer färgerna ombytta i utskriften, kontrollera vilket filament varje nummer fick. Två nästan likadana färger blir ändå två filament; {{ui:export.colors.merge}} gör dem till en.
Två valfria andra slår du ihop under {{ui:export.colors.combine}}: välj färgen som försvinner och den den blir. Så försvinner också en färg som du har målat över nästan överallt men vars sista fläckar ändå blev ett eget filament.
Importerar du 3MF-filen i ett Bambu Studio-projekt som redan är öppet? Då behåller Bambu Studio projektets filament och målar de målade ytorna med filens nummer: en rosa som är filament 2 i filen hamnar på projektets filament 2. Välj därför i exportfönstret för varje färg numret på det filament den ligger på i din skrivare. Designen minns numren; ett nummer som ingen färg har blir ett oanvänt filament i filen, och {{ui:export.colors.renumber}} sätter tillbaka färgerna i sin ordning.

Om din slicer, till exempel Creality Print, inte tar över färgerna från separata kroppar, markera alla delar, klicka på {{ui:editor.tool.group}}, slå på {{ui:inspector.multicolor}} ([[Skift+M]]) och exportera 3MF igen. Ligger platta färglager ovanpå varandra, låt dem hellre vara separata kroppar eller en bunt: i en grupp kan färgen i slicern blöda ner i lagren under. STL innehåller aldrig färger; PrusaSlicer 2.9 läser målade 3MF-färger (upp till 15), medan Cura ignorerar 3MF-färger och kräver färgbyte vid lagerhöjd eller separata filer per färg.

Mer: [Måla i flera färger](chapter:shapes#mala-i-flera-faerger)

### Hur skriver jag ut två material, till exempel TPU och PETG, så att de håller ihop?

Slå på **beam interlocking** (sammanlåsning med balkar) i slicern: där de två filamenten möts skriver den ut balkar av det ena in i det andra och byter riktning på dem med några lagers mellanrum. OrcaSlicer, Bambu Studio och PrusaSlicer 2.9 har det; som standard är det avstängt. Från layerling behövs två kroppar som ligger mot varandra utan glipa: dela delen med {{ui:editor.tool.split}}, med {{ui:split.connectors}} satt till {{ui:split.connectors.none}}, ge varje halva en egen färg och exportera 3MF. Behåll båda som delar av ett objekt i slicern. Ska själva modellen också hålla ihop dem väljer du {{ui:split.connectors.dovetail}} i stället, sätter {{ui:split.connectorClearance}} till 0 och stänger av {{ui:split.dovetailChamfers}}. Skriv ut en liten provbit först, eftersom alla materialpar inte håller lika bra.

Mer: [Dela](chapter:solids-and-holes#dela)

### Mina delar passar inte i varandra. Hur mycket spelrum behöver de?

Oftast 0,2 till 0,4 mm, beroende på skrivaren. Passningstestet mäter det: skriv ut den lilla plattan med sju hål, hitta det trängsta hålet där stiftet fortfarande går att vrida, och ange det värdet som din skrivares spel. Nya lock, laxstjärtar och gängor utgår sedan från det. Sitter delarna redan i varandra i din design klickar du på paret i listan för {{ui:editor.tool.clearance}} och sedan på {{ui:fitPiece.make}}: bara stället som måste passa kommer ut, som två små bitar att skriva ut först.

Mer: [Skrivarens spel: passningstestet](chapter:printing#skrivarens-spel-passningstestet)

### Mina byggklossar sitter för hårt eller för löst. Hur hittar jag rätt passning?

Markera en kloss och klicka på {{ui:workspace.fitTestMake}} i dess inställningar. Då läggs tolv små klossar på plattan, var och en med sin passning och talet på framsidan. Skriv ut dem och prova dem på klossar du har. Ange talet från den som håller bäst under {{ui:brick.play}} på en kloss och klicka på {{ui:brick.playForAll}}: alla klossar i designen får den här passningen, och nya klossar börjar med den. Låsta klossar och klossar i grupper behåller sin. Om ett annat tal håller bättre på undersidan slår du på {{ui:brick.playUnderOwn}} och anger det under {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Om klossar lossnar där bara kanten sitter på knoppar ökar du {{ui:brick.wall}}.

Mer: [Byggklossar](chapter:shapes#byggklossar)

### Skruven passar i den utskrivna muttern men inte i det gängade hålet. Varför?

Ett {{ui:thread.bore}} skärs på samma sätt som en {{ui:thread.nut}}, men har egna inställningar och tar inte över mutterns. Enklast: duplicera muttern som passar, ställ {{ui:inspector.threadRole}} på {{ui:thread.bore}}, så att {{ui:prop.clearance}} och axiellt spel behålls, och ställ in längden. Använd sedan {{ui:editor.tool.ungroup}} på delen, byt den gamla gängan mot denna och {{ui:editor.tool.group}} igen. En gänga genom en tjock del är längre än i en mutter och går trögare; stannar den fortfarande, lägg till 0,1 mm på {{ui:prop.clearance}}.

Mer: [Gängor för 3D-utskrift](chapter:threads-and-mechanics#gaengor-foer-3d-utskrift)

### Kan jag kontrollera rörliga delar innan jag skriver ut dem?

layerling simulerar inte rörelser, leder eller flöden, men du kan kontrollera delarna ett läge i taget. {{ui:editor.tool.clearance}} visar för varje par om delarna överlappar, rör vid varandra eller sitter för tätt. För en del som vrider sig sätter du rotationspunkten på axeln med {{ui:editor.tool.rotationPivot}}, skriver en vinkel under {{ui:inspector.rotation}} och kontrollerar igen. Så hittar du bara kollisioner i de lägen du provar.

Mer: [Kontrollera spelrum](chapter:measuring-and-notes#kontrollera-spelrum), [Vrida och ställa in rotationspunkten](chapter:select-and-arrange#vrida-och-staella-in-rotationspunkten)

### Hur kontrollerar jag före utskrift om ett lock passar på sin låda?

Markera locket eller dess låda och klicka på {{ui:editor.tool.clearance}}. Ett lock som gjorts med {{ui:editor.tool.lid}} får en egen rad, även om det ligger bredvid lådan: kontrollen sätter det i tanken stängt på lådan och visar det smalaste mellanrummet vid sidan. Går locket inte på visas det som är i vägen i rött. Är mellanrummet för trångt, gör om locket med ett större värde för {{ui:lid.gap}}. Lock som skruvas på, har bajonett, skjuts in, har gångjärn, lås eller rem eller är delade står som {{ui:clearance.kind.unchecked}} i listan; skriv ut ett litet provpar för dem.

Mer: [Kontrollera spelrum](chapter:measuring-and-notes#kontrollera-spelrum)


### Hur ändrar jag ett lock efter att jag redan har ändrat lådan?

Markera lådan eller gruppen den ligger i och öppna {{ui:editor.tool.lid}} igen: panelen startar med lockets inställningar. Ändra det du vill, till exempel {{ui:lid.slideSide}}, och klicka på {{ui:lid.apply}}: locket ändras på sin plats, hål och andra delar blir kvar och inget extra lock skapas. Bara om du delar upp lådans egen grupp görs locket som ett nytt.

Mer: [Ett lock till en öppen kropp](chapter:edges-and-hollowing#ett-lock-till-en-oeppen-kropp)

### Lockgångjärn och lås: vilket ska jag välja?

Bland gångjärn under {{ui:lid.hingeStyle}} öppnar {{ui:lid.hingeStyle.outside}} bredast och stöder stiftlösa {{ui:lid.hingeSnap}}-klämmor och delade lock, {{ui:lid.hingeStyle.flush}} döljer lederna i väggen (öppnar ca 140°), och {{ui:lid.hingeStyle.pivot}} låter ett infällt lock vridas på sidopinnar (ca 95°). På en liten låda klarar sig {{ui:lid.hingeDots}} utan en sprint som kan gå av: två knoppar klickar in i locket. Bland lås under {{ui:lid.latchStyle}} drar {{ui:lid.latchStyle.draw}} hårdast (bäst med {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} skrivs ut direkt på locket utan lösa delar och klämlås kan även skrivas ut på plats med {{ui:lid.latchInPlace}}. Om du skriver ut i PLA och öppnar lådan ofta, välj {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} eller {{ui:lid.latchStyle.hook}}, som låser utan att böja plast.

Mer: [Ett lock till en öppen kropp](chapter:edges-and-hollowing#ett-lock-till-en-oeppen-kropp)

### Varför säger layerling att en del inte får plats i skrivaren?

Delen sticker ut över plattans kant eller är högre än vad skrivaren du har valt kan bygga. Det är bara ett tips och kan stängas. Välj din skrivare i inställningarna, eller dela en för stor del med {{ui:editor.tool.split}}. Vill du inte se meddelandet, klicka på {{ui:status.bedOverhangOff}} i det.

Mer: [När något inte får plats](chapter:printing#naer-nagot-inte-far-plats)

### Hur anpassar och delar jag en Gridfinity-bottenplatta för min låda och skrivare?

Välj din skrivare under {{ui:workspace.title}}, slå på {{ui:prop.gridfinityLargePlate}} (upp till 16 × 16 enheter) och ange lådans innermått under {{ui:prop.gridfinityDrawerWidth}} och {{ui:prop.gridfinityDrawerDepth}}: layerling fyller lådan med hela 42 mm-enheter och fast kant minus 0,5 mm spel. Klicka sedan på {{ui:inspector.gridfinitySplit}} för att skära plattan längs cellinjerna i så få delar som möjligt som ryms på byggplattan, sammanfogade med {{ui:prop.gridfinitySwallowtail}}-kilar, {{ui:prop.gridfinityClipNotches}}-klämmor eller {{ui:prop.gridfinityPuzzle}}-flikar utan lösa delar. Kryssa i {{ui:inspector.gridfinitySplitOwnPlates}} för att lägga varje del på en egen byggplatta, samt {{ui:inspector.gridfinitySplitStaggered}} eller {{ui:inspector.gridfinitySplitStrips}} där de erbjuds.

Mer: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Varför hänger hål i sidan av en utskrift ned upptill?

Ett liggande hål måste överbryggas upptill, och där hänger filamentet ned. Ett hål med en spets upptill undviker det, eftersom varje lager vilar på lagret under. För ett enstaka hål lägger du till formen {{ui:shape.teardrop}}, gör den till ett hål och grupperar den med delen. För många hål öppnar du {{ui:holePattern.title}} och väljer {{ui:holePattern.form.teardrop}} under {{ui:holePattern.form}}.

Mer: [Dropphål](chapter:threads-and-mechanics#dropphal)

### Hur gör jag en tunn tapp eller ett skruvhål starkare?

En tunn tapp bryts ofta av där den möter delen, eftersom slicerns väggar slutar där och bara fyllningen fortsätter. Mycket smala slitsar inuti delen hjälper: slicern lägger extra väggar runt dem, och utifrån syns ingenting. För en tapp lägger du till två {{ui:shape.box}}-former som är 0,3 mm tjocka, korsar dem mitt i tappen och låter dem nå ungefär 10 mm upp i tappen och lika långt ned i delen. Gör båda till hål och gruppera dem med tappen och delen. Runt ett skruvhål sätter du ett {{ui:shape.tube}} med en vägg på 0,3 mm, gör det till ett hål och grupperar det också. Lämna ungefär 0,8 mm material mellan en slits och utsidan eller skruvhålet, det är två strängar från ett 0,4 mm munstycke. Slitsarna måste förbli slutna inuti: låt dem sluta minst 1 mm före varje yta, eftersom ett rör som går rakt igenom skär ut en lös hylsa ur delen. Hur bred en slits måste vara beror på slicern och munstycket, så titta i lagerförhandsvisningen först. Dyker det inte upp några extra väggar där, gör slitsarna lite bredare.

Mer: [Gruppera](chapter:solids-and-holes#gruppera)

### Varför varnar gjutformverktyget för underskärningar och vad kan jag göra?

En underskärning är ett ställe där modellen är bredare ovanför delningslinjen än under den, så en styv avgjutning kan inte komma loss ur en styv form. {{ui:editor.tool.mold}} färgar underskärningar röda och {{ui:mold.direction.auto}} väljer den öppningsriktning som har minst underskärning (du kan även luta fritt med {{ui:mold.direction.free}}). Om en {{ui:mold.kind.twoPart}} ändå låser, flytta {{ui:mold.parting}} till det bredaste stället, vrid modellen, byt till {{ui:mold.pieces.four}} vid urtag runt om eller välj en flexibel silikonform ({{ui:mold.kind.box}} eller {{ui:mold.kind.skin}}).

Mer: [Gjutformar och stansar](chapter:edges-and-hollowing#gjutformar-och-stansar)

## Om layerling

### Hur byggs layerling, och vad kostar det?

layerling utvecklas på heltid, varje dag, tillsammans med AI-agenter. En agent bygger en ändring, andra agenter granskar den oberoende av varandra, försöker hitta fel och testar den, och sedan går den tillbaka till den första för att rättas. Det går fram och tillbaka genom många varv, och varje varv tar lång tid, eftersom varje steg kontrolleras ordentligt innan något går ut. Moduler som andra har bidragit med till layerling går igenom exakt samma kontroller, och det gör även rapporter och pull requests från användare: AI:n arbetar med allt detta.

layerling är gratis, kräver inget konto och kommer att förbli gratis. Att göra det är däremot inte gratis: AI-agenterna bakom kostar mycket pengar varje månad, och layerling är ett heltidsjobb som också måste gå att leva på. En [liten donation](support:) hjälper till att betala för allt detta: AI-arbetet, servern och utvecklarens tid.

Mer: [Köra själv](chapter:offline-and-install#koera-sjaelv)

### Är layerling gratis, och får jag sälja det jag designar med det?

layerling är fri programvara under licensen AGPL-3.0, utan konto. Licensen gäller programmet: den som ändrar layerling och erbjuder det till andra via ett nätverk måste också erbjuda källkoden. Den ställer inga villkor för modellerna du gör. Typsnitt och modeller som du importerar behåller sina egna licenser.

Om du vill stötta projektet hjälper en [liten donation](support:) till med kostnaderna för server och utveckling. Den är frivillig, och ingenting i layerling är beroende av den.

Mer: [Köra själv](chapter:offline-and-install#koera-sjaelv)

### Kan jag använda layerling med en skolklass?

Ja. På layerling.com eller installerad som offlineapp sätter en klass igång utan konton eller inloggning; {{ui:workspace.simpleMode}} (`?mode=simple`) smalnar av verktygsfältet för yngre elever, {{ui:workspace.classicLook}} matchar Tinkercads rutnät och ljussättning, och `.lyl`-startfiler kan innehålla [anteckningar](chapter:measuring-and-notes#notes) steg för steg samt [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Om du kör layerling på egen server i skolans nätverk eller i molnet ser `LAYERLING_SHARED_PROJECTS_DIR` tillsammans med `LAYERLING_NEW_DESIGNS_ON_SERVER=always` till att alla designer sparas på servern, eleverna kan öppna mallar via {{ui:dashboard.openCopy}}, och `LAYERLING_USER_HEADER` bakom Basic Auth eller skolans SSO isolerar varje elev i `.users/<user>/` på servern.
Med `LAYERLING_TEACHERS` ser de lärare som anges där även en mapp {{ui:shared.studentsFolder}} och öppnar varje elevs design som en kopia, utan att ändra elevens fil.

Mer: [Använda layerling i skolor och klassrum](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Hur rapporterar jag ett fel eller önskar något?

{{ui:editor.bugReport}} i sidfoten sparar en ZIP-fil med designen och en kort text om version, webbadress och webbläsare; ingenting personligt finns i den, förutom webbadressen om du kör en egen kopia. Bifoga den i forumet eller i diskussionerna på GitHub. Frågor och önskemål är välkomna på båda ställena.

Mer: [Rapportera ett fel](chapter:files-and-saving#rapportera-ett-fel) och [Hjälp och återkoppling](chapter:offline-and-install#hjaelp-och-aterkoppling)

### Var kan jag ladda ner layerlings logotyp?

Bildmärket, ordmärket för ljusa och mörka bakgrunder och appikonen finns som SVG, transparent PNG och samlat i en ZIP-fil på [logotypsidan](/logos.html?lang=sv). Använd dem gärna i videor, guider, artiklar eller foruminlägg om layerling. På samma sida finns också profilbanners, till exempel för MakerWorld, och märken med ”Made in layerling.com” för hörnet av dina modellfoton.

Mer: [Hjälp och återkoppling](chapter:offline-and-install#hjaelp-och-aterkoppling)
