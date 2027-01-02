---
title: Domande frequenti
summary: Risposte brevi alle domande più comuni, su salvataggio, modelli grandi, raccordi, IA e stampa, ognuna con il percorso verso la spiegazione completa.
contents: questions
---

Ogni risposta è breve e termina con il punto di questa guida che spiega tutto per intero. La casella di ricerca in alto trova una domanda con qualsiasi parola che contiene.

## Salvataggio e backup

### Dove sono salvati i miei progetti? C’è un cloud?

Nel browser del tuo computer. Non c’è un account né un cloud, e non viene caricato nulla; ogni modifica si salva da sola. Chi fa funzionare layerling su un proprio server può anche conservare lì i progetti in una cartella condivisa.

Per saperne di più: [Dove si trovano i progetti](chapter:files-and-saving#dove-si-trovano-i-progetti)

### I miei progetti sono spariti. Che cosa è successo?

I progetti si trovano in un solo browser su un solo computer. Spariscono se sono stati cancellati i dati che il browser conservava per la pagina, e non compaiono in un altro browser o su un altro computer. Chrome lo fa ogni volta che si chiudono tutte le sue finestre, app installata compresa, se è impostato per eliminare i dati dei siti alla chiusura; disattivalo in `chrome://settings/content/siteData`. Allora anche il tema e le altre impostazioni tornano ai valori predefiniti. Safari su Mac, iPhone e iPad elimina i dati di una pagina dopo sette giorni senza visite, a meno che layerling non sia installato come app. Se hai un backup, {{ui:dashboard.restoreBackup}} nella pagina iniziale riporta i progetti, con le loro cartelle e immagini. Se la scheda di un progetto c'è ancora ma il suo contenuto è sparito, layerling non lo apre vuoto, così sopra non viene salvato nulla; recuperalo con {{ui:dashboard.restoreBackup}} o {{ui:backups.title}}. Se dei progetti hanno perso il contenuto, {{ui:dashboard.backupAll}} li elenca prima del backup, e la cartella dei backup resta com'è, così un backup più vecchio che li contiene ancora non viene sovrascritto.

Per saperne di più: [I tuoi progetti, il tuo backup](chapter:files-and-saving#i-tuoi-progetti-il-tuo-backup)

### Come faccio il backup di tutto, anche automaticamente in una cartella?

{{ui:dashboard.backupAll}} nella pagina iniziale raccoglie tutti i progetti in un unico file ZIP. Inoltre layerling conserva da solo le versioni precedenti di ogni progetto, e in Chrome ed Edge può scrivere ognuna di esse, come file .lyl, in una cartella scelta da te. Le versioni conservate nel browser si perdono quando si perdono i dati del browser, quindi non sostituiscono lo ZIP né la cartella.

Per saperne di più: [Versioni precedenti](chapter:files-and-saving#versioni-precedenti)

### Perché il browser dice che la mia cartella di backup contiene file di sistema?

Il messaggio viene dal browser, non da layerling, e non significa che ci sia qualcosa che non va nei tuoi file. Chrome ed Edge non aprono le cartelle Download, Documenti e Desktop stesse a nessuna pagina web, qualunque cosa contengano. Crea una cartella al loro interno, per esempio "layerling backups" in Download, e scegli quella in {{ui:backups.folder}}. Una cartella su un altro disco o sincronizzata con il cloud è ancora più sicura, perché resiste a un guasto del disco.

Per saperne di più: [Versioni precedenti](chapter:files-and-saving#versioni-precedenti)

### Come faccio il backup in una cartella su iPhone o iPad?

Su iPhone e iPad, {{ui:dashboard.backupAll}} passa il file ZIP al menu di condivisione. Scegli lì «Salva su File» e una cartella, per esempio sull'iPad o in iCloud Drive. Se la preparazione richiede più tempo, un tocco su {{ui:status.backupShareNow}} nel messaggio apre il menu, perché Safari richiede un tocco recente. Se chiudi il menu senza salvare, il messaggio offre {{ui:status.saveAsDownload}}. Come download, Safari chiede se scaricare il file «su layerling.com»; significa: da layerling.com.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#backing-up-and-passing-on)

### I file di Dropbox mancano in layerling su un iPad. Cosa fare?

layerling vede solo ciò che mostra l'app File, perché la finestra dei file su un iPad è quella del sistema. Se lì mancano cartelle o file anche se l'app Dropbox li mostra, apri Dropbox sull'iPad, vai su Account → Settings → Files e scegli «Convert all to classic integration». Poi apri File e guarda di nuovo Dropbox.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#backing-up-and-passing-on)

### Quali ZIP di backup devo conservare?

Ogni ZIP di {{ui:dashboard.backupAll}} contiene tutti i progetti di questo browser in quel momento, con le loro cartelle e le tue forme personalizzate, quindi il più recente da solo riporta indietro tutto. Gli ZIP più vecchi servono solo per un progetto che hai eliminato nel frattempo o per uno stato precedente di un progetto. Tenere gli ultimi e uno al mese è più che sufficiente.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#backing-up-and-passing-on)

### Come porto un progetto su un altro computer o browser?

Salvalo come file .lyl dalla finestra di esportazione e apri quel file sull’altro computer dalla pagina iniziale. Per tutti i progetti insieme, usa {{ui:dashboard.backupAll}} qui e {{ui:dashboard.restoreBackup}} là; i progetti già presenti non vengono aggiunti due volte. Se il backup ha una versione più recente di un progetto già presente, ti viene chiesto: {{ui:backupDiffers.replace}} o {{ui:backupDiffers.copy}}. Così due computer restano allineati: {{ui:dashboard.backupAll}} su uno, {{ui:dashboard.restoreBackup}} sull'altro.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti)

### Che cosa succede se cancello i dati del browser?

I progetti salvati in quel browser vengono eliminati, e così pure le versioni precedenti che layerling conservava lì. Uno ZIP creato con {{ui:dashboard.backupAll}}, i tuoi file .lyl e una cartella di backup sul tuo disco non vengono toccati. Prima fai il backup, poi cancella.

Per saperne di più: [I tuoi progetti, il tuo backup](chapter:files-and-saving#i-tuoi-progetti-il-tuo-backup)

### Le mie impostazioni non restano per i nuovi progetti. Cosa faccio?

Le modifiche nella finestra delle impostazioni valgono per il progetto aperto. Perché ogni nuovo progetto, e ogni file STL o 3MF che apri, parta con esse, premi {{ui:workspace.makeDefault}} in fondo alla finestra delle impostazioni; il pulsante mostra poi {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} nelle proprietà di una forma conserva solo dimensioni, impostazioni e colore di quel tipo di forma. Un file .lyl porta con sé le proprie impostazioni; {{ui:workspace.useMyDefault}} dà le tue a un progetto così. Su layerling.com il predefinito è nella memoria del browser, quindi cancellare i dati del browser, anche alla chiusura, lo elimina.

Per saperne di più: [La finestra delle impostazioni](chapter:view-and-workplane#la-finestra-delle-impostazioni)

### Come riuso dei pezzi in altri progetti?

Un pezzo da inserire in molti progetti va tra le {{ui:myShapes.title}}: selezionalo, apri la libreria delle forme e fai clic su {{ui:myShapes.saveSelection}}. Poi lo inserisci in qualsiasi progetto con un clic o trascinandolo. Se invece i pezzi selezionati devono diventare un progetto a sé, da cui partire per qualcosa di nuovo, usa {{ui:newFromSelection.command}} (o [[Maiusc]]/[[Ctrl]]+clic sul pulsante più); puoi lasciare invariato il progetto aperto, rimuovere i pezzi copiati da esso o aprire subito il nuovo progetto.

Per saperne di più: [Forme personalizzate](chapter:shapes#forme-personalizzate), [Nuovo progetto dalla selezione](chapter:shapes#nuovo-progetto-dalla-selezione)

### Come torno a uno stato precedente?

Annulla torna indietro un passaggio alla volta. La vista cronologia mostra ogni passaggio con un cursore senza modificare il progetto, e può creare un nuovo progetto da uno qualsiasi di essi. Per uno stato di qualche ora prima o della settimana scorsa, l’elenco delle versioni precedenti apre una vecchia versione come nuovo progetto e lascia quello attuale com’è.

Per saperne di più: [Rivedere la cronologia](chapter:select-and-arrange#rivedere-la-cronologia) e [Versioni precedenti](chapter:files-and-saving#versioni-precedenti)

### STL e 3MF possono andare direttamente nella cartella del mio progetto? E come torno ad avere un download?

In Chrome ed Edge la prima esportazione di un progetto chiede dove salvare, e le esportazioni successive scrivono nello stesso file senza chiedere. Il progetto stesso (LYL) funziona allo stesso modo, e [[Ctrl]]+[[S]] salva di nuovo nel suo file. Firefox e Safari scaricano sempre; nelle impostazioni del browser puoi però fargli chiedere dove salvare ogni file. Se vuoi un download ogni volta, attiva nelle impostazioni {{ui:workspace.stlAsDownload}} per STL e 3MF, e {{ui:workspace.lylAsDownload}} per il progetto.

Per saperne di più: [Esportare](chapter:files-and-saving#esportare) e [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti)

### La finestra di salvataggio si è chiusa e non c’è nessun file. Perché?

Il browser segnala una finestra che non ha potuto usare allo stesso modo di una che hai annullato, e anche un file bloccato da un antivirus non può essere scritto. Il messaggio in alto offre allora {{ui:status.saveAsDownload}}, che mette il file tra i tuoi download. Per saltare la finestra una volta per tutte, attiva {{ui:workspace.lylAsDownload}} e {{ui:workspace.stlAsDownload}} nelle impostazioni.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti)

## Installazione e aggiornamenti

### C’è un’app da scaricare?

layerling si installa dal browser: ha poi un’icona e una finestra proprie e si avvia senza rete. Non c’è nessun programma di installazione da scaricare, e non ce ne sarà nemmeno uno per Windows, macOS, iOS, iPadOS, Linux o altri sistemi: la versione nel browser funziona già su quasi tutte le piattaforme, una versione per ogni sistema andrebbe ricostruita a ogni aggiornamento, costa denaro, e le app per i dispositivi Apple si possono costruire solo su hardware Apple. Queste versioni non porterebbero alcun vantaggio in prestazioni, sicurezza o altro, semmai il contrario: porterebbero zavorra in più, perché ciascuna dovrebbe fornire un proprio server web. L’originale si trova solo su layerling.com. **Non scaricare né eseguire un programma di installazione di "layerling" per nessun sistema da nessun altro sito:** non proviene da layerling e può contenere malware. Per stare sul sicuro, scarica layerling sempre e solo da layerling.com. Per far funzionare una tua copia ci sono un avvio rapido per Windows, uno per Mac e un’immagine Docker.

Per saperne di più: [Installare come app](chapter:offline-and-install#installare-come-app) e [Usare layerling sul proprio computer o server](chapter:offline-and-install#usare-layerling-sul-proprio-computer-o-server)

### layerling funziona senza internet?

Sì, dopo la prima visita si avvia senza rete, meglio se installato come app: una volta salvata in background la copia offline, anche il kernel CAD resta sul tuo computer. Solo i set di caratteri giapponesi e cinesi e le immagini della guida vengono scaricati su richiesta. Tra le lingue dell'interfaccia, la copia offline contiene l'inglese e quelle che usi qui; scegline un'altra una volta mentre sei connesso e funzionerà anche offline.

Per saperne di più: [Installare come app](chapter:offline-and-install#installare-come-app)

### Come ricevo un aggiornamento?

Arriva da solo. Una pagina aperta si accorge di una nuova versione e mostra una scheda con le novità; {{ui:newVersion.reload}} salva prima il progetto aperto e poi carica la nuova versione. Anche la pagina iniziale segnala una versione più recente.

Per saperne di più: [Aggiornamenti](chapter:offline-and-install#aggiornamenti)

### Come eseguo layerling sul mio computer o server?

Sono disponibili un avvio rapido in una sola riga per Windows e Mac, un'immagine Docker pronta (`henmedia/layerling` su Docker Hub e `ghcr.io/henmedia/layerling` per amd64 e arm64) e un'esportazione statica per qualsiasi server web. L'esportazione statica va servita alla radice di un indirizzo (non in una sottocartella né aperta direttamente dal disco); con una cartella `store` scrivibile e PHP offre anche l'archiviazione condivisa dei progetti. Con Docker o Node, `LAYERLING_SHARED_PROJECTS_DIR` abilita la cartella condivisa sul server, e una copia locale include anche il ponte MCP per gli strumenti IA.

Per saperne di più: [Usare layerling sul proprio computer o server](chapter:offline-and-install#usare-layerling-sul-proprio-computer-o-server)

### La mia copia si ferma con "JavaScript heap out of memory". E adesso?

Il piccolo server sul tuo computer ha esaurito la memoria mentre preparava layerling. Succedeva su computer con circa 8 GB di memoria; le versioni più recenti ne richiedono molta meno. Chiudi la finestra "layerling server" e avvia layerling con il collegamento "Start layerling": prima scarica l'aggiornamento. Se hai scaricato layerling come file ZIP, scarica quello attuale. Finché la tua copia non funziona di nuovo, puoi usare layerling.com, che non ha bisogno di un server sul tuo computer. I progetti della tua copia non compaiono lì, perché il browser li conserva separatamente per ogni indirizzo; non sono persi.

Per saperne di più: [Usare layerling sul proprio computer o server](chapter:offline-and-install#usare-layerling-sul-proprio-computer-o-server)

### Quali browser e tablet funzionano?

Chrome, Edge, Firefox e Safari, su computer, tablet o telefono; la vista 3D richiede WebGL. Alcune cose le sanno fare solo Chrome ed Edge: scrivere nei tuoi file e nelle tue cartelle, usare la cartella di backup e aprire i file .lyl con un doppio clic. Su un tablet un dito fa quello che fa il tasto sinistro del mouse. Anche Brave può scrivere nei tuoi file e nella cartella dei backup se apri `brave://flags`, imposti **File System Access API** su Enabled e riavvii Brave; lì all'inizio è disattivato. Su tablet una pressione prolungata apre il menu contestuale con {{ui:contextMenu.selectMultiple}}, due dita eseguono zoom e spostamento, e {{ui:camera.touchRotate}} insieme al pulsante delle maniglie touch nella barra di vista evita spostamenti accidentali; una Apple Pencil o S Pen è più precisa del dito. Su iPad o iPhone, installa layerling tramite Condividi → «Aggiungi alla schermata Home» affinché la regola dei sette giorni di Safari non elimini i tuoi progetti.

Per saperne di più: [Dita e stilo](chapter:tablet-and-touch#dita-e-stilo)

### Perché la mia barra della vista è su due colonne?

Perché la vista 3D non è abbastanza alta per una sola colonna; su due, nessun pulsante finisce sotto il bordo inferiore. Controlli più grandi ({{ui:workspace.toolbarSize}}) richiedono più altezza: su una colonna la barra vuole una finestra del browser alta circa 1030 px con controlli medi e circa 1430 px con quelli grandi. Con {{ui:workspace.measureBar}} attivo, la barra ha tre pulsanti in meno e resta su una colonna già da circa 920 px (medi) o 1270 px (grandi).

Per saperne di più: [La barra della vista](chapter:view-and-workplane#the-view-bar)

### Il mio mouse 3D non viene riconosciuto o gira al contrario. Che cosa posso fare?

In Chrome o Edge apri le impostazioni, fai clic sotto {{ui:workspace.controls}} su {{ui:workspace.spaceMouseConnect}} e scegli il dispositivo; basta farlo una volta. Alcuni mouse 3D il browser li trova anche come controller di gioco: layerling usa allora il mouse non appena muovi il cappuccio, senza quel clic. Una direzione al contrario si spunta sotto il pulsante; i due modi conservano le spunte separatamente. I pulsanti aggiuntivi del mouse non vengono usati. In Firefox e Safari, o con 3DxWare, il driver di 3Dconnexion, spunta invece {{ui:workspace.spaceMouse3dx}}: allora 3DxWare muove la vista in ogni browser, e i tasti del mouse possono eseguire i comandi di layerling, assegnati nelle impostazioni di 3DxWare. La vista rimane sempre orizzontale, quindi inclinare il cappuccio a sinistra o a destra non la muove.

Per saperne di più: [Muoversi nella scena](chapter:view-and-workplane#moving-around)

### Mentre sposto la vista il progetto si chiude e compare la pagina iniziale. Perché?

Un mouse con rotellina inclinabile può inviare «Indietro» al browser se premi la rotellina un po’ di lato. Finché tieni premuto il pulsante centrale, layerling ignora Indietro. Se un’inclinazione o un pulsante laterale ti fa uscire comunque, apri le impostazioni e in {{ui:workspace.controls}} disattiva {{ui:workspace.browserBackLeaves}}.

Per saperne di più: [Muoversi nella scena](chapter:view-and-workplane#moving-around)

### Un clic su Alto del cubo di vista fa girare tutto il mio progetto. Perché?

Alto gira sempre la vista in modo che il fronte del piatto stia in basso. Se prima guardavi da dietro o di lato, il progetto ruota per arrivarci. Per lasciare la vista ruotata com'è, apri le impostazioni e in {{ui:workspace.appearance}} attiva {{ui:workspace.viewCubeKeepsTurn}}: Alto e Basso, e i tasti [[5]] e [[6]], guardano allora dritto in basso o in alto e mantengono la rotazione, arrotondata al quarto di giro più vicino.

Per saperne di più: [Aspetto: vista](chapter:view-and-workplane#appearance-the-view)

### Fare clic su una faccia del cubo della vista blocca la vista. Come la ruoto liberamente?

Con {{ui:workspace.viewCubeLocksSideView}} attivato (di norma è disattivato), un clic su una faccia del cubo di orientamento o i tasti da [[1]] a [[6]] mantengono la vista piatta su quel lato finché non la liberi con [[Esc]], il lucchetto sul cubo o la stessa faccia. Per ruotare subito liberamente la vista, apri le impostazioni e sotto {{ui:workspace.appearance}} disattiva {{ui:workspace.viewCubeLocksSideView}}. Vale per tutti i progetti di questo browser.

Per saperne di più: [Aspetto: vista](chapter:view-and-workplane#appearance-the-view)

### Perché due facce a filo sfarfallano, o come faccio a vedere che due facce sono a filo?

Apri le impostazioni e cerca {{ui:workspace.flushFaces}} sotto {{ui:workspace.appearance}}. Per impostazione predefinita è su {{ui:workspace.flushFacesHatch}}, che evita lo sfarfallio delle facce a filo ed evidenzia con un tratteggio diagonale calmo le facce piane sovrapposte dei corpi selezionati rispetto a tutti gli altri corpi visibili (le mesh molto fitte oltre 20.000 triangoli vengono saltate). Scegli {{ui:workspace.flushFacesCalm}} se preferisci una vista stabile senza alcun segno, oppure {{ui:workspace.flushFacesFlicker}} per riattivare lo sfarfallio precedente (che varia in base alla scheda grafica e al browser).

Per saperne di più: [Aspetto: frecce degli assi e linee di bordo](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Le quote o le maniglie coprono il mio pezzo piccolo. Come le nascondo?

[[Q]] nasconde le misure e [[Maiusc+Q]] le maniglie intorno alla selezione; lo stesso tasto le riporta. Le frecce e il trascinamento continuano a funzionare, e tenendo premuto [[V]] si vede tutto per un momento. Per togliere altro, come la griglia o le linee guida, usa {{ui:detail.title}} nella barra di visualizzazione.

Per saperne di più: [Livello di dettaglio](chapter:view-and-workplane#livello-di-dettaglio)

### Come sposto una forma in verticale verso l'alto o verso il basso con i tasti freccia?

Seleziona la forma e premi [[Ctrl]]+[[↑]] o [[Ctrl]]+[[↓]] ([[Cmd]] su Mac) per alzarla o abbassarla, indipendentemente dalla vista. Sulla piastra di base il movimento è dritto in su e in giù; su un piano di lavoro che hai posizionato, avviene perpendicolarmente a quel piano di lavoro. Senza [[Ctrl]], i tasti freccia spostano la forma sul piano di lavoro e seguono la vista: [[↑]] la allontana sempre da te. Guardando dall'alto (cubo di vista in alto a sinistra, «Alto»), corrispondono esattamente alle direzioni sullo schermo.

Per saperne di più: [Spostare con la tastiera](chapter:shapes#spostare-con-la-tastiera)

### Posso spostare i pannelli degli strumenti o i menu su un secondo monitor?

No. Poiché layerling gira nel browser e non come applicazione desktop nativa, i browser non consentono di trascinare pannelli fuori dalla finestra del browser su un altro schermo e limitano pop-up e finestre separate perché vengono spesso usati in modo abusivo — inoltre ogni browser li gestisce in modo diverso. Spostare i menu interattivi in finestre separate impedirebbe anche di trascinare le forme sul piano di lavoro, toglierebbe il focus della tastiera alle scorciatoie e introdurrebbe errori specifici per ogni browser. Con due monitor usa {{ui:camera.secondView}} nella barra della vista per aprire una seconda vista 3D del progetto in una finestra dedicata; nella finestra principale i pannelli degli strumenti possono essere spostati liberamente o ridotti per lasciare spazio al piano di lavoro.

Per saperne di più: [Una seconda vista in una finestra separata](chapter:view-and-workplane#una-seconda-vista-in-una-finestra-separata)

## IA

### Qual è il modo più semplice per configurare un’IA?

Dai a un’IA che può lavorare sul tuo computer l’indirizzo `https://github.com/henmedia/layerling` e chiedile di configurare per te layerling con il suo server MCP. Serve un programma come la scheda Code dell’app Claude, Claude Code, Codex, Antigravity o Grok Build. Per Windows e Mac la guida riporta anche i passaggi uno per uno.

Per saperne di più: [Passo dopo passo per principianti](chapter:ai-with-mcp#passo-dopo-passo-per-principianti)

### Perché l’IA non riesce a raggiungere layerling.com?

Il ponte tra l’IA e l’editor esiste solo in una copia di layerling che funziona sul tuo computer. Su layerling.com è sempre disattivato, e una chat nel browser non può installare nulla. Quindi l’IA ha bisogno di un layerling avviato in locale e di un programma che parli MCP.

Per saperne di più: [Configurazione](chapter:ai-with-mcp#configurazione)

### L’app installata è una copia locale?

No, se l’hai installata da layerling.com: resta layerling.com in una finestra propria, anche se si avvia pure senza internet. Con una copia locale sul tuo computer è in funzione un piccolo server, e attraverso di esso l’IA parla con l’editor tramite MCP; l’app web non ha un server del genere. Dopo l’avvio rapido la tua copia è all’indirizzo `http://127.0.0.1:3000/`.

Per saperne di più: [Configurazione](chapter:ai-with-mcp#configurazione)

### Quale IA funziona, e quanto costa?

Qualsiasi programma che parli MCP; la guida descrive Claude, Codex, Antigravity e Grok Build. Una chat su un sito web o in un’app per telefono non raggiunge layerling, perché non può avviare nulla sul tuo computer. layerling in sé non costa nulla. Il costo dell’IA dipende dal suo fornitore: la scheda Code dell’app Claude, per esempio, fa parte dei piani Claude a pagamento.

Per saperne di più: [Configurazione](chapter:ai-with-mcp#configurazione)

### Gemini CLI non funziona più: e adesso?

Da giugno 2026 Google non consente più agli account personali di usare Gemini CLI. Usa invece Google Antigravity, l’app o il suo strumento a riga di comando `agy`: trova da solo la skill di layerling nella cartella del progetto, e il server MCP va nella sua configurazione globale.

Per saperne di più: [Antigravity](chapter:ai-with-mcp#antigravity)

### Come si aggiorna la mia copia?

Se la avvii con il collegamento "Start layerling", a ogni avvio scarica la versione più recente, server MCP compreso. Se è stata avviata in un altro modo, per esempio dall’IA con `npm run dev`, resta com’è: da allora avviala con il collegamento, oppure chiedi all’IA di aggiornare layerling (`git pull` e `npm install`) e di riavviarlo. Poi riavvia anche il client dell’IA, così vede i nuovi strumenti. Finché layerling è ancora in esecuzione, il collegamento lo riapre soltanto: chiudi prima la finestra "layerling server". La finestra che apre il collegamento dice se ha aggiornato o perché ha saltato l'aggiornamento, per esempio perché dei file nella cartella sono stati modificati. Se vuoi tenere la versione com'è e non aggiornare, crea nella cartella di layerling un file vuoto chiamato no-update.txt; cancellalo per tornare ad avere gli aggiornamenti. Lo zip delle note di rilascio non ti serve.

Per saperne di più: [Configurazione](chapter:ai-with-mcp#configurazione)

### Quali dati arrivano al fornitore dell’IA?

Quello che l’IA legge: gli oggetti del progetto aperto e le immagini della vista che acquisisce. Tutto questo arriva al fornitore del tuo programma di IA come qualsiasi altra cosa che scrivi lì. Il ponte funziona sul tuo computer, e senza un’IA non ne esce nulla.

Per saperne di più: [Cosa può fare l’IA](chapter:ai-with-mcp#cosa-puo-fare-l-ia)

## Memoria, velocità e cronologia

### Perché layerling diventa lento con il mio STL?

Un STL è una mesh di triangoli, e una mesh molto grande rallenta l’editor, occupa molta memoria e rende lento il salvataggio. layerling lo segnala dopo l’importazione a partire da 400.000 triangoli in una mesh, o un milione nell’intero progetto. Semplifica prima la mesh, importa solo le parti che ti servono, oppure costruisci il pezzo con le forme di layerling.

Per saperne di più: [Mesh grandi](chapter:files-and-saving#mesh-grandi)

### Perché le texture di superficie richiedono tempo o rallentano il progetto?

{{ui:inspector.surfaceTexture}} suddivide il corpo in una fitta mesh di triangoli (fino a 600.000 triangoli) e ogni passaggio della cronologia mantiene in memoria una copia di quella mesh. Applica la texture solo alle facce visibili con {{ui:inspector.surfaceFacesPick}} (le altre mantengono pochi triangoli), scegli {{ui:inspector.surfaceSpacing}} più ampio o {{ui:inspector.surfaceDetail}} minore, e applicala per ultima dopo tagli e raccordi. Per mantenere fluida la vista 3D, attiva {{ui:workspace.fastMode}} nelle impostazioni.

Per saperne di più: [Una texture di superficie](chapter:shapes#una-texture-di-superficie)

### Perché mancano dei passaggi nella mia cronologia?

Due cose la accorciano. L’impostazione {{ui:workspace.savedHistory}} conserva 100 passaggi per progetto se non la cambi, e quelli più vecchi vengono scartati. E quando un progetto è troppo grande per essere salvato con tutta la sua cronologia, layerling lo salva con la metà dei passaggi, poi di nuovo con la metà, e te lo dice. Il progetto in sé viene sempre salvato per intero.

Per saperne di più: [Cronologia salvata](chapter:view-and-workplane#cronologia-salvata)

### Che cosa faccio quando lo spazio di archiviazione del browser è pieno?

Non chiudere e non ricaricare la scheda: le tue ultime modifiche sono solo lì. Metti prima al sicuro una copia con l’esportazione in .lyl. L'avviso rosso nell'editor ha per questo il pulsante {{ui:notice.designNotSavedSaveCopy}}: scarica il progetto così com'è ora, senza la cronologia, e funziona anche quando lo spazio è pieno. Poi libera spazio: elimina passaggi nella vista cronologia, rimuovi i progetti che non ti servono più, oppure fanne il backup ed eliminali.

Per saperne di più: [I tuoi progetti, il tuo backup](chapter:files-and-saving#i-tuoi-progetti-il-tuo-backup)

### Il progetto non viene salvato, anche se lo spazio di archiviazione è quasi vuoto. E adesso?

Spesso il browser è impostato per eliminare i dati dei siti alla chiusura: allora concede a layerling.com solo circa 300 MB anche se segnala molto più spazio libero, rifiuta di salvare appena questo limite è pieno e rischia anche di eliminare i tuoi progetti alla chiusura di tutte le finestre. Metti prima al sicuro i tuoi progetti: questo con l’esportazione in .lyl, gli altri con {{ui:dashboard.backupAll}} nella pagina iniziale. Poi consenti ai siti di salvare dati sul tuo dispositivo (in Chrome in `chrome://settings/content/siteData`; vale anche per l’app installata). Solo se non era questa la causa, elimina i dati del sito layerling.com nelle impostazioni del browser (in Chrome in `chrome://settings/content/all`), riapri layerling e recupera tutto con {{ui:dashboard.restoreBackup}}. Se il messaggio torna, controlla quanto spazio libero resta sul disco. L'avviso rosso si può comprimere in una piccola striscia con la freccia in alto a destra e spostare dalla barra del titolo.

Per saperne di più: [I tuoi progetti, il tuo backup](chapter:files-and-saving#i-tuoi-progetti-il-tuo-backup)

### Quanto può essere grande un progetto?

Non c'è un solo numero; dipende da dove si trova il progetto. Nel browser il limite lo decide il browser, non layerling: Chrome ed Edge permettono a un sito fino al 60 % del disco, di solito molti gigabyte per tutti i tuoi progetti insieme. Un progetto, come .lyl o salvato in un pezzo solo, può arrivare a 512 MB compresso e 1 GB decompresso, e una singola mesh importata a circa 3,3 milioni di triangoli. Con l'archivio su un tuo server, anche lì 512 MB per progetto. A far crescere un progetto è soprattutto la cronologia, perché ogni passo conserva le sue mesh. La piccola barra in basso al centro della finestra mostra quanto il progetto è vicino a quel limite: si riempie dal verde al rosso passando per giallo e arancione; passandoci sopra indica la dimensione della cronologia e quanto è pieno lo spazio del browser, e un clic apre i passaggi della cronologia con la loro dimensione.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti)

### Il mio progetto è troppo grande per essere salvato. E adesso?

La sua cronologia e le sue mesh insieme occupano troppo spazio. Il limite è di 64 MB per i dati del progetto come testo semplice, prima della compressione; non è la dimensione del file su disco, che può arrivare a 512 MB compresso. Il testo deve essere letto nella scheda del browser in un solo blocco e trasformato in oggetti, il che richiede in memoria un multiplo della sua dimensione, e una scheda riceve solo pochi GB indipendentemente da quanta RAM ha il computer. Prima di dirtelo, layerling ha già provato con meno passaggi di cronologia. Elimina la cronologia nella vista cronologia, semplifica le mesh importate più pesanti, oppure salva un .lyl con il solo stato attuale. La nota rossa nell'editor ha il pulsante {{ui:historyView.delete}}, quindi non serve aprire la vista cronologia. Se il messaggio dice che un oggetto è troppo grande, una singola mesh o un file importato supera ciò che un file di progetto può contenere: allora non è la cronologia a essere d'intralcio, e aiuta solo semplificare quella mesh o togliere l'oggetto.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti) e [Semplificare una mesh importata](chapter:files-and-saving#semplificare-una-mesh-importata)

### Il browser ha esaurito la memoria. Che cosa aiuta?

Succede con mesh di milioni di triangoli, quando un solo passaggio richiede più memoria di quella che riceve una scheda del browser. Riduci i triangoli delle mesh importate con {{ui:editor.tool.simplify}}, chiudi le altre schede e riprova. Se succede durante il salvataggio, aiuta anche una cronologia più corta. La nota rossa nell'editor offre {{ui:historyView.delete}} per questo.

Per saperne di più: [Mesh grandi](chapter:files-and-saving#mesh-grandi)

### Un progetto si apre molto lentamente o non si apre. Che cosa posso fare?

Di solito la sua cronologia dei passaggi da annullare è diventata molto grande. {{ui:dashboard.openWithoutHistory}}, nel menu del progetto nella pagina iniziale, legge solo lo stato attuale; elimina per sempre i passaggi precedenti, quindi fai prima il backup del progetto se vuoi conservarli. Una versione precedente presa dai backup si apre come nuovo progetto.

Per saperne di più: [Fare copie di sicurezza e condividere i progetti](chapter:files-and-saving#fare-copie-di-sicurezza-e-condividere-i-progetti)

### layerling va a scatti. Quali impostazioni aiutano?

{{ui:workspace.fastMode}}, nelle impostazioni, disattiva le ombre, le linee degli spigoli su tutti i corpi e l’inerzia della telecamera, e disegna la vista solo alla risoluzione dello schermo. Controlla che il browser usi la scheda grafica: in `chrome://gpu` o `edge://gpu` accanto a WebGL dovrebbe esserci scritto “Hardware accelerated”. L’altra causa frequente sono le mesh importate grandi.

Per saperne di più: [Quando layerling è lento](chapter:view-and-workplane#quando-layerling-e-lento)

### L’editor resta fermo o calcola a lungo. Aspetto o ricarico?

Prima aspetta. Tagli, gruppi e lavorazioni sugli spigoli vengono calcolati in background, e intanto compare {{ui:status.computing}}; le operazioni lunghe come lo svuotamento si fermano da sole con un messaggio e non cambiano nulla. Se è stato necessario riavviare il kernel CAD, il messaggio lo dice e non serve ricaricare. Ricaricare è sicuro, perché ogni modifica si salva da sola, con un’eccezione: finché è visibile l’avviso rosso {{ui:notice.designNotSavedTitle}}, esporta prima un .lyl.

Per saperne di più: [Quando layerling è lento](chapter:view-and-workplane#quando-layerling-e-lento)

### layerling dice che una sua parte non è stata caricata. E adesso?

Un file del programma non è arrivato, oppure la sua copia sul tuo computer è danneggiata. I progetti salvati non sono coinvolti. Con la connessione a internet attiva, torna alla pagina iniziale e apri di nuovo il progetto: layerling scarica allora da solo il file danneggiato dal server. Se il messaggio resta, chiudi del tutto layerling e riavvialo qualche minuto dopo. Non cancellare per questo i dati del browser: verrebbero eliminati anche i tuoi progetti.

Per saperne di più: [Aggiornamenti](chapter:offline-and-install#aggiornamenti)

### La vista 3D resta vuota, o un messaggio dice che non è stato possibile avviarla. E adesso?

Il browser non è riuscito ad avviare WebGL, che disegna la vista 3D. La causa sta nel browser o nel driver grafico, non nel tuo progetto, e i progetti salvati non vengono eliminati. Chiudi le altre schede con contenuti 3D e riavvia il browser, attiva l’accelerazione hardware, consenti WebGL se un’impostazione sulla privacy o un’estensione lo blocca, e aggiorna il browser e il driver grafico. Provare con un altro browser è un test rapido.

Per saperne di più: [Quando layerling è lento](chapter:view-and-workplane#quando-layerling-e-lento)

## Modelli importati

### Arrivo da un altro programma CAD: quali formati posso importare e cosa viene mantenuto?

Importa STEP ogni volta che il tuo programma CAD lo esporta: STEP porta geometria CAD esatta (raccordi, smussi e facce curve funzionano subito), nomi delle parti, colori e assiemi come gruppi annidati. STL, OBJ e 3MF entrano come mesh di triangoli (3MF e OBJ con `.mtl` o ZIP mantengono i colori e le facce dipinte nello slicer restano dipinte); usa {{ui:editor.tool.makeExact}} sulle mesh tecniche per ricostruire facce esatte. Per contorni 2D, DXF importa forme chiuse alte 4 mm con fori separati e archi reali, SVG diventa un corpo di schizzo modificabile di 4 mm e le immagini PNG/JPG vengono ricalcate in schizzi.

Per saperne di più: [Importare](chapter:files-and-saving#importare)

### «Semplifica mesh» o «Rendi esatto»: quale scelgo?

{{ui:editor.tool.simplify}} conserva una parte dei triangoli, così un modello pesante diventa più leggero; resta una mesh. {{ui:editor.tool.makeExact}} ricostruisce un modello fatto di piani, cilindri, coni e sfere come un vero corpo CAD, così raccordi e smussi seguono spigoli puliti e un’esportazione STEP contiene facce vere. Accetta fino a 400.000 triangoli; una figura o una scansione resta una mesh. Per un pezzo tecnico grande: prima semplifica, con {{ui:simplify.keepEdges}} attivo, poi rendilo esatto.

Per saperne di più: [Semplificare una mesh importata](chapter:files-and-saving#semplificare-una-mesh-importata) e [Rendere esatta una mesh importata](chapter:files-and-saving#rendere-esatta-una-mesh-importata)

### La mia mesh ha troppi triangoli per essere tagliata. È un limite fisso?

No. I 250.000 triangoli sono solo il valore predefinito per tagliare le mesh importate, così i computer più lenti non si bloccano. Salva il progetto, poi fai clic nel messaggio sul pulsante che alza il limite; dopo un raggruppamento, raggruppa subito di nuovo. Puoi anche impostare tu {{ui:workspace.booleanTriangleLimit}}, nelle impostazioni sotto {{ui:workspace.appearance}}, fino a 5 milioni. Su un computer veloce un foro in una mesh da 600.000 triangoli richiede pochi secondi; con 2 milioni possono servire 20 secondi o più e diversi GB di memoria. Se è troppo per il tuo computer, riduci prima la mesh con {{ui:editor.tool.simplify}}.

Spesso non serve affatto raggruppare: un foro lasciato non raggruppato viene sottratto da ogni corpo separatamente quando esporti. È più veloce, e un modello a più colori come una litofania conserva i suoi strati di colore, che il raggruppamento unirebbe in un solo corpo. Se l’esportazione richiede ancora molto tempo e i corpi si toccano soltanto, spunta {{ui:export.keepOverlaps}} nella finestra di esportazione.

Per saperne di più: [Semplificare una mesh importata](chapter:files-and-saving#semplificare-una-mesh-importata)

### Perché un taglio non riesce, o perché la mia mesh «non è a tenuta stagna»?

Un corpo si può tagliare solo se la sua superficie è chiusa. Se una mesh importata ha delle aperture, layerling indica il pezzo e il numero di spigoli aperti e lo lascia fuori. I fori piccoli li chiude da solo; quelli più grandi vanno riparati nel programma da cui proviene il modello o in uno strumento di riparazione delle mesh. Il controllo di stampa mostra quale corpo è aperto.

Per saperne di più: [Controllare la stampa](chapter:printing#controllare-la-stampa)

### Come importo correttamente un SVG?

Un SVG arriva come corpo da schizzo, alto 4 mm, e i suoi punti si possono modificare in modalità Schizzo. Scrivi la larghezza in millimetri nella finestra di importazione prima di importare; senza un numero mantiene le proprie dimensioni. Un contorno che si incrocia da solo arriva con un vuoto dove si sovrappone a sé stesso, come il centro di una stella a cinque punte disegnata con un'unica linea; una forma che non può diventare un solido viene lasciata fuori e contata. In quel caso unisci le parti e chiudi i contorni nel programma di disegno, poi importa di nuovo. Se i contorni non formano un corpo esatto, l'SVG viene importato come mesh e l'editor lo segnala: una mesh non ha impostazioni di riempimento né {{ui:nameTag.makeLayers}}. Converti prima il testo in tracciati nel programma di disegno: le lettere rimaste testo non vengono lette.

Per saperne di più: [Importare](chapter:files-and-saving#importare)

### Come ottengo il contorno o la silhouette di un SVG a più colori?

Un SVG a più colori entra come un corpo per colore, quindi il suo riempimento non si può impostare per tutti in una volta. Seleziona tutte le sue parti e fai clic su {{ui:camera.sketchFromOutline}} nella barra della vista: il loro contorno comune visto dall’alto diventa un nuovo schizzo e {{ui:sketch.finishSketch}} lo trasforma in un corpo. Nelle sue proprietà, {{ui:prop.sketchSilhouette}} lascia fuori i fori e {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} lo trasforma in una linea esterna. Le parti colorate restano come sono.

Per saperne di più: [Riempimento e sagoma](chapter:sketches#fill-and-silhouette)

### Come rendo pieno un modello importato cavo?

Un modello esportato con una parete e un interno vuoto è formato da due superfici: il guscio esterno e quello interno. Formano un tutt'uno, quindi {{ui:inspector.separateParts}} non li divide. Metti nel modello una forma semplice, come una scatola o una sfera, in modo che copra tutto il vuoto interno senza sporgere dalla parete, seleziona entrambi e fai clic su {{ui:editor.tool.group}}: il modello è allora pieno.

Per saperne di più: [Raggruppare](chapter:solids-and-holes#raggruppare)

### Posso levigare una mesh o spostare singoli punti?

No. layerling è fatto per corpi esatti, quindi non c'è uno strumento per levigare o scolpire una superficie né per trascinare singoli punti. Leviga una scansione o una figura in MeshLab o Blender prima di importarla. Un punto di un pezzo si può comunque riparare qui: {{ui:editor.tool.deleteFace}} toglie una sporgenza o un raccordo da un corpo con facce esatte, {{ui:faceTool.title}} spinge una faccia piana verso l'esterno o l'interno, e {{ui:editor.tool.hull}} su due piccole scatole, una per lato di un gradino, riempie il gradino. Ciò che sporge si taglia con una forma impostata su {{ui:inspector.hole}}.

Per saperne di più: [Eliminare facce](chapter:edges-and-hollowing#eliminare-facce) e [Estrudere una faccia verso l’esterno o l’interno](chapter:select-and-arrange#estrudere-una-faccia-verso-l-esterno-o-l-interno)

## Raccordi e smussi

### Come arrotondo gli angoli di una scatola o di una piastra?

Per un pezzo nuovo, prendi {{ui:shape.roundedBox}} da {{ui:library.section.basic}}, oppure un {{ui:shape.box}}, che lo diventa appena lo arrotondi. {{ui:prop.cornerFillet}} nelle proprietà, o il punto sul modello, imposta il raggio dei quattro angoli verticali, che restano tondi quando cambi la dimensione. {{ui:prop.topBottomFillet}} arrotonda anche gli spigoli in alto e in basso; lascialo a 0 per una piastra piatta. Su un corpo che esiste già, selezionalo, fai clic su {{ui:editor.tool.fillet}}, poi su {{ui:edge.verticalEdges}}, imposta la dimensione e fai clic su {{ui:edge.apply}}.

Per saperne di più: [Smussare e raccordare gli spigoli](chapter:edges-and-hollowing#smussare-e-raccordare-gli-spigoli)

### Perché non si riesce ad applicare un raccordo?

Di solito è troppo grande per quel punto: finirebbe nelle facce vicine, oppure lo spigolo curva più stretto del raggio. Spesso bastano uno o due millimetri in meno, e negli angoli acuti un raccordo ha bisogno di più spazio di quanto il raggio faccia pensare. Se gli spigoli non si possono arrotondare insieme, prendine meno alla volta; lo spigolo che dà problemi è disegnato in rosso. {{ui:edge.findLargest}} cerca la misura per te.

Per gli spigoli esterni c’è anche una scorciatoia: crea una forma semplice con lo stesso contorno e le stesse misure, per esempio una scatola o una capsula, smussala o raccordala, mettila esattamente sopra il tuo pezzo, seleziona entrambi e fai clic su {{ui:editor.tool.intersect}}. Rimane solo ciò che hanno in comune, così il tuo pezzo riceve gli stessi spigoli. In questo modo si può solo togliere materiale.

Per saperne di più: [Smussare e raccordare gli spigoli](chapter:edges-and-hollowing#smussare-e-raccordare-gli-spigoli)

### Perché i miei raccordi sono spariti dopo che ho modificato lo schizzo?

Se cambi lo schizzo con {{ui:inspector.editSketch}}, il corpo viene ricostruito e ha spigoli nuovi. layerling rimette raccordi e smussi sugli spigoli che si trovano dove erano quelli vecchi, purché il corpo abbia lo stesso numero di spigoli di prima. Con un angolo in più o in meno vengono tralasciati, e il messaggio dice quanti. Annulla riporta tutto com’era.

Per saperne di più: [Trasformare lo schizzo in un corpo](chapter:sketches#trasformare-lo-schizzo-in-un-corpo)

### Perché non posso selezionare alcuni spigoli di un modello importato?

STL, OBJ e 3MF portano solo triangoli, e gli strumenti per gli spigoli funzionano su mesh fino a 4.000 triangoli. {{ui:editor.tool.makeExact}} trasforma un pezzo tecnico in un vero corpo CAD, nel quale un foro ha un unico bordo rotondo che un raccordo può seguire. Un file STEP porta fin dall’inizio la geometria esatta.

Per saperne di più: [Rendere esatta una mesh importata](chapter:files-and-saving#rendere-esatta-una-mesh-importata)

### Come posso smussare o arrotondare le aperture su un corpo con texture di superficie o una mesh fitta?

{{ui:inspector.surfaceTexture}} trasforma una forma in una mesh fitta oltre il limite di 4.000 triangoli di {{ui:editor.tool.chamfer}} e {{ui:editor.tool.fillet}}, e ridurla a 4.000 triangoli con {{ui:editor.tool.simplify}} rovinerebbe scanalature o motivi sottili. Applica invece la texture per ultima: separa il gruppo, fai clic su {{ui:inspector.surfaceRemove}} ([[Alt+X]]) per riavere la forma esatta liscia, raggruppala con i fori, usa {{ui:editor.tool.chamfer}} o {{ui:editor.tool.fillet}} sui bordi e riapplica {{ui:inspector.surfaceTexture}} alla fine (lascia {{ui:inspector.surfaceInside}} disattivato o usa {{ui:inspector.surfaceFacesPick}} per applicare il motivo solo alle pareti esterne). Su una mesh STL importata, posiziona un {{ui:shape.cylinder}} come foro a filo dell'apertura con altezza pari allo smusso, attiva {{ui:inspector.keepProportions}} sotto {{ui:inspector.taper}}, imposta {{ui:prop.topWidth}} più largo di {{ui:prop.bottomWidth}} del doppio dello smusso e raggruppa per tagliare uno smusso a 45° direttamente nella mesh.

Per saperne di più: [Una texture di superficie](chapter:shapes#una-texture-di-superficie) e [Smussare e raccordare gli spigoli](chapter:edges-and-hollowing#smussare-e-raccordare-gli-spigoli)

## Gruppi, fori e misure

### Perché i fori diventano ovali quando allungo un gruppo?

Un gruppo che viene ridimensionato allunga tutto quello che contiene, come se fosse disegnato sulla gomma. Nelle impostazioni del gruppo scegli {{ui:inspector.groupResizeKeepParts}} sotto {{ui:inspector.groupResize}}: le parti che attraversano il gruppo si allungano, mentre i fori e le parti piccole mantengono la loro dimensione e la distanza dal lato più vicino.

Per saperne di più: [Ridimensionare un gruppo: mantenere fori e parti piccole](chapter:solids-and-holes#ridimensionare-un-gruppo-mantenere-fori-e-parti-piccole)

### Perché la mia coda di rondine diventa più grande quando la trasformo in foro?

Perché l'altra metà possa scorrervi dentro: come foro, una {{ui:shape.dovetail}} cresce su ogni lato del valore {{ui:prop.dovetailClearance}}, 0,2 mm all'inizio. La larghezza e la lunghezza mostrate restano quelle del solido. Lo stesso vale per la forma {{ui:shape.profileBar}}. Se ti serve solo un trapezio, imposta {{ui:prop.dovetailClearance}} su 0: il foro sarà grande esattamente come il solido. Se la parte è in un gruppo, aprilo con {{ui:group.edit}} e selezionala per modificarla.

Per saperne di più: [Coda di rondine](chapter:threads-and-mechanics#coda-di-rondine)

### Come giro le code di rondine quando divido un pezzo?

Nelle impostazioni della coda di rondine, non con il piano: con {{ui:split.connectors.dovetail}} scelto, disattiva {{ui:split.dovetailAutoTurn}} e imposta {{ui:split.dovetailTurn}}. 0 dispone le linguette per il lungo, 90 di traverso, e un angolo intermedio le ruota di altrettanto. {{ui:split.connectorCount}} indica quante linguette stanno affiancate. Ruotare l’intero progetto non serve, perché la direzione automatica segue la faccia di taglio.

Approfondisci: [Dividere](chapter:solids-and-holes#dividere)

### Perché la mia filettatura resta della stessa misura quando ingrandisco un gruppo?

Una filettatura in una piastra o senza una parete tonda attorno mantiene la sua misura così la vite entra ancora. Una filettatura sulla parete di un corpo tondo, come un barattolo o un coperchio, cresce di diametro insieme al corpo quando ingrandisci il gruppo allo stesso modo in entrambe le direzioni trasversali all'asse. Il passo resta uguale. Ridimensiona entrambe le metà (barattolo e coperchio) allo stesso modo perché continuino a combaciare. Se vuoi impostare il diametro da solo, apri il gruppo o separalo, seleziona la filettatura e digita il diametro. Anche un foro filettato tagliato direttamente in un anello tondo e sottile, senza un foro proprio, cresce con l'anello.

Per saperne di più: [Ridimensionare un gruppo: mantenere fori e parti piccole](chapter:solids-and-holes#ridimensionare-un-gruppo-mantenere-fori-e-parti-piccole)

### Perché il mio foro filettato misura meno di quanto ho digitato?

La larghezza mostrata nella vista su un foro filettato comprende lo smusso dell'imbocco, che è più largo della filettatura stessa. Se lì digiti 97,5 mm, una filettatura con passo di 2 mm risulta di circa 95,3 mm, e anche il passo cambia un po'. Digita invece la misura in {{ui:prop.diameter}} nel pannello delle proprietà, per il foro e per la vite corrispondente, e dai a entrambi lo stesso valore in {{ui:prop.pitch}}. Il valore di {{ui:prop.clearance}} si aggiunge allora al foro e lo rende più largo, mai più stretto. Misurato tra le punte della filettatura, ogni foro filettato è più stretto del suo diametro. Se il foro è più stretto a un'estremità che all'altra, la filettatura è conica, spesso perché deriva da una misura per tubi NPT modificata in seguito. Fai clic su {{ui:inspector.threadMakeStraight}} nelle proprietà, per il foro e per la vite. {{ui:prop.clearance}} vale solo per {{ui:thread.bore}}: una {{ui:thread.rod}} usata come foro non ha gioco. La riga sotto {{ui:prop.diameter}} mostra entrambe le larghezze, e {{ui:thread.counterpart}} aggiunge un pezzo adatto, gioco compreso.

Per saperne di più: [Filettature per la stampa 3D](chapter:threads-and-mechanics#filettature-per-la-stampa-3d)

### Perché il mio cilindro resta rotondo quando tiro un lato?

Un cilindro ha un solo diametro, quindi ogni maniglia cambia entrambi i lati insieme, che {{ui:inspector.keepProportions}} sia attivo o no. Per un ovale seleziona il cilindro e fai clic su {{ui:inspector.makeEllipse}} nelle sue proprietà: diventa un'{{ui:shape.ellipse}}, lo stesso corpo, di cui poi imposti lunghezza e larghezza separatamente. Un cilindro con smusso, raccordo o parete, uno avvolto, tagliato a fetta o raggruppato, oppure uno già trasformato in mesh, non si può cambiare così; in quel caso prendi subito l'{{ui:shape.ellipse}}.

Per saperne di più: [Le impostazioni della forma](chapter:shapes#le-impostazioni-della-forma)

### La dimensione della mia parte cambia quando giro la rotella del mouse. Come lo evito?

Dopo aver fatto clic in un campo numerico, la rotella del mouse ne cambia il numero finché il puntatore è sopra il campo, con [[Ctrl]] a piccoli passi. Fai clic su uno spazio vuoto dopo aver digitato e il campo non reagisce più. Per proteggere la dimensione in modo permanente, seleziona la parte e fai clic sullo scudo in alto nelle impostazioni ({{ui:contextMenu.lockShape}}) o premi [[Ctrl]]+[[Maiusc]]+[[L]]: la parte si può ancora spostare, ruotare e raggruppare, ma mantiene la sua dimensione. Lo stesso clic o la stessa scorciatoia la sblocca. Tenere premuto [[Ctrl]] (o [[Cmd]] su Mac) mentre si gira la rotella non cambia lo zoom della pagina del browser in nessun punto dell'editor; usa [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] e [[Ctrl]]+[[0]] per lo zoom della pagina.

Per saperne di più: [Selezionare](chapter:select-and-arrange#selecting)

### Perché il raggruppamento non riesce, o perché il risultato ha delle aperture?

O una parte non è chiusa, e il messaggio dice quale, oppure due parti quasi si incontrano senza toccarsi davvero. Separa il gruppo, allinea le parti con precisione o cambia di poco una dimensione o una posizione, e raggruppa di nuovo. Le mesh molto dense oltre il limite per il taglio delle mesh importate non vengono unite affatto.

Per saperne di più: [Raggruppare](chapter:solids-and-holes#raggruppare)

### Perché un pezzo è sparito quando ho raggruppato?

In un gruppo i fori tagliano tutti i solidi del gruppo che toccano. Anche un pezzo che va dentro un foro, per esempio una boccola in un alesaggio, viene tagliato via se raggruppi tutto in un solo passaggio. Separa di nuovo il gruppo con [[Ctrl]]+[[Maiusc]]+[[G]], raggruppa prima il corpo con i suoi fori, poi seleziona quel gruppo insieme al pezzo e raggruppa di nuovo. I fori del primo gruppo tagliano allora solo ciò che contiene.

Per saperne di più: [Raggruppare](chapter:solids-and-holes#raggruppare)

### Perché non riesco a separare un gruppo?

Il gruppo o il fascio è bloccato, oppure è bloccata la sua forma (il lucchetto o lo scudo in alto nelle impostazioni è acceso e vicino alle maniglie compare un lucchetto). Sbloccalo con [[Ctrl]]+[[L]] (o [[Ctrl]]+[[Maiusc]]+[[L]] per il blocco della forma), oppure fai clic sul lucchetto o sullo scudo nelle impostazioni o nell'elenco oggetti; poi {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Maiusc]]+[[G]]) e {{ui:inspector.separateParts}} funzionano di nuovo.

Se dividere, scalare o modificare un gruppo viene rifiutato con un messaggio che indica il nome di una parte interna, quella parte ha la forma bloccata (il suo scudo compare aprendo il gruppo nella lista oggetti). Seleziona il gruppo e premi [[Ctrl]]+[[Maiusc]]+[[L]] oppure clicca sul suo scudo per sbloccare in una sola volta il gruppo e tutte le parti bloccate al suo interno.

Per saperne di più: [Raggruppare](chapter:solids-and-holes#raggruppare)

### Come modifico una parte all’interno di un gruppo?

Seleziona il gruppo e premi [[E]], oppure fai doppio clic su di esso. Le parti si trovano allora separate e si possono modificare; quando termini, il gruppo viene ricostruito. I raccordi e gli smussi applicati al gruppo intero si perdono quando viene ricostruito.

Per saperne di più: [Modificare un gruppo](chapter:solids-and-holes#modificare-un-gruppo)

### Posso collegare le copie in modo che cambiandone una cambino tutte?

No, ed è voluto. In layerling lavori direttamente con i solidi: ciò che vedi è ciò che hai, e cambiare una parte non ne cambia mai un'altra alle tue spalle. layerling non è un programma CAD parametrico e non vuole diventarlo. I collegamenti tra le parti solleverebbero domande in quasi ogni strumento (fori nei gruppi, specchiatura, arrotondare una sola copia, esportazione), renderebbero layerling più difficile da usare, soprattutto per i principianti, e richiederebbero moltissimo lavoro per costruirli e mantenerli. Per cambiare molte copie insieme, selezionale tutte: una misura che scrivi nelle loro impostazioni vale per ciascuna, e ognuna resta dov'è.

Per saperne di più: [Modificare più parti insieme](chapter:select-and-arrange#modificare-piu-parti-insieme)

### Perché una zona protetta non agisce quando ridimensiono un pezzo con le maniglie?

Una zona protetta agisce solo con i comandi che scalano o deformano un pezzo intorno a essa: {{ui:scalePercent.title}} (clic destro sul pezzo), l'allungamento e {{ui:inspector.deformKeepingZones}} per una rastremazione, una torsione o un'inclinazione. Se trascini una maniglia o digiti una misura, layerling scala l'intero pezzo come sempre e la zona non ha alcun effetto. Controlla anche che la zona si sovrapponga al pezzo e che {{ui:inspector.keepShapeZone}} sia selezionata nelle proprietà della zona.

Per saperne di più: [Ridimensionare in percentuale](chapter:select-and-arrange#ridimensionare-in-percentuale)

### Come recupero una parte da uno stato precedente?

Apri la vista cronologia, sposta il cursore sullo stato che aveva ancora la parte, fai clic sulla parte e scegli {{ui:historyView.bringBack}}. Nel progetto attuale arriva una copia, com’era e dov’era, con l’ora nel nome.

Per saperne di più: [Rivedere la cronologia](chapter:select-and-arrange#rivedere-la-cronologia)

### Come riempio un foro che non mi serve più?

Se il foro fa ancora parte di un gruppo, separalo con {{ui:editor.tool.ungroup}}, elimina il corpo che crea il foro e raggruppa di nuovo il resto. Se appartiene al corpo stesso, seleziona il corpo, fai clic su {{ui:editor.tool.deleteFace}}, tieni premuto [[Maiusc]] e fai clic dentro il foro così da selezionare tutta la sua parete, poi premi [[Canc]]: le facce attorno chiudono il vuoto. In un foro con spigoli fai clic su ogni parete e, in un foro con il fondo, anche sul fondo. Un file STL, OBJ o 3MF importato richiede prima {{ui:editor.tool.makeExact}}. Se layerling segnala che il vuoto non si chiude, inserisci un tuo solido nel foro e raggruppa i due corpi.

Per saperne di più: [Eliminare facce](chapter:edges-and-hollowing#eliminare-facce)

### Come metto un foro al centro di un triangolo?

{{ui:editor.tool.align}} centra già un {{ui:shape.polygon}} a tre lati sul suo centro geometrico naturale, cioè il punto alla stessa distanza dai tre vertici dove va un albero o una vite. Centra il foro con {{ui:editor.tool.align}} da sinistra a destra e da davanti a dietro, e si troverà esattamente al centro senza bisogno di alcuno spostamento aggiuntivo. I tre lati di un {{ui:shape.polygon}} sono uguali quando {{ui:prop.length}} è {{ui:prop.width}} per 0,866: con una larghezza di 30 mm la lunghezza è 25,98 mm.

Per saperne di più: [Inserire e modificare le forme](chapter:shapes#aggiungere-una-forma)

### Perché le linee del mio schizzo sono sottili e tratteggiate, e perché non ne nasce un corpo?

{{ui:sketch.construction}} è attivo nel gruppo {{ui:sketch.group.draw}}: le nuove linee sono allora linee di costruzione, disegnate sottili e tratteggiate, che non fanno mai parte del corpo. Disattivalo con il suo pulsante o con [[6]] (mentre non stai disegnando una linea). Una linea già disegnata torna normale se ci fai clic e scegli {{ui:sketch.makeSolid}}; per più linee, prima racchiudile in un riquadro con {{ui:sketch.select}}. Poi chiudi il contorno e fai clic su {{ui:sketch.finishSketch}}.

Per saperne di più: [Linee di costruzione](chapter:sketches#linee-di-costruzione)

### Quanto è alto un corpo ricavato da uno schizzo, e come lo cambio?

Imposta {{ui:sketch.extrudeHeight}} direttamente nella barra in alto dello schizzo (10 mm per impostazione predefinita) prima di fare clic su {{ui:sketch.finishSketch}}. In seguito puoi anche selezionare il corpo e cambiare {{ui:prop.height}} nelle sue proprietà, come per qualsiasi altra forma.

Per saperne di più: [Trasformare lo schizzo in un corpo](chapter:sketches#trasformare-lo-schizzo-in-un-corpo)

### Come faccio un bordo intorno a un nome, come un offset in LightBurn?

Seleziona il testo e fai clic su {{ui:nameTag.makeLayers}} in cima alle sue impostazioni: le lettere restano sopra e sotto compaiono strati più larghi, ognuno con il suo colore. Imposta di quanto ogni strato sporge dalle lettere, togli strati con **–**, spunta {{ui:nameTag.noHoles}} per una base senza aperture e aggiungi {{ui:nameTag.keyring}} se ti serve. Con altri solidi, {{ui:editor.tool.offset}} con {{ui:offset.sideways}} spuntato ingrandisce solo il contorno e lascia invariata l’altezza.

Per saperne di più: [Livelli e cartellini con nome](chapter:text#livelli-e-cartellini-con-nome)

### Come ottengo lo stesso spazio tra i miei pezzi?

Seleziona tre o più pezzi, premi [[L]] ({{ui:editor.tool.align}}) e, accanto al punto centrale di una linea, fai clic sul punto più largo con un trattino su ogni lato. Lo spazio tra i bordi vicini diventa uguale ovunque, anche se i pezzi hanno dimensioni diverse; il primo e l’ultimo restano fermi. Se è selezionato anche il parallelepipedo piatto su cui poggiano ed è più lungo di tutti in quella direzione, anche la distanza dai suoi bordi è la stessa. Per ripetere un pezzo con una spaziatura che scrivi tu, usa {{ui:editor.tool.array}}.

Per saperne di più: [Spaziatura uguale](chapter:select-and-arrange#spaziatura-uguale)

### Come faccio il fondo di un corpo svuotato più spesso delle sue pareti?

Nella finestra {{ui:editor.tool.hollow}} attiva {{ui:shell.floorOwn}} e imposta {{ui:shell.floorThickness}}, per esempio 4 mm sotto pareti di 2 mm. Se il corpo è già cavo, selezionalo e apri {{ui:faceTool.title}} nel gruppo {{ui:editor.section.mirrorPattern}}, fai clic sull’interno del fondo, scegli {{ui:faceTool.direction.out}}, lascia {{ui:faceTool.inset}} a 0 e imposta {{ui:faceTool.depth}} sullo spessore aggiuntivo, per esempio 2 mm per un fondo di 4 mm sotto pareti di 2 mm. Poi fai clic su {{ui:faceTool.apply}}. Le dimensioni esterne restano quelle che sono.

Per saperne di più: [Estrudere una faccia verso l’esterno o l’interno](chapter:select-and-arrange#estrudere-una-faccia-verso-l-esterno-o-l-interno)

### Come faccio un inserto con scomparti per un cassetto?

Aggiungi un box un po' più piccolo dell'interno del cassetto, clicca {{ui:editor.tool.hollow}} e lascia aperta solo la faccia {{ui:shell.side.top}}. Apri {{ui:shell.extras}} e attiva {{ui:shell.dividers}}: con {{ui:shell.dividersGrid}} imposti quanti vanno di traverso e per lungo, con {{ui:shell.dividersManual}} posizioni tu ogni parete, così gli scomparti possono avere misure diverse. Poi clicca {{ui:shell.apply}}. Per cambiare i divisori in seguito, riapri {{ui:editor.tool.hollow}} su quel box.

Se invece parti dalla scatola esterna, spunta {{ui:shell.insert}}: i divisori diventano un vassoio a parte che sta all'interno. Un cassetto con un lato aperto accetta solo un vassoio sfuso senza divisori, quindi per un cassetto suddiviso stampa l'inserto come pezzo a sé e mettilo dentro.

Per saperne di più: [Svuotare i corpi](chapter:edges-and-hollowing#svuotare-i-corpi)

### Perché le copie di uno schema circolare sono così distanti?

Uno schema circolare ruota le copie attorno a un centro, e la distanza del pezzo da quel centro è il raggio. Se non imposti un punto di rotazione, il centro è il centro del piano. Un pezzo lontano dal centro ottiene quindi un cerchio ampio. Per un anello stretto imposta {{ui:array.centerX}} e {{ui:array.centerY}} dello schema su un punto accanto al pezzo, distante da esso quanto deve essere il raggio dell'anello, oppure fai clic su una faccia vicina a quel punto con {{ui:editor.tool.rotationPivot}} prima di aprire lo schema.

Altro: [Schemi: righe e cerchi](chapter:select-and-arrange#schemi-righe-e-cerchi)

### Come divido un pezzo in più di due parti?

Seleziona il pezzo, apri {{ui:split.title}}, resta su {{ui:split.modeSplit}} e imposta {{ui:split.pieces}} su un numero da 2 a 10. Tutti i tagli vengono eseguiti insieme a distanza uguale, e ciascuno riceve i connettori che hai impostato. Se il pezzo è troppo grande per la tua stampante, scegli invece {{ui:split.modeFit}}: taglia in X, Y e Z allo stesso tempo, nel minor numero di parti che entrano sul piano.

Con più di due parti non puoi posizionare ogni taglio a mano. Per tagli nelle posizioni che preferisci, lascia {{ui:split.pieces}} su 2 e dividi, poi seleziona la parte che vuoi tagliare di nuovo e dividila nel punto successivo.

Per saperne di più: [Dividere](chapter:solids-and-holes#dividere)

### Come divido solo una parte di un modello, per esempio i muri di una casa senza il tetto?

{{ui:split.title}} taglia solo ciò che è selezionato, e il piano lo attraversa sempre per intero. Se il tetto è un oggetto a sé, seleziona solo i muri e dividili; il tetto resta intero. Se entrambi sono in un gruppo, fai prima clic su {{ui:editor.tool.ungroup}}.

Se la casa è un unico corpo, stacca prima il tetto: imposta {{ui:split.orientation}} su **Z**, sposta il piano appena sotto il tetto e dividi. Poi seleziona solo la parte inferiore e dividila dove vuoi. Per un secondo taglio che incrocia il primo, seleziona entrambe le metà.

Per tagliare in un solo punto, per esempio un dito di una figura, usa la forma {{ui:shape.box}} come utensile di taglio. Aggiungila, impostala su {{ui:inspector.hole}}, poi posizionala e ruotala in modo che copra tutto ciò che sta oltre il taglio e nient’altro: la sua faccia è il piano di taglio. Seleziona il modello e la forma {{ui:shape.box}} e fai clic su {{ui:editor.tool.group}}. Per conservare il pezzo tagliato come parte a sé, lascia la forma {{ui:shape.box}} su {{ui:inspector.solid}}, seleziona entrambi, fai clic su {{ui:editor.tool.cutOut}} con il modello come {{ui:cutOut.host}}, attiva {{ui:cutOut.keepBoth}} e imposta {{ui:cutOut.clearance}} su 0.

Per saperne di più: [Dividere](chapter:solids-and-holes#dividere)

### Come scelgo quale metà di una divisione riceve i perni?

Con {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} e {{ui:split.connectors.snaps}}, perni, battuta, linguetta o alette stanno sempre sulla metà dietro la freccia del piano di taglio (la metà meno), mentre fori, incasso, scanalatura o fessura vanno nella metà verso cui punta la freccia (la metà più). Fai clic su {{ui:split.swapSides}} nella finestra {{ui:split.title}} per ruotare il piano di 180° sul posto: le due metà si scambiano i ruoli senza spostare il taglio. Una coda di rondine li scambia da sola per un taglio in cui la metà con il meno ha posto per più scanalature della metà con il più, come in un pezzo ispessito su un solo lato del taglio; così ogni taglio conserva le sue linguette.

Per saperne di più: [Dividere](chapter:solids-and-holes#dividere)

### Come faccio un imbuto o un cono cavo?

Prendi {{ui:shape.loft}} dalla libreria delle forme (in {{ui:library.section.vessels}}). Imposta entrambi i contorni su {{ui:loft.round}}, dai alla base e alla parte superiore una larghezza e una lunghezza proprie (i tuoi due diametri), imposta l'altezza e uno {{ui:prop.loftWall}}, per esempio 3 mm: il corpo diventa un tubo aperto alle due estremità. {{ui:prop.loftTopWall}} dà alla parte superiore una parete propria, lo spostamento e l'inclinazione della parte superiore la piegano di lato, come per un beccuccio, e {{ui:prop.loftSegments}} regola quanto è tondo.

Per saperne di più: [Raccordo tra profili](chapter:threads-and-mechanics#raccordo-tra-profili)

### Come ottengo un motivo Voronoi su un corpo qualsiasi?

Seleziona il corpo, fai clic su {{ui:editor.tool.hollow}}, lascia la direzione su {{ui:shell.direction.inward}} e attiva {{ui:shell.openWall}}: le celle di Voronoi vengono tagliate attraverso tutta la parete. {{ui:shell.openWallCell}} e {{ui:shell.openWallWeb}} stabiliscono quanto è fine il motivo. Se le celle non si possono tagliare, per esempio su un corpo piccolo o piatto, riducine la dimensione. {{ui:shape.vase}} e un {{ui:shape.egg}} apribile hanno lo stesso interruttore nelle proprie impostazioni.

Se il motivo deve stare solo sulla superficie, usa {{ui:inspector.surfaceTexture}} con il motivo {{ui:surfaceTexture.cells}}. Per una piastra piana con celle, usa {{ui:shape.patties}} con il motivo {{ui:patties.pattern.cells}}; con {{ui:prop.pattiesMode}} su {{ui:patties.mode.pieces}} e trasformate in {{ui:inspector.hole}}, tagliano le celle in un altro corpo quando li raggruppi.

Per saperne di più: [Svuotare i corpi](chapter:edges-and-hollowing#svuotare-i-corpi)

### Come ottengo un motivo Voronoi su un uovo apribile?

Inserisci un {{ui:shape.egg}}, scegli metà con cerniera, a vite, a incastro, a scatto o spezzate in {{ui:prop.eggParts}} e attiva {{ui:shell.openWall}} direttamente nelle impostazioni dell'uovo: {{ui:editor.tool.hollow}} non serve perché le metà sono già cave. L'anello di giunzione, la chiusura, i nodi della cerniera, la linguetta, la base piatta e il foro per il filo restano pieni, e {{ui:shell.openWallSupportFree}} è attivo per stampare senza supporti.

Per saperne di più: [Uovo](chapter:shapes#uovo)

### Come cambio un testo dopo averlo avvolto attorno a un cilindro?

L’avvolgimento trasforma il testo in una mesh: le sue impostazioni di testo scompaiono e non si può più modificare. Annulla l’avvolgimento con {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), cambia il testo piatto e avvolgilo di nuovo con lo stesso diametro; la vista cronologia permette di guardare più indietro. Per sicurezza, duplica il testo piatto prima di avvolgere e nascondi la copia: potrai sempre tornarci.

Per saperne di più: [Avvolgere una forma attorno a un cilindro](chapter:shapes#avvolgere-una-forma-attorno-a-un-cilindro)

### Non trovo più una parte. Dov’è?

Probabilmente si trova molto lontano dal piano. Apri l’elenco degli oggetti ({{ui:editor.tool.showOutliner}} o [[Ctrl]]+[[Maiusc]]+[[O]]), fai clic sulla parte e premi [[F]]: la vista la raggiunge, per quanto sia lontana. Per riportarla sul piano, scrivi 0 in {{ui:prop.positionX}} e {{ui:prop.positionY}} sotto {{ui:inspector.position}} nelle sue impostazioni. Se l’occhio accanto al nome è barrato, la parte è solo nascosta; un clic sull’occhio la mostra di nuovo.

Per saperne di più: [L’elenco degli oggetti](chapter:select-and-arrange#the-object-list)

### Come si inserisce un'unità o una percentuale in un campo di misura?

Ogni campo di lunghezza accetta un'unità dopo il numero (`mm`, `cm`, `m`, `in` o `"`, `ft` o `'`, `stud`) e la converte nell'unità del campo, comprese le frazioni di pollice (`1 5/8 in`), più unità (`1 ft 2 in`) e le somme (`1 in + 3 mm`). In larghezza, lunghezza, altezza e diametro una percentuale si applica al valore attuale: `50%` lo dimezza, `110%` aggiunge un decimo e anche `(40+10)%` funziona. Una somma con il segno percentuale come `10+10%` viene ignorata perché potrebbe significare 10,1 oppure 11: scrivi `110%` o `10*1.1`.

Per saperne di più: [Forme](chapter:shapes#le-impostazioni-della-forma)

### Come metto un testo o un pezzo sopra un altro pezzo?

Selezionalo e premi [[C]], oppure fai clic destro su di esso e scegli {{ui:contextMenu.carry}}. Segue allora il puntatore e si appoggia alla faccia che ha sotto, anche il fondo di una scatola o una faccia inclinata, come Cruise in Tinkercad. Un clic lo posiziona, [[Esc]] lo lascia dov'era. {{ui:editor.tool.layFlat}} fa un'altra cosa: ruota un pezzo in modo che la faccia su cui fai clic poggi sul piano di lavoro.

Per saperne di più: [Appoggiare una forma su una faccia](chapter:select-and-arrange#appoggiare-una-forma-su-una-faccia)

### Come incasso un testo a filo in un altro pezzo?

Posiziona il testo in modo che entri nel pezzo fin dove vuoi incassarlo, con la faccia superiore a filo della superficie. Seleziona il testo e il pezzo, fai clic su {{ui:editor.tool.cutOut}}, lascia {{ui:cutOut.clearance}} a 0 e fai clic su {{ui:cutOut.apply}}: il pezzo riceve una tasca a forma di lettere e il testo vi resta a filo, come corpo a sé che puoi colorare diversamente o stampare con un altro filamento. Un logo o qualsiasi altro solido funziona allo stesso modo.

Per saperne di più: [Ritagliare un corpo da un altro](chapter:solids-and-holes#cutting-one-body-out-of-another)

### C’è un elenco di tutte le forme e delle loro impostazioni?

Sì. Il [catalogo delle forme (PDF)](https://layerling.com/downloads/layerling-shapes-it.pdf) elenca ogni forma della libreria con tutte le impostazioni: valore iniziale, limiti ed effetto. Viene rigenerato a ogni versione.

Per saperne di più: [Tutte le forme a colpo d’occhio](chapter:shapes#tutte-le-forme-a-colpo-d-occhio)

### Come incasso un logo in un pezzo fino a una profondità precisa?

Posiziona il logo, per esempio uno schizzo o un SVG importato, davanti alla faccia in cui deve entrare, per esempio sopra un coperchio; i due non devono toccarsi. Seleziona prima il logo, poi il pezzo e fai clic su {{ui:editor.tool.punch}}. Scegli {{ui:punch.depthLimit}}, imposta {{ui:punch.depth}}, per esempio 1 mm, e fai clic su {{ui:punch.apply}}: il pezzo riceve una tasca a fondo piano a forma di logo. Il logo resta dov'è; eliminalo o nascondilo se non ti serve più. Se nella tasca deve entrare un pezzo di un secondo colore, imposta un {{ui:punch.clearance}} in modo che entri.

Per saperne di più: [Punzonare un contorno attraverso un corpo](chapter:solids-and-holes#punzonare-un-contorno-attraverso-un-corpo)

### Come costruisco lo scafo di una nave o la fusoliera di un aereo dalle sue sezioni?

Disegna ogni sezione (ordinata) come schizzo a sé oppure importala come SVG, ciascuna con un solo contorno. Impilale in piano, ognuna all'altezza a cui si trova lungo lo scafo, selezionale tutte, fino a dodici, e fai clic su {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} nelle impostazioni guida le pareti in un'unica curva attraverso tutte le sezioni. Poi ruota il corpo finito per stendere lo scafo. Se in seguito vuoi modificare una sezione, apri il corpo con {{ui:group.edit}}.

Per saperne di più: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersezione)

### Come trasformo un'immagine in un puzzle?

Metti l'immagine come immagine di riferimento sopra una piastra piatta e fai clic su {{ui:referenceImage.paint}} nella sua scheda. Poi seleziona la piastra e fai clic su {{ui:editor.tool.jigsaw}}. I colori restano sui pezzi; per più colori esporta in 3MF.

Per saperne di più: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Posso stampare la libreria di forme?

Sì. La sezione [Tutte le forme a colpo d’occhio](chapter:shapes#tutte-le-forme-a-colpo-d-occhio) elenca tutte le forme della libreria nelle loro sezioni con immagine e nome. Il pulsante sopra stampa la scheda da sola o la salva come PDF, con una riga sotto ogni forma per i tuoi appunti.

Per saperne di più: [Tutte le forme a colpo d’occhio](chapter:shapes#tutte-le-forme-a-colpo-d-occhio)

### Come faccio ad allineare due pezzi avvitati quando sono stretti a fondo?

Disponi entrambi i pezzi sul piano di lavoro esattamente come devono stare da avvitati a fondo, con le tacche allineate e le facce a contatto. Seleziona entrambi i pezzi ed esegui {{ui:inspector.matchThreads}} dal pannello delle proprietà, dal menu contestuale o dalla ricerca comandi: layerling regola {{ui:prop.threadStartAngle}} su una filettatura in modo che i fianchi portanti si tocchino a gioco recuperato. Dopo una breve stampa di prova, rifinisci {{ui:prop.threadStartAngle}} dei gradi residui se le facce stampate o il piede d’elefante spostano leggermente la battuta.

Per saperne di più: [Filettature per la stampa 3D](chapter:threads-and-mechanics#filettature-per-la-stampa-3d)

## Stampa ed esportazione

### STL, 3MF, OBJ o STEP: quale scelgo?

Per la stampante, 3MF o STL. 3MF conserva ogni corpo come una parte con il suo nome e il suo colore; STL è un’unica mesh in un solo colore. Anche OBJ porta i colori. STEP è per altri programmi CAD: contiene la geometria esatta con raccordi e smussi.

Per saperne di più: [Esportare](chapter:files-and-saving#esportare)

### Perché il mio STL è dieci volte troppo grande o troppo piccolo?

Un file STL non porta alcuna unità, solo numeri. layerling li scrive in millimetri. Un programma che li legge come centimetri mostra il modello dieci volte più grande. Scegli i millimetri quando lo importi lì, oppure esporta in 3MF, che indica l'unità. Se anche il 3MF è troppo grande, controlla l'unità in layerling: con {{ui:scale.centimeters}} in {{ui:workspace.title}}, 10 significa 100 mm. Se un programma legge i numeri come pollici, il modello appare 25,4 volte troppo grande: un pezzo alto 3,5 pollici (88,9 mm) arriva a circa 90 pollici. Scegli i millimetri anche lì.

Per saperne di più: [Esportare](chapter:files-and-saving#esportare)

### Il mio 3MF si apre su un solo piatto nello slicer. Come ottengo un piatto per ogni pezzo?

Il 3MF di layerling non contiene piatti propri: Bambu Studio e OrcaSlicer leggono i piatti da un 3MF solo insieme alle sue impostazioni di progetto, che sostituirebbero i tuoi profili di stampante, filamento e processo, per questo l'esportazione le omette. Dopo aver aperto il file premi **Arrange** (A) nello slicer: i pezzi che occupano quasi tutto il piano vanno uno per piatto. Oppure scegli {{ui:export.platesEach}} sotto {{ui:export.plates}} nell'esportazione: ottieni uno ZIP con un 3MF per piatto, oppure con {{ui:export.saveToShared}} i singoli file nella cartella del server.

Per saperne di più: [Esportare](chapter:files-and-saving#esportare)

### Posso progettare qualcosa di più grande del piatto della mia stampante?

Sì: in {{ui:workspace.title}}, sotto {{ui:workspace.workplane}}, l'elenco {{ui:workspace.size}} arriva a 2000 × 2000 mm, e in {{ui:workspace.width}} e {{ui:workspace.length}} puoi inserire fino a 5000 mm. Per stampare, crea prima una copia con {{ui:dashboard.openCopy}} nel menu del progetto nella pagina iniziale, perché i passi seguenti allontanano i pezzi tra loro. Nella copia scegli la tua stampante nello stesso punto, sotto {{ui:workspace.printer}}: ogni piatto di stampa ha allora la misura del suo. Seleziona un pezzo troppo grande e taglialo con {{ui:split.modeFit}} in {{ui:editor.tool.split}}. Poi, senza nulla di selezionato, fai clic su {{ui:editor.tool.buildPlates}} e, nella barra, su {{ui:plates.arrange}}; ciò che non entra in un piatto resta dov'è, e [[D]] appoggia i pezzi selezionati rimasti in aria.

Per saperne di più: [Piatti di stampa](chapter:view-and-workplane#piatti-di-stampa)

### Come arrivano i miei colori nello slicer?

Esporta in 3MF. Ogni corpo mantiene il suo colore, e un corpo dipinto in più colori porta la pittura sulle sue facce. All’apertura, Bambu Studio e OrcaSlicer chiedono come abbinare i colori ai tuoi filamenti. Ogni corpo arriva con il filamento del suo colore, che puoi cambiare nello slicer; un corpo di più colori ha anche le facce dipinte con i loro filamenti, così anche OrcaSlicer e gli slicer basati su di esso riprendono quei colori. La finestra di esportazione elenca i colori in {{ui:export.colors.title}}, numerati nell'ordine in cui lo slicer li trasforma nei filamenti 1, 2, 3 …: se nella stampa i colori escono scambiati, controlla quale filamento ha avuto ogni numero. Due colori quasi uguali diventano comunque due filamenti; {{ui:export.colors.merge}} li unisce in uno.
Altri due colori qualsiasi si uniscono sotto {{ui:export.colors.combine}}: scegli il colore che sparisce e quello che diventa. Così sparisce anche un colore ridipinto quasi ovunque i cui ultimi residui diventavano ancora un filamento a sé.
Importi il 3MF in un progetto di Bambu Studio già aperto? Allora Bambu Studio tiene i filamenti del progetto e dipinge le facce dipinte con i numeri del file: un rosa che nel file è il filamento 2 arriva sul filamento 2 del progetto. Nella finestra di esportazione scegli quindi per ogni colore il numero del filamento su cui si trova nella tua stampante. Il progetto conserva questi numeri; un numero che nessun colore prende diventa un filamento non usato nel file, e {{ui:export.colors.renumber}} rimette i colori nel loro ordine.

Se il tuo slicer, per esempio Creality Print, non riprende i colori di corpi separati, seleziona tutte le parti, fai clic su {{ui:editor.tool.group}}, attiva {{ui:inspector.multicolor}} ([[Maiusc+M]]) ed esporta di nuovo in 3MF. Se ci sono strati piatti di colore uno sopra l'altro, meglio lasciarli come corpi separati o come insieme: in un gruppo il colore può penetrare, nello slicer, negli strati sottostanti. STL non trasporta mai colori; PrusaSlicer 2.9 legge i colori dipinti 3MF (fino a 15), mentre Cura ignora i colori 3MF e richiede un cambio filamento per altezza di strato o file separati per colore.

Per saperne di più: [Dipingere in più colori](chapter:shapes#dipingere-in-piu-colori)

### Come stampo due materiali, per esempio TPU e PETG, in modo che restino uniti?

Attiva il **beam interlocking** (incastro a travi) nello slicer: dove i due filamenti si toccano, stampa travi dell'uno dentro l'altro e ne cambia la direzione ogni pochi strati. Lo hanno OrcaSlicer, Bambu Studio e PrusaSlicer 2.9; di base è disattivato. Da layerling servono due corpi che si toccano senza spazio: taglia il pezzo con {{ui:editor.tool.split}}, con {{ui:split.connectors}} su {{ui:split.connectors.none}}, dai a ogni metà un colore suo ed esporta in 3MF. Nello slicer tieni i due come parti di un solo oggetto. Se vuoi che tenga anche il modello stesso, scegli invece {{ui:split.connectors.dovetail}}, metti {{ui:split.connectorClearance}} a 0 e disattiva {{ui:split.dovetailChamfers}}. Stampa prima un piccolo pezzo di prova, perché non tutte le coppie di materiali tengono allo stesso modo.

Per saperne di più: [Dividere](chapter:solids-and-holes#dividere)

### Le mie parti non si incastrano. Quanto gioco serve?

Di solito da 0,2 a 0,4 mm, a seconda della stampante. La prova di accoppiamento lo misura: stampa la piccola piastra con sette fori, trova il foro più stretto in cui il perno gira ancora e inserisci quel valore come gioco della tua stampante. I nuovi coperchi, le code di rondine e le filettature partono poi da quel valore. Se nel progetto le parti sono già una dentro l'altra, scegli la coppia nell'elenco di {{ui:editor.tool.clearance}} e fai clic su {{ui:fitPiece.make}}: viene ritagliato solo il punto che deve combaciare, come due piccoli pezzi da stampare prima.

Per saperne di più: [Il gioco della tua stampante: la prova di accoppiamento](chapter:printing#il-gioco-della-tua-stampante-la-prova-di-accoppiamento)

### I miei mattoncini sono troppo stretti o troppo larghi. Come trovo il gioco giusto?

Seleziona un mattoncino e fai clic su {{ui:workspace.fitTestMake}} nelle sue impostazioni. Sul piano compaiono dodici piccoli mattoncini, ognuno con un gioco diverso e il suo numero sul davanti. Stampali e provali su mattoncini che hai già. Inserisci il numero di quello che tiene meglio in {{ui:brick.play}} di un mattoncino e fai clic su {{ui:brick.playForAll}}: tutti i mattoncini del progetto prendono questo gioco e quelli nuovi partono con esso. I mattoncini bloccati e quelli nei gruppi mantengono il loro. Se sotto tiene meglio un altro numero, attiva {{ui:brick.playUnderOwn}} e inseriscilo in {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Se i mattoncini si staccano dove solo il bordo poggia sui bottoncini, aumenta {{ui:brick.wall}}.

Per saperne di più: [Mattoncini](chapter:shapes#mattoncini)

### La vite entra nel dado stampato ma non nel foro filettato. Perché?

Un {{ui:thread.bore}} è tagliato come un {{ui:thread.nut}}, ma ha impostazioni proprie e non prende quelle del dado. Il modo più semplice: duplica il dado che calza, imposta {{ui:inspector.threadRole}} su {{ui:thread.bore}}, che mantiene {{ui:prop.clearance}} e il gioco assiale, e regola la lunghezza. Poi {{ui:editor.tool.ungroup}} sul pezzo, sostituisci il vecchio filetto con questo e {{ui:editor.tool.group}} di nuovo. Un filetto attraverso un pezzo spesso è più lungo che in un dado e gira più duro; se si blocca ancora, aggiungi 0,1 mm a {{ui:prop.clearance}}.

Per saperne di più: [Filettature per la stampa 3D](chapter:threads-and-mechanics#filettature-per-la-stampa-3d)

### Posso controllare le parti mobili prima di stamparle?

layerling non simula movimenti, snodi o flussi, ma puoi controllare le parti una posizione alla volta. {{ui:editor.tool.clearance}} mostra per ogni coppia se le parti si sovrappongono, si toccano o sono troppo strette. Per una parte che ruota, metti il punto di rotazione sull'asse con {{ui:editor.tool.rotationPivot}}, scrivi un angolo in {{ui:inspector.rotation}} e controlla di nuovo. Così trovi le collisioni solo nelle posizioni che provi.

Per saperne di più: [Controllare il gioco](chapter:measuring-and-notes#controllare-il-gioco), [Ruotare e impostare il punto di rotazione](chapter:select-and-arrange#ruotare-e-impostare-il-punto-di-rotazione)

### Come controllo prima della stampa se un coperchio entra sulla sua scatola?

Seleziona il coperchio o la sua scatola e fai clic su {{ui:editor.tool.clearance}}. Un coperchio creato con {{ui:editor.tool.lid}} riceve una riga propria, anche se si trova accanto alla scatola: il controllo lo mette idealmente chiuso sulla scatola e mostra lo spazio più stretto di lato. Se il coperchio non entra, ciò che intralcia appare in rosso. Se lo spazio è troppo stretto, ricrea il coperchio con un valore maggiore in {{ui:lid.gap}}. I coperchi a vite, a baionetta, scorrevoli, con cerniera, con chiusure, con laccio o divisi compaiono come {{ui:clearance.kind.unchecked}} nell'elenco; per quelli stampa una piccola coppia di prova.

Per saperne di più: [Controllare il gioco](chapter:measuring-and-notes#controllare-il-gioco)


### Come modifico un coperchio dopo aver già cambiato la scatola?

Seleziona la scatola o il gruppo in cui si trova e riapri {{ui:editor.tool.lid}}: il pannello parte dalle impostazioni del coperchio. Cambia ciò che desideri, per esempio {{ui:lid.slideSide}}, e premi {{ui:lid.apply}}: il coperchio viene modificato al suo posto, fori e altre parti restano e non viene creato un secondo coperchio. Solo se separi il gruppo proprio della scatola viene creato un coperchio nuovo.

Per saperne di più: [Un coperchio per un corpo aperto](chapter:edges-and-hollowing#un-coperchio-per-un-corpo-aperto)

### Cerniere e chiusure per coperchi: quale scegliere?

Tra le cerniere in {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} apre di più e supporta clip senza perno {{ui:lid.hingeSnap}} e coperchi divisi, {{ui:lid.hingeStyle.flush}} nasconde le nocche nella parete (apertura circa 140°) e {{ui:lid.hingeStyle.pivot}} fa ruotare un coperchio incassato su perni laterali (circa 95°). Su una scatola piccola {{ui:lid.hingeDots}} fa a meno di un perno che potrebbe rompersi: due bottoncini scattano nel coperchio. Tra le chiusure in {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} serra con più forza (ideale con {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} si stampa sul coperchio senza parti sciolte e le clip si stampano anche in posizione con {{ui:lid.latchInPlace}}. Se stampi in PLA e apri spesso la scatola, scegli {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} o {{ui:lid.latchStyle.hook}}, che chiudono senza flettere la plastica.

Per saperne di più: [Un coperchio per un corpo aperto](chapter:edges-and-hollowing#un-coperchio-per-un-corpo-aperto)

### Perché layerling dice che un pezzo non entra nella stampante?

Il pezzo sporge dal bordo del piatto o è più alto di quanto possa costruire la stampante che hai scelto. È solo un suggerimento e si può chiudere. Scegli la tua stampante nelle impostazioni, oppure taglia un pezzo troppo grande con {{ui:editor.tool.split}}. Se non vuoi il messaggio, clicca su {{ui:status.bedOverhangOff}} al suo interno.

Per saperne di più: [Se qualcosa non entra](chapter:printing#se-qualcosa-non-entra)

### Come adatto e divido una base Gridfinity per il mio cassetto e la mia stampante?

Scegli la stampante in {{ui:workspace.title}}, attiva {{ui:prop.gridfinityLargePlate}} (fino a 16 × 16 unità) e inserisci le misure interne del cassetto in {{ui:prop.gridfinityDrawerWidth}} e {{ui:prop.gridfinityDrawerDepth}}: layerling riempie il cassetto con unità intere da 42 mm e bordo pieno meno 0,5 mm di gioco. Poi clicca su {{ui:inspector.gridfinitySplit}} per tagliare la piastra lungo le linee delle celle nel minor numero di pezzi adatti al piano, uniti con chiavi {{ui:prop.gridfinitySwallowtail}}, clip {{ui:prop.gridfinityClipNotches}} o incastri {{ui:prop.gridfinityPuzzle}} senza parti sciolte. Spunta {{ui:inspector.gridfinitySplitOwnPlates}} per mettere ogni pezzo su un proprio piatto, e {{ui:inspector.gridfinitySplitStaggered}} o {{ui:inspector.gridfinitySplitStrips}} dove disponibili.

Per saperne di più: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Perché i fori sul fianco di un pezzo cedono in alto durante la stampa?

Un foro orizzontale va coperto a ponte in alto, e lì il filamento cede. Un foro con la punta in alto lo evita, perché ogni strato poggia su quello sotto. Per un solo foro aggiungi la forma {{ui:shape.teardrop}}, trasformala in foro e raggruppala con il pezzo. Per molti fori apri {{ui:holePattern.title}} e scegli {{ui:holePattern.form.teardrop}} in {{ui:holePattern.form}}.

Per saperne di più: [Foro teardrop](chapter:threads-and-mechanics#foro-teardrop)

### Come rendo più robusto un perno sottile o un foro per vite?

Un perno sottile si spezza spesso nel punto in cui incontra il pezzo, perché le pareti dello slicer finiscono lì e prosegue solo il riempimento. Delle fessure molto strette all'interno del pezzo aiutano: lo slicer crea pareti extra attorno a esse e dall'esterno non si vede nulla. Per un perno, aggiungi due forme {{ui:shape.box}} spesse 0,3 mm, incrociale al centro del perno e falle entrare per circa 10 mm verso l'alto nel perno e altrettanto verso il basso nel pezzo. Rendile entrambe fori e raggruppale con il perno e il pezzo. Attorno a un foro per vite, posiziona un {{ui:shape.tube}} con parete di 0,3 mm, rendilo un foro e raggruppalo. Lascia circa 0,8 mm di materiale tra una fessura e l'esterno o il foro per vite, ovvero due linee di un ugello da 0,4 mm. Le fessure devono rimanere chiuse all'interno: falle terminare almeno 1 mm prima di ogni faccia, perché un tubo che passa da parte a parte ritaglia una bussola staccata dal pezzo. Quanto deve essere larga una fessura dipende dallo slicer e dall'ugello, quindi controlla prima l'anteprima degli strati. Se lì non compaiono pareti extra, allarga un po' le fessure.

Per saperne di più: [Raggruppare](chapter:solids-and-holes#raggruppare)

### Perché lo strumento stampi segnala sottosquadri e cosa posso fare?

Un sottosquadro è un punto in cui il modello è più largo sopra la linea di divisione che sotto, impedendo a un getto rigido di uscire da uno stampo rigido. {{ui:editor.tool.mold}} colora di rosso i sottosquadri e {{ui:mold.direction.auto}} sceglie la direzione di apertura con meno sottosquadri (puoi anche inclinarla liberamente con {{ui:mold.direction.free}}). Se un {{ui:mold.kind.twoPart}} resta comunque bloccato, sposta {{ui:mold.parting}} sul punto più largo, ruota il modello, passa a {{ui:mold.pieces.four}} per rientranze su tutti i lati oppure scegli uno stampo flessibile in silicone ({{ui:mold.kind.box}} o {{ui:mold.kind.skin}}).

Per saperne di più: [Stampi e matrici](chapter:edges-and-hollowing#stampi-e-matrici)

## Informazioni su layerling

### Come è fatto layerling e quanto costa?

layerling viene sviluppato a tempo pieno, ogni giorno, insieme ad agenti IA. Un agente costruisce una modifica, altri agenti la guardano in modo indipendente, cercano errori e la provano, poi torna al primo per essere corretta. Questo va avanti e indietro per molti giri, e ogni giro richiede molto tempo, perché ogni passaggio viene controllato bene prima che esca qualcosa. I moduli che altri hanno contribuito a layerling passano esattamente gli stessi controlli, e lo stesso vale per le segnalazioni e le pull request degli utenti: l'IA lavora su tutto.

layerling è gratuito, non richiede nessun account e resterà gratuito. Farlo però non è gratis: gli agenti IA che ci stanno dietro costano molti soldi ogni mese, e layerling è un lavoro a tempo pieno che deve anche dare da vivere. Un [piccolo contributo](support:) aiuta a pagare tutto questo: il lavoro dell'IA, il server e il tempo dello sviluppatore.

Per saperne di più: [Usare layerling sul proprio computer o server](chapter:offline-and-install#usare-layerling-sul-proprio-computer-o-server)

### layerling è gratuito? Posso vendere quello che progetto con layerling?

layerling è software libero con licenza AGPL-3.0, senza account. La licenza riguarda il programma: chi modifica layerling e lo offre ad altri attraverso una rete deve offrire anche il codice sorgente. Non pone condizioni sui modelli che crei. I font e i modelli che importi mantengono le proprie licenze.

Se vuoi sostenere il progetto, una [piccola donazione](support:) aiuta con i costi del server e dello sviluppo. È volontaria, e nulla in layerling dipende da essa.

Per saperne di più: [Usare layerling sul proprio computer o server](chapter:offline-and-install#usare-layerling-sul-proprio-computer-o-server)

### Posso usare layerling con una classe a scuola?

Sì. Su layerling.com o installato come app offline, una classe inizia subito senza account né accesso; {{ui:workspace.simpleMode}} (`?mode=simple`) riduce la barra degli strumenti per gli studenti più giovani, {{ui:workspace.classicLook}} riprende la griglia e l’illuminazione di Tinkercad, e i file `.lyl` iniziali possono includere [note](chapter:measuring-and-notes#notes) passo dopo passo e [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Se ospiti layerling sulla rete della scuola o su un server cloud, `LAYERLING_SHARED_PROJECTS_DIR` insieme a `LAYERLING_NEW_DESIGNS_ON_SERVER=always` conserva tutti i progetti sul server, gli studenti possono aprire i modelli con {{ui:dashboard.openCopy}} e `LAYERLING_USER_HEADER` dietro Basic Auth o l’SSO scolastico isola ciascuno studente in `.users/<user>/` sul server.
Con `LAYERLING_TEACHERS`, i docenti indicati vedono anche una cartella {{ui:shared.studentsFolder}} e aprono il progetto di ogni studente come copia, senza modificare il file dello studente.

Per saperne di più: [Usare layerling a scuola e in classe](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Come segnalo un problema o chiedo qualcosa?

{{ui:editor.bugReport}}, nella barra in basso, salva uno ZIP con il progetto e un breve testo su versione, indirizzo web e browser; non contiene nulla di personale, salvo l'indirizzo web se usi una tua copia. Allegalo nel forum o nelle discussioni su GitHub. Domande e richieste sono benvenute in entrambi i posti.

Per saperne di più: [Segnalare un problema](chapter:files-and-saving#segnalare-un-problema) e [Aiuto e commenti](chapter:offline-and-install#aiuto-e-commenti)

### Dove posso scaricare il logo di layerling?

Il simbolo, il logo con il nome per sfondi chiari e scuri e l’icona dell’app sono disponibili come SVG, PNG trasparente e in un unico archivio ZIP nella [pagina dei loghi](/logos.html?lang=it). Puoi usarli in video, tutorial, articoli o messaggi nei forum che parlano di layerling. Nella stessa pagina ci sono anche banner per il profilo, per esempio per MakerWorld, e badge “Made in layerling.com” per l’angolo delle foto dei modelli.

Per saperne di più: [Aiuto e commenti](chapter:offline-and-install#aiuto-e-commenti)
