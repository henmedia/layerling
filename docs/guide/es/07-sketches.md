---
title: "Bocetos: del contorno al cuerpo"
summary: Dibujar un contorno plano, redondear o achaflanar sus esquinas y convertirlo en un cuerpo estirándolo o haciéndolo girar.
---

No todo se puede montar con formas básicas. Para piezas con un contorno propio, como un soporte, el perfil de un diente o un jarrón, primero dibujas el **contorno** y luego haces un cuerpo a partir de él. Para eso está el modo de boceto.

## Empezar un boceto

Arriba, cambia de {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}. En el grupo {{ui:sketch.group.create}} de la cinta hay tres botones, uno al lado del otro, según lo que quieras que salga del contorno:

- **{{ui:sketch.extrude}}:** El contorno se estira hacia arriba, como un cortador de galletas.
- **{{ui:sketch.revolve}}:** El contorno gira alrededor de un eje, como en un torno. Así salen jarrones, vasos, conos y todo lo que sea redondo.
- **{{ui:sketch.sweep}}:** El contorno avanza a lo largo de una trayectoria: una canaleta para cables que dobla una esquina, un conducto, un anillo alrededor de una forma. Lo tienes más abajo, en «Barrer a lo largo de una trayectoria».

El editor muestra entonces una hoja con cuadrícula. Esa es tu superficie de dibujo.

El boceto se apoya en el plano de trabajo. Para dibujar sobre una cara de un cuerpo, por ejemplo un contorno que deba empezar más arriba, coloca primero el plano de trabajo sobre esa cara con [[W]] (consulta [Vista y plano de trabajo](chapter:view-and-workplane)) y luego empieza el boceto.

## Dibujar

En el modo de boceto, la cinta está dividida en zonas. Abajo, cada herramienta tiene su propia tarjeta: qué haces, un paso por línea, y tras una flecha qué ocurre después. La tecla a la derecha de una tarjeta elige la herramienta.

### Herramientas de dibujo

::: icon=line {{ui:sketch.line}} | [[1]]
= Dibuja líneas rectas de punto a punto.
Haz clic en un punto tras otro.
Mantén pulsada [[Mayús]] para ajustar la nueva línea en pasos de 15°, horizontal y vertical incluidas.
Una pulsación de [[X]] o [[Y]] mantiene en cambio la línea exactamente horizontal o vertical hasta que haces clic; una línea discontinua y un aviso arriba lo indican, y la misma tecla otra vez la libera.
La rueda del ratón hace zoom mientras dibujas. Mantén pulsada [[Z]] mientras la giras para hacer la línea un poco más larga o más corta: 0,01 mm por paso, 0,1 mm si además pulsas [[Mayús]].
=> Junto al puntero aparecen la longitud y el ángulo de la nueva línea.
Para escribir cuánto debe medir, consulta [Líneas a medida](#lineas-a-medida).
> Un punto en el que haces clic cae en la rejilla fijada en {{ui:inspector.snapGrid}}, salvo que se ajuste a una esquina o a un punto medio cercano. Con [[Mayús]] pulsada manda el paso de 15°: la longitud sigue yendo en pasos de la rejilla, pero el final puede quedar entre sus líneas.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Dibuja un arco circular que pasa por tres puntos.
Haz clic en los dos extremos del arco.
Haz clic en un tercer punto por el que pase el arco.
=> Hasta ese tercer clic, una vista previa sigue al puntero; después, el mensaje indica el radio.
=> Si colocas un extremo sobre un punto que ya existe, se une a él, así que un arco puede cerrar un contorno.
[[Esc]] descarta los puntos marcados hasta ese momento; un segundo [[Esc]] vuelve a {{ui:sketch.select}}.
> Una vez dibujado, el arco es geometría normal hecha de puntos y curvas: muévelo, córtalo o bórralo como cualquier otra línea.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Dibuja curvas Bézier con manejadores que arrastras en cada punto.
Haz clic en un punto y arrastra en la dirección en la que debe continuar la línea, como con la pluma de Illustrator o Inkscape.
=> Cuanto más arrastras, más se curva.
=> El tramo hasta el nuevo punto se va curvando mientras arrastras, así que ves lo que vas a obtener.
=> Al soltar, la línea discontinua hacia el puntero también se curva: muestra el tramo siguiente tal como lo dibujaría un clic.
> ¿Vienes de Tinkercad y solo quieres hacer clic en puntos? Usa la {{ui:sketch.smooth}}.
> El primer tramo solo se curva en su inicio si también arrastras en el primer punto. Si solo haces clic, la línea sale recta de él; para curvarla después, selecciona el punto con {{ui:sketch.select}} y arrastra su tirador.
> Un punto en el que solo haces clic no tira de nada: entre dos puntos marcados con clic la línea sigue recta, como en Tinkercad. Sus tiradores siguen mostrándose, así que puedes curvarla después.
> Con {{ui:sketch.bezierSplit}} ([[8]]) activado en el grupo de dibujo, los nuevos puntos Bézier arrastrados nacen directamente con tiradores separados: al arrastrar ambos salen simétricos como siempre, luego cada lado se ajusta por separado y layerling recuerda el interruptor.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Traza una curva suave y fluida a través de los puntos que pulsas.
Haz clic en un punto tras otro.
=> Traza un recorrido fluido por los puntos en los que haces clic.
> En los dos extremos de una línea abierta la curva va directa al siguiente punto, así que el primer y el último tramo se curvan menos que los demás. Para curvar uno más, selecciona su punto final con {{ui:sketch.select}} y arrastra su tirador. En un contorno cerrado todos los puntos se curvan igual.
:::

::: Cerrar o terminar una línea
Para cerrar el contorno, al final vuelve a hacer clic en el primer punto.
Para terminar la cadena de líneas sin cerrar el contorno, haz clic derecho sin mover el puntero o doble clic en el último punto.
[[Esc]] también termina la cadena, y la herramienta sigue activa para la línea siguiente; un segundo [[Esc]] vuelve a {{ui:sketch.select}}.
Si en medio de la cadena cambias a {{ui:sketch.line}}, {{ui:sketch.bezier}} o {{ui:sketch.smooth}}, la línea sigue desde el último punto.
=> Un cuerpo solo sale de un contorno **cerrado**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Dibuja trazos a mano alzada que se convierten en puntos y curvas editables.
Dibuja con el lápiz, un dedo o el ratón, como en papel.
=> Al levantarlo, la línea se convierte en puntos normales: una esquina donde giró bruscamente y puntos suaves entre medias, solo los que la forma necesita, así que cada uno se puede arrastrar después.
Acerca la vista para los detalles finos: cuanto más de cerca miras, más fielmente sigue la línea tu mano.
=> Una línea que termina donde empezó se cierra en un contorno que puede convertirse en un cuerpo; una abierta sigue siendo una línea, para {{ui:sketch.stroke}} o como trayectoria de barrido.
Empieza sobre líneas o sobre una imagen de plantilla para calcar una imagen a mano.
Empieza o termina un trazo en un extremo abierto para continuar esa línea, así que una forma se puede dibujar en varios trazos.
> El trazo no se ajusta a la rejilla, para que siga tu mano. Un punto que arrastres después sí se ajusta a ella, salvo que {{ui:inspector.snapGrid}} esté desactivado.
:::

> Mientras no estés dibujando una línea, [[1]] a [[5]] eligen una herramienta de dibujo y [[6]] a [[8]] activan y desactivan {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} y {{ui:sketch.bezierSplit}}; mientras dibujas una línea, las cifras escriben su longitud (lo verás a continuación). Con {{ui:sketch.select}} y líneas o puntos seleccionados, [[1]] a [[3]] los cambian en su lugar: [[1]] hace rectas las líneas y convierte los puntos en esquinas, [[2]] convierte las líneas en curvas y [[3]] suaviza los puntos. [[8]] separa los tiradores de los puntos suaves seleccionados. Sin nada seleccionado, eligen la herramienta como antes.

> Mientras dibujas una línea, curva o arco, las flechas mueven el siguiente punto un paso de cuadrícula ([[Mayús]] para un paso mayor, [[Alt]] para un paso fino), mostrando la línea de vista previa con su longitud y ángulo habituales; [[Intro]] coloca el punto ahí, y al mover el ratón de nuevo el puntero retoma el control.

### Formas

::: {{ui:sketch.addShape}}
= Coloca un contorno listo, como un rectángulo, círculo, polígono o estrella.
Elige un contorno ya hecho: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (un disco con orificios), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, un {{ui:sketch.polygon}} o una {{ui:sketch.star}}.
Haz clic en ella para llevarla con el puntero y vuelve a hacer clic donde quieras colocarla (si {{ui:workspace.cruise}} está desactivado, cae en el origen del boceto; [[Esc]] cancela), o arrástrala desde el menú hasta donde la quieras. La forma nueva queda seleccionada al instante.
Al final del menú, {{ui:sketch.polygonSides}} fija el número de lados del polígono y de puntas de la estrella, y {{ui:sketch.starInner}}, cuánto se adentran los valles de la estrella hacia el centro (del 10 al 90 por ciento del radio exterior).
=> Los dos valores se aplican a la siguiente forma que añadas.
=> Como cualquier forma de boceto, después son simples puntos de esquina, así que puedes moverlos, redondearlos o achaflanarlos uno a uno.
> El rectángulo empieza con la anchura y la profundidad fijadas para la caja en {{ui:workspace.shapeDefaults}}, en los ajustes, y el círculo y la elipse, con la anchura del cilindro; sin un valor propio, y en las demás formas, empiezan con 20 mm de lado a lado.
:::

::: {{ui:sketch.importSvg}}
= Importa un archivo SVG como líneas y curvas en el boceto a su tamaño real.
Trae un archivo SVG directamente al boceto como líneas y curvas de Bézier desde el grupo {{ui:sketch.group.draw}}: sirven tanto los contornos cerrados como los trazos abiertos, con el tamaño indicado en el archivo. Si el archivo indica el tamaño de su página en milímetros, centímetros, pulgadas o puntos (`width="14.9906mm"`), como hacen las exportaciones de CorelDRAW, Illustrator o Inkscape, ese es el tamaño que obtienes, por fina que sea la cuadrícula de coordenadas del propio archivo; un archivo sin ese tamaño se lee con una unidad como un milímetro.
Elige {{ui:sketch.importSvgConstruction}} para importar todas las líneas como líneas de construcción en un solo paso, listas para usarlas como trayectoria de barrido.
=> Las líneas importadas quedan seleccionadas para que puedas moverlas, escalarlas o colocarlas al instante, y [[Ctrl]]+[[Z]] deshace toda la importación en un paso.
:::

::: Contornos superpuestos
Pon dos contornos cerrados uno encima del otro.
=> Siguen siendo dos cuerpos, que se fusionan en el Editor 3D; la zona en común no es un orificio.
=> Al mover, las líneas no se unen donde se cruzan, así que puedes volver a separar las formas.
En cambio, si dibujas una línea que cruza otras, layerling pone un punto en cada cruce.
> Un orificio solo sale de un contorno que queda entero dentro de otro.
:::

### Seleccionar y cambiar

::: icon=select {{ui:sketch.select}}
= Selecciona, mueve, redimensiona y gira puntos, líneas y contornos.
Haz clic en un punto o una línea y arrástralo para moverlo.
Haz clic dentro de un contorno cerrado para seleccionar el contorno entero; dentro de un orificio selecciona el orificio.
=> Puedes arrastrarlo o cambiar su tamaño enseguida.
Mantén pulsada [[Mayús]] y haz clic para añadir un punto, una línea o un contorno cerrado a la selección o volver a quitarlo, así que puedes mover varios juntos.
Arrastra un recuadro sobre una zona vacía para seleccionar todo lo que quede dentro; mantén [[Mayús]] mientras arrastras para añadir a la selección.
Arrastra una línea para moverla por sus dos extremos, o toda la selección si forma parte de una.
Las teclas de flecha mueven la selección un paso de cuadrícula, y con [[Mayús]], uno mayor.
Mantén pulsada [[Mayús]] mientras arrastras para limitar el movimiento a un eje.
Pulsa [[X]] o [[Y]] mientras arrastras para mantener el movimiento en ese eje hasta que sueltes; la misma tecla otra vez lo libera.
Gira la rueda del ratón mientras arrastras para llevarlo un paso más en la dirección del arrastre; lo que añade la rueda se mantiene hasta que sueltas.
:::

::: El marco alrededor de la selección
Arrastra un tirador de esquina para cambiar la anchura y la altura a la vez; mantén [[Mayús]] para conservar las proporciones y [[Alt]] para escalar desde el centro (se pueden combinar con [[Mayús]]).
Arrastra un tirador lateral para cambiar solo una dirección (con [[Alt]], simétricamente desde el centro).
Haz clic en la etiqueta de la anchura o de la altura para escribir un tamaño nuevo, también como suma («60+12,5») o en porcentaje («150%»).
Arrastra las flechas curvas más allá de las esquinas para girar toda la selección alrededor de su centro.
=> La cifra sobre el puntero indica el ángulo; con [[Mayús]] pulsada gira en pasos de 15°.
=> Al girar aparece un anillo: con el puntero dentro, el giro se ajusta en pasos de 22,5°; fuera avanza en grados enteros, sea cual sea la cuadrícula.
[[R]] gira 45° un contorno cerrado entero con cada pulsación.
Gira la rueda del ratón mientras sujetas un tirador para hacer la selección un paso más grande o más pequeña, o para girarla un paso más. Al girar la selección, una muesca es 0,1°, o 0,01° con [[Ctrl]], así que también se consiguen fracciones de grado.
:::

::: La barra sobre el boceto
{{ui:sketch.keepProportions}} conserva las proporciones sin [[Mayús]]: las esquinas y los lados estiran entonces por igual en las dos direcciones, y si escribes una anchura o una altura, la otra cambia también.
=> layerling recuerda esta opción.
Los campos X e Y muestran dónde está el centro de la selección, en la unidad del espacio de trabajo, desde el origen del boceto. Escribe un valor para moverlo justo allí, por ejemplo un orificio a 12 mm del centro. Y cuenta hacia arriba, como en el Editor 3D.
Con dos o más contornos seleccionados, la barra los alinea: a la izquierda, al centro o a la derecha, y arriba, al centro o abajo, respecto al marco que los rodea a todos.
=> Cada contorno se mueve entero y conserva su forma; centrados en los dos sentidos, dos círculos forman un anillo.
:::

::: Bloquear un contorno | [[Ctrl]]+[[L]]
Haz clic en {{ui:sketch.lockOutline}} en la barra para bloquear el contorno seleccionado, como un cuerpo bloqueado en el Editor 3D.
=> Ya no se puede mover, redimensionar, girar ni modificar. Sus líneas se vuelven más pálidas, sus puntos grises, y los tiradores del marco se vuelven grises y ya no responden.
=> Aun así, pueden salir líneas de sus esquinas.
=> Al alinear contornos, uno bloqueado se queda donde está y los demás se alinean con él.
Para liberarlo, haz clic en el candado de su esquina mientras está seleccionado, o haz clic en {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Añade puntos a una línea o los elimina manteniendo el contorno cerrado.
Haz clic en un tramo para añadir un punto.
=> La herramienta sigue seleccionada, así que puedes añadir varios puntos uno tras otro.
Con {{ui:sketch.select}}, un doble clic en una línea también añade un punto ahí.
Haz clic en un punto para quitarlo.
=> layerling une sus dos vecinos para que el contorno siga cerrado.
=> En un cruce, como donde una línea corta un círculo, se unen los tramos que continúan en la misma dirección: arco con arco, línea con línea, y el círculo sigue siendo redondo.
:::

::: icon=erase {{ui:sketch.erase}}
= Elimina puntos, líneas o tramos de arco al hacer clic o arrastrar sobre ellos.
Haz clic en un punto o una línea para quitarlo.
Arrastra una ventana sobre varios para quitar todo lo que hay dentro.
Con algo seleccionado, el botón borra la selección.
Para quitar solo un trozo de un círculo, por ejemplo para una esquina redondeada, haz clic justo en ese trozo de arco entre dos puntos.
=> El resto se queda.
:::

::: Cerrar un hueco
Arrastra un extremo abierto hasta el otro, por ejemplo después de borrar un lado de un hexágono.
=> Se engancha ahí y los dos se convierten en un solo punto, así que el contorno vuelve a quedar cerrado.
:::

::: icon=image {{ui:sketch.addImage}}
= Coloca una imagen de plantilla debajo del boceto para calcarla.
Pon una imagen de plantilla debajo del boceto para calcarla; consulta [Una imagen como plantilla](#una-imagen-como-plantilla).
:::

### Portapapeles e historial

::: Copiar, pegar, duplicar, eliminar
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} y {{ui:editor.tool.delete}} actúan sobre los puntos, las líneas y las imágenes seleccionados, igual que en el Editor 3D; [[Ctrl]]+[[X]] corta.
=> Lo que pegas o duplicas aparece junto al original, a 10 mm de distancia como mínimo, en pasos enteros de la cuadrícula de ajuste, en un hueco libre donde no toca ninguna línea existente, de modo que nunca se une a lo que ya hay.
=> Se queda seleccionado, para que puedas arrastrarlo directamente a su sitio.
=> Para poner una copia donde quieras, selecciona varias partes (o una imagen de plantilla), mantén [[Alt]] ([[Option]] en Mac) y arrastra una de sus líneas, el interior de su marco o la imagen. Una sola línea seleccionada se curva con ese arrastre.
=> Si después pulsas [[Ctrl]]+[[D]], la copia siguiente avanza lo mismo en la misma dirección, como en el editor 3D: con un arrastre y unas pulsaciones sale una fila entera. Lo mismo vale para una copia que hayas movido después de duplicarla. Estas copias también pueden tocar o cruzar otras líneas. En cuanto seleccionas otra cosa, o giras la copia o cambias su tamaño, la siguiente vuelve a colocarse en un hueco libre.
{{ui:sketch.undo}} y {{ui:sketch.redo}} dan un paso atrás y vuelven a avanzar.
:::

### Notas

::: {{ui:editor.tool.note}} | [[N]]
Haz clic en {{ui:editor.tool.note}} en {{ui:sketch.viewControls}} y luego haz clic donde deba ir la nota: en cualquier lugar, también sobre una línea.
Arrastra la chincheta para moverla; un clic en la chincheta pliega la tarjeta.
=> Las notas de un boceto pertenecen a su cuerpo: en la vista 3D se sitúan encima de un cuerpo extruido o barrido y sobre el perfil dibujado de uno de revolución, y se mueven con él.
=> Al volver a abrir el boceto se muestran todas las notas del cuerpo, también las colocadas en 3D.
{{ui:sketch.undo}} deshace una nota como una línea, y {{ui:sketch.cancel}} descarta lo que cambió en las notas.
> Más en el capítulo [Medidas y notas](chapter:measuring-and-notes).
:::

### Vista y medidas

::: Mover la vista
Desplázala con el botón central del ratón, o con [[Mayús]] o [[Ctrl]] más el botón derecho, como en el Editor 3D. También puedes arrastrar con el botón izquierdo manteniendo pulsado [[Ctrl]].
Sin botón central, por ejemplo en el panel táctil de un portátil, {{ui:camera.showScrollbars}} en {{ui:camera.controls}} da al boceto las mismas dos barras de desplazamiento que en el Editor 3D: una abajo y otra en el borde derecho.
Sin nada seleccionado, [[Ctrl]] y las flechas también la desplazan: una décima parte de la imagen por pulsación, o la mitad si además pulsas [[Mayús]]; el boceto se mueve hacia donde apuntan.
[[Inicio]] vuelve a mostrar todo el plano de trabajo, [[F]] hace zoom sobre la selección (sin selección, hace lo mismo que [[Inicio]]), y [[+]] y [[−]] acercan y alejan, como en el Editor 3D.
Sin nada seleccionado, un doble clic en un sitio vacío lo desliza al centro de la vista.
> {{ui:workspace.doubleClickCentersView}} en los ajustes desactiva el doble clic.
:::

= {{ui:sketch.showMeasurements}} oculta y muestra las longitudes de línea, ángulos y coordenadas de puntos en el boceto.

::: Medidas
Haz clic en una línea o un punto.
=> El boceto muestra la longitud de la línea o, en un punto, las longitudes de las líneas que se juntan en él.
{{ui:sketch.showMeasurements}} en la barra de vista de la izquierda oculta y muestra estas medidas cuando estorban, por ejemplo mientras das forma a curvas. Con el puntero sobre un punto, una pequeña etiqueta a su lado muestra la X y la Y del punto, en la unidad del espacio de trabajo, desde el origen del boceto, y lo acompaña mientras lo arrastras; el botón también oculta esta etiqueta.
La {{ui:camera.tapeTools}} de la barra de vista de la izquierda mide la distancia entre dos puntos; sigue funcionando con las medidas ocultas.
:::

![Un contorno en forma de L. En el punto de esquina seleccionado, arriba a la izquierda, aparecen las longitudes de las dos líneas en milímetros y el ángulo entre ellas en grados.](shot:sketch-outline)

::: Escribir una longitud
Haz clic en la etiqueta de la medida de una línea recta y escribe la longitud.
[[Intro]] la aplica, [[Esc]] cancela.
=> La línea mantiene su dirección, su punto inicial se queda donde está y las líneas del otro extremo la siguen. Si tienes seleccionado un extremo, se mueve ese.
[[Alt]]+[[Intro]] alarga la línea por los dos lados a partir de su centro.
=> En las curvas, la etiqueta solo muestra la longitud.
:::

## Líneas a medida

Una vez colocado el primer punto con {{ui:sketch.line}} o {{ui:sketch.smooth}}, basta con escribir un número: junto a la línea se abren dos campos, {{ui:sketch.typedLength}} en la unidad del espacio de trabajo y {{ui:sketch.typedAngle}} en grados. [[<]] o [[Tab]] pasa al ángulo, así que «50<30» da una línea de 50 mm a 30°, como en AutoCAD. [[Intro]] fija el punto y puedes escribir la siguiente línea enseguida; [[Esc]] cierra los campos sin terminar la cadena de líneas.

El ángulo se cuenta desde la derecha en sentido antihorario: 0° hacia la derecha, 90° hacia arriba, 180° hacia la izquierda y 270° hacia abajo. Si lo dejas vacío, la línea sigue al puntero: das solo la longitud y marcas la dirección con el ratón. En los dos campos funcionan sumas como «40+12,5». Si el punto fuera a quedar demasiado lejos de la placa, el campo te lo dice y espera otro valor.

## Curvar un lado recto

Selecciona una línea recta y haz clic en {{ui:sketch.curveLine}} en la barra que aparece: el lado se arquea y se convierte en una curva, como en Tinkercad, y muestra sus dos tiradores. Arrástralos para dar forma a la curva; cuanto más se aleja un tirador, más se curva. Bajo el puntero, un tirador se vuelve naranja y también recoge un clic justo al lado, para que una imagen de plantilla debajo no se mueva por error. {{ui:sketch.straightenLine}} vuelve a dejar recto el lado. Un punto seleccionado se puede redondear con {{ui:sketch.smooth}}: recibe sus propios tiradores y las líneas contiguas se convierten en curvas. Con tres o más puntos seleccionados, {{ui:sketch.curveThroughPoints}} en la barra traza una sola curva suave desde el primero hasta el último, pasando por cada punto intermedio, tal como la dibuja la herramienta {{ui:sketch.smooth}}; las líneas más allá de los dos extremos quedan como estaban. En otros programas se llama «Fit curve» o «Fit point spline». La diferencia: {{ui:sketch.curveLine}} curva cada lado seleccionado por separado y mantiene las esquinas entre ellos, para un arco en un lado; {{ui:sketch.curveThroughPoints}} pasa una sola curva por los puntos sin dejar esquinas, para suavizar un borde dentado calcado. Haz clic en un tirador y se ilumina: las teclas de flecha lo mueven entonces un paso de cuadrícula, y con [[Mayús]], un paso mayor, así que puedes ajustar una curva con precisión. {{ui:sketch.flipCurve}} pasa la curvatura de un lado curvo al otro lado de la línea entre sus extremos, para cuando se abomba hacia el lado equivocado. {{ui:sketch.splitHandles}} en la barra separa los manejadores de un punto curvo seleccionado o de varios puntos y líneas seleccionados a la vez en un solo paso de deshacer sin cambiar la forma; las esquinas afiladas sin manejadores y los puntos bloqueados no cambian.

Un punto muestra su tipo con su forma: un **círculo** es un punto suave, un **cuadrado** es un punto cuyos tiradores se mueven por separado (tiradores divididos) y un **rombo** es una esquina sin tiradores.

Con {{ui:sketch.select}}, [[Alt]] y un clic en un punto convierten una esquina en un punto suave, y un punto suave o separado de nuevo en esquina. Si mantienes [[Alt]] al coger un tirador, los dos tiradores se separan y solo se mueve ese lado. [[8]] separa los tiradores de los puntos suaves seleccionados.

Con {{ui:sketch.select}}, mantén [[Alt]] y arrastra en cualquier punto de una línea para curvar directamente un lado recto o remodelar una curva con vista previa en vivo; los extremos no se mueven y los tiradores se ajustan automáticamente (los puntos suaves mantienen sus tiradores opuestos alineados). Al soltar se guarda en un solo paso de deshacer, [[Esc]] cancela y arrastrar sin Alt sigue moviendo la línea.

Los valores también se pueden escribir. Un punto seleccionado muestra {{ui:sketch.selectionX}} y {{ui:sketch.selectionY}} en la barra: dónde está, en la unidad del espacio de trabajo, desde el origen del boceto, con Y contando hacia arriba. Haz clic en un tirador y la barra muestra en su lugar {{ui:sketch.handleX}} y {{ui:sketch.handleY}}: dónde está el tirador respecto a su propio punto. En un punto suave, el tirador opuesto gira con él. Da al tirador correspondiente del otro lado la misma Y y la X con el signo contrario, y la curva sale exactamente simétrica; {{ui:sketch.mirror}} refleja toda una mitad de una vez.

Para alinear dos líneas rectas, selecciona la que debe girar y haz clic en {{ui:sketch.makeParallel}} o {{ui:sketch.makePerpendicular}} en la barra, y luego en la otra línea. La línea seleccionada gira sobre uno de sus extremos hasta quedar paralela o perpendicular a la otra, con cualquier ángulo, y conserva su longitud; la otra línea se queda donde está. En un lado recto de un contorno cerrado, gira toda la forma sobre ese extremo para mantener intacta su figura, salvo que la otra línea sea un lado de la misma forma: entonces gira solo el lado seleccionado. Si las dos líneas se unen en una esquina, gira sobre esa esquina. Es un paso único: no queda nada vinculado, así que después se puede mover cualquiera de las dos.

![El lado inferior del contorno en forma de L, curvado, con sus dos tiradores en los extremos.](shot:sketch-curve)

## Leer y escribir ángulos

Haz clic en un punto de esquina donde se juntan **dos líneas rectas**: junto a las longitudes, layerling muestra en grados el **ángulo** que forman, con un pequeño arco. En un contorno cerrado es el ángulo interior de la forma, así que en un entrante pasa de 180°. Haz clic en el valor y escribe un ángulo nuevo. Una de las dos líneas gira entonces alrededor de la esquina y conserva su longitud, y la otra se queda donde está. La línea que gira se dibuja discontinua; [[Tab]] cambia a la otra, [[Intro]] aplica y [[Esc]] cancela. Lo que cuelga del otro extremo de la línea girada se mueve con ella.

Un punto bloqueado se queda donde está, y un valor escrito lo respeta: una longitud mueve el extremo libre de la línea y un ángulo gira la línea cuyo otro extremo está libre. También se puede bloquear un solo punto: selecciónalo y pulsa [[Ctrl]]+[[L]]. Así puedes dejar un contorno exacto esquina a esquina: bloquea una esquina, escribe la longitud y el ángulo de la línea siguiente, bloquea su extremo y continúa.

Al mover un punto cambian tres ángulos: el del propio punto y los de las dos esquinas vecinas, en el otro extremo de sus líneas. Por eso layerling muestra también esos dos, y en cada uno puedes hacer clic y escribir. Así puedes poner, por ejemplo, la esquina inferior izquierda a 75,5° mientras tienes seleccionado el punto superior izquierdo, que es el que se mueve para conseguirlo. Aquí también puedes hacer cálculos, como «90-14,5».

Una esquina no muestra ningún ángulo si llega a ella una curva o si se juntan en ella más de dos líneas. El botón {{ui:sketch.showMeasurements}} de la barra de vista de la izquierda oculta el ángulo junto con las longitudes.

## Redondear o achaflanar esquinas

= {{ui:sketch.chamferCorner}}: corta en ángulo una esquina del contorno.
= {{ui:sketch.filletCorner}}: redondea una esquina del contorno con el radio que indiques.

Haz clic en un punto de esquina y elige {{ui:sketch.filletCorner}} o {{ui:sketch.chamferCorner}}. Aparece un pequeño campo para el {{ui:sketch.filletRadius}} o la {{ui:sketch.chamferDistance}}. Escribe la medida y confírmala con la marca de verificación. Funciona en esquinas entre dos líneas rectas. El campo empieza con la medida que usaste por última vez, por separado para redondeo y chaflán, así que la siguiente esquina recibe lo mismo con un clic e [[Intro]].

También puedes hacer varias esquinas a la vez: selecciónalas con [[Mayús]] y un clic en cada una, o arrastra un marco a su alrededor, y elige {{ui:sketch.filletCorner}} o {{ui:sketch.chamferCorner}} en la barra que aparece. Todas reciben el mismo radio o la misma distancia. Cuando dos esquinas seleccionadas comparten un lado, cada una ocupa como mucho el 45 % de él, así que un rectángulo redondeado por completo queda igual en todas sus esquinas. Los puntos que no son una esquina entre dos líneas rectas se dejan fuera, y el mensaje dice cuántos son. Un marco alrededor de una forma entera, o un clic dentro de ella, selecciona a la vez sus esquinas y sus líneas, y la barra ofrece entonces, además de las herramientas de esquinas, {{ui:sketch.curveLine}} y {{ui:sketch.straightenLine}} para todas las líneas seleccionadas.

![La esquina superior izquierda se redondea con un radio de 12 mm.](shot:sketch-fillet)

## Reflejar

= Refleja una copia de los puntos y líneas seleccionados respecto a un eje vertical u horizontal, o respecto a una línea recta.

Selecciona puntos y líneas (con un clic, con [[Mayús]] y clic, o arrastrando un marco a su alrededor) y haz clic en {{ui:sketch.mirror}} en la barra. Después elige el eje: {{ui:sketch.mirrorLeftRight}} refleja respecto al eje vertical que pasa por el centro de la placa; {{ui:sketch.mirrorTopBottom}}, respecto al horizontal, y {{ui:sketch.mirrorAcrossLine}}, respecto a una línea recta del boceto en la que haces clic a continuación. La copia se añade al otro lado y el original se queda; no hay ningún vínculo, así que puedes cambiar cada uno por separado. Los puntos que están sobre el eje se comparten, de modo que medio contorno con los extremos sobre el eje se convierte en un único contorno cerrado: dibuja la mitad de un soporte, selecciónala, refléjala y haz el cuerpo. Una línea de construcción sirve muy bien de eje. [[Esc]] cancela.

## Líneas de construcción

Una línea de construcción te ayuda a colocar puntos sin formar parte del cuerpo. Se dibuja discontinua y nunca cuenta como contorno: puedes alargarla todo lo que quieras más allá de la forma sin que el cuerpo crezca.

- Activa {{ui:sketch.construction}} ([[6]]) en el grupo {{ui:sketch.group.draw}}. Las líneas nuevas, también las que escribes a medida, son entonces líneas de construcción. El mismo botón te devuelve a las líneas normales.
- Una línea ya dibujada se convierte en auxiliar si haces clic en ella y eliges {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} la vuelve a convertir en una línea normal. También funciona con varias líneas seleccionadas o con una forma entera (arrastra un recuadro o pulsa [[Ctrl]]+[[A]]): un clic convierte todas las líneas seleccionadas en un solo paso. Si dibujas una línea normal de un extremo al otro de una línea auxiliar, ocupa su lugar.
- Los puntos nuevos se ajustan a los cruces de una línea de construcción con otra línea (lo indica un anillo azul) y a los extremos de la línea de construcción. Así pones una esquina en un punto medio, a una distancia fija de un lado o en un cruce, sin hacer cálculos.
- Los puntos nuevos también se ajustan al punto medio de cada línea recta del boceto, al centro de cada círculo y de cada esquina redondeada, y a los puntos medios de los lados de una caja que se vea debajo. Un punto que estás arrastrando no tiene en cuenta el punto medio de sus propias líneas.
- Una selección que arrastras se ajusta por su centro y por sus propios puntos: caen en los extremos, esquinas y puntos medios de las demás líneas, en los centros de círculos y otros contornos cerrados, donde se cruzan las líneas auxiliares y en las esquinas de un cuerpo debajo; un anillo azul muestra dónde. Una forma que colocas o arrastras desde {{ui:sketch.addShape}} también cae con su centro en esos puntos. Mantén [[Alt]] para quedarte solo en la cuadrícula.
- {{ui:sketch.fromMiddle}} ([[7]]), en el grupo {{ui:sketch.group.draw}}, dibuja una línea a partir de su centro: haz clic primero en el centro y luego en el extremo, y la línea se prolonga lo mismo hacia el otro lado. El centro pasa a ser un punto más. Vuelve a hacer clic en el botón para dibujar líneas normales.
- Una línea de construcción no corta el contorno donde lo cruza. En una revolución también puede quedar a la derecha del eje.

## Convertirlo en un cuerpo

En una extrusión puedes definir antes {{ui:sketch.extrudeHeight}} en la barra superior (10 mm por defecto; al editar un cuerpo existente aparece su altura actual). Haz clic en {{ui:sketch.finishSketch}}. El contorno queda como un cuerpo sobre el plano de trabajo. En sus ajustes cambias la altura, el color y todo lo demás, como en cualquier otra forma. Si cambias su tamaño, layerling lo reconstruye a partir del boceto un momento después, y el boceto crece con él. Así sigue siendo un cuerpo exacto que admite chaflanes y redondeos, y la próxima vez que lo edites, el boceto tendrá el tamaño que tiene el cuerpo.
Un boceto sin nada dentro simplemente se cierra con {{ui:sketch.finishSketch}}, igual que con {{ui:sketch.cancel}}. Si has abierto el boceto de un cuerpo y has borrado todo, {{ui:sketch.finishSketch}} quita el cuerpo; Deshacer lo recupera. Si el contorno no está cerrado, el mensaje lo dice y los extremos abiertos quedan rodeados en rojo hasta que cambies el boceto.

Varios contornos en un mismo boceto forman un solo cuerpo; {{ui:editor.tool.ungroup}} o {{ui:inspector.separateParts}} convierte cada contorno en un cuerpo propio. Conviene hacerlo antes de redondear aristas para que cada pieza conserve su propio boceto.

Cada contorno cerrado tiene que ser inequívoco. Si tres o más líneas se juntan de modo que no queda claro, por ejemplo dos esquinas de un rectángulo unidas por un segundo camino, {{ui:sketch.finishSketch}} no construye nada: esos puntos quedan rodeados en rojo hasta que borres allí las líneas que sobran. Dos contornos que solo comparten un punto no son problema. Las líneas fuera de un contorno cerrado, como un extremo que sobresale, no forman parte del cuerpo, y el mensaje dice cuántas eran. Un lado sin longitud, que queda al arrastrar un punto sobre su vecino, se elimina sin más.

= {{ui:sketch.showPartEdges}} alterna entre mostrar todas las aristas de otros cuerpos en el plano del boceto, solo contornos tenues u ocultarlos.

Si el plano de trabajo está sobre un lateral de un cuerpo, dibujas tal como ves ese lateral: lo que está arriba en el boceto también queda arriba en el cuerpo terminado. El contorno tenue del cuerpo en la vista del boceto muestra dónde está. Si el plano de trabajo atraviesa un cuerpo, la vista del boceto muestra en su lugar el contorno de ese corte, de modo que un cuerpo vaciado aparece como un anillo y puedes alinear el boceto con sus paredes. Un punto que colocas o arrastras cerca de una esquina de estos contornos se ajusta exactamente a ella; lo indica un pequeño anillo azul. Así llevas al boceto aristas de otros cuerpos, aunque el plano de trabajo no esté justo sobre ellas. Para calcar sobre lo que ya tienes hecho, activa {{ui:sketch.showPartEdges}} (el botón de las capas, entre los botones de vista de la izquierda): todas las aristas de los cuerpos se dibujan entonces sobre el plano del boceto, finas y tenues, como si miraras a través de ellos, estén a la altura que estén. Un plano vertical, colocado por ejemplo sobre una cara frontal, muestra así la vista de frente. La elección se guarda en el navegador.
El botón de las capas en la barra de vista tiene tres estados: las piezas con todas sus aristas, solo sus contornos pálidos, u ocultas del todo cuando solo estorban; a las piezas ocultas no se ajusta nada. Un punto que dibujas o arrastras cerca de la altura o del lado de otro punto del boceto se alinea con él, y una línea azul discontinua lo muestra; [[Alt]] mantiene el punto solo en la cuadrícula. Un clic dentro del marco de una selección, fuera de sus líneas, suelta la selección, así que no hace falta alejar la vista para encontrar un lugar vacío.

![El contorno se ha convertido en un cuerpo. La esquina está redondeada.](shot:sketch-result)

Con {{ui:inspector.editSketch}} puedes volver al boceto en cualquier momento para cambiarlo. Un doble clic en el cuerpo hace lo mismo, como en Tinkercad (un cuerpo bloqueado no se abre); la opción {{ui:workspace.doubleClickOpensSketch}}, en los ajustes, lo desactiva. Si terminas el boceto sin cambiar nada, el cuerpo se queda como está. Si no, se construye de nuevo, con aristas nuevas. Sus chaflanes y redondeos se vuelven a aplicar en las aristas que están donde estaban las suyas, siempre que el cuerpo nuevo tenga tantas aristas como el anterior: un punto movido, un lado más largo. Con una esquina de más o de menos se omiten, y el mensaje dice cuántos; un vaciado, un desfase o caras eliminadas se pierden siempre, y con ellos los redondeos y chaflanes de ese cuerpo. Deshacer lo recupera todo. Un cuerpo que hayas girado o movido en el editor 3D se abre donde está sobre la placa, girado como lo ves allí y sobre la cuadrícula de la placa; solo un cuerpo inclinado o reflejado se abre en su propia orientación.

Un boceto con varios contornos da un solo cuerpo, y los contornos que se superponen se fusionan en él. Para que cada contorno vaya por su cuenta, selecciona el cuerpo y haz clic en {{ui:inspector.separateParts}}: cada contorno exterior pasa a ser un cuerpo independiente, con los orificios que tiene dentro, y conserva la altura, el color y la posición del cuerpo. Cada pieza tiene su propio boceto para editar, con las líneas de construcción, así que puedes subir o bajar las piezas una a una y después unirlas o restarlas. Los chaflanes y redondeos lo impiden: en ese caso se separa como malla.

**Otro tipo de cuerpo a partir del mismo boceto:** el indicador de la parte de arriba del boceto dice en qué se va a convertir: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} o {{ui:sketch.modeBadgeSweep}}. Haz clic en él y elige otro, también mientras editas un cuerpo existente: un SVG importado, que llega extruido, se convierte en un jarrón o en un pomo si lo cambias a {{ui:sketch.modeBadgeRevolve}}. Un contorno que cruza el eje se desplaza a la izquierda hasta que su extremo derecho queda sobre el eje, así que la media sección de un SVG gira alrededor de su lado recto; [[Ctrl]]+[[Z]] deshace el desplazamiento. Al terminar, el cuerpo nuevo ocupa el lugar del anterior, con su nombre y su color, y con la base a la misma altura. Los chaflanes y redondeos se pierden.

### Revolución

En una revolución, dibujas media sección **a la izquierda del eje** que aparece en el boceto. Al lado ves una vista previa en 3D de la revolución, que muestra al instante cómo será el cuerpo. Puedes girarla, desplazarla y acercarla con el ratón; el botoncito de su esquina superior derecha, o un doble clic sobre ella, recupera la vista inicial. El contorno tiene que estar cerrado; si no, construye la línea abierta como trazo (lo verás más abajo). Al final, haz clic en {{ui:sketch.finishRevolve}}. Los demás cuerpos del diseño se ven de frente, en la misma vista que el perfil, con el eje en el centro: dibuja el perfil al lado o encima de ellos. El cuerpo queda donde lo dibujaste, y la línea horizontal que pasa por el centro del boceto es el suelo: un perfil dibujado por encima de ella da un cuerpo que queda más alto, y su punto más bajo es la base del cuerpo. Para un radio mayor, aleja el perfil del eje, más allá del borde de la placa si hace falta: la placa crece con el boceto, su cuadrícula la sigue al soltar y el botón menos aleja la vista hasta que cabe todo.

Un cuerpo de revolución es un cuerpo exacto, igual que uno extruido: admite chaflanes y redondeos, y puedes vaciarlo para hacer un vaso o un jarrón. Un cuerpo de revolución hecho con una versión antigua de layerling es una malla; abre {{ui:inspector.editSketch}} y vuelve a terminarlo para que sea exacto. Un perfil que cruza el eje no se puede construir de forma exacta y se convierte en una malla, como antes. Si escalas un cuerpo de revolución en el editor 3D, en redondo o en altura, su boceto toma el nuevo tamaño: el perfil se escala a lo ancho del eje y en altura desde su pie, así el cuerpo conserva el tamaño que le diste cuando vuelves a editar el boceto. Un escalado que el perfil no puede seguir, uno ovalado por ejemplo, se pierde cuando cambias el boceto y lo terminas; un aviso lo indica al abrirlo.

**Caras redondas más suaves: {{ui:prop.revolveSmoothness}}.** Un cuerpo de revolución exacto se divide en pequeñas facetas planas para la vista, la exportación y la impresión, y en una maceta grande pueden verse en la impresión. Selecciona el cuerpo y pon {{ui:prop.revolveSmoothness}} en el panel de propiedades en {{ui:prop.revolveSmoothnessFine}} o {{ui:prop.revolveSmoothnessExtraFine}}: las caras redondas se dividen más finamente, a cambio de más triángulos y un diseño más lento. Una hélice o una revolución de malla tiene {{ui:prop.sides}} para esto.

**Una hebra continua: {{ui:prop.pitch}}.** Una revolución convierte su contorno en anillos cerrados. Selecciona el cuerpo de revolución y, en el panel de propiedades, dale a {{ui:prop.pitch}} un valor mayor que 0, que es lo que sube en cada vuelta: el contorno se enrolla entonces en hélice, como una hebra continua, igual que el filamento en una bobina o una espiral. El ajuste {{ui:prop.sweep}} pasa a ser {{ui:prop.turns}}, hasta 200; un número negativo enrolla a izquierdas. Si las vueltas están más juntas de lo que mide de alto el contorno, se funden en un solo cuerpo, así que también funciona un núcleo macizo con un paso fino. Una hélice se construye como malla, así que no admite redondeos, chaflanes ni vaciado; con muchas vueltas, mantén bajo el valor de {{ui:prop.sides}}. Un paso de 0 vuelve a dar anillos.

## Barrer a lo largo de una trayectoria

{{ui:sketch.sweep}} hace avanzar un contorno a lo largo de una trayectoria: una canaleta para cables que dobla una esquina, un conducto, un protector alrededor de una correa, un anillo alrededor de un hexágono. Está junto a {{ui:sketch.extrude}} y {{ui:sketch.revolve}}, en el grupo {{ui:sketch.group.create}}.

Dibujas dos cosas en la misma hoja:

- **La sección**, como un contorno cerrado, igual que siempre. Dibújala tal como la verías si miraras a lo largo de la trayectoria desde su inicio: lo que va de lado a lado de la trayectoria es la izquierda y la derecha del boceto, y arriba es arriba en el cuerpo terminado. Una sección hueca, la de una canaleta o la de un tubo, es un contorno con otro dentro. De forma predeterminada, la sección se centra en la trayectoria. El menú que hay junto al indicador de arriba te deja poner en su lugar su borde izquierdo o derecho sobre la trayectoria ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, mirando a lo largo de la trayectoria), para que un carril quede a un lado de la línea o siga el borde de una pieza. El cuerpo se apoya en el plano del boceto por el punto más bajo de la sección.

- **La trayectoria**, como una {{ui:sketch.construction}}: actívala y dibuja líneas o curvas, en una sola cadena, abierta o cerrada (una cadena cerrada da un anillo). La trayectoria queda plana en el plano del boceto.

![El boceto de un barrido: la sección como contorno cerrado y la trayectoria como línea de construcción discontinua.](shot:sweep-sketch)

Dibuja la sección cerca del extremo de la trayectoria por el que debe empezar; la trayectoria empieza en el extremo que le queda más cerca. Después haz clic en {{ui:sketch.finishSweep}}. Una esquina formada por tramos rectos se convierte en un inglete, una curva sigue siendo suave, y la sección se mantiene vertical durante todo el recorrido. El cuerpo es exacto, como uno extruido: admite redondeos, chaflanes y la exportación a STEP. Si falta un contorno cerrado o una trayectoria, o si hay varias trayectorias separadas, layerling te lo dice. Con {{ui:inspector.editSketch}} puedes volver al boceto y cambiar la sección o la trayectoria. También puedes importar la trayectoria directamente desde un SVG con {{ui:sketch.importSvgConstruction}} (se admiten líneas abiertas) y la sección transversal con {{ui:sketch.importSvg}}, ambas con el tamaño del archivo.

![El cuerpo terminado: el perfil hueco sigue la trayectoria, con un inglete en cada esquina.](shot:sweep-body)

**Una sección que cambia de tamaño: {{ui:sketch.sweepEndSize}}.** El campo de arriba, junto al menú del borde que va sobre la trayectoria, indica qué tamaño tiene la sección al final de la trayectoria, en porcentaje del tamaño del inicio. Con 30 va quedando más fina, para un cuerno, un gancho o una rama; con 150 se ensancha, para un embudo o una boquilla; con 100 conserva su tamaño. La sección cambia de forma uniforme a lo largo de la trayectoria y en torno a su centro, de modo que un tubo redondo sigue centrado en su trayectoria; si su borde izquierdo o derecho va sobre la trayectoria, ese borde se queda ahí. La pared de una sección hueca cambia en la misma proporción. La trayectoria tiene que estar abierta y estar formada solo por líneas rectas, cuyas esquinas se convierten en ingletes, o por líneas y curvas que se unan sin una esquina viva. A lo largo de un arco, el tamaño sigue exactamente la longitud; a lo largo de cualquier otra curva puede adelantarse o retrasarse un poco por el camino, y al final vuelve a ser correcto.

## Construir como trazo

Normalmente, el cuerpo es la superficie que hay dentro de un contorno cerrado. Con {{ui:sketch.stroke}}, en la sección {{ui:sketch.group.finish}}, construyes en cambio la propia línea, con la anchura que elijas. Marca {{ui:sketch.strokeOn}} en la ventana del trazo; el boceto muestra enseguida lo que va a salir.
El botón activa el trazo al abrir la ventana, así que la casilla ya está marcada; desmárcala para volver a construir el área.

- Un **contorno cerrado** se convierte en un marco. {{ui:sketch.strokeAlign}} indica dónde queda la pared: {{ui:sketch.strokeAlign.center}}, sobre la línea dibujada; {{ui:sketch.strokeAlign.inside}}, por dentro, o {{ui:sketch.strokeAlign.outside}}, por fuera. Por fuera viene bien para una tolerancia: dibuja el contorno de un orificio, por ejemplo una cola de milano, y dale un trazo exterior de 0,2 mm para conseguir la holgura que necesita la pieza impresa.
- Una **línea abierta** se convierte en una franja, {{ui:sketch.strokeAlign.center}} sobre la línea o por completo a un lado ({{ui:sketch.strokeSide.left}} o {{ui:sketch.strokeSide.right}}, visto en la dirección en que se dibujó la línea, de modo que la línea dibujada forma un borde del cuerpo). {{ui:sketch.strokeCap}} fija cómo son sus extremos: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (más larga en media anchura) o {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} vale para los dos casos: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} o {{ui:sketch.strokeJoin.bevel}}.

El boceto conserva la línea dibujada. Si lo vuelves a abrir, sigues cambiando la línea y el trazo; si desmarcas la casilla, se vuelve a construir la superficie. En un contorno cerrado, las curvas normalmente siguen siendo curvas reales; en una línea abierta, con esquinas biseladas o en una revolución se dividen en tramos rectos cortos.

En una revolución, el trazo es una pared fina: dibuja la pared de un jarrón o de un vaso como **una sola línea abierta** a la izquierda del eje, activa {{ui:sketch.stroke}} y fija la anchura, y la revolución hace girar esa banda. Lo que cruza el eje se recorta en él.

## Relleno y silueta

También puedes fijar el trazo sin abrir el boceto: en las propiedades de un cuerpo de boceto, elige {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} o {{ui:prop.sketchFill.center}} en {{ui:prop.sketchFill}}, junto con {{ui:prop.sketchLineWidth}} y {{ui:sketch.strokeJoin}}. El cuerpo se vuelve a construir al momento, donde está. Equivalen a los modos de relleno de la importación de SVG de Tinkercad: predeterminado, línea exterior y línea interior. {{ui:prop.sketchFill.grow}} mantiene la superficie rellena y la agranda por todo el contorno en la anchura de la línea, con esquinas vivas, redondeadas o biseladas: es la capa base bajo un logotipo para una impresión multicolor, que con el trazo exterior por sí solo saldría como un anillo. {{ui:prop.sketchFill.shrink}} hace lo contrario: la superficie sigue rellena y su borde se desplaza hacia dentro en la anchura de la línea por todo el contorno, orificios incluidos (que crecen). Usa las dos opciones en copias de un mismo boceto para que algo encaje: el orificio a su tamaño dibujado y la pieza que pasa por él, con {{ui:prop.sketchFill.shrink}} de 0,5 mm, o una pared dentro de una forma recortada con el mismo contorno. Una anchura mayor de la que admite el contorno no deja nada. En la ventana de trazo del boceto, estas dos mismas opciones están en {{ui:sketch.strokeAlign}}. Con un trazo exterior, interior o centrado, {{ui:prop.sketchCuttingEdge}} afila la parte de arriba de la pared: se estrecha hasta esa anchura con un chaflán de 45° por los dos lados, como en un cortador de galletas. Con 0, la parte de arriba queda plana; el filo se mantiene cuando cambias la anchura de la línea.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} deja fuera todos los contornos que quedan dentro de otro: los orificios y lo que haya dentro de ellos. Solo queda el contorno exterior. Junto con {{ui:prop.sketchFill.outside}} sirve para hacer un cortador de galletas: importa un SVG dos veces, una con la silueta como superficie para la base y otra con la silueta y entre 1 y 2 mm de trazo exterior para la pared. Esta opción también está en la ventana {{ui:sketch.stroke}} del modo de boceto.

Los redondeos y chaflanes de las aristas se pierden cuando el cuerpo se vuelve a construir. {{ui:inspector.taper}} y {{ui:inspector.twist}} se mantienen; un estrechamiento crece o se reduce con el contorno.

## Paredes inclinadas, para sellos

Un boceto extruido tiene las paredes verticales. Un sello, una matriz para estampar en relieve o un punzón las necesitan inclinadas, por fuera y por dentro, con el mismo grosor de pared en todo el recorrido. layerling no tiene ángulo de desmoldeo para la extrusión, pero con contornos sencillos lo consigues con {{ui:inspector.taper}}. Un método que funciona:

1. Dibuja el contorno con el orificio que necesita y haz un cuerpo con él. Duplica el cuerpo ([[Ctrl]]+[[D]]).
2. En el primer cuerpo, activa {{ui:prop.sketchSilhouette}}, para que el orificio quede relleno, y con {{ui:inspector.taper}} dale una base más ancha que la parte de arriba.
3. En la copia, vuelve a abrir su boceto y elimina el contorno exterior, de modo que solo quede el contorno del orificio. Termina el boceto, cambia el cuerpo a {{ui:inspector.hole}} y con {{ui:inspector.taper}} dale una base más estrecha que la parte de arriba.
4. Mete el orificio en el primer cuerpo, donde estaba el orificio, y agrupa los dos.

Ahora las paredes están inclinadas por fuera y por dentro. Esta opción escala el contorno entero, así que el resultado es exacto en formas sencillas, en las que puedes elegir las medidas para que las paredes queden paralelas, y solo aproximado en detalles finos como las letras.

## Una imagen como plantilla

Con {{ui:sketch.addImage}} pones una foto o un dibujo debajo del boceto y lo calcas. Puedes ajustar su tamaño, su opacidad y su posición. Cuando la imagen esté bien colocada, bloquéala con [[Ctrl]]+[[L]] para no moverla sin querer mientras dibujas. Una imagen bloqueada no estorba: los clics la atraviesan, así que puedes elegir líneas y puntos que estén encima y arrastrar un marco sobre ellos. Un clic en el candado de su esquina la desbloquea; [[Alt]]+clic la selecciona sin desbloquearla. Si sus ajustes, en el borde derecho, tapan la imagen, apártalos arrastrándolos por la barra de título; con un doble clic en ella vuelven a acoplarse. Una imagen desbloqueada seleccionada junto con líneas o puntos se mueve con ellos (al arrastrar, con las flechas o al escribir la posición), y [[Alt]] al arrastrar saca una copia.

{{ui:sketch.imageBrightness}} y {{ui:sketch.imageContrast}} facilitan calcar a mano una foto muy clara u oscura. Solo cambian cómo se muestra la imagen, no la imagen en sí ni lo que lee el calco automático.

En {{ui:sketch.imageAlign}} enderezas una foto que salió torcida:

- **{{ui:sketch.imageRotation}}:** Gira la imagen alrededor de su centro, con las flechas curvas junto a sus esquinas o escribiendo los grados. Con [[Mayús]], las flechas se ajustan en pasos de 15°. Dentro del anillo que aparece al girar se ajustan en pasos de 22,5°, fuera en grados enteros.
- **{{ui:sketch.centreImageX}}** y **{{ui:sketch.centreImageY}}:** colocan el centro de la imagen en X = 0 o en Y = 0. En una revolución, X = 0 es el eje, así que la imagen queda simétrica respecto a él.
- **{{ui:sketch.calibrateImage}}:** Su botón está arriba, justo debajo de la vista previa. Haz clic en dos puntos de la imagen cuya distancia conozcas, como los extremos de una regla o un diámetro conocido, y escribe la distancia real. La imagen se escala por igual para que esa distancia sea correcta; el primer punto se queda donde estaba.
- **{{ui:sketch.cropImage}}:** Los tiradores del marco recortan ahora la imagen en lugar de escalarla; lo recortado se guarda y vuelve con {{ui:sketch.uncropImage}} o al volver a estirar un tirador hacia fuera.

Las cuatro actúan solo sobre la imagen de plantilla, nunca sobre el boceto.

**{{ui:sketch.traceImage}}**, en los ajustes de la imagen, pone los puntos por ti: calca el contorno de la forma de la imagen (una silueta, un logotipo, una palabra) y lo muestra en rojo sobre ella, con puntos cuadrados para las esquinas y redondos para los puntos suaves. {{ui:sketch.traceDark}} o {{ui:sketch.traceLight}} elige qué parte de la imagen es la forma, {{ui:sketch.traceThreshold}} dónde lo oscuro pasa a claro, {{ui:sketch.tracePoints}} cuántos puntos reciben los contornos en total (menos dan curvas más suaves, más siguen la imagen más de cerca), {{ui:sketch.traceCorners}} a partir de qué giro un punto es una esquina, {{ui:sketch.traceSpeck}} por debajo de qué tamaño se descarta una mota, y {{ui:sketch.traceHoles}} conserva el centro de una A o una O. {{ui:sketch.traceApply}} pone los contornos en el boceto justo donde está la imagen, con su tamaño, giro y recorte, y los deja seleccionados: son puntos normales para mover, curvar o quitar, y [[Ctrl]]+[[Z]] los deshace en un paso. Funciona mejor con buen contraste; recorta antes una foto con un fondo recargado. Lo que se descarta (alrededor de los contornos, en los orificios, lo que se recorta) la vista previa lo cubre con el color de la placa, así que de la imagen solo se ve lo que queda. Los contornos tan juntos que unas curvas sueltas se cruzarían reciben más puntos solos; la tarjeta lo indica. Para un borde por fuera o por dentro del contorno, da al cuerpo de boceto un trazo por fuera o por dentro de sus líneas, o desplaza el cuerpo terminado.

Para una foto (un juguete sobre una mesa blanca, por ejemplo), elige **{{ui:sketch.traceObject}}** en {{ui:sketch.tracePart}}: el fondo es el color del borde de la imagen, y todo lo que destaca de él se convierte en un solo contorno, sean cuales sean sus colores; {{ui:sketch.traceThreshold}} fija entonces lo claramente que debe destacar. Una imagen colorida sobre un fondo uniforme empieza así. {{ui:sketch.tracePickAreas}} contornea más: haz clic en una zona de la imagen, una ventana por ejemplo, y se contornea la mancha de color parecido alrededor del punto ({{ui:sketch.traceAreaTolerance}} fija lo parecido). Los orificios y las zonas en las que has hecho clic aparecen en {{ui:sketch.traceList}}; al señalar uno se ve en la vista previa, ✕ lo quita, y con {{ui:sketch.traceCut}} desactivado se dibuja como línea de construcción en vez de como orificio. Una zona que llega al borde de la imagen es el fondo y no se toma. Lo que ningún umbral ni color distingue (una sombra tan oscura como las ruedas de encima) lo quita {{ui:sketch.traceTrim}}: haz clic en las esquinas a su alrededor (un clic en la primera esquina, un doble clic o [[Intro]] lo cierra), y el contorno sigue el corte; aparece como «Recorte 1».

El árbol junto a una casa, una figura ante un fondo recargado: donde ningún color separa la forma del resto, el **{{ui:sketch.traceLasso}}** la atrapa: haz clic aproximadamente a lo largo de su borde, y entre dos clics la línea sigue el borde sola, también en sus curvas; mientras mueves el puntero, la vista previa ya muestra por dónde irá. Un clic en el primer punto, un doble clic o [[Intro]] lo cierra, y [[Esc]] lo descarta. Aparece como «Lazo 1», con la elección {{ui:sketch.traceRegionAdd}} (la zona se une a la forma) o {{ui:sketch.traceTrim}} (se quita); cada corte tiene la misma elección. En {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** hace la forma solo con lo que atrapes así, sin nada más de la imagen.

![Una casa dibujada, calcada como objeto, con el umbral bajado por su pared clara: el lazo magnético ha recortado el árbol, y los ocho cristales de las ventanas están elegidos como orificios.](shot:trace-house)

![La casa como cuerpo: sin el árbol y con las ventanas atravesadas.](shot:trace-house-body)

## Teclas en el modo de boceto

| Tecla | Efecto |
| --- | --- |
| [[Esc]] | soltar la herramienta de notas; si no, terminar la línea en curso y luego soltar la herramienta (volver a {{ui:sketch.select}}) y, después, quitar la selección |
| [[Supr]], [[Retroceso]] | eliminar el elemento seleccionado |
| [[Ctrl]]+[[C]] | copiar la selección |
| [[Ctrl]]+[[X]] | cortar la selección |
| [[Ctrl]]+[[V]] | pegar |
| [[Ctrl]]+[[D]] | duplicar la selección |
| [[Ctrl]]+[[Z]] | deshacer |
| [[Ctrl]]+[[Mayús]]+[[Z]], [[Ctrl]]+[[Y]] | rehacer |
| [[Ctrl]]+[[A]] | seleccionar todos los puntos y líneas |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Mayús]] | al dibujar: ajustar la línea en pasos de 15°; al arrastrar: limitar el movimiento a un eje |
| [[X]], [[Y]] | al dibujar o arrastrar: mantener la línea o el movimiento en ese eje; la misma tecla otra vez lo libera |
| rueda del ratón | al dibujar: zoom, con [[Z]] pulsada un poco más largo o más corto; al arrastrar: un poco más largo o más corto, con [[Z]] pulsada zoom |
| [[Alt]] | al poner o arrastrar un punto: solo en la cuadrícula, sin ajustarse a esquinas ni puntos medios; con {{ui:sketch.select}}: clic en un punto cambia entre esquina y punto suave, arrastrar un tirador separa los tiradores, arrastrar una línea la curva, arrastrar una selección de varias partes o una imagen arrastra una copia |
| cifra, [[<]], [[Tab]], [[Intro]] | al dibujar: escribir y fijar la longitud y el ángulo de la línea siguiente |
| [[1]] a [[5]] | mientras no dibujas: elegir {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} o {{ui:sketch.freehand}}; con {{ui:sketch.select}} y una selección, [[1]]–[[3]] pasan a recto/esquina, curva o suave |
| [[6]], [[7]], [[8]] | mientras no dibujas: activar o desactivar {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} y {{ui:sketch.bezierSplit}}; [[8]] separa los tiradores de los puntos suaves seleccionados |
| [[R]] | girar 45° el boceto cerrado |
| [[Ctrl]]+[[L]] | bloquear o desbloquear el contorno seleccionado o la imagen de plantilla |
| [[N]] | colocar una nota: el siguiente clic la pone en el boceto |
| [[Mayús]]+[[N]] | mostrar u ocultar las notas |

> **Consejo:** Dibuja solo los puntos que hagan falta. Un contorno con pocos puntos bien colocados da un cuerpo más suave que una maraña de muchos.
