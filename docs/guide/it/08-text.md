---
title: Testo e scritte curve
summary: Testo in rilievo o inciso, con otto caratteri tipografici o uno personalizzato, anche disposto lungo una curva propria o un arco circolare, per esempio su una moneta, un coperchio o un anello.
---

## Aggiungere testo

Scegli {{ui:shape.text}} nella libreria delle forme e posizionalo. Nel campo {{ui:prop.text}} a destra, digita il testo desiderato. Sotto trovi queste impostazioni:

- **{{ui:prop.font}}:** sono disponibili otto caratteri tipografici: Multilingua, Sans, Serif, Script, Monospazio, Arrotondato, Stencil (lettere composte da linee rette) e Giapponese (Zen Maru Gothic). Il nuovo testo usa inizialmente Sans. Tutti includono lettere accentate come ä, ö, ü ed é e il simbolo €, oltre ai kana, ai kanji più comuni e a molti kanji rari presenti in nomi come 澤, 槇 e 檜: un nome giapponese funziona con qualsiasi carattere tipografico e su una targhetta. I caratteri giapponesi vengono scaricati la prima volta che servono (i kanji rari sono in un secondo file, scaricato solo quando il testo ne contiene uno), quindi per qualche istante potrebbero apparire punti interrogativi. In seguito restano salvati sul computer e da quel momento il giapponese funziona anche offline. Funziona anche il cinese: i caratteri semplificati e tradizionali come 说明书 e 說明書 vengono da Resource Han Rounded, in altri file scaricati allo stesso modo, solo quelli che servono a un testo. Puoi aggiungere caratteri tipografici personalizzati; vedi [Caratteri tipografici personalizzati](#caratteri-tipografici-personalizzati). Per iniziare ogni nuovo testo con un altro carattere, anche personalizzato, sceglilo in un testo e fai clic su {{ui:inspector.saveDefaults}}.
Se il carattere scelto non contiene un simbolo e disegna un punto interrogativo al suo posto, un avviso sotto {{ui:prop.font}} elenca i caratteri mancanti.
- **{{ui:nameTag.letterSize}}:** dimensione delle lettere sul piano, in X e Y, viste dall’alto; si misura dalla base alla sommità di una maiuscola. È indicata anche accanto al testo selezionato: fai clic lì per digitarne un’altra. Il cursore arriva fino a 60 mm; per lettere più grandi, fino a 400 mm, si può digitare il valore.
- **{{ui:prop.height}}:** spessore delle lettere, in Z: quanto sporgono dalla superficie.
- **{{ui:prop.bevel}}:** arrotonda i bordi delle lettere per renderli più morbidi. Con {{ui:prop.segments}} scegli il numero di passaggi.
- **{{ui:nameTag.letterEdge}}:** arrotonda o smussa il bordo superiore delle lettere, come su una targhetta: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} o {{ui:nameTag.edge.chamfer}}, con {{ui:nameTag.letterEdgeSize}} (inizialmente 0,4 mm, al massimo pari all’altezza del testo, fino a 5 mm). Può arrivare più lontano di {{ui:prop.bevel}}, ma solo fino alla larghezza dei tratti: dove un tratto è più sottile del doppio della misura, il bordo termina con una sommità più stretta. La parte inferiore resta piatta, così puoi incollare le singole lettere in seguito. In un file STEP un bordo di questo tipo è formato da piccole facce piane. Quando scegli un trattamento del bordo, questo sostituisce {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** compare quando scegli un bordo: {{ui:prop.textEdgeSide.top}} (predefinito, con la parte inferiore piatta come sopra), {{ui:prop.textEdgeSide.bottom}} o {{ui:prop.textEdgeSide.both}}. Sotto serve per un testo che usi come foro per ritagliare lettere incassate da un altro corpo: uno {{ui:nameTag.edge.chamfer}} grande quanto la profondità del taglio dà a ogni lettera una scanalatura a V, che si stampa senza ponti anche su una parete laterale. Dove un tratto è più sottile del doppio della misura, il suo taglio resta semplicemente meno profondo, come con una fresa a V; su un testo pieno appoggiato al piano un tratto così inizierebbe nel vuoto, e il campo lo segnala. Con {{ui:prop.textEdgeSide.both}} ogni bordo è al massimo metà dell’altezza del testo (sempre fino a 5 mm). Un arrotondamento sotto sporge sul piatto di stampa, quindi lì uno {{ui:nameTag.edge.chamfer}} si stampa meglio. Gli strati di una targhetta mantengono il bordo in alto.
- **Lunghezza:** Un testo può avere fino a 250 caratteri. Le lettere mantengono la loro dimensione e la riga diventa lunga quanto serve; per accorciarla, rimpicciolisci le lettere. {{ui:nameTag.letterEdge}} funziona su un testo fino a 40 caratteri, perché su uno più lungo il calcolo richiederebbe minuti.
- **Dimensioni:** imposta lunghezza e larghezza come per qualsiasi altra forma, trascinando le maniglie o digitando i valori.
- **{{ui:prop.textSpacing}}:** distanza aggiuntiva tra le lettere, espressa in percentuale della dimensione delle lettere. 0 mantiene la spaziatura del carattere tipografico; un valore positivo allontana le lettere, mentre un valore negativo (fino a -50) le avvicina, cosa spesso necessaria con un carattere personalizzato. Le lettere mantengono la propria dimensione e il riquadro segue il testo, sia diritto sia curvo. La spaziatura non si applica all’arabo e all’ebraico, perché le lettere si uniscono tra loro.
- **{{ui:prop.textStretch}}:** inizialmente disattivato; le lettere mantengono le proporzioni e restano al centro del riquadro, che può quindi essere più largo o profondo della parola. Se lo attivi, le lettere vengono allungate in entrambe le direzioni per riempire tutto il riquadro: puoi rendere le maiuscole più basse o più strette, come in Tinkercad. Si applica al testo diritto; il testo curvo ha una propria impostazione per la dimensione delle lettere.
- **{{ui:prop.textKerning}}:** avvicina le coppie di lettere che lasciano troppo spazio tra loro, come AY, AV, LT o To, misurando la forma delle lettere stesse, in ogni carattere, anche nei tuoi. I testi nuovi la hanno attiva; i testi creati prima la hanno disattivata, così in un progetto salvato non si sposta nulla. Le lettere mantengono la loro dimensione e il riquadro si adatta. Funziona sul testo dritto e curvo, non sul testo verticale, l'arabo, l'ebraico, il giapponese, il cinese o il coreano.
- **{{ui:prop.textVertical}}:** impila le lettere dall'alto in basso, ognuna al centro di una riga verticale, per un'insegna su uno stipite o un nome lungo una penna. Il riquadro si mette in verticale e le lettere mantengono la loro dimensione; {{ui:prop.textSpacing}} imposta la distanza tra di esse. Su un testo curvo le lettere formano una colonna lungo il lato sinistro del cerchio, ognuna in piedi; {{ui:prop.textInwardColumn}} mette la colonna sul lato destro.

![Le impostazioni di un testo: il testo stesso, il carattere, la dimensione e l'altezza delle lettere, con altri campi più sotto.](shot:text-settings)

Inizialmente il testo è un unico corpo. Se vuoi modificare le lettere singolarmente, fai clic su {{ui:inspector.separateParts}}: ogni lettera diventa una forma separata.

**Lettere singole su una linea:** {{ui:nameTag.letterSize}} è l’altezza di una maiuscola, mentre le misure sul piano di lavoro sono quelle del riquadro attorno alle lettere. A parità di dimensione, una «a» ha quindi un riquadro più basso di una «b» o di una «g». Se devono andare d’accordo lettere che sono testi a sé, selezionale tutte e imposta {{ui:nameTag.letterSize}} nel pannello a destra, invece di dare ai riquadri la stessa misura. {{ui:inspector.alignBaseline}}, nello stesso pannello, mette poi i testi selezionati su un’unica linea di scrittura, con la coda della «g» al di sotto. Un testo bloccato resta dov’è, altrimenti il primo selezionato. Procedi una riga alla volta.

**Più righe:** Un testo ha una riga. Per un cartello o una targa con più righe, apri la scheda {{ui:textBlock.title}} sotto le impostazioni: scrivi le righe in {{ui:textBlock.lines}}, scegli {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} o {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} e {{ui:textBlock.step}}: all'80 % ogni riga è più piccola di un quinto rispetto a quella sopra. Il pulsante rende ogni riga un testo a sé sotto quella sopra, con il carattere, l'altezza e il riempimento di questo testo; la prima prende il posto di questo testo. Poi ogni riga può avere dimensione, carattere o colore propri. Più veloce: [[Alt]]+[[Enter]] nel campo {{ui:prop.text}} apre la scheda, con una nuova riga dove si trova il cursore. Una sola riga nella scheda cambia il testo stesso, con {{ui:textBlock.changeText}}.

Puoi applicare smussi e raccordi anche agli spigoli del testo, diritto o curvo; vedi [Smussare gli spigoli e svuotare i corpi](chapter:edges-and-hollowing). Usa misure piccole, per esempio da 0,2 a 0,5 mm, perché i tratti delle lettere sono stretti.

## Caratteri tipografici personalizzati

L’elenco sotto {{ui:prop.font}} mostra ogni carattere con le proprie lettere, usando le parole del tuo testo, così vedi come apparirà prima di sceglierlo. Nella finestra qui sotto i font mostrano il proprio nome con le proprie lettere. Nell’elenco funzionano i tasti freccia e [[Enter]], e premendo una lettera salti al font successivo che inizia con quella lettera.

Oltre agli otto caratteri inclusi puoi usare qualsiasi font personalizzato: un file dal tuo computer oppure, in Chrome ed Edge, un font installato nel sistema. Scegli {{ui:font.manage}} in fondo a {{ui:prop.font}}. Si apre la finestra {{ui:font.title}}.

- **{{ui:font.addFile}}** importa un file TrueType (`.ttf`), OpenType (`.otf`) o WOFF (`.woff`). Puoi anche trascinare il file direttamente nella finestra.
- **Su Windows**, i font installati si trovano nella cartella Fonts (`C:\Windows\Fonts`), che il selettore di file del browser nasconde. Aprila invece in Esplora file e trascina il font nella finestra {{ui:font.title}}. I font installati solo per il tuo account si trovano in `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, visibile anche nel selettore di file. Su Mac, i font si trovano in `/Library/Fonts` e `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** mostra i font installati sul computer. Al primo utilizzo, il browser chiede il permesso di leggerli. Il campo di ricerca trova rapidamente un font; fai clic per aggiungerlo.

Se hai selezionato del testo, il nuovo font viene applicato subito. Altrimenti compare nel gruppo {{ui:font.customGroup}} sotto {{ui:prop.font}}; il pulsante {{ui:font.use}} nella finestra lo applica ai testi selezionati. I font personalizzati funzionano come quelli inclusi: testo su arco circolare, smussi e raccordi degli spigoli ed esportazione STEP sono disponibili allo stesso modo. Le lettere non presenti nel font vengono prese da Sans.

### Arabo ed ebraico

Arabo, persiano, urdu ed ebraico si scrivono da destra a sinistra: la prima lettera si trova a destra e, in un testo misto come “Name عربي”, solo la parola araba procede in direzione inversa; le cifre mantengono l’ordine normale. Le lettere arabe si uniscono alle vicine secondo le regole della scrittura e lam-alif diventa una legatura. Serve un font che contenga questi caratteri; quelli inclusi non li hanno. Aggiungine uno personalizzato, come Arial, Tahoma o Segoe UI su Windows, oppure uno gratuito come Noto Naskh Arabic, Noto Sans Arabic o Amiri. I segni vocalici si dispongono sulla lettera corrispondente. Testo su arco circolare, contorno, sagoma, strati e targhette funzionano come per qualsiasi altro testo.

### Funzioni disponibili nei diversi browser

| Browser | Scegliere un file di font | Usare un font dal computer |
| --- | --- | --- |
| Chrome ed Edge su computer, anche nell’app di layerling installata | sì | sì, dopo aver concesso il permesso |
| Firefox | sì | no |
| Safari su Mac | sì | no |
| Tablet e telefono | sì, dai file del dispositivo | no |

Le pagine web non possono leggere liberamente i font installati. Solo Chrome ed Edge consentono di farlo, e solo sulle pagine sicure, con indirizzo `https`, come layerling.com. Se layerling viene aperto tramite `http`, per esempio sul tuo server o con un’installazione Docker nella rete di casa, {{ui:font.fromSystem}} non è disponibile: puoi trascinare il font da Esplora file. Negli altri browser scegli il file del font dalla cartella in cui si trova; il risultato è lo stesso. Se hai rifiutato la richiesta di Chrome o Edge, puoi concedere di nuovo il permesso nelle impostazioni del sito, aprendo il lucchetto a sinistra dell’indirizzo.

layerling non può leggere i file WOFF2 (di solito è disponibile anche una versione TTF o OTF), le raccolte di font (`.ttc`, che contengono più font in un solo file) o i font emoji a colori. Dei font molto grandi, layerling carica 8000 caratteri, prima quelli comuni della lingua per cui il font è fatto: quelli di GB2312 da un font per il cinese semplificato, quelli di Big5 da uno per il cinese tradizionale, i kanji da uno giapponese. Un font fatto per entrambi i tipi di cinese segue la lingua del browser. Un font variabile viene letto con la propria impostazione predefinita, che di solito corrisponde allo spessore normale.

Alcuni font, soprattutto quelli corsivi e variabili, disegnano le lettere con tratti sovrapposti. Quando li importa, layerling unisce i tratti in un contorno pulito affinché il corpo resti stampabile. In questi casi le lettere sono composte da segmenti rettilinei molto brevi invece che da curve; la differenza non è visibile.

### Dove vengono conservati i font

Un font personalizzato resta **in questo browser e su questo computer**. Un altro browser o computer non lo conosce finché non lo aggiungi anche lì. Cancellando i dati del sito nel browser, elimini anche i font. Nella finestra {{ui:font.title}}, il cestino rimuove un font dal browser. I progetti non perdono nulla, come spiega la sezione seguente.

### Condividere progetti che usano font personalizzati

Un progetto **non contiene il file del font**, ma solo i contorni delle lettere dalla A alla Z e dalla a alla z, su cui si misurano dimensioni e spaziatura del testo, e degli altri caratteri usati nei testi, compresi quelli registrati nei passaggi precedenti della cronologia. Se un testo dice “Città 2”, vengono conservate le lettere latine, la à e il 2. Vale per qualsiasi modalità di salvataggio: nel browser, sul tuo server, come file `.lyl` e in {{ui:myShapes.title}}.

Di conseguenza:

- **Il progetto si apre correttamente ovunque**, anche su un computer che non ha il font. Il testo mantiene lo stesso aspetto e puoi spostarlo, ruotarlo, ridimensionarlo e raccordarne gli spigoli.
- **Per le nuove lettere serve il font.** Se qualcuno che non possiede il font digita una lettera non inclusa nel progetto, layerling la disegna usando Sans. Sotto {{ui:prop.font}} il font viene indicato come {{ui:font.fromDesign}}. Aggiungendo il file del font ricompaiono tutte le lettere.
- **Le esportazioni contengono solo la geometria.** I file STL, 3MF, OBJ, STEP e SVG contengono corpi e contorni, non il font.
- **Le versioni precedenti di layerling** non supportano ancora i font personalizzati e visualizzano questi testi usando Multilingua.

**Licenze:** i font sono protetti dal diritto d’autore e la relativa licenza stabilisce come possono essere usati. I contorni delle lettere incorporati nei progetti sono simili a quelli inclusi nei file PDF, pratica consentita dalla maggior parte delle licenze. Un progetto porta sempre con sé dalla A alla Z e dalla a alla z, mentre un PDF di solito conserva solo le lettere usate. Alcuni font commerciali, però, vietano la condivisione anche di singole lettere. Prima di condividere o pubblicare un progetto che usa un font personalizzato, controllane la licenza. I font gratuiti, come quelli di Google Fonts (perlopiù rilasciati con licenza SIL Open Font License), si possono condividere liberamente. Per un pezzo stampato o un file STL esportato non ci sono problemi: non contengono più il font, ma solo la geometria.

## Testo in rilievo o inciso

- **In rilievo:** posiziona il testo sulla superficie e raggruppalo con il corpo. Le lettere sporgono come un rilievo.
- **Inciso:** imposta il testo come {{ui:inspector.hole}}, fallo penetrare leggermente nella superficie e raggruppalo con il corpo. Le lettere vengono incise.

Per scrivere su una faccia laterale, prima posiziona il piano di lavoro su quella faccia; vedi [Vista e piano di lavoro](chapter:view-and-workplane).

## Stencil: ponticelli per il centro delle lettere

Tagliate attraverso una piastra, lettere come O, A e B perdono il loro centro: resta libero dentro la lettera e cade. {{ui:stencilBridges.title}} lo trattiene alla piastra con piccoli ponticelli, come su uno stencil.

![Uno stencil: piccoli ponticelli trattengono il centro delle lettere B, O e A.](shot:stencil)

1. Imposta il testo su {{ui:inspector.hole}}, fallo passare attraverso la piastra e seleziona entrambi, raggruppati o no.
2. Fai clic su {{ui:stencilBridges.title}} nel gruppo {{ui:editor.section.splitShape}} della barra, fai clic destro sulla selezione o cercalo con [[Ctrl]]+[[K]]. I ponticelli appaiono in arancione dove andranno.
3. Imposta {{ui:stencilBridges.width}} e {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} parte dallo spessore della piastra; i ponticelli più bassi stanno a filo con il fondo, al centro o a filo con la cima della piastra, come indica {{ui:stencilBridges.position}}. Su uno stencil per vernice spray, i ponticelli in alto lasciano passare la vernice sotto.
4. {{ui:stencilBridges.apply}} raggruppa i ponticelli con la piastra.

Ogni ponticello è un normale parallelepipedo: apri il gruppo per spostarne uno, eliminarne uno o aggiungerne uno tuo. Se in seguito cambi il testo, seleziona il gruppo e fai di nuovo clic su {{ui:stencilBridges.title}}; i nuovi ponticelli prendono il posto dei vecchi. Un testo solo inciso, che non attraversa, non riceve ponticelli, perché lì non cade nulla. Per un laser o un plotter, l'esportazione DXF e SVG aggiunge gli stessi ponticelli, vedi [File, salvataggio e condivisione](chapter:files-and-saving).

## Contorno, sagoma e spessore

Il testo non deve per forza essere composto da lettere piene. {{ui:prop.textFill}} nelle proprietà offre le stesse opzioni di Tinkercad:

- **{{ui:prop.textFill.filled}}:** lettere piene, come sono disegnate.
- **{{ui:prop.textFill.outline}}:** una linea lungo il contorno delle lettere, per metà all’interno e per metà all’esterno.
- **{{ui:prop.textFill.outer}}:** una linea attorno al contorno esterno delle lettere.
- **{{ui:prop.textFill.inner}}:** una linea lungo il contorno interno delle lettere.
- **{{ui:prop.sketchFill.grow}}:** le lettere piene, più spesse in ogni direzione della larghezza della linea; le lettere che si toccano si fondono in un unico pezzo.
- **{{ui:prop.sketchFill.shrink}}:** le lettere piene, più sottili in ogni direzione della larghezza della linea, per esempio come gioco per un intarsio.

Con qualsiasi scelta diversa da {{ui:prop.textFill.filled}}, subito sotto compaiono due impostazioni: {{ui:prop.sketchLineWidth}} determina lo spessore della linea, o di quanto le lettere si allargano o si restringono, e {{ui:sketch.strokeJoin}} la forma degli angoli ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} o {{ui:sketch.strokeJoin.miter}}). Più in basso, {{ui:prop.sketchSilhouette}} esclude i fori in lettere come O, A o e.

Con una linea esterna, centrata o con l’opzione {{ui:prop.sketchFill.grow}}, il riquadro del testo si allarga, mentre le lettere mantengono la propria dimensione. Se {{ui:prop.sketchFill.shrink}} non lascia nulla delle lettere, un avviso sotto {{ui:prop.textFill}} lo segnala; un testo vuoto non taglia nulla e viene escluso dall’esportazione. {{ui:prop.bevel}} e {{ui:prop.segments}} sono disponibili solo per le lettere piene.

## Livelli e cartellini con nome

Una targhetta per una stampa multicolore è composta da più strati di testo: le lettere in cima, sotto lo stesso testo un po’ più largo in un secondo colore e, in basso, una piastra senza fori in un terzo colore. layerling la crea con un solo comando:

- **Nuova targhetta:** scegli {{ui:shape.nameTag}} nella libreria delle forme e posizionala. Mostra la parola “Name” con lettere bianche, un bordo rosso e una piastra scura.
- **Da un testo:** seleziona il testo e fai clic su {{ui:nameTag.makeLayers}} in cima alle sue impostazioni.

Tutte le impostazioni della targhetta si trovano nel riquadro {{ui:nameTag.title}}, in cima alle impostazioni:

- **{{ui:prop.text}}** e **{{ui:prop.font}}**, anche con font personalizzati. La targhetta si adatta alle parole.
- **{{ui:nameTag.letterSize}}:** altezza delle lettere maiuscole, in millimetri. Tutti gli strati si adattano e restano allineati. Il cursore arriva fino a 60 mm; per lettere più grandi, fino a 400 mm, si può digitare il valore.
- **{{ui:iconTag.iconWidth}}:** larghezza della targhetta finita nel punto più largo, senza la linguetta del portachiavi, in mm. Le lettere si ingrandiscono o si rimpiccioliscono di conseguenza; la larghezza extra di uno strato lascia le lettere come sono. Il testo curvo, stirato o scritto dall'alto in basso non ha questo campo. Una riga più in basso nella scheda mostra {{ui:iconTag.finishedSize}}, linguetta compresa.
- **{{ui:nameTag.logo}}:** un logo di azienda o di club accanto alle lettere, ad esempio per una targhetta. Fai clic su {{ui:nameTag.logoAdd}} e scegli un file SVG, PNG o JPG; un'immagine viene vettorializzata come per la targhetta con icona. {{ui:nameTag.logoPlace}} lo mette {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} o {{ui:nameTag.logoPlace.top}} delle lettere, {{ui:nameTag.logoSize}} imposta il suo lato più lungo in mm. Il logo viene stampato in un solo colore, ha una riga propria sotto le lettere in {{ui:nameTag.layers}} ed è alto quanto loro; gli strati sotto girano attorno a lettere e logo insieme, e la larghezza finita conta anche il logo. Solo testo dritto, non verticale né curvo.
- **{{ui:prop.textVertical}}:** mette la targhetta in verticale con le lettere una sotto l'altra, tutti gli strati insieme.
- **{{ui:nameTag.twoLines}}:** spezza il nome al primo spazio e dispone le parole una sotto l'altra, ogni riga centrata. Le lettere mantengono la loro dimensione; un nome di una sola parola resta su una riga. Non per testo verticale o curvo.
- **{{ui:nameTag.plate}}:** trasforma ogni strato sotto le lettere in un rettangolo attorno a tutto il testo e al logo, invece di seguire il contorno delle lettere. La larghezza in più di uno strato determina il margine e arrotonda gli angoli. Solo testo dritto.
- **{{ui:nameTag.cable}}:** un canale sotto la targhetta, per premerla su un cavo (USB, di rete) e lasciarla lì come etichetta del cavo (Discussion #2887). {{ui:nameTag.cableDiameter}} è quello del cavo, misurato con un calibro; si aggiunge il gioco della stampante. {{ui:nameTag.cableGrip}} indica di quanto l'apertura sotto è più stretta del cavo: di più tiene meglio, ma si inserisce con più fatica. Il canale corre per tutta la lunghezza sotto il centro delle lettere, con una punta a 45° in alto, così la targhetta si stampa con le lettere in alto senza supporti; lo strato inferiore diventa spesso quanto serve al canale, e la riga sotto il diametro dice lo spessore e la larghezza dell'apertura. Solo testo diritto e non insieme al testo sul retro.
- **{{ui:nameTag.layers}}:** una riga per ogni strato, dall’alto verso il basso. Ogni riga contiene il colore (fai clic sul quadratino colorato), quanto lo strato supera la larghezza delle lettere, la sua altezza e {{ui:nameTag.noHoles}}, che riempie i fori di lettere come O e A. {{ui:nameTag.corners}} determina come lo strato più largo gira attorno agli angoli delle lettere: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} o {{ui:nameTag.corner.miter}}. La riga superiore corrisponde alle lettere. **+** aggiunge uno strato in fondo; **–** rimuove lo strato inferiore. Una targhetta può avere da due a sei strati. Il quadratino colorato apre i colori di base sotto la sua riga; lì {{ui:inspector.custom}} è il selettore colori del browser.
- **{{ui:nameTag.keyring}}:** aggiunge allo strato inferiore una linguetta rettilinea con estremità arrotondata e un foro per l’anello portachiavi; la linguetta si allarga insieme al foro. Il foro da 3 mm, predefinito, crea una linguetta larga 6,5 mm che sporge di 6,75 mm; il bordo del foro dista 2 mm dal bordo dello strato inferiore. Scegli {{ui:nameTag.keyringDiameter}} e {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} o {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} separa il foro dalla targhetta e crea accanto una {{ui:nameTag.keyringTab}} autonoma, dello stesso colore e altezza dello strato inferiore: una forma normale che puoi spostare e ruotare con le maniglie nel punto desiderato. Quando è posizionata, {{ui:nameTag.keyringTabFix}} nelle sue proprietà la integra nella targhetta più vicina, esattamente dov’è: il foro attraversa tutti gli strati che incontra, la linguetta si unisce allo strato inferiore e entrambi restano associati a quell’angolo delle lettere anche se cambiano parole o dimensioni. {{ui:nameTag.side.free}} stacca di nuovo la linguetta e la lascia dov’era, così puoi spostarla ancora. Il foro attraversa ogni strato che incontra; la linguetta si sposta con le modifiche al testo, alla dimensione delle lettere o al font. {{ui:nameTag.keyringAlong}} sposta la linguetta verso l’alto o il basso lungo il lato (a destra o a sinistra se si trova sul bordo superiore), fino al punto in cui uscirebbe dal lato; 0 corrisponde al centro. Usalo se al centro del lato c’è uno spazio, per esempio accanto a una J, e sposta la linguetta verso la parte sporgente della lettera. {{ui:nameTag.keyring2}} aggiunge una seconda linguetta con foro su un altro lato per appendere la targhetta da entrambe le estremità; parte sul lato opposto e ha i propri {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} e {{ui:nameTag.keyringAlong}}. Le due linguette possono anche stare sullo stesso lato, per esempio in alto: scegli lo stesso {{ui:nameTag.keyringSide}} per il secondo foro, la prima linguetta passa all'inizio del lato e la seconda alla fine, e la targhetta pende dritta; i cursori {{ui:nameTag.keyringAlong}} si fermano dove le due linguette si toccherebbero.
- **{{ui:nameTag.letterEdge}}:** arrotonda o smussa il bordo superiore delle lettere dello strato più alto, come nella finitura di una targhetta stampata: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} o {{ui:nameTag.edge.chamfer}}, con {{ui:nameTag.letterEdgeSize}} (inizialmente 0,4 mm, al massimo pari all’altezza dello strato, fino a 5 mm). Funziona con qualsiasi font, su un testo fino a 40 caratteri. Il bordo fa parte della mesh delle lettere, quindi lo strumento per gli spigoli considera il testo una mesh, troppo complessa per un testo così fine; scegli qui il trattamento del bordo. In un file STEP il bordo è formato da piccole facce piane.
- **{{ui:nameTag.flush}}:** affonda le lettere e il bordo nello strato inferiore, così tutti i colori finiscono su un'unica faccia piana; stampa la targhetta con questa faccia sul piatto. Lo strato inferiore è il supporto: la sua altezza è lo spessore dell'intera targhetta. {{ui:nameTag.flushDepth}} stabilisce quanto in profondità arrivano gli strati sopra, tutti insieme, all'inizio 0,8 mm, abbastanza per la maggior parte dei PLA; un filamento più traslucido (PETG, alcuni bianchi) ne richiede di più, quindi stampa una prova. Finché è attiva, le altezze degli strati superiori sono in grigio.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** il selettore in cima alla scheda. {{ui:tagBack.back}} mette del testo sul lato inferiore, per esempio un numero di telefono o un’e-mail per un portachiavi smarrito: Invio inizia una nuova riga, le righe sono centrate e {{ui:tagBack.size}}, {{ui:tagBack.depth}} e {{ui:tagBack.fill}} ne definiscono l’aspetto. Le lettere sono affondate nello strato inferiore, specchiate per leggersi correttamente girando la targhetta di lato; scegliendo {{ui:tagBack.back}} la targhetta viene mostrata capovolta al suo posto, mentre il piano e la vista restano come sono. Con {{ui:tagBack.fill}} un pezzo a sé di quel colore le riempie a filo; in un 3MF è un pezzo con un colore proprio. Una riga sola resta esattamente al centro; due o più righe che lì non ci stanno vengono spostate in alto o in basso. Se ancora non ci sta, le lettere si rimpiccioliscono, fino a 2,5 mm, e la scheda indica l’altezza; {{ui:tagBack.size}} è allora il valore massimo. Solo ciò che non ci sta nemmeno a 2,5 mm viene tagliato a 1 mm dal bordo e la scheda lo segnala. Con {{ui:tagBack.font}} il retro può avere un carattere proprio; in una targhetta il retro usa il carattere della targhetta finché non ne scegli un altro ({{ui:tagBack.fontSame}} è la prima scelta). Un carattere semplice sul retro aiuta quando un corsivo rende troppo largo un indirizzo e-mail. Il testo curvo non ha un retro.

![Una targhetta con il nome su due righe su una piastra rettangolare, e accanto le impostazioni della scheda Targhetta identificativa.](shot:name-tag-plate)

![Una targhetta vista da dietro: il lato Retro della scheda con un numero di telefono e un indirizzo e-mail, il testo è incassato nel lato inferiore.](shot:name-tag-back)

![Una targhetta capovolta: il canale per il cavo corre per tutta la lunghezza del lato inferiore; l'interruttore Canale per cavo e il diametro del cavo sono nella scheda a destra.](shot:name-tag-cable)

Ogni modifica si vede subito. La targhetta è un insieme: si sposta come un unico oggetto, ma ciascuno strato resta un corpo indipendente del proprio colore, come serve allo slicer per una stampa multicolore. Per arrotondare o smussare gli spigoli di un singolo strato, fai clic su {{ui:group.editBundle}} e selezionalo; vedi [Smussare gli spigoli e svuotare i corpi](chapter:edges-and-hollowing).

### Creare molti cartellini insieme

Digita i nomi in {{ui:textLayers.names}}, uno per riga, fino a un massimo di cento. Il pulsante sottostante indica quante targhette verranno create, per esempio “Crea 12 targhette”. Ogni targhetta ha gli stessi strati, dimensione delle lettere e foro per l’anello ed è un oggetto indipendente; vengono disposte in righe sotto alla prima, con 5 mm di distanza. Anche un testo semplice offre l’elenco dei nomi, più in basso nelle proprie impostazioni.

## Cartellini con icona

Una targhetta con icona è uguale a una targhetta identificativa, ma al posto delle lettere ha un’icona SVG, per esempio un cuore, una nuvola o il logo di un club. In cima c’è l’icona, sotto la stessa sagoma leggermente più larga in un secondo colore e, in basso, una piastra senza fori.

![Una targhetta con icona: un cuore in cima, un bordo più largo in un secondo colore e la piastra con foro per portachiavi.](shot:icon-tag)

- **Nuova targhetta con icona:** scegli {{ui:shape.iconTag}} nella libreria delle forme. Si apre una piccola finestra: fai clic su {{ui:iconTag.browse}}, scegli un file SVG, PNG o JPG, controlla l’anteprima, inserisci {{ui:iconTag.width}} della targhetta (nel punto più largo, senza la linguetta) e fai clic su {{ui:iconTag.ok}}. La targhetta appare al centro del piatto di stampa con gli stessi strati di una nuova targhetta identificativa.
- **Da un corpo creato con uno schizzo:** un SVG importato o uno schizzo disegnato da te offre {{ui:nameTag.makeLayers}} in cima alle impostazioni.

Il riquadro {{ui:iconTag.title}}, in cima alle impostazioni, contiene:

- **{{ui:iconTag.replace}}:** sostituisce l’icona con quella di un altro file SVG, PNG o JPG, mantenendo strati e larghezza.
- **{{ui:iconTag.iconWidth}}:** larghezza in millimetri della targhetta finita nel punto più largo, senza la linguetta del portachiavi. L’icona e gli strati sopra quello inferiore si adattano e restano allineati; uno strato più largo rimpicciolisce l’icona, non allarga la targhetta.
- **{{ui:nameTag.layers}}:** le stesse righe delle targhette identificative: colore, larghezza aggiuntiva, {{ui:nameTag.corners}}, altezza e {{ui:nameTag.noHoles}}, più **+** e **–**, da due a sei strati. La riga superiore contiene l’icona.
- **{{ui:nameTag.flush}}** e **{{ui:nameTag.flushDepth}}:** come su una targhetta identificativa: l'icona e il bordo affondano nello strato inferiore e tutti i colori finiscono su un'unica faccia piana.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** come su una targhetta: testo sul lato inferiore, per esempio un numero di telefono.
- **{{ui:nameTag.keyring}}:** come per le targhette identificative, crea un foro per l’anello attraverso tutti gli strati e una linguetta con estremità arrotondata sullo strato inferiore, oltre l’icona. {{ui:nameTag.keyringDiameter}} e {{ui:nameTag.keyringSide}} ne impostano dimensioni e posizione; {{ui:nameTag.side.free}} crea una linguetta autonoma, come per una targhetta identificativa. La linguetta segue il contorno dell’icona: se è molto irregolare, controlla come si unisce alla piastra. {{ui:nameTag.keyringAlong}} sposta la linguetta lungo il lato, come per la targhetta identificativa.
- **{{ui:iconTag.count}}:** numero di targhette da creare, da 1 a 100. {{ui:iconTag.fill}} calcola quante ne entrano sul piatto della stampante scelta nelle impostazioni; per loghi piccoli riempie l’intero piatto. Il pulsante sottostante le crea al centro del piatto di stampa, a 5 mm di distanza; la prima è la targhetta originale.

L’SVG deve avere contorni chiusi: un disegno composto solo da linee aperte non può diventare una targhetta. Un corpo creato da uno schizzo con riempimento a linea mantiene la forma; l’icona è l’area occupata dalla linea.

**Immagini PNG o JPG:** vengono ricalcate per crearne un contorno, mostrato nell’anteprima. In {{ui:iconTag.part}} scegli se usare la parte {{ui:iconTag.part.dark}} o {{ui:iconTag.part.light}} come icona; inizialmente viene scelta la parte che non corrisponde allo sfondo. Con uno sfondo trasparente c’è una terza scelta, {{ui:iconTag.part.whole}}: tutto ciò che non è trasparente, di qualunque colore, come un’unica forma piena senza le linee interne. Se l’immagine non ha trasparenza, la scelta è in grigio. I pixel trasparenti non fanno parte dell’icona. Anche un SVG che contiene solo un’immagine, come quando Inkscape salva una bitmap importata, viene ricalcato allo stesso modo. Il contorno segue i pixel, quindi un’immagine piccola avrà bordi irregolari: funzionano meglio immagini di almeno alcune centinaia di pixel. {{ui:iconTag.replace}} apre la stessa finestra con l’immagine, così scegli la parte anche lì; un SVG disegnato passa subito sulla targhetta.

## Codici QR

Un codice QR trasforma un testo o un indirizzo web in un motivo leggibile dalla fotocamera di un telefono: per esempio un link al tuo negozio su un cartello, il nome della rete Wi-Fi su un sottobicchiere o un numero di telefono su un portachiavi.

Scegli {{ui:shape.qrCode}} nella libreria delle forme. Si apre una finestra con il cursore già nel campo di testo:

- **{{ui:qrCode.text}}:** contenuto del codice. Premi Invio per generarlo; Maiusc+Invio inserisce una nuova riga. Sotto il campo puoi vedere quanto spazio è stato usato; dieresi e altri caratteri speciali occupano due byte. Se il testo è troppo lungo, il campo te lo segnala.
- **{{ui:qrCode.errorCorrection}}:** livello L, M, Q o H. Un livello più alto permette di leggere il codice anche se una parte è sporca o graffiata (L circa 7%, M 15%, Q 25%, H 30%), ma per lo stesso testo richiede più moduli e quindi ciascun modulo diventa più piccolo. Inizialmente è selezionato M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} crea il solo codice, alto 4 mm. {{ui:qrCode.style.raised}} lo mette in rilievo per 1 mm su una piastra bianca spessa 3 mm, come insieme a due colori, così una stampa multicolore realizza il codice scuro e la piastra chiara. {{ui:qrCode.style.engraved}} incide il codice per 1 mm nella piastra.
- **{{ui:qrCode.sizeBy}}:** inserisci {{ui:qrCode.sizeBy.width}}, cioè la larghezza totale del codice (inizialmente 40 mm), oppure la dimensione di un singolo modulo; l’altro valore compare sotto. Se i moduli sono più piccoli di 0,8 mm, appare un avviso. È una regola pratica per un ugello da 0,4 mm, non una garanzia: stampante, materiale, colori e telefono influiscono tutti sul risultato.
- **{{ui:qrCode.quietZone}}:** gli scanner hanno bisogno di un bordo vuoto largo quattro moduli attorno al codice. Su una piastra, il bordo fa parte della piastra; disattivalo solo se la piastra poggia su una superficie chiara più grande. Il codice semplice non ha un bordo proprio: lascia libero lo spazio attorno.
- **Altezze:** altezza del codice oppure, se è applicato a una piastra, altezza del rilievo o profondità dell’incisione e spessore della piastra.

![La finestra Codice QR: l'indirizzo scritto, sotto il codice pronto e il livello di correzione degli errori.](shot:qr-code)

Per un codice Wi-Fi che fa entrare gli ospiti nella rete con una scansione, scrivi la rete in {{ui:qrCode.text}} così: `WIFI:T:WPA;S:name;P:password;;`, con il nome della rete dopo S: e la password dopo P:. WPA vale anche per WPA2 e WPA3; per una rete aperta scrivi `T:nopass` e ometti la parte P:. Se il nome o la password contengono `\`, `;`, `,`, `:` o `"`, metti una barra rovesciata davanti a quel carattere.

L’anteprima mostra il codice così come verrà creato. {{ui:qrCode.ok}} lo posiziona al centro della piastra.

Il codice è un corpo come qualsiasi altro: puoi spostarlo, ruotarlo, ridimensionarlo (mantieni uguali larghezza e profondità, altrimenti il codice si deforma), raggrupparlo oppure trasformarlo in un foro e raggrupparlo con un tuo pezzo per inciderlo. Quando ridimensioni il codice, si ridimensiona l’intero motivo e ogni modulo resta quadrato.

Il riquadro {{ui:qrCode.title}} in cima alle impostazioni contiene il testo. Modificalo e fai clic su {{ui:qrCode.regenerate}}: il codice viene ricreato nella posizione e con la larghezza correnti. Livello di correzione, zona libera e tipo di rilievo o incisione restano invariati; per scegliere altre opzioni, crea un nuovo codice dalla libreria.

Scansiona il codice con il telefono prima di stamparlo e di nuovo dopo la stampa. I codici scuri su uno sfondo chiaro sono più facili da leggere; non tutti i telefoni riescono a leggere un codice chiaro su una piastra scura.

## Lettere luminose

Con {{ui:shape.lightLetters}} crei i pezzi di un'insegna luminosa: il nome di un negozio, APERTO per il bar, il nome di un bambino sopra il letto. Ogni lettera diventa un involucro, cavo all'interno e con lo spazio per una striscia LED, e un coperchio chiaro che va sul davanti.

Scegli {{ui:shape.lightLetters}} nella libreria delle forme, scrivi le tue parole in {{ui:lightLetters.text}} e scegli un carattere. Vanno bene anche i tuoi caratteri, e Invio inizia una nuova riga. L'immagine mostra l'insegna accesa: i punti sono i LED, dalle aperture tra le lettere passa il cavo e i tratti troppo stretti per la tua striscia diventano rossi. Una nota sotto elenca queste lettere e dice da quale altezza in su la striscia entra dappertutto.

![La finestra delle lettere luminose: la parola scritta e l'insegna accesa nell'immagine, con il percorso della sua striscia LED.](shot:light-letters)

Al posto di un testo puoi usare un {{ui:lightLetters.source.outline}}: seleziona prima un corpo piatto, per esempio un cuore, uno schizzo o un logo importato, e fai clic su {{ui:lightLetters.useSelection}}, oppure scegli un file SVG.

- **{{ui:lightLetters.depth}}:** se i LED sono troppo vicini al coperchio, si vedono come singoli punti. Come regola pratica, la distanza tra il coperchio e i LED dovrebbe essere almeno pari a quella tra un LED e l'altro: circa 17 mm con 60 LED al metro, 8 mm con 120. Le strisce COB non hanno punti visibili e possono stare più vicine. La nota sotto l'immagine fa il calcolo per la tua insegna.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, così si illumina anche il suo bordo, oppure a filo, {{ui:lightLetters.cover.in}}, con un bordo scuro. Stampalo in filamento bianco o traslucido, spesso da 1 a 2 mm. {{ui:lightLetters.cover.fused}} è per le stampanti a più colori: coperchio e parete diventano un unico pezzo, e il fondo con la striscia si inserisce a pressione da dietro.
- **{{ui:lightLetters.clearance}}** e **{{ui:lightLetters.grip}}:** il gioco parte da quello della tua stampante, una volta che l'hai misurato con la [prova di accoppiamento](chapter:printing). Piccole nervature sul coperchio lo tengono senza colla. Stampa prima una sola lettera: se il coperchio è troppo stretto, dagli più gioco; se è lento, più presa.
- **{{ui:lightLetters.section.strip}}:** scegli la sua larghezza; quasi tutte sono larghe 8 o 10 mm. In piano illumina direttamente il coperchio, ma una striscia normale non si piega di lato, quindi nelle curve tagliala sui suoi segni. {{ui:lightLetters.stripPlace.wall}} segue ogni curva ed entra in lettere più sottili. Una scanalatura o due guide basse possono mostrare dove va. In una forma larga come un cuore corre su più file.
- **{{ui:lightLetters.section.mounting}}:** un foro per il cavo nella prima lettera o in ognuna, aperture da lettera a lettera, e fori per viti o asole a buco di serratura nel fondo. In {{ui:lightLetters.base}} unisci le lettere con una barra dietro, con una piastra che segue il loro contorno o con un rettangolo; altrimenti ogni lettera è un corpo a sé, il che va bene per insegne più grandi del piano di stampa.
- **Posizioni a scelta:** i punti blu nell'immagine sono il foro del cavo e i fori di fissaggio. Trascinane uno dove lo vuoi, oppure selezionalo e usa i tasti freccia. Un foro del cavo trascinato su una parete esce attraverso quella parete, così il cavo può uscire anche di lato o in basso. {{ui:lightLetters.addCable}} e {{ui:lightLetters.addMount}} ne aggiungono uno, un doppio clic ne toglie uno, e {{ui:lightLetters.placesReset}} lascia di nuovo le posizioni al programma.
- **{{ui:lightLetters.section.stand}}:** per un'insegna che sta su uno scaffale o su un bancone. {{ui:lightLetters.stand.each}} ti lascia disporre le lettere liberamente, {{ui:lightLetters.stand.linked}} si incastrano sui lati con code di rondine, e {{ui:lightLetters.stand.whole}} porta tutta la parola. Le lettere si infilano da dietro con una coda di rondine che usa lo stesso gioco dei coperchi. La base è cava: il cavo scende attraverso il piede della lettera ed esce da una tacca nel bordo inferiore. Con {{ui:lightLetters.standScrews}} riceve dei fori per fissarla a un'asse. L'immagine piccola la mostra dall'alto, e anche lì trascini i punti.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} mette ogni pezzo in piano, pronto per lo slicer. {{ui:lightLetters.layout.assembled}} mostra l'insegna finita.

{{ui:lightLetters.ok}} costruisce i pezzi come corpi CAD esatti in un unico insieme. In un file 3MF o STEP sono corpi separati, gli involucri scuri e i coperchi chiari. L'insegna conserva le sue impostazioni: {{ui:lightLetters.edit}} nelle sue proprietà riapre la finestra e la ricrea dove si trova.

Qualche consiglio per il montaggio: un involucro scuro o nero trattiene la luce all'interno, e una striscia bianca sotto un coperchio bianco è la più luminosa. Prova la striscia, poi mettila al suo posto prima di premere i coperchi. Usa solo strisce a bassa tensione (5, 12 o 24 V) con un alimentatore adatto, mai la tensione di rete in un involucro stampato. Il PLA si ammorbidisce a circa 55 °C; per strisce potenti, una vetrina calda o l'esterno, meglio PETG o ASA.

## Supporto per tubo LED

{{ui:shape.tubeHolder}} apre la stessa finestra per un'insegna senza coperchi: un canale aperto in cui si infila a pressione un tubo LED, quello flessibile in silicone venduto come neon flex. Con {{ui:lightLetters.form}} passi dall'uno all'altro, così ogni parola si può fare in entrambi i modi.

Prendi un corpo piatto, un SVG o un testo. Va bene anche una linea non chiusa: un SVG senza riempimento, oppure uno schizzo in cui è attivo {{ui:sketch.strokeOn}}. {{ui:lightLetters.way}} decide se il canale segue il bordo della forma o il centro dei suoi tratti.

- **{{ui:lightLetters.tubeSize}}** e **{{ui:lightLetters.proud}}:** un tubo alto 12 mm che sporge di 4 mm sta dentro il canale per 8 mm.
- **{{ui:lightLetters.bend}}** e **{{ui:lightLetters.corners}}:** un tubo curvato troppo si piega e in quel punto resta buio. Il canale si arrotonda per lui, oppure il tubo si taglia nell'angolo. Dove non basta, l'immagine è rossa e la nota sotto dice da quale dimensione in su il tubo ci sta.
- **{{ui:lightLetters.endRoom}}** e **{{ui:lightLetters.cutStep}}:** la finestra elenca i pezzi da tagliare, lettera per lettera. Un tubo non ha diramazioni: dove i tratti si incontrano, un pezzo prosegue e l'altro finisce accanto.
- **{{ui:lightLetters.tubeClearance}}** e **{{ui:lightLetters.grip}}:** stampa prima un pezzo corto e provalo con il tuo tubo; ci sono differenze di qualche decimo di millimetro.

Ogni pezzo ha bisogno dei suoi cavi. Escono dai fori alle estremità e si collegano dietro l'insegna. Compra prima il tubo: la sua descrizione indica la misura, il raggio di curvatura e dove si può tagliare.

## Testo su un arco circolare

Vuoi che il testo segua il bordo di una moneta, un coperchio o un anello invece di procedere in linea retta? Usa l’impostazione {{ui:prop.textCurved}}.

![Il testo segue un cerchio. Tutte le lettere poggiano sulla stessa linea.](shot:curved-text)

Attivandola, il testo segue il cerchio. Tutte le lettere poggiano sulla stessa linea di base e hanno una spaziatura uniforme, come nel testo normale. Ci sono cinque impostazioni:

- **{{ui:prop.textRadius}}** (da 5 a 5000 mm): raggio del cerchio su cui si dispone la linea di base delle lettere. Le lettere restano al loro posto; cambia solo la loro curvatura. Il cursore arriva a 500 mm; i valori più grandi si digitano nel campo.
- **{{ui:prop.textLetterWidth}}** (da 25 a 400 %): quanto è larga ogni lettera, in percentuale rispetto alla sua larghezza originale. Sotto 100 le lettere si stringono, sopra si allargano; l'altezza resta, e l'arco che occupano si allunga o si accorcia con loro. Per esempio per una scritta alta e stretta su una moneta. Nel testo dritto lo fa {{ui:prop.textStretch}} con la cornice.
- **{{ui:prop.textFullCircle}}:** Chiude il cerchio: le lettere vengono distribuite in modo uniforme lungo tutto il giro, così lo spazio tra l'ultima lettera e la prima è uguale a quello tra le altre. Ad esempio per un anello datario ("1 2 3 … 31"), un quadrante o una scala. Se il testo contiene spazi, anche nella giunzione c'è uno spazio. La giunzione si trova di fronte al centro del testo; ruota il testo per spostarla. Le lettere mantengono la loro dimensione, solo un testo troppo lungo per il cerchio si rimpicciolisce. Senza questa opzione un testo occupa al massimo l'84 % del cerchio. Non disponibile con {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** sposta il testo dalla parte superiore a quella inferiore del cerchio. Le lettere sono rivolte verso il centro.
- **{{ui:prop.textFlipped}}:** capovolge solo le lettere, per renderle leggibili dall’altro lato. Il testo resta nella stessa posizione sul cerchio.

Finché il testo è selezionato, un sottile cerchio azzurro mostra la circonferenza su cui corre la linea di base, con una piccola croce al centro. Aiuta a centrare il testo su un oggetto rotondo e a trovare un raggio adatto. Segue il raggio ed è solo un aiuto visivo, mai parte del modello.

**Il riquadro avvolge le lettere.** Le sue dimensioni e il suo centro sono quelli della scritta, quindi misure, maniglie, allineamento e il controllo del volume di stampa si riferiscono a ciò che viene stampato. Un testo che chiude il suo cerchio ({{ui:prop.textFullCircle}}) mantiene il centro del cerchio come proprio centro: allineato al centro con un cilindro o un anello, vi si posa concentrico. Quando trascini una maniglia, raggio e dimensione delle lettere crescono insieme, così la scritta non si deforma. Il testo curvo dei progetti salvati in precedenza si apre con questo riquadro; le sue lettere restano dov'erano. Qualsiasi altro testo curvo gira intorno a un disco o a un anello con {{ui:inspector.textCentreOnCircle}} nelle sue impostazioni: posa il testo sul corpo, fai clic e il testo si sposta in modo che il suo cerchio sia centrato su quel corpo.

> **Suggerimento:** nella parte superiore del cerchio, le lettere si trovano all’esterno della linea di base; con {{ui:prop.textInward}} si spostano all’interno, rivolte verso il centro. Per far stare il testo su un disco, la somma del raggio e dell’altezza delle lettere deve essere inferiore al raggio del disco.

## Testo su una curva propria

La scritta deve seguire un'onda o il contorno di un pezzo invece di un cerchio? Attiva {{ui:prop.textPath}} nelle impostazioni del testo. All'inizio il testo segue un'onda dolce. Fai clic su {{ui:inspector.editTextPath}} o doppio clic sul testo: la linea si apre nella vista schizzo, con gli altri corpi intorno. Disegnala come vuoi, con rette, archi o curve, e termina lo schizzo.

![Un testo che segue una propria linea ondulata, visto dall'alto, con l'interruttore Su una curva propria attivato nelle impostazioni.](shot:text-path)

- Deve essere una sola linea, aperta o chiusa.
- Il testo è centrato sulla linea e si legge da sinistra a destra. Su una linea chiusa corre all'esterno in senso orario, con il centro in alto.
- **{{ui:prop.textPathUpright}}:** Le lettere restano diritte invece di inclinarsi con la linea.
- **{{ui:prop.textPathOtherSide}}:** Mette il testo dall'altro lato della linea; allora corre nella direzione opposta.
- Un testo troppo lungo per la linea riceve lettere più piccole. Nelle curve strette le lettere possono toccarsi o sovrapporsi; aiuta una curva più ampia o più {{ui:prop.textSpacing}}.

La linea resta dov'è quando cambi le parole o la dimensione delle lettere. Si vede solo finché il testo è selezionato e non fa mai parte del modello.

## Braille

{{ui:shape.braille}} trasforma il testo in cupole in rilievo di braille inglese secondo la norma ISO 17049. Scegli {{ui:braille.grade1}} (predefinito, lettera per lettera) o {{ui:braille.grade2}} (contrazioni inglesi UEB, caricato su richiesta) in {{ui:braille.grade}}. Scrivi una o più righe in {{ui:braille.text}}: segni di maiuscola, numero, lettera dopo le cifre e punteggiatura vengono aggiunti automaticamente. Puoi anche incollare direttamente caratteri braille Unicode a 6 punti (`U+2800`–`U+283F`, con `U+2800` come cella vuota) con ogni scelta, da soli o mescolati a testo normale. I motivi a 8 punti (`U+2840`–`U+28FF`) e gli altri caratteri non supportati vengono omessi ed elencati subito sotto il campo. Un testo che è già braille in forma ASCII (BRF), come lo scrive un programma di trascrizione o un font braille, si inserisce con {{ui:braille.gradeAscii}}: ogni carattere diventa una cella e non viene tradotto nulla.

![Una piastra braille: il testo in punti su una piastra di base, con testo, grado e piastra di base nelle impostazioni.](shot:braille)

Le misure partono dai valori predefiniti ISO 17049: 1,5 mm per {{ui:braille.dotDiameter}}, 0,5 mm per {{ui:braille.dotHeight}}, 2,5 mm per {{ui:braille.dotSpacing}}, 6,0 mm per {{ui:braille.cellSpacing}} e 10,0 mm per {{ui:braille.lineSpacing}}. Un valore fuori dall’intervallo ISO 17049 mostra un suggerimento discreto senza bloccare e {{ui:braille.resetIso}} ripristina tutti e cinque i parametri.

Con {{ui:braille.plate}} attiva (predefinita), i punti poggiano su una piastra piana (spessore 2 mm, margine 3 mm) da posizionare sul modello come ultimo passo. Disattiva {{ui:braille.plate}} per avere solo i punti sul piano di lavoro, pronti da unire a una superficie.

Per tutelare lo standard braille, le maniglie di ridimensionamento non deformano mai i punti: con {{ui:braille.plate}} attiva, trascinare o digitare larghezza o profondità modifica solo la piastra lungo quell'asse (mai meno della griglia di punti, con i punti centrati) e la maniglia dell'altezza modifica solo {{ui:braille.plateThickness}}. Modificare {{ui:braille.text}} mantiene la dimensione personalizzata della piastra finché i punti ci stanno e la amplia se necessario; modificare {{ui:braille.margin}} ripristina un bordo uniforme sui quattro lati. Con {{ui:braille.plate}} disattivata non viene mostrata alcuna maniglia di dimensione. Fino a 1200 punti il corpo è un solido CAD esatto con cupole sferiche, quindi l'esportazione STEP e gli strumenti per gli spigoli funzionano direttamente.

> **Consiglio:** Stampa con un ugello da 0,4 mm appoggiando la piastra in piano con i punti rivolti verso l’alto per ottenere cupole lisce e leggibili.
