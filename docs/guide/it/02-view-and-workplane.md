---
title: Vista e piano di lavoro
summary: Muoversi nella scena, osservarla da una direzione precisa e posizionare nuove forme su qualsiasi superficie.
---

## Muoversi nella scena

Con il mouse:

| Cosa fai | Cosa succede |
| --- | --- |
| trascini con il tasto destro | ruoti la vista |
| fai clic con il tasto destro | su un corpo apre un menu con i comandi più usati: duplica, foro o solido, raggruppa, nascondi, blocca, elimina e altro; nello spazio vuoto mostra Incolla e Seleziona tutto |
| trascini con il tasto centrale | sposti la vista |
| rotellina del mouse | avvicina o allontana la vista |
| tieni premuto [[Ctrl]] / [[Cmd]] e trascini con il tasto sinistro | sposti la vista anche così (su un trackpad MacBook: tieni premuto [[Cmd]], premi e trascina); su Mac, tenere premuto Control ruota invece la vista, perché Control-clic è il clic destro del Mac |
| doppio clic su un punto vuoto del piano di lavoro o accanto alla piastra | sposti la vista finché quel punto è al centro; poi la vista ruota attorno a esso |
| clic destro, poi {{ui:contextMenu.centreView}} | sposta la vista in modo che il punto sotto il puntatore, su un corpo o sul piano di lavoro, venga al centro; poi la vista ruota attorno a esso |

Questi sono i pulsanti propri di layerling; con {{ui:workspace.mouseScheme}} nelle impostazioni li passi allo stile di Fusion, SolidWorks o del tuo slicer (vedi sotto).

La velocità dello zoom con la rotellina si imposta con {{ui:workspace.zoomSpeed}} nelle impostazioni, sotto {{ui:workspace.controls}}: è un cursore da 1 a 14, impostato inizialmente su 5. Regola solo la rotellina e il trackpad: i pulsanti e i tasti [[+]] e [[−]] ingrandiscono sempre con gli stessi piccoli passi. Un singolo scatto della rotellina ingrandisce allo stesso modo in tutti i browser; con il trackpad lo zoom dipende da quanto fai scorrere le dita. Subito sotto, {{ui:workspace.panSpeed}} regola quanto velocemente la vista segue il mouse quando la sposti: un cursore da 1 a 9; a 5, il valore iniziale, il punto che afferri resta sotto il puntatore.

**Pulsanti del mouse come nel tuo slicer.** Se sei abituato a Bambu Studio o OrcaSlicer, imposta {{ui:workspace.mouseScheme}} nelle impostazioni, sotto {{ui:workspace.controls}}, su {{ui:workspace.mouseSchemeSlicer}}. Trascinando con il tasto sinistro su uno spazio vuoto la vista ruota, il tasto destro la sposta come quello centrale, e Maiusc con un trascinamento sinistro disegna il riquadro di selezione. Trascinando un corpo lo sposti ancora, e un breve clic destro apre ancora il menu. In uno schizzo anche il tasto destro sposta la vista.

**Comandi del mouse come nel tuo programma CAD.** Lo schema di layerling è quello di Tinkercad e Onshape: il tasto destro ruota la vista, quello centrale la sposta. Con {{ui:workspace.mouseSchemeFusion}}, il tasto centrale sposta la vista, la ruota con Maiusc ed esegue lo zoom con Ctrl e Maiusc. Con {{ui:workspace.mouseSchemeSolidWorks}}, il tasto centrale ruota la vista, la sposta con Ctrl ed esegue lo zoom con Maiusc. Per lo zoom trascina verso l’alto per avvicinarti e verso il basso per allontanarti. Il tasto destro ruota la vista in entrambi, la rotella esegue lo zoom come sempre e il tasto sinistro seleziona e sposta. Uno schizzo è piatto, quindi lì il tasto centrale lo sposta sempre.

**Mouse 3D.** Uno SpaceMouse o un altro mouse 3D ruota, sposta e ingrandisce la vista 3D: spingi il cappuccio in avanti per avvicinarti, fallo scorrere per spostare la vista, inclinalo per inclinare la vista e giralo per ruotarla. Nelle impostazioni, sotto {{ui:workspace.controls}}, fai clic su {{ui:workspace.spaceMouseConnect}} e scegli il dispositivo nella finestra che il browser apre; il browser ricorda la scelta, quindi basta farlo una volta. Funziona in Chrome ed Edge, che possono raggiungere questi dispositivi; Firefox e Safari no. Se una direzione sembra al contrario, spuntala sotto il pulsante: spostare di lato, spostare su e giù, zoom, inclinare o ruotare. Alcuni mouse 3D il browser li trova anche come controller di gioco; layerling li usa allora da solo non appena muovi il cappuccio, senza fare clic su {{ui:workspace.spaceMouseConnect}} dopo un riavvio. Un mouse usato come controller di gioco conserva le direzioni spuntate separate da quelle valide dopo {{ui:workspace.spaceMouseConnect}}, perché alcuni dispositivi lì funzionano al contrario; una riga sotto le caselle dice quando il mouse viene letto in questo modo. La velocità con cui muove la vista si regola con il cursore {{ui:workspace.spaceMouseSpeed}} sotto le caselle; {{ui:workspace.zoomSpeed}} e {{ui:workspace.panSpeed}} valgono solo per il mouse normale.

Su tablet o telefono, due dita ingrandiscono (allontanandole) o rimpiccioliscono (avvicinandole) la vista e la spostano (facendole scorrere insieme). Un dito nello spazio vuoto ruota la vista e un tocco lì deseleziona tutto; su una forma o una maniglia agisce sul progetto, proprio come il tasto sinistro del mouse. Per ruotare la vista anche iniziando il gesto sopra una forma, attiva {{ui:camera.touchRotate}} nella barra della vista. Questo interruttore è disponibile sui dispositivi con schermo tattile.

Una tavoletta grafica con penna funziona come un mouse: la punta corrisponde al tasto sinistro, il pulsante sul fusto della penna al tasto destro, utile per ruotare la vista e aprire il menu. Puoi configurare i tasti rapidi della tavoletta nel relativo driver per richiamare le [scorciatoie da tastiera](chapter:shortcuts) di layerling.

**Su un tablet, se puoi, usa uno stilo.** La sua punta è molto più precisa di un dito e non copre il punto che vuoi raggiungere: così puoi selezionare con precisione punti piccoli, linee sottili e maniglie di uno schizzo, oltre a punti di misura e spigoli, e lavorare più a lungo con meno fatica. layerling permette già al dito di raggiungere punti, linee, maniglie e spigoli un po’ più lontani rispetto al puntatore del mouse, ma lo stilo resta lo strumento più preciso. Vale per una penna riconosciuta dal tablet come tale, come S Pen o Apple Pencil. Uno stilo semplice con la punta in gomma viene invece considerato un dito dallo schermo e non è più preciso. Uno stilo così prende le maniglie di una selezione solo dove sono, come un mouse, non alla distanza di un dito. Con il dito o lo stilo, un cursore si muove solo se ne prendi la manopola e la trascini di lato: uno scorrimento che inizia altrove sulla barra fa scorrere il pannello e lascia il valore com'è.

Su un tablet non c’è il tasto destro: tieni fermo per mezzo secondo un dito su una forma o nello spazio vuoto per aprire il menu che comparirebbe con un clic destro. Nello spazio vuoto trovi anche **Seleziona tutto**. Nel menu, **Selezione multipla** sostituisce il tasto Maiusc sui tablet: ogni tocco su un corpo lo aggiunge alla selezione o lo rimuove, finché non tocchi lo spazio vuoto o premi [[Esc]]; con un dito nello spazio vuoto puoi comunque ruotare la vista. Puoi afferrare con un dito le maniglie attorno a una forma selezionata anche toccandole leggermente di lato.

### Il cubo di visualizzazione

Il cubo in alto a sinistra indica da dove stai guardando. Facendo clic su una sua faccia passi alla vista dritta dall’alto, dal basso, dal davanti, dal retro, da sinistra o da destra. Facendo clic su un angolo del cubo osservi il modello in diagonale da quell’angolo; facendo clic vicino a uno spigolo lo osservi da quella direzione, a metà tra due facce. Il punto si illumina quando ci passi sopra con il puntatore. Anche i tasti numerici da [[1]] a [[6]] richiamano le viste dritte. Tieni premuto [[Shift]] insieme a uno di questi tasti per ingrandire la selezione, come con [[Shift]]+[[F]].

Trascina il cubo per ruotare la vista, proprio come trascinando con il tasto destro del mouse. Se non hai selezionato nulla, puoi ruotare la vista anche con i tasti freccia: ogni pressione ruota di 15°, oppure di 90° con [[Shift]]. La vista ruota nella direzione indicata: [[→]] sposta il fronte verso destra, [[↑]] inclina il fronte verso l’alto. Tenendo premuto [[Ctrl]], le frecce spostano invece la vista sullo schermo: un decimo dell'immagine a ogni pressione, metà anche con [[Shift]]. Il modello si sposta nella direzione indicata. Se c’è una selezione, le frecce spostano gli oggetti; fai prima clic nello spazio vuoto per ruotare la vista. Su uno schermo tattile funziona con un dito, senza attivare {{ui:camera.touchRotate}}.

Un clic su un lato del cubo, o uno dei tasti da [[1]] a [[6]], blocca anche la vista su quel lato, per allineare i pezzi: il lato appare piatto, senza prospettiva, e la vista non ruota più; spostare e zoomare funzionano ancora. Un lucchetto nell'angolo del cubo lo indica. [[Esc]], un clic sul lucchetto o lo stesso lato una seconda volta riportano alla vista che avevi prima. {{ui:camera.home}}, un angolo o uno spigolo del cubo, il trascinamento del cubo e i tasti freccia lo terminano anch'essi, senza tornare indietro.

### La barra della vista

Sul bordo sinistro c’è una barra stretta. Tutti i suoi pulsanti, dall’alto in basso, a colpo d’occhio; il pulsante sopra la tabella la stampa su un foglio da tenere accanto al computer, o la salva come PDF:

{{print-table}}

| | Pulsante | Cosa fa | Tasto |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Tutta la scena in vista | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zooma sulla selezione; senza selezione, tutta la scena | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Ingrandisce di un passo | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Rimpicciolisce di un passo | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Un dito ruota la vista, anche su una forma (solo schermi touch) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Quali maniglie raggiunge un dito: tutte, spostare, dimensione, ruotare o nessuna (solo schermi touch) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vista piatta senza prospettiva, o ritorno | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Una seconda vista in una finestra propria |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Barre di scorrimento che spostano la vista |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Nasconde il piano con la griglia, per guardare da sotto |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Quanto si disegna attorno al modello: note, quote, griglia e altro | [[V]] tenuto mostra tutto |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Mette il piano di lavoro su una faccia | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Uno schizzo dal contorno di una faccia cliccata |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Uno schizzo dal contorno della selezione |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Gira la vista dritta sul piano di lavoro | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Nasconde il piano di lavoro su una faccia (solo mentre è su una faccia) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Riporta il piano di lavoro sulla piastra di base (solo mentre è su una faccia) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Apre la vista in sezione per guardare dentro |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Misura tra punti e spigoli |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Appoggia una squadra graduata a un angolo |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Misura un angolo tra punti o facce, o di una linea rispetto agli assi |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Mette una nota sul progetto | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Mostra o nasconde le note e i punti di riferimento | [[Shift]]+[[N]] |

Alcuni pulsanti compaiono solo dove servono: i due per le dita su uno schermo touch, la seconda vista su un computer, e l’occhio e la freccia del piano di lavoro mentre è su una faccia. Con {{ui:workspace.measureBar}} attivo, metro, squadra e goniometro stanno in una barra propria (la vista in sezione ci si sposta anche lei solo quando la barra della vista è nascosta).

Più nel dettaglio:

- {{ui:camera.home}} mostra di nuovo l’intera scena. Il tasto corrispondente è [[Home]]; anche [[F]] lo fa quando non è selezionato nulla.
- {{ui:camera.focusSelection}} ingrandisce la selezione ([[F]] o [[Shift]]+[[F]]); quando non è selezionato nulla mostra di nuovo l’intera scena, come fa [[F]].
- {{ui:camera.zoomIn}} e {{ui:camera.zoomOut}} ingrandiscono o rimpiccioliscono a scatti, come i tasti [[+]] e [[−]].
- {{ui:camera.orthographic}} attiva una vista piatta, in cui gli spigoli paralleli restano paralleli. Per misurare e allineare gli spigoli è spesso più comoda della prospettiva. Premi [[O]] per alternare le due viste; un secondo clic torna alla vista precedente.
- {{ui:camera.secondView}} apre una seconda vista del progetto in una finestra separata, descritta di seguito. Un secondo clic la chiude.
- {{ui:camera.showScrollbars}} mostra una barra di scorrimento in basso nella vista e una lungo il bordo destro. Trascina una barra per spostare la vista in modo fluido, fai clic su una freccia all’estremità per spostarla di poco (tienila premuta per continuare), oppure fai clic accanto alla barra per avanzare di quasi tutta la vista. Non ruota nulla e, a differenza dei tasti freccia, le barre funzionano anche con una parte selezionata: comodo da vicino sui piccoli dettagli. Un secondo clic le nasconde; {{ui:workspace.startWithScrollbars}} nelle impostazioni decide se un progetto si apre con le barre. Questo browser ricorda inoltre la scelta.
- {{ui:camera.hideWorkplane}} (l’occhio sopra una griglia) nasconde il piano con la griglia, così puoi guardare da sotto il lato inferiore del progetto. Cambia solo la vista: le nuove forme continuano a essere posizionate sul piano di lavoro. Fai di nuovo clic per mostrarlo. Con un piano di lavoro su una faccia si chiama {{ui:camera.hideBuildPlate}} e nasconde solo il piatto di stampa: il piano di lavoro sulla faccia resta, ha il suo occhio, {{ui:camera.hideFaceWorkplane}}. È anche un comando della ricerca comandi, quindi un tasto a tua scelta può attivarlo e disattivarlo.
- {{ui:camera.placeWorkplane}}, il metro a nastro e la squadra sono strumenti separati, descritti qui sotto e in [Misurazioni e annotazioni](chapter:measuring-and-notes).

La piccola freccia in cima alla barra la nasconde se è d’ingombro. Trascinando lo stesso pulsante puoi spostare la barra ovunque nell’editor, anche in uno schizzo; un doppio clic la rimette al suo posto. L’anteprima 3D di uno schizzo ruotato si sposta allo stesso modo dalla sua barra del titolo.

{{ui:workspace.viewBarButtons}} nelle impostazioni toglie dalla barra i pulsanti che non usi mai: una spunta per ogni pulsante, e {{ui:workspace.ribbonShowAll}} li riporta tutti. I tasti e la ricerca comandi eseguono comunque ciò che hai tolto.

Quando la vista non è abbastanza alta per la barra su una colonna, la barra si dispone su due, così nessun pulsante finisce sotto il bordo inferiore. Controlli più grandi ({{ui:workspace.toolbarSize}}) richiedono più altezza; con {{ui:workspace.measureBar}} attivo, la barra ha tre pulsanti in meno e resta su una colonna anche in una vista più bassa.

Quando riapri un progetto, la vista è come l’avevi lasciata: in questo browser vengono conservati angolazione, zoom e posizione, così puoi riprendere da dove ti eri fermato anche dopo aver premuto Home o chiuso la pagina. Anche il file salvato (.lyl) memorizza la vista, che ritroverai aprendolo altrove. La vista non fa parte della cronologia delle operazioni annullabili.

Puoi salvare anche quattro viste personalizzate in ogni progetto. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] o [[Shift]]+[[0]] salva la vista esattamente com’è — angolazione, posizione, zoom e modalità piatta o prospettica — associandola a quel tasto; premendo il tasto da solo ([[7]], [[8]], [[9]] o [[0]]) la richiami. Un messaggio in alto a sinistra conferma il salvataggio; salvando di nuovo sulla stessa combinazione, la vista precedente viene sostituita. Come la vista abituale, anche le viste salvate restano associate al progetto in questo browser e vengono incluse nel file .lyl salvato; non fanno parte della cronologia delle operazioni annullabili.

### Livello di dettaglio

{{ui:detail.title}}, nella barra della vista, apre un cursore che regola quanto viene disegnato attorno al modello, da {{ui:detail.level5}} a {{ui:detail.level1}}. {{ui:detail.level4}} toglie le note e le etichette del piano, {{ui:detail.level3}} anche i punti di riferimento, le distanze durante lo spostamento e dall'origine e l'altezza sopra la piastra, {{ui:detail.level2}} anche le misure della selezione, le linee di aggancio e le frecce degli assi, e {{ui:detail.level1}} anche la griglia. {{ui:detail.distances}} comprende le distanze durante lo spostamento, dall'origine e l'altezza sopra la piastra, mentre {{ui:detail.dimensions}} comprende i riquadri delle dimensioni della selezione (larghezza, profondità, altezza) e gli angoli.

Sotto il cursore ognuno di questi elementi ha il suo interruttore; se ne cambi uno, il livello si chiama {{ui:detail.own}}. {{ui:detail.handles}}, i quadratini e le frecce della selezione, restano a ogni livello finché non le disattivi qui. Ciò che disattivi nelle impostazioni resta disattivato a ogni livello. Tenendo premuto [[V]] si vede tutto per un momento, anche ciò che [[Q]] e [[Shift+Q]] hanno nascosto. Un campo su cui fai clic nel frattempo resta aperto quando lasci il tasto. Cambia solo la vista: l'aggancio e la misura continuano a funzionare, le misure del metro restano sempre visibili, e né il progetto né un'esportazione cambiano. Lo schizzo ha il suo cursore, per note, bordi delle altre parti, misure e griglia, e questo browser ricorda entrambi.

### Una seconda vista in una finestra separata

{{ui:camera.secondView}} apre una finestra che mostra lo stesso progetto attraverso una telecamera indipendente, così puoi osservarlo da due lati contemporaneamente: per esempio dal davanti mentre lavori dall’alto. Ogni modifica apportata nell’editor appare subito anche lì; il progetto si modifica solo nella finestra principale, dove restano anche le maniglie. Nella seconda finestra puoi ruotare la vista con il mouse o con il cubo di visualizzazione, proprio come qui, e puoi usare anche i tasti: da [[1]] a [[6]], [[F]], [[Home]], [[O]], [[+]] e [[−]], le frecce per ruotare e [[Ctrl]] insieme alle frecce per spostare la vista. Qui [[F]] ingrandisce la selezione nell’editor. Funzionano anche le quattro viste salvate del progetto: [[7]], [[8]], [[9]] e [[0]] le richiamano; premendo [[Shift]] insieme a uno di questi tasti, salvi la vista di quella finestra con quel numero, per entrambe le finestre. La sua barra della vista ha {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} e {{ui:camera.hideWorkplane}}: i comandi agiscono solo su quella finestra. La finestra si apre nella posizione e con le dimensioni che aveva l’ultima volta e si chiude insieme all’editor. Su telefoni e tablet il pulsante non è visibile.

## Guardare all’interno: vista in sezione

{{ui:camera.sectionView}}, lo strumento di taglio sotto i pulsanti del piano di lavoro, apre una sezione lungo un piano, così puoi controllare pareti, cavità e parti che devono combaciare. Non viene tagliato nulla in modo permanente: il progetto, i suoi file e tutte le esportazioni rimangono integri. Dove il piano attraversa un solido, la superficie di taglio viene riempita con un colore leggermente più scuro di quello del corpo; un foro al suo interno resta vuoto, così puoi distinguere il pieno dal vuoto. La superficie riempita appare per un istante dopo che il piano ha smesso di muoversi. In {{ui:camera.sectionCutFace}} scegli come appare il taglio: {{ui:camera.sectionCutFaceHatch}}, l'impostazione iniziale, lo tratteggia come un disegno, e un corpo che sta dentro un altro è tratteggiato nell'altro verso, così i due si distinguono; {{ui:camera.sectionCutFaceFill}} lo riempie di un solo colore; {{ui:camera.sectionCutFaceOpen}} lo lascia aperto e vedi dentro il guscio del corpo. La scelta vale per ogni progetto.

![La finestra dello strumento Vista in sezione accanto a un corpo tagliato lungo l'asse X: il taglio mostra il foro all'interno.](shot:section-view)

- Scegli l’asse attraversato dal piano: X (larghezza), Y (profondità) o Z (altezza), come nei campi di posizione. Inizialmente il piano si trova al centro del progetto.
- {{ui:camera.sectionOrientation}} stabilisce a quali assi fare riferimento. {{ui:camera.sectionOrientationWorld}} usa gli assi del progetto; {{ui:camera.sectionOrientationWorkplane}} usa quelli del piano di lavoro: Z taglia parallelamente al piano, X e Y perpendicolarmente, e la posizione viene calcolata a partire dalla sua origine. Se il piano di lavoro è appoggiato a una faccia inclinata, il taglio è parallelo a quella faccia e si sposta insieme al piano di lavoro. {{ui:camera.sectionOrientationView}} orienta il piano verso lo schermo: il taglio rimuove ciò che si trova davanti e il cursore lo fa avanzare nel progetto lungo la linea di vista, per esempio per raggiungere e selezionare una parte nascosta. Quando ruoti la vista, il taglio ruota con essa; lo zoom e lo spostamento della vista lo lasciano dov'è. Disattiva {{ui:camera.sectionFollowView}} per tenere fermo il taglio e guardare la faccia del taglio di lato.
- {{ui:camera.sectionCoarse}} sposta il piano lungo tutto il progetto; {{ui:camera.sectionFine}} lo sposta di poco in entrambe le direzioni, a decimi di millimetro. Puoi anche digitare la posizione.
- {{ui:camera.sectionTop}} e {{ui:camera.sectionBottom}} accanto alla posizione mettono il piano appena dentro la cima o il fondo della selezione, o di tutto il progetto se non è selezionato nulla, per esempio per misurare proprio sul bordo. Su X e Y, e con gli assi della vista, si chiamano {{ui:camera.sectionMax}} e {{ui:camera.sectionMin}}.
- Il pulsante accanto agli assi mostra l’altro lato del taglio; {{ui:camera.sectionReset}} riporta il piano al centro e {{ui:camera.sectionShowPlane}} nasconde il piano blu.
- Puoi fare clic e selezionare ciò che la sezione porta allo scoperto, comprese le pareti interne.
- {{ui:camera.sectionWorkplane}} posiziona il piano di lavoro sulla sezione. Il piano di lavoro coincide con il piano di taglio e guarda verso l’esterno del corpo conservato, come la faccia lasciata dal taglio. Se poi passi allo schizzo, questo inizia esattamente lì; il contorno tenue mostra la sezione, così puoi disegnarci sopra e agganciarvi gli elementi. Per esempio, puoi disegnare un coperchio che si adatti alla cavità aperta con la sezione. Il pulsante accanto agli assi sceglie quale lato conservare e quindi in quale direzione sarà rivolto il piano di lavoro. Per riportare quest’ultimo sulla piastra di base, usa il comando abituale.
- {{ui:camera.sectionSketch}} avvia un nuovo schizzo direttamente sulla sezione, con i contorni della sezione già presenti come linee: un foro arriva come un vero cerchio, un angolo arrotondato come un arco. Modificali, elimina ciò che non serve, continua a disegnare e completa: il corpo cresce dalla sezione verso il lato tagliato via, così un pezzo che deve combaciare con un altro, come un coperchio, un inserto o una guarnizione, parte proprio dal contorno di quel pezzo. Il pulsante accanto agli assi sceglie quel lato. Come per l'SVG, contano solo i corpi visibili e i fori sono già sottratti.
- {{ui:camera.sketchFromFace}}, il pulsante accanto a {{ui:camera.placeWorkplane}}, fa lo stesso con un clic, senza la vista in sezione: fai clic su di esso e poi su una faccia piana di un pezzo. Su quella faccia inizia un nuovo schizzo con il suo contorno e ogni foro che contiene, i fori come veri cerchi; conta solo il pezzo cliccato. Completalo e il corpo cresce fuori dalla faccia, così una piastra o un coperchio che deve allinearsi ai fori delle viti di un altro pezzo parte proprio da quei fori. [[Esc]] o un secondo clic sul pulsante annulla. La faccia è ciò che è unito lungo gli spigoli: il resto che giace sullo stesso piano, come una seconda faccia che la tocca solo in un angolo, o un taglio che il piano farebbe più all'interno del pezzo, resta fuori.
- {{ui:camera.sketchFromOutline}}, accanto, prende oggetti interi invece di una faccia: selezionane uno o più e cliccaci sopra. Il loro contorno, visto perpendicolarmente al piano di lavoro, diventa un nuovo schizzo sul piano di lavoro, con i fori passanti. Con il piano di lavoro sul piatto è il contorno visto dall'alto; per la vista da un lato metti prima il piano di lavoro su una faccia laterale. Gli oggetti nascosti restano fuori, e un foro selezionato taglia gli altri come nell'esportazione.
- {{ui:camera.sectionMeasure}} misura direttamente sulla sezione: il contorno appare blu e con due clic ottieni la distanza e le sue componenti lungo i due assi del piano. Entrambi i punti si agganciano al contorno, dando la precedenza agli angoli. Se il secondo clic cade in un punto qualsiasi della parete opposta, viene agganciato perpendicolarmente al primo: puoi così leggere lo spessore della parete, le distanze e i giochi senza dover mirare con precisione. Un terzo clic avvia la misura successiva; [[Esc]] termina la misurazione. Così spariscono anche i punti e la volta dopo non ritornano; il pulsante col cestino accanto al numero cancella i punti senza terminare la misurazione. Se sposti il piano, la misura viene cancellata. Su un contorno circolare, come una sezione di cilindro o di foro, una piccola croce indica il centro, a cui puoi agganciarti. Fai clic su un punto del cerchio e poi avvicinati al punto opposto: il secondo clic si posiziona esattamente dall’altra parte del centro e il valore mostra Ø, cioè il diametro. Dal centro a un punto del cerchio ottieni invece R, il raggio. Con il primo punto su un cerchio, un anello tratteggiato indica il punto opposto, che si aggancia anche da un po' più lontano.
- {{ui:camera.sectionExportSvg}} salva i contorni sul piano di taglio in formato SVG in scala 1:1, per un laser, un plotter, una dima o una guarnizione. Una sezione lungo X viene vista da destra, lungo Y dal davanti e lungo Z dall’alto. Come nell’esportazione, vengono inclusi solo i corpi visibili, i fori sono già sottratti e i corpi dello stesso colore vengono uniti in un unico contorno. Ogni colore resta su un tracciato separato senza riempimento, così il software del laser li mantiene distinti come livelli.

La finestra dello strumento resta ancorata al pulsante che la apre. Se copre qualcosa, trascinala dalla barra del titolo in un punto qualsiasi del piano di lavoro; la prossima volta si aprirà lì. Fai doppio clic sulla barra del titolo o riportala sul pulsante per rimetterla al suo posto.

I tasti X e [[Esc]] chiudono la finestra; se è in corso una misurazione, [[Esc]] la termina per prima. Il taglio resta attivo finché non lo disattivi con {{ui:camera.sectionActive}} o non torni alla vista generale del progetto. Quando è attivo, il relativo pulsante resta evidenziato. Gli elementi posizionati sul lato tagliato si vedono solo dopo aver disattivato il taglio. Su un tablet non c’è [[Esc]], quindi la finestra mostra due pulsanti aggiuntivi: {{ui:camera.sectionBack}} termina la misurazione in corso oppure, se non ce n’è una, chiude la finestra; {{ui:camera.sectionConfirm}} chiude la finestra in un solo passaggio. Su computer questi pulsanti non compaiono.

## Il piano di lavoro

Le nuove forme si allineano al piano di lavoro. Inizialmente è la piastra di base con la griglia, ma puoi posizionarlo su qualsiasi superficie per aggiungere elementi su un lato o su una faccia inclinata.

1. Premi [[W]] oppure fai clic su {{ui:camera.placeWorkplane}}.
2. Sposta il mouse sopra una faccia di un corpo. La faccia si illumina.
3. Fai clic per posizionare lì il piano di lavoro. Da quel momento, tutto ciò che aggiungi si appoggia a quella faccia.

Fai invece clic sulla piastra vuota e il piano di lavoro torna quello normale: tutta la piastra con la sua griglia, l'origine al centro. Tieni premuto [[Alt]] mentre fai clic e il piano di lavoro si dispone in orizzontale nel punto che hai selezionato, agganciandosi alla griglia. Le nuove forme e gli schizzi completati, compresi quelli ottenuti con una rotazione, compariranno in quel punto invece che al centro della piastra. Quando il piano di lavoro è orizzontale sulla piastra, questa mostra soltanto il proprio contorno: due griglie sullo stesso piano produrrebbero uno sfarfallio.

Su una faccia, di norma l’origine del piano di lavoro si aggancia alla griglia. Fai clic vicino a un angolo della faccia per posizionarla esattamente lì; vicino a uno spigolo, il piano si dispone sullo spigolo e la griglia si allinea a esso. In questo modo puoi scegliere intenzionalmente l’angolazione della griglia. Se non c’è un angolo o uno spigolo vicino, la griglia sul piano appoggiato alla faccia resta parallela al corpo: se la scatola è ruotata, anche la griglia ruota con essa.

Durante il posizionamento, fai clic accanto alla piastra o premi [[Esc]] per riportare il piano di lavoro sulla piastra di base. Ancora più rapido è {{ui:camera.resetWorkplane}}: il pulsante con la freccia verso il basso si trova nella barra della vista, sotto l’occhio, quando il piano di lavoro è appoggiato a una faccia. [[Shift]]+[[W]] lo posiziona direttamente sulla faccia superiore del corpo selezionato. [[Alt]]+[[W]] lo riporta sulla piastra di base in qualsiasi momento, che ci sia una selezione o no. Se tieni premuto [[Shift]] mentre fai clic, il piano è rivolto nella direzione opposta.

Quando il piano di lavoro è posizionato su una faccia, accanto a {{ui:camera.placeWorkplane}} appare un occhio. Puoi nascondere il piano di lavoro senza rimuoverlo, per osservare meglio il progetto: le nuove forme continueranno a essere posizionate su quella faccia e la rotazione continuerà a farle ruotare attorno a essa. Fai clic sull’occhio per mostrarlo di nuovo; anche impostare un nuovo piano di lavoro lo rende visibile. Anche le maniglie di dimensione di un parallelepipedo seguono un piano di lavoro posto su uno dei suoi lati: le maniglie sugli angoli e sugli spigoli giacciono su quella faccia, e ciascuna modifica la larghezza, la lunghezza o l'altezza del parallelepipedo lungo di essa. La maniglia al centro della faccia modifica la misura perpendicolarmente a essa.

Per guardare il piano di lavoro di fronte, premi [[P]] o fai clic su {{ui:camera.lookOntoWorkplane}} accanto a {{ui:camera.placeWorkplane}} nella barra della vista. La vista ruota finché vedi il piano di fronte, dal lato verso cui crescono le nuove forme, con la sua origine al centro. Sulla piastra di base è la vista dall'alto.

## Piatti di stampa

Quando un progetto contiene più di quanto un piatto possa stampare, per esempio una scatola con il coperchio e gli inserti, può avere più piatti di stampa. Fai clic su {{ui:editor.tool.buildPlates}} nel gruppo {{ui:editor.group.arrange}}, oppure scegli {{ui:plates.moveTo}} nel menu del clic destro su un corpo. In fondo alla vista compare una barra con un pulsante per piatto; il numero indica quanti corpi ci sono sopra.

![Due piatti di stampa affiancati, con un corpo su ciascuno.](shot:build-plates)

- Ogni piatto è grande quanto il piano di lavoro, e i piatti stanno uno accanto all'altro a destra del primo, a 20 mm di distanza. Un corpo appartiene al piatto su cui si trova il centro della sua base, quindi trascinandolo dall'altra parte passa sull'altro piatto. Un progetto ha fino a 12 piatti.
- Un clic su un piatto nella barra lo mostra, e le nuove forme, i file importati e le parti incollate finiscono poi su di esso. {{ui:plates.showAll}} li mostra tutti. Un doppio clic su un piatto, o {{ui:plates.rename}}, gli dà un nome come «Coperchio», scritto sul piatto. Un doppio clic su un altro piatto nella vista 3D, o {{ui:contextMenu.centreView}}, lo rende il piatto attivo.
- {{ui:plates.selectBodies}}, il pulsante dopo {{ui:plates.remove}}, seleziona tutti i corpi visibili sul piatto attivo. Così un piatto intero passa in un altro progetto: selezionalo, premi [[Ctrl]]+[[C]] per copiarlo o [[Ctrl]]+[[X]] per toglierlo, apri l'altro progetto, fai clic sul piatto dove deve andare e premi [[Ctrl]]+[[V]]. I pezzi arrivano su quel piatto disposti come prima. [[Delete]] invece svuota il piatto.
- Anche un nuovo schizzo sul piatto inizia sul piatto attivo: l'area dello schizzo mostra quel piatto con i suoi corpi, e il corpo finito si trova lì.
- {{ui:plates.moveLeft}} e {{ui:plates.moveRight}} cambiano l'ordine, e i corpi seguono il loro piatto. {{ui:plates.remove}} toglie il piatto attivo; i suoi corpi passano sul primo piatto nello stesso punto. Il piatto successivo diventa attivo e la vista si gira verso di esso.
- {{ui:plates.arrange}} dispone i corpi selezionati, o tutti, fila per fila sui piatti, i più grandi per primi, a 5 mm di distanza, e aggiunge piatti finché servono. Un corpo più grande di un piatto resta dov'è.
  Una selezione parte dal piatto su cui si trova, o dal piatto attivo se occupa più piatti, e continua sui piatti successivi, mai tornando su quelli precedenti; ciò che non trova spazio resta dov'è.
- {{ui:plates.perRow}}, l'elenco accanto, stabilisce quanti piatti stanno in una fila: otto piatti possono stare in due file da quattro. La fila successiva sta davanti e i corpi si spostano con il loro piatto; Annulla ripristina insieme le file e i corpi.
- {{ui:plates.export}} scrive il piatto attivo come 3MF con un clic, con il nome del piatto e qualunque sia la selezione. [[Shift]] e un clic apre la finestra di esportazione con quel piatto scelto, per un altro formato.
- Con una stampante scelta, ogni corpo viene controllato rispetto al proprio piatto, e l'altezza di stampa conta dal corpo più basso di quel piatto. Un piatto con un corpo che non ci sta mostra il suo numero in rosso.
- Nelle proprietà, X e Y contano dal centro del piatto del corpo stesso.

La finestra di esportazione offre allora {{ui:export.plates}}: tutti i piatti in un file, uno accanto all'altro come nel progetto; un file per piatto, raccolti in uno ZIP (STL, 3MF e OBJ); oppure un solo piatto, messo al posto del primo. Uno slicer apre ogni file come un solo piatto, quindi per stampare i piatti uno dopo l'altro conviene usare i file per piatto. In OrcaSlicer, «Disponi» su un 3MF di tutti i piatti mette uno per piatto i corpi che non stanno insieme su un piatto. Spostare corpi tra i piatti, distribuirli, riordinare i piatti e togliere un piatto si può annullare; aggiungere un piatto vuoto e nominare un piatto vengono salvati con il progetto senza un passo di annullamento.

## Griglia e aggancio

La griglia mostra le dimensioni della piastra. In basso a destra trovi il **passo di aggancio**: spostamento e ridimensionamento procedono a scatti della misura impostata, per esempio 1 mm. Riducila per lavorare con precisione e aumentala per disporre gli elementi in modo approssimativo. {{ui:editor.tool.snapToGrid}} nella barra multifunzione sposta le forme selezionate sull’incrocio della griglia più vicino. Durante lo spostamento, le forme possono anche agganciarsi ad altre forme; vedi [Selezionare e disporre](chapter:select-and-arrange). Senza mouse: da [[Alt]]+[[1]] a [[Alt]]+[[0]] selezioni la voce corrispondente del menu ([[Alt]]+[[1]] disattiva l’aggancio), mentre [[,]] e [[.]] rendono il passo più fine o più ampio di uno scatto. Funziona anche in uno schizzo.
Un breve clic con il tasto centrale del mouse, senza muovere il mouse, apre il menu del passo di aggancio proprio sul puntatore, anche in uno schizzo; trascinare tenendo premuto il tasto centrale continua a spostare la vista. Nell'editor 3D la sua riga del titolo ha anche il selettore mm / in, così passi da millimetri a pollici senza che si chiuda.

> **Suggerimento:** interrompi la rotazione della vista quando devi far combaciare con precisione alcuni elementi. Premi i tasti numerici per passare alla vista dritta dall’alto o dal davanti e premi [[O]] per attivare la vista piatta. Vedrai subito se due spigoli sono davvero allineati.

### La finestra delle impostazioni

L’ingranaggio nella riga del titolo ({{ui:editor.workspaceSettings}}) apre le impostazioni. A sinistra trovi nove sezioni: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} e {{ui:backups.settingsTitle}}. Ogni modifica viene applicata subito. {{ui:workspace.makeDefault}} in fondo salva le impostazioni correnti come predefinite, così i nuovi progetti iniziano con quelle. Un file che apri porta con sé le sue impostazioni; {{ui:workspace.useMyDefault}} accanto applica al progetto aperto i colori, la griglia, la precisione, la griglia di aggancio e il resto che hai salvato, mantenendo le sue unità e la scala (precisione e griglia di aggancio vengono applicate quando le unità coincidono). Se le tue impostazioni predefinite hanno una stampante, questa arriva con le dimensioni del suo piano; senza, il progetto mantiene piano e stampante. {{ui:workspace.close}} in alto a destra chiude la finestra. Di seguito sono descritte le opzioni una per una. Nella pagina iniziale, {{ui:dashboard.settings}} in alto apre la stessa finestra senza un progetto: lì ogni modifica va subito nelle tue impostazioni predefinite per i nuovi progetti, e mancano i pulsanti che spostano le impostazioni tra un progetto e quelle predefinite. Le aree di questo browser, come {{ui:backups.settingsTitle}}, sono uguali in entrambi i casi.

{{ui:profiles.title}}, sopra, conservano più gruppi di impostazioni, per esempio uno per stampante. {{ui:profiles.save}} salva le impostazioni della finestra con un nome, fino a dodici in questo browser; {{ui:profiles.apply}} le applica al progetto aperto come {{ui:workspace.useMyDefault}}, compresi la stampante con il suo piatto e il passo di aggancio. Il file delle impostazioni le porta con sé.

{{ui:workspace.exportSettings}} salva le impostazioni della finestra in un file (layerling-settings-<data>.json): i colori, la griglia, le ombre, la camera e i valori predefiniti delle forme, insieme a tema, dimensione della barra degli strumenti, angolo del cubo di vista, colori delle forme e gioco di ogni stampante. Su un altro computer, o dopo una perdita di dati del browser, {{ui:workspace.importSettings}} rilegge il file: diventa il tuo valore predefinito per i nuovi progetti e viene applicato al progetto aperto come {{ui:workspace.useMyDefault}}. Anche i tuoi tasti delle scorciatoie da tastiera vanno nel file.

{{ui:workspace.search}}, sopra le sezioni, trova un’impostazione senza sapere in quale sezione si trova. Scrivi **zoom** e a destra compaiono tutte le impostazioni collegate, di tutte le sezioni, e puoi cambiarle subito. La ricerca guarda nei nomi, nelle spiegazioni e nelle scelte dei menu. Il numero accanto a una sezione dice quante impostazioni sono state trovate; un clic sulla sezione la apre per intero, con le impostazioni trovate evidenziate. [[Esc]] o la croce cancella la ricerca.

### Aspetto: tema e cubo di visualizzazione

{{ui:workspace.theme}} imposta la combinazione di colori dell’intero programma: {{ui:workspace.themeSystem}} segue le impostazioni del computer; le altre opzioni sono {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} e {{ui:workspace.themeGraphite}}. Puoi cambiare tema anche in alto a destra nell’editor.

![L'editor con lo schema colori Argento: superfici di un grigio neutro e area di lavoro chiara.](shot:editor-silver)

{{ui:workspace.shapeColors}} mostra nelle anteprime della libreria delle forme il colore iniziale di ogni nuova forma (quello predefinito per il suo tipo oppure quello salvato con {{ui:inspector.saveDefaults}}). Disattivalo se preferisci anteprime grigie; il browser ricorda la scelta.

{{ui:workspace.viewCubePosition}} sposta il cubo di visualizzazione in un altro angolo del piano di lavoro: {{ui:workspace.viewCubePositionTopLeft}} (la posizione abituale), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} o {{ui:workspace.viewCubePositionBottomRight}}. Se lo sposti in un angolo diverso da quello in alto a sinistra, la barra della vista occupa lo spazio lasciato libero. In basso a destra, il cubo si trova appena sopra il controllo {{ui:inspector.snapGrid}}. Quando a destra è aperto il pannello delle proprietà di una forma, il cubo sul lato destro si sposta alla sua sinistra. La posizione viene memorizzata in questo browser ed è la stessa per tutti i progetti. Nelle finestre strette, per esempio su un telefono, l’impostazione è nascosta e il cubo resta in alto a sinistra.

### Barra: dimensione e pulsanti

{{ui:workspace.toolbarSize}} ridimensiona i pulsanti della barra multifunzione in alto, il relativo menu delle forme, la barra della vista a sinistra e il pannello delle proprietà a destra: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (la dimensione abituale) o {{ui:workspace.toolbarSizeLarge}}. La dimensione piccola lascia più spazio al piano di lavoro sul portatile; quella grande è più facile da premere su uno schermo ampio o con un dito. Se la finestra è troppo stretta per i pulsanti grandi, i gruppi della barra multifunzione passano a una seconda riga. La dimensione si trova nella scheda {{ui:workspace.ribbon}} delle impostazioni, viene memorizzata in questo browser ed è la stessa per tutti i progetti.

{{ui:workspace.ribbonButtons}} toglie dalla barra multifunzione i gruppi e i pulsanti che non usi mai. Fai clic su un gruppo per aprire il suo elenco: {{ui:workspace.ribbonGroupShown}} toglie tutto il gruppo, la spunta accanto a un pulsante solo quel pulsante. {{ui:workspace.ribbonShowAll}} rimette tutto. Un gruppo senza pulsanti scompare e gli altri avanzano, così una riga contiene più barra.

![La pagina Barra multifunzione delle impostazioni dell'area di lavoro, con l'elenco di gruppi e pulsanti che si possono togliere dalla barra.](shot:settings-ribbon)

Ciò che togli manca solo dalla barra: la ricerca comandi ([[Ctrl]]+[[K]]) lo trova ancora e il suo tasto lo esegue ancora. Le frecce accanto a un gruppo lo spostano su o giù nell'elenco e quindi lungo la barra; {{ui:workspace.ribbonResetOrder}} riporta l'ordine originale. Le frecce accanto a un pulsante lo spostano allo stesso modo nel suo gruppo. La Guida resta sempre. Il gruppo Forme si sposta e si toglie come gli altri; il suo pannello si apre ancora dalla ricerca comandi. Questo browser ricorda la scelta, che finisce anche nel file di {{ui:workspace.exportSettings}}. Vale per l'editor 3D; lo schizzo ha una barra sua. Lì {{ui:editor.group.clipboard}} e {{ui:editor.group.history}} stanno all'inizio, finché nella barra 3D stanno prima di {{ui:editor.group.shapes}}; spostati dopo {{ui:editor.group.shapes}}, restano dopo {{ui:sketch.group.select}}.

{{ui:workspace.ribbonFold}}, sotto {{ui:workspace.ribbonGroupShown}} nell'elenco di un gruppo, stabilisce cosa fa il gruppo quando la finestra non ha spazio per tutti. {{ui:workspace.ribbonFoldAuto}} è l'impostazione iniziale: i gruppi usati meno si comprimono per primi. {{ui:workspace.ribbonFoldAlways}} tiene il gruppo compresso nel suo unico pulsante anche in una finestra larga, così occupa poco spazio ed è comunque a portata di mano. {{ui:workspace.ribbonFoldKeep}} lo comprime solo dopo tutti gli altri. {{ui:workspace.ribbonResetOrder}} ripristina anche questa scelta. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} e {{ui:editor.section.surface}} sono quattro gruppi a sé: ognuno si sposta, si comprime e si toglie da solo. {{ui:workspace.ribbonFoldAll}}, in cima all’elenco, comprime tutti i gruppi insieme, così la barra resta corta e ogni gruppo si apre sotto il mouse; {{ui:workspace.ribbonUnfoldAll}} lo annulla.

{{ui:favorites.title}} raccoglie in un unico posto gli strumenti che usi di più, da qualsiasi gruppo. Fai clic destro su un pulsante della barra o su una forma della libreria e scegli {{ui:favorites.add}}; su un tablet, invece, tienilo premuto per un momento. La stella accanto a un pulsante nell'elenco qui sopra fa lo stesso. I preferiti formano un gruppo a sé accanto a {{ui:editor.group.file}}. Trascina il suo nome giù nella vista e galleggeranno sopra la vista come una barra, come la barra delle misure: il primo pulsante la ripiega, trascinarlo la sposta e, rilasciata sopra la barra degli strumenti, ci ritorna. La maniglia in basso a destra stabilisce quanti pulsanti stanno affiancati, da una colonna a una sola riga. Trascina un preferito su un altro per cambiare l'ordine (su un tablet, tienilo premuto per un momento, poi spostalo), oppure fai clic destro su di esso. Un preferito resta anche se togli il suo pulsante dal suo gruppo. Tutto resta in questo browser e finisce nel file di {{ui:workspace.exportSettings}}.

### Aspetto: modalità veloce

{{ui:workspace.fastMode}} è pensata per i computer più lenti. Disattiva le ombre, i contorni di tutti i corpi e l’inerzia della telecamera, e disegna la vista soltanto alla risoluzione dello schermo. Le tue impostazioni vengono conservate; mentre la modalità è attiva, gli interruttori che la modalità veloce disabilita mostrano {{ui:workspace.offInFastMode}}. Per altri suggerimenti sui computer lenti, vedi “Quando layerling è lento” qui sotto.

### Aspetto: colori dell’area di lavoro e dello schizzo

I colori dell’area di lavoro si impostano in {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} e {{ui:workspace.surfaceColor}} per il tema chiaro (i temi scuri mantengono i propri colori), oltre al colore della griglia nella sezione {{ui:workspace.workplane}}. Ogni colore è un pulsante che mostra il colore corrente. Facendo clic si apre una piccola finestra con il campo del colore, una fila di colori predefiniti, un campo per il valore esadecimale e una freccia per ripristinare il colore iniziale di layerling. [[Enter]] conferma il valore esadecimale digitato; lo conferma anche un clic fuori dalla finestra.

La vista dello schizzo ha colori propri: {{ui:workspace.sketchBackground}} per la finestra intorno al foglio, {{ui:workspace.sketchPlateColor}} per il foglio sotto la griglia e {{ui:workspace.sketchGridColor}} per la griglia, tutti riferiti al tema chiaro. {{ui:workspace.sketchGridMajorColor}} dà alle linee più scure della griglia dello schizzo un colore proprio; senza, vengono disegnate dal colore della griglia. {{ui:workspace.sketchMatch}} applica in un solo clic i colori dell’area di lavoro, anche quello delle linee più scure. La finestra delle impostazioni si apre anche mentre disegni uno schizzo, dove vedi subito i nuovi colori.

{{ui:workspace.classicLook}} configura l’area di lavoro come in Tinkercad: fondo bianco, griglia millimetrica azzurra con una linea più scura ogni centimetro, contorni neri e luce dall’alto con ombre morbide. In seguito puoi modificare comunque ogni valore separatamente. Inizialmente tutte le impostazioni mantengono l’aspetto abituale di layerling; la scelta più adatta dipende dal monitor.

![Le impostazioni di Aspetto: colori dello sfondo e del piano di lavoro nel tema chiaro, e interruttore per i contorni su tutti i corpi.](shot:settings-appearance)

![L’editor con una combinazione di colori scura. Puoi scegliere il tema in alto a destra: Sistema, Chiaro, Argento, Scuro o Grafite.](shot:editor-dark)

### Aspetto: frecce degli assi e contorni

{{ui:workspace.showAxes}}, attivo per impostazione predefinita, disegna tre frecce nell’angolo anteriore sinistro della piastra: **X** in rosso verso destra, **Y** in verde verso il fondo e **Z** in blu verso l’alto, secondo il sistema usato dai campi di posizione. È la regola della mano destra, adottata anche da Tinkercad, dai programmi CAD e dagli slicer. Se il piano di lavoro è appoggiato a una faccia, gli assi lo seguono. Se sono d’intralcio, puoi disattivarli qui. Finché le frecce sono attive, anche la croce centrale della griglia prende i loro colori: la linea lungo X rossa, quella lungo Y verde, così anche su un pezzo piccolo vedi subito dove va ciascun asse. Anche nello schizzo le due linee dello zero prendono questi colori.

{{ui:workspace.edgeLines}} disegna il contorno di ogni corpo nel colore indicato da {{ui:workspace.edgeColor}} (inizialmente nero, come in Tinkercad), utile quando i colori scuri si confondono tra loro. L’opzione è disattivata per impostazione predefinita e non viene applicata alle mesh importate molto grandi.

![Tre corpi scuri con i contorni attivati: le linee li tengono distinti.](shot:edge-lines)

{{ui:workspace.strongHoles}} disegna i fori in grigio più scuro, meno trasparente e con un contorno scuro. È utile quando è difficile distinguere un foro tra corpi trasparenti. A differenza dei contorni, questa opzione resta attiva in modalità veloce.

{{ui:workspace.holeOpacity}}, subito sotto, stabilisce quanto sono pieni i fori, dal 10 al 90 per cento. Un valore più basso mostra meglio dove un foro tocca un corpo. All'inizio è automatico: 52 per cento, oppure 72 con {{ui:workspace.strongHoles}}; un doppio clic sul cursore ci torna.

### Aspetto: luce e ombre

{{ui:workspace.showShadows}} attiva o disattiva le ombre proiettate. Due cursori regolano l’illuminazione dei corpi. {{ui:workspace.shadowStrength}} determina quanto sono scure le ombre; {{ui:workspace.shadeContrast}} sposta l’equilibrio tra la luce ambientale uniforme e la luce principale: verso “deciso”, le facce in ombra diventano più scure e le ombre più evidenti; verso “morbido”, l’illuminazione è più uniforme. Al valore massimo il contrasto è molto forte e le facce in ombra, come le ombre, diventano davvero scure. {{ui:workspace.shadowSoftness}} rende morbidi i bordi delle ombre invece di lasciarli netti. {{ui:workspace.lightAzimuth}} ruota la luce principale intorno alla piastra (0° dal davanti, 90° da destra); {{ui:workspace.lightElevation}} ne modifica l’altezza: a 90° la luce si trova direttamente sopra la piastra, come in Tinkercad, e le ombre cadono sotto i corpi. {{ui:workspace.softLighting}} porta la maggior parte della luce da dove guardi, girando con la vista: nessuna faccia resta scura, e una faccia di colore scuro rivolta verso l'alto non viene più bruciata in bianco. La luce principale resta un po' per le ombre, e il cursore del contrasto funziona ancora. Se con la luce bassa si vede ancora un riflesso chiaro, alza {{ui:workspace.lightElevation}} a 90°: allora sembra Tinkercad. {{ui:workspace.lightReset}} ripristina tutti i valori.

### Aspetto: misure sul piano di lavoro

{{ui:workspace.showMoveDimensions}} mostra di quanto ti sposti mentre trascini; {{ui:workspace.showOriginDimensions}} mostra la distanza della selezione dall’origine della piastra, anche quando selezioni più corpi. Con {{ui:workspace.dimensionsAlwaysVisible}} queste misure — e l'altezza sopra la piastra quando un corpo non poggia su di essa — restano sempre visibili, non soltanto durante il trascinamento. Quando selezioni un corpo ruotato, gli angoli vengono mostrati sotto di esso sul piano di lavoro; {{ui:workspace.showRotationAngles}} disattiva questa visualizzazione. Altre informazioni in [Misurazioni e annotazioni](chapter:measuring-and-notes).

### Comandi: selezione e spostamento

Con {{ui:workspace.selectBeforeMoving}} devi prima selezionare un corpo e solo un trascinamento successivo lo sposta. È utile quando a usare il dispositivo sono bambini o persone che potrebbero toccare i corpi per sbaglio, e sugli schermi tattili.

Con {{ui:workspace.frameByDirection}}, trascinando un riquadro verso destra selezioni solo gli oggetti che vi rientrano completamente; trascinandolo verso sinistra selezioni tutto ciò che tocca, come indicato dal contorno tratteggiato. Funziona come in SketchUp.

{{ui:workspace.doubleClickOpensSketch}} decide se un doppio clic su uno schizzo estruso lo riapre per modificarlo, come in Tinkercad; {{ui:workspace.doubleClickOpensGroup}} decide se un doppio clic su un gruppo o un insieme lo apre per la modifica. {{ui:workspace.doubleClickCentersView}} decide se un doppio clic su un punto vuoto del piano di lavoro sposta lì la vista.

{{ui:workspace.objectSnap}} permette agli spigoli e al centro di una forma di agganciarsi ad altre forme durante il trascinamento; lo stesso interruttore si trova nel menu della griglia in basso a destra. {{ui:workspace.cruise}} fa sì che una nuova forma segua il puntatore e si appoggi alla faccia sottostante, come la funzione Cruise di Tinkercad; se è disattivato, la nuova forma compare al centro della piastra. Altre informazioni in [Selezionare e disporre](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (nel menu della griglia: {{ui:inspector.snapHighlight}}) fa alzare un sottile pannello trasparente su ogni linea a cui una forma si aggancia mentre la trascini o ne cambi la dimensione, più marcato dove si allinea un'intera faccia. Resta disattivato finché non lo attivi.

### Comandi: mouse e telecamera

{{ui:workspace.zoomSpeed}} è un cursore da lento a veloce e regola la velocità dello zoom con rotellina e trackpad; i pulsanti e i tasti dello zoom mantengono i propri piccoli incrementi. Anche {{ui:workspace.panSpeed}} è un cursore da lento a veloce: regola quanto velocemente la vista segue il mouse quando la sposti; al centro il punto che afferri resta sotto il puntatore. Con {{ui:workspace.cameraInertia}}, dopo che rilasci il mouse la vista continua a ruotare o a spostarsi per un momento e poi rallenta gradualmente. Se disattivi l’opzione, si ferma subito, come in Tinkercad e Fusion 360.

### Aspetto: vista

Con {{ui:workspace.startInPerspective}} l’editor si apre nella vista prospettica invece che in quella piatta.

Con {{ui:workspace.startWithScrollbars}} un progetto si apre con le barre di scorrimento della vista. L’impostazione si salva con il progetto e con {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: disattivato, la barra della vista non compare nell'editor 3D; lo schizzo tiene la sua. Gli strumenti di misura spariscono con essa, a meno che {{ui:workspace.measureBar}} sia attivo: allora stanno in una barra propria, che si sposta trascinando la freccia e si chiude con un clic. Entrambi sono conservati in questo browser, non nel progetto.

{{ui:workspace.viewBarOpensOnHover}}: una barra della vista chiusa si apre mentre il mouse è sulla sua freccia e si richiude poco dopo che il mouse l'ha lasciata, a meno che uno dei suoi strumenti sia in uso. Un clic sulla freccia mentre è aperta così la tiene aperta. Vale solo per il mouse; su uno schermo touch un tocco apre la barra come prima.

{{ui:workspace.showStepNotices}}: dopo un passo come un'unione, un breve messaggio in alto a sinistra nella vista dice cosa è stato fatto e offre {{ui:shortcuts.undo}}. Disattivato, questi messaggi non compaiono; quelli che ti chiedono qualcosa o segnalano un problema compaiono comunque, e {{ui:editor.tool.undo}} nella barra multifunzione indica ancora il passo quando ci passi sopra.

{{ui:workspace.showHoverHints}}: le piccole etichette che compaiono quando il mouse si ferma su un pulsante, una maniglia o una freccia. Disattivate, non compaiono da nessuna parte; i punti interrogativi e la ricerca dei comandi ([[Ctrl]]+[[K]]) continuano a spiegare gli strumenti. Se sono spenti, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} qui sotto lascia i suggerimenti nella barra, nella barra della vista e nelle finestre e li toglie solo sopra la vista 3D e lo schizzo.

{{ui:workspace.viewCubeKeepsTurn}}: un clic su Alto o Basso del cubo di vista, o i tasti 5 e 6, guarda dritto in basso o in alto e lascia la vista ruotata com'è, arrotondata al quarto di giro più vicino. Se guardavi il piano da destra, il lato destro resta in basso. Disattivato, come all'inizio, il fronte è sempre in basso.

{{ui:workspace.startView}} fissa l'angolo da cui si apre un nuovo progetto e a cui torna {{ui:camera.home}}. Ruota e ingrandisci la vista come ti piace, poi fai clic su {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} riporta la vista consueta da davanti a destra. Vale per ogni progetto in questo browser. Un progetto che riapri si apre comunque come lo hai lasciato.

{{ui:workspace.overhangAngle}} imposta l’angolo oltre il quale una faccia viene considerata uno sbalzo quando attivi Mostra sbalzi nel menu della visibilità: quelle facce sono tratteggiate in rosso e bianco. 30° è un’impostazione prudente; 70° presuppone un buon raffreddamento della stampa. Il valore iniziale consigliato è 45°. Finché sono mostrate, una riga sotto la vista indica la sporgenza più ripida e quanti cm² richiedono supporti.

{{ui:workspace.booleanTriangleLimit}} limita il numero di triangoli che può avere una mesh importata quando la tagli, la unisci o ne calcoli l’intersezione, perché queste operazioni vengono elaborate nel browser. Le mesh che superano il limite non vengono elaborate: semplifica prima la mesh oppure aumenta il limite se il computer è abbastanza potente. Un limite più alto può bloccare l’editor per alcuni secondi.

### Misurazione: unità, scala e passi di aggancio

In {{ui:workspace.measurement}} scegli {{ui:workspace.units}}, l’unità in cui visualizzare le misure ({{ui:workspace.scale}}: millimetri, centimetri o metri nel sistema metrico; pollici o piedi nel sistema imperiale), il numero di cifre decimali ({{ui:workspace.accuracy}}), il {{ui:workspace.snapGrid}} a cui si agganciano spostamento e ridimensionamento e i tuoi passi personalizzati in {{ui:workspace.customSnapGrids}}.

Nelle impostazioni, sotto {{ui:workspace.measurement}}, scegli {{ui:workspace.units}}. Con {{ui:units.imperial}}, layerling mostra tutte le misure in pollici: sulla forma, nel pannello delle proprietà, nel metro a nastro e nel righello. La griglia di aggancio offre passi da 1/64 a 1 pollice; la griglia sulla piastra è disegnata in pollici, da 1/8 a 1 pollice (1/4 di pollice per impostazione predefinita), con una linea più marcata ogni pollice. In {{ui:workspace.inchFormat}} scegli se visualizzare i pollici come frazioni, come in Tinkercad (1 5/8, arrotondato a 1/64 di pollice), oppure come numeri decimali (1,625), con il numero di cifre decimali impostato in {{ui:workspace.accuracy}}. Puoi digitare entrambe le forme, compreso “1 5/8”. Per passare rapidamente da millimetri a pollici e viceversa, usa il piccolo interruttore **mm | in** accanto a {{ui:inspector.snapGrid}}, in fondo al pannello delle proprietà: per il progetto corrente cambia l’unità, la griglia della piastra e il passo di aggancio, proprio come le impostazioni.

Nella stessa sezione, in {{ui:workspace.customSnapGrids}}, puoi aggiungere passi di aggancio personalizzati: indica un nome e una misura in millimetri. Per esempio, puoi creare “Passo pin 2,54 mm” per la distanza tra i piedini dei chip DIP, delle strip e dei fori delle basette millefori, oppure “Unità tasto MX” con una distanza di 19,05 mm per la spaziatura dei tasti di una tastiera. Il menu del passo di aggancio offrirà allora quella misura intera, dimezzata e divisa per quattro (1×, ½× e ¼×), così potrai spostare le forme di un passo, mezzo passo o un quarto di passo. Se vuoi usare soltanto la misura intera, deseleziona {{ui:workspace.customSnapGridParts}} accanto al nome: il menu mostrerà solo quel passo. I passi personalizzati vengono salvati con il progetto e inclusi in {{ui:workspace.makeDefault}}. Il menu li elenca dopo i passi standard, nell'ordine della lista: trascina un passo dalla maniglia davanti, spostalo con le frecce accanto alla maniglia, oppure mettili tutti in una volta dal più piccolo al più grande con {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.startWithCornerRuler}}: ogni nuovo progetto in questo browser parte allora con una squadra all’origine, vedi [Misurazioni e annotazioni](chapter:measuring-and-notes). I progetti che hai già restano come sono, e una squadra che togli da un progetto non torna. Sotto, {{ui:workspace.startCornerRulerPlace}} offre {{ui:workspace.startCornerRulerPlace.origin}} o {{ui:workspace.startCornerRulerPlace.plateCorner}}: la squadra copre allora il piano del progetto, con l’angolo davanti a sinistra.

### Piano di lavoro: piastra e stampante

{{ui:workspace.printer}} adatta le dimensioni del piano di lavoro al piatto di stampa della tua stampante e segnala i corpi che lo oltrepassano; vedi [Stampa](chapter:printing). {{ui:workspace.showPlateLabels}} mostra sulla piastra il nome del progetto e, se hai scelto una stampante, il nome della stampante e il volume di stampa.

{{ui:workspace.printerPlay}} è lo spazio per lato che serve a un perno stampato per girare in un foro stampato con la tua stampante. {{ui:workspace.fitTestMake}} mette sul piatto la prova di accoppiamento che lo misura; nuovi coperchi, code di rondine, ganci a scatto, dadi e il controllo del gioco partono poi da lì, vedi [Stampa](chapter:printing). Resta in questo browser, non nel progetto.

{{ui:workspace.size}} permette di impostare dimensioni personalizzate per la piastra, con {{ui:workspace.width}} e {{ui:workspace.length}} in millimetri o nell’unità scelta. La griglia passa sempre per l’origine, quindi le linee più marcate restano sugli assi qualunque siano le dimensioni della piastra.

### Piano di lavoro: griglia

{{ui:workspace.showGrid}} mostra o nasconde la griglia sulla piastra. {{ui:workspace.gridBlockSize}} imposta la distanza tra le linee; {{ui:workspace.gridMajorEvery}} stabilisce se la linea più scura compare ogni 5 o ogni 10 passi. {{ui:workspace.gridMajorColor}} assegna un colore specifico a quella linea, usato anche per la croce centrale e il bordo della piastra. {{ui:workspace.gridColor}} imposta il colore delle linee normali.

Ogni linea della griglia si allarga man mano che ingrandisci la vista, come in Tinkercad, e resta visibile quando la rimpicciolisci. Se preferisci, disattiva {{ui:workspace.gridLinesGrow}}: le linee rimarranno larghe un pixel a qualsiasi zoom, come nello schizzo.

Se la griglia è scomparsa, per esempio perché le è stato assegnato lo stesso colore della piastra, {{ui:workspace.resetGrid}} in fondo alla sezione {{ui:workspace.workplane}} ripristina visibilità, colori, spaziatura e spessore delle linee, sia nel progetto corrente sia nelle impostazioni predefinite salvate con {{ui:workspace.makeDefault}}.

### Impostazioni predefinite delle forme

In {{ui:workspace.shapeDefaults}} scegli una forma con {{ui:workspace.shape}} e imposta come inizia quando la aggiungi: colore, larghezza, lunghezza e altezza. Il colore è lo stesso che {{ui:inspector.saveDefaults}} salva nelle proprietà della forma. {{ui:workspace.useAppDefaults}} ripristina i valori iniziali dell’applicazione. Le forme con opzioni specifiche le mostrano sotto {{ui:workspace.shapeDetails}}. I valori si applicano alle nuove forme, non a quelle già presenti sulla piastra. {{ui:workspace.customLimit}} imposta un limite massimo personalizzato per le dimensioni raggiungibili con le maniglie e dal pannello delle proprietà; se il campo è vuoto, restano in vigore i limiti abituali.

### Cronologia salvata

In {{ui:workspace.history}}, il cursore {{ui:workspace.savedHistory}} imposta quante operazioni completate restano disponibili per Annulla dopo aver salvato o riaperto un progetto. Il valore predefinito è di 100 operazioni per progetto. Un limite più basso elimina definitivamente i passaggi di annullamento più vecchi.

## Quando layerling è lento

layerling calcola e disegna tutto nel browser. Per questo, su un computer datato, con una scheda grafica poco potente o con più schermi di grandi dimensioni, la vista può risultare lenta. Ecco cosa puoi fare:

- **{{ui:workspace.fastMode}}** in {{ui:workspace.appearance}} disattiva subito gli elementi che appesantiscono maggiormente la vista: ombre, contorni su tutti i corpi e inerzia della telecamera. Inoltre, riduce la risoluzione della vista a quella effettiva dello schermo; sugli schermi ad alta risoluzione questo può significare fino a quattro volte meno pixel. Le tue impostazioni vengono conservate e tornano attive appena disattivi questa modalità.
- **La telecamera continua a ruotare:** quando rilasci il mouse dopo aver ruotato la vista, questa continua a girare per un momento e poi rallenta gradualmente. È un comportamento intenzionale, non uno scatto. Se sei abituato a Tinkercad o Fusion 360, disattiva {{ui:workspace.cameraInertia}} in {{ui:workspace.controls}}: la vista si fermerà subito.
- **Interruttori singoli:** senza attivare la modalità veloce puoi disattivare soltanto {{ui:workspace.showShadows}} o {{ui:workspace.edgeLines}}.
- **Usa la scheda grafica:** in Chrome apri `chrome://gpu` (in Edge `edge://gpu`). Accanto a “WebGL” dovrebbe comparire “Accelerazione hardware”. Se invece leggi “Solo software”, l’accelerazione hardware è disattivata nelle impostazioni del browser. In Windows puoi anche scegliere “Prestazioni elevate” per il browser in Impostazioni → Sistema → Schermo → Grafica, così userà la scheda grafica dedicata e non quella meno potente integrata nel processore.
- **Semplifica le mesh importate molto grandi:** un modello con centinaia di migliaia di triangoli rallenta qualsiasi vista. La procedura per alleggerirlo è descritta nel capitolo sui file, alla sezione “Semplificare una mesh importata”.
- **Chiudi le altre schede:** tutte le schede di layerling aperte e le altre pagine 3D condividono la stessa scheda grafica.
