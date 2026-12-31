---
title: "Schizzi: dal contorno al corpo"
summary: Disegnare un contorno piatto, arrotondarne o smussarne gli angoli e trasformarlo in un corpo estrudendolo o ruotandolo.
---

Non tutto si può costruire combinando forme di base. Per creare pezzi con un contorno personalizzato, come una staffa, il profilo di un dente o un vaso, prima si disegna il **contorno** e poi lo si trasforma in un corpo. A questo serve la modalità Schizzo.

## Iniziare uno schizzo

In alto, passa da {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}. Nel gruppo {{ui:sketch.group.create}} della barra degli strumenti trovi affiancati tre pulsanti, uno per ciascun tipo di corpo che puoi ottenere dal contorno:

- **{{ui:sketch.extrude}}:** il contorno viene estruso verso l’alto, come con un tagliabiscotti.
- **{{ui:sketch.revolve}}:** il contorno ruota attorno a un asse, come su un tornio. Puoi creare vasi, tazze, coni e qualsiasi forma rotonda.
- **{{ui:sketch.sweep}}:** il contorno segue un percorso, per esempio per creare una canalina che gira un angolo, un condotto o un anello attorno a una forma. Vedi [Estrudere lungo un percorso](#estrudere-lungo-un-percorso) qui sotto.

L’editor mostra un foglio con una griglia: è la superficie su cui disegnare.

Lo schizzo poggia sul piano di lavoro. Per disegnare su una faccia di un corpo, per esempio per un contorno che deve iniziare più in alto, appoggia prima il piano di lavoro su quella faccia con [[W]] (vedi [Vista e piano di lavoro](chapter:view-and-workplane)), poi inizia lo schizzo.

## Disegnare

In modalità Schizzo, la barra degli strumenti è divisa in sezioni. Qui sotto ogni strumento ha la propria scheda: cosa fai, un passaggio per riga, e dopo la freccia cosa succede. Il tasto a destra su una scheda seleziona lo strumento.

### Strumenti di disegno

::: icon=line {{ui:sketch.line}} | [[1]]
= Disegna linee rette da un punto all'altro.
Fai clic sui punti uno dopo l’altro.
Tieni premuto [[Maiusc]] per agganciare la nuova linea a incrementi di 15°, comprese le direzioni orizzontale e verticale.
Un tocco su [[X]] o [[Y]] tiene invece la linea esattamente orizzontale o verticale finché non fai clic; una linea tratteggiata e un avviso in alto lo mostrano, e lo stesso tasto di nuovo la sblocca.
Mentre disegni, la rotellina del mouse esegue lo zoom. Tieni premuto [[Z]] mentre la giri per allungare o accorciare un po' la linea: 0,01 mm per scatto, 0,1 mm se tieni premuto anche [[Maiusc]].
=> La lunghezza e l’angolo della nuova linea compaiono vicino al puntatore.
Per digitare quanto deve essere lunga, vedi [Disegnare linee con valori numerici](#disegnare-linee-con-valori-numerici).
> Un punto su cui fai clic finisce sulla griglia di aggancio impostata in {{ui:inspector.snapGrid}}, a meno che non si agganci a un angolo o a un punto medio vicino. Tenendo premuto [[Maiusc]] ha la precedenza il passo di 15°: la lunghezza procede comunque a passi di griglia, ma l’estremità può cadere tra le linee della griglia.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Disegna un arco di cerchio passante per tre punti.
Fai clic sulle due estremità dell’arco.
Fai clic su un terzo punto attraverso cui deve passare l’arco.
=> Fino al terzo clic un’anteprima segue il puntatore; dopo quel clic il messaggio indica il raggio.
=> Un’estremità cliccata su un punto esistente si unisce a esso, così un arco può chiudere un contorno.
[[Esc]] elimina i punti inseriti finora; un secondo [[Esc]] torna a {{ui:sketch.select}}.
> Una volta disegnato, l’arco è geometria normale composta da punti e curve: puoi spostarlo, tagliarlo o cancellarlo come qualsiasi altra linea.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Disegna curve di Bézier con maniglie da trascinare in ogni punto.
Fai clic su un punto e trascina nella direzione in cui la linea deve proseguire, come con lo strumento Penna di Illustrator o Inkscape.
=> Più trascini, più la curva si piega.
=> Anche il tratto verso il nuovo punto si incurva mentre trascini, così vedi subito il risultato.
=> Quando rilasci, si incurva anche la linea tratteggiata verso il puntatore: mostra il tratto successivo così come lo disegnerebbe un clic.
> Arrivi da Tinkercad e vuoi solo fare clic sui punti? Scegli {{ui:sketch.smooth}}.
> Il primo tratto si curva all’inizio solo se trascini anche sul primo punto. Con un semplice clic la linea ne esce dritta; per curvarla dopo, seleziona il punto con {{ui:sketch.select}} e trascina la sua maniglia.
> Un punto su cui fai solo clic non tira nulla: tra due punti cliccati la linea resta dritta, come in Tinkercad. Le sue maniglie compaiono comunque, così puoi curvarla in seguito.
> Con {{ui:sketch.bezierSplit}} ([[8]]) attivo nel gruppo Disegna, i nuovi punti Bézier trascinati nascono subito con maniglie separate: mentre trascini escono comunque simmetriche, poi ogni lato si regola da solo e layerling ricorda l’interruttore.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Traccia una curva fluida attraverso i punti cliccati.
Fai clic sui punti uno dopo l’altro.
=> Traccia un percorso fluido attraverso i punti su cui fai clic.
> Ai due estremi di una linea aperta la curva va dritta verso il punto successivo, quindi il primo e l’ultimo tratto si curvano meno degli altri. Per curvarne uno di più, seleziona il suo punto finale con {{ui:sketch.select}} e trascina la sua maniglia. In un contorno chiuso tutti i punti si curvano allo stesso modo.
:::

::: Chiudere o terminare una linea
Per chiudere il contorno, alla fine fai clic di nuovo sul primo punto.
Per terminare la serie di linee senza chiudere il contorno, fai clic destro senza spostare il puntatore oppure fai doppio clic sull’ultimo punto.
Anche [[Esc]] termina la serie, e lo strumento resta attivo per la linea successiva; un secondo [[Esc]] torna a {{ui:sketch.select}}.
Se a metà della serie passi a {{ui:sketch.line}}, {{ui:sketch.bezier}} o {{ui:sketch.smooth}}, la linea prosegue dall’ultimo punto.
=> Un corpo nasce solo da un contorno **chiuso**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Disegna tratti a mano libera che diventano punti e curve modificabili.
Disegna con la penna, un dito o il mouse, come sulla carta.
=> Quando lo sollevi, la linea diventa punti normali: un angolo dove ha svoltato bruscamente, punti morbidi in mezzo, solo quanti ne servono alla forma, così ognuno si può trascinare dopo.
Ingrandisci per i dettagli fini: più guardi da vicino, più la linea segue fedelmente la tua mano.
=> Una linea che finisce dove è iniziata si chiude in un contorno che può diventare un corpo; una aperta resta una linea, per {{ui:sketch.stroke}} o come percorso lungo cui estrudere.
Inizia su linee o su un’immagine modello per ricalcare un’immagine a mano.
Inizia o termina un tratto su un’estremità aperta per proseguire quella linea, così una forma si può disegnare in più tratti.
> Il tratto non segue la griglia di aggancio, così segue la tua mano. Un punto che trascini dopo invece vi si aggancia, a meno che {{ui:inspector.snapGrid}} non sia disattivato.
:::

> Finché non stai disegnando una linea, [[1]]–[[5]] selezionano uno strumento di disegno e [[6]]–[[8]] attivano e disattivano {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; mentre ne tracci una, le cifre ne digitano la lunghezza (vedi sotto). Con {{ui:sketch.select}} e linee o punti selezionati, [[1]]–[[3]] li modificano invece: [[1]] rende dritte le linee e a spigolo i punti, [[2]] trasforma le linee in curve e [[3]] rende morbidi i punti. [[8]] separa le maniglie dei punti morbidi selezionati. Senza selezione scelgono lo strumento come prima.

> Mentre tracci una linea, una curva o un arco, i tasti freccia spostano il punto successivo di un passo di griglia ([[Maiusc]] per un passo più grande, [[Alt]] per un passo fine), mostrando la linea di anteprima con lunghezza e angolo come di consueto; [[Enter]] posiziona il punto lì e muovendo di nuovo il mouse il controllo torna al puntatore.

### Forme

::: {{ui:sketch.addShape}}
= Inserisce un contorno pronto come rettangolo, cerchio, poligono o stella.
Scegli un contorno già pronto: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (un disco con fori), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, un {{ui:sketch.polygon}} o una {{ui:sketch.star}}.
Fai clic su una forma per portarla con il puntatore e clicca dove posarla (con {{ui:workspace.cruise}} disattivato viene inserita all’origine dello schizzo; [[Esc]] annulla), oppure trascinala dal menu nella posizione desiderata. La nuova forma resta subito selezionata.
In fondo al menu, {{ui:sketch.polygonSides}} imposta il numero di lati del poligono e di punte della stella, e {{ui:sketch.starInner}} quanto le rientranze della stella si avvicinano al centro (dal 10 al 90 percento del raggio esterno).
=> Entrambi i valori si applicano alla forma successiva che aggiungi.
=> Come tutte le forme dello schizzo, in seguito sono normali punti d’angolo, che puoi spostare, arrotondare o smussare uno per uno.
> Il rettangolo parte con la larghezza e la profondità impostate per il parallelepipedo in {{ui:workspace.shapeDefaults}} nelle impostazioni, il cerchio e l’ellisse con la larghezza del cilindro; senza un valore proprio, e per le altre forme, partono da 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Importa un file SVG come linee e curve nello schizzo nelle sue dimensioni reali.
Porta un file SVG direttamente nello schizzo come linee e curve di Bézier dal gruppo {{ui:sketch.group.draw}} — funzionano sia i contorni chiusi sia i tratti aperti, nella dimensione indicata dal file. Se il file indica la dimensione della pagina in millimetri, centimetri, pollici o punti (`width="14.9906mm"`), come fanno le esportazioni di CorelDRAW, Illustrator o Inkscape, ottieni proprio quella dimensione, per quanto fine sia la griglia di coordinate del file; un file senza tale dimensione viene letto con un'unità pari a un millimetro.
Scegli {{ui:sketch.importSvgConstruction}} per importare tutte le linee come linee di costruzione in un solo passaggio, pronte come percorso di sweep.
=> Le linee importate restano selezionate così puoi spostarle, scalarle o posizionarle subito, e [[Ctrl]]+[[Z]] annulla l’intera importazione in un solo passaggio.
:::

::: Contorni sovrapposti
Sovrapponi due contorni chiusi.
=> Restano due corpi che si uniranno nell’editor 3D; la sovrapposizione non crea un foro.
=> Spostare i contorni non unisce le linee nei punti in cui si incrociano, quindi puoi separarli di nuovo.
Se invece disegni una linea che attraversa altre linee, layerling inserisce un punto a ogni intersezione.
> Un foro si ottiene solo da un contorno interamente contenuto in un altro.
:::

### Selezionare e modificare

::: icon=select {{ui:sketch.select}}
= Seleziona, sposta, ridimensiona e ruota punti, linee e contorni.
Fai clic su un punto o una linea e trascinalo per spostarlo.
Fai clic all’interno di un contorno chiuso per selezionare tutto il contorno; all’interno di un foro selezioni il foro.
=> Puoi trascinarlo o ridimensionarlo subito.
Tieni premuto [[Maiusc]] e fai clic per aggiungere o rimuovere dalla selezione un punto, una linea o un contorno chiuso, così puoi spostarne diversi insieme.
Trascina un riquadro nello spazio vuoto per selezionare tutto ciò che contiene; tieni premuto [[Maiusc]] mentre trascini per aggiungere alla selezione.
Trascina una linea per spostarla dalle sue due estremità, oppure tutta la selezione se ne fa parte.
I tasti freccia spostano la selezione di un passo della griglia, con [[Maiusc]] di un passo più ampio.
Tieni premuto [[Maiusc]] mentre trascini per vincolare il movimento a un solo asse.
Tocca [[X]] o [[Y]] mentre trascini per tenere lo spostamento su quell’asse finché non lasci; lo stesso tasto di nuovo lo sblocca.
Gira la rotellina del mouse durante il trascinamento per portare l'elemento un passo più avanti nella direzione del trascinamento; quello che la rotellina aggiunge resta finché non rilasci.
:::

::: Il riquadro attorno alla selezione
Trascina una maniglia d’angolo per modificare insieme larghezza e altezza; tieni premuto [[Maiusc]] per mantenere le proporzioni e [[Alt]] per ridimensionare rispetto al centro (combinabile con [[Maiusc]]).
Trascina una maniglia laterale per modificare una sola direzione (con [[Alt]], simmetricamente rispetto al centro).
Fai clic sull’indicatore della larghezza o dell’altezza per digitare una nuova misura, anche come somma (“60+12,5”) o in percentuale (“150%”).
Trascina le frecce curve oltre gli angoli per ruotare l’intera selezione attorno al proprio centro.
=> Il valore sopra il puntatore mostra l’angolo; tenendo premuto [[Maiusc]] procede a scatti di 15°.
=> Mentre ruoti compare un anello: con il puntatore all’interno la rotazione scatta a incrementi di 22,5°, all’esterno procede a gradi interi, indipendentemente dalla griglia.
[[R]] ruota un intero contorno chiuso di 45° a ogni pressione.
Gira la rotellina del mouse mentre tieni una maniglia per rendere la selezione un passo più grande o più piccola, o per ruotarla di un passo in più. Nella rotazione uno scatto vale 0,1°, oppure 0,01° con [[Ctrl]], quindi si ottengono anche frazioni di grado.
:::

::: La barra sopra lo schizzo
{{ui:sketch.keepProportions}} mantiene le proporzioni senza [[Maiusc]]: angoli e lati ridimensionano allora allo stesso modo in entrambe le direzioni e, digitando una larghezza o un’altezza, cambia anche l’altra misura.
=> layerling ricorda l’interruttore.
I campi X e Y mostrano dove si trova il centro della selezione, nell’unità dell’area di lavoro, a partire dall’origine dello schizzo. Digita un valore per spostarla esattamente lì, per esempio un foro a 12 mm dal centro. Y cresce verso l’alto, come nell’editor 3D.
Con due o più contorni selezionati, la barra li allinea: a sinistra, al centro o a destra, e in alto, al centro o in basso, rispetto al riquadro che li racchiude tutti.
=> Ogni contorno si sposta per intero e mantiene la propria forma; centrati in entrambe le direzioni, due cerchi diventano un anello.
:::

::: Bloccare un contorno | [[Ctrl]]+[[L]]
Fai clic su {{ui:sketch.lockOutline}} nella barra per bloccare il contorno selezionato, come un corpo bloccato nell’editor 3D.
=> Non può più essere spostato, ridimensionato, ruotato o modificato. Le sue linee diventano più chiare, i suoi punti grigi e le maniglie del riquadro diventano grigie e non rispondono più.
=> Le linee possono comunque iniziare dai suoi angoli.
=> Quando allinei più contorni, quello bloccato resta dov’è e gli altri si allineano a esso.
Per sbloccarlo, fai clic sul lucchetto nel suo angolo mentre è selezionato, oppure fai clic su {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Aggiunge punti su una linea o li rimuove mantenendo chiuso il contorno.
Fai clic su un tratto per aggiungere un punto.
=> Lo strumento resta selezionato, così puoi aggiungere più punti uno dopo l’altro.
Con {{ui:sketch.select}}, anche un doppio clic su una linea aggiunge lì un punto.
Fai clic su un punto per rimuoverlo.
=> layerling unisce i due punti vicini, mantenendo chiuso il contorno.
=> A un’intersezione, per esempio dove una linea taglia un cerchio, vengono uniti i tratti che proseguono diritti: arco con arco, linea con linea, e il cerchio resta rotondo.
:::

::: icon=erase {{ui:sketch.erase}}
= Elimina punti, linee o singoli tratti d'arco su cui clicchi o trascini.
Fai clic su un punto o una linea per rimuoverlo.
Trascina un riquadro su più elementi per rimuovere tutto ciò che contiene.
Con qualcosa selezionato, il pulsante cancella la selezione.
Per eliminare solo un tratto di cerchio, per esempio per un angolo arrotondato, fai clic esattamente su quel tratto d’arco tra due punti.
=> Il resto rimane.
:::

::: Chiudere una fessura
Trascina un’estremità aperta sull’altra, per esempio dopo aver cancellato un lato di un esagono.
=> Vi si aggancia e le due diventano un unico punto, così il contorno è di nuovo chiuso.
:::

::: icon=image {{ui:sketch.addImage}}
= Posiziona un'immagine modello sotto lo schizzo per ricalcarla.
Inserisci un’immagine modello sotto lo schizzo per ricalcarla, vedi [Usare un’immagine come modello](#usare-un-immagine-come-modello).
:::

### Appunti e cronologia

::: Copia, incolla, duplica, elimina
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} e {{ui:editor.tool.delete}} agiscono sui punti, sulle linee e sulle immagini selezionate, come nell’editor 3D; [[Ctrl]]+[[X]] taglia.
=> Gli elementi incollati o duplicati finiscono accanto all’originale con uno spazio di almeno 10 mm, a passi interi della griglia di aggancio, in un punto libero dove non toccano alcuna linea esistente, così non vengono mai uniti a ciò che è già presente.
=> Restano selezionati, così puoi trascinarli subito al loro posto.
=> Per mettere una copia dove vuoi, seleziona più parti (o un’immagine modello), tieni premuto [[Alt]] ([[Option]] su Mac) e trascina una delle loro linee, l’interno del riquadro o l’immagine. Una sola linea selezionata viene invece curvata da questo trascinamento.
=> Se poi premi [[Ctrl]]+[[D]], la copia successiva prosegue dello stesso spostamento, come nell’editor 3D: un trascinamento e qualche pressione bastano per un’intera fila. Lo stesso vale per una copia che hai spostato dopo averla duplicata. Queste copie possono anche toccare o incrociare altre linee. Appena selezioni qualcos’altro, oppure ruoti o ridimensioni la copia, la successiva torna su un punto libero.
{{ui:sketch.undo}} e {{ui:sketch.redo}} fanno un passo indietro e di nuovo avanti.
:::

### Note

::: {{ui:editor.tool.note}} | [[N]]
Fai clic su {{ui:editor.tool.note}} sotto {{ui:sketch.viewControls}}, poi fai clic dove inserire la nota: ovunque, anche su una linea.
Trascina il fermaglio per spostarla; un clic sul fermaglio comprime la scheda.
=> Le note di uno schizzo appartengono al suo corpo: nella vista 3D stanno sopra un corpo estruso o estruso lungo un percorso e sul profilo disegnato di uno ruotato, e si spostano con lui.
=> Riaprendo lo schizzo compaiono tutte le note del corpo, comprese quelle inserite in 3D.
{{ui:sketch.undo}} annulla una nota come una linea e {{ui:sketch.cancel}} scarta ciò che è cambiato nelle note.
> Maggiori dettagli nel capitolo [Misurazioni e annotazioni](chapter:measuring-and-notes).
:::

### Vista e misure

::: Spostare la vista
Sposta la vista con il tasto centrale del mouse oppure con [[Maiusc]] o [[Ctrl]] insieme al tasto destro, come nell’editor 3D. Anche trascinando con il tasto sinistro mentre tieni premuto [[Ctrl]] sposti la vista.
Senza tasto centrale, per esempio sul touchpad di un portatile, {{ui:camera.showScrollbars}} in {{ui:camera.controls}} dà allo schizzo le stesse due barre di scorrimento dell’editor 3D: una in basso e una lungo il bordo destro.
Senza nulla selezionato, anche [[Ctrl]] e i tasti freccia la fanno scorrere: un decimo della vista a ogni pressione, metà anche con [[Maiusc]]; lo schizzo si sposta nella direzione indicata.
[[Home]] mostra di nuovo l’intero piano di lavoro, [[F]] ingrandisce la selezione (senza selezione fa lo stesso di [[Home]]) e [[+]] e [[−]] ingrandiscono e rimpiccioliscono, come nell’editor 3D.
Senza nulla selezionato, fai doppio clic su un punto vuoto per portarlo al centro della vista.
> {{ui:workspace.doubleClickCentersView}} nelle impostazioni disattiva il doppio clic.
:::

= {{ui:sketch.showMeasurements}} nasconde e mostra lunghezze delle linee, angoli e coordinate dei punti nello schizzo.

::: Misure
Fai clic su una linea o su un punto.
=> Lo schizzo mostra la lunghezza della linea oppure, per un punto, le lunghezze delle linee che vi si incontrano.
{{ui:sketch.showMeasurements}} nella barra della vista a sinistra nasconde e mostra queste misure quando sono d’intralcio, per esempio mentre modelli le curve. Con il puntatore fermo su un punto, una piccola etichetta accanto mostra X e Y del punto, nell’unità dell’area di lavoro, a partire dall’origine dello schizzo, e segue il punto mentre lo trascini; il pulsante nasconde anche questa etichetta.
{{ui:camera.tapeTools}} nella barra della vista a sinistra misura la distanza tra due punti; continua a funzionare anche con le misure nascoste.
:::

![Un contorno a forma di L. Nel punto d’angolo selezionato in alto a sinistra sono indicate in millimetri le lunghezze delle due linee e, in gradi, l’angolo tra loro.](shot:sketch-outline)

::: Digitare una lunghezza
Fai clic sull’etichetta della misura di una linea retta e digita la lunghezza.
[[Enter]] la applica, [[Esc]] annulla.
=> La linea mantiene la propria direzione, il punto iniziale resta fermo e le linee all’altra estremità la seguono. Se è selezionato un punto finale, si sposta quello.
[[Alt]]+[[Enter]] allunga invece la linea da entrambi i lati attorno al suo centro.
=> Sulle curve, l’etichetta mostra solo la lunghezza.
:::

## Disegnare linee con valori numerici

Dopo aver impostato il primo punto con {{ui:sketch.line}} o {{ui:sketch.smooth}}, digita un numero: accanto alla linea si aprono due campi, {{ui:sketch.typedLength}} nell’unità dell’area di lavoro e {{ui:sketch.typedAngle}} in gradi. [[<]] o [[Tab]] sposta il cursore sul campo dell’angolo: per esempio, “50<30” crea una linea lunga 50 mm con un angolo di 30°, come in AutoCAD. [[Enter]] fissa il punto e puoi digitare subito la misura della linea successiva; [[Esc]] chiude i campi senza terminare la serie di linee.

L’angolo si misura in senso antiorario a partire da destra: 0° verso destra, 90° verso l’alto, 180° verso sinistra e 270° verso il basso. Se lasci vuoto il campo dell’angolo, la linea segue il puntatore: inserisci soltanto la lunghezza e indica la direzione con il mouse. Le somme, come “40+12,5”, funzionano in entrambi i campi. Se il punto dovesse finire troppo lontano dalla piastra, il campo te lo segnala e resta in attesa di un altro valore.

## Curvare un lato rettilineo

Seleziona una linea retta e fai clic su {{ui:sketch.curveLine}} nella barra che appare: il lato si incurva verso l’esterno, come in Tinkercad, e mostra due maniglie. Trascinale per modellare la curva; più sono lontane, più la curva è pronunciata. Sotto il puntatore una maniglia diventa arancione e accoglie anche un clic appena accanto, così un'immagine di riferimento sotto non si sposta per sbaglio. {{ui:sketch.straightenLine}} rende di nuovo rettilineo il lato. Puoi arrotondare un punto selezionandolo e scegliendo {{ui:sketch.smooth}}: il punto riceve le proprie maniglie e le linee adiacenti diventano curve. Con tre o più punti selezionati, {{ui:sketch.curveThroughPoints}} nella barra traccia un’unica curva uniforme dal primo all’ultimo, passando per ogni punto intermedio, come la disegna lo strumento {{ui:sketch.smooth}}; le linee oltre le due estremità restano come sono. In altri programmi si chiama “Fit curve” o “Fit point spline”. La differenza: {{ui:sketch.curveLine}} incurva ogni lato selezionato per conto suo e mantiene gli angoli tra i lati, per un arco su un lato; {{ui:sketch.curveThroughPoints}} fa passare un’unica curva per i punti senza lasciare angoli, per levigare un bordo frastagliato ricalcato. Fai clic su una maniglia per selezionarla; poi i tasti freccia la spostano di un passo della griglia, oppure di un passo più ampio con [[Maiusc]], permettendoti di impostare la curva con precisione. {{ui:sketch.flipCurve}} porta la curvatura di un lato curvo dall'altra parte della retta tra i suoi estremi, quando si gonfia dal lato sbagliato. {{ui:sketch.splitHandles}} nella barra separa le maniglie di un punto curvo selezionato o di più punti e linee selezionati insieme in un solo passaggio di annullamento senza cambiare la forma; gli angoli netti senza maniglie e i punti bloccati restano invariati.

Un punto mostra il suo tipo con la forma: un **cerchio** è un punto morbido, un **quadrato** è un punto le cui maniglie si muovono separatamente (maniglie divise), un **rombo** è un angolo senza maniglie.

Con {{ui:sketch.select}}, [[Alt]] e un clic su un punto trasformano uno spigolo in un punto morbido e un punto morbido o separato di nuovo in spigolo. Tieni premuto [[Alt]] mentre afferri una maniglia: le due maniglie si separano e si muove solo quel lato. [[8]] separa le maniglie dei punti morbidi selezionati.

Con {{ui:sketch.select}}, tieni premuto [[Alt]] e trascina in qualsiasi punto lungo una linea per curvare direttamente un lato dritto o rimodellare una curva con anteprima dal vivo; gli estremi restano fermi e le maniglie si adattano automaticamente (i punti morbidi mantengono le maniglie opposte allineate). Al rilascio viene salvato come un solo passaggio di annullamento, [[Esc]] annulla e il trascinamento normale continua a spostare la linea.

I valori si possono anche digitare. Un punto selezionato mostra {{ui:sketch.selectionX}} e {{ui:sketch.selectionY}} nella barra: dove si trova, nell'unità dell'area di lavoro, a partire dall'origine dello schizzo, con Y che cresce verso l'alto. Fai clic su una maniglia e la barra mostra invece {{ui:sketch.handleX}} e {{ui:sketch.handleY}}: dove si trova la maniglia rispetto al suo punto. Su un punto morbido la maniglia opposta ruota insieme. Dai alla maniglia corrispondente sull'altro lato la stessa Y e la X con il segno opposto, e la curva viene esattamente speculare; {{ui:sketch.mirror}} specchia un'intera metà in una volta.

Per allineare due linee rette, seleziona quella che deve ruotare, clicca {{ui:sketch.makeParallel}} o {{ui:sketch.makePerpendicular}} nella barra e poi l'altra linea. La linea selezionata ruota attorno a una delle sue estremità finché non è parallela o perpendicolare all'altra, con qualsiasi angolo, e mantiene la sua lunghezza; l'altra linea resta dov'è. Su un lato dritto di un contorno chiuso ruota l'intera forma attorno a quell'estremità, mantenendone intatto il profilo, a meno che l'altra linea non sia un lato della stessa forma: in quel caso ruota solo il lato selezionato. Se le due linee si incontrano in un angolo, ruota attorno a quell'angolo. È un passo unico: non resta nulla collegato, quindi dopo si può spostare liberamente l'una o l'altra.

![Il lato inferiore del contorno a L è stato curvato e le due maniglie sono visibili alle estremità.](shot:sketch-curve)

## Leggere e impostare gli angoli

Fai clic su un punto d’angolo in cui si incontrano **due linee rette**: accanto alle lunghezze, layerling mostra l’**angolo** tra loro in gradi, indicato da un piccolo arco. Su un contorno chiuso viene mostrato l’angolo interno, quindi un rientro ha un valore superiore a 180°. Fai clic sul valore e digita l’angolo desiderato. Una delle due linee ruota attorno all’angolo mantenendo la propria lunghezza; l’altra resta dov’è. La linea che ruoterà è tratteggiata. [[Tab]] passa all’altra linea, [[Enter]] applica il valore e [[Esc]] annulla. Gli elementi collegati all’estremità opposta della linea ruotata si spostano insieme a essa.

Un punto bloccato resta dov'è e un valore digitato ne tiene conto: una lunghezza sposta l'estremità libera della linea, un angolo ruota la linea la cui estremità opposta è libera. Si può bloccare anche un singolo punto: selezionalo e premi [[Ctrl]]+[[L]]. Così puoi rendere esatto un contorno un angolo dopo l'altro: blocca un angolo, digita lunghezza e angolo della linea successiva, blocca la sua estremità e prosegui.

Spostando un punto cambiano tre angoli: quello nel punto stesso e quelli nei due angoli vicini, alle estremità opposte delle linee che vi arrivano. Per questo layerling mostra anche questi due angoli, che puoi selezionare e modificare. Puoi così impostare, per esempio, l’angolo in basso a sinistra su 75,5° mentre è selezionato il punto in alto a sinistra che si sposterà. Anche qui puoi eseguire calcoli, per esempio “90-14,5”.

Un angolo non viene mostrato se in quel punto si incontra una curva o se si uniscono più di due linee. Il pulsante {{ui:sketch.showMeasurements}} nella barra della vista a sinistra nasconde gli angoli insieme alle lunghezze.

## Arrotondare o smussare gli angoli

= {{ui:sketch.chamferCorner}}: taglia in diagonale un angolo del contorno.
= {{ui:sketch.filletCorner}}: arrotonda un angolo del contorno con il raggio impostato.

Fai clic su un punto d’angolo e scegli {{ui:sketch.filletCorner}} oppure {{ui:sketch.chamferCorner}}. Compare un piccolo campo per impostare {{ui:sketch.filletRadius}} o {{ui:sketch.chamferDistance}}. Inserisci la misura e confermala con il segno di spunta. Lo strumento funziona sugli angoli formati da due linee rette. Il campo parte dall'ultima misura usata, distinta per raccordo e smusso, così l'angolo successivo riceve la stessa con un clic e [[Enter]].

Puoi modificare più angoli insieme: selezionali tenendo premuto [[Maiusc]] e facendo clic su ciascuno, oppure racchiudili in un riquadro, quindi scegli {{ui:sketch.filletCorner}} o {{ui:sketch.chamferCorner}} dalla barra che appare. Tutti ricevono lo stesso raggio o la stessa distanza. Se due angoli selezionati condividono un lato, ciascuno può occupare al massimo il 45% di quel lato: un rettangolo arrotondato su tutti i lati risulterà quindi uniforme. I punti che non sono angoli tra due linee rette vengono esclusi e un messaggio indica quanti. Un riquadro attorno a un’intera forma, o un clic al suo interno, seleziona insieme angoli e linee; la barra propone allora {{ui:sketch.curveLine}} e {{ui:sketch.straightenLine}} per tutte le linee selezionate, accanto agli strumenti per gli angoli.

![L’angolo in alto a sinistra è arrotondato con un raggio di 12 mm.](shot:sketch-fillet)

## Specchiare

= Specchia una copia dei punti e delle linee selezionati rispetto a un asse verticale o orizzontale, oppure rispetto a una linea retta.

Seleziona punti e linee, facendo clic, tenendo premuto [[Maiusc]] mentre fai clic oppure trascinando un riquadro attorno agli elementi. Poi fai clic su {{ui:sketch.mirror}} nella barra e scegli l’asse: {{ui:sketch.mirrorLeftRight}} riflette rispetto all’asse verticale al centro della piastra; {{ui:sketch.mirrorTopBottom}} rispetto all’asse orizzontale; {{ui:sketch.mirrorAcrossLine}} rispetto a una linea retta dello schizzo che selezioni con un clic. La copia viene aggiunta dall’altro lato e l’originale resta dov’è; non sono collegati, quindi puoi modificarli separatamente. I punti che si trovano sull’asse vengono condivisi: se le estremità di un contorno a metà coincidono con l’asse, il contorno risultante si chiude. Puoi quindi disegnare metà di una staffa, selezionarla, specchiarla e creare il corpo. Una linea di costruzione è un buon asse. [[Esc]] annulla.

## Linee di costruzione

Una linea di costruzione ti aiuta a posizionare i punti senza entrare a far parte del corpo. È tratteggiata e non viene mai considerata parte del contorno: puoi prolungarla quanto vuoi oltre la forma senza che il corpo si allarghi.

- Attiva {{ui:sketch.construction}} ([[6]]) nel gruppo {{ui:sketch.group.draw}}. Da quel momento, le nuove linee, comprese quelle inserite con valori numerici, diventano linee di costruzione. Premi di nuovo il pulsante per tornare alle linee normali.
- Per trasformare una linea già disegnata in una linea di costruzione, selezionala e scegli {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} la riconverte in una linea normale. Funziona anche per più linee selezionate o un'intera forma selezionata (trascina un riquadro o premi [[Ctrl]]+[[A]]): un clic converte tutte le linee selezionate in un solo passaggio. Se disegni una linea normale da un'estremità all'altra di una linea di costruzione, la sostituisce.
- I nuovi punti si agganciano ai punti in cui la linea di costruzione incrocia un’altra linea, indicati da un cerchio blu, e alle sue estremità. Così puoi posizionare un angolo a metà di una linea, a distanza fissa da uno spigolo o su un’intersezione, senza fare calcoli.
- I nuovi punti si agganciano anche al punto medio di ogni linea retta dello schizzo, al centro di ogni cerchio e angolo arrotondato e ai punti medi dei lati di una scatola visualizzata sotto lo schizzo. Un punto che stai trascinando ignora il punto medio delle proprie linee.
- Una selezione che trascini si aggancia con il suo centro e con i propri punti: si posano sulle estremità, sugli angoli e sui punti medi delle altre linee, sui centri dei cerchi e degli altri contorni chiusi, dove si incrociano le linee di costruzione e sugli angoli di un corpo sottostante; un anello blu mostra dove. Anche una forma posizionata o trascinata da {{ui:sketch.addShape}} si posa con il suo centro su questi punti. Tieni premuto [[Alt]] per restare solo sulla griglia.
- {{ui:sketch.fromMiddle}} ([[7]]) nel gruppo {{ui:sketch.group.draw}} disegna una linea a partire dal suo punto medio: fai clic prima sul centro e poi sull’estremità; la linea si estende per la stessa lunghezza anche dall’altro lato. Il centro diventa un punto vero e proprio. Fai di nuovo clic sul pulsante per tornare a disegnare linee normali.
- Una linea di costruzione non divide il contorno nei punti in cui lo attraversa. Durante una rotazione può anche trovarsi a destra dell’asse.

## Trasformare lo schizzo in un corpo

Per un'estrusione puoi già impostare {{ui:sketch.extrudeHeight}} nella barra in alto (10 mm per impostazione predefinita; modificando un corpo esistente mostra la sua altezza attuale). Fai clic su {{ui:sketch.finishSketch}}. Il contorno diventa un corpo appoggiato al piano di lavoro. Nelle sue impostazioni puoi modificare altezza, colore e tutto il resto, come per qualsiasi altra forma. Quando lo ridimensioni, dopo un istante layerling lo ricrea a partire dallo schizzo, che si ridimensiona insieme al corpo. In questo modo resta una geometria esatta, su cui puoi applicare smussi e raccordi; se in seguito riapri lo schizzo, avrà le dimensioni correnti del corpo.
Uno schizzo senza nulla dentro viene semplicemente chiuso da {{ui:sketch.finishSketch}}, come da {{ui:sketch.cancel}}. Se hai aperto lo schizzo di un corpo e cancellato tutto, {{ui:sketch.finishSketch}} rimuove il corpo; Annulla lo riporta indietro. Se il contorno non è chiuso, il messaggio lo dice e le estremità aperte sono cerchiate in rosso finché non modifichi lo schizzo.

Più contorni nello stesso schizzo diventano un solo corpo; {{ui:editor.tool.ungroup}} o {{ui:inspector.separateParts}} crea un corpo a sé da ogni contorno. Conviene farlo prima di arrotondare gli spigoli, così ogni parte mantiene il proprio schizzo.

Ogni contorno chiuso deve essere inequivocabile. Se tre o più linee si incontrano in modo che non sia chiaro, per esempio due angoli di un rettangolo uniti da un secondo percorso, {{ui:sketch.finishSketch}} non crea nulla: quei punti restano cerchiati in rosso finché lì non elimini le linee in più. Due contorni che condividono un solo punto vanno bene. Le linee fuori da un contorno chiuso, come un'estremità che sporge, non fanno parte del corpo, e il messaggio dice quante erano. Un lato senza lunghezza, rimasto trascinando un punto sul suo vicino, viene semplicemente eliminato.

= {{ui:sketch.showPartEdges}} alterna tra mostrare tutti gli spigoli degli altri corpi sul piano dello schizzo, solo i contorni tenui o nasconderli.

Se il piano di lavoro è appoggiato sul lato di un corpo, disegni guardando quel lato: anche sul corpo finale, la parte superiore dello schizzo sarà rivolta verso l’alto. Il contorno tenue del corpo nella vista Schizzo ne mostra la posizione. Se invece il piano di lavoro attraversa un corpo, la vista Schizzo mostra il contorno del taglio: per esempio, un corpo cavo appare come un anello e puoi allineare lo schizzo alle sue pareti. I punti posizionati o trascinati vicino a un angolo di questi contorni si agganciano esattamente a esso; un piccolo cerchio blu indica l’aggancio. Così puoi includere nello schizzo gli spigoli di altri corpi anche quando il piano di lavoro non vi coincide esattamente. Per ricalcare un oggetto esistente, attiva {{ui:sketch.showPartEdges}} (il pulsante con i livelli tra i comandi della vista a sinistra): tutti gli spigoli dei corpi vengono disegnati sul piano dello schizzo, sottili e tenui, come visti in trasparenza, a qualsiasi altezza si trovino. Un piano verticale, per esempio appoggiato a una faccia anteriore, mostra così la vista frontale. La scelta viene ricordata dal browser.
Il pulsante dei livelli nella barra della vista ha tre stati: i pezzi con tutti i loro spigoli, solo i loro contorni tenui, oppure nascosti del tutto quando danno solo fastidio; ai pezzi nascosti non ci si aggancia. Un punto disegnato o trascinato vicino all’altezza o al lato di un altro punto dello schizzo si allinea ad esso, e una linea blu tratteggiata lo mostra; [[Alt]] tiene il punto solo sulla griglia. Un clic dentro il riquadro di una selezione, su nessuna delle sue linee, rilascia la selezione, così non serve allontanare la vista per trovare un punto vuoto.

![Il contorno è diventato un corpo. L’angolo è arrotondato.](shot:sketch-result)

Con {{ui:inspector.editSketch}} puoi tornare allo schizzo in qualsiasi momento per modificarlo. Anche un doppio clic sul corpo lo apre, come in Tinkercad (un corpo bloccato resta chiuso); {{ui:workspace.doubleClickOpensSketch}} nelle impostazioni disattiva questa funzione. Se completi lo schizzo senza cambiare nulla, il corpo resta com'è. Altrimenti viene ricostruito, con spigoli nuovi. I suoi smussi e raccordi vengono riapplicati sugli spigoli che si trovano dove erano i loro, finché il nuovo corpo ha tanti spigoli quanti il vecchio: un punto spostato, un lato allungato. Con un angolo in più o in meno vengono omessi, e il messaggio dice quanti; uno svuotamento, un offset o facce eliminate si perdono sempre, e con loro anche gli smussi e i raccordi di quel corpo. Annulla riporta tutto. Un corpo che hai ruotato o spostato nell'editor 3D si apre dove si trova sul piano, ruotato come lo vedi lì e sulla griglia del piano; solo un corpo inclinato o specchiato si apre nel proprio riferimento.

Uno schizzo con più contorni crea un solo corpo e i contorni sovrapposti vengono uniti. Per ottenere un corpo separato per ciascun contorno, seleziona il corpo e fai clic su {{ui:inspector.separateParts}}: ogni contorno esterno diventa un corpo autonomo insieme ai fori che contiene e mantiene altezza, colore e posizione del corpo originale. Ogni parte ha uno schizzo modificabile, complete delle linee di costruzione; puoi quindi alzarle o abbassarle singolarmente e poi unirle o sottrarle. I trattamenti degli spigoli impediscono questa operazione: in quel caso il corpo viene separato come mesh.

**Creare un altro tipo di corpo dallo stesso schizzo:** l’etichetta in cima allo schizzo indica il risultato, {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} o {{ui:sketch.modeBadgeSweep}}. Fai clic sull’etichetta e scegli un’altra modalità, anche mentre modifichi un corpo esistente. Per esempio, un SVG importato, che inizialmente viene estruso, diventa un vaso o una manopola se lo converti in {{ui:sketch.modeBadgeRevolve}}. Se un contorno oltrepassa l’asse, viene spostato a sinistra finché il suo bordo destro coincide con l’asse: così la sezione di metà di un SVG ruota attorno al proprio lato rettilineo. [[Ctrl]]+[[Z]] annulla lo spostamento. Quando completi l’operazione, il nuovo corpo sostituisce quello precedente mantenendone nome, colore e altezza della base. I trattamenti degli spigoli vengono rimossi.

### Ruotare un profilo

Per creare un corpo mediante rotazione, disegna **la metà della sezione trasversale a sinistra dell’asse** visualizzato nello schizzo. Accanto compare un’anteprima 3D della rotazione, che mostra subito l’aspetto del corpo. Puoi ruotarla, spostarla e ingrandirla con il mouse; il piccolo pulsante nell'angolo in alto a destra, o un doppio clic su di essa, riporta alla vista iniziale. Il contorno deve essere chiuso, oppure puoi creare una linea aperta da usare come traccia, come descritto più sotto. Al termine, fai clic su {{ui:sketch.finishRevolve}}. Gli altri corpi del progetto sono mostrati frontalmente, nella stessa vista del profilo e con l’asse al centro: puoi disegnare il profilo accanto o sopra di loro. Il corpo viene posizionato dove l’hai disegnato e la linea orizzontale al centro dello schizzo rappresenta il pavimento: un profilo disegnato sopra di essa crea un corpo più alto, il cui punto più basso è la base. Per un raggio maggiore, allontana il profilo dall'asse, anche oltre il bordo della piastra se serve: la piastra cresce con lo schizzo, la sua griglia la segue quando rilasci e il pulsante meno rimpicciolisce finché entra tutto.

Un corpo ottenuto con una rotazione è una geometria esatta, come quello estruso: puoi applicare smussi e raccordi e svuotarlo per creare una tazza o un vaso. Un corpo ruotato con una versione precedente di layerling è una mesh; apri {{ui:inspector.editSketch}} e completa di nuovo lo schizzo per renderlo esatto. Come in precedenza, un profilo che attraversa l’asse non può essere creato come geometria esatta e diventa una mesh. Se scali un corpo ottenuto con una rotazione nell'editor 3D, tutto intorno o in altezza, il suo schizzo prende la nuova misura: il profilo viene scalato trasversalmente all'asse e in altezza a partire dalla sua base, così il corpo resta grande quanto l'hai fatto quando modifichi di nuovo lo schizzo. Una scalatura che il profilo non può seguire, per esempio ovale, va persa quando cambi lo schizzo e lo completi; un avviso lo segnala quando lo apri.

**Facce rotonde più lisce: {{ui:prop.revolveSmoothness}}.** Un corpo di rivoluzione esatto è diviso in piccole sfaccettature piane per la vista, l'esportazione e la stampa, e su un vaso grande possono vedersi nella stampa. Seleziona il corpo e imposta {{ui:prop.revolveSmoothness}} nel pannello proprietà su {{ui:prop.revolveSmoothnessFine}} o {{ui:prop.revolveSmoothnessExtraFine}}: le facce rotonde sono divise più finemente, al prezzo di più triangoli e un progetto più lento. Un'elica o una rivoluzione a mesh ha invece {{ui:prop.sides}}.

**Un unico filamento continuo: {{ui:prop.pitch}}.** Una rotazione trasforma il contorno in anelli chiusi. Seleziona il corpo ottenuto e imposta {{ui:prop.pitch}} nel pannello delle proprietà su un valore maggiore di 0: indica di quanto sale a ogni giro e trasforma il profilo in un’elica continua, come il filamento su una bobina o una molla. {{ui:prop.sweep}} diventa {{ui:prop.turns}} e permette di impostare fino a 200 giri; un numero negativo crea una spirale sinistrorsa. Se i giri sono più ravvicinati dell’altezza del profilo, si fondono in un unico corpo: puoi usare anche un nucleo pieno con passo fine. L’elica è una mesh, quindi smussi, raccordi e svuotamento non sono disponibili; se crei molti giri, mantieni basso {{ui:prop.sides}}. Impostando il passo su 0 tornano gli anelli.

## Estrudere lungo un percorso

{{ui:sketch.sweep}} estrude un contorno lungo un percorso, per esempio una canalina che gira un angolo, un condotto, una protezione attorno a una cinghia o un anello intorno a un esagono. Lo trovi accanto a {{ui:sketch.extrude}} e {{ui:sketch.revolve}} nel gruppo {{ui:sketch.group.create}}.

Disegna due elementi sullo stesso foglio:

- **La sezione** come contorno chiuso, come al solito. Disegnala come la vedresti guardando lungo il percorso dal suo inizio: trasversale al percorso è la sinistra e la destra dello schizzo, l'alto è l'alto del corpo finito. Una sezione cava, un canale o un tubo, è un contorno con un altro al suo interno. Per impostazione predefinita la sezione è centrata sul percorso. Il menu accanto al contrassegno della modalità in alto permette invece di mettere sul percorso il suo bordo sinistro o destro ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, visti guardando lungo il percorso), così una guida può stare da un lato della linea o seguire il bordo di un pezzo. Il corpo poggia sul piano dello schizzo con il punto più basso della sezione.
- **Il percorso**, come {{ui:sketch.construction}}: attivalo e disegna una linea o una curva continua, aperta o chiusa (una linea chiusa crea un anello). Il percorso resta piatto sul piano dello schizzo.

![Lo schizzo per un'estrusione lungo un percorso: la sezione come contorno chiuso, il percorso come linea di costruzione tratteggiata.](shot:sweep-sketch)

Disegna la sezione vicino all’estremità del percorso da cui deve iniziare: il percorso partirà dall’estremità a essa più vicina. Poi fai clic su {{ui:sketch.finishSweep}}. Un angolo tra segmenti rettilinei diventa un taglio a mitra, mentre una curva resta uniforme e la sezione rimane verticale per tutto il percorso. Il corpo è una geometria esatta, come quello estruso: puoi applicare raccordi, smussi ed esportarlo in STEP. Se manca un contorno chiuso o un percorso, oppure se ci sono più percorsi separati, layerling te lo segnala. Con {{ui:inspector.editSketch}} puoi riaprire lo schizzo e modificare la sezione o il percorso. Puoi anche importare il percorso direttamente da un SVG con {{ui:sketch.importSvgConstruction}} (le linee aperte sono ammesse) e la sezione con {{ui:sketch.importSvg}}, entrambi nella dimensione del file.

![Il corpo finito: il profilo cavo segue il percorso, con un taglio a mitra a ogni angolo.](shot:sweep-body)

**Una sezione che cambia dimensione: {{ui:sketch.sweepEndSize}}.** Il campo in alto, accanto al menu del bordo che sta sul percorso, indica quanto è grande la sezione alla fine del percorso, in percentuale rispetto all’inizio. Con 30 si assottiglia verso la fine, per un corno, un gancio o un ramo; con 150 si allarga, per un imbuto o un ugello; con 100 mantiene la sua dimensione. La sezione cambia in modo uniforme lungo il percorso e rispetto al proprio centro, quindi un tubo tondo resta centrato sul suo percorso; se sul percorso c’è il suo bordo sinistro o destro, quel bordo resta lì. La parete di una sezione cava cambia nella stessa proporzione. Il percorso deve essere aperto ed essere formato solo da segmenti rettilinei, i cui angoli diventano tagli a mitra, oppure da linee e curve che si uniscono senza spigoli vivi. Lungo un arco la dimensione segue esattamente la lunghezza; lungo qualsiasi altra curva, nel tratto intermedio può essere leggermente in anticipo o in ritardo, e alla fine torna corretta.

## Creare un corpo dalla traccia

Normalmente, il corpo occupa l’area all’interno di un contorno chiuso. Con {{ui:sketch.stroke}} nella sezione {{ui:sketch.group.finish}}, puoi invece trasformare la linea stessa in un corpo con la larghezza desiderata. Attiva {{ui:sketch.strokeOn}} nella finestra della traccia: lo schizzo mostra subito il risultato.
Il pulsante attiva il tratto mentre apre la finestra, quindi la spunta è già messa; toglila per costruire di nuovo l’area.

- Un **contorno chiuso** diventa una cornice. {{ui:sketch.strokeAlign}} stabilisce dove si trova la parete: {{ui:sketch.strokeAlign.center}} lungo la linea disegnata, {{ui:sketch.strokeAlign.inside}} all’interno oppure {{ui:sketch.strokeAlign.outside}} all’esterno. L’opzione esterna è utile per aggiungere una tolleranza: disegna il contorno di un foro, per esempio una coda di rondine, e applica una traccia esterna di 0,2 mm per creare il gioco necessario alla stampa.
- Una **linea aperta** diventa una striscia, {{ui:sketch.strokeAlign.center}} sulla linea oppure interamente su un lato ({{ui:sketch.strokeSide.left}} o {{ui:sketch.strokeSide.right}}, visto nella direzione in cui è stata tracciata la linea, così che la linea tracciata formi uno spigolo del corpo). {{ui:sketch.strokeCap}} determina la forma delle estremità: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (più lunga di metà della larghezza) o {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} si applica a entrambe le forme: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} o {{ui:sketch.strokeJoin.bevel}}.

Lo schizzo conserva la linea disegnata. Riaprendolo puoi continuare a modificare la linea e la traccia; disattivando l’opzione, il corpo viene ricreato usando di nuovo l’area. Su un contorno chiuso le curve restano normalmente vere curve; su una linea aperta, con angoli smussati o in una rivoluzione vengono suddivise in brevi segmenti rettilinei.

Durante una rotazione, la traccia diventa una parete sottile: disegna **una sola linea aperta** a sinistra dell’asse per creare la parete di un vaso o di una tazza, attiva {{ui:sketch.stroke}} e imposta la larghezza; la rotazione farà girare quella striscia. La parte che attraversa l’asse viene tagliata lungo l’asse stesso.

## Riempimento e sagoma

Puoi impostare la traccia anche senza aprire lo schizzo: nelle proprietà di un corpo creato da uno schizzo scegli {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} o {{ui:prop.sketchFill.center}} sotto {{ui:prop.sketchFill}}, con {{ui:prop.sketchLineWidth}} e {{ui:sketch.strokeJoin}}. Il corpo viene ricreato subito nella posizione corrente. Queste opzioni corrispondono alle modalità di riempimento dell’importazione SVG di Tinkercad: predefinita, contorno esterno e contorno interno. {{ui:prop.sketchFill.grow}} mantiene l’area piena e la estende in ogni direzione della larghezza della traccia, con angoli vivi, arrotondati o smussati. È utile per creare una base sotto un logo multicolore, risultato che con la sola traccia esterna sarebbe soltanto un anello. {{ui:prop.sketchFill.shrink}} fa l’opposto: l’area resta piena e il bordo si sposta verso l’interno della larghezza della traccia, compresi i fori, che si allargano. Puoi applicare entrambe le opzioni a copie dello stesso schizzo per creare un accoppiamento: il foro mantiene la dimensione disegnata, mentre la parte che lo attraversa viene rimpicciolita di 0,5 mm con {{ui:prop.sketchFill.shrink}}; oppure puoi creare una parete interna a una forma ricavata dallo stesso contorno. Se la larghezza supera lo spazio disponibile nel contorno, non rimane alcuna area. Nella finestra della traccia dello schizzo, le stesse due opzioni si trovano sotto {{ui:sketch.strokeAlign}}. Con una linea esterna, interna o centrata, {{ui:prop.sketchCuttingEdge}} rende la parete affilata in cima: la sua sommità si restringe a quella larghezza con uno smusso a 45° su entrambi i lati, come in un tagliabiscotti. 0 lascia la cima piatta; il tagliente resta quando cambi la larghezza della linea.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} esclude tutti i contorni interamente contenuti in un altro, quindi i fori e tutto ciò che si trova al loro interno. Rimane solo il contorno esterno. Insieme a {{ui:prop.sketchFill.outside}}, permette di creare un tagliabiscotti: importa due volte lo stesso SVG, una con la sagoma come area per la base e l’altra con la sagoma e una traccia esterna da 1 a 2 mm per le pareti. L’interruttore è disponibile anche nella finestra {{ui:sketch.stroke}} in modalità Schizzo.

Quando il corpo viene ricreato, i raccordi e gli smussi applicati agli spigoli vengono rimossi. {{ui:inspector.taper}} e {{ui:inspector.twist}} restano; una rastremazione cresce o si riduce con il contorno.

## Pareti inclinate per stampi

Un corpo estruso da uno schizzo ha pareti verticali. Per uno stampo, una matrice per goffratura o un punzone servono invece pareti inclinate, sia all’esterno sia all’interno, e uno spessore uniforme. layerling non offre un angolo di sformo per l’estrusione, ma puoi ottenere questo risultato con {{ui:inspector.taper}} su contorni semplici. Ecco un metodo:

1. Disegna il contorno e il foro necessario, quindi crea un corpo. Duplicalo con [[Ctrl]]+[[D]].
2. Sul primo corpo, attiva {{ui:prop.sketchSilhouette}} per riempire il foro e usa {{ui:inspector.taper}} per rendere la base più larga della sommità.
3. Sulla copia, riapri lo schizzo ed elimina il contorno esterno, lasciando solo quello del foro. Completa lo schizzo, imposta il corpo come {{ui:inspector.hole}} e usa {{ui:inspector.taper}} per renderne la base più stretta della sommità.
4. Sposta il foro dentro il primo corpo, al posto del foro originale, e raggruppa i due corpi.

Le pareti saranno inclinate sia all’esterno sia all’interno. La rastremazione ridimensiona l’intero contorno: il metodo è esatto per forme semplici, per cui puoi impostare dimensioni che mantengano parallele le pareti, ma è solo approssimativo per i dettagli fini, come le lettere.

## Usare un’immagine come modello

Con {{ui:sketch.addImage}} puoi inserire una foto o un disegno sotto lo schizzo e ricalcarlo. Puoi modificarne dimensioni, opacità e posizione. Quando l’immagine è nella posizione giusta, bloccarla con [[Ctrl]]+[[L]] evita di spostarla per sbaglio mentre disegni. Un’immagine bloccata non intralcia: i clic la attraversano, così puoi selezionare punti e linee sovrapposti e trascinare un riquadro attorno a essi. Un clic sul lucchetto nel suo angolo la sblocca; un clic tenendo premuto [[Alt]] la seleziona senza sbloccarla. Se le impostazioni sul bordo destro coprono l’immagine, spostale trascinando la barra del titolo; un doppio clic le riancora. Un’immagine sbloccata selezionata insieme a linee o punti si sposta con essi (trascinando, con le frecce o digitando la posizione), e [[Alt]] trascinando ne trae una copia.

{{ui:sketch.imageBrightness}} e {{ui:sketch.imageContrast}} rendono più facile ricalcare a mano una foto sbiadita o scura. Cambiano solo la visualizzazione, non l'immagine né ciò che legge il ricalco automatico.

In {{ui:sketch.imageAlign}} puoi correggere l’orientamento di una foto non scattata frontalmente:

- **{{ui:sketch.imageRotation}}:** ruota l’immagine attorno al suo centro usando le frecce curve oltre i suoi angoli oppure inserendo un valore in gradi. Con [[Maiusc]] le frecce si agganciano a incrementi di 15°. Dentro l'anello che compare durante la rotazione si agganciano a incrementi di 22,5°, all'esterno a gradi interi.
- **{{ui:sketch.centreImageX}}** e **{{ui:sketch.centreImageY}}:** posizionano il centro dell’immagine su X = 0 o Y = 0. Per una rotazione, X = 0 è l’asse e l’immagine risulta simmetrica rispetto a esso.
- **{{ui:sketch.calibrateImage}}:** il pulsante è in alto, subito sotto l’anteprima; fai clic su due punti dell’immagine la cui distanza reale è nota, per esempio le estremità di un righello o un diametro noto, e inserisci la misura. L’immagine viene ridimensionata in modo uniforme per corrispondere alla distanza reale; il primo punto resta fermo.
- **{{ui:sketch.cropImage}}:** le maniglie del riquadro ritagliano l’immagine invece di ridimensionarla. La parte tagliata resta memorizzata e ricompare con {{ui:sketch.uncropImage}} oppure trascinando di nuovo una maniglia verso l’esterno.

Tutte e quattro le opzioni modificano solo l’immagine di riferimento, non lo schizzo.

**{{ui:sketch.traceImage}}**, nelle impostazioni dell'immagine, mette i punti al posto tuo: traccia il contorno della forma nell'immagine – una sagoma, un logo, una parola – e lo mostra in rosso sopra di essa, con punti quadrati per gli angoli e tondi per i punti morbidi. {{ui:sketch.traceDark}} o {{ui:sketch.traceLight}} sceglie quale parte dell'immagine è la forma, {{ui:sketch.traceThreshold}} dove lo scuro diventa chiaro, {{ui:sketch.tracePoints}} quanti punti ricevono in tutto i contorni (meno danno curve più morbide, di più seguono l'immagine più da vicino), {{ui:sketch.traceCorners}} da quale svolta un punto è un angolo, {{ui:sketch.traceSpeck}} quanto piccola è una macchiolina che si tralascia, e {{ui:sketch.traceHoles}} conserva il centro di una A o di una O. {{ui:sketch.traceApply}} mette i contorni nello schizzo esattamente dove sta l'immagine, con la sua dimensione, rotazione e ritaglio, e li seleziona: sono punti normali da spostare, curvare o togliere, e [[Ctrl]]+[[Z]] li toglie in un passo. Funziona meglio con un contrasto netto; ritaglia prima una foto con uno sfondo affollato. Ciò che cade – intorno ai contorni, nei fori, ciò che viene tagliato via – l'anteprima lo copre col colore del piano, così dell'immagine si vede solo ciò che resta. I contorni così vicini che curve larghe si incrocerebbero ricevono da soli più punti; la scheda lo dice. Per un bordo fuori o dentro il contorno, dai al corpo dello schizzo un tratto fuori o dentro le sue linee, oppure scosta il corpo finito.

Per una foto – un giocattolo su un tavolo bianco, per esempio – scegli **{{ui:sketch.traceObject}}** sotto {{ui:sketch.tracePart}}: lo sfondo è il colore al bordo dell'immagine, e tutto ciò che se ne distingue diventa un solo contorno, qualunque siano i suoi colori; {{ui:sketch.traceThreshold}} stabilisce allora quanto chiaramente deve distinguersi. Un'immagine colorata su uno sfondo uniforme parte così. {{ui:sketch.tracePickAreas}} contorna altro: fai clic su una zona dell'immagine, una finestra per esempio, e viene contornata la macchia di colore simile intorno al punto ({{ui:sketch.traceAreaTolerance}} stabilisce quanto simile). Fori e zone cliccate sono elencati sotto {{ui:sketch.traceList}}; puntandone uno lo si vede nell'anteprima, ✕ lo toglie, e con {{ui:sketch.traceCut}} spento viene disegnato come linea di costruzione invece che come foro. Una zona che tocca il bordo dell'immagine è lo sfondo e non viene presa. Ciò che nessuna soglia e nessun colore distinguono – un'ombra scura quanto le ruote sopra di essa – lo toglie {{ui:sketch.traceTrim}}: fai clic sugli angoli intorno (un clic sul primo angolo, un doppio clic o [[Enter]] lo chiude), e il contorno segue il taglio; è elencato come “Taglio 1”.

L'albero accanto a una casa, una figura davanti a uno sfondo affollato – dove nessun colore separa la forma dal resto, il **{{ui:sketch.traceLasso}}** la cattura: fai clic più o meno lungo il suo bordo, e tra due clic la linea segue il bordo da sola, anche nelle curve; mentre muovi il puntatore, l'anteprima mostra già dove passerà. Un clic sul primo punto, un doppio clic o [[Enter]] lo chiude, [[Esc]] lo scarta. È elencato come “Lazo 1”, con la scelta {{ui:sketch.traceRegionAdd}} (la zona si aggiunge alla forma) o {{ui:sketch.traceTrim}} (viene tolta); ogni taglio ha la stessa scelta. Sotto {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** fa la forma solo di ciò che catturi così – nient'altro dell'immagine.

![Una casa disegnata ricalcata come oggetto, con la soglia abbassata per la sua parete chiara: il lazo magnetico ha tagliato via l'albero, e gli otto vetri delle finestre sono scelti come fori.](shot:trace-house)

![La casa come corpo: senza l'albero, con le finestre passanti.](shot:trace-house-body)

## Tasti in modalità Schizzo

| Tasto | Effetto |
| --- | --- |
| [[Esc]] | disattiva lo strumento nota; altrimenti termina la linea in corso, quindi disattiva lo strumento (torna a {{ui:sketch.select}}), poi deseleziona tutto |
| [[Canc]], [[Backspace]] | elimina l’elemento selezionato |
| [[Ctrl]]+[[C]] | copia la selezione |
| [[Ctrl]]+[[X]] | taglia la selezione |
| [[Ctrl]]+[[V]] | incolla |
| [[Ctrl]]+[[D]] | duplica la selezione |
| [[Ctrl]]+[[Z]] | annulla |
| [[Ctrl]]+[[Maiusc]]+[[Z]], [[Ctrl]]+[[Y]] | ripeti |
| [[Ctrl]]+[[A]] | seleziona tutti i punti e le linee |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Maiusc]] | durante il disegno: aggancia la linea a incrementi di 15°; durante il trascinamento: vincola il movimento a un asse |
| [[X]], [[Y]] | mentre disegni o trascini: tieni la linea o lo spostamento su quell’asse; lo stesso tasto di nuovo sblocca |
| rotellina del mouse | durante il disegno: zoom, con [[Z]] premuto un po' più lungo o più corto; durante il trascinamento: un po' più lungo o più corto, con [[Z]] premuto zoom |
| [[Alt]] | mentre metti o trascini un punto: solo sulla griglia, senza agganciarsi ad angoli e punti medi; con {{ui:sketch.select}}: clic su un punto alterna tra spigolo e punto morbido, trascinare una maniglia separa le maniglie, trascinare una linea la curva, trascinare una selezione di più parti o un’immagine ne trascina una copia |
| cifra, [[<]], [[Tab]], [[Enter]] | durante il disegno: inserisce e conferma lunghezza e angolo della linea successiva |
| da [[1]] a [[5]] | quando non stai disegnando: sceglie {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} o {{ui:sketch.freehand}}; con {{ui:sketch.select}} e una selezione, [[1]]–[[3]] trasformano in linea retta/angolo, curva o morbido |
| [[6]], [[7]], [[8]] | quando non stai disegnando: attiva o disattiva {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; [[8]] separa le maniglie dei punti morbidi selezionati |
| [[R]] | ruota lo schizzo chiuso di 45° |
| [[Ctrl]]+[[L]] | blocca o sblocca il contorno selezionato o l’immagine di riferimento |
| [[N]] | inserisci una nota: il clic successivo la mette nello schizzo |
| [[Maiusc]]+[[N]] | mostra o nascondi le note |

> **Suggerimento:** usa meno punti possibile. Un contorno con pochi punti posizionati bene produce un corpo più liscio di un contorno intricato con moltissimi punti.
