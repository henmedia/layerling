---
title: Progettare con un’IA (MCP)
summary: Come un assistente IA, per esempio Antigravity, Claude o Codex, crea e modifica forme, le raggruppa e acquisisce immagini della vista nell’editor aperto.
---

layerling include un server MCP. MCP è uno standard che permette a un assistente IA di usare strumenti in altri programmi. Grazie a questo server, un client IA come Antigravity, Claude o Codex può vedere una scheda dell’editor aperta e lavorarci: crea forme, ne modifica le dimensioni, le raggruppa, le taglia, arrotonda gli spigoli, legge la scena e acquisisce immagini della vista. Tu descrivi il pezzo, l’IA lo costruisce e tu puoi seguirla e intervenire in qualsiasi momento.

Il collegamento tra il client IA e l’editor funziona **in locale sul tuo computer**. Tieni però presente che ciò che l’IA legge — la scena e le immagini della vista — viene inviato al fornitore del client IA, come qualsiasi altro dato inserito in quel servizio.

> **Importante:** il collegamento MCP è disponibile nel server di sviluppo che avvii tu sul computer. È disattivato su layerling.com e nelle installazioni con hosting statico. Una copia ospitata da te, per esempio l’immagine Docker su un NAS, può attivarlo con un token di accesso; vedi «Una copia su NAS o server» più avanti.

> **La via più semplice: chiedilo alla tua IA.** Dai al tuo assistente IA l'indirizzo di questo progetto, `https://github.com/henmedia/layerling`, e scrivi: «Voglio costruire modelli 3D con te in layerling tramite il suo server MCP. Per favore, configura tutto sul mio computer». Scarica e installa layerling, si collega da sola al server MCP e ti avvisa quando tutto è pronto. Serve un'IA che possa lavorare sul tuo computer, come la scheda Code dell'app Claude, Claude Code, Codex, Antigravity o Grok Build; una chat nel browser non può installare nulla. Se non funziona, segui i passaggi qui sotto.

## Passo dopo passo per principianti

Per questo non serve sapere nulla di programmazione.

**Oppure fallo da te, su Windows con l'app Claude, in cinque passi:**

**1. Installa layerling.** Apri il menu Start, digita `PowerShell` e apri Windows PowerShell. Copia questa riga, incollala nella finestra con un clic destro e premi Invio:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Installa ciò che serve a layerling, scarica layerling nella cartella `layerling` della tua cartella utente (`C:\Users\<il tuo nome>\layerling`) e lo apre nel browser. La prima volta ci vogliono alcuni minuti.

![Windows PowerShell con la riga incollata. Premi Invio e si parte.](still:ai-quickstart-powershell)

**2. Lascia layerling in esecuzione.** layerling funziona finché la finestra di PowerShell resta aperta, e l'IA può costruire solo mentre è in esecuzione. La prossima volta fai invece doppio clic su «Start layerling» sul desktop.

**3. Installa l'app Claude.** Installa l'app Claude per Windows e accedi. La scheda Code del passo successivo fa parte dei piani a pagamento di Claude.

**4. Apri la cartella layerling nella scheda Code.** Nell'app Claude passa in alto a Code e scegli come cartella di lavoro la cartella `layerling` della tua cartella utente. layerling porta già con sé tutto ciò che serve a Claude per trovare i suoi strumenti. Se Claude chiede se può usare il server MCP «layerling» di questa cartella, consentilo.

**5. Di' a Claude cosa costruire.** Per esempio: «Usa gli strumenti di layerling e costruiscimi una scatola rotonda di 60 mm di diametro e 40 mm di altezza, con una parete di 2,5 mm». Se non c'è nessun editor aperto, Claude ne apre uno nel browser, ci costruisce la scatola passo dopo passo e scatta immagini per controllare il proprio lavoro. Tu guardi e puoi modificare qualsiasi cosa in qualsiasi momento.

**Su un Mac** funziona allo stesso modo, con queste modifiche. Al passaggio 1 apri l'app Terminale (premi Cmd+Spazio, scrivi `Terminale` e premi Invio), incolla questa riga e premi Invio:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Se mancano Git o Node.js, ti dice cosa installare (macOS offre Git in una finestra, Node.js è un programma di installazione su nodejs.org); poi esegui di nuovo la stessa riga. Al passaggio 2 anche il collegamento sulla scrivania si chiama «Start layerling». Al passaggio 3 installa l'app Claude per Mac.

> **Suggerimento:** Se qualcosa non funziona, di' a Claude cosa vedi. Può leggere l'errore e di solito lo corregge da solo. Se nell'editor non succede nulla, controlla prima che layerling sia ancora in esecuzione (passo 2).

## Configurazione

Prova prima la via più semplice, all'inizio di questo capitolo: dai alla tua IA l'indirizzo del progetto e lascia che configuri tutto. I passaggi qui sotto servono per farlo a mano, o se quella via non funziona.

1. Scarica layerling da [GitHub](https://github.com/henmedia/layerling) e avvialo nella cartella del progetto con `npm run dev`. Devi avere installato Node.js. Su Windows, la riga di avvio rapido nel README si occupa di installare ciò che serve.
2. Apri una scheda dell’editor, per esempio `http://127.0.0.1:3000/?editor=1`. Puoi lasciare che se ne occupi l’IA: se non c’è un editor aperto, il primo strumento che ne ha bisogno avvia il browser con l’editor e attende che si colleghi. Funziona con layerling sul tuo computer; per una copia su NAS o server devi aprire tu l’editor. Per disattivare questa funzione nel server MCP, imposta `LAYERLING_MCP_OPEN_EDITOR=0`.
3. Collega il client IA al server MCP. Il client avvia il server con `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Non devi installare nulla: il progetto contiene un file `.mcp.json` che registra il server e la skill in `.claude/skills/layerling-mcp-skill`. Apri la cartella di layerling in Claude Code e chiedi, per esempio: «Usa gli strumenti MCP di layerling per elencare gli editor aperti e analizzare la scena».

### Claude Desktop

Claude Desktop non legge i file del progetto. Inserisci il server nella sua configurazione. Come modello, usa `docs/mcp/claude-desktop-config.example.json` nel progetto e sostituisci il percorso dello script con il percorso assoluto sul tuo computer. Poi riavvia Claude Desktop.

### Codex

Copia la skill da `docs/skills/layerling-mcp-skill` nella cartella delle skill di Codex, aggiungi il server alla configurazione di Codex usando `docs/mcp/codex-config.example.toml` e riavvia Codex.

### Antigravity

Google Antigravity (l’app, e `agy` dalla riga di comando) trova da solo la skill nella cartella del progetto, in `.agents/skills/layerling-mcp-skill`. Il server va inserito nella configurazione globale di Antigravity, `~/.gemini/config/mcp_config.json` (nell’app in Customizations › Installed › MCP Servers), usando come modello `docs/mcp/antigravity-config.example.json` con il percorso assoluto dello script sul tuo computer; Antigravity non legge un file del server nella cartella del progetto. Poi apri una nuova conversazione e, se gli strumenti non compaiono, riavvia Antigravity. Da giugno 2026 Gemini CLI non funziona più con gli account Google personali; Antigravity lo sostituisce.

### Grok Build

Grok Build, lo strumento a riga di comando di xAI (`grok`), legge anche il `.mcp.json` del progetto: avvialo nella cartella di layerling e il server è già lì. Altrove aggiungilo con `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, con il percorso completo sul tuo computer. La chat di Grok sul sito, nella sua app o su X non può farlo, perché non può avviare nulla sul tuo computer. Non abbiamo ancora provato Grok Build di persona.

Le istruzioni dettagliate per ciascun client sono nel [README su GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Una copia su NAS o server

Una copia ospitata da te può consentire a un client IA di controllare via rete gli editor aperti. Questa funzione è disattivata per impostazione predefinita, perché chiunque possa controllare il collegamento può leggere e modificare i progetti aperti. Sul server imposta `LAYERLING_MCP_REMOTE` su `true` e `LAYERLING_MCP_TOKEN` su un segreto di almeno 16 caratteri (per l’immagine Docker, inseriscili nella sezione `environment:` del file compose; non serve ricostruire l’immagine). Apri una scheda dell’editor di quella copia e lasciala aperta; poi fornisci al client MCP l’indirizzo e lo stesso token: `LAYERLING_URL=http://nas:3000` e `LAYERLING_MCP_TOKEN=<il token>`.

Solo un client in possesso del token può elencare o controllare gli editor. Le pagine dell’editor non richiedono il token, ma vengono riconosciute solo se raggiunte tramite un indirizzo o un nome utilizzabile esclusivamente nella tua rete (un indirizzo IP, un nome senza punto oppure uno che termina in `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` o `.localhost`). Se usi un dominio reale dietro un proxy inverso, aggiungilo a `LAYERLING_MCP_ALLOWED_HOSTS`. Usa la funzione su una rete di cui ti fidi e attiva HTTPS quando il collegamento esce da quella rete. Il README contiene tutti i dettagli.

## Cosa può fare l’IA

L’IA usa le stesse funzioni che hai a disposizione, attraverso lo stesso percorso dell’editor. Quando layerling aggiunge una funzione, diventa subito disponibile anche un’azione MCP corrispondente. Gli strumenti sono:

| Strumento | Funzione |
| --- | --- |
| `layerling_list_editors` | Elenca le schede degli editor aperte. |
| `layerling_rename_project` | Dà un nome al progetto, come la matita accanto al nome del progetto. |
| `layerling_open_editor` | Apre una nuova scheda dell’editor nel browser predefinito e attende che si colleghi (solo sul tuo computer). |
| `layerling_read_scene` | Legge la scena, la selezione, le unità e le dimensioni esatte di tutti gli oggetti. |
| `layerling_list_objects` | Elenca tutti gli oggetti con dimensioni, posizione, rotazione e ID. |
| `layerling_select_objects` | Seleziona gli oggetti. |
| `layerling_hide_others` | Nasconde tutto tranne la selezione o gli oggetti indicati, in un solo passo di annullamento. |
| `layerling_delete_objects` | Elimina gli oggetti. |
| `layerling_move_object` | sposta un oggetto in un altro punto dell'elenco degli oggetti |
| `layerling_shape_settings` | Fornisce le impostazioni di uno o più tipi di forma, con unità e limiti; l’IA le consulta prima di impostarle |
| `layerling_create_shape` | Crea una forma: cubo, cilindro, testo (anche curvo), filettatura, ingranaggio, corpo da schizzo e tutte le altre forme. Con `wheelCompanion` un pneumatico arriva con il cerchione adatto, oppure un cerchione con il suo pneumatico. |
| `layerling_import_file` | Importa un file come fa la finestra di importazione: un OBJ o 3MF a colori diventa un corpo per colore; un 3MF con più oggetti diventa un corpo per oggetto. Un corpo chiuso solo con tutti i suoi colori insieme diventa un unico corpo dipinto. |
| `layerling_add_font` | Aggiunge un font personalizzato per il testo da un file TrueType, OpenType o WOFF. Il font resta nel browser e il progetto conserva solo le lettere dalla A alla Z, dalla a alla z e le altre che usa. |
| `layerling_list_fonts` | Elenca i font integrati e quelli personalizzati, con ID e nome. |
| `layerling_import_mesh` | Importa nel progetto una mesh di triangoli. |
| `layerling_update_object` | Modifica dimensioni, posizione, colore, nome, tipo pieno o foro e tutte le altre proprietà della forma, compreso il bordo delle lettere di un testo.; la cartella dell'elenco oggetti |
| `layerling_align_objects` | Allinea gli oggetti tra loro. |
| `layerling_scale_objects` | Ridimensiona gli oggetti in percentuale, tutti insieme oppure ciascuno attorno alla propria posizione, oppure a una scala modellistica come 1:87. |
| `layerling_lay_flat` | Appoggia un oggetto sul piano usando una delle sue facce. |
| `layerling_place_on_face` | Appoggia gli oggetti su una faccia di un altro, anche se inclinata, come con il tasto C. |
| `layerling_perforate_face` | Crea un motivo di fori su una faccia piana o intorno alla parete di un cilindro, un tubo o un foro; i fori restano tali e vengono raggruppati con il corpo. |
| `layerling_thread_insert` | Crea il foro per un inserto filettato a caldo (da M2 a M8, 1/4-20 o una misura personalizzata) su una faccia piana o sulla parete esterna di un cilindro o di un tubo, dopo aver verificato che la parete accanto al foro e la profondità dietro siano sufficienti; il foro resta tale e viene raggruppato con il corpo; `spots` ne fa più in una volta, in fila, in cerchio, lungo il bordo, negli angoli o intorno a una parete, e lo stesso su un altro lato |
| `layerling_magnet_pocket` | scava una sede per un magnete tondo (da 2 × 1 a 12 × 3 mm o misura propria) con un pozzetto per la colla più stretto sotto, in una faccia piana o nella parete esterna di un cilindro o tubo, dopo lo stesso controllo, e la stessa sede di fronte nel pezzo che tocca; ognuna resta un foro raggruppato con il suo pezzo; `spots` ne fa più in una volta, come per l'inserto filettato |
| `layerling_drilling_jig` | crea una dima di foratura stampata per una faccia: fori guida nei punti che disponi o nei fori rotondi che la faccia ha già, per viti da M2 a M8, in pollici e per legno o per una punta a scelta, con battute, un perno o un collare che la mettono al posto giusto e, se vuoi, lo spazio per boccole in acciaio; su una parete tonda una sella o un manicotto. Il corpo resta com'è |
| `layerling_sweep_sketch` | Estende una sezione rettangolare o circolare lungo un percorso di punti, creando un corpo esatto; se il percorso è chiuso, crea un anello. |
| `layerling_push_face` | Estende una faccia piana o crea una tasca al suo interno, anche su più facce di uno stesso corpo insieme (`targetFaces`), impostando un margine dal bordo e il raggio degli angoli; la nuova parte è un corpo da schizzo raggruppato con il corpo originale. |
| `layerling_paint` | dipinge parti di un corpo in colori propri per stampare in più colori (Dipingi): riempire una faccia fino agli spigoli vivi, una macchia rotonda, una pennellata lungo un percorso, una fascia orizzontale a un'altezza, un lazo tracciato in una vista piana oppure riempire piccole lacune isolate; cancellare, togliere tutto; salvato con il corpo e scritto in un 3MF come facce dipinte; sostituire ovunque un colore con un altro; levigare i bordi tra i colori e specchiare una pennellata sull'altro lato del corpo |
| `layerling_support_rib` | mette una nervatura di supporto sottile sotto la faccia inferiore di un pezzo stampato inclinato su uno spigolo, con ponti alti un layer (Nervatura di supporto) |
| `layerling_stencil_bridges` | trattiene le parti di una piastra attraversata da un testo che cadrebbero, con ponticelli raggruppati con la piastra, larghi e alti come indicato (Ponticelli per stencil) |
| `layerling_mate_faces` | Accosta una faccia di un oggetto a quella di un altro, facendole combaciare o allineandole a filo, allinea due facce rotonde sullo stesso asse oppure sposta un punto (o fino a tre coppie di punti) su punti di destinazione. |
| `layerling_open_group` | Apre un gruppo per modificare le parti singolarmente, anche se si trova dentro un altro gruppo già aperto. |
| `layerling_close_group` | Chiude il gruppo (con «Fine») oppure annulla l’operazione. |
| `layerling_add_to_group` | mette oggetti sciolti in un gruppo senza aprirlo |
| `layerling_take_out_of_group` | toglie una parte da un gruppo senza aprirlo |
| `layerling_group_objects` | Raggruppa gli oggetti. |
| `layerling_ungroup_objects` | Scioglie i gruppi. |
| `layerling_boolean_cut` | Sottrae i fori dai solidi. |
| `layerling_intersect_objects` | Conserva solo la parte comune agli oggetti (intersezione). |
| `layerling_hull_objects` | Avvolge gli oggetti in un unico corpo convesso, come con la pellicola termoretraibile (involucro). |
| `layerling_blend_objects` | fa scorrere dolcemente gli oggetti l’uno nell’altro, con un riempimento arrotondato (Fondi) |
| `layerling_make_adapter` | crea un adattatore tra due corpi: un nuovo corpo dall’estremità dell’uno all’estremità dell’altro, pieno o con un passaggio (Adattatore) |
| `layerling_cookie_cutter` | crea uno stampino per biscotti dagli oggetti: una parete con tagliente e un bordo attorno al contorno specchiato (Stampino per biscotti); o uno stampino aperto con piastra timbro separata e manico (`stamp: true`) |
| `layerling_flexi_joints` | taglia un corpo piatto in maglie con giunti stampati in posizione che oscillano di lato o si piegano su e giù (Giunti flexi) |
| `layerling_jigsaw_puzzle` | taglia un corpo piatto con qualsiasi contorno in pezzi di puzzle, con i suoi colori e le parti in rilievo, a richiesta con vassoio e numeri sul retro (Puzzle) |
| `layerling_make_lid` | crea un coperchio per un corpo aperto in alto: a incastro, sovrapposto o piatto, con l'accoppiamento scelto e, se vuoi, con magneti (Coperchio) |
| `layerling_make_mold` | crea uno stampo o una matrice da un master: uno stampo in due parti per colare (anche in quattro parti, colato attraverso la giunzione, con foro per stoppino), una cassaforma per silicone, uno stampo a guscio in silicone con il suo guscio, uno stampo con anima per un recipiente, due vaschette per colare le metà di uno stampo, uno stampo in gesso a più pezzi per la colata di barbottina con le casseforme stampate per colarli, uno stampo aperto oppure un timbro e una matrice per fogli; indica che cosa miscelare (Stampo e matrice) |
| `layerling_bar_between_points` | crea una barra tra due punti, un cilindro con un diametro e una lunghezza di cui prosegue oltre ogni punto (Barra lungo una misurazione) |
| `layerling_make_cable_channel` | fa passare un canale rotondo per un cavo attraverso un corpo da un ingresso a un'uscita, trovando da solo il percorso con curve dolci (Canale per cavi) |
| `layerling_loft_sketches` | unisce da 2 a 12 corpi da schizzo in una transizione, diritta da un contorno al successivo o morbida attraverso tutti (Loft tra schizzi) |
| `layerling_separate_parts` | Separa una forma nelle sue parti distinte; un corpo da schizzo viene diviso in un corpo per contorno. |
| `layerling_split_objects` | Taglia a metà solidi o fori con un piano. |
| `layerling_list_edges` | Elenca gli spigoli CAD reali di un oggetto. |
| `layerling_apply_edge_treatment` | Applica smussi o raccordi agli spigoli selezionati. |
| `layerling_change_edge_treatment` | Dà un'altra misura a uno smusso o raccordo esistente; quelli più recenti vengono riapplicati. |
| `layerling_add_moulding` | posa un cornicione, un battiscopa o una cornice lungo gli spigoli scelti, come corpo a sé |
| `layerling_hollow_object` | Svuota un corpo mantenendo pareti di spessore uniforme. |
| `layerling_cut_out` | ritaglia uno o più solidi da un altro perché combacino: le parti restano (`partId` o `partIds`), copie ingrandite del gioco vengono sottratte all'altro corpo; con `keepBoth` (per una sola parte) la parte è una forma di taglio e il corpo viene tagliato in due pezzi sul posto; `removeLoose` rimuove anche i pezzi sciolti rimasti dentro una forma di taglio cava |
| `layerling_punch` | punzona il contorno di un solido, visto lungo x, y o z, da parte a parte in un altro o fino a `depth` mm; il punzone resta e non deve toccarlo; nei tagli passanti `removeLoose` rimuove i nuclei sciolti dentro un contorno cavo |
| `layerling_break_bricks` | rompe un muro di mattoni separati dove un altro corpo lo copre, fino a farne un rudere |
| `layerling_offset_object` | sposta tutte le facce di un corpo per il gioco di un accoppiamento: lo ingrandisce o riduce, o aggiunge la copia ingrandita come foro, o sposta solo i lati |
| `layerling_list_faces` | Elenca le facce di un corpo CAD esatto. |
| `layerling_delete_faces` | Elimina le facce e chiude l’apertura. |
| `layerling_array_objects` | Crea copie in fila, a griglia o disposte in cerchio. |
| `layerling_bundle_objects` | Riunisce gli oggetti in un insieme come con Ctrl+B: si spostano uniti, mantengono colore e tipo e vengono esportati separatamente. |
| `layerling_layer_text` | Trasforma un testo in una serie di strati per la stampa multicolore (lettere, bordi più larghi e piastra senza fori) oppure ricostruisce la serie, con foro per portachiavi, angoli per strato e bordo delle lettere arrotondato o smussato. Se fornisci un elenco di nomi, crea una targhetta per ciascuno; `flush` affonda gli strati in quello inferiore così che tutti i colori finiscano su un'unica faccia piana (true, false o una profondità da 0,2 a 5 mm) |
| `layerling_text_block` | crea un blocco di testo: un testo diventa la prima di più righe, ognuna un testo a sé sotto quella sopra, allineate a sinistra, al centro o a destra, ogni riga uguale o più piccola |
| `layerling_layer_icon` | Trasforma un’icona SVG (il testo del file o un corpo da schizzo estruso) in una targhetta a strati per la stampa multicolore — icona, bordi più larghi e piastra senza fori — oppure la ricrea con una nuova larghezza o nuovi strati. Se specifichi una quantità, riempie la piastra con copie.; `flush` affonda gli strati in quello inferiore così che tutti i colori finiscano su un'unica faccia piana (true, false o una profondità da 0,2 a 5 mm) |
| `layerling_create_qr_code` | Crea un codice QR da un testo o da un indirizzo web, come {{ui:shape.qrCode}} nella raccolta di forme: il solo codice, in rilievo su una piastra oppure inciso, con correzione degli errori, larghezza, altezza e zona libera; può anche creare un foro. Avvisa se un modulo è più piccolo di 0,8 mm. |
| `layerling_create_light_letters` | Crea i pezzi di un'insegna luminosa, come {{ui:shape.lightLetters}} nella libreria delle forme: da un testo in qualsiasi carattere, da un disegno SVG o dal contorno di un corpo, con altezza delle lettere, profondità, coperchio, striscia LED, aperture per il cavo, fori per appenderla e una barra o una piastra; dice quali lettere sono troppo strette per la striscia e da quale altezza in su entra, e ricrea un'insegna quando riceve il suo ID; con `form` "channel" crea invece canali aperti per un tubo LED ed elenca i pezzi da tagliare |
| `layerling_create_tool_insert` | Crea un vassoio con sedi adattate agli attrezzi, come {{ui:shape.toolInsert}} nella libreria delle forme: da una foto degli attrezzi su un foglio di carta (A4, Letter e altri formati, oppure con gli angoli del foglio indicati) o da un disegno SVG, con lo spazio attorno agli attrezzi, la profondità delle sedi, il fondo, gli incavi per le dita, e come blocco per una scatola o un cassetto oppure come contenitore Gridfinity. |
| `layerling_create_sbc_board` | Posiziona una scheda SBC in grandezza reale, come {{ui:shape.sbcBoard}} nella raccolta di forme: 27 schede tra cui Raspberry Pi, Pico, Arduino, ESP32 e BIGTREETECH Pi, con fori e connettori, il gioco attorno ai connettori sul bordo, la posizione e come foro per ritagliare un case |
| `layerling_create_fan` | Posiziona una ventola in grandezza reale, come {{ui:shape.fan}} nella raccolta di forme: 16 ventole radiali e assiali (come la radiale 5015 o l'assiale 30 x 10); ingresso, uscita e fori delle viti possono sporgere per attraversare una parete |
| `layerling_create_stepper_motor` | Posiziona un motore passo-passo in grandezza reale, come {{ui:shape.stepperMotor}} nella raccolta di forme: NEMA 17 con un corpo lungo 20, 34, 40, 48 o 60 mm; collare di centraggio, fori delle viti e connettore possono sporgere per attraversare una parete |
| `layerling_create_linear_rail` | posiziona una guida lineare in scala reale, come {{ui:shape.linearRail}} nella libreria delle forme - MGN9 o MGN12, lunga da 50 a 1500 mm; come foro taglia la sua sede e i fori per le viti |
| `layerling_create_linear_carriage` | posiziona il carrello di una guida simile - MGN9C, MGN9H, MGN12C o MGN12H; con `rail` sta su quella guida e ci scorre sopra |
| `layerling_create_folding_handle` | posiziona una maniglia ribaltabile, come {{ui:shape.foldingHandle}} nella raccolta di forme: stampata già montata con supporti e perni, su una faccia o incassata in una vaschetta sua |
| `layerling_create_french_cleat` | posiziona un French cleat, come {{ui:shape.frenchCleat}} nella libreria di forme: un listello per la parete, uno per l'oggetto o entrambi, con bordo inclinato e fori per viti svasati |
| `layerling_create_energy_chain` | posiziona una catena portacavi, come {{ui:shape.energyChain}} nella libreria di forme: le maglie a spirale stampate in un pezzo, 10 × 15 o 15 × 20, con terminali e sportelli se richiesti |
| `layerling_create_drawer_cabinet` | inserisce una cassettiera, come {{ui:shape.drawerCabinet}} nella libreria di forme: pareti piane che si incastrano e un cassetto adatto, oppure tutto montato da guardare |
| `layerling_reference_image` | aggiunge un'immagine di riferimento da un'immagine, come {{ui:import.referenceImage}}, oppure ne sposta, ruota, calibra (due punti dell'immagine e la loro distanza reale), rende trasparente o blocca una: una guida che non viene mai esportata né stampata; `trace` trasforma la parte scura o chiara in un corpo di schizzo appoggiato sopra; con `paint` dipinge l’immagine sui solidi |
| `layerling_measure_section` | Misura su un piano di sezione tra due punti agganciati al contorno: spessore delle pareti, spazi e accoppiamenti. |
| `layerling_show_overhangs` | Attiva o disattiva la visualizzazione delle sporgenze, ne imposta l’angolo e indica per ogni corpo l’area che richiederebbe supporti. |
| `layerling_estimate_print` | Stima volume, peso e filamento per la selezione o per l’intero progetto: calcola il corpo pieno e fornisce una stima approssimativa con pareti e riempimento, come nella finestra di esportazione. |
| `layerling_check_clearance` | Controlla prima della stampa quali parti si sovrappongono, si toccano o sono più vicine di un gioco minimo, anche le parti separate di un oggetto, e quanto spazio ha di lato un coperchio chiuso |
| `layerling_fit_piece` | ritaglia da due parti il punto in cui una entra nell'altra, come due piccoli pezzi da stampare prima (Crea pezzo di prova) |
| `layerling_printer_play` | legge, imposta o cancella il gioco della stampante ({{ui:workspace.printerPlay}} nelle impostazioni) e mette la prova di accoppiamento che lo misura |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | Controlla prima della stampa cosa andrebbe storto: pareti troppo sottili per l'ugello, parti sospese, poco contatto con il piatto, sporgenze e mesh aperte |
| `layerling_check_layers` | taglia la stampa in strati e elenca strato per strato cosa andrebbe storto: sporgenze, zone senza appoggio, ponti, pareti sottili, piccole isole, un pezzo nel piatto (Analisi di stampa) |
| `layerling_final_check` | l'ultimo passo prima che l'IA dica che un progetto è finito: esegue i tre controlli (gioco, stampa, strati) su ogni oggetto visibile, confronta le misure richieste ed elenca cosa non va, cosa resta da decidere e cosa non è stato controllato |
| `layerling_split_bolt` | divide una vite o una barra filettata per il lungo lungo l’asse e stende le due metà sulla faccia di taglio per la stampa, a scelta con spine di centraggio |
| `layerling_add_reference_points` | Aggiunge punti di riferimento — al centro, agli angoli o nei punti medi degli spigoli degli oggetti, oppure in posizioni precise — a cui si agganciano le forme. |
| `layerling_list_reference_points` | Elenca i punti di riferimento con i rispettivi ID e posizioni. |
| `layerling_remove_reference_points` | Elimina i punti di riferimento indicati tramite ID oppure li elimina tutti. |
| `layerling_add_guide_lines` | aggiunge linee guida tratteggiate parallele agli spigoli della faccia superiore (con scostamento in mm) o tra coordinate esatte |
| `layerling_list_guide_lines` | elenca le linee guida con i rispettivi id ed estremi |
| `layerling_remove_guide_lines` | elimina linee guida per id o tutte insieme |
| `layerling_list_notes` | legge le note dell'utente con il testo, il corpo a cui è fissata ciascuna e se è una richiesta per l'IA |
| `layerling_wait_for_notes` | attende che tu spunti {{ui:note.forAi}} su una nota e passa subito la richiesta |
| `layerling_add_note` | mette una nota sul modello, fissata a un oggetto o libera sul piano |
| `layerling_update_note` | modifica una nota o le risponde; una risposta chiude la richiesta |
| `layerling_remove_notes` | elimina note per id |
| `layerling_inspect_errors` | Mostra l’ultimo messaggio e l’ultimo errore, oltre a tutti i messaggi e gli errori della sessione. |
| `layerling_wrap_around_cylinder` | Avvolge attorno a un cilindro un corpo appoggiato in piano, per esempio un SVG o un testo, verso l’esterno oppure verso l’interno come incisione. Con `ids` avvolge più corpi insieme attorno a un unico asse. |
| `layerling_take_rotation_as_zero` | usa come zero la posizione attuale di una mesh ruotata: il corpo non si muove, i suoi angoli sono 0; un gruppo semplice viene raggruppato di nuovo dove si trova, i suoi pezzi mantengono le misure; con `point` e `normal` di una faccia piana allinea invece il riquadro a quella faccia senza spostare il corpo (anche a 0°) |
| `layerling_texture_surface` | Applica una texture di superficie a un corpo: scanalature, zigrinatura, nido d’ape o bugnature, per una presa migliore o per l’aspetto, e in seguito la modifica o la rimuove. |
| `layerling_simplify_mesh` | Riduce il numero di triangoli di una mesh importata, mantenendo una percentuale o un numero preciso di triangoli. |
| `layerling_make_exact` | Trasforma una mesh importata in un corpo CAD esatto: piani, cilindri, coni, sfere e tori diventano facce vere, così gli spigoli si arrotondano in modo pulito e STEP li porta. |
| `layerling_save_custom_shape` | Salva i corpi come forma personalizzata, sul server o nel browser, per inserirli in altri progetti. |
| `layerling_new_design_from_selection` | Crea un nuovo progetto con solo i corpi selezionati (o `ids`), mantenendo la vista corrente; l'opzione `remove: true` rimuove i corpi copiati dal progetto aperto in un solo passaggio di annullamento dopo il salvataggio. |
| `layerling_list_custom_shapes` | Elenca le forme personalizzate salvate sul server e nel browser. |
| `layerling_insert_custom_shape` | Inserisce una forma personalizzata nel progetto aperto, anche in una posizione x/z specifica. |
| `layerling_delete_custom_shape` | Elimina una forma personalizzata; i corpi già inseriti restano nel progetto. |
| `layerling_show_workplane` | Nasconde o mostra il piano con la griglia, per esempio per fotografare la parte inferiore (modifica solo la vista). |
| `layerling_focus_mode` | attiva e disattiva la modalità concentrazione: nasconde la riga del titolo e il piè di pagina per avere più spazio (solo la cornice dell’editor) |
| `layerling_view_mode` | attiva e disattiva l'anteprima (barre e pannelli via, il piano di lavoro resta) o la presentazione (solo il modello, a schermo intero); salva un giro come video o GIF animata; dà alla presentazione uno sfondo proprio; mostra un testo accanto al modello; allontana le parti in una vista esplosa |
| `layerling_detail_level` | legge o imposta il livello di dettaglio dell'editor o dello schizzo: quanti aiuti vengono disegnati attorno al modello (solo la vista) |
| `layerling_set_section_view` | Apre la vista lungo un piano di sezione per mostrare l’interno; non taglia realmente il pezzo (modifica solo la vista). |
| `layerling_measurements` | mostra o nasconde le misurazioni del metro a nastro e le elenca con le loro lunghezze, e nasconde o mostra le misure attorno alla selezione come [[Q]], e digita una lunghezza per una di esse, che sposta il corpo alla sua estremità come un clic sul numero |
| `layerling_measure_angle` | misura un angolo come il goniometro: al vertice di tre punti, tra due facce piane o di una linea rispetto agli assi, e lo mostra nella vista |
| `layerling_saved_view` | Salva la vista corrente con il tasto 7, 8, 9 o 0 e la richiama in seguito, come con Maiusc+tasto e poi il tasto (modifica solo la vista). Imposta anche la vista di avvio dei nuovi progetti. Con frame ingrandisce o riduce la vista finché gli oggetti indicati, o tutti quelli visibili, la riempiono, come F. |
| `layerling_build_plates` | Elenca, aggiunge, nomina, ordina e toglie i piatti di stampa, sposta oggetti su un piatto e li distribuisce sui piatti, come la barra dei piatti. |
| `layerling_clear_history` | Elimina definitivamente tutti i passaggi annullabili, come il pulsante «Elimina cronologia» nella vista Cronologia; richiede `confirm: true`. |
| `layerling_delete_history_steps` | elimina per sempre singoli stati della cronologia, mai quello attuale, come il cestino accanto a un passaggio nell'elenco della vista cronologia; richiede `steps` e `confirm: true` |
| `layerling_list_backups` | elenca i backup automatici (Versioni precedenti) del progetto aperto, o con `all: true` di tutti i progetti di questo browser |
| `layerling_open_backup` | apre un backup tramite il suo `id` come nuovo progetto, mai legato al file originale |
| `layerling_set_history_view` | Mostra uno stato precedente del progetto, come la vista Cronologia. Il progetto vero e proprio non viene modificato; gli strumenti di modifica rispondono con un errore finché la vista non viene chiusa. |
| `layerling_restore_from_history` | Ripristina nel progetto come copie gli oggetti di uno stato precedente, comprese le parti all’interno dei gruppi, come «Inserisci nel progetto» nella vista Cronologia; l’operazione è un singolo passaggio annullabile. |
| `layerling_export_section_svg` | Restituisce in formato SVG, in scala 1:1, i contorni sul piano di sezione, usando gli stessi corpi dell’esportazione. |
| `layerling_sketch_from_section` | Crea uno schizzo dai contorni su un piano di sezione, appoggiato sulla sezione: aperto nell'editor per modificarlo, oppure costruito subito come corpo di un'altezza data. |
| `layerling_sketch_from_face` | crea uno schizzo dal contorno di un lato piano di un oggetto, fori compresi, appoggiato su quel lato: aperto nell'editor per modificarlo, oppure costruito subito come corpo di un'altezza data. |
| `layerling_sketch_from_outline` | crea uno schizzo dal contorno di oggetti interi visti perpendicolarmente al piano di lavoro attuale, appoggiato su di esso: aperto nell'editor da modificare, o costruito subito come corpo di un'altezza data |
| `layerling_export_drawing` | Crea il disegno tecnico dell’esportazione «2D»: tre viste in scala 1:1 su un foglio ISO, con dimensioni complessive e tabella dei fori circolari, in formato SVG testuale o PDF. |
| `layerling_export_mesh` | Esporta i corpi della finestra di esportazione in formato STL, 3MF, OBJ, STEP, SVG (vista dall’alto, impronta, spigoli visibili o la vista attuale come linee) o DXF per il taglio laser, in un percorso del computer o come base64. Un file esistente viene sostituito solo con `overwrite`. |
| `layerling_save_project` | Salva l’intero progetto modificabile come file `.lyl` in un percorso del computer su cui è in esecuzione il server MCP, senza finestra di dialogo. Un file esistente viene sostituito solo con `overwrite`; il salvataggio avviene tramite un file temporaneo e non modifica la destinazione di [[Ctrl]]+[[S]] nell’editor. |
| `layerling_open_project` | Apre come nuovo progetto un file `.lyl` salvato, da un percorso del computer su cui è in esecuzione il server MCP, come quando apri tu il file. Il nuovo progetto non è collegato al file: per riscrivere le modifiche si usa `layerling_save_project` con lo stesso percorso e `overwrite`. |
| `layerling_list_attachments` | elenca i file allegati al progetto (nome, tipo, dimensione), come li mostra il pannello Attachments |
| `layerling_get_attachment` | legge un file allegato, i suoi byte in base64, come Download nel pannello |
| `layerling_add_attachment` | allega un file dato in base64, con i controlli del pannello; un nome già allegato viene sovrascritto solo con `replace` |
| `layerling_rename_attachment` | dà un altro nome a un file allegato; il contenuto resta |
| `layerling_remove_attachment` | rimuove un file allegato per sempre; richiede `confirm: true` |
| `layerling_set_workplane` | Posiziona il piano di lavoro su un lato di un corpo o lo riporta alla piastra di base, e lo nasconde o lo mostra. |
| `layerling_capture_image` | Acquisisce un’immagine della vista: frontale, dall’alto, laterale, diagonale da un angolo e altre prospettive. |

In questo modo l’IA può controllare il proprio lavoro: crea una forma, acquisisce un’immagine, la esamina e la migliora.

## Un esempio

Puoi chiedere: «Costruisci una scatola cilindrica di 60 mm di diametro e 40 mm di altezza, con pareti spesse 2,5 mm e aperta in cima, più un coperchio piatto con la scritta “Tea” disposta ad arco». L’IA crea i cilindri, svuota quello interno, dispone il testo curvo sul coperchio e alla fine acquisisce alcune immagini per verificare che tutto combaci.

> **Suggerimento:** indica all’IA misure precise e spiega a cosa serve il pezzo («supporto per un’asta da 12 mm, compatibile con Bambu Lab A1»). Potrà così fare scelte più sensate. E segui la costruzione: puoi intervenire in qualsiasi momento, perché l’IA lavora nello stesso editor.
