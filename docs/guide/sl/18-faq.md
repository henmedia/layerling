---
title: Pogosta vprašanja
summary: Kratki odgovori na najpogostejša vprašanja o shranjevanju, velikih modelih, zaokrožitvah, umetni inteligenci in tiskanju, vsak s potjo do podrobne razlage.
contents: questions
---

Vsak odgovor je kratek in na koncu pove, kje v tem priročniku je vse podrobno razloženo. Iskalno polje zgoraj najde vprašanje po katerikoli besedi v njem.

## Shranjevanje in varnostne kopije

### Kje so shranjeni moji načrti in ali obstaja oblak?

V brskalniku na tvojem računalniku. Ni računa in ni oblaka, nič se ne nalaga na splet, vsaka sprememba pa se shrani sama. Kdor layerling poganja na lastnem strežniku, lahko načrte hrani tudi tam v skupni mapi.

Več: [Kje ležijo tvoji načrti](chapter:files-and-saving#kje-lezijo-tvoji-nacrti)

### Mojih načrtov ni več. Kaj se je zgodilo?

Načrti so shranjeni v enem brskalniku na enem računalniku. Izginejo, če se podatki brskalnika za to stran izbrišejo, in v drugem brskalniku ali na drugem računalniku jih ne vidiš. Chrome to naredi ob vsakem zaprtju vseh oken, tudi v nameščeni aplikaciji, če je nastavljen, da ob zaprtju izbriše podatke spletnih mest; to izklopiš v `chrome://settings/content/siteData`. Takrat se tudi tema in ostale nastavitve vrnejo na privzete. Safari na Macu, iPhonu in iPadu izbriše podatke strani po sedmih dneh brez obiska, razen če je layerling nameščen kot aplikacija. Če imaš varnostno kopijo, jih {{ui:dashboard.restoreBackup}} na začetni strani vrne skupaj z mapami in slikami. Če je kartica načrta še tam, njegova vsebina pa je izginila, ga layerling ne odpre praznega, da se čezenj nič ne shrani; vrni ga z {{ui:dashboard.restoreBackup}} ali {{ui:backups.title}}. Če so načrti izgubili vsebino, jih {{ui:dashboard.backupAll}} našteje pred varnostnim kopiranjem, mapa varnostnih kopij pa ostane, kakršna je, da starejša kopija, ki jih še vsebuje, ni prepisana.

Več: [Vaši projekti, vaša varnostna kopija](chapter:files-and-saving#vasi-projekti-vasa-varnostna-kopija)

### Kako varnostno kopiram vse, tudi samodejno v mapo?

{{ui:dashboard.backupAll}} na začetni strani spakira vse načrte v eno datoteko ZIP. Poleg tega layerling sam hrani prejšnje različice vsakega načrta, v Chromu in Edgeu pa lahko vsako od njih zapiše kot datoteko .lyl v mapo, ki jo izbereš. Različice v brskalniku izginejo skupaj s podatki brskalnika, zato ne nadomestijo ne datoteke ZIP ne mape.

Več: [Prejšnje različice](chapter:files-and-saving#prejsnje-razlicice)

### Zakaj brskalnik pravi, da moja mapa varnostnih kopij vsebuje sistemske datoteke?

Sporočilo prihaja iz brskalnika, ne iz layerlinga, in ne pomeni, da je z datotekami kaj narobe. Chrome in Edge nobeni spletni strani ne odpreta samih map Prenosi, Dokumenti in Namizje, ne glede na to, kaj je v njih. Ustvari mapo v njih, na primer „layerling backups“ v mapi Prenosi, in izberi to pod {{ui:backups.folder}}. Mapa na drugem pogonu ali usklajena z oblakom je še varnejša, saj preživi tudi okvaro diska.

Več: [Prejšnje različice](chapter:files-and-saving#prejsnje-razlicice)

### Kako na iPhonu ali iPadu shranim varnostno kopijo v mapo?

Na iPhonu in iPadu {{ui:dashboard.backupAll}} preda datoteko ZIP meniju za deljenje. Tam izberi »Shrani v Datoteke« in mapo, na primer na iPadu ali v iCloud Drive. Če pakiranje traja dlje, meni odpre šele dotik gumba {{ui:status.backupShareNow}} v sporočilu, ker Safari za to zahteva svež dotik. Če meni zapreš brez shranjevanja, sporočilo ponudi {{ui:status.saveAsDownload}}. Pri prenosu Safari vpraša, ali naj datoteko prenese »na layerling.com«; mišljeno je: z layerling.com.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Datoteke iz Dropboxa manjkajo v layerlingu na iPadu. Kaj naj naredim?

layerling vidi samo tisto, kar prikaže aplikacija Datoteke, ker je okno za datoteke na iPadu sistemsko. Če tam manjkajo mape ali datoteke, čeprav jih aplikacija Dropbox prikaže, odpri Dropbox na iPadu, pojdi v Account → Settings → Files in izberi „Convert all to classic integration“. Nato odpri Datoteke in znova poglej Dropbox.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Katere varnostne datoteke ZIP moram obdržati?

Vsak ZIP iz {{ui:dashboard.backupAll}} vsebuje vse načrte tega brskalnika v tistem trenutku, z njihovimi mapami in tvojimi lastnimi oblikami, zato najnovejši sam povrne vse. Starejše datoteke ZIP potrebuješ le za načrt, ki si ga medtem izbrisal, ali za starejše stanje načrta. Obdržati zadnjih nekaj in eno na mesec je povsem dovolj.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Kako prenesem načrt na drug računalnik ali v drug brskalnik?

V oknu za izvoz ga shrani kot datoteko .lyl in to datoteko na drugem računalniku odpri z začetne strani. Za vse načrte naenkrat uporabi tukaj {{ui:dashboard.backupAll}} in tam {{ui:dashboard.restoreBackup}}; načrti, ki so že tam, se ne dodajo še enkrat. Če ima kopija novejšo različico zasnove, ki je že tu, boš vprašan: {{ui:backupDiffers.replace}} ali {{ui:backupDiffers.copy}}. Tako ostaneta dva računalnika usklajena: na enem {{ui:dashboard.backupAll}}, na drugem {{ui:dashboard.restoreBackup}}.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Kaj se zgodi, če izbrišem podatke brskalnika?

Načrti, shranjeni v tem brskalniku, se izbrišejo, prav tako prejšnje različice, ki jih je layerling tam hranil. Datoteka ZIP iz {{ui:dashboard.backupAll}}, tvoje datoteke .lyl in mapa z varnostnimi kopijami na disku ostanejo nedotaknjene. Najprej naredi kopijo, nato briši.

Več: [Vaši projekti, vaša varnostna kopija](chapter:files-and-saving#vasi-projekti-vasa-varnostna-kopija)

### Moje nastavitve ne ostanejo za nove načrte. Kaj naj naredim?

Spremembe v oknu nastavitev veljajo za odprt načrt. Da se z njimi začne vsak nov načrt in vsaka odprta datoteka STL ali 3MF, pritisni {{ui:workspace.makeDefault}} na dnu okna nastavitev; gumb nato pokaže {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} v lastnostih oblike si zapomni le velikost, nastavitve in barvo te vrste oblike. Datoteka .lyl prinese svoje nastavitve; {{ui:workspace.useMyDefault}} takemu načrtu da tvoje. Na layerling.com je privzeto shranjeno v shrambi brskalnika, zato ga brisanje podatkov brskalnika, tudi ob zapiranju, odstrani.

Več: [Okno nastavitev](chapter:view-and-workplane#okno-nastavitev)

### Kako dele znova uporabim v drugih načrtih?

Del, ki ga želiš v veliko načrtov, shrani med {{ui:myShapes.title}}: izberi ga, odpri knjižnico oblik in klikni {{ui:myShapes.saveSelection}}. Nato ga v kateri koli načrt vstaviš s klikom ali z vlečenjem. Če naj izbrani deli raje postanejo samostojen načrt, iz katerega začneš nekaj novega, uporabi {{ui:newFromSelection.command}} (ali [[Shift]]/[[Ctrl]]+klik na gumb plus); odprti načrt lahko ostane nespremenjen, kopirane dele lahko odstraniš iz njega ali nov načrt takoj odpreš.

Več: [Oblike po meri](chapter:shapes#oblike-po-meri), [Nov načrt iz izbora](chapter:shapes#nov-nacrt-iz-izbora)

### Kako se vrnem na prejšnje stanje?

Razveljavitev gre nazaj korak za korakom. Pogled zgodovine z drsnikom pokaže vsak korak, ne da bi spremenil načrt, in iz kateregakoli lahko naredi nov načrt. Za stanje od danes zjutraj ali iz prejšnjega tedna seznam prejšnjih različic odpre staro različico kot nov načrt, trenutni pa ostane, kakršen je.

Več: [Pogled nazaj: pogled zgodovine](chapter:select-and-arrange#pogled-nazaj-pogled-zgodovine) in [Prejšnje različice](chapter:files-and-saving#prejsnje-razlicice)

### Ali lahko gresta STL in 3MF naravnost v mapo mojega projekta? In kako spet dobim navaden prenos?

V Chromu in Edgeu prvi izvoz načrta vpraša, kam naj shrani, poznejši izvozi pa brez vprašanja pišejo v isto datoteko. Enako velja za sam načrt (LYL), [[Ctrl]]+[[S]] pa znova shrani v njegovo datoteko. Firefox in Safari vedno prenašata; v nastavitvah brskalnika pa lahko določiš, da pri vsaki datoteki vpraša, kam jo shraniti. Če želiš vsakič prenos, v nastavitvah vklopi {{ui:workspace.stlAsDownload}} za STL in 3MF, {{ui:workspace.lylAsDownload}} pa za načrt.

Več: [Izvoz](chapter:files-and-saving#izvoz) in [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Okno za shranjevanje se je zaprlo, datoteke pa ni. Zakaj?

Okna, ki ga brskalnik ni mogel uporabiti, ne loči od okna, ki ga prekličeš. Prav tako ni mogoče zapisati datoteke, ki jo blokira protivirusni program. Sporočilo na vrhu takrat ponudi {{ui:status.saveAsDownload}}, kar datoteko shrani med prenose. Če želiš okno povsem preskočiti, v nastavitvah vklopi {{ui:workspace.lylAsDownload}} in {{ui:workspace.stlAsDownload}}.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

## Namestitev in posodobitve

### Ali obstaja aplikacija za prenos?

layerling se namesti iz brskalnika: potem ima svojo ikono in svoje okno ter se zažene brez omrežja. Namestitvenega programa za prenos ni in ga tudi ne bo za Windows, macOS, iOS, iPadOS, Linux ali kateri koli drug sistem: različica v brskalniku že deluje na skoraj vseh platformah, različico za vsak sistem bi bilo treba ob vsaki posodobitvi znova sestaviti, to stane denar, aplikacije za naprave Apple pa je mogoče sestaviti samo na napravah Apple. Take različice ne bi prinesle nobene prednosti pri zmogljivosti, varnosti ali čemer koli drugem, prej nasprotno: prinesle bi dodaten balast, ker bi moral vsak vključevati svoj spletni strežnik. Izvirnik je samo na layerling.com. **Ne prenašaj in ne zaganjaj namestitvenega programa »layerling« za noben sistem z nobene druge strani:** ne prihaja od layerlinga in lahko vsebuje zlonamerno programsko opremo. Za varnost layerling vedno dobi samo na layerling.com. Za lastno kopijo so na voljo hitri začetek za Windows, eden za Mac in slika Docker.

Več: [Namestitev kot aplikacije](chapter:offline-and-install#namestitev-kot-aplikacije) in [Lastno upravljanje](chapter:offline-and-install#lastno-upravljanje)

### Ali layerling deluje brez interneta?

Da, po prvem obisku se zažene brez omrežja, najbolje nameščen kot aplikacija — ko je kopija brez povezave shranjena v ozadju, je na računalniku tudi jedro CAD. Šele ob potrebi se prenesejo le japonski in kitajski nabori znakov ter slike priročnika. Od jezikov vmesnika kopija brez povezave vsebuje angleščino in tiste, ki jih tu uporabljaš; drugega izberi enkrat, ko je povezava na voljo, pa bo deloval tudi brez nje.

Več: [Namestitev kot aplikacije](chapter:offline-and-install#namestitev-kot-aplikacije)

### Kako dobim posodobitev?

Sama pride. Odprta stran opazi novo različico in pokaže kartico z novostmi; {{ui:newVersion.reload}} najprej shrani odprt načrt in nato naloži novo različico. Novejšo različico pokaže tudi začetna stran.

Več: [Posodobitve](chapter:offline-and-install#posodobitve)

### Kako zaženem layerling na svojem računalniku ali strežniku?

Na voljo so enovrstični hitri zagon za Windows in Mac, pripravljena slika Docker (`henmedia/layerling` na Docker Hubu in `ghcr.io/henmedia/layerling` za amd64 in arm64) ter statični izvoz za kateri koli spletni strežnik. Statični izvoz sodi v koren naslova (ne v podmapo in ne odprt neposredno z diska); z zapisljivo mapo `store` in PHP ponuja tudi skupno shrambo projektov. V Dockerju ali Node spremenljivka `LAYERLING_SHARED_PROJECTS_DIR` vklopi skupno strežniško shrambo, lokalna kopija pa ponuja tudi most MCP za orodja AI.

Več: [Lastno upravljanje](chapter:offline-and-install#lastno-upravljanje)

### Moja lastna kopija se ustavi z »JavaScript heap out of memory«. Kaj zdaj?

Majhnemu strežniku na tvojem računalniku je zmanjkalo pomnilnika, ko je pripravljal layerling. To se je dogajalo na računalnikih s približno 8 GB pomnilnika; novejše različice ga potrebujejo veliko manj. Zapri okno »layerling server« in zaženi layerling z bližnjico »Start layerling«: najprej prenese posodobitev. Če imaš layerling iz datoteke ZIP, prenesi trenutno. Dokler tvoja kopija spet ne deluje, lahko uporabljaš layerling.com, ki ne potrebuje strežnika na tvojem računalniku. Modeli iz tvoje lastne kopije se tam ne pokažejo, ker jih brskalnik hrani ločeno za vsak naslov; niso izgubljeni.

Več: [Lastno upravljanje](chapter:offline-and-install#lastno-upravljanje)

### Kateri brskalniki in tablice delujejo?

Chrome, Edge, Firefox in Safari, na računalniku, tablici ali telefonu; 3D-pogled potrebuje WebGL. Nekaj stvari zmoreta samo Chrome in Edge: pisanje v tvoje datoteke in mape, mapo za varnostne kopije in odpiranje datotek .lyl z dvoklikom. Na tablici prst naredi to, kar sicer leva miškina tipka. Tudi Brave lahko piše v tvoje datoteke in mapo varnostnih kopij, če odpreš `brave://flags`, nastaviš **File System Access API** na Enabled in znova zaženeš Brave; tam je sprva izklopljeno. Na tablici dolg pritisk odpre meni desnega klika in {{ui:contextMenu.selectMultiple}}, dva prsta povečujeta in premikata pogled, {{ui:camera.touchRotate}} ter gumb za ročice na dotik v vrstici pogleda pa preprečujeta nenamerne premike; Apple Pencil ali S Pen delujeta natančneje kot prst. Na iPadu ali iPhonu namesti layerling prek Deli → »Dodaj na domači zaslon«, da Safarijevo sedemdnevno pravilo ne izbriše tvojih načrtov.

Več: [Prsti in pisalo](chapter:tablet-and-touch#prsti-in-pisalo)

### Zakaj je moja vrstica pogleda v dveh stolpcih?

Ker 3D-pogled ni dovolj visok za en stolpec; v dveh noben gumb ne zdrsne pod spodnji rob. Večji kontrolniki ({{ui:workspace.toolbarSize}}) potrebujejo več višine: v enem stolpcu vrstica želi okno brskalnika, visoko približno 1030 px pri srednjih kontrolnikih in približno 1430 px pri velikih. Ko je vklopljeno {{ui:workspace.measureBar}}, je vrstica krajša za tri gumbe in ostane v enem stolpcu že od približno 920 px (srednji) ali 1270 px (veliki).

Več: [Vrstica pogleda](chapter:view-and-workplane#vrstica-pogleda)

### Moja 3D-miška ni zaznana ali vrti v napačno smer. Kaj lahko naredim?

V Chromu ali Edgeu odpri nastavitve, pod {{ui:workspace.controls}} klikni {{ui:workspace.spaceMouseConnect}} in izberi napravo; to je treba narediti le enkrat. Nekatere 3D-miške brskalnik najde tudi kot igralni krmilnik: layerling jo potem prevzame, takoj ko premakneš pokrovček, brez tega klika. Narobe obrnjeno smer obkljukaj pod gumbom; oba načina si kljukice zapomnita ločeno. Dodatnih gumbov miške program ne uporablja. V Firefoxu in Safariju ali s 3DxWare, gonilnikom podjetja 3Dconnexion, namesto tega obkljukaj {{ui:workspace.spaceMouse3dx}}: 3DxWare tedaj premika pogled v vsakem brskalniku, gumbi miške pa lahko izvajajo ukaze layerlinga, nastavljene v nastavitvah 3DxWare. Pogled ostane vedno vodoraven, zato ga nagibanje pokrovčka v levo ali desno ne premakne.

Več: [Premikanje](chapter:view-and-workplane#premikanje)

### Med premikanjem pogleda se moj osnutek zapre in pokaže se začetna stran. Zakaj?

Miška z nagibnim koleščkom lahko brskalniku pošlje ukaz Nazaj, če kolešček pritisneš nekoliko postrani. Dokler držiš srednji gumb, layerling ukaz Nazaj prezre. Če te nagib ali stranski gumb vseeno vrže ven, odpri nastavitve in pod {{ui:workspace.controls}} izklopi {{ui:workspace.browserBackLeaves}}.

Več: [Premikanje](chapter:view-and-workplane#premikanje)

### Klik na Zgoraj na kocki pogleda zavrti ves moj načrt. Zakaj?

Zgoraj pogled vedno zavrti tako, da je sprednja stran plošče spodaj. Če si prej gledal od zadaj ali od strani, se načrt zato zavrti naokrog. Če želiš, da pogled ostane zavrten, kot je, odpri nastavitve in pod {{ui:workspace.appearance}} vklopi {{ui:workspace.viewCubeKeepsTurn}}: Zgoraj in Spodaj ter tipki [[5]] in [[6]] potem pogledajo naravnost navzdol ali navzgor in obdržijo zasuk, zaokrožen na najbližjo četrtino obrata.

Več: [Videz: pogled](chapter:view-and-workplane#videz-pogled)

### Klik na stranico kocke pogleda zaklene pogled. Kako ga spet prosto vrtim?

Če je vklopljeno {{ui:workspace.viewCubeLocksSideView}} (privzeto ni), klik na stranico kocke pogleda ali tipke [[1]] do [[6]] zadrži pogled ravno na tej strani, dokler ga ne sprostiš z [[Esc]], ključavnico na kocki ali ponovnim klikom na isto stran. Če želiš pogled takoj prosto vrteti, odpri nastavitve in pod {{ui:workspace.appearance}} izklopi {{ui:workspace.viewCubeLocksSideView}}. Velja za vse zasnove v tem brskalniku.

Več: [Videz: pogled](chapter:view-and-workplane#videz-pogled)

### Zakaj dve poravnani ploskvi utripata ali kako vidim, da sta dve ploskvi v isti ravnini?

Odpri nastavitve in pod {{ui:workspace.appearance}} poišči {{ui:workspace.flushFaces}}. Privzeto je nastavljeno na {{ui:workspace.flushFacesHatch}}, kar prepreči utripanje poravnanih ploskev in s poševno šrafuro mirno označi prekrivajoče se ravne ploskve izbranih teles glede na vsa druga vidna telesa (zelo fine mreže z več kot 20.000 trikotniki se preskočijo). Izberi {{ui:workspace.flushFacesCalm}}, če raje delaš z mirnim pogledom brez kakršnihkoli oznak, ali {{ui:workspace.flushFacesFlicker}} za vrnitev prejšnjega utripanja (ki se razlikuje glede na grafično kartico in brskalnik).

Več: [Videz: puščice osi in robne črte](chapter:view-and-workplane#videz-puscice-osi-in-robne-crte)

### Mere ali ročaji prekrivajo moj majhen del. Kako jih skrijem?

[[Q]] skrije mere, [[Shift+Q]] pa ročaje okoli izbora; ista tipka jih vrne. Puščične tipke in vlečenje še naprej delujejo, z držanjem [[V]] pa se za trenutek pokaže vse. Če naj izgine še kaj, na primer mreža ali vodila, uporabi {{ui:detail.title}} v vrstici pogleda.

Več: [Raven podrobnosti](chapter:view-and-workplane#raven-podrobnosti)

### Kako premaknem obliko s smernimi tipkami navpično gor ali dol?

Izberi obliko in pritisni [[Ctrl]]+[[↑]] ali [[Ctrl]]+[[↓]] (na Macu [[Cmd]]), da jo ne glede na pogled dvigneš ali spustiš. Na osnovni plošči gre to naravnost gor in dol; na delovni ravnini, ki si jo položil, pa pravokotno na to delovno ravnino. Smerne tipke brez [[Ctrl]] premikajo obliko po delovni ravnini in sledijo pogledu: [[↑]] vedno premika stran od tebe. Gledano od zgoraj (kocka pogleda zgoraj levo, »Zgoraj«) se natančno ujemajo s smermi na zaslonu.

Več: [Premikanje s tipkovnico](chapter:shapes#premikanje-s-tipkovnico)

### Ali lahko plošče z orodji ali menije premaknem na drugi zaslon?

Ne. Ker layerling teče v brskalniku in ne kot samostojen namizni program, brskalniki ne dovolijo vlečenja plošč izven okna brskalnika na drug zaslon ter omejujejo pojavna in ločena okna, ker se pogosto zlorabljajo — poleg tega jih vsak brskalnik obravnava drugače. Ločitev interaktivnih menijev v lastna okna brskalnika bi prekinila tudi vlečenje oblik na delovno ravnino, odvzela fokus tipkovnice bližnjicam in prinesla napake, odvisne od brskalnika. Za dva zaslona uporabi {{ui:camera.secondView}} v vrstici pogleda, ki odpre drugi 3D-pogled na načrt v lastnem oknu; v glavnem oknu lahko plošče z orodji prosto premikaš ali strneš, da ostane več prostora za delovno ravnino.

Več: [Drugi pogled v lastnem oknu](chapter:view-and-workplane#drugi-pogled-v-lastnem-oknu)

## Umetna inteligenca

### Kako najlažje nastavim umetno inteligenco?

Umetni inteligenci, ki lahko dela na tvojem računalniku, daj naslov `https://github.com/henmedia/layerling` in jo prosi, naj zate nastavi layerling z njegovim strežnikom MCP. Za to potrebuje program, na primer zavihek Code v aplikaciji Claude, Claude Code, Codex, Antigravity ali Grok Build. Za Windows in Mac so v priročniku tudi posamezni koraki.

Več: [Korak za korakom za začetnike](chapter:ai-with-mcp#korak-za-korakom-za-zacetnike)

### Zakaj umetna inteligenca ne pride do layerling.com?

Most med umetno inteligenco in urejevalnikom obstaja samo v kopiji layerlinga, ki teče na tvojem računalniku. Na layerling.com je vedno izklopljen, klepet v brskalniku pa ne more ničesar namestiti. Umetna inteligenca torej potrebuje lokalno zagnan layerling in program, ki zna MCP.

Več: [Nastavitev](chapter:ai-with-mcp#nastavitev)

### Ali je nameščena aplikacija lokalna kopija?

Ne, če si jo namestil z layerling.com: to je še vedno layerling.com v svojem oknu, tudi če se zažene brez interneta. Pri lokalni kopiji na tvojem računalniku teče majhen strežnik in prek njega se umetna inteligenca z urejevalnikom pogovarja po MCP; spletna aplikacija takega strežnika nima. Po hitrem začetku tvoja lastna kopija teče na `http://127.0.0.1:3000/`.

Več: [Nastavitev](chapter:ai-with-mcp#nastavitev)

### Katera umetna inteligenca deluje in koliko stane?

Vsak program, ki zna MCP; priročnik opisuje Claude, Codex, Antigravity in Grok Build. Klepet na spletni strani ali v aplikaciji za telefon ne doseže layerlinga, ker na tvojem računalniku ne more ničesar zagnati. Sam layerling ne stane nič. Koliko stane umetna inteligenca, določa njen ponudnik: zavihek Code v aplikaciji Claude je na primer del plačljivih naročnin Claude.

Več: [Nastavitev](chapter:ai-with-mcp#nastavitev)

### Gemini CLI ne deluje več – kaj zdaj?

Od junija 2026 Google osebnim računom ne dovoli več uporabe Gemini CLI. Namesto njega uporabi Google Antigravity, aplikacijo ali njeno orodje za ukazno vrstico `agy`: veščino layerling najde v mapi projekta sam, strežnik MCP pa vpišeš v njegove globalne nastavitve.

Več: [Antigravity](chapter:ai-with-mcp#antigravity)

### Kako dobi moja lastna kopija posodobitve?

Če jo zaženeš z bližnjico »Start layerling«, ob vsakem zagonu prenese najnovejšo različico, skupaj s strežnikom MCP. Če jo je zagnalo kaj drugega, na primer umetna inteligenca z `npm run dev`, ostane takšna, kot je: od takrat jo zaganjaj z bližnjico ali prosi umetno inteligenco, naj layerling posodobi (`git pull` in `npm install`) in ga znova zažene. Nato znova zaženi tudi odjemalca umetne inteligence, da vidi nova orodja. Dokler layerling še teče, ga bližnjica le znova odpre: najprej zapri okno »layerling server«. Okno, ki ga odpre bližnjica, pove, ali je posodobil ali zakaj je posodobitev preskočil, na primer ker so se datoteke v mapi spremenile. Če želiš obdržati različico in ne posodabljati, ustvari v mapi layerling prazno datoteko z imenom no-update.txt; izbriši jo, da se posodobitve vrnejo. Datoteke zip iz opomb ob izdaji ne potrebuješ.

Več: [Nastavitev](chapter:ai-with-mcp#nastavitev)

### Kateri podatki gredo ponudniku umetne inteligence?

To, kar umetna inteligenca bere: predmeti odprtega načrta in slike pogleda, ki jih posname. To gre ponudniku tvojega programa z umetno inteligenco tako kot vse drugo, kar tja vpišeš. Sam most teče na tvojem računalniku in brez umetne inteligence ga nič ne zapusti.

Več: [Kaj zna umetna inteligenca](chapter:ai-with-mcp#kaj-zna-umetna-inteligenca)

## Pomnilnik, hitrost in zgodovina

### Zakaj layerling z mojo datoteko STL postane počasen?

STL je mreža iz trikotnikov in zelo velika mreža upočasni urejevalnik, zasede veliko pomnilnika in upočasni shranjevanje. layerling to po uvozu pove od 400.000 trikotnikov v eni mreži ali od milijona v celotnem načrtu. Najprej poenostavi mrežo, uvozi samo dele, ki jih potrebuješ, ali del zgradi iz layerlingovih lastnih oblik.

Več: [Velike mreže](chapter:files-and-saving#velike-mreze)

### Zakaj površinske teksture trajajo dolgo ali upočasnijo moj načrt?

{{ui:inspector.surfaceTexture}} razdeli telo v gosto mrežo trikotnikov (do 600.000 trikotnikov), vsak korak zgodovine pa shrani kopijo te mreže v pomnilnik. Teksturo nanesi samo na vidne ploskve z {{ui:inspector.surfaceFacesPick}} (druge ohranijo malo trikotnikov), uporabi večji {{ui:inspector.surfaceSpacing}} ali nižjo {{ui:inspector.surfaceDetail}} in jo dodaj na koncu po rezih in zaokrožitvah. Za tekoč 3D-pogled v nastavitvah vklopi {{ui:workspace.fastMode}}.

Več: [Površinska tekstura](chapter:shapes#povrsinska-tekstura)

### Zakaj v moji zgodovini manjkajo koraki?

Skrajšata jo dve stvari. Nastavitev {{ui:workspace.savedHistory}} ohrani 100 korakov na načrt, dokler je ne spremeniš, starejši pa se zavržejo. Če je načrt prevelik, da bi se shranil s celotno zgodovino, ga layerling shrani s polovico korakov, nato spet s polovico, in ti to pove. Sam načrt se vedno shrani v celoti.

Več: [Shranjena zgodovina](chapter:view-and-workplane#shranjena-zgodovina)

### Kaj naredim, ko je shramba brskalnika polna?

Zavihka ne zapiraj in ga ne nalagaj znova: tvoje najnovejše spremembe so samo v njem. Najprej si shrani kopijo z izvozom v .lyl. Rdeče obvestilo v urejevalniku ima za to gumb {{ui:notice.designNotSavedSaveCopy}}: prenese načrt, kot je zdaj, brez zgodovine, in to deluje tudi, ko je shramba polna. Nato naredi prostor: izbriši korake v pogledu zgodovine, odstrani načrte, ki jih ne potrebuješ več, ali jih varnostno kopiraj in izbriši.

Več: [Vaši projekti, vaša varnostna kopija](chapter:files-and-saving#vasi-projekti-vasa-varnostna-kopija)

### Načrt se ne shrani, čeprav je shramba skoraj prazna. Kaj zdaj?

Brskalnik je pogosto nastavljen, da ob zaprtju izbriše podatke spletnih mest: takrat da layerling.com le okoli 300 MB, čeprav poroča o veliko več prostega prostora, zavrne shranjevanje, ko je ta meja polna, in lahko ob zaprtju vseh oken izbriše tudi tvoje načrte. Najprej si shrani načrte: tega z izvozom v .lyl, ostale z {{ui:dashboard.backupAll}} na začetni strani. Nato spletnim mestom dovoli shranjevanje podatkov v napravo (v Chromu pod `chrome://settings/content/siteData`; to velja tudi za nameščeno aplikacijo). Šele če to ni bil vzrok, v nastavitvah brskalnika izbriši podatke spletnega mesta layerling.com (v Chromu pod `chrome://settings/content/all`), znova odpri layerling in vse vrni z {{ui:dashboard.restoreBackup}}. Če se sporočilo vrne, preveri, koliko prostora je še prostega na disku. Rdeče obvestilo lahko s puščico zgoraj desno skrčiš v majhen trak in ga premakneš za naslovno vrstico.

Več: [Vaši projekti, vaša varnostna kopija](chapter:files-and-saving#vasi-projekti-vasa-varnostna-kopija)

### Kako velik je lahko načrt?

Ene same številke ni; odvisno je od tega, kje je načrt shranjen. V brskalniku mejo določa brskalnik, ne layerling: Chrome in Edge spletnemu mestu dovolita do 60 % diska, običajno veliko gigabajtov za vse načrte skupaj. En načrt, kot .lyl ali shranjen v enem kosu, je lahko stisnjen do 512 MB in razširjen do 1 GB, ena uvožena mreža pa do približno 3,3 milijona trikotnikov. S strežniško shrambo na lastnem strežniku prav tako 512 MB na načrt. Načrt največkrat poveča zgodovina, saj vsak korak obdrži svoje mreže. Majhna vrstica spodaj na sredini okna pokaže, kako blizu temu je tvoj načrt: polni se od zelene prek rumene in oranžne do rdeče, ko pokažeš nanjo, pove velikost zgodovine in kako polna je shramba brskalnika, klik pa odpre korake zgodovine z njihovo velikostjo.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### Moj načrt je prevelik za shranjevanje. Kaj zdaj?

Njegova zgodovina in mreže skupaj zasedejo preveč prostora. Omejitev je 64 MB za podatke projekta kot golo besedilo, preden se zapakira; to ni velikost datoteke na disku, ki je lahko zapakirana do 512 MB. Besedilo se mora v zavihek brskalnika prebrati v enem kosu in pretvoriti v objekte, kar v pomnilniku zasede večkratnik njegove velikosti, zavihek pa dobi le nekaj GB, ne glede na to, koliko pomnilnika RAM ima računalnik. Preden layerling to sporoči, je že poskusil z manj koraki zgodovine. Izbriši zgodovino v pogledu zgodovine, poenostavi najtežje uvožene mreže ali shrani .lyl samo s trenutnim stanjem. Rdeče obvestilo v urejevalniku ima gumb {{ui:historyView.delete}}, zato za to ni treba odpirati pogleda zgodovine. Če sporočilo pravi, da je prevelik en predmet, je ena sama mreža ali uvožena datoteka več, kot lahko vsebuje projektna datoteka: takrat ni v napoto zgodovina in pomaga le poenostaviti to mrežo ali odstraniti predmet.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje) in [Poenostavitev uvožene mreže](chapter:files-and-saving#poenostavitev-uvozene-mreze)

### Brskalniku zmanjkuje pomnilnika. Kaj pomaga?

To se zgodi pri mrežah z milijoni trikotnikov, ko en korak potrebuje več pomnilnika, kot ga dobi zavihek brskalnika. Zmanjšaj število trikotnikov uvoženih mrež z orodjem {{ui:editor.tool.simplify}}, zapri druge zavihke in poskusi znova. Če se to zgodi pri shranjevanju, pomaga tudi krajša zgodovina. Rdeče obvestilo v urejevalniku za to ponuja {{ui:historyView.delete}}.

Več: [Velike mreže](chapter:files-and-saving#velike-mreze)

### Načrt se odpira zelo počasi ali sploh ne. Kaj lahko naredim?

Večinoma je zelo narasla njegova zgodovina korakov za razveljavitev. {{ui:dashboard.openWithoutHistory}} v meniju načrta na začetni strani prebere samo trenutno stanje; prejšnje korake pri tem za vedno izbriše, zato načrt prej varnostno kopiraj, če jih želiš ohraniti. Prejšnja različica iz varnostnih kopij se odpre kot nov načrt.

Več: [Varnostno kopiranje in deljenje](chapter:files-and-saving#varnostno-kopiranje-in-deljenje)

### layerling se zatika. Katere nastavitve pomagajo?

{{ui:workspace.fastMode}} v nastavitvah izklopi sence, robne črte na vseh telesih in vztrajnost kamere ter pogled riše samo v ločljivosti zaslona. Preveri, ali brskalnik uporablja grafično kartico: na strani `chrome://gpu` ali `edge://gpu` bi moralo pri WebGL pisati »Hardware accelerated«. Drug pogost vzrok so velike uvožene mreže.

Več: [Kadar se layerling zdi počasen](chapter:view-and-workplane#kadar-se-layerling-zdi-pocasen)

### Urejevalnik stoji ali dolgo računa. Naj počakam ali naložim znova?

Najprej počakaj. Rezi, skupine in delo z robovi se računajo v ozadju, med tem pa je prikazano {{ui:status.computing}}; dolga opravila, kot je izdolbljenje, se sama ustavijo s sporočilom in ničesar ne spremenijo. Če je bilo treba jedro CAD zagnati znova, to pove sporočilo in strani ni treba nalagati znova. Ponovno nalaganje je varno, ker se vsaka sprememba shrani sama, z eno izjemo: dokler je prikazano rdeče opozorilo {{ui:notice.designNotSavedTitle}}, najprej izvozi .lyl.

Več: [Kadar se layerling zdi počasen](chapter:view-and-workplane#kadar-se-layerling-zdi-pocasen)

### layerling pravi, da se njegov del ni mogel naložiti. Kaj zdaj?

Datoteka programa ni prispela ali pa je njena kopija na tvojem računalniku poškodovana. Tvojih shranjenih načrtov to ne zadeva. Z internetno povezavo se vrni na začetno stran in znova odpri načrt: poškodovano datoteko layerling takrat sam znova prenese s strežnika. Če sporočilo ostane, layerling povsem zapri in ga čez nekaj minut znova zaženi. Zaradi tega ne briši podatkov brskalnika: izbrisali bi se tudi tvoji načrti.

Več: [Posodobitve](chapter:offline-and-install#posodobitve)

### 3D-pogled ostane prazen ali sporočilo pravi, da se ni mogel zagnati. Kaj zdaj?

Brskalnik ni mogel zagnati WebGL, ki riše 3D-pogled. Vzrok je v brskalniku ali gonilniku grafične kartice, ne v tvojem načrtu, in tvoji shranjeni načrti se ne izbrišejo. Zapri druge zavihke s 3D-vsebino in znova zaženi brskalnik, vklopi strojno pospeševanje, dovoli WebGL, če ga blokira nastavitev zasebnosti ali razširitev, ter posodobi brskalnik in gonilnik grafične kartice. Hiter preizkus je drug brskalnik.

Več: [Kadar se layerling zdi počasen](chapter:view-and-workplane#kadar-se-layerling-zdi-pocasen)

## Uvoženi modeli

### Prehajam iz drugega CAD-programa: katere datoteke lahko uvozim in kaj se prenese?

Uvozi STEP, kadar koli ga tvoj CAD-program izvaža: STEP prinese natančno CAD-geometrijo (zaokrožitve, posnetja in ukrivljene ploskve delujejo neposredno), imena delov, barve in sklope kot ugnezdene svežnje. STL, OBJ in 3MF pridejo kot mreže trikotnikov (3MF in OBJ z `.mtl` ali ZIP ohranijo barve, pobarvane ploskve iz rezalnika pa ostanejo pobarvane); na tehničnih mrežah z {{ui:editor.tool.makeExact}} obnoviš natančne ploskve. Za 2D-obrise DXF uvozi zaprte oblike višine 4 mm z ločenimi luknjami in pravimi loki, SVG postane urejevalno 4 mm skicirno telo, slike PNG/JPG pa se prerišejo v skico.

Več: [Uvoz](chapter:files-and-saving#uvoz)

### »Poenostavi mrežo« ali »Naredi natančno«: kaj izbrati?

{{ui:editor.tool.simplify}} ohrani le delež trikotnikov, zato težak model postane lažji; ostane mreža. {{ui:editor.tool.makeExact}} model iz ravnin, valjev, stožcev in krogel znova zgradi kot pravo telo CAD, tako da zaokrožitve in posnetja sledijo čistim robovom, izvoz STEP pa vsebuje prave ploskve. Sprejme do 400.000 trikotnikov; figura ali sken ostane mreža. Pri velikem tehničnem delu: najprej poenostavi z vklopljenim {{ui:simplify.keepEdges}}, nato ga naredi natančnega.

Več: [Poenostavitev uvožene mreže](chapter:files-and-saving#poenostavitev-uvozene-mreze) in [Uvoženo mrežo naredi natančno](chapter:files-and-saving#uvozeno-mrezo-naredi-natancno)

### Moja mreža ima preveč trikotnikov za rezanje. Je to stalna omejitev?

Ne. 250.000 trikotnikov je samo privzeta vrednost za rezanje uvoženih mrež, da počasnejši računalniki ne zamrznejo. Shrani načrt in nato v sporočilu klikni gumb, ki poveča omejitev; po združevanju v skupino takoj združi še enkrat. {{ui:workspace.booleanTriangleLimit}} lahko nastaviš tudi sam v nastavitvah pod {{ui:workspace.appearance}}, do 5 milijonov. Na hitrem računalniku luknja v mreži s 600.000 trikotniki traja nekaj sekund; pri 2 milijonih je to lahko 20 sekund ali več in več GB pomnilnika. Če je to za tvoj računalnik preveč, mrežo najprej zmanjšaj z orodjem {{ui:editor.tool.simplify}}.

Pogosto združevanje sploh ni potrebno: luknjo, ki jo pustiš nezdruženo, izvoz odšteje od vsakega telesa posebej. To je hitreje, večbarvni model, na primer litofanija, pa obdrži svoje barvne plasti, ki bi jih združevanje spojilo v eno telo. Če izvoz še vedno traja dolgo in se telesa samo dotikajo, v oknu za izvoz obkljukaj {{ui:export.keepOverlaps}}.

Več: [Poenostavitev uvožene mreže](chapter:files-and-saving#poenostavitev-uvozene-mreze)

### Zakaj rez ne uspe ali zakaj moja mreža »ni vodotesna«?

Telo je mogoče rezati le, če je njegova površina zaprta. Če ima uvožena mreža vrzeli, layerling pove ime dela in število odprtih robov ter ga izpusti. Majhne luknje zapre sam; večje je treba popraviti v programu, iz katerega model prihaja, ali v orodju za popravljanje mrež. Preverjanje tiska pokaže, katero telo je odprto.

Več: [Preverjanje tiska](chapter:printing#preverjanje-tiska)

### Kako pravilno uvozim SVG?

SVG pride v načrt kot telo iz skice, visoko 4 mm, njegove točke pa lahko spreminjaš v skicirnem načinu. Pred uvozom v oknu za uvoz vpiši širino v milimetrih; brez številke ohrani svojo velikost. Obris, ki se križa sam s seboj, pride z vrzeljo tam, kjer prekriva samega sebe, kot sredina peterokrake zvezde, narisane z eno črto; oblika, ki se ne da zgraditi v telo, je izpuščena in prešteta. Takrat v risarskem programu združi kose, zapri obrise in uvozi znova. Če se obrisi ne dajo zgraditi v natančno telo, pride SVG kot mreža, in urejevalnik to pove: mreža nima nastavitev polnila in ne {{ui:nameTag.makeLayers}}. Besedilo prej v risarskem programu pretvori v poti: črke, ki ostanejo besedilo, se ne preberejo.

Več: [Uvoz](chapter:files-and-saving#uvoz)

### Kako dobim obris ali silhueto večbarvnega SVG?

Večbarvni SVG pride kot eno telo za vsako barvo, zato njegovega polnila ni mogoče nastaviti vsem hkrati. Izberi vse njegove dele in klikni {{ui:camera.sketchFromOutline}} v vrstici pogleda: njihov skupni obris, gledan od zgoraj, postane nova skica, {{ui:sketch.finishSketch}} pa iz nje naredi telo. V njegovih lastnostih {{ui:prop.sketchSilhouette}} izpusti luknje, {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} pa iz njega naredi zunanjo črto. Barvni deli ostanejo, kot so.

Več: [Polnilo in silhueta](chapter:sketches#fill-and-silhouette)

### Kako votel uvožen model naredim poln?

Model, izvožen s steno in praznim notranjim delom, je sestavljen iz dveh površin: zunanje in notranje lupine. Lupini spadata skupaj, zato ju {{ui:inspector.separateParts}} ne loči. V model postavi preprosto obliko, na primer kvader ali kroglo, tako da pokrije ves prazni notranji del in ne štrli iz stene, izberi oboje in klikni {{ui:editor.tool.group}}: model je potem poln.

Več: [Združevanje v skupino](chapter:solids-and-holes#zdruzevanje-v-skupino)

### Ali lahko zgladim mrežo ali premikam posamezne točke?

Ne. layerling je narejen za natančna telesa, zato nima orodja za glajenje ali oblikovanje površine ali za vlečenje posameznih točk. Skenirani model ali figuro pred uvozom zgladite v programu MeshLab ali Blender. Mesto na delu lahko vseeno popravite tukaj: {{ui:editor.tool.deleteFace}} odstrani izboklino ali zaokrožitev s telesa z natančnimi ploskvami, {{ui:faceTool.title}} povleče ravno ploskev navzven ali navznoter, {{ui:editor.tool.hull}} čez dva majhna kvadra, po enega na vsaki strani stopnice, pa stopnico zapolni. Kar štrli, odrežete z obliko, nastavljeno na {{ui:inspector.hole}}.

Več: [Brisanje ploskev](chapter:edges-and-hollowing#brisanje-ploskev) in [Vlečenje ploskve navzven ali navznoter](chapter:select-and-arrange#vlecenje-ploskve-navzven-ali-navznoter)

## Zaokrožitve in posnetja

### Kako zaokrožim vogale kvadra ali plošče?

Za nov del vzemi {{ui:shape.roundedBox}} iz {{ui:library.section.basic}}, ali pa {{ui:shape.box}}, ki to postane takoj, ko ga zaobliš. {{ui:prop.cornerFillet}} v lastnostih ali pika na modelu nastavi polmer štirih navpičnih vogalov, ki ostanejo okrogli, ko spremeniš velikost. {{ui:prop.topBottomFillet}} zaokroži tudi zgornje in spodnje robove; za ravno ploščo ga pusti na 0. Pri telesu, ki že obstaja, ga izberi, klikni {{ui:editor.tool.fillet}}, nato {{ui:edge.verticalEdges}}, nastavi velikost in klikni {{ui:edge.apply}}.

Več: [Posnetje in zaokrožitev robov](chapter:edges-and-hollowing#posnetje-in-zaokrozitev-robov)

### Zakaj zaokrožitve ni mogoče uporabiti?

Večinoma je za to mesto prevelika: segla bi v sosednje ploskve ali pa se rob krivi tesneje, kot je polmer. Pogosto zadošča milimeter ali dva manj, pri ostrih kotih pa zaokrožitev potrebuje več prostora, kot bi sklepal po polmeru. Če robov ni mogoče zaokrožiti skupaj, jih vzemi manj naenkrat; rob, ki je v napoto, je narisan rdeče. {{ui:edge.findLargest}} poišče velikost namesto tebe.

Za zunanje robove obstaja tudi obvoz: izdelaj preprosto obliko z enakim obrisom in merami, na primer škatlo ali kapsulo, ji posnemi ali zaobli robove, jo položi natančno čez svoj del, izberi oba in klikni {{ui:editor.tool.intersect}}. Ostane le tisto, kar imata skupnega, zato tvoj del dobi enake robove. Na ta način je mogoče material le odvzemati.

Več: [Posnetje in zaokrožitev robov](chapter:edges-and-hollowing#posnetje-in-zaokrozitev-robov)

### Zakaj so po spremembi skice moje zaokrožitve izginile?

Če skico z {{ui:inspector.editSketch}} spremeniš, se telo zgradi na novo in ima nove robove. layerling zaokrožitve in posnetja znova nanese na robove, ki ležijo tam, kjer so ležali stari, če ima telo toliko robov kot prej. Z enim vogalom več ali manj se izpustijo, sporočilo pa pove, koliko jih je. Razveljavitev vrne vse.

Več: [Iz tega narediti telo](chapter:sketches#iz-tega-narediti-telo)

### Zakaj nekaterih robov uvoženega modela ne morem izbrati?

STL, OBJ in 3MF prinesejo samo trikotnike, orodja za robove pa delujejo na mrežah do 4.000 trikotnikov. {{ui:editor.tool.makeExact}} tehnični del spremeni v pravo telo CAD, na katerem ima izvrtina en okrogel rob, ki mu zaokrožitev lahko sledi. Datoteka STEP prinese natančno geometrijo že od začetka.

Več: [Uvoženo mrežo naredi natančno](chapter:files-and-saving#uvozeno-mrezo-naredi-natancno)

### Kako posnamem ali zaokrožim odprtine na telesu s površinsko teksturo ali gosto mrežo?

{{ui:inspector.surfaceTexture}} spremeni obliko v gosto trikotniško mrežo nad mejo 4.000 trikotnikov orodij {{ui:editor.tool.chamfer}} in {{ui:editor.tool.fillet}}, {{ui:editor.tool.simplify}} pod 4.000 trikotnikov pa bi uničil drobne utore ali vzorce. Teksturo zato nanesi šele na koncu: razdruži skupino, klikni {{ui:inspector.surfaceRemove}} ([[Alt+X]]), da dobiš gladko natančno obliko nazaj, združi jo z luknjami, uporabi {{ui:editor.tool.chamfer}} ali {{ui:editor.tool.fillet}} na robovih in šele na koncu znova nanesi {{ui:inspector.surfaceTexture}} (pusti {{ui:inspector.surfaceInside}} izklopljeno ali z {{ui:inspector.surfaceFacesPick}} izberi le zunanje stene). Pri uvoženi mreži STL postavi {{ui:shape.cylinder}} kot luknjo poravnano z vrhom odprtine in z višino posnetja, pod {{ui:inspector.taper}} vklopi {{ui:inspector.keepProportions}}, nastavi {{ui:prop.topWidth}} za dvakratnik posnetja širše od {{ui:prop.bottomWidth}} ter združi, da neposredno v mrežo vrežeš 45°-posnetje.

Več: [Površinska tekstura](chapter:shapes#povrsinska-tekstura) in [Posnetje in zaokrožitev robov](chapter:edges-and-hollowing#posnetje-in-zaokrozitev-robov)

## Skupine, luknje in mere

### Zakaj luknje postanejo ovalne, ko raztegnem skupino?

Skupina, ki ji spremeniš velikost, raztegne vse v sebi, kot bi bilo narisano na gumi. V nastavitvah skupine pri {{ui:inspector.groupResize}} izberi {{ui:inspector.groupResizeKeepParts}}: deli, ki segajo čez vso skupino, se raztegnejo, luknje in majhni deli pa ohranijo svojo velikost in razdaljo do bližje strani.

Več: [Spreminjanje velikosti skupine: luknje in majhni deli ostanejo](chapter:solids-and-holes#spreminjanje-velikosti-skupine-luknje-in-majhni-deli-ostanejo)

### Zakaj se moj lastovičji rep poveča, ko ga spremenim v luknjo?

Da vanj zdrsne druga polovica: kot luknja se {{ui:shape.dovetail}} na vsaki strani poveča za vrednost {{ui:prop.dovetailClearance}}, na začetku 0,2 mm. Prikazani širina in dolžina ostaneta takšni kot pri polnem telesu. Enako velja za obliko {{ui:shape.profileBar}}. Če potrebuješ samo trapez, nastavi {{ui:prop.dovetailClearance}} na 0 in luknja bo natanko tako velika kot polno telo. Če je del v skupini, jo odpri z {{ui:group.edit}} in izberi del.

Več: [Lastovičji rep](chapter:threads-and-mechanics#lastovicji-rep)

### Kako pri delitvi obrnem lastovičje repe?

V nastavitvah lastovičjega repa, ne z ravnino: ko je izbrano {{ui:split.connectors.dovetail}}, izklopi {{ui:split.dovetailAutoTurn}} in nastavi {{ui:split.dovetailTurn}}. 0 položi jezičke po dolžini, 90 počez, vmesni kot pa jih zavrti za toliko. {{ui:split.connectorCount}} določa, koliko jezičkov stoji drug ob drugem. Vrtenje celotnega načrta ne pomaga, ker se samodejna smer ravna po rezni ploskvi.

Več: [Rezanje](chapter:solids-and-holes#rezanje)

### Zakaj moj navoj ostane enako velik, ko povečam skupino?

Navoj v plošči ali brez okrogle stene okoli sebe ohrani svojo velikost, da se vijak še vedno prilega. Navoj na steni okroglega telesa, na primer posode ali pokrova, se po premeru poveča skupaj z njim, ko skupino enako povečaš v obeh smereh prečno na os. Njegov korak ostane enak. Obe polovici (posodo in pokrov) povečaj ali zmanjšaj enako, da se bosta še naprej prilegali. Če želiš premer nastaviti sam, odpri skupino ali jo razdruži, izberi navoj in vpiši premer. Z obročem raste tudi navojna luknja, ki je brez lastne izvrtine izrezana neposredno v tanek okrogel obroč.

Več: [Spreminjanje velikosti skupine: luknje in majhni deli ostanejo](chapter:solids-and-holes#spreminjanje-velikosti-skupine-luknje-in-majhni-deli-ostanejo)

### Zakaj je moja navojna luknja manjša od vpisane mere?

Širina, ki je v pogledu prikazana pri navojni luknji, vključuje posnetje pri ustju, to pa je širše od samega navoja. Če tam vpišeš 97,5 mm, je navoj s korakom 2 mm širok približno 95,3 mm, malo pa se spremeni tudi korak. Mero raje vpiši v polje {{ui:prop.diameter}} v plošči z lastnostmi, za luknjo in za ustrezni vijak, v polju {{ui:prop.pitch}} pa obema nastavi enako vrednost. Vrednost {{ui:prop.clearance}} se nato prišteje luknji in jo razširi, nikoli je ne zoži. Merjena med vrhovi navoja je vsaka navojna luknja ožja od svojega premera. Če je luknja na enem koncu ožja kot na drugem, je navoj stožčast, pogosto še od velikosti cevi NPT, ki so ji pozneje spremenili mere. V lastnostih klikni {{ui:inspector.threadMakeStraight}}, pri luknji in pri vijaku. {{ui:prop.clearance}} velja samo za vrsto {{ui:thread.bore}}: {{ui:thread.rod}} kot luknja nima zračnosti. Vrstica pod poljem {{ui:prop.diameter}} pokaže obe širini, {{ui:thread.counterpart}} pa doda ujemajoči se del z zračnostjo vred.

Več: [Navoji za 3D-tisk](chapter:threads-and-mechanics#navoji-za-3d-tisk)

### Zakaj moj valj ostane okrogel, ko vlečem eno stran?

Valj ima en sam premer, zato vsaka ročica spremeni obe strani hkrati, ne glede na to, ali je {{ui:inspector.keepProportions}} vklopljeno. Za oval izberi valj in v njegovih lastnostih klikni {{ui:inspector.makeEllipse}}: postane {{ui:shape.ellipse}}, isto telo, ki mu nato dolžino in širino nastaviš posebej. Valja s posnetjem, zaokrožitvijo ali steno, ovitega, prirezanega ali združenega v skupino ter takega, ki je že spremenjen v mrežo, ni mogoče tako spremeniti; zanje že na začetku vzemi {{ui:shape.ellipse}}.

Več: [Nastavitve oblike](chapter:shapes#nastavitve-oblike)

### Velikost mojega dela se spremeni, ko zavrtim kolesce miške. Kako to preprečim?

Ko klikneš v številsko polje, kolesce miške spreminja število, dokler je kazalec nad poljem, s [[Ctrl]] v majhnih korakih. Po vnosu klikni prazno mesto in polje se ne odziva več. Za trajno zaščito velikosti izberi del in klikni ščit na vrhu nastavitev ({{ui:contextMenu.lockShape}}) ali pritisni [[Ctrl]]+[[Shift]]+[[L]]: del lahko še vedno premikaš, vrtiš in združuješ v skupine, velikost pa ohrani. Isti klik ali ista bližnjica ga odklene. Držanje tipke [[Ctrl]] (ali [[Cmd]] na Macu) med vrtenjem kolesca miške nikjer v urejevalniku ne poveča ali pomanjša strani brskalnika; za povečavo same strani uporabi [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] in [[Ctrl]]+[[0]].

Več: [Izbiranje](chapter:select-and-arrange#selecting)

### Zakaj združevanje v skupino ne uspe ali zakaj ima rezultat vrzeli?

Bodisi kateri od delov ni zaprt, kar sporočilo imenuje, bodisi se dva dela skoraj srečata, a se v resnici ne dotikata. Razdruži skupino, dele natančno poravnaj ali nekoliko spremeni velikost ali položaj in jih znova združi. Zelo goste mreže nad mejo za rezanje uvoženih mrež se sploh ne spojijo.

Več: [Združevanje v skupino](chapter:solids-and-holes#zdruzevanje-v-skupino)

### Zakaj je pri združevanju v skupino izginil del?

V skupini luknje izrežejo vsako polno telo v njej, ki se ga dotikajo. Del, ki sodi v luknjo, na primer puša v izvrtino, se prav tako izreže, če vse združiš v enem koraku. Skupino znova razdruži s [[Ctrl]]+[[Shift]]+[[G]], najprej združi telo z njegovimi luknjami, nato izberi to skupino skupaj z delom in združi še enkrat. Luknje prve skupine potem režejo samo to, kar je v njej.

Več: [Združevanje v skupino](chapter:solids-and-holes#zdruzevanje-v-skupino)

### Zakaj ne morem razdružiti skupine?

Skupina ali sveženj je zaklenjen ali pa je zaklenjena njegova oblika (ključavnica ali ščit na vrhu nastavitev sveti, ob ročicah pa je ključavnica). Odkleni ga s [[Ctrl]]+[[L]] (ali [[Ctrl]]+[[Shift]]+[[L]] za zaklep oblike) oziroma klikni ključavnico ali ščit v nastavitvah ali na seznamu objektov; nato {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) in {{ui:inspector.separateParts}} spet delujeta.

Če je deljenje, skaliranje ali urejanje skupine zavrnjeno s sporočilom, ki navaja ime dela v njej, ima ta del zaklenjeno obliko (njegov ščit se prikaže, ko skupino razširiš na seznamu objektov). Izberi skupino in pritisni [[Ctrl]]+[[Shift]]+[[L]] ali klikni njen ščit, da hkrati odkleneš skupino in vse dele z zaklenjeno obliko v njej.

Več: [Združevanje v skupino](chapter:solids-and-holes#zdruzevanje-v-skupino)

### Kako spremenim en del znotraj skupine?

Izberi skupino in pritisni [[E]] ali jo dvoklikni. Deli takrat ležijo ločeno in jih lahko spreminjaš; ko končaš, se skupina zgradi znova. Zaokrožitve in posnetja, ki so bila na celi skupini, se pri ponovni gradnji izgubijo.

Več: [Urejanje skupine](chapter:solids-and-holes#urejanje-skupine)

### Ali lahko povežem kopije, da sprememba ene spremeni vse?

Ne, in to je namerno. V layerlingu delaš neposredno s telesi: kar vidiš, to imaš, in sprememba enega dela nikoli na skrivaj ne spremeni drugega. layerling ni parametrični program CAD in to tudi noče postati. Povezave med deli bi odprle vprašanja v skoraj vsakem orodju (luknje v skupinah, zrcaljenje, zaokrožitev le ene kopije, izvoz), otežile bi uporabo layerlinga, zlasti za začetnike, njihova izdelava in vzdrževanje pa bi zahtevala ogromno dela. Če želiš spremeniti veliko kopij hkrati, izberi vse: mera, ki jo vpišeš v njihove nastavitve, velja za vsako od njih, in vsaka ostane, kjer je.

Več: [Sprememba več delov naenkrat](chapter:select-and-arrange#sprememba-vec-delov-naenkrat)

### Zakaj zaščitno območje ne deluje, ko spreminjam velikost dela z ročaji?

Zaščitno območje deluje samo z ukazi, ki del okoli njega povečajo ali deformirajo: {{ui:scalePercent.title}} (z desnim klikom na del), raztegovanje in {{ui:inspector.deformKeepingZones}} za zoženje, zasuk ali nagib. Če povlečeš ročaj ali vtipkaš velikost, layerling kot vedno poveča celoten del in območje nima učinka. Preveri tudi, ali območje prekriva del in ali je v lastnostih območja označeno {{ui:inspector.keepShapeZone}}.

Več: [Povečava v odstotkih](chapter:select-and-arrange#povecava-v-odstotkih)

### Kako dobim nazaj en del iz prejšnjega stanja?

Odpri pogled zgodovine, premakni drsnik na stanje, v katerem je del še bil, klikni del in izberi {{ui:historyView.bringBack}}. V trenutnem načrtu se pojavi kopija, takšna, kot je bila, in tam, kjer je bila, s časom v imenu.

Več: [Pogled nazaj: pogled zgodovine](chapter:select-and-arrange#pogled-nazaj-pogled-zgodovine)

### Kako zapolnim luknjo, ki je ne potrebujem več?

Če je luknja še del skupine, jo razdruži z {{ui:editor.tool.ungroup}}, izbriši telo, ki dela luknjo, in preostanek spet združi. Če pripada samemu telesu, izberi telo, klikni {{ui:editor.tool.deleteFace}}, drži [[Shift]] in klikni v luknjo, da se izbere vsa njena stena, nato pritisni [[Del]]: okoliške ploskve zaprejo vrzel. Pri oglati luknji klikni vsako steno, pri luknji z dnom pa tudi dno. Uvožena datoteka STL, OBJ ali 3MF najprej potrebuje {{ui:editor.tool.makeExact}}. Če layerling pove, da se vrzel ne da zapreti, vstavi v luknjo lastno telo in obe združi.

Več: [Brisanje ploskev](chapter:edges-and-hollowing#brisanje-ploskev)

### Kako postavim luknjo na sredino trikotnika?

{{ui:editor.tool.align}} že centrira tristrani {{ui:shape.polygon}} na njegovo naravno geometrijsko središče — točko, ki je enako oddaljena od vseh treh oglišč in kamor sodi gred ali vijak. Luknjo centriraj z {{ui:editor.tool.align}} od leve proti desni in od spredaj nazaj, pa bo sedela natanko na sredini brez dodatnega premika. Vse tri stranice oblike {{ui:shape.polygon}} so enake, ko je {{ui:prop.length}} enaka {{ui:prop.width}}, pomnoženi z 0,866: pri širini 30 mm je dolžina 25,98 mm.

Več: [Postavljanje in nastavljanje oblik](chapter:shapes#dodaj-obliko)

### Zakaj so črte moje skice tanke in črtkane in zakaj iz njih ne nastane telo?

V skupini {{ui:sketch.group.draw}} je vklopljeno {{ui:sketch.construction}}: nove črte so takrat pomožne, narisane tanko in črtkano, in nikoli niso del telesa. Izklopi to z gumbom ali s tipko [[6]] (dokler ne rišeš črte). Že narisana črta spet postane navadna, ko jo klikneš in izbereš {{ui:sketch.makeSolid}}; za več črt jih najprej obkroži z okvirjem z orodjem {{ui:sketch.select}}. Nato zapri obris in klikni {{ui:sketch.finishSketch}}.

Več: [Pomožne črte](chapter:sketches#pomozne-crte)

### Kako visoko je telo iz skice in kako to spremenim?

Nastavi {{ui:sketch.extrudeHeight}} neposredno v zgornji vrstici skice (privzeto 10 mm), preden klikneš {{ui:sketch.finishSketch}}. Kasneje lahko telo tudi izbereš in v njegovih lastnostih spremeniš {{ui:prop.height}}, kot pri vsaki drugi obliki.

Več: [Iz tega narediti telo](chapter:sketches#iz-tega-narediti-telo)

### Kako naredim rob okoli imena, kot zamik v LightBurnu?

Izberi besedilo in na vrhu njegovih nastavitev klikni {{ui:nameTag.makeLayers}}: črke ostanejo zgoraj, pod njimi pa so širše plasti v svojih barvah. Nastavi, koliko vsaka plast sega čez črke, plasti odstrani z **–**, za podlago brez odprtin označi {{ui:nameTag.noHoles}} in po potrebi dodaj {{ui:nameTag.keyring}}. Pri drugih telesih {{ui:editor.tool.offset}} z označeno možnostjo {{ui:offset.sideways}} poveča samo obris, višina pa ostane.

Več: [Plasti in napisi z imenom](chapter:text#plasti-in-napisi-z-imenom)

### Kako dobim enake razmike med deli?

Izberi tri ali več delov, pritisni [[L]] ({{ui:editor.tool.align}}) in ob srednji piki na eni od črt klikni širšo piko s črtico na vsaki strani. Razmik med sosednjimi robovi je potem povsod enak, tudi če so deli različno veliki; prvi in zadnji ostaneta na mestu. Če je izbran tudi ploski kvader, na katerem stojijo, in je v tej smeri daljši od vseh, je enak tudi odmik od njegovih robov. Če želiš en del ponoviti z razmikom, ki ga vtipkaš, uporabi {{ui:editor.tool.array}}.

Več: [Enaki razmiki](chapter:select-and-arrange#enaki-razmiki)

### Kako naredim dno izdolbenega telesa debelejše od njegovih sten?

V oknu {{ui:editor.tool.hollow}} vklopi {{ui:shell.floorOwn}} in nastavi {{ui:shell.floorThickness}}, na primer 4 mm pod 2 mm debelimi stenami. Če je telo že izdolbljeno, ga izberi in odpri {{ui:faceTool.title}} v skupini {{ui:editor.section.mirrorPattern}}, klikni na notranjo stran dna, izberi {{ui:faceTool.direction.out}}, pusti {{ui:faceTool.inset}} pri 0 in nastavi {{ui:faceTool.depth}} na dodatno debelino, na primer 2 mm za 4 mm debelo dno pod 2 mm debelimi stenami. Nato klikni {{ui:faceTool.apply}}. Zunanje mere ostanejo take, kot so.

Več: [Vlečenje ploskve navzven ali navznoter](chapter:select-and-arrange#vlecenje-ploskve-navzven-ali-navznoter)

### Kako naredim vložek s predalčki za predal?

Dodaj škatlo, ki je nekoliko manjša od notranjosti predala, klikni {{ui:editor.tool.hollow}} in pusti odprto samo stran {{ui:shell.side.top}}. Razpri {{ui:shell.extras}} in vklopi {{ui:shell.dividers}}: z {{ui:shell.dividersGrid}} nastaviš, koliko jih gre počez in po dolgem, z {{ui:shell.dividersManual}} vsako steno postaviš sam, zato so predelki lahko različno veliki. Nato klikni {{ui:shell.apply}}. Če želiš predelne stene pozneje spremeniti, znova odpri {{ui:editor.tool.hollow}} na tej škatli.

Če začneš z zunanjo škatlo, obkljukaj {{ui:shell.insert}}: predelne stene postanejo ločen pladenj, ki se prilega noter. Predal z odprto stranico dobi le prost pladenj brez predelnih sten, zato za razdeljen predal vložek natisni kot samostojen del in ga vstavi.

Več: [Izdolbljenje teles](chapter:edges-and-hollowing#izdolbljenje-teles)

### Zakaj so kopije krožnega polja tako daleč narazen?

Krožno polje vrti kopije okoli središča, razdalja dela do tega središča pa je polmer. Če ne nastaviš vrtišča, je središče sredina plošče. Del, ki stoji stran od sredine, zato dobi velik krog. Za tesen obroč nastavi {{ui:array.centerX}} in {{ui:array.centerY}} polja na točko ob delu, ki je od njega oddaljena toliko, kolikor naj meri polmer obroča, ali pa pred odpiranjem polja z {{ui:editor.tool.rotationPivot}} klikni ploskev blizu te točke.

Več: [Polja: vrsta in krog](chapter:select-and-arrange#polja-vrsta-in-krog)

### Kako razdelim del na več kot dva kosa?

Izberi del, odpri {{ui:split.title}}, ostani na {{ui:split.modeSplit}} in nastavi {{ui:split.pieces}} na število od 2 do 10. Vsi rezi nastanejo naenkrat v enakih razmikih in vsak dobi nastavljene spojke. Če je del prevelik za tvoj tiskalnik, namesto tega izberi {{ui:split.modeFit}}: ta reže v X, Y in Z hkrati, v čim manj kosov, ki gredo na ploščo.

Pri več kot dveh kosih vsakega reza ne moreš postaviti ročno. Za reze na lastnih mestih pusti {{ui:split.pieces}} na 2 in razdeli, nato izberi kos, ki ga želiš še naprej rezati, in ga razdeli na naslednjem mestu.

Več: [Rezanje](chapter:solids-and-holes#rezanje)

### Kako razdelim samo del modela, na primer stene hiše brez strehe?

{{ui:split.title}} reže samo tisto, kar je izbrano, ravnina pa gre vedno skozi celoto. Če je streha samostojen predmet, izberi samo stene in jih razdeli; streha ostane cela. Če sta oba v skupini, najprej klikni {{ui:editor.tool.ungroup}}.

Če je hiša eno samo telo, najprej odreži streho: nastavi {{ui:split.orientation}} na **Z**, premakni ravnino tik pod streho in razdeli. Nato izberi samo spodnji del in ga razdeli, kjer želiš. Za drugi rez prečno na prvega izberi obe polovici.

Če želiš rezati le na enem mestu, na primer odrezati prst figuri, uporabi obliko {{ui:shape.box}} kot rezalno orodje. Dodaj jo, nastavi na {{ui:inspector.hole}}, nato jo postavi in zavrti tako, da pokrije vse za rezom in nič drugega: njena ploskev je rezalna ravnina. Izberi model in obliko {{ui:shape.box}} ter klikni {{ui:editor.tool.group}}. Če naj odrezani kos ostane samostojen del, pusti obliko {{ui:shape.box}} kot {{ui:inspector.solid}}, izberi oba, klikni {{ui:editor.tool.cutOut}} z modelom kot {{ui:cutOut.host}}, vklopi {{ui:cutOut.keepBoth}} in nastavi {{ui:cutOut.clearance}} na 0.

Več: [Rezanje](chapter:solids-and-holes#rezanje)

### Kako izberem, katera polovica pri rezanju dobi čepe?

Pri {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} in {{ui:split.connectors.snaps}} stojijo čepi, rob, pero ali rebra vedno na polovici za puščico rezalne ravnine (minus polovici), luknje, poglobitev, utor ali reža pa so v polovici, kamor kaže puščica (plus polovici). Klikni {{ui:split.swapSides}} v oknu {{ui:split.title}}, da ravnino na mestu obrneš za 180° — polovici zamenjata vlogi brez premika reza. Lastovičji rep ju pri rezu zamenja sam, kadar ima polovica z minusom prostor za več njegovih utorov kot polovica s plusom, na primer pri delu, odebeljenem le na eni strani reza; tako vsak rez obdrži svoje jezike.

Več: [Rezanje](chapter:solids-and-holes#rezanje)

### Kako naredim lijak ali votel stožec?

Vzemi {{ui:shape.loft}} iz knjižnice oblik (v {{ui:library.section.vessels}}). Oba obrisa nastavi na {{ui:loft.round}}, dnu in vrhu daj vsakemu svojo širino in dolžino (tvoja dva premera), nastavi višino in {{ui:prop.loftWall}}, na primer 3 mm: telo postane cev, odprta na obeh koncih. {{ui:prop.loftTopWall}} da vrhu svojo steno, zamik in nagib vrha ga nagneta vstran, kot pri izlivu, {{ui:prop.loftSegments}} pa določa, kako okrogel bo.

Več: [Prehod](chapter:threads-and-mechanics#prehod)

### Kako dobim Voronojev vzorec na poljubno telo?

Izberi telo, klikni {{ui:editor.tool.hollow}}, smer pusti na {{ui:shell.direction.inward}} in vklopi {{ui:shell.openWall}}: Voronojeve celice se izrežejo skozi celotno steno. {{ui:shell.openWallCell}} in {{ui:shell.openWallWeb}} določata, kako droben je vzorec. Če celic ni mogoče izrezati, na primer pri majhnem ali ploščatem telesu, jih zmanjšaj. {{ui:shape.vase}} in {{ui:shape.egg}}, ki se odpira, imata isto stikalo v svojih nastavitvah.

Če naj bo vzorec samo na površini, uporabi {{ui:inspector.surfaceTexture}} z vzorcem {{ui:surfaceTexture.cells}}. Za ravno ploščo s celicami uporabi {{ui:shape.patties}} z vzorcem {{ui:patties.pattern.cells}}; ko je {{ui:prop.pattiesMode}} nastavljen na {{ui:patties.mode.pieces}}, oblika pa na {{ui:inspector.hole}}, po združevanju izrežejo celice v drugo telo.

Več: [Izdolbljenje teles](chapter:edges-and-hollowing#izdolbljenje-teles)

### Kako dobim Voronojev vzorec na jajce, ki se odpira?

Postavi {{ui:shape.egg}}, pod {{ui:prop.eggParts}} izberi polovici s tečajem, navojem, natikanjem, zaskokom ali razbiti lupini in v nastavitvah jajca neposredno vklopi {{ui:shell.openWall}} — orodje {{ui:editor.tool.hollow}} ni potrebno, saj sta polovici že votli. Obroč stika, spoj, členki tečaja, jeziček, ravno dno in luknja za vrvico ostanejo polni, {{ui:shell.openWallSupportFree}} pa poskrbi za tisk brez podpor.

Več: [Jajce](chapter:shapes#jajce)

### Kako spremenim besedilo, potem ko sem ga ovil okoli valja?

Pri ovijanju se besedilo spremeni v mrežo: njegove nastavitve besedila izginejo in ga ni več mogoče urejati. Ovijanje razveljavi z {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), spremeni ploščato besedilo in ga znova ovij z istim premerom; pogled zgodovine omogoča pogled še dlje nazaj. Za vsak primer pred ovijanjem podvoji ploščato besedilo in skrij kopijo: tako se vedno lahko vrneš k njemu.

Več: [Ovijanje okoli valja](chapter:shapes#ovijanje-okoli-valja)

### Ne najdem več enega dela. Kje je?

Verjetno leži daleč ob plošči. Odpri seznam objektov ({{ui:editor.tool.showOutliner}} ali [[Ctrl]]+[[Shift]]+[[O]]), klikni del in pritisni [[F]]: pogled se premakne do njega, ne glede na to, kako daleč je. Na ploščo ga vrneš tako, da v njegovih nastavitvah v razdelku {{ui:inspector.position}} pri {{ui:prop.positionX}} in {{ui:prop.positionY}} vpišeš 0. Če je oko ob imenu prečrtano, je del samo skrit; s klikom na oko se spet pokaže.

Več: [Seznam objektov](chapter:select-and-arrange#the-object-list)

### Kako v polje za mero vnesem enoto ali odstotek?

Vsako polje za dolžino sprejme enoto za številom (`mm`, `cm`, `m`, `in` ali `"`, `ft` ali `'`, `stud`) in jo pretvori v enoto polja – vključno s palčnimi ulomki (`1 5/8 in`), več enotami (`1 ft 2 in`) in vsotami (`1 in + 3 mm`). Pri širini, dolžini, višini in premeru odstotek velja od trenutne vrednosti: `50%` jo prepolovi, `110%` doda desetino, deluje tudi `(40+10)%`. Vsota z znakom za odstotek, kot je `10+10%`, ostane neupoštevana, ker lahko pomeni 10,1 ali 11 – namesto tega vnesi `110%` ali `10*1.1`.

Več: [Oblike](chapter:shapes#nastavitve-oblike)

### Kako postavim besedilo ali del na drug del?

Izberi ga in pritisni [[C]] ali ga klikni z desno tipko in izberi {{ui:contextMenu.carry}}. Nato sledi kazalcu miške in se uleže na ploskev pod njim, tudi na dno škatle ali na poševno ploskev, kot Cruise v Tinkercadu. Klik ga odloži, [[Esc]] ga pusti, kjer je bil. {{ui:editor.tool.layFlat}} naredi nekaj drugega: del obrne tako, da ploskev, ki jo klikneš, leži na delovni ravnini.

Več: [Polaganje na ploskev](chapter:select-and-arrange#polaganje-na-ploskev)

### Kako vstavim besedilo poravnano v drug del?

Besedilo postavi tako, da sega v del tako globoko, kot naj bo vstavljeno, njegova zgornja ploskev pa naj bo poravnana s površino. Izberi besedilo in del, klikni {{ui:editor.tool.cutOut}}, pusti {{ui:cutOut.clearance}} na 0 in klikni {{ui:cutOut.apply}}: del dobi žep v obliki črk, besedilo pa ostane v njem poravnano s površino kot samostojno telo, ki mu lahko daš drugo barvo ali ga natisneš z drugim filamentom. Logotip ali katero koli drugo polno telo deluje enako.

Več: [Izrezovanje enega telesa iz drugega](chapter:solids-and-holes#izrezovanje-enega-telesa-iz-drugega)

### Ali obstaja seznam vseh oblik in njihovih nastavitev?

Da. [Katalog oblik (PDF)](https://layerling.com/downloads/layerling-shapes-sl.pdf) navaja vsako obliko iz knjižnice z vsemi nastavitvami: začetno vrednost, razpon in učinek. Ob vsaki izdaji nastane na novo.

Več: [Vse oblike na en pogled](chapter:shapes#vse-oblike-na-en-pogled)

### Kako vdelam logotip v del do določene globine?

Postavi logotip, na primer skico ali uvožen SVG, pred ploskev, v katero naj gre, na primer nad pokrov; telesi se ne rabita dotikati. Najprej izberi logotip, nato del in klikni {{ui:editor.tool.punch}}. Izberi {{ui:punch.depthLimit}}, nastavi {{ui:punch.depth}}, na primer 1 mm, in klikni {{ui:punch.apply}}: del dobi žep z ravnim dnom v obliki logotipa. Logotip ostane, kjer je; izbriši ga ali skrij, če ga ne potrebuješ več. Če naj v žepu leži kos druge barve, nastavi {{ui:punch.clearance}}, da se prilega.

Več: [Izsekovanje obrisa skozi telo](chapter:solids-and-holes#izsekovanje-obrisa-skozi-telo)

### Kako zgradim trup ladje ali letala iz njegovih prerezov?

Nariši vsak prerez (rebro) kot samostojno skico ali ga uvozi kot SVG, vsakega z enim obrisom. Zloži jih plosko drugega nad drugega, vsakega na višino, na kateri stoji vzdolž trupa, izberi vse, do dvanajst, in klikni {{ui:editor.tool.loftSketches}}. Možnost {{ui:inspector.loftSmooth}} v nastavitvah vodi stene v eni krivulji skozi vse prereze. Nato obrni končano telo, da položiš trup. Če boš pozneje želel spremeniti prerez, odpri telo z {{ui:group.edit}}.

Več: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#presek)

### Kako iz slike naredim sestavljanko?

Položi sliko kot referenčno sliko čez ravno ploščo in na njeni kartici klikni {{ui:referenceImage.paint}}. Nato izberi ploščo in klikni {{ui:editor.tool.jigsaw}}. Barve ostanejo na koščkih; za več barv izvozi kot 3MF.

Več: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#sestavljanka)

### Ali lahko natisnem knjižnico oblik?

Da. Razdelek [Vse oblike na en pogled](chapter:shapes#vse-oblike-na-en-pogled) prikazuje vse oblike iz knjižnice v njihovih razdelkih s sliko in imenom. Gumb nad njim natisne pregled samostojno ali ga shrani kot PDF, s črto pod vsako obliko za lastne opombe.

Več: [Vse oblike na en pogled](chapter:shapes#vse-oblike-na-en-pogled)

### Kako dosežem, da sta dva privita dela ob zategnitvi poravnana?

Oba dela postavi na delovno ravnino natanko tako, kot morata stati, ko sta tesno privita, z poravnanima oznakama in čelnima ploskvama v stiku. Izberi oba dela in zaženi {{ui:inspector.matchThreads}} iz okna lastnosti, priročnega menija ali iskanja ukazov: layerling prilagodi {{ui:prop.threadStartAngle}} enega navoja tako, da se nosilni boki ob pobrani zračnosti lepo dotikajo. Po kratkem poskusnem tisku po potrebi natančno popravi {{ui:prop.threadStartAngle}} za preostale stopinje, če natisnjene ploskve ali slonja noga rahlo premaknejo naslon.

Več: [Navoji za 3D-tisk](chapter:threads-and-mechanics#navoji-za-3d-tisk)

## Tiskanje in izvoz

### STL, 3MF, OBJ ali STEP: kaj izbrati?

Za tiskalnik 3MF ali STL. 3MF ohrani vsako telo kot del z imenom in barvo; STL je ena mreža v eni barvi. Tudi OBJ prenese barve. STEP je za druge programe CAD: vsebuje natančno geometrijo z zaokrožitvami in posnetji.

Več: [Izvoz](chapter:files-and-saving#izvoz)

### Zakaj je moj STL desetkrat prevelik ali premajhen?

Datoteka STL nima enote, samo številke. layerling jih zapiše v milimetrih. Program, ki jih bere kot centimetre, pokaže model desetkrat prevelik. Ob uvozu vanj izberi milimetre ali izvozi 3MF, ki navede enoto. Če je prevelik tudi 3MF, preveri enoto v layerlingu: pri {{ui:scale.centimeters}} v {{ui:workspace.title}} pomeni 10 torej 100 mm. Če program prebere števila kot palce, je model 25,4-krat prevelik: del, visok 3,5 palca (88,9 mm), pride kot približno 90 palcev. Tudi tam izberi milimetre.

Več: [Izvoz](chapter:files-and-saving#izvoz)

### Moj 3MF se v rezalniku odpre na eni plošči. Kako dobim ploščo za vsak kos?

3MF iz layerlinga nima lastnih plošč: Bambu Studio in OrcaSlicer plošče iz 3MF prebereta le skupaj z nastavitvami projekta, te pa bi zamenjale tvoje profile tiskalnika, filamenta in procesa, zato jih izvoz izpusti. Po odprtju datoteke v rezalniku pritisni **Arrange** (A): kosi, ki zasedejo večino podlage, gredo po eden na ploščo. Ali pa pri izvozu pod {{ui:export.plates}} izberi {{ui:export.platesEach}}: dobiš ZIP z enim 3MF na ploščo, ali pa z {{ui:export.saveToShared}} posamezne datoteke v mapi na strežniku.

Več: [Izvoz](chapter:files-and-saving#izvoz)

### Ali lahko oblikujem nekaj večjega od plošče svojega tiskalnika?

Da: v oknu {{ui:workspace.title}} pod {{ui:workspace.workplane}} seznam {{ui:workspace.size}} sega do 2000 × 2000 mm, v polji {{ui:workspace.width}} in {{ui:workspace.length}} pa lahko vpišeš do 5000 mm. Za tiskanje najprej naredi kopijo z ukazom {{ui:dashboard.openCopy}} v meniju načrta na začetni strani, ker naslednji koraki dele razmaknejo. V kopiji na istem mestu pod {{ui:workspace.printer}} izberi svoj tiskalnik: vsaka tiskalna plošča je potem velika kot njegova. Del, ki je zanjo prevelik, izberi in razreži z načinom {{ui:split.modeFit}} v orodju {{ui:editor.tool.split}}. Nato brez izbora klikni {{ui:editor.tool.buildPlates}} in v vrstici {{ui:plates.arrange}}; kar ne gre na ploščo, ostane na mestu, [[D]] pa spusti izbrane dele, ki visijo v zraku.

Več: [Tiskalne plošče](chapter:view-and-workplane#tiskalne-plosce)

### Kako spravim svoje barve v rezalnik?

Izvozi 3MF. Vsako telo ohrani svojo barvo, telo, pobarvano z več barvami, pa ima barve na svojih ploskvah. Bambu Studio in OrcaSlicer ob odpiranju vprašata, kako se barve ujemajo s tvojimi filamenti. Vsako telo pride s filamentom svoje barve, ki ga lahko v rezalniku spremeniš; telo z več barvami ima ploskve pobarvane še z njihovimi filamenti, tako da te barve prevzamejo tudi OrcaSlicer in rezalniki, zgrajeni na njem. Okno za izvoz pokaže barve pod {{ui:export.colors.title}}, oštevilčene v vrstnem redu, v katerem jih rezalnik spremeni v filamente 1, 2, 3 …: če pridejo barve v tisku zamenjane, poglej, kateri filament je dobila katera številka. Dve skoraj enaki barvi sta kljub temu dva filamenta; {{ui:export.colors.merge}} ju združi v eno.
Kateri koli drugi dve barvi združiš pod {{ui:export.colors.combine}}: izberi barvo, ki izgine, in tisto, v katero se spremeni. Tako izgine tudi barva, ki si jo skoraj povsod prebarval, a so njeni zadnji ostanki še vedno postali svoj filament.
Uvažaš 3MF v projekt Bambu Studia, ki je že odprt? Potem Bambu Studio obdrži filamente projekta in pobarvane ploskve barva s številkami iz datoteke: roza, ki je v datoteki filament 2, pride na filament 2 projekta. Zato v oknu za izvoz za vsako barvo izberi številko filamenta, na katerem je v tvojem tiskalniku. Model si te številke zapomni; številka, ki je nima nobena barva, postane v datoteki neuporabljen filament, {{ui:export.colors.renumber}} pa barve vrne v njihov vrstni red.

Če tvoj rezalnik, na primer Creality Print, ne prevzame barv ločenih teles, izberi vse dele, klikni {{ui:editor.tool.group}}, vklopi {{ui:inspector.multicolor}} ([[Shift+M]]) in znova izvozi v 3MF. Če so ploske barvne plasti ena na drugi, jih raje pusti kot ločena telesa ali sveženj: pri skupini lahko barva v rezalniku prodre v plasti pod njimi. STL nikoli ne vsebuje barv; PrusaSlicer 2.9 bere pobarvane barve 3MF (do 15), medtem ko Cura barve 3MF prezre in potrebuje menjavo barve po višini sloja ali ločene datoteke za vsako barvo.

Več: [Barvanje v več barvah](chapter:shapes#barvanje-v-vec-barvah)

### Kako natisnem dva materiala, na primer TPU in PETG, da držita skupaj?

V rezalniku vklopi **beam interlocking** (prepletanje z gredami): kjer se filamenta stikata, natisne grede enega v drugega in vsakih nekaj plasti zamenja njihovo smer. Imajo ga OrcaSlicer, Bambu Studio in PrusaSlicer 2.9; privzeto je izklopljen. Iz layerlinga za to potrebuješ dve telesi, ki se stikata brez reže: razdeli del z orodjem {{ui:editor.tool.split}}, pri čemer je {{ui:split.connectors}} nastavljeno na {{ui:split.connectors.none}}, daj vsaki polovici svojo barvo in izvozi 3MF. V rezalniku naj obe ostaneta dela enega predmeta. Če naj ju drži tudi sam model, raje izberi {{ui:split.connectors.dovetail}}, nastavi {{ui:split.connectorClearance}} na 0 in izklopi {{ui:split.dovetailChamfers}}. Najprej natisni majhen preizkusni kos, saj vsi pari materialov ne držijo enako dobro.

Več: [Rezanje](chapter:solids-and-holes#rezanje)

### Moji deli se ne prilegajo drug v drugega. Koliko zračnosti potrebujejo?

Običajno od 0,2 do 0,4 mm, odvisno od tiskalnika. Izmeri jo preizkus ujemanja: natisni majhno ploščo s sedmimi luknjami, poišči najtesnejšo luknjo, v kateri se zatič še vrti, in to vrednost vpiši kot zračnost svojega tiskalnika. Novi pokrovi, lastovičji repi in navoji potem izhajajo iz nje. Če sta dela v načrtu že drug v drugem, klikni par na seznamu {{ui:editor.tool.clearance}} in nato {{ui:fitPiece.make}}: izreže se le mesto, ki se mora prilegati, kot dva majhna kosa, ki ju natisneš najprej.

Več: [Zračnost tvojega tiskalnika: preizkus ujemanja](chapter:printing#zracnost-tvojega-tiskalnika-preizkus-ujemanja)

### Moji gradniki držijo pretesno ali preohlapno. Kako najdem pravi ujem?

Izberi gradnik in v njegovih nastavitvah klikni {{ui:workspace.fitTestMake}}. Na ploščo se postavi dvanajst majhnih gradnikov, vsak z drugim ujemom in njegovo številko spredaj. Natisni jih in preizkusi na gradnikih, ki jih imaš. Številko tistega, ki drži najbolje, vnesi pri enem od gradnikov pod {{ui:brick.play}} in klikni {{ui:brick.playForAll}}: vsi gradniki v načrtu dobijo ta ujem, novi pa začnejo z njim. Zaklenjeni gradniki in gradniki v skupinah obdržijo svojega. Če spodaj bolje drži druga številka, vklopi {{ui:brick.playUnderOwn}} in jo vnesi pod {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Če se gradniki snemajo tam, kjer na čepkih sedi samo njihov rob, povečaj {{ui:brick.wall}}.

Več: [Gradniki](chapter:shapes#gradniki)

### Vijak se prilega natisnjeni matici, ne pa navojni luknji. Zakaj?

{{ui:thread.bore}} se izreže enako kot {{ui:thread.nut}}, vendar ima svoje nastavitve in ne prevzame nastavitev matice. Najlažje: podvoji matico, ki se prilega, nastavi {{ui:inspector.threadRole}} na {{ui:thread.bore}}, pri čemer se {{ui:prop.clearance}} in osna zračnost ohranita, ter nastavi dolžino. Nato pri delu {{ui:editor.tool.ungroup}}, zamenjaj stari navoj s tem in znova {{ui:editor.tool.group}}. Navoj skozi debel del je daljši kot v matici in se vrti težje; če se še vedno zatika, dodaj 0,1 mm pri {{ui:prop.clearance}}.

Več: [Navoji za 3D-tisk](chapter:threads-and-mechanics#navoji-za-3d-tisk)

### Ali lahko gibljive dele preverim pred tiskanjem?

layerling ne simulira gibanja, zgibov ali pretoka, lahko pa dele preverjaš položaj za položajem. {{ui:editor.tool.clearance}} za vsak par pokaže, ali se dela prekrivata, dotikata ali sta preblizu skupaj. Pri delu, ki se vrti, z orodjem {{ui:editor.tool.rotationPivot}} postavi vrtišče na os, pod {{ui:inspector.rotation}} vpiši kot in preveri znova. Tako najdeš trke samo v položajih, ki jih preizkusiš.

Več: [Preverjanje zračnosti](chapter:measuring-and-notes#preverjanje-zracnosti), [Vrtenje in postavitev vrtišča](chapter:select-and-arrange#vrtenje-in-postavitev-vrtisca)

### Kako pred tiskom preverim, ali pokrov ustreza svoji škatli?

Izberi pokrov ali njegovo škatlo in klikni {{ui:editor.tool.clearance}}. Pokrov, narejen z orodjem {{ui:editor.tool.lid}}, dobi svojo vrstico, tudi če leži poleg škatle: preverjanje ga v mislih postavi zaprtega na škatlo in pokaže najožjo režo ob strani. Če pokrov ne gre na škatlo, se rdeče prikaže, kar je v napoto. Če je reža pretesna, naredi pokrov znova z večjo vrednostjo pri {{ui:lid.gap}}. Priviti, bajonetni, drsni in razdeljeni pokrovi ter pokrovi s tečajem, zaponkami ali trakom so na seznamu navedeni kot {{ui:clearance.kind.unchecked}}; zanje natisni majhen poskusni par.

Več: [Preverjanje zračnosti](chapter:measuring-and-notes#preverjanje-zracnosti)


### Kako spremenim pokrov, ko sem škatlo že spremenil?

Izberi škatlo ali skupino, v kateri je, in znova odpri {{ui:editor.tool.lid}}: plošča se začne z nastavitvami tega pokrova. Spremeni, kar želiš, na primer {{ui:lid.slideSide}}, in pritisni {{ui:lid.apply}}: pokrov se spremeni na svojem mestu, luknje in drugi deli ostanejo, drugi pokrov pa ne nastane. Samo če razdružiš lastno skupino same škatle, se pokrov naredi kot nov.

Več: [Pokrov za odprto telo](chapter:edges-and-hollowing#pokrov-za-odprto-telo)

### Tečaji in zapahi pokrova: katerega naj izberem?

Pri tečajih pod {{ui:lid.hingeStyle}} se {{ui:lid.hingeStyle.outside}} odpre najbolj široko ter podpira sponke brez zatiča {{ui:lid.hingeSnap}} in deljene pokrove, {{ui:lid.hingeStyle.flush}} skrije člene v steno (odpre se okoli 140°), {{ui:lid.hingeStyle.pivot}} pa vrti vstavljen pokrov na stranskih zatičih (okoli 95°). Pri majhni škatli {{ui:lid.hingeDots}} ne potrebuje zatiča, ki bi se lahko zlomil: dva izbočka zaskočita v pokrov. Pri zapahih pod {{ui:lid.latchStyle}} najmočneje stisne {{ui:lid.latchStyle.draw}} (najboljši za {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} se tiska neposredno na pokrov brez prostih delov, sponke pa se lahko tiskajo tudi na mestu z {{ui:lid.latchInPlace}}. Če tiskaš v PLA in škatlo pogosto odpiraš, izberi {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} ali {{ui:lid.latchStyle.hook}}, kjer se plastika ne upogiba.

Več: [Pokrov za odprto telo](chapter:edges-and-hollowing#pokrov-za-odprto-telo)

### Zakaj layerling pravi, da del ne gre v tiskalnik?

Del sega čez rob plošče ali je višji, kot lahko natisne izbrani tiskalnik. To je samo namig in ga lahko zapreš. V nastavitvah izberi svoj tiskalnik ali prevelik del razreži z orodjem {{ui:editor.tool.split}}. Če sporočila nočeš, v njem klikni {{ui:status.bedOverhangOff}}.

Več: [Kadar kaj ne ustreza](chapter:printing#kadar-kaj-ne-ustreza)

### Kako prilagodim in razdelim osnovno ploščo Gridfinity za svoj predal in tiskalnik?

Izberi svoj tiskalnik v {{ui:workspace.title}}, vklopi {{ui:prop.gridfinityLargePlate}} (do 16 × 16 enot) in vnesi notranje mere predala v {{ui:prop.gridfinityDrawerWidth}} ter {{ui:prop.gridfinityDrawerDepth}}: layerling zapolni predal s celimi 42 mm enotami in polnim robom minus 0,5 mm zračnosti. Nato klikni {{ui:inspector.gridfinitySplit}}, da ploščo po črtah celic razrežeš na najmanj kosov za svojo mizo, povezanih s klini {{ui:prop.gridfinitySwallowtail}}, sponkami {{ui:prop.gridfinityClipNotches}} ali zatiči {{ui:prop.gridfinityPuzzle}} brez prostih delov. Označi {{ui:inspector.gridfinitySplitOwnPlates}}, da gre vsak kos na svojo tiskalno ploščo, ter {{ui:inspector.gridfinitySplitStaggered}} ali {{ui:inspector.gridfinitySplitStrips}}, kjer sta na voljo.

Več: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Zakaj se luknje na boku natisa zgoraj povesijo?

Vodoravno luknjo je treba zgoraj premostiti in tam se filament povesi. Luknja s konico zgoraj se temu izogne, ker vsaka plast leži na tisti pod njo. Za eno luknjo dodaj obliko {{ui:shape.teardrop}}, jo spremeni v luknjo in združi z delom. Za veliko lukenj odpri {{ui:holePattern.title}} in pri {{ui:holePattern.form}} izberi {{ui:holePattern.form.teardrop}}.

Več: [Kapljična izvrtina](chapter:threads-and-mechanics#kapljicna-izvrtina)

### Kako naredim tanek zatič ali luknjo za vijak močnejšo?

Tanek zatič se pogosto odlomi tam, kjer se stika z delom, saj se stene rezalnika tam končajo in naprej poteka le polnilo. Pomagajo zelo ozke reže v notranjosti dela: rezalnik okoli njih položi dodatne stene, od zunaj pa se nič ne vidi. Za zatič dodaj dve obliki {{ui:shape.box}} debeline 0,3 mm, ju prekrižaj na sredini zatiča in naj segata približno 10 mm navzgor v zatič ter prav toliko navzdol v del. Obe nastavi kot luknji in ju združi v skupino z zatičem in delom. Okoli luknje za vijak postavi obliko {{ui:shape.tube}} s steno debeline 0,3 mm, jo nastavi kot luknjo in jo prav tako združi v skupino. Med režo in zunanjo stranjo ali luknjo za vijak pusti približno 0,8 mm materiala, kar sta dve tiskalni poti šobe 0,4 mm. Reže morajo ostati znotraj zaprte: končaj jih vsaj 1 mm pred vsako ploskvijo, saj cev, ki gre povsem skozi, iz dela izreže prosto pušo. Kako široka mora biti reža, je odvisno od rezalnika in šobe, zato najprej poglej predogled slojev. Če se tam ne pojavijo dodatne stene, reže nekoliko razširi.

Več: [Združevanje v skupino](chapter:solids-and-holes#zdruzevanje-v-skupino)

### Zakaj orodje za kalupe opozarja na podreze in kaj lahko storim?

Podrez je mesto, kjer je model nad delilno črto širši kot pod njo, zato se tog odlitek ne more ločiti od togega kalupa. {{ui:editor.tool.mold}} pobarva podreze rdeče in {{ui:mold.direction.auto}} izbere smer odpiranja z najmanj podrezi (lahko jo tudi prosto nagneš z {{ui:mold.direction.free}}). Če {{ui:mold.kind.twoPart}} še vedno drži, premakni {{ui:mold.parting}} na najširšo črto, obrni model, preklopi na {{ui:mold.pieces.four}} pri vdolbinah z vseh strani ali izberi prožen silikonski kalup ({{ui:mold.kind.box}} ali {{ui:mold.kind.skin}}).

Več: [Kalupi in matrice](chapter:edges-and-hollowing#kalupi-in-matrice)

## O programu layerling

### Kako nastaja layerling in koliko stane?

layerling razvijamo polni delovni čas, vsak dan, skupaj z agenti umetne inteligence. En agent zgradi spremembo, drugi agenti jo neodvisno pregledajo, poskusijo najti napake in jo preizkusijo, nato se vrne k prvemu, da jo popravi. To se ponavlja v številnih krogih in vsak krog traja dolgo, ker se vsak korak temeljito preveri, preden gre karkoli ven. Moduli, ki so jih drugi prispevali v layerling, gredo skozi popolnoma enaka preverjanja, prav tako prijave in pull requesti uporabnikov: umetna inteligenca dela na vsem tem.

layerling je brezplačen, ne zahteva računa in bo ostal brezplačen. Ni pa brezplačno narediti ga: agenti umetne inteligence zanj vsak mesec stanejo veliko denarja, layerling pa je delo s polnim delovnim časom, ki mora tudi nekaj prinesti za preživetje. [Majhna donacija](support:) pomaga pokriti vse to: delo umetne inteligence, strežnik in razvijalčev čas.

Več: [Lastno upravljanje](chapter:offline-and-install#lastno-upravljanje)

### Ali je layerling brezplačen in ali smem prodajati, kar v njem oblikujem?

layerling je prosta programska oprema pod licenco AGPL-3.0, brez računa. Licenca se nanaša na program: kdor layerling spremeni in ga drugim ponuja prek omrežja, mora ponuditi tudi izvorno kodo. Za modele, ki jih narediš, ne postavlja nobenih pogojev. Pisave in modeli, ki jih uvoziš, ohranijo svoje licence.

Če želiš podpreti projekt, [majhna donacija](support:) pomaga pri stroških strežnika in razvoja. Je prostovoljna in nič v layerlingu ni odvisno od nje.

Več: [Lastno upravljanje](chapter:offline-and-install#lastno-upravljanje)

### Ali lahko layerling uporabljam pri pouku v šolskem razredu?

Da. Na layerling.com ali v nameščeni aplikaciji za delo brez povezave razred začne brez računov in brez prijave; {{ui:workspace.simpleMode}} (`?mode=simple`) zoži orodno vrstico za mlajše učence, {{ui:workspace.classicLook}} se ujema z mrežo in osvetlitvijo iz Tinkercada, začetne datoteke `.lyl` pa lahko vsebujejo postopne [opombe](chapter:measuring-and-notes#opombe) in [{{ui:editor.attachments}}](chapter:files-and-saving#priloge). Če layerling gostiš sam v šolskem omrežju ali na strežniku v oblaku, `LAYERLING_SHARED_PROJECTS_DIR` skupaj z `LAYERLING_NEW_DESIGNS_ON_SERVER=always` ohrani vse načrte na strežniku, učenci lahko predloge odpirajo prek {{ui:dashboard.openCopy}}, `LAYERLING_USER_HEADER` za Basic Auth ali šolskim SSO pa vsakega učenca loči v lastno mapo `.users/<user>/` na strežniku.
Z `LAYERLING_TEACHERS` tam navedeni učitelji vidijo še mapo {{ui:shared.studentsFolder}} in odprejo model vsakega učenca kot kopijo, ne da bi spremenili učenčevo datoteko.

Več: [Uporaba programa layerling v šolah in pri pouku](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Kako prijavim napako ali kaj predlagam?

{{ui:editor.bugReport}} v nogi strani shrani datoteko ZIP z načrtom in kratkim besedilom o različici, spletnem naslovu in brskalniku; osebnih podatkov v njej ni, pri lastni kopiji pa je v njem njen spletni naslov. Priloži jo na forumu ali v razpravah na GitHubu. Vprašanja in želje so dobrodošli na obeh mestih.

Več: [Poročilo o napaki](chapter:files-and-saving#porocilo-o-napaki) in [Pomoč in povratne informacije](chapter:offline-and-install#pomoc-in-povratne-informacije)

### Kje lahko prenesem logotip layerling?

Slikovni znak, napis za svetla in temna ozadja ter ikona aplikacije so na [strani z logotipi](/logos.html?lang=sl) na voljo kot SVG, prosojni PNG in v enem arhivu ZIP. Z veseljem jih uporabi v videih, vodičih, člankih ali objavah na forumih o layerling. Na isti strani so tudi profilne pasice, na primer za MakerWorld, in značke »Made in layerling.com« za kot fotografij modelov.

Več: [Pomoč in povratne informacije](chapter:offline-and-install#pomoc-in-povratne-informacije)
