---
title: Prvi koraki
summary: Od praznega lista do prvega dela za 3D-tiskalnik – v petih minutah, brez računa in brez namestitve.
---

layerling je program za konstruiranje za 3D-tisk, ki teče kar v brskalniku. Del zgradiš iz preprostih oblik, vanj izrežeš luknje, zaobliš robove in ga pošlješ v rezalnik. Ničesar ni treba nameščati in se nikjer prijavljati. Kar zgradiš, ostane na tvojem računalniku.

![Začetna stran programa layerling: zgoraj »Ustvari nov 3D-načrt«, pod njim lastni načrti in kratka navodila.](shot:start-page)

## Ustvari načrt

Odpri [layerling.com](https://layerling.com/). Na začetni strani klikni {{ui:dashboard.createDesign}}. Odpre se urejevalnik s prazno delovno ravnino, mrežo, na kateri nastane vse.

Če že imaš datoteko, ki jo želiš urejati naprej, izberi {{ui:dashboard.importGeometry}}. To deluje z načrti programa layerling (`.lyl`) prav tako kot z datotekami STL, OBJ, 3MF, STEP, SVG, DXF, PNG ali JPG. Datoteko lahko tudi povlečeš iz upravitelja datotek na začetno stran.

Vsi tvoji načrti se pozneje pojavijo na začetni strani s sličico predogleda. Shranjeni so v pomnilniku brskalnika in se ob vsaki spremembi samodejno shranijo. Zato gumba za shranjevanje ni. **layerling ne prevzema odgovornosti za načrte, shranjene v brskalniku.** Brskalnik lahko odpove ali pa posodobitev brskalnika povzroči težave, zato načrte od časa do časa varnostno kopiraj z {{ui:dashboard.backupAll}} na začetni strani ali jih shrani kot datoteke. Varnostno kopijo vrneš z {{ui:dashboard.restoreBackup}}. Kako načrte spraviš v datoteko in jih deliš z drugimi, piše v poglavju [Datoteke in shranjevanje](chapter:files-and-saving). Če želiš opomnik, v nastavitvah (zobnik v naslovni vrstici) vklopi {{ui:workspace.confirmTabClose}}: brskalnik potem vpraša, preden se zavihek z odprtim načrtom zapre ali osveži. Nastavitev velja za vsak načrt v tem brskalniku.

## Urejevalnik na kratko

![Urejevalnik z označenimi deli: zgoraj orodna vrstica, levo orientacijska kocka in pod njo vrstica pogleda, ob njiju sporočilo stanja in seznam objektov, desno lastnosti izbrane oblike.](shot:editor-areas)

- **Zgoraj** je **orodna vrstica**. Razvrščena je po opravilih: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} in {{ui:editor.group.file}}; {{ui:editor.group.help}} je nad njo v naslovni vrstici, hišica ob zavihkih pa vodi nazaj na začetno stran, tik ob njej pa gumb plus ({{ui:dashboard.createDesign}}) takoj začne nov projekt. Ko je okno za vse skupine preozko, se najmanj uporabljane zložijo v en gumb pod svojim imenom, pod katerim visi majhna puščica v barvi skupine: pokaži nanjo ali jo tapni in njena orodja se odprejo pod njo. Zložena skupina {{ui:editor.group.history}} je izjema: njen gumb je kar {{ui:editor.tool.undo}}, šele puščica pod njim odpre {{ui:editor.tool.redo}} in ostalo. Gumb {{ui:editor.group.shapes}} ima enako puščico: pusti miško na njej in knjižnica oblik se odpre; zapre se kmalu zatem, ko miška odide, razen če klikneš gumb, delaš v knjižnici ali jo pripneš. Žebljiček zgoraj desno, levo od povečevalnega stekla, namesto tega drži vse skupine odprte. Ko z miško zapelješ čez ikono, se pokaže njeno ime, tudi pri sivi; {{ui:interactiveHelp.title}} (vprašaj pod {{ui:editor.group.help}} ali Shift+F1) s klikom razloži katero koli od njih in te pelje v njen del teh navodil. Kjer vidiš majhen vprašaj, na primer pri nastavitvah oblike, v knjižnici oblik ali v oknih orodij, te pelje naravnost v ustrezno poglavje teh navodil. Siva ikona pove tudi, na kaj čaka, na primer {{ui:editor.needs.oneBody}} ali {{ui:editor.needs.locked}}. Ne najdeš orodja? Pritisni [[Ctrl]]+[[K]] in vpiši njegovo ime; prazen načrt te na to opomni na dnu pogleda.
- **V sredini** je delovna ravnina. Tu postavljaš oblike, jih naravnaš in vidiš rezultat.
- **Desno** se pokažejo **lastnosti** izbrane oblike: barva, mere, lega in vse drugo, kar oblika še ima. Vpisovanje številk je natančnejše od vlečenja.
- **Levo** je vrstica pogleda z orientacijsko kocko nad njo. S tem se premikaš po prizoru, več o tem v poglavju [Pogled in delovna ravnina](chapter:view-and-workplane).
- **Ob vrstici pogleda** se odpre **seznam objektov** ([[Ctrl]]+[[Shift]]+[[O]]) z vsemi oblikami načrta. Več v poglavju [Izbiranje in razporejanje](chapter:select-and-arrange).
- **Zgoraj levo v pogledu** se pokaže **sporočilo stanja**, ko ti ima layerling kaj povedati, na primer kaj orodje pričakuje od tebe. Ko ni kaj povedati, ga ni. Po koraku, kot je združitev, na kratko pove, kaj se je zgodilo, in ponudi {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} v nastavitvah ta sporočila izklopi.
- **Okna orodij** se odprejo nad delovno ravnino, ko zaženeš orodje, kot so zaokrožitev, vzorec ali izdolbljenje. Če kaj zakrivajo, jih za naslovno vrstico odmakni.
- **Čisto zgoraj** preklapljaš med {{ui:editor.modeGeometry}} in {{ui:editor.modeSketch}}, preimenuješ načrt ter nastaviš jezik in barvno shemo.

## Gumbi okoli delovne površine

Z miško se ustavi nad gumbom in videl boš njegovo ime. Če nisi prepričan, kaj gumb naredi, klikni v območju {{ui:editor.group.help}} na {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) in nato na gumb. Tu so tisti, o katerih se najpogosteje sprašuje.

### Prilepi

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) doda v načrt to, kar si kopiral z {{ui:editor.tool.copy}}. {{ui:common.duplicate}} kopira in prilepi v enem koraku. Lepljenje postavi vsak del malo ob mesto, kjer je bil. Deli iz drugega programa lahko pristanejo daleč od plošče; zanje je v nastavitvah, pod {{ui:workspace.controls}}, {{ui:workspace.pasteCentered}}: lepljenje potem dele skupaj postavi na sredino delovne ravnine in jih spusti nanjo. Če želiš prilepiti na določeno mesto, tam klikni z desno tipko in izberi {{ui:contextMenu.pasteHere}} ali pokaži na mesto in pritisni [[Ctrl]]+[[Shift]]+[[V]]. Deli pridejo skupaj s svojo sredino na to mesto in stojijo na delovni ravnini. Ko je vklopljena {{ui:inspector.snapGrid}}, se oboje drži njenih korakov: kopija dela, ki leži na mreži, prav tako leži na mreži.

### Izbriši

{{ui:common.delete}} ([[Del]]) odstrani izbrane oblike. {{ui:editor.tool.undo}} jih vrne.

### Razdruži

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) izbrano skupino spet razstavi na oblike, iz katerih je nastala. Prav tako razstavi telo iz skice z več ločenimi obrisi v po eno telo za vsak obris, vsako s svojo skico.

### Nastavitve delovnega prostora

{{ui:editor.workspaceSettings}} odpre nastavitve delovne površine: enota, velikost plošče, tiskalnik, mreža, barve, svetloba in drugo. Več v poglavju [Pogled in delovna ravnina](chapter:view-and-workplane).

### Tema

{{ui:common.theme}} čisto na vrhu določa videz layerlinga: kot sistem, svetel, srebrn, temen ali grafiten.

### Preimenuj projekt

= {{ui:dashboard.nameAndDescription}} odpre eno okno za ime in opis načrta.

{{ui:editor.renameProject}}: svinčnik ob imenu čisto na vrhu. Vpiši novo ime in pritisni [[Enter]]. Gumb ob njem, {{ui:dashboard.nameAndDescription}}, odpre eno okno za oboje, za ime in opis.

### Ime projekta

Ime projekta ({{ui:confirm.projectName}}) je čisto na vrhu. Klikni nanj, vpiši in [[Enter]] ime obdrži.

### Možnosti vidnosti

{{ui:editor.visibilityOptions}}, puščica ob ikoni očesa, vsebuje, kar lahko prikažeš ali skriješ: seznam objektov, vse skrito, vse razen izbora ({{ui:contextMenu.hideOthers}}), opombe in previse tiska. Več v poglavju [Izbiranje in razporejanje](chapter:select-and-arrange).

### Skrij izbrano

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) skrije izbrane oblike. Ostanejo v projektu in na seznamu objektov; {{ui:editor.visibilityOptions}} jih spet pokaže.

### Išči ukaze

{{ui:palette.open}}: vpiši, kar iščeš, orodje, obliko ali nastavitev, in klikni rezultat.

### Skrij vrstico pogleda

{{ui:camera.hide}} zloži vrstico pogleda na levi in da delovni površini več prostora; {{ui:camera.show}} ga vrne.

### Mreža pripenjanja

{{ui:inspector.snapGrid}} spodaj v lastnostih je korak, na katerega se pripenjata premikanje in spreminjanje velikosti. Ob njem majhno stikalo **mm | in** spremeni enoto. Več v poglavju [Pogled in delovna ravnina](chapter:view-and-workplane).

### Enota in merilo

Stikalo **mm | in** ob {{ui:inspector.snapGrid}} spremeni enoto, mrežo plošče in korak pripenjanja za ta projekt. Kadar načrt vsebuje kocke ali uporablja enoto **stud**, se ob njima pojavi tretji gumb {{icon:BrickUnitIcon}}. Gumb izbrane enote prikazuje merilo iz nastavitev (cm, m ali ft namesto mm ali in), njegov namig pa celotno merilo, na primer 1:10 (centimetri).

### Noga okna

Na dnu okna: {{ui:dashboard.sponsor}} vodi na stran, kjer lahko podpreš projekt; {{ui:dashboard.userGuide}} odpre ta priročnik; {{ui:dashboard.faq}} v njem odpre stran s pogostimi vprašanji; {{ui:dashboard.forum}} vodi na mesto za vprašanja, zamisli in poročila o napakah (razprave na GitHubu, v nemščini forum drucktipps3d); **Facebook** vodi do tamkajšnje skupine uporabnikov; {{ui:editor.bugReport}} naredi ZIP za poročilo o napaki; **GitHub** vodi do projekta na GitHubu, številka različice pa odpre opombe ob izdaji. Povezavi na podatke o ponudniku in na varstvo zasebnosti pripadata tistemu, ki upravlja kopijo layerlinga, ki jo uporabljaš. Na začetni strani {{ui:dashboard.shortcutsLink}} odpre seznam bližnjic na tipkovnici, kolofon in pravilnik o zasebnosti pa sta v majhni vrstici spodaj, ob opombi o blagovni znamki. **Logos** je na začetni strani ob povezavi **Facebook** in vodi do logotipov, profilnih pasic in značk za prenos.

### Način osredotočenja

= Doda več prostora za delo s skrivanjem naslovne vrstice in noge; gumb za izhod v kompaktni vrstici osredotočenja ali [[Ctrl]]+[[Shift]]+[[F]] ju vrneta.

Na majhnem zaslonu {{ui:focusMode.enter}} prepusti naslovno vrstico in nogo delu: vklopi ga gumb z dvema puščicama navzven zgoraj desno, [[Ctrl]]+[[Shift]]+[[F]] ali iskanje ukazov. Trak se pomakne navzgor, pogled pa sega do roba okna. Majhna vrstica pod trakom obdrži hišico za začetno stran, gumb plus za {{ui:dashboard.createDesign}}, zavihka {{ui:editor.modeGeometry}} in {{ui:editor.modeSketch}}, lupo, nastavitve in gumb z dvema puščicama navznoter, ki način konča; vrstico za ročaj povleci drugam, dvoklik na ročaj jo vrne. layerling si izbiro zapomni v tem brskalniku, in dokler brskalnik zapolnjuje cel zaslon (F11), sam preklopi v način osredotočenja.
Vrstica prikazuje tudi ime projekta; s klikom nanj ga preimenuješ, ne da bi zapustil način osredotočenja.
Zadržite kazalec miške ob spodnjem robu okna, da se noga prikaže čez pogled; kmalu po odmiku spet izgine.

### Predogled in predstavitev

Če si želiš model ogledati brez urejevalnika okoli, [[Ctrl]]+[[Alt]]+[[P]] vklopi {{ui:viewMode.preview}}: trak, naslovna vrstica, noga, seznam predmetov, lastnosti in vrstica kamere izginejo, delovna ravnina z mrežo in kocka pogleda pa ostanejo. [[Ctrl]]+[[Alt]]+[[F]] vklopi {{ui:viewMode.presentation}}: ostane samo model, brez delovne ravnine in izbire, brskalnik pa zapolni zaslon, za predstavitev zasnove ali za čist posnetek zaslona. Ista tipka, [[Esc]] ali gumb zgoraj desno vrne vse, kot je bilo; oboje je tudi v iskanju ukazov. Delujeta tudi v odprti skici: v predogledu rišeš naprej, [[Esc]] pa najprej konča črto, orodje in izbiro, šele nato pogled; predstavitev pokaže samo risbo, ki jo lahko premikaš in povečuješ, brez vrtenja. V predstavitvi [[T]] ali gumb {{ui:viewMode.turntable}} počasi vrti pogled okoli modela, za prikaz ali kratek posnetek zaslona; vlečenje z miško ga ustavi. Pri več tiskalnih ploščah se vrtljiva miza vrti okoli delov trenutne plošče, ob izhodu iz predstavitve pa se vrneta prejšnji pogled in povečava. {{ui:viewMode.save}} poleg njega iz celega obrata naredi datoteko za pošiljanje, na primer stranki: 12-sekundni video ali animirani GIF, ki se v mnogih e-poštah in forumih predvaja sam. Začne se s kotom in povečavo, ki ju vidiš, pokaže samo model in dobi ime projekta; [[Esc]] prekliče. {{ui:viewMode.background}} da predstavitvi lastno barvo, da beli ali zelo svetli deli izstopijo: eno od pripravljenih barv, poljubno iz barvnega polja ali šestnajstiško vrednost. Izbira ostane za naslednjič in velja tudi za shranjeno datoteko, urejevalnik pa obdrži svoje ozadje; {{ui:viewMode.backgroundEditor}} jo prekliče. Skica se pokaže na barvi svojega lista. {{ui:viewMode.text}} postavi v kot ob modelu nekaj vrstic, na primer njegovo ime, stranko in datum, v barvah po tvoji izbiri in z okvirom v ozadju ali brez njega. So tudi v shranjeni datoteki. Pripadajo načrtu in gredo z njim v datoteki `.lyl`, kjer jih lahko prebere vsak, ki mu jo daš. {{ui:viewMode.explode}} z drsnikom razmakne dele in pokaže, kako sodijo skupaj: z izbiro {{ui:viewMode.explodeAll}} stran od sredine, sicer vzdolž X, Y ali Z. Vzdolž osi prvi del ostane na mestu, drugi pa se od njega oddaljijo v vrstnem redu, v katerem ležijo drug na drugem; pri ohišju je to Z, nad njim pa plošča, pokrov in vijaki. Deli svežnja se premikajo posebej, skupina kot en del. Shranjena datoteka pokaže dele tako, kot jih postavi drsnik. Načrt se ne spremeni in vsaka predstavitev se začne pri 0 %.

![Način predogleda: ostanejo samo delovna ravnina z mrežo, kocka pogleda in model, zgoraj desno pa gumb Zapusti predogled.](shot:preview-mode)

## Tvoj prvi del

Za primer zgradimo kocko z izvrtino.

1. V orodni vrstici klikni {{ui:editor.addShape}} in izberi {{ui:shape.box}}. Oblika zdaj visi na kazalcu miške. S klikom na delovno ravnino jo odložiš.
2. Desno nastaviš mere, na primer 40 mm dolžine, 40 mm širine in 20 mm višine.
3. Na enak način postavi {{ui:shape.cylinder}} v sredino, s premerom 14 mm in višino 30 mm. Višji mora biti od kocke, da gre čisto skozi.
4. Izberi valj in desno klikni {{ui:inspector.hole}}. Postane prosojen: iz telesa je nastalo orodje, ki odvzema material.
5. Označi obe obliki in klikni {{ui:editor.tool.group}}. Kocka ima zdaj luknjo.

![Valj je luknja in gleda iz kocke navzgor.](shot:hole-before)

![Po združitvi v skupino ima kocka izvrtino.](shot:hole-after)

Natanko tako nastanejo izvrtine, utori in žepi. Poglavje [Telesa in luknje](chapter:solids-and-holes) to razloži podrobno.

## Novo od tvojega zadnjega obiska

= Odpre seznam novosti v posameznih različicah, najnovejše na vrhu.

Ko po posodobitvi spet odpreš layerling, ti kartica na začetni strani pokaže, kaj je prišlo zraven od tvojega zadnjega obiska: vsako različico od takrat, najnovejšo na vrhu. Če te dolgo ni bilo, se v kartici pomakni navzdol. Pod njo {{ui:whatsNew.earlier}} doda tudi različice izpred tvojega zadnjega obiska. Z {{ui:whatsNew.dismiss}} jo zapreš in ostane skrita do naslednje posodobitve. {{ui:whatsNew.footerLink}} v nogi začetne strani vedno znova pokaže zadnje novosti. V urejevalniku isti seznam odpre gumb {{ui:whatsNew.footerLink}} poleg {{ui:editor.guide}} zgoraj desno ali iskanje ukazov; ostane odprt ob tvojem modelu, medtem ko preizkušaš novosti. Brskalnik si zapomni nazadnje videno različico in nič o tebi ne zapusti brskalnika.

Občasno je nad njo druga kartica: sporočilo avtorja layerlinga, na primer o premoru, ko odgovori trajajo dlje. Prikaže se le v dneh, za katere je namenjena, in {{ui:announcement.hide}} jo skrije. Nekatera sporočila, na primer praznično voščilo, prve dni ostanejo na mestu in jih je mogoče skriti šele potem.

Pri kopiji programa layerling na tvojem računalniku ali strežniku ima obvestilo »Na voljo je posodobitev« gumb {{ui:update.previewShow}}, ki našteje, kaj posodobitev prinaša, preden jo namestiš. Seznam se z GitHuba prenese šele, ko pritisneš gumb.

## Od načrta do tiska

Ko je tvoj del končan, klikni {{ui:editor.export}}, izberi STL ali 3MF in prenesi datoteko. Odpreš jo v svojem rezalniku, na primer v Bambu Studiu, PrusaSliceru, OrcaSliceru ali Curi. Kdor v nastavitvah izbere svoj tiskalnik, že med gradnjo vidi, ali del gre na tiskalno ploščo. Več o tem v poglavju [Tiskanje](chapter:printing).

> **Namig:** Če prihajaš iz Tinkercada, se boš hitro znašel: plošča, oblike, telesa in luknje, združevanje v skupine, poravnava in zrcaljenje delujejo skoraj enako. Novo so predvsem posnetje in zaokrožitev, izdolbljenje, navoji in skice. Preneseš lahko tudi svoje načrte iz Tinkercada, glej [Datoteke, shranjevanje in deljenje](chapter:files-and-saving).
