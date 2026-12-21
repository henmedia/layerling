---
title: Vista y plano de trabajo
summary: Moverse por la escena, mirar de frente y colocar formas nuevas sobre la superficie que quieras.
---

## Moverse por la escena

Con el ratón:

| Qué haces | Qué pasa |
| --- | --- |
| arrastrar con el botón derecho | girar la vista |
| hacer clic con el botón derecho | sobre un cuerpo, un menú con las órdenes más usadas: duplicar, orificio o sólido, agrupar, ocultar, bloquear, eliminar y más; sobre un espacio vacío, Pegar y Seleccionar todo |
| arrastrar con el botón central | desplazar la vista |
| rueda del ratón | acercar y alejar |
| mantener pulsado [[Ctrl]] / [[Cmd]] y arrastrar con el botón izquierdo | desplazar también la vista (en el panel táctil de un MacBook: mantén pulsado [[Cmd]], pulsa y arrastra); en un Mac, si mantienes pulsado Control, la vista gira, porque Control-clic es el clic derecho del Mac |
| doble clic en un punto vacío del plano de trabajo o fuera de la placa | desplaza la vista hasta que ese punto queda en el centro; después la vista gira alrededor de él |
| clic derecho y luego {{ui:contextMenu.centreView}} | desplaza la vista para que el punto bajo el puntero, sobre un cuerpo o sobre el plano de trabajo, quede en el centro; después la vista gira alrededor de él |

Estos son los botones propios de layerling; con {{ui:workspace.mouseScheme}} en los ajustes los cambias al estilo de Fusion, SolidWorks o tu laminador (ver más abajo).

La rapidez con que hace zoom la rueda se regula con {{ui:workspace.zoomSpeed}} en los ajustes, dentro de {{ui:workspace.controls}}: es un control deslizante de 1 a 14 que empieza en 5. Solo afecta a la rueda y al panel táctil: los botones y las teclas [[+]] y [[−]] hacen zoom siempre en los mismos pasos pequeños. Cada muesca de la rueda del ratón hace el mismo zoom en todos los navegadores; en un panel táctil, el zoom depende de cuánto deslices los dedos. {{ui:workspace.panSpeed}}, justo debajo, regula la rapidez con que la vista sigue al ratón al desplazarla: un control de 1 a 9; en 5, donde empieza, el punto que agarras se queda bajo el cursor.

**Los botones del ratón, como en tu laminador.** Si estás acostumbrado a Bambu Studio u OrcaSlicer, ve a los ajustes y, dentro de {{ui:workspace.controls}}, pon {{ui:workspace.mouseScheme}} en {{ui:workspace.mouseSchemeSlicer}}. Entonces, arrastrar con el botón izquierdo sobre un espacio vacío gira la vista, el botón derecho la desplaza como el central, y Mayús con el botón izquierdo dibuja el recuadro de selección. Arrastrar sobre un cuerpo sigue moviéndolo, y un clic derecho corto sigue abriendo el menú. En un boceto, el botón derecho también desplaza la vista.

**Botones del ratón como en tu programa de CAD.** El esquema propio de layerling es el de Tinkercad y Onshape: el botón derecho gira la vista y el central la desplaza. Con {{ui:workspace.mouseSchemeFusion}}, el botón central desplaza la vista, la gira con Mayús y hace zoom con Ctrl y Mayús. Con {{ui:workspace.mouseSchemeSolidWorks}}, el botón central gira la vista, la desplaza con Ctrl y hace zoom con Mayús. Para el zoom, arrastra hacia arriba para acercarte y hacia abajo para alejarte. El botón derecho gira la vista en ambos, la rueda hace zoom como siempre y el izquierdo selecciona y mueve. Un boceto es plano, así que allí el botón central siempre lo desplaza.

**Ratón 3D.** Un SpaceMouse u otro ratón 3D gira, desplaza y acerca la vista 3D: empuja la tapa hacia delante para acercar, deslízala para desplazar la vista, inclínala para inclinar la vista y gírala para girar la vista. En los ajustes, dentro de {{ui:workspace.controls}}, haz clic en {{ui:workspace.spaceMouseConnect}} y elige el dispositivo en la ventana que abre el navegador; el navegador recuerda la elección, así que solo hay que hacerlo una vez. Funciona en Chrome y Edge, que pueden comunicarse con estos dispositivos; Firefox y Safari no. Si una dirección se siente al revés, márcala debajo del botón: desplazar a los lados, desplazar arriba y abajo, zoom, inclinar o girar. Algunos ratones 3D el navegador también los encuentra como un mando de juego; layerling usa entonces ese ratón por sí solo en cuanto mueves la tapa, sin hacer clic en {{ui:workspace.spaceMouseConnect}} tras reiniciar. Un ratón usado como mando de juego guarda sus direcciones marcadas aparte de las que valen tras {{ui:workspace.spaceMouseConnect}}, porque algunos dispositivos funcionan ahí al revés; una línea bajo las casillas indica cuándo se lee el ratón de ese modo. Lo rápido que mueve la vista se ajusta con el control {{ui:workspace.spaceMouseSpeed}} bajo las casillas; {{ui:workspace.zoomSpeed}} y {{ui:workspace.panSpeed}} son solo para el ratón normal.

**Ratón 3D a través de 3DxWare.** Con 3DxWare, el controlador de 3Dconnexion, el ratón 3D funciona en cualquier navegador, también en Firefox y Safari. Marca {{ui:workspace.spaceMouse3dx}} en {{ui:workspace.controls}}; en Firefox y Safari viene marcado desde el principio. La línea de debajo indica si se encontró 3DxWare; si está en marcha pero no se encuentra, abre una vez la página que da esa línea y acepta su certificado. Mientras 3DxWare está conectado, es él quien mueve la vista, y el ratón no se lee además por las otras vías. Las direcciones invertidas y {{ui:workspace.spaceMouseSpeed}} actúan sobre los ajustes propios de 3DxWare y se guardan aparte para esta vía. Los botones del ratón pueden ejecutar comandos de layerling: asígnalos en los ajustes de 3DxWare, en Layerling, donde se ofrecen los comandos de la barra de herramientas y las vistas, como la vista superior. Los botones de vista propios de 3DxWare giran la vista como el cubo de vista.

En una tableta o un móvil, dos dedos hacen zoom (separándolos y pellizcando) y desplazan la vista (deslizándolos juntos). Un dedo sobre un espacio vacío gira la vista, y un toque ahí quita la selección; sobre una forma o un tirador, el dedo trabaja en el diseño, igual que el botón izquierdo del ratón. Si quieres girar la vista también con un dedo que empiece sobre una forma, activa {{ui:camera.touchRotate}} en la barra de vista. Ese interruptor aparece en los dispositivos con pantalla táctil.

Una tableta gráfica con lápiz se comporta como un ratón: la punta es el botón izquierdo y el botón lateral del lápiz, el derecho, para girar la vista y para abrir el menú. Las teclas rápidas de la tableta se pueden asignar en su controlador a los [atajos de teclado](chapter:shortcuts) de layerling.

**En una tableta, trabaja con un lápiz si puedes.** Su punta es mucho más fina que la yema de un dedo y no tapa lo que quieres tocar, así que aciertas con exactitud los puntos pequeños, las líneas finas y los tiradores de un boceto, los puntos de medida y las aristas, y cansa menos trabajar mucho rato. layerling ya deja que un dedo alcance puntos, líneas, tiradores y aristas desde un poco más lejos que el puntero del ratón, pero el lápiz sigue siendo lo más preciso. Esto vale para un lápiz que la tableta reconoce como tal (un S Pen, un Apple Pencil y similares). Un lápiz sencillo con punta de goma cuenta para la pantalla como un dedo y no es más fino que uno. Un lápiz así toma los tiradores de una selección solo donde están, como un ratón, no a la distancia de un dedo. Con el dedo o el lápiz, un deslizador solo se mueve si tomas su botón y lo arrastras de lado: un deslizamiento que empieza en otro punto de la barra desplaza el panel y deja el valor como está.

En una tableta no hay botón derecho: mantén un dedo quieto medio segundo sobre una forma o sobre un espacio vacío y se abre el mismo menú que abre el clic derecho, con **Seleccionar todo** si es sobre un espacio vacío. **Seleccionar varios**, en ese mismo menú, hace en la tableta las veces de la tecla Mayús: cada toque sobre un cuerpo lo añade a la selección o lo vuelve a quitar, hasta que toques un espacio vacío o pulses [[Esc]]; un dedo sobre un espacio vacío sigue girando la vista. Los tiradores que rodean una forma seleccionada se pueden coger con el dedo aunque lo pongas un poco al lado.

### El cubo de vista

El cubo de arriba a la izquierda muestra hacia dónde miras. Un clic en una de sus caras salta a la vista principal desde arriba, abajo, delante, detrás, la izquierda o la derecha. Un clic en una esquina del cubo mira el modelo en diagonal desde esa esquina, y un clic cerca de una arista mira desde esa arista, entre dos caras; la zona se ilumina mientras el puntero está encima. Las teclas numéricas [[1]] a [[6]] también dan las vistas principales. Si mantienes pulsado [[Mayús]] a la vez, la vista además hace zoom a la selección, como con [[Mayús]]+[[F]].

Si arrastras el cubo, giras la vista, igual que al arrastrar con el botón derecho del ratón. Sin nada seleccionado, las flechas del teclado también giran la vista: 15° por pulsación, 90° con [[Mayús]]. Giran el modelo hacia donde apuntan: [[→]] gira su parte delantera hacia la derecha y [[↑]] inclina su parte delantera hacia arriba. Manteniendo pulsado [[Ctrl]], las flechas desplazan en cambio la vista por la pantalla: una décima parte de la imagen por pulsación, o la mitad si además pulsas [[Mayús]]. El modelo se mueve hacia donde apuntan. Si hay algo seleccionado, las flechas mueven la selección; para girar la vista, haz antes clic en un espacio vacío. En una pantalla táctil, esto se hace con un dedo, sin activar {{ui:camera.touchRotate}}.

Un clic en un lado del cubo, o una de las teclas [[1]] a [[6]], también fija la vista en ese lado, para alinear piezas: el lado se muestra plano, sin perspectiva, y la vista deja de girar; desplazar y hacer zoom siguen funcionando. Un candado en la esquina del cubo lo indica. [[Esc]], un clic en el candado o el mismo lado otra vez vuelven a la vista que tenías antes. {{ui:camera.home}}, una esquina o arista del cubo, arrastrar el cubo y las teclas de flecha también lo terminan, sin volver atrás.

### La barra de vista

En el borde izquierdo hay una barra estrecha. Todos sus botones, de arriba abajo, de un vistazo; el botón sobre la tabla la imprime en una hoja para tenerla junto al ordenador, o la guarda como PDF:

{{print-table}}

| | Botón | Qué hace | Tecla |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Toda la escena a la vista | [[Inicio]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Acerca a la selección; sin selección, toda la escena | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Acerca un paso | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Aleja un paso | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Un dedo gira la vista, también sobre una forma (solo pantallas táctiles) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Qué tiradores alcanza un dedo: todos, mover, tamaño, girar o ninguno (solo pantallas táctiles) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vista plana sin perspectiva, o de vuelta | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Una segunda vista en su propia ventana |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Barras de desplazamiento que deslizan la vista |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Oculta la placa y su cuadrícula, para mirar desde abajo |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Cuánto se dibuja alrededor del modelo: notas, cotas, cuadrícula y más | [[V]] mantenida lo muestra todo |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Pone el plano de trabajo sobre una cara | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Un boceto del contorno de una cara en la que haces clic |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Un boceto del contorno de la selección |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Gira la vista de frente al plano de trabajo | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Oculta el plano de trabajo sobre una cara (solo mientras está en una) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Devuelve el plano de trabajo a la placa base (solo mientras está en una cara) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Abre la vista en corte para mirar dentro |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mide entre puntos y aristas |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Coloca una escuadra con escala en una esquina |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mide un ángulo entre puntos o caras, o de una línea respecto a los ejes |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Coloca una nota en el diseño | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Muestra u oculta las notas y los puntos de referencia | [[Mayús]]+[[N]] |

Algunos botones solo aparecen donde se pueden usar: los dos para dedos en una pantalla táctil, la segunda vista en un ordenador, y el ojo y la flecha del plano de trabajo mientras está sobre una cara. Con {{ui:workspace.measureBar}} activado, la cinta métrica, la escuadra y el transportador están en una barra propia en su lugar (la vista en corte se mueve allí también solo cuando la barra de vista está oculta).

Con más detalle:

- {{ui:camera.home}} vuelve a encuadrar toda la escena. La tecla es [[Inicio]]; [[F]] hace lo mismo si no hay nada seleccionado.
- {{ui:camera.focusSelection}} hace zoom a la selección ([[F]] o [[Mayús]]+[[F]]); si no hay nada seleccionado, encuadra toda la escena, igual que [[F]].
- {{ui:camera.zoomIn}} y {{ui:camera.zoomOut}} hacen zoom paso a paso, igual que las teclas [[+]] y [[−]].
- {{ui:camera.orthographic}} cambia a una vista plana en la que las aristas paralelas siguen siendo paralelas. Para medir y alinear aristas suele ser más cómoda que la vista en perspectiva. [[O]] alterna entre las dos, y un segundo clic vuelve a la de antes.
- {{ui:camera.secondView}} abre una segunda vista del diseño en una ventana propia, descrita más abajo. Un segundo clic la cierra.
- {{ui:camera.showScrollbars}} pone una barra de desplazamiento en la parte inferior de la vista y otra a lo largo de su borde derecho. Arrastra una barra para desplazar la vista con suavidad, haz clic en una flecha de su extremo para moverla un poco (mantenla pulsada para seguir), o haz clic junto a la barra para avanzar casi una vista entera. Nada gira y, a diferencia de las teclas de flecha, las barras funcionan con una pieza seleccionada: útil de cerca, en detalles pequeños. Un segundo clic las oculta; {{ui:workspace.startWithScrollbars}} en los ajustes decide si un diseño se abre con ellas. Este navegador también recuerda la elección.
- {{ui:camera.hideWorkplane}} (el ojo sobre una cuadrícula) oculta la placa con su cuadrícula, para que puedas mirar desde abajo la parte inferior de un diseño. Solo cambia la vista: las formas nuevas siguen apareciendo en el plano de trabajo. Un segundo clic vuelve a mostrarla. Con un plano de trabajo sobre una cara se llama {{ui:camera.hideBuildPlate}} y oculta solo la placa de impresión: el plano de trabajo sobre la cara se queda, tiene su propio ojo, {{ui:camera.hideFaceWorkplane}}. También es un comando de la búsqueda de comandos, así que una tecla propia puede alternarlo.
- {{ui:camera.placeWorkplane}}, la cinta métrica y la escuadra son herramientas aparte; se explican más abajo y en [Medidas y notas](chapter:measuring-and-notes).

La flechita de arriba del todo de la barra la oculta si te estorba. Si arrastras ese mismo botón, mueves la barra a cualquier punto del editor, también en un boceto; un doble clic la devuelve a su sitio. La vista previa 3D de un boceto de revolución se mueve del mismo modo, arrastrándola por su título.

{{ui:workspace.viewBarButtons}} en los ajustes quita de la barra los botones que nunca usas: una marca por cada botón, y {{ui:workspace.ribbonShowAll}} los devuelve todos. Las teclas y la búsqueda de comandos siguen ejecutando lo que quitaste.

Cuando la vista no es lo bastante alta para la barra en una columna, la barra se pone en dos, para que ningún botón quede bajo el borde inferior. Los controles más grandes ({{ui:workspace.toolbarSize}}) necesitan más altura; con {{ui:workspace.measureBar}} activado, la barra tiene tres botones menos y queda en una columna en una vista más baja.

Un diseño se abre tal como lo dejaste: el ángulo, el zoom y la posición de la vista se guardan con él en este navegador, así que retomas el trabajo donde te quedaste, también después de volver a Inicio o de cerrar la página. Un archivo guardado (.lyl) lleva la vista consigo, así que en otro sitio también se abre con ella. La vista no forma parte del historial de deshacer.

Además, en cada diseño puedes guardar cuatro vistas propias. [[Mayús]]+[[7]], [[Mayús]]+[[8]], [[Mayús]]+[[9]] o [[Mayús]]+[[0]] guarda en esa tecla la vista exactamente como está —ángulo, posición, zoom y si es plana o en perspectiva—, y la tecla sola ([[7]], [[8]], [[9]] o [[0]]) la recupera. Un mensaje arriba a la izquierda confirma que se ha guardado; si vuelves a guardar en la misma tecla, se sustituye la vista. Igual que la vista de antes, las vistas guardadas se quedan con el diseño en este navegador y viajan en un archivo guardado (.lyl), y no forman parte del historial de deshacer.

### Nivel de detalle

{{ui:detail.title}}, en la barra de vista, abre un control deslizante para cuánto se dibuja alrededor del modelo, de {{ui:detail.level5}} a {{ui:detail.level1}}. {{ui:detail.level4}} quita las notas y los rótulos de la placa; {{ui:detail.level3}}, también los puntos de referencia, las distancias al mover y hasta el origen, y la altura sobre la placa; {{ui:detail.level2}}, también las medidas de la selección, las líneas de ajuste y las flechas de los ejes; y {{ui:detail.level1}}, también la cuadrícula. {{ui:detail.distances}} abarca las distancias al mover, hasta el origen y la altura sobre la placa, mientras que {{ui:detail.dimensions}} abarca los cuadros de medidas de la selección (ancho, fondo, alto) y los ángulos.

Debajo, cada uno de estos elementos tiene su propio interruptor; si cambias uno, el nivel se llama {{ui:detail.own}}. {{ui:detail.handles}}, los cuadrados y flechas de la selección, se quedan en todos los niveles hasta que los desactives aquí. Lo que desactivas en los ajustes queda desactivado en todos los niveles. Mantener pulsada [[V]] lo muestra todo un momento, también lo que [[Q]] y [[Mayús+Q]] han ocultado. Un campo en el que hagas clic mientras tanto sigue abierto al soltar. Solo cambia la vista: el ajuste y la medición siguen funcionando, las medidas de la cinta métrica siempre se ven, y no cambian ni el diseño ni la exportación. El boceto tiene su propio control, para notas, aristas de otras piezas, medidas y cuadrícula, y este navegador recuerda ambos.

### Una segunda vista en su propia ventana

{{ui:camera.secondView}} abre una ventana que muestra el mismo diseño a través de una cámara propia, para que puedas verlo desde dos lados a la vez; por ejemplo, de frente mientras trabajas desde arriba. Cada cambio que haces en el editor aparece allí al instante; el diseño solo se cambia en la ventana principal, y los tiradores también se quedan allí. En la segunda ventana, el ratón y el cubo de vista giran su vista como aquí, y también las teclas: [[1]] a [[6]], [[F]], [[Inicio]], [[O]], [[+]] y [[−]], las flechas para girar y [[Ctrl]] con las flechas para desplazar. [[F]] allí hace zoom sobre lo que está seleccionado en el editor. Las cuatro vistas guardadas del diseño también funcionan allí: [[7]], [[8]], [[9]] y [[0]] las recuperan, y [[Mayús]] con una de esas teclas guarda en ella la vista de esa ventana, para las dos ventanas. Su propia barra de vista tiene {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} y {{ui:camera.hideWorkplane}}, que actúan solo sobre esa ventana. La ventana se abre donde la dejaste, con el mismo tamaño, y se cierra con el editor. En móviles y tabletas el botón no aparece.

## Mirar por dentro: la vista de sección

{{ui:camera.sectionView}}, la herramienta de corte bajo los botones del plano de trabajo, abre la vista con un corte a lo largo de un plano para que puedas comprobar paredes, cavidades y piezas que encajan unas en otras. No se corta nada de verdad: el diseño, sus archivos y cualquier exportación quedan enteros. Donde el plano atraviesa un sólido, el corte se rellena con el color del cuerpo algo más oscuro, y un orificio dentro de él queda vacío, así que distingues lo macizo de lo hueco; la cara rellena aparece un momento después de que el plano deja de moverse. En {{ui:camera.sectionCutFace}} eliges cómo se ve el corte: {{ui:camera.sectionCutFaceHatch}}, la opción inicial, lo raya como un plano, y un cuerpo que está dentro de otro se raya en el otro sentido, para que se distingan; {{ui:camera.sectionCutFaceFill}} lo rellena de un solo color; {{ui:camera.sectionCutFaceOpen}} lo deja abierto y ves el interior de la piel del cuerpo. La elección vale para todos los diseños.

![La ventana de la herramienta Vista en sección junto a un cuerpo cortado a lo largo del eje X: el corte muestra el orificio del interior.](shot:section-view)

- Elige el eje al que el plano queda perpendicular: X (anchura), Y (profundidad) o Z (altura), como en los campos de posición. El plano empieza en el centro de tu diseño.
- {{ui:camera.sectionOrientation}} decide a qué se refieren estos ejes. {{ui:camera.sectionOrientationWorld}} toma los ejes del diseño. {{ui:camera.sectionOrientationWorkplane}} toma los del plano de trabajo: Z corta entonces en paralelo a él, X e Y en perpendicular, y la posición se cuenta desde su origen. Con el plano de trabajo sobre una cara inclinada, cortas en paralelo a esa cara, y el corte se desplaza con él cuando mueves el plano de trabajo. {{ui:camera.sectionOrientationView}} pone el plano de cara a la pantalla: quita lo que queda por delante, y el control deslizante lo empuja más adentro del diseño en la dirección en que miras, por ejemplo para llegar a una pieza tapada y hacer clic en ella. Si después giras la vista, el corte gira con ella; hacer zoom y desplazar la vista lo dejan donde está. Desactiva {{ui:camera.sectionFollowView}} para dejar quieto el corte y ver la cara del corte de lado.
- {{ui:camera.sectionCoarse}} mueve el plano por todo el diseño; {{ui:camera.sectionFine}} lo mueve solo un poco a cada lado de donde está, para afinar en décimas de milímetro. También puedes escribir la posición.
- {{ui:camera.sectionTop}} y {{ui:camera.sectionBottom}}, junto a la posición, ponen el plano justo dentro de la parte superior o inferior de la selección, o de todo el diseño si no hay nada seleccionado, por ejemplo para medir justo en un borde. En X e Y, y con los ejes de la vista, se llaman {{ui:camera.sectionMax}} y {{ui:camera.sectionMin}}.
- El botón junto a los ejes muestra el otro lado del corte, {{ui:camera.sectionReset}} devuelve el plano al centro y {{ui:camera.sectionShowPlane}} oculta el plano azul.
- Puedes hacer clic en lo que deja al descubierto el corte y seleccionarlo, paredes interiores incluidas.
- {{ui:camera.sectionWorkplane}} pone el plano de trabajo sobre el corte. Queda en el plano de la sección y mira hacia fuera del cuerpo que se conserva, como la cara que deja un corte. Si después cambias al boceto, este empieza justo ahí, y el contorno tenue muestra el corte, que puedes seguir al dibujar y al que puedes ajustar. Así dibujas, por ejemplo, una tapa que encaje en la cavidad que has abierto con la sección. El botón junto a los ejes elige qué lado se conserva y, con ello, hacia dónde mira el plano de trabajo. El plano de trabajo se devuelve a la placa base como siempre.
- {{ui:camera.sectionSketch}} inicia un boceto nuevo justo sobre el corte, con los contornos del corte ya dentro como líneas: un orificio entra como un círculo de verdad, una esquina redondeada como un arco. Cámbialos, borra lo que no necesites, sigue dibujando y termina: el cuerpo crece desde el corte hacia el lado que se quita, de modo que una pieza que debe encajar con otra, como una tapa, un inserto o una junta, parte del contorno de esa misma pieza. El botón junto a los ejes elige ese lado. Como en el SVG, solo cuentan los cuerpos visibles y los orificios ya están restados.
- {{ui:camera.sketchFromFace}}, el botón junto a {{ui:camera.placeWorkplane}}, hace lo mismo con un clic, sin la vista de sección: haz clic en él y luego en una cara plana de una pieza. En esa cara empieza un boceto nuevo con su contorno y cada agujero que tenga, los agujeros como círculos reales; solo cuenta la pieza en la que hiciste clic. Al terminarlo, el cuerpo crece hacia fuera de la cara, así que una placa o una tapa que debe coincidir con los agujeros de tornillo de otra pieza parte de esos mismos agujeros. [[Esc]] o un segundo clic en el botón cancela. La cara es lo que se une por las aristas: lo demás que esté en el mismo plano, como una segunda cara que solo la toca en una esquina o un corte que el plano haría más adentro de la pieza, queda fuera.
- {{ui:camera.sketchFromOutline}}, a su lado, toma objetos enteros en vez de una cara: selecciona uno o varios y haz clic en él. Su contorno, visto de frente sobre el plano de trabajo, se convierte en un nuevo boceto sobre el plano de trabajo, con los agujeros que lo atraviesan. Con el plano de trabajo sobre la placa es el contorno visto desde arriba; para la vista desde un lado, pon antes el plano de trabajo en una cara lateral. Los objetos ocultos se quedan fuera, y un agujero seleccionado corta a los demás como en la exportación.
- {{ui:camera.sectionMeasure}} mide directamente sobre el corte: el contorno se ve en azul, y dos clics sobre él dan la distancia, además de sus componentes a lo largo de los dos ejes del plano. Los dos puntos se ajustan al contorno, con preferencia por las esquinas. Cuando el segundo clic cae en cualquier punto de la pared de enfrente, se ajusta en perpendicular al primer punto, así que lees grosores de pared, huecos y holguras sin tener que apuntar con exactitud. Un tercer clic empieza la siguiente medición, y [[Esc]] termina de medir. Así desaparecen también los puntos y no vuelven la próxima vez; el botón de la papelera junto al número borra los puntos sin terminar de medir. Al mover el plano se borra la medición. En un contorno redondo, como el corte de un cilindro o de un orificio, una crucecita marca el centro, y el centro también sirve para ajustar. Haz clic en un punto de la circunferencia y acércate luego al punto opuesto: el segundo clic cae justo enfrente, pasando por el centro, y la cifra lleva Ø, el diámetro. Del centro a un punto de la circunferencia obtienes R, el radio. Con el primer punto en una circunferencia, un anillo discontinuo marca el punto opuesto, y este se ajusta desde un poco más lejos.
- {{ui:camera.sectionExportSvg}} guarda los contornos del plano de corte como SVG a escala 1:1, para un láser, un plóter, una plantilla o una junta. Un corte en X se ve desde la derecha, uno en Y desde delante y uno en Z desde arriba. Como en la exportación, solo entran los cuerpos visibles, los orificios ya están restados y los cuerpos del mismo color se unen en un solo contorno. Cada color queda como un trazado propio sin relleno, para que el programa del láser los separe en capas.

La ventana de herramienta cuelga de su botón. Si tapa algo, arrástrala por su barra de título a cualquier punto del plano de trabajo; la próxima vez también se abre ahí. Para devolverla a su sitio, haz doble clic en la barra de título o suéltala sobre el botón.

La X y [[Esc]] cierran la ventana; si hay una medición en curso, [[Esc]] la termina primero. El corte se mantiene hasta que lo desactivas con {{ui:camera.sectionActive}} o vuelves a la página de inicio. Mientras está activo, su botón sigue resaltado. Lo que coloques en el lado que queda cortado solo se ve cuando desactivas el corte. Una tableta no tiene [[Esc]], así que ahí la ventana tiene dos botones más: {{ui:camera.sectionBack}} termina la medición si hay una en curso y, si no, cierra la ventana, y {{ui:camera.sectionConfirm}} cierra la ventana de una vez. En un ordenador no aparecen.

## El plano de trabajo

Las formas nuevas se alinean con el plano de trabajo. Al principio es la placa base con la cuadrícula, pero puedes ponerlo sobre cualquier superficie para colocar algo en un lateral o en una cara inclinada.

1. Pulsa [[W]] o haz clic en {{ui:camera.placeWorkplane}}.
2. Pasa el ratón por encima de una cara de un cuerpo. La cara se ilumina.
3. Un clic pone ahí el plano de trabajo. Todo lo que añadas a partir de ahora se apoya en esa cara.

Si en cambio haces clic en la placa vacía, el plano de trabajo vuelve a ser el normal: toda la placa con su cuadrícula, el origen en el centro. Si mantienes pulsado [[Alt]] al hacer clic, el plano de trabajo queda horizontal en el punto donde has hecho clic, ajustado a la cuadrícula. Las formas nuevas y los bocetos terminados, también los de revolución, aparecen entonces ahí y no en el centro de la placa. Mientras el plano de trabajo esté así, tendido sobre la placa, la placa solo muestra su contorno: dos cuadrículas en el mismo plano formarían un dibujo que parpadea.

En una cara, el origen del plano de trabajo se ajusta normalmente a la cuadrícula. Si haces clic cerca de una esquina de la cara, queda justo en esa esquina. Cerca de una arista, queda sobre la arista y la cuadrícula se alinea con ella; así eliges a propósito el ángulo de la cuadrícula. Sin una esquina ni una arista cerca, la cuadrícula de una cara horizontal va paralela al cuerpo, así que en una caja girada queda girada con ella.

Al colocarlo, un clic fuera de la placa o [[Esc]] devuelve el plano de trabajo a la placa base. Más rápido aún es {{ui:camera.resetWorkplane}}: el botón con la flecha hacia abajo está en la barra de vista, debajo del ojo, mientras el plano de trabajo está sobre una cara. [[Mayús]]+[[W]] lo pone directamente sobre la cara superior del cuerpo seleccionado. [[Alt]]+[[W]] lo devuelve a la placa base en cualquier momento, haya algo seleccionado o no. Si mantienes pulsado [[Mayús]] al hacer clic, el plano mira hacia el otro lado.

Mientras hay un plano de trabajo sobre una cara, aparece un ojo junto a {{ui:camera.placeWorkplane}}. Oculta el plano de trabajo sin quitarlo, para que veas el diseño sin estorbos: las formas nuevas siguen apareciendo en esa cara y los giros se siguen haciendo respecto a ella. Un clic en el ojo vuelve a mostrarlo, y lo mismo ocurre al colocar un plano de trabajo nuevo. Los tiradores de tamaño de una caja también siguen a un plano de trabajo colocado en uno de sus lados: los tiradores de esquina y de arista quedan sobre esa cara y cada uno cambia la anchura, la longitud o la altura propia de la caja a lo largo de ella. El tirador del centro de la cara cambia la medida perpendicular a ella.

Para mirar el plano de trabajo de frente, pulsa [[P]] o haz clic en {{ui:camera.lookOntoWorkplane}} junto a {{ui:camera.placeWorkplane}} en la barra de vista. La vista gira hasta que ves el plano de frente, desde el lado hacia el que crecen las formas nuevas, con su origen en el centro. Sobre la placa base es la vista desde arriba.

## Placas de impresión

Cuando un diseño contiene más de lo que cabe en una placa, por ejemplo una caja con su tapa y sus insertos, puede tener varias placas de impresión. Haz clic en {{ui:editor.tool.buildPlates}} en el grupo {{ui:editor.group.arrange}}, o elige {{ui:plates.moveTo}} en el menú del clic derecho sobre un cuerpo. Al pie de la vista aparece una barra con un botón por placa; el número indica cuántos cuerpos hay en ella.

![Dos placas de impresión una al lado de la otra, con un cuerpo en cada una.](shot:build-plates)

- Cada placa es tan grande como el plano de trabajo, y las placas están una junto a otra a la derecha de la primera, a 20 mm. Un cuerpo pertenece a la placa en la que está el centro de su base, así que al arrastrarlo al otro lado pasa a la otra placa. Un diseño tiene hasta 12 placas.
- Un clic en una placa de la barra la muestra, y las formas nuevas, los archivos importados y las piezas pegadas aparecen entonces en ella. {{ui:plates.showAll}} las muestra todas. Un doble clic en una placa, o {{ui:plates.rename}}, le da un nombre como «Tapa», que aparece escrito en la placa. Hacer doble clic en otra placa en la vista 3D, o elegir {{ui:contextMenu.centreView}}, la convierte en la placa activa.
- {{ui:plates.selectBodies}}, el botón después de {{ui:plates.remove}}, selecciona todos los cuerpos visibles de la placa activa. Así pasa una placa entera a otro diseño: selecciónala, pulsa [[Ctrl]]+[[C]] para copiarla o [[Ctrl]]+[[X]] para sacarla, abre el otro diseño, haz clic en la placa donde debe ir y pulsa [[Ctrl]]+[[V]]. Las piezas quedan en esa placa colocadas como estaban. [[Supr]] vacía la placa en su lugar.
- Un boceto nuevo en la placa también empieza en la placa activa: el área del boceto muestra esa placa con sus cuerpos, y el cuerpo terminado queda allí.
- {{ui:plates.moveLeft}} y {{ui:plates.moveRight}} cambian el orden, y los cuerpos van con su placa. {{ui:plates.remove}} quita la placa activa; sus cuerpos pasan a la primera placa en el mismo sitio. La siguiente placa pasa a ser la activa y la vista gira hacia ella.
- {{ui:plates.arrange}} coloca los cuerpos seleccionados, o todos, fila a fila en las placas, los más grandes primero, a 5 mm, y añade placas mientras hagan falta. Un cuerpo más grande que una placa se queda donde está.
  Una selección empieza en la placa en la que está, o en la placa activa si ocupa varias, y sigue en las placas siguientes, nunca vuelve a las anteriores; lo que no encuentra sitio se queda donde está.
- {{ui:plates.perRow}}, la lista de al lado, fija cuántas placas hay en una fila: ocho placas pueden estar en dos filas de cuatro. La fila siguiente queda delante y los cuerpos se mueven con su placa; Deshacer restaura las filas y los cuerpos a la vez.
- {{ui:plates.export}} escribe la placa activa como 3MF con un clic, con el nombre de la placa y sea cual sea la selección. [[Mayús]] y un clic abre la ventana de exportación con esa placa elegida, para otro formato.
- Con una impresora elegida, cada cuerpo se comprueba con su propia placa, y la altura de impresión cuenta desde el cuerpo más bajo de esa placa. Una placa con un cuerpo que no cabe muestra su número en rojo.
- En las propiedades, X e Y cuentan desde el centro de la placa del propio cuerpo.

La ventana de exportación ofrece entonces {{ui:export.plates}}: todas las placas en un archivo, una junto a otra como en el diseño; un archivo por placa, reunidos en un ZIP (STL, 3MF y OBJ); o una sola placa, colocada donde está la primera. Un laminador abre cada archivo como una sola placa, así que para imprimir las placas una tras otra conviene usar los archivos por placa. En OrcaSlicer, «Organizar» en un 3MF de todas las placas pone los cuerpos que no caben juntos en una placa uno en cada placa. Mover cuerpos entre placas, repartirlos, ordenar placas y quitar una placa se puede deshacer; añadir una placa vacía y nombrar una placa se guardan con el diseño sin paso de deshacer.

## Cuadrícula y ajuste

La cuadrícula muestra el tamaño de la placa. Abajo a la derecha está el **paso de ajuste**: al mover y al cambiar el tamaño, las formas avanzan a saltos de ese tamaño, por ejemplo de 1 mm. Hazlo más pequeño para el trabajo fino y más grande para colocar a grandes rasgos. {{ui:editor.tool.snapToGrid}}, en la cinta, lleva después las formas seleccionadas al cruce de la cuadrícula más cercano. Al moverlas, las formas también se ajustan a otras formas: consulta [Seleccionar y organizar](chapter:select-and-arrange). Sin ratón: de [[Alt]]+[[1]] a [[Alt]]+[[0]] eligen la opción correspondiente del menú ([[Alt]]+[[1]] desactiva el ajuste), y [[,]] y [[.]] hacen el paso un tamaño más fino o más grueso. También funciona en un boceto.
Un clic corto con el botón central del ratón, sin mover el ratón, abre el menú de pasos de ajuste justo en el puntero, también en un boceto; arrastrar con el botón central pulsado sigue moviendo la vista. En el editor 3D su fila de título tiene también el interruptor mm / in, así que cambias entre milímetros y pulgadas sin que se cierre.

> **Consejo:** cuando encajes piezas con exactitud, deja de girar la vista. Con las teclas numéricas, pasa a la vista desde arriba o de frente y pulsa [[O]] para la vista plana. Así ves enseguida si dos aristas están de verdad a ras.

### La ventana de ajustes

La rueda dentada de la fila del título ({{ui:editor.workspaceSettings}}) abre los ajustes. A la izquierda hay nueve apartados: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} y {{ui:backups.settingsTitle}}. Los cambios se aplican al momento. {{ui:workspace.makeDefault}}, abajo, guarda los ajustes actuales como predeterminados, para que los diseños nuevos empiecen con ellos. Un archivo que abres trae sus propios ajustes; {{ui:workspace.useMyDefault}}, al lado, aplica al diseño abierto tus colores guardados, la cuadrícula, la precisión, la cuadrícula de ajuste y lo demás, y conserva sus unidades y su escala (la precisión y la cuadrícula de ajuste se aplican cuando coinciden las unidades). Si tus ajustes por defecto incluyen una impresora, esa impresora viene con el tamaño de su placa; si no, el diseño conserva su placa y su impresora. {{ui:workspace.close}}, arriba a la derecha, cierra la ventana. Esta parte repasa los ajustes uno por uno. En la página de inicio, {{ui:dashboard.settings}} arriba abre la misma ventana sin un diseño: allí cada cambio va directamente a tu configuración predeterminada para diseños nuevos, y faltan los botones que llevan ajustes entre un diseño y la configuración predeterminada. Las áreas que pertenecen a este navegador, como {{ui:backups.settingsTitle}}, son iguales en ambos casos.

{{ui:profiles.title}}, encima, guardan varios juegos de ajustes, por ejemplo uno por impresora. {{ui:profiles.save}} guarda los ajustes de la ventana con un nombre, hasta doce en este navegador; {{ui:profiles.apply}} los aplica al diseño abierto como {{ui:workspace.useMyDefault}}, incluida la impresora con su placa y el paso de ajuste. El archivo de ajustes los lleva consigo.

{{ui:workspace.exportSettings}} guarda los ajustes de la ventana en un archivo (layerling-settings-<fecha>.json): los colores, la cuadrícula, las sombras, la cámara y los valores de las formas, junto con el tema, el tamaño de la barra de herramientas, la esquina del cubo de vista, los colores de las formas y el juego de cada impresora. En otro ordenador, o tras perder los datos del navegador, {{ui:workspace.importSettings}} vuelve a leer el archivo: pasa a ser tu valor predeterminado para los diseños nuevos y se aplica al diseño abierto como {{ui:workspace.useMyDefault}}. Tus propias teclas de los atajos de teclado van también.

{{ui:workspace.search}}, encima de las secciones, encuentra un ajuste sin saber en qué sección está. Escribe **zoom** y a la derecha aparecen todos los ajustes relacionados, de todas las secciones, y puedes cambiarlos allí mismo. Se busca en los nombres, las explicaciones y las opciones de los menús. El número junto a una sección indica cuántos ajustes se han encontrado en ella; un clic en la sección la abre entera, con esos ajustes marcados. [[Esc]] o la cruz borra la búsqueda.

### Aspecto: tema y cubo de vista

{{ui:workspace.theme}} elige la combinación de colores de todo el programa: {{ui:workspace.themeSystem}} sigue la de tu ordenador, y las demás son {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} y {{ui:workspace.themeGraphite}}. También puedes cambiarla arriba a la derecha del editor.

![El editor con el esquema de color Plata: superficies de gris neutro y un área de trabajo clara.](shot:editor-silver)

{{ui:workspace.shapeColors}} pone en las imágenes de la biblioteca de formas el color con el que empieza una forma nueva (el de su tipo, o el que guardaste con {{ui:inspector.saveDefaults}}). Desactívalo si prefieres las imágenes en gris; el navegador recuerda lo que elijas.

{{ui:workspace.viewCubePosition}} lleva el cubo de vista a otra esquina del plano de trabajo: {{ui:workspace.viewCubePositionTopLeft}} (como ha sido siempre), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} o {{ui:workspace.viewCubePositionBottomRight}}. En cualquier esquina que no sea la de arriba a la izquierda, la barra de vista sube al hueco que deja el cubo. Abajo a la derecha, el cubo queda justo encima del control {{ui:inspector.snapGrid}}. Mientras las propiedades de una forma están abiertas a la derecha, un cubo situado a la derecha se aparta a su izquierda. La esquina se guarda en este navegador y vale para todos los diseños. En una ventana estrecha, como la de un móvil, el ajuste no aparece y el cubo se queda arriba a la izquierda.

{{ui:workspace.viewCentredOnOpenArea}} (activado desde el principio) centra la vista 3D en la parte que deja libre el panel de propiedades de la derecha. Centrada en todo el ancho, el modelo queda a la izquierda del centro y sus líneas corren hacia un punto detrás del panel, así que el horizonte puede parecer torcido aunque la vista no esté girada. La vista se desliza cuando el panel se abre, se cierra, se minimiza o se suelta. La elección vale para todos los diseños de este navegador.

### Cinta: tamaño y botones

{{ui:workspace.toolbarSize}} hace más pequeños o más grandes los botones de la cinta de arriba, su menú de formas, la barra de vista de la izquierda y el panel de propiedades de la derecha: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (como ha sido siempre) o {{ui:workspace.toolbarSizeLarge}}. El tamaño pequeño deja más sitio al plano de trabajo en un portátil; el grande es más fácil de acertar en una pantalla grande o con el dedo. Con botones grandes, los grupos de la cinta pasan a una segunda fila cuando la ventana se queda estrecha. El tamaño está en la pestaña {{ui:workspace.ribbon}} de los ajustes, se guarda en este navegador y vale para todos los diseños.

{{ui:workspace.ribbonButtons}} quita de la cinta los grupos y botones que nunca usas. Haz clic en un grupo para abrir su lista: {{ui:workspace.ribbonGroupShown}} quita el grupo entero, la marca junto a un botón solo ese botón. {{ui:workspace.ribbonShowAll}} lo devuelve todo. Un grupo sin botones desaparece y los demás se adelantan, así cabe más cinta en una fila.

![La página Cinta de las opciones del área de trabajo, con la lista de grupos y botones que se pueden quitar de la cinta.](shot:settings-ribbon)

Lo que quitas solo falta en la cinta: la búsqueda de comandos ([[Ctrl]]+[[K]]) lo sigue encontrando y su tecla lo sigue ejecutando. Las flechas junto a un grupo lo suben o bajan en la lista y, con ello, a lo largo de la cinta; {{ui:workspace.ribbonResetOrder}} devuelve el orden original. Las flechas junto a un botón lo mueven igual dentro de su grupo. La Ayuda se queda siempre. El grupo Formas se mueve y se puede quitar como cualquier otro; su panel se sigue abriendo desde la búsqueda de comandos. Este navegador recuerda la elección, y entra en el archivo de {{ui:workspace.exportSettings}}. Vale para el editor 3D; el boceto tiene su propia barra. Allí {{ui:editor.group.clipboard}} e {{ui:editor.group.history}} están al principio, mientras estén antes de {{ui:editor.group.shapes}} en la cinta 3D; movidos detrás de {{ui:editor.group.shapes}}, quedan detrás de {{ui:sketch.group.select}}.

{{ui:workspace.ribbonFold}}, bajo {{ui:workspace.ribbonGroupShown}} en la lista de un grupo, decide qué hace el grupo cuando la ventana no tiene sitio para todos. {{ui:workspace.ribbonFoldAuto}} es lo de serie: los grupos menos usados se pliegan primero. {{ui:workspace.ribbonFoldAlways}} mantiene el grupo plegado en su único botón incluso en una ventana ancha, así ocupa poco y sigue a mano. {{ui:workspace.ribbonFoldKeep}} hace que se pliegue solo después de todos los demás. {{ui:workspace.ribbonResetOrder}} restablece también esta elección. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} y {{ui:editor.section.surface}} son cuatro grupos propios: cada uno se mueve, se pliega y se quita por separado. {{ui:workspace.ribbonFoldAll}}, arriba en la lista, pliega todos los grupos a la vez, así la cinta queda corta y cada grupo se abre bajo el ratón; {{ui:workspace.ribbonUnfoldAll}} lo deshace.

{{ui:favorites.title}} reúne en un solo sitio las herramientas que más usas, de cualquier grupo. Haz clic derecho en un botón de la cinta o en una forma de la biblioteca y elige {{ui:favorites.add}}; en una tableta, mantenlo pulsado un momento. La estrella junto a un botón en la lista de arriba hace lo mismo. Los favoritos forman un grupo propio junto a {{ui:editor.group.file}}. Arrastra su nombre hacia la vista y flotarán sobre la vista como una barra, igual que la barra de medidas: su primer botón la pliega, arrastrar ese botón la mueve y, soltada sobre la cinta, vuelve a ella. El tirador de la esquina inferior derecha fija cuántos botones van en fila, de una columna a una sola fila. Arrastra un favorito sobre otro para cambiar el orden (en una tableta, mantenlo pulsado un momento y luego muévelo), o haz clic derecho en él. Un favorito se queda aunque quites su botón de su propio grupo. Todo se guarda en este navegador y va en el archivo de {{ui:workspace.exportSettings}}.

### Aspecto: modo rápido

{{ui:workspace.fastMode}} es para ordenadores más lentos. Desactiva las sombras, las líneas de arista en todos los cuerpos y la inercia de la cámara, y dibuja la vista solo a la resolución de la pantalla. Tus propios ajustes se guardan para más adelante, y mientras está activado, los interruptores que anula indican {{ui:workspace.offInFastMode}}. Más cosas que ayudan en un ordenador lento, en «Cuando layerling va lento», más abajo.

### Aspecto: colores de la zona de trabajo y del boceto

Los colores de la zona de trabajo se eligen en {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} y {{ui:workspace.surfaceColor}} para el tema claro (los temas oscuros tienen los suyos), y el color de la cuadrícula, en {{ui:workspace.workplane}}. Cada color es un botón que muestra ese color. Un clic abre una ventanita con el selector de color, una fila de colores ya preparados, un campo para el valor hexadecimal y una flecha que devuelve el color al que traía layerling. [[Intro]] acepta un valor hexadecimal escrito, y un clic fuera de la ventana también.

La vista de boceto tiene sus propios colores: {{ui:workspace.sketchBackground}} para la ventana alrededor de la hoja, {{ui:workspace.sketchPlateColor}} para la hoja bajo la cuadrícula y {{ui:workspace.sketchGridColor}}, todos para el tema claro. {{ui:workspace.sketchGridMajorColor}} da a las líneas más oscuras de la cuadrícula del boceto un color propio; sin él se dibujan a partir del color de la cuadrícula. {{ui:workspace.sketchMatch}} copia de un clic los colores de la zona de trabajo, también el de las líneas más oscuras. La ventana de ajustes también se abre mientras dibujas un boceto, y ahí ves los nuevos colores al instante.

{{ui:workspace.classicLook}} deja la zona de trabajo como la muestra Tinkercad: fondo blanco, una cuadrícula milimétrica de color azul pálido con una línea más oscura cada centímetro, líneas de arista negras y luz desde arriba con sombras suaves. Después puedes seguir cambiando cada valor por separado. Todos empiezan como layerling se ha visto siempre, y lo que mejor te vaya depende de tu monitor.

![Los ajustes de Aspecto: colores del fondo y del plano de trabajo para el tema claro, y el interruptor de las líneas de arista en todos los cuerpos.](shot:settings-appearance)

![El editor con la combinación de colores oscura. La combinación de colores se elige arriba a la derecha: Sistema, Claro, Plata, Oscuro o Grafito.](shot:editor-dark)

### Aspecto: flechas de los ejes y líneas de arista

{{ui:workspace.showAxes}} (activado de forma predeterminada) dibuja tres flechas en la esquina delantera izquierda de la placa: **X** en rojo hacia la derecha, **Y** en verde hacia el fondo y **Z** en azul hacia arriba, igual que cuentan los campos de posición. Es la regla de la mano derecha, la misma que usan Tinkercad, los programas de CAD y los laminadores (*slicers*). Con el plano de trabajo sobre una cara, las flechas lo siguen. Si te estorban, desactívalas aquí. Mientras las flechas están activadas, la cruz central de la cuadrícula también toma sus colores: la línea a lo largo de X en rojo y la de Y en verde, así ves enseguida hacia dónde va cada eje incluso en una pieza pequeña. En el boceto, las dos líneas de cero también toman estos colores.

{{ui:workspace.edgeLines}} dibuja un contorno en cada cuerpo, del color de {{ui:workspace.edgeColor}} (negro al principio, como en Tinkercad): ayuda cuando los colores oscuros se confunden entre sí. Está desactivado de forma predeterminada, y las mallas importadas muy grandes quedan fuera.

![Tres cuerpos oscuros con las líneas de arista activadas: los contornos los separan.](shot:edge-lines)

{{ui:workspace.strongHoles}} dibuja los orificios en un gris más oscuro, menos transparente y con una línea oscura alrededor. Ayuda cuando cuesta encontrar un orificio entre cuerpos transparentes. A diferencia de las líneas de arista, sigue activo en el modo rápido.

{{ui:workspace.holeOpacity}}, justo debajo, fija lo opacos que se dibujan los orificios, del 10 al 90 por ciento. Un valor más bajo deja ver mejor dónde un orificio toca un cuerpo. Al principio es automático: 52 por ciento, o 72 con {{ui:workspace.strongHoles}}; un doble clic en el control vuelve a ese valor.

{{ui:workspace.flushFaces}} controla cómo se dibujan las caras situadas en el mismo plano. {{ui:workspace.flushFacesHatch}} (predeterminado) mantiene la vista estable y marca las caras planas superpuestas de los cuerpos seleccionados frente a todos los demás cuerpos visibles con un rayado diagonal; se omiten las caras curvas y las mallas muy finas de más de 20.000 triángulos. {{ui:workspace.flushFacesCalm}} usa los mismos pequeños desplazamientos de profundidad para que las caras enrasadas de huecos, cuerpos seleccionados y no seleccionados permanezcan estables sin parpadear ni marcas. {{ui:workspace.flushFacesFlicker}} desactiva el desplazamiento de profundidad para que las caras enrasadas parpadeen como antes (el aspecto varía según la tarjeta gráfica y el navegador). Vale para todos los diseños de este navegador.

### Aspecto: luz y sombras

{{ui:workspace.showShadows}} activa y desactiva las sombras proyectadas. Dos controles deslizantes ajustan cómo se iluminan los cuerpos. {{ui:workspace.shadowStrength}} indica lo oscuras que son las sombras proyectadas, y {{ui:workspace.shadeContrast}} pasa luz de la iluminación ambiental uniforme a la luz principal: hacia «intenso», los lados en sombra se oscurecen y las sombras se notan más; hacia «suave», todo se ve más plano. En el extremo superior, el contraste es muy fuerte, de modo que los lados en sombra y las sombras se vuelven muy oscuros. {{ui:workspace.shadowSoftness}} hace que los bordes de las sombras sean suaves en lugar de nítidos. {{ui:workspace.lightAzimuth}} gira la luz principal alrededor de la placa (0° desde delante, 90° desde la derecha), y {{ui:workspace.lightElevation}} la eleva; a 90° queda justo encima de la placa, como en Tinkercad, y las sombras caen justo debajo de los cuerpos. {{ui:workspace.softLighting}} hace que la mayor parte de la luz venga desde donde miras y gire con la vista: ninguna cara queda oscura, y una cara de color oscuro que mira hacia arriba ya no se quema hasta quedar blanca. La luz principal se mantiene un poco para las sombras, y el control del contraste sigue funcionando. Si con la luz baja todavía se ve un reflejo brillante, sube {{ui:workspace.lightElevation}} a 90°: entonces se ve como en Tinkercad. {{ui:workspace.lightReset}} lo devuelve todo a como estaba.

### Aspecto: medidas en el plano de trabajo

{{ui:workspace.showMoveDimensions}} muestra cuánto desplazas lo que arrastras, y {{ui:workspace.showOriginDimensions}}, las distancias de la selección al origen de la placa, también con varios cuerpos seleccionados. Con {{ui:workspace.dimensionsAlwaysVisible}}, estas medidas — y la altura sobre la placa cuando un cuerpo no se apoya en ella — se quedan siempre a la vista, y no solo mientras arrastras. Mientras hay un cuerpo girado seleccionado, sus ángulos aparecen debajo de él en el plano de trabajo; {{ui:workspace.showRotationAngles}} lo desactiva. Más en [Medidas y notas](chapter:measuring-and-notes).

### Controles: seleccionar y mover

{{ui:workspace.selectBeforeMoving}}: con este ajuste, primero hay que seleccionar un cuerpo, y solo el siguiente arrastre lo mueve. Ayuda cuando tocan los cuerpos niños o manos con prisa, y en una pantalla táctil.

{{ui:workspace.frameByDirection}}: un recuadro arrastrado hacia la derecha selecciona solo lo que queda completamente dentro de él, y uno arrastrado hacia la izquierda, todo lo que toca (se dibuja con línea discontinua), como en SketchUp.

{{ui:workspace.doubleClickOpensSketch}} decide si un doble clic sobre un boceto extruido vuelve a abrir el boceto, como en Tinkercad, y {{ui:workspace.doubleClickOpensGroup}}, si un doble clic sobre un grupo o un conjunto lo abre para editarlo. {{ui:workspace.doubleClickCentersView}} decide si un doble clic en un punto vacío del plano de trabajo lleva la vista hasta allí.

{{ui:workspace.objectSnap}} hace que los lados y el centro de una forma se ajusten a otras formas mientras la arrastras; el menú de la cuadrícula, abajo a la derecha, tiene el mismo interruptor. {{ui:workspace.cruise}} hace que una forma nueva quede enganchada al puntero del ratón y se pose en la cara que haya debajo, como Cruise en Tinkercad; si lo desactivas, las formas nuevas aparecen en el centro de la placa. Más en [Seleccionar y organizar](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (en el menú de la rejilla: {{ui:inspector.snapHighlight}}) hace que sobre cada línea a la que se ajusta una forma, mientras la arrastras o cambias su tamaño, se alce un panel fino y transparente, más marcado donde se alinea una cara entera. Está desactivado hasta que lo actives.

### Controles: ratón y cámara

{{ui:workspace.zoomSpeed}} es un control deslizante que va de lento a rápido: la rapidez con que hacen zoom la rueda y el panel táctil; los botones y las teclas de zoom mantienen sus propios pasos pequeños. {{ui:workspace.panSpeed}} es también un control de lento a rápido: la rapidez con que la vista sigue al ratón al desplazarla; en el centro, el punto que agarras se queda bajo el cursor. {{ui:workspace.cameraInertia}}: después de soltar el ratón, la vista sigue girando o desplazándose un momento y frena con suavidad. Si lo desactivas, se para en seco, como en Tinkercad y Fusion 360.

### Aspecto: la vista

{{ui:workspace.startInPerspective}}: el editor se abre entonces en la vista en perspectiva, no en la plana.

{{ui:workspace.startWithScrollbars}}: un diseño se abre entonces con las barras de desplazamiento de la vista. Se guarda con el diseño y con {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: desactivado, la barra de vista no aparece en el editor 3D; el boceto conserva la suya. Las herramientas de medición se van con ella, salvo que {{ui:workspace.measureBar}} esté activado: entonces están en su propia barra, que se mueve arrastrando la flecha y se pliega con un clic en ella. Ambos se guardan en este navegador, no en el diseño.

{{ui:workspace.viewBarOpensOnHover}}: una barra de vista plegada se abre mientras el ratón está sobre su flecha y se vuelve a plegar poco después de que el ratón salga de ella, salvo que una de sus herramientas esté en uso. Un clic en la flecha mientras está abierta así la deja abierta. Solo funciona con el ratón; en una pantalla táctil, un toque abre la barra como antes.

{{ui:workspace.showStepNotices}}: tras un paso como una unión, un mensaje breve en la esquina superior izquierda de la vista dice qué se hizo y ofrece {{ui:shortcuts.undo}}. Desactivado, estos mensajes no aparecen; los que te piden algo o informan de un problema siguen apareciendo, y {{ui:editor.tool.undo}} en la cinta sigue nombrando el paso al señalarlo.

{{ui:workspace.showHoverHints}}: las etiquetas pequeñas que aparecen cuando el ratón se detiene sobre un botón, un tirador o una flecha. Desactivadas, no aparecen en ninguna parte; los signos de interrogación y la búsqueda de comandos ([[Ctrl]]+[[K]]) siguen explicando las herramientas. Si están desactivados, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} debajo mantiene los avisos en la cinta, la barra de vista y las ventanas y los quita solo sobre la vista 3D y el boceto.

{{ui:workspace.viewCubeKeepsTurn}}: un clic en Superior o Inferior del cubo de vista, o las teclas 5 y 6, mira recto hacia abajo o hacia arriba y deja la vista girada como está, redondeada al cuarto de vuelta más cercano. Si mirabas la placa desde la derecha, el lado derecho queda abajo. Desactivado, como al principio, el frente queda siempre abajo.

{{ui:workspace.startView}} fija el ángulo en que se abre un diseño nuevo y al que vuelve {{ui:camera.home}}. Gira la vista y haz zoom hasta que te guste, y haz clic en {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} recupera la vista habitual, desde delante a la derecha. Vale para todos los diseños de este navegador. Un diseño que vuelves a abrir se sigue abriendo tal como lo dejaste.

{{ui:workspace.overhangAngle}} es el ángulo a partir del cual una cara cuenta como voladizo cuando activas Mostrar voladizos en el menú de visibilidad: esas caras se rayan en rojo y blanco. 30° es prudente y 70° cuenta con una buena refrigeración de capa; 45° es lo habitual para empezar. Mientras se muestran, una línea bajo la vista indica el voladizo más pronunciado y cuántos cm² necesitan soportes.

{{ui:workspace.booleanTriangleLimit}} limita cuántos triángulos puede tener una malla importada cuando la cortas, la fusionas o haces una intersección con ella, porque ese cálculo se hace en tu navegador. Una malla que pasa del límite no se procesa: simplifícala antes, o sube el límite si tu ordenador lo aguanta. Un límite más alto puede dejar el editor congelado unos segundos.

### Medidas: unidades, escala y pasos de ajuste

En {{ui:workspace.measurement}} eliges las {{ui:workspace.units}}, la unidad en que se muestran las medidas ({{ui:workspace.scale}}: milímetros, centímetros o metros en el sistema métrico; pulgadas o pies en el imperial), cuántos decimales muestra un número ({{ui:workspace.accuracy}}), con {{ui:workspace.snapGrid}} el paso al que se ajustan los movimientos y los cambios de tamaño, y tus propios pasos de ajuste en {{ui:workspace.customSnapGrids}}.

En {{ui:workspace.measurement}}, dentro de los ajustes, eliges las {{ui:workspace.units}}. Con {{ui:units.imperial}}, layerling muestra todas las medidas en pulgadas: en la forma, en el panel de propiedades, en la cinta métrica y en la regla. La cuadrícula de ajuste ofrece entonces pasos de 1/64 a 1 pulgada, y la cuadrícula de la placa se dibuja en pulgadas (de 1/8 a 1 pulgada; 1/4 de pulgada de forma predeterminada), con una línea más marcada en cada pulgada entera. En {{ui:workspace.inchFormat}} eliges si las pulgadas aparecen como fracciones, igual que en Tinkercad (1 5/8, redondeado a 1/64 de pulgada), o como decimales (1.625), con tantos decimales como indique {{ui:workspace.accuracy}}. Puedes escribirlas de las dos formas, «1 5/8» incluido. Para cambiar rápido entre milímetros y pulgadas está el pequeño interruptor **mm | in** (aparece un tercer botón **stud** cuando el diseño incluye bloques de construcción o usa unidades **stud**), junto a {{ui:inspector.snapGrid}}, en la parte de abajo de la ventana de propiedades: cambia la unidad, la cuadrícula de la placa y el paso de ajuste igual que los ajustes, para este diseño.

En {{ui:workspace.customSnapGrids}}, en ese mismo sitio, añades pasos de ajuste propios: un nombre y un tamaño en milímetros, por ejemplo «Paso de pines 2,54 mm» para la separación de los chips DIP, las tiras de pines y los orificios de las placas perforadas, o «MX Key Unit» con 19,05 mm para la separación de las teclas de un teclado. El menú del paso de ajuste ofrece entonces esa medida entera, a la mitad y a un cuarto (1 ×, ½ × y ¼ ×), para que puedas mover formas un paso entero, medio paso o un cuarto de paso. Si solo quieres la medida tal cual, desmarca {{ui:workspace.customSnapGridParts}}, al lado; el menú tendrá entonces solo ese paso. Los pasos propios se guardan con el diseño y se incluyen al usar {{ui:workspace.makeDefault}}. El menú los muestra después de los pasos estándar, en el orden de la lista: arrastra un paso por el asa que tiene delante, muévelo con las flechas junto al asa u ordénalos todos de una vez de menor a mayor con {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.startWithCornerRuler}}: cada diseño nuevo de este navegador empieza entonces con una escuadra en el origen, consulta [Medidas y notas](chapter:measuring-and-notes). Los diseños que ya tienes se quedan como están, y una escuadra que quitas de un diseño no vuelve. Debajo, {{ui:workspace.startCornerRulerPlace}} ofrece {{ui:workspace.startCornerRulerPlace.origin}} o {{ui:workspace.startCornerRulerPlace.plateCorner}}: la escuadra abarca entonces la placa del diseño, con la esquina delante a la izquierda.

### Plano de trabajo: placa e impresora

{{ui:workspace.printer}} adapta el plano de trabajo a la cama de tu impresora y señala los cuerpos que se salen de ella; consulta [Impresión](chapter:printing). {{ui:workspace.showPlateLabels}} escribe en la placa el nombre del diseño y, si has elegido una impresora, su nombre y su volumen de impresión.

{{ui:workspace.printerPlay}} es la holgura por lado que necesita un pasador impreso para girar en un agujero impreso en tu impresora. {{ui:workspace.fitTestMake}} pone en la cama la prueba de ajuste que la mide; las nuevas tapas, colas de milano, clips, tuercas y la comprobación de holguras empiezan entonces con ella, consulta [Impresión](chapter:printing). Se guarda en este navegador, no en el diseño.

{{ui:workspace.size}} da a la placa un tamaño propio, con {{ui:workspace.width}} y {{ui:workspace.length}} en milímetros o en la unidad que hayas elegido. La cuadrícula siempre pasa por el origen, así que las líneas más marcadas caen sobre los ejes, mida lo que mida la placa.

### Plano de trabajo: cuadrícula

{{ui:workspace.showGrid}} muestra u oculta la cuadrícula de la placa. {{ui:workspace.gridBlockSize}} fija la separación entre sus líneas, y {{ui:workspace.gridMajorEvery}}, si la línea más oscura aparece cada 5 o cada 10 pasos de la cuadrícula; {{ui:workspace.gridMajorColor}} le da a esa línea un color propio, que también toman la cruz central y el contorno de la placa. {{ui:workspace.gridColor}} es el color de las líneas normales.

Todas las líneas de la cuadrícula se ensanchan al acercar el zoom, como en Tinkercad, y siguen viéndose al alejarlo. Si te parece demasiado, desactiva {{ui:workspace.gridLinesGrow}} y las líneas se quedarán de un píxel de ancho con cualquier zoom, como en el boceto.

Si la cuadrícula ha desaparecido, por ejemplo porque se le ha puesto el mismo color que la placa, {{ui:workspace.resetGrid}}, al final del apartado {{ui:workspace.workplane}}, devuelve a sus valores estándar la visibilidad, los colores, la separación y el grosor de sus líneas, aquí y en los valores predeterminados guardados con {{ui:workspace.makeDefault}}.

### Valores iniciales de las formas

En {{ui:workspace.shapeDefaults}} eliges una forma con {{ui:workspace.shape}} y fijas cómo empieza al añadirla: su color, su anchura, su longitud y su altura. El color es el mismo que guarda {{ui:inspector.saveDefaults}} en las propiedades de la forma. {{ui:workspace.useAppDefaults}} devuelve la forma a los valores con los que la crea la aplicación. Las formas con ajustes propios los muestran en {{ui:workspace.shapeDetails}}. Los valores se aplican a las formas nuevas, no a las que ya están en la placa. {{ui:workspace.customLimit}} pone un tope propio a lo grande que pueden hacer esa forma los tiradores y el panel de propiedades; si lo dejas en blanco, se mantienen los límites habituales.

### Historial guardado

En {{ui:workspace.history}}, el control deslizante {{ui:workspace.savedHistory}} fija cuántas acciones terminadas siguen disponibles para Deshacer después de guardar o volver a abrir un diseño. El valor predeterminado es de 100 acciones por diseño. Un límite más bajo descarta para siempre los pasos de deshacer más antiguos del diseño.

## Cuando layerling va lento

layerling calcula y dibuja todo en tu navegador. Por eso, en un ordenador antiguo, con una tarjeta gráfica modesta o con varias pantallas grandes, la vista puede ir lenta y pesada. Esto ayuda:

- **{{ui:workspace.fastMode}}**, en {{ui:workspace.appearance}}, desactiva de golpe todo lo que más le cuesta a la vista: las sombras, las líneas de arista en todos los cuerpos y la inercia de la cámara. Además, dibuja la vista solo a la resolución propia de la pantalla, lo que en pantallas de alta resolución supone hasta cuatro veces menos píxeles. Tus propios ajustes se conservan y vuelven a aplicarse en cuanto lo desactivas.
- **La cámara sigue girando:** cuando sueltas el ratón después de girar, la vista sigue girando un momento y frena con suavidad. Es a propósito, no son tirones. Si vienes de Tinkercad o de Fusion 360, desactiva {{ui:workspace.cameraInertia}} en {{ui:workspace.controls}} y la vista se parará en seco.
- **Interruptores sueltos:** sin el modo rápido, también puedes desactivar solo {{ui:workspace.showShadows}} o {{ui:workspace.edgeLines}}.
- **Usa la tarjeta gráfica:** en Chrome, abre `chrome://gpu` (en Edge, `edge://gpu`). Junto a «WebGL» debería poner «Hardware accelerated». Si pone «Software only», la aceleración por hardware está desactivada en los ajustes del navegador. En Windows también puedes elegir «Alto rendimiento» para el navegador en Configuración → Sistema → Pantalla → Gráficos, para que use la tarjeta gráfica de verdad y no la más débil que lleva integrada el procesador.
- **Simplifica las mallas importadas grandes:** un modelo de muchos cientos de miles de triángulos ralentiza cualquier vista. Cómo aligerarlo se explica en el capítulo de archivos, en «Simplificar una malla importada».
- **Cierra otras pestañas:** todas las pestañas de layerling abiertas y cualquier otra página en 3D comparten la misma tarjeta gráfica.
