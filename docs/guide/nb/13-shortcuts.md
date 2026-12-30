---
title: Hurtigtaster
summary: Alle taster på ett sted, hentet rett fra programmet slik at listen alltid stemmer.
---

Hurtigtastene virker så lenge arbeidsplanet har fokus. Mens du skriver i et felt, holder de seg unna. På Mac gjelder [[Cmd]] overalt der [[Ctrl]] står oppført her. Tastene heter det samme som på tastaturet for språket ditt. En bokstav er bokstaven på tastaturet ditt; på et tastatur med et annet skriftsystem (kyrillisk, gresk, arabisk, hebraisk) er det tasten på plassen til den latinske bokstaven som teller.

I editoren åpner {{ui:editor.keyboardShortcuts}} i området {{ui:editor.group.help}} den samme listen som et vindu. Skriverknappen i vinduet ({{ui:shortcuts.print}}) skriver ut selve listen for seg, svart på hvitt, hele listen på én side av et A4- eller Letter-ark i tre spalter, så du kan ha den for hånden som en rask oversikt; utskriftsdialogen i nettleseren tilbyr også å lagre den som PDF.

Feltet øverst i vinduet søker i listen: det beholder bare hurtigtastene der setningen, gruppen eller tastene inneholder hvert ord du skriver inn, slik at «avrunding» eller «ctrl+z» bare lar de radene stå igjen. Store og små bokstaver og aksenter spiller ingen rolle, og én enkelt bokstav eller ett siffer finner den tasten og ordene som begynner med den. X-en i enden av feltet tømmer det; når feltet er tomt, er hele listen tilbake. Skriverknappen skriver ut det vinduet viser, så etter et søk skriver den bare ut hurtigtastene som ble funnet.

![Vinduet med hurtigtaster i editoren.](shot:shortcuts)

## Kommandosøk

Finner du ikke et verktøy? Trykk [[Ctrl]]+[[K]] eller klikk på forstørrelsesglasset i området {{ui:editor.group.help}}, og skriv det du leter etter: et verktøy («avrunding», «speil»), en form («sylinder») eller en kommando («eksporter», «angre»). Flytt med piltastene og trykk [[Enter]], eller klikk på oppføringen.

![Kommandosøket, åpent over redigeringsvinduet.](shot:command-search)

- Søket forstår både norske, engelske og tyske ord og bryr seg ikke om store og små bokstaver eller omlyder: «aushoehlen» finner {{ui:editor.tool.hollow}}. Søket fungerer med alle skriftsystemer: et navn finnes slik det vises på språket i grensesnittet («円柱» på japansk). Tegn med full og halv bredde, katakana og hiragana og aksenter regnes som like.
- Hver oppføring viser tastene som gjør det samme, og gruppen på verktøybåndet den ligger i, slik at du lærer hvor den er.
- Oppføringer som er grået ut, kan ikke kjøres akkurat nå, som oftest fordi ingenting er valgt. De blir likevel stående i listen slik at søket fortsatt forteller deg hvor verktøyet ligger.
- Navnet på en form legger den formen til på arbeidsplanet, akkurat som når du klikker på den i formmenyen.
- Når feltet er tomt, viser søket kommandoene du brukte sist øverst.
- Navnet på et legeme i designet ditt finner det legemet og velger det, noe som er nyttig i et design med mange deler. Legemer dukker først opp når du begynner å skrive.
- En egen form du har lagret, finnes også på navnet sitt når du begynner å skrive, og et klikk setter den inn i designet på samme måte som i formbiblioteket.
- Det virker i skissemodus også, med skisseverktøyene.

Veiledningen du leser har også et søkefelt øverst på hver side: skriv inn ett ord eller to, så viser den avsnittene som inneholder alle ordene, med treffene markert. Klikk på ett av dem, eller trykk [[Enter]] for det første, for å hoppe rett dit. Siden som åpnes, markerer hvert sted der ordene dine står, og ruller til det første treffet i det avsnittet; [[Esc]] eller et klikk på en markering fjerner markeringene. Ord i anførselstegn søkes som en nøyaktig frase: «en sirkelbue» viser bare avsnittene der disse ordene står rett etter hverandre i denne rekkefølgen, og et enkelt ord i anførselstegn blir bare funnet som et helt ord, ikke som del av et lengre ord.

## Dine egne taster

Enhver kommando fra kommandosøket kan legges på din egen tast: et verktøy du bruker hele tiden, en form, {{ui:editor.tool.centerOnWorkplane}} eller {{ui:palette.openShapes}}.

1. Åpne {{ui:editor.keyboardShortcuts}} og klikk på {{ui:customKeys.add}} under {{ui:customKeys.title}} øverst i vinduet.
2. Skriv inn noen bokstaver fra kommandoen og klikk på den, eller trykk [[Enter]] for den første.
3. Trykk på tasten du vil bruke, alene eller sammen med [[Ctrl]], [[Alt]] eller [[Shift]]. Bokstaver, sifre og F1 til F12 kan brukes til en kommando.

En tast som editoren allerede bruker, en som nettleseren holder for seg selv (for eksempel [[Ctrl]]+[[W]]), eller en av dine egne taster blir avvist, og vinduet forteller hva den gjør. Klikk på en tast i listen for å endre den, på X-en ved siden av for å fjerne den, eller på {{ui:customKeys.removeAll}} for å begynne på nytt.

- Tasten kjører kommandoen akkurat som kommandosøket gjør. Hvis den ikke kan kjøres akkurat nå, som oftest fordi ingenting er valgt, sier statuslinjen fra om det.
- For et kontrollpanel med dreieknotter eller for makrotaster finnes små trinn som kommandoer: skriv «roter», «flytt» eller «visningen». De roterer utvalget om X, Y eller Z med 1° eller 45° fra stillingen det har nå, flytter det ett rutenettrinn langs en akse, eller dreier og forskyver visningen mens utvalget beholdes. Ett trykk er ett trinn.
- Tastene dine vises ved siden av kommandoene i kommandosøket og på den utskrevne listen.
- De blir lagret i denne nettleseren, akkurat som temaet. En tast for et skisseverktøy virker i skissemodus, og en tast for 3D-editoren virker utenfor skissemodus.
- Mens du skriver i et felt, holder tastene dine seg unna akkurat som alle de andre.

## Interaktiv hjelp

= Klikk på en knapp, et felt eller et håndtak for å se en kort forklaring og åpne avsnittet i veiledningen ([[Shift]]+[[F1]]).

Finner du ikke ut hvor du kan lese om en knapp eller et felt? La programmet ta deg dit. Klikk på spørsmålstegnet i området {{ui:editor.group.help}}, eller trykk [[Shift]]+[[F1]]. Pekeren blir til et spørsmålstegn, og det som ligger under den, får en ramme rundt seg.

- Klikk på en knapp, et felt, en bryter, et håndtak, en gruppe på verktøybåndet eller tittellinjen på et vindu. Det gjør **ikke** det det vanligvis gjør. I stedet åpnes et lite vindu med navnet på elementet, et kort sammendrag av delen av denne veiledningen som handler om det, opptil to andre steder der det nevnes, og knappen {{ui:interactiveHelp.open}}.
- Hjelpen gjelder elementet du pekte på, ikke hele vinduet rundt det. Et element uten eget navn bruker det nærmeste rundt seg; inni et vindu faller det tilbake på spørsmålstegnet til det vinduet.
- Knappen {{ui:interactiveHelp.open}} åpner veiledningen på det avsnittet i en ny fane. Der er avsnittet markert med en farget ramme fra overskriften til slutten, slik at du ser hvor det begynner og slutter.
- Hvis veiledningen ikke sier noe om elementet, gir vinduet beskjed om det og tilbyr {{ui:interactiveHelp.search}}.
- [[Esc]], eller spørsmålstegnet én gang til, avslutter modusen. På en berøringsskjerm kan du ikke holde pekeren over noe: et trykk på et element åpner vinduet med én gang.
- Vinduet {{ui:whatsNew.footerLink}} kan brukes som vanlig mens modusen er på: du kan rulle i det, åpne lenkene og lukke det. [[Esc]] lukker først vinduet og avslutter modusen først etter det.

Vinduet kan flyttes i tittellinjen slik som de andre vinduene. Programmet finner avsnittet ut fra navnet på elementet – teksten på en knapp, navnet på et felt – fordi denne veiledningen skriver navnet på hver knapp akkurat slik det står i programmet. Det slår det opp med det samme søket som feltet øverst på hver side i veiledningen, på språket du bruker, og alt kjører helt i nettleseren din.

{{shortcuts}}
