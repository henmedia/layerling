---
title: Bližnjice na tipkovnici
summary: Vse tipke na prvi pogled – prevzete neposredno iz programa, da je seznam vedno pravilen.
---

Bližnjice delujejo, dokler ima delovna površina fokus. Pri vpisovanju v polje se ne vmešavajo. Na Macu povsod tam, kjer tu piše [[Ctrl]], velja [[Cmd]]. Tipke se imenujejo tako kot na tipkovnici tvojega jezika. Črka je črka na tvoji tipkovnici; na tipkovnici z drugo pisavo (cirilica, grška, arabska, hebrejska) šteje tipka na mestu latinične črke.

V urejevalniku {{ui:editor.keyboardShortcuts}} v področju {{ui:editor.group.help}} odpre isti seznam kot okno. Gumb s tiskalnikom v oknu ({{ui:shortcuts.print}}) natisne samo seznam, črno na belem, ves seznam na eni strani lista A4 ali Letter v treh stolpcih, da ga imaš pri roki kot hiter pregled; pogovorno okno za tiskanje v brskalniku ponuja tudi shranjevanje v PDF.

Polje na vrhu okna išče po seznamu: obdrži le bližnjice, katerih stavek, skupina ali tipke vsebujejo vsako vtipkano besedo, tako da "ctrl+z" pusti le te vrstice. Velike in male črke ter naglasi niso pomembni, ena sama črka ali števka pa najde to tipko in besede, ki se z njo začnejo. X na koncu polja ga izprazni; s praznim poljem je spet viden ves seznam. Gumb s tiskalnikom natisne, kar kaže okno, zato po iskanju natisne le najdene bližnjice.

![Okno z bližnjicami na tipkovnici v urejevalniku.](shot:shortcuts)

## Iskanje ukazov

Ne najdeš orodja? Pritisni [[Ctrl]]+[[K]] ali klikni povečevalno steklo v področju {{ui:editor.group.help}} in vpiši, kaj iščeš: orodje (»Zaokroži«, »Zrcali«), obliko (»Valj«) ali ukaz (»Izvozi«, »Razveljavi«). S smernimi tipkami izbereš, [[Enter]] izvede; deluje tudi klik na vnos.

![Iskanje ukazov, odprto nad urejevalnikom.](shot:command-search)

- Iskanje razume slovensko in angleško besedo ter ne razlikuje velikih in malih črk in šumnikov: »izdolbi« najde {{ui:editor.tool.hollow}}. Iskanje deluje v vsaki pisavi: ime se najde tako, kot piše v jeziku vmesnika (»円柱« v japonščini). Znaki polne in polovične širine, katakana in hiragana ter naglasi veljajo za enake.
- Vsak vnos pokaže tipke, ki naredijo isto, in področje vrstice, v katerem leži, tako se naučiš, kje je.
- Zasivljenih vnosov trenutno ni mogoče izvesti, običajno zato, ker ni nič izbrano. Ostanejo na seznamu, da iskanje vseeno izda, kje orodje leži.
- Ime oblike vstavi to obliko na delovno površino, popolnoma tako kot klik v meniju oblik.
- Pri praznem polju so zadnje uporabljeni ukazi zgoraj.
- Ime telesa v tvojem načrtu najde to telo in ga izbere, praktično pri načrtih z mnogimi deli. Telesa se pokažejo šele, ko začneš tipkati.
- Shranjeno obliko po meri najdeš tudi po imenu, takoj ko začneš tipkati, klik pa jo vstavi v načrt kot v podoknu oblik.
- Deluje tudi v skicirnem načinu, tam s skicirnimi orodji.

Navodila, ki jih bereš, imajo tudi iskalno polje, na vrhu vsake strani: vpiši eno ali dve besedi in pokaže razdelke, ki vsebujejo vse, z označenimi iskanimi besedami. Klikni enega ali pritisni [[Enter]] za prvega, da skočiš naravnost tja. Stran, ki se odpre, označi vsako mesto, kjer stojijo tvoje besede, in se pomakne do prvega v izbranem razdelku; [[Esc]] ali klik na oznako jih odstrani. Besede v narekovajih išče kot natančno besedno zvezo: pokaže samo razdelke, kjer stojijo skupaj v tem vrstnem redu, ena sama beseda v narekovajih pa se najde le kot cela beseda, ne kot del daljše.

## Lastne tipke

Vsak ukaz iz iskanja ukazov lahko daš na svojo tipko: orodje, ki ga ves čas uporabljaš, obliko, {{ui:editor.tool.centerOnWorkplane}} ali {{ui:palette.openShapes}}.

1. Odpri {{ui:editor.keyboardShortcuts}} in na vrhu okna pod {{ui:customKeys.title}} klikni {{ui:customKeys.add}}.
2. Vtipkaj nekaj črk ukaza in ga klikni ali pritisni [[Enter]] za prvega.
3. Pritisni želeno tipko, samo ali s [[Ctrl]], [[Alt]] ali [[Shift]]. Ukaz lahko nosijo črke, števke in F1 do F12.

Tipka, ki jo urejevalnik že uporablja, tipka, ki jo brskalnik zadrži zase (na primer [[Ctrl]]+[[W]]), ali ena tvojih lastnih tipk se zavrne, okno pa pove, čemu služi. Klik na tipko v seznamu jo spremeni, X ob njej jo odstrani, {{ui:customKeys.removeAll}} začne znova.

- Tipka zažene ukaz natanko tako kot iskanje ukazov. Če se trenutno ne more zagnati, največkrat ker ni nič izbrano, to pove vrstica stanja.
- Za krmilno ploščo z vrtljivimi gumbi ali za makro tipke so na voljo majhni koraki kot ukazi: vpiši »zavrti«, »premakni« ali »pogled«. Zavrtijo izbor okoli X, Y ali Z za 1° ali 45° iz trenutne lege, ga premaknejo za en korak mreže vzdolž osi ali zavrtijo in premaknejo pogled, izbor pa ostane. En pritisk je en korak.
- Tvoje tipke so vidne ob svojih ukazih v iskanju ukazov in na natisnjenem seznamu.
- Ostanejo v tem brskalniku, tako kot tema. Tipka za orodje skice deluje v načinu skice, tipka za 3D-urejevalnik zunaj njega.
- Medtem ko tipkaš v polje, se tvoje tipke umaknejo kot vse druge.

## Interaktivna pomoč

= Klikni kateri koli gumb, polje ali ročico za kratko razlago in odprtje ustreznega razdelka v priročniku ([[Shift]]+[[F1]]).

Ne najdeš, kje prebrati o gumbu ali polju? Naj te program pripelje tja. Klikni vprašaj v območju {{ui:editor.group.help}} ali pritisni [[Shift]]+[[F1]]. Kazalec postane vprašaj, vse pod njim pa dobi okvir.

- Klikni gumb, polje, stikalo, ročaj, skupino traku ali naslovno vrstico okna. Ne naredi **tistega**, kar sicer naredi. Namesto tega se odpre majhno okno z imenom elementa, kratkim povzetkom dela tega priročnika, ki govori o njem, do dvema dodatnima mestoma, kjer je omenjen, in {{ui:interactiveHelp.open}}.
- Pomoč velja za element, na katerega si pokazal, ne za celotno okno okoli njega. Element brez lastnega imena vzame najbližjega okoli sebe; v oknu se vrne na vprašaj tega okna.
- {{ui:interactiveHelp.open}} odpre priročnik pri tem razdelku v novem zavihku. Tam je razdelek barvno obrobljen od naslova do konca, da vidiš, kje se začne in konča.
- Če priročnik o elementu ne pove nič, okno to sporoči in ponudi {{ui:interactiveHelp.search}}.
- [[Esc]] ali ponovno vprašaj konča način. Na zaslonu na dotik ni lebdenja: dotik elementa odpre okno takoj.
- Okno {{ui:whatsNew.footerLink}} med tem načinom deluje kot običajno: lahko ga pomikaš, odpiraš povezave in ga zapreš. [[Esc]] najprej zapre to okno in šele nato konča način.

Okno premakneš za naslovno vrstico kot druga. Program najde razdelek po imenu elementa - napisu na gumbu, imenu polja -, ker ta priročnik vsak gumb zapiše tako, kot se imenuje v programu. Išče ga z istim iskanjem kot polje na vrhu vsake strani priročnika, v jeziku, ki ga uporabljaš, in vse teče v tvojem brskalniku.

{{shortcuts}}
