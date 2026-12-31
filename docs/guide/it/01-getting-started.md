---
title: Primi passi
summary: Dalla pagina vuota al primo pezzo per la stampante 3D in cinque minuti, senza account e senza installare nulla.
---

layerling è un programma di progettazione per la stampa 3D che funziona direttamente nel browser. Puoi creare un pezzo partendo da forme semplici, praticarvi fori, arrotondarne gli spigoli e inviarlo allo slicer. Non devi installare nulla né registrarti. I progetti restano sul tuo computer.

![La pagina iniziale di layerling: in alto «Crea un nuovo progetto 3D», sotto i tuoi progetti e la guida rapida.](shot:start-page)

## Creare un progetto

Apri [layerling.com](https://layerling.com/). Nella pagina iniziale fai clic su {{ui:dashboard.createDesign}}. Si apre l’editor con il piano di lavoro vuoto: la griglia su cui prenderà forma il progetto.

Se hai già un file da cui continuare, usa {{ui:dashboard.importGeometry}}. Puoi aprire progetti layerling (`.lyl`) e file STL, OBJ, 3MF, STEP, SVG, DXF, PNG o JPG. Puoi anche trascinare il file dal gestore file sulla pagina iniziale.

In seguito, tutti i tuoi progetti compariranno nella pagina iniziale con un’immagine di anteprima. Sono conservati nella memoria del browser e salvati automaticamente dopo ogni modifica: non c’è un pulsante Salva. **layerling non si assume responsabilità per i progetti conservati nel browser.** Il browser potrebbe danneggiarsi o un aggiornamento potrebbe causare problemi; perciò crea periodicamente una copia di sicurezza con {{ui:dashboard.backupAll}} nella pagina iniziale oppure salva i progetti come file. Puoi ripristinare una copia con {{ui:dashboard.restoreBackup}}. Il capitolo [File, salvataggio e condivisione](chapter:files-and-saving) spiega come raccogliere i progetti in un file e condividerli. Se desideri un promemoria, attiva {{ui:workspace.confirmTabClose}} nelle impostazioni (l’ingranaggio nella riga del titolo): il browser chiede conferma prima di chiudere o ricaricare una scheda con un progetto aperto. Questa impostazione vale per ogni progetto in questo browser.

## Panoramica dell’editor

![L’editor con le sue aree indicate: in alto la barra degli strumenti, a sinistra il cubo di orientamento con sotto la barra della vista, accanto il messaggio di stato e l’elenco degli oggetti, a destra le proprietà della forma selezionata.](shot:editor-areas)

- **In alto** trovi la **barra degli strumenti**, organizzata per attività: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} e {{ui:editor.group.file}}; {{ui:editor.group.help}} sta sopra, nella riga del titolo, e la casetta accanto alle schede riporta alla pagina iniziale, con accanto il pulsante più ({{ui:dashboard.createDesign}}) per avviare subito un nuovo progetto. Quando la finestra è troppo stretta per tutti i gruppi, quelli usati meno si raccolgono in un pulsante sotto il loro nome, con una piccola freccia nel colore del gruppo appesa sotto: puntalo o toccalo e i suoi strumenti si aprono sotto. {{ui:editor.group.history}} raccolto è l'eccezione: il suo pulsante è {{ui:editor.tool.undo}} stesso, e solo la freccia sotto apre {{ui:editor.tool.redo}} e il resto. Il pulsante di {{ui:editor.group.shapes}} porta la stessa freccia: lascia il mouse sopra e si apre la libreria delle forme, che si richiude poco dopo che il mouse l'ha lasciata, a meno che tu non faccia clic sul pulsante, lavori nella libreria o la fissi. La puntina in alto a destra, a sinistra della lente, tiene invece aperti tutti i gruppi. Passa il puntatore su un'icona per vederne il nome, anche se è grigia; {{ui:interactiveHelp.title}} (il punto interrogativo sotto {{ui:editor.group.help}}, o Maiusc+F1) spiega ognuna con un clic e porta alla sua sezione di questa guida. I punti interrogativi, per esempio nelle impostazioni di una forma, nella raccolta delle forme o nelle finestre degli strumenti, rimandano direttamente al capitolo pertinente di questa guida. Un'icona in grigio dice anche che cosa le manca, per esempio {{ui:editor.needs.oneBody}} o {{ui:editor.needs.locked}}. Non trovi uno strumento? Premi [[Ctrl]]+[[K]] e scrivine il nome; un progetto vuoto te lo ricorda in fondo alla vista.
- **Al centro** si trova il piano di lavoro. Qui posizioni le forme, le modifichi e ne osservi il risultato.
- **A destra** trovi le **proprietà** della forma selezionata: colore, dimensioni, posizione e tutto il resto. Inserire numeri è più preciso che trascinare.
- **A sinistra** c’è la **barra della vista**, con il **cubo di orientamento** sopra. Ti permettono di muoverti nella scena; trovi maggiori informazioni in [Vista e piano di lavoro](chapter:view-and-workplane).
- **Accanto alla barra della vista** si apre l’**elenco degli oggetti** ([[Ctrl]]+[[Maiusc]]+[[O]]), con tutte le forme del progetto. Maggiori informazioni in [Selezionare e disporre](chapter:select-and-arrange).
- **In alto a sinistra nella vista** compare il **messaggio di stato** quando layerling ha qualcosa da dirti, per esempio che cosa si aspetta da te uno strumento. Quando non c’è nulla da dire, non c’è. Dopo un passo come un'unione dice in breve cosa è stato fatto e offre {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} nelle impostazioni disattiva questi messaggi.
- Le **finestre degli strumenti** si aprono sopra il piano di lavoro quando avvii uno strumento come raccordo, serie o svuotamento. Spostale dalla barra del titolo quando coprono qualcosa.
- **In cima alla finestra** puoi passare da {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}, rinominare il progetto e scegliere la lingua e il tema.

## I pulsanti attorno all’area di lavoro

Passa il puntatore su un pulsante per vederne il nome. Se non sai a cosa serve, fai clic su {{ui:interactiveHelp.title}} nell’area {{ui:editor.group.help}} ([[Maiusc]]+[[F1]]) e poi sul pulsante. Ecco quelli su cui si chiedono più spesso informazioni.

### Incolla

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) aggiunge al progetto ciò che hai copiato con {{ui:editor.tool.copy}}. {{ui:common.duplicate}} copia e incolla in un solo passaggio. Incollando, ogni pezzo finisce un po' accanto a dove si trovava. I pezzi che arrivano da un altro programma possono finire lontano dal piano, e per questi c'è {{ui:workspace.pasteCentered}} nelle impostazioni, sotto {{ui:workspace.controls}}: incollando, i pezzi vengono messi insieme al centro del piano di lavoro e appoggiati su di esso. Per incollare in un punto preciso, fai clic destro lì e scegli {{ui:contextMenu.pasteHere}}, oppure punta il punto e premi [[Ctrl]]+[[Maiusc]]+[[V]]. Le parti arrivano insieme con il loro centro in quel punto e poggiano sul piano di lavoro. Con {{ui:inspector.snapGrid}} attivo, entrambi ne seguono i passi: la copia di un pezzo che sta sulla griglia sta anch'essa sulla griglia.

### Elimina

{{ui:common.delete}} ([[Canc]]) rimuove le forme selezionate. {{ui:editor.tool.undo}} le ripristina.

### Separa gruppo

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Maiusc]]+[[G]]) separa il gruppo selezionato nelle forme che lo compongono. Separa anche un corpo creato da uno schizzo con più contorni distinti in un corpo per contorno, ciascuno con il proprio schizzo.

### Impostazioni dello spazio di lavoro

{{ui:editor.workspaceSettings}} apre le impostazioni dell’area di lavoro: unità, dimensioni della piastra, stampante, griglia, colori, illuminazione e altro. Per saperne di più, vedi [Vista e piano di lavoro](chapter:view-and-workplane).

### Tema

{{ui:common.theme}}, in cima alla finestra, permette di scegliere l’aspetto di layerling: come il sistema, chiaro, argento, scuro o grafite.

### Rinominare il progetto

= {{ui:dashboard.nameAndDescription}} apre un'unica finestra per il nome e la descrizione del progetto.

{{ui:editor.renameProject}} è la matita accanto al nome in cima alla finestra. Digita il nuovo nome e premi [[Enter]]. Il pulsante accanto, {{ui:dashboard.nameAndDescription}}, apre un'unica finestra per entrambi, il nome e la descrizione.

### Nome del progetto

Il nome del progetto ({{ui:confirm.projectName}}) si trova in cima alla finestra. Fai clic, digita il nome e premi [[Enter]] per confermarlo.

### Opzioni di visibilità

{{ui:editor.visibilityOptions}}, la freccia accanto all’icona dell’occhio, apre le opzioni per mostrare o nascondere elementi: l’elenco degli oggetti, quelli nascosti, tutto tranne la selezione ({{ui:contextMenu.hideOthers}}), le annotazioni e le sporgenze di stampa. Per saperne di più, vedi [Selezionare e disporre](chapter:select-and-arrange).

### Nascondere gli elementi selezionati

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) nasconde le forme selezionate. Restano nel progetto e nell’elenco degli oggetti; {{ui:editor.visibilityOptions}} permette di mostrarle di nuovo.

### Cercare comandi

{{ui:palette.open}}: digita il nome di uno strumento, di una forma o di un’impostazione, poi fai clic sul risultato.

### Nascondere i controlli della vista

{{ui:camera.hide}} chiude i controlli della vista a sinistra e lascia più spazio all’area di lavoro; {{ui:camera.show}} li mostra di nuovo.

### Griglia di aggancio

{{ui:inspector.snapGrid}}, in fondo alle proprietà, imposta l’intervallo degli scatti a cui si agganciano gli spostamenti e i ridimensionamenti. L’interruttore **mm | in** accanto permette di cambiare unità. Per saperne di più, vedi [Vista e piano di lavoro](chapter:view-and-workplane).

### Unità e scala

L’interruttore **mm | in** accanto a {{ui:inspector.snapGrid}} cambia l’unità di misura, la griglia della piastra e l’intervallo di aggancio per il progetto corrente. Quando il progetto contiene mattoncini da costruzione o usa l’unità **stud**, accanto compare un terzo pulsante {{icon:BrickUnitIcon}}. Il pulsante dell’unità in uso mostra la scala scelta nelle impostazioni (cm, m o ft invece di mm o in) e il suo suggerimento indica la scala completa, per esempio 1:10 (centimetri).

### Piè di pagina

In fondo alla finestra trovi {{ui:dashboard.sponsor}}, che porta alla pagina per sostenere il progetto; {{ui:dashboard.userGuide}}, che apre questa guida; {{ui:dashboard.faq}}, che apre la pagina delle domande frequenti; {{ui:dashboard.forum}}, per domande, idee e segnalazioni di problemi (le discussioni su GitHub oppure, in tedesco, il forum di drucktipps3d); **Facebook**, che porta al gruppo di utenti lì; {{ui:editor.bugReport}}, che crea un file ZIP per segnalare un problema; e **GitHub**, che porta al progetto su GitHub. Il numero di versione apre le note di rilascio. I collegamenti alle note legali e all’informativa sulla privacy dipendono da chi gestisce la copia di layerling che stai usando. Nella pagina iniziale, {{ui:dashboard.shortcutsLink}} apre l'elenco delle scorciatoie da tastiera, e note legali e informativa sulla privacy stanno nella riga piccola sotto, accanto alla nota sul marchio. **Logos**, accanto a **Facebook** nella pagina iniziale, porta ai loghi, ai banner per il profilo e ai badge da scaricare.

### Modalità concentrazione

= Dà più spazio al lavoro nascondendo la barra del titolo e il piè di pagina; fai clic sul pulsante di uscita nella barra compatta o premi [[Ctrl]]+[[Maiusc]]+[[F]] per tornare indietro.

Su uno schermo piccolo la {{ui:focusMode.enter}} lascia al lavoro la riga del titolo e il piè di pagina: la attivano il pulsante con le due frecce verso l’esterno in alto a destra, [[Ctrl]]+[[Maiusc]]+[[F]] o la ricerca dei comandi. La barra degli strumenti sale e la vista arriva fino al bordo della finestra. Una piccola barra sotto la barra degli strumenti conserva la casetta per la pagina iniziale, il pulsante più per {{ui:dashboard.createDesign}}, le schede {{ui:editor.modeGeometry}} e {{ui:editor.modeSketch}}, la lente, le impostazioni e il pulsante con le due frecce verso l’interno, che chiude la modalità; trascina la barra dalla sua maniglia in un altro punto, un doppio clic sulla maniglia la rimette a posto. layerling ricorda la scelta in questo browser e, finché il browser riempie tutto lo schermo (F11), passa da solo alla modalità concentrazione.
La barra mostra anche il nome del progetto; un clic sopra lo rinomina senza uscire dalla modalità concentrazione.
Lascia il puntatore del mouse sul bordo inferiore della finestra per far riapparire il piè di pagina sopra la vista; scompare di nuovo poco dopo averlo spostato.

### Anteprima e presentazione

Per guardare il modello senza l'editor intorno, [[Ctrl]]+[[Alt]]+[[P]] attiva l'{{ui:viewMode.preview}}: spariscono la barra degli strumenti, la riga del titolo, il piè di pagina, l'elenco degli oggetti, le proprietà e la barra della telecamera, restano il piano di lavoro con la sua griglia e il cubo di orientamento. [[Ctrl]]+[[Alt]]+[[F]] attiva la {{ui:viewMode.presentation}}: resta solo il modello, senza piano di lavoro né selezione, e il browser riempie lo schermo, per mostrare un progetto o per uno screenshot pulito. Lo stesso tasto, [[Esc]] o il pulsante in alto a destra riporta tutto com'era; entrambe sono anche nella ricerca comandi. Funzionano anche in uno schizzo aperto: nell'anteprima si continua a disegnare e [[Esc]] chiude prima la linea, lo strumento e la selezione, poi la vista; la presentazione mostra solo il disegno, da spostare e ingrandire, senza la rotazione. Nella presentazione [[T]] o il pulsante {{ui:viewMode.turntable}} fa girare lentamente la vista intorno al modello, per mostrarlo o per un breve video dello schermo; trascinare con il mouse la ferma. Con più piatti di stampa, il piatto girevole ruota attorno ai pezzi del piatto attuale, e uscendo dalla presentazione tornano la vista e lo zoom di prima. {{ui:viewMode.save}}, lì accanto, crea da un giro completo un file da inviare, per esempio a un cliente: un video di 12 secondi o una GIF animata che parte da sola in molte email e forum. Comincia con l'angolo e lo zoom che vedi, mostra solo il modello e prende il nome del progetto; [[Esc]] annulla. {{ui:viewMode.background}} dà alla presentazione un colore proprio, così le parti bianche o molto chiare risaltano: uno dei colori pronti, uno qualsiasi dal campo colore o un valore esadecimale. La scelta resta per la volta successiva e vale anche per il file salvato, mentre l'editor mantiene il suo sfondo; {{ui:viewMode.backgroundEditor}} la annulla. Uno schizzo appare sul colore del suo foglio. {{ui:viewMode.text}} mette alcune righe in un angolo accanto al modello, per esempio il suo nome, il cliente e la data, nei colori che vuoi e con o senza un riquadro dietro. Compaiono anche nel file salvato. Appartengono al progetto e viaggiano nel suo file `.lyl`, dove può leggerle chiunque lo riceva da te. {{ui:viewMode.explode}} allontana le parti con un cursore e mostra come si montano: con {{ui:viewMode.explodeAll}} via dal centro, altrimenti lungo X, Y o Z. Lungo un asse la prima parte resta dov'è e le altre se ne allontanano nell'ordine in cui poggiano l'una sull'altra; per un contenitore è Z, con la scheda, il coperchio e le viti sopra. Le parti di un insieme si muovono separatamente, un gruppo come una sola. Il file salvato mostra le parti come le mette il cursore. Il progetto non cambia, e ogni presentazione comincia da 0 %.

![La modalità anteprima: restano solo il piano di lavoro con la griglia, il cubo di orientamento e il modello, e in alto a destra il pulsante Esci dall'anteprima.](shot:preview-mode)

## Il tuo primo pezzo

Come esempio, creiamo un cubo con un foro.

1. Fai clic su {{ui:editor.addShape}} nella barra e scegli {{ui:shape.box}}. La forma resta agganciata al puntatore del mouse. Fai clic sul piano di lavoro per posizionarla.
2. A destra imposta le dimensioni, per esempio 40 mm di lunghezza, 40 mm di larghezza e 20 mm di altezza.
3. Allo stesso modo, posiziona un {{ui:shape.cylinder}} al centro, largo 14 mm e alto 30 mm. Deve essere più alto del cubo, così lo attraversa completamente.
4. Seleziona il cilindro e fai clic su {{ui:inspector.hole}} a destra. Diventa trasparente: il solido si è trasformato in uno strumento che asporta materiale.
5. Seleziona entrambe le forme e fai clic su {{ui:editor.tool.group}}. Nel cubo si forma un foro.

![Il cilindro è impostato come foro e sporge dalla parte superiore del cubo.](shot:hole-before)

![Dopo aver raggruppato le forme, il cubo ha un foro passante.](shot:hole-after)

È così che si creano fori, asole e tasche. Il capitolo [Solidi e fori](chapter:solids-and-holes) lo spiega in dettaglio.

## Novità dalla tua ultima visita

= Apre l'elenco delle novità di ogni versione, dalla più recente.

Quando riapri layerling dopo un aggiornamento, nella pagina iniziale un riquadro elenca tutte le novità introdotte dalla tua ultima visita, dalla versione più recente alla meno recente. Se è passato molto tempo, scorri il contenuto del riquadro. Sotto, {{ui:whatsNew.earlier}} aggiunge anche le versioni precedenti alla tua ultima visita. Chiudi il riquadro con {{ui:whatsNew.dismiss}}: resterà nascosto fino al prossimo aggiornamento. Puoi riaprire in qualsiasi momento l’elenco delle ultime novità con {{ui:whatsNew.footerLink}}, nel piè di pagina della pagina iniziale. Nell’editor lo stesso elenco si apre con il pulsante {{ui:whatsNew.footerLink}} accanto a {{ui:editor.guide}} in alto a destra, oppure dalla ricerca comandi; resta aperto accanto al tuo progetto mentre provi le novità. Il browser ricorda l’ultima versione che hai visualizzato e nessun dato su di te viene trasmesso.

Di tanto in tanto sopra compare una seconda scheda: un messaggio dell'autore di layerling, per esempio su una pausa in cui le risposte arrivano più lentamente. Si vede solo nei giorni a cui è destinata, e {{ui:announcement.hide}} la nasconde. Alcuni messaggi, come un augurio per le feste, restano fissi nei primi giorni e si possono nascondere solo dopo.

Se usi una copia di layerling sul tuo computer o server, l’avviso «Aggiornamento disponibile» include un pulsante, {{ui:update.previewShow}}, che mostra le novità prima di installare l’aggiornamento. L’elenco viene scaricato da GitHub solo quando premi il pulsante.

## Dal progetto alla stampa

Quando il pezzo è pronto, fai clic su {{ui:editor.export}}, scegli STL o 3MF e scarica il file. Aprilo nel tuo slicer, per esempio Bambu Studio, PrusaSlicer, OrcaSlicer o Cura. Se selezioni la tua stampante nelle impostazioni, durante la progettazione puoi controllare se il pezzo entra nel piatto di stampa. Per saperne di più, vedi [Preparare la stampa 3D](chapter:printing).

> **Suggerimento:** se conosci Tinkercad, ti orienterai in fretta: piano, forme, solido e foro, raggruppamento, allineamento e specchiatura funzionano quasi allo stesso modo. Le novità principali sono smussi e raccordi, svuotamento, filettature e schizzi. Anche i tuoi progetti di Tinkercad possono venire con te, vedi [File, salvataggio e condivisione](chapter:files-and-saving).
