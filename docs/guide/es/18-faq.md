---
title: Preguntas frecuentes
summary: Respuestas breves a lo que más se pregunta, sobre el guardado, los modelos grandes, los redondeos, la IA y la impresión, cada una con el camino a la explicación completa.
contents: questions
---

Cada respuesta es breve y termina con el lugar de esta guía que lo explica por completo. El cuadro de búsqueda de arriba encuentra una pregunta por cualquiera de sus palabras.

## Guardado y copias de seguridad

### ¿Dónde se guardan mis diseños? ¿Hay una nube?

En el navegador de tu propio ordenador. No hay cuenta ni nube y no se sube nada; cada cambio se guarda solo. Quien tenga layerling en un servidor propio puede además guardar allí los diseños en una carpeta compartida.

Más información: [Dónde se guardan tus diseños](chapter:files-and-saving#donde-se-guardan-tus-disenos)

### Mis diseños han desaparecido. ¿Qué ha pasado?

Los diseños están en un solo navegador de un solo ordenador. Desaparecen si se han borrado los datos que el navegador guardaba de la página, y no aparecen en otro navegador ni en otro ordenador. Chrome lo hace cada vez que se cierran todas sus ventanas, también en la app instalada, si está configurado para borrar los datos de sitios al cerrar; desactívalo en `chrome://settings/content/siteData`. Entonces el tema y los demás ajustes también vuelven a sus valores predeterminados. Safari en Mac, iPhone y iPad borra los datos de una página después de siete días sin visitarla, a menos que layerling esté instalado como aplicación. Si tienes una copia de seguridad, {{ui:dashboard.restoreBackup}} en la página de inicio recupera los diseños, con sus carpetas e imágenes. Si la tarjeta de un diseño sigue ahí pero su contenido ha desaparecido, layerling no lo abre vacío, para que no se guarde nada encima; recupéralo con {{ui:dashboard.restoreBackup}} o {{ui:backups.title}}. Si hay diseños que perdieron su contenido, {{ui:dashboard.backupAll}} los nombra antes de hacer la copia, y la carpeta de copias se queda como está, para no sobrescribir una copia anterior que aún los contiene.

Más información: [Tus diseños, tu copia de seguridad](chapter:files-and-saving#tus-disenos-tu-copia-de-seguridad)

### ¿Cómo hago una copia de seguridad de todo, incluso automáticamente en una carpeta?

{{ui:dashboard.backupAll}} en la página de inicio reúne todos los diseños en un archivo ZIP. Además, layerling conserva por sí solo versiones anteriores de cada diseño, y en Chrome y Edge puede escribir cada una de ellas como archivo .lyl en una carpeta que tú elijas. Las versiones guardadas en el navegador se pierden cuando se pierden los datos del navegador, así que no sustituyen ni al ZIP ni a la carpeta.

Más información: [Versiones anteriores](chapter:files-and-saving#versiones-anteriores)

### ¿Por qué dice el navegador que mi carpeta de copias contiene archivos del sistema?

El mensaje proviene del navegador, no de layerling, y no significa que haya ningún problema con tus archivos. Chrome y Edge no dan acceso a ninguna página web a las propias carpetas Descargas, Documentos ni Escritorio, contengan lo que contengan. Crea una carpeta dentro, por ejemplo «layerling backups» en Descargas, y selecciónala en {{ui:backups.folder}}. Una carpeta en otra unidad o sincronizada con la nube es todavía más segura, porque sobrevive a un fallo del disco.

Más información: [Versiones anteriores](chapter:files-and-saving#versiones-anteriores)

### ¿Cómo hago una copia de seguridad en una carpeta en iPhone o iPad?

En iPhone y iPad, {{ui:dashboard.backupAll}} pasa el archivo ZIP al menú de compartir. Elige allí «Guardar en Archivos» y una carpeta, por ejemplo en el iPad o en iCloud Drive. Si empaquetar tarda más, un toque en {{ui:status.backupShareNow}} en el mensaje abre el menú, porque Safari exige un toque reciente. Si cierras el menú sin guardar, el mensaje ofrece {{ui:status.saveAsDownload}}. Como descarga, Safari pregunta si quieres descargar el archivo «en layerling.com»; quiere decir: desde layerling.com.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#backing-up-and-passing-on)

### Faltan archivos de Dropbox en layerling en un iPad. ¿Qué hago?

layerling solo ve lo que muestra la app Archivos, porque la ventana de archivos de un iPad es la del sistema. Si allí faltan carpetas o archivos aunque la app de Dropbox los muestre, abre Dropbox en el iPad, ve a Account → Settings → Files y elige «Convert all to classic integration». Después abre Archivos y mira Dropbox otra vez.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#backing-up-and-passing-on)

### ¿Qué ZIP de copia de seguridad tengo que guardar?

Cada ZIP de {{ui:dashboard.backupAll}} contiene todos los diseños de este navegador en ese momento, con sus carpetas y tus formas propias, así que el más reciente basta para recuperarlo todo. Los ZIP más antiguos solo hacen falta para un diseño que hayas borrado desde entonces o para un estado anterior de un diseño. Guardar los últimos y uno por mes es más que suficiente.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#backing-up-and-passing-on)

### ¿Cómo llevo un diseño a otro ordenador o navegador?

Guárdalo como archivo .lyl desde la ventana de exportación y abre ese archivo en el otro ordenador desde la página de inicio. Para todos los diseños a la vez, usa {{ui:dashboard.backupAll}} aquí y {{ui:dashboard.restoreBackup}} allí; los diseños que ya estén no se añaden dos veces. Si la copia tiene una versión más reciente de un diseño que ya está, se te pregunta: {{ui:backupDiffers.replace}} o {{ui:backupDiffers.copy}}. Así dos ordenadores siguen iguales: {{ui:dashboard.backupAll}} en uno, {{ui:dashboard.restoreBackup}} en el otro.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir)

### ¿Qué pasa si borro los datos del navegador?

Se eliminan los diseños guardados en ese navegador, y también las versiones anteriores que layerling conservaba allí. Un ZIP de {{ui:dashboard.backupAll}}, tus archivos .lyl y una carpeta de copias de seguridad en tu disco no se tocan. Primero haz la copia de seguridad y después borra.

Más información: [Tus diseños, tu copia de seguridad](chapter:files-and-saving#tus-disenos-tu-copia-de-seguridad)

### Mis ajustes no se mantienen en los diseños nuevos. ¿Qué hago?

Los cambios en la ventana de ajustes se aplican al diseño abierto. Para que cada diseño nuevo, y cada archivo STL o 3MF que abras, empiece con ellos, pulsa {{ui:workspace.makeDefault}} abajo en la ventana de ajustes; el botón muestra entonces {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} en las propiedades de una forma solo guarda el tamaño, los ajustes y el color de ese tipo de forma. Un archivo .lyl trae sus propios ajustes; {{ui:workspace.useMyDefault}} le da a ese diseño los tuyos. En layerling.com el valor por defecto se guarda en el almacenamiento del navegador, así que borrar los datos del navegador, también al cerrarlo, lo elimina.

Más información: [La ventana de ajustes](chapter:view-and-workplane#la-ventana-de-ajustes)

### ¿Cómo reutilizo piezas en otros diseños?

Una pieza que quieras usar en muchos diseños va a {{ui:myShapes.title}}: selecciónala, abre la biblioteca de formas y haz clic en {{ui:myShapes.saveSelection}}. Después la insertas en cualquier diseño con un clic o arrastrándola. Si las piezas seleccionadas deben ser más bien un diseño propio del que partir, usa {{ui:newFromSelection.command}} (o [[Mayús]]/[[Ctrl]]+clic en el botón más); puedes dejar el diseño abierto sin cambios, quitar las piezas copiadas de él o abrir el nuevo diseño de inmediato.

Más información: [Formas personalizadas](chapter:shapes#formas-personalizadas), [Nuevo diseño desde la selección](chapter:shapes#nuevo-diseno-desde-la-seleccion)

### ¿Cómo vuelvo a un estado anterior?

Deshacer retrocede paso a paso. La vista del historial muestra cada paso con un control deslizante sin cambiar el diseño, y puede crear un diseño nuevo a partir de cualquiera de ellos. Para un estado de hace unas horas o de la semana pasada, la lista de versiones anteriores abre una versión antigua como diseño nuevo y deja el actual tal como está.

Más información: [Mirar atrás: la vista del historial](chapter:select-and-arrange#mirar-atras-la-vista-del-historial) y [Versiones anteriores](chapter:files-and-saving#versiones-anteriores)

### ¿Pueden ir el STL y el 3MF directamente a la carpeta de mi proyecto? ¿Y cómo vuelvo a tener una descarga?

En Chrome y Edge, la primera exportación de un diseño pregunta dónde guardar, y las siguientes escriben en ese mismo archivo sin preguntar. El propio diseño (LYL) funciona igual, y [[Ctrl]]+[[S]] vuelve a guardar en su archivo. Firefox y Safari siempre descargan; en los ajustes del navegador puedes hacer que pregunte dónde guardar cada archivo. Si quieres una descarga cada vez, activa en los ajustes {{ui:workspace.stlAsDownload}} para STL y 3MF, y {{ui:workspace.lylAsDownload}} para el diseño.

Más información: [Exportar](chapter:files-and-saving#exportar) y [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir)

### El cuadro de guardado se ha cerrado y no hay ningún archivo. ¿Por qué?

El navegador informa de un cuadro que no ha podido usar igual que de uno que has cancelado, y tampoco se puede escribir un archivo que un antivirus bloquea. Entonces el mensaje de arriba ofrece {{ui:status.saveAsDownload}}, que deja el archivo en tus descargas. Para prescindir del cuadro de forma permanente, activa {{ui:workspace.lylAsDownload}} y {{ui:workspace.stlAsDownload}} en los ajustes.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir)

## Instalación y actualizaciones

### ¿Hay una aplicación para descargar?

layerling se instala desde el navegador: entonces tiene su propio icono y su propia ventana y arranca sin red. No hay ningún instalador para descargar, y tampoco lo habrá para Windows, macOS, iOS, iPadOS, Linux ni ningún otro sistema: la versión del navegador ya funciona en casi todas las plataformas, habría que volver a compilar una versión para cada sistema con cada actualización, cuesta dinero y las aplicaciones para dispositivos Apple solo se pueden compilar en dispositivos Apple. Esas versiones no aportarían ninguna ventaja en rendimiento, seguridad ni en nada más; más bien lo contrario: traerían lastre adicional, porque cada una tendría que incluir su propio servidor web. El original solo está en layerling.com. **No descargues ni ejecutes un instalador de "layerling" para ningún sistema desde ningún otro sitio:** no procede de layerling y puede contener software malicioso. Para estar seguro, obtén layerling siempre solo en layerling.com. Para tener tu propia copia hay un inicio rápido para Windows, uno para Mac y una imagen de Docker.

Más información: [Instalar como aplicación](chapter:offline-and-install#instalar-como-aplicacion) y [Alojarlo tú mismo](chapter:offline-and-install#alojarlo-tu-mismo)

### ¿Funciona layerling sin internet?

Sí, después de la primera visita arranca sin red, mejor si está instalado como aplicación: en cuanto se guarda en segundo plano la copia sin conexión, el núcleo CAD también queda guardado en tu ordenador. Solo se descargan cuando hacen falta los juegos de caracteres japoneses y chinos y las imágenes de la guía. De los idiomas de la interfaz, la copia sin conexión contiene el inglés y los que usas aquí; elige otro una vez mientras tengas conexión y también funcionará sin ella.

Más información: [Instalar como aplicación](chapter:offline-and-install#instalar-como-aplicacion)

### ¿Cómo consigo una actualización?

Llega sola. Una página abierta detecta una versión nueva y muestra una tarjeta con las novedades; {{ui:newVersion.reload}} guarda primero el diseño abierto y después carga la versión nueva. La página de inicio también indica si hay una versión más reciente.

Más información: [Actualizaciones](chapter:offline-and-install#actualizaciones)

### ¿Cómo ejecuto layerling en mi propio ordenador o servidor?

Hay un inicio rápido de una sola línea para Windows y Mac, una imagen Docker lista (`henmedia/layerling` en Docker Hub y `ghcr.io/henmedia/layerling` para amd64 y arm64) y una exportación estática para cualquier servidor web. La exportación estática debe servirse en la raíz de una dirección (no en una subcarpeta ni abierta directamente desde el disco); con una carpeta `store` con permisos de escritura y PHP también ofrece almacenamiento compartido. Con Docker o Node, `LAYERLING_SHARED_PROJECTS_DIR` activa el almacenamiento compartido en el servidor, y una copia local además incluye el puente MCP para herramientas de IA.

Más información: [Alojarlo tú mismo](chapter:offline-and-install#alojarlo-tu-mismo)

### Mi propia copia se detiene con «JavaScript heap out of memory». ¿Y ahora qué?

El pequeño servidor de tu ordenador se quedó sin memoria mientras preparaba layerling. Ocurría en ordenadores con unos 8 GB de memoria; las versiones más recientes necesitan mucha menos. Cierra la ventana «layerling server» e inicia layerling con el acceso directo «Start layerling»: primero descarga la actualización. Si descargaste layerling como archivo ZIP, descarga el actual. Hasta que tu copia vuelva a funcionar, puedes usar layerling.com, que no necesita ningún servidor en tu ordenador. Los diseños de tu propia copia no aparecen allí, porque el navegador los guarda por separado para cada dirección; no se han perdido.

Más información: [Alojarlo tú mismo](chapter:offline-and-install#alojarlo-tu-mismo)

### ¿Qué navegadores y tabletas funcionan?

Chrome, Edge, Firefox y Safari, en un ordenador, una tableta o un teléfono; la vista 3D necesita WebGL. Algunas cosas solo las pueden hacer Chrome y Edge: escribir en tus propios archivos y carpetas, la carpeta de copias de seguridad y abrir archivos .lyl con un doble clic. En una tableta, un dedo hace lo mismo que el botón izquierdo del ratón. Brave también puede escribir en tus archivos y en la carpeta de copias si abres `brave://flags`, pones **File System Access API** en Enabled y reinicias Brave; ahí viene desactivado de entrada. En una tableta, una pulsación larga abre el menú contextual con {{ui:contextMenu.selectMultiple}}, dos dedos hacen zoom y desplazan la vista, y {{ui:camera.touchRotate}} junto con el botón de manejadores táctiles en la barra de vista evitan movimientos accidentales; un Apple Pencil o S Pen ofrece mayor precisión que el dedo. En iPad o iPhone, instala layerling mediante Compartir → «Añadir a pantalla de inicio» para que la regla de siete días de Safari no borre tus diseños.

Más información: [Dedos y lápiz](chapter:tablet-and-touch#dedos-y-lapiz)

### ¿Por qué mi barra de vista está en dos columnas?

Porque la vista 3D no es lo bastante alta para una sola columna; en dos, ningún botón queda bajo el borde inferior. Los controles más grandes ({{ui:workspace.toolbarSize}}) necesitan más altura: en una columna la barra pide una ventana del navegador de unos 1030 px de alto con controles medianos y unos 1430 px con grandes. Con {{ui:workspace.measureBar}} activado, la barra tiene tres botones menos y queda en una columna ya desde unos 920 px (medianos) o 1270 px (grandes).

Más información: [La barra de vista](chapter:view-and-workplane#the-view-bar)

### Mi ratón 3D no se detecta o gira al revés. ¿Qué puedo hacer?

En Chrome o Edge, abre los ajustes, haz clic dentro de {{ui:workspace.controls}} en {{ui:workspace.spaceMouseConnect}} y elige el dispositivo; solo hace falta una vez. A algunos ratones 3D el navegador también los encuentra como un mando de juego: layerling usa entonces el ratón en cuanto mueves la tapa, sin ese clic. Una dirección que va al revés se marca debajo del botón; cada una de las dos formas guarda sus marcas por separado. Los botones adicionales del ratón no se usan. En Firefox y Safari, o con 3DxWare, el controlador de 3Dconnexion, marca en su lugar {{ui:workspace.spaceMouse3dx}}: 3DxWare mueve entonces la vista en cualquier navegador, y los botones del ratón pueden ejecutar comandos de layerling, asignados en los ajustes de 3DxWare. La vista se mantiene siempre horizontal, por lo que inclinar la tapa hacia la izquierda o la derecha no la mueve.

Más información: [Moverse por la escena](chapter:view-and-workplane#moving-around)

### Al mover la vista, mi diseño se cierra y aparece la página de inicio. ¿Por qué?

Un ratón con rueda basculante puede enviar «Atrás» al navegador si pulsas la rueda un poco de lado. Mientras mantienes pulsado el botón central, layerling ignora Atrás. Si una inclinación o un botón lateral aún te saca, abre los ajustes y en {{ui:workspace.controls}} desactiva {{ui:workspace.browserBackLeaves}}.

Más información: [Moverse por la escena](chapter:view-and-workplane#moving-around)

### Al hacer clic en Superior en el cubo de vista, todo mi diseño gira. ¿Por qué?

Superior siempre gira la vista para que el frente de la placa quede abajo. Si antes mirabas desde atrás o desde un lado, el diseño da la vuelta para llegar ahí. Para que la vista se quede girada como está, abre los ajustes y en {{ui:workspace.appearance}} activa {{ui:workspace.viewCubeKeepsTurn}}: Superior e Inferior, y las teclas [[5]] y [[6]], miran entonces recto hacia abajo o hacia arriba y mantienen el giro, redondeado al cuarto de vuelta más cercano.

Más información: [Aspecto: la vista](chapter:view-and-workplane#appearance-the-view)

### Al hacer clic en una cara del cubo de vista la vista queda bloqueada. ¿Cómo la giro libremente?

Con {{ui:workspace.viewCubeLocksSideView}} activado (por defecto está desactivado), un clic en una cara del cubo de vista o las teclas [[1]] a [[6]] mantienen la vista plana en ese lado hasta que la sueltas con [[Esc]], el candado del cubo o la misma cara otra vez. Si prefieres girar la vista libremente de inmediato, abre los ajustes y bajo {{ui:workspace.appearance}} desactiva {{ui:workspace.viewCubeLocksSideView}}. Vale para todos los diseños de este navegador.

Más información: [Aspecto: la vista](chapter:view-and-workplane#appearance-the-view)

### ¿Por qué parpadean dos caras enrasadas o cómo veo si dos caras están enrasadas?

Abre los ajustes y busca {{ui:workspace.flushFaces}} en {{ui:workspace.appearance}}. De forma predeterminada está en {{ui:workspace.flushFacesHatch}}, que evita el parpadeo de las caras enrasadas y resalta con un rayado diagonal tranquilo las caras planas superpuestas de los cuerpos seleccionados frente a todos los demás cuerpos visibles (se omiten las mallas muy finas de más de 20.000 triángulos). Elige {{ui:workspace.flushFacesCalm}} si prefieres una vista estable sin ninguna marca, o {{ui:workspace.flushFacesFlicker}} para recuperar el parpadeo anterior (que varía según la tarjeta gráfica y el navegador).

Más información: [Aspecto: flechas de ejes y líneas de arista](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Las cotas o los tiradores tapan mi pieza pequeña. ¿Cómo los oculto?

[[Q]] oculta las medidas y [[Mayús+Q]] los tiradores alrededor de la selección; la misma tecla los devuelve. Las flechas y el arrastre siguen funcionando, y si mantienes [[V]] se ve todo un momento. Para quitar más cosas, como la cuadrícula o las líneas guía, usa {{ui:detail.title}} en la barra de vista.

Más información: [Nivel de detalle](chapter:view-and-workplane#nivel-de-detalle)

### ¿Cómo muevo una forma en vertical hacia arriba o hacia abajo con las teclas de flecha?

Selecciona la forma y pulsa [[Ctrl]]+[[↑]] o [[Ctrl]]+[[↓]] ([[Cmd]] en Mac) para subirla o bajarla, independientemente de la vista. En la placa base es recto hacia arriba y hacia abajo; en un plano de trabajo que hayas colocado, se mueve en ángulo recto respecto a ese plano. Sin [[Ctrl]], las teclas de flecha mueven la forma sobre el plano de trabajo y siguen la vista: [[↑]] siempre la aleja de ti. Vista desde arriba (cubo de vista arriba a la izquierda, «Superior»), coinciden exactamente con las direcciones de la pantalla.

Más información: [Mover con el teclado](chapter:shapes#mover-con-el-teclado)

### ¿Puedo mover los paneles de herramientas o los menús a un segundo monitor?

No. Como layerling funciona en el navegador y no como una aplicación de escritorio nativa, los navegadores no permiten arrastrar paneles fuera de la ventana del navegador hacia otra pantalla y restringen las ventanas emergentes o separadas porque suelen usarse de forma abusiva, además de que cada navegador las gestiona de manera distinta. Llevar los menús interactivos a ventanas aparte también impediría arrastrar formas al plano de trabajo, quitaría el foco del teclado a los atajos y generaría errores propios de cada navegador. Para trabajar con dos monitores, usa {{ui:camera.secondView}} en la barra de vista para abrir una segunda vista 3D del diseño en su propia ventana; dentro de la ventana principal puedes mover o plegar los paneles libremente para dejar espacio al plano de trabajo.

Más información: [Una segunda vista en su propia ventana](chapter:view-and-workplane#una-segunda-vista-en-su-propia-ventana)

## IA

### ¿Cuál es la forma más fácil de configurar una IA?

Dale a una IA que pueda trabajar en tu ordenador la dirección `https://github.com/henmedia/layerling` y pídele que instale y configure para ti layerling con su servidor MCP. Necesita un programa como la pestaña Code de la aplicación de Claude, Claude Code, Codex, Antigravity o Grok Build. Para Windows y Mac, la guía tiene además los pasos uno por uno.

Más información: [Paso a paso para principiantes](chapter:ai-with-mcp#paso-a-paso-para-principiantes)

### ¿Por qué la IA no puede conectar con layerling.com?

El puente entre la IA y el editor solo existe en una copia de layerling que se ejecute en tu propio ordenador. En layerling.com está siempre desactivado, y un chat en el navegador no puede instalar nada. Así que la IA necesita un layerling arrancado en local y un programa que hable MCP.

Más información: [Configuración](chapter:ai-with-mcp#configuracion)

### ¿La aplicación instalada es una copia local?

No, si la instalaste desde layerling.com: sigue siendo layerling.com en una ventana propia, aunque también arranque sin internet. En una copia local se ejecuta en tu ordenador un pequeño servidor, y a través de él la IA habla con el editor mediante MCP; la aplicación web no tiene ese servidor. Tras el inicio rápido, tu propia copia funciona en `http://127.0.0.1:3000/`.

Más información: [Configuración](chapter:ai-with-mcp#configuracion)

### ¿Qué IA sirve y cuánto cuesta?

Cualquier programa que hable MCP; la guía describe Claude, Codex, Antigravity y Grok Build. Un chat en una web o en una app del móvil no llega a layerling, porque no puede iniciar nada en tu ordenador. layerling no cuesta nada. Lo que cueste la IA depende de su proveedor: la pestaña Code de la aplicación de Claude, por ejemplo, forma parte de los planes de pago de Claude.

Más información: [Configuración](chapter:ai-with-mcp#configuracion)

### Gemini CLI ya no funciona: ¿y ahora qué?

Desde junio de 2026, Google ya no deja usar Gemini CLI con cuentas personales. Usa en su lugar Google Antigravity, la aplicación o su herramienta de línea de comandos `agy`: encuentra por sí solo la skill de layerling en la carpeta del proyecto, y el servidor MCP va en su configuración global.

Más información: [Antigravity](chapter:ai-with-mcp#antigravity)

### ¿Cómo se actualiza mi propia copia?

Si la inicias con el acceso directo "Start layerling", descarga la versión más reciente cada vez que arranca, incluido el servidor MCP. Si se inició de otra forma, por ejemplo la IA con `npm run dev`, se queda como está: a partir de entonces inicíala con el acceso directo, o pide a la IA que actualice layerling (`git pull` y `npm install`) y lo vuelva a iniciar. Después reinicia también el cliente de IA para que vea las herramientas nuevas. Mientras layerling sigue en marcha, el acceso directo solo lo vuelve a abrir: cierra primero la ventana "layerling server". La ventana que abre el acceso directo dice si se actualizó o por qué se saltó la actualización, por ejemplo porque se cambiaron archivos de la carpeta. Si quieres conservar la versión y no actualizar, crea en la carpeta de layerling un archivo vacío llamado no-update.txt; bórralo para volver a recibir actualizaciones. No necesitas el zip de las notas de la versión.

Más información: [Configuración](chapter:ai-with-mcp#configuracion)

### ¿Qué datos llegan al proveedor de la IA?

Lo que la IA lee: los objetos del diseño abierto y las imágenes de la vista que toma. Eso llega al proveedor de tu programa de IA como cualquier otra cosa que escribas en él. El puente se ejecuta en tu ordenador, y sin una IA no sale nada de él.

Más información: [Lo que puede hacer la IA](chapter:ai-with-mcp#lo-que-puede-hacer-la-ia)

## Memoria, velocidad e historial

### ¿Por qué layerling va lento con mi STL?

Un STL es una malla de triángulos, y una muy grande hace que el editor vaya más lento, ocupa mucha memoria y hace que el guardado sea lento. layerling lo avisa después de la importación a partir de 400 000 triángulos en una malla, o de un millón en todo el diseño. Simplifica primero la malla, importa solo las partes que necesites o construye la pieza con las formas propias de layerling.

Más información: [Mallas grandes](chapter:files-and-saving#mallas-grandes)

### ¿Por qué las texturas de superficie tardan mucho o ralentizan mi diseño?

{{ui:inspector.surfaceTexture}} subdivide el cuerpo en una malla densa de triángulos (hasta 600 000 triángulos), y cada paso de deshacer guarda una copia de esa malla en memoria. Aplica la textura solo en las caras visibles con {{ui:inspector.surfaceFacesPick}} (las demás conservan pocos triángulos), usa un {{ui:inspector.surfaceSpacing}} mayor o un {{ui:inspector.surfaceDetail}} menor, y aplícala al final después de cortar y redondear. Para mantener fluida la vista 3D, activa {{ui:workspace.fastMode}} en los ajustes.

Más información: [Una textura de superficie](chapter:shapes#una-textura-de-superficie)

### ¿Por qué faltan pasos en mi historial?

Hay dos cosas que lo acortan. El ajuste {{ui:workspace.savedHistory}} conserva 100 pasos por diseño si no lo cambias, y los más antiguos se descartan. Y cuando un diseño es demasiado grande para guardarse con todo su historial, layerling lo guarda con la mitad de los pasos, después otra vez con la mitad, y te avisa. El diseño en sí se guarda siempre completo.

Más información: [Historial guardado](chapter:view-and-workplane#historial-guardado)

### ¿Qué hago cuando el almacenamiento del navegador está lleno?

No cierres ni recargues la pestaña: tus últimos cambios solo están ahí. Primero guarda una copia exportando como .lyl. El aviso rojo del editor tiene para ello el botón {{ui:notice.designNotSavedSaveCopy}}: descarga el diseño tal como está ahora, sin su historial, y funciona aunque el almacenamiento esté lleno. Después haz sitio: elimina pasos en la vista del historial, quita los diseños que ya no necesites, o haz una copia de seguridad de ellos y elimínalos.

Más información: [Tus diseños, tu copia de seguridad](chapter:files-and-saving#tus-disenos-tu-copia-de-seguridad)

### El diseño no se guarda, aunque el almacenamiento está casi vacío. ¿Y ahora qué?

A menudo el navegador está configurado para borrar los datos de sitios al cerrar: entonces solo da a layerling.com unos 300 MB aunque indique mucho más espacio libre, rechaza guardar en cuanto se llena y también puede borrar tus diseños al cerrar todas las ventanas. Pon primero tus diseños a salvo: este exportando como .lyl, los demás con {{ui:dashboard.backupAll}} en la página de inicio. Después permite a los sitios guardar datos en tu dispositivo (en Chrome en `chrome://settings/content/siteData`; esto incluye la app instalada). Solo si esa no era la causa, elimina los datos del sitio layerling.com en la configuración del navegador (en Chrome en `chrome://settings/content/all`), abre layerling de nuevo y recupéralo todo con {{ui:dashboard.restoreBackup}}. Si el mensaje vuelve, comprueba cuánto espacio libre queda en el disco. El aviso rojo se puede plegar a una tira pequeña con la flecha de arriba a la derecha y mover desde su barra de título.

Más información: [Tus diseños, tu copia de seguridad](chapter:files-and-saving#tus-disenos-tu-copia-de-seguridad)

### ¿Qué tamaño puede tener un diseño?

No hay un único número; depende de dónde se guarde el diseño. En el navegador, el límite lo pone el navegador, no layerling: Chrome y Edge dejan a un sitio usar hasta el 60 % del disco, normalmente muchos gigabytes para todos tus diseños juntos. Un diseño, como .lyl o guardado de una pieza, puede ocupar hasta 512 MB comprimido y 1 GB descomprimido, y una malla importada hasta unos 3,3 millones de triángulos. Con almacenamiento en tu propio servidor, también 512 MB por diseño. Lo que más agranda un diseño suele ser su historial, porque cada paso guarda sus mallas. La pequeña barra de abajo, en el centro de la ventana, muestra lo cerca que está tu diseño: se llena del verde al rojo pasando por el amarillo y el naranja; al señalarla muestra el tamaño del historial y lo lleno que está el almacenamiento del navegador, y un clic abre los pasos del historial con su tamaño.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir)

### Mi diseño es demasiado grande para guardarlo. ¿Y ahora qué?

Su historial y sus mallas ocupan juntos demasiado espacio. El límite es de 64 MB para los datos del proyecto como texto plano, antes de empaquetarlo; no es el tamaño del archivo en el disco, que puede llegar hasta 512 MB empaquetado. El texto tiene que leerse en la pestaña del navegador de una sola vez y convertirse en objetos, lo que ocupa en memoria varias veces su tamaño, y una pestaña solo recibe unos pocos GB por mucha RAM que tenga el ordenador. layerling ya lo ha intentado con menos pasos del historial antes de avisarte. Borra el historial en la vista del historial, simplifica las mallas importadas más pesadas o guarda un .lyl solo con el estado actual. El aviso rojo del editor tiene el botón {{ui:historyView.delete}}, así que no hace falta abrir la vista del historial para ello. Si el mensaje dice que un objeto es demasiado grande, una sola malla o un archivo importado supera lo que cabe en un archivo de proyecto: entonces el historial no es el obstáculo, y solo ayuda simplificar esa malla o quitar el objeto.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir) y [Simplificar una malla importada](chapter:files-and-saving#simplificar-una-malla-importada)

### El navegador se ha quedado sin memoria. ¿Qué ayuda?

Esto pasa con mallas de millones de triángulos, en las que un solo paso necesita más memoria de la que recibe una pestaña del navegador. Reduce los triángulos de las mallas importadas con {{ui:editor.tool.simplify}}, cierra otras pestañas y vuelve a intentarlo. Si ocurre al guardar, un historial más corto también ayuda. El aviso rojo del editor ofrece {{ui:historyView.delete}} para ello.

Más información: [Mallas grandes](chapter:files-and-saving#mallas-grandes)

### Un diseño se abre muy despacio o no se abre. ¿Qué puedo hacer?

Casi siempre es que su historial de pasos para deshacer ha crecido mucho. {{ui:dashboard.openWithoutHistory}}, en el menú del diseño en la página de inicio, lee solo el estado actual; elimina para siempre los pasos anteriores, así que haz antes una copia de seguridad del diseño si quieres conservarlos. Una versión anterior de las copias de seguridad se abre como diseño nuevo.

Más información: [Hacer copias de seguridad y compartir](chapter:files-and-saving#hacer-copias-de-seguridad-y-compartir)

### layerling va a tirones. ¿Qué ajustes ayudan?

{{ui:workspace.fastMode}}, en los ajustes, desactiva las sombras, las líneas de arista de todos los cuerpos y la inercia de la cámara, y dibuja la vista solo con la resolución de la pantalla. Comprueba que el navegador usa la tarjeta gráfica: en `chrome://gpu` o `edge://gpu` debería poner "Hardware accelerated" junto a WebGL. La otra causa habitual son las mallas importadas grandes.

Más información: [Cuando layerling va lento](chapter:view-and-workplane#cuando-layerling-va-lento)

### El editor se queda parado o calcula durante mucho tiempo. ¿Espero o recargo?

Primero espera. Los cortes, los grupos y el trabajo con aristas se calculan en segundo plano, y mientras tanto se muestra {{ui:status.computing}}; las tareas largas, como el vaciado, se detienen solas con un mensaje y no cambian nada. Si ha habido que reiniciar el núcleo CAD, el mensaje lo dice y no hace falta recargar. Recargar es seguro, porque cada cambio se guarda solo, con una excepción: mientras se muestre el aviso rojo {{ui:notice.designNotSavedTitle}}, exporta antes un .lyl.

Más información: [Cuando layerling va lento](chapter:view-and-workplane#cuando-layerling-va-lento)

### layerling dice que no se ha podido cargar una parte. ¿Y ahora qué?

Un archivo del programa no ha llegado, o su copia en tu ordenador está dañada. Tus diseños guardados no se ven afectados. Con conexión a internet, vuelve a la página de inicio y abre el diseño otra vez: layerling descarga entonces por sí mismo el archivo dañado desde el servidor. Si el mensaje sigue ahí, cierra layerling por completo y ábrelo de nuevo unos minutos después. No borres los datos del navegador por esto: también se eliminarían tus diseños.

Más información: [Actualizaciones](chapter:offline-and-install#actualizaciones)

### La vista 3D se queda vacía, o un mensaje dice que no ha podido iniciarse. ¿Y ahora qué?

El navegador no ha podido iniciar WebGL, que es lo que dibuja la vista 3D. La causa está en el navegador o en el controlador gráfico, no en tu diseño, y tus diseños guardados no se eliminan. Cierra otras pestañas con contenido 3D y reinicia el navegador, activa la aceleración por hardware, permite WebGL si un ajuste de privacidad o una extensión lo bloquea, y actualiza el navegador y el controlador gráfico. Probar con otro navegador es una comprobación rápida.

Más información: [Cuando layerling va lento](chapter:view-and-workplane#cuando-layerling-va-lento)

## Modelos importados

### Vengo de otro programa CAD: ¿qué formatos puedo importar y qué se conserva?

Importa STEP siempre que tu programa CAD lo exporte: STEP trae geometría CAD exacta (redondeos, chaflanes y caras curvas funcionan directamente), nombres de piezas, colores y ensamblajes como conjuntos anidados. STL, OBJ y 3MF llegan como mallas de triángulos (3MF y OBJ con su `.mtl` o ZIP conservan los colores, y las caras pintadas en el laminador mantienen su pintura); usa {{ui:editor.tool.makeExact}} en mallas técnicas para reconstruir caras exactas. Para contornos 2D, DXF importa formas cerradas de 4 mm de altura con agujeros separados y arcos reales, SVG entra como un cuerpo de boceto editable de 4 mm y las imágenes PNG/JPG se trazan en bocetos.

Más información: [Importar](chapter:files-and-saving#importar)

### «Simplificar malla» o «Hacer exacto»: ¿cuál elijo?

{{ui:editor.tool.simplify}} conserva una parte de los triángulos, así que un modelo pesado se vuelve más ligero; sigue siendo una malla. {{ui:editor.tool.makeExact}} reconstruye un modelo formado por planos, cilindros, conos y esferas como un cuerpo CAD de verdad, de modo que los redondeos y chaflanes siguen aristas limpias y una exportación STEP lleva caras reales. Admite hasta 400 000 triángulos; una figura o un escaneado se quedan como malla. Para una pieza técnica grande: primero simplifica, con {{ui:simplify.keepEdges}} activado, y después hazla exacta.

Más información: [Simplificar una malla importada](chapter:files-and-saving#simplificar-una-malla-importada) y [Hacer exacta una malla importada](chapter:files-and-saving#hacer-exacta-una-malla-importada)

### Mi malla tiene demasiados triángulos para cortarla. ¿Es un límite fijo?

No. Los 250.000 triángulos son solo el valor predeterminado para cortar mallas importadas, para que los ordenadores más lentos no se bloqueen. Guarda tu diseño y pulsa en el mensaje el botón que sube el límite; después de agrupar, vuelve a agrupar enseguida. También puedes ajustar {{ui:workspace.booleanTriangleLimit}} tú mismo, en los ajustes, en {{ui:workspace.appearance}}, hasta 5 millones. En un ordenador rápido, un agujero en una malla de 600.000 triángulos tarda unos segundos; con 2 millones pueden ser 20 segundos o más y varios GB de memoria. Si es demasiado para tu ordenador, reduce antes la malla con {{ui:editor.tool.simplify}}.

A menudo no hace falta agrupar: un orificio que dejas sin agrupar se resta de cada cuerpo por separado al exportar. Es más rápido, y un modelo de varios colores, como una litofanía, conserva sus capas de color, que al agrupar se unirían en un solo cuerpo. Si la exportación sigue tardando mucho y los cuerpos solo se tocan, marca {{ui:export.keepOverlaps}} en la ventana de exportación.

Más información: [Simplificar una malla importada](chapter:files-and-saving#simplificar-una-malla-importada)

### ¿Por qué falla un corte, o por qué mi malla «no es estanca»?

Un cuerpo solo se puede cortar si su superficie está cerrada. Si una malla importada tiene huecos, layerling nombra la pieza y el número de aristas abiertas y la deja fuera. Los agujeros pequeños los cierra él mismo; los más grandes hay que repararlos en el programa del que procede el modelo o en una herramienta de reparación de mallas. La comprobación de impresión muestra qué cuerpo está abierto.

Más información: [Comprobar la impresión](chapter:printing#comprobar-la-impresion)

### ¿Cómo importo bien un SVG?

Un SVG entra como cuerpo de boceto, de 4 mm de alto, y sus puntos se pueden cambiar en el modo de boceto. Escribe la anchura en milímetros en la ventana de importación antes de importar; sin un número, conserva su propio tamaño. Un contorno que se cruza consigo mismo entra con un hueco donde se solapa, como el centro de una estrella de cinco puntas dibujada de un solo trazo; una forma que no se puede convertir en un sólido se deja fuera y se cuenta. En ese caso, une las partes y cierra los contornos en el programa de dibujo y vuelve a importar. Si los contornos no se pueden construir como un cuerpo exacto, el SVG entra como malla y el editor lo dice: una malla no tiene ajustes de relleno ni {{ui:nameTag.makeLayers}}. Convierte antes el texto en trazados en el programa de dibujo: las letras que siguen siendo texto no se leen.

Más información: [Importar](chapter:files-and-saving#importar)

### ¿Cómo obtengo el contorno o la silueta de un SVG de varios colores?

Un SVG de varios colores entra como un cuerpo por color, así que su relleno no se puede ajustar para todos a la vez. Selecciona todas sus partes y haz clic en {{ui:camera.sketchFromOutline}} en la barra de vista: su contorno conjunto visto desde arriba se convierte en un boceto nuevo, y {{ui:sketch.finishSketch}} lo convierte en un cuerpo. En sus propiedades, {{ui:prop.sketchSilhouette}} deja fuera los agujeros y {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} lo convierte en una línea exterior. Las partes de color se quedan como están.

Más información: [Relleno y silueta](chapter:sketches#fill-and-silhouette)

### ¿Cómo hago macizo un modelo importado hueco?

Un modelo exportado con pared e interior vacío consta de dos superficies: la cáscara exterior y la interior. Forman un solo cuerpo, así que {{ui:inspector.separateParts}} no las separa. Pon dentro del modelo una forma simple, como una caja o una esfera, que cubra todo el interior vacío sin sobresalir de la pared, selecciona ambos y haz clic en {{ui:editor.tool.group}}: el modelo queda entonces macizo.

Más información: [Agrupar](chapter:solids-and-holes#agrupar)

### ¿Puedo suavizar una malla o mover puntos sueltos?

No. layerling está hecho para cuerpos exactos, por eso no hay ninguna herramienta para suavizar o esculpir una superficie ni para arrastrar puntos sueltos. Suaviza un escaneo o una figura en MeshLab o Blender antes de importarlo. Aun así, aquí puedes reparar una zona de una pieza: {{ui:editor.tool.deleteFace}} quita un bulto o un redondeo de un cuerpo con caras exactas, {{ui:faceTool.title}} empuja una cara plana hacia fuera o hacia dentro, y {{ui:editor.tool.hull}} sobre dos cajas pequeñas, una a cada lado de un escalón, rellena el escalón. Lo que sobresale se corta con una forma puesta en {{ui:inspector.hole}}.

Más información: [Eliminar caras](chapter:edges-and-hollowing#eliminar-caras) y [Empujar una cara hacia fuera o hacia dentro](chapter:select-and-arrange#empujar-una-cara-hacia-fuera-o-hacia-dentro)

## Redondeos y chaflanes

### ¿Cómo redondeo las esquinas de una caja o una placa?

Para una pieza nueva, toma {{ui:shape.roundedBox}} de {{ui:library.section.basic}}, o una {{ui:shape.box}}, que pasa a serlo en cuanto la redondeas. {{ui:prop.cornerFillet}} en sus propiedades, o el punto sobre el modelo, fija el radio de las cuatro esquinas verticales, y siguen redondas cuando cambias el tamaño. {{ui:prop.topBottomFillet}} redondea también las aristas de arriba y de abajo; déjalo en 0 para una placa plana. En un cuerpo que ya existe, selecciónalo, haz clic en {{ui:editor.tool.fillet}}, luego en {{ui:edge.verticalEdges}}, ajusta el tamaño y haz clic en {{ui:edge.apply}}.

Más información: [Achaflanar y redondear aristas](chapter:edges-and-hollowing#achaflanar-y-redondear-aristas)

### ¿Por qué no se puede aplicar un redondeo?

Casi siempre es demasiado grande para ese sitio: invadiría las caras vecinas, o la arista se curva más de lo que permite el radio. A menudo basta con uno o dos milímetros menos, y en los ángulos agudos un redondeo necesita más espacio del que su radio hace pensar. Si las aristas no se pueden redondear juntas, coge menos a la vez; la arista que estorba se dibuja en rojo. {{ui:edge.findLargest}} busca el tamaño por ti.

Para las aristas exteriores hay además un rodeo: crea una forma sencilla con el mismo contorno y las mismas medidas, como una caja o una cápsula, achaflánala o redondéala, colócala exactamente sobre tu pieza, selecciona ambas y haz clic en {{ui:editor.tool.intersect}}. Solo queda lo que ambas comparten, así tu pieza recibe las mismas aristas. De este modo solo se puede quitar material.

Más información: [Achaflanar y redondear aristas](chapter:edges-and-hollowing#achaflanar-y-redondear-aristas)

### ¿Por qué han desaparecido mis redondeos después de cambiar el boceto?

Si cambias el boceto con {{ui:inspector.editSketch}}, el cuerpo se construye de nuevo y tiene aristas nuevas. layerling vuelve a poner los redondeos y chaflanes en las aristas que están donde estaban las antiguas, siempre que el cuerpo tenga tantas aristas como antes. Con una esquina más o menos se dejan fuera, y el mensaje dice cuántos. Deshacer lo recupera todo.

Más información: [Convertirlo en un cuerpo](chapter:sketches#convertirlo-en-un-cuerpo)

### ¿Por qué no puedo elegir algunas aristas de un modelo importado?

STL, OBJ y 3MF solo traen triángulos, y las herramientas de aristas trabajan con mallas de hasta 4000 triángulos. {{ui:editor.tool.makeExact}} convierte una pieza técnica en un cuerpo CAD de verdad, en el que un taladro tiene un único borde redondo que un redondeo puede seguir. Un archivo STEP trae geometría exacta desde el principio.

Más información: [Hacer exacta una malla importada](chapter:files-and-saving#hacer-exacta-una-malla-importada)

### ¿Cómo achaflano o redondeo aberturas en un cuerpo con textura de superficie o una malla densa?

{{ui:inspector.surfaceTexture}} convierte una forma en una malla densa que supera el límite de 4.000 triángulos de {{ui:editor.tool.chamfer}} y {{ui:editor.tool.fillet}}, y reducirla con {{ui:editor.tool.simplify}} hasta 4.000 triángulos arruinaría las ranuras o patrones finos. Aplica la textura al final: desagrupa, pulsa {{ui:inspector.surfaceRemove}} ([[Alt+X]]) para recuperar la forma exacta lisa, agrúpala con los huecos, aplica {{ui:editor.tool.chamfer}} o {{ui:editor.tool.fillet}} en los bordes y vuelve a poner {{ui:inspector.surfaceTexture}} como último paso (deja {{ui:inspector.surfaceInside}} desactivado o usa {{ui:inspector.surfaceFacesPick}} para limitar el patrón a las paredes exteriores). En una malla STL importada, coloca un {{ui:shape.cylinder}} como orificio a ras de la abertura con la altura del chaflán, activa {{ui:inspector.keepProportions}} en {{ui:inspector.taper}}, haz {{ui:prop.topWidth}} mayor que {{ui:prop.bottomWidth}} en el doble del chaflán y agrupa para cortar un bisel de 45° directamente en la malla.

Más información: [Una textura de superficie](chapter:shapes#una-textura-de-superficie) y [Achaflanar y redondear aristas](chapter:edges-and-hollowing#achaflanar-y-redondear-aristas)

## Grupos, orificios y medidas

### ¿Por qué los orificios se vuelven ovalados cuando estiro un grupo?

Un grupo al que se le cambia el tamaño estira todo lo que contiene, como si estuviera dibujado sobre goma. En los ajustes del grupo, elige {{ui:inspector.groupResizeKeepParts}} en {{ui:inspector.groupResize}}: las piezas que atraviesan el grupo de lado a lado se estiran, y los orificios y las piezas pequeñas conservan su tamaño y su distancia al lado más cercano.

Más información: [Cambiar el tamaño de un grupo: mantener orificios y piezas pequeñas](chapter:solids-and-holes#cambiar-el-tamano-de-un-grupo-mantener-orificios-y-piezas-pequenas)

### ¿Por qué mi cola de milano se hace más grande cuando la convierto en orificio?

Para que la otra mitad entre deslizándose: como orificio, una {{ui:shape.dovetail}} crece por cada lado lo que indica {{ui:prop.dovetailClearance}}, 0,2 mm al principio. El ancho y el largo que se muestran siguen siendo los del sólido. Con {{ui:shape.profileBar}} ocurre lo mismo. Si solo quieres un trapecio, pon {{ui:prop.dovetailClearance}} en 0 y el orificio será exactamente igual de grande que el sólido. Si la pieza está en un grupo, ábrelo con {{ui:group.edit}} y selecciónala para cambiarla.

Más información: [Cola de milano](chapter:threads-and-mechanics#cola-de-milano)

### ¿Cómo giro las colas de milano al dividir una pieza?

En los ajustes de la cola de milano, no con el plano: con {{ui:split.connectors.dovetail}} elegido, desactiva {{ui:split.dovetailAutoTurn}} y ajusta {{ui:split.dovetailTurn}}. 0 coloca las lengüetas a lo largo, 90 a lo ancho, y un ángulo intermedio las gira esa cantidad. {{ui:split.connectorCount}} indica cuántas lengüetas van una al lado de otra. Girar todo el diseño no sirve, porque la dirección automática sigue la cara de corte.

Más: [Dividir](chapter:solids-and-holes#dividir)

### ¿Por qué mi rosca mantiene el mismo tamaño cuando hago un grupo más grande?

Una rosca en una placa o sin una pared redonda alrededor mantiene su tamaño para que el tornillo siga entrando. Una rosca en la pared de un cuerpo redondo, como un tarro o una tapa, crece de diámetro con él cuando agrandas el grupo por igual en ambas direcciones perpendiculares a su eje. Su paso sigue igual. Cambia el tamaño de ambas mitades (tarro y tapa) por igual para que sigan encajando. Si quieres elegir el diámetro tú mismo, abre el grupo o desagrúpalo, selecciona la rosca y escribe el diámetro. Un orificio roscado cortado directamente en un anillo redondo y fino, sin taladro propio, también crece con el anillo.

Más información: [Cambiar el tamaño de un grupo: mantener orificios y piezas pequeñas](chapter:solids-and-holes#cambiar-el-tamano-de-un-grupo-mantener-orificios-y-piezas-pequenas)

### ¿Por qué mi orificio roscado mide menos de lo que escribí?

El ancho que se muestra en la vista sobre un orificio roscado incluye el chaflán de la boca, que es más ancho que la propia rosca. Si escribes ahí 97,5 mm, una rosca con un paso de 2 mm queda en unos 95,3 mm, y el paso también cambia un poco. Escribe la medida en {{ui:prop.diameter}}, en el panel de propiedades, tanto para el orificio como para el tornillo que le corresponde, y pon en ambos el mismo valor en {{ui:prop.pitch}}. El valor de {{ui:prop.clearance}} se suma entonces al orificio y lo hace más ancho, nunca más estrecho. Medido entre las puntas de la rosca, todo orificio roscado es más estrecho que su diámetro. Si el orificio es más estrecho en un extremo que en el otro, la rosca es cónica, a menudo porque viene de un tamaño de tubo NPT cuyas medidas se cambiaron después. Haz clic en {{ui:inspector.threadMakeStraight}} en las propiedades, tanto para el orificio como para el tornillo. {{ui:prop.clearance}} solo cuenta para {{ui:thread.bore}}: una {{ui:thread.rod}} usada como orificio no tiene holgura. La línea bajo {{ui:prop.diameter}} muestra ambas medidas, y {{ui:thread.counterpart}} añade una pieza que encaja, con la holgura incluida.

Más información: [Roscas para impresión 3D](chapter:threads-and-mechanics#roscas-para-impresion-3d)

### ¿Por qué mi cilindro sigue redondo cuando tiro de un lado?

Un cilindro tiene un solo diámetro, así que cada tirador cambia los dos lados a la vez, esté {{ui:inspector.keepProportions}} activado o no. Para un óvalo, selecciona el cilindro y haz clic en {{ui:inspector.makeEllipse}} en sus propiedades: se convierte en una {{ui:shape.ellipse}}, el mismo cuerpo, cuyo largo y ancho ajustas luego por separado. Un cilindro con chaflán, redondeo o pared, uno envuelto, en porción o agrupado, o uno ya convertido en malla, no se puede cambiar así; para esos usa la {{ui:shape.ellipse}} desde el principio.

Más información: [Los ajustes de la forma](chapter:shapes#los-ajustes-de-la-forma)

### El tamaño de mi pieza cambia al girar la rueda del ratón. ¿Cómo lo evito?

Después de hacer clic en un campo numérico, la rueda del ratón cambia su número mientras el puntero está sobre el campo, con [[Ctrl]] en pasos pequeños. Haz clic en un espacio vacío después de escribir y el campo dejará de reaccionar. Para proteger el tamaño de forma permanente, selecciona la pieza y haz clic en el escudo en la parte superior de sus ajustes ({{ui:contextMenu.lockShape}}) o pulsa [[Ctrl]]+[[Mayús]]+[[L]]: la pieza se puede seguir moviendo, girando y agrupando, pero conserva su tamaño. El mismo clic o atajo la desbloquea. Mantener [[Ctrl]] (o [[Cmd]] en Mac) al girar la rueda del ratón no hace zoom en la página del navegador en ningún lugar del editor; usa [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] y [[Ctrl]]+[[0]] si quieres cambiar el zoom de la página.

Más información: [Seleccionar](chapter:select-and-arrange#selecting)

### ¿Por qué falla la agrupación, o por qué el resultado tiene huecos?

O bien una pieza no está cerrada, y el mensaje dice cuál, o bien dos piezas casi se encuentran sin llegar a tocarse. Desagrupa, alinea las piezas con exactitud o cambia un poco un tamaño o una posición, y vuelve a agrupar. Las mallas muy densas que superan el límite para cortar mallas importadas no se unen en absoluto.

Más información: [Agrupar](chapter:solids-and-holes#agrupar)

### ¿Por qué ha desaparecido una pieza al agrupar?

En un grupo, los agujeros cortan todos los sólidos del grupo que tocan. Una pieza que va dentro de un agujero, por ejemplo un casquillo en un taladro, también se recorta si lo agrupas todo de una vez. Deshaz el grupo con [[Ctrl]]+[[Mayús]]+[[G]], agrupa primero el cuerpo con sus agujeros, selecciona después ese grupo junto con la pieza y agrupa de nuevo. Así los agujeros del primer grupo solo cortan lo que hay en él.

Más información: [Agrupar](chapter:solids-and-holes#agrupar)

### ¿Por qué no puedo desagrupar un grupo?

El grupo o el paquete está bloqueado, o su forma está bloqueada (el candado o el escudo en la parte superior de sus ajustes está iluminado y aparece un candado junto a los tiradores). Desbloquéalo con [[Ctrl]]+[[L]] (o [[Ctrl]]+[[Mayús]]+[[L]] para el bloqueo de forma), o haz clic en el candado o el escudo en sus ajustes o en la lista de objetos; entonces {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Mayús]]+[[G]]) y {{ui:inspector.separateParts}} vuelven a funcionar.

Si al dividir, escalar o editar un grupo aparece un aviso con el nombre de una pieza interior, esa pieza tiene la forma bloqueada (su escudo se ve al desplegar el grupo en la lista de objetos). Selecciona el grupo y pulsa [[Ctrl]]+[[Mayús]]+[[L]] o haz clic en su escudo para desbloquear de una vez el grupo y todas las piezas con forma bloqueada en su interior.

Más información: [Agrupar](chapter:solids-and-holes#agrupar)

### ¿Cómo cambio una pieza dentro de un grupo?

Selecciona el grupo y pulsa [[E]], o haz doble clic en él. Entonces las piezas quedan por separado y se pueden cambiar; al terminar, el grupo se construye de nuevo. Los redondeos y chaflanes que se habían puesto en el grupo entero se pierden al reconstruirlo.

Más información: [Editar un grupo](chapter:solids-and-holes#editar-un-grupo)

### ¿Puedo enlazar copias para que al cambiar una cambien todas?

No, y es a propósito. En layerling trabajas directamente con los cuerpos: lo que ves es lo que tienes, y cambiar una pieza nunca cambia otra a tus espaldas. layerling no es un programa CAD paramétrico ni quiere serlo. Los enlaces entre piezas plantearían preguntas en casi todas las herramientas (agujeros en grupos, reflejar, redondear solo una copia, exportar), harían layerling más difícil de usar, sobre todo para principiantes, y supondrían muchísimo trabajo de programar y mantener. Para cambiar muchas copias a la vez, selecciónalas todas: una medida que escribas en sus ajustes se aplica a cada una, y cada una se queda donde está.

Más información: [Cambiar varias piezas a la vez](chapter:select-and-arrange#cambiar-varias-piezas-a-la-vez)

### ¿Por qué una zona protegida no actúa cuando cambio el tamaño de una pieza con sus tiradores?

Una zona protegida solo actúa con los comandos que escalan o deforman una pieza a su alrededor: {{ui:scalePercent.title}} (clic derecho sobre la pieza), el estirado y {{ui:inspector.deformKeepingZones}} para un estrechamiento, una torsión o una inclinación. Si arrastras un tirador o escribes un tamaño, layerling escala toda la pieza como siempre y la zona no tiene ningún efecto. Comprueba también que la zona se superpone con la pieza y que {{ui:inspector.keepShapeZone}} está marcada en las propiedades de la zona.

Más información: [Escalar en porcentaje](chapter:select-and-arrange#escalar-en-porcentaje)

### ¿Cómo recupero una pieza de un estado anterior?

Abre la vista del historial, mueve el control deslizante al estado que todavía tenía la pieza, haz clic en ella y elige {{ui:historyView.bringBack}}. En el diseño actual aparece una copia, tal como era y donde estaba, con la hora en el nombre.

Más información: [Mirar atrás: la vista del historial](chapter:select-and-arrange#mirar-atras-la-vista-del-historial)

### ¿Cómo relleno un orificio que ya no necesito?

Si el orificio sigue formando parte de un grupo, sepáralo con {{ui:editor.tool.ungroup}}, elimina el cuerpo que hace el orificio y vuelve a agrupar el resto. Si pertenece al propio cuerpo, selecciona el cuerpo, haz clic en {{ui:editor.tool.deleteFace}}, mantén pulsada [[Mayús]] y haz clic dentro del orificio para seleccionar toda su pared, y luego pulsa [[Supr]]: las caras de alrededor cierran el hueco. En un orificio con esquinas, haz clic en cada pared, y en uno con fondo, también en el fondo. Un archivo STL, OBJ o 3MF importado necesita antes {{ui:editor.tool.makeExact}}. Si layerling dice que el hueco no se puede cerrar, coloca un sólido propio dentro del orificio y agrupa ambos.

Más información: [Eliminar caras](chapter:edges-and-hollowing#eliminar-caras)

### ¿Cómo pongo un agujero en el centro de un triángulo?

{{ui:editor.tool.align}} ya centra un {{ui:shape.polygon}} de tres lados en su centro geométrico natural, el punto que está a la misma distancia de las tres esquinas, donde va un eje o un tornillo. Centra el agujero con {{ui:editor.tool.align}} de izquierda a derecha y de delante atrás, y quedará justo en el centro sin necesidad de ningún desplazamiento adicional. Los tres lados de un {{ui:shape.polygon}} son iguales cuando {{ui:prop.length}} es {{ui:prop.width}} por 0,866: con 30 mm de ancho, la longitud es 25,98 mm.

Más información: [Colocar y ajustar formas](chapter:shapes#anadir-una-forma)

### ¿Por qué las líneas de mi boceto salen finas y discontinuas, y por qué no se crea ningún cuerpo?

{{ui:sketch.construction}} está activado en el grupo {{ui:sketch.group.draw}}: las líneas nuevas son entonces líneas de construcción, que se dibujan finas y discontinuas y nunca forman parte del cuerpo. Desactívalo con su botón o con [[6]] (mientras no estés dibujando una línea). Una línea ya dibujada vuelve a ser normal si haces clic en ella y eliges {{ui:sketch.makeSolid}}; para varias líneas, rodéalas antes con un marco usando {{ui:sketch.select}}. Después cierra el contorno y haz clic en {{ui:sketch.finishSketch}}.

Más información: [Líneas de construcción](chapter:sketches#lineas-de-construccion)

### ¿Qué altura tiene un cuerpo hecho a partir de un boceto y cómo la cambio?

Indica {{ui:sketch.extrudeHeight}} directamente en la barra superior del boceto (10 mm por defecto) antes de hacer clic en {{ui:sketch.finishSketch}}. Después también puedes seleccionar el cuerpo y cambiar {{ui:prop.height}} en sus propiedades, como en cualquier otra forma.

Más información: [Convertirlo en un cuerpo](chapter:sketches#convertirlo-en-un-cuerpo)

### ¿Cómo pongo un borde alrededor de un nombre, como un desplazamiento en LightBurn?

Selecciona el texto y haz clic en {{ui:nameTag.makeLayers}} en la parte superior de sus ajustes: las letras quedan arriba y debajo hay capas más anchas con colores propios. Ajusta cuánto sobresale cada capa de las letras, quita capas con **–**, marca {{ui:nameTag.noHoles}} para una base sin aberturas y añade {{ui:nameTag.keyring}} si lo necesitas. En otros cuerpos, {{ui:editor.tool.offset}} con {{ui:offset.sideways}} marcado solo agranda el contorno y mantiene la altura.

Más información: [Capas y placas con nombre](chapter:text#capas-y-placas-con-nombre)

### ¿Cómo consigo el mismo espacio entre mis piezas?

Selecciona tres piezas o más, pulsa [[L]] ({{ui:editor.tool.align}}) y haz clic en el punto más ancho con una raya a cada lado, junto al punto central de una línea. El espacio entre bordes contiguos queda igual en todas partes, aunque las piezas tengan tamaños distintos; la primera y la última no se mueven. Si también está seleccionada la caja plana sobre la que se apoyan y es más larga que todas en esa dirección, la distancia a sus bordes es la misma. Para repetir una pieza con una separación que escribes tú, usa {{ui:editor.tool.array}}.

Más información: [Espaciado igual](chapter:select-and-arrange#espaciado-igual)

### ¿Cómo hago que el fondo de un cuerpo vaciado sea más grueso que sus paredes?

En la ventana {{ui:editor.tool.hollow}}, activa {{ui:shell.floorOwn}} y ajusta {{ui:shell.floorThickness}}, por ejemplo 4 mm bajo paredes de 2 mm. Si el cuerpo ya está vaciado, selecciónalo y abre {{ui:faceTool.title}} en el grupo {{ui:editor.section.mirrorPattern}}, haz clic en el interior del fondo, elige {{ui:faceTool.direction.out}}, deja {{ui:faceTool.inset}} en 0 y pon {{ui:faceTool.depth}} en el grosor adicional, por ejemplo 2 mm para un fondo de 4 mm bajo paredes de 2 mm. Después haz clic en {{ui:faceTool.apply}}. El tamaño exterior se mantiene como estaba.

Más información: [Empujar una cara hacia fuera o hacia dentro](chapter:select-and-arrange#empujar-una-cara-hacia-fuera-o-hacia-dentro)

### ¿Cómo hago un separador con compartimentos para un cajón?

Añade una caja un poco más pequeña que el interior del cajón, haz clic en {{ui:editor.tool.hollow}} y deja abierta solo la cara {{ui:shell.side.top}}. Despliega {{ui:shell.extras}} y activa {{ui:shell.dividers}}: con {{ui:shell.dividersGrid}} indicas cuántos van a lo ancho y a lo largo; con {{ui:shell.dividersManual}} colocas cada pared tú mismo, así los compartimentos pueden tener tamaños distintos. Después haz clic en {{ui:shell.apply}}. Para cambiar los separadores más tarde, abre otra vez {{ui:editor.tool.hollow}} en esa caja.

Si partes de la caja exterior, marca {{ui:shell.insert}}: los separadores pasan a ser una bandeja aparte que cabe dentro. Un cajón con un lado abierto solo admite una bandeja suelta sin separadores, así que para un cajón dividido imprime el inserto como pieza propia y mételo dentro.

Más información: [Vaciar cuerpos](chapter:edges-and-hollowing#vaciar-cuerpos)

### ¿Por qué las copias de un patrón circular quedan tan separadas?

Un patrón circular gira las copias alrededor de un centro, y la distancia de la pieza a ese centro es el radio. Si no fijas un punto de giro, el centro es el medio de la placa. Una pieza alejada del medio obtiene por eso un círculo grande. Para un anillo ajustado pon {{ui:array.centerX}} y {{ui:array.centerY}} del patrón en la posición de un punto al lado de la pieza, tan alejado de ella como el radio que deba tener el anillo, o haz clic en una cara cercana a ese punto con {{ui:editor.tool.rotationPivot}} antes de abrir el patrón.

Más: [Patrones: fila y círculo](chapter:select-and-arrange#patrones-fila-y-circulo)

### ¿Cómo divido una pieza en más de dos partes?

Selecciona la pieza, abre {{ui:split.title}}, quédate en {{ui:split.modeSplit}} y pon {{ui:split.pieces}} en un número del 2 al 10. Todos los cortes se hacen a la vez y a la misma distancia, y cada uno lleva los conectores que hayas elegido. Si la pieza es demasiado grande para tu impresora, elige {{ui:split.modeFit}} en su lugar: corta en X, Y y Z a la vez, en las menos partes posibles que quepan en la placa.

Con más de dos partes no puedes colocar cada corte a mano. Para cortes en tus propias posiciones, deja {{ui:split.pieces}} en 2 y divide, luego selecciona la parte que quieras volver a cortar y divídela en el siguiente sitio.

Más información: [Dividir](chapter:solids-and-holes#dividir)

### ¿Cómo divido solo una parte de un modelo, por ejemplo las paredes de una casa sin el tejado?

{{ui:split.title}} solo corta lo que está seleccionado, y el plano siempre lo atraviesa por completo. Si el tejado es un objeto aparte, selecciona solo las paredes y divídelas; el tejado queda entero. Si ambos están en un grupo, haz clic primero en {{ui:editor.tool.ungroup}}.

Si la casa es un único cuerpo, separa primero el tejado: pon {{ui:split.orientation}} en **Z**, mueve el plano justo por debajo del tejado y divide. Después selecciona solo la parte inferior y divídela donde quieras. Para un segundo corte que cruce el primero, selecciona las dos mitades.

Para cortar solo en un sitio, por ejemplo un dedo de una figura, usa la forma {{ui:shape.box}} como herramienta de corte. Añádela, ponla en {{ui:inspector.hole}} y colócala y gírala de modo que cubra todo lo que queda más allá del corte y nada más: su cara es el plano de corte. Selecciona el modelo y la forma {{ui:shape.box}} y haz clic en {{ui:editor.tool.group}}. Para conservar el trozo cortado como pieza propia, deja la forma {{ui:shape.box}} en {{ui:inspector.solid}}, selecciona ambos, haz clic en {{ui:editor.tool.cutOut}} con el modelo como {{ui:cutOut.host}}, activa {{ui:cutOut.keepBoth}} y pon {{ui:cutOut.clearance}} en 0.

Más información: [Dividir](chapter:solids-and-holes#dividir)

### ¿Cómo elijo qué mitad de una división lleva las espigas?

Con {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} y {{ui:split.connectors.snaps}}, los tetones, el labio, la lengüeta o las aletas van siempre en la mitad detrás de la flecha del plano de corte (la mitad menos), y los orificios, el rebaje, la ranura o la hendidura en la mitad a la que apunta la flecha (la mitad más). Haz clic en {{ui:split.swapSides}} en la ventana {{ui:split.title}} para girar el plano 180° en su sitio: ambas mitades intercambian sus papeles sin mover el corte. Una cola de milano los intercambia por sí sola en un corte donde la mitad con el menos tiene sitio para más ranuras que la mitad con el más, como en una pieza engrosada a un solo lado del corte; así cada corte conserva sus lengüetas.

Más información: [Dividir](chapter:solids-and-holes#dividir)

### ¿Cómo hago un embudo o un cono hueco?

Toma {{ui:shape.loft}} de la biblioteca de formas (en {{ui:library.section.vessels}}). Pon los dos contornos en {{ui:loft.round}}, da a la base y a la parte superior su propio ancho y largo (tus dos diámetros), ajusta la altura y una {{ui:prop.loftWall}}, por ejemplo 3 mm: el cuerpo se convierte en un tubo abierto por los dos extremos. {{ui:prop.loftTopWall}} da a la parte superior una pared propia, el desplazamiento y la inclinación de la parte superior la ladean, como para un pico vertedor, y {{ui:prop.loftSegments}} ajusta lo redondo que queda.

Más información: [Recubrimiento](chapter:threads-and-mechanics#recubrimiento)

### ¿Cómo consigo un patrón Voronoi en cualquier cuerpo?

Selecciona el cuerpo, haz clic en {{ui:editor.tool.hollow}}, deja la dirección en {{ui:shell.direction.inward}} y activa {{ui:shell.openWall}}: las celdas de Voronoi atraviesan toda la pared. {{ui:shell.openWallCell}} y {{ui:shell.openWallWeb}} determinan lo fino que es el patrón. Si no se pueden cortar las celdas, por ejemplo en un cuerpo pequeño o plano, hazlas más pequeñas. {{ui:shape.vase}} y un {{ui:shape.egg}} que se abre tienen la misma opción en sus propios ajustes.

Si el patrón solo debe quedar en la superficie, usa {{ui:inspector.surfaceTexture}} con el patrón {{ui:surfaceTexture.cells}}. Para una placa plana con celdas, usa {{ui:shape.patties}} con el patrón {{ui:patties.pattern.cells}}; con {{ui:prop.pattiesMode}} en {{ui:patties.mode.pieces}} y convertidas en {{ui:inspector.hole}}, cortan las celdas en otro cuerpo al agrupar ambos.

Más información: [Vaciar cuerpos](chapter:edges-and-hollowing#vaciar-cuerpos)

### ¿Cómo consigo un patrón Voronoi en un huevo que se abre?

Coloca un {{ui:shape.egg}}, elige mitades con bisagra, roscadas, encajables, de clic o rotas en {{ui:prop.eggParts}} y activa {{ui:shell.openWall}} directamente en los ajustes del huevo; no hace falta usar {{ui:editor.tool.hollow}} porque las mitades ya son huecas. El anillo de unión, el cierre, los nudillos, la pestaña, la base plana y el orificio del cordón se mantienen macizos, y {{ui:shell.openWallSupportFree}} viene activado para imprimir sin soportes.

Más información: [Huevo](chapter:shapes#huevo)

### ¿Cómo cambio un texto después de envolverlo alrededor de un cilindro?

Al envolver, el texto se convierte en una malla: sus ajustes de texto desaparecen y ya no se puede editar. Deshaz el envoltorio con {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), cambia el texto plano y envuélvelo de nuevo con el mismo diámetro; la vista del historial permite mirar más atrás. Por seguridad, duplica el texto plano antes de envolver y oculta la copia: así siempre puedes volver a él.

Más información: [Envolver alrededor de un cilindro](chapter:shapes#envolver-alrededor-de-un-cilindro)

### Ya no encuentro una pieza. ¿Dónde está?

Probablemente está muy lejos de la placa. Abre la lista de objetos ({{ui:editor.tool.showOutliner}} o [[Ctrl]]+[[Mayús]]+[[O]]), haz clic en la pieza y pulsa [[F]]: la vista va hasta ella, por lejos que esté. Para devolverla a la placa, escribe 0 en {{ui:prop.positionX}} y {{ui:prop.positionY}}, en {{ui:inspector.position}} dentro de sus ajustes. Si el ojo junto a su nombre está tachado, la pieza solo está oculta; un clic en el ojo la muestra de nuevo.

Más información: [La lista de objetos](chapter:select-and-arrange#the-object-list)

### ¿Cómo escribo una unidad o un porcentaje en un campo de medida?

Cualquier campo de longitud acepta una unidad detrás del número (`mm`, `cm`, `m`, `in` o `"`, `ft` o `'`, `stud`) y la convierte a la unidad del campo, incluidas fracciones de pulgada (`1 5/8 in`), varias unidades (`1 ft 2 in`) y sumas (`1 in + 3 mm`). En la anchura, la longitud, la altura y el diámetro, un porcentaje se aplica al valor actual: `50%` lo reduce a la mitad, `110%` añade una décima parte y `(40+10)%` también funciona. Una suma con signo de porcentaje como `10+10%` se deja sin leer porque podría significar 10,1 u 11: escribe `110%` o `10*1.1`.

Más información: [Formas](chapter:shapes#los-ajustes-de-la-forma)

### ¿Cómo pongo un texto o una pieza encima de otra pieza?

Selecciónala y pulsa [[C]], o haz clic derecho en ella y elige {{ui:contextMenu.carry}}. Entonces sigue al puntero del ratón y se posa sobre la cara que tenga debajo, también el fondo de una caja o una cara inclinada, como Cruise en Tinkercad. Un clic la deja ahí y [[Esc]] la deja donde estaba. {{ui:editor.tool.layFlat}} hace otra cosa: gira una pieza para que la cara en la que haces clic quede sobre el plano de trabajo.

Más información: [Apoyar sobre una cara](chapter:select-and-arrange#apoyar-sobre-una-cara)

### ¿Cómo embuto un texto a ras en otra pieza?

Coloca el texto de modo que entre en la pieza tanto como quieras que quede embutido y su cara superior quede a ras de la superficie. Selecciona el texto y la pieza, haz clic en {{ui:editor.tool.cutOut}}, deja {{ui:cutOut.clearance}} en 0 y haz clic en {{ui:cutOut.apply}}: la pieza recibe un hueco con la forma de las letras y el texto queda dentro, a ras, como un cuerpo propio al que puedes dar otro color o imprimir con otro filamento. Un logotipo o cualquier otro sólido funciona igual.

Más información: [Recortar un cuerpo de otro](chapter:solids-and-holes#cutting-one-body-out-of-another)

### ¿Hay una lista de todas las formas y sus ajustes?

Sí. El [catálogo de formas (PDF)](https://layerling.com/downloads/layerling-shapes-es.pdf) recoge cada forma de la biblioteca con todos sus ajustes: su valor inicial, hasta dónde llega y qué hace. Se vuelve a generar con cada versión.

Más información: [Todas las formas de un vistazo](chapter:shapes#todas-las-formas-de-un-vistazo)

### ¿Cómo rebajo un logotipo hasta una profundidad determinada en una pieza?

Coloca el logotipo, por ejemplo un boceto o un SVG importado, delante de la cara en la que debe entrar, sobre una tapa por ejemplo; no hace falta que se toquen. Selecciona primero el logotipo, luego la pieza y haz clic en {{ui:editor.tool.punch}}. Elige {{ui:punch.depthLimit}}, ajusta {{ui:punch.depth}}, por ejemplo 1 mm, y haz clic en {{ui:punch.apply}}: la pieza recibe una cavidad de fondo plano con la forma del logotipo. El logotipo se queda donde está; bórralo u ocúltalo si ya no lo necesitas. Si una pieza de otro color va a ir dentro de la cavidad, ajusta una {{ui:punch.clearance}} para que encaje.

Más información: [Troquelar un contorno a través de un cuerpo](chapter:solids-and-holes#troquelar-un-contorno-a-traves-de-un-cuerpo)

### ¿Cómo construyo el casco de un barco o el fuselaje de un avión a partir de sus secciones transversales?

Dibuja cada sección transversal (cuaderna) como un boceto propio o impórtala como SVG, cada una con un contorno. Apílalas tumbadas en plano, cada una a la altura que le corresponde a lo largo del casco, selecciona todas, hasta doce, y haz clic en {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} en los ajustes guía las paredes en una sola curva a través de todas ellas. Después gira el cuerpo terminado para tumbar el casco. Si más adelante quieres cambiar una sección transversal, abre el cuerpo con {{ui:group.edit}}.

Más información: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#interseccion)

### ¿Cómo convierto una imagen en un puzle?

Coloca la imagen como imagen de referencia sobre una placa plana y haz clic en {{ui:referenceImage.paint}} en su tarjeta. Después selecciona la placa y haz clic en {{ui:editor.tool.jigsaw}}. Los colores se quedan en las piezas; para varios colores, exporta como 3MF.

Más información: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzle)

### ¿Puedo imprimir la biblioteca de formas?

Sí. La sección [Todas las formas de un vistazo](chapter:shapes#todas-las-formas-de-un-vistazo) muestra todas las formas de la biblioteca en sus secciones con su imagen y su nombre. El botón que está encima imprime la hoja por separado o la guarda como PDF, con una línea debajo de cada forma para tus propias notas.

Más información: [Todas las formas de un vistazo](chapter:shapes#todas-las-formas-de-un-vistazo)

### ¿Cómo hago que dos piezas roscadas queden alineadas al apretarlas?

Coloca ambas piezas en el plano de trabajo exactamente como deben quedar al estar apretadas, con sus marcas alineadas y sus caras en contacto. Selecciona ambas piezas y ejecuta {{ui:inspector.matchThreads}} desde el panel de propiedades, el menú contextual o la búsqueda de comandos: layerling ajusta {{ui:prop.threadStartAngle}} en una de las roscas para que los flancos cargados se apoyen limpiamente con el juego absorbido. Tras una breve prueba de impresión, afina {{ui:prop.threadStartAngle}} en los grados restantes si las caras impresas o la pata de elefante desplazan ligeramente el tope.

Más información: [Roscas para impresión 3D](chapter:threads-and-mechanics#roscas-para-impresion-3d)

## Impresión y exportación

### STL, 3MF, OBJ o STEP: ¿cuál elijo?

Para la impresora, 3MF o STL. 3MF conserva cada cuerpo como una pieza con su nombre y su color; STL es una sola malla de un solo color. OBJ también lleva colores. STEP es para otros programas de CAD: contiene la geometría exacta, con redondeos y chaflanes.

Más información: [Exportar](chapter:files-and-saving#exportar)

### ¿Por qué mi STL es diez veces más grande o más pequeño?

Un archivo STL no lleva unidad, solo números. layerling los escribe en milímetros. Un programa que los lea como centímetros muestra el modelo diez veces más grande. Elige milímetros al importarlo allí, o exporta 3MF, que indica su unidad. Si el 3MF también sale grande, revisa la unidad en layerling: con {{ui:scale.centimeters}} en {{ui:workspace.title}}, 10 significa 100 mm. Si un programa lee los números como pulgadas, el modelo aparece 25,4 veces más grande: una pieza de 3,5 pulgadas (88,9 mm) de alto llega como unas 90 pulgadas. Elige también milímetros allí.

Más información: [Exportar](chapter:files-and-saving#exportar)

### Mi 3MF se abre en una sola placa en el laminador. ¿Cómo consigo una placa por pieza?

El 3MF de layerling no lleva placas propias: Bambu Studio y OrcaSlicer solo leen las placas de un 3MF junto con los ajustes del proyecto, y estos sustituirían tus propios perfiles de impresora, filamento y proceso, por eso la exportación los omite. Tras abrir el archivo pulsa **Arrange** (A) en el laminador: las piezas que ocupan casi toda la cama van una por placa. O elige {{ui:export.platesEach}} en {{ui:export.plates}} al exportar: obtienes un ZIP con un 3MF por placa, o con {{ui:export.saveToShared}} los archivos sueltos en la carpeta del servidor.

Más información: [Exportar](chapter:files-and-saving#exportar)

### ¿Puedo diseñar algo más grande que la cama de mi impresora?

Sí: en {{ui:workspace.title}}, en {{ui:workspace.workplane}}, la lista {{ui:workspace.size}} llega hasta 2000 × 2000 mm, y en {{ui:workspace.width}} y {{ui:workspace.length}} puedes poner hasta 5000 mm. Para imprimirlo, haz primero una copia con {{ui:dashboard.openCopy}} en el menú del diseño en la página de inicio, porque los pasos siguientes separan las piezas. En la copia elige tu impresora en el mismo sitio, en {{ui:workspace.printer}}: cada placa de impresión tiene entonces el tamaño de su cama. Selecciona la pieza que sea demasiado grande y córtala con {{ui:split.modeFit}} en {{ui:editor.tool.split}}. Después, sin nada seleccionado, haz clic en {{ui:editor.tool.buildPlates}} y, en la barra, en {{ui:plates.arrange}}; lo que no cabe en una placa se queda donde está, y [[D]] baja las piezas seleccionadas que quedan en el aire.

Más información: [Placas de impresión](chapter:view-and-workplane#placas-de-impresion)

### ¿Cómo llegan mis colores al laminador?

Exporta en 3MF. Cada cuerpo conserva su color, y un cuerpo pintado de varios colores lleva la pintura en sus caras. Al abrirlo, Bambu Studio y OrcaSlicer preguntan cómo se asignan los colores a tus filamentos. Cada cuerpo llega con el filamento de su color, que puedes cambiar en el laminador; un cuerpo de varios colores tiene además sus caras pintadas con sus filamentos, de modo que OrcaSlicer y los laminadores basados en él también toman esos colores. La ventana de exportación muestra los colores en {{ui:export.colors.title}}, numerados en el orden en que el laminador los convierte en los filamentos 1, 2, 3 …: si en la impresión salen colores cambiados, mira qué filamento recibió cada número. Dos colores casi iguales siguen siendo dos filamentos; {{ui:export.colors.merge}} los une en uno.
Otros dos cualesquiera se unen en {{ui:export.colors.combine}}: elige el color que desaparece y el color en que se convierte. Así también desaparece un color que pintaste encima casi en todas partes y cuyos últimos restos seguían siendo un filamento propio.
¿Importas el 3MF en un proyecto de Bambu Studio que ya está abierto? Entonces Bambu Studio conserva los filamentos del proyecto y pinta las caras pintadas con los números del archivo: un rosa que es el filamento 2 en el archivo llega al filamento 2 del proyecto. Por eso, en la ventana de exportación elige para cada color el número del filamento en el que está en tu impresora. El diseño guarda estos números; un número que ningún color tiene se convierte en un filamento sin usar en el archivo, y {{ui:export.colors.renumber}} devuelve los colores a su orden.

Si tu laminador, por ejemplo Creality Print, no toma los colores de cuerpos separados, selecciona todas las piezas, haz clic en {{ui:editor.tool.group}}, activa {{ui:inspector.multicolor}} ([[Mayús+M]]) y vuelve a exportar en 3MF. Si hay capas planas de color una encima de otra, es mejor dejarlas como cuerpos separados o un conjunto: en un grupo, el color puede traspasar en el laminador a las capas de abajo. STL nunca lleva colores; PrusaSlicer 2.9 lee colores pintados en 3MF (hasta 15), mientras que Cura ignora los colores 3MF y requiere un cambio de filamento por altura de capa o archivos separados por color.

Más información: [Pintar en varios colores](chapter:shapes#pintar-en-varios-colores)

### ¿Cómo imprimo dos materiales, como TPU y PETG, para que queden bien unidos?

Activa el **beam interlocking** (entrelazado de vigas) en el laminador: donde se tocan los dos filamentos, imprime vigas de cada uno dentro del otro y cambia su dirección cada pocas capas. Lo tienen OrcaSlicer, Bambu Studio y PrusaSlicer 2.9; de fábrica está desactivado. De layerling necesita dos cuerpos que se toquen sin hueco: corta la pieza con {{ui:editor.tool.split}}, con {{ui:split.connectors}} en {{ui:split.connectors.none}}, da a cada mitad su propio color y exporta en 3MF. En el laminador, mantén las dos como partes de un mismo objeto. Si quieres que el propio modelo también las sujete, elige {{ui:split.connectors.dovetail}}, pon {{ui:split.connectorClearance}} a 0 y desactiva {{ui:split.dovetailChamfers}}. Imprime antes una pequeña pieza de prueba, porque no todos los pares de materiales se unen igual de bien.

Más información: [Dividir](chapter:solids-and-holes#dividir)

### Mis piezas no encajan entre sí. ¿Cuánta holgura necesitan?

Normalmente de 0,2 a 0,4 mm, según la impresora. La prueba de ajuste la mide: imprime la placa pequeña con siete orificios, busca el orificio más estrecho en el que la espiga todavía gira e introduce ese valor como holgura de tu impresora. A partir de entonces, las nuevas tapas, colas de milano y roscas parten de él. Si las piezas ya encajan una en otra en tu diseño, elige el par en la lista de {{ui:editor.tool.clearance}} y haz clic en {{ui:fitPiece.make}}: solo sale la zona que tiene que encajar, como dos piezas pequeñas para imprimir primero.

Más información: [La holgura de tu impresora: la prueba de ajuste](chapter:printing#la-holgura-de-tu-impresora-la-prueba-de-ajuste)

### Mis bloques de construcción encajan demasiado apretados o demasiado flojos. ¿Cómo encuentro el ajuste correcto?

Selecciona un bloque y haz clic en {{ui:workspace.fitTestMake}} en sus ajustes. Se ponen doce bloques pequeños en la placa, cada uno con un ajuste distinto y su número en la parte delantera. Imprímelos y pruébalos en bloques que tengas. Escribe el número del que mejor sujete en {{ui:brick.play}} de un bloque y haz clic en {{ui:brick.playForAll}}: todos los bloques del diseño reciben este ajuste y los nuevos empiezan con él. Los bloques bloqueados y los que están en grupos conservan el suyo. Si por debajo sujeta mejor otro número, activa {{ui:brick.playUnderOwn}} y escríbelo en {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Si los bloques se sueltan donde solo su borde se apoya en espigas, sube {{ui:brick.wall}}.

Más información: [Bloques de construcción](chapter:shapes#bloques-de-construccion)

### Mi tornillo entra en la tuerca impresa, pero no en el agujero roscado. ¿Por qué?

Un {{ui:thread.bore}} se corta igual que una {{ui:thread.nut}}, pero tiene sus propios ajustes y no toma los de tu tuerca. Lo más fácil: duplica la tuerca que encaja, pon {{ui:inspector.threadRole}} en {{ui:thread.bore}}, así conserva {{ui:prop.clearance}} y la holgura axial, y ajusta la longitud. Después usa {{ui:editor.tool.ungroup}} en la pieza, cambia la rosca antigua por esta y vuelve a {{ui:editor.tool.group}}. Una rosca a través de una pieza gruesa es más larga que en una tuerca y gira más dura; si sigue atascándose, añade 0,1 mm de {{ui:prop.clearance}}.

Más información: [Roscas para impresión 3D](chapter:threads-and-mechanics#roscas-para-impresion-3d)

### ¿Puedo comprobar las piezas móviles antes de imprimirlas?

layerling no simula movimientos, articulaciones ni flujos, pero puedes comprobar las piezas posición por posición. {{ui:editor.tool.clearance}} muestra para cada par si las piezas se solapan, se tocan o están demasiado juntas. En una pieza que gira, coloca el punto de giro sobre el eje con {{ui:editor.tool.rotationPivot}}, escribe un ángulo en {{ui:inspector.rotation}} y vuelve a comprobar. Así solo encuentras colisiones en las posiciones que pruebas.

Más información: [Comprobar la holgura](chapter:measuring-and-notes#comprobar-la-holgura), [Girar y fijar el punto de giro](chapter:select-and-arrange#girar-y-fijar-el-punto-de-giro)

### ¿Cómo compruebo antes de imprimir si una tapa encaja en su caja?

Selecciona la tapa o su caja y haz clic en {{ui:editor.tool.clearance}}. Una tapa hecha con {{ui:editor.tool.lid}} recibe su propia fila, incluso si está al lado de la caja: la comprobación la coloca mentalmente cerrada sobre la caja y muestra el hueco más estrecho en el lateral. Si la tapa no entra, lo que estorba aparece en rojo. Si el hueco es demasiado justo, vuelve a hacer la tapa con un valor mayor en {{ui:lid.gap}}. Las tapas de rosca, de bayoneta, de corredera, con bisagra, con cierres, con correa o divididas figuran como {{ui:clearance.kind.unchecked}} en la lista; para esas, imprime un pequeño par de prueba.

Más información: [Comprobar la holgura](chapter:measuring-and-notes#comprobar-la-holgura)


### ¿Cómo cambio una tapa después de haber modificado la caja?

Selecciona la caja o el grupo en el que está y vuelve a abrir {{ui:editor.tool.lid}}: el panel parte de los ajustes de esa tapa. Cambia lo que quieras, por ejemplo {{ui:lid.slideSide}}, y pulsa {{ui:lid.apply}}: la tapa se cambia en su sitio, los agujeros y demás piezas se mantienen y no se crea una segunda tapa. Solo si desagrupas el propio grupo de la caja, la tapa se crea como una nueva.

Más información: [Una tapa para un cuerpo abierto](chapter:edges-and-hollowing#una-tapa-para-un-cuerpo-abierto)

### Bisagras y cierres de tapa: ¿cuál elijo?

En bisagras bajo {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} abre más y admite clips sin pasador {{ui:lid.hingeSnap}} y tapas divididas, {{ui:lid.hingeStyle.flush}} oculta los nudillos en la pared (abre unos 140°) y {{ui:lid.hingeStyle.pivot}} hace girar una tapa embutida sobre pasadores laterales (unos 95°). En una caja pequeña, {{ui:lid.hingeDots}} no necesita un pasador que pueda romperse: dos topes encajan en la tapa. En cierres bajo {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} cierra con más fuerza (ideal con {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} se imprime en la tapa sin piezas sueltas y los clips también se imprimen montados con {{ui:lid.latchInPlace}}. Si imprimes en PLA y abres la caja a menudo, elige {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} o {{ui:lid.latchStyle.hook}}, que sujetan sin flexionar el plástico.

Más información: [Una tapa para un cuerpo abierto](chapter:edges-and-hollowing#una-tapa-para-un-cuerpo-abierto)

### ¿Por qué dice layerling que una pieza no cabe en la impresora?

La pieza sobresale del borde de la placa o es más alta de lo que puede construir la impresora que has elegido. Es solo un aviso y se puede cerrar. Elige tu impresora en los ajustes, o corta una pieza demasiado grande con {{ui:editor.tool.split}}. Si no quieres el aviso, pulsa {{ui:status.bedOverhangOff}} en él.

Más información: [Cuando algo no cabe](chapter:printing#cuando-algo-no-cabe)

### ¿Cómo ajusto y divido una placa base Gridfinity para mi cajón e impresora?

Elige tu impresora en {{ui:workspace.title}}, activa {{ui:prop.gridfinityLargePlate}} (hasta 16 × 16 unidades) e introduce las medidas interiores del cajón en {{ui:prop.gridfinityDrawerWidth}} y {{ui:prop.gridfinityDrawerDepth}}: layerling lo llena con unidades completas de 42 mm y borde sólido menos 0,5 mm de holgura. Luego pulsa {{ui:inspector.gridfinitySplit}} para cortar la placa por las líneas de celda en las mínimas piezas que caben en tu cama, unidas con llaves {{ui:prop.gridfinitySwallowtail}}, clips {{ui:prop.gridfinityClipNotches}} o encajes {{ui:prop.gridfinityPuzzle}} sin piezas sueltas. Marca {{ui:inspector.gridfinitySplitOwnPlates}} para poner cada pieza en su propia placa y {{ui:inspector.gridfinitySplitStaggered}} o {{ui:inspector.gridfinitySplitStrips}} cuando estén disponibles.

Más información: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### ¿Por qué se descuelgan por arriba los agujeros laterales al imprimir?

Un agujero tumbado tiene que puentearse por arriba, y ahí el filamento se descuelga. Un agujero con punta arriba lo evita, porque cada capa se apoya en la de abajo. Para un solo agujero, añade la forma {{ui:shape.teardrop}}, conviértela en orificio y agrúpala con la pieza. Para muchos, abre {{ui:holePattern.title}} y elige {{ui:holePattern.form.teardrop}} en {{ui:holePattern.form}}.

Más información: [Orificio en lágrima](chapter:threads-and-mechanics#orificio-en-lagrima)

### ¿Cómo hago más resistente un pasador fino o un agujero para tornillo?

Un pasador fino suele romperse justo donde se une con la pieza, porque las paredes del slicer terminan ahí y solo continúa el relleno. Unas ranuras muy estrechas en el interior de la pieza ayudan: el slicer coloca paredes adicionales a su alrededor y desde fuera no se ve nada. Para un pasador, añade dos formas {{ui:shape.box}} de 0,3 mm de grosor, crúzalas en el centro del pasador y deja que se extiendan unos 10 mm hacia arriba dentro del pasador y lo mismo hacia abajo dentro de la pieza. Convierte ambas en orificios y agrúpalas con el pasador y la pieza. Para un agujero de tornillo, coloca un {{ui:shape.tube}} con una pared de 0,3 mm a su alrededor, conviértelo en orificio y agrúpalo también. Deja unos 0,8 mm de material entre una ranura y el exterior o el agujero del tornillo, que son dos líneas de una boquilla de 0,4 mm. Las ranuras deben permanecer cerradas por dentro: termínalas al menos 1 mm antes de cada cara, porque un tubo que atraviese la pieza de lado a lado corta un casquillo suelto. El ancho que necesita una ranura depende del slicer y de la boquilla, así que revisa primero la vista previa de capas. Si no aparecen paredes adicionales allí, haz las ranuras un poco más anchas.

Más información: [Agrupar](chapter:solids-and-holes#agrupar)

### ¿Por qué la herramienta de moldes avisa de contrasalidas y qué puedo hacer?

Una contrasalida es una zona donde el modelo es más ancho por encima de la línea de partición que por debajo, por lo que una pieza rígida no puede salir de un molde rígido. {{ui:editor.tool.mold}} pinta las contrasalidas en rojo sobre el modelo y {{ui:mold.direction.auto}} elige la dirección de apertura con menor contrasalida (también puedes inclinarla libremente con {{ui:mold.direction.free}}). Si un {{ui:mold.kind.twoPart}} sigue bloqueándose, mueve {{ui:mold.parting}} a la zona más ancha, gira el modelo, cambia a {{ui:mold.pieces.four}} si hay entrantes en todos los lados, o elige un molde flexible de silicona ({{ui:mold.kind.box}} o {{ui:mold.kind.skin}}).

Más información: [Moldes y troqueles](chapter:edges-and-hollowing#moldes-y-troqueles)

## Sobre layerling

### ¿Cómo se desarrolla layerling y cuánto cuesta?

layerling se desarrolla a tiempo completo, todos los días, junto con agentes de IA. Un agente construye un cambio, otros agentes lo revisan de forma independiente, intentan encontrar errores y lo prueban, y después vuelve al primero para que lo corrija. Eso va y viene durante muchas rondas, y cada ronda lleva mucho tiempo, porque cada paso se comprueba a fondo antes de que salga nada. Los módulos que otras personas han aportado a layerling pasan exactamente por las mismas comprobaciones, y lo mismo ocurre con los informes y las pull requests de los usuarios: la IA trabaja en todo ello.

layerling es gratuito, no necesita cuenta y seguirá siendo gratuito. Hacerlo no es gratis: los agentes de IA que hay detrás cuestan mucho dinero cada mes, y layerling es un trabajo a tiempo completo que también tiene que dar para vivir. Una [pequeña donación](support:) ayuda a pagar todo eso: el trabajo de la IA, el servidor y el tiempo del desarrollador.

Más información: [Alojarlo tú mismo](chapter:offline-and-install#alojarlo-tu-mismo)

### ¿Es gratis layerling? ¿Puedo vender lo que diseño con él?

layerling es software libre bajo la licencia AGPL-3.0, sin cuenta. La licencia se refiere al programa: quien modifique layerling y lo ofrezca a otros a través de una red tiene que ofrecer también el código fuente. No pone condiciones a los modelos que hagas. Las fuentes tipográficas y los modelos que importes conservan sus propias licencias.

Si quieres apoyar el proyecto, una [pequeña donación](support:) ayuda con los costes del servidor y del desarrollo. Es voluntaria, y nada en layerling depende de ella.

Más información: [Alojarlo tú mismo](chapter:offline-and-install#alojarlo-tu-mismo)

### ¿Puedo usar layerling con una clase del colegio?

Sí. En layerling.com o instalado como aplicación sin conexión, una clase empieza sin cuentas ni inicio de sesión; {{ui:workspace.simpleMode}} (`?mode=simple`) reduce la barra de herramientas para alumnado más joven, {{ui:workspace.classicLook}} reproduce la cuadrícula y la iluminación de Tinkercad, y los archivos `.lyl` iniciales pueden incluir [notas](chapter:measuring-and-notes#notes) paso a paso y [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Si alojas layerling tú mismo en la red del centro o en un servidor en la nube, `LAYERLING_SHARED_PROJECTS_DIR` con `LAYERLING_NEW_DESIGNS_ON_SERVER=always` mantiene todos los diseños en el servidor, el alumnado puede abrir plantillas con {{ui:dashboard.openCopy}}, y `LAYERLING_USER_HEADER` detrás de Basic Auth o del SSO del centro aísla a cada estudiante en `.users/<user>/` en el servidor.
Con `LAYERLING_TEACHERS`, los docentes indicados ahí ven además una carpeta {{ui:shared.studentsFolder}} y abren el diseño de cada alumno como copia, sin cambiar el archivo del alumno.

Más información: [Usar layerling en colegios y clases](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### ¿Cómo informo de un error o pido algo?

{{ui:editor.bugReport}}, en la barra inferior, guarda un ZIP con el diseño y un breve texto sobre la versión, la dirección web y el navegador; no contiene nada personal, salvo la dirección web si usas tu propia copia. Adjúntalo en el foro o en las discusiones de GitHub. En ambos sitios son bienvenidas las preguntas y las peticiones.

Más información: [Informar de un error](chapter:files-and-saving#informar-de-un-error) y [Ayuda y comentarios](chapter:offline-and-install#ayuda-y-comentarios)

### ¿Dónde puedo descargar el logotipo de layerling?

El símbolo, el logotipo con el nombre para fondos claros y oscuros y el icono de la aplicación están disponibles como SVG, PNG transparente y en un único archivo ZIP en la [página de logotipos](/logos.html?lang=es). Puedes usarlos en vídeos, tutoriales, artículos o mensajes de foros sobre layerling. En la misma página hay también banners de perfil, por ejemplo para MakerWorld, e insignias «Made in layerling.com» para la esquina de las fotos de tus modelos.

Más información: [Ayuda y comentarios](chapter:offline-and-install#ayuda-y-comentarios)
